# Coda Wire v0 replay

Run from the repository root on Linux x86-64.

```text
coda-replay LOWER0 DIR
```

* LOWER0 is a path to the native B0-to-ELF seed. Each invocation takes
  one B0 image on stdin, writes a static executable on stdout and exits
  zero with empty stderr. Use an absolute path or a path relative to the
  repository root. Children run without PATH lookup or a shell.
* DIR is a fresh private directory on a writable, executable filesystem.
  Supply it separately from the build directory. The caller owns cleanup.
* Success exits 0 and prints `coda replay passed` followed by LF.
  Failure exits 1. Diagnostics go to stderr. On a case failure inspect
  the zero-based case ID and DIR/input.json, DIR/stdout and DIR/stderr.

The runner lowers lyren/bootstrap/c0/core/compiler.b0 to DIR/c0, joins
wire.lyr, verify.lyr and verify_entry.lyr from coda in DIR/verify.lyr,
compiles DIR/verify.b0, then lowers it to DIR/verify. Each case sends the
original JSON bytes to a fresh verifier process. All builds and cases
require empty stderr. Acceptance requires exit 0 and empty stdout.
Rejection requires exit 1 and the exact `P<reason>@<offset>\n` bytes,
including a single LF. A signal, an exec error or a silent trap fails.

## Assemble sources

Run these terminal commands from the root. H selects the native LRP2
host. Its replay.lyr has a separate entry point and is not linked.
D holds build products. Check each command before using its output.

```sh
C=lyren/bootstrap/c0/core
N=lyren/compiler/backends/native
H=lyren/build/native
T=tests/compiler/coda
D=.work/coda
mkdir -p "$D"
sed '/^[[:space:]]*\/\//d' "$C"/{layout,lexer,modules,image,signatures,expressions,variants,emit,clauses}.lyr "$N/process_entry.lyr" > "$D/bind.lyr"
cat "$N"/{process_table,linux_{x64,code,records,segments,process}}.lyr > "$D/link.lyr"
cat "$N/process.lyr" "$N/host_process.lyr" "$H/host.lyr" \
    "$T/fixtures.lyr" "$T/limits.lyr" "$T/cases.lyr" "$T/assertions.lyr" \
      > "$D/common.lyr"
cat "$D/common.lyr" "$T/main.lyr" > "$D/coda.lyr"
```

## Linux build and run

Set LOWER0 and DIR as above. The ordinary compiler builds the binder
and linker. The binder retains all fifteen imports in an LRP2 table.
The linker resolves the process calls in the runner. Compiling
coda.lyr directly with c0 would leave the import traps in place.

```sh
"$LOWER0" < "$C/compiler.b0" > "$D/c0"
chmod 700 "$D/c0"
"$D/c0" < "$D/bind.lyr" > "$D/bind.b0"
"$D/c0" < "$D/link.lyr" > "$D/link.b0"
"$LOWER0" < "$D/bind.b0" > "$D/bind"
"$LOWER0" < "$D/link.b0" > "$D/link"
chmod 700 "$D/bind" "$D/link"
"$D/bind" < "$D/coda.lyr" > "$D/coda.lrp"
"$D/link" < "$D/coda.lrp" > "$D/coda-replay"
chmod 700 "$D/coda-replay"
"$D/coda-replay" "$LOWER0" "$DIR"
```

## Apple silicon

Use the assembled sources above. Set M to the directory containing
the native Mac compiler and lowerer. Create the two portable programs
and the optional plain Linux lowerer.

```sh
cat "$D/common.lyr" "$T/probe_io.lyr" "$T/probe.lyr" > "$D/probe.lyr"
cat coda/{wire,verify,verify_entry}.lyr > "$D/verify.lyr"
cat "$N/linux_x64.lyr" "$N/lower_entry.lyr" > "$D/linux.lyr"
```

Run the following commands for each of probe, verify, bind, link and
linux, setting name to the program being built.

```sh
name=probe
"$M/compiler" < "$D/$name.lyr" > "$D/$name.b0"
"$M/lower" < "$D/$name.b0" > "$D/$name.o"
/usr/bin/ld -arch arm64 -platform_version macos 13.0 13.0 \
    -syslibroot "$(/usr/bin/xcrun --sdk macosx --show-sdk-path)" \
    -lSystem -o "$D/$name" "$D/$name.o"
```

The Mac binder and linker can cross-generate the Linux runner. The plain
Linux lowerer can also produce a standalone verifier for inspection.

```sh
"$D/bind" < "$D/coda.lyr" > "$D/coda.lrp"
"$D/link" < "$D/coda.lrp" > "$D/coda-replay"
chmod 700 "$D/coda-replay"
"$D/linux" < "$D/verify.b0" > "$D/verify.elf"
file "$D/coda-replay" "$D/verify.elf"
/usr/bin/objdump -p "$D/coda-replay" "$D/verify.elf"
```

Use the Mac probe and verifier for each ID 00 through 93. G plus two
ASCII digits and poly.json to EOF generates stdin. C takes the same
prefix, a NUL, the verifier's decimal exit status and LF, its stdout,
a NUL and its stderr to EOF. The probe uses the same cases and assertions
as the Linux runner. Only the verifier may intentionally exit 1. Capture
its status immediately, including on rejection. Both probe commands
must succeed. The checker is silent on success.

```sh
i=46
(printf 'G%02d' "$i"; cat coda/examples/poly.json) | "$D/probe" > "$D/$i.json"
"$D/verify" < "$D/$i.json" > "$D/$i.out" 2> "$D/$i.err"
result=$?
(printf 'C%02d' "$i"; cat coda/examples/poly.json; printf '\000%s\n' "$result"
 cat "$D/$i.out"; printf '\000'; cat "$D/$i.err") | "$D/probe"
```

## Case index

| ID | Coverage |
| --- | --- |
| 00–08 | Repository polynomial, seven edits, RPN result |
| 09–20 | Operand, opcode, call and literal errors |
| 21–34 | Accepted constants, exponents and subtraction |
| 35–44 | Mutual and self calls, escaped export, schema, name and arity limits |
| 45–48 | 10,000 and 10,001 instructions or functions, always enabled |
| 49–55 | Distinct names, 819,200-byte input, 128 arguments, last return index |
| 56–69 | Whitespace, embedded NUL, escapes, invalid bytes and decoded lengths |
| 70–79 | Exact decimal scaling, large exponents and malformed numbers |
| 80–89 | Closed records, duplicate decoded keys, exports and value references |
| 90–93 | Per-function instruction and index limits, colliding symbol hashes |

Cases 00–48 preserve the original verifier checks. Positions
are zero-based bytes in the original input. For example, the first
instruction starts at 54 and every additional constant takes 12 bytes,
so instruction 10,001 is rejected at 120054. The first 10,000 function
records including commas take 438890 bytes after a 43-byte prefix, so
function 10,001 is rejected at 438933. Each Linux worker inherits the
small parent arena and exits before its scratch paths are reused.
