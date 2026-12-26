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
`mut` input does, but no slice that a name holds for reading. `bytes` is another
name for `slice u8`.

A range past the length or one that runs backwards is a type error. Any other one
needs a proof that `b` is at most the length and `a` at most `b`. Without one it gets one
[check](effects.md#checks) for both before the loan starts, which fails with `bounds`, so
the row around it has to allow that. The error without such a row is at the first bound
that lacks its proof, `b` before `a`. The bounds may have
any integer type, as an index may, and hex numerals ([slice_bounds.lyr](slice_bounds.lyr))
and computed whole-numeral bounds (defaulting to exact `int`) work as bounds too.

`xs[i..i + 4]`, where `i` is a name and `4` a numeral, is a `slice t 4`. Its ends are 4
apart, since the proof of `i` at most `i + 4` shows that the sum does not wrap.

## Reading a slice of any length

`slice.len xs : u32` counts the elements. What a program compares with it proves an
index or a range:

```lyren
let after : u8 -> bytes -> u32 -> bytes :=
  | mark text i when i < slice.len text ∧ decide_bool (text[i] = mark) ->
    text[i + 1..slice.len text]
  | mark text i when i < slice.len text -> after mark text (i + 1)
  | _ text _ -> text
```

The [prover](../prove/README.md) finds these proofs, and
[measured.lyr](measured.lyr) tells it what it needs to know: two names of one slice
have one length, `xs[a..b]` has the length `b - a`, and `str.len s` is a length too. A
place that it leaves open is unsupported, at the index or at the bound. So is one in
an exclusive slice, whose owner may replace it, and one in a declared constant, which
needs a name in the function. [TYP.SLICE](../.x/tests/types/slice/lengths.lyr) runs
what is proved, and the [judgment
replay](../../tests/compiler/judgments/adjacent.md) has what is not.

## An element that is there

`slice.at i xs` lends the element at `i : fin n` of a `slice t n`, so nothing is left to
prove or to fail:

```lyren
let fourth : slice u32 -> u32 -> u32 :=
  | xs i when i ≤ slice.len xs ∧ 4 ≤ slice.len xs - i ->
    slice.at 3 xs[i..i + 4] + 0
  | _  _ -> 0
```

The result is a `ref t` and keeps the element borrowed. `n` comes from the type of the
name that `xs` is, or from a range whose bounds tell its length. Any other `xs`, one
that hides its length and `slice.at` without both arguments are unsupported.
[TYP.SLICE](../.x/tests/types/slice/bounded.lyr) shows it.

## General length

After `let env.std.sized.(len)`, `len xs` and `xs |> len` count what any value with a
length holds, as [chapter 18](../.x/spec/18-interfaces.md#one-operation-one-name) says:

| Type of `xs` | `len xs` |
| --- | --- |
| `slice t`, `bytes` | that of `slice.len` |
| `array t n` | `n` |
| `vector t` | that of `vector.len` |
| `str`, `string` | its bytes, as `str.len` counts them |

- `len` has the type `ref t -> u32`. The type that `t` gets from the argument chooses, and
  the call keeps nothing of it. A number, a `bool` and `()` are a type error.
- A guard `i < len xs` proves `xs[i]`, and a loop whose `i` grows up to `len xs` ends, as
  with `slice.len`.
- The import gives the name its meaning, see [modules](modules.md). Without it `len` is
  an unknown name, and a unit may declare its own. A local called `len` hides it.
- `slice.len` and the other paths need no import and stay as they are.

[general.lyr](general.lyr) checks the call, and [LIB.LEN](../.x/tests/library/len.lyr)
shows each rule. Not yet: `len` as a value, as in `map len`, a type of a program and what
a type parameter stands for, whose dictionary waits for
[#72](https://github.com/ubugeeei-prod/lyren/issues/72), and the module `sized` itself.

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

A range of an array in a field, a row or an element, as `p.xs[a..b]`, `g[1][a..b]` or
`cs[1].xs[a..b]`, borrows that part of the local in the same way. So `p.xs[3]` and `p.n`
stay free beside `p.xs[1..3]`, and `g[1] := e;` is refused while a slice of `g[1]` is in
use. An exclusive one behind three indices is unsupported `region`, as for a `mut` input.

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

- An index or a range that nothing proves where no row tells whether it may
  [fail](effects.md#checks) and a proof could still follow.
- An array where a slice is expected, since
  [chapter 10](../.x/spec/10-elaboration.md#borrowed-views) withholds that view
  until user views exist, and a slice where a result states a `ref` of one.
- A range of an array in an element of a vector, of one behind a loan in a field, of one
  in a packed record, of a text or of an array without a name,
  `slice.split_at` and `xs[a..b] := e`.
- A slice of a local that a call puts into a cell, as `cell.set c ys[0..2]`,
  see [what a call stores](loans.md#what-a-call-stores). The evaluator runs no
  cell that holds a slice.
