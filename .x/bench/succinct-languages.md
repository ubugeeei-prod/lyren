# Packed sets and sequences across implementations

[Benchmarks](README.md) · [Inputs and reference answers](succinct.md) · [Lyren source](workloads/succinct.lyr)

The runs on 2026-12-31 compared the second Lyren pass with two standalone
ports and the original [jsimd source](https://github.com/mizchi/jsimd/tree/2cf51e8885314764dcb44b6469899d95f204b148/packages/jsimd/src).
All used the same generated inputs, query order and 32-bit checksums.
The host was an Apple M5 running macOS 26.6.2 arm64, shared with other work.
Each batch includes query generation and the checksum. Timers exclude
process startup, imports, input generation for the builders and printing.

## Four implementations

These are median batch times in milliseconds over 16 rounds after four
warmups, rotating the starting implementation each round. The last row
sums the 15 shared batches within each run before taking the median.
jsimd has no corresponding mutable 13-bit array. The dash means unavailable.

| Batch | Lyren | Rust | Go | jsimd |
| --- | ---: | ---: | ---: | ---: |
| insert | 1.023 | 0.944 | 1.058 | 13.906 |
| xor_size | 3.805 | 0.556 | 2.510 | 2.301 |
| freeze | 0.050 | 0.013 | 0.066 | 0.040 |
| rank1 | 1.776 | 0.802 | 0.980 | 2.611 |
| select1 | 2.521 | 1.264 | 1.710 | 1107.642 |
| next1 | 0.330 | 0.205 | 0.328 | 1409.704 |
| skew_select | 1.915 | 0.961 | 1.300 | 353.844 |
| skew_next | 1.224 | 0.847 | 0.938 | 735.558 |
| set13 | 0.621 | 0.279 | 0.615 | — |
| at13 | 0.528 | 0.271 | 0.419 | — |
| ef_build | 0.275 | 0.123 | 0.172 | 0.994 |
| ef_rank | 2.508 | 1.506 | 1.775 | 1118.799 |
| ef_at | 1.664 | 0.891 | 1.176 | 73.513 |
| wm_build | 1.506 | 1.232 | 1.727 | 2.261 |
| wm_quantile | 3.160 | 1.658 | 2.073 | 1.822 |
| wm_at | 2.825 | 1.774 | 1.956 | 2.129 |
| wm_select | 5.369 | 3.424 | 3.855 | 9.406 |
| common15 | 30.937 | 16.532 | 21.566 | 5058.646 |

The middle half of the shared totals ranged from 28.638 to 34.777 ms for
Lyren, 15.700 to 18.052 ms for Rust, 20.596 to 26.973 ms for Go and
4,554.449 to 5,753.052 ms for jsimd. The jsimd implementation was faster
than Lyren on XOR with cardinality, quantiles and point access in the wavelet
matrix. The large select and Elias–Fano times depend on how those operations
are implemented in this particular revision.

## What each implementation measures

- Lyren used native Coda based on `da92338deb` with the second pass in
  `bit_set`, `bit_vector` and `wavelet_matrix`. The command was
  `lyr build --memory 64 .x/bench/workloads/succinct.lyr --out "$work/lyren"`.
- The Rust and Go programs are ports written for these measurements.
  They store 32-bit words with a cumulative count every 512 bits, probe
  by density, skip empty blocks and pack the matrix levels consecutively.
  They use native population count and trailing-zero operations through
  the language libraries. The compilers were rustc 1.100.1 with
  `--edition=2021 -O` and Go 1.27.3 with `go build` and `GOMAXPROCS=1`.
- Deno 2.9.9 ran jsimd's TypeScript and local Wasm kernels. The harness
  uses `DenseBitmap`, `RankSelectBitVector.fromBitmap`,
  `EliasFanoSequence.from` and `WaveletMatrixUint16.from`.
  It calls one query at a time. jsimd can also batch some of these queries.
  Its freeze copies words, while the native implementations reuse them.
  Deno stayed warm across rounds and the harness disposed each object
  after use. Each native run started a fresh process.

The [jsimd select kernel](https://github.com/mizchi/jsimd/blob/2cf51e8885314764dcb44b6469899d95f204b148/packages/jsimd/src/rank-select-bit-vector/kernels.zig#L36-L58)
scans words from the beginning. Its next query calls select after rank.
Its [Elias–Fano lower bound](https://github.com/mizchi/jsimd/blob/2cf51e8885314764dcb44b6469899d95f204b148/packages/jsimd/src/elias-fano-sequence/kernels.zig#L22-L68)
binary-searches items decoded using another linear select.

For the regular `select1` input, occurrence k is at bit 3k. With
`w = floor(3k / 32)`, a scan from the beginning examines w + 1 data
words. Starting at the indexed block examines (w mod 16) + 1. Summing
over the 131,072 queries gives 1,610,685,850 and 1,113,978 words respectively.
This calculation excludes directory probes and counts logical word visits.
The difference in algorithms dominates the four-way total.

## Native comparison

A separate run used three warmups and 60 measured rounds with each of
the six possible orders ten times. This table includes the two packed
field batches. Each cell gives the median in milliseconds followed by
the 25th and 75th percentiles. The timings in each table come from its
own run on the shared host.

| Batch | Lyren | Rust | Go |
| --- | ---: | ---: | ---: |
| insert | 0.934 [0.910, 0.961] | 0.894 [0.853, 0.899] | 0.963 [0.943, 0.986] |
| xor_size | 3.506 [3.346, 3.551] | 0.516 [0.503, 0.534] | 2.319 [2.213, 2.334] |
| freeze | 0.047 [0.045, 0.048] | 0.012 [0.011, 0.012] | 0.058 [0.056, 0.059] |
| rank1 | 1.616 [1.548, 1.652] | 0.740 [0.707, 0.760] | 0.881 [0.848, 0.905] |
| select1 | 2.282 [2.180, 2.312] | 1.144 [1.112, 1.173] | 1.540 [1.494, 1.580] |
| next1 | 0.305 [0.291, 0.307] | 0.191 [0.187, 0.197] | 0.305 [0.290, 0.306] |
| skew_select | 1.775 [1.715, 1.829] | 0.893 [0.863, 0.923] | 1.158 [1.126, 1.214] |
| skew_next | 1.105 [1.078, 1.139] | 0.752 [0.724, 0.764] | 0.870 [0.841, 0.891] |
| set13 | 0.571 [0.535, 0.612] | 0.269 [0.260, 0.273] | 0.533 [0.509, 0.559] |
| at13 | 0.481 [0.470, 0.498] | 0.246 [0.241, 0.252] | 0.390 [0.364, 0.412] |
| ef_build | 0.254 [0.247, 0.266] | 0.116 [0.112, 0.117] | 0.158 [0.151, 0.161] |
| ef_rank | 2.277 [2.188, 2.312] | 1.355 [1.321, 1.392] | 1.634 [1.603, 1.675] |
| ef_at | 1.518 [1.463, 1.543] | 0.806 [0.785, 0.830] | 1.071 [1.030, 1.086] |
| wm_build | 1.385 [1.327, 1.399] | 1.113 [1.094, 1.145] | 1.563 [1.512, 1.593] |
| wm_quantile | 2.824 [2.700, 2.861] | 1.525 [1.461, 1.560] | 1.857 [1.799, 1.886] |
| wm_at | 2.635 [2.540, 2.695] | 1.531 [1.495, 1.584] | 1.777 [1.715, 1.820] |
| wm_select | 4.583 [4.393, 4.628] | 3.120 [2.995, 3.180] | 3.450 [3.323, 3.514] |
| total17 | 28.197 [27.163, 28.581] | 15.265 [14.750, 15.596] | 20.661 [19.957, 20.969] |

The Rust port was faster on the total in 59 of the 60 rounds, and Go in
60 of 60. Median paired time ratios (Lyren divided by the other time)
were 1.835 for Rust and 1.362 for Go. The largest single gap against
Rust was XOR followed by cardinality. In the local `otool -tv` output
Rust used `eor.16b` for XOR and `cnt.16b` and `udot.4s` for the reduction.
Go used `cnt.8b`. Lyren used [scalar population counts](../../lyren/std/num/u64.lyr).
The [next pass](succinct.md#simd-set-updates) isolates the change to the
XOR loop before also changing the population count.

### After vectorizing set updates

We reran the native comparison with the updated Lyren executable and the
same Rust and Go binaries. The 60 rounds used the same six orders and
checks as above. Times are medians in milliseconds with quartiles.

| Batch | Lyren | Rust | Go |
| --- | ---: | ---: | ---: |
| xor_size | 1.585 [1.544, 1.611] | 0.548 [0.534, 0.555] | 2.406 [2.323, 2.432] |
| total17 | 27.221 [26.847, 28.970] | 16.067 [15.697, 16.902] | 21.537 [21.116, 22.669] |

This build took 0.66 times the Go time and 2.89 times the Rust time for
XOR followed by cardinality. Both remain faster over all 17 batches.
The four-way table above still describes the earlier Lyren build.

### After hardware population counts

With [hardware counts](succinct.md#hardware-population-counts) we repeated
the same 60 rounds, keeping the Rust and Go executables. The table gives
median milliseconds with quartiles from this run. For XOR and size, Lyren
took 1.97 times the Rust time and 0.45 times the Go time.

| Batch | Lyren | Rust | Go |
| --- | ---: | ---: | ---: |
| xor_size | 0.997 [0.991, 1.002] | 0.505 [0.497, 0.507] | 2.202 [2.195, 2.220] |
| rank1 | 1.288 [1.254, 1.306] | 0.710 [0.702, 0.742] | 0.856 [0.844, 0.870] |
| total17 | 22.377 [22.221, 22.626] | 14.728 [14.657, 14.959] | 19.815 [19.712, 20.133] |

## Process costs and verification

Each native executable also ran six times under macOS `/usr/bin/time -l`.
These medians cover the entire process, including startup and printing.
File bytes are from the default builds, including their runtimes and any
symbols. Maximum RSS includes code and runtime storage. It cannot tell us
the retained size of a single index. Deno shared one process across rounds
and has no corresponding standalone executable here.

| Build | File bytes | Maximum RSS (bytes) | Retired instructions (millions) |
| --- | ---: | ---: | ---: |
| Lyren | 83,496 | 3,670,016 | 702.5 |
| Rust | 471,784 | 3,833,856 | 268.6 |
| Go | 2,447,026 | 6,021,120 | 428.7 |

Every warmup and timed run checked the ordered operation names, positive
elapsed times, exact unsigned checksums from the [reference table](succinct.md#paired-measurements)
and successful completion. The checker rejected a missing row, reversed
rows, an incorrect checksum, a zero duration and an incorrect final status.
The [library benchmark convention](std/README.md#the-speed-of-the-library)
keeps the other languages' source files outside the tree. The comparison
programs and their runner are local to these measurements.

## Rank with 64-bit pairs

On 2027-01-01 we rebuilt the native benchmark at `36cd9c3ef8` and again
with [the bit vector changes](../../lyren/std/bit_vector.lyr).
Rank counts pairs of words from the nearer indexed boundary. Select
advances a slice by two words and handles a lone final word separately.
Both loops use a 64-bit load and `cnt.8b` with `addv.8b` on the M5.
Storage and build commands stayed the same.

For this comparison we also changed rank in the Rust and Go ports to
combine adjacent words and use 64-bit population counts. Their select
loops still scan 32-bit words. Each of two runs used three warmup rounds
and 120 measured rounds, with each of the 24 orders five times. All 17
checksums matched in every process, including 3955762020 for the 262,144
rank queries.

Times are medians in milliseconds over 240 rounds on the shared host.
Change is the median percentage change from the old Lyren time in each
round. Faster counts the rounds in which the new Lyren time was lower.

| Batch | Old | New | Rust | Go | Change | Faster |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| rank1 | 0.949 | 0.663 | 0.582 | 0.758 | −29.6% | 239 |
| select1 | 0.978 | 0.917 | 1.115 | 1.497 | −6.4% | 228 |
| wm_quantile | 1.770 | 1.417 | 1.266 | 1.678 | −19.7% | 239 |
| wm_at | 1.819 | 1.519 | 1.235 | 1.564 | −16.5% | 237 |
| wm_select | 2.629 | 2.357 | 2.754 | 3.224 | −10.3% | 233 |
| total17 | 15.726 | 14.377 | 13.834 | 19.396 | −8.6% | 235 |

The middle half of the paired new/old ratios ranged from 0.685 to 0.729
for rank and 0.904 to 0.923 for the total. The largest median increase
was 0.3% for `set13` (ratio quartiles 0.981 and 1.024).
For rank, Lyren took 13.8% more time than Rust and 13.1% less than Go
by paired medians. A separate 120 rounds with the original 32-bit rank
loops in the ports gave Lyren 7.6% less time than Rust and 23.0% less
than Go. These comparisons depend on the specific implementations.

A separate Lyren probe used 40 rounds alternating the order of the two
builds after three warmups. It repeated the rank workload with 2,097,152
queries, first independently and then adding the previous checksum to
the counter before multiplying. For each end the reference count was
`floor((end + 2) / 3)`. Checksums were 3745761386 and 1936913916.
The median paired reductions were 29.2% and 21.6%, respectively.
