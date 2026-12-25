# Arrays in the next-dialect checker

What the [checker](README.md) asks of arrays, beside the [other
rules](rules.md). [arrays.lyr](arrays.lyr) checks them, and
[bounds.lyr](bounds.lyr) makes the checks that need finished types.

`array t n` holds `n` values of `t`, and the length is part of the type,
as the shape of [chapter 21](../.x/spec/21-resources.md#placement-and-costs)
is. Two lengths make two types. The length is an [index](indices.md) that a build
knows, as `4`, `size` or `2 * size + 1`. A literal checked against the type must have that many elements, each
checked against `t`. Without one they share the type of the first, which an
[open numeral](rules.md) takes from another element or from a use: `[3, u8 4]`
holds octets, and so does `[3, 4]` where `xs[0]` is an octet. Elements must
copy, and no array is an element of another yet.

`xs[i]` reads an element in place, also through a `ref` or `mut` loan, and
lends `xs` while the index runs. An element that is a loan itself is no loan
of `xs`, so `fail xs[0]` may carry it out of the clause that owns `xs`. It
has the [loans](loans.md#parts) that any element of `xs` holds. By
[chapter 30](../.x/spec/30-execution.md#operation-preconditions) the index is
below the length. A numeral or a `fin m` settles that: `xs[3]` of an
`array u8 3` is a type error, also where the program never reads it. Any
other integer needs a guard around it or a mask that proves the bound, as a
[conversion](rules.md) does: `xs[n]` after `when n < 4`, `xs[i & 3]`, and for a
signed `n` also `n ≥ 0`. The proof compares the greatest value that is left
with the length, so the guard or the mask spells it in decimal digits.
Without a proof the index is unsupported, since nothing checks a bound at run
time yet. Indexing a text is a type error, by
[chapter 14](../.x/spec/14-data.md#text-representations). No chapter says
whether an array copies, so a second use by value is unsupported, as it is for
a sum. [Chapter 10](../.x/spec/10-elaboration.md#application) lends the
elements of an array where a loan of a slice of them belongs. That view is
missing, so such an argument is unsupported, while shared access to an array
where a `mut (slice t)` belongs, or a slice of another element type, is a type
error. An array has no known alignment yet, so a loan of an element inside a
packed record is unsupported. TYP.ARRAY shows each case, for
[elements](../.x/tests/types/arrays/elements.lyr) and for
[guards and masks](../.x/tests/types/arrays/guards.lyr).

## Writes

`xs[i] := e;` writes an element. `xs` is a local that `let xs := mut e;` bound
to an array, for a call or a literal `e`, or an exclusive loan of an array or a
slice, such as an input `s : mut (slice u8 2)`. The index has the bound rule of
a read, and `e` runs after it and has the type of the elements. The write comes
last, as [chapter 10](../.x/spec/10-elaboration.md#binding-update-and-equality)
reads the right side first, so `e` may read `xs`, write another element or use a
slice that the write then ends. It is an exclusive use of that element, and a
slice of others stays usable. A write through a loan of the caller has the
effect `state`, by [chapter 21](../.x/spec/21-resources.md#effects-and-handlers).

A write through a shared loan is a type error. An array that a plain `let` or a
declaration bound is not written by name, an ownership error, since
[chapter 02](../.x/spec/02-language.md) gives `mut` for a mutable place, and so
is a write in a guard. Whether `mut xs[a..b]` may lend an array of a plain `let`
is open, and the checker accepts it, as it accepts `mut h` of a plain `h`.

Writing to an owned input, a name of a pattern or what a clause value or a future
captured is unsupported, and so are an element that is a loan or keeps storage of
an arena, `xs[a..b] := e`, `xs[0][1] := e`, `r.xs[0] := e`, `x := e`, and
`mut e` of a value that is no array or [vector](vectors.md).
[TYP.ARRAY](../.x/tests/types/arrays/writes.lyr) shows each case.

## Storage in a frame

`let buf := stack.array t n;` binds an array of `n` values of `t` in the frame
of its function, which [chapter
21](../.x/spec/21-resources.md#placement-and-costs) bounds and which no loan of
it leaves. It is an `array t n`, so slices, loans and moves follow the rules
above. No chapter says what the elements hold at first, so `t` is an integer
type of a fixed width, for which every content is a value. After
`let buf := mut (stack.array t n);` a write `buf[i] := e;` may name an element.
A read of one that nothing wrote is accepted, and the
[evaluator](../interpret/README.md) ends there as unsupported. Any other place
for the call is unsupported, as in `f (stack.array u8 4)`, and so is a length
that no build knows. A local or a declaration named `stack` hides the word.
[TYP.ARRAY](../.x/tests/types/arrays/storage.lyr) shows each case.
