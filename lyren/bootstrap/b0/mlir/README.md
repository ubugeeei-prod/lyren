# Direct AOT first boot

Start with [compiler.b0](../../c0/core/compiler.b0) as build input.
[seed.mlir](seed.mlir) translates it to functions in the LLVM dialect of
MLIR. Appending those functions to [runtime.mlir](runtime.mlir) gives a
standalone compiler, `c0`. Use the same translation once more for the
backend that `c0` compiles. Both programs take stdin and write stdout.
There is no image argument, interpreter, fallback or installed Lyren
dependency. After the first boot, keep only `compiler` and `lower`.

## Apple silicon

Run from this directory in a fresh shell. Use MLIR 17, Apple clang and
the macOS command line tools. Stop on failure and discard partial output.

```
set -e
work=$(mktemp -d)
core=../../c0/core
native=../../../compiler/backends/native
llvm=/opt/homebrew/opt/llvm@17/bin
sdk=$(/usr/bin/xcrun --sdk macosx --show-sdk-path)
"$llvm/mlir-translate" --mlir-to-llvmir seed.mlir -o "$work/seed.ll"
/usr/bin/clang -Wno-override-module -O2 "$work/seed.ll" -o "$work/seed"

cat runtime.mlir > "$work/c0.mlir"
"$work/seed" < "$core/compiler.b0" >> "$work/c0.mlir"
"$llvm/mlir-translate" --mlir-to-llvmir "$work/c0.mlir" -o "$work/c0.ll"
/usr/bin/clang -Wno-override-module -O1 "$work/c0.ll" -o "$work/c0"

cat "$native"/{darwin_macho,darwin_helpers,darwin_segment,darwin_arm64}.lyr \
  > "$work/lower.lyr"
PATH= "$work/c0" < "$work/lower.lyr" > "$work/lower.b0"
cat runtime.mlir > "$work/lower0.mlir"
"$work/seed" < "$work/lower.b0" >> "$work/lower0.mlir"
"$llvm/mlir-translate" --mlir-to-llvmir "$work/lower0.mlir" -o "$work/lower0.ll"
/usr/bin/clang -Wno-override-module -O1 "$work/lower0.ll" -o "$work/lower0"
```

That completes the use of MLIR and clang. The first backend lowers its
own image. The resulting Lyren backend lowers the compiler. Darwin still
needs the system linker and libSystem.

```
PATH= "$work/lower0" < "$work/lower.b0" > "$work/lower.o"
/usr/bin/ld -arch arm64 -platform_version macos 13.0 13.0 \
  -syslibroot "$sdk" -lSystem -o "$work/lower" "$work/lower.o"
PATH= "$work/lower" < "$core/compiler.b0" > "$work/compiler.o"
/usr/bin/ld -arch arm64 -platform_version macos 13.0 13.0 \
  -syslibroot "$sdk" -lSystem -o "$work/compiler" "$work/compiler.o"
```

### Fixed point and controls

Recompile both sources and lower both fresh images. Compare the relocatable
objects before linking because linker metadata can vary.

```
sed '/^[[:space:]]*\/\//d' "$core"/{layout,lexer,modules,image,signatures,expressions,variants,emit,clauses}.lyr \
  "$core/b0_entry.lyr" > "$work/compiler.lyr"
PATH= "$work/compiler" < "$work/compiler.lyr" > "$work/rebuilt.b0"
PATH= "$work/compiler" < "$work/lower.lyr" > "$work/rebuilt-lower.b0"
cmp "$core/compiler.b0" "$work/rebuilt.b0"
cmp "$work/lower.b0" "$work/rebuilt-lower.b0"
PATH= "$work/lower" < "$work/rebuilt.b0" > "$work/rebuilt.o"
PATH= "$work/lower" < "$work/rebuilt-lower.b0" > "$work/rebuilt-lower.o"
cmp "$work/compiler.o" "$work/rebuilt.o"
cmp "$work/lower.o" "$work/rebuilt-lower.o"

PATH= "$work/compiler" < ../../../compiler/examples/example.lyr > "$work/example.b0"
PATH= "$work/lower" < "$work/example.b0" > "$work/example.o"
/usr/bin/ld -arch arm64 -platform_version macos 13.0 13.0 \
  -syslibroot "$sdk" -lSystem -o "$work/example" "$work/example.o"
printf 'A\n' > "$work/expected"
PATH= "$work/example" > "$work/actual"
cmp "$work/expected" "$work/actual"

printf 'let main : u32 -> u32 := | _ -> false' > "$work/error.lyr"
printf 'E11@37\n' > "$work/expected"
for tool in c0 compiler; do
  rc=0
  PATH= "$work/$tool" < "$work/error.lyr" > "$work/detail" || rc=$?
  test "$rc" = 1
  cmp "$work/expected" "$work/detail"
done

cp "$core/compiler.b0" "$work/bad.b0"
printf '\024\000\000\000\000' >> "$work/bad.b0"
for tool in seed lower0 lower; do
  rc=0
  PATH= "$work/$tool" < "$work/bad.b0" > "$work/bad.out" || rc=$?
  test "$rc" = 1
  test ! -s "$work/bad.out"
done
```

The final test appends an unknown opcode after the last return. Each tool
must reject the whole input before writing anything.

## Translation boundary

* The generator accepts the [C0 layout](../../c0/core/calling-convention.md)
  on little-endian 64-bit POSIX hosts. It checks framing, the entry jump,
  the shared trap at records 1–3, and all remaining records before emission.
  Halt and Return end functions. Calls must target a function start. Branches
  must stay in the same function or reach the shared trap. This deliberately
  excludes arbitrary B0 programs.
