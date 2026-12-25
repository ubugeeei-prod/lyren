# Arrays in the evaluator

## Literals and indices

`[x, y, z]` runs its elements from left to right into records that stand
one after another, so `xs[i]` reaches one without passing the others. `xs`
is selected before `i` runs, and an index that is not below the length raises
`bounds`. The evaluator checks each index, also one that the checker proved. The elements
share one type, so a numeral beside `f32 1.5` rounds to that format. A report
spells an array as its literal, `value [7, 5, 12]`. An element that is an
owner or holds a loan or a future is unsupported.

## Writes to an element

`xs[i] := e` selects the element, then runs `e` and writes the value into the
record of the element. A `mut` binding, a loan and a slice share the records of
their owner, so each of them sees the write. A number that shows no scalar takes
that of the element before it, and without one the run ends as unsupported.

## Arrays of the frame

The array of `stack.array u8 16` starts with a length and no records. The first
read or write of an element allocates the 16-element leaf and branch path along a
sparse 16-way trie ([stored_arrays.lyr](stored_arrays.lyr)), starting each
element as the default of its type, so large arrays pay only for reached chunks
and reach any element in at most one step per branch level.

## Copies

An array copies if its elements do ([chapter 21](../.x/spec/21-resources.md#copying)).
Only a place that `let xs := mut e;` made or that a `mut` input lends is ever written. So
a use of such a place by value copies, and so do the binding of `mut e` and a new array
for a `mut` input. An array in a record, an option or a sum that goes into a place is
copied, too, also into an element or a vector, see `own_arrays`: `p.xs[0] := e;` writes
the records of the array that `p` holds. Any other use shares the records, which nobody can tell. Each element
of a copy is a step. [array_copies.lyr](array_copies.lyr) makes the copies.
An element that is an array itself is copied with the array around it, where `xs[i]` is
used by value and where `xs[i] := e;` takes it, so no two arrays share such an element.
Once a `mut` input took a loan, a copy has records of its own in the elements too, see
`copied_element`.

## Slices

A slice `xs[a..b]` is a loan of an array value that shares the records of
`xs` from `a` up to `b`, so making one copies no element, and `mut` changes
nothing about it. `xs` is selected first, then `a` and `b` run. Bounds that
are out of order or past the length end the run as unsupported, although the
checker accepts none. As other loans, a slice inside an option, a cell or a
record, or as the result of `main`, is unsupported.

## Bytes

`bytes` are a slice whose octets the run [decodes](texts.md) when it first needs
them. `slice.len xs`, `xs[i]`, `xs[a..b]` and `slice.get` read them like the elements
of an array. [general.lyr](general.lyr) runs the
[general `len`](../elaborate/slices.md#general-length), which the value chooses.

## Lookups in a slice

`slice.get i xs` runs `i` and then `xs`, and never fails: an index past the
slice gives `none`. Its option holds the element itself and no loan of it, which
shows no difference where the element owns nothing, since the checker lets nobody
write to it while the option lives. An element that owns something stays with its
owner, so the option holds a loan of it. `slice.at i xs` gives what `slice.get` puts
into its option. Without
its slice, as in `slice.get 1`, each is unsupported.
