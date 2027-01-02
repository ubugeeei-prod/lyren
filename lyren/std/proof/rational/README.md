# Rational numbers

[Proofs](../README.md) · [Real numbers](../real/README.md) · [Examples](../../../../tests/dependent/library/rationals.lyr)

A fraction `(a, b, c)` of natural numbers stands for `(a - b) / (c + 1)`. So there are negative ones, and no denominator is zero. A rational number is a class of fractions with the same value, as a [set quotient](../README.md#set-quotients).

| Module | Holds |
| --- | --- |
| [ring.lyr](ring.lyr) | The numbers, `plus`, `negative`, `times` and the laws of a commutative ring |
| [order.lyr](order.lyr) | `at_most`, its laws and a decision of it |
| [inverse.lyr](inverse.lyr) | Equality is decided, and `times x (inverse x) = one` unless `x` is zero |
| [distance.lyr](distance.lyr) | `within d x y`, which is `x ≤ y + d`, for estimates |

The operations are opaque. A goal with them stays as short as it is written, and laws rewrite it. To calculate, use the law named after `class`: it says what the operation does to fractions. `same_class` then needs one equation of natural numbers, often `refl`.

```lyren dependent
let env.core.proof.(refl)
let env.std.(
  proof.path.(trans),
  proof.rational.ring.(class, one, plus, plus_class, rational, same_class),
)

let half : rational := class (1, 0, 1)

let halves : plus half half = one := opaque trans (plus_class (1, 0, 1) (1, 0, 1)) (
  same_class (4, 0, 3) (1, 0, 0) refl
)
```

The record `laws` has the laws of a [commutative ring](../rings.lyr). With it as the argument, [`grind laws`](../../../compiler/dependent/search.md#commutative-rings) proves each equation between sums, products and negatives that follows from them, as `square` and `cube` in the examples. The order and the inverse have laws of their own, which `grind` takes one by one.

`share c k` is `c / (k + 1)`. `at_most_shares` gives `x ≤ y` if `x ≤ y + c / (k + 1)` holds for every `k`. The real numbers need this for some fixed `c`.
