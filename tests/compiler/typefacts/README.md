# Native type facts

Run `replay LOWER0 DIR` on Linux x86-64 from the repository root.
Pass the path to the static B0-to-ELF seed and a fresh private directory
on a writable filesystem that permits execution. Keep stdin, stdout and
stderr open. LRP2 uses direct paths and an empty environment.

The runner builds C0 from `lyren/bootstrap/c0/core/compiler.b0`, uses C0
to compile the core source plus LF plus `lyren/compiler/types.lyr`, and
lowers that image to a native `types` executable. The comment lines of the
core stay out, since with them the unit would exceed the 122,879 bytes that
C0 reads. Both seed invocations read B0 on stdin and create an executable
from stdout. Each fixture goes to `types` as source on stdin. No entry point
is required in a fixture.

Success prints `native type facts passed` and exits 0. Wrong argument
count exits 2. Other failures exit 1. A worker runs one case at a time,
so its stdin and arena are private. On failure, check the case number on
stderr and inspect `DIR/fragment.lyr`, `DIR/types.out` and `DIR/tool.err`.
Build artifacts are `c0`, `types.lyr`, `types.b0` and `types` under `DIR`.
An exec error, signal or nonempty child stderr always fails the run.

## Cases

[Fixtures](cases.lyr) specify the results independently of the compiler.
[The shared checker](check.lyr) compares the exit status and every output
byte through EOF. Successful rows have a decimal zero-based source byte
offset, name and type separated by tabs and terminated by LF. Rejection
requires exit 1 and exactly one specified diagnostic including its offset
and LF. This detects a silent trap and any facts before or after the error.

| IDs | Coverage |
| --- | --- |
| 1 | Annotated and inferred locals, nested products and destructuring |
| 2 | Nullary and payload constructors, functions and match bindings |
| 3 | Inferred results of `twice` and `even`, repeated references and local offsets |
| 4 | The alias `uid` resolves to the original wrapper name `user_id` |
| 5–8 | Good declaration followed by `(`, unknown name, wrong result or unfinished local |
| 9–12 | Reused names, CRLF, tabs, comments, escaped bytes, forward calls and flat products |
| 13–14 | Remaining inputs after partial application and a valid alias-only fragment |
| 15–16 | Final occurrence at byte 65,534 and the following newline |
| 17–21 | Empty input, missing body, overflow, unterminated literal and NUL |
| 22–23 | Local type error and unresolved forward result |
| 24–27 | Wrong, missing and extra partial arguments, then a shadowed partial |
| 28–30 | Invalid middle declaration, unknown name at the limit and a valid control for 5–8 |
| 31–33 | Final occurrence and unknown name at the new 122,879 byte limit, plus rejection of one excess byte |
| 34 | Labels of a product in declared, inferred and singleton types |
| 35 | Values that an expression computes, one of them the prefix of a call |
| 36 | Lists, nested and empty, and the names that a list pattern binds |
| 37 | `()` as an input, a result, a component and the item of a list |
| 38 | A closed module and one that imports from it, with a label like the imported name |

Cases 1–8 cover all five tests in the former type query suite.
Case 13 also checks all rows of the remaining-inputs example from
[partial application](../curry/).

## Build and run on Linux

Set `LOWER0` to the supplied executable path. Use these terminal commands
from the repository root. Change `H` if the staged LRP2 files move.

```sh
set -e
H=lyren/build/native
C=lyren/bootstrap/c0/core
N=lyren/compiler/backends/native
T=tests/compiler/typefacts
mkdir -p .work/typefacts
D=$(mktemp -d .work/typefacts/run.XXXXXX)
sed '/^[[:space:]]*\/\//d' "$C"/{layout,lexer,modules,image,signatures,expressions,variants,emit,clauses}.lyr "$N/process_entry.lyr" > "$D/bind.lyr"
bash .x/join.sh "$N"/{process_table,linux_{x64,code,records,segments,threads,process}}.lyr | sed '/^[[:space:]]*\/\//d' > "$D/link.lyr"
bash .x/join.sh "$N"/{process,host_process}.lyr "$H/host.lyr" tests/compiler/core.lyr \
    "$T/cases.lyr" "$T/check.lyr" "$T/replay.lyr" > "$D/replay.lyr"
```

