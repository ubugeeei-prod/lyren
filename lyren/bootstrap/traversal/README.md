# Traversals

This package is `//std/traversal`. It implements the traversal part of the
[required operation contracts](../../.x/spec/19-services.md#required-operation-contracts)
for words. Each library uses those above it, and most of them the checked
operations of [operations.lyr](../../std/num/shifts/operations.lyr).

| Library | What it holds |
| --- | --- |
| [stages](stages.lyr) | The pipeline, the tests and transforms of its stages, and what a pull gives |
| [stateful](stateful.lyr) | The stages that keep state |
| [traversal](traversal.lyr) | The sources, the other stages, and the pull that every stage goes through |
| [sinks](sinks.lyr) | What consumes a traversal |
| [chars](chars.lyr) | The scalars of a text |
| [enumerate](enumerate.lyr), [peek](peek.lyr), [zip](zip.lyr) | Items with their index, a look at the next item, and pairs |
| [exact](exact.lyr), [hint](hint.lyr) | How many items are left |
| [reverse](reverse.lyr), [ends](ends.lyr), [rposition](rposition.lyr) | Pulls from the back |

```lyren
let env.core.num.(u32)
let env.s0.io.(write)

let main : u32 -> u32 :=
  | _ -> (
    let evens := filter (multiple_of 2) (span 2 7);
    match collect_as sum_sink (map squared evens) with
      | sunk total    -> write total
      | sink_failed _ -> write 63
  )
```

This program writes byte 56, the sum of 4, 16 and 36.

## Suites

Run `lyr test //bootstrap/traversal:spec` for an overview of the package, and one of the
others for the libraries that you change.

| Suite | What it checks |
| --- | --- |
| [spec](spec.lyr) | One or two examples of each operation |
| [pulls_spec](pulls_spec.lyr) | The word of a skip, an end and an overflow behind each stage, the widths of UTF-8, pairs, numbers and looks |
| [sinks_spec](sinks_spec.lyr) | What each consumer finds, and at which failure it stops |
| [rest_spec](rest_spec.lyr) | `exact`, `hint` and `reverse` of each stage, before and after a pull |
| [ends_spec](ends_spec.lyr) | `ends` and `rposition`, with pulls from both sides |

In December 2026 `lyr test --mutate` with all five noticed 621 of 691 changes to
the package. Most of the others make no difference that a caller can see, such as
a larger region for the state of a stage.

## Pulling

A `traversal` is an immutable pipeline and the cursor of its source.
`next` pulls once and returns a `step`: `done`, `skipped` with the
successor, `emitted` with an item and the successor, or `overflowed` with
the word whose transform left u32. A filter turns a rejected item into a
skip, so each pull does a bounded amount of work.

| Operation | Contract | Result |
| --- | --- | --- |
| `span low high` | iter.from of the words low up to but excluding high | empty when high does not exceed low |
| `each_word region` | iter.from over the whole words of region, first to last | empty below four bytes |
| `text_chars text` | text.chars in [chars.lyr](chars.lyr): the Unicode scalars of a `text_view`, first to last | one pull per scalar, the cursor a byte offset |
| `filter test t` | iter.filter, dropping items that fail test | lazy |
| `map change t` | iter.map; a result past u32 stops the traversal | lazy |
| `filter_map change t` | iter.filter_map: the transformed items, each one whose result passes u32 dropped as a skip | lazy |
| `counting tally t` | adds one to the word in tally on every pull | lazy |
| `take n t` | iter.take: at most n items; a spent budget ends without polling t | lazy |
| `chain other t` | iter.chain: every item of t, then every item of other | lazy |
| `skip n t` | iter.skip: every item of t after the first n, each dropped item a skip | lazy |
| `take_while test t`, `skip_while test t` | iter.take_while: items while they pass, ending at the first that fails; iter.skip_while: items from the first that fails on | lazy |
| `map_while change t` | iter.map_while: transformed items until a transform leaves u32, which ends the traversal | lazy |
| `scan step initial t` | iter.scan: the running result of a fold step after each item, ending when it leaves u32 | lazy |
| `step_by n t` | iter.step_by: the first item and every nth after it | `striding` with a traversal, or `zero_stride` for n = 0 |
| `cycle t` | iter.cycle: the items of t over and over from the cursor it has; an empty t stays empty | `cycling_over` with a traversal, or `not_cyclable` for a stage that keeps state |
| `fuse t` | iter.fuse in [stateful.lyr](stateful.lyr): t itself, since every traversal stays done once a pull found its end | the same traversal |
| `flat_map expansion t` | iter.flat_map: the words of each item's expansion in order, `up_to` for the words 0 up to the item, the book's `\| n -> iter.range 0 n`, `down_from` for the same words from the largest, or `repeated k` for the item k times | lazy |
| `count_items t` | iter.count, pulling every item | `tallied`, `count_failed` |
| `fold_left step initial t` | iter.fold with `minus_item` or `append_digit`, left to right | `sunk`, `sink_failed` |
| `find_item test t` | iter.find: the first item that passes, pulling nothing after it | `first_match`, `no_match`, `search_failed` |
| `find_map change t` | iter.find_map: the transform of the first item whose transform stays in u32, passing over the others and pulling nothing after it | the same |
| `any_item test t` | iter.any with the pulls of find_item | `confirmed`, `refuted`, `answer_failed` |
| `all_items test t` | iter.all: whether every item passes, stopping at the first that fails | `confirmed`, `refuted`, `answer_failed` |
| `last_item t`, `max_item t`, `min_item t` | iter.last, iter.max and iter.min, pulling every item | `some_item`, `no_item`, `item_failed` |
| `max_by_key key t`, `min_by_key key t` | iter.max_by_key and min_by_key: the item whose `word_map` key is largest, the last of equal keys, or smallest, the first of them; `distance_to c` keys by the absolute difference to c | the same |
| `nth_item n t`, `position_of test t` | iter.nth: the item after n others; iter.position: the index of the first item that passes; both stop there | the same |
| `compare_items other t`, `equal_items other t` | iter.cmp and iter.eq: the items of t against those of other in order, stopping at the first difference | `ordered` with `less`, `equal` or `greater`, or `compare_failed`; `confirmed`, `refuted`, `answer_failed` |
| `less_items other t`, `less_or_equal_items`, `greater_items`, `greater_or_equal_items`, `unequal_items` | iter.lt, le, gt, ge and ne, each from one comparison with its pulls; `compare_items` is also iter.partial_cmp, since words are totally ordered | `confirmed`, `refuted`, `answer_failed` |
| `is_sorted t`, `is_sorted_by_key key t` | iter.is_sorted: no item smaller than the one before it, stopping at the first that is; is_sorted_by_key: the same of the items' `word_map` keys | `confirmed`, `refuted`, `answer_failed` |
| `reduce_items step t` | iter.reduce: the fold of the items with `minus_item` or `append_digit` from the first item | `some_item`, `no_item` for an empty traversal, `item_failed` |
| `partition test t` | iter.partition: the items that pass and those that do not, in two regions that grow | `partitioned (matching, others)`, `partition_failed` |
| `unzip pairs` | iter.unzip of a zip in [zip.lyr](zip.lyr): the left and the right items in two regions that grow | `unzipped_into (lefts, rights)`, `unzip_failed` |
| `zip right left` | iter.zip in [zip.lyr](zip.lyr); `next_pair` pulls it | `pair_emitted` with both items, `pair_skipped`, `pair_done`, `pair_unmatched`, `pair_overflowed` |
| `exact_remaining t` | the exact-length evidence of t in [exact.lyr](exact.lyr), without pulling | `exactly n`, `not_exact` |
| `size_hint t`, `zip_hint z`, `enumerate_hint e`, `peeked_hint p` | iter.size_hint in [hint.lyr](hint.lyr): at least and at most how many items a traversal, a zip, an enumeration or a peekable has left, without pulling | `hint (lower, upper)` with `bounded n` or `unbounded` |
| `zip_exact right left` | iter.zip_exact: a zip whose sides certify the same count | `zipped_exactly (zip, n)`, `lengths_differ (left, right)`, `length_unknown` |
| `peekable_of t` | iter.peekable in [peek.lyr](peek.lyr): `peek` looks at the next item and holds it, `next_peeked` takes it, `next_if test` takes it only when it passes | a `peek_step` with the kind, the word and the peekable after it; next_if gives `skipped` for an item it leaves held |
| `enumerate t` | iter.enumerate in [enumerate.lyr](enumerate.lyr); `next_indexed` pulls it | `index_emitted` with the index and the item, `index_skipped`, `index_done`, `index_overflowed`, `index_exhausted` |
| `reverse t` | iter.reverse in [reverse.lyr](reverse.lyr): the remaining items, last first | `reversed` with a traversal, or `not_double_ended` |
| `double_ended t` | both ends of the remaining items in [ends.lyr](ends.lyr); `next_front` and `next_back` pull them | `ends_ready` with the `ends`, or `ends_refused`; a pull gives an `end_step` |
| `rfind_item test e`, `nth_back n e` | rfind and nth_back: from the back, the first item that passes, or the item after n others | `found_back` with the item and the ends left, `none_back`, `back_failed` |
| `rfold step initial e` | rfold: the fold of the items from the back, the last one first | `sunk`, `sink_failed` |
| `rposition_of test t` | iter.rposition in [rposition.lyr](rposition.lyr): the index, counted from the front, of the last item that passes, searched from the back | `searched` with an `item_result`, or `not_searchable` without a pull |
| `remaining e` | the items left between the ends as a traversal from the front | a traversal |
| `collect t` | iter.collect into a region that doubles when full | `collected`, `collect_failed` |
| `collect_in region t` | iter.collect_in the caller's region of size / 4 words | the same, `region_full` when it overflows |
| `collect_as sink t` | iter.collect_as with `sum_sink` or `product_sink` | `sunk`, `sink_failed` |
| `math_sum sink identity t` | math.sum: the sink's operation from the caller's identity, left to right | `sunk`, `sink_failed` |
| `fill_into slots t` | iter.fill_into the caller's size / 4 word slots | `filled` with the residual, `drained`, `fill_failed` |

Every stage but take, chain, skip, take_while, skip_while, map_while,
scan, step_by and flat_map is stateless, so the successor shares the
pipeline and only the cursor moves. A pull returns a product and stores
nothing; building a pipeline places its constructors in the arena once.
`take` also places a budget word there and spends one unit per emitted
item, not per pull, so a filtered skip costs nothing. `chain` places two
words: whether its input has ended and where `other` starts. The pull
that sees the input end pulls `other` from that start, so the shared
cursor moves over to `other` and nothing is emitted for the end. `skip`
places a budget word like take's and spends it on the items it drops,
each of which comes out as a skip, so a pull still does a bounded amount
of work. `take_while` and `skip_while` place one word that records the
first failure of their test: take_while drops that item and ends without
polling its input again, and skip_while emits it and every item after
it, whether they pass or not. map_while and scan record their end the
same way, scan keeps its running result in a second word, and step_by
its step and the items left to drop before the next emission; those
items come out as skips. `flat_map` places two words: how many words of
the current expansion are left and the item it expands. A pull with
words left emits the next of them without polling its input; otherwise
it pulls the input once and starts the expansion of the item it gets,
so an empty expansion comes out as a skip and a long one costs one
pull per word. `cycle` keeps no state: its constructor holds the cursor
its input started from, and the pull that sees the input end away from
that cursor pulls it again from there, so the end is never emitted. An
input that ends at its start is empty, and so is its cycle; a stage that
keeps state could not start again, so `cycle` refuses a traversal with
one, as `reverse` does. A consumer stops at
`done`, at a failure, or when it has what it needs, and never pulls
again. `fill_into` checks its capacity before each pull, so zero slots
pull nothing and full slots return the residual without polling it:
`filled` does not know whether the residual is empty, and `drained` saw
the end. A failure keeps the length of the initialized prefix. A word
is four bytes, least significant first.

`count_items` never trusts a known length: a span's count still runs
every pull, stage effect and failure, as 43-operations.md requires.
`last_item`, `max_item` and `min_item` pull every item for the same
reason, though a span knows its last word, while `nth_item`,
`position_of` and `all_items` stop at the item that decides them. A
filter's skip is not an item for nth and position. The state carries the
item kept so far, and the first item starts it, so a pull allocates
nothing. `max_by_key` and `min_by_key` pull every item too and also carry
the key of the word they keep: as in Rust, an equal key replaces it when
looking for the largest and does not when looking for the smallest, and a
key that leaves u32 fails at its item, since it cannot be compared.

`compare_items other t` pulls `t`, the pipeline input, and then `other`
in each round, as `zip` does, passing over skips on either side. The
first pair that differs decides, a traversal that ends first is less,
and nothing is pulled after the decision. Equal pairs recur in tail
position, so 100000 equal items run in constant depth. `equal_items` answers whether the
comparison is `equal`, and the relations whether it is one of the
orderings they accept, as Rust's lt is `partial_cmp == Some(Less)`, so
each pulls exactly what the comparison does. `is_sorted` keeps the
previous word in its state as `max_item` does, and `is_sorted_by_key`
is `is_sorted` of the map by key, which fails at an item whose key
leaves u32.
`fold_left` applies its step in emission order from the initial value;
both steps check their arithmetic and fail as `sink_overflow` at the
item they could not take. `math_sum` folds a sink's checked addition or
multiplication from the identity the caller gives, as math.sum asks,
and `collect_as` is `math_sum` from the sink's own 0 or 1. Nothing
checks that the given identity is one: from 10 the even squares of
[2, 7) sum to 66. Both keep emission order, so no reordering law is
needed.

`zip right left` pairs items of `left`, the pipeline input, with items
of `right`. A pull of the zip first pulls `left`, then `right` once. A
right skip keeps the left item for the next pull, which pulls only
`right`, so a pull never does more than one pull of each side. The zip
stops at the first end: `pair_done` when `left` ends, without polling
`right`, and `pair_unmatched` with the left item that `right` had no
partner for. Words need no release, so reporting that item is all that
releasing it means here. `unzip` fills the regions of sinks.lyr.

`exact_remaining t` reads the exact-length evidence of 43-operations.md from
the pipeline, without pulling it: how many items `t` emits before its end on
normal exhaustion. A span or listing knows what lies between its cursor and
its bound; a transform and a counter keep the count, since a skip or an
overflow does not change what normal exhaustion would emit; filter and
filter_map preserve only exact zero. The scalar source has no exact count
because its scalars are not counted in advance. take gives the smaller of
its budget and an exact input. A spent budget is exactly 0 whatever its
input. chain adds its input's rest to all of other, or after the switch
gives other's rest. skip takes the
items it must still drop from an exact input, down to 0; take_while and
skip_while are not exact until their test has failed, then take_while is
exactly 0 and skip_while its input's rest. map_while and scan are exact only
once they have ended, and step_by of an exact input counts the item after the
drop and every nth after it. flat_map adds the words left of the current
expansion to those still to come: `repeated k` makes k of each item of an
exact input, unless the total leaves u32, while `up_to` and `down_from` depend
on the items and are exact only once their input has none left. A cycle is
exactly 0 when its input is empty from its start and has no exact length
otherwise, since it never ends. `zip_exact right left` compares both counts
first and returns `lengths_differ` or `length_unknown` without pulling either
side, so a zip it returns never ends with `pair_unmatched` unless a transform
overflows.

`size_hint t` reads the bounds of Rust's size_hint from the same
pipeline, again without pulling it. A span or listing has its count as
both bounds, and the scalars of text at least a quarter of the bytes
left and at most all of them. A transform and a counter keep both
bounds and a filter or filter_map only the upper one. take caps both at
its budget, so the take of 7 of an endless cycle is 7..7, skip lowers
both, and chain adds those of its parts: a lower bound stops at
4294967295 and an upper bound past u32 becomes `unbounded`. step_by
maps both through its stride. take_while, map_while and scan keep only
the upper bound until they end and are 0..0 after; skip_while keeps it
until its test fails and then has its input's bounds. flat_map counts
the words left of the current expansion and, for `repeated k`, k for
each item to come, while `up_to` and `down_from` have no upper bound
until their input is spent. A cycle of an empty input is 0..0; any
other is unbounded, with 4294967295 as its lower bound when its input
has an item, as Rust gives usize::MAX. Wherever `exact_remaining`
gives exactly n, the bounds are n..n, which makes skip_while after its
failure tighter than Rust's.
A zip has as many pairs as the side with fewer items, the left item it
holds while the right side skips counted on the left, and an upper
bound on either side bounds it, as Rust takes the smaller of both
hints. An enumeration has its traversal's bounds, capped by the
indices it has left, and a peekable one more for a held item and none
after a held end.

`peekable_of t` wraps `t` with room for one held step. `peek` pulls the
next step that is not a skip and holds it, so a second peek pulls
nothing; `next_peeked` returns the held step, or pulls when none is
held; `next_if test` takes the next item only when it passes and
otherwise leaves it held, answering `skipped`. A peekable is a value like
a traversal, so peeking a state does not change it. A run-length
encoding takes each word with `next_peeked` and its repeats with
`next_if (equal_to word)`, which never pulls a word twice.

`enumerate t` numbers the items of `t` from zero. Its state is the
traversal and the index of its next item, so the index costs one word in
each state and nothing in the arena, and pulling an older state again
numbers its item as before. A pull pulls `t` once; a skip keeps the
index and only an emission takes one. The index is a word, so an
enumeration numbers at most 4294967295 items, indices 0 to 4294967294,
and the pull after that stops with `index_exhausted` without polling
`t`.

`text_chars text` reads the scalars of a view that
[text.lyr](../text/text.lyr) checked, so every leading byte starts a sequence
of one to four bytes that ends inside the view. Each pull decodes one
scalar from the byte offset in its cursor and moves the cursor past the
sequence, so it copies nothing and composes with every stage and
consumer: "héllo" has six bytes and `count_items` counts five scalars.
The source trusts the check and does not validate again. A view built by
hand around bytes that are not UTF-8 yields wrong scalars, though a
sequence that would pass the view's end ends the traversal instead of
reading on.

`reverse t` returns `reversed` with the items of `t` not yet pulled,
last first, or `not_double_ended`. A span or listing counts down from
its end to the cursor it had reached, and filters, transforms,
filter_maps and counters wrap the turned source again, so `reverse` of
a reversal gives the original order. The scalars of checked text count
down too: a pull steps back over at most three continuation bytes to
the leading byte before the cursor and decodes forward from it. The
stages that keep state count from the front, so a traversal with any of
them is not double-ended and reversing it is refused rather than
guessed, with four exceptions that follow Rust.

A take or a skip over an exact input is double-ended, as Rust's Take
and Skip are over an ExactSizeIterator. Under spans, listings,
transforms and counters each item is one step of the source's cursor,
so `settled` reads the budget the take has left and ends the source
that many steps after the cursor, and moves the cursor past the items a
skip must still drop. A take or a skip over a filter, a filter_map or
scalars is not settled, since its stretch of the source is not known.
`settled` goes through a step_by, keeping its state, and through a
chain, whose settled parts get a state of their own, so a take or a
skip under either is folded in too. Only reverse and double_ended
settle: Rust's Cycle restarts a clone whose Skip pulls the items it
drops again, so `cycle` refuses a take or a skip instead.

A chain of double-ended parts is double-ended, as Rust's Chain is.
Reversed, it is a new chain, built by `chain`, of the reversal of
`other` from where it starts and then that of the input from its
cursor; once the chain has switched, only `other` is left to reverse.
Its ends pull the input to its end and then other from where it starts
at the front, as `next` does, and other down to where it starts and
then the input from its end at the back, as Rust's Chain::next_back
moves on to its first part. The chain's state keeps a third word,
whether the back has left other, and `double_ended` gives each chain a
copy of its state, so the traversal it came from pulls as before, while
the ends of one `double_ended` share theirs. `remaining` gives the
chain of what is left, or the one part both ends have reached.

A step_by over an exact input is double-ended, as Rust's StepBy is.
Its last item is the last one aligned with the stride, so its reversal
is a step_by of the reversed input, with a state of its own, that first
drops the items after it. A back pull counts the items between the
ends from the front, as its front pulls have left the state, pulls the
last aligned one at once and passes over those after it, as StepBy
pulls nth_back.

A flat_map of a double-ended input is double-ended, as Rust's FlatMap
is when its input and every expansion are. Reversed, it is a flat_map
of the reversed input, with a state of its own, that expands each item
last first: `down_from` is `up_to` reversed, and a repetition reads the
same either way. The words left of the expansion a pull is in come
last, as Rust's FlatMap::next_back takes them from its front expansion
once the input is spent: a chain, built by `chain`, appends them last
first, as a span or the rest of the repetition over a spent input. A
take, a skip or a step_by of a flat_map has no exact length and stays
refused, and so does a flat_map of a stage without a back, such as
take_while.

Building a reversal places one constructor per stage in the arena,
settling a take or a skip as many again, a reversed chain, step_by or
flat_map its own state of two words, and the rest of an expansion a
chain of it; pulls allocate nothing. Collecting a reversal spends that
state, as any pull of a stage that keeps state does, so a reversal
reversed again after it was collected gives its items out of order.

`double_ended t` holds the pipeline of `t` with both ends of what it
has left: the cursor it reached and the bound of its source. A pull from
either end moves only that end and stops when the ends meet, so pulls can
alternate, as next_back of DoubleEndedIterator asks, and no item comes
out twice. A reversed source keeps its order: its front pulls count down.
Stages apply at both ends as they do for `next`, so a filter's rejection
or a filter_map's drop is a skip at the end that pulled it. The stages
that keep state are refused, as for `reverse`, but for three of its
exceptions: a take or a skip is settled into its source first, so its
ends are those of the stretch it leaves, and a chain and a step_by have
the ends above. A flat_map has none, since each end would need an
expansion of its own. A pull stores nothing. `rfind_item`,
`nth_back` and `rfold` are the provided members of DoubleEndedIterator
that pull from the back only: a search stops at its item and returns
the ends left without it, so pulls can go on at either end, and a
filter's skips are not items.
`ends` is not a traversal, so the other stages and consumers take
`remaining e`, which moves the source's bound to the back end and places
one constructor per stage in the arena, as `reverse` does.

`rposition_of test t` needs what Rust's rposition asks for, an exact
length and a back end: `exact_remaining` counts the items left and
`double_ended` gives their ends. Each back pull counts that number
down, by one for an emission and not at all for a skip, as an exact
length does. The search stops at the first item from the back that
passes, with the index `position_of` would give that item, and never
pulls the items before it. A take or a skip over an exact input is
searched in the stretch it leaves, a step_by over one by its aligned
back pulls, and a chain of exact parts from other back into the input.
A filter needs proof of an empty input to be exact. Without that proof,
or for a stage without ends such as a cycle, the search answers
`not_searchable` before any pull.

The [operations programs](../../.x/tests/operations/README.md) check
take, count, fold and zip against their rows, find and any against the
rule that both stop at the first success, chain against the rule
that it exhausts the pipeline input first, enumerate against its
numbering, text_chars against scalars of every width, reverse against
the order of what remains, flat_map against the order of each expansion,
filter_map and find_map against map and map_while over the same
transforms, cycle against where each round starts, rposition against
position over the same span, and size_hint against the items it
bounds.

## Limits

S0 has no type parameters and passes no functions, so items are words
and a filter, transform or expansion is a value of `word_test`
(`multiple_of`, `below`, `at_least`, `equal_to`), `word_map` or
`word_expansion` (`up_to`, `down_from`, `repeated`): a closure becomes
data, and the set of stages is fixed here. None is a dictionary: a
user-defined sink, fold step, source or expansion, such as the squares
below each item, needs a new constructor. The state of a stage that
keeps one, such as the budget of `take` or the expansion of `flat_map`,
is shared by every successor, so an older state pulled again sees it as
it is now. A zip and an enumeration yield pairs, which are not words, so
neither is a traversal and neither composes with the other stages or
consumers; only `unzip` consumes a zip.

These are run-time behaviors. None of the static guarantees of the
contract is checked: nothing stops a program from pulling the same state
twice, C0 checks neither `no_alloc` nor `no_heap`, effects are not
tracked, `reverse`, `double_ended` and `rposition_of` refuse a traversal
without ends or an exact length when called rather than by its type,
and slots start zeroed rather than uninitialized. A
`collect` that exhausts C0's arena traps instead of failing with oom,
and spans release nothing, so source release on early exit is not
observable. Every consumer recurs in tail position, so it runs in constant
depth, and [long.lyr](../../.x/tests/services/long.lyr) collects 20000.
