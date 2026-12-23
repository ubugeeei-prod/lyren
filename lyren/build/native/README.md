# Native Linux replay

`replay` is a standalone Linux x86-64 program. It runs children by exact
path with an empty environment, performs binary file comparisons and
checks the [single-file driver](../native.md). Its only external test
utility is `/bin/cat`. The compiler, binder and linker are native Lyren.
B0 and LRP files are build inputs only. No interpreter runs them.

## Run on Linux x86-64

Use a fresh, private, executable staging directory with stdin, stdout
and stderr open. Invoke the program by path so it can launch itself.
With the directory set up as below, run these commands individually.

```
"$dir/replay" self-test "$dir"
"$dir/replay" compare "$dir/lr" "$dir/replay-lr"
"$dir/replay" compare "$dir/replay" "$dir/replay-again"
```

The self-test requires these files, with the exact names shown.

| File | Contents in concatenation order |
| --- | --- |
| `bind.lr` | [C0 sources](../../bootstrap/c0/core/), `process_entry.lr` |
| `link.lr` | `linux_x64.lr`, `linux_process.lr` |
| `single file.lr` | [C0 sources](../../bootstrap/c0/core/), `linux_x64.lr`, `process.lr`, `lyren/build/native.lr` |
| `lr` | LRP1 executable built from `single file.lr` |
| `replay.lr` | `process.lr`, `host_process.lr`, `lyren/build/native/host.lr`, `lyren/build/native/replay.lr` |
| `replay` | LRP2 executable built from `replay.lr` |

Keep `replay-missing` absent. The test creates or truncates other
`replay*` scratch files in that directory. It checks binary stdin through
cat, exact stdout and stderr, short read buffers, unequal files, missing
input and executable paths, embedded NUL rejection, literal argument
boundaries, an empty final argument and an actual exit 127. It then
builds fresh bind and link with lr, regenerates both executables, compares
their complete contents and runs the rebuilt lr on a valid check and a
type error. The latter must exit 1 with empty stdout and `E11@36\n` on
stderr. Success prints `native replay passed` followed by LF and exits 0.
Check the status even if output looks correct. On failure inspect the
reported step and `replay.err` before discarding the directory.

`compare LEFT RIGHT` works without a staging directory. It returns 0 for
equal, 1 for different and 2 for usage or I/O error. It reads two 8 KiB
chunks at a time. As with lr, runtime traps can also exit 1.

## Prepare the source units

Start from the repository root. Run each command only after the previous
one succeeds. The [input filter](bind_input.lr) removes indentation,
whole-line comments and spaces that separate no two tokens from the
driver before binding. Replay uses the same
filtered file to reproduce the executable.

```
dir=$(mktemp -d)
n=lyren/compiler/backends/native
c=lyren/bootstrap/c0/core
h=lyren/build/native
cat "$c"/{lexer,image,signatures,expressions,variants,emit,clauses}.lr "$n/process_entry.lr" > "$dir/bind.lr"
cat "$n/linux_x64.lr" "$n/linux_process.lr" > "$dir/link.lr"
cat "$c"/{lexer,image,signatures,expressions,variants,emit,clauses}.lr \
  "$n"/{linux_x64,process}.lr lyren/build/native.lr > "$dir/driver.lr"
cp "$h/bind_input.lr" "$dir/trim.lr"
cat "$n/process.lr" "$n/host_process.lr" "$h/host.lr" "$h/replay.lr" > "$dir/replay.lr"
```

### Build the tools on Linux

With `lr` set to the path of an existing native single-file driver, build
the binder, linker and private input filter directly.

```
"$lr" build "$dir/bind.lr" > "$dir/bind"
"$lr" build "$dir/link.lr" > "$dir/link"
"$lr" build "$dir/trim.lr" > "$dir/trim"
chmod 700 "$dir/bind" "$dir/link" "$dir/trim"
```

### Build the tools on Apple silicon

Use the native Mac C0 compiler and Darwin lowerer described in
[Darwin ARM64](../../compiler/backends/native/darwin_arm64.md).
Set `mac` to their directory, containing `compiler` and `lower`.
Run the following for `tool=bind`, `tool=link` and `tool=trim`.