Only the runner needs the process binder and linker. The host library's
own replay entry is a separate program.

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
"$D/bind" < "$D/replay.lyr" > "$D/replay.lrp"
"$D/link" < "$D/replay.lrp" > "$D/replay"
chmod 700 "$D/replay"
mkdir "$D/run"
"$D/replay" "$LOWER0" "$D/run"
```

## Native Apple silicon checks

Run the first command block above in a fresh terminal. Set `MAC_LOWER`
to the supplied Darwin B0-to-object executable. These commands also
build a native C0 from the repository image. The supplied native compiler
can be used in its place.

```sh
SDK=$(/usr/bin/xcrun --sdk macosx --show-sdk-path)
"$MAC_LOWER" < "$C/compiler.b0" > "$D/c0.o"
/usr/bin/ld -arch arm64 -platform_version macos 13.0 13.0 -syslibroot "$SDK" \
    -lSystem -o "$D/c0" "$D/c0.o"

{ sed '/^[[:space:]]*\/\//d' "$C"/{layout,lexer,modules,image,signatures,expressions,variants,emit,clauses}.lyr; echo; cat lyren/compiler/types.lyr; } > "$D/types.lyr"
bash .x/join.sh "$N"/{process,host_process}.lyr "$H/host.lyr" tests/compiler/core.lyr \
    "$T/cases.lyr" "$T/check.lyr" "$T/probe.lyr" > "$D/probe.lyr"
cat "$N/linux_x64.lyr" "$N/lower_entry.lyr" > "$D/lower0.lyr"

for P in types probe bind link lower0; do
    "$D/c0" < "$D/$P.lyr" > "$D/$P.b0"
    "$MAC_LOWER" < "$D/$P.b0" > "$D/$P.o"
    /usr/bin/ld -arch arm64 -platform_version macos 13.0 13.0 -syslibroot "$SDK" \
        -lSystem -o "$D/$P" "$D/$P.o"
done
```

[The probe](probe.lyr) uses ordinary C0 streams. Send `s<ID>` and LF to
get the exact source. Send `c<ID>`, LF, the decimal exit code, LF and
the complete stdout to verify it. A match exits 0 silently. A mismatch
exits 1 and reports the status or first different output byte on stdout.
In zsh or bash, run all 38 cases as follows.

```sh
for i in {1..38}; do
    printf 's%s\n' "$i" | "$D/probe" > "$D/$i.lyr"
    rc=0
    "$D/types" < "$D/$i.lyr" > "$D/$i.out" 2> "$D/$i.err" || rc=$?
    test ! -s "$D/$i.err"
    { printf 'c%s\n%s\n' "$i" "$rc"; cat "$D/$i.out"; } | "$D/probe"
done
```

For a negative control, append a leaked fact to a correct rejection.
The checker should report an extra byte at output offset 7 and exit 1.

```sh
rc=0
printf 'c5\n1\nE10@67\n4\tgood\tu32 -> u32\n' | "$D/probe" || rc=$?
test "$rc" = 1
```

Cross-generate the Linux executables with the native Darwin tools.

```sh
"$D/bind" < "$D/replay.lyr" > "$D/replay.lrp"
"$D/link" < "$D/replay.lrp" > "$D/replay"
"$D/lower0" < "$C/compiler.b0" > "$D/c0.elf"
"$D/lower0" < "$D/types.b0" > "$D/types.elf"
od -N 68 -tx1 "$D/replay.lrp"
file "$D/replay" "$D/c0.elf" "$D/types.elf"
```

The process image starts with `LRP2`, 15 little-endian u32 import
indices and `LB0\x01` at byte 64. All three outputs should be static
x86-64 ELF executables. Running the LRP2 process path requires Linux.
