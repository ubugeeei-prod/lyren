# Packed sets and sequences on Apple M5

[Benchmarks](README.md) · [API](../../lyren/std/succinct.md) · [Source](workloads/succinct.lyr) · [Sparse sets and line indexes](succinct-indexes.md) · [Rust, Go and jsimd comparison](succinct-languages.md)

The measurements below were taken during development on a local branch
based on `da92338deb`, before rebasing onto main. Later changes to Coda
may alter timings and the number of matching instructions.

The [native program](workloads/succinct.lyr) reports an operation, elapsed nanoseconds
and a check value for each batch. Build once from the repository root after
`./x boot`. The following Bash commands check all 17 results against the table.

```bash
set -e
lyr=$(cat .work/boot-path)
work=$(mktemp -d .work/succinct-bench.XXXXXXXX)
"$lyr" build --memory 64 .x/bench/workloads/succinct.lyr --out "$work/run"
"$work/run" > "$work/sample"
cat "$work/sample"
awk '$1 == "|" && $4 ~ /^[0-9]+$/ { print $2, $4 }' .x/bench/succinct.md > "$work/checks"
awk 'NF == 3 { print $1, $3 }' "$work/sample" | diff -u "$work/checks" -
grep -qx 'value ()' "$work/sample"
```

## Workloads and checks

Query batches count down from the indicated number to one. For counter i,
let s be the low 32 bits of `i * 2654435761`. Starting at zero, accumulate
`31 * check + answer` modulo 2³². A missing position contributes 4294967295.
The reference answers use ordinary sorted positions, a sliding sorted
window and the first position of each distinct item. Construction checks
give lengths or counts. Subsequent queries exercise the contents.

- Insert every third and every fifth position starting at zero in two
  separate sets of 1,048,576 bits. XOR the second into the first 128 times,
  summing cardinalities. Freeze the restored first set. Check 262,144
  ranks and 131,072 successors at `s >> 12`, and 131,072 selections of
  occurrence `s >> 14`.
- For the uneven set, keep every third position in the first half,
  leave the next quarter empty and set every 509th position starting at
  786,432. Run 65,536 selections modulo the 175,279 members and 65,536
  successor queries across the full universe.
- Fill 262,144 13-bit fields at i − 1 with `s >> 19`. Read as many fields at
  `s >> 14`. These rows exercise the unchanged packed vector.
- Build Elias–Fano on 65,536 values of the form 101j starting at j = 0.
  With j = `s >> 16`, rank 101j + 1 and decode item j, 65,536 times each.
- Build a 16-level wavelet matrix on 65,659 items, the high 16 bits of the
  same multiplier sequence starting at zero. Level boundaries cut across
  words. Query 8,192 windows starting at `s >> 17` for item 4,096 in sorted
  order among 8,192 items. Read 8,192 items at `s >> 16` and select the
  first occurrence of `s >> 16` for 4,096 queries.

## Paired measurements

On 2026-12-31 both builds used the same native Coda compiler, one worker,
Apple M5, macOS 26.6.2 arm64 and `da92338deb` with local changes. The baseline
was the initial implementation of the five modules. The benchmark source
and inputs stayed identical. Each run started a fresh process. Warm up each
binary twice, then alternate the starting binary across 21 pairs. Check
every row on every run. The machine was shared with other builds.
The clock surrounds each batch, including query
generation and checksum arithmetic. Compilation, startup, input preparation
and printing are outside these intervals.

Times are medians in milliseconds with the 25th and 75th percentiles in
brackets. Speedup divides the baseline median by the new median. The total
uses the sum of the timed batches within each run. The optimized binary had
a lower total in all 21 pairs. The weights reflect only this workload.

