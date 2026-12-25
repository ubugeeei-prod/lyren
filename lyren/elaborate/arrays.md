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
`array u8 3` is a type error, also where the program never reads it. For any
other integer the [prover](../prove/README.md) looks for a proof in what the program
computes and compares around it: `xs[n]` after `when n < 4`, `xs[i & 3]`,
`xs[i + 1]` after `i < 3`, and `xs[i]` after `i < j ∧ j ≤ 4`. A signed `n` also needs
`n ≥ 0`. If the prover shows that every value which comes to the place is past the
end, as in the arm for `false` of `match n < 4`, the index is a type error. Without a
proof either way it is unsupported, since nothing checks a bound at run
time yet. Indexing a text is a type error, by
[chapter 14](../.x/spec/14-data.md#text-representations). No chapter says
whether an array copies, so a second use by value is unsupported, as it is for
a sum. [Chapter 10](../.x/spec/10-elaboration.md#application) lends the
elements of an array where a loan of a slice of them belongs. That view is
missing, so such an argument is unsupported, while shared access to an array
where a `mut (slice t)` belongs, or a slice of another element type, is a type
error. An array has no known alignment yet, so a loan of an element inside a
packed record is unsupported. TYP.ARRAY shows each case, for
[elements](../.x/tests/types/arrays/elements.lyr), for
[guards and masks](../.x/tests/types/arrays/guards.lyr) and for
[proofs](../.x/tests/types/arrays/proofs.lyr).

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
is a write in a guard. An exclusive slice of such an array is the same error, also
where a `mut` input or `simd.store` takes `xs[a..b]`, and one of an array that an
input or a pattern owns is unsupported. No declaration of any type is lent
exclusively. `mut h` of a plain local `h` that is no array and no vector is still
accepted, though chapter 21 forbids it. Only `ptr.from_mut` can write through such a
loan, and what an arm or a `let` tells about `h` ends with the loan.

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
above. Each element starts as the default of `t`. So far `t` is an integer type of a
fixed width, whose default is 0. After `let buf := mut (stack.array t n);` a write
`buf[i] := e;` may name an element, and a read of one that nothing wrote gives 0.
Any other place for the call is unsupported, as in `f (stack.array u8 4)`, and so
is a length that no build knows. A local or a declaration named `stack` hides the word.
[TYP.ARRAY](../.x/tests/types/arrays/storage.lyr) shows each case.
