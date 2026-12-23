# Operation programs

These programs run rows of [operations.jsonl](../operations.jsonl)
through the [traversal library](../../../std/traversal/) and
[fixed storage](../../../std/storage.lr). Like the
[services programs](../services/README.md) each one is joined after
`arithmetic.lr`, the traversal library and
[services/io.lr](../services/io.lr). The storage programs also join
storage.lr and [storage_io.lr](storage_io.lr). The
[CLI suite](../../../build/tests/executable.lr) builds each as a
release product and requires status 0, an empty stderr and exactly the
`.out` file of the same name.

| Program | Row | Observed |
| --- | --- | --- |
| [take.lr](take.lr) | operations_zero, run-time part | `collected nothing`, 0 source pulls, over a source whose first pull overflows |
| [count.lr](count.lr) | operations_count | `counted 5`, all 6 pulls of a counted exact span |
| [fold.lr](fold.lr) | operations_fold | `sunk 5` for 10 − 3 − 2 |
| [sum.lr](sum.lr) | none: math.sum | `sunk 56` from 0 and `sunk 66` from 10 for the even squares of [2, 7) |
| [zip.lr](zip.lr) | operations_short | `emitted (1,97)`, then `right ended, released 2` after two pulls of each side |
| [zip.lr](zip.lr) | operations_skip | `skipped`, then `emitted (1,97)` with one left pull and two right pulls |
| [exact.lr](exact.lr) | operations_exact, run-time part | `refused, lengths 4 and 5, pulls 0 and 0` |
| [exact.lr](exact.lr) | operations_filter, run-time part | `not exact` for a filter over the span of 4, while a transform stays `exactly 4` |
| [push.lr](push.lr) | operations_push | `full, returned 9, region unchanged` at capacity 2 |
| [split.lr](split.lr) | operations_split | `10,20,30 \| nothing` for split_at 3 of three words |
| [deque.lr](deque.lr) | none: deque.pop_front | `pop_front: 2`, `3`, `4` after 4 joins the back of a full ring past its end |
| [ordered.lr](ordered.lr) | none: map.get, map.insert, set.contains | `insert 20:222: replaced 200` in a full map, `110 of 110 keys agree` with an independent table |
| [hashed.lr](hashed.lr) | none: map.get, map.insert with an explicit hash | `110 of 110 keys agree` under a golden-ratio hash and under hash 0 |
| [region.lr](region.lr) | operations_region, run-time part | `refused other_pool` for a release through a second pool of the same type |
| [channel.lr](channel.lr) | operations_channel | `send 4: failed, returned 4, receiver closed` |
| [find.lr](find.lr) | none: "Find and any stop at the first success" | `found 16, pulls: 5` over the squares of [0, 100) |
| [chain.lr](chain.lr) | none: "Chain exhausts the pipeline input first" | `collected 0,1,10,11, input pulls: 3, other pulls: 3` |
| [enumerate.lr](enumerate.lr) | none: iter.enumerate, `iter[(nat,A),E]` | `(0,4) skip (1,16) skip (2,36) done, pulls: 6` |
| [chars.lr](chars.lr) | none: text.chars | `6 bytes, 5 scalars` and `collected 104,233,108,108,111` for "héllo" |
| [reverse.lr](reverse.lr) | none: iter.reverse, `double_ended[A,E]` | `collected 6,5,4,3,2` for the span [2, 7), `collected 1,0` for take 2 of [0, 5), `collected 6,5,1,0` for [0, 2) chained to [5, 7), `not double-ended` for a take of a filter |
| [peek.lr](peek.lr) | none: iter.peekable, peek, next_if | `1x2 2x3 3x1, pulls: 7` for the runs of 1, 1, 2, 2, 2, 3 |
| [parts.lr](parts.lr) | none: iter.reduce, partition, unzip | `1234` for reduce of digits over [1, 5), `2,4,6,8 \| 1,3,5,7,9` for partition of [1, 10) |
| [scans.lr](scans.lr) | none: iter.map_while, scan, step_by | `collected 1,12,123,1234` for scan of digits over [1, 5), `0,2,4,6` for step_by 2 of [0, 7) |
| [flat.lr](flat.lr) | none: iter.flat_map | `collected 0,0,1,0,1,2, pulls: 4` for up_to over the rows [1, 4) |
| [partial.lr](partial.lr) | none: iter.filter_map, find_map | `collected 0,2147483648, pulls: 5` for a scale by 2^31 over [0, 4), `found 2147483648, pulls: 2` for find_map over 3, 1, 0 |
| [cycle.lr](cycle.lr) | none: iter.cycle | `collected 0,1,2,0,1,2,0, pulls: 9` for a take of 7 over the cycle of [0, 3) |
| [skips.lr](skips.lr) | none: iter.skip, take_while, skip_while | `collected 4,5,6, pulls: 6` for skip 2 of the span [2, 7) |
| [compare.lr](compare.lr) | none: iter.cmp, eq, ne, lt, le, gt, ge, is_sorted, is_sorted_by_key | `less, pulls: 4 and 4` for [1, 4) against [1, 5), `lt true, le true, gt false, ge false, ne true` for the same pair |
| [picks.lr](picks.lr) | none: iter.last, nth, position, all, max, min, max_by_key, min_by_key | `6, pulls: 6` for last and `4, pulls: 3` for nth 2 of the span [2, 7), `6` for the item of 6, 4, 7, 3 nearest to 5 |
| [ends.lr](ends.lr) | none: DoubleEndedIterator next_back, nth_back, rfold, rfind | `f2 b6 f3 b5 f4 b- f-` for alternate pulls of the span [2, 7), `sunk 321` for rfold |
| [rposition.lr](rposition.lr) | none: iter.rposition | `4, pulls: 1` for the last item of at least 5 in the span [2, 7), where position gives `3, pulls: 4` |
| [hint.lr](hint.lr) | none: iter.size_hint | `5..5, exactly 5, items 5` for the span [2, 7), `0..9, not exact, items 4` for the even words of [1, 10) |

