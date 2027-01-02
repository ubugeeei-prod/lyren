# What newer passes bring

Measurements of generated programs before and after changes to [Coda's passes](../../coda/graph/README.md#optimize-a-module). Earlier measurements live in [performance.md](performance.md#generated-programs-through-coda--2026-12-25), C++/Rust comparisons in [native.md](native.md), call counts in [calls.md](calls.md), pass timings in [optimize.md](optimize.md), and post-2026-12-27 changes in [passes.md](passes.md).

Unless noted otherwise, measurements ran on a 4-vCPU Linux x86-64 VM, instructions were counted with `valgrind`, outputs matched byte for byte, and means are geometric.

## Calls and jumps in generated programs · 2026-12-26

27 full-dialect programs using the [standard library](../../lyren/std/modules.md) vs compiler `ee6f57c1`:

| Programs | Instruction speedup | Size ratio |
| --- | ---: | ---: |
| 14 (collections, numbers, text search) | 1.43× | 0.96 |
| 13 (text splitting/building) | 1.68× | 0.89 |

Range: 1.05× (map) to 2.33× (text split). Two changes drove this: (1) [`embed`](../../coda/graph/embed.md) counts call sites and runs two passes; (2) [`thread`](../../coda/graph/thread.md) handles switch edges, trapping blocks and partially needed block values (without it: 1.35× and 1.56×; alone: 1.02× and 1.00×). Commit `71324eaf` cites 1.74× and 0.87 bytes vs `7292008e` (which predates `813b96d5` where `main` requests its own memory); vs `ee6f57c1` all 27 average 1.55× and 0.92 bytes.

[Library probe](std/README.md) — shortest (median) of 15 interleaved runs including process startup:

| Program | Before (ms) | After (ms) | Bytes before | After |
| --- | ---: | ---: | ---: | ---: |
| `sort` | 294.4 (311.7) | 262.5 (274.3) | 16,054 | 15,100 |
| `stable` | 368.5 (421.2) | 353.3 (483.1) | 14,702 | 13,205 |
| `search` | 465.2 (528.0) | 427.5 (446.5) | 10,828 | 11,851 |
| `sweep` | 127.0 (141.3) | 114.1 (118.8) | 13,102 | 12,414 |
| `tally` | 856.0 (940.2) | 816.1 (888.2) | 24,404 | 23,126 |
| `names` | 2,196.2 (2,376.6) | 2,079.8 (2,307.1) | 20,932 | 19,904 |

Time gains are 4–11% (11 later runs of `stable` gave median 345.7 vs 362.7 ms). Compiler tools vs `7292008e` (instruction speedup): `lsp_parse` 1.10×/1.13×, `optimize` 1.10×, `lsp_settle` 1.06×, `x64_linux` 1.06×, `lift` 1.05×, `c0_wide` 1.04×, `lsp_check` 1.03×, `next_generate`/`filter`/`lower` 1.02×; combined size 10,594,333 vs 10,452,707 bytes. Optimizing one of the 27 programs rose from 7.1 to 8.4 ms average.

## Charges for frames in loops · 2026-12-26

New [`frames` and `once`](../../coda/graph/frames.md) passes vs `86266283` on the same programs: 27 programs gained 1.13× fewer instructions (1.01× map to 1.37× text cut) and 0.98 size; 6 [library probe](std/README.md) programs gained 1.10× and 0.99 size.

Because x86-64 code placement shifted a text-search benchmark between 2.8 and 5.2 ms, x86-64 times average the fastest run across 12 placements (4 for the library probe). Wasm times are medians of 9 runs in Node.js 22 via `compile_wasi` (without `send`/`stop`):

| Program | x86-64 before (ms) | After | × | Wasm before (ms) | After | × |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| compares texts (`==`) | 3.51 | 2.38 | 1.47 | 3.64 | 2.42 | 1.51 |
| cuts text | 2.17 | 1.71 | 1.27 | 2.43 | 1.30 | 1.86 |
| counts characters | 5.00 | 4.16 | 1.20 | 5.25 | 3.03 | 1.73 |
| searches in text | 4.23 | 3.78 | 1.12 | 4.63 | 3.22 | 1.44 |
| lists | 8.50 | 7.97 | 1.07 | 11.62 | 10.94 | 1.06 |
| splits text into words | 3.80 | 3.57 | 1.07 | 4.65 | 2.69 | 1.73 |
| checks UTF-8 | 25.81 | 24.87 | 1.04 | 42.12 | 27.16 | 1.55 |
| changes to capitals | 21.82 | 21.16 | 1.03 | 37.57 | 24.53 | 1.53 |
| hashes text | 20.30 | 20.48 | 0.99 | 34.47 | 18.31 | 1.88 |
| `names` | 1,503.6 | 1,315.5 | 1.14 | — | — | — |
| `sweep` | 94.4 | 88.8 | 1.06 | — | — | — |
| `sort` | 278.0 | 262.8 | 1.06 | — | — | — |
| `stable` | 355.0 | 341.4 | 1.04 | — | — | — |
| `tally` | 802.1 | 775.4 | 1.03 | — | — | — |
| `search` | 426.7 | 414.6 | 1.03 | — | — | — |

Means: x86-64 1.13× (first 9) and 1.06× (library probe), limited because x86-64 already [deferred charges](../../coda/arch/x64/README.md#room); Wasm 1.57× (first 9) and 1.15× (library probe, 1.01× `stable` to 1.35× `tally`, faster of 2 runs) because Wasm reads/writes a global per charge. Compiler tools had unchanged instructions. `optimize` rose from 8.6 to 9.4 ms average and from 371,707 to 417,590 bytes.

## The first of many · 2026-12-26

Vs `15902e17`. `timers` pops the minimum of 100,000 numbers from [`env.std.heap`](../../lyren/std/heap.lyr) and pushes a later one 2,000,000 times. Shortest (median) of 9 interleaved runs:

| Program | Before (ms) | After (ms) | Inst ratio | Bytes before | After |
| --- | ---: | ---: | ---: | ---: | ---: |
| `timers` | 396.8 (415.0) | 235.5 (249.7) | 0.71 | 16,430 | 16,640 |
| `search` | 336.3 (343.6) | 250.3 (254.6) | 0.62 | 14,425 | 14,259 |
| `sort` | 206.2 (210.9) | 185.2 (191.7) | 0.93 | 17,784 | 17,592 |
| `stable` | 270.1 (278.8) | 264.4 (270.1) | 0.98 | 15,879 | 16,118 |
| `sweep` | 74.1 (76.6) | 71.2 (73.2) | 0.91 | 14,793 | 14,919 |
| `tally` | 494.7 (511.8) | 455.8 (485.1) | 0.92 | 25,524 | 24,714 |
| `names` | 970.6 (1,148.5) | 1,041.3 (1,097.0) | 0.98 | 22,508 | 23,521 |
| `lines` | 150.8 (156.7) | 153.1 (158.2) | 0.90 | 20,964 | 20,557 |

(`names` run variance exceeds the delta.) Two interdependent changes turn unpredictable child-selection branches into branchless values: (1) [`line`](../../coda/graph/arms.lyr) collapses identical switch arms and folds `0`/`1` arms directly to the deciding comparison (without it: `timers` 319 ms); (2) [`all`](../../coda/graph/README.md#optimize-a-module) adds a third round of `embed`, `inline` and `uncalled` so `ordering` comparisons meet their `match` (without it: `timers` 378 ms, `search` 333 ms).

[`loads`](../../coda/graph/loads.lyr) also propagates reads/writes across single-predecessor blocks (0–2% fewer instructions, no measurable time delta, 63 KB smaller tools). Bounding lookups to the last 8 accesses cut worst-case [budget](../../coda/graph/README.md#refusals) cost per work unit from 144,000 (priced at 12,000) to ≤22,000 (priced at 23,000). Compiler tools take 0.1–3.9% fewer instructions; the third round grew total tool size from 10.87 to 11.07 MB ([three limits](../tool_sizes.lyr) raised).

## Checks that ask twice · 2026-12-26

New [`checks`](../../coda/graph/checks.md) pass (after an extra `ranges` in `all`) vs `dad07148`: 27 programs gained 1.017× fewer instructions / 0.988 size (list 1.08×, queue 1.07×, sorting 1.06×, map 1.05×, capitals 1.04×; 15 of 27 <1.006× including text searches); 6 [library probe](std/README.md) programs gained 1.009× / 0.991 size.

Because removed checks were well-predicted, wall times (mean over 8–32 placements; 3–4 for `tally`/`sweep`) barely move (within ~5% noise; repeat runs gave 1.00×/1.09× for lists and 0.98×/0.95× for text search despite 0.2% instruction delta):

| Program | Before (ms) | After (ms) | × | Program | Before (ms) | After (ms) | × |
| --- | ---: | ---: | ---: | --- | ---: | ---: | ---: |
| `tally` | 821.2 | 789.1 | 1.04 | `sweep` | 87.27 | 86.11 | 1.01 |
| map | 42.88 | 41.74 | 1.03 | checks UTF-8 | 21.15 | 20.99 | 1.01 |
| queue | 42.11 | 41.18 | 1.02 | hashes text | 21.39 | 21.36 | 1.00 |
| capitals | 18.59 | 18.28 | 1.02 | `search` | 310.5 | 317.3 | 0.98 |
| sorting | 55.20 | 54.37 | 1.02 | text search | 5.02 | 5.13 | 0.98 |

In Node.js 22 Wasm, 11 programs averaged 1.02× (0.94–1.10×). Tools took ≤0.7% fewer instructions and 0.2% fewer bytes; `optimize` grew from 430,960 to 443,607 bytes at the same speed. [`loads`](../../coda/graph/checks.md#what-a-load-knows) switched from last-8 scans to per-address lists (identical code on all 27 programs), cutting worst-case cost per work unit on 64 alternating addresses from 40,000 (which broke a 1,143,000-work request at price 23,000) to 14,000 (≤26,000 worst case, priced at 28,000).

## Distances in addresses · 2026-12-26

Folding [literal address displacements](../../coda/arch/x64/README.md#distances) in x86-64 memory operands vs `b347db2d` (same IR): 27 programs gained 1.057× fewer instructions / 0.969 size (list 1.17×, queue 1.15×, sorting 1.13×, map 1.11×, text 1.02–1.06×, RNG 1.00×); 6 [library probe](std/README.md) programs gained 1.086× / 0.948 size.

Wall times (mean over 4–12 placements, shortest of 3–5 runs each, including startup; repeat measurements varied ≤7%, `tally` 17%, ~5% aggregate gain):

| Program | Before (ms) | After (ms) | × | Program | Before (ms) | After (ms) | × |
| --- | ---: | ---: | ---: | --- | ---: | ---: | ---: |
| lists | 8.30 | 7.18 | 1.16 | `sweep` | 86.70 | 82.80 | 1.05 |
| checks UTF-8 | 20.21 | 18.18 | 1.11 | sorting | 49.95 | 47.62 | 1.05 |
| `sort` | 241.3 | 217.6 | 1.11 | map | 42.11 | 40.37 | 1.04 |
| `tally` | 809.5 | 737.0 | 1.10 | words of text | 3.05 | 2.98 | 1.03 |
| `names` | 1,787 | 1,640 | 1.09 | capitals | 16.97 | 16.61 | 1.02 |
| text search | 4.22 | 3.93 | 1.07 | queue | 39.45 | 39.08 | 1.01 |
| `search` | 309.3 | 292.9 | 1.06 | hashes text | 20.62 | 20.73 | 0.99 |
| `stable` | 314.1 | 299.0 | 1.05 | | | | |

Lifted tools gained: `c0_wide` 1.08×, `lsp_parse`/`lift` 1.04×, `filter`/`lower` 1.03×, `x64_linux` 1.3% fewer instructions. `optimize`, `lsp_check` and `next_generate` did not change (two-value addresses); the [next section](#numbers-that-every-call-gives--2026-12-26) addresses `optimize`.

## Numbers that every call gives · 2026-12-26

Vs `4f05e63b`: `all` runs [`given`](../../coda/graph/README.md#passes-on-calls) once more after the last `embed`, plus `fold` with load passes. After `embed` exposes constant region sizes (e.g., 7,816,700 across 618 functions in `optimize`), `ranges` eliminates checks and x86-64 folds [displacements](../../coda/arch/x64/README.md#distances):

| Tool | Instruction speedup | Bytes before | After |
| --- | ---: | ---: | ---: |
| `optimize` (incl. 2 extra passes) | 1.17–1.21× | 443,607 | 381,106 |
| `lsp_settle` | 1.03–1.05× | 563,740 | 535,686 |
| `next_collect` | 1.01× | 172,881 | 165,680 |
| `next_coda` | 1.00–1.01× | 424,548 | 354,019 |
| `next_run` | not measured | 606,003 | 556,698 |
| All tools together | | 10,760,742 | 10,507,967 |

Full build tool instructions dropped 1.09× (map) and 1.10× (text split); shortest `optimize` runs fell from 29.1 to 28.1 ms (120 runs, map) and 13.4 to 13.2 ms (150 runs, split). The 27 programs kept instruction counts and shrank 0.6%. `lsp_check` and `next_generate` exceed `given`'s [input limit](../../coda/graph/README.md#passes-on-calls) (doubling it saved <0.1%).

## A row with two ends · 2026-12-26

Vs `e9b4787a`. `window` computes sliding-window maxima (size 1,000 over 4,000,000 numbers) via [`env.std.deque`](../../lyren/std/deque.lyr) of records, then rotates 100,000 numbers 4,000,000 times. Shortest (median) of 7 interleaved runs:

| Program | Before (ms) | After (ms) | Inst ratio | Bytes before | After |
| --- | ---: | ---: | ---: | ---: | ---: |
| `window` | 196.1 (197.2) | 140.6 (141.5) | 0.65 | 25,205 | 24,451 |
| `tally` | 404.6 (422.0) | 341.4 (349.3) | 0.75 | 23,386 | 22,472 |
| `lines` | 159.1 (161.6) | 134.7 (137.2) | 0.85 | 20,262 | 20,139 |
| `stable` | 235.4 (237.8) | 216.3 (218.0) | 0.87 | 15,972 | 16,172 |
| `names` | 718.2 (778.7) | 644.2 (690.6) | 0.93 | 22,230 | 22,841 |
| `timers` | 228.2 (229.1) | 232.4 (235.2) | 0.97 | 16,406 | 16,309 |
| `sweep` | 63.1 (63.7) | 61.9 (63.1) | 0.97 | 14,839 | 15,164 |
| `sort` | 179.1 (179.3) | 172.8 (173.6) | 1.00 | 16,909 | 17,270 |
| `search` | 253.2 (254.2) | 231.6 (232.2) | 1.00 | 13,652 | 14,013 |

(`sort`, `search` and `timers` time shifts reflect code placement.) At 300,000 numbers per half of `window` (million instructions): before 187.5 / 75.5 -> [generator](../../lyren/generate/README.md) changes 169.2 / 56.3 -> `all` order change 137.4 / 51.2. Changes:

- **Neighbor words & direct `mut` fields:** Element words use [offsets from the first word](../../lyren/generate/arrays.md#loads-and-stores) (one bounds check); `mut` record fields read/write [directly](../../lyren/generate/owners.md#loans) instead of via an ownership-checking call.
- **Short copies (≤15 bytes):** Restored single-instruction [whole copies](../../coda/lift/README.md) (regressed since `be2e8d1b`); `lines` went 1,765 M (`474902b4`) -> 2,062 M -> 1,749 M instructions.
- **Fourth `embed` round after `loads`:** Inlines 3-deep deque slot helpers in [`all`](../../coda/graph/README.md#optimize-a-module) (without `loads`: 144.0 M first half; extra `given`/`fold` did nothing).

`optimize` takes 13% more instructions for `window` (~10 ms/build); `all` [work cap](../../coda/graph/README.md#size-of-a-request) drops from 65,000 to 57,000; total tool size rose from 10.56 to 10.61 MB (instructions within 0.3%). Remaining: 14–17% of `sort`, `tally` and `window` instructions are memory-end bounds checks.

## What each operation takes and gives · 2026-12-26

Vs `0add0b96`. Four opcode-query helpers took 21% of `optimize` instructions. [words.lyr](../../coda/graph/words.lyr) now populates three byte tables at startup, loops test common literal/binary ops first, and x86-64 tracks [upper bounds](../../coda/arch/x64/README.md#distances) for bytes, remainders, masks, shifts and constant products to fold table displacements:

| Tool | Total speedup | From distances |
| --- | ---: | ---: |
| `optimize` | 1.15–1.16× | 1.01× |
| `x64_linux` | 1.07–1.08× | 1.01× |
| `bind`, `c0_wide` | 1.01× | 1.01× |

Full build tool instructions dropped 1.07× (map) and 1.09× (split); shortest of 60 runs fell 28.2 -> 24.1 ms (map) and 13.1 -> 11.4 ms (split) for `optimize`, and 5.0 -> 4.7 ms for `x64_linux`. Output is identical; 16 tools grew 317 bytes; 27 programs unchanged. Rejected: splitting rare ops slowed `x64_linux` 0.5%; folding `(x + a) + b` sped tools ≤1.3% but cost `optimize` 1.0% (+0.3% net build).

## Room that no call can use up · 2026-12-26

Vs `5610eec5b`. Stack-room checks took 16% of `optimize` instructions. [`frames`](../../coda/graph/frames.md#room-that-surely-is-there) now sums max call-path usage and omits checks guaranteed to fit the module's room.

| Target | Instruction speedup | Size ratio |
| --- | ---: | ---: |
| 27 programs (collections, numbers, text) | 1.06× (1.00–1.16×) | 0.93 |
| `lift`, `optimize`, `x64_linux` | 1.10×, 1.09×, 1.08× | 0.87–0.94 |
| `bind`, `lsp_parse`, `next_collect` | 1.03× | — |
| `lsp_check`, `next_generate` | 1.00× | — |
| Full build tools (map / text split) | 1.05× / 1.08× | — |

All 65 workspace tools shrank from 10.81 to 10.52 MB (none grew). Shortest of 24 `optimize` runs fell 26.9 -> 26.6 ms (map) and 12.8 -> 12.6 ms (split). Multi-placement x86-64 means and Node.js 22 Wasm speedups:

| Program | x86-64 (ms) | × | Wasm × | Program | x86-64 (ms) | × | Wasm × |
| --- | ---: | ---: | ---: | --- | ---: | ---: | ---: |
| text search | 3.54 -> 2.66 | 1.33 | 1.19 | capitals | 16.01 -> 15.76 | 1.02 | 1.04 |
| counts chars | 2.91 -> 2.37 | 1.23 | 0.87 | hashes text | 20.49 -> 20.50 | 1.00 | 1.01 |
| cuts text | 1.26 -> 1.16 | 1.08 | 1.11 | `tally` | 675.3 -> 634.4 | 1.06 | 1.11 |
| compares (`==`) | 2.31 -> 2.17 | 1.07 | 1.07 | `search` | 287.2 -> 272.7 | 1.05 | 1.04 |
| checks UTF-8 | 18.77 -> 17.63 | 1.07 | 1.00 | `sweep` | 78.5 -> 76.3 | 1.03 | 1.07 |
| splits words | 2.83 -> 2.70 | 1.05 | 1.05 | `sort` | 211.9 -> 211.0 | 1.00 | 1.00 |
| lists | 6.69 -> 6.46 | 1.04 | 1.12 | `stable` | 293.2 -> 295.7 | 0.99 | 1.00 |

Means: 1.09× (first 9), 1.03× (library probe), 1.05× (all in Node.js 22; char-count Wasm regression unexplained; text-search placement spread tightened from 2.8–4.9 to 2.5–2.8 ms). Because [stack bounds](../../coda/machine/README.md#the-bound-of-the-stack) count remaining charges, 11 tools reserve more stack (`filter`/`lower` 388 -> 708 KB, `link` 580 -> 836 KB, `x64_linux` 452 -> 644 KB, others ≤128 KB more; 2 reserve 64 KB less). Cloning small multi-caller functions was skipped (est. 1.025× instructions, <1% wall time).

## Ways that a processor cannot guess · 2026-12-27

Vs `7c0fe5f0`. A TAGE branch-predictor model on the text-split `optimize` run found 390,000 mispredictions in 21.5 M branches (~1/6 of runtime: 1/5 in instruction stepping due to two literal lengths, 1/8 in operation-form lookup). Changes: [length/type tables](../../coda/graph/places.lyr) index by `(op, type)`; [`step` and `next_open`](../../coda/graph/code.lyr) cut branches; predicates like `is_pair` live in [words.lyr](../../coda/graph/words.lyr); drivers map pass names to IDs once.

| Metric | Before | After |
| --- | ---: | ---: |
| TAGE mispredictions / total branches (split) | 390,000 / 21.5 M | 322,000 / 17.1 M |
| `optimize` instructions: map / split | 232.0 M / 91.0 M | 205.2 M / 78.6 M |
| Shortest of 60 runs: map / split | 32.5 / 15.0 ms | 29.5 / 13.3 ms |

(Host was slower that day; compare columns only.) `x64_linux`: 1.04× fewer instructions, 5.01 -> 4.86 ms. Full build tools: 1.06× (map), 1.09× (split). Byte-identical output across 505 test modules and random runs; workspace tools +11 KB. Rejected: combining value/literal lookup slowed `optimize` 2%. Stepping gained 0.38 ms vs 0.43 ms predicted; `valgrind --branch-sim=yes` over-reports 3–4× vs TAGE; no remaining function exceeds 10%.

## Data for others · 2026-12-26

Vs `947ad9af`. Targeted changes for [checksums](../../lyren/std/checksum/README.md) and [encodings](../../lyren/std/json.md) across four new [programs](std/README.md) (shortest of ≥7 runs, ms):

| Change | Program | Before | After |
| --- | --- | ---: | ---: |
| `crc32` processes 4 bytes/step | `sums` | 214 | 140 |
| [`vec.truncate`](../../lyren/elaborate/vecs.md) in one step (no `pop` loop) | `letters` | 360 | 243 |
| [UTF-8 check](../../lyren/generate/runtime_utf8.lyr) scans 16 ASCII bytes at once | `letters` | 211 | 182 |
| Variable shift is [one instruction](../../coda/lift/README.md) | `documents` | 361 | 343 |
| [`f64.parse`](../../lyren/std/parse.md#the-numbers-of-a-type) uses one mul/div for short numbers | `documents` | 339 | 306 |

Existing programs (shortest of 9 interleaved runs):

| Program | Before (ms) | After (ms) | Inst | Bytes | Program | Before (ms) | After (ms) | Inst | Bytes |
| --- | ---: | ---: | ---: | ---: | --- | ---: | ---: | ---: | ---: |
| `lines` | 138.3 | 123.6 | 0.88 | 19,006 -> 19,481 | `sort` | 188.1 | 183.8 | 1.00 | 16,359 -> 16,878 |
| `names` | 902.1 | 845.0 | 0.94 | 21,369 -> 22,547 | `tally` | 372.8 | 354.2 | 1.00 | 20,819 -> 20,893 |
| `stable` | 230.9 | 224.1 | 0.98 | 15,359 -> 16,214 | `search` | 224.9 | 230.5 | 1.00 | 12,667 -> 13,350 |
| `timers` | 227.7 | 201.1 | 0.98 | 15,248 -> 15,254 | `window` | 131.5 | 129.0 | 1.00 | 22,488 -> 22,671 |
| `sweep` | 64.8 | 61.8 | 0.99 | 14,168 -> 14,414 | | | | | |

(Last 4 have identical instruction counts, indicating host variance.) Also changed: **word copies** ≤128 bytes on [x86-64](../../coda/arch/x64/README.md) (+200–300 bytes, helps `lines`/`names`); **per-width UTF-8 paths** (200 checks: 400 KB `é` 223 -> 58 ms, 600 KB `日` 255 -> 99 ms, ASCII 23 -> 8 ms; verified on 22 M random byte rows); **[`move`](../../coda/graph/tails.md) and `jumps`** for single tail calls and self-recursion; **`csv.add`** switched from `builder.view` (quadratic in `rows`) to `builder.ends`. `next_generate` now searches name uses backwards (111 M -> 40 M instructions, 10 -> 4 ms on a 921-line program); `optimize` takes 5% more on it; total tool size dropped 10.58 -> 10.49 MB.

## Words of 64 bits · 2026-12-27

Vs `9a7ace5f`. For [`env.std.num.big`](../../lyren/std/big.md), the [lifter](../../coda/lift/README.md#words-of-64-bits) now emits native 64-bit ops, `fold` removes [split/join halves](../../coda/graph/shorter.md#halves-of-a-word), and `inputs` carries [whole 64-bit loop values](../../coda/graph/shorter.md#halves-that-a-block-gets). Six loops (100 M trips; last 200 M), shortest of 7 interleaved runs (ms):

| Loop | Before | After |
| --- | ---: | ---: |
| `x * a + b` on loop-carried `u64` | 158 | 105 |
| `x ^ (x << 13)`, `x ^ (x >> 7)`, `x ^ (x << 17)` | 267 | 173 |
| Variable-count bit rotation | 389 | 114 |
| Minimum of generated `u64` sequence | 75 | 58 |
| `xs[i] := xs[i] + c` on 1,000-element `u64` vec | 120 | 80 |
| `ys[i] := ys[i] + k * xs[i] + c` with carry | 1,086 | 490 |

New [programs](std/README.md) (requiring `xs[a..b]` vec ranges, vs first runnable version): `digits` 1,236 -> 516 ms (43,210 -> 40,517 bytes), `powers` 752 -> 329 ms (51,565 -> 48,007 bytes). Of the 13 earlier programs, `documents` 297 -> 283 ms, `tally` 359 -> 350 ms; others within 1% (except noisy `names`/`lines`). Notes:

- **Whole-loop carry required:** 64-bit ops alone slowed loop 1 to 210 ms and loop 4 to 132 ms from per-iteration split/join overhead.
- **Zero-fill, shifts & tail loops:** Zero vecs use stack 32-zero [`vec.append`](../../lyren/elaborate/vecs.md); carry shift uses `x >> 1 >> (63 - n)` (no `n == 64` check); vec/box-owning loops lower to [jumps](../../lyren/generate/lowering.md) instead of overflowing the stack around ~100,000 iterations.
- **Comparison:** Go takes 151 ms (`digits`) / 28 ms (`powers`); MoonBit 126 / 56 ms. Coda lacks 64×64->128 multiply (>50% of `digits` is 4 half-muls + 18 adds) and decimal output divides the whole number per 19 digits (Go splits recursively).

## Where functions begin · 2026-12-27

After [`checks`](../../coda/graph/checks.md#one-check-for-two) learned products, shifting `search` by 72 bytes slowed it 3–6% despite identical instructions. Aligning every function to [32 bytes](../../coda/arch/x64/README.md#places-of-code) isolates loops from earlier functions. Shortest of 5 interleaved runs (ms), vs `6e5eaa10`, with [library changes](performance.md#tests-that-draw-values--2026-12-27), and with 32-byte alignment:

| Program | Before | Changed code | New places |
| --- | ---: | ---: | ---: |
| `search` | 224 | 237 | 222 |
| `stable` | 219 | 231 | 226 |
| `documents` | 286 | 298 | 285 |
| `rows` | 315 | 324 | 309 |
| `timers` | 200 | 209 | 197 |
| `letters` | 188 | 187 | 178 |
| `lines` | 137 | 139 | 140 |

`stable` (same instructions) and `lines` (3% fewer) remain 2–3% slower from intra-function loop placement. Workspace tools (10.9 MB) grew 2.1%; `optimize` runtime unchanged.

## Values on the stack of WebAssembly · 2026-12-27

Vs `290ad498c`. Keeping non-literal values [on the Wasm operand stack](../../coda/graph/webassembly.md) and sharing remaining locals across 18 [library](std/README.md) and 11 [Are We Fast Yet](awfy/README.md) programs (`compile_wasi`, Node.js 22.24, `write` loop replacing `send`): both sets shrank to 0.72 bytes, sped up 1.03× / 1.06× with both V8 tiers and 1.45× / 1.46× on the baseline tier (which keeps locals in memory). Representative full-tier results:

| Program | Bytes before | After | Before (ms) | After (ms) |
| --- | ---: | ---: | ---: | ---: |
| `letters` | 46,388 | 33,825 | 315.4 | 240.3 |
| `towers` | 34,776 | 25,232 | 212.2 | 172.0 |
| `havlak` | 92,803 | 66,666 | 284.2 | 252.7 |
| `sort` | 28,639 | 20,951 | 214.2 | 214.7 |
| `roads` (worst ratio) | 27,551 | 20,067 | 1,366.5 | 1,391.7 |

The two [physics engines](../../lyren/examples/realworld/physics/README.md#speed-and-size-as-wasm) shrank to 52–59% of their bytes (a tenth from [constant room](../../coda/graph/frames.md#room-that-surely-is-there)), and that plus [return-only function inlining](../../coda/graph/tails.md#the-place-of-the-only-call) sped their native builds up to 27%. Native sizes of the 29 programs were unchanged except `havlak` (−32 bytes) and `spans`/`window` (+224 bytes); `optimize` takes 1% longer.
