# Darwin arm64 process tests

Start at the repository root with the native compiler, lowerer, binder
and process linker from
[Build lyren](../../../lyren/build/native_darwin.md#build-lyren). Keep `tools`,
`native`, `sdk` and the absolute private `work` from that build. Use Bash or Zsh with
error checking. Discard output from any failed step. Run the
[LRP1 checks](../../../lyren/build/native_darwin.md#acceptance-replay) with the same
linker.

## Bind and link

The first two programs start with the calls through `host_process.lyr`. The
clock fixture supplies only the LRP3 extension. The report fixture uses the
shared workspace record store, which imports the full LRP4 signatures.

```
cases=tests/compiler/darwin
shared=lyren/build/native
cat "$native"/{process,host_process}.lyr > "$work/imports.lyr"
cat "$work/imports.lyr" "$shared/host.lyr" "$cases/host.lyr" > "$work/host.lyr"
cat "$work/imports.lyr" "$cases/clock.lyr" > "$work/clock.lyr"
bash .x/join.sh "$shared/records.lyr" "$cases/report.lyr" > "$work/report.lyr"
```

Repeat with `unit=host`, `unit=clock` and `unit=report`. Expect tags
`LRP2`, `LRP3` and `LRP4` respectively.

```
"$work/bind" < "$work/$unit.lyr" > "$work/$unit.lrp"
head -c 4 "$work/$unit.lrp"
"$work/link" < "$work/$unit.lrp" > "$work/$unit.o"
/usr/bin/ld -arch arm64 -platform_version macos 13.0 13.0 \
  -syslibroot "$sdk" -lSystem -o "$work/$unit" "$work/$unit.o"
```

The same tables can go through the
[Linux process linker](../../../lyren/compiler/backends/native/README.md#compact-linux-programs),
built as a native cross-linker. Its output is Linux x86-64 ELF. The host
fixture checks Darwin-specific errno and flags.

## Run the native programs

Start with only descriptors 0, 1 and 2 open. Each command should succeed.
The host prints exactly `<>` with no newline. The clock and report are
silent. Run the descriptor limit checks in subshells.

```
run=$(mktemp -d "$work/replay.XXXXXXXX")
ln -s in "$run/alias"
(cd "$run" && env -i "$work/host" parent) > "$work/out"
printf '<>' | cmp - "$work/out"
env -i "$work/clock"
(ulimit -n 16 && env -i LYREN_MARK=ok "$work/report")
(ulimit -n 16 && env -i "$work/report" pressure)
physical=$(cd "$work" && pwd -P)
ln -s "$work/report" "$run/report-alias"
(cd "$run" && env -i ./report-alias location "$physical/report")
(cd "$run" && env -i PATH="$run" report-alias location "$physical/report")
```

The host launches itself by absolute path, checks empty and literal
arguments and alternates stream and slice I/O on binary data. It checks
descriptor inheritance, file creation, symlink refusal, broken pipes,
a 32768-byte argv, failed exec, an intentional exit 127 and a second wait.
The clock checks progress and subsecond bounds. The report verifies a
2 MiB record across 32 KiB windows, close-on-exec, inherited versus empty
environments, shared and exclusive locks and 64 create/close cycles.
The pressure case leaves one free descriptor and checks cleanup on
failed duplication and an exhausted pipe allocation.
The location cases launch a symlink by relative name and through PATH.
Both must recover the original executable and reject a short destination
or a different out-of-range argument index.

Each invocation below should exit 1 with both streams empty. Repeat
with the listed arguments, one per run.

| Program | Arguments | Reason |
| --- | --- | --- |
| host | `offset`, `count` | Wrapped offset or excessive transfer |
| host | `empty`, `nul`, `large` | Invalid packed vector or path |
| report | `overflow`, `command`, `name` | Seek limit, failed exec, missing NUL |

```
rc=0
env -i "$work/host" offset > "$work/out" 2> "$work/err" || rc=$?
test "$rc" = 1
test ! -s "$work/out"
test ! -s "$work/err"
```

## Worker threads

The [worker suite](../workers/) runs LRP5 programs on macOS and on Linux. Its
README says how to run it on Apple silicon.

## Check malformed images and runtime guards

Build [images.lyr](images.lyr) as a plain native generator. The selector
is one ASCII byte. The generator itself must always succeed for A–N.

```
"$tools/compiler" < "$cases/images.lyr" > "$work/images.b0"
"$tools/lower" < "$work/images.b0" > "$work/images.o"
/usr/bin/ld -arch arm64 -platform_version macos 13.0 13.0 \
  -syslibroot "$sdk" -lSystem -o "$work/images" "$work/images.o"
printf A | "$work/images" > "$work/image.lrp"
rc=0
"$work/link" < "$work/image.lrp" > "$work/image.o" || rc=$?
test "$rc" = 1
test ! -s "$work/image.o"
```

For successful links, use the ld command above with `unit=image` and
run `"$work/image"`. Both streams must stay empty. A rejection means
the linker itself exits 1 with no object bytes.

| Selector | Expected result | Boundary |
| --- | --- | --- |
| A, B | Reject | Repeated or out-of-range final import |
| C, D | Reject | Halt or nonzero Const at the last stub |
| E, F | Reject | Unreachable bad opcode or branch to private PC |
| G, H | Runtime exit 1 | Argument underflow or full stack before clock |
| I, J, K | Runtime exit 1 | Wrapped or out-of-arena scratch slice |
| L | Runtime exit 0 | One byte at the last legal offset |
| M | Runtime exit 0 | Exactly 262144 records |
| N | Reject | 262145 records |

Also truncate each valid table one byte before its B0 header, at 23,
63, 67, 87 and 103 bytes respectively. Each prefix must be rejected.
Changing the fourth tag byte to `6` must also fail before any object
output. So must an LRP4 table relabeled `LRP5`, whose B0 header is then
read as indices.

## Word reader leaf

Compile [words.lyr](words.lyr) alone with the native compiler, lower it
with `darwin_arm64` and link it as above. Each input is a depth and an
offset. The depth adds one frame and one operand per level.

| Input | Hex output | Exit | Probe |
| --- | --- | --- | --- |
| `0 0 ` | 58 01 02 00 00 | 0 | First word |
| `0 4 ` | 58 05 00 00 08 | 0 | Last valid offset |
| `0 5 ` | 58 | 1 | One byte past the end |
| `0 4294967293 ` | 58 | 1 | p + 3 wraps to 0 at 32 bits |
| `1 3 ` | 58 01 05 00 00 | 0 | Unaligned read one frame deeper |
| `252 1 ` | 58 fe 00 00 05 | 0 | The call takes frame 255 |
| `253 1 ` | 58 | 1 | No frame remains |

Lowering the same B0 with the lowerer before the leaf gives the same
results. That lowerer also matched this one with 4070 to 4096 operands
or return slots already in use before main. It also matched with
1, 1221 or 1650 to 1666 fuel units remaining at the call.

## Programs in memory

[loaded.lyr](loaded.lyr) runs the host and the report from their files and
through [lyren-run](../../../lyren/build/native_darwin.md#programs-in-memory).
Status, output and messages must be the same and as expected. This covers the
arguments, a child, the descriptors, the environment, the streams, traps, exit
codes and the name in the report about fuel. Programs without host calls also
run with the buffers of the loader. Their input and output have sizes around
those of the buffers, and one ends with a trap after it has written. Others lose
the reader of their output, which must end them with status 1, or write more
than their file may hold. Then `vmmap` looks at a program that has written one
byte and waits for the next. No memory may be writable and executable, and
SIGTERM must end the program. Another one writes into its own code. At last the
loader has to refuse damaged objects. Use the package from the
[workspace build](../../../lyren/build/native_darwin.md#workspace-integration)
and the linked `host` and `report` with their objects in `work`.

```bash
bash .x/join.sh "$shared/records.lyr" .x/{native_host,test_shell}.lyr "$cases/loaded.lyr" |
  "$work/bind" | "$work/link" > "$work/loaded.o"
/usr/bin/ld -arch arm64 -platform_version macos 13.0 13.0 \
  -syslibroot "$sdk" -lSystem -o "$work/loaded" "$work/loaded.o"
"$work/loaded" "$package/workspace-tools" "$work" "$(mktemp -d)"
```

Expect `Loaded programs passed.` and exit zero. The host checks that it inherits
no descriptor beyond stderr. If the caller holds one open, such as a lock, the
test ends with `expected exit 127`.

## Workspace commands

Follow the [workspace build](../../../lyren/build/native_darwin.md#workspace-integration).
Keep the test entries beside `workspace-tools` so the custom linker can
use its B0 to ELF lowerer. Use a fresh directory for each suite.

```bash
host="lyren/build/native/records.lyr .x/native_host.lyr .x/test_shell.lyr"
bash .x/join.sh $host lyren/build/tests/{check,transcript}.lyr .x/cli_tests.lyr \
  > "$package/cli.lyr"
bash .x/join.sh $host lyren/build/tests/linker.lyr .x/wasi_tests.lyr \
  > "$package/wasi.lyr"
for unit in cli wasi; do
  "$package/bind" < "$package/$unit.lyr" > "$package/$unit.lrp"
  "$package/link" < "$package/$unit.lrp" > "$package/$unit.o"
  /usr/bin/ld -arch arm64 -platform_version macos 13.0 13.0 \
    -syslibroot "$sdk" -lSystem -o "$package/$unit" "$package/$unit.o"
done
"$package/cli" "$package/lyren" "$(mktemp -d)"
"$package/wasi" "$package/lyren" "$(mktemp -d)" --manifest-only
"$package/wasi" "$package/lyren" "$(mktemp -d)" --native-only
"$package/wasi" "$package/lyren" "$(mktemp -d)" --linker-only
```

Expect exit zero in all four runs. The CLI driver checks human and
JSON diagnostics and editor responses and replays three
[transcripts](../../../lyren/build/tests/README.md). The WASI driver's
offline modes check configuration errors, native test failures, last-good
artifacts and literal arguments. The custom linker
must report a direct execution error on an invalid executable. Its valid
output must match the built-in Linux ELF plus a fixed trailer.
