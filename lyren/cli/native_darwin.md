# Standalone lr on Apple silicon

The [single-file driver](native.md) runs as a native arm64 Mach-O
executable. Copy just `lr` to an empty directory. It uses libSystem and
needs no PATH, adjacent compiler, VM, Rust adapter or SDK at runtime.

| Invocation | Successful result |
| --- | --- |
| `lr check FILE` | Silent C0 analysis, including fragments |
| `lr build FILE > program` | Static Linux x86-64 ELF, identical to the Linux driver's target |
| [Native compiler and lowerer](#build-a-mac-program) | Darwin arm64 object for the system linker |

The **host** is macOS. The shared `lr build` command is a **cross-build**.
Run its output on Linux x86-64. The combined driver already uses 65,201
of C0's 65,535 source bytes. Keeping the Mach-O emitter in a separate
native tool avoids enlarging the seed or shipping a second backend in lr.

## Build lr

Follow the [MLIR seed and native handoff](../bootstrap/b0/mlir/#apple-silicon)
through the native compiler and lowerer. Keep the absolute `work` directory
from that build and return to the repository root. With an existing native
pair, use a fresh private `work` directory and replace `tools=$work` below
with the absolute path to the directory containing `compiler` and `lower`.
Use a shell which stops on errors and discard any output of a failed tool.

The standalone Darwin lowerer ends in a plain B0 entry. Keep all its
preceding declarations and append the process entry instead. This source
selection happens once when building the linker. The binder and driver
sources are the same as on Linux.

```
set -e
tools=$work
core=lyren/bootstrap/c0/core
native=lyren/compiler/backends/native
sdk=$(xcrun --sdk macosx --show-sdk-path)
cat "$core"/{lexer,image,signatures,expressions,variants,emit,clauses}.lr "$native/process_entry.lr" > "$work/bind.lr"
sed '/^let main :/,$d' "$native/darwin_arm64.lr" > "$work/link.lr"
cat "$native/darwin_process.lr" >> "$work/link.lr"
cat "$core"/{lexer,image,signatures,expressions,variants,emit,clauses}.lr "$native/linux_x64.lr" "$native/process.lr" lyren/cli/native.lr > "$work/lr.lr"

PATH= "$tools/compiler" < "$work/bind.lr" > "$work/bind.b0"
PATH= "$tools/lower" < "$work/bind.b0" > "$work/bind.o"
/usr/bin/ld -arch arm64 -platform_version macos 13.0 13.0 -syslibroot "$sdk" -lSystem -o "$work/bind" "$work/bind.o"
PATH= "$tools/compiler" < "$work/link.lr" > "$work/link.b0"
PATH= "$tools/lower" < "$work/link.b0" > "$work/link.o"
/usr/bin/ld -arch arm64 -platform_version macos 13.0 13.0 -syslibroot "$sdk" -lSystem -o "$work/link" "$work/link.o"

PATH= "$work/bind" < "$work/lr.lr" > "$work/lr.link"
PATH= "$work/link" < "$work/lr.link" > "$work/lr.o"
otool -hrv "$work/lr.o"
lr="$work/lr"
/usr/bin/ld -arch arm64 -platform_version macos 13.0 13.0 -syslibroot "$sdk" -lSystem -o "$lr" "$work/lr.o"
otool -L "$lr"
```

Expect MH_OBJECT with ten external branch relocations, then a linked
executable depending only on libSystem. After the seed handoff, B0 is
an intermediate file format. Every compiler, binder and lowerer above
runs native code. The system linker resolves the libSystem symbols.

## Build a Mac program

Use the two native tools directly. Keep the stages separate so a compiler
failure cannot be hidden by a downstream command. The plain compiler
writes rejection details to its redirected output. Inspect that file
on failure and stop before lowering.

```
src=lyren/compiler/examples/example.lr
PATH= "$tools/compiler" < "$src" > "$work/sample.b0"
PATH= "$tools/lower" < "$work/sample.b0" > "$work/sample.o"
/usr/bin/ld -arch arm64 -platform_version macos 13.0 13.0 -syslibroot "$sdk" -lSystem -o "$work/sample" "$work/sample.o"
env -i PATH= "$work/sample" > "$work/out"
printf 'A\n' | cmp - "$work/out"
```

For repeated builds, the same process linker can buffer both tools'
standard streams. The five unused imports remain rooted by the binder.
Neither tool needs arguments. This optional step leaves the ordinary
lowerer's input format and the resulting program's I/O unchanged.

```
cat "$native/process.lr" "$core"/{lexer,image,signatures,expressions,variants,emit,clauses}.lr "$core/b0_entry.lr" > "$work/fast-c0.lr"
cat "$native/process.lr" "$native/darwin_arm64.lr" > "$work/fast-lower.lr"
"$work/bind" < "$work/fast-c0.lr" > "$work/fast-c0.link"
"$work/link" < "$work/fast-c0.link" > "$work/fast-c0.o"
/usr/bin/ld -arch arm64 -platform_version macos 13.0 13.0 -syslibroot "$sdk" -lSystem -o "$work/fast-c0" "$work/fast-c0.o"
"$work/bind" < "$work/fast-lower.lr" > "$work/fast-lower.link"
"$work/link" < "$work/fast-lower.link" > "$work/fast-lower.o"
/usr/bin/ld -arch arm64 -platform_version macos 13.0 13.0 -syslibroot "$sdk" -lSystem -o "$work/fast-lower" "$work/fast-lower.o"
PATH= "$work/fast-c0" < "$src" > "$work/fast.b0"
PATH= "$work/fast-lower" < "$work/fast.b0" > "$work/fast.o"
cmp "$work/sample.b0" "$work/fast.b0"
cmp "$work/sample.o" "$work/fast.o"
```

## Acceptance replay

Compare a fresh build of the driver object and an independent ELF build.
Use unrelated stdin and a path with spaces. The Linux lowerer here is
itself a Mac executable.

```
PATH= "$work/bind" < "$work/lr.lr" > "$work/repeat.link"
cmp "$work/lr.link" "$work/repeat.link"
PATH= "$work/link" < "$work/repeat.link" > "$work/repeat.o"
cmp "$work/lr.o" "$work/repeat.o"
cat "$native/linux_x64.lr" "$native/lower_entry.lr" > "$work/elf.lr"
"$tools/compiler" < "$work/elf.lr" > "$work/elf.b0"
"$tools/lower" < "$work/elf.b0" > "$work/elf.o"
/usr/bin/ld -arch arm64 -platform_version macos 13.0 13.0 -syslibroot "$sdk" -lSystem -o "$work/elf" "$work/elf.o"
"$work/elf" < "$work/sample.b0" > "$work/reference"
cp "$src" "$work/a file.lr"
env -i PATH= "$lr" check "$work/a file.lr" < "$lr" > "$work/out" 2> "$work/err"
test ! -s "$work/out"
test ! -s "$work/err"
env -i PATH= "$lr" build "$work/a file.lr" > "$work/out" 2> "$work/err"
test ! -s "$work/err"
cmp "$work/reference" "$work/out"
printf 'let main : u32 -> u32 = | _ -> write 256' > "$work/trap.lr"
env -i PATH= "$lr" check "$work/trap.lr"
```

Check the status and both streams. A directory exercises a read failure
after open. Closing stdout tests a write failure without Linux's /dev/full.
The process linker must reject a plain image and a truncated table before
writing any object bytes.

```
printf 'let main : u32 -> u32 = | _ -> false' > "$work/bad.lr"
rc=0
env -i PATH= "$lr" build "$work/bad.lr" > "$work/out" 2> "$work/err" || rc=$?
test "$rc" = 1
test ! -s "$work/out"
printf 'E11@36\n' | cmp - "$work/err"
rc=0
"$lr" checkx "$src" > "$work/out" 2> "$work/err" || rc=$?
test "$rc" = 2
test ! -s "$work/out"
printf 'usage: lr check FILE | lr build FILE > ELF\n' | cmp - "$work/err"
rc=0
"$lr" check "$work/missing" > "$work/out" 2> "$work/err" || rc=$?
test "$rc" = 3
test ! -s "$work/out"
printf 'lr: cannot open input, errno 2\n' | cmp - "$work/err"
rc=0
"$lr" check "$work" > "$work/out" 2> "$work/err" || rc=$?
test "$rc" = 3
test ! -s "$work/out"
printf 'lr: I/O error\n' | cmp - "$work/err"
rc=0
"$lr" build "$src" >&- 2> "$work/err" || rc=$?
test "$rc" = 3
printf 'lr: I/O error\n' | cmp - "$work/err"
rc=0
"$work/link" < "$work/sample.b0" > "$work/out" || rc=$?
test "$rc" = 1
test ! -s "$work/out"
head -c 23 "$work/lr.link" > "$work/short"
rc=0
"$work/link" < "$work/short" > "$work/out" || rc=$?
test "$rc" = 1
test ! -s "$work/out"
```

The [import probe](tests/native_process.lr) echoes binary input, checks
repeated EOF, changes descriptors with pending bytes and exits with the
byte count modulo 251. Try an empty first argument in place of `a` too.
With only `bad_arg`, `bad_index` or `bad_fd` it must trap with status 1.

```
cat "$native/process.lr" lyren/cli/tests/native_process.lr > "$work/probe.lr"
"$work/bind" < "$work/probe.lr" > "$work/probe.link"
"$work/link" < "$work/probe.link" > "$work/probe.o"
/usr/bin/ld -arch arm64 -platform_version macos 13.0 13.0 -syslibroot "$sdk" -lSystem -o "$work/probe" "$work/probe.o"
head -c 16385 "$work/lr.o" > "$work/data"
rc=0
env -i PATH= "$work/probe" a "$work/data" > "$work/out" 2> "$work/err" || rc=$?
test "$rc" = 70
cmp "$work/data" "$work/out"
printf '<>' | cmp - "$work/err"
```

## Process boundary

[darwin_process.lr](../compiler/backends/native/darwin_process.lr) consumes
the same [trusted LRP1 input](native.md#process-boundary) as Linux.
The binder checks the five signatures before tree shaking. The linker
validates the complete B0 payload before redirecting the five distinct
Const 0 entries to private offsets beyond the original PC table.
Ordinary branches cannot name those extra entries. The table alone
cannot establish source types or prove that a PC denotes a function.

The runtime saves argc and argv before calling libSystem. It checks the
operand stack, argument index and literal bounds before comparing bytes.
It opens one input read-only and leaves closing it to process exit.
Two 16 KiB buffers live beyond the return stack, outside B0 memory.
Open, read and write retry EINTR. Flush handles short writes, runs on
descriptor changes, Halt, traps and explicit exits, and reports failures
with status 3. SIGPIPE is ignored. Reporting an I/O error on stderr is
best effort. Keep the [plain opcode and frame checks](../compiler/backends/native/darwin_arm64.md#focused-checks)
separate from these process tests.
