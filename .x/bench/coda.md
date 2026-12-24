# Coda session benchmark

The [native report](native.lyr) builds this benchmark after the process
comparison on each main build. It records two JSON lines in
`reports/coda.jsonl` and appends them to `native.md`. The benchmark
uses the [native session library](../../coda/native/session.md) and
takes no arguments or input.

## Build and run by hand

Use Bash from the repository root. Follow [Run the
checks](../checks.md) through the build of `bind` and
`link` in a private directory named by `work`. The binder uses the current
compiler sources through `clauses.lyr` followed by `process_entry.lyr`.
The linker uses `linux_x64.lyr`, `linux_code.lyr`, `linux_records.lyr`,
`linux_segments.lyr` and `linux_process.lyr` in that order.

```bash
set -e
n=lyren/compiler/backends/native
p=coda/native
cat coda/wire.lyr "$p/session_wire.lyr" \
  "$p"/{index,order,instructions,module,session_verify}.lyr \
  "$p"/{session_cache,session_module,session,session_edit}.lyr \
  .x/bench/{coda_workload,coda_report}.lyr > "$work/common.lyr"
cat "$n"/{process,host_process,report_process}.lyr \
  "$work/common.lyr" .x/bench/coda.lyr > "$work/coda.lyr"
"$work/bind" < "$work/coda.lyr" > "$work/coda.lrp"
test "$(head -c 4 "$work/coda.lrp")" = LRP4
"$work/link" < "$work/coda.lrp" > "$work/coda"
chmod 700 "$work/coda"
"$work/coda" > "$work/coda.jsonl"
```

[coda.lyr](../coda.lyr) holds the same file order for the report.
Use the three import files alone as the prefix. The general report
driver also defines `same`, which conflicts with the Wire library.

Require exit zero before publishing the two JSON lines. Check `count`
and `size` in this order.

| Functions | Wasm bytes | Maximum Wire bytes |
| ---: | ---: | ---: |
| 64 | 1,617 | 4,564 |
| 1,024 | 27,466 | 74,620 |

Each row has `unit` equal to `ms [p50,p95]` and three numeric pairs named
`coldCache`, `edit` and `unchanged`. Each pair must be nonnegative and in
ascending order, allowing ties.

## Measurements

Each row comes from the resources run for one main commit on a 4-vCPU
Linux x86-64 runner. Times are in ms as p50 and p95.

| Commit | Functions | Cold | Edit | Unchanged |
| --- | ---: | ---: | ---: | ---: |
| [c6daa66][c6] | 64 | 6.085, 6.197 | 5.460, 5.566 | 5.365, 5.459 |
| [c6daa66][c6] | 1,024 | 95.373, 98.459 | 84.930, 87.575 | 84.890, 90.735 |
| [6025ff8][60] | 64 | 5.816, 6.000 | 5.254, 5.617 | 0.547, 0.573 |
| [6025ff8][60] | 1,024 | 90.607, 93.334 | 81.190, 86.278 | 8.736, 9.106 |
| [f9fbe00][f9] | 64 | 5.191, 5.274 | 4.717, 4.887 | 0.359, 0.378 |
| [f9fbe00][f9] | 1,024 | 81.418, 84.212 | 73.631, 76.291 | 5.729, 6.008 |
| [b56783b][b5] | 64 | 6.279, 7.971 | 0.765, 5.628 | 0.707, 1.457 |
| [b56783b][b5] | 1,024 | 98.765, 100.809 | 8.085, 87.281 | 11.343, 11.619 |
| [067bc0e][06] | 64 | 5.428, 5.561 | 0.622, 4.833 | 0.377, 0.396 |
| [067bc0e][06] | 1,024 | 84.161, 86.168 | 6.522, 75.096 | 5.956, 6.088 |
| [18121ca][18] | 64 | 5.291, 5.481 | 0.613, 1.147 | 0.366, 0.407 |
| [18121ca][18] | 1,024 | 84.149, 85.311 | 6.482, 15.418 | 5.915, 6.031 |

[c6]: https://github.com/ubugeeei-prod/lyren/actions/runs/50942060368
[60]: https://github.com/ubugeeei-prod/lyren/actions/runs/50947449589
[f9]: https://github.com/ubugeeei-prod/lyren/actions/runs/50954822254
[b5]: https://github.com/ubugeeei-prod/lyren/actions/runs/50957935041
[06]: https://github.com/ubugeeei-prod/lyren/actions/runs/50965114109
[18]: https://github.com/ubugeeei-prod/lyren/actions/runs/50967394578

