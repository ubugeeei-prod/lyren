# Curry replay

Run from the repository root on Linux x86-64.

```text
curry-replay LOWER0 DIR
```

* LOWER0 is the supplied native seed executable. It takes a B0 image
  on stdin and writes an executable ELF on stdout. Give a path, absolute
  or relative to the repository root. Children use execve with no PATH
  search, environment, shell or additional arguments.
* DIR is an existing, empty private directory on a writable, executable
  filesystem. Allow owner execute permission on new files. Use a fresh
  directory per run, separate from the build products. The caller owns
  cleanup. Keep descriptors 0, 1 and 2 open.
* Success exits 0 and writes `curry replay passed` and LF to stdout.
  Failure exits 1. Look on stderr for the step or zero-based case ID.
  Inspect DIR/case.lyr, DIR/stdout and DIR/stderr after a case failure.
  Files are reused only after the previous worker has exited.

The runner lowers lyren/bootstrap/c0/core/compiler.b0 to DIR/c0. It joins
the compiler core source and lyren/compiler/types.lyr with one extra LF,
compiles that unit with c0 and lowers the image to DIR/types. The comment
lines of the core stay out, since with them the unit would exceed the
122,879 bytes that c0 reads. All test inputs and expected bytes are embedded
in the runner. An accepted program goes through c0, LOWER0 and native
execution. A rejection stops at c0. Type queries run directly through
DIR/types. Every command must exit normally with its expected code and
empty stderr. A signal, failed exec or silent trap cannot satisfy an
expected diagnostic.

Every case also runs with its sequences in [blocks](../../../lyren/.x/spec/s0/blocks.md).
A space takes the place of each parenthesis and semicolon that a block leaves
out. An accepted program must give the same image, a rejection the same
diagnostic and a query the same rows. DIR/blocks.lyr keeps this spelling.

## Assemble the sources

Use these terminal commands from the root. H selects the LRP2 host library.
Its replay.lyr has its own main. Only the three runtime sources listed
below belong in common.lyr. Stop on a failed build command.

```sh
C=lyren/bootstrap/c0/core
N=lyren/compiler/backends/native
H=lyren/build/native
T=tests/compiler/curry
D=.work/curry
mkdir -p "$D"
sed '/^[[:space:]]*\/\//d' "$C"/{layout,lexer,modules,image,signatures,expressions,variants,emit,clauses}.lyr "$N/process_entry.lyr" > "$D/bind.lyr"
bash .x/join.sh "$N"/{process_table,linux_{x64,code,records,segments,threads,files,process}}.lyr | sed '/^[[:space:]]*\/\//d' > "$D/link.lyr"
bash .x/join.sh "$N"/{process,host_process}.lyr "$H/host.lyr" tests/compiler/core.lyr \
    "$T/cases.lyr" "$T/boundaries.lyr" "$T/assertions.lyr" > "$D/common.lyr"
cat "$D/common.lyr" "$T/main.lyr" > "$D/curry.lyr"
```

## Linux build and test

Set LOWER0 and DIR as above. The binder writes LRP2 with 15 import
indices. The linker replaces the import traps with native process calls.

```sh
"$LOWER0" < "$C/compiler.b0" > "$D/c0"
chmod 700 "$D/c0"
"$D/c0" < "$D/bind.lyr" > "$D/bind.b0"
"$D/c0" < "$D/link.lyr" > "$D/link.b0"
"$LOWER0" < "$D/bind.b0" > "$D/bind"
# LOWER0 refuses the linker, which asks for more than one MiB of memory.
cat "$N"/{linux_x64,lower_entry}.lyr | "$D/c0" | "$LOWER0" > "$D/lower"
chmod 700 "$D/lower"
"$D/lower" < "$D/link.b0" > "$D/link"
chmod 700 "$D/bind" "$D/link"
"$D/bind" < "$D/curry.lyr" > "$D/curry.lrp"
"$D/link" < "$D/curry.lrp" > "$D/curry-replay"
chmod 700 "$D/curry-replay"
"$D/curry-replay" "$LOWER0" "$DIR"
```

## Coverage

Cases 00–27 cover the seven tests of the former Rust suite. Offsets are
zero-based bytes in the generated source. Rejections check the complete
diagnostic including LF and exit 1. Program answers are raw bytes without
added LF.

