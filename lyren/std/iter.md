# Fold and slice consumers

Pass the left fold of the source as an ordinary function. A new collection can
reuse these consumers as soon as it supplies that fold. No intermediate list
is needed.

```text
let env.std.iter.(filtering, mapping)
let env.std.list.(cons, fold, nil)

let keep : ref u32 -> bool := | x -> x + 0 < 5
let twice : u32 -> u32 := | x -> 2 * x
let append : u32 -> u32 -> u32 := | acc x -> 10 * acc + x

let main :=
  | () ->
    cons (u32 1, cons (u32 8, cons (u32 2, nil)))
      |> fold (filtering keep (mapping twice append)) 0
```

The outer step sees each input first. Only 1 and 2 reach twice. The accumulator
visits 0, 2 and 24. The [executable example](../../tests/stdlib/iter/steps.lyr)
logs each call to twice. A rejected item skips the inner step. Traversal continues.

Use `items |> reduce_with fold join` when no initial value makes sense.
For 10, 3 and 2 with subtraction the result is `some 5`. The empty case
returns `none`. A single item goes straight into `some`.

With a key order, `min_by fold order` keeps the earliest minimum and
`max_by fold order` the latest maximum. The [tie test](../../tests/stdlib/iter/ties.lyr)
distinguishes records by serial number. For a pair, `ordered order x y` keeps
both values. `equivalent order x y` compares their keys.

