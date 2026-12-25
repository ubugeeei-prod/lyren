# Slices in the next-dialect checker

What the [checker](README.md) asks of slices, beside the rules of
[arrays](arrays.md). [slices.lyr](slices.lyr) checks their types and the
ranges that make them, and [loans.lyr](loans.lyr) keeps what they borrow.

`xs[a..b]` borrows the elements of an array or a slice from `a` up to `b`,
without `b`, by [chapter
21](../.x/spec/21-resources.md#places-bits-and-raw-memory). It copies none.
With two numeral bounds its type is `slice t n` for their difference `n`, so
`xs[1..4]` of an `array u8 5` is a `slice u8 3`, and `xs[5..5]` is empty.
Otherwise the length is hidden, a `slice t`, for which a `slice t n` also
passes. `mut xs[a..b]` borrows the elements exclusively and gives a
`mut (slice t n)`. Of a shared loan or a shared slice that is a type error. An
input `mut (slice t)` takes `xs[a..b]` exclusively without the word, as any
`mut` input does, but no slice that a name holds for reading.

A range past the length or one that runs backwards is a type error. Besides
numerals, the forms `0..n` and `i..c` with a numeral `c` are checked when a
mask, a `fin` or a guard proves the bound, as for `xs[i]`. The bounds may have
any integer type, as an index may.

## Loans of elements

A slice keeps its elements borrowed as long as something that holds it is used,
by [chapter 21](../.x/spec/21-resources.md#usage-and-lifetime) and the conflict
table of [chapter 26](../.x/spec/26-destruction.md#borrow-checking). [Kept
loans](loans.md) are followed for elements as for whole places: through names,
matches, products, records, clause values, futures, failures and the results of
calls, whose types tell what they hold.

Numeral bounds and a numeral index name the elements that a use touches.
`mut xs[0..2]` stands beside `mut xs[2..4]` and beside `xs[3]`, and an empty
range touches none. Any other bound or index may reach every element, since
chapter 26 lets unknown indices overlap. A slice of a slice holds the loan of
the first one too, so `mut a[0..1]` of `a := mut xs[1..3]` keeps `xs[2]`
borrowed.

`mut xs[a..b]` takes effect where it stands. A range that a `mut` input takes
without the word is reserved until its call starts, so the later arguments may
still read the elements, but none may keep a loan of them into the call.
[TYP.SLICE](../.x/tests/types/slice/ranges.lyr) shows the types and
[MEM.BORROW](../.x/tests/ownership/borrows/slices.lyr) the loans, also those of
[calls, guards and arms](../.x/tests/ownership/borrows/slice_calls.lyr).

## State

A slice is a loan, so a write through it has the state of what it borrows, by
the rule for [regions](rules.md). A part of an array or of a slice that the
caller lent has the region of that loan. A part of an array that a local owns has
no state in its function, also through a name, an arm, a product or a generic
call, since no caller observes that array. The coarse `state` stays

- in a clause value, a future or a guard that uses a slice from outside,
- for a slice that is one of the caller's on some path, and
- where a type is written, since `mut (slice t)` names no region: at a name and
  at the result of a function.

## What is missing

Each of these is unsupported.

- A range that nothing proves. Chapter 30 lets `xs[i]` request `fail bounds` and
  names no failure for a range, so this waits for a rule.
- An array where a slice is expected, since
  [chapter 10](../.x/spec/10-elaboration.md#borrowed-views) withholds that view
  until user views exist, and a slice where a result states a `ref` of one.
- A range of a field, of a text or of an array without a name, `length`,
  `slice.at`, `slice.split_at` and a write through a slice.
- A slice that a call puts into a cell which it is only lent, as `cell.set c
  ys[0..2]`, see [open parts](loans.md#open-parts). The evaluator runs no cell
  that holds a slice.
