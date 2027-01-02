# Standalone lyr on Apple silicon

The [single-file driver](native.md) runs as a native arm64 Mach-O executable using only
`libSystem` (no `PATH`, compiler, VM, Rust adapter, or SDK needed at runtime). On macOS,
`lyr check FILE` runs silent C0 analysis (including fragments), `lyr build FILE > program`
**cross-builds** static Linux x86-64 ELF, and the [native tool pair](#build-a-mac-program)
emits arm64 Mach-O objects for `ld`. The [process linker](#process-boundary) supports
`LRP2`–`LRP7` for trusted tools; for repository tasks, see
[Workspace integration](#workspace-integration).

## Build lyr

Run these blocks in the same Bash session at the repository root on
Apple silicon with the macOS SDK and command line tools. Use a successful
local boot or set `LYREN_NEXT_TOOLS` to its `workspace-tools` directory.
If the boot path is missing or stale, run `./x boot --jobs 1` first.

Ask [the boot script](../../.x/boot.sh) for the same binder and linker
sources that it compiles on a Mac. The script applies
[`dense`](../../.x/first_stage.sh) once to each complete unit so the
process modules also fit within plain C0's 122,879-byte limit. The
[wide binder](../bootstrap/c0/core/README.md#units-with-more-tokens)
then accepts the larger driver. The [shim generator](../../.x/darwin_units.lyr)
reads only the Mach-O and host modules before its four tool modules.

```bash
set -eo pipefail
boot=${LYREN_NEXT_TOOLS:-$(dirname "$(cat .work/boot-path)")/workspace-tools}
boot=$(cd "$boot" && pwd)
mkdir -p .work
work=$(mktemp -d "$PWD/.work/darwin.XXXXXXXX")
printf 'Work directory %s\n' "$work"
ln -s "$boot/c0" "$work/compiler"
ln -s "$boot/darwin_arm64" "$work/lower"
core=lyren/bootstrap/c0/core
native=lyren/compiler/backends/native
sdk=$(xcrun --sdk macosx --show-sdk-path)
link_arm64() { /usr/bin/ld -arch arm64 -platform_version macos 13.0 13.0 \
  -syslibroot "$sdk" -lSystem -o "$1" "$2"; }

bash .x/boot.sh --mac-units "$work" --tools "$boot"
bash .x/join.sh "$core"/{layout,lexer,modules,image,signatures,expressions,variants,emit,clauses}.lyr \
  "$native"/{linux_x64,process}.lyr lyren/build/native.lyr > "$work/lyr.lyr"

for t in bind link; do
  PATH= "$work/compiler" < "$work/$t.lyr" > "$work/$t.b0"
  PATH= "$work/lower" < "$work/$t.b0" > "$work/$t.o"
  link_arm64 "$work/$t" "$work/$t.o"
done
PATH= "$work/bind" < "$work/lyr.lyr" > "$work/lyr.link"
PATH= "$work/link" < "$work/lyr.link" > "$work/lyr.o"
otool -hrv "$work/lyr.o"
lyr="$work/lyr"
link_arm64 "$lyr" "$work/lyr.o"
otool -L "$lyr"
```

Expect an arm64 `MH_OBJECT` with 12 external branch relocations and a
driver linked only against `libSystem`. If a compiler stops before linking,
inspect the redirected output for its error code and byte offset.

## Build a Mac program

Keep compilation and lowering separate so rejections (written to redirected stdout by plain
C0) stop before lowering:

```sh
src=lyren/compiler/examples/example.lyr
PATH= "$work/compiler" < "$src" > "$work/sample.b0"
PATH= "$work/lower" < "$work/sample.b0" > "$work/sample.o"
link_arm64 "$work/sample" "$work/sample.o"
env -i PATH= "$work/sample" > "$work/out" && printf 'A\n' | cmp - "$work/out"
```

For repeated builds, optionally link buffered LRP1 versions (`fast-c0` from `process.lyr` +
core + `b0_entry.lyr`; `fast-lower` from `process.lyr` + `darwin_{macho,helpers,segment,leaves,arm64}.lyr`)
through `$work/bind` and `$work/link`; their `.b0` and `.o` outputs match byte-for-byte.

### Acceptance replay

Verify determinism (`bind`/`link` repeat on `lyr.lyr`), cross-built ELF parity (build
`linux_x64.lyr` + `lower_entry.lyr` as a Mac executable and compare against
`env -i PATH= "$lyr" build "$work/a file.lyr"`), silent `check` on spaces/unrelated stdin
and `write 256`, and error cases:

| Input / condition | Exit | Stdout | Stderr |
| --- | ---: | --- | --- |
| `lyr build` on `let main : u32 -> u32 := \| _ -> false` | `1` | empty | `E11@37` |
| `lyr checkx "$src"` | `2` | empty | `usage: lyr check FILE \| lyr build FILE > ELF` |
| `lyr check "$work/missing"` | `3` | empty | `lyr: cannot open input, errno 2` |
| `lyr check "$work"` (directory) or `lyr build "$src" >&-` (closed stdout) | `3` | empty | `lyr: IO error` |
| `$work/link` on plain `sample.b0` or 23-byte truncated `lyr.link` | `1` | empty | — |

Build the [import probe](tests/native_process.lyr) (`process.lyr` + `native_process.lyr`
via `bind`/`link`/`ld`): running `probe a "$work/data"` (`16,385` bytes from `lyr.o`; also
test empty arg `""`) must exit `70` (`16385 mod 251`), echo `$work/data`, and print `<>`
on stderr; `bad_arg`, `bad_index`, or `bad_fd` alone must trap with exit `1`.

## Process boundary

[darwin_process.lyr](../compiler/backends/native/darwin_process.lyr) consumes the same
trusted images as Linux (`4`-byte tag, LE `u32` instruction indices in declaration order,
executable B0 payload up to [655,360 instructions](../bootstrap/b0/README.md#length) using
[memory.lyr](../compiler/backends/native/memory.lyr)). After full B0 validation, it
redirects distinct entries (each a function's opening negative-frame `Const`; see
[frames](../bootstrap/c0/core/calling-convention.md#frames)) to private offsets beyond the
PC table.

Runtime saves `argc`/`argv`, checks stack/index/literal bounds, keeps two `16` KiB buffers
in LRP1 outside B0 memory, retries `EINTR` on open/read/write, flushes on descriptor
changes/Halt/trap/exit (failure exits `3`), ignores `SIGPIPE`, and reports fuel exhaustion
as `lyr: Out of fuel after 20 billion steps` on stderr (exit `1`; other traps are silent).
Keep [plain checks](../compiler/backends/native/darwin_arm64.md#focused-checks) separate.

| Tag | Indices | Added declarations |
| --- | ---: | --- |
| `LRP1` / `LRP2` / `LRP3` | `5` / `15` / `16` | `process.lyr` / `host_process.lyr` / `host_monotonic` |
| `LRP4` / `LRP5` | `21` / `25` | `report_process.lyr` (+ clock) / `LRP4` + `thread_process.lyr` |
| `LRP6` / `LRP7` | `28` / `33` | `LRP3` + `file_process.lyr` / `LRP4` + `file_process.lyr` |
| `LRP8` / `LRP9` / `LRPA` | `34` / `35` / `36` | `LRP7` + `signal` / + `poll` / + `queue` (`_process.lyr`) |
| `LRPB` / `LRPC` / `LRPD` / `LRPE` | `37` / `38` / `41` / `45` | + `ring` / + `socket` / + `tree` / + `thread_process.lyr` |

### A budget

Prepending `LRF0` + LE `u32` (`1`–`5,120` billion instructions) before the tag overrides
the [memory-based fuel budget](../bootstrap/b0/README.md#memory) on both linkers
([process_table.lyr](../compiler/backends/native/process_table.lyr)). `darwin_arm64`,
`lower` and `filter` take the same eight bytes before an image. Each worker of `LRP5` and
`LRPE` gets the same budget as the program. All 32 bits set mean no limit: the program then
has no charge of fuel. On a Mac a `CMP` that sets only the flags and a `NOP` stand in the
places of the charges, so its layout stays. `lyr` writes that for
[programs that a user builds](next.md#steps). Another budget is used by [mutation tests](../test/mutation.md#the-full-dialect).

### Extra routines

[darwin_host.lyr](../compiler/backends/native/darwin_host.lyr) emits host routines before
B0 layout and records `libSystem` relocations (`LRP2`+ use single-byte B0 streams; use
slice ops for bulk I/O; bind trusted sources only):
- `host_arg` returns full length, copies up to capacity, `-EINVAL` on bad index; in
  `LRP4`, `LRP5`, and `LRP7`+, `host_arg (4294967295, buf4096)` queries `proc_pidpath`
  (require `0 < len < 4096` and leading `/`).
- Host imports return negative **Darwin** errno in `u32` (`LRP1` `open_arg` returns
  positive errno). `host_open` accepts flags `0`, `1`, `2`, `193` (O_EXCL create), `577`
  (create/trunc), `1089` (append), `133120` (nonblock nofollow read), `133697` (nonblock
  nofollow create/trunc); others return `-EINVAL`. Paths/argv need trailing NUL within
  `1`–`32768` bytes.
- Opened files and pipes set `FD_CLOEXEC`; `host_dup` uses `dup2`; `host_wait` returns raw
  status; open/slice/dup/wait retry `EINTR` (close does not). `host_exec` uses empty env;
  `host_command` inherits initial env.
- `host_monotonic` reads `CLOCK_MONOTONIC`; `host_memfd` uses unlinked `tmpfile` +
  `F_DUPFD_CLOEXEC` (needs temp storage + 2 free fds); `host_seek` traps `>= 2` GiB;
  `host_scratch` stores/retrieves one arena slice.
- `host_lock` uses `flock` (`1` shared, `2` exclusive, `8` unlock, `+4` nonblock;
  `EWOULDBLOCK` is `35` on macOS, `11` on Linux).

### Files and folders

`LRP6`/`LRP7` add [file_process.lyr](../compiler/backends/native/file_process.lyr)
([darwin_files.lyr](../compiler/backends/native/darwin_files.lyr) vs.
[linux_files.lyr](../compiler/backends/native/linux_files.lyr)): `host_stat`/`host_entries`
prefix OS-tagged records, `host_open` accepts Linux append `1089`, workers are disallowed.
Tested in [Suite 71](../../tests/compiler/files/README.md).

### Signals, waiting, and open-folder ops

- **`LRP8` (`host_signal`)**: [signal_process.lyr](../compiler/backends/native/signal_process.lyr)
  sleeps in `poll`, checks `sigpending`, drains via `sigwait`; `SIGTSTP` maps to `20` on
  both OSes (macOS native `18`). Requests `3`-`6` serve
  [`env.std.process.signal`](../std/signal.md): block `SIGHUP`, `SIGINT` and `SIGTERM`
  alone if each has its usual action, where `SIGHUP` can be ignored too, let them through, take one, and give a descriptor that
  becomes readable with the next one (`signalfd` on Linux, a kqueue here, with the names of
  `LRPD` and `LRPE`).
- **`LRP9`–`LRPC`**: `host_poll` ([poll_process.lyr](../compiler/backends/native/poll_process.lyr),
  no `EINTR` retry; see [turns](../generate/turns.md#tasks-that-wait-for-the-host));
  `host_queue` ([queue_process.lyr](../compiler/backends/native/queue_process.lyr)) and
  `host_ring` ([ring_process.lyr](../compiler/backends/native/ring_process.lyr)) return
  `ENOSYS` (`78`); `host_socket` ([socket_process.lyr](../compiler/backends/native/socket_process.lyr)
  via [darwin_sockets.lyr](../compiler/backends/native/darwin_sockets.lyr)) translates Linux
  socket constants/addresses and queries connect error before retrying. Its call 32 is the
  `ioctl` of [`env.std.terminal`](../std/terminal.md).
- **`LRPD` (`tree_process.lyr`)**: [tree_process.lyr](../compiler/backends/native/tree_process.lyr)
  wraps `openat`/`unlinkat` (maps Linux `AT_FDCWD` `-100` to macOS `-2`; see
  [program_tree.lyr](../generate/program_tree.lyr)).

### Worker threads

`LRP5` and `LRPE` run [scoped workers](../compiler/backends/native/workers.md) on POSIX
threads via [darwin_threads.lyr](../compiler/backends/native/darwin_threads.lyr).

## Workspace integration

Using `$work/bind`, `$work/link`, and `$sdk` from [Build lyr](#build-lyr)
in a private directory on a trusted filesystem:

```bash
package=$(mktemp -d); cp "$work/link" "$package/"
bash .x/join.sh "$core"/{layout_wide,lexer,modules,image,signatures,expressions,variants,emit,clauses}.lyr \
  "$native"/{process_entry,process}.lyr > "$package/bind.lyr"
bash .x/join.sh lyren/cli/memory.lyr lyren/build/native/records.lyr \
  .x/{native_host,build_steps,workspace,darwin_sources,darwin_units,coda_tools}.lyr \
  .x/{darwin_pack,workers,coda_queue,early_tools,reuse}.lyr > "$package/pack.lyr"
"$work/bind" < "$package/bind.lyr" > "$package/bind.lrp"
"$package/link" < "$package/bind.lrp" > "$package/bind.o" && link_arm64 "$package/bind" "$package/bind.o"
"$package/bind" < "$package/pack.lyr" > "$package/pack.lrp"
"$package/link" < "$package/pack.lrp" > "$package/pack.o" && link_arm64 "$package/pack" "$package/pack.o"
"$package/pack" "$package" "$sdk" /usr/bin/ld 4 direct
env -i PATH="$package" lyr --help && env -i "$package/lyr" task check
cmp .work/dev/bootstrap/compiler.b0 "$core/compiler.b0"
```

[darwin_pack.lyr](../../.x/darwin_pack.lyr) reproduces `compiler.b0`, then builds buffered
LRP1 [shared filters](../../.x/workspace.lyr), editor, toolchain, and driver (units listed
in [darwin_units.lyr](../../.x/darwin_units.lyr) and compiled on Linux in
[tests/darwin_units.lyr](tests/darwin_units.lyr); buffering cut [trim.lyr](trim/trim.lyr)
on the driver from `3.7` s to `0.03` s).

### Filters through Coda

Byte-stream filters compile via [Coda](../../coda/README.md): C0 ->
[lift](../../coda/lift/README.md) -> [passes](../../coda/graph/README.md#optimize-a-module)
-> [aarch64 program](../../coda/arch/aarch64/README.md#programs) (steps in
[coda_tools.lyr](../../.x/coda_tools.lyr), also for
[Linux](../../coda/arch/x64/README.md#the-tools-of-a-boot)). Host-calling binaries (driver,
editor, LSP) go through Coda behind `M`, falling back to `bind` + `link` on refusal
(`Coda refuses lsp_check: program unsupported size`). Bootstrap order matches
[Linux](../bootstrap/b0/native/README.md#coda-in-a-boot): first `bind`/`link` build full-to-S0
filters, Coda's lifter/lowerer, and `c0_wide`, then the unified queue runs.

#### A pass that is too much

Each filter runs all passes in 1–2 [wide requests](../../coda/graph/groups.md#a-wide-request).
If a pass that cannot [split](../../coda/graph/groups.md#a-pass-in-several-requests)
exceeds limits, the boot skips it (`Coda leaves frames out of next_generate: unsupported size`).
If a single function overwhelms the first pass of `all`, the boot tries `write share` once
and retries `all` before skipping. Other refusals fall back to `link`;
[tool_sizes.lyr](../../.x/tool_sizes.lyr) caps sizes. Diagnose Coda faults with
`LYREN_BOOT_DIRECT=1 ./x boot` (uses `bind`/`link` side-by-side) and
[comparison tests](tests/README.md).

### Boot orchestration, UI, and painter

[boot.sh](../../.x/boot.sh) builds buffered wide `bind` and `link` via a plain seed-lowered
pair (pipe I/O avoids per-byte file syscalls), then fans out up to `--jobs N` (`1`–`64`,
default CPU count; `check` worker also builds `lyr-tools`; any failure blocks new workers
and publication). On a terminal, [ui.sh](../../.x/ui.sh) + [strings.sh](../../.x/strings.sh)
(and compiled `task_display` from [.x/display](../../.x/display)) draw live progress (full
log in `.work/x.log`, last 20 lines on failure; `NO_COLOR=1` or redirected stdout/stderr
prints plain logs; test Bash 3.2 `/bin/bash .x/boot.sh`, Ctrl-C/Z, 40 cols, `LC_ALL=C`,
`script -q`, and [tests/display.lyr](tests/display.lyr)).

[.x/lyre](../../.x/lyre) (`.work/lyre`, driven by [lyre.sh](../../.x/lyre.sh) /
[lyre.lyr](../../.x/display/lyre.lyr), also in `./x tui` with
[progress](../../.x/progress/README.md#terminal)) renders a 3D lit braille lyre (needs
`>= 80×20`, grows to `27` rows; falls back on small/non-braille/3 s timeout or
`LYREN_MOTION=reduced`; `96`-sample wave strings losing `4` %/frame; uses
[worker threads](#worker-threads) for fuel; `2`–`3` ms/frame on M5; 1.5 s finish / 0.5 s
failure animation; modules: [strings](../../.x/lyre/strings.lyr),
[camera](../../.x/lyre/camera.lyr), [model](../../.x/lyre/model.lyr),
[solid](../../.x/lyre/solid.lyr), [picture](../../.x/lyre/picture.lyr),
[cells](../../.x/lyre/cells.lyr), [painter](../../.x/lyre/painter.lyr); verify with
[test.lyr](../../.x/lyre/test.lyr) against `.x/lyre/still.txt`).
[play.sh](../../.x/play.sh) forwards boot key/mouse plucks while preserving typed text via
`TIOCSTI` (digits within `0.4` s of text stay text; Ctrl-C/Z/kill restore `icanon`/`echo`,
cursor, and mouse).

Packer rebuilds `workspace-tools/{bind,link}` through Coda for
[Lyren programs](../generate/program.md#packaged-tools) and publishes `lyr` last
with `.id` cache files. Optimized `native`/`aarch64_macos` profiles route through Coda
(`lift`/`optimize`/`aarch64_macos`, fallback `darwin_arm64`); direct-fragment `lyr build`/`run`
routes through [next_coda](../coda/README.md) -> `optimize` -> `aarch64_macos` -> `ld`
(fallback `next_generate`/`bind`/`link`); explicit Linux profiles still cross-compile ELF.

When linking a program on disk, [operation 45](native/tools/darwin.lyr) passes
`-final_output` with a name derived from the object bytes. The linker uses that name
in the ad hoc signature. Using the staging name would let a source change alter the
executable even when it leaves [the same object](../../tests/elaboration/unused_effects/).
The stamp only names the output. The linker still writes to `PROGRAM.link` and the
helper checks the executable before replacing `PROGRAM`.

### Programs in memory

To avoid macOS first-launch file scans on one-shot B0 binaries (tests, configs), the driver
lowers the image and runs [lyr-run](native/tools/darwin_run.lyr) from memory:
- `lyr-run NAME ARGS...` reads fd `3` (closes it): 4 LE words `[obj_len, digest_lo,
  digest_hi, buffered_flag (0|1)]` + arm64 Mach-O object; mismatches/corruption print to
  stderr and exit `126` before executing.
- Resolves `dlsym` stubs into writable memory, then switches pages to `RX` (no W^X).
- `buffered_flag = 1` adds `16,352`-byte input and `16,384`-byte output buffers (flushed
  on full/read/exit/trap; write failure exits `1`; `0` for [mutation tests](../test/mutation.md#the-full-dialect),
  where `link` supplies buffers). Preserves `NAME`, args, env, streams, exit/signals (only
  `proc_pidpath` differs).
- Config row keys cover source through lowerer, loader, and `_main`. `lyr --linked CMD`
  instead links to `.work/linked/<digest>` (prints path to stderr) for profilers/debuggers.
  Verified by [loader test](../../tests/compiler/darwin/#programs-in-memory).

The [command shim](native/tools/darwin_sys.lyr) runs `chdir` + `execv`. Verify a full boot
with the [Darwin replay](../../tests/compiler/darwin/#run-it) (run on main by the
[mac CI job](../../.github/CONTRIBUTING.md#a-mac-in-ci)).