find.lr, chain.lr, enumerate.lr, chars.lr, reverse.lr, skips.lr,
scans.lr, flat.lr, partial.lr, cycle.lr, peek.lr, parts.lr, compare.lr,
picks.lr, ends.lr, rposition.lr and hint.lr have no row of their own. find.lr
checks its rule with a counted stage outermost: a search over a long
span stops at its match, a match before an overflowing item never pulls
that item, a miss pulls to the end, and any answers true at the first
pull and false after draining a take of two. A find that keeps pulling
after a match reports `not found, pulls: 101` for the first case.

chain.lr counts each side separately under a take: a take of two never
pulls the other traversal, a take of three pulls it once in the pull
that sees the input end, an empty input or other switches at once, a
filtered input skips before switching, and an input that fails stops
the chain before the other is pulled. A chain that pulls the other
first collects 0 to 8 from the other and never pulls the input.

enumerate.lr joins [enumerate.lr](../../../std/traversal/enumerate.lr)
after the library and prints every pull of an enumeration, with a
counted stage under it. Skips keep the index, an empty span ends at its
first pull, an overflow stops at its word after numbering the item
before it, a take of two ends after two indices, and an older state
pulled twice numbers its item 1 both times. A state built at index
4294967294 numbers one item, then stops with `exhausted` and no further
source pull. An enumeration that counts skips numbers the squares 0, 2
and 4.

chars.lr joins [utf8.lr](../../../std/utf8.lr),
[text.lr](../../../std/text.lr),
[chars.lr](../../../std/traversal/chars.lr) and
[reverse.lr](../../../std/traversal/reverse.lr) after the library. Each line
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

reverse.lr joins [reverse.lr](../../../std/traversal/reverse.lr) after
the library and collects each reversal. The span [2, 7) gives 6 down to
2; its even squares give 36, 16, 4 in the six pulls of a counted stage
under the filter; a second reverse restores 2 to 6; a span pulled twice
from 0 gives 4, 3, 2; a listing of three words gives 30, 20, 10 and,
after two pulls, 30; an empty span gives nothing. Appending digits over
the reversed [1, 4) folds to 321, and a transform that overflows from
item 2 on fails at item 3, the first one reversed. A take or a skip of
an exact input reverses as the stretch of its source it leaves: take 2
of [0, 5) gives 1, 0, a filter over take 4 of [0, 9) gives 2, 1, 0, and
take 2 of a counted span pulls it three times for 1, 0. After a front
pull, take 3 of [0, 9) gives 2, 1 and skip 2 of [0, 6) gives 5 down to
2; skip 3 of [0, 5) gives 4, 3 and take 2 of skip 1 gives 2, 1; take 3
and skip 2 of the reversed [0, 5) give 2, 3, 4 and 0, 1, 2. A take of a
filter is `not double-ended`. [0, 2) chained to [5, 7) reverses to 6,
5, 1, 0, to 6, 5, 1 after a front pull and to 6 once it has switched;
over an empty input it gives 6, 5, reversed twice 0, 1, 5, 6, with a
take of [0, 9) as input 6, 5, 1, 0, with the evens of [0, 5) 6, 5, 4,
2, 0, and under a filter below 6 5, 1, 0. A take of a chain has no
exact length and is `not double-ended`. step_by 3 of [0, 10) reverses
to 9, 6, 3, 0 and step_by 4 to 8, 4, 0, the last item aligned with the
stride first; after a front pull step_by 3 gives 9, 6, 3, over [4, 4)
nothing, over take 5 of [0, 9) step 2 gives 4, 2, 0, over a reversal
0, 2, 4, and reversed twice 0, 2, 4, 6; a step_by of a filter is `not
double-ended`. A reversal that ignores the items already pulled
collects 6 down to 0 for the span. Controls: a reversed chain that
puts the input first changes five lines, one that reverses all of
other after the switch one, and one that does not settle its parts
one; a reversed step_by that drops nothing first, one that forgets the
items its state still had to drop, and one that does not settle its
input one each.

