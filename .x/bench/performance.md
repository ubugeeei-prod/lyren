# Performance and verification goals

We aim for Go-like build, check and test latency, Zig-like executable size,
Rust-like native runtime and the verification depth of Lean and Cubical Agda.
Compare equivalent work on the same host and record tool versions, cache
state, linking and correctness checks. We have no matched Go latency baseline.

## Mac baseline · 2026-12-21

macOS 26.6.2 arm64, checkout `af91b7618759`, local [CLI](../../lyren/build/README.md#run-lyr)
`lr192` (1,342,944 bytes,
SHA-256 `0a68034e4f955ea1bbe12333582adf27c14cc0500af63684506f9ebe2b8dd97d`).
Its sources still ended in `.lr`. This page writes the new names.

Start with three fresh workspace copies without `.work`. In each root, run
each row four times consecutively in order, using a new process each time.
Use zsh 5.9.2 `time` with `TIMEFMT='%*E wall %M maxrss'`. Columns show median
wall time and maximum process RSS for first runs (3) and unchanged repeats (9).
For build and test, `--ai` confirmed a cold miss followed by three warm hits.
The suite reruns on every hit. Check and exec have no artifact cache.
Their columns distinguish launch order only. OS caches stayed live.

| Arguments to `lr192` | First (s) | Repeat (s) | First RSS (KiB) | Repeat RSS (KiB) |
| --- | ---: | ---: | ---: | ---: |
| `check lyren/bootstrap/c0/core/compiler.lyr` | 3.208 | 3.212 | 5,152 | 5,152 |
| `--ai build //bootstrap:compiler` | 8.386 | 4.427 | 7,296 | 8,320 |
| `--ai test //std:spec` | 2.367 | 1.161 | 9,088 | 8,272 |
| `exec .x/bench/mix.lyr` | 1.839 | 1.841 | 5,584 | 5,584 |

All 48 launches succeeded. `.work/dev/bootstrap/compiler.b0` matched
[the pinned image](../../lyren/bootstrap/c0/core/compiler.b0) byte for byte.
All four [UTF-8 and arithmetic cases](../../lyren/std/spec.lyr) passed each time.
For exec, redirect stdin from a one-byte file containing `00` hex and stdout
to a file. The million updates always returned hex `48 51 fe 73`.
Timing includes compilation and VM execution.

After these rows, `du -sk .work` reported 104 KiB allocated. File lengths
totaled 94,210 bytes (compiler 53,984, suite 40,194, two 16-byte keys).

## Mac boot, check and build · 2026-12-25

macOS 26.4.1 on an Apple M5 Pro with 15 cores, checkout `fbd8d36983`, linked with
mold 3.1.0. Other work kept the load between 26 and 31. Each row is the median of
three runs in a fresh clone, or of five for the second check.

| Command | State | Wall (s) | User + system (s) |
| --- | --- | ---: | ---: |
| `./x boot` | `LYREN_BOOT_REBUILD=1` | 12.6 | 6.5 + 5.4 |
| `./x boot` | nothing changed | 1.4 | 0.6 + 0.3 |
| `./x check` | no results in `.work` | 2.9 | 7.4 + 3.8 |
| `./x check` | nothing changed | 1.5 | 2.8 + 0.8 |
| `./x build --jobs 1` | no binaries in `.work` | 5.8 | 3.2 + 1.3 |
| `./x build --jobs 4` | no binaries in `.work` | 2.0 | 3.3 + 1.3 |
| `./x build --jobs 8` | no binaries in `.work` | 1.1 | 3.3 + 1.4 |
| `./x build --jobs 8` | nothing changed | 0.3 | 0.2 + 0.5 |

A day later a boot looks at each part of
[an install](../../lyren/bootstrap/b0/native/README.md#reuse) on its own. Medians of
three runs in seconds, which took turns on the same Mac under a load of 4 to 8:

| `./x boot` after | Wall (s) | Tools built |
| --- | ---: | ---: |
| `LYREN_BOOT_REBUILD=1` | 10.0 | 53 |
| A new comment in a pass of Coda | 5.8, and as long as a rebuild before | 2 |
| A new name in the linter | 2.1 | 1 |
| No change | 0.6 | 0 |

A check runs its suites again even if nothing changed. Four Unicode suites of the
standard library take 2.1 of the 2.8 seconds: `std#clusters`, `std#cases`,
`std#unicode` and `std#normal`.

These changes made the difference, measured on the same machine. The load differs
from row to row and from the table above, so compare only within a row.

| Change | Measured | Before (s) | After (s) | Load |
| --- | --- | ---: | ---: | ---: |
| #1934 | cold boot | 264.7 and 359.6 | 117.5 and 66.4 | not noted |
| #2144 | cold boot, 8 jobs instead of 1 | 32.2 and 34.3 | 19.7 and 22.2 | 98–103 |
| #2211 | cold and warm check | 25.99 and 3.52 | 5.27 and 0.61 | 87–91 |
| #2380 | cold and warm check | 5.38 and 0.67 | 3.01 and 0.54 | 73–84 |
| #2441 | cold and warm check | 3.11 and 0.53 | 2.48 and 0.46 | 60–64 |
| #2466 | warm check | 0.49 | 0.43 | 95–100 |

## Blacksmith reports

The [Linux x86-64 run for this revision](https://github.com/ubugeeei-prod/lyren/actions/runs/50754338030)
measured a 25,411-byte Lyren ELF and 880.966 ms median for the
[same recurrence](README.md). The [native log](https://github.com/ubugeeei-prod/lyren/actions/runs/50754338030/job/156618261065)
covers seven verified launches after one warmup, including pipes and startup,
excluding compilation. Zig was unavailable. Linking, optimization and
Lyren's instruction budget differ across tools. One loop cannot rank languages.

The [workflow](../../.github/workflows/resources.yml) archives `index.md` and raw
samples in `lyren-resources-<run>-<attempt>` for 30 days.
[Resource guards](../resources.lyr) cover compiler RSS, tool and example
sizes and allocated storage including four example profiles. The
[comparison driver](../compare.lyr) records verified native timings and RSS.
Only scheduled and manual runs add Hyperfine compiler
miss/hit timings and [synthetic graphs](scale.md).

## Proof checking

**0 of 4** [legacy cases](../../lyren/.x/runner/legacy/README.md) that ask for a
checked proof have kernel evidence. They are the cases of
[R036, R064](../../lyren/.x/tests/types/proofs/proofs.lyr),
[R058](../../lyren/.x/tests/types/conversion/conversion.lyr) and
[R114](../../lyren/.x/tests/evaluation/numbers/approximation.lyr), which say
`prove := "checked"`. They keep the draft grammar, so no checker reads them.
[Adapter matches](../coverage.md) and passing assertions give no proof credit.

The [dependent checker](../../lyren/compiler/dependent/README.md) has a kernel,
which rechecks every program that it accepts. The cases that name this checker
count apart from these four.

Count only independently kernel-checked terms. Keep unsupported cases,
holes and timeouts in the denominator. Track invalid proofs rejected
separately. Extend this small set to cover [dependent and cubical rules](../../lyren/.x/spec/09-types.md),
including path endpoints, transport and higher faces.

## Linux boot · 2026-12-25

A virtual machine with four processors and Linux 6.18. Each row is the median of three
runs of `./x boot`, and the runs of both revisions took turns.

| Revision | Wall (s) | User (s) | System (s) |
| --- | ---: | ---: | ---: |
| `3c8cea74a` | 17.1 | 19.7 | 11.8 |
| The next one, with [`filter` in the first stage](../first_stage.sh) | 6.2 | 11.7 | 2.5 |

The first programs of a boot make a system call for each byte. They made C0, the
lowerer, the binder and the linker before, and now only the lowerer with buffers. The
packages of both revisions are the same, byte for byte.

Since the revision after that a boot also takes over
[what is in the install before it](../../lyren/bootstrap/b0/native/README.md#reuse).
Each row is the median of three runs again.

| State | Wall (s) | User + system (s) |
| --- | ---: | ---: |
| `LYREN_BOOT_REBUILD=1` | 6.8 | 12.3 + 2.5 |
| One filter changed | 0.6 | 0.8 + 0.3 |
| Nothing changed | 0.2 | 0.2 + 0.05 |

## Commands for the full dialect · 2026-12-25

The same machine as above. A unit of seven files and 43 KB goes through every filter,
with the text of eight colors as its output. Each number is the middle one of three
medians of 40 runs in milliseconds, each run has a new directory, and the revisions
took turns. The first one is from before this work.

| Revision | `lyr check` | `lyr exec` | `lyr build` |
| --- | ---: | ---: | ---: |
| `b5a15f33f` | 38.9 | 59.1 | 100.6 |
| `cfb2b2bf6`, with filters that Coda compiled | 16.7 | 25.4 | 40.7 |
| `d8f88d9d3`, with names from a table and images by words | 14.5 | 21.6 | 37.7 |
| The next one, where [independent filters](../../lyren/cli/next.lyr) run at once | 11.9 | 17.6 | 28.4 |

The last step needs a second processor. On one processor `lyr build` does the check for
`next_coda` also for a unit that turns out to have an error.

A first version of this table had a unit with sixteen colors. The evaluator of
`b5a15f33f` stopped at a limit there, so its time for `lyr exec` was too short.

These are the instructions of the filters on the unit with sixteen colors, in millions:

| Filter | `326a01cdd` | With the [lowerer](../../coda/arch/x64/README.md) of the last row above | The last row above |
| --- | ---: | ---: | ---: |
| `lsp_parse` | 29.4 | 28.4 | 19.2 |
| `next_groups` | 12.9 | 11.7 | 10.0 |
| `lsp_check` | 31.5 | 30.1 | 28.3 |
| `lsp_settle` | 7.1 | 5.7 | 4.3 |
| `next_collect` | 8.8 | 7.6 | 6.3 |

### Several bytes at once

Later on the same day the machine was faster, so this table starts again with the first
revision. The numbers come about as those above.

| Revision | `lyr check` | `lyr exec` | `lyr build` |
| --- | ---: | ---: | ---: |
| `b5a15f33f` | 38.3 | 55.2 | 91.4 |
| `1f9b2e499` | 12.3 | 17.7 | 27.7 |
| The next ones, with [streaks](../../coda/arch/x64/README.md#streaks) | 11.0 | 16.0 | 27.2 |

The filters hand trees of 223 KB to each other. These are their instructions on the unit
with sixteen colors, in millions:

| Filter | `1f9b2e499` | With streaks |
| --- | ---: | ---: |
| `lsp_parse` | 19.2 | 16.1 |
| `next_groups` | 10.0 | 7.4 |
| `lsp_check` | 28.7 | 26.1 |
| `lsp_settle` | 4.6 | 1.5 |
| `next_run` | 32.0 | 26.0 |
| `next_observe` | 4.6 | 1.4 |
| `next_coda` | 8.2 | 4.8 |
| `next_collect` | 7.5 | 4.8 |
| `next_generate` | 15.7 | 12.8 |

### Files that imports lead to

Since `15c7f4179` a command takes only the root and looks for the modules itself. The
driver spent more on that than some filters on their work: it read each source byte by
byte twice, asked for the root and the dialect of a folder again for each file and copied
sources and trees into one text before it handed them on. The unit of these numbers has
the seven files as above, of which the library has five under `std`. Both revisions
took turns 300 times, 200 for `lyr exec`, and the numbers are medians in milliseconds.

| Command | `00233330a` | The next one |
| --- | ---: | ---: |
| `lyr check` with the root alone, beside no workspace | 15.9 | 14.5 |
| `lyr check` with all seven files | 11.0 | 10.1 |
| `lyr check lyren/std/next/color.lyr` in this repository | 23.6 | 21.5 |
| `lyr exec` with the root alone | 20.2 | 18.4 |

The medians shift with other work on the machine, and the fastest runs differ more: 12.6
and 10.7, 8.2 and 7.2, 14.8 and 11.3, 17.1 and 15.2. These are the costs of the driver
without its filters:

| Command | Instructions, millions | System calls | Bytes read and written, MB |
| --- | ---: | ---: | ---: |
| The root alone | 10.1 → 2.4 | 4,413 → 2,058 | 5.1 → 3.3 |
| `color.lyr` in this repository | 21.0 → 5.9 | 10,765 → 3,746 | 6.3 → 3.6 |

### Divisions

A profile by instructions shows a division as one of them, though it takes as long as
ten or more. A count of the divisions that run found 72,000 in `lsp_check` for the unit
of 43 KB above, half of them for the question how many frames still have room. Coda
[multiplies](../../coda/arch/x64/README.md#registers) by now where the divisor is a
literal. A union of two masks walked all their bits and divided twice for each, and
ends with the last one that matters. In [Tono](../../tono/README.md) the search for a
countermodel divided for each digit of each assignment, and counts up instead.

| Program | Divisions | Instructions | Shortest time |
| --- | ---: | ---: | ---: |
| `lsp_check`, 43 KB | 72,000 → 3,000 | 26.1 M → 23.1 M | 3.29 → 3.14 ms |
| Tono, 292 sessions of a client | 105,000 → 30,000 | 66.2 M → 65.7 M | 6.26 → 6.08 ms |

The two versions of each program took turns, 300 and 150 times, on a shared virtual
machine whose medians vary more than this. A part of the first row comes from tests that
the checker no longer makes twice.

## Linux measurements · 2026-12-21

Blacksmith Linux x86-64, four vCPUs. Each column links to a separate
[Hyperfine job](../../.github/workflows/resources.yml). Values are median
wall milliseconds. Changes are cumulative and runner load can vary.

| Workload | Runs | [af91b76](https://github.com/ubugeeei-prod/lyren/actions/runs/50754966909) | [445f8cd](https://github.com/ubugeeei-prod/lyren/actions/runs/50755806705) | [63037e4](https://github.com/ubugeeei-prod/lyren/actions/runs/50760417174) |
| --- | ---: | ---: | ---: | ---: |
| Compiler target miss | 5 | 5269.08 | 3280.78 | 1733.64 |
| Compiler target hit | 10 | 2793.29 | 273.95 | 143.50 |
| 1,000 nodes | 5 | 345.13 | 330.78 | 177.59 |
| 10,000 nodes | 5 | 1121.19 | 1154.00 | 596.07 |
| 100,000 nodes | 5 | 8808.33 | 9036.13 | 4834.10 |

The compiler rows run `lyr build //bootstrap:compiler`. A miss moves
only the target key aside after warmup. Filesystem caches remain warm.
The hit still included startup, manifest parsing, planning and validation.
[latency.md](latency.md) has the times of the present commands on a Mac.

Each [synthetic graph](scale.md) run includes compilation
of the probe, setup, scans and reference checks. On the largest graph,
an unchanged input, one leaf edit and one shared edit recomputed 0, 1 and
100,000 nodes respectively. Peak RSS was 5,744 KiB at 63037e4.
Real workspace scaling and interactive edit latency still need measurement.

At 63037e4 the [native loop](README.md) took 49.64 ms
versus 1.21 ms for Rust across seven launches per implementation.
The Lyren ELF was 21,059 bytes. The packed CLI occupied 1,413,056 bytes
and the separate static bootstrap seed 4,048 bytes. The four-profile
workspace used 180 KiB of allocated disk. Compiler build RSS was 6,296
KiB on a miss and 5,556 KiB on a hit.

## Operators on bits · 2026-12-25

The machine of the boots on Linux above. S0 has no operator on bits, so a program adds sixteen
digits for `x & y`. Since these changes the [lowerer for
Linux](../../lyren/compiler/backends/native/README.md#compact-linux-programs) and the
[lifter of Coda](../../coda/lift/README.md) make one instruction of them. Times are the
shortest of 15 runs or more, and the revisions took turns.

| Program | Before (ms) | After (ms) | Instructions before | After |
| --- | ---: | ---: | ---: | ---: |
| 2,000,000 rounds with one `^`, from `lyr build` through the generator | 78.3 | 10.0 | 930.0 M | 134.0 M |
| The same rounds without it | 8.5 | 8.5 | 120.0 M | 120.0 M |
| FNV-1a of 480,000 bytes and CRC-32 of 60,000 with the [library of S0](../../lyren/std/checksum/), development profile | 11.5 | 4.7 | 215.6 M | 76.3 M |
| The same through Coda | 5.2 | 2.2 | 70.3 M | 24.2 M |

Tono asks the library for sets of slots. Its three measured questions take 1, 2 and 5
percent fewer instructions than before. In the evaluator of `lyr exec` the same sum
made no difference that a clock could see, so its loop stays.

## Elements of arrays and vectors · 2026-12-25

The machine of the boots on Linux above. A program from the generator [loads and stores
an element](../../lyren/generate/arrays.md#loads-and-stores) in place, where it called a
function of its runtime. Each program makes 2,000,000 rounds with one element and a step
of a generator of pseudo-random numbers, which takes 8.6 ms and 120.0 M instructions
without the element. Times are the shortest of 40 runs, and both revisions took turns.

| One element of each round | Before (ms) | After (ms) | Instructions before | After |
| --- | ---: | ---: | ---: | ---: |
| `u8` of a constant table | 21.4 | 9.5 | 320.0 M | 146.0 M |
| `u16` of a constant table | 22.5 | 11.6 | 334.0 M | 160.0 M |
| `u32` of a constant table | 15.6 | 9.9 | 248.0 M | 154.0 M |
| `u32` of a `ref (array u32 8)` | 16.3 | 10.5 | 262.0 M | 172.0 M |
| `u8` of a slice | 22.6 | 11.8 | 354.0 M | 186.0 M |
| `u32` of a slice | 17.4 | 12.3 | 282.0 M | 188.0 M |
| `u8` of a vector, with the check of its index | 49.1 | 14.4 | 790.0 M | 292.0 M |
| `u32` of a vector, with the check of its index | 49.0 | 15.9 | 726.0 M | 300.0 M |
| A write of a `u8` to an array | 25.3 | 10.0 | 330.0 M | 156.0 M |
| A write of a `u32` to an array | 16.7 | 10.7 | 254.0 M | 154.0 M |

984 programs of the tests that go through the generator take 38.7 MB together where they
took 39.0 MB. Each of them behaves as before. A program that reads vectors of six types
grew by 6 percent. Nothing changed for `lyr exec`, and Coda has loads of its own.

## Slots and blocks · 2026-12-25

The machine of the boots on Linux above. A program from the generator called its runtime
five times for a node of a tree that it built, matched and dropped. Now a request takes
[a slot](../../lyren/generate/program.md) back in one call, and tags, fields and words of
a block are read in place. The linker [multiplies](../../lyren/compiler/backends/native/README.md#compact-linux-programs)
where it divided by a number of the program, as each function that counts its calls does.
Times are the shortest of 31 runs, and the two versions took turns.

| Program | Before (ms) | After (ms) | Instructions before | After |
| --- | ---: | ---: | ---: | ---: |
| 40 sums of a tree of 16,383 nodes | 28.8 | 14.5 | 471.0 M | 234.1 M |
| 2,000 lists of 100 numbers, built and taken apart | 10.7 | 6.5 | 183.4 M | 107.6 M |
| 70,000 rounds of [kept](../../tests/compiler/program/kept.lyr) | 122.1 | 108.5 | 1,790.3 M | 1,502.1 M |
| 200,000 rounds of [alternatives](../../tests/compiler/program/alternatives.lyr) | 60.6 | 52.5 | 1,059.0 M | 924.8 M |
| `fib 32`, which only calls | 51.1 | 44.3 | 763.3 M | 763.3 M |
| 200,000 rounds with 53 quotients and as many rests | 44.0 | 28.0 | 567.8 M | 486.4 M |
| A loop on `u64` without any of these | 148.1 | 147.3 | 2,291.0 M | 2,291.0 M |

A count of instructions shows a division as one, so `fib 32` gains without any fewer. A
small program grew by up to 4 percent, since each `match` on a tree has its loads in place.
970 of the 1,156 units of the tests changed, and each of them behaves as before.

## Generated programs through Coda · 2026-12-25

The machine of the boots on Linux above. `lyr build` gives a program from the generator to
the [passes of Coda](../../lyren/generate/program.md#through-coda), where it called the
process linker. Times are the shortest of 31 runs or more, and both revisions took
turns. They include the start of the process.

| Program | Before (ms) | After (ms) | Instructions before | After | Bytes before | After |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| `fib 32` | 50.0 | 23.2 | 763.3 M | 265.2 M | 28,675 | 9,366 |
| `mix 10000000`, a loop on `u64` | 148.0 | 45.4 | 2,291.0 M | 529.7 M | 30,275 | 9,687 |
| `turn 50000000`, a loop on `u32` | 145.1 | 62.7 | 2,250.0 M | 400.0 M | 28,035 | 9,017 |
| 2,000 lists of 100 cells, built and summed | 10.9 | 2.7 | 183.4 M | 45.4 M | 39,491 | 13,017 |
| A tree of 16,383 nodes, folded 40 times | 28.6 | 7.6 | 471.0 M | 90.4 M | 43,971 | 14,820 |
| [kept](../../tests/compiler/program/kept.lyr), blocks behind lists, boxes and vectors | 116.9 | 26.4 | 1,790.3 M | 465.0 M | 53,379 | 20,414 |
| [lent](../../tests/compiler/program/lent.lyr), 100,000 loans of an element | 9.7 | 1.7 | 152.0 M | 27.4 M | 40,323 | 13,934 |
| [packed](../../tests/compiler/program/packed.lyr), 2,097,152 octets read ten times | 200.7 | 47.2 | | | 37,699 | 12,608 |

Of the units that the tests build, 958 go this way. The 184 that need no generator grew by
83 bytes, for the two routines that send bytes and stop. All 1,142 programs do the same as
before, and take 14.0 MB together instead of 37.4 MB.

A build takes longer, since three filters do what `link` did in about 1 ms: 7 to 8 ms more
for a small program and 15 ms for `kept`, the shortest of 15 builds. A program that asks
for a file goes to `link` as before, and the lifter finds that out in 1 to 4 ms.

## Changed suites · 2026-12-26

The machine of the boots on Linux above. [`lyr test --mutate`](../../lyren/test/mutation.md)
compiled a suite in S0 for each change and ran it. Now up to 64 changes share a program
with a [switch](../../lyren/compiler/inspect/README.md#changes-of-the-code) for each, and
those of a long suite come from [Coda](../../coda/arch/x64/README.md). Times are one run
with `--jobs 4` in seconds.

| Suites | Changes | Before | After |
| --- | ---: | ---: | ---: |
| All 54 in one command | 19,979 and 19,776 | 261.3 | 65.9 |
| `//std/regex:drawn_spec` | 2,154 | 79.2 | 15.1 |
| `//std/regex:both_spec` | 2,317 | 66.0 | 10.7 |
| `//std/regex:back_spec` | 2,871 | 62.7 | 12.7 |
| `//std/regex:sweep_spec` | 2,319 | 48.0 | 8.3 |
| `//std/text/unicode:case_spec` | 552 | 23.3 | 4.9 |
| `//std/regex:spec` | 2,257 | 18.0 | 2.5 |
| `//std/compress:spec` | 549 | 12.9 | 2.8 |
| `//bootstrap:spec` | 4,497 | 10.0 | 1.5 |
| `//std/encoding:json_spec` | 593 | 1.8 | 0.4 |
| The 39 suites that took less than 2 seconds, one after the other | | 27.8 | 8.1 |

The two numbers in the first row differ because `std/web` changed between the two
revisions. No suite got slower. Half of them gained a factor of 3.4 or more. Those with
few changes gained the least, since the run without a change takes as long as before.

The programs of a group cost more per run than the suite alone, 2.7 ms instead of 1.8 ms
for `json` and 308 ms instead of 180 ms for `drawn`. Coda brings the latter down to 67 ms
and takes about 180 ms to make the program. So it makes those of a suite with more than
12 turns for each record of its image.

The reports name the same survivors for 52 suites. `//std/text:table_spec` has five more
and `//std/regex:sweep_spec` three more. Their runs end and pass, but took more than twice
as many arms as the suite alone, which is what counted before. They stay below twice the
turns and a million. The numbers of `endless` differ in 19 suites, since turns end other
runs than arms do, and a run that spent the budget of its program only counted as noticed
before.

## A vector in place · 2026-12-26

The [programs of the library probe](std/README.md) on a virtual machine with Linux x86-64
and four processors. Both columns run the same sources of
[env.std.vector](../../lyren/std/next/vector.lyr). The compiler before the change is the
one of `6306c1f5` with the two rules of the checker that these sources need, and both
programs come out of the lifter without charges. Times are the shortest of 9 runs in turn
and in brackets the median, with the start of the process.

| Program | Before (ms) | After (ms) | Bytes before | After |
| --- | ---: | ---: | ---: | ---: |
| `sort` | 1,408.7 (1,530.9) | 250.6 (258.3) | 32,713 | 17,901 |
| `stable` | 2,152.5 (2,184.8) | 362.7 (407.6) | 32,975 | 16,291 |
| `search` | 2,297.3 (2,595.6) | 426.4 (556.8) | 16,571 | 11,907 |
| `sweep` | 275.5 (277.3) | 106.0 (107.8) | 24,570 | 14,544 |

Three changes make the difference, in the order of what they save:

1. A local that is only read through its loan stays [a
   variable](../../lyren/generate/pointers.lyr). It had a cell for its place, and each
   comparison made one. This alone halves the time of a sort.
2. Coda [threads jumps](../../coda/graph/README.md) through a block that only asks again
   for the 0 or 1 which the way to it settles, as behind each comparison.
3. An index that the checker proved [reads at once](../../lyren/generate/vectors.md).

With charges, as `lyr build` made its programs until now, `sort`, `search` and `sweep`
took 5 to 8 percent longer. `stable` showed no difference beyond the noise. A program of
the older compiler with charges does not get to the end of three of the four: it ran out
of 1,280 billion instructions of B0. Now a program that Coda compiles counts none.
