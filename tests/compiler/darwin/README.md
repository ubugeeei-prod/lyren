# Darwin arm64 process tests

These suites check on a Mac what no Linux machine can run: the Mach-O programs of
the [process linker](../../../lyren/compiler/backends/native/darwin_arm64.md),
the loader and the tools that are built with them. The job
[mac](../../../.github/CONTRIBUTING.md#a-mac-in-ci) runs all of them. They need only
Bash 3.2 and the command line tools of Xcode, as a new checkout does.

The [Accelerate and Metal cases](linalg/) and [automatic differentiation
cases](autograd/) live here so that changes select the macOS job. Its
existing build steps reach these sources through a compatibility symlink.
Use the paths in this directory for new tests and documentation.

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
`coda_machine`, `coda_next`, `coda_limits`, `coda_workers`, `coda_held`,
`coda_api`, `evidence`, `binders`,
`theorems`, `proofs` and `judgments` run only if you name them. Four words stand for a
group: `sources` for these, `cli` for the five parts of the commands, `others` for the rest
and `every` for all. CI runs the commands one after the other, `others` and the tools of
Coda on a Mac each, and once a week `sources` on a fourth. A runner that gets too many of
them at once stops to answer.

To check the space taken by child streams, run `tables` in a directory with a
128-byte absolute path. The paths of the programs and the buffers for both
streams must fit in the same 1 MiB arena throughout the suite.

```bash
base=$(mktemp -d /private/tmp/lyren.XXXXXXXX)
name=$(printf '%0*d' "$((127 - ${#base}))" 0)
mkdir "$base/$name"
"$run/replay" "$work" "$base/$name" tables
```

| Suite | Program | What it checks |
| --- | --- | --- |
| `tables` | [tables.lyr](tables.lyr), [byte_calls.lyr](byte_calls.lyr) and [fuel.lyr](fuel.lyr) | The [calls of a process](#calls-of-a-process), [malformed images](#malformed-images-and-runtime-guards) and the [word reader](#word-reader-leaf) |
| `loaded` | [loaded.lyr](loaded.lyr) | [Programs in memory](#programs-in-memory) |
| `lifted` | [lifted.lyr](lifted.lyr) | [Calls through Coda](#calls-through-coda) |
| `threads` | [threads.lyr](threads.lyr) | [Programs with threads](#programs-with-threads) |
| `workers` | [replay.lyr](../workers/replay.lyr) | [Worker threads](../workers/) of LRP5 programs, as suite 60 does on Linux |
| `files` | [replay.lyr](../files/replay.lyr) | The [calls for files and folders](../files/), as suite 71 does on Linux |
| `cold`, `warm` | [hosts.lyr](../../../lyren/build/tests/hosts.lyr) | The launcher, the [language server](../../../lyren/lsp/native/README.md#launch-and-test) and the [tool helper](../tools/). `warm` compares a server that has followed edits with fresh ones, which takes as long as the rest |
| `boots` | [boots.lyr](../../../lyren/build/tests/boots.lyr) | What a boot takes over from the install before. It boots a clone of the checkout, so of its last commit |
| `cli_builds`, `cli_examples`, `cli_refusals`, `cli_reports`, `cli_library` | [cli_tests.lyr](../../../.x/cli_tests.lyr) | Diagnostics, editor responses and the [transcripts](../../../lyren/build/tests/README.md), each part in a process of its own |
| `manifest`, `native`, `linker` | [wasi_tests.lyr](../../../.x/wasi_tests.lyr) | Its offline modes: wrong configurations, failed native tests, artifacts that stay and literal arguments, and a linker of the workspace |
| `coda_limits` | [limits.lyr](../coda/next/limits.lyr) | Suite 93 for host calls and limits |
| `coda_workers` | [sampled.lyr](../coda/next/sampled.lyr) | Suite 95, where a Mac only verifies the modules of the workers and runs the programs that wait for a time |
| `coda_held` | [paced.lyr](../coda/next/paced.lyr) | Suite 97 builds the altered tools and checks the last report in the Coda interpreter |
| `coda_machine` | [replay.lyr](../coda/machine/replay.lyr) | Suite 55, the AArch64 model on the graph and machine tables |
| `coda_next`, `coda_api` | [replay.lyr](../coda/next/replay.lyr), [replay.lyr](../coda/api/replay.lyr) | Suites 75 and 84, see [sources through Coda](#sources-through-coda) |
| `evidence`, `binders`, `theorems`, `proofs` | [replay.lyr](../evidence/replay.lyr), [rows.lyr](../evidence/rows.lyr), [theorem_rows.lyr](../evidence/theorem_rows.lyr), [proofs.lyr](../evidence/proofs.lyr) | Suites 20, 35, 92 and 96, see [the dependent checker](#the-dependent-checker) |
| `judgments` | [replay.lyr](../judgments/replay.lyr) | [Suite 45](../judgments/README.md), with the sources in [judgments.files](judgments.files) |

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

[buffered.lyr](buffered.lyr) uses only LRP1. Read one byte from stdin, check
the arguments and reopen the same file by name. Copy 8,191 pairs of
`aB` followed by `a!` to stdout. The `!` fills the 16 KiB buffer. Run
again with `1234567` appended. Switching to stderr flushes the remaining
zero or seven bytes. Write the original `a` to stderr and exit with the
number of bytes beyond the full buffer (0 or 7).

With argument `word`, echo the input byte 80 hex. Write 4,096 copies of
the word D3B2A180 in little-endian order, then write the returned high
byte D3. The last word puts three bytes before the flush and one after it.

[macho_bytes.lyr](macho_bytes.lyr) uses the Mach-O writer directly. An
unaligned 19-byte slice ends at the buffer limit. Check the bytes, the
end positions of this and an empty slice, and the four-byte counts for
a word and an instruction. Counting the instruction emits no bytes.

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
| report | `overflow`, `name` | Seek limit, missing NUL |

## Malformed images and runtime guards

[images.lyr](images.lyr) is a plain native generator. The selector is one ASCII
byte. The generator itself must always succeed for A–Q. A rejection means that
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
| M | Runtime exit 0 | Exactly 655360 records |
| N | Reject | 655361 records |
| O, P | Runtime exit 0, 1 | Fused and plain calls return before Halt or an empty Return |
| Q | Runtime exit 0 | Return over a MiB of Halts to the first Halt |

The linker must also refuse the tables of the four programs above if they end
one byte before the header of the image, at 23, 63, 67 and 135 bytes, and if their tag
is unknown or `LRP5`, whose header is then read as indices.

The standalone fuel test spends 4,999,999,997 steps in a counted loop
and the last three on Read and two Dups. Zero then branches on a NUL
or falls through on A. Both runs must report exhausted fuel, exit 1
and leave stdout empty. Neither Halt nor Write can succeed.

A second loop leaves 32 steps. Two NUL bytes take the shortest path
through a frame move and a Call to Write. The program prints X, returns
and spends its last step on Halt. A nonzero first byte spends four more
steps, leaving zero at Call. A nonzero second byte alone spends three
more, leaving zero at Write. Both failures must report exhausted fuel,
exit 1 and leave stdout empty.

The third loop has 4,099 steps per trip. Its 4,095th record fills the
segment with the constant 1. Sub starts the next segment. After 1,219,809
trips and 2,904 more steps, five remain for Read, Zero, Const, Write and
Halt. A NUL takes this path and prints X. A nonzero byte adds two steps
and exhausts fuel at Write, with exit 1 and empty stdout.

The standalone lowerer also takes two valid B0 images of exactly 65,536
records. Each starts with Halt and has a slot store followed by 31 constants
and a final helper pair. The last pair reads a slot or moves the frame.
Only its first record fits in the store lookahead. Both objects must link
and exit 0. The tests use the [native B0 cases](../native/cases.lyr) and
[helper encodings](../native/helpers.lyr).

The standalone frame result test reads a little-endian frame offset
and a depth selector. It calls a function returning A and another
returning the wrapping sum of 0xffffffff and 67. Each function must
trap one below its retreat of 16 or 4096. With two free return slots,
both preserve the initial frame. With only one slot the first call
must trap. The last call enters at A, bypassing the retreat. Advancing
by 16 then gives 4112 from 4096 and traps from 65535.

The word wrapper writes ABCD to an eight-byte region. The test checks
the final valid index, the next index and a frame underflow. A write at
47 replaces the first byte of the saved result with B. A write at 13
copies A over the remaining scratch bytes. At 0 the write changes the
frame pointer before the result is reloaded and the frame advances.
Changing record 220 from Const 44 to Jump 44 must enter the middle of
the slot store and trap without output on the last valid index.

The two-byte wrapper stores A then B. Check the result, scratch bytes
2, 4, 12 and 13 and bytes 64 through 66. Byte 13 must be zero above
the saved low byte. Writing A at 32 changes the base to
65 and sends B to 66. At 45 it changes the high byte to A. At 40 it
changes the index and at zero it selects a different frame. Both must
trap on the second put. Also reject an initial index of seven in eight
bytes and a quotient of 256.

The two word writes in `word_copies` use the same address register. The
first writes ABCD at 15, leaving BCA at 16 through 18. The second writes
ABCD at 11 through 15 in separate runs. Check both returned addresses and
the seven bytes at 12 through 18, respectively BCDDBCA, ABCDBCA, AAAAACA,
ABABABA and ABCABCA.

The indirect reader uses the first word as a second index. With a
frame of 20 the retreated pointer is four. At base zero the first
read sees that pointer and the second sees seven, the last index
just stored at address four. Also read the index from scratch and
from the saved base. Check both short reads and a frame below 16.

The four row readers use a stride of twelve. Two add a field of four
to an offset of −4. Read the retreated frame, the checked last index,
the saved length and an unaligned word ending at the saved base. Check
all four bytes of the final result, the restored frame and both scratch
words' low bytes. Reject a frame below 16 and a word whose last byte
is exactly at the length, with and without a field.

The byte readers add a wrapping offset of −1 to the first index and
compute 2 + 12 × i for the second. With frame 16 the first read sees
the checked index at 4 and the second sees the saved argument at 40.
Check both results, the restored frame, bytes 4 and 12 and the low bytes
at 32, 36 and 40. With frame 20 the first read sees the temporary
frame pointer at 0. Check a failed retreat, a wrapped index beyond
the length and a second index at the length after a successful write.

The scaled address test calls two functions with opposite operand
orders. A frame of 16 places the saved index at address 32 during
each call. The test prints the returned address, the low byte at
12 and 32 and the restored frame. It checks a wrapping base and
a frame one byte too low.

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
through [lyr-run](../../../lyren/build/native_darwin.md#programs-in-memory).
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

The host checks that it inherits no descriptor beyond stderr. The caller of the
replay may hold some open, such as a lock, so the replay closes 3 to 15 before it
starts a suite.

## Calls through Coda

[lifted.lyr](lifted.lyr) makes a program of [streams.lyr](streams.lyr) twice, with the
process linker and with the [lifter](../../../coda/lift/README.md#on-macos), the passes
and the lowerer of Coda. Both have to give the stated answers: a range that leaves its
bytes ends the program before the system gets anything, a descriptor that is not open
gives -9 and a directory -21, and a file or a pipe comes in as many parts as the system
has.

[piped.c](piped.c) starts a program with a pipe for stderr that nobody reads, once with
`SIGPIPE` ignored and once not. Either way the write gives -32 and the program goes on.
The runner ignores that signal itself, and a program that it starts would inherit this.

Then the object of each is linked with [interrupted.c](interrupted.c), whose `read`,
`write` and `close` fail with `EINTR` at first. The first two go on and the close does
not. With a first stack of 48 KiB and no environment the program of Coda says that it is
out of stack, before it reads. It asks for three pages of 16 KiB below what it has used.
With 64 KiB the answer would depend on the size of the environment.

The [lifted test driver](lifted.lyr) keeps absolute paths and reads back
the three executables it builds to check for `memcpy`. Allow 2 MiB for
the driver so its final child can assemble the arguments even in deep
worktrees. The programs under test keep their own memory declarations.

[opened.lyr](opened.lyr) opens files by name, also as two programs. Each run has a new
directory. A new file has to get the mode that the program asks for, as `stat` tells it,
so the third input of `open` arrives. The eight words for the flags do what they say,
others give -22 and make no file, and a path without its zero octet ends the program
before that. With [opened.c](opened.c) the first two calls of `open` fail with `EINTR`.
The third one tells the flags, the mode and that no other program would get the file.
[outside.lyr](outside.lyr) gets a path that leaves the memory, also over the end of all
addresses, which is a trap even with flags that no call has. [only.lyr](only.lyr) calls
nothing else that can fail.

`lifted` assembles [aliases.coda](aliases.coda) and [fcntl.coda](fcntl.coda) once
each. It checks that [the printer](../../../coda/graph/dis.md) reproduces the exact
source and gives the same `.cw` file to `aarch64_macos`. The first module imports
`open` twice under different names, with a mode and without one. It must create
`made` with mode `640` and open it again.
The second checks `F_SETFD` with `1` and `0` and `F_DUPFD_CLOEXEC` with
`0` and `17`, once against libSystem and once with [fcntl_fixed.c](fcntl_fixed.c),
which reads the third input as a fixed argument from `x2`. It also calls a two-input
alias of `fcntl`. Both runs use the same object file.

[looks.lyr](looks.lyr) looks at files and folders, also as two programs. The size and the
time of a file have to come with both of their words, and `lstat` has to tell of a link
what `stat` tells of the file. Points around the room for an answer show that no call
writes more than it got. A folder comes in several parts, and the byte at the start of
the room stays at the end. A file is no folder, for which macOS gives -22. With
[looks.c](looks.c) the first call of each function fails with `EINTR`, which is the
answer here, since the process linker does not ask again. Five programs of
[alone](alone) call one of the functions each and nothing else that can fail. Each also
runs with bytes that go on at address zero, that end one octet behind the memory, and
that end with it. Only the last ones reach the system.

[changed.lyr](changed.lyr) makes, renames, links and removes files and folders, by path
and below an open folder, also as two programs with the cases of
[changes.lyr](changes.lyr). The shell tells what has become of each file. With
[changed.c](changed.c) the first call of each function fails with `EINTR`. Only `openat`
starts again, and the others give -4. The same file tells the inputs, so the flags, the
mode, the order of two paths and the -2 for the folder where the program runs arrive as
stated. The other ten programs of [alone](alone) call one of these functions each and
get an empty path, with the same three places for the bytes.

[mixed.lyr](mixed.lyr) reads one byte of its input and then a slice. The program of the
process linker gets the bytes right behind the first, and so does the one of Coda, which
reads that byte with a function that keeps none ahead. With [started.c](started.c) it goes
on behind a signal that comes first.

[started.lyr](started.lyr) has the calls that start other programs and those around them,
also as two programs with the cases of [processes.lyr](processes.lyr): pipes and second
numbers with their close-on-exec flags, `fork`, `wait`, `exec` with no variables and a
command with all of them, files without a place, positions, locks, compared arguments,
the choice of a stream, the path of the program and bytes that are read one at a time.
An argument of 350,000 bytes is compared, too, and a range that leaves the memory of the
program traps although the module has pages behind it.
With [started.c](started.c) the first call of each function fails with `EINTR`. Only a
read, `dup2`, `flock` and `waitpid` go on, as in the program of the process linker. The same file
gives answers that only the words of 64 bits tell apart, checks what `fcntl` and
`execve` get, and lets `fcntl` fail, after which a pipe closes both ends and a file closes
its `FILE`. The two programs differ for `SIGPIPE`: the one of Coda leaves it as it is, so
it ends the program and the ones that it starts get it, where the one of the process linker
ignores it. A closed standard output stops neither from starting another program. Eleven
programs of [alone](alone) call one of the new functions each, so each has to declare all
that its call needs. [behind.lyr](behind.lyr) gets the ranges, for a file without a place
and for `execve`.

At last `lyr build` makes programs of [named.lyr](named.lyr), [writes.lyr](writes.lyr)
and [listed.lyr](listed.lyr) in Lyren. They have to take the way through Coda.
The first one writes a file, adds to it and reads it. The second one names the error of
a write to a closed descriptor and to a pipe that nobody reads. The third one lists a
folder and says where a link in it leads.

## Sources through Coda

[coda_machine.files](coda_machine.files) runs suite 55 with `--model`.
It checks the return values and traps from the shared graph tables, then
every row in [runs.txt](../coda/machine/runs.txt). Keep a control there
for modules used in lowerer mutations. For example, `ordered_checks`
requires the entire floating comparison module to lower before a mutation
can test a single export. Linux runs the full suite, including mutations.

[coda_next.files](coda_next.files) and [coda_limits.files](coda_limits.files) list the
sources of [suites 75 and 93](../coda/next/README.md). [coda_api.files](coda_api.files)
lists those of [suite 84](../coda/api/README.md). They run the same tables and controls
as on Linux and print what they counted, even when they pass.
[darwin_units.lyr](../../../lyren/build/tests/darwin_units.lyr) compiles all three on Linux.

Suite 0 has no tools for a Mac. So [bound_unit.lyr](bound_unit.lyr) with the binder stands in
the place of the compiler, and [linked.lyr](linked.lyr) with the linker in that of the
lowerer. Their programs are arm64 Mach-O files, for which
[elf.darwin.lyr](../native/elf.darwin.lyr) stands in the place of the check of an ELF file.

Suites 75 and 93 run a native program for each row that has one on Linux, and so does suite
95 for the programs that wait for a time.
[on_macos.lyr](../coda/next/on_macos.lyr) gives them `aarch64_macos` of the boot in the place of
`x64_linux`. In Program mode the module for Linux passes the checks first and is compiled to
WASI. Then `next_coda` lowers the source again for macOS, and that program runs. Nothing is
left out but the code of x86-64 itself. Suite 84 runs its components in the engine of the
Wasm suite, so it has no native program on either system.

The job on a Mac runs these three weekly and on manual runs. To run them locally,

```bash
"$run/replay" "$work" "$(mktemp -d)" coda_next coda_limits coda_workers coda_held coda_api
```

## The dependent checker

[evidence.files](evidence.files), [binders.files](binders.files),
[theorems.files](theorems.files) and [proofs.files](proofs.files) list the sources of
[suites 20, 35, 92 and 96](../evidence/README.md). The same stand-ins for the compiler and the
lowerer build the checker and the [changed evidence](../evidence/mutations.md) from
the checkout. So a change to the kernel can be replayed here before CI runs it on Linux.
`darwin_units.lyr` compiles these four there as well.

```bash
"$run/replay" "$work" "$(mktemp -d)" evidence binders theorems proofs
```

## Programs with threads

[threads.lyr](threads.lyr) starts programs of Coda with
[threads](../../../coda/system/README.md#threads). The model of [suite 64](../coda/machine/README.md#programs)
has one thread, so nothing else runs this code. It compares with two tables:

- The [runs of the interpreter](../coda/graph/runs.md) that have one end. A race is no end
  of a program, nobody counts its steps, and a run that shows the limit of seven threads or takes
  turns has another one here. A thread whose recursion has no bound gets no program.
- [threads.txt](threads.txt) has what the interpreter has no room for, such as a recursion of
  100,000 calls, a tree of 4,095 calls that all want threads, and 256 threads at once. In the
  module of [bound.lyr](bound.lyr) a thread needs more of the stack than `main`.

Each program runs 20 times as it is and 20 times after all passes. In `bound`
each of 38 functions keeps 190 loads. [Moving](../../../coda/graph/tails.md#values-over-a-call)
two into one would run the lowerer out of slots. [threads.wrong.txt](threads.wrong.txt)
has mistakes in the lowerer, in the form of [wrong_programs.txt](../coda/machine/README.md#programs). Each has to
end as its line says. In `bound_without_thread` the thread gets the stack of `main`, and its
frames overrun even the spare part. None of them compares with the end of the stack, see
[frame.lyr](../../../coda/arch/aarch64/frame.lyr), so a frame reaches the guard page. The
system has no room for the signal there and ends the program with SIGILL, status 132.
The shell reports that signal with process numbers, so only the status is compared.
Their programs get the locks of [spoiling.c](spoiling.c), which change every register that
they may, since those of macOS leave floats and vectors alone. `hum` and
`summed` of [crews](../coda/graph/modules/crews.coda) run with these locks too: they hold a float
and a vector over a `write` and over a `join`. A lowerer that leaves one in its register over a
`join` refuses its own code, so that mistake has no line in the table.

No test shows that a row of the table stops once it has had all its handles. That takes
2^24 threads in one row.

The other checks are scripts, since the order of the threads or the time matters:

- No byte of four threads that write at once is lost, and each `send` stays whole. Four threads
  read an input together, and each byte goes to one of them. An input that fails ends the run. If seven threads trap at once, no byte
  comes twice.
- A run ends while a thread waits for input that never comes, and a question is there before
  its answer.
- A thread that joins itself waits while the others go on.
- With [refusing.c](refusing.c) the system refuses memory, the guard page or the thread. Then a
  `spawn` gives 0 and a later one works again. If it refuses the attributes for new threads or
  their size, or if a join fails, the run ends with status 1.
- In [foreign_threads.coda](foreign_threads.coda) two threads are in a function of C that takes 20
  MiB of its stack, and a third one looks at the arguments of the process.
- A module with [`wait` and `wake`](../../../coda/graph/threads.md#sleep) gets no program.
- The [example](../../../coda/examples/crew.coda) adds 16,000,000 numbers with one thread, two, four and
  eight.
