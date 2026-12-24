# Boxes, arenas and vectors

How the [reference evaluator](README.md) runs the storage forms that the
[checker](../elaborate/rules.md) types, as
[construction in place](../.x/spec/25-placement.md) and the
[storage obligations](../.x/spec/26-destruction.md#storage-obligations)
ask. [storage.lyr](storage.lyr) holds the rules, and the
[RUN.STORE cases](../.x/tests/evaluation/units/storage.lyr) and the `box_`
cases of the [execution suite](../../tests/compiler/execution/) observe
them.

```lyren
let first := new u32

let second := new u32

let main :=
  | () -> (let a := box (first 1); let b := box (second 2); 3)
```

```text
$ printf D | cat - scope_end.image | interpret | observe
entries 0 body - drops main,main,main,main destroys second,box,first,box value 3
```

- **Boxes.** A box is a resource that owns its payload and one slot. It
  moves like a handle, a `ref` input borrows it, and its owner's frame
  drops it. Dropping it destroys the payload first and then returns the
  slot, which the run records as the drop of a `box`. main's value prints
  as its constructor applies, as `value box 7` or `value some (box 7)`.
- **Order of a request.** `box e` runs `e` and then requests the slot, so
  a failed request drops the payload. `box.init e` requests the slot
  first, so a failed request skips `e`.
- **Providers.** `arena n` makes a provider of `n` slots. Copies of a
  provider share its slots. `alloc p` makes a handler, and
  `with (alloc p) (e)` runs the handler once under the surrounding
  provider, lets `p` serve what `e` requests and restores the surrounding
  provider on every exit. A function, a clause value and a future request
  where they run, not where they were made. Without a scope the heap
  serves, which only the limit on resources bounds.
- **Exhaustion.** A request to a full arena raises the failure `oom`. It
  never falls back to the heap. `attempt` catches it, and at main's caller
  the run ends as `failed oom@315` in case box_full. The slot of a dropped box stays spent,
  since chapter 25 lets a bump arena keep it and the
  [generator](../generate/lowering.md) counts the same way.
- **Recursive sums.** A constructor with a payload of a directly recursive
  sum requests one slot after its payload ran, so `node (leaf 1, leaf 2)`
  takes three. Any other sum holds its payload in line. A node is no
  resource, so its slot shows only when an arena runs out.
- **Regions.** An arena ends with the binding or the scope that made it,
  as `let r := arena 3;`, the argument of `build (arena 1)` or
  `with (alloc (arena 1)) (e)` do, and one that a top-level value holds
  lasts for the whole run. A box that its arena still holds then has
  outlived its storage, and so has a request that reaches the arena or a
  tree node read from it: `invalid 5`. The checker accepts the first in
  MEM.ALLOC.034 and MEM.ALLOC.035.

Boxes nest at most 16 deep, counted with the sums around them, since a
drop takes native frames for each level.

## Vectors

[vectors.lyr](vectors.lyr) runs what
[collection storage](../.x/spec/43-operations.md#collection-storage) asks.
The [RUN.STORE cases](../.x/tests/evaluation/units/vectors.lyr) from 015 on
observe it.

- **Construction.** `vector.empty_in r ()` requests no slot. The vector
  keeps `r`, and every later request goes there, also inside
  `with (alloc q) (e)` and in a function that only takes the vector.
- **Growth.** `push` into a full vector of capacity c asks `r` for a new
  buffer of max(1, 2c) slots, so five pushes ask for 1, 2, 4 and 8. The
  arena counts all 15, since it does not take the old buffer back. The
  elements then move over in order, and a move destroys nothing.
- **Refusal.** When `r` has too few slots left, `push` gives
  `err (x, oom)` with the element it was given. Length, capacity and
  elements stay as they were. Nothing raises `fail`, and the heap never
  serves the request.
- **Access.** `xs[i]` compares the index with the length and requests
  `fail` with `bounds` when it is past the end. `xs[i] := e;` runs the
  index and that check first, then `e`, then stores, and drops the old
  element last.
- **Release.** Dropping a vector destroys its elements from the last to
  the first, as an array's, and then the vector.
- **Regions.** The provider counts a vector from its construction until
  its drop, so one that its arena leaves behind ends as `invalid 5`, like
  a box.

The evaluator prints a vector's elements only with a type that shows
their width, and is unsupported elsewhere.

## Not yet

Reading what a box holds, for which no chapter names an
operation and the checker has none, `with unsafe (e)`, and the end
of an arena that a field, an option or a partial application holds, or
that a call returned, which this evaluator takes to last until the run
ends, are missing.
