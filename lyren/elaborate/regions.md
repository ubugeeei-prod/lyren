# Storage regions in the next-dialect checker

What the [checker](README.md) asks of arenas, beside the
[other rules](rules.md). A box or a [vector](vectors.md) may not outlive the
arena that serves it, as
[regions and checking](../.x/spec/25-placement.md#regions-and-checking)
asks. What this page says of a box holds for a vector too. Six files follow an
arena through the values that keep it.

- [regions.lyr](regions.lyr) records in the type of a box or a vector the
  region that serves it, and in that of a provider where its arena ends.
- [arenas.lyr](arenas.lyr) tells which arena a value of any other type may
  keep. The type of a function, a future, a record or a sum notes it beside
  its kind.
- [owners.lyr](owners.lyr) says what becomes of that arena where the value
  goes: into a name, a call, an arm, a clause value or a signature.
- [storage.lyr](storage.lyr) checks the scopes of a handler `alloc p`,
  [writes.lyr](writes.lyr) the writes and the calls, and
  [raises.lyr](raises.lyr) the failures.

## Where an arena ends

- An arena of the top level outlives every scope.
- The arena of `with (alloc (arena n)) (e)` has no name and ends with the
  scope.
- One that a local names, as in `let p := arena 1`, ends before every place
  bound earlier, since locals end in the reverse of the order that binds
  them.
- One that a value owns ends with the name of that value: `f` owns the arena
  in `let f := build (arena 1)`, `v` that in `let v := pack (store := arena 1)`
  and `p` the one that a function returns in `let p := mk ()`.
- A value that moves takes its arena along to the new owner, as the
  [storage obligations](../.x/spec/26-destruction.md#storage-obligations)
  ask of a whole move. So after `let w := v` the arena ends with `w`.

The [evaluator](../interpret/storage.md) ends an arena at the same places. A
run in which a box outlives its arena ends as `invalid 5`.

## What is rejected

These ways out are rejected for `region`, at the scope or the call that
serves the box, or at the pattern that takes it out of a value:

- A scope gives a box that it makes as its value, alone or in an option.
- `cell.set` or `cell.replace` moves the box into a cell bound before the arena or behind an
  input's loan, also from a clause value that captured the box. The box may
  come from one arm of a match, or from a pattern that takes it out of a
  record or a sum. `mem.replace` into such a place is unsupported. So do `vector.push` and `xs[i] := e;` with an older vector.
- `fail` raises a box of an arena made after its `attempt` began, or of one
  made in this function if no `attempt` in it handles the failure.
- The box comes from a function that owns the arena or was given it, as `f`
  in `let f := build p`.
- The arena is that of a scope whose provider a call made, as in
  `with (alloc (mk ())) (…)`, or a field of a record that has no other field
  to keep one.
- `vector.empty_in (arena n) ()` takes an arena that ends with the call.
- A call gives a type parameter one type, and a parameter that stands for `box`
  one region. So `pick old new` for `pick : f a -> f a -> f a` gives a box of the
  arena that ends first, see [higher kinds](declarations.md#higher-kinds).

## What is unsupported

Where a type does not say which region holds the storage, the use is
unsupported `region`, also in some correct programs:

- A scope of an unnamed arena gives any other value than a number, a truth
  value, a text or unit, as the box that a function returns, unless its body
  requests nothing.
- A sequence or an arm gives a value that may keep the arena of one of its names,
  as `(let p := arena 1; build p)` does.
- A write moves the box into an older cell that a later expression names
  again. That one may move the cell or overwrite the box before the arena
  ends. No place marks the end of an arena yet, so the checker cannot
  compare the two.
- A call gives a box that may lie in the arena or not: it takes several
  providers, gives back a box that it was given, requests from the scope
  around it, or gives a result, an option or a sum of a box.
- Two values with boxes from different providers share a type, as where the arms of a
  match give `(box in r, box in s)` and `(box in s, box in r)`. The same holds for two
  arguments of a generic function, and for a write or an exchange of a place. The type
  names no provider for such a box then, so a caller takes it to lie in any arena that
  the call was given. It may not leave the first of them to end, also where this very
  run would be right.
- A function writes to a place that it takes through a `mut` input or a `ref` to a cell,
  or a partial application keeps such a loan. The place may hold a box from any provider
  after that, also where the function gets boxes of one provider alone.
- Two providers that are inputs share a type, as `(r, s)` and `(s, r)` in two arms, or
  `some r` and `some s`. A value of that type may be another provider than the type says,
  so no call takes it.
- A match gives one of two functions that keep different arenas.
- `cell.replace` gives a box or a vector back. It may lie in any arena that serves the
  cell or the new contents.
- A call that may write, in a scope of a local arena or with a value that
  keeps one, may store a box in an older cell that it is lent or, unless it
  is a declared function, in one that it captured. So may an `await`. A
  counter in a cell that a local function keeps is refused in this way too.
- A callback whose effects a letter names, as `f : u32 -> box u32 / e`, may
  request and write. So a call of it counts as both.
- The provider around a [scope of tasks](rules.md) serves the tasks, so what
  one stores and what an `await` of one gives count as storage of that arena.
- A call may fail while an arena serves it that the failure would end. If the
  type of the failure is known, it counts only if that type may hold storage,
  which a number, a text and a record or a sum of these cannot. The effects of
  a function that boxes name no payload. Such a call counts if some function
  of the unit raises storage that it does not handle.
- A call takes over a new arena and gives a value that may keep it, as
  `| (p : provider) -> p` does. No chapter says whether that arena ends with
  the call.
- A value that owns an arena moves after it was used, since storage of that
  arena may be in use elsewhere, or moves into a clause value or a future.
- A clause of a constructor, a field initializer or a recursive function
  makes an arena, or a function that makes one goes where a function type is
  expected that does not say so.
- An arena, or a value that keeps one, goes into an older cell or vector.
- A match binds a new arena and its arms request storage and give it on. No
  chapter says when such an arena ends. The evaluator ends it with the match.
- A task that nobody awaits may use an arena that ends in the body of its scope,
  as in this program. The scope may run it after the body. So may a task that is
  forked in an `attempt` inside the scope, since a failure may drop it.

```lyren
let main :=
  | () -> with scope (
    let p := arena 1;
    let _ := fork (future (with (alloc p) (let b := box 1; 3)));
    3
  )
```

## Cases

[MEM.ALLOC](../.x/tests/ownership/allocation/escapes.lyr) shows the rejected
forms beside accepted ones, with the
[values](../.x/tests/ownership/allocation/values.lyr) that a match, a call or
a failure takes apart and the
[owners](../.x/tests/ownership/allocation/owners.lyr) of an arena. The
`region_` cases of the
[judgment replay](../../tests/compiler/judgments/regions.md) pin the
unsupported ones.
