# Darwin arm64 process tests

These suites check on a Mac what no Linux machine can run: the Mach-O programs of
the [process linker](../../../lyren/compiler/backends/native/darwin_arm64.md),
the loader and the tools that are built with them. The job
[mac](../../../.github/CONTRIBUTING.md#a-mac-in-ci) runs all of them. They need only
Bash 3.2 and the command line tools of Xcode, as a new checkout does.

## Run it

[replay.lyr](replay.lyr) builds every program and runs all suites at the same
time. Boot first, then build it as each native program is built. Use Bash or Zsh
at the root of the checkout.

```bash
./x boot
work=$(dirname "$(cat .work/boot-path)")
run=$(mktemp -d)
bash .x/join.sh lyren/build/native/records.lyr .x/native_host.lyr \
  tests/compiler/darwin/{programs,replay}.lyr |
  "$work/bind" | "$work/link" > "$run/replay.o"
/usr/bin/ld -arch arm64 -platform_version macos 13.0 13.0 \
  -syslibroot "$(/usr/bin/xcrun --sdk macosx --show-sdk-path)" \
  -lSystem -o "$run/replay" "$run/replay.o"
"$run/replay" "$work" "$(mktemp -d)"
```

It prints a line for each suite and `Darwin suites passed.` at the end. A failed
suite shows all its messages and the runner goes on with the others. Names behind
the two directories select suites, such as `tables loaded`. The second directory
must be new. The unit, the table and the object of each program stay there.

| Suite | Program | What it checks |
| --- | --- | --- |
| `tables` | [tables.lyr](tables.lyr) | The [calls of a process](#calls-of-a-process), [malformed images](#malformed-images-and-runtime-guards) and the [word reader](#word-reader-leaf) |
| `loaded` | [loaded.lyr](loaded.lyr) | [Programs in memory](#programs-in-memory) |
| `workers` | [replay.lyr](../workers/replay.lyr) | [Worker threads](../workers/) of LRP5 programs, as suite 60 does on Linux |
| `files` | [replay.lyr](../files/replay.lyr) | The [calls for files and folders](../files/), as suite 71 does on Linux |
| `cold`, `warm` | [hosts.lyr](../../../lyren/build/tests/hosts.lyr) | The launcher, the [language server](../../../lyren/lsp/native/README.md#launch-and-test) and the [tool helper](../tools/). `warm` compares a server that has followed edits with fresh ones, which takes as long as the rest |
| `cli` | [cli_tests.lyr](../../../.x/cli_tests.lyr) | Diagnostics, editor responses and the [transcripts](../../../lyren/build/tests/README.md) |
| `manifest`, `native`, `linker` | [wasi_tests.lyr](../../../.x/wasi_tests.lyr) | Its offline modes: wrong configurations, failed native tests, artifacts that stay and literal arguments, and a linker of the workspace |

The last suites were written for Linux, where a linker and a lowerer write a
program. Here both write an object. So [linked.lyr](linked.lyr) stands in their
place and writes the program that `ld` makes of it. The linker of the workspace
must report a direct execution error on an invalid executable. Its valid output
must match the built-in Linux ELF plus a fixed trailer.

The same tables can go through the
[Linux process linker](../../../lyren/compiler/backends/native/README.md#compact-linux-programs),
built as a native cross-linker. Its output is Linux x86-64 ELF. The host
fixture checks Darwin-specific errno and flags.

## Calls of a process

[host.lyr](host.lyr) and [clock.lyr](clock.lyr) start with the calls through
`host_process.lyr`. The clock supplies only the LRP3 extension. [report.lyr](report.lyr)
uses the record store of the workspace, which imports the full LRP7 signatures.
Their tables must have the tags `LRP2`, `LRP3` and `LRP7`.

The host launches itself by absolute path, checks empty and literal
arguments and alternates stream and slice I/O on binary data. It checks
descriptor inheritance, file creation, symlink refusal, broken pipes,
a 32768-byte argv, failed exec, an intentional exit 127 and a second wait.
It prints exactly `<>` with no newline.

The clock checks progress and subsecond bounds. It is silent, and so is the
report. The report verifies a 2 MiB record across 32 KiB windows, close-on-exec,
inherited versus empty environments, shared and exclusive locks and 64
create/close cycles. It has 16 descriptors, and with `pressure` it leaves one of
them free and checks cleanup on failed duplication and an exhausted pipe
allocation.

With `location` a link starts the report by a relative name and through PATH.
Both must find the file of the program and reject a short destination or
a different argument index that is out of range.

These arguments must end the program with status 1 and both streams empty.

| Program | Arguments | Reason |
| --- | --- | --- |
| host | `offset`, `count` | Wrapped offset or excessive transfer |
| host | `empty`, `nul`, `large` | Invalid packed vector or path |
| report | `overflow`, `command`, `name` | Seek limit, failed exec, missing NUL |

## Malformed images and runtime guards

[images.lyr](images.lyr) is a plain native generator. The selector is one ASCII
byte. The generator itself must always succeed for A–N. A rejection means that
the linker exits 1 with no object bytes. The other images link, and both streams
of the program stay empty.

| Selector | Expected result | Boundary |
| --- | --- | --- |
| A, B | Reject | Repeated or out-of-range final import |
| C, D | Reject | Halt or a constant that is no frame at the last stub |
| E, F | Reject | Unreachable bad opcode or branch to private PC |
| G, H | Runtime exit 1 | Argument underflow or full stack before clock |
| I, J, K | Runtime exit 1 | Wrapped or out-of-arena scratch slice |
| L | Runtime exit 0 | One byte at the last legal offset |
| M | Runtime exit 0 | Exactly 458752 records |
| N | Reject | 458753 records |

The linker must also refuse the tables of the three programs above if they end
one byte before the header of the image, at 63, 67 and 87 bytes, and if their tag
is unknown or `LRP5`, whose header is then read as indices.

## Word reader leaf

[words.lyr](words.lyr) is compiled alone with the native compiler and lowered
with `darwin_arm64`. Each input is a depth and an offset. The depth adds one
frame and one operand per level.

| Input | Hex output | Exit | Probe |
| --- | --- | --- | --- |
| `0 0 ` | 58 01 02 00 00 | 0 | First word |
| `0 4 ` | 58 05 00 00 08 | 0 | Last valid offset |
| `0 5 ` | 58 | 1 | One byte past the end |
| `0 4294967293 ` | 58 | 1 | p + 3 wraps to 0 at 32 bits |
| `1 3 ` | 58 01 05 00 00 | 0 | Unaligned read one frame deeper |
| `1000 1 ` | 58 ea 03 00 05 | 0 | A thousand frames deeper |
| `4033 1 ` | 58 | 1 | One frame more than the smallest ones that fit |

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
loader has to refuse damaged objects.

The host checks that it inherits no descriptor beyond stderr. If the caller of
the replay holds one open, such as a lock, the suite ends with
`expected exit 127`.