The `law` lines check iter.reverse over thirteen traversals built
afresh: the reversal collects the items `next` emits, last first, and a
reversal of a second reversal gives them back in order. That holds for
spans, a listing, filters, takes, skips, chains with filtered, taken
and skipped parts, a filter over a chain, and strides of 2, 3 and 4.
The second reversal is built afresh because collecting a reversal
spends the state of its chain or step_by, as any pull of a stage that
keeps state does, so reversing a reversal already collected gives the
items out of order. A reversed chain that puts the input first fails
the four chain laws, and a reversed step_by that drops nothing first
fails step_by 4.

skips.lr joins zip.lr, exact.lr, reverse.lr and ends.lr after the
library and collects each adapter with a counted stage under it, so the
pulls are those of its input. skip 2 of [2, 7) collects 4, 5, 6 after
six pulls, skip 0 everything and skip 9 nothing; over the even words of
[1, 10) skip 2 leaves 6 and 8, and an overflow inside the dropped prefix
still fails. take_while below 5 over [2, 9) collects 2, 3, 4 in four
pulls and drops 5; collecting the same traversal again pulls nothing,
since its stage has ended. take_while below 0 ends at its first pull,
and over the evens below 7 it stops at 8. skip_while below 5 collects 5
to 8, and over 1, 5, 2, 9 below 4 it keeps 2, which passes after the
first failure. Exact lengths: skip 2 of five is 3, skip 9 is 0, and one
pull that drops an item leaves 3; take_while is not exact until it ends
and then exactly 0; skip_while is not exact until its test fails and
then 2 for the rest of [2, 7). A skip of a span reverses and has ends,
while a skip of a filter, take_while and skip_while do neither.
Controls: a skip that never spends its budget collects nothing, a
take_while that emits the failing item collects 5 and 8 too, and a
skip_while that never records the failure drops 2. The `fused` lines
pull fifteen traversals, one of each stage and `fuse` of a span, to
their end and three times more, and every later pull finds the end
again, as Rust's fuse promises, so `fuse` returns its traversal. A
take_while that polls its input again after its end emits 2 of 1, 5,
2, 9 after the end and is not fused.

The peek program joins [peek.lr](../../../std/traversal/peek.lr) after
the library and counts pulls with a stage under the peekable. The runs of 1, 1, 2, 2, 2, 3 are 1x2 2x3 3x1 after
seven pulls, one per word and one for the end, so no held word is pulled
again; an empty span has no run, and 10000 zero words are one run of
10000 after 10001 pulls. Over [5, 9) a peek and a second peek give 5,
and two pulls give 5 and 6 after two source pulls. An empty span peeks
done twice and is done twice. Over the evens of [1, 7) a peek passes the
skip of 1 and gives 2. An overflow at 2 is peeked twice, taken, and then
the next pull overflows at 3. next_if below 3 over [1, 5) takes 1 and 2,
leaves 3 held as `kept`, and the next pull returns it after three source
pulls. Controls: a peek that does not hold its step changes seven lines,
and a next_if that takes failing items changes the two run lines.

