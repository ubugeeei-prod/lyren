# Storage regions in the next-dialect checker

What the [checker](README.md) asks of arenas, beside the
[other rules](rules.md). A box may not outlive the arena that serves it, as
[regions and checking](../.x/spec/25-placement.md#regions-and-checking)
asks. The type of a box records the region that served it, see
[regions.lyr](regions.lyr). [storage.lyr](storage.lyr) checks the scopes of
a handler `alloc p`, [writes.lyr](writes.lyr) what a write, a call or a match
lets out, and [arenas.lyr](arenas.lyr) tells which types can hold a box.

## Where an arena ends

- An arena of the top level outlives every scope.
- The arena of `with (alloc (arena n)) (e)` has no name and ends with the
  scope.
- One that a local names, as in `let p := arena 1`, ends before every place
  bound earlier, since locals end in the reverse of the order that binds
  them.
- One that a call is given, as in `build (arena 1)`, ends with the call.

The [evaluator](../interpret/storage.md) ends an arena at the same places. A
run in which a box outlives its arena ends as `invalid 5`.

## What is rejected

These ways out are rejected for `region`, at the scope or the call that
serves the box:

- A scope gives a box that it makes as its value, alone or in an option.
- `cell.set` moves the box, alone, in an option or in another box, into a
  cell bound before the arena or behind an input's loan, also from a clause
  value that captured the box. The box may come from one arm of a match.
- A declared function requests its result, a box or an option of one, from
  an input that the call gives a new arena.

## What is unsupported

Where a type does not say which region holds the storage, the use is
unsupported `region`, also in some correct programs:

- A scope of an unnamed arena gives any other value than a number, a truth
  value or unit, as the box that a function returns, unless its body requests
  nothing. So does a scope whose handler another expression computes, as in
  `with (from p) (box 1)`.
- A write moves the box into an older cell that a later expression names
  again. That one may move the cell or overwrite the box before the arena
  ends. No place marks the end of an arena yet, so the checker cannot
  compare the two.
- A call that may write, in a scope of a local arena or after one served a
  value, may store a box in a cell that it is lent or captured, and so may
  an `await`. Any callee but a declared function may have captured one, also
  an expression as in `(same f) 1`. A number, a truth value, a text and the
  types of these hold no box.
- A callback whose effects a letter names, as `f : u32 -> box u32 / e`, may
  request and write. So a call of it counts as both.
- The provider around a [scope of tasks](rules.md) serves the tasks, so what
  one stores and what an `await` of one gives count as storage of that arena.
- A call takes over a new arena, requests storage and gives a value of
  unknown region, as the box that `| (p : provider) -> box 1` returns.
- A sum or a record that may hold a box goes into an older cell, and so does
  a provider.
- A match binds a new arena and its arms request storage and give it on. No
  chapter says when such an arena ends. The evaluator ends it with the match.

## What is still accepted

A box of unknown region passes wherever no scope of a local arena is around.
So these programs are accepted, although a box may outlive its arena:

- `fail` raises the box to a handler outside the scope.
- The box comes from a function that owns or captured the arena and runs
  later, as in `let f := build (arena 1)`, or from a future of it.
- The arena comes from a call, a record, a sum, a cell or a match.
- A call gives back the box that it was given, as
  `| (b : box u32) : box u32 -> b` does.
- A function that is given a named arena stores a box of it in an older cell.
- A pattern takes the box out of a sum, a record or a result.
- Two local arenas served values, and the one that ends first is not the last
  that did.