At c6daa66 an edit or unchanged build still took about 89% of a cold
build. Validation, indexing, sorting and assembly scanned the whole
module on every call. Only encoding was skipped for a hit. At 6025ff8 a
[settled session](../../coda/native/session.md#integration-point-and-cost)
answers an unchanged reset after one comparison with the stored model.
That cut the unchanged p50 to about 10% of a cold build for both sizes.
An edit still took the full path at about 90% of a cold build.

At f9fbe00 copies and comparisons step four bytes per call. Every
operation got faster, and the 1,024-function unchanged p50 fell by a
third. At b56783b a same-length edit patches one function in place,
which cut the 1,024-function edit p50 to 8% of a cold build. Its p95
still comes from the two edits that change the length. The same runner
was about 20% slower in that run: cold builds, whose code did not
change, took longer for both sizes. The unchanged p50 also doubled
because the new prefix comparison stepped one byte per call. It now
steps four bytes again.

At 067bc0e, with four-byte comparisons restored, the unchanged p50 is
back to 7% of a cold build. The two edits that change the length still
take the full path and hold the edit p95 at 89% of a cold build. At
18121ca they move the rest of the staged source and the model and patch
`f0` in place. The 1,024-function edit p95 fell from 75 to 15 ms, 18%
of a cold build, and the 64-function p95 from 4.8 to 1.1 ms. Cold and
unchanged builds did not change.

## What the numbers cover

The workload matches the removed JavaScript benchmark. Every function is
exported. Each takes one i32 and returns its sum with a constant. Only
the constant in `f0` changes. Four warmups use −4 through −1. The next
31 rounds use 0 through 30. Each round submits the same complete Wire
module three times in the following order.

| Build | Session operation | Expected rebuilt functions |
| --- | --- | --- |
| Edit | Start on round zero, then reset with reuse | All once, then one |
| Unchanged | Reset of the settled source, one comparison | Zero |
| Cold | Start with a fresh cache | All |

Every edit patches `f0`
[in place](../../coda/native/session.md#editing-one-function-in-place).
The samples for 0 and 10 add or remove a character, so they also move
the rest of the staged source and the model. Those two of the 31 edits
set the p95.

The warm cache retains the original functions and one new entry per edit
under the 4,096-entry limit. Every build checks hits, misses, omissions,
cache size, Wasm length and the signed immediate in the first body.
Unchanged and cold modules must each match the saved edit byte for byte.

The monotonic clock brackets each session call. This includes Wire
validation, indexing, cache work and Wasm assembly. A cold start includes
clearing prior entries. Input generation, snapshot comparisons, process
setup and checkpoint transfers are outside the intervals. The report
rounds to microseconds and selects sorted indices 15 and 29.
[Historical measurements](../../coda/measurement.jsonl) came from the
in-memory JavaScript compiler on Node.js and are not comparable.

Each round runs in one forked child to stay within native instruction
limits. The parent waits before starting the next round. One anonymous
memory file holds 12 bytes of measurements and an 862,800-byte session.
The child saves the warm workspace before the cold start. The next child
restores it in the same executable. The checkpoint contains buffer offsets
and never crosses a build boundary. Wire input and a saved Wasm module
share disjoint ranges of the 108,000-byte input window. A failed round
stops the run before either report is printed.

## Untimed native checks

The [session suite](../coda_sessions.lyr) in the bootstrap job builds
the check entry with the same common source and no process imports.

```bash
cat "$work/common.lyr" .x/bench/coda_check.lyr > "$work/check.lyr"
"$work/c0" < "$work/check.lyr" > "$work/check.b0"
"$seed" < "$work/check.b0" > "$work/check"
chmod 700 "$work/check"
printf 'S\004' | "$work/check"
printf 'L\042' | "$work/check"
```

On Apple silicon, lower the same B0 with the Darwin ARM64 lowerer and
link the object with libSystem. The checks need no clock. Supply `S` for
64 functions or `L` for 1,024 and one raw round byte from 1 through 34.
The examples cross zero and finish at 30. Each invocation primes the
preceding value, checks one edit, unchanged and cold, rejects invalid
Wire and detects a corrupted snapshot. It also checks clock arithmetic
and rank selection. Success is silent. A missing selector or round zero
must exit nonzero. Only the timed Linux run checks continuity across
the full 35-round series.