parts.lr joins zip.lr after the library. reduce appends the digits of
[1, 5) as 1234 from the first item, subtracts 3 and 2 from 20 to 15,
gives none for an empty span and 7 for a single item, fails with a sink
overflow at 6 after 429496729, and with an item overflow at 2. partition
of [1, 10) by evenness gives 2, 4, 6, 8 and 1, 3, 5, 7, 9 after ten
pulls, everything on the second side when nothing passes, two empty
sides for an empty span, 10000 words on each side of [0, 20000), and an
item overflow at 2. unzip of [0, 3) with [10, 13) gives both sides, a
shorter right side ends both at two items, a right side with skips
pairs 0, 1, 2 with 0, 2, 4, an empty left gives nothing, 10000 pairs
fill both regions, and an overflow on the left fails. Controls: a reduce
that starts from 0 changes three lines, a partition that counts a
failing item on the passing side traps, and an unzip that stores the
left item on both sides changes three lines.

scans.lr joins the same files as skips.lr and counts the input's pulls
in the same way. map_while of a scale by 10^9 over [1, 6) collects 1 to
4 times 10^9 and ends at 5 after five pulls, where map fails with an
item overflow at 5; collecting it again pulls nothing. map_while of
squares over [65534, 65538) stops at 65536, whose square is 2^32, and
over the even words of [65530, 65540) at the same word after seven
pulls. scan appends the digits of [1, 5) as 1, 12, 123, 1234, subtracts
them from 10 as 9, 7, 4, 0, and from 5 ends after 4 and 2, when 2 - 3
leaves u32; over the evens of [1, 7) it gives 2, 24, 246, and from
429496729 it emits 4294967295 and then ends. step_by 2 of [0, 7) gives
0, 2, 4, 6, step_by 3 of [1, 11) gives 1, 4, 7, 10, step_by 1 everything,
step_by 5 of two items the first, and over the evens of [1, 13) step 2
gives 2, 6, 10; step_by 0 is refused as `zero stride`. Exact lengths:
map_while and scan only after their end (0); step_by 2 of seven items 4,
step_by 3 of ten 4, and 3 after the first pull; a filter loses it. A
step_by of a span reverses and has ends, as reverse.lr and ends.lr
check; a step_by of a filter, map_while and scan do neither. Controls:
a scan that keeps no running result changes six lines, a map_while that
fails instead of ending three, and a step_by that drops n items between
emissions five.

flat.lr joins the same files as skips.lr and counts the input's pulls
in the same way. up_to over the rows [1, 4), the book's
`iter.flat_map (| n -> iter.range 0 n) rows`, collects 0, 0, 1, 0, 1, 2
after four pulls. Over 3, 0, 2 the empty expansion of 0 is a skip
between 0, 1, 2 and 0, 1; an empty input ends at its first pull;
repeated 2 of [5, 8) doubles each item and repeated 0 collects nothing,
both after four pulls; over the evens of [1, 7) the skips are pulls
too, seven in all; and repeated 2 of an up_to over [1, 3) doubles
0, 0, 1 after four pulls of the inner flat_map. take 5 of up_to over
[1, 100000) stops inside the third expansion after three pulls, two
pulls of repeated 3 over [0, 4) leave 0 and three of each later item,
an item overflow at 2 passes with its word, and one expansion of 100000
words counts 100000. Exact lengths: repeated 3 of four items is 12, and
10 after two pulls; up_to is not exact while items are left, exactly 0
for an empty input and 2 after the only item, 3, has emitted 0; repeated
4294967295 of one item is exactly 4294967295 and of two not exact, and
after one pull repeated 2147483647 is 4294967293 for two items and not
exact for three, whose sum leaves u32. flat_map neither reverses nor
has ends. Controls: ending at an empty expansion instead of skipping it
changes two lines, exact lengths that ignore the words left of the
current expansion four, and an up_to that emits each expansion last
first five.

partial.lr joins the same files and counts the input's pulls in the
same way. A word_map stands for `u32 -> option u32` there: filter_map of
a scale by 2^31 over [0, 4) keeps 0 and 2147483648 and drops 2 and 3
after five pulls, where map fails at 2 and map_while ends at 2 after
three. The squares of [65534, 65538) keep 4294705156 and 4294836225;
adding 1 to 4294967294, 4294967295, 7 drops the middle item and keeps
4294967295 and 8; over the evens of [65530, 65540) the filter's skips
are pulls too, eleven in all; an overflow below fails at 2, since only
the stage's own transform drops; and an empty input ends at its first
pull. A take of 2 over the squares of [65535, 65540) keeps one item and
pulls to the end, since a dropped item does not spend its budget, and
65536 squares below 100000 fit. filter_map is not exact where map of the
same span is exactly 4, reverses to 2147483648, 0 in five pulls, and has
ends: f4294705156 b~ b~ b4294836225 f-. find_map of the scale by 2^31
over 3, 1, 0 passes over 3 and finds 2147483648 after two pulls, so 0 is
never pulled, and over [2, 6) it finds nothing after five. The squares
of 70000, 7, 8 give 49 after two pulls, adding 1 to 4294967295 twice and
then 5 gives 6 after three, and over the evens of [65533, 65536) a skip
passes before 4294705156. An overflow below fails the search at 2, the
100000 squares of [65536, 165536) that leave u32 find nothing in constant
depth, and an empty input finds nothing at its first pull. Controls: a
filter_map that ends at the first drop changes seven lines, one that
keeps the exact count one, and ends that refuse it one; a find_map that
returns the item instead of its transform changes four, and one that
stops at the first transform that leaves u32 six.

