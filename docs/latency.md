# Packed CLI latency on macOS

On 2026-12-21, the C0 slot helpers accounted for 94.3% of the B0
instructions that checked the compiler. Computing each load address once,
using byte offsets for slots and keeping literal destinations on the
stack cut end-to-end compiler check time by 34%.

## Process wall time

macOS 26.6.2 arm64, zsh 5.9.2 `time` with `%*E`, milliseconds.
The baseline was `lr141d` with the tools from `images141d`. The candidate
was built with rustc 1.98.1, edition 2021, `-O --cfg lr_packed -C strip=symbols`
after regenerating the seed and tool archive. Timings use uninstrumented
executables and a new process for every command.

| Command | Baseline median | Candidate median |
| --- | ---: | ---: |
| `--help` | 7 | 6 |
| `check lyren/bootstrap/c0/core/example.lr` | 25 | 17 |
| `check lyren/bootstrap/c0/core/compiler.lr` | 3,228 | 2,145 |
| `build //bootstrap:compiler` cold | 5,059 | 3,387 |
| Same build unchanged | 420 | 281 |
| `run check` warm | 949 | 633 |

Both executables processed the same sources from `1e9248030166`.
Each column uses three separate workspace copies with no initial `.work`,
in baseline, candidate, candidate, baseline, baseline, candidate order.
Run the rows in order, priming `run check` once before its measured run.
Cold refers to the artifact cache only. OS caches stayed live. Every
cold build reported Built, every repeat reported Reused, and all three
workspace artifacts were reused on each warm run. Help and task stdout
matched byte for byte. The candidate's first help launch took 380 ms.
Eleven additional alternating launches per executable reproduced the
short-command medians. The 1 ms help difference is at timer resolution.

## Where time went

Separate temporary builds timed host requests inside the real CLI.
These are individual samples in milliseconds, baseline → candidate.
VM times include decoding, memory setup and execution. Host includes
tool lookup, archive expansion and other requests outside nested VMs.
Driver includes CLI image initialization, the outer VM and message
handling. Timing starts inside `cli()`, excluding process startup and exit.

| Workload | Nested VMs | Host | Driver |
| --- | --- | ---: | ---: |
| Help | None | 0.07 → 0.06 | 3.42 → 2.20 |
| Example check | Checker 19.8 → 11.8 | 0.17 → 0.16 | 1.09 → 0.86 |
| Compiler check | Checker 3,144 → 2,057 | 0.19 → 0.19 | 1.12 → 0.85 |
| Cold build | C0 3,878 → 2,552, interfaces 641 → 430, config + pins + plan 385 → 255 | 6.0 → 4.4 | 19.4 → 12.6 |
| Unchanged build | Config ×10 247 → 159, pins 49 → 32, plan 95 → 63 | 1.8 → 1.6 | 19.6 → 12.4 |
| Warm check task | Config ×10 245 → 159, pins 49 → 32, plan ×3 286 → 187, tasks 62 → 40, C0 196 → 119, suite 5.7 → 3.7, programs ×3 1.4 → 0.8 | 5.1 → 4.8 | 84.5 → 54.6 |

A separate instruction counter measured the checker VM alone. Slot
reads fell from 668.2 to 318.5 million instructions and writes from
416.4 to 329.7 million. Total instructions fell from 1,150.6 to 714.1
million. The unchanged build still parses manifests and plans the
target. The warm task still compiles the standalone assertions and
executes the tests. No cache keys or validation paths changed.

## Correctness checks

The previous seed compiled the updated C0 source. Its next two builds
matched byte for byte. A fresh build of the updated workspace also
reproduced the 53,854-byte seed. The packed archive shrank from 273,979
to 249,611 bytes. On this workspace the compiler check took 2,146 ms,
the cold and unchanged builds 3,377 and 280 ms, and warm `run check`
631 ms in one additional pass.

Same-length edits to `example.lr` changed the test output from A to C,
then triggered E19 for an unknown identifier. Both CLIs returned the
same JSON diagnostic. An additional probe reached slot 61 and rejected
one more binding with E16. A boxed product containing a byte literal
and full-width words produced identical output on both CLIs.
