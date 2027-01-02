# Real numbers

[Proofs](../README.md) · [Rational numbers](../rational/README.md) · [Examples](../../../../tests/dependent/library/reals.lyr)

A real number is a class of sequences of fractions that come as close as one likes. Each sequence says from which place on its values differ by at most `1 / (k + 1)`. Two sequences are in one class if they come as close to each other. Nothing here is an axiom.

| Module | Holds |
| --- | --- |
| [sequence.lyr](sequence.lyr) | The sequences, and `below`, which compares two of them |
| [operations.lyr](operations.lyr) | Sums, negatives and products value by value, and where they settle |
| [number.lyr](number.lyr) | The numbers, the laws of a commutative ring (all in `laws`, for [`grind laws`](../../../compiler/dependent/search.md#commutative-rings)), and the rational numbers in them |
| [comparison.lyr](comparison.lyr) | `at_most` and its laws. Rational numbers keep their order, and different ones stay different |
| [limits.lyr](limits.lyr) | `exceeds d x y`, which is `x ≤ y + d`, and the distance of a number from its values |
| [complete.lyr](complete.lyr) | Limits of sequences of real numbers |

## Limits

`approaches s place` says that the numbers `s n` come as close as one likes, and `converges s place x` that they come close to `x`. In both, `place k` is the index from which `1 / (k + 1)` is enough. There is at most one limit, `limit_unique`.

| To get a limit | Give |
| --- | --- |
| `diagonal_limit` with `diagonal_converges` | The sequence of fractions of each number |
| `complete_by` | The mere existence of all these sequences together |
| `complete` | [Countable choice](../logic.md), as an argument |

The last one is the usual form of completeness. A class does not give one of its sequences, so to pick one for each `n` takes a choice. The claim names it as an input instead of an axiom, and [the example](../../../../tests/dependent/library/reals.lyr) gets it from `set_choice 0 0`.

## Limits of this construction

- Whether `x ≤ y` holds is not decided, and neither is `x = y`.
- There is no inverse of a real number yet. It needs a proof that the number stays away from zero.
- Least upper bounds, continuous functions and derivatives are not here.
