# Goals of a program

A [checker](README.md#calling-tono-from-a-checker) asks whether an index is in
bounds, whether a sum or a product fits its word and whether two slices are apart.
The rows of the [scenarios](../tests/solver/README.md) with these names are such
goals, and their [report](../tests/solver/report.txt) pins the steps. An equation
stands for two facts with `<=`. The time is that of one search in a session of its
own on Apple silicon.

| Row | Facts | Goal | Steps | ms |
| --- | --- | --- | --- | --- |
| `bounds_chain` | `i < j`, `j <= n` | `i < n` | 4 | 0.2 |
| `middle`, a binary search | `lo < hi`, `d + lo = hi`, `2 * q <= d`, `mid <= lo + q` | `mid < hi` | 46 | 0.6 |
| `subslice` | `b <= len`, `d + a <= b`, `i < d` | `a + i < len` | 17 | 0.4 |
| `offset`, slices that are apart | `a + n <= b`, `i < n` | `a + i < b + j` | 4 | 0.3 |
| `chunks`, chunks that are apart | `i < j`, `x < k` | `i * k + x < j * k + y` | 12 | 0.4 |
| `chunk` | `i < q`, `j < k`, `q * k <= n` | `i * k + j < n` | 15 | 0.5 |
| `quotient` | `q * k + r <= n`, `1 <= k` | `q <= n` | 21 | 0.4 |
| `grid` | `a < n`, `b < m` | `a * m + b < n * m` | 12 | 0.4 |
| `stride`, a grid in three directions | `i < a`, `j < b`, `k < c`, `s = b * c` | `i * s + j * c + k < a * s` | 33 | 0.8 |
| `subgrid` | `x < p`, `y < q`, `u + p <= w`, `v + q <= h`, `h * w <= n` | `(v + y) * w + (u + x) < n` | 194 | 2.9 |
| `midpoint` | `lo < hi`, `hi <= n`, `n <= 2^31` | `lo + hi < 2^32` | 11 | 0.5 |
| `last_u64` | `n < 2^64 - 1` | `n + 1 <= 2^64 - 1` | 4 | 0.5 |
| `offset_u64` | `b + n * s <= 2^64`, `i < n` | `b + i * s + s <= 2^64` | 13 | 0.7 |
| `product_u32` | `x < 2^32`, `y < 2^32` | `x * y < 2^64` | 17 | 0.7 |
| `carry_u64` | `a`, `b`, `c` and `d` below 2^32 | `a * b + c + d < 2^64` | 27 | 1.1 |
| `dead_branch` | `x < 3`, `5 <= x` | `y < z` | 14 | 0.3 |

The width of a word is only a constant. A sum, a product of two halves, a midpoint
and an offset take 4 to 18 steps each for words of 8, 16, 32 and 64 bits.

A goal that does not follow often has a countermodel, which the checker can show:

| Row | Facts | Goal | Countermodel | Steps | ms |
| --- | --- | --- | --- | --- | --- |
| `midpoint_gap` | `lo < hi`, `hi <= n`, `n <= 2^31 + 1` | `lo + hi < 2^32` | `lo = 2^31`, `hi = n = 2^31 + 1` | 11 | 0.3 |
| `product_u32_gap` | `x < 2^32`, `y < 2^32` | `x * y < 2^32` | `x = y = 2^32 - 1` | 78 | 1.2 |
| `grid_gap` | `a < n`, `b <= m` | `a * m + b < n * m` | `a = 0`, `n = 1`, `b = m = 0` | 8 | 0.2 |

## What stays open

Each of these goals gets reason 3 or 4 and never a wrong answer:

| Goal | Why | What helps |
| --- | --- | --- |
| `a <= a * a` | It holds for whole numbers but not for fractions | The fact `a <= 0 or 1 <= a`. Then `square` is proved in 20 steps |
| `1 <= 0` from `2 * a <= 2 * b + 1` and `2 * b + 1 <= 2 * a` | The proof rounds between two steps | Ask for `a <= b` first and send it as a fact |
| `(i * b + j) * c + k < a * b * c` | A [row](README.md#bounds-with-products) has no product of three variables | Name `b * c`, as `stride` does |
| `x * y < 2^128` from `x < 2^64` and `y < 2^64` | The pivots need numbers beyond 176 bits, and some other proofs weights beyond 64 | Smaller bounds |
| `a + b < 2^64` from `a < 2^64` and `b < 2^64` | It is false, but a countermodel has one word for each value | The answer is open in any case |
| A goal about numbers below zero | No sort for them, [step 5](../lyren/.x/spec/13-solver.md#steps-of-linear-arithmetic) | An offset, so that the numbers are natural |
| A goal with `/`, `%`, a mask or word addition | No term for them | A name for the result and the [facts that define it](../lyren/.x/spec/13-solver.md#what-the-host-sends) |
