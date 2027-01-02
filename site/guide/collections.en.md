# Lists and iterators

Choose a list operation by what must survive the traversal. Lyren can lend each item, move it into a new list or feed it directly to a calculation. The iterator module lets you change that calculation while the source controls traversal.

## list, nil, cons and build {#construct}

In [list.lyr](https://github.com/lyren-lang/lyren/blob/main/lyren/std/list.lyr), `list a` has two cases. Match `nil` for an empty list and `cons (x, rest)` for a first item and a list of the same element type. Import `let env.std.list` for qualified calls and `let env.std.list.(cons, nil)` for the constructors.

`list.build n f` calls `f` on successive `u32` indices starting at zero and stopping before `n`. In [rows.lyr](https://github.com/lyren-lang/lyren/blob/main/tests/stdlib/list/rows.lyr), `odds 5` computes `2 * i + 1` for indices 0 through 4. The result reads 1, 3, 5, 7, 9. With zero items there is no call to `f`. The signature of `build` includes the effects of `f` plus `alloc` and `fail oom` for constructing the list.

## Borrow with look, at, any and all {#borrow}

`list.look step start xs` passes the accumulator and a `ref a` to each step. `list.each` lends items to an action returning `()`. You can still call `list.size xs` afterwards. `list.at n xs` returns `option (ref a)`. Finish using the loan before moving the list.

In [places.lyr](https://github.com/lyren-lang/lyren/blob/main/tests/stdlib/list/places.lyr), index 2 of three items gives the last pair and index 3 gives `none`. Once the calls finish, `list.reverse xs` consumes the list. Index 0 of the result now gives the pair labelled `item 2`.

[looks.lyr](https://github.com/lyren-lang/lyren/blob/main/tests/stdlib/list/looks.lyr) logs every predicate call. For 4, 5, 6 and the test `4 < n`, `any` stops at 5 and `all` stops at 4. On `nil`, `any` gives false and `all` gives true without a call. To require at least one passing item as well as universal success, check for a nonempty list too.

## Moves in append, take, zip and sort {#move}

`xs |> list.append ys` places `xs` first. Both inputs move. In [moved.lyr](https://github.com/lyren-lang/lyren/blob/main/tests/stdlib/list/moved.lyr), `xs |> list.append xs` gets N30 even for `list u32`. Likewise, trying `take` and `drop` on the same owner twice would invalidate the second call. The [list laws](https://github.com/lyren-lang/lyren/blob/main/lyren/std/list.md) compare values. Use fresh inputs to test both sides.

`take 9` keeps all five odds and `drop 9` leaves none. `xs |> list.zip ys` produces pairs with the item from `xs` first and ends when either input runs out. `list.sort` takes a comparison of two loans and preserves the order of ties. In [voters.lyr](https://github.com/lyren-lang/lyren/blob/main/tests/stdlib/list/voters.lyr) Eve precedes Mio because the comparison uses their names after their ages tie at 31.

## map, find and the first error in try_map {#failure}

Import the stages you need with `let env.std.list.(filter, fold, map, sort)`.
In the voter example, `filter adult` keeps a list of people. After
`sort by_age`, the checker still knows that each item is a person, so
`map .name` needs no type annotation. The final `fold` receives names.

`list.map` moves each item into a transformation. `list.filter` lends items to its test but consumes the list. `list.find` also consumes it and returns the first match as `option a`. For a conversion that can reject input, use `list.try_map` with a function returning `result b c`. Success gives `ok` with a list of converted items.

In [tried.lyr](https://github.com/lyren-lang/lyren/blob/main/tests/stdlib/list/tried.lyr) the input is `coins 3`, `sold_out`, `coins 5`. The [list transcript](https://github.com/lyren-lang/lyren/blob/main/tests/stdlib/list/transcript.txt) shows `read 3` and `one: sold out`. There is no subsequent `read 5` and no partial list in the error. This transcript records `tried.lyr` and `places.lyr` in the evaluator, and `rows.lyr` in both the evaluator and native code. Check the particular operation and item type before assuming native coverage.

## iter.filtering and mapping in one fold {#steps}

The [iterator functions](https://github.com/lyren-lang/lyren/blob/main/lyren/std/iter.lyr) adapt a step. The source supplies the left fold. Here is [steps.lyr](https://github.com/lyren-lang/lyren/blob/main/tests/stdlib/iter/steps.lyr) in full.

```lyren full
let env.core.(
  bool.(bool),
  effect.(log),
  mem.(ref),
  num.(u32),
)
let env.std.(
  io.(println),
  iter.(filtering, mapping),
  list.(cons, fold, nil),
)

let keep : ref u32 -> bool :=
  | x -> x + 0 < 5

let twice : u32 -> u32 / log :=
  | x ->
    println "twice"
    2 * x

let append : u32 -> u32 -> u32 :=
  | acc x -> 10 * acc + x

let main :=
  | () ->
    cons (u32 1, cons (u32 8, cons (u32 2, nil)))
      |> fold (filtering keep (mapping twice append)) 0
```

`fold` consumes the list. The outer test sees 1, 8 and 2. Only 1 and 2 reach `twice`, so the local numeric `append` sees 2 and 4. It changes the accumulator from 0 to 2 to 24. Rejecting 8 leaves the accumulator alone and traversal continues. The [fold guide](https://github.com/lyren-lang/lyren/blob/main/lyren/std/iter.md) shows why this needs no intermediate list.

## Exercise — distinguish skipping from stopping {#skip}

Replace the middle input 8 on paper with 3. Predict both the log count and the result. Then try a list containing only 8.

All three items now pass. The digits are 2, 6 and 4, giving three log entries and 264. With only 8 there are no entries and the seed 0 survives. Compare the original two entries and 24 in both runs of the [iterator transcript](https://github.com/lyren-lang/lyren/blob/main/tests/stdlib/iter/transcript.txt). Stopping at 8 would have produced just 2.

## How map chooses an overload {#overload}

A pull iterator lets the consumer ask for one more item. In [squares.lyr](https://github.com/lyren-lang/lyren/blob/main/tests/stdlib/iter/squares.lyr), read `from advance (u32 2) |> filter even |> map square |> sum` from left to right. The source stops before 7. The filter passes 2, 4 and 6, so the sum is 4 + 16 + 36 = 56.

What happens when the source emits a single byte with value 255? The same `map square` selects the `u8` clause of `square`. That clause widens the byte to `u32` before multiplying, so the sum is 65,025. Both pipelines use the same [checked sum](https://github.com/lyren-lang/lyren/blob/main/lyren/std/iter/sum_ops.lyr). If an addition overflows, it stops before asking for another item.

## Exercise — reduce_with, min_by and max_by {#reduce}

[edges.lyr](https://github.com/lyren-lang/lyren/blob/main/tests/stdlib/iter/edges.lyr) uses `xs |> reduce_with list.fold join` with subtraction. How many calls to `join` do empty input, a single 7 and the sequence 10, 3, 2 need together?

The first two give `none` and `some 7` with no calls. The first item seeds the third reduction. Two calls compute 10 minus 3, then 7 minus 2, giving `some 5`. A seed of zero would change both the empty case and the first subtraction.

For a tie, [ties.lyr](https://github.com/lyren-lang/lyren/blob/main/tests/stdlib/iter/ties.lyr) compares only the key of two cards with key 4. `min_by list.fold rank` keeps the first, serial 1. `max_by list.fold rank` keeps the last, serial 2. Testing the key alone would miss a reversal.
