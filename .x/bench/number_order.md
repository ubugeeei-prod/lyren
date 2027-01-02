# Comparing the words of two integers · 2026-12-28

[The evaluator](../../lyren/interpret/operators.md#wide-numbers) used to look
up the layout of both operands for every pair of words. It now finds the two
addresses and strides once. It still charges the full comparison before
walking down from the highest word.

## Inputs

From the repository root after [boot](../setup.md), run
`"$(cat .work/boot-path)" exec --interpret tests/cli/number_order.lyr`.
Expect `value true`. The [native generator](../../lyren/generate/README.md)
supports integers up to 128 bits, so the u65535 probe runs in the evaluator.
This [synthetic loop](../../tests/cli/number_order.lyr)
compares two numbers of 2,048 words 3,000 times. Only the lowest words
differ. For the early exit, change `large - 1` to `large >> 1` in a copy.
It gives the same answer after comparing only the highest words in each pair.

For these two inputs, use the [execution replay](../../tests/compiler/execution/README.md#replay)
with `L` followed by the tree and the checker's `E` table. The remaining
inputs are the [evaluator workloads](evaluator.md) captured at `6d48b123f5`.
Use the `P` requests of `lyr exec --interpret` and the bare `L` requests of
the two budgets. Both budgets run out of steps and hash_maps/walks runs
out of value records. Keep the default limits.

## Measurements

The two Coda arm64 builds of `next_run` used `c1518812da` and the same
revision with the change. Each read the same saved input and wrote a
regular file. One process at a time on an 11-core Apple M3 Pro with macOS
27.2.1, one warm-up each and 20 pairs alternating which ran first.
One-minute load averages ranged from 12.06 to 15.69. The table gives
SHA-256 prefixes, median retired instructions in millions from
`/usr/bin/time -l` and median elapsed milliseconds including the timer,
with the middle half in brackets.

| Input | SHA-256 | Millions, before → after | Before, ms | After, ms |
| --- | --- | ---: | ---: | ---: |
| number_order | `395351638717` | 818.78 → 167.15 | 38.06 [35.22–39.60] | 13.06 [12.06–13.92] |
| Early exit | `3c6880e97ba6` | 50.55 → 50.31 | 7.17 [6.58–7.76] | 8.27 [7.00–9.24] |
| heaps/walks | `ee7601dee056` | 1565.85 → 1554.02 | 142.42 [133.53–147.72] | 142.41 [133.21–147.59] |
| hash_maps/walks | `e647dcab8379` | 1668.87 → 1660.89 | 147.30 [143.78–150.37] | 148.81 [143.92–158.85] |
| map/walks | `3c0f565f06c7` | 840.69 → 838.11 | 71.95 [66.28–74.53] | 70.63 [65.32–73.34] |
| trace_budget | `0b2e4f152531` | 1817.20 → 1799.36 | 152.93 [145.76–173.37] | 150.92 [146.95–155.89] |
| text/patterns | `3385d8a2ef1a` | 88.46 → 87.67 | 12.31 [11.30–13.00] | 13.11 [11.95–14.05] |
| call_budget | `022e50267519` | 1530.01 → 1530.04 | 83.52 [81.18–86.57] | 84.69 [82.90–87.11] |

The full walk used 79.6% fewer instructions. On the other inputs the
change was below 1% either way. Median peak resident sizes grew by 16 or
32 KiB. Every timed run matched the original trace and exit status.

Elapsed times varied, particularly for the early exit and text/patterns.
A second run copied both binaries to fresh paths, reversed the starting
order and took 40 pairs at a load of 9.32–9.69. Median times went from
31.88 to 10.62 ms for the full walk, 6.20 to 6.19 ms for the early exit
and 9.49 to 9.42 ms for text/patterns. Only the full walk was faster
in every pair of both runs.
