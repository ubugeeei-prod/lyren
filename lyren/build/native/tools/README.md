# Native workspace tools on Linux x86-64

[toolchain.lyr](../../toolchain.lyr) selects tool versions and verifies trust per invocation
(no binding persists). Only the trusted driver may call these operations; never expose them
to workspace filters or compiled projects.

## Assemble the driver

Verify the first four bytes of each process table equal `LRP7` before linking. The binder
joins [ordered core sources](../../../bootstrap/c0/core/) +
`lyren/compiler/backends/native/process_entry.lyr` (linker sources in
[native backend](../../../compiler/backends/native/README.md#compact-linux-programs)). Each
LRP7 process starts with [records.lyr](../records.lyr) after [join.sh](../../../../.x/join.sh)
prepends process files.

The driver starts with [memory.lyr](../../../cli/memory.lyr) (its
[memory header](../../../.x/spec/s0/README.md#memory) must be line 1). Full source order
lives in `driver_inputs` ([.x/workspace.lyr](../../../../.x/workspace.lyr)); groups after
the record store (relative to `lyren/build/`, except `cli/`, `build/`, `syntax/`, and
command modules relative to `lyren/`):
1. `native/{environment,system,paths}.lyr`
2. `native/tools/{argv,digest,stamp,fields,bridge}.lyr`
3. `native/{linux,workspace_host}.lyr`
4. `tests/trace.lyr` (fixture driver) or `native/quiet.lyr` (packaging)
5. `component.lyr`, `fetched.lyr`, `workspace_graph.lyr`, `module_lanes.lyr`, `budget.lyr`, `plans.lyr`,
   `optimize.lyr`, `workspace.lyr`, `single.lyr`, `cli/pool.lyr`, `lint_tasks.lyr`,
   `lint_groups.lyr`, `rules.lyr`
6. `packages.lyr`, `fetch.lyr`, `body_keys.lyr`, `shared_cache.lyr`, `user_cache.lyr`, `http_cache.lyr`,
   `cache_selection.lyr`, `test_results.lyr`, `receipts.lyr`, `toolchain.lyr`,
   `cli/{runtime,editor,unit,spellings,links,named,joined,next,proofs,kept,program,lanes,steps,profile}.lyr`,
   `syntax/{reorder,names}.lyr`, lint/fmt/docs/fuzz command modules, `build/{new,commands}.lyr`,
   `cli/main.lyr`

Join with [join.sh](../../../../.x/join.sh) (blanks comment-only lines; preserves line
numbers, offsets refer to joined file) and bind under
[wide C0 limits](../../../bootstrap/c0/core/README.md#units-with-more-tokens). Scratch
layout: driver dir and kernel exe path at offsets `4` and `8`; child-binding list head at
`32784` (between transfer buffer and image cache), followed by 3 read-once words (cwd,
command word slot, `LYREN_TEST_CASE`), 8 folder roots/dialects ([dialect.lyr](../../dialect.lyr)),
trace, checkpoint and worker state, two words for the shared cache directory
and mode, the [calls of C](../../../cli/c_calls.lyr) of a program, image cache, and final `2` KiB for [record](../records.lyr) lengths. Only cross-process
requests carry operation numbers.

## Stage trusted siblings

[.x/workspace.lyr](../../../../.x/workspace.lyr) stages three siblings beside `lyr` after
C0 and the filter lowerer (`install_system` builds `lyr-sys` and `lyr-guard`; `process_unit`
feeds `lyr-tools` [through Coda](../../../../coda/lift/README.md#processes) in `./x boot`
or the process linker in tests):
- `lyr-sys` (`771` bytes, `0700`): C0-compile `linux_x64.lyr` + `sys.lyr`, lower with
  filter lowerer, run with empty stdin. [sys_arm64.lyr](sys_arm64.lyr) writes the one for
  Linux on aarch64, which [arm_pack.sh](../../../../.x/arm_pack.sh) packs.
- `lyr-guard` (`963` bytes, private to [WASI B0 dispatch](../../wasi_worker.md#runtime-limits)):
  same with [guard.lyr](guard.lyr).
- `lyr-tools`: `tool_source` joins common prefix, `lyren/bootstrap/text/utf8.lyr`, generated
  checker binding, `argv.lyr`, `digest.lyr`, [stamp.lyr](stamp.lyr), `policy.lyr`,
  `query.lyr` (`darwin.lyr` on Darwin), `output.lyr`, `command.lyr`, `checker.lyr`,
  `http.lyr`, `store.lyr`, `module.lyr`, `native/paths.lyr`, `select.lyr`, `project.lyr`,
  `lock.lyr`, `main.lyr`.

`check` is hard-linked as `lyr-check` and its SHA-256 embedded in `lyr-tools`. S0 checks
verify caller/root ownership with no group/other write bits on dir and executable, hash
`lyr-check`, and run it with empty env (config/dependent checks skip it). On Darwin,
`darwin_shim.lyr` emits the Mach-O shim (`darwin_sys.lyr`), [guard](darwin_guard.lyr)
(on input `g`), and [loader](../../native_darwin.md#programs-in-memory) `lyr-run`
(`darwin_run.lyr`).

Guard protocol (both hosts): receives runtime + args, anonymous fds for stdin/stdout/stderr
and module (fd `3`), plus two pipes; closing fd `5` requests remaining time, and fd `4`
returns `56` LE bytes (`2 × u64` file limits, `16`-byte zero repeat interval, `u64` sec,
`u64` usec [low 4 bytes on Darwin], `8`-byte zero or NUL-terminated `stopped` leaf under
fd `6`). Only fd `3` survives `exec`; expired/stopped gets EOF; setup error exits `127`.
With a nonempty leaf, [guard](../../wasi_worker.md#interrupt-a-running-guest) supervises
its child (`0` ok, `125` `SIGXFSZ`, `126` interrupted, `1` other fail, `127` wait fail);
otherwise it `exec`s directly. Siblings never resolve from `PATH`; treat install + parents
and store as trusted and stable during a command.

## Process contract

Requests pass NUL-separated fields (<= `32768` bytes). Queries pass `(op, operand)`;
commands pass `(op, cwd, PATH_or_empty, program, args...)`. Helper diagnostics go to fd `3`
(leaving stdout/stderr to targets) and route to the CLI renderer. Host dependencies:
`procfs`, `sha256sum`, `readlink`, `find` from [system dirs](../README.md#programs-of-the-system)
(empty env, GNU/BusyBox subset). Supervised signals map to `128 + sig`; no timeout, output
cap, or isolation. See [tools/README.md](../../../../tests/compiler/tools/README.md).

| Op | Effect |
| --- | --- |
| `26` / `27` / `28` | Read `LYREN_HOME`/`PATH`/`LYREN_TEST_CASE`/`LYREN_VERIFY_TEST_CACHE` (leading `=` marks present vs. absent); `lstat` checker/dir (only `ENOENT` = missing); compare canonical path with driver |
| `31` | Walk tool store in byte order (Linux min-heap over `find`; Darwin `find -s`), skipping newlines/invalid names and verifying op `27` on release/`bin`/exe |
| `12` / `24` / `25` / `30` | Run task with inherited streams (`12`); run with anonymous stdin/stdout (`24`); run custom linker + check x86-64 ELF (`25`); forward CLI args/cwd preserving exit (`30`) |
| `36` / `37` | Run native suite (`36`) or file-suite (`37`) with `LYREN_TEST_CASE` (or empty) on stdin and inherited stdout (`37` emits `Test failed.` on fd `3` for exit `1`) |
| `43` | Verify pinned `lyr-check`, run with empty env, return empty (ok) or `E<code>@<offset>` (reject) |
| `45` / `47` | Darwin-only: check arm64 Mach-O `PROGRAM.o`, link via `/usr/bin/ld` or `LYREN_LD` against `xcrun` SDK, verify arm64 `PROGRAM.link`, atomically replace `PROGRAM` (`45`); print checked SDK + NUL + linker path for cache key (`47`) |
| `48` | Prefix the named prelude (`configure.lyr`, or `configure_package.lyr` for a module without the word `workspace`) onto `.config.lyr`, run `configure` (empty env), emit B0 or shift `C`/`E` offset back to module (prelude -> `0`) |
| `49` | `lyr new`/`init`: prompt on stderr if unnamed (`--ai` fails), validate via `scaffold`, reject duplicates/existing paths, create with `O_EXCL` |
| `50` / `51` | Resolve/show/list `LYREN_HOME` pins (`50`, modes `0`–`3`); run planner `@packages` for `lyr pkg list|lock|verify` and `--frozen` (`51`, [lock format](../../packages.md#local-packages-and-frozen-builds)) |
| `52` | SHA-256 binary stdin via bootstrap provider -> `64` hex digits or empty on failure |
| `53`–`56` | Opt-in HTTP ([http.lyr](http.lyr) via `/usr/bin/curl`, empty env, no config): hash framed stdin & fetch verified B0 or return action digest (`53`); upload B0 + index row (`54`); `53` with u32-LE length-prefixed `1` B–`16` MiB local candidate (`55`, skips blob fetch on digest match); `55` with prior-lane hit field `64` B digest + `1`–`16,384` B B0 (`56`, rehashed on tag match; both stay out of action preimage) |
| `57` / `58` / `59` / `60` | Batch `1`–`16` action digests in one GET (`57`); fetch 1 verified B0 by digest (`58`); fetch `2`–`4` B0s with one client (`59`); request [inline images](#inline-images) for `2`–`4` cold actions (`60`, accepts rows-only from older servers) |

Only unbound bare task/adapter names search `PATH` (relative paths resolve in cwd; `EACCES`
remembered; bad exec format stops search; shim sets `O_CLOEXEC` on errno fd to separate
real exit `127` from launch failure).

Op `59` emits `[u32_le len][64B digest][1B..16MiB B0]` (length includes digest; missing or
reordered allowed; client status/sizes on stderr; per-body verification omits only
mismatches). Up to `8` MiB total, one SHA-256 process hashes all staged `/dev/fd/` files
with [digest.lyr](digest.lyr) row checks; above `8` MiB, per-file stdin checks overlap with
staging. macOS replay (4 equal-size files, 13 alternating pairs `2995cc689` vs `7eae48d0f`;
boundary test at [cache_batch.md](../../tests/cache_batch.md#check-the-local-hash-provider)):

| Total | Median parallel | Median one-process | Faster one-process |
| --- | ---: | ---: | ---: |
| `4` MiB | `58` ms | `58` ms | `6/13` |
| `8` MiB | `107` ms | `103` ms | `6/13` |
| `16` MiB | `65` ms | `67` ms | `4/13` |
| `32` MiB | `93` ms | `101` ms | `1/13` |
| `64` MiB | `185` ms | `202` ms | `1/13` |

In a separate `64` MiB run, keeping concurrent checks above cutoff took `162` ms vs `155`
ms (`2995cc689`, `7/13` wins). On the [95-target workload](../../shared_cache.md#grouping-cold-image-checks)
(24 small groups, 13 pairs vs `2995cc689`), median client CPU moved `3.443` -> `3.389` s,
elapsed `2.020` -> `1.955` s (`8/13` faster; slowest `3.997` -> `4.971` s; all matched).

## Inline images

For [batch reads](../../shared_cache.md#batch-reads) of `2`–`4` cold actions (no local
candidate, empty recent slot, `<= 64` MiB parent record file), op `60` sends
`Lyren-Inline: 1` (servers supporting both must emit `Vary: Lyren-Inline` and fall back to
rows on misses, duplicates, or excess size). An inline HTTP `200` body (max `8,389,140`
bytes) concatenates: (1) `B0I1`; (2) `N` 128-byte action+blob rows (any order); (3) `N`
u32-LE lengths in row order; (4) `N` nonempty images in row order (total `<= 8` MiB).
Helper verifies framing and hashes via op `59`'s staged provider (framing/provider errors
return empty; per-image mismatch omits only that image without retry). On the local pipe,
ordinary rows take `<= 128 × N` bytes; inline replies send `[u32_le index_len][rows][op-59 frames]`,
preserving claims even with zero verified frames.

### Dependent proofs and native replays

The inline path is checked by dependent proofs paired with native probes (assuming faithful
S0 compiler, memory/record primitives, OS `dup2`/`O_CLOEXEC`/I/O, byte decoder, and trusted
hash provider; fatal-exit cleanup and `parallel_parts` are outside the model):

| Proof | Key theorems and verified properties | Native probe / replay |
| --- | --- | --- |
| [cache_inline.lyr](../../../../tests/dependent/cache_inline.lyr) | `inline_safe`, `explain`: unique-row lookup matches attaching verified frames per row | [inline_selection.lyr](../../tests/inline_selection.lyr) |
| [cache_selection.lyr](../../../../tests/dependent/cache_selection.lyr) | `walk_safe`, `lookup_safe`, `route_safe`, `certify_install`: stop-on-duplicate equivalence, exact hit/miss install & status | [inline_selection.lyr](../../tests/inline_selection.lyr) |
| [cache_handoff.lyr](../../../../tests/dependent/cache_handoff.lyr), [cache_launch.lyr](../../../../tests/dependent/cache_launch.lyr) | Binds post-`exec` fds/images to rows (zero status, empty stderr, complete parse); derives views across fd operations | [transfer_trace.lyr](../../tests/transfer_trace.lyr), [descriptor_trace.lyr](../../tests/descriptor_trace.lyr) |
| [cache_transfer.lyr](../../../../tests/dependent/cache_transfer.lyr), [cache_assignments.lyr](../../../../tests/dependent/cache_assignments.lyr) | `certify_transfer`: checks parser stores, final cursor, both comparison operands, reverse-row frame list | [transfer_trace.lyr](../../tests/transfer_trace.lyr) |
| [cache_comparison.lyr](../../../../tests/dependent/cache_comparison.lyr), [cache_windows.lyr](../../../../tests/dependent/cache_windows.lyr) | `equal_words` (4-step 64B equality); `window_at` (`16` / `16,400`), `window_word`, `compare_sources`, `locate` | [cache_batch.md](../../tests/cache_batch.md#compare-native-reads-with-the-proof), [cache_selection.lyr](../../cache_selection.lyr), [delivery_trace.lyr](../../tests/delivery_trace.lyr) |
| [cache_index.lyr](../../../../tests/dependent/cache_index.lyr), [cache_reads.lyr](../../../../tests/dependent/cache_reads.lyr) | `2`–`4` action guard, `B0I1` vs hex disjointness, `digit_sound`/`complete`, `index_fields`/`complete`, `no_partial_scan`; `cursor_step`, `field_copy`, `buffer_read`, `stored_read` | [inline_reads.lyr](../../tests/inline_reads.lyr) |
| [cache_frames.lyr](../../../../tests/dependent/cache_frames.lyr) | `header_size`, `table_access`, `1`–`8,388,608` payload (`accepted`/`admissible`), [S0 byte order](../../../.x/spec/s0/README.md) `load_stored`/`recover`, `round_trip`/`decoded`, `advance`/`in_bounds` | — |
| [cache_emission.lyr](../../../../tests/dependent/cache_emission.lyr), [cache_origins.lyr](../../../../tests/dependent/cache_origins.lyr) | `certify_group`, `unwind_safe`, `native_row`: unique partition, reverse trace, matching frame vs. unequal omission | [origin_trace.lyr](../../tests/origin_trace.lyr) |
| [cache_provider.lyr](../../../../tests/dependent/cache_provider.lyr) | `parse_sound`, `parse_complete`, `provider_end` for `64B` hex + ` */dev/fd/<decimal>\n` and EOF check before `split_images`/`stage_part` | [provider_trace.lyr](../../tests/provider_trace.lyr) |
| [cache_staging.lyr](../../../../tests/dependent/cache_staging.lyr), [cache_exec.lyr](../../../../tests/dependent/cache_exec.lyr) | `hash_inputs`, `cleanup` across `dup2` chain; `exec_inputs`, `observed_gate` across child closes | [cache_inline.md](../../tests/cache_inline.md#inline-file-staging), [hash inputs](../../tests/cache_inline.md#hash-inputs-after-exec) |
| [cache_pipeline.lyr](../../../../tests/dependent/cache_pipeline.lyr) | `certify_pipeline`: end-to-end receipts (`.bin`, `.capture`, `.out`); mutating observations/offsets/stderr must yield `E37` | [inline_exec.lyr](../../tests/inline_exec.lyr) |

### Cold workspace replay

Repeat [connection test](../../shared_cache.md#reusing-a-connection-for-cold-images) vs.
`06e34fbb8` on macOS (`4` jobs, 13 alternating pairs per CGI config; pass
`"$HTTP_LYREN_INLINE"` after `"$QUERY_STRING"` to `./rows` for inline, omit for control;
loopback HTTP only, excluding server CPU):

| Server | GETs | Connections | Median elapsed | Max elapsed | Faster |
| --- | ---: | ---: | ---: | ---: | ---: |
| Inline | `119` -> `24` | `48` -> `24` | `1.512` -> `1.355` s | `2.140` -> `1.504` s | `11/13` |
| Rows only | `119` -> `119` | `48` -> `48` | `1.724` -> `1.719` s | `2.166` -> `2.831` s | `5/13` |

All `95` images matched every run. Inline added `476` bytes to `16,120,800` bytes (`4` per
request + `4` per image). Median client CPU moved `2.738` -> `2.656` s (inline) vs.
`3.098` -> `3.149` s (rows only).
