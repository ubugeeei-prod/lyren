# What a run of the evaluator keeps · 2026-12-27

Until now the [reference evaluator](../../lyren/interpret/) asked anew at every use what a
name, a pattern or a call stands for, and walked a value to see whether something in it
moves or drops. It now [keeps these answers](../../lyren/interpret/README.md#what-a-run-keeps).

Four x86-64 cores under Linux with nothing else on them. The run filter alone, 11 runs of
either in turn, median in milliseconds. Both filters were built here with a limit of 200
million steps, so that these programs end by themselves or at another limit, where the
usual limit of 2 million steps would stop some:

| Program | Before | After | |
| --- | ---: | ---: | ---: |
| [map/walks](../../tests/stdlib/map/walks.lyr) | 1,013.9 | 203.3 | 5.0 |
| [map/many](../../tests/stdlib/map/many.lyr) | 19.5 | 5.0 | 3.9 |
| [hash_maps/walks](../../tests/stdlib/hash_maps/walks.lyr) | 236.8 | 144.8 | 1.6 |
| [budget](../../tests/cli/budget.lyr) | 202.2 | 125.0 | 1.6 |
| [heaps/walks](../../tests/stdlib/heaps/walks.lyr) | 183.9 | 124.2 | 1.5 |
| [hash_maps/laws](../../tests/stdlib/hash_maps/laws.lyr) | 180.8 | 124.3 | 1.5 |
| [heaps/laws](../../tests/stdlib/heaps/laws.lyr) | 220.7 | 156.8 | 1.4 |
| [deques/walks](../../tests/stdlib/deques/walks.lyr) | 210.6 | 149.4 | 1.4 |
| [encoding/json/numbers](../../tests/stdlib/encoding/json/numbers.lyr) | 31.5 | 25.8 | 1.2 |
| [hello](../../tests/cli/hello.lyr) | 0.6 | 0.5 | |

`lyr exec` also reads, checks and prints. 21 runs of either in turn, with the usual limits:

| Program | Before | After |
| --- | ---: | ---: |
| map/many | 35.1 | 20.7 |
| budget | 162.8 | 103.8 |
| text/patterns | 23.2 | 16.1 |
| heaps/walks | 225.0, ends at the limit on steps | 192.2, gives its value |
| encoding/json/numbers | 102.6 | 94.6 |
| hello | 3.2 | 3.0 |

Programs that run for a few milliseconds gain nothing, and neither do `--coverage` and
`--mutate` of the small suites in [tests/coverage](../../tests/coverage/).

## Steps and fuel

A step is counted where a walk or a lookup takes long. Those that now read an answer take
none, so a run may end later at its limit than it did. The native fuel of a step fell too.
At the limit on steps, `call_budget` of the [execution
suite](../../tests/compiler/execution/README.md) had 3% of the fuel left and has 22%,
`trace_budget` had 1% and has 17%. A run out of fuel gives no result at all.

## Comparison

The filters before and after ran 3,657 requests that the suites of this repository send.
They also ran the 10,663 `.lyr` files that the parse filter reads and the 8,289 programs in
[lyren/.x/tests](../../lyren/.x/tests/), without asking the checker. They gave the same
outcome, value, events and drops except where

- a run came to the limit on steps before and now gets further, with the same events up to
  there,
- the filter before ran out of fuel without a result, which each of these 16 runs now has. Four
  of them are the new cases of the execution suite.

Two of the files end without a result before and after.

A build of the filter that also walks the value each time it reads a kept answer found no
answer that differs. With a store that does not start a new round, or a drop
that is not counted, it does.

## Fewer questions for each evaluation · 2026-12-28

A [profile by function](../profile/README.md) of the run filter was flat. What it did show
were questions whose answer the caller had already, or that most values need not ask:

- `evaluate` read the mark of a name, and `evaluate_name` read it once more and compared it
  with each scalar. A name without a mark now skips both.
- `operands` asked three times whether the evaluator runs one scalar.
- A number, a text or a truth value went through a comparison with every kind of value
  before it turned out to own nothing, to drop nothing or to need a plain copy.
- A call of a member of `vec` and a division searched the frame for a local with the
  name of the word, although the form of the call says that there is none.
- A match looked at all its arms for a guard each time.

Instructions of `next_run` in millions as x86-64 code, counted by callgrind of valgrind 3.19.
`60dfddf86` stands alone and with these changes on top. The input is what `lyr exec` sends,
and for the two budgets of the [execution suite](../../tests/compiler/execution/README.md)
their tree with request `L`:

| Program | Input, SHA-256 | Instructions | Change |
| --- | --- | ---: | ---: |
| [heaps/walks](../../tests/stdlib/heaps/walks.lyr) | `8d5b48363af8` | 1,147.9 → 967.8 | −15.7 % |
| [hash_maps/walks](../../tests/stdlib/hash_maps/walks.lyr) | `aa0c31dc3d6b` | 1,200.5 → 1,023.3 | −14.8 % |
| [trace_budget](../../tests/compiler/execution/cases/trace_budget.lyr) | `8c4a3bb1d1d6` | 1,287.6 → 1,142.3 | −11.3 % |
| [call_budget](../../tests/compiler/execution/cases/call_budget.lyr) | `9eefc7af6419` | 1,140.9 → 1,019.2 | −10.7 % |
| [budget](../../tests/cli/budget.lyr) | `d6e7fbb68ff6` | 889.7 → 801.4 | −9.9 % |
| [map/walks](../../tests/stdlib/map/walks.lyr) | `aeb94de78792` | 1,166.7 → 1,054.7 | −9.6 % |
| A program that reads JSON | `fdee818b84b5` | 46.9 → 42.6 | −9.1 % |
| [hello](../../tests/cli/hello.lyr) | `3196ab76aa88` | 0.0498 → 0.0481 | −3.5 % |

The host was busy, so there are no times.

A run takes the same steps as before. The trace starts with the registers, which hold their
number, so equal bytes show that too.

Both filters gave the same bytes and status for each of the 12,386 `.lyr` files here that the
parse filter reads: with request `T`, with and without the answers of the checker, with
request `K`, and once more with a limit of 400 steps, which stopped 400 of the runs. The
few runs that end without a result do so before and after.

## Classify an infix operator once per turn · 2026-12-28

[Infix evaluation](../../lyren/interpret/operators.lyr) asked what the operator
does up to four times, including after each operand. The node stays the same.
The evaluator now passes the answer along and reads it again when a
[paused operand](../../lyren/.x/tests/evaluation/units/operand_turns.lyr) resumes.

The two `next_run` filters used the same Coda tools on an 11-core Apple M3 Pro,
macOS 27.2.1, arm64. The evaluator at `550f0ef5a6` still joined to the same
bytes as at `6d48b123f5`, where the inputs were captured. For each program
in [tests/cli](../../tests/cli/), save the request `P` sent to `next_run`
by `lyr exec --interpret`. For the two execution cases ending in `_budget`,
prefix the tree from request `I` of `lsp_parse` with `L`. Keep the usual limits.
The three budgets exhaust steps and hash_maps/walks exhausts values.

Run one process at a time with `/usr/bin/time -l`, reading the saved file and
writing a regular file. After one warm-up each, alternate which runs first
for 20 pairs. One-minute load averages ranged from 2.49 to 2.77. The table
gives SHA-256 prefixes, median retired instructions in millions and median
elapsed milliseconds including the timer, with the middle half in brackets.

| Program | Input | Millions, before → after | Before, ms | After, ms |
| --- | --- | ---: | ---: | ---: |
| budget | `bf4b7b524af4` | 1301.45 → 1282.29 | 72.89 [70.81–73.93] | 72.58 [70.76–74.38] |
| heaps/walks | `ee7601dee056` | 1561.95 → 1549.36 | 108.25 [105.12–109.84] | 108.14 [104.54–108.84] |
| hash_maps/walks | `e647dcab8379` | 1666.23 → 1649.39 | 116.97 [114.04–119.86] | 115.51 [113.41–117.33] |
| map/walks | `3c0f565f06c7` | 839.91 → 837.90 | 54.00 [53.49–54.95] | 54.79 [53.88–55.70] |
| trace_budget | `0b2e4f152531` | 1814.19 → 1799.86 | 116.45 [115.93–120.79] | 116.74 [115.42–120.25] |
| call_budget | `022e50267519` | 1528.83 → 1528.83 | 68.75 [67.97–69.14] | 68.84 [68.38–69.26] |
| text/patterns | `3385d8a2ef1a` | 88.08 → 87.39 | 8.92 [8.79–9.03] | 8.62 [8.48–8.76] |
| encoding/json/numbers | `6465feac530a` | 143.81 → 142.10 | 14.33 [13.92–14.81] | 14.16 [13.73–14.65] |

Each pair saved instructions except on the call_budget control, where the
difference was below 0.01% at the median. Elapsed times varied both ways.
Median peak resident sizes matched. Every run gave the same trace bytes
and exit status, including the registers at each limit.

## Read a run back in groups of sixteen bytes · 2026-12-29

The [observer](../../lyren/interpret/report.lyr) read a trace four bytes at
a time. It now uses the [tree reader](../../lyren/elaborate/tree.lyr) for
each [region](../../lyren/interpret/trace.lyr). The reader checks for missing
input at the end of a span. A span of at most 1 KiB bounds the work after
an early end, even if the value table claims another ten million bytes.

Use the requests captured at `6d48b123f5` for the infix comparison above,
including a `P` request for hello from the same revision. At `192eed1fcb`,
pass each through `next_run` and keep its output, including the request
byte. Only `next_observe` changes. Build both versions with the same
boot tools and the usual Coda passes on an 11-core M3 Pro, macOS 27.2.1,
arm64. Read and write regular files, one process at a time, with
`/usr/bin/time -l`. After a warm-up each, alternate the order for 50 pairs
per input. One-minute load averages ranged from 3.60 to 3.87.

Each row gives the SHA-256 prefix of the observer input, median retired
instructions in millions and median elapsed milliseconds including the
timer, with the middle half in brackets.

| Program | Trace | Millions, before → after | Before, ms | After, ms |
| --- | --- | ---: | ---: | ---: |
| heaps/walks | `5026667506e7` | 182.27 → 164.19 | 25.23 [25.10–25.45] | 25.19 [24.81–25.41] |
| map/walks | `05a57bac7365` | 53.78 → 49.61 | 9.22 [9.03–9.33] | 9.12 [8.91–9.35] |
| text/patterns | `67304be94cb8` | 19.91 → 19.27 | 5.24 [5.02–5.45] | 5.23 [4.99–5.35] |
| encoding/json/numbers | `9fe4098d06a6` | 31.73 → 31.15 | 6.82 [6.65–7.06] | 6.79 [6.61–7.09] |
| hash_maps/walks | `e17c880cf0cd` | 200.37 → 180.47 | 27.44 [27.22–27.88] | 27.34 [27.11–27.62] |
| trace_budget | `bef52440304a` | 205.11 → 183.96 | 28.51 [28.10–29.07] | 28.31 [27.94–28.58] |
| budget | `8a2a7184b7ab` | 80.58 → 73.12 | 12.65 [12.46–12.83] | 12.67 [12.40–12.81] |
| hello | `05e3c3d297de` | 12.11 → 12.37 | 4.00 [3.86–4.14] | 4.03 [3.88–4.15] |

All reports matched byte for byte. The median peak resident size fell by
16 KiB on each input. The x86-64 Linux observer shrank from 65,017 to
64,649 bytes. Elapsed times overlap. In 24 more pairs with
`lyr exec --interpret` on the seven programs in tests/cli, the change in
median time ranged from −1.32% to +0.50%. There is no clear end-to-end gain.
