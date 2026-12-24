# Operation programs

These programs run rows of [operations.jsonl](../operations.jsonl)
through the [traversal library](../../../std/iter/) and
[fixed storage](../../../std/collections/storage.lyr). Like the
[services programs](../services/README.md) each one is joined after
`arithmetic.lyr`, the traversal library and
[services/io.lyr](../services/io.lyr). The storage programs also join
storage.lyr and [storage_io.lyr](storage_io.lyr). The
[CLI suite](../../../build/tests/executable.lyr) builds each as a
release product and requires status 0, an empty stderr and exactly the
`.out` file of the same name.

| Program | Row | Observed |
| --- | --- | --- |
| [take.lyr](take.lyr) | operations_zero, run-time part | `collected nothing`, 0 source pulls, over a source whose first pull overflows |
| [count.lyr](count.lyr) | operations_count | `counted 5`, all 6 pulls of a counted exact span |
| [fold.lyr](fold.lyr) | operations_fold | `sunk 5` for 10 − 3 − 2 |
| [sum.lyr](sum.lyr) | none: math.sum | `sunk 56` from 0 and `sunk 66` from 10 for the even squares of [2, 7) |
| [zip.lyr](zip.lyr) | operations_short | `emitted (1,97)`, then `right ended, released 2` after two pulls of each side |
| [zip.lyr](zip.lyr) | operations_skip | `skipped`, then `emitted (1,97)` with one left pull and two right pulls |
| [exact.lyr](exact.lyr) | operations_exact, run-time part | `refused, lengths 4 and 5, pulls 0 and 0` |
| [exact.lyr](exact.lyr) | operations_filter, run-time part | `not exact` for a filter over the span of 4, while a transform stays `exactly 4` |
| [push.lyr](push.lyr) | operations_push | `full, returned 9, region unchanged` at capacity 2 |
| [split.lyr](split.lyr) | operations_split | `10,20,30 \| nothing` for split_at 3 of three words |
| [deque.lyr](deque.lyr) | none: deque.pop_front | `pop_front: 2`, `3`, `4` after 4 joins the back of a full ring past its end |
| [ordered.lyr](ordered.lyr) | none: map.get, map.insert, set.contains | `insert 20:222: replaced 200` in a full map, `110 of 110 keys agree` with an independent table |
| [hashed.lyr](hashed.lyr) | none: map.get, map.insert with an explicit hash | `110 of 110 keys agree` under a golden-ratio hash and under hash 0 |
| [region.lyr](region.lyr) | operations_region, run-time part | `refused other_pool` for a release through a second pool of the same type |
| [channel.lyr](channel.lyr) | operations_channel | `send 4: failed, returned 4, receiver closed` |
| [rc.lyr](rc.lyr) | none: rc a of chapter 21 in the book's walk of section 6.10 | `release first: payload 7 released, weak 1 left`, then `upgrade: expired` and `record freed`; `clone: owners full, strong 2, weak 0` at limit 2 |
| [find.lyr](find.lyr) | none: "Find and any stop at the first success" | `found 16, pulls: 5` over the squares of [0, 100) |
| [chain.lyr](chain.lyr) | none: "Chain exhausts the pipeline input first" | `collected 0,1,10,11, input pulls: 3, other pulls: 3` |
| [enumerate.lyr](enumerate.lyr) | none: iter.enumerate, `iter[(nat,A),E]` | `(0,4) skip (1,16) skip (2,36) done, pulls: 6` |
| [chars.lyr](chars.lyr) | none: text.chars | `6 bytes, 5 scalars` and `collected 104,233,108,108,111` for "héllo" |
| [reverse.lyr](reverse.lyr) | none: iter.reverse, `double_ended[A,E]` | `collected 6,5,4,3,2` for the span [2, 7), `collected 1,0` for take 2 of [0, 5), `collected 6,5,1,0` for [0, 2) chained to [5, 7), `not double-ended` for a take of a filter |
| [peek.lyr](peek.lyr) | none: iter.peekable, peek, next_if | `1x2 2x3 3x1, pulls: 7` for the runs of 1, 1, 2, 2, 2, 3 |
| [parts.lyr](parts.lyr) | none: iter.reduce, partition, unzip | `1234` for reduce of digits over [1, 5), `2,4,6,8 \| 1,3,5,7,9` for partition of [1, 10) |
| [scans.lyr](scans.lyr) | none: iter.map_while, scan, step_by | `collected 1,12,123,1234` for scan of digits over [1, 5), `0,2,4,6` for step_by 2 of [0, 7) |
| [flat.lyr](flat.lyr) | none: iter.flat_map | `collected 0,0,1,0,1,2, pulls: 4` for up_to over the rows [1, 4), `collected 2,1,0,1,0,0, pulls: 4` for its reversal |
| [partial.lyr](partial.lyr) | none: iter.filter_map, find_map | `collected 0,2147483648, pulls: 5` for a scale by 2^31 over [0, 4), `found 2147483648, pulls: 2` for find_map over 3, 1, 0 |
| [cycle.lyr](cycle.lyr) | none: iter.cycle | `collected 0,1,2,0,1,2,0, pulls: 9` for a take of 7 over the cycle of [0, 3) |
| [skips.lyr](skips.lyr) | none: iter.skip, take_while, skip_while | `collected 4,5,6, pulls: 6` for skip 2 of the span [2, 7) |
| [compare.lyr](compare.lyr) | none: iter.cmp, eq, ne, lt, le, gt, ge, is_sorted, is_sorted_by_key | `less, pulls: 4 and 4` for [1, 4) against [1, 5), `lt true, le true, gt false, ge false, ne true` for the same pair |
| [picks.lyr](picks.lyr) | none: iter.last, nth, position, all, max, min, max_by_key, min_by_key | `6, pulls: 6` for last and `4, pulls: 3` for nth 2 of the span [2, 7), `6` for the item of 6, 4, 7, 3 nearest to 5 |
| [ends.lyr](ends.lyr) | none: DoubleEndedIterator next_back, nth_back, rfold, rfind | `f2 b6 f3 b5 f4 b- f-` for alternate pulls of the span [2, 7), `sunk 321` for rfold |
| [rposition.lyr](rposition.lyr) | none: iter.rposition | `4, pulls: 1` for the last item of at least 5 in the span [2, 7), where position gives `3, pulls: 4` |
| [hint.lyr](hint.lyr) | none: iter.size_hint | `5..5, exactly 5, items 5` for the span [2, 7), `0..9, not exact, items 4` for the even words of [1, 10) |