| Batch | Check | Before (ms) | After (ms) | Speedup |
| --- | ---: | ---: | ---: | ---: |
| insert | 349526 | 0.984 [0.962, 0.992] | 0.967 [0.939, 0.973] | 1.02× |
| xor_size | 49213184 | 7.604 [7.499, 7.647] | 6.171 [6.090, 6.198] | 1.23× |
| freeze | 1048576 | 0.048 [0.048, 0.049] | 0.048 [0.048, 0.049] | 1.00× |
| rank1 | 3955762020 | 2.641 [2.621, 2.654] | 1.851 [1.820, 1.908] | 1.43× |
| select1 | 520333480 | 9.387 [9.065, 9.803] | 2.457 [2.415, 2.527] | 3.82× |
| next1 | 361305342 | 11.307 [11.041, 12.038] | 0.419 [0.408, 0.422] | 26.99× |
| skew_select | 46353753 | 4.779 [4.656, 4.844] | 3.196 [3.119, 3.242] | 1.50× |
| skew_next | 1356035269 | 4.528 [4.502, 4.698] | 2.061 [2.023, 2.100] | 2.20× |
| set13 | 262144 | 0.615 [0.592, 0.642] | 0.604 [0.566, 0.660] | 1.02× |
| at13 | 3651480744 | 0.508 [0.490, 0.520] | 0.510 [0.502, 0.526] | 1.00× |
| ef_build | 65536 | 0.266 [0.259, 0.275] | 0.275 [0.274, 0.277] | 0.97× |
| ef_rank | 1483777799 | 9.211 [9.121, 9.420] | 2.634 [2.603, 2.675] | 3.50× |
| ef_at | 3022120387 | 4.313 [4.239, 4.347] | 1.562 [1.510, 1.601] | 2.76× |
| wm_build | 65659 | 2.515 [2.487, 2.594] | 2.525 [2.480, 2.570] | 1.00× |
| wm_quantile | 3889821779 | 5.480 [5.361, 5.593] | 3.064 [3.015, 3.327] | 1.79× |
| wm_at | 1675703309 | 6.441 [6.247, 6.628] | 2.931 [2.868, 3.005] | 2.20× |
| wm_select | 3893360640 | 8.882 [8.668, 9.256] | 4.962 [4.892, 5.195] | 1.79× |
| total | — | 80.110 [78.161, 85.696] | 36.553 [35.934, 37.306] | 2.19× |

## Where the time and space went

The set loops count and combine four words per step. Rank can subtract
from the far boundary of a complete block. Select checks one estimated
block before binary search. A local word often answers a successor query
on the regular set. The empty quarter and sparse tail in the uneven set
force more queries through the directory.

Elias–Fano uses a local successor search for the second bucket boundary.
Its build median rose by 9 µs. The wavelet matrix carries each level's
ending rank to the next level and reads a single item by following its
bits. Its build median rose by 10 µs. The packed read median rose by 2 µs.
These small differences have overlapping quartiles.

The records and directory sizes are unchanged. A full 1,048,576-bit
vector has 131,072 bytes of words and 8,192 bytes of counts before
headers and spare capacity. The query changes add no allocations.
Five separate `/usr/bin/time -l` runs per binary each reported 3,653,632
bytes of maximum resident memory for the process. Median retired
instructions fell from 1,412,741,224 to 889,066,005. The executable
remained 83,496 bytes (`wc -c`), while the Mach-O `__text` section grew
from 51,100 to 53,808 bytes (`size -m`).

## Second pass against the initial implementation

On 2026-12-31 the same M5 ran the unmodified benchmark with the same build
options. The baseline here is the optimized version from the first pass,
rebuilt and timed alongside the new version. The machine was shared.
Use the two columns within this table for comparisons.

We kept all five groups of 31 pairs, including a noisy first group. Each
group began with two warmups per executable. The starting executable
alternated across pairs. All 17 checks agreed with the reference for
every run. Times are medians in milliseconds with quartiles in brackets.

| Batch | First pass (ms) | Second pass (ms) | Speedup |
| --- | ---: | ---: | ---: |
| insert | 1.010 [0.964, 1.101] | 1.038 [0.996, 1.095] | 0.97× |
| xor_size | 6.966 [6.428, 8.038] | 4.089 [3.792, 4.891] | 1.70× |
| freeze | 0.050 [0.048, 0.052] | 0.049 [0.047, 0.052] | 1.02× |
| rank1 | 2.057 [1.906, 2.569] | 1.850 [1.730, 2.303] | 1.11× |
| select1 | 2.660 [2.520, 3.376] | 2.650 [2.476, 3.397] | 1.00× |
| next1 | 0.438 [0.423, 0.611] | 0.332 [0.319, 0.368] | 1.32× |
| skew_select | 3.637 [3.359, 4.296] | 2.083 [1.905, 2.545] | 1.75× |
| skew_next | 2.281 [2.112, 2.673] | 1.255 [1.180, 1.523] | 1.82× |
| set13 | 0.689 [0.619, 0.856] | 0.667 [0.607, 0.764] | 1.03× |
| at13 | 0.533 [0.501, 0.698] | 0.532 [0.507, 0.623] | 1.00× |
| ef_build | 0.278 [0.266, 0.293] | 0.285 [0.266, 0.316] | 0.98× |
| ef_rank | 2.921 [2.678, 3.510] | 2.626 [2.480, 3.125] | 1.11× |
| ef_at | 1.724 [1.610, 2.157] | 1.712 [1.633, 2.175] | 1.01× |
| wm_build | 2.706 [2.575, 3.187] | 1.525 [1.450, 1.848] | 1.77× |
| wm_quantile | 3.614 [3.279, 4.302] | 3.302 [3.042, 4.144] | 1.09× |
| wm_at | 3.260 [2.968, 3.936] | 3.065 [2.855, 3.856] | 1.06× |
| wm_select | 5.612 [5.150, 6.629] | 5.346 [4.989, 6.428] | 1.05× |
| total | 42.099 [38.571, 48.645] | 35.029 [31.761, 39.399] | 1.20× |

