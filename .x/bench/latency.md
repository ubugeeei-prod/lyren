# Historical packed CLI latency on macOS

These measurements predate the [native workspace package](../../lyren/build/#run-lyren).
They describe retired executables, from when the command was called `lr` and
sources ended in `.lr`. This page writes the new names. Use the
[workspace probe](workspace.md) for new measurements.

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
| `check lyren/compiler/examples/example.lyr` | 25 | 17 |
| `check lyren/bootstrap/c0/core/compiler.lyr` | 3,228 | 2,145 |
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

Same-length edits to `example.lyr` changed the test output from A to C,
then triggered E19 for an unknown identifier. Both CLIs returned the
same JSON diagnostic. An additional probe reached slot 61 and rejected
one more binding with E16. A boxed product containing a byte literal
and full-width words produced identical output on both CLIs.

## Native checker

On 2026-12-21 the [opt-in package](../../lyren/build/README.md#package-lyren-with-a-native-checker)
roughly halved the time for `lyren check compiler.lyr` on macOS 26.6.2 arm64.
Both drivers used the same 270,823-byte archive built from the change on
top of `86bf2da`, rustc 1.98.1, edition 2021, `-O --cfg lr_packed -C strip=symbols`.
The native package added `--cfg lr_native_check` and pinned the linked
checker. The native compiler reproduced `compiler.b0` byte for byte.

| Arguments | Status | VM median (ms) | Native median (ms) |
| --- | ---: | ---: | ---: |
| `check compiler.lyr` | 0 | 2,047 | 1,010 |
| `check example.lyr` | 0 | 16 | 13 |
| `check bad.lyr` | 1 | 12 | 11 |
| `--ai check bad.lyr` | 1 | 12 | 11 |
| `--ai check late.lyr` | 1 | 2,380 | 1,346 |

Use copies of the [C0 sources](../../lyren/bootstrap/c0/core/) in a private
directory. `bad.lyr` contains exactly `let main : u32 -> u32 = | _ -> false`
without a newline. Append LF, `let late : u32 -> u32 = | _ -> false` and LF
to the 44,800-byte compiler source for `late.lyr`. The two E11 diagnostics
report offsets 36 and 44,838 respectively.

Each row used two warmup pairs followed by nine measured pairs, starting
with VM first and alternating order. zsh 5.9.2 `time` with `%*E` measured
fresh processes with `PATH=/nonexistent` and warm OS caches. Timing includes
file reads, checker verification, child launch, pipes and diagnostic
rendering where applicable. For all 110 launches, status and full stdout
and stderr matched the first VM run of that row byte for byte. Comparisons
ran outside the timer. The 1 ms differences are at timer resolution.

The stripped VM driver occupied 1,392,976 bytes. The native package
occupied 2,202,696 bytes (1,805,840 for `lyren` plus 396,856 for the checker).
The CLI still interprets its driver and renderer. These results cover
single-file checking on this Mac only.

## Unchanged workspace manifests

The earlier trace put ten config invocations at 159 ms per unchanged
build. Discovery and graph assembly each read the root, then assembly
read eight members. On the later packed baseline `lr208c`, three initial
runs gave medians of 44 ms for `check .config.lyr`, 77 ms for
`toolchain verify` and 271 ms for the unchanged compiler build. These
are separate process timings and include startup.

The CLI now passes the root source and records from discovery to the
workspace command. Successful builds, workspace tests and non-dry runs
save missing records under `.work/.config/`. Each entry starts with a
checksum of the records and an input key covering the config reader
image, absolute manifest path and current file bytes. This detects
accidental damage and assumes a trusted local cache. Tool pins read from
the root source use the same kind of entry, keyed by the pins filter.
The CLI still opens each manifest, checks member identities, assembles
the graph in order and plans targets on every build.

### Warm process wall time in milliseconds

| Command | lr208c median (range) | With manifest cache median (range) |
| --- | ---: | ---: |
| `build //bootstrap:compiler` | 269.5 (269–272) | 111 (111–112) |
| `run check` | 613.5 (612–614) | 456 (455–458) |

Both packed CLIs ran in the same disposable copy of `86bf2da` on macOS
26.6.2 arm64 with live OS caches. The candidate used the checked-in seed,
a freshly packed archive and rustc 1.98.1 with the flags above. Prime
both commands with each executable. Then repeat baseline, candidate,
candidate, baseline three times, running both rows in order each time.
Each sample starts a fresh process timed with zsh 5.9.2 `time` and
`%*E`. The timer resolves whole milliseconds. The half milliseconds
come from averaging the middle two of six observations.

Every measured build reported Reused. Each check reused three artifacts
and ran the tests. Task stdout and all three B0 files matched byte for
byte. These figures cover warm hits in this workspace only.

For an offline regression replay, use the [CLI test driver](../../lyren/build/README.md#a-linker-of-a-profile)
with `--manifest-only` and a fresh scratch directory. It exercises a
same-length source-path edit, missing and malformed manifests, changed
bindings and pins, failed frozen verification, damaged or absent entries
and relocation. In a separate packed build, changing the config reader's
allocation from 120000 to 120001 bytes refreshed all nine entries.
Switching back reproduced the original entries exactly.

## Darwin integration after frame fusion

The integrated driver with manifest caching and a separate help unit used
the arm64 emitter from [#220](https://github.com/ubugeeei-prod/lyren/pull/220).
On the same M2 Max, five successive fresh invocations of the optional
native package checking `lyren/bootstrap/c0/core/compiler.lyr` took 551,
192, 192, 193 and 191 ms in wall time. This includes the first process
after linking. The stripped driver and checker occupied 1,739,792 and
330,808 bytes respectively, compared with 1,409,488 for the VM package.
The focused checker replay compared successful checks and diagnostics in
both modes. These numbers describe file checks, not whole builds.
