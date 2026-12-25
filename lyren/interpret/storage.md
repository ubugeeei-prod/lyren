# Boxes and arenas

How the [reference evaluator](README.md) runs the storage forms that the
[checker](../elaborate/rules.md) types, as
[construction in place](../.x/spec/25-placement.md) and the
[storage obligations](../.x/spec/26-destruction.md#storage-obligations)
ask. [storage.lyr](storage.lyr) holds the rules, and the
RUN.STORE cases of [boxes](../.x/tests/evaluation/units/storage.lyr) and
[scopes](../.x/tests/evaluation/units/arenas.lyr) and the `box_` cases of
the [execution suite](../../tests/compiler/execution/) observe them.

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
- **Loans.** A scope lends the place that its body names where an argument
  or a receiver does: `look (with (alloc p) (b)) + take b` lends `b` and
  then moves it, as `look b + take b` does. `attempt` consumes what its
  body gives, since its result is a new value.
- **Exhaustion.** A request to a full arena raises the failure `oom`. It
  never falls back to the heap. `attempt` catches it, and at main's caller
  the run ends as `failed oom@315` in case box_full. The slot of a dropped
  box stays spent, since chapter 25 lets a bump arena keep it and the
  [generator](../generate/lowering.md) counts the same way.
- **Recursive sums.** A constructor with a payload of a directly recursive
  sum requests one slot after its payload ran, so `node (leaf 1, leaf 2)`
  takes three. Any other sum holds its payload in line. A node is no
  resource, so its slot shows only when an arena runs out.
- **Regions.** An arena ends with the first place that holds the value it
  was made for: a local, an input of a function or of a constructor clause,
  the subject of a match, or the scope whose handler made it. The arm,
  sequence, call or record that gives the value to that place owns
  nothing, so `build (arena 1)` and `build (make 1)` end their arena alike.
  A value that moves takes its arenas to its next place, and a copy of a
  provider takes none. One that a top-level value holds lasts for the whole
  run. A box that its arena still holds then has outlived its storage, and
  so has a request that reaches the arena or a tree node in the subject of
  a match, in main's value or in its failure: `invalid 5`. The checker
  refuses the programs that it can tell, see
  [storage regions](../elaborate/regions.md).

A box is a level of a value, and a value has at most 16, as
[ownership at run time](README.md#ownership-at-run-time) counts them. The
17th box around another ends the run with `limit 7`.

Not yet: reading what a box holds, for which no chapter names an operation
and the checker has none, `vector`, `with unsafe (e)`, a clause value or a
future that lends a place through a scope, which is `unsupported 5`, and
the end of an arena that a clause value, a future or a partial application
keeps, or that an arm takes out of its subject, which this evaluator takes
to last until the run ends.
