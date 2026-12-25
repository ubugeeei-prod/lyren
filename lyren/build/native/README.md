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
"$dir/replay" compare "$dir/lyren" "$dir/replay-lyren"
"$dir/replay" compare "$dir/replay" "$dir/replay-again"
```

The self-test requires these files, with the exact names shown.

| File | Contents in concatenation order |
| --- | --- |
| `bind.lyr` | [C0 sources](../../bootstrap/c0/core/), `process_entry.lyr`, without their comment lines |
| `link.lyr` | The [process linker](../../compiler/backends/native/README.md#compact-linux-programs) |
| `single file.lyr` | [C0 sources](../../bootstrap/c0/core/), `linux_x64.lyr`, `process.lyr`, `lyren/build/native.lyr` |
| `lyren` | LRP1 executable built from `single file.lyr` |
| `replay.lyr` | [replay.lyr](replay.lyr) and what it imports, joined with [join.sh](../../../.x/join.sh) |
| `replay` | LRP2 executable built from `replay.lyr` |

Keep `replay-missing` absent. The test creates or truncates other
`replay*` scratch files in that directory. It checks binary stdin through
cat, exact stdout and stderr, short read buffers, unequal files, missing
input and executable paths, embedded NUL rejection, literal argument
boundaries, an empty final argument and an actual exit 127. It then
builds fresh bind and link with lyren, regenerates both executables, compares
their complete contents and runs the rebuilt lyren on a valid check and a
type error. The latter must exit 1 with empty stdout and `E11@37\n` on
stderr. Success prints `native replay passed` followed by LF and exits 0.
Check the status even if output looks correct. On failure inspect the
reported step and `replay.err` before discarding the directory.

`compare LEFT RIGHT` works without a staging directory. It returns 0 for
equal, 1 for different and 2 for usage or I/O error. It reads two 8 KiB
chunks at a time. As with lyren, runtime traps can also exit 1.

## Prepare the source units

Start from the repository root. Run each command only after the previous
one succeeds. C0 reads at most 122,879 bytes, so the binder loses its comment
lines here. The [input filter](bind_input.lyr) removes comments, indentation
and spaces that separate no two tokens from the driver before binding. Lines
keep their indentation from one that can open a
[block](../../.x/spec/s0/blocks.md) on, up to the next declaration,
because their columns tell its steps apart. Replay uses the same
filtered file to reproduce the executable.

```
dir=$(mktemp -d)
n=lyren/compiler/backends/native
c=lyren/bootstrap/c0/core
h=lyren/build/native
sed '/^[[:space:]]*\/\//d' "$c"/{layout,lexer,modules,image,signatures,expressions,variants,emit,clauses}.lyr "$n/process_entry.lyr" > "$dir/bind.lyr"
bash .x/join.sh "$n"/{process_table,linux_{x64,code,records,segments,threads,files,process}}.lyr | sed '/^[[:space:]]*\/\//d' > "$dir/link.lyr"
cat "$c"/{layout,lexer,modules,image,signatures,expressions,variants,emit,clauses}.lyr \
  "$n"/{linux_x64,process}.lyr lyren/build/native.lyr > "$dir/driver.lyr"
cp "$h/bind_input.lyr" "$dir/trim.lyr"
bash .x/join.sh "$h/replay.lyr" > "$dir/replay.lyr"
```

### Build the tools on Linux

With `lyren` set to the path of an existing native single-file driver, build
the binder, linker and private input filter directly.

```
"$lyren" build "$dir/bind.lyr" > "$dir/bind"
"$lyren" build "$dir/link.lyr" > "$dir/link"
"$lyren" build "$dir/trim.lyr" > "$dir/trim"
chmod 700 "$dir/bind" "$dir/link" "$dir/trim"
```

### Build the tools on Apple silicon

Use the native Mac C0 compiler and Darwin lowerer described in
[Darwin ARM64](../../compiler/backends/native/darwin_arm64.md).
Set `mac` to their directory, containing `compiler` and `lower`.
Run the following for `tool=bind`, `tool=link` and `tool=trim`.

```
"$mac/compiler" < "$dir/$tool.lyr" > "$dir/$tool.b0"
"$mac/lower" < "$dir/$tool.b0" > "$dir/$tool.o"
/usr/bin/ld -arch arm64 -platform_version macos 13.0 13.0 -syslibroot "$(/usr/bin/xcrun --sdk macosx --show-sdk-path)" -lSystem -o "$dir/$tool" "$dir/$tool.o"
```

### Emit Linux executables on either platform

On a Mac, transfer just the six files in the table to the Linux stage
after these commands, preserving execute permission on lyren and replay.
The final header inspection is optional.

```
"$dir/trim" < "$dir/driver.lyr" > "$dir/single file.lyr"
"$dir/bind" < "$dir/single file.lyr" > "$dir/driver.lrp"
"$dir/link" < "$dir/driver.lrp" > "$dir/lyren"
"$dir/bind" < "$dir/replay.lyr" > "$dir/host.lrp"
"$dir/link" < "$dir/host.lrp" > "$dir/replay"
chmod 700 "$dir/lyren" "$dir/replay"
objdump -p "$dir/replay"
```

## Write another trusted host

Replace the final replay source with a C0 unit defining `main : u32 -> u32`.
Use the same bind and link steps. Ordinary `lyren build` leaves the trapping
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
becomes LRP8.