The total fell in 151 of 155 pairs. Dividing the two total medians gives
1.20×. Taking the median of the paired ratios gives 1.23×. Insertion and
Elias–Fano construction rose by 28 µs and 7 µs respectively, within
overlapping quartiles. Uniform select changed little.

- The set loops borrow the word slices once. Cardinality counts pairs
  of words in 64-bit registers while keeping 32-bit storage.
- Select checks the overall density first. On a miss it estimates within
  one half of the directory before falling back to binary search.
  Successor queries skip empty blocks and stop early when the prefix
  already accounts for every occurrence.
- The wavelet matrix packs an entire word before writing it. Adjacent
  levels can share a word, including when the whole row is shorter than
  32 bits. The last step of item access reads only the final bit.

The record layouts and retained word counts stayed the same. Five separate
runs per binary with `/usr/bin/time -l` each reported 3,670,016 bytes of
maximum resident memory. Median retired instructions fell from 889,077,377
to 702,931,976. Both executables measured 83,496 bytes. The `__text`
section grew from 53,808 to 55,876 bytes.

## SIMD set updates

On 2026-12-31 we compared three builds of the same 17 batches on the
Apple M5 above. The baseline executable matched the second pass byte for
byte. The middle build changed only the four-word update loop to scan
forward one word at a time. After specializing the operation, Coda can
[vectorize the loop](../../coda/graph/vectors.md#loops-in-lanes). The last
build also changes clearing and both population counts. Only the XOR loop
and the size query are timed in `xor_size`.

Each program ran three warmups, then 60 measured rounds with each of the
six orders ten times. We checked all 17 answers in each run. Times are
medians in milliseconds with the 25th and 75th percentiles in brackets.
The combined XOR and size batch sped up 2.31×. The sum of all timed
batches fell by 7.3% and was lower in 59 of 60 rounds.

| Batch | Second pass | Vectorized update | With new counts |
| --- | ---: | ---: | ---: |
| xor_size | 3.534 [3.472, 3.609] | 2.401 [2.315, 2.452] | 1.530 [1.487, 1.548] |
| total17 | 28.354 [28.048, 28.722] | 27.149 [26.963, 27.418] | 26.294 [26.019, 26.690] |

The update loop uses 128-bit loads and stores and `eor.16b` for XOR.
Counting uses integer arithmetic within three 64-bit registers. Each
two-bit field counts three input bits. The next steps combine these
counts into nibbles and bytes before summing at most 192 bits. Both
queries handle any remaining words individually. In six separate runs
under `/usr/bin/time -l`, median retired instructions fell from 702.2 to
632.0 million. Both executables had 83,496 bytes. The `__text` section
grew by 24 bytes. See also the [native comparison](succinct-languages.md#after-vectorizing-set-updates).

### Individual set operations

The [set probe](workloads/succinct_sets.lyr) starts with the same two sets. Each
batch repeats one operation 128 times with the same storage. Read-only
batches sum the returned counts. After each update batch, count members
outside the timed interval. An even number of XORs restores the input.
Union followed by difference leaves the multiples of three that are
not multiples of five. Restore the multiples of three before intersection
and again before clearing. Repeated idempotent updates still scan the words.

```bash
set -e
lyr=$(cat .work/boot-path)
work=$(mktemp -d .work/succinct-sets.XXXXXXXX)
"$lyr" build --memory 64 .x/bench/workloads/succinct_sets.lyr --out "$work/sets"
"$work/sets" > "$work/sample"
cat "$work/sample"
awk '$1 == "|" && $NF == "|" && $(NF-1) ~ /^[0-9]+$/ { print $2, $(NF-1) }' \
  .x/bench/succinct.md > "$work/checks"
awk 'NF == 3 { print $1, $3 }' "$work/sample" | diff -u "$work/checks" -
grep -qx 'value ()' "$work/sample"
otool -tv "$work/sets" | grep -E '(eor|orr|and)\.16b|sub\.4s|str[[:space:]]+q'
```

The Apple silicon output showed `orr.16b` for union, `and.16b` for
intersection, `sub.4s` and `and.16b` for difference, and a zero vector
stored with `str q` for clearing. The compiler retains a scalar loop for
short inputs and tails. Other targets and compiler builds can choose
different instructions.

The following run used two warmups per executable and 151 pairs,
alternating which ran first. Each pair checked all seven answers.
The batches ran separately from the 17-batch comparison on a shared host.

| Batch | Second pass (ms) | After (ms) | Speedup | Check |
| --- | ---: | ---: | ---: | ---: |
| size | 1.862 [1.840, 1.958] | 1.028 [1.019, 1.083] | 1.81× | 44739328 |
| intersection_size | 4.031 [3.968, 4.222] | 1.553 [1.534, 1.629] | 2.60× | 8947968 |
| symmetric_difference | 1.466 [1.449, 1.542] | 0.410 [0.403, 0.428] | 3.58× | 349526 |
| union | 1.471 [1.458, 1.544] | 0.408 [0.401, 0.429] | 3.61× | 489336 |
| difference | 1.667 [1.647, 1.749] | 0.409 [0.404, 0.427] | 4.08× | 279620 |
| intersect | 1.469 [1.448, 1.542] | 0.408 [0.402, 0.429] | 3.60× | 69906 |
| clear | 2.089 [2.063, 2.195] | 0.353 [0.339, 0.368] | 5.92× | 0 |
| total | 14.164 [13.919, 14.623] | 4.606 [4.528, 4.780] | 3.08× | — |

## Hardware population counts

We compared the SIMD set update build above with the
[AArch64 population count](../../coda/arch/aarch64/population.lyr) on the
same Apple M5. The new set loops count four independent 64-bit words at a
time, then handle the tail one 32-bit word at a time. We tried batches of
4, 6, 8 and 12 stored words. Eight gave the fastest median for `size` and
a similar `xor_size` time to twelve in the trial.

After two warmups per binary we alternated which ran first, checking every
answer. We ran 101 pairs for the seven set batches and 61 pairs for the
17-batch program. Times are medians in milliseconds with quartiles. Each
total sums the timed intervals within a run. The 17-batch total was lower
in 60 of 61 pairs. These results include both the change of loop and the
new instructions.

| Batch | SIMD updates | With popcount | Speedup |
| --- | ---: | ---: | ---: |
| size | 1.028 [1.021, 1.037] | 0.594 [0.589, 0.598] | 1.73× |
| intersection_size | 1.551 [1.537, 1.570] | 1.041 [1.031, 1.046] | 1.49× |
| total7 | 4.568 [4.526, 4.600] | 3.609 [3.575, 3.653] | 1.27× |
| xor_size | 1.436 [1.426, 1.448] | 0.994 [0.987, 0.999] | 1.44× |
| rank1 | 1.545 [1.532, 1.561] | 1.268 [1.249, 1.292] | 1.22× |
| next1 | 0.288 [0.285, 0.291] | 0.223 [0.221, 0.225] | 1.29× |
| wm_quantile | 2.660 [2.640, 2.688] | 2.215 [2.190, 2.230] | 1.20× |
| total17 | 24.886 [24.747, 25.024] | 22.128 [21.986, 22.353] | 1.12× |

After the [set probe](#individual-set-operations), run
`otool -tv "$work/sets" | grep -E '(cnt|addv)\.8b|fmov.*31'`.
We saw ten pairs of `cnt.8b` and `addv.8b` in the probe and 23 in the
17-batch program. Each pair uses the low eight bytes of v31. The move
from a 32-bit register clears the upper bytes, so both widths use the
same reduction. See also the [native comparison](succinct-languages.md#after-hardware-population-counts).

A separate 41-round control kept the new library and used the previous
AArch64 lowerer. It emitted no `cnt.8b`. This separates the instruction
selection from the change to four independent counts. With the previous
lowerer those counts cost more than the three-register arithmetic in the
SIMD update build. Other architectures were not measured.

| Batch (ms) | SIMD updates | New library, previous lowerer | New library and lowerer |
| --- | ---: | ---: | ---: |
| size | 1.031 [1.028, 1.060] | 1.414 [1.405, 1.490] | 0.599 [0.596, 0.690] |
| intersection_size | 1.592 [1.551, 1.766] | 2.151 [2.094, 2.450] | 1.042 [1.042, 1.133] |

## Select without a loop over ones

Select used to count one word at a time and then clear its ones up to the
occurrence. Where that loop ends depends on the query, so the processor
often guessed wrong. Select now counts pairs of words, finds the byte
within a pair by counting prefixes in parallel and reads the bit from a
table of 2,048 characters. Occurrence 0 still takes the trailing zeros,
which suits sparse sets.

On 2027-01-01 we ran 40 rounds on an Apple M4 in random order, with a
byte-identical copy of the old executable as the control. The machine was
shared. All 17 checks agreed in every round. The columns give the median
of the paired changes, and the rounds in which the new build was faster.

| Batch | Change | Faster | Control |
| --- | ---: | ---: | ---: |
| select1 | −28.0% | 40 of 40 | −0.9% |
| skew_select | −32.0% | 40 of 40 | +0.5% |
| ef_rank | −18.3% | 40 of 40 | −0.0% |
| ef_at | −35.5% | 40 of 40 | −0.0% |
| wm_select | −22.1% | 39 of 40 | −0.0% |
| cycles of the process | −11.8% | 40 of 40 | +0.0% |
| instructions of the process | +0.2% | 0 of 40 | −0.0% |

The other batches do not select. `set13` took 12% less time and
`wm_quantile` 5% less. The rest stayed within 2.5%.

The steps for the byte and the bit depend on each other. A separate probe
fed each answer into the next query, 41 rounds with the same kind of
control. Where every 2nd, 3rd or 20th bit was set, this took 19%, 6% and
18% longer than before. Finding the bit by counting prefixes too took 41%,
17% and 26% longer. Random sets stayed within 5%. The same regular sets
with independent queries took from 41% less time to 8% more, the latter
for zeros with every 2nd bit set.

## Mixed set operations and wavelet queries

With four updates in the same binary, the compiler at `ebdc411680` called
a function pointer for each word. Each update now passes a named function
through the same loop. [Coda](../../lyren/coda/coverage.md#erasure-and-evidence)
specializes that loop for each operation. In the set probe the remaining
`blr` calls the batch operation. The word loops contain `eor.16b`, `orr.16b`
and `and.16b`. Both count loops still use `cnt.8b` and `addv.8b`, now on
eight words at the front of a shrinking slice.

The wavelet matrix saves the running number of ones at each level boundary
while building the index. This costs at most 32 extra counts. Both directions
of a query can skip a rank lookup at each level.

We compared that revision with these changes on a shared Apple M5 running
macOS 26.6.2. For each probe we discarded three warmups per binary, ran
96 pairs in balanced random order and checked all answers. Times are
medians in milliseconds. Change is the median of the paired time ratios
minus one. Each total sums the batches within one run before comparison.

| Batch | Before (ms) | After (ms) | Change |
| --- | ---: | ---: | ---: |
| `size` | 0.754 | 0.582 | -22.9% |
| `intersection_size` | 1.089 | 0.637 | -41.5% |
| `symmetric_difference` | 2.980 | 0.340 | -88.6% |
| `union` | 3.943 | 0.341 | -91.3% |
| `difference` | 2.992 | 0.332 | -88.9% |
| `intersect` | 2.975 | 0.341 | -88.5% |
| `clear` | 0.305 | 0.305 | +0.3% |
| All 7 set batches | 15.024 | 2.890 | -80.7% |
| `xor_size` | 1.165 | 0.972 | -16.7% |
| `wm_build` | 1.334 | 1.309 | -0.4% |
| `wm_quantile` | 1.514 | 1.212 | -20.1% |
| `wm_at` | 1.657 | 1.463 | -12.0% |
| `wm_select` | 2.517 | 2.319 | -7.1% |
| All 17 batches | 15.794 | 14.758 | -6.4% |

Only the mixed probe had an indirect call for each word. The 17-batch
program already vectorized XOR, the only update it used.

A separate rank probe used the same wavelet row. For i from 16,384 down
to 1 it counted occurrences of `sample i >> 16` before `sample (i + 3) >> 16`.
The same rolling check gave 2562929626, also found by counting positions
in the original row. With the same compiler on both versions, caching
the boundaries reduced the median paired time by 12.6%. In another 96
pairs based on `8a676a8409`, the seven and 17 batches took 79.4% and 5.9%
less time respectively.