cycle.lr joins the same files as skips.lr and counts the pulls of the
input under the cycle. A take of 7 over the cycle of [0, 3) collects
0, 1, 2, 0, 1, 2, 0 after nine pulls, since each end at 3 is one pull
and starting again at 0 another within the same pull of the cycle. The
empty span [4, 4) ends at its first pull, and so does [0, 3) after
three pulls, whose cycle starts at its end; after one pull the cycle
starts again at 1 and collects 1, 2, 1, 2, 1. Over the evens of [1, 7)
the first pull of each round is the skip of 1, so 2, 4, 6, 2, 4 take
eleven pulls; a listing of 30, 10, 20 and the reversed [0, 3) repeat in
their own order; an overflow fails at 2. take and chain keep state, so
their cycles are refused. A cycle is not exact unless its input is
empty from its start, then exactly 0, and it neither reverses nor has
ends. A take of 100000 counts 100000 in constant depth. Controls: a
cycle that starts again at 0 instead of its own start changes three
lines, and one that starts an empty input again two.

compare.lr joins reverse.lr after the library and counts the pulls of
each side under its own counted stage. [1, 4) equals itself after four
pulls of each, is less than [1, 5), whose fourth pull emits 4, and
greater than [1, 3) after three pulls each. 1, 5, 2 against 1, 4, 9 is
greater after two pulls of each, and the reverse is less. Two empty
traversals are equal and an empty one is less than [0, 1). The even
words of [1, 7) equal the doubled words of [1, 4) after seven and four
pulls, since skips are passed over. An overflow on the first side fails
before the other is pulled, and one on the other side after one pull of
each. eq answers true and false, and true for two spans of 100000 words.
is_sorted is true for [2, 7) and for 3, 3, 4, false for 1, 5, 2 at its
third pull and for the reversed [2, 7) at its second, true for an empty
span, and fails at an overflow. lt, le, gt, ge and ne answer from one
comparison: [1, 4) against itself and two empty spans are le, ge and
not ne, against [1, 5) lt, le and ne, against [1, 3) gt, ge and ne, and
an overflow fails all five. lt of 1, 5, 2 against 1, 4, 9 is false
after two pulls of each and of [1, 4) against [1, 5) true after four,
the pulls of cmp. is_sorted_by_key is true for the distances of [2, 7)
to 0, false for those to 5 at the second pull, true for the equal keys
of a scale by 0, false for the squares of 3, 2, 4, and fails at 65536,
whose square leaves u32, after three pulls of [65534, 65538). Controls:
answering equal when the first side ends changes three lines, an
is_sorted that refuses equal neighbors fails 3, 3, 4, a comparison that
recurs through a second function traps on the 100000 words, an lt that
accepts greater and an ne that answers eq change four lines each, an
is_sorted_by_key that ignores its key three, and an eq that accepts
less and an le that accepts only equal one each.