| ID | Assertion |
| --- | --- |
| 00–04 | Shared, adjacent and product calls write 03 hex. Compare images 01 and 02 to 00 byte for byte. Reject the two crossed forms. |
| 05–06 | Capture one read, reuse it twice, then read left to right. Subtraction gives DCA. |
| 07 | Two disjoint scopes reuse the same partial name. |
| 08–10 | Staged wrapper and alias preserve three words and the final product. |
| 11–13 | A forward partial and 10,000 tail calls require the declared result. |
| 14–22 | Parameter, function and local shadowing, wrong types, escape and arity. |
| 23–26 | Invalid entry signature, duplicate and mixed parameters, 63 names. |
| 27 | All ten type rows, including both occurrences of pick and f. |
| 28–31 | 61 captured words plus the caller's argument, one local too many, 30 and 31 byte regions plus two scalars. |
| 32–34 | Branching captures, an unused prefix consuming a read, NUL and EOF, mutation through a shared buffer. |
| 35–36 | EOF traps after A, before the third argument. With input C the same program emits ACBB. |
| 37 | A partial self call swaps two live arguments 10,001 times. |
| 38–45 | Distinct wrappers, missing wrapper, reversed and split products, wrong field type, failed query with no preceding rows. |
| 46–47 | Arguments on deeper lines go on with their call. The program and its type rows. |
| 48–49 | A line at the column of the block is the next step and no argument. |
| 50 | A line between two columns. |
| 51–53 | A partial call in front of another step, a dropped sum, and a partial name as the last step. |

## Apple silicon

Use the same source assembly. Set M to the directory of the native Mac
tools. Build c0 from the repository image with the supplied Mac lowerer.
The supplied Mac compiler can also compile the same source units directly.

```sh
sdk=$(/usr/bin/xcrun --sdk macosx --show-sdk-path)
"$M/lower" < "$C/compiler.b0" > "$D/c0.o"
/usr/bin/ld -arch arm64 -platform_version macos 13.0 13.0 \
    -syslibroot "$sdk" -lSystem -o "$D/c0" "$D/c0.o"
cat "$D/common.lyr" "$T/probe.lyr" > "$D/probe.lyr"
{ sed '/^[[:space:]]*\/\//d' "$C"/{layout,lexer,modules,image,signatures,expressions,variants,emit,clauses}.lyr; echo; cat lyren/compiler/types.lyr; } > "$D/types.lyr"
cat "$N/linux_x64.lyr" "$N/lower_entry.lyr" > "$D/linux.lyr"
```

Run the following for each name in `probe types bind link linux`.

```sh
name=probe
"$D/c0" < "$D/$name.lyr" > "$D/$name.b0"
"$M/lower" < "$D/$name.b0" > "$D/$name.o"
/usr/bin/ld -arch arm64 -platform_version macos 13.0 13.0 \
    -syslibroot "$sdk" -lSystem -o "$D/$name" "$D/$name.o"
```

Cross-generate and inspect the Linux runner. The plain linux lowerer
also accepts each program's B0 on stdin. Linux is required to exercise
the linked host calls.

```sh
"$D/bind" < "$D/curry.lyr" > "$D/curry.lrp"
"$D/link" < "$D/curry.lrp" > "$D/curry-replay"
chmod 700 "$D/curry-replay"
file "$D/curry-replay"
/usr/bin/objdump -p "$D/curry-replay"
```

### Portable native checks

The probe shares the case builders and assertions with the runner.
For each two-digit ID from 00 through 53, generate source with S. L gives the
same program in blocks.

```sh
i=05
printf 'S%s' "$i" | "$D/probe" > "$D/$i.lyr"
```

Choose the consumer for that ID.

* For 27, 45 and 47 set `tool="$D/types"` and `input="$D/$i.lyr"`.
* For 00, 01, 02, 05, 06, 07, 08, 11, 28, 30, 32, 33, 34, 35, 36,
  37, 38, 41 and 46 run the program build below. I emits its binary stdin.
* For all remaining IDs set `tool="$D/c0"` and `input="$D/$i.lyr"`.

```sh
"$D/c0" < "$D/$i.lyr" > "$D/$i.b0"
"$M/lower" < "$D/$i.b0" > "$D/$i.o"
/usr/bin/ld -arch arm64 -platform_version macos 13.0 13.0 \
    -syslibroot "$sdk" -lSystem -o "$D/$i" "$D/$i.o"
printf 'I%s' "$i" | "$D/probe" > "$D/$i.in"
tool="$D/$i"
input="$D/$i.in"
"$D/linux" < "$D/$i.b0" > "$D/$i.elf"
```

Run the selected consumer. C takes the ID, decimal exit code and LF,
decimal stdout length and LF, stdout and stderr through EOF. The probe
must exit 0 silently, including when the consumer is expected to fail.

```sh
rc=0
"$tool" < "$input" > "$D/$i.out" 2> "$D/$i.err" || rc=$?
{ printf 'C%s%s\n%d\n' "$i" "$rc" "$(wc -c < "$D/$i.out")"
  cat "$D/$i.out" "$D/$i.err"
} | "$D/probe"
```

Finally run B for both 01 and 02. It reads the reference length and LF,
then the two images, and requires equality and EOF.

```sh
i=01
{ printf 'B%d\n' "$(wc -c < "$D/00.b0")"
  cat "$D/00.b0" "$D/$i.b0"
} | "$D/probe"
```
