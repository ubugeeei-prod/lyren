# Arrays in the next-dialect checker

What the [checker](README.md) asks of arrays, beside the [other
rules](rules.md). [arrays.lyr](arrays.lyr) checks them, and
[bounds.lyr](bounds.lyr) makes the checks that need finished types.

`array t n` holds `n` values of `t`, and the length is part of the type,
as the shape of [chapter 21](../.x/spec/21-resources.md#placement-and-costs)
is. Two lengths make two types. The length is a decimal numeral that fits a
word. A literal checked against the type must have that many elements, each
checked against `t`. Without one they share the type of the first, which an
[open numeral](rules.md) takes from another element or from a use: `[3, u8 4]`
holds octets, and so does `[3, 4]` where `xs[0]` is an octet. Elements must
copy, and no array is an element of another yet.

`xs[i]` reads an element in place, also through a `ref` or `mut` loan, and
lends `xs` while the index runs. An element that is a loan itself is no loan
of `xs`, so `fail xs[0]` may carry it out of the clause that owns `xs`. By
[chapter 30](../.x/spec/30-execution.md#operation-preconditions) the index is
below the length. A numeral or a `fin m` settles that: `xs[3]` of an
`array u8 3` is a type error, also where the program never reads it. A
`u32` index is unsupported, since no guard gives evidence here and nothing
checks a bound at run time. Indexing a text is a type error, by
[chapter 14](../.x/spec/14-data.md#text-representations). No chapter says
whether an array copies, so a second use by value is unsupported, as it is for
a sum. [Chapter 10](../.x/spec/10-elaboration.md#application) lends the
elements of an array where a loan of a slice of them belongs. That view is
missing, so such an argument is unsupported, while shared access to an array
where a `mut (slice t)` belongs, or a slice of another element type, is a type
error. An array has no known alignment yet, so a loan of an element inside a
packed record is unsupported.
[TYP.ARRAY](../.x/tests/types/arrays/elements.lyr) shows each case.
