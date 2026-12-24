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

`xs[i] := e` lends `xs`, runs `i`, then `e`, and writes the value into the
record of the element. A `mut` binding, a loan and a slice share the records
of their owner, so each of them sees the write.

The array of `stack.array u8 16` starts with a length and no records, since no
chapter says what its elements hold. The first write to an element adds a
record with its index, which a read of the array or of a slice of it finds, so
4,096 elements cost only those written. Reading an element that was never
written, or moving the array, ends the run as unsupported.

A slice `xs[a..b]` is a loan of an array value that shares the records of
`xs` from `a` up to `b`, so making one copies no element, and `mut` changes
nothing about it. `xs` is selected first, then `a` and `b` run. Bounds that
are out of order or past the length end the run as unsupported, although the
checker accepts none. As other loans, a slice inside an option, a cell or a
record, or as the result of `main`, is unsupported.