* One linear emission pass writes a named block per body record. The entry
  jump becomes a direct call. Jump and Zero become `llvm.br` and
  `llvm.cond_br`, including tail recursion. Each function has its own
  copy of the shared trap. Native calls and returns handle continuations.
  The generator's opcode switches, input buffer and function index stay in
  the generator. The output has no instruction buffer, program counter,
  return-address table or dispatch loop.
* The runtime provides checked operations on 4,096 shared operand words and
  1 MiB of zero-filled byte storage. They are always inlined, so a record
  costs no call. Arithmetic wraps at 32 bits. Division,
  remainder and ordering are unsigned. A failed check or stream error exits
  with status 1. EOF yields 0xffffffff. A signal can terminate the process.
* Only translate trusted bootstrap images. Structural checks do not prove
  termination or bound native recursion. The two temporary programs use
  the host call stack and have no instruction budget. The ordinary Lyren
  backends retain their own execution limits. Reproduction still trusts the
  starting image and does not establish its independent origin.

## Linux x86-64

The hosted generator and runtime also use the Linux C ABI. On Linux use
the first two build steps above with the local LLVM 17 bin directory and
clang, skipping the SDK lookup. For a cross build on Mac, reuse the same
`seed`, `c0` and generated IR. Build the Linux backend from its two source files.

```
{ cat "$native/linux_x64.lyr"; cat "$native/lower_entry.lyr"; } > "$work/linux.lyr"
PATH= "$work/c0" < "$work/linux.lyr" > "$work/linux.b0"
cat runtime.mlir > "$work/linux0.mlir"
"$work/seed" < "$work/linux.b0" >> "$work/linux0.mlir"
"$llvm/mlir-translate" --mlir-to-llvmir "$work/linux0.mlir" -o "$work/linux0.ll"
```

[linux_x64.mlir](linux_x64.mlir) supplies the entry point and three
system calls. Only the backend is cross-linked. No target sysroot is
required. For the checked-in [linux0.static](linux0.static), Apple clang
21.0.0 (clang-2100.0.123.102) compiled both units on Apple silicon. The
Debian 17.0.6 packages mlir-17-tools and lld-17 translated and linked
them. It is a 70,696 byte x86-64 Linux ELF. Another clang build gives
different bytes but the same output.

The seed is an image of the backend at `1cb67b3e6`, which still used the
extension `.lr`. The backend has changed since then and the seed has not.
Run the recipe at that revision to rebuild it. A later one ends with
another file at the last `cmp`.

The [digest manifest](native.sha256) pins both the executable and
compiler input. The intermediate Linux backend image must also match
[the fixture](../../../../tests/bootstrap/lower.b0).

```
cmp "$work/linux.b0" ../../../../tests/bootstrap/lower.b0
"$llvm/mlir-translate" --mlir-to-llvmir linux_x64.mlir -o "$work/host.ll"
for unit in host linux0; do
  /usr/bin/clang -target x86_64-unknown-linux-gnu -Wno-override-module -Oz \
    -c "$work/$unit.ll" -o "$work/$unit.x64.o"
done
"$llvm/ld.lld" -m elf_x86_64 -static --no-undefined -s -e _start \
  "$work/host.x64.o" "$work/linux0.x64.o" -o "$work/linux0.static"
cmp linux0.static "$work/linux0.static"
shasum -a 256 -c native.sha256
```

### First boot with the fixed Linux seed

Run from this directory on x86-64 Linux. The seed translates B0 records
to ELF. It takes no path argument. Compile the backend with native C0,
then reproduce both tools with the freshly built backend. Neither MLIR
nor clang is needed for this path. The seed does not know the
[routines](../../c0/core/calling-convention.md#runtime) that C0 writes today, so its
programs differ from those of the backend, which reproduces itself from its
second generation on.

```
set -e
sha256sum -c native.sha256
work=$(mktemp -d)
core=../../c0/core
native=../../../compiler/backends/native
./linux0.static < "$core/compiler.b0" > "$work/c0"
chmod 700 "$work/c0"
cat "$native/linux_x64.lyr" "$native/lower_entry.lyr" > "$work/linux.lyr"
"$work/c0" < "$work/linux.lyr" > "$work/linux.b0"
cmp ../../../../tests/bootstrap/lower.b0 "$work/linux.b0"
./linux0.static < "$work/linux.b0" > "$work/lower"
chmod 700 "$work/lower"
sed '/^[[:space:]]*\/\//d' "$core"/{layout,lexer,modules,image,signatures,expressions,variants,emit,clauses}.lyr \
  "$core/b0_entry.lyr" > "$work/compiler.lyr"
"$work/c0" < "$work/compiler.lyr" > "$work/rebuilt.b0"
cmp "$core/compiler.b0" "$work/rebuilt.b0"
"$work/lower" < "$work/linux.b0" > "$work/lower.next"
chmod 700 "$work/lower.next"
"$work/lower.next" < "$work/linux.b0" > "$work/lower.last"
cmp "$work/lower.next" "$work/lower.last"
"$work/lower.next" < "$work/rebuilt.b0" > "$work/c0.next"
chmod 700 "$work/c0.next"
"$work/c0.next" < "$work/compiler.lyr" > "$work/last.b0"
cmp "$core/compiler.b0" "$work/last.b0"
```

The [standalone build](../../../../.x/standalone.lyr) checks the same
fixed point before building the single-file driver and process replay.
