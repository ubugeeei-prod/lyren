# Native Linux replay

`replay` is a standalone Linux x86-64 program. It runs children by exact
path with an empty environment, performs binary file comparisons and
checks the [single-file driver](../native.md). Its only external test
utility is `cat`. The replay [resolves its path](#programs-of-the-system)
before starting the child. The compiler, binder and linker are native Lyren.
B0 and LRP files are build inputs only. No interpreter runs them.

## Run on Linux x86-64

Use a fresh, private, executable staging directory with stdin, stdout
and stderr open. Invoke the program by path so it can launch itself.
With the directory set up as below, run these commands individually.

```
"$dir/replay" self-test "$dir"
"$dir/replay" compare "$dir/lyr" "$dir/replay-lyr"
"$dir/replay" compare "$dir/replay" "$dir/replay-again"
```

The self-test requires these files, with the exact names shown.

| File | Contents in concatenation order |
| --- | --- |
| `bind.lyr` | C0 with its [wide limits](../../bootstrap/c0/wide.files), `process_entry.lyr` |
| `link.lyr` | The [process linker](../../compiler/backends/native/README.md#compact-linux-programs) |
| `single file.lyr` | [C0](../../bootstrap/c0/core.files), `linux_x64.lyr`, `process.lyr`, `lyren/build/native.lyr` |
| `lyr` | LRP1 executable built from `single file.lyr` |
| `replay.lyr` | [replay.lyr](replay.lyr) and what it imports, joined with [join.sh](../../../.x/join.sh) |
| `replay` | LRP2 executable built from `replay.lyr` |

Keep `replay-missing` absent. The test creates or truncates other
`replay*` scratch files in that directory. It checks binary stdin through
cat, exact stdout and stderr, short read buffers, unequal files, missing
input and executable paths, embedded NUL rejection, literal argument
boundaries, an empty final argument and an actual exit 127. It then
builds fresh bind and link with lyr, regenerates both executables, compares
their complete contents and runs the rebuilt lyr on a valid check and a
type error. The latter must exit 1 with empty stdout and `E11@37\n` on
stderr. Success prints `native replay passed` followed by LF and exits 0.
Check the status even if output looks correct. On failure inspect the
reported step and `replay.err` before discarding the directory.

`compare LEFT RIGHT` works without a staging directory. It returns 0 for
equal, 1 for different and 2 for usage or I/O error. It reads two 8 KiB
chunks at a time. As with lyr, runtime traps can also exit 1.

## Prepare the source units

Start from the repository root. Run each command only after the previous
one succeeds. [join.sh](../../../.x/join.sh) empties the lines that hold only a
comment. The driver is still longer than the 135,167 bytes that C0 reads, so the
binder has the [wide limits](../../bootstrap/c0/core/README.md#units-with-more-tokens).
Replay uses the same file to reproduce the executable.

```
dir=$(mktemp -d)
n=lyren/compiler/backends/native
c=lyren/bootstrap/c0
h=lyren/build/native
bash -c '. .x/first_stage.sh && binder wide | dense' > "$dir/bind.lyr"
bash .x/join.sh "$n"/{process_table,linux_{x64,code,records,segments,threads,files,process}}.lyr > "$dir/link.lyr"
bash .x/join.sh "$c/core.files" "$n"/{linux_x64,process}.lyr \
  lyren/build/native.lyr > "$dir/single file.lyr"
bash .x/join.sh "$h/replay.lyr" > "$dir/replay.lyr"
```

### Build the tools on Linux

With `lyr` set to the path of an existing native single-file driver, build
the binder and the linker directly.

```
"$lyr" build "$dir/bind.lyr" > "$dir/bind"
"$lyr" build "$dir/link.lyr" > "$dir/link"
chmod 700 "$dir/bind" "$dir/link"
```

### Build the tools on Apple silicon

Use the native Mac C0 compiler and Darwin lowerer described in
[Darwin ARM64](../../compiler/backends/native/darwin_arm64.md).
Set `mac` to their directory, containing `compiler` and `lower`.
Run the following for `tool=bind` and `tool=link`.

```
"$mac/compiler" < "$dir/$tool.lyr" > "$dir/$tool.b0"
"$mac/lower" < "$dir/$tool.b0" > "$dir/$tool.o"
/usr/bin/ld -arch arm64 -platform_version macos 13.0 13.0 -syslibroot "$(/usr/bin/xcrun --sdk macosx --show-sdk-path)" -lSystem -o "$dir/$tool" "$dir/$tool.o"
```

### Emit Linux executables on either platform

On a Mac, transfer just the six files in the table to the Linux stage
after these commands, preserving execute permission on lyr and replay.
The final header inspection is optional.

```
"$dir/bind" < "$dir/single file.lyr" > "$dir/driver.lrp"
"$dir/link" < "$dir/driver.lrp" > "$dir/lyr"
"$dir/bind" < "$dir/replay.lyr" > "$dir/host.lrp"
"$dir/link" < "$dir/host.lrp" > "$dir/replay"
chmod 700 "$dir/lyr" "$dir/replay"
objdump -p "$dir/replay"
```

## Write another trusted host

Replace the final replay source with a C0 unit defining `main : u32 -> u32`.
Use the same bind and link steps. Ordinary `lyr build` leaves the trapping
import bodies intact. Only bind trusted sources and link trusted images.
This interface grants filesystem and process access with the caller's
permissions. It provides no isolation or timeout.

Call `select_output` before the first `write`. Without it a program writes to
descriptor 0 on Linux and to 1 on macOS.

- `argument i` returns a count and bytes. Index zero names the executable.
- `write_file (path, data)` truncates and writes. `read_file (path, buffer)`
  returns the number read or negative EFBIG if the complete file cannot fit.
  `host_error n` identifies negative Linux errno encoded as u32.
- `spawn (args, stdin_path, stdout_path, stderr_path, executable)` returns
  a pid or negative errno. Use distinct paths. New output files use 0600,
  or 0700 for stdout when executable is true, subject to umask. Existing
  modes are preserved. A failed launch may already have truncated outputs.
- Pass the result once to `wait_process` for `exited code`, `signaled signal`
  or `failed errno` with positive errno. A close-on-exec pipe reports setup
  and exec errors. The library reaps failed launches itself.

For example, a caller can build the argument list with
`arg ("/bin/cat", arg ("a file", no_args))`. There is no
shell expansion, PATH search or implicit argument splitting. Paths allow
4095 bytes and argv allows 32768 bytes including terminators. Neither
accepts embedded NUL. C0's arena, frame and instruction limits apply.
Buffers and argument lists live until exit. Reuse buffers for large files.

The [binder](../../compiler/backends/native/process_entry.lyr) selects LRP2
when it finds a top-level `host_arg` declaration. It checks all five
[LRP1 signatures](../../compiler/backends/native/process.lyr) plus the ten
[host signatures](../../compiler/backends/native/host_process.lyr) before
tree shaking. The private format is ASCII `LRP2`, fifteen relocated
little-endian u32 instruction indices in declaration order across those
two files, then executable B0. The linker validates records and import
indices before output. Types live in the binder only. LRP1 keeps its
original five indices and native routines.

### Records

[records.lyr](records.lyr) gives a driver texts of any length without an allocation in its
arena. A record is a length word and its bytes, and a handle is its address. The store is
an anonymous file, so each record costs calls of the system to write, and again to read.

`lyr` makes and reads tens of thousands of short ones for a workspace: paths, rows, digests
and messages. So it asks for a store with room:
`initialize_store extra room` keeps each record of up to 1,024 bytes in the scratch, until
the room is full. All others go into the file, whose addresses begin behind the scratch.
A driver with room follows two rules:

- It never seeks in the file of the store or gives it to a call of the system.
  `read_store`, `write_store`, `move_store`, `send_store` and `receive_store` take an address
  in either place.
- A process that a fork made has its own copy of the small records, so a new one is unknown
  to the others. [Lanes](../../cli/lanes.lyr) answer through a file of their own.

`initialize_driver` asks for no room. The language server, the editor and the tests use it,
and there each handle stays an offset in the file.
[records.lyr](../tests/records.lyr) of the tests joins, cuts and compares records of both
places.

### Programs of the system

[system.lyr](system.lyr) gives a tool of `lyr` the path of a program of the system, such
as `system_program "git"`. No path of a distribution stands in a source, since NixOS, for
example, has only `sh` in `/bin` and `env` in `/usr/bin`. The search goes in this order:

1. `/usr/bin`, `/bin`, and the directories of the system on NixOS and Guix. They come
   first, so a project that extends `PATH` cannot replace a program of the system.
2. The absolute directories of `PATH`. A relative one would find programs of the project.
3. `/usr/bin/NAME`. Nothing is there, so the start fails and the tool says so.

`system_path` gives the first two as a value of PATH, for a child that starts programs
itself, such as Bash.

A program gets options that GNU and BusyBox share. `environment_value "HOME="` reads one
variable, on Linux from procfs. The package for Nix puts the directories of its own
programs in front of the list.

### A library in front of a unit

The binder checks and compiles each declaration and drops the functions that nothing
calls at the end. A unit can say that its first part is a library of which it needs only
what it uses. Each declaration of the library then stands behind the byte 1, the number
of its bytes and a line break, and the first byte of the unit is a 1. No source has this
byte, so no other unit is one by accident.

A declaration stays if its name is a word anywhere in the unit or in another one that
stays. The first declaration stays in any case, and so does each one with a scope, as the
imports of the host. The others go before the lexer starts, so an error in one of
them stays unseen. The image is the one that the whole library gives. The runtime of a
[generated program](../../generate/program.md#packaged-tools) comes in this form.
A library can have 2,046 declarations. One more is E3 at its mark.

### More than 15 MiB

A process may ask for 16, 32, 64, 128, 256, 512 or 1,024 MiB with a constant beside its
header:

~~~lyren
let env.memory := 15

let host_memory := 256
~~~

The binder writes the size into the [image](../../bootstrap/b0/README.md#memory). C0 has
sent each failed check to the first address past 15 MiB, which such a program has, so the
binder also moves that address and the end of the allocations. Another number is E4 at the
name, and a value that is no number is E11. In a unit
with `host_spawn` each worker has as much, and a spawn looks at all of it. The system gives a page when the program first touches it.
Linux may refuse to start a program that asks for more than the machine has. On Apple
silicon a power of two makes the check of an address as long as it is below 15 MiB: it
tests the bits above the size.

### Timed native suites

The Linux binder accepts an additional declaration
`host_monotonic : u32 -> (u32, u32)` after the complete host imports.
Its presence selects LRP3 with one more index after host_wait.
Pass zero. The implementation calls clock_gettime with CLOCK_MONOTONIC,
returning seconds modulo 2^32 and nanoseconds. A failed read traps.
The [fold benchmark](../../../tests/compiler/fold/measure.lyr) measures
intervals shorter than an hour. Units without this declaration retain
the LRP1 or LRP2 format and original routine layout.

### Folders, links and facts about files

A unit that also has the declarations of
[file_process.lyr](../../compiler/backends/native/file_process.lyr) gets LRP6 if it has
the clock and LRP7 if it has all of
[report_process.lyr](../../compiler/backends/native/report_process.lyr). See the
[table of tags](../native_darwin.md#process-boundary). With
[signal_process.lyr](../../compiler/backends/native/signal_process.lyr) as well, LRP7
becomes LRP8, and
[poll_process.lyr](../../compiler/backends/native/poll_process.lyr) makes that LRP9.
[queue_process.lyr](../../compiler/backends/native/queue_process.lyr) makes it LRPA,
and [ring_process.lyr](../../compiler/backends/native/ring_process.lyr) makes that LRPB.
[socket_process.lyr](../../compiler/backends/native/socket_process.lyr) turns LRPB into LRPC,
[tree_process.lyr](../../compiler/backends/native/tree_process.lyr) LRPC into LRPD,
and [thread_process.lyr](../../compiler/backends/native/thread_process.lyr) LRPD into LRPE.
