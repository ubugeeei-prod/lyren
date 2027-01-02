# Sparse bit vector queries

[Set API](../../lyren/std/succinct.md#sparse-sets) · [Source](workloads/sparse_queries.lyr) · [Dense comparison](succinct-indexes.md)

## Reproduce

Run from the repository root after `./x boot`. Each row gives the name,
elapsed nanoseconds for 65,536 queries and a check. Construction and
printing are outside the timed intervals.

```bash
set -e
lyr=$(cat .work/boot-path)
work=$(mktemp -d .work/sparse-queries.XXXXXXXX)
"$lyr" build --memory 64 .x/bench/workloads/sparse_queries.lyr --out "$work/run"
awk '$1 == "|" && $4 ~ /^[0-9]+$/ { print $2, $4 }' .x/bench/sparse-queries.md > "$work/checks"
for i in {1..42}; do
  "$work/run" > "$work/sample-$i"
  awk 'NF == 3 { print $1, $3 }' "$work/sample-$i" | diff -u "$work/checks" -
  grep -qx 'value ()' "$work/sample-$i"
done
```

## Independent answers

All three vectors have 2²⁴ bits with 4,096 ones. Write S(i) for the low
32 bits of 2654435761 × i. For each i in [0, 4096), the sorted positions
P[i] are given by the following rules.

- Regular has P[i] = 4096 × i.
- Uneven has four positions per group. For g = i >> 2, start at
  16384 × g + (S(g) >> 19) and add (i mod 4) × (1 + (S(g + 701) >> 21)).
- Runs has 32 consecutive positions starting at each multiple of 131072.

For n from 65,536 down to one, put s = S(n) and x = s >> 8. Start each
check at zero. Accumulate 31 × check + answer modulo 2³².

- Rank counts entries of P below x. Select one reads P[s >> 20].
- For select zero, put k = s mod 16773120. Add to k the number of entries
  with P[i] − i ≤ k. This reference uses the full sorted list of gaps.
- For next and previous zero, start at x and step by +1 or −1 while the
  position belongs to P. A missing answer contributes 4294967295.

## Paired native results

Apple M5, macOS 26.6.2, native AArch64, development builds based on
`8e4c6e4ebd`. The baseline was the first local sparse implementation.
It used the original packed reads and Elias–Fano rank from that revision.
It searched all of P for select zero and composed rank zero with select
zero for both neighbors. The revised version narrows the search by rank,
tests membership in the same bucket search, and reads packed fields with a
pair of words. Both versions store the same index.

Each pair ran both binaries in randomized order on the same host. Discard
two warm-up pairs. Times below are median [25th, 75th percentile] in ms
over 40 measured pairs, with linear interpolation. The ratio divides the
baseline median by the revised median. The machine was shared, so small
changes with overlapping intervals are inconclusive.

| Batch | Check | Baseline ms | Revised ms | Ratio |
| --- | ---: | ---: | ---: | ---: |
| regular_rank1 | 1525555065 | 1.294 [1.201, 1.484] | 0.956 [0.922, 1.054] | 1.35× |
| regular_select1 | 3749285888 | 0.841 [0.759, 1.079] | 0.646 [0.617, 0.785] | 1.30× |
| regular_select0 | 1905957693 | 15.267 [14.817, 16.052] | 3.604 [3.398, 3.935] | 4.24× |
| regular_next0 | 4270776096 | 16.957 [16.317, 18.269] | 0.986 [0.941, 1.122] | 17.21× |
| regular_prev0 | 3108974304 | 16.634 [16.077, 17.811] | 0.966 [0.943, 1.038] | 17.22× |
| uneven_rank1 | 989483275 | 1.486 [1.413, 1.888] | 1.430 [1.345, 1.681] | 1.04× |
| uneven_select1 | 3234439192 | 0.778 [0.751, 0.825] | 0.677 [0.641, 0.736] | 1.15× |
| uneven_select0 | 681785007 | 14.055 [13.727, 15.019] | 4.529 [4.307, 4.961] | 3.10× |
| uneven_next0 | 3947166720 | 15.655 [15.195, 16.589] | 1.450 [1.352, 1.753] | 10.80× |
| uneven_prev0 | 3432583680 | 15.695 [15.273, 16.397] | 1.450 [1.375, 1.621] | 10.83× |
| runs_rank1 | 2562558396 | 0.930 [0.885, 1.154] | 0.814 [0.796, 0.997] | 1.14× |
| runs_select1 | 49122169 | 0.861 [0.775, 1.103] | 0.736 [0.700, 0.850] | 1.17× |
| runs_select0 | 4281662528 | 14.396 [13.944, 14.880] | 2.583 [2.405, 2.892] | 5.57× |
| runs_next0 | 1149495652 | 15.402 [14.845, 16.188] | 0.883 [0.826, 1.219] | 17.45× |
| runs_prev0 | 3229336580 | 15.931 [15.229, 16.666] | 0.848 [0.816, 0.998] | 18.79× |

The largest change is for zero neighbors. Most positions are already
zero, so a single bucket lookup usually returns the answer. Long runs of
ones can still require a binary search. The [boundary checks](../../tests/stdlib/succinct/sparse.lyr)
exercise every position inside four runs of 256 ones.

In the [other batches](succinct.md) with the same paired protocol, the
Elias–Fano rank median fell from 1.465 to 1.048 ms and access from 0.682
to 0.601 ms. Construction went from 0.196 to 0.207 ms. The 13-bit write
and read medians went from 0.445 to 0.449 ms and 0.414 to 0.420 ms.
Their interquartile ranges overlapped. In the [dense comparison](succinct-indexes.md)
the revised sparse rank and select batches still took 1.004 and 0.744 ms,
against 0.251 and 0.224 ms for dense vectors.
