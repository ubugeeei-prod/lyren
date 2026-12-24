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

`xs[i] := e;` writes an element. `xs` is a local that `let xs := mut e;`
bound to an array, or an exclusive loan of an array or a slice, such as an
input `s : mut (slice u8 2)`. The index has the bound rule of a read, and `e`
runs after it and has the type of the elements. The write is an exclusive use
of that element when `e` has run, so `e` may still use a slice that the write
then makes stale, and a slice of other elements stays usable. Writing through
a loan adds the effect `state`, by
[chapter 21](../.x/spec/21-resources.md#effects-and-handlers), and a write
through a shared loan is a type error. An array that a plain `let` or a
declaration bound is not written by name, an ownership error, since
[chapter 02](../.x/spec/02-language.md) gives `mut` for a mutable place. Whether
`mut xs[a..b]` may lend such an array is open, and the checker accepts it, as
it accepts `mut h` of a plain `h`. Writing an owned input or a name of a
pattern is unsupported, and so are `xs[a..b] := e`, `mut e` of a value that is
no array and an update of a whole local.
[TYP.ARRAY](../.x/tests/types/arrays/writes.lyr) shows each case.

`let buf := stack.array t n;` binds an array of `n` values of `t` in the
frame of its function, which [chapter 21](../.x/spec/21-resources.md#placement-and-costs)
bounds and which no loan of it leaves. It is an `array t n`, so slices, loans
and moves follow the rules above. No chapter says what the elements hold at
first, so `t` is an integer type, for which every content is a value, and the
evaluator stops as unsupported at a read of an element that nothing wrote.
`let buf := mut (stack.array t n);` also lets `buf[i] := e` write. Any other
place for the call is unsupported, as in `f (stack.array u8 4)`, and so is a
length that is no numeral. A local or declaration named `stack` hides the word.
[TYP.ARRAY](../.x/tests/types/arrays/storage.lyr) shows each case.

## Slices

`xs[a..b]` borrows the elements of an array or a slice from `a` up to `b`,
without `b`, by [chapter
21](../.x/spec/21-resources.md#places-bits-and-raw-memory). It copies none. With
two numeral bounds its type is `slice t n` for their difference `n`, so
`xs[1..4]` of an `array u8 5` is a `slice u8 3`, and `xs[5..5]` is empty.
Otherwise the length is hidden, a `slice t`, which a `slice t n` also passes
for. `mut xs[a..b]` borrows the elements exclusively and gives a `mut (slice t
n)`. Of a shared loan or a shared slice that is a type error. An input `mut
(slice t)` takes `xs[a..b]` exclusively without the word, as any `mut` input
does.

A range past the length or one that runs backwards is a type error. Besides
numerals, the forms `0..n` and `i..c` with a numeral `c` are checked when a
mask, a `fin` or a guard proves the bound, as for `xs[i]`. Any other bound is
unsupported. Chapter 30 lets `xs[i]` request `fail bounds` and names no failure
for a range, so an unproven range waits for a rule. The bounds may have any
integer type, as an index may.

A slice keeps its elements borrowed as long as a name that holds it is used, by
[chapter 21](../.x/spec/21-resources.md#usage-and-lifetime) and the conflict
table of [chapter 26](../.x/spec/26-destruction.md#borrow-checking). Ranges that
share no element do not conflict. An access that conflicts makes the name stale,
and a later use of that name is an ownership error at the access. Copies of a
shared slice, a slice of a slice and the result of a call with one argument
borrow the same elements. No slice of an array leaves the scope of the array. A
call with several arguments does not say which loan its result keeps, so a
conflict with one is unsupported, and so are a clause value or a future that
uses a name that holds a slice, a match whose arms give slices, a range of a
field, of a text or of an array without a name, and `length`, `slice.at` and
`slice.split_at`. An array where a slice is expected is unsupported too, since
[chapter 10](../.x/spec/10-elaboration.md#borrowed-views) withholds that view
until user views exist. [TYP.SLICE](../.x/tests/types/slice/ranges.lyr) and
[MEM.BORROW](../.x/tests/ownership/borrows/slices.lyr) show each case.
