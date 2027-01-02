# Packed sets and sequences

[Library modules](modules.md) · [Laws](../.x/spec/46-library-laws.md#packed-sets-and-sequences) · [Benchmarks](../../.x/bench/succinct.md)

Use `bit_set` for a changing subset of a fixed universe. When the set is
complete, move it to a `bit_vector` to count bits before a position (rank) or
find the position of an occurrence (select).

```lyren
let env.core.mem.(arena, mut)
let env.std.(bit_set, bit_vector)

let r := arena 1000

let main :=
  | () -> (
    let s := mut (bit_set.empty_in r 65);
    let _ := bit_set.insert       1  s;
    let _ := bit_set.insert       32 s;
    let v := bit_vector.freeze_in r  s;
    (bit_vector.rank1 32 v, bit_vector.select1 1 v, bit_vector.next0 32 v)
  )
```

The answer is `(1, some 32, some 33)`. Position 32 is outside the first
32 bits. It is the second one, with occurrence number 1. The next zero is
at 33.

Positions and items are `u32`. Counts are `u32` except for Roaring cardinalities,
which use `u64` to represent 2³². Positions and occurrences start at zero.
Rank clips its exclusive end to the length. A search with no answer
gives `none`. Like the [jsimd collection](https://github.com/mizchi/jsimd/tree/main/packages/jsimd/src),
these modules distinguish a mutable bitmap from a rank index. The Lyren
implementations use [word operations](bits.md) and explicit providers.

## Membership, rank and select

| In [bit_set](bit_set.lyr) | Result |
| --- | --- |
| `empty_in p n` | An empty set over [0, n) |
| `len s`, `size s` | Universe length and number of members respectively |
| `insert i s`, `remove i s` | Whether membership changed, false outside the universe |
| `contains i s`, `next i s` | Membership and the first member at or after i |
| `word j s` | Word j, starting at bit 32j, lowest bit first and zero past the end |
| `clear s` | Remove all members and keep the storage |
| `union b a`, `intersect b a`, `difference b a`, `symmetric_difference b a` | Update a in place. Difference removes the members of b. Unequal lengths give false and leave a alone |
| `intersection_size b a`, `union_size b a` | Number of members in the intersection or union |
| `difference_size b a`, `hamming_distance b a` | Number of members of a outside b, or number of positions where the sets differ |
| `intersects b a`, `is_disjoint b a`, `is_subset b a` | Whether a and b overlap, have no common members, or satisfy a ⊆ b |
| `union_changed b a` | Merge b into a and return `some true` if any bit changed, `some false` otherwise |
| `insert_range lo hi s`, `remove_range lo hi s`, `flip_range lo hi s` | Set, clear or invert [lo, hi). Return true even for an empty valid range, false without mutation if lo > hi or hi > length |
| `each act s`, `fold step initial s` | Visit members in ascending order. The fold calls `step accumulator index` |

The binary counts, predicates and `union_changed` return `none` for unequal
lengths and leave both inputs untouched. Predicates stop at the first word
that decides the answer. Use `union_changed` to detect a fixed point while
propagating a set. A range update masks the first and last words.

A set stores one word per 32 bits, rounding up. Membership and single edits
touch one word. Set updates and clearing walk slices one word at a time.
Coda can [vectorize these loops](../../coda/graph/vectors.md#loops-in-lanes)
to process four words in parallel, leaving a scalar tail.
The size queries count eight words at a time with four calls to
`u64.count_ones`. The binary counts combine pairs of words before counting,
without a temporary set. The tail counts one word at a time. The
[AArch64 backend](../../coda/arch/aarch64/population.lyr) can lower
both to byte counts and a horizontal sum. See the
[native measurements](../../.x/bench/succinct.md#hardware-population-counts).
The last word has zeros above the universe. Freezing takes ownership of these words, so the
[old name cannot be used again](../../tests/stdlib/succinct/moved.lyr).

| In [bit_vector](bit_vector.lyr) | Result |
| --- | --- |
| `freeze_in p s` | An index over the bits of s, with counts allocated from p |
| `len v`, `count_ones v` | Length in bits and number of ones |
| `get i v` | True for a one, false for a zero or past the end |
| `rank1 end v`, `rank0 end v` | Number of ones or zeros in [0, end) |
| `select1 k v`, `select0 k v` | Position of occurrence k of the chosen bit |
| `next1 i v`, `next0 i v` | First matching position at or after i |
| `prev1 i v`, `prev0 i v` | Last matching position at or before i |

Each block of 16 stored words (512 bits) adds one 32-bit cumulative count
of ones. The last word can include padding. [Rank][paired] counts two adjacent
32-bit words at a time with `u64.count_ones`. It masks the pair containing
the exclusive end, reading a missing high word as zero. It reads at most
four pairs from the nearer boundary of an indexed block or eight pairs
from the start of an unindexed tail.

Select estimates the block from the overall density and checks the counts
on either side. On a miss, it estimates again within the half containing
the occurrence, then uses binary search if needed. It scans one block,
two words at a time, and [finds the bit][offset] within a pair without a
loop. If a single word remains, the requested occurrence must be in it.

[paired]: ../../../.x/bench/succinct-languages.md#rank-with-64-bit-pairs
[offset]: ../../../.x/bench/succinct.md#select-without-a-loop-over-ones

Neighbor queries check the current word first. Predecessors can fall back
to rank and select. Successors skip runs of empty blocks by searching for
the last block with the same prefix count. Zero queries derive their counts
from positions and one counts.
The length excludes all padding, including when looking for the last zero.

## Rows and reachability

[bit_matrix](bit_matrix.lyr) stores a rectangular relation. Build it with
`empty_in p rows columns`. Each row starts on a word boundary, so it costs
⌈columns / 32⌉ words. A word count beyond the range of `u32` fails with
`bounds`. The dimensions may be zero.

- `rows m` and `columns m` give the shape. `get r c m` tests a cell.
  `insert r c m` and `remove r c m` report a change. All three return false
  outside the rectangle.
- `row_size r m` counts a row. `intersection_size r s m` counts common
  columns. `union_rows src dst m` merges the source into the destination and
  reports a change. These three return `none` for any missing row.
- `transitive_closure m` treats a square matrix as directed edges. For each
  vertex k, it merges row k into rows that reach k. A vertex reaches itself
  only through a nonempty path. A rectangular, nonsquare input gives false
  without mutation. See the [cycle example](../../tests/stdlib/succinct/relations.lyr).

## Sparse sets

For immutable positions use [sparse_bit_vector](sparse_bit_vector.lyr).
`from_in p length xs` accepts a strictly increasing slice of positions in
[0, length). Duplicates, descending input and positions past the last bit
fail with `bounds`. All the queries on `bit_vector` above apply unchanged.
The index stores only the ones in an [Elias–Fano sequence](#integer-sequences).
With m ones, zero k lies in [k, k + m]. The ranks at both ends bound the
number of preceding ones. Within those bounds, `select0 k` finds the first
i with position[i] − i > k, taking m if there is none. The answer is k + i.
The two ranks can agree, in which case there is no binary search.

`next0` and `prev0` check the candidate bit while finding its rank. If it is
one, only the positions on the requested side can affect the answer. A
longer zero suffix needs no extra storage. See the [sparse queries](../../.x/bench/sparse-queries.md)
and [dense comparison](../../.x/bench/succinct-indexes.md).

For changing subsets of the full `u32` range use [roaring_bitmap](roaring_bitmap.lyr).
Start with `empty_in p` or `from_in p xs`. The latter accepts any order and
ignores duplicates. Use the same provider in `insert_in p x m` for new buckets
and promotions. Existing vectors grow in their original providers.

- `insert_in p x m` and `remove x m` report a change. An allocation refusal
  leaves the set unchanged. `contains x m` tests membership and `next x m`
  finds the least member at or above x, including 4294967295.
- `size m`, `intersection_size b a` and `union_size b a` return `u64` counts.
  The latter two merge the sorted directory keys without building a set.

A directory key is the high half of a member. A bucket holds sorted low
halves until 4,096 entries. The next distinct member promotes it to an
8 KiB bit set. Deletion keeps that representation until the bucket empties.
Intersection merges two arrays, probes a bitmap for each array entry or
uses the packed intersection count on two bitmaps. Directory and array
lookups use binary search. Inserting out of order can shift later entries.

## Integer sequences

Choose by what needs to stay in order.

- [packed_vector](packed_vector.lyr) stores n unsigned values in
  `ceil(n * w / 32)` words. `zeros_in p w n` takes widths 0 through 32.
  Width zero stores only zeros. `set i x v` changes a field in one or two
  words. An invalid index or a value too wide gives false without a write.
  `at i v` gives the value or none. It shifts a pair of adjacent words,
  reading a missing second word as zero. `width v` and `len v` give w and n.
- [elias_fano](elias_fano.lyr) takes a nondecreasing slice with duplicates
  through `from_in p xs`. For n items with maximum M, the low width w is the
  largest integer with n × 2^w ≤ M, or zero when none exists or n is zero.
  The low w bits go into a packed vector. Item i sets bit i + (xs[i] >> w)
  in a bit vector. Select recovers the high bits. Two zero delimiters bound
  the bucket to search in the low fields. Rank recognizes an empty bucket
  from its first bit. It can recognize a singleton from two bits in one
  word. A one in the last bit of a word needs the full delimiter search.
- [wavelet_matrix](wavelet_matrix.lyr) takes a slice in any order through
  `from_in p xs`. Each bit of the maximum's width contributes one level of
  n bits. The builder packs 32 bits per word and merges adjacent levels
  where they share a word. Stable partitioning from high bit to low bit
  preserves the order of equal items. Two scratch rows of n words serve the
  whole build. The matrix keeps one indexed bit vector across all levels.
  The builder records the cumulative number of ones through each level in
  `ends` as it packs the bits. Queries read these boundaries without another
  rank lookup. The counts take one `u32` per level, at most 32 words plus
  vector overhead. An all-zero row needs no levels.

Both indexes provide `len` and `at` in the original order. Neither retains
a loan of the input slice.

| In [elias_fano](elias_fano.lyr) | Result |
| --- | --- |
| `rank x s` | Number of items strictly below x |
| `next_geq x s` | Least item at least x |
| `predecessor x s` | Greatest item strictly below x |

| In [wavelet_matrix](wavelet_matrix.lyr) | Result |
| --- | --- |
| `rank x end m` | Occurrences of x before end |
| `select x k m` | Original position of occurrence k of x |
| `range_freq lo hi min max m` | Count in [lo, hi) with values in [min, max). The value bounds are `u64` so max can be 4294967296 |
| `quantile lo hi k m` | Item k in sorted order within [lo, hi) |
| `predecessor lo hi x m` | Greatest item strictly below x within [lo, hi) |

Reversed ranges and endpoints beyond the row give none. Empty ranges have
frequency zero and no quantile or predecessor. See the [ordered](../../tests/stdlib/succinct/sequence.lyr)
and [unsorted](../../tests/stdlib/succinct/matrix.lyr) examples.

## Checked models

The dependent checker verifies the following laws over natural numbers and
Boolean functions. Each proof states its hypotheses. The link between these
models and the mutable code still relies on tests. The proofs do not verify
allocation, effects, instruction selection or running time.

- [Set counts](../../tests/stdlib/succinct/proof_counts.lyr) satisfy
  `|A ∪ B| + |A ∩ B| = |A| + |B|`, `|A ∖ B| + |A ∩ B| = |A|` and
  `hamming_distance(A, B) + |A ∩ B| = |A ∪ B|` for every prefix.
  The change mask marks exactly the new members.
- [Transitive closure](../../tests/stdlib/succinct/proof_closure.lyr) starts
  with the edges. After n pivots, Warshall's recurrence gives the least
  relation containing those edges and closed under joins through vertices
  below n. Each step preserves its pivot row and column.
- [Sparse zero selection](../../tests/stdlib/succinct/proof_rank.lyr) assumes
  m strictly increasing one positions, a valid zero index k and exact one
  ranks at k and k + m. Each binary search step preserves the partition and
  shrinks the undecided interval. The result is a zero in bounds with
  exactly k preceding zeros.
- [Bucket promotion](../../tests/stdlib/succinct/proof_promotion.lyr) fixes
  any low half and models insertion as setting its bit on a match. Folding
  over the array from an empty bitmap sets the bit exactly when some entry
  matches, for any array length.
- [Word addressing](../../tests/stdlib/succinct/proof_layout.lyr) bounds
  matrix addresses when the allocation size in words fits in a u32. It also
  verifies the packed field quotient for widths up to 32, preservation of
  the shift under u32 wraparound, and splitting, joining and ordering keys
  by their 16-bit halves.
- [Line coordinates](../../tests/stdlib/succinct/proof_lines.lyr) assume
  correct LF and scalar marks, a known line start and a position snapped
  to a scalar boundary or EOF. The preceding LF determines the line number.
  Reversing the column calculation recovers the scalar rank, which uniquely
  identifies the position among those boundaries.

The checker rejects a [self-loop](../../tests/stdlib/succinct/reject_closure.lyr)
at an isolated vertex and a [midpoint](../../tests/stdlib/succinct/reject_rank.lyr)
in an empty interval.
After `./x boot`, run these commands to check each proof and its imports
for [axiom dependencies](../compiler/dependent/modules.md#assumption-audits).

```bash
set -e
lyr=$(cat .work/boot-path)
work=$(mktemp -d .work/succinct-proofs.XXXXXXXX)
for f in tests/stdlib/succinct/proof_*.lyr; do
  ledger="$work/$(basename "$f").tsv"
  "$lyr" types --dependent "$f" > "$ledger"
  awk -F '\t' 'NF != 4 || $3 != "-" || $4 != "-" { exit 1 }
             END { if (!NR) exit 1 }' "$ledger"
  "$lyr" check --dependent --verify-ledger "$ledger" "$f"
done
"$lyr" exec --native tests/stdlib/succinct/models.lyr
```

The [native comparison](../../tests/stdlib/succinct/models.lyr) gives
`(0, 0, 0, 0)`. The first three counts report membership discrepancies
over all 65,536 low halves before promotion, after insertion triggers
promotion and after removing that entry. The last compares closure with
nonempty walks of up to three edges on all 512 directed graphs of three
vertices, including graphs with loops.

## Storage and checks

Construction uses the supplied provider and can fail with `oom`. Invalid
widths, descending Elias–Fano input and indexed lengths beyond 4294967295
bits fail with `bounds`. Queries take shared loans without allocating.
Updates require an exclusive loan. Keep the returned indexes immutable.
The present dialect exposes record fields. Writing those fields directly
can invalidate counts or positions.

After `./x boot`, the Linux task `./x library_tests` replays the
[transcript](../../tests/stdlib/succinct/transcript.txt). To try individual
cases on Linux or Apple silicon, run these commands from the repository root.

```bash
lyr=$(cat .work/boot-path)
"$lyr" exec --interpret tests/stdlib/succinct/vector.lyr
"$lyr" exec --native tests/stdlib/succinct/laws.lyr
"$lyr" exec --native tests/stdlib/succinct/ordered.lyr
"$lyr" exec --native tests/stdlib/succinct/ranges.lyr
"$lyr" exec --native tests/stdlib/succinct/updates.lyr
```

The first native check compares rank and select with running counts and
checks neighbors in both directions, including runs of 3,072 equal bits.
It gives `(0, 0, 0, 0)`. The second checks 1,000 groups of three equal
values and gives `(3000, 0)` for the length and number of discrepancies.
The third counts directly in every nonempty interval of 17 items. It also
checks access, rank and select with 31, 32 and 33 items so the levels
cross word boundaries at different offsets. It gives `(0, 0)`. The last checks
all four set operations and their counts against multiples of three and five
for every length from 0 to 1,025, then tries every valid range in a 97-bit
universe. It gives `0` discrepancies.
