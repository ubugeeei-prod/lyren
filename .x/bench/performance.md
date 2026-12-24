# Performance and verification goals

We aim for Go-like build, check and test latency, Zig-like executable size,
Rust-like native runtime and the verification depth of Lean and Cubical Agda.
Compare equivalent work on the same host and record tool versions, cache
state, linking and correctness checks. We have no matched Go latency baseline.

## Mac baseline · 2026-12-21

macOS 26.6.2 arm64, checkout `af91b7618759`, local [CLI](../../lyren/build/README.md#run-lyren)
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

The compiler rows run `lyren build //bootstrap:compiler`. A miss moves
only the target key aside after warmup. Filesystem caches remain warm.
The hit still included startup, manifest parsing, planning and validation.
See the separate [Mac phase measurements](latency.md) for the cost of
running the packed CLI in the interpreter.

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
