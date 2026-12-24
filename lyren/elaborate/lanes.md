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
| `select_lanes m v w` | Lane by lane `v` where `m` is true and `w` elsewhere, for a mask and two vectors of `n` lanes | R086 |

Lane counts or scalars that differ are a type error at the later operand, and
so is a number beside a vector. `simd (fast f32) 2` and `simd f32 2` differ as
`fast f32` and `f32` [do](rules.md). No chapter writes the type of a mask, so only
an expression has it. Vectors and masks copy and need no effect, since only a
load or a store asks for evidence of the target.

Rule R086 does not say which vector a true lane takes. The checker and the
evaluator follow the select that the [crosswalk](../.x/spec/20-std-crosswalk.md)
maps from Rust, where it is the first.

`simd.splat` is the one constructor, so no program can give two lanes of a
vector different values yet. Loads, stores and vectors from an array are
missing. So are `simd.count_true`, whose number no chapter gives a type, and
`simd.bitmask`, whose integer type is open. Sums over the lanes and shuffles
have names in the crosswalk but no contract. `<`, `=`, `&` and a prefix `-` on
vectors, `simd.eq` on floating lanes and `simd.lt_u` on signed ones wait for a
rule. The [generator](../generate/README.md) answers `unsupported` for each
use of a vector.
[RUN.LANE](../.x/tests/evaluation/lanes/vectors.lyr) shows the rules and the
[judgment cases](../../tests/compiler/judgments/README.md) what is unsupported.
