# Performance and verification goals

Targets: Go-like build/check/test latency (no matched Go baseline yet), Zig-like executable size, Rust-like native speed, and Lean/Cubical Agda verification depth. Compare equivalent work on the same host with tool versions, cache state, linking and correctness checks recorded. See [optimizer.md](optimizer.md) for newer Coda passes and [functions.md](functions.md) for function profiles.

## Mac baseline · 2026-12-21

macOS 26.6.2 arm64, `af91b7618759`, local [CLI](../../lyren/build/README.md#run-lyr) `lr192` (1,342,944 bytes, SHA-256 `0a68034e4f955ea1bbe12333582adf27c14cc0500af63684506f9ebe2b8dd97d`; sources used `.lr`, updated here to `.lyr`). Three fresh copies without `.work`, 4 consecutive launches per row in zsh 5.9.2 (`TIMEFMT='%*E wall %M maxrss'`); medians of 3 first runs and 9 repeats (OS caches warm; `--ai` confirmed miss then 3 hits for build/test, suite always reruns; check/exec uncached):

| Arguments to `lr192` | First (s) | Repeat (s) | First RSS (KiB) | Repeat RSS (KiB) |
| --- | ---: | ---: | ---: | ---: |
| `check lyren/bootstrap/c0/core/compiler.lyr` | 3.208 | 3.212 | 5,152 | 5,152 |
| `--ai build //bootstrap:compiler` | 8.386 | 4.427 | 7,296 | 8,320 |
| `--ai test //bootstrap:libraries` | 2.367 | 1.161 | 9,088 | 8,272 |
| `exec .x/bench/mix.lyr` | 1.839 | 1.841 | 5,584 | 5,584 |

All 48 runs passed: `.work/dev/bootstrap/compiler.b0` matched [the pinned image](../../lyren/bootstrap/c0/core/compiler.b0) byte for byte, all 4 [cases](../../lyren/bootstrap/libraries.lyr) passed, and `exec` (stdin `00` hex, 1 M updates, compile + VM) returned `48 51 fe 73`. `.work` used 104 KiB allocated / 94,210 bytes (compiler 53,984, suite 40,194, two 16-byte keys).

## Mac boot, check and build · 2026-12-25

macOS 26.4.1, Apple M5 Pro (15 cores), `fbd8d36983`, mold 3.1.0, load 26–31; median of 3 fresh-clone runs (5 for warm check):

| Command | State | Wall (s) | User + sys (s) |
| --- | --- | ---: | ---: |
| `./x boot` | `LYREN_BOOT_REBUILD=1` / no change | 12.6 / 1.4 | 6.5+5.4 / 0.6+0.3 |
| `./x check` | cold `.work` / no change | 2.9 / 1.5 | 7.4+3.8 / 2.8+0.8 |
| `./x build --jobs 1` / `4` / `8` | cold `.work` | 5.8 / 2.0 / 1.1 | 3.2+1.3 / 3.3+1.3 / 3.3+1.4 |
| `./x build --jobs 8` | no change | 0.3 | 0.2+0.5 |

A day later with per-part [install reuse](../../lyren/bootstrap/b0/native/README.md#reuse) (medians of 3 interleaved runs, load 4–8): `LYREN_BOOT_REBUILD=1` 10.0 s (53 tools), comment in a Coda pass 5.8 s (2 tools, previously full rebuild), new linter name 2.1 s (1 tool), no change 0.6 s (0 tools). `./x check` always reruns suites; 4 Unicode suites (`std#clusters`, `std#cases`, `std#unicode`, `std#normal`) take 2.1 of 2.8 s.

Contributing PRs on the same Mac (compare within each row only due to varying load):

| Change | Measured | Before (s) | After (s) | Load |
| --- | --- | ---: | ---: | ---: |
| #1934 | cold boot | 264.7 and 359.6 | 117.5 and 66.4 | not noted |
| #2144 | cold boot, 8 jobs vs 1 | 32.2 and 34.3 | 19.7 and 22.2 | 98–103 |
| #2211 | cold / warm check | 25.99 / 3.52 | 5.27 / 0.61 | 87–91 |
| #2380 | cold / warm check | 5.38 / 0.67 | 3.01 / 0.54 | 73–84 |
| #2441 | cold / warm check | 3.11 / 0.53 | 2.48 / 0.46 | 60–64 |
| #2466 | warm check | 0.49 | 0.43 | 95–100 |

## Blacksmith reports

The [Linux x86-64 run](https://github.com/lyren-lang/lyren/actions/runs/50754338030) ([native log](https://github.com/lyren-lang/lyren/actions/runs/50754338030/job/156618261065)) recorded a 25,411-byte Lyren ELF and 880.966 ms median for the [recurrence](README.md) (7 verified runs after 1 warmup, incl. pipes/startup, excl. compile; Zig unavailable). The [resources workflow](../../.github/workflows/resources.yml) archives `index.md` and samples for 30 days in `lyren-resources-<run>-<attempt>` and `lyren-coverage-…`; [resource guards](../resources.lyr) check RSS, binary sizes and disk (4 profiles); [native.lyr](native.lyr) records native timings/RSS; scheduled/manual runs add Hyperfine miss/hit and [synthetic graphs](scale.md).

## Proof checking

**0 of 4** [legacy cases](../../lyren/.x/runner/legacy/README.md) with `prove := "checked"` ([R036, R064](../../lyren/.x/tests/types/proofs/proofs.lyr), [R058](../../lyren/.x/tests/types/conversion/conversion.lyr), [R114](../../lyren/.x/tests/evaluation/numbers/approximation.lyr)) have kernel evidence because they retain draft grammar; [adapter matches](../coverage.md) give no proof credit. The [dependent checker](../../lyren/compiler/dependent/README.md) rechecks accepted programs in its kernel and is counted separately. Keep unsupported cases, holes and timeouts in the denominator, track rejected invalid proofs separately, and expand coverage of [dependent/cubical rules](../../lyren/.x/spec/09-types.md).

## Linux boot · 2026-12-25

4-vCPU Linux 6.18 VM, medians of 3 interleaved `./x boot` runs (byte-identical packages). Putting [`filter` in stage 1](../first_stage.sh) reduced `3c8cea74a` from 17.1 s wall (19.7 user / 11.8 sys) to 6.2 s (11.7 / 2.5) by avoiding byte-at-a-time syscalls except in the buffered lowerer. Adding [install reuse](../../lyren/bootstrap/b0/native/README.md#reuse) ([newer times](workspace.md#a-boot-after-an-edit)) gave: `LYREN_BOOT_REBUILD=1` 6.8 s (12.3+2.5), one filter changed 0.6 s (0.8+0.3), no change 0.2 s (0.2+0.05).

## Commands for the full dialect · 2026-12-25

Same Linux VM; 7-file, 43 KB unit outputting 8 colors (middle of 3 medians of 40 interleaved runs in fresh dirs, ms; an earlier 16-color unit hit an evaluator limit on `b5a15f33f`). Later the same day the VM ran faster, so the streak rows re-measured `b5a15f33f`:

| Revision | `lyr check` | `lyr exec` | `lyr build` |
| --- | ---: | ---: | ---: |
| `b5a15f33f` | 38.9 | 59.1 | 100.6 |
| `cfb2b2bf6` (Coda-compiled filters) | 16.7 | 25.4 | 40.7 |
| `d8f88d9d3` (table names, word images) | 14.5 | 21.6 | 37.7 |
| Parallel [independent filters](../../lyren/cli/next.lyr) (needs 2 CPUs) | 11.9 | 17.6 | 28.4 |
| `b5a15f33f` -> `1f9b2e499` -> [streaks](../../coda/arch/x64/README.md#streaks) (re-timed) | 38.3 -> 12.3 -> 11.0 | 55.2 -> 17.7 -> 16.0 | 91.4 -> 27.7 -> 27.2 |

Filter instructions on the 16-color unit (223 KB trees passed between filters, millions):

| Filter | `326a01cdd` | New [lowerer](../../coda/arch/x64/README.md) | Parallel | `1f9b2e499` -> streaks |
| --- | ---: | ---: | ---: | ---: |
| `lsp_parse` | 29.4 | 28.4 | 19.2 | 19.2 -> 16.1 |
| `next_groups` | 12.9 | 11.7 | 10.0 | 10.0 -> 7.4 |
| `lsp_check` | 31.5 | 30.1 | 28.3 | 28.7 -> 26.1 |
| `lsp_settle` | 7.1 | 5.7 | 4.3 | 4.6 -> 1.5 |
| `next_collect` | 8.8 | 7.6 | 6.3 | 7.5 -> 4.8 |
| `next_run` / `next_observe` / `next_coda` / `next_generate` | — | — | — | 32.0->26.0 / 4.6->1.4 / 8.2->4.8 / 15.7->12.8 |

### Files that imports lead to

Since `15c7f4179` commands discover imported modules from the root. Fixing double byte-by-byte reads, repeated root/dialect checks and text copying (`00233330a` -> next, 300 interleaved runs, 200 for `exec`, medians / fastest in ms): root-only `check` (no workspace) 15.9 -> 14.5 (12.6 -> 10.7), 7-file `check` 11.0 -> 10.1 (8.2 -> 7.2), `lyr check lyren/std/color.lyr` in repo 23.6 -> 21.5 (14.8 -> 11.3), root-only `exec` 20.2 -> 18.4 (17.1 -> 15.2). Driver-only cost dropped from 10.1 M -> 2.4 M instructions, 4,413 -> 2,058 syscalls, 5.1 -> 3.3 MB I/O (root alone), and 21.0 M -> 5.9 M, 10,765 -> 3,746 syscalls, 6.3 -> 3.6 MB (`color.lyr`).

### Divisions, generator reuse, drafts & runtime trimming

- **Divisions:** Coda [multiplies by reciprocal](../../coda/arch/x64/README.md#registers) for constant divisors, mask unions stop at the last set bit, and [Tono](../../tono/README.md) countermodel search counts up instead of dividing. Interleaved runs (300 / 150): `lsp_check` (43 KB) 72,000 -> 3,000 divs, 26.1 M -> 23.1 M insts, 3.29 -> 3.14 ms shortest; Tono (292 client sessions) 105,000 -> 30,000 divs, 66.2 M -> 65.7 M insts, 6.26 -> 6.08 ms.
- **Generator caching (`9a7ace5f6` -> next):** [known.lyr](../../lyren/generate/known.lyr) caches node declarations (was 89,000 lookups for map), spelling sums and written types; prelude uses parse codes; startup drops redundant 1 MB zeroing and table copies. Interleaved runs (150; 9 for 384 programs): map 13.2 -> 7.7 ms (132.2 M -> 69.4 M insts, 627 -> 348 faults), split 1.9 -> 1.1 ms (12.0 M -> 5.3 M, 478 -> 157 faults), 384 library/example programs 2,063 -> 1,301 ms (ratios 0.33–0.84, none slower). Full native build: 70.1 -> 64.2 ms (map), 29.1 -> 28.1 ms (split). Node-type caching was skipped (saved 4% insts, 0 time).
- **Function drafts (`8bd004a5d` -> next):** [drafts.lyr](../../lyren/generate/drafts.lyr) keeps the first-pass text when valid (25,871 of 27,651 conformance functions; skips pausing/handler/late-group functions). Shortest of 151 (1,500 for 4 tiny units) / sum of 9 medians (150 longest of 6,192): map 9.27 -> 6.29 ms (72.0 M -> 46.2 M insts), split 1.30 -> 0.97 ms (5.5 M -> 3.2 M), 150 longest 1,262 -> 946 ms (ratios 0.47–1.02, median <0.74), 4 tiny units 0.31 -> 0.31 ms. Full `lyr build` (31 runs): 61.5 -> 57.8 ms (map), 26.2 -> 25.6 ms (split). [next_coda](../../lyren/coda/README.md) programs unaffected; all 6,192 units match (except part names and 2 earlier-split programs); [limit](../../lyren/generate/limits.md) refusals re-run without drafts (≤2×).
- **Runtime trimming (`a8c94e18` -> next):** `bind` [drops unused runtime declarations](../../lyren/build/native/README.md#a-library-in-front-of-a-unit) (650 decls / 119 KB -> 112 / 12 KB map, 117 / 13 KB split) before lexing (done in `bind` for 0.8–2.1 M insts vs 5–11 M in unoptimized [link](../../lyren/compiler/backends/native/linux_process.lyr)-built driver). Medians of 150 runs: map 5.58 -> 2.78 ms (26.7 M -> 13.0 M insts, 494 -> 356 faults), split 3.93 -> 1.49 ms (20.2 M -> 5.7 M, 429 -> 295), queue 4.00 -> 1.40 ms (19.9 M -> 5.1 M, 425 -> 275). Full `lyr build` (41 runs): 62.3 -> 58.6, 32.2 -> 29.2, 31.9 -> 29.2 ms. All 4,943 conformance images match byte for byte.

## Linux measurements · 2026-12-21

Blacksmith Linux x86-64 (4 vCPUs), [Hyperfine workflow](../../.github/workflows/resources.yml), median wall ms (cumulative; load varies):

| Workload | Runs | [af91b76](https://github.com/lyren-lang/lyren/actions/runs/50754966909) | [445f8cd](https://github.com/lyren-lang/lyren/actions/runs/50755806705) | [63037e4](https://github.com/lyren-lang/lyren/actions/runs/50760417174) |
| --- | ---: | ---: | ---: | ---: |
| `lyr build //bootstrap:compiler` miss / hit | 5 / 10 | 5269.08 / 2793.29 | 3280.78 / 273.95 | 1733.64 / 143.50 |
| [Synthetic graph](scale.md): 1k / 10k / 100k nodes | 5 | 345.13 / 1121.19 / 8808.33 | 330.78 / 1154.00 / 9036.13 | 177.59 / 596.07 / 4834.10 |

See [latency.md](latency.md) for current Mac timings. On 100,000 nodes (unchanged / leaf / shared edit recomputed 0 / 1 / 100,000), peak RSS was 5,744 KiB at `63037e4`. Also at `63037e4`: [native loop](README.md) 49.64 ms vs 1.21 ms Rust (7 runs), Lyren ELF 21,059 bytes, packed CLI 1,413,056 bytes, static seed 4,048 bytes, 4-profile disk 180 KiB, compiler build RSS 6,296 KiB (miss) / 5,556 KiB (hit).

## Bit ops, arrays, slots & blocks · 2026-12-25

Same Linux VM; interleaved runs, shortest ms and `valgrind` instructions:

- **Bit ops (≥15 runs):** [Linux lowerer](../../lyren/compiler/backends/native/README.md#compact-linux-programs) and [Coda lifter](../../coda/lift/README.md) emit single bit instructions instead of 16-digit loops. 2 M rounds with `^`: 78.3 -> 10.0 ms (930.0 M -> 134.0 M insts; control without `^`: 8.5 ms / 120.0 M). S0 [checksum](../../lyren/std/checksum/) (480 KB FNV-1a + 60 KB CRC-32): dev 11.5 -> 4.7 ms (215.6 M -> 76.3 M), Coda 5.2 -> 2.2 ms (70.3 M -> 24.2 M). Tono: 1%, 2%, 5% fewer insts on 3 queries; `lyr exec` unchanged.
- **Inline array/vec accesses (40 runs):** [Generator](../../lyren/generate/arrays.md#loads-and-stores) inlines element loads/stores (2 M rounds + PRNG; PRNG alone 8.6 ms / 120.0 M insts). 984 test programs shrank 39.0 -> 38.7 MB (a 6-type vec reader grew 6%); `lyr exec` unchanged:

| Access per round | Before -> After (ms) | Insts (M) | Access per round | Before -> After (ms) | Insts (M) |
| --- | ---: | ---: | --- | ---: | ---: |
| `u8` / `u16` / `u32` const table | 21.4->9.5 / 22.5->11.6 / 15.6->9.9 | 320->146 / 334->160 / 248->154 | `u8` / `u32` vec (checked) | 49.1->14.4 / 49.0->15.9 | 790->292 / 726->300 |
| `u32` `ref (array u32 8)` | 16.3 -> 10.5 | 262.0 -> 172.0 | write `u8` / `u32` array | 25.3->10.0 / 16.7->10.7 | 330->156 / 254->154 |
| `u8` / `u32` slice | 22.6->11.8 / 17.4->12.3 | 354->186 / 282->188 | | | |

- **Inline slots/blocks & constant-div mul (31 runs):** Single-call [slot](../../lyren/generate/program.md) return, inline tag/field/word reads, and [linker reciprocal mul](../../lyren/compiler/backends/native/README.md#compact-linux-programs) (small binaries ≤4% larger; 970 of 1,156 test units changed, same behavior): 40× 16,383-node tree sum 28.8 -> 14.5 ms (471.0 M -> 234.1 M), 2,000× 100-item list 10.7 -> 6.5 ms (183.4 M -> 107.6 M), 70k [kept](../../tests/compiler/program/kept.lyr) 122.1 -> 108.5 ms (1,790.3 M -> 1,502.1 M), 200k [alternatives](../../tests/compiler/program/alternatives.lyr) 60.6 -> 52.5 ms (1,059.0 M -> 924.8 M), `fib 32` 51.1 -> 44.3 ms (763.3 M -> 763.3 M, fewer divs), 200k× 53 div/rem 44.0 -> 28.0 ms (567.8 M -> 486.4 M), `u64` control 148.1 -> 147.3 ms (2,291.0 M).

## Generated programs through Coda · 2026-12-25

Same Linux VM; `lyr build` routes generated programs [through Coda](../../lyren/generate/program.md#through-coda) instead of `link` (shortest of ≥31 interleaved runs incl. startup):

| Program | Before (ms) | After (ms) | Insts (M) | Bytes |
| --- | ---: | ---: | ---: | ---: |
| `fib 32` | 50.0 | 23.2 | 763.3 -> 265.2 | 28,675 -> 9,366 |
| `mix 10000000` (`u64`) / `turn 50000000` (`u32`) | 148.0 / 145.1 | 45.4 / 62.7 | 2,291->529.7 / 2,250->400.0 | 30,275->9,687 / 28,035->9,017 |
| 2,000 lists (100 cells) / 40× 16,383-node tree | 10.9 / 28.6 | 2.7 / 7.6 | 183.4->45.4 / 471.0->90.4 | 39,491->13,017 / 43,971->14,820 |
| [kept](../../tests/compiler/program/kept.lyr) / [lent](../../tests/compiler/program/lent.lyr) (100k loans) | 116.9 / 9.7 | 26.4 / 1.7 | 1,790.3->465.0 / 152.0->27.4 | 53,379->20,414 / 40,323->13,934 |
| [packed](../../tests/compiler/program/packed.lyr) (2,097,152 bytes × 10) | 200.7 | 47.2 | — | 37,699 -> 12,608 |

958 test units use Coda (184 direct units +83 bytes); all 1,142 behave identically and shrink from 37.4 to 14.0 MB. Build time rises +7–8 ms (small) and +15 ms (`kept`, shortest of 15); file-using programs still fall back to `link` (lifter checks in 1–4 ms).

## Changed suites · 2026-12-26

Same Linux VM; [`lyr test --mutate`](../../lyren/test/mutation.md) batches ≤64 S0 mutations per binary via [switches](../../lyren/compiler/inspect/README.md#changes-of-the-code), compiling long suites (>12 turns/record) via [Coda](../../coda/arch/x64/README.md). One `--jobs 4` run (s):

| Suites | Changes | Before | After | Suites | Changes | Before | After |
| --- | ---: | ---: | ---: | --- | ---: | ---: | ---: |
| All 54 together | 19,979 / 19,776 | 261.3 | 65.9 | `//std/regex:spec` | 2,257 | 18.0 | 2.5 |
| `//std/regex:drawn_spec` | 2,154 | 79.2 | 15.1 | `//std/compress:spec` | 549 | 12.9 | 2.8 |
| `//std/regex:both_spec` | 2,317 | 66.0 | 10.7 | `//bootstrap:spec` | 4,497 | 10.0 | 1.5 |
| `//std/regex:back_spec` | 2,871 | 62.7 | 12.7 | `//bootstrap/codec:json_spec` | 593 | 1.8 | 0.4 |
| `//std/regex:sweep_spec` | 2,319 | 48.0 | 8.3 | 39 suites <2 s (serial) | — | 27.8 | 8.1 |
| `//bootstrap/text/unicode:case_spec` | 552 | 23.3 | 4.9 | | | | |

(`std/web` changed between revisions.) None slowed; median gain ≥3.4×. Per-run switch overhead: `json` 1.8 -> 2.7 ms, `drawn` 180 -> 308 ms (67 ms via Coda, ~180 ms compile). 52 suites report identical survivors; `//bootstrap/text:table_spec` (+5) and `//std/regex:sweep_spec` (+3) stayed under 2× turns and 1 M where the old arm count cut off; `endless` counts differ in 19 suites.

## Tests that draw values · 2026-12-27

[Library probe](std/README.md) machine. `samples` draws 1 M rows (≤20 numbers, 2 passes) + 1 M pairs via [`env.std.testing.sample`](../../lyren/std/sample.md) ([effect ops](../../lyren/std/handlers.md)). Shortest of 9 runs: initial 666 ms (12.64 B insts) -> after changes 547 ms (9.91 B); Go `testing/quick` 600 ms; MoonBit `quickcheck` 416 ms. Changes (on 20k samples: 253.5 M -> 230.5 M after #1–2 -> 198.8 M after #3): (1) [requests.lyr](../../lyren/generate/requests.lyr) reuses handler-frame pointers; (2) [checks](../../coda/graph/checks.md#one-check-for-two) understands `4 * (x + 3)` vs `4 * x`; (3) [lifter](../../coda/lift/README.md) emits native 64-bit [`div`](../../coda/lift/wide.lyr)/rem; (4) [32-byte function alignment](optimizer.md#where-functions-begin--2026-12-27).

[`env.std.testing.bench`](../../lyren/std/bench.md): adding the [clock import](../../coda/lift/imports.lyr) enabled Coda passes for timed programs: empty 22 -> 0.36 ns (Go 0.13 ns), `hash.mix` 49 -> 1.08 ns (Go 0.82 ns), `fib 20` (21,891 calls) 383 -> 51 µs (Go 28 µs).

## A file by lines — 2026-12-27

[`env.std.text.scan`](../../lyren/std/scan.md) on 84,281,504 stdin bytes (3,000,000 lines, 16,129,363 words), [library probe](std/README.md) VM, lowest (median) of 9 / 5 interleaved runs (ms):

| Implementation | Lines | Words |
| --- | ---: | ---: |
| Without Coda / with Coda / with 8-byte `seek` | 1,641 (1,897) / 166 (185) / 107 (123) | 5,870 (5,943) / 416 (434) / 418 (429) |
| Go (`bufio.Scanner`) / Rust (`read_line`, `split_ascii_whitespace`) | 91 (104) / 105 (112) | 261 (292) / 201 (206) |

Enabled by [21 added file/arg imports](../../coda/lift/README.md) (process/network [followed](#programs-that-wait-through-coda--2026-12-28)) and 8-byte [`seek`](../../coda/graph/reduction.md#a-byte-that-a-loop-looks-for) (also −3–4% on `rows` and `documents`). Average 5-byte words gain nothing from 8-byte seek and pay per-word calls plus UTF-8 validation (Rust checks per line).

## Searches with an expression — 2026-12-27

[`finds`](std/README.md) writes a 7 MB log (39 ms) and runs four [`env.std.regex`](../../lyren/std/regex/README.md) searches (three with ≤100,000 matches, one none, plus date reordering). Lowest (median) of 9 interleaved runs (ms): initial 433 -> cached start states & deterministic `(\d{4})-(\d\d)-(\d\d)` groups (cut 1.3 µs/match) 270 (272) -> [in-place lent `mut x.inside[0]`](../../lyren/generate/arrays.md) (−11 KB, allows tail/pausing calls) 225 (226) -> self-loop state arm 200 (203). Comparison: Go `regexp` 1,604 (1,728), MoonBit `Regex` 198 (206). Remaining per-byte work: class load, next-state load and checks. Also fixed: non-total [recursive groups](../../lyren/elaborate/recursion.md) keep `diverge` instead of failing proof search, `[]` for slice no longer hangs the checker, and [long units](../../lyren/build/commands.md#modules-and-files) prune more unused code.

## Long numbers by halves · 2026-12-27

[`env.std.num.big`](../../lyren/std/big.md#cost) on Apple M3 Pro (macOS 27.2.1, `67edc1795`, `lyr build --dialect full`, `/usr/bin/time -l` median of 3 interleaved runs after 1 warmup, load 150, <0.5% inst / ≤4% cycle variance, identical outputs):

| Program | Instructions (M) | Cycles (M) | Peak memory (MB) |
| --- | ---: | ---: | ---: |
| `powers` | 5,768 -> 3,022 | 1,186 -> 427 | 2.20 -> 2.33 |
| `digits` | 9,997 -> 4,889 | 1,669 -> 822 | 1.74 -> 1.84 |

Changes: (1) [32-bit half loops](../../lyren/std/num/rows.lyr) in 64-bit registers (2 muls/digit for factors <2^32); (2) unshifted Knuth division; (3) divide-and-conquer decimal conversion down to 32×19-digit chunks; (4) 6-bit windowed `power_in`. On 1–2-limb numbers (insts): `shown` −11%, `power_in` −10%, `power` −7%, `times` −3%, `parse` +9%, `over` +7%.

## Programs that wait, through Coda · 2026-12-28

Same Linux VM. [Lifter](../../coda/lift/README.md#processes) now handles `std.process`, timers and TCP (only [multi-worker programs](../../lyren/generate/turns.md#tasks-on-other-workers) still use `link`). Median (lowest) of 11–31 interleaved runs incl. startup:

| Program | Before (ms) | After (ms) | Bytes |
| --- | ---: | ---: | ---: |
| TCP echo: 20,000 × 100 bytes (both ends in 1 process) | 141.5 (110.5) | 63.5 (50.0) | 271,747 -> 71,289 |
| Sum `seq 300000` (1,988,895 bytes) | 53.9 (43.7) | 10.3 (8.7) | 214,403 -> 48,302 |
| 8 tasks × 100 `io_uring` file reads + hash (20,000–69,091 bytes) | 273.8 (201.1) | 96.7 (82.3) | 193,795 -> 52,389 |
| 2 tasks × 3,000 × 1 ns sleeps | 7.2 (5.8) | 2.3 (1.8) | 166,211 -> 41,488 |
| Spawn `true` 300 times (OS-bound) | 543.8 (520.4) | 555.1 (514.7) | 199,235 -> 46,662 |

Build cost rises as for [other Coda builds](#generated-programs-through-coda--2026-12-25): 18 -> 90 ms for [echo.lyr](../../tests/stdlib/tcp/echo.lyr).
