# Standalone lyr on Apple silicon

The [single-file driver](native.md) runs as a native arm64 Mach-O
executable. Copy just `lyr` to an empty directory. It uses libSystem and
needs no PATH, adjacent compiler, VM, Rust adapter or SDK at runtime.

| Invocation | Successful result |
| --- | --- |
| `lyr check FILE` | Silent C0 analysis, including fragments |
| `lyr build FILE > program` | Static Linux x86-64 ELF |
| [Native tool pair](#build-a-mac-program) | Darwin arm64 object for ld |

The **host** is macOS. The shared `lyr build` command is a **cross-build**.
Run its output on Linux x86-64. The Mach-O emitter remains a separate
native tool. The [process linker](#process-boundary) also supports
LRP2 through LRP7 for trusted tools. For repository tasks, build the
[workspace package](#workspace-integration) below.

## Build lyr

Take the native compiler and lowerer of a boot. They are `c0` and `darwin_arm64`
in its `workspace-tools`. Use a shell which stops on errors and discard any output
of a failed tool. Run this from the repository root.

```sh
work=$(mktemp -d)
boot=$(dirname "$(cat .work/boot-path)")/workspace-tools
ln -s "$boot/c0" "$work/compiler"
ln -s "$boot/darwin_arm64" "$work/lower"
```

Keep the standalone Darwin lowerer's declarations up to its plain B0
entry. Append the host module and process entry in that order. The binder
and driver use the same core files as Linux. [join.sh](../../.x/join.sh) empties
the lines that hold only a comment. The driver is still longer than the 122,879
bytes that C0 reads, so the binder has the
[wide limits](../bootstrap/c0/core/README.md#units-with-more-tokens).

```
set -e
tools=$work
core=lyren/bootstrap/c0/core
native=lyren/compiler/backends/native
sdk=$(xcrun --sdk macosx --show-sdk-path)
cat "$native"/{darwin_macho,darwin_helpers,darwin_segment}.lyr > "$work/arm64.lyr"
sed '/^let main :/,$d' "$native/darwin_arm64.lyr" >> "$work/arm64.lyr"
cat "$native/darwin_host.lyr" >> "$work/arm64.lyr"
bash .x/join.sh "$core"/{layout_wide,lexer,modules,image,signatures,expressions,variants,emit,clauses}.lyr \
  "$native/process_entry.lyr" > "$work/bind.lyr"
bash .x/join.sh "$native/memory.lyr" "$work/arm64.lyr" \
  "$native"/{process_table,darwin_threads,darwin_files,darwin_sockets,darwin_process}.lyr > "$work/link.lyr"
bash .x/join.sh "$core"/{layout,lexer,modules,image,signatures,expressions,variants,emit,clauses}.lyr \
  "$native"/{linux_x64,process}.lyr lyren/build/native.lyr > "$work/lyr.lyr"

PATH= "$tools/compiler" < "$work/bind.lyr" > "$work/bind.b0"
PATH= "$tools/lower" < "$work/bind.b0" > "$work/bind.o"
/usr/bin/ld -arch arm64 -platform_version macos 13.0 13.0 \
  -syslibroot "$sdk" -lSystem -o "$work/bind" "$work/bind.o"
PATH= "$tools/compiler" < "$work/link.lyr" > "$work/link.b0"
PATH= "$tools/lower" < "$work/link.b0" > "$work/link.o"
/usr/bin/ld -arch arm64 -platform_version macos 13.0 13.0 \
  -syslibroot "$sdk" -lSystem -o "$work/link" "$work/link.o"

PATH= "$work/bind" < "$work/lyr.lyr" > "$work/lyr.link"
PATH= "$work/link" < "$work/lyr.link" > "$work/lyr.o"
otool -hrv "$work/lyr.o"
lyr="$work/lyr"
/usr/bin/ld -arch arm64 -platform_version macos 13.0 13.0 \
  -syslibroot "$sdk" -lSystem -o "$lyr" "$work/lyr.o"
otool -L "$lyr"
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
src=lyren/compiler/examples/example.lyr
PATH= "$tools/compiler" < "$src" > "$work/sample.b0"
PATH= "$tools/lower" < "$work/sample.b0" > "$work/sample.o"
/usr/bin/ld -arch arm64 -platform_version macos 13.0 13.0 \
  -syslibroot "$sdk" -lSystem -o "$work/sample" "$work/sample.o"
env -i PATH= "$work/sample" > "$work/out"
printf 'A\n' | cmp - "$work/out"
```

For repeated builds, the same process linker can buffer both tools'
standard streams. The five unused imports remain rooted by the binder.
Neither tool needs arguments. This optional step leaves the ordinary
lowerer's input format and the resulting program's I/O unchanged.

```
bash .x/join.sh "$native/process.lyr" \
  "$core"/{layout,lexer,modules,image,signatures,expressions,variants,emit,clauses,b0_entry}.lyr \
  > "$work/fast-c0.lyr"
cat "$native"/{process,darwin_macho,darwin_helpers,darwin_segment,darwin_arm64}.lyr \
  > "$work/fast-lower.lyr"
"$work/bind" < "$work/fast-c0.lyr" > "$work/fast-c0.link"
"$work/link" < "$work/fast-c0.link" > "$work/fast-c0.o"
/usr/bin/ld -arch arm64 -platform_version macos 13.0 13.0 \
  -syslibroot "$sdk" -lSystem -o "$work/fast-c0" "$work/fast-c0.o"
"$work/bind" < "$work/fast-lower.lyr" > "$work/fast-lower.link"
"$work/link" < "$work/fast-lower.link" > "$work/fast-lower.o"
/usr/bin/ld -arch arm64 -platform_version macos 13.0 13.0 \
  -syslibroot "$sdk" -lSystem -o "$work/fast-lower" "$work/fast-lower.o"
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
PATH= "$work/bind" < "$work/lyr.lyr" > "$work/repeat.link"
cmp "$work/lyr.link" "$work/repeat.link"
PATH= "$work/link" < "$work/repeat.link" > "$work/repeat.o"
cmp "$work/lyr.o" "$work/repeat.o"
cat "$native/linux_x64.lyr" "$native/lower_entry.lyr" > "$work/elf.lyr"
"$tools/compiler" < "$work/elf.lyr" > "$work/elf.b0"
"$tools/lower" < "$work/elf.b0" > "$work/elf.o"
/usr/bin/ld -arch arm64 -platform_version macos 13.0 13.0 \
  -syslibroot "$sdk" -lSystem -o "$work/elf" "$work/elf.o"
"$work/elf" < "$work/sample.b0" > "$work/reference"
cp "$src" "$work/a file.lyr"
env -i PATH= "$lyr" check "$work/a file.lyr" < "$lyr" > "$work/out" 2> "$work/err"
test ! -s "$work/out"
test ! -s "$work/err"
env -i PATH= "$lyr" build "$work/a file.lyr" > "$work/out" 2> "$work/err"
test ! -s "$work/err"
cmp "$work/reference" "$work/out"
printf 'let main : u32 -> u32 := | _ -> write 256' > "$work/trap.lyr"
env -i PATH= "$lyr" check "$work/trap.lyr"
```

Check the status and both streams. A directory exercises a read failure
after open. Closing stdout tests a write failure without Linux's /dev/full.
The process linker must reject a plain image and a truncated table before
writing any object bytes.

```
printf 'let main : u32 -> u32 := | _ -> false' > "$work/bad.lyr"
rc=0
env -i PATH= "$lyr" build "$work/bad.lyr" > "$work/out" 2> "$work/err" || rc=$?
test "$rc" = 1
test ! -s "$work/out"
printf 'E11@37\n' | cmp - "$work/err"
rc=0
"$lyr" checkx "$src" > "$work/out" 2> "$work/err" || rc=$?
test "$rc" = 2
test ! -s "$work/out"
printf 'usage: lyr check FILE | lyr build FILE > ELF\n' | cmp - "$work/err"
rc=0
"$lyr" check "$work/missing" > "$work/out" 2> "$work/err" || rc=$?
test "$rc" = 3
test ! -s "$work/out"
printf 'lyr: cannot open input, errno 2\n' | cmp - "$work/err"
rc=0
"$lyr" check "$work" > "$work/out" 2> "$work/err" || rc=$?
test "$rc" = 3
test ! -s "$work/out"
printf 'lyr: IO error\n' | cmp - "$work/err"
rc=0
"$lyr" build "$src" >&- 2> "$work/err" || rc=$?
test "$rc" = 3
printf 'lyr: IO error\n' | cmp - "$work/err"
rc=0
"$work/link" < "$work/sample.b0" > "$work/out" || rc=$?
test "$rc" = 1
test ! -s "$work/out"
head -c 23 "$work/lyr.link" > "$work/short"
rc=0
"$work/link" < "$work/short" > "$work/out" || rc=$?
test "$rc" = 1
test ! -s "$work/out"
```

The [import probe](tests/native_process.lyr) echoes binary input, checks
repeated EOF, changes descriptors with pending bytes and exits with the
byte count modulo 251. Try an empty first argument in place of `a` too.
With only `bad_arg`, `bad_index` or `bad_fd` it must trap with status 1.

```
cat "$native/process.lyr" lyren/build/tests/native_process.lyr > "$work/probe.lyr"
"$work/bind" < "$work/probe.lyr" > "$work/probe.link"
"$work/link" < "$work/probe.link" > "$work/probe.o"
/usr/bin/ld -arch arm64 -platform_version macos 13.0 13.0 \
  -syslibroot "$sdk" -lSystem -o "$work/probe" "$work/probe.o"
head -c 16385 "$work/lyr.o" > "$work/data"
rc=0
env -i PATH= "$work/probe" a "$work/data" > "$work/out" 2> "$work/err" || rc=$?
test "$rc" = 70
cmp "$work/data" "$work/out"
printf '<>' | cmp - "$work/err"
```

## Process boundary

[darwin_process.lyr](../compiler/backends/native/darwin_process.lyr) consumes
the same trusted process images as Linux. Each begins with a four-byte
tag, little-endian u32 instruction indices in declaration order and one
executable B0 image. Use the current binder for signature checks and
tree shaking. The linker validates the complete B0 payload before
redirecting distinct entries to private offsets beyond the PC table. Each of them
is the first record of a function, a Const with the size of its
[frame](../bootstrap/c0/core/calling-convention.md#frames) below zero.
Ordinary branches cannot name those extra entries. The table alone
cannot establish source types or prove that a PC denotes a function.
The linker takes an image of [458,752 instructions](../bootstrap/b0/README.md#length).
The header in [memory.lyr](../compiler/backends/native/memory.lyr) gives it
the memory for that.

The runtime saves argc and argv before calling libSystem. It checks the
operand stack, argument index and literal bounds before comparing bytes.
It opens one input read-only and leaves closing it to process exit.
LRP1 keeps two 16 KiB buffers beyond the return stack, outside B0 memory.
Open, read and write retry EINTR. Flush handles short writes, runs on
descriptor changes, Halt, traps and explicit exits, and reports failures
with status 3. SIGPIPE is ignored. Reporting an I/O error on stderr is
best effort. A process without fuel exits 1 after a line such as
`lyr: Out of fuel after 20 billion steps` on stderr. Other traps print nothing. Keep the
[plain checks](../compiler/backends/native/darwin_arm64.md#focused-checks)
separate from these process tests.

| Tag | Indices | Additional declarations |
| --- | ---: | --- |
| LRP1 | 5 | `process.lyr` |
| LRP2 | 15 | `host_process.lyr` |
| LRP3 | 16 | `host_monotonic` |
| LRP4 | 21 | All of `report_process.lyr`, including the clock |
| LRP5 | 25 | LRP4 and all of `thread_process.lyr` |
| LRP6 | 28 | LRP3 and all of `file_process.lyr` |
| LRP7 | 33 | LRP4 and all of `file_process.lyr` |
| LRP8 | 34 | LRP7 and `signal_process.lyr` |
| LRP9 | 35 | LRP8 and `poll_process.lyr` |
| LRPA | 36 | LRP9 and `queue_process.lyr` |
| LRPB | 37 | LRPA and `ring_process.lyr` |
| LRPC | 38 | LRPB and `socket_process.lyr` |
| LRPD | 41 | LRPC and `tree_process.lyr` |
| LRPE | 45 | LRPD and all of `thread_process.lyr` |

### A budget

The memory of a program says [how long it may run](../bootstrap/b0/README.md#memory). A
trusted tool that starts a program which may never end puts eight bytes in front of the
tag, for both linkers: `LRF0` and a little-endian u32, the budget in billions of
instructions from 1 to 5,120. The program is the same apart from that number and the one
in its message. [process_table.lyr](../compiler/backends/native/process_table.lyr) reads
them. The linkers refuse a budget for LRP5 and LRPE, since each worker has the one of its
memory. [Mutation tests](../test/mutation.md#the-full-dialect) stop changed programs so.

### Extra routines

[darwin_host.lyr](../compiler/backends/native/darwin_host.lyr) emits the extra
routines before B0 layout and records each libSystem call for relocation.
LRP2 and later use single-byte B0 streams. A Read leaves the next byte
for `host_read` and a Write drains before fork or descriptor replacement.
Use the slice operations for bulk I/O. These programs have the caller's
file and process permissions and no timeout. Bind only trusted sources.

- `host_arg` returns the full length, copies up to capacity and returns
  negative EINVAL for a bad index. Region and slice violations trap.
- Host imports return negative **Darwin** errno encoded in u32.
  LRP1 `open_arg` still returns positive errno. `host_open` accepts 0, 1,
  2, 193 (exclusive create), 577 (create or truncate) and 1089 (append). Use 133120 to
  read or 133697 to create or truncate with nonblocking I/O and no final
  symlink. Other flags return negative EINVAL.
  Paths and packed argument vectors require a final NUL within 1–32768
  bytes. The caller must exclude interior NULs from individual fields.
- Files opened by `host_open` and both pipe ends close across exec.
  For these single-threaded hosts, `pipe` is followed by two `fcntl` calls.
  A setup failure closes both ends and returns negative errno and zero.
  `host_dup` uses `dup2`. `host_wait` returns raw wait status. Open, slice
  transfers, dup and wait retry EINTR. Close never retries.
- `host_exec` uses the exact path, passes an empty environment and restores
  the stack on failure. `host_command` does the same with the initial
  environment.
- `host_monotonic` returns low seconds and nanoseconds from CLOCK_MONOTONIC.
  `host_memfd` validates the label, then uses an unlinked `tmpfile` and
  F_DUPFD_CLOEXEC. It needs temporary storage and two free descriptors
  during creation. It provides seekable data storage without Linux memfd
  execution semantics. `host_seek` traps on results at or above 2 GiB.
  `host_scratch` stores one checked arena slice. Zero length retrieves it.
- `host_lock` is `flock` on an open file. Both systems use the same numbers:
  1 for a shared lock, 2 for an exclusive one, 8 to release it, and 4 more to
  get an error at once instead of waiting. The error is EWOULDBLOCK, 35 here
  and 11 on Linux. The lock belongs to the open file, so a forked child and a
  duplicate share it. It ends when the last of them closes the file.
- In Darwin LRP4, LRP5 and from LRP7 on, `host_arg (4294967295, buffer)` with a 4096-byte
  buffer asks `proc_pidpath` for the current executable. Check for a
  positive byte count below 4096 and a leading slash before using it.
  Other buffer sizes at that index still return negative EINVAL.

### Files and folders

LRP6 and LRP7 add the calls of
[file_process.lyr](../compiler/backends/native/file_process.lyr) for folders, links and
what the system knows about a file. Their routines are in
[darwin_files.lyr](../compiler/backends/native/darwin_files.lyr) here and in
[linux_files.lyr](../compiler/backends/native/linux_files.lyr) on Linux. The records of
`host_stat` and `host_entries` are those of the system, and the first octet of an answer
tells which system that is. `host_open` also takes the flags 1089 of Linux, to write at
the end of a file. A program with these calls cannot have workers, which the binder
refuses. [Suite 71](../../tests/compiler/files/README.md) runs all of them.

### Signals

LRP8 adds `host_signal` of
[signal_process.lyr](../compiler/backends/native/signal_process.lyr). A program that
draws on a terminal blocks the signals of the terminal and asks for them between two
frames. The wait for one is also its pause. Linux has `rt_sigtimedwait` for that. Here
the program sleeps in `poll`, looks with `sigpending` and takes the signal with
`sigwait`, so one that comes during the pause is seen at its end. The number of SIGTSTP
is 20 on both systems, although macOS counts it as 18.

### Waiting

LRP9 adds `host_poll` of
[poll_process.lyr](../compiler/backends/native/poll_process.lyr), which is `poll` on both
systems. It blocks until a descriptor can go on or a time is over, so an event loop
needs no other wait. The programs of users have it, see
[turns](../generate/turns.md#tasks-that-wait-for-the-host). It does not retry after a
signal, because the caller knows how much of the time is left.

LRPA adds `host_queue` of
[queue_process.lyr](../compiler/backends/native/queue_process.lyr), which keeps the
descriptors between two waits. It is epoll on Linux. Here each request answers ENOSYS,
78, and the program goes on with `host_poll`.

LRPB adds `host_ring` of
[ring_process.lyr](../compiler/backends/native/ring_process.lyr), the rings of io_uring
on Linux. Here each request answers ENOSYS too, and the program reads its files itself.

LRPC adds `host_socket` of
[socket_process.lyr](../compiler/backends/native/socket_process.lyr), the calls for
connections, by their numbers on Linux.
[darwin_sockets.lyr](../compiler/backends/native/darwin_sockets.lyr) asks libSystem for the
same. It turns an address into the form that macOS has, sets by hand what Linux takes with
`socket`, and asks for the error of a connection before it connects again, since a second
`connect` does not tell it here. The errors keep their numbers.

### Below an open folder

LRPD adds the three calls of
[tree_process.lyr](../compiler/backends/native/tree_process.lyr): open a folder, remove a
file and remove a folder, each by a name below a folder that is open. They are `openat`
and `unlinkat` on both systems. The routine here puts -2 in place of -100, the number that
Linux has for the folder in which the program runs. With them a program can empty a folder
in which others put links meanwhile, see
[program_tree.lyr](../generate/program_tree.lyr).

### Worker threads

LRP5 and LRPE run [scoped workers](../compiler/backends/native/workers.md) by the same
rules as on Linux. A worker is a POSIX thread here, and its routines are in
[darwin_threads.lyr](../compiler/backends/native/darwin_threads.lyr).

## Workspace integration

Use the native binder, linker, emitter prefix and SDK from
[Build lyr](#build-lyr). Start at the repository root. Keep the package
in a fresh private directory on a trusted filesystem. The builder uses
system utilities on PATH and the macOS command line tools. It binds every
unit with the wide layout, and its own first line asks for memory.

```bash
package=$(mktemp -d)
cp "$work"/{link,arm64.lyr} "$package/"
bash .x/join.sh "$core"/{layout_wide,lexer,modules,image,signatures,expressions,variants,emit,clauses}.lyr \
  "$native"/{process_entry,process}.lyr > "$package/bind.lyr"
bash .x/join.sh lyren/cli/memory.lyr lyren/build/native/records.lyr \
  .x/{native_host,build_steps,workspace}.lyr \
  .x/{darwin_sources,darwin_units,coda_tools}.lyr \
  .x/{darwin_coda,darwin_pack,reuse,workers}.lyr \
  > "$package/pack.lyr"
"$work/bind" < "$package/bind.lyr" > "$package/bind.lrp"
"$package/link" < "$package/bind.lrp" > "$package/bind.o"
/usr/bin/ld -arch arm64 -platform_version macos 13.0 13.0 \
  -syslibroot "$sdk" -lSystem -o "$package/bind" "$package/bind.o"
"$package/bind" < "$package/pack.lyr" > "$package/pack.lrp"
"$package/link" < "$package/pack.lrp" > "$package/pack.o"
/usr/bin/ld -arch arm64 -platform_version macos 13.0 13.0 \
  -syslibroot "$sdk" -lSystem -o "$package/pack" "$package/pack.o"
"$package/pack" "$package" "$sdk" /usr/bin/ld 4 direct
env -i PATH="$package" lyr --help
env -i "$package/lyr" run check
cmp .work/dev/bootstrap/compiler.b0 "$core/compiler.b0"
```

The [builder](../../.x/darwin_pack.lyr) binds the compiler and lowerer as
buffered native processes. It reproduces the checked-in compiler image,
then builds the [shared filters](../../.x/workspace.lyr), editor, toolchain
and workspace driver. Their [list](../../.x/darwin_units.lyr) gives the text
of each unit, which a [suite](tests/darwin_units.lyr) also compiles on Linux
in CI. Each filter is also a buffered LRP1 process, as on Linux.
Plain lowering would read and write one byte per system call. On a busy Mac
a plain [input filter](trim/trim.lyr) took 3.7 seconds for the driver's
source, and the buffered one takes 0.03 seconds.

### Filters through Coda

A filter only reads and writes bytes, so the boot makes it with
[Coda](../../coda/README.md) and does not need `link` for it. C0 writes its
image, [lift](../../coda/lift/README.md) reads that as a module, the
[passes](../../coda/graph/README.md#optimize-a-module) improve it, and
[program](../../coda/arch/aarch64/README.md#programs) writes the object file.
[coda_tools.lyr](../../.x/coda_tools.lyr) has these steps and the list of the
passes, also for [Linux](../../coda/arch/x64/README.md#the-tools-of-a-boot). The
driver, the editor and the language server call the host. They still take `bind` and
`link`.

Before the first filter, `bind` and `link` make Coda's three programs and
`c0_wide`. Then these make themselves again, because Coda's code is several times
as fast. The second ones stay in the directory `coda` of the install, and the next
boot takes them over if C0, Coda and its passes have the same texts. If Coda has
changed, a boot makes only these four again and
[compares them](../bootstrap/b0/native/README.md#reuse) before it builds a tool.

If Coda refuses a filter, the boot makes it with `bind` and `link` and says so:

```text
Coda refuses lsp_check: program unsupported size
```

#### A pass that is too much

For a large filter one pass alone can be more than `optimize` takes in one
[request](../../coda/graph/README.md#size-of-a-request). No pass needs another one to
be right, so the boot, on Linux too, goes on without this one and says so each time it
makes the filter:

```text
Coda leaves ranges out of next_generate: unsupported size
```

The filter does the same and is a little larger and slower. Any other refusal still
stops Coda for this filter, and so does one of the whole list `all`, before its first
pass. [tool_sizes.lyr](../../.x/tool_sizes.lyr) still limits the size.

If a tool does something wrong, find out first whether Coda is the reason. This
builds everything with `bind` and `link` and leaves the other install beside it:

```sh
LYREN_BOOT_DIRECT=1 ./x boot
```

Run the tool again. If it is right now, the fault is in the lifter, in a pass or
in the lowerer. The [comparison of both ways](tests/README.md) can narrow it down
to an input. The next `./x boot` without the variable goes back to the install
with Coda.

### How the boot is built

The builder runs `bind` and `link` for every process, so
[boot.sh](../../.x/boot.sh) builds the two as buffered processes too, with a
plain pair that it uses only for this. The seed lowers that pair. The plain
programs write to a pipe, where a system call per byte costs little. On a file
it takes most of the time of a boot. `bind` has the
[wide layout](../bootstrap/c0/core/README.md#units-with-more-tokens), which the
next dialect's filters need. It writes the same table as the ordinary layout
for every unit that fits both. The Linux bootstrap checks that all other units
fit the ordinary limits.

Once the input filter is ready, workers build the other tools at the same
time. Each takes its next tool from a queue, has its own record file and
writes distinct outputs. `./x boot --jobs N` limits their number, from 1 to
64. The default is the number of processors, and the files are the same for
every N. After a failure no worker starts another tool. The builder waits for
all of them before it builds `lyr-tools`, which embeds the digest of
`check`. A failed worker prevents publication.

On a terminal, `./x boot` draws its five steps as strings, with the time of
each step and the active tools. Several tools can be in flight at once. A
failed step names the tools that were active, and the last 20 lines of its
diagnostics follow. `.work/x.log` has the full log. Set `NO_COLOR=1` or
redirect stderr to get a plain log. Redirect stdout to capture the absolute
path. The log is plain then too.

[ui.sh](../../.x/ui.sh) follows the log for `./x boot`, and
[strings.sh](../../.x/strings.sh) draws. The first boot has no program in Lyren
yet, so this stays shell. The tasks have the same picture from
[.x/display](../../.x/display), which the boot compiles to `task_display` in its
install. Change both when the picture changes. The work runs in the background, so
drawing never delays it. A signal stops the work and restores the cursor.
A string swings as a standing wave. Each finished tool sets the swing to its
maximum and picks another partial. The swing loses 4 % with every frame.

After a change, run a boot in a terminal with Bash 3.2
(`/bin/bash .x/boot.sh`) and with a later Bash. Try Ctrl-C, Ctrl-Z, a window
of 40 columns and `LC_ALL=C`, which gives an ASCII form. Look at the raw
output with `script -q FILE ./x boot`. Do the same with `./x check` after a change
to the display of the tasks. [Its test](tests/display.lyr) draws without a terminal,
so it says nothing about signals and the settings of one.

### The painter

Once the binder and the linker work, the boot compiles the program in
[.x/lyre](../../.x/lyre) and keeps it as `.work/lyre` for later runs. It paints
the strings as a lyre, for the boot and for tasks with three to ten strings.
[lyre.sh](../../.x/lyre.sh) sends it the state of the strings, one command per
line, and waits for each frame. For the tasks
[lyre.lyr](../../.x/display/lyre.lyr) does so. The window needs 80 columns and 20 rows, and
the picture grows with it up to 27 rows. The display draws the plain strings until
the painter has finished a trial run, because macOS can hold up the first start of a
program for seconds. It goes back to them if there is no room, if the locale has no
braille dots or if the painter ends or gives no answer for three seconds.

Each string is a loop of 96 samples that solves the wave equation. Tools pluck
it at different places, and the bridge passes a part of the wave on to the
neighbors. A run of the painter needs [worker threads](#worker-threads), because
a process has fuel for some twenty frames only.

The lyre is a solid that the painter turns and lights in each frame:

| File | Content |
| --- | --- |
| [strings.lyr](../../.x/lyre/strings.lyr) | The region with its parts, and the wave on each string |
| [camera.lyr](../../.x/lyre/camera.lyr) | Numbers with a sign, sines, and how the lyre stands |
| [model.lyr](../../.x/lyre/model.lyr) | Balls for horns, yoke and rim, lines of wood for the board, points for the shell |
| [solid.lyr](../../.x/lyre/solid.lyr) | Samples with a light and a depth, one for each braille dot |
| [picture.lyr](../../.x/lyre/picture.lyr) | Strings, dust and rings as dots, in front of the solid or behind it |
| [cells.lyr](../../.x/lyre/cells.lyr) | The character and the two colors of each cell |
| [painter.lyr](../../.x/lyre/painter.lyr) | The commands, the frame and the bytes for the terminal |

The light of a surface depends only on its normal, so each material is a table that
is made once. A full cell shows a letter as dense as its light on a ground of its
color. A cell at the edge shows the quarters that the lyre covers. The strings are
braille and keep the ground behind them. A terminal with 256 colors gets four lights
of five hues, and one with fewer the letters alone. A frame costs 2 to 3 ms on an M5.
While the lyre sways, every second frame keeps the samples of the last one.

A run that succeeds plays to its end: the lines finish their turn into the lyre,
it turns around once while a hand runs over all strings, they ring, and the hand
comes to rest on them. This takes about a second and a half. A line of input or
Ctrl-C skips the rest, and the status stays 0. After a failure the string breaks and
the color leaves the lyre within half a second. Then the plain strings come back,
because they leave room for the messages. `LYREN_MOTION=reduced` never shows a lyre.

[test.lyr](../../.x/lyre/test.lyr) checks the wave, the output against a small
terminal and the picture at rest. Use `$native`, `$sdk` and `$work` with the
binder and the linker from [Build lyr](#build-lyr).

```
{ echo 'let env.memory := 8'
  cat "$native"/{process,host_process,report_process,thread_process}.lyr \
    .x/lyre/{strings,camera,model,solid,picture,cells,painter,test}.lyr; } |
  "$work/bind" | "$work/link" > "$work/lyre.o"
/usr/bin/ld -arch arm64 -platform_version macos 13.0 13.0 \
  -syslibroot "$sdk" -lSystem -o "$work/lyre" "$work/lyre.o"
"$work/lyre" 3</dev/null 4>/dev/null 5>/dev/null |
  sed 's/ *$//' | cmp - .x/lyre/still.txt
```

### Playing

[play.sh](../../.x/play.sh) reads the keyboard and the mouse while the boot
runs, and the painter plucks the strings that they meet. Tasks can read the
keyboard themselves, so only the boot does this. It must not lose or invent
input:

- Every key other than a string's number is kept. At the end it goes back to
  the terminal with `TIOCSTI`, in front of what is typed later. The shell first
  tries this with one byte and leaves the keyboard alone if it fails.
- A number that follows other text or is followed by more within 0.4 seconds
  belongs to that text.
- Ctrl-C and Ctrl-Z are signals as before, and drop the kept text as the
  terminal does.
- The terminal sends the mouse only after it has told the position of the
  cursor. The same question at the end shows that no report is left on its way.
- A report can arrive in parts. Its first part waits for the rest and is never
  taken for text.
- If the painter stops, the shell restores the terminal. If the shell is
  killed, the painter switches the mouse off and the cursor on.

After a change, move the mouse over the strings, press numbers and type a
command during a boot. Do this once more with Ctrl-Z and `fg`, with Ctrl-C, and
with `kill -9` for `.work/lyre` and for the shell. The prompt must read the
command, and `stty -a` must show `icanon` and `echo`.

The builder links `bind` and `link` into `workspace-tools/`, where they build
[next-dialect programs](../generate/program.md#packaged-tools).

The private `lyr` symlink appears last. Keep it with
`workspace-tools/`. Rebuild into a new directory when the tools change.
The adjacent `.id` files supply cache keys for trusted executables.

The host selects arm64 Mach-O for native profiles, and routes `native` and
`aarch64_macos` profiles with `optimize := true` through Coda (`lift`,
`optimize`, and `aarch64_macos`), falling back to `darwin_arm64` on refusal.
`lyr build FILE` and `lyr exec --native FILE` likewise compile units in
the [direct Coda fragment](../coda/README.md) through `next_coda`, `optimize`,
and `aarch64_macos` to a Mach-O object linked by the system linker, falling
back to `next_generate`, `bind`, and `link` on refusal.
Explicit Linux profiles still cross-compile to ELF.

### Programs in memory

A generated B0 program, such as a test or a configuration, runs once and needs
neither the SDK nor the system linker. macOS scans each new program file
before its first start, often for longer than the program runs. So the
driver lowers the image and starts [lyr-run](native/tools/darwin_run.lyr),
which calls the program from memory.

- `lyr-run NAME ARGUMENT...` reads the program on descriptor 3 and closes
  it. Four little-endian words come first: the length of the object, the two
  halves of its digest, and 1 if the program can have buffers, otherwise 0.
  The driver's cache keys use the same digest.
- A program with another length or digest, one that is no arm64 Mach-O object,
  or another last word is refused as damaged before anything of it runs. The
  loader then writes a message to stderr and exits with 126.
- The loader gives each library call of the object a stub behind it, with the
  address from `dlsym`. The memory is writable until then. Afterwards it is
  executable and no longer writable. macOS allows no memory that is both.
- A generated program reads and writes one byte with each system call. If the
  last word is 1, the loader gives it buffers instead, 16,352 bytes for its
  input and 16,384 for its output. It writes the output when that is full,
  before it reads more input, and after the program has ended, also with a trap.
  A signal that ends the program drops what the buffer holds.
  If a write fails, the status is 1. This needs streams that nobody else uses
  before the program ends. The driver asks for it, since each of these programs
  gets its input as a file of its own and leaves its output in another one. The
  changed programs of a [mutation test](../test/mutation.md#the-full-dialect)
  have the last word 0, for `link` gives them buffers of their own.
- The program gets NAME as its name and has its arguments, its environment,
  its streams and its exit status to itself. A signal ends it as it ends a
  linked program. Only `proc_pidpath` tells the difference, since the file of
  the process is the loader.

No object is kept, so an old one cannot run. The rows of an evaluated
configuration are kept. Their key holds the source with everything that
makes a program of it, up to the lowerer, and the loader and the name of the
entry, `_main`.

`lyr --linked COMMAND` links these programs instead and runs them from
`.work/linked`, named by the digest of the image. Each path goes to stderr, and
the file stays for a profiler or a debugger. On Linux the same option writes
the ELF file.

The [loader test](../../tests/compiler/darwin/#programs-in-memory) runs the
same objects from files and from memory.

### Command shim

The [command shim](native/tools/darwin_sys.lyr) changes directory and calls
`execv` with the selected path and original arguments.

Run the [Darwin replay](../../tests/compiler/darwin/#run-it) to test the
diagnostics, configurations, projects, custom linkers and the language server of
a boot. The job [mac](../../.github/CONTRIBUTING.md#a-mac-in-ci) does it for main.