picks.lr joins reverse.lr after the library and counts every pull of
each consumer with a counted stage outermost. Over [2, 7), last and max
give 6 and min 2 after all six pulls, nth 2 gives 4 after three, the
position of the first item of at least 5 is 3 after four, all below 10
is true after six and all below 4 false after three. An empty span
gives none, or true for all, after its one pull. Over the even words of
[1, 10) last is 8 after ten pulls, nth 2 is 6 and the position of 8 is
3, since a skip is not an item. Nothing of at least 9 has a position,
and nth 5 of five items is none. A listing of 30, 10, 40, 20 has max 40
and min 10, and a reversed span still has min 2. An overflow at item 2
stops max, last and all after three pulls, while nth 1 returns
2147483648 before reaching it. The max of the 200000 words of
[0, 200000), without a counted stage, is 199999. Keyed by
`distance_to 5`, min_by_key over [2, 7) gives the nearest item, 5, and
max_by_key the farthest, 2, after six pulls each. The distances of 6, 4, 7, 3 are
1, 1, 2, 2, so the nearest is 6, the first of its key, and the farthest
3, the last of its key, where max and min give 7 and 3; with every key 0
under a scale by 0, max_by_key gives the last item 6 and min_by_key the
first, 2. An empty span gives none, the farthest even word of [1, 10)
is 8 after ten pulls, the farthest of 0 to 3 from 4294967295 is 0, at a
key that just fits, a squared key fails at 65536 after two pulls, an
overflow below fails at 2, and the item of [0, 200000) nearest to 150000
is 150000. Controls: nth counting skips gives none for the evens, all
stopping at the first passing item answers true for both spans and the
overflow, last keeping the first item gives 2, a max that allocates 8
bytes a pull traps before its last line, a max_by_key keeping the first
of equal keys changes three lines, and a min_by_key keeping the last of
them two.

ends.lr joins the text library of chars.lr and then
[ends.lr](../../../std/traversal/ends.lr), and prints every pull with its
end: `f` or `b`, then the item, `~` for a skip, `!` and the word for an
overflow, or `-` for done. Pulls from both ends of [2, 7) meet at 4 and
then both ends are done, and back pulls alone give 6 down to 2. The even
squares of [2, 9) take nine pulls of a counted stage under the filter,
three of them skips at either end. A listing gives 30 and 20 from the
back and 10 from the front; a reversed span starts its front at 6; a
span pulled once starts its front at 3; [4, 4) and [7, 3) are done at
once. The scalars of "héllo" come out o, l from the back, h, l, é
alternately, and the reversed scalars start their front at o.
"kayak", "héh" and a smile, x, smile compare equal from both ends, "hée"
and "ab" do not, and the empty text does. take 2 of [0, 5) has the ends
of [0, 2), f0 b1 f- b-, skip 3 of [0, 6) those of [3, 6), and a filter
over take 4 of [0, 9) skips 3 at the back; a take of a filter is
refused. step_by 3 of [0, 10) gives f0 b9 b6, then drops 1 and 2 at the
front before f3, so the back is done at 6 while the front still drops
4 and 5; step_by 4 from the back alone gives 8, 4, 0, step_by 2 of take
5 of [0, 9) b4 f0 b2, and step_by 2 of the reversed [0, 6) 1, 3, 5 from
the back; a step_by of a filter is refused. [0, 3) chained to [5, 7)
alternates f0 b6 f1 b5 f2 and is then done at both ends, gives 6, 5, 2,
1, 0 from the back and 0, 1, 2, 5, 6 from the front, f5 b6 over an
empty input, b1 b0 over an empty other, and after a front pull 6, 5, 2,
1 from the back; with the evens of [0, 5) as input it gives f0 b6 f~ b5
f2, under a filter below 6 b~ b5 b2 f0, and a chain of a take of a
filter is refused. Its ends leave 1, 2, 5 after f0 b6, 0, 1 after b6 b5
b2 and 6 after f0 f1 f2 f5. rfind below 3 crosses into the input for 2
and leaves f0 b1, nth_back 3 finds 1 and leaves f0, and rfold appends
the digits of [1, 3) chained to [5, 7) as 6521. A take or a skip in a
part is settled into it: take 2 of [0, 9) chained to [5, 7) gives f0 b6
f1 b5, and [0, 3) chained to skip 1 of [5, 8) gives 7, 6, 2, 1, 0 from
the back; a settled that leaves chains unchanged refuses both. The
`orders` lines pull ten traversals built afresh in four orders, fb,
ffb, fbb and from the back alone, and check that the items from the
front, then those from the back last first, are the items `next`
emits, each once: spans, filters, takes, skips, step_by over a span and
a take, and chains with filtered, taken and skipped parts all give 4 of
4. Back pulls of a step_by that ignore the stride give 0 of 4 for both
step_by lines, and a chain whose back never leaves other 1 to 3 of 4
for every chain. An
overflow at either end reports its word and the ends still meet. From
the back, rfind of an even word in [1, 10) finds
8 and leaves [1, 8); no word reaches 20; an overflow fails the search.
nth_back 2 of [2, 7) is 4 and leaves [2, 4), nth_back 2 of the even
words of [1, 10) is also 4 because skips are not items, and nth_back 5
finds nothing. rfold appends the digits of [1, 4) as 321, subtracts them
from 10 to 4, and fails at 3 from 2. remaining gives 3, 4, 5 after a
pull at each end of [2, 7), 5 down to 2 for a reversed span after its
front pull, and 233, 108, 108 for "héllo" without its o and h. 200000
alternating pulls over [0, 200000) emit every
item once and end at 100000; they allocate nothing, since a pull that
allocates 8 bytes traps on the way. Controls: a back pull that does not
move the back changes 25 of the 33 lines, a span whose back pull keeps
its bound changes 18, and nth_back counting skips, rfind returning the
ends before its item, and remaining keeping the source's bound each
change one line; a step_by whose back pulls ignore the stride changes
three, and one whose back ignores the items still to drop, one that
counts a reversed source the wrong way, one whose front pulls are not
strided and one that does not settle a take under it one each; a
chain whose back never leaves other changes six, one whose front never
switches three, and one whose front ignores a back already in the
input one.

