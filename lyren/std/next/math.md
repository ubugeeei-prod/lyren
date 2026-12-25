# Mathematics

[Library modules of the next dialect](README.md)

`env.std.math` holds the functions of an `f64`: whole numbers, roots, powers and
logarithms. Each one answers for every number, and none can fail. Where IEEE 754
has no number for an answer, as for `sqrt (-1)`, it is a NaN.

```text
$ cat years.lyr
let env.std.math

// How many years an amount takes to double at a yearly rate.
let doubled : f64 -> f64 :=
  | rate -> math.log 2 / math.log1p rate |> math.ceil

let main :=
  | () -> (
    doubled 0.03,
    math.hypot 3 4,
    (-7) |> math.remainder 2.5
  )
$ cd lyren/std/next
$ lyren exec --next num/float.lyr num/wide.lyr math.lyr years.lyr
value (24, 5, -2)
```

| Function | Answer |
| --- | --- |
| `pi`, `e` | The nearest `f64` of each |
| `round x` | The nearest whole number, and the even one of two |
| `floor x`, `ceil x`, `truncate x` | The next whole number down, up and toward zero |
| `remainder y x` | What `x / y` leaves once the quotient lost its fraction, exactly and with the sign of `x` |
| `sqrt x`, `cbrt x` | The square root and the cube root |
| `hypot x y` | The length of the way to the point `(x, y)`, also where a square would leave the range |
| `exp x`, `expm1 x` | `e^x`, and `e^x - 1` with all digits near 0 |
| `log x`, `log2 x`, `log10 x` | The logarithm to the base `e`, 2 and 10 |
| `log1p x` | The logarithm of `1 + x` with all digits near 0 |
| `power y x` | `x^y`, as in `x \|> power y` |
| `sinh`, `cosh`, `tanh`, `asinh`, `acosh`, `atanh` | The hyperbolic functions and their inverses |

The number that a pipeline carries comes last, so `x |> math.power 2` is the square
of `x`. Below zero a number has whole powers only. `float.to_i64` of
`env.std.num.float` makes a whole number an integer.

## Accuracy

Rounding alone costs up to half a unit in the last place. `round`, `floor`, `ceil`,
`truncate` and `remainder` are exact, and `sqrt` is always the nearest number. The
others were compared with 200,000 answers of 60 digits or more each: numbers of every
size, subnormal ones, and those next to 1 and to the ends of the range. The
greatest error of each was 0.5000 units, so at most a few of its 200,000 answers were
not the nearest number. That is a measurement and no proof. Allow for one unit.

The digits come from pairs of numbers, see below, and from published methods:

- `sqrt` takes steps of Newton and then tests on which side of the middle between
  two numbers the root lies. `cbrt` takes steps of Halley and one with a pair.
- `exp` takes out multiples of the logarithm of 2 in three parts, after Cody and
  Waite, and sums Taylor's series.
- `log` sums the series of the inverse hyperbolic tangent. `power` and the
  hyperbolic functions are made of both with pairs in between.

## Pairs

`env.std.num.wide` holds a number as two `f64` whose sum it is. That is 106 bits,
enough to round once at the end of a calculation.

```text
$ cat thirds.lyr
let env.std.num.wide

let main :=
  | () -> (
    f64 0.1 + 0.2 - 0.3,
    wide.sum 0.1 0.2
      |> wide.less (0.3, 0)
      |> wide.near,
    (1, 0) |> wide.over (3, 0)
  )
$ lyren exec --next num/float.lyr num/wide.lyr thirds.lyr
value (0x1p-54, 0x1p-55, (0x1.5555555555555p-2, 0x1.5555555555555p-56))
```

| Function | Answer |
| --- | --- |
| `sum x y`, `product x y` | The exact sum and product of two `f64`, after Knuth and Dekker |
| `plus y x`, `less y x`, `times y x`, `over y x` | `x + y`, `x - y`, `x * y` and `x / y` of pairs |
| `by c x` | `x` times a power of two |
| `root x` | The square root of a pair that is not below zero |
| `step z c s` | `c + z * s`, a step of Horner's rule |
| `near x` | The nearest `f64` |
| `rounded n x` | The nearest `f64` to `x * 2^n` for an `x` from 1/2 up to 4, also a subnormal one |

A sum and a product are within one part in 2^104, a quotient and a root within
two. This holds while the numbers and the answer stay between 2^-400 and 2^400 or
are zero. There is no infinite pair.

## Cost

The functions allocate nothing. A native program does its arithmetic of `f64` in
software so far. So a call of `sqrt` takes about 25 microseconds, one of `exp` or
`log` 70 and one of `power` 220, and the fuel of a program ends after some 40,000,
15,000 or 5,000 of them. The reference evaluator has room for two or three calls in
a run.

## Tests

[edges.lyr](../../../tests/next/math/edges.lyr) holds each function at both zeros, a
NaN, infinite numbers and both ends of the range.
[many.lyr](../../../tests/next/math/many.lyr) and
[beside.lyr](../../../tests/next/math/beside.lyr) compare 13,900 answers with those of
Python's `decimal` module, [pairs.lyr](../../../tests/next/math/pairs.lyr) 1,500 pairs
with exact fractions, and [laws.lyr](../../../tests/next/math/laws.lyr) checks eight
laws. The [transcript](../../../tests/next/math/transcript.txt) runs them as native
programs.
