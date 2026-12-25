# Numbers in the kernel

`2 * (m + n)` and `n + m + (m + n)` are one number, whatever m and n are. The kernel
shall see that without a proof, so [arithmetic.lyr](arithmetic.lyr) gives each number one
normal form. It is a part of the trusted base in a file of its own, so that a reader can
see [what a law depends on](trusted.md). The checker does not use it yet. Only its tests
do.

## Normal form

A number is a sum of products. Each product counts as often as a numeral says, and a
last numeral counts the empty product.

| Tag | Record | Meaning |
| --- | --- | --- |
| 2 | A numeral and its type | A number that is known |
| 68 | A product, a numeral and the rest of the sum | The product as often as the numeral says, and the rest |
| 69 | A factor and the rest of the product | Both multiplied |
| other | Any other term of type nat | A factor that is not known |

- A sum lists each product once. So `x + 2 * x` has one product that counts three times.
- Products and factors have no order. Two sums are one number if each product of the
  one has a place of its own in the other, and factors are compared by conversion.
- A product that counts once and has nothing after it stands alone. So `x + 0` and
  `1 * x` are the record of x itself.

| Function | Result |
| --- | --- |
| `numeral b n` | The numeral n |
| `plus b x y` | The normal form of `x + y` |
| `times b x y` | The normal form of `x * y` |
| `same_product b x y` | Whether two products have the same factors |
| `same_number b x y` | Whether two numbers are one |
| `at_most b x y` | Whether y has every product of x at least as often, so that `x ≤ y` holds for all values of the factors |

## What it does not do

- **Order.** `at_most` compares counts alone. It does not find `n ≤ n * n`, which holds
  for every natural number too. That needs a proof.
- **Limits.** A numeral is a list of limbs below 10^9 and has no largest value. If the
  arena has no room for one, that is the error E39 and never a smaller number.
- **Damaged records.** Each function is true of the numbers that its records stand for,
  also if a sum lists a product twice. It may miss that two of them are one number, but
  it does not say so of different ones.

[A test](../../../tests/compiler/evidence/README.md#numbers-of-the-kernel) compares normal forms with
arithmetic on drawn terms.
