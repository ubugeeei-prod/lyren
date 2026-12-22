# Darwin arm64 process tests

Start at the repository root with the native compiler, lowerer, binder
and process linker from [Build lr](../../../lyren/build/native_darwin.md#build-lr).
Keep `tools`, `native`, `sdk` and the absolute private `work` from that build.
Use Bash or Zsh with error checking. Discard output from any failed step.
Run the [LRP1 checks](../../../lyren/build/native_darwin.md#acceptance-replay)
with the same linker.

## Bind and link

The common prefix ends at `host_process.lr`. The clock fixture supplies
only the LRP3 extension. The report fixture uses the full LRP4 signatures
and the shared workspace record store.

```
cases=tests/compiler/darwin
shared=lyren/build/native
cat "$native"/{process,host_process}.lr > "$work/imports.lr"
cat "$work/imports.lr" "$shared/host.lr" "$cases/host.lr" > "$work/host.lr"
cat "$work/imports.lr" "$cases/clock.lr" > "$work/clock.lr"
cat "$work/imports.lr" "$native/report_process.lr" "$shared/records.lr" \
  "$cases/report.lr" > "$work/report.lr"
```

Repeat with `unit=host`, `unit=clock` and `unit=report`. Expect tags
`LRP2`, `LRP3` and `LRP4` respectively.

```
"$work/bind" < "$work/$unit.lr" > "$work/$unit.lrp"
head -c 4 "$work/$unit.lrp"
"$work/link" < "$work/$unit.lrp" > "$work/$unit.o"
/usr/bin/ld -arch arm64 -platform_version macos 13.0 13.0 \
  -syslibroot "$sdk" -lSystem -o "$work/$unit" "$work/$unit.o"
```

The same tables can go through a native cross-linker built from
`linux_x64.lr` followed by `linux_process.lr`. Its output is Linux x86-64
ELF. The host fixture checks Darwin-specific errno and flags.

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
environments and 64 create/close cycles.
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

## Check malformed images and runtime guards

Build [images.lr](images.lr) as a plain native generator. The selector
is one ASCII byte. The generator itself must always succeed for A–N.

```
"$tools/compiler" < "$cases/images.lr" > "$work/images.b0"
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
| M | Runtime exit 0 | Exactly 65536 records |
| N | Reject | 65537 records |

Also truncate each valid table one byte before its B0 header, at 23,
63, 67 and 83 bytes respectively. Each prefix must be rejected. Changing
the fourth tag byte to `5` must also fail before any object output.

## Workspace commands

Follow the [workspace build](../../../lyren/build/native_darwin.md#workspace-integration).
Keep the test entries beside `workspace-tools` so the custom linker can
use its B0 to ELF lowerer. Use a fresh directory for each suite.

```bash
for unit in "check cli" "linker wasi"; do
  set -- $unit
  cat "$package/api.lr" .x/test_shell.lr "lyren/build/tests/$1.lr" \
    ".x/$2_tests.lr" > "$package/$2.lr"
  "$package/bind" < "$package/$2.lr" > "$package/$2.lrp"
  "$package/link" < "$package/$2.lrp" > "$package/$2.o"
  /usr/bin/ld -arch arm64 -platform_version macos 13.0 13.0 \
    -syslibroot "$sdk" -lSystem -o "$package/$2" "$package/$2.o"
done
"$package/cli" "$package/lr" "$(mktemp -d)"
"$package/wasi" "$package/lr" "$(mktemp -d)" --manifest-only
"$package/wasi" "$package/lr" "$(mktemp -d)" --native-only
"$package/wasi" "$package/lr" "$(mktemp -d)" --linker-only
```

Expect exit zero in all four runs. The CLI driver checks human and
JSON diagnostics and editor responses. The WASI driver's offline modes
check configuration errors, native test failures, last-good artifacts
and literal arguments. The custom linker
must report a direct execution error on an invalid executable. Its valid
output must match the built-in Linux ELF plus a fixed trailer.