The [laws](../.x/spec/46-library-laws.md#fold-consumers) specify when a
consumer can use [monoids](algebra.md). These consumers take an explicit fold.

## Collecting into a vec

Use `collect part` for the current allocation provider or
`collect_in room part` for an explicit provider. A slice has an exact
length, so one `vec.append` reserves the whole buffer before copying.
An empty slice requests nothing. Items must be copyable. The
[slice example](../../tests/stdlib/vecs/storage/collected.lyr) collects
three items with just three slots and retries after a refused request.

For an explicit left fold, use `items |> collect_with fold` or
`items |> collect_with_in room fold`. The fold owns traversal and supplies
each item by value. The accumulator grows on demand. For example,
[three items](../../tests/stdlib/vecs/storage/folded.lyr) require seven
arena slots across buffers of one, two and four slots. A refused insertion
raises `fail oom` in the step, so the fold unwinds before the next item.
The private vec and any uninserted item are dropped on failure.

## Pulling one step at a time

Use [env.std.iter.pull](iter/pull.lyr) when the consumer decides how far to
read. Supply the initial state and one function `advance : s -> step s a / e`.
A call to `next` consumes the source and gives one of three answers.

| Answer | What the caller owns | What `collect` does |
| --- | --- | --- |
| `done` | No more work | Return the prefix |
| `skip later` | A successor to advance or drop | Keep length and capacity |
| `emit (x, later)` | One item and the successor | Insert before the next pull |

The [pipeline test](../../tests/stdlib/iter/pull.lyr) builds this source
before it writes `start`. Only `collect` begins reading.

```text
let env.std.iter.pull.(step, done, skip, emit, from, filter, map, take, collect)

let first_two : u32 -> vec u8 / log, alloc, fail oom, diverge :=
  | start -> (
    let items := start |> from countdown |> filter small |> map double |> take 2;
    log "start";
    items |> collect
  )
```

With `first_two 5` the countdown emits 5 and 4, skips 3 and emits 2.
The predicate rejects 5. Only 4 and 2 reach `double`. The vec holds 8 and 4
in that order. This call never reads 1. A `take 0` asks for nothing, even
from a source that would skip.
The [other consumers](../../tests/stdlib/iter/terminals.lyr) use the same
steps. `fold initial join` visits emissions from left to right. `find test`
returns the first matched item and `any test` reports whether one matched.
Both stop on that match.

`collect` takes the current provider and `collect_in room` selects one.
[Both](../../tests/stdlib/iter/refused.lyr) grow only on an emission that
needs space. A failure of the source propagates. A refused push raises
`fail oom` before another pull. The [owned example](../../tests/stdlib/iter/cleanup.lyr)
starts from a boxed handle 9. On refusal of the second push,
[cleanup](../.x/spec/43-operations.md#sinks-and-costs)
releases the returned box 2, the handle 9 and then the stored box 3 and the
buffer. Keeping the builder outside the step gives this order.

The pair `(state, advance)` carries the effects of a pull.
The sink must [admit those effects](../../tests/stdlib/iter/silent.lyr).
It also admits `diverge` since skips can continue forever. A source with
owned state [moves once](../../tests/stdlib/iter/twice.lyr).
The [checker](../elaborate/declarations.md) does not yet support generic
overload sets, so import these sinks from `env.std.iter.pull` and the slice
sinks from `env.std.iter`.
The [full protocol](../.x/spec/43-operations.md#one-traversal-protocol)
also describes automatic traversal selection, lending and exact extents.
Those remain outside this module.

## Selecting items

A callback returning `option b` can [select and convert](../../tests/stdlib/iter/selected.lyr)
in one step. Both `filter_map` and `map_while` emit the value inside
`some`. On `none`, `filter_map` returns a skip while `map_while` stops.
Use `find_map` for just the first successful conversion.

The [prefix example](../../tests/stdlib/iter/prefixes.lyr) emits 4, 2 and
1 with a skip after 4. The predicate rejects 2. With `take_while` the
result is 4 and the source never reads 1. With `skip_while` the result
is 2 then 1, and the predicate never sees 1. Neither predicate runs on a skip.

## Skipping and observing emissions

`skip_n n` discards the first n items. `step_by n` keeps the first
item and then one every n items. Both count emissions, so an upstream skip
leaves the counter alone. Each request pulls at most once. The
[edge cases](../../tests/stdlib/iter/stride_edges.lyr) include a stride of
4294967295. A stride of zero raises `fail bounds` before any pull.

In the [stride example](../../tests/stdlib/iter/strides.lyr), the source
emits 7 and 6, skips once and then emits 4, 3, 2 and 1 on demand.

```text
source |> skip_n 1 |> step_by 2 |> inspect visit |> take 2
```

The first item past 7 is 6. The next selected item is 3. The visitor
borrows each of these once, and the consumer receives the original items.
It never asks for 2. A [visitor failure](../../tests/stdlib/iter/owned_steps.lyr)
stops the pull. Its [effects](../../tests/stdlib/iter/inspect_effect.lyr)
belong to the consumer.

## Splitting text into fields

Use [`split`](iter/fields.lyr) to read one field at a time. The next
stage decides how to interpret each field. Use a character for a single
scalar or text for a sequence, as in `split "::"`.

```text
let env.std.(iter.fields.(split), iter.pull.(map, collect), num.u32.(parse))

let numbers := "2,,40,7" |> split ',' |> map parse |> collect
```

Each field gives one parse result. The empty field gives `err unfinished`
and keeps its place in the vec.
In `",a,,b,"`, the first, middle and last fields are empty. An empty
delimiter leaves the input whole. To stop early, use `take` before
`collect`. The source only looks for a delimiter when pulled.

## Summing a pull source

Import [`sum`](iter/sum_ops.lyr) to add values as they arrive.
The item type selects checked addition for any fixed-width integer.
For the [range from 2 up to 7](../.x/spec/19-services.md#traversal-and-transfer),
this gives `4 + 16 + 36 = 56`.

```text
let env.std.(iter.pull.(filter, map), iter.sum_ops.(sum))

let total := items |> filter even |> map square |> sum
```

In [squares.lyr](../../tests/stdlib/iter/squares.lyr), the range emits
`u32` items. A second source emits a single `u8`. Both use `map square`.
The item type selects the clause, and the byte clause widens its input
before squaring it. Both clauses return `u32`, so both sums use that width.

The [checked sum](../.x/spec/46-library-laws.md#pull-operations)
returns zero for an empty source. Admit `fail overflow` alongside the pull
effects and `diverge`, or handle overflow with `with attempt`. The first
addition outside the item type’s range stops the traversal without another
pull. The error is `too_large` above the maximum and `too_small` below
the signed minimum.
The [unchecked example](../../tests/stdlib/iter/unchecked_sum.lyr) declares
only `diverge`. Checking it gives N30 at the signature of `total`, even
though the particular call in `main` sums only the numbers 1 through 10.

## Consuming a pull source

Use these [consumers](../../tests/stdlib/iter/consumers.lyr) when no vec is needed.

| Call | Result | On [empty input](../../tests/stdlib/iter/empty_pull.lyr) |
| --- | --- | --- |
| `nth n` | Item at index n, counting emissions from zero | `none` |
| `last` | Final emission | `none` |
| `find_map f` | First `some` from f | `none` |
| `all test` | Stop at the first false answer | `true` |
| `reduce join` | Left fold starting with the first emission | `none` |
| `min_by order` | First minimum | `none` |
| `max_by order` | Last maximum | `none` |
| `is_sorted_by order` | Stop at the first descending pair | `true` |
| `for_each visit` | Pass each item by value to visit | `()` |

Pass a pure [order](cmp.lyr) to both extrema. The
[rank example](../../tests/stdlib/iter/ranked.lyr) distinguishes tied
keys by serial number. `is_sorted_by` also accepts an effectful order.
It compares the previous emission with the current one across any skips,
so a single item needs no comparison.

The [pull laws](../.x/spec/46-library-laws.md#pull-operations) apply to
[owned inputs](../../tests/stdlib/iter/consume_owned.lyr) too. Each discarded
item [drops before the next pull](../../tests/compiler/placement/values/library_pull.out).
The sink must admit [callback effects](../../tests/stdlib/iter/pick_effect.lyr)
and consumes the source [even on early exit](../../tests/stdlib/iter/nth_twice.lyr).

The [boxed example](../../tests/compiler/placement/values/library_pull.lyr)
chains `skip_n 1 |> step_by 2 |> inspect see |> min_by rank` in one
expression. The visitor sees 4 and 1. The native
[generator](../generate/parts.md) lets `min_by` read the wide result
of `inspect` directly without pulling ahead.

## Combining two sources

For [`left |> zip right`](../../tests/stdlib/iter/zipped.lyr) the two
sources can have different states, items and effects. Each step asks
each side at most once.

- A left skip leaves the right side untouched. A left emission starts
  a pair. If the right skips, the next step asks only the right again.
- A right emission completes the pair in left-to-right order. Either
  end stops traversal. A right end or failure drops the
  [unmatched item](../../tests/stdlib/iter/unmatched.lyr).
- [`left |> chain right`](../../tests/stdlib/iter/chained.lyr) takes two
  sources of the same item type. A left skip stays on the left. The step
  that observes the left end asks the right for its first step. Only the
  right remains after that.

Both stages wait for a pull. The consumer must admit
[effects from either side](../../tests/stdlib/iter/chain_effect.lyr).

## Filling the free slots

`source |> fill_into xs` takes ownership of a growable vec and returns
`(out, added, rest)`. It appends after the existing items. The difference
in lengths gives `added`. A skip consumes no slot.

| Stop | Remainder |
| --- | --- |
| No free slot, even at entry | `some source` at the next unobserved step |
| Observed `done` | `none` |

Even an exact fit leaves the end unobserved. Make room in the returned
vec before filling it again, or [fold the rest](../../tests/stdlib/iter/resumed.lyr).
Use the returned source if the [original moved](../../tests/stdlib/iter/fill_twice.lyr).
A [source failure](../../tests/stdlib/iter/fill_failed.lyr) propagates
and drops the owned vec with its initialized items.

The [three-slot example](../../tests/stdlib/iter/filled.lyr) starts with 9,
appends 4 and 2 and stops before reading 1. After two pops it appends 1 and
observes the end. The capacity test precedes each pull and the source has
no access to the vec. The generic `vec.push` still contributes `alloc` to
the type, even though the free slot rules out a growth request.

The [paired remainder](../../tests/stdlib/iter/paired_rest.lyr) fills
one slot from the left source, then zips the rest of the chain with a
countdown from 3. Folding the pairs `(2, 3)` and `(1, 2)` as
`100 * acc + 10 * a + b` gives 2312 in the evaluator and in native code.
The native generator can [split a final match](../generate/parts.md)
before opening the next state.

A [bounded prefix](../../tests/stdlib/iter/limited_pull.lyr) skips 6,
stores 5 and resumes with `filter_map` and `last`, which give `some 20`.
With [`filter_map` before the fill](../../tests/stdlib/iter/nested_fill.lyr)
the same slot holds 50. The rest still ends with 20. A
[mapped source](../../tests/stdlib/iter/mapped_fill.lyr) stores 12
and leaves 10, 6 and 4 for a fold.

The caller can also [match the first step](../../tests/stdlib/iter/skip_fill.lyr)
before filling. Only that first `next` reads 6. The `skip` arm starts
the fill at 5 and the resumed source at 4.
