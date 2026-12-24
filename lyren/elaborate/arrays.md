# Rules of arrays

What the [next-dialect checker](README.md) asks of a unit that uses arrays,
beside its [other rules](rules.md).

## Arrays

`array t n` holds `n` values of `t`, and the length is part of the type,
as the shape of [chapter 21](../.x/spec/21-resources.md#placement-and-costs)
is. Two lengths make two types. The length is a decimal numeral that fits a
word. A literal checked against the type must have that many elements, each
checked against `t`; without one the first element gives `t`, so a numeral
first, as in `[7, 5]`, is unsupported. So is the 3 of `[some 3, some (u8 4)]`,
whose type a later element gives. Elements must copy, and no array is an
element of another yet.

`xs[i]` reads an element in place, also through a `ref` or `mut` loan, and
lends `xs` while the index runs. An element that is a loan itself is no loan
of `xs`, so `fail xs[0]` may carry it out of the clause that owns `xs`. By
[chapter 30](../.x/spec/30-execution.md#operation-preconditions) the index is
below the length. A numeral or a `fin m` settles that: `xs[3]` of an
`array u8 3` is a type error, also where the program never reads it. Any
other integer needs a guard around it or a mask that proves the bound, as
an explicit conversion does: `n when n < 4 -> xs[n]`, `xs[i & 3]`, and for a
signed `n` also `n >= 0`. Without a proof it is unsupported, since nothing
checks a bound at run time yet. Indexing a text is a type error, by
[chapter 14](../.x/spec/14-data.md#text-representations). No chapter says
whether an array copies, so a second use by value is unsupported, as it is for
a sum. [Chapter 10](../.x/spec/10-elaboration.md#application) lends the
elements of an array where a loan of a slice of them belongs. That view is
missing, so such an argument is unsupported, while shared access to an array
where a `mut (slice t)` belongs, or a slice of another element type, is a type
error. [TYP.ARRAY](../.x/tests/types/arrays/elements.lyr) shows each case.