find.lyr, chain.lyr, enumerate.lyr, chars.lyr, reverse.lyr, skips.lyr,
scans.lyr, flat.lyr, partial.lyr, cycle.lyr, peek.lyr, parts.lyr, compare.lyr,
picks.lyr, ends.lyr, rposition.lyr and hint.lyr have no row of their own. find.lyr
checks its rule with a counted stage outermost: a search over a long
span stops at its match, a match before an overflowing item never pulls
that item, a miss pulls to the end, and any answers true at the first
pull and false after draining a take of two. A find that keeps pulling
after a match reports `not found, pulls: 101` for the first case.

chain.lyr counts each side separately under a take: a take of two never
pulls the other traversal, a take of three pulls it once in the pull
that sees the input end, an empty input or other switches at once, a
filtered input skips before switching, and an input that fails stops
the chain before the other is pulled. A chain that pulls the other
first collects 0 to 8 from the other and never pulls the input.

enumerate.lyr joins [enumerate.lyr](../../../std/iter/enumerate.lyr)
after the library and prints every pull of an enumeration, with a
counted stage under it. Skips keep the index, an empty span ends at its
first pull, an overflow stops at its word after numbering the item
before it, a take of two ends after two indices, and an older state
pulled twice numbers its item 1 both times. A state built at index
4294967294 numbers one item, then stops with `exhausted` and no further
source pull. An enumeration that counts skips numbers the squares 0, 2
and 4.

