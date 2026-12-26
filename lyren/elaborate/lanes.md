# Vectors and masks in the next-dialect checker

What the [checker](README.md) asks of fixed-width vectors, beside the
[other rules](rules.md). [lanes.lyr](lanes.lyr) checks them, and the
evaluator runs them [lane by lane](../interpret/operators.md#lanes).

`simd t n` is a value of `n` lanes of the scalar `t`, and both are part of the
type. The growable `vector t` of [chapter 43](../.x/spec/43-operations.md) is
another type. A lane is an integer of 8, 16, 32, 64 or 128 bits or a floating
number, and the count is a positive decimal numeral. Every other scalar, a
count of zero and one that a letter names are unsupported.

| Form | Rule | Source |
| --- | --- | --- |
| `simd.splat n x` | A vector of `n` lanes that all hold `x`, whose type has to be known: `simd.splat 2 1` is unsupported | `simd.splat 16 key` in the book |
| `v + w`, `v - w`, `v * w` | Two vectors of one type give a third, and each lane is what the operator gives two scalars. Integers wrap | R085 |
| `v / w` | The same for floating lanes. Integers have no `/` in a lane either | R085, R127 |
| `simd.eq v w` | A mask of `n` lanes, for integers | the book |
| `simd.lt_u v w` | The same for unsigned integers | the book |
| `simd.or m k` | A mask, true where one of two masks of `n` lanes is | the book |
| `simd.load xs`, `simd.load_unaligned xs` | For a `slice t n` or a loan of one a `simd t n` whose lane `i` is `xs[i]`. It reads those `n` elements and nothing else | chapter 43, the book |
| `simd.store v xs` | Writes lane `i` of a `simd t n` to `xs[i]`, for a `mut (slice t n)`, and gives `()` | chapter 43 |
| `simd.count_true m` | How many lanes of a mask are true, a `nat` | the book |
| `select_lanes m v w` | Lane by lane `v` where `m` is true and `w` elsewhere, for a mask and two vectors of `n` lanes | R086 |

Lane counts or scalars that differ are a type error at the later operand, and
so is a number beside a vector. `simd (fast f32) 2` and `simd f32 2` differ as
`fast f32` and `f32` [do](rules.md). No chapter writes the type of a mask, so only
an expression has it. Vectors and masks copy and need no effect.

Rule R086 does not say which vector a true lane takes. The checker and the
evaluator follow the select that the [crosswalk](../.x/spec/20-std-crosswalk.md)
maps from Rust, where it is the first.

## Loads and stores

The evidence that a load or a store stays inside its owner is the length in the type
of the [slice](slices.md), so a slice that hides its length is unsupported and a
range past the end is a type error. A block at a running place is `xs[i..i + 16]`,
whose length is 16, after a guard that proves its end, as `i < slice.len xs ∧ 16 ≤
slice.len xs - i`, or where the row allows `fail bounds`. `simd.store` is a call that borrows its slice alone: loans of the
same elements end, a shared slice is a type error, and a write through a loan of the
caller has the state of its region.

[Chapter 43](../.x/spec/43-operations.md#partition-parallel-execution-and-simd)
asks for alignment or legal unaligned access. A slice promises the alignment of
its element alone, and the book lets a target without a fitting instruction go
lane by lane, which is legal at any such address. So the checker asks for no
alignment, and `simd.load` takes what `simd.load_unaligned` does. Code for either
load or for the store must not assume more. No chapter tells the two loads apart.
If `simd.load` is to promise the alignment of the vector, it needs a type that
states it.

`simd.count_true` gives a `nat` because the book adds it to a count that ends as
the result of `iter.count`, which chapter 43 types as a `nat`.

## What is missing

A vector from an array without a range, since chapter 10 withholds that view, one
lane of a vector as a number, and `simd.bitmask`, whose integer type is open.
Sums over the lanes and shuffles have names in the crosswalk but no contract.
`<`, `=`, `&` and a prefix `-` on vectors, `simd.eq` on floating lanes and
`simd.lt_u` on signed ones wait for a rule. The
[generator](../generate/README.md) answers `unsupported` for each use of a vector.
[RUN.LANE](../.x/tests/evaluation/lanes/vectors.lyr) shows the rules, also those
of [loads and stores](../.x/tests/evaluation/lanes/memory.lyr), and the
[judgment cases](../../tests/compiler/judgments/README.md) what is unsupported.
