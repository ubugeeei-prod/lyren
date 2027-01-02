# Floating numbers

`env.std.num.f64` tells what an `f64` is made of. It answers for every number,
and what has no answer gives `none`.

```text
$ cat sum.lyr
let env.std.num.f64

let sum := f64 0.1 + 0.2

let main :=
  | () -> (
    f64.split 10,
    sum |> f64.near 1 0.3,
    2.5 |> f64.to_i64,
    sum |> f64.to_f32
  )
$ lyr exec sum.lyr
value (some (0x1.4p+0, 3), true, none, 0x1.333334p-2)
```

| Function | Answer |
| --- | --- |
| `class_of x` | `nan`, `infinite`, `normal`, `subnormal` or `zero` |
| `sign_of x`, `signed s x` | `minus` or `plus`, also of a zero, and the number with that sign |
| `split x` | The digits from 1 up to 2 with the sign of `x`, and the power of two beside them |
| `scale n x` | `x * 2^n`, rounded once |
| `above x`, `below x` | The next number up and the next one down |
| `steps x y` | How many numbers one passes from `x` to `y`, `none` with a NaN |
| `near n x y` | Whether `y` is at most `n` steps from `x` |
| `of_i64 n`, `of_u64 n`, `of_f32 x` | The nearest `f64`, which is always `x` itself for an `f32` |
| `to_i64 x`, `to_u64 x` | The signed or unsigned integer that `x` is, or `none` |
| `to_f32 x` | The nearest `f32` |
| `shown x` | A text with the fewest digits that read back as `x`, as in `0.1`, `1e+21`, `-0`, `inf` and `nan` |

These laws hold for every finite number:

- `scale n m` is `x` for the `m` and the `n` that `split x` gives.
- `below (above x)` is `x`, up to the sign of a zero, and `steps x (above x)` is
  `some 1`.
- `to_f32 (of_f32 y)` is `y`, and `to_i64 (of_i64 n)` is `some n` where 53 bits
  hold `n`.
- [`f64.parse`](parse.md#the-numbers-of-a-type) recovers every finite `x`
  from `shown x`, including the sign of zero. It rejects `nan`, `inf` and
  `-inf`. See [numbers in text](../.x/spec/15-numeric.md#numbers-in-text).

`near` counts numbers and not a distance, so it means the same for tiny and for
huge ones. It suits a test whose rounding is known. For a measured value compare
the difference with what the measurement allows.

Three programs show it: the [edges](../../tests/elaboration/floats/float_edges.lyr) of `f64`,
the [scales, steps and conversions](../../tests/elaboration/floats/float_moves.lyr), both
against Python's `math` module, and the [laws](../../tests/elaboration/floats/float_laws.lyr) on
2,000 numbers each. [shown_many.lyr](../../tests/elaboration/floats/shown_many.lyr) writes
150,000 numbers with the digits that Node gives them.
[float_of_i64.lyr](../../tests/elaboration/floats/float_of_i64.lyr) checks numbers near
powers of two and halfway between consecutive floats. Two other conversions and
Python's `float` give the same bits for all 2,118 inputs.

Three more try `f64.parse`. [float_parse.lyr](../../tests/elaboration/floats/float_parse.lyr)
reads a text for each way to a number, and Python's `float` gives the same bits.
[float_drawn.lyr](../../tests/elaboration/floats/float_drawn.lyr) holds 15,000 drawn texts
against the path that reads every digit with whole numbers of many words, and
[float_table.lyr](../../tests/elaboration/floats/float_table.lyr) rebuilds the powers of
five that the faster path multiplies with. The
[transcript](../../tests/elaboration/floats/transcript.txt) runs all of them as native
programs, and `float_parse.lyr` in the evaluator too.

## Unsigned counts

Use `f64.of_u64` to report a [counter](../../tests/elaboration/floats/counters.lyr)
even after it passes the greatest signed integer. The conversion rounds
once to nearest, with ties to even. It puts the two halves above powers
of two and removes the offsets exactly before adding them.

`f64.to_u64` accepts only whole numbers from zero up to but excluding
2^64. Both signs of zero give `some 0`. A fraction, a negative number,
an infinity or a NaN gives `none`. At and above 2^52, use the exponent
to recover the trailing zeros of the whole number.

| Count | Reported value | Count read back |
| --- | --- | --- |
| 2^63 | 2^63 | `some 9223372036854775808` |
| 2^63 + 1024 | 2^63 | `some 9223372036854775808` |
| 2^63 + 1025 | 2^63 + 2048 | `some 9223372036854777856` |
| 2^64 - 1 | 2^64 | `none` |

For [larger integers](big.md), `big.near` takes the leading 64 bits.
Any set bit below that word sets its last bit, so a discarded digit
can still [break a tie](../../tests/stdlib/num/big/word_rounding.lyr).