chars.lyr joins [utf8.lyr](../../../std/text/utf8.lyr),
[text.lyr](../../../std/text/text.lyr),
[chars.lyr](../../../std/iter/chars.lyr) and
[reverse.lyr](../../../std/iter/reverse.lyr) after the library. Each line
checks a region with from_utf8 and collects the scalars of the view
under a counted stage, so the pulls are one per scalar and one for the
end. Besides "héllo" it reads a scalar of each width (97, 233, 8364,
128512), the first and last scalar of each width (0, 128, 2048, 65536
and 127, 2047, 65535, 1114111), an empty text, a slice of the two bytes
of é and a refused slice inside them, a filter, a take of two that stops
after two source pulls, and an embedded NUL. A region with a truncated
sequence is `not UTF-8 at 1` and yields no view. A source that decodes
every byte as a scalar counts 6 for "héllo". Reversed, "héllo" gives
111, 108, 108, 233, 104; the scalars of each width and the last scalar
of each width come back last first, also after two pulls, and a second
reverse restores the order. A reversal that does not step back over
continuation bytes collects nothing for the widths and loses é.

[adapters.md](adapters.md) describes the programs of the other
adapters: reverse.lyr, skips.lyr, peek.lyr, parts.lyr, scans.lyr, flat.lyr,
partial.lyr, cycle.lyr, compare.lyr, picks.lyr, ends.lyr, rposition.lyr and
hint.lyr.

deque.lyr joins [deque.lyr](../../../std/collections/deque.lyr) after the library and
has no row either. In a ring of three slots, items pushed at the back
leave the front in order, a fourth push returns its item, and after one
pop the next push wraps to the first slot. Pushes at the front move the
front back past slot zero, and pops at either end take the right items
until both report empty. An 8-byte region has no slots, so both pushes
return their items, and a 7-byte region holds no deque. A pop_front that
does not move the front prints `pop_front: 1` three times.

ordered.lyr joins [ordered.lyr](../../../std/collections/ordered.lyr) after the library
and has no row: operations_key is a static verdict about IEEE keys. A
map of three entries takes keys 30, 10 and 20 and returns key 40 with
its value; replacing the value of key 20 in the full map returns 200, and
the entries print in key order. Lookups find all three keys and miss 25,
0 and 4294967295, and keys 0 and 4294967295 work in their own map. A
4-byte region has no room and a 3-byte one holds no map. A set of three
keys reports a repeated key as present and returns a fourth. The
differential fills a map of 60 entries with keys (37 i) mod 101, so in
scattered order, replaces 30 values, and compares every key below 110
with a table indexed by key that the program reads and writes with its
own three-byte layout; then key 99 finds the map full. Appending new
keys without keeping their order agrees on 55 of the 110 keys, and
checking for room before a resident key refuses the replacement and
agrees on 80.

hashed.lyr joins [ordered.lyr](../../../std/collections/ordered.lyr) and
[hashed.lyr](../../../std/collections/hashed.lyr) after the library. Three slots under
the multiplier 2654435769 take keys 30, 10 and 20, return key 40 with
its value, replace the value of 20 in the full map, and miss 25 after
one pass over the slots. Under the multiplier 0 every key shares slot 0,
and 5, 6 and 7 are still found while 8 misses. A 15-byte region holds no
slot. The differential fills 64 slots with the 60 keys and 30
replacements of ordered.lyr's differential and agrees on all 110 probed
keys with the same kind of independent table, under both hashes. A probe
that never leaves the home slot refuses keys 10 and 20 of the first map
and agrees on 89 and 51 of the 110 keys.

exact.lyr joins [zip.lyr](../../../std/iter/zip.lyr) and
[exact.lyr](../../../std/iter/exact.lyr) after the library. Its zips
count each side's pulls. Besides the two rows it reads the evidence of a
span and a transform of it (4), an empty span (0), a span after two
pulls (2), takes of 2 and 20 of ten items (2 and 10), take 0 and take 3
of a filter (exactly 0, and not exact), a chain of 2 and 3 items (5) and
the same chain after three pulls (2). Spans of 4 and 4 pair up and end
with `done` after 5 left and 4 right pulls, and a filtered right side
gives `no known length` without a pull. Letting a filter keep the count
claims `exactly 4` for the filter row and turns the filtered zip into
`(0,10) (1,11) unmatched`.

