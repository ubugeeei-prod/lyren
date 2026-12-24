# Arrays

How the [reference evaluator](README.md) runs the arrays that the
[checker](../elaborate/arrays.md) types.

`[x, y, z]` runs its elements from left to right into records that stand
one after another, so `xs[i]` reaches one without passing the others. `xs`
is selected before `i` runs, and an index that is not below the length ends
the run as unsupported, although the checker accepts none. The elements
share one type, so a numeral beside `f32 1.5` rounds to that format. A report
spells an array as its literal, `value [7, 5, 12]`. An element that is an
owner or holds a loan or a future is unsupported.