rposition.lr joins the files of skips.lr and then
[rposition.lr](../../../std/traversal/rposition.lr), and counts every
pull with a counted stage outermost. Over [2, 7) the last item of at
least 5 is 6, at index 4 after one back pull, where position finds 5 at
index 3 after four. The last item below 3 is 2, at index 0 after five
pulls, and nothing reaches 9 after six, the last one done. After one
front pull the items left are 3 to 6, so 4 is at index 1 after three
pulls. Over 30, 10, 25 the last multiple of 10 is 10, at index 1 after
two pulls; the last item below 4 of the reversed [0, 6) is 0, at index
5 after one; an overflow at the back fails at 3 in the first pull; the
last item of at least 5 of take 4 of [2, 9) is 5, at index 3 after one,
and the last below 4 of skip 2 of [0, 8) is 3, at index 1 after five;
and [4, 4) has none after one. The last item below 5 of step_by 3 of
[0, 10), 3, is at index 1 after three back pulls, and the last below 3
of [0, 3) chained to [5, 7), 2, at index 2 after three, the third back
pull crossing into the input. A filter, a take of a filter, the
endless cycle of [0, 3) and a chain of a filter are not exact, so none
of them is searchable, and nothing is pulled to decide. The 200000
back pulls of [0, 200000) find 0 in constant depth. Controls: an index
not shifted by one changes ten lines, one not counted down seven, a
search from the front ten, and a miss that answers the index two.

hint.lr joins the text library of chars.lr, then zip.lr, exact.lr,
peek.lr, enumerate.lr and [hint.lr](../../../std/traversal/hint.lr).
Each line prints the hint, the exact count of exact.lr and the items
that pulling the traversal to its end counts, which lie between the
bounds. Spans, a listing and a reversed span have their count as both
bounds, also after two pulls.
The five scalars of "hello" with U+00E9 have 2..6 for six bytes, 2..5
after a pull and 2..6 reversed, and an empty text 0..0, though scalars
are never exact. A filter, filter_map, map_while and scan keep only
the upper bound. take 3, 20 and 0 of [0, 10) give 3..3, 10..10 and
0..0, and take 3 of a filter 0..3; skip 3 and 20 of [0, 10) give 7..7
and 0..0, and skip 2 of a filter 0..7; skip and take compose either
way to 2..2. A chain adds its parts, a filtered part only its upper
bound, and after the switch it has the rest of the other alone.
take_while and skip_while over [2, 9) have 0..7; take_while is 0..0
once it has ended, and skip_while has its input's 3..3 once its test
has failed. step_by 2 of [0, 7) has 4..4, of [0, 8) 3..3 after a pull,
step_by 3 of a filter 0..4, and step 0 is refused. flat_map of
repeated 2 has 6..6, 5..5 after a pull, up_to over [1, 4) 0..none, and
up_to 2..2 when only its last expansion is left. The cycle of [0, 3)
has 4294967295..none and its take of 7 has 7..7, the cycle of a filter
0..none, and that of [4, 4) 0..0. A repetition of 4294967295 words for
each item and a chain past u32 keep 4294967295 as the lower bound and
have no upper one. The zip of [0, 3) and [5, 10) has 3..3, of a filter
and [0, 3) 0..3, of [0, 4) and a cycle 4..4, and of a cycle and [0, 3)
3..3; after a pull that holds 7 while the right side skips, the zip of
[7, 9) with the filter of [0, 5) at least 2 has 0..2 for its two pairs.
An enumeration of [2, 7) has 5..5 and one at index 4294967293 of
[0, 10) 2..2 for the two indices it has left. A peekable of [2, 7) has
5..5 before and after a peek, of [4, 4) 0..0 after it peeked the end,
and of the even words of [1, 6) 1..4 after peeking 2. Controls: a
filter that keeps the lower bound changes 11 lines, scalars of one
byte each three, a cycle with a lower bound of 0 two, a peekable that
forgets its held item two, and a take that leaves an unbounded input
unbounded, a chain that restarts the other after the switch, a
skip_while that keeps only the upper bound after its failure, a
step_by that ignores the items it drops, a flat_map that forgets the
words left, a lower bound that wraps, a zip that forgets its held
item, one that leaves an unbounded left side unbounded and an
enumeration without its index cap one each.

