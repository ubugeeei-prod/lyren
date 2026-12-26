# Places that change in the evaluator

## Locals and fields

Values are shared, so `let j := i;` and a tuple with `i` hold the record of `i`. In a
unit that writes `x := e;` or `p.y := e;` each local of `mut` has a record of its own,
and a consuming use copies it. The write replaces what that record says. Nothing below
it changes: a write of a field makes the records on the way to it anew, so an older copy
of `p` keeps its fields. A function in a place is such a record too. A place whose value moved away gets a new record and drops
nothing. So does a place whose value owns nothing, as a function value may have taken
that along. A `mut` input takes a loan that names the record. A field that
goes to one gets a record of its own first, which `p` then has too. So does an element
`xs[i]` of what a write may replace, a field in it and an element of a field. One that is
an array itself is lent as it stands. An element
or a field that owns something keeps its record, since no copy may have the same
resource, and the loan names that. `xs[i].y := e;` gives the element a new record with
the other field. The result `mut {r} u32` of `| p -> p.y` or `| xs i ->
xs[i].y` is such a loan as well. The checker tells where, and without its answers such a
result is unsupported, since a copy would lose the writes.

## Uses beside a loan

The record that such a loan names stays in the root, so in `take a.x a` the second
argument would share it and see what the call writes. Chapter 21 lets that read end before
the call. So once a `mut` input took a loan, each use by value of a name, a field or an
element copies all the records in it that a write may replace, see `taken_apart`.

## Conflicting loans

Such a run trusts the checker that no loan conflicts. A unit that names pointers checks
each access instead, and there only a number or a truth value is written.

## Whole arrays

A whole array keeps its record and its rows, as slices share them. `a := e;`,
`mem.replace` and `mem.swap` copy the new elements into the rows, see `fill_array`. An
array in a field has no name of its own, so `p.xs := e;` gives the field a copy of `e`.
`e` in `g[i][j] := e;`, `p.xs[i] := e;` or `p.xs[i].y := e;` may write `g` or `p`, which
gives it other arrays. So the way to the element is walked once for the indices and once
more after `e`, see [array_paths.lyr](array_paths.lyr). The checker lets no `e` change a
vector in a field, and the write drops the old element there.

## Exchanges

Of any other place `mem.replace` and `mem.swap` copy the record of the old contents and
then write as above, also where an input lends an element or a field. Where a call gives
the place, as in `mem.swap (row xs 0) n`, they write the record that its loan names. They
may move an owner. The copy has the same resource, and the place has another one from
then on, so each drops once. `x := e;` does the same where either value is an owner, and
drops the copy after the write. A vector and a cell are such owners as a box is. A field
may own something only before or only after the write. All this goes for `v[i]` and
`v[i].y` in a vector, too, and `x := e;` also for `v[i].ys[j]`. Unsupported are a whole
array behind such a call for the first two, and all three in a unit that names pointers.
A `ref` input that takes the loan of an owner from a call only views it, and the owner
stays with its place.
