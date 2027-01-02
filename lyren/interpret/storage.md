# Boxes, arenas and vecs

How the [reference evaluator](README.md) runs the storage forms that the
[checker](../elaborate/rules.md) types, as
[construction in place](../.x/spec/25-placement.md) and the
[storage obligations](../.x/spec/26-destruction.md#storage-obligations)
ask. [storage.lyr](storage.lyr) holds the rules, and the
RUN.STORE cases of [boxes](../.x/tests/evaluation/units/storage.lyr) and
[scopes](../.x/tests/evaluation/units/arenas.lyr) and the `box_` cases of
the [execution suite](../../tests/compiler/execution/) observe them.

```lyren full
let env.core.(mem.(box), num.(u32))

let first  := new u32

let second := new u32

let main :=
  | () -> (
    let a := box (first  1);
    let b := box (second 2);
    3
  )
```

```text
$ printf D | cat - scope_end.image | interpret | observe
entries 0 body - drops main,main,main,main destroys second,box,first,box value 3
```

- **Boxes.** A box is a resource that owns its payload and one slot. It
  moves like a handle, a `ref` input borrows it, and its owner's frame
  drops it. Dropping it destroys the payload first and then returns the
  slot, which the run records as the drop of a `box`. The pattern `box p` takes what
  it names out of the box, whose own drop follows at the end of the arm.
  main's value prints as its constructor applies, as `value box 7` or
  `value some (box 7)`.
- **Boxed futures.** `.await` of a [box of a future](../.x/spec/28-computation.md#boxed-futures)
  takes the future out and runs it. The box drops after the run, also when the run
  fails or is cancelled. Without an await the box drops the captures
  ([EFF.TASK.833–837](../.x/tests/effects/tasks/boxed_futures.lyr)).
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
  then moves it, as `look b + take b` does. So does `with h (b)` where `h`
  is a provider, which only its type tells, so the checker
  [marks such a scope](../elaborate/requests.md#what-the-later-stages-read).
  A function `h` consumes `b`, see
  [scoped.lyr](../.x/tests/ownership/places/scoped.lyr). `attempt` consumes
  what its body gives, since its result is a new value.
- **Exhaustion.** A request to a full arena raises the failure `oom`. It
  never falls back to the heap. `attempt` catches it, and at main's caller
  the run ends as `failed oom@315` in case box_full. The slot of a dropped
  box stays spent, since chapter 25 lets a bump arena keep it and the
  [generator](../generate/lowering.md) counts the same way.
- **Recursive sums.** A constructor with a payload of a recursive sum requests one slot
  after its payload ran, so `node (leaf 1, leaf 2)` takes three. Sums that hold each
  other are recursive too. Any other sum holds its payload in line, and so does one that
  leads back to itself only in a box or a vec, as `cons (u32, box list)`. A node is no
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

## Vecs

[vecs.lyr](vecs.lyr) runs the part of
[collection storage](../.x/spec/43-operations.md#collection-storage) that the
[checker](../elaborate/vecs.md) reads. The RUN.STORE cases of
[vecs](../.x/tests/evaluation/units/vecs.lyr) and of
[their parts](../.x/tests/evaluation/units/vec_parts.lyr) and of a
[pop](../.x/tests/evaluation/units/vec_pops.lyr), a
[truncate](../.x/tests/evaluation/units/vec_truncates.lyr), a
[turn and a pour](../.x/tests/evaluation/units/vec_turns.lyr), a
[view](../.x/tests/evaluation/units/vec_views.lyr) and an
[append](../.x/tests/evaluation/units/vec_appends.lyr) observe it.

- **Fixed storage.** [vec_storage.lyr](vec_storage.lyr) gives `fixed` the
  ordinary slots with their element type and capacity, without a provider.
  The capacity counts slots even for [unit](../../tests/stdlib/vecs/storage/units.lyr).
  `try_push` and `write` return the element on refusal. Neither grows a buffer.
- **Private writes.** A tail holds the slots and a private end, initially the
  published length. The row table can grow while that length stays put.
  Only `finish` publishes the private end. An unfinished tail drops what it
  wrote, the last element first, and leaves the rows free for reuse. See
  [rollback through propagation](../../tests/stdlib/vecs/storage/rollback.lyr).
- **Reservation.** `reserve` checks the slot count and byte extent before
  requesting storage. A zero stride needs no provider. For the first growth
  write the element type on the vec or its parameter. An inferred stride of
  an integer or a box survives a pop. A layout the evaluator cannot determine is unsupported.
- **Construction.** `vec.empty_in r ()` keeps `r`. For `vec.empty ()`, `r` is the
  current provider, or zero for the heap. Neither requests slots. Each later
  request goes to that same provider, also inside `with (alloc q) (e)` and in
  a function that is only lent the vec.
- **Growth.** A push into a full vec of capacity c asks `r` for a new buffer
  of max(1, 2c) slots, so five pushes ask for 1, 2, 4 and 8. The arena counts
  all 15, since it takes no buffer back. The elements then move in order, and a
  move destroys nothing.
- **Appending.** `vec.append part xs`, in [appends.lyr](appends.lyr), runs the slice
  first. Where n + k elements need more than c slots it asks `r` once, for
  max(n + k, 2c). Then it copies the elements in order. A refusal gives `err oom` and
  leaves the vec as it was.
- **Elements without size.** `()` and a record of such fields take no bytes. A
  vec of them grows once to the greatest capacity, 4294967295, and requests
  nothing, so it works in `arena 0` too. Where no type tells the size of the
  elements the push is `unsupported 1`.
- **Refusal.** A push that `r` cannot serve gives `err (x, oom)` with the
  element that it was given. Length, capacity and elements stay as they were,
  nothing raises `fail`, and the heap never serves the request.
- **Removal.** `vec.pop xs` moves the last element out as `some x`, or gives `none`.
  `vec.repeat`, `vec.copy_within` and `slice.copy` are in [appends.lyr](appends.lyr).
  `vec.shrink n xs` only lowers the capacity, see [vec_turns.lyr](vec_turns.lyr).
  `vec.truncate n xs` runs n first and drops the elements behind the first n, the last
  one first. The capacity stays, so the next push asks `r` for nothing.
- **Moving.** `vec.turn from middle to xs` and `vec.pour n ys xs`, in
  [vec_turns.lyr](vec_turns.lyr), run their numbers first. A turn reverses both
  parts and then all of it, a step for each trade. A pour asks for the slots of all
  elements at once and moves them one after another. Neither drops anything. `ys` may
  be [fixed](../../tests/stdlib/vecs/storage/pours.lyr) and keeps its slots.
- **Views.** `vec.view xs` and `xs[a..b]` are slices of the elements where they lie.
  They copy and drop nothing, and a range that nothing proves raises `bounds` first.
- **Access.** `xs[i]` compares the index with the length and raises the failure
  `bounds` when it is past the end. `xs[i] := e;` runs the index and this check
  first, then `e`, then stores, and drops the old element last. `xs[i].y := e;` does the
  same with a field of an element.
- **Loans.** An element, or a field of one, stays in the vec while a call
  borrows it, also as the input of a pipeline whose stage fails first. A `mut` input
  writes it there, and `mem.swap` and `mem.replace` do. The index is checked before.
- **Release.** Dropping a vec destroys its elements from the last to the
  first, as an array's, and then the vec.
- **Regions.** The arena counts a vec from its construction until its drop, so
  one that its arena leaves behind ends as `invalid 5`, as a box does.

## Not yet

Missing are reading what a box holds, for which no chapter names an operation
and the checker has none, `with unsafe (e)`, a clause value or a future that
lends a place through a scope, which is `unsupported 5`, and the end of an arena
that a clause value, a future or a partial application keeps, or that an arm
takes out of its subject, which this evaluator takes to last until the run ends.
