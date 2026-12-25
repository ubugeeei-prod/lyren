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
copy, or be a box, a vector, a cell, a text, or an option, a result, a record, a tuple, a
sum or an array of such parts. If they do not copy, the array moves. `all[0].name` reads
such an element in place, and `let e := all[0]` is unsupported, since it would leave a
hole. So is `match all[0] with` for a pattern that takes a part which only moves. Elements
that hold a linear value, a future, a task, an atomic cell, a function that runs once, a
recursive sum or a type parameter that may not copy are unsupported.

An element may be an array, as in `let g := [[u8 1, 2], [3, 4]]` of type
`array (array u8 2) 2`. `g[1][0]` checks each index against its own length, `g[1]` by
value is a copy of that row, and `f g[1][0]` lends one element of it to a `mut` input.
`g[1][0] := e;` writes one: it checks the indices from the left and then `e`, and it is
an exclusive use of these elements of `g`. `p.xs[1] := e;` does the same for an array that
a field holds, in a record in a record or an array, too. Each step has to be a part of
what the local holds or lends. An element that is a loan leads out of it, so such a write
is unsupported, and so is one behind a vector, a slice of a row and a field that has a
refinement. `f g[1]` and `f p.xs` lend a whole array to a `mut` input, and `mem.replace`
and `mem.swap` take one.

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
proof either way the program checks the index and fails with `bounds`, where the [row of
effects](effects.md#checks) lets it. Indexing a text is a type error, by
[chapter 14](../.x/spec/14-data.md#text-representations). An array copies if its elements
do ([chapter 21](../.x/spec/21-resources.md#copying)), and so do an option, a tuple, a
result, a sum and a record that hold one. `let q := p;` and `let c := p.xs;` give copies
that no write to `p` changes, see [held arrays](../.x/tests/types/arrays/held.lyr). One
with an array whose elements own something moves. A
pattern below a loan still lends such a part instead of copying it. Native code
copies all of them but a sum of the unit.
[Chapter 10](../.x/spec/10-elaboration.md#application) lends the
elements of an array where a loan of a slice of them belongs. That view is
missing, so such an argument is unsupported, while shared access to an array
where a `mut (slice t)` belongs, or a slice of another element type, is a type
error. An array has no known alignment yet, so a loan of an element inside a
packed record is unsupported. TYP.ARRAY shows each case, for
[elements](../.x/tests/types/arrays/elements.lyr), for
[guards and masks](../.x/tests/types/arrays/guards.lyr), for
[arrays of arrays](../.x/tests/types/arrays/nested.lyr) and for
[proofs](../.x/tests/types/arrays/proofs.lyr), and RUN.PROG the
[checks](../.x/tests/evaluation/programs/checks.lyr).

## Writes

`xs[i] := e;` writes an element. `xs` is a local that `let xs := mut e;` bound
to an array, or an exclusive loan of an array or a
slice, such as an input `s : mut (slice u8 2)`. The index has the bound rule of
a read, and `e` runs after it and has the type of the elements. The write comes
last, as [chapter 10](../.x/spec/10-elaboration.md#binding-update-and-equality)
reads the right side first, so `e` may read `xs`, write another element or use a
slice that the write then ends. It is an exclusive use of that element, and a
slice of others stays usable. An element that owns something drops once the new one is in
its place, as for a [place](updates.md), and one that lies in an arena which ends before
the array is refused. A write through a loan of the caller has the
effect `state`, by [chapter 21](../.x/spec/21-resources.md#effects-and-handlers).

A write through a shared loan is a type error. An array that a plain `let` or a
declaration bound is not written by name, an ownership error, since
[chapter 02](../.x/spec/02-language.md) gives `mut` for a mutable place, and so
is a write in a guard. An exclusive slice of such an array is the same error, also
where a `mut` input or `simd.store` takes `xs[a..b]`. So is every exclusive loan of
a place that no `mut` made, see [mutable places](rules.md#mutable-places).

A clause value or a future may write an element of an array around it, see
[writes in a function value](updates.md#writes-in-a-function-value).

Writing to an owned input or a name of a pattern is unsupported, and so are an element
that is a loan and `xs[a..b] := e`.
For `x := e` see [writes of a place](updates.md).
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