The `bounds` lines walk a traversal built afresh to its end and check
before every pull that the hint bounds the items still to come, the
count of a first pass less those emitted since. The bounds hold at
every pull of a filter, a take and a skip of one, a chain with a
filtered input, take_while and skip_while across their decisive pull,
scan, flat_map with up_to and with repeated over a filter, map_while
and filter_map. An up_to that claims its words left as an upper bound
before its input is spent, and a skip_while that keeps its input's
lower bound before its test fails, break at pull 1.

deque.lr joins [deque.lr](../../../std/deque.lr) after the library and
has no row either. In a ring of three slots, items pushed at the back
leave the front in order, a fourth push returns its item, and after one
pop the next push wraps to the first slot. Pushes at the front move the
front back past slot zero, and pops at either end take the right items
until both report empty. An 8-byte region has no slots, so both pushes
return their items, and a 7-byte region holds no deque. A pop_front that
does not move the front prints `pop_front: 1` three times.

ordered.lr joins [ordered.lr](../../../std/ordered.lr) after the library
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

hashed.lr joins [ordered.lr](../../../std/ordered.lr) and
[hashed.lr](../../../std/hashed.lr) after the library. Three slots under
the multiplier 2654435769 take keys 30, 10 and 20, return key 40 with
its value, replace the value of 20 in the full map, and miss 25 after
one pass over the slots. Under the multiplier 0 every key shares slot 0,
and 5, 6 and 7 are still found while 8 misses. A 15-byte region holds no
slot. The differential fills 64 slots with the 60 keys and 30
replacements of ordered.lr's differential and agrees on all 110 probed
keys with the same kind of independent table, under both hashes. A probe
that never leaves the home slot refuses keys 10 and 20 of the first map
and agrees on 89 and 51 of the 110 keys.

exact.lr joins [zip.lr](../../../std/traversal/zip.lr) and
[exact.lr](../../../std/traversal/exact.lr) after the library. Its zips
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

sum.lr has no row either. Besides the even squares from 0 and from 10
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
[zip.lr](../../../std/traversal/zip.lr) after the library and prints one
line per pull of the zip.

[region.lr](region.lr) runs on the
[pointer library](../../../std/ptr/README.md) after
[provenance/io.lr](../provenance/io.lr) instead. Two pools with
identities 1 and 2 place a block at the same address. A release of the
first block through the second pool is refused as `other_pool`, its own
pool releases it, a second release is refused as `dead_origin`, and the
second pool's block is still released by its pool. The pools' creators
name the identities, and nothing checks that they differ: with identity
1 for both, the release through the other pool is allowed and the
second pool's block is released instead. A provider must therefore get
a fresh identity from its creator.

[channel.lr](channel.lr) joins [sync/channel.lr](../../../std/sync/channel.lr)
after the traversal prefix. A channel of two slots first reports itself
empty, returns a third item as full, delivers items in order after a
receive makes room, and drops its one queued item when the receiver
closes. The next send returns its item with `receiver closed`, and a
receive reports the closure. A 12-byte region has no slots, so its first
send is full, and an 11-byte region holds no channel. A send that
ignores the closed flag queues the row's item instead.

Each row's expectation was derived by hand from the pull rules in the
[traversal README](../../../std/traversal/README.md) before the first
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
[exact.lr](exact.lr) computes the same evidence from the pipeline at run
time, before any pull, so it checks the rule's run-time part only.
operations_utf runs in the [std suite](../../../std/spec.lr). The row's
"reject" for operations_region would be static in the full language;
here it is a refusal at run time. The channel is a single-threaded model of one
sender and one receiver, so it says nothing about threads, ordering or
progress. The key and manifest rows need APIs that std does not have
yet.
