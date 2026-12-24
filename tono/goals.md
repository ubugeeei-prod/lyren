# Goals of a program

[Tono](README.md) · [Bounds](bounds.md) · [Tono and the Lyren kernel](kernel.md)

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
| `offset`, slices that are apart | `a + n <= b`, `i < n` | `a + i < b + j` | 4 | 0.2 |
| `chunks`, chunks that are apart | `i < j`, `x < k` | `i * k + x < j * k + y` | 12 | 0.4 |
| `chunk` | `i < q`, `j < k`, `q * k <= n` | `i * k + j < n` | 15 | 0.5 |
| `quotient` | `q * k + r <= n`, `1 <= k` | `q <= n` | 21 | 0.4 |
| `grid` | `a < n`, `b < m` | `a * m + b < n * m` | 12 | 0.4 |
| `stride`, a grid in three directions | `i < a`, `j < b`, `k < c`, `s = b * c` | `i * s + j * c + k < a * s` | 33 | 0.8 |
| `subgrid` | `x < p`, `y < q`, `u + p <= w`, `v + q <= h`, `h * w <= n` | `(v + y) * w + (u + x) < n` | 194 | 2.9 |
| `dead_branch` | `x < 3`, `5 <= x` | `y < z` | 14 | 0.3 |

## Signed numbers

A signed variable is an [integer](bounds.md#naturals-and-integers). It has no bound
of its own, so the checker sends the range of its type as facts, `-128 <= x` and
`x <= 127` for `x : i8`.

| Row | Facts | Goal | Steps | ms |
| --- | --- | --- | --- | --- |
| `signed_index` | `0 <= i`, `i < n` | `i + 1 <= n` | 6 | 0.2 |
| `steps_int` | `i < j`, `0 <= k` | `i * k + k <= j * k` | 10 | 0.3 |
| `half_int`, a midpoint | `lo <= hi`, `2 * h <= hi - lo`, `hi - lo < 2 * h + 2` | `lo + h <= hi` | 12 | 0.4 |
| `size_i8`, an absolute value | `x : i8`, `x < 0 or a = x`, `0 <= x or a = -x` | `a <= 128` | 75 | 1.2 |
| `product_i32` | `x : i32`, `y : i32` | `x * y <= 2^62` | 36 | 1.0 |
| `product_i64` | `x : i64`, `y : u64` | `x * y < 2^127` | 47 | 1.9 |
| `negate_i64` | `x : i64`, `x < -2^63 or -2^63 < x` | `-x <= 2^63 - 1` | 27 | 2.4 |

## Results that fit a word

Tono knows no width. The checker sends the ranges of the operands and asks for the
range of the exact result. If the result is in the range of the type, the operation on
words gives the same number. These goals are proved for each width w of 8, 16, 32
and 64 bits, in at most 2 ms:

| Operation | Facts | Goal | Steps |
| --- | --- | --- | --- |
| `i + 1` | `i < n`, `n < 2^w` | `i + 1 < 2^w` | 4 to 7 |
| `lo + hi` | `lo < hi`, `hi < 2^(w - 1)` | `lo + hi < 2^w` | 4 to 8 |
| `a * b` | `a` and `b` below `2^(w / 2)` | `a * b < 2^w` | 17 |
| `a * b + c + d`, a step of a long product | All four below `2^(w / 2)` | `a * b + c + d < 2^w` | 27 |
| `b + i * s`, an address | `b + n * s <= 2^w`, `i < n` | `b + i * s + s <= 2^w` | 13 |
| The quotient `q` of `n` by `k` | `q * k + r <= n`, `r < k`, `n < 2^w` | `q < 2^w` | 13 to 27 |
| `a + b`, signed | Both at least `-2^(w - 2)` and below `2^(w - 2)` | `-2^(w - 1) <= a + b`, `a + b < 2^(w - 1)` | 13 each |
| `a - b`, signed | Both at least 0 and below `2^(w - 1)` | `-2^(w - 1) <= a - b` | 13 |
| `a * b`, signed | Both at least `-2^(w / 2 - 1)` and below `2^(w / 2 - 1)` | `-2^(w - 1) <= a * b`, `a * b < 2^(w - 1)` | 33 to 46 |
| `-a` | `-2^(w - 1) < a` | `-a < 2^(w - 1)` | 4 |

A product of two words of any of these types also gets its exact bounds, for example
`x * y < 2^128` from `x < 2^64` and `y < 2^64`. The rows `product_u32`, `carry_u64`,
`offset_u64`, `midpoint`, `last_u64`, `wide_u64` and `quotient_u64` fix some of these
goals.

## Countermodels

A goal that does not follow often has values that show it, for example those with which
an operation overflows:

| Row | Facts | Goal | Countermodel | Steps | ms |
| --- | --- | --- | --- | --- | --- |
| `next_u64_gap` | `x < 2^64` | `x + 1 < 2^64` | `x = 2^64 - 1` | 4 | 0.7 |
| `midpoint_gap` | `lo < hi`, `hi <= n`, `n <= 2^31 + 1` | `lo + hi < 2^32` | `lo = 2^31`, `hi = n = 2^31 + 1` | 11 | 0.8 |
| `product_u32_gap` | `x < 2^32`, `y < 2^32` | `x * y < 2^32` | `x = y = 2^32 - 1` | 78 | 1.1 |
| `product_i32_gap` | `x : i32`, `y : i32` | `x * y < 2^62` | `x = y = -2^31` | 36 | 0.6 |
| `negate_i64_gap` | `x : i64` | `-x <= 2^63 - 1` | `x = -2^63` | 6 | 0.7 |
| `size_i8_gap` | Those of `size_i8` | `a <= 127` | `x = -128`, `a = 128` | 63 | 0.7 |
| `signed_low` | `i < 4` | `0 <= i` | `i = -1` | 4 | 0.1 |
| `grid_gap` | `a < n`, `b <= m` | `a * m + b < n * m` | `a = 0`, `n = 1`, `b = m = 0` | 8 | 0.2 |

## What stays open

Each of these goals gets reason 1, 3 or 4 and never a wrong answer:

| Goal | Why | What helps |
| --- | --- | --- |
| `a <= a * a` | It holds for whole numbers but not for fractions | The fact `a <= 0 or 1 <= a`. Then `square` is proved in 20 steps |
| `1 <= 0` from `2 * a <= 2 * b + 1` and `2 * b + 1 <= 2 * a` | The proof rounds between two steps | Ask for `a <= b` first and send it as a fact |
| `2 * x * y <= x * x + y * y` | The proof needs the square of `x - y`, and search multiplies only facts | The fact `x <= y or y <= x` |
| `(i * b + j) * c + k < a * b * c` | A [row](bounds.md#rule-11) has no product of three variables | Name `b * c`, as `stride` does |
| `a * b < 2^64` from `a < 2^64` and `b < 2^64` | It is false, but search tries no such large values for two variables | The answer is open in any case |
| A goal with `/`, `%`, a mask or word addition | No term for them | A name for the result and the [facts that define it](../lyren/.x/spec/13-solver.md#what-the-host-sends) |