The `law` lines check the exact-length law of
[43-operations.md](../../spec/43-operations.md#traversal) at every pull
until the end: while the evidence is exact, a skip keeps the count, an
emission takes one and the end comes at 0, and evidence once exact is
never lost. It holds for spans, transforms, filters, takes, skips and
chains, for step_by and flat_map with repeated, and for flat_map with
up_to, take_while, skip_while, map_while and the empty cycle, which
become exact at a decisive pull; a map that overflows stops the check
at its third pull, since the law speaks of normal exhaustion. Controls:
a skip that ignores its budget breaks at pull 1, a spent take that
keeps its input's count at pull 3, a step_by count one short at pull
10, and a chain that forgets other at pull 4 and, over an empty input,
at pull 1.

sum.lyr has no row either. Besides the even squares from 0 and from 10
it takes the product of 1 to 5 from 1 (120) and from 0 (0), an empty
span from 7 (7, one pull), a sum from 4294967290 that fails at item 3,
and a transform that overflows at item 2. A sum that ignores the given
identity gives 56 from 10 and 0 for the product from 1.

Each program also runs adjacent cases. take: one item of the failing
source fails after one pull, two and three items stop without another
source pull, nine items drain the source, and zero items of an ordinary
source pull nothing. count: an empty span, a filter that keeps four of
seven items in eight pulls, an overflowing transform that fails the
count at its third pull, and a take of two from a long span. fold:
appending digits gives 132 for 3, 2 and 123 for 2, 3, a subtraction
below zero fails at item 2, an empty region keeps the initial 10, and
4294967295 is the last total that fits before the next step fails.
push: a pop makes room for the next push, popping an empty vector
reports it, a 4-byte region has capacity zero and returns its first
item, and a 3-byte one holds no vector. split: indices 0 and 1, index 4
refused, a suffix split again from its own start, a get inside and past
it, and an empty slice split at 0. zip: an empty left ends without
polling right, an overflow on the left stops before right, and two
sides of equal length pair up before left ends. The zip program joins
[zip.lyr](../../../std/iter/zip.lyr) after the library and prints one
line per pull of the zip.

[region.lyr](region.lyr) runs on the
[pointer library](../../../std/ptr/README.md) after
[provenance/io.lyr](../provenance/io.lyr) instead. Two pools with
identities 1 and 2 place a block at the same address. A release of the
first block through the second pool is refused as `other_pool`, its own
pool releases it, a second release is refused as `dead_origin`, and the
second pool's block is still released by its pool. The pools' creators
name the identities, and nothing checks that they differ: with identity
1 for both, the release through the other pool is allowed and the
second pool's block is released instead. A provider must therefore get
a fresh identity from its creator.

[channel.lyr](channel.lyr) joins [sync/channel.lyr](../../../std/sync/channel.lyr)
after the traversal prefix. A channel of two slots first reports itself
empty, returns a third item as full, delivers items in order after a
receive makes room, and drops its one queued item when the receiver
closes. The next send returns its item with `receiver closed`, and a
receive reports the closure. A 12-byte region has no slots, so its first
send is full, and an 11-byte region holds no channel. A send that
ignores the closed flag queues the row's item instead.

Each row's expectation was derived by hand from the pull rules in the
[traversal README](../../../std/iter/README.md) before the first
run. Controls: a take that still polls its source when the budget is
spent prints one source pull and the overflow for the operations_zero
case; a count that stops at the first skip counts 1 of the filtered
items; a split that refuses an index equal to the length refuses the
row; a push that accepts one item past capacity traps after the second
line; a zip that drops the left item on a right skip ends the
operations_skip case without an emission.

## Not covered

operations_zero also asks to discharge retained obligations, and C0
cannot observe a source's release. operations_push asks for an owned x;
words are copied, so returning x unchanged is the observable part, and
the release of operations_short is the reported unmatched item. In the
full language exact-length evidence is static: operations_exact is a
type error and operations_filter a missing guarantee. Here
[exact.lyr](exact.lyr) computes the same evidence from the pipeline at run
time, before any pull, so it checks the rule's run-time part only.
operations_utf runs in the [std suite](../../../std/spec.lyr). The row's
"reject" for operations_region would be static in the full language;
here it is a refusal at run time. The channel is a single-threaded model of one
sender and one receiver, so it says nothing about threads, ordering or
progress. The key and manifest rows need APIs that std does not have
yet.
