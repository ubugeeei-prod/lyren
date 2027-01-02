# Linear algebra

[Proofs](../README.md) · [The product in the library](../../linalg/README.md#matrix-products) · [Examples](../../../../tests/dependent/library/matrices.lyr)

These modules have the laws of matrices and a proof about the loops of [`products.sgemm`](../../linalg/products.lyr). [loops.lyr](loops.lyr) writes the loops of that file with the same names in the dependent dialect. The other modules prove what they compute.

| Module | Holds |
| --- | --- |
| [sums.lyr](sums.lyr) | `lawful`, the laws of a commutative semiring, and finite sums |
| [matrices.lyr](matrices.lyr) | `times`, `plus`, `scale`, `transpose`, `identity` and their laws, such as `times_assoc` |
| [scalars.lyr](scalars.lyr) | Natural, [rational](../rational/README.md) and [real](../real/README.md) numbers as entries |
| [loops.lyr](loops.lyr) | The model of `sgemm` for any type with a zero, a sum and a product |
| [rounded.lyr](rounded.lyr) | What it computes if products commute |
| [sgemm.lyr](sgemm.lyr) | What it computes over a commutative semiring |
| [factors.lyr](factors.lyr) | The buffers as matrices, and that the places of their entries are inside |

| Claim | Asks of the entries | Says |
| --- | --- | --- |
| `sgemm_entry` | `commutes` | Entry `(i, j)` is the sum `0 + a * b + a * b + …` in the order of `k`, then blended with the old entry |
| `sgemm_is` | `lawful` | C becomes `A B + beta C` for all sizes and all four transpositions |
| `sgemm_behind` | `commutes` | Places behind the last row keep their entry |
| `reads_left`, `reads_right`, `writes_inside` | Nothing | The places `i * row + t * da` and the like are below the lengths that `sgemm` checks |

The first claim has no law of a sum, so it also holds for operations that round, such as those of `f32`. It says that the tiles of two rows and four columns, the tails and the detour for a single column give the same bits as three plain loops. Products have to commute, because the loop for one column multiplies in the other order. Those of `f32` do, apart from the payload of a NaN.

The last claim is about the places of the entries. That the loops read no other place can be seen in the model and is not proved.

## How the proof goes

| Step | Modules |
| --- | --- |
| A loop that takes four columns or two rows together is one that takes them one by one | [sweeps.lyr](sweeps.lyr), [tiling.lyr](tiling.lyr) |
| Writes to different places can change their order | [writes.lyr](writes.lyr) |
| A single column is a row of the transposed product, or a scaled one from back to front | [column.lyr](column.lyr) |
| All of it is three plain loops | [plain.lyr](plain.lyr), [whole.lyr](whole.lyr) |
| The plain loops leave one sum at each place of C | [places.lyr](places.lyr) |

## What connects it to the program

The dependent checker does not read `products.lyr`. The model follows it function by function, and a reader has to compare the two. If you change one, change the other. These are the differences:

| In the program | In the model |
| --- | --- |
| Indices are `u32` and wrap | Indices are `nat`. The places that are read fit because the lengths do. The index after the last term may wrap, and nothing uses it |
| C is a slice that is written | C is a function from places to entries, and a write gives the next one |
| The lengths are checked first | The sizes are inputs, and the claims about places take the lengths as they are after the check |
| `ieee.equal beta 0` | An input `blank`. `sgemm_is` asks that `beta` is zero if it is true |

A [shared example](../../../../tests/dependent/library/matrices.lyr) has the same numbers on both sides. The checker calculates `A B + 2 C` for them, and [the spec of linalg](../../linalg/spec.lyr) runs the program on them for all four transpositions. The SIMD and Accelerate kernels have no model. [Tests](../../../../tests/stdlib/linalg/products.lyr) compare the SIMD one with the portable one.
