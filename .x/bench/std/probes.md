# Key comparisons on Apple silicon

The [library comparison](README.md#seven-library-workloads-on-2-january-2027)
includes a change of algorithms. To isolate the cost of generating code,
keep the sequence of comparisons fixed and use the same in-place rotations.
Then change just the way the next search interval is chosen.

On 3 January 2027 the median for stable sorting was 91.36 ms in Lyren and
88.68 ms with the same algorithm in Rust. The search gap was larger even
with the same probes, 227.64 ms against 107.92 ms. A conditional select
helped with unpredictable searches but cost over three times as much near
the first key. Keep the public implementations.

## Stable sorting

Use [stable.lyr](stable.lyr) unchanged. In the Rust port use a vector of
pairs of unsigned 32-bit words. Push 500,000 cards with original positions
from 0 and keys from the high 12 bits of the seed. Start at 1 and advance
after each card by multiplying by 1664525 and adding 1013904223 modulo
2^32. Fold positions from 7 with multiplier 31 and the same wrapping.

Port [the in-place sort](../../../lyren/std/vec/stable.lyr) as follows.

1. Form runs of at most 256 by insertion. Only if a key is strictly less
   than its predecessor, search the earlier prefix excluding that
   predecessor. Probe the upper middle, go right on ties and rotate the
   card into the gap. Do up to two probes per loop.
2. Double the run length after each sweep of adjacent pairs. Keep the
   mirror search and two recursive merges in `merged`. When the combined
   length is below 80, skip left items less than or equal to the first
   right one, then rotate the strictly smaller right prefix before the
   next left item. Resume after that left item.
3. For [each turn](../../../lyren/coda/vec_turns.lyr), exchange the
   shorter part with an equally long block across the split and repeat
   on the rest. When the shorter part has at most 16 cards, rotate the
   current interval in pieces of up to two cards. Save each piece in
   locals, move the remainder with `copy_within` and restore the piece
   at the opposite end. Take the right part on ties. Keep the enclosing
   interval fixed for these pieces.

All three builds printed `1936716271`. Here and below the ranges are the
minimum and maximum of whole-process times in milliseconds. The last two
columns give median retired instructions and cycles in millions.

| Sort | Median | Range | Instructions | Cycles |
| --- | ---: | ---: | ---: | ---: |
| Lyren | 91.360 | 88.564–122.733 | 503.653 | 204.395 |
| Rust port | 88.677 | 86.931–101.039 | 476.859 | 200.210 |
| Lyren with one probe per loop | 88.648 | 87.387–126.394 | 508.600 | 200.814 |

The Lyren insertion loop loads a word and compares it directly. The first
probe uses `cmp` and `b.hs`. On either side a second probe can update both
endpoints with two `csel` instructions. The Rust port has the same first
branch, then `csel` and `csinc`. Neither calls the comparator indirectly.
The last row computes `half + 1` before the comparison in `before_run` and
selects the pair `(i, half)` or `(half + 1, j)` for a single tail call.
It retired more instructions and its range overlaps both other rows.

### Check the work

In separate builds count comparisons and hash the original positions of
both operands in call order. Start at 7 and for each comparison of x with
y update twice, first with x.place, then with y.place, using the output
fold above. Lyren and the Rust port both made 9,201,199 comparisons and
gave `1024691826`. Count every nonempty rotation once and sum the lengths
of its two parts before any splitting. The Rust port gave these counts.

| Phase | Comparisons | Rotations | Cards in rotated intervals |
| --- | ---: | ---: | ---: |
| Insertion | 3,756,529 | 487,971 | 32,341,568 |
| Merge | 5,444,670 | 898,242 | 38,038,599 |

These are logical lengths. A single rotation can move a card more than
once. Repeating the port with `xs[a..b].rotate_left(m - a)` in place of
the whole turn gave the same records. Compare both to `sort_by_key` on
every record, including the original positions of ties, at lengths 0
through 521, 767 to 769, 1023 to 1025, 4096 and 500000. Also compare
the rotation alone on 128 cards for starts 0, 1 and 4 and all valid
splits and ends. These checks passed. The large gap to the Rust library
in the earlier table does not persist when Rust does the same work.

## Binary search

Use [search.lyr](search.lyr). Push the multiples of three from 0 through
299997. For each of two million queries take `(seed >> 8) % 300000` with
the same generator as above and fold twice the insertion index plus one
for a hit, twice the insertion index for a miss. All builds returned
`634131037`.

The Rust control starts with `start = 0` and `n = xs.len()`. While n is
positive, take `mid = start + n / 2`. If `xs[mid] < x`, set start to
`mid + 1` and n to `(n - 1) / 2`. Otherwise halve n. Check equality at
the final start only if it is in bounds. This finds the first equal key.
Rust's library `binary_search_by` can return a different equal key.

| Search | Median | Range | Instructions | Cycles |
| --- | ---: | ---: | ---: | ---: |
| Lyren | 227.639 | 224.620–238.348 | 371.557 | 531.579 |
| Rust control | 107.921 | 105.894–111.873 | 425.958 | 246.162 |
| Lyren with selects | 163.865 | 160.758–188.421 | 496.493 | 379.466 |
| Lyren with multiply-add | 186.977 | 183.267–195.985 | 496.555 | 434.382 |

Lyren takes up to two probes per loop. Its first `cmp` feeds `b.hs`.
The Rust control retains an index check and uses `csel` and `csinc`
after the key comparison. The two Lyren experiments use one probe per
loop and retain the guard in [first_from](../../../lyren/std/vec.lyr).

- Compute both possible next intervals before comparing. Select the
  start and width with two `csel` instructions.
- Set r to 1 for a smaller item and 0 otherwise. Use
  `start + r * (n / 2 + 1)` and `(n - r) / 2`. This emits `cset` and
  `madd` for the new start.

For a positive width the two half widths are `n / 2` and `(n - 1) / 2`.
They partition the old interval around the probe. Each legal new interval
is contained in the old one, so even its exclusive end fits. Applying
this step twice gives the public second probe and the same stopping
condition. Keep the final equality check even when it repeats a probe.
An order may log or fail on precisely that call.

Only the query expression changes in the next table. These are medians
over 12 alternating pairs after a warmup pair.

| Query | Public search | Two selects |
| --- | ---: | ---: |
| `rem (seed >> 8) 3` | 36.538 | 125.491 |
| `rem (seed >> 8) 3 + 150000` | 39.546 | 120.907 |
| `rem (seed >> 8) 3 + 299997` | 47.029 | 114.707 |
| `rem (seed >> 8) 3 + 100000` | 36.384 | 97.458 |
| `rem n 128 + 100000` | 32.732 | 92.377 |
| `rem n 300000` | 89.251 | 96.407 |

The reduced cycle count on random queries does not carry over to these
distributions. For a cheap pure comparator, also consider
[search_pure](../../../lyren/std/vec.md#choosing-a-search-for-a-pure-order).
It can visit different items and is outside the matched comparison.

## Reproduce

Use an Apple M2 Max running macOS 26.6.2 and rustc 1.98.1 with `-O`.
The Lyren builds from [PR 11627](https://github.com/lyren-lang/lyren/pull/11627)
at `30d693062b` and main at `ed0c8783fa` emitted the same instructions
for the two workloads and the three single-probe variants. Rebuild at
the latter revision from the repository root. Keep the Rust ports
outside the checkout as in the [library report](README.md).

```sh
./x boot --jobs 1
lyr=$(cat .work/boot-path)
work=$(mktemp -d "$PWD/.work/probes.XXXXXXXX")
for name in stable search; do
  "$lyr" build ".x/bench/std/$name.lyr" --out "$work/$name"
  "$work/$name"
  otool -tv "$work/$name" > "$work/$name.s"
done
for name in shapes orders heavy interrupted search steps turns; do
  "$lyr" exec --native "tests/stdlib/vecs/$name.lyr"
done
```

Compare with the [native transcript](../../../tests/stdlib/vecs/transcript.txt).
The 119 shape cases, records carrying boxes, interrupted comparisons,
exact comparison counts, rotations and search probes all matched. The
search checks include empty and singleton inputs, missing keys, both ends,
duplicate groups and a failure on the third comparison.

For each table warm up every build once. For the main input run all
permutations of three builds and then the reverse list for sorting, and
all permutations of four builds for searching. Launch each binary under
`/usr/bin/time -l` with pipes. Take monotonic time from just before launch
through collecting output and require the correct result on every run.
Check one-minute load before and after every child and every half second
during longer runs. Discard the series at 20 or above. Observed loads
stayed between 11.90 and 18.26. No Linux times were taken.