```
"$mac/compiler" < "$dir/$tool.lr" > "$dir/$tool.b0"
"$mac/lower" < "$dir/$tool.b0" > "$dir/$tool.o"
/usr/bin/ld -arch arm64 -platform_version macos 13.0 13.0 -syslibroot "$(/usr/bin/xcrun --sdk macosx --show-sdk-path)" -lSystem -o "$dir/$tool" "$dir/$tool.o"
```

### Emit Linux executables on either platform

On a Mac, transfer just the six files in the table to the Linux stage
after these commands, preserving execute permission on lr and replay.
The final header inspection is optional.

```
"$dir/trim" < "$dir/driver.lr" > "$dir/single file.lr"
"$dir/bind" < "$dir/single file.lr" > "$dir/driver.lrp"
"$dir/link" < "$dir/driver.lrp" > "$dir/lr"
"$dir/bind" < "$dir/replay.lr" > "$dir/host.lrp"
"$dir/link" < "$dir/host.lrp" > "$dir/replay"
chmod 700 "$dir/lr" "$dir/replay"
objdump -p "$dir/replay"
```

## Write another trusted host

Replace the final replay source with a C0 unit defining `main : u32 -> u32`.
Use the same bind and link steps. Ordinary `lr build` leaves the trapping
import bodies intact. Only bind trusted sources and link trusted images.
This interface grants filesystem and process access with the caller's
permissions. It provides no isolation or timeout.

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

The [binder](../../compiler/backends/native/process_entry.lr) selects LRP2
when it finds a top-level `host_arg` declaration. It checks all five
[LRP1 signatures](../../compiler/backends/native/process.lr) plus the ten
[host signatures](../../compiler/backends/native/host_process.lr) before
tree shaking. The private format is ASCII `LRP2`, fifteen relocated
little-endian u32 instruction indices in declaration order across those
two files, then executable B0. The linker validates records and import
indices before output. Types live in the binder only. LRP1 keeps its
original five indices and native routines.

### Timed native suites

The Linux binder accepts an additional declaration
`host_monotonic : u32 -> (u32, u32)` after the complete host imports.
Its presence selects LRP3 with one more index after host_wait.
Pass zero. The implementation calls clock_gettime with CLOCK_MONOTONIC,
returning seconds modulo 2^32 and nanoseconds. A failed read traps.
The [fold benchmark](../../../tests/compiler/fold/measure.lr) measures
intervals shorter than an hour. Units without this declaration retain
the LRP1 or LRP2 format and original routine layout.

## Run units concurrently

[schedule.lr](schedule.lr) runs units 0 to N - 1 of a host program in
their own processes, at most W at a time. It needs only the LRP2 imports,
so it binds on Linux and Darwin alike. The program defines three hooks,
each given the caller's context bytes: `unit_waits (context, i, j)` for
an edge to an earlier unit j, `unit_run (context, i)` for the work and
its exit code, and `unit_failed (context, i, status)`, which writes the
reason for a raw wait status to stderr. `schedule_units N W PREFIX
CONTEXT` returns the lowest failed unit, or N when every unit passed.

- Each pair is asked once before any unit starts and kept as a bit, so
  N is at most 1,024. A literal allocates every time C0 evaluates it, so
  read anything costly into the context first.
- A unit starts once every unit it waits for has passed. Index order is
  always a serial order, and W = 1 runs the units one at a time in it.
- Unit i writes its streams to `PREFIXi.out` and `PREFIXi.err`. The
  caller copies them to its own stdout and stderr in index order, so each
  stream carries exactly the bytes of a serial run.
- Nothing after the lowest failed unit is shown and no later unit starts.
  A later unit that already ran beside it leaves only its files.
- A monitor process waits for each unit and exits with a code that names
  its slot. The caller's wait for any child therefore identifies the unit
  even after a trap, an early exit or an exec. The caller must have no
  other children while the call runs.
- Every started process is reaped before the call returns. The scratch
  files remain for the caller. There is no timeout, and no unit runs on
  a thread.

The [scheduler test](../tests/schedule.lr) forces overlap, the worker
bound, edges and the failure order through marker files rather than
timing. The native replay runs it as suite 51 and runs every suite through
the scheduler, as [its schedule](../../../tests/compiler/schedule.lr) says.
