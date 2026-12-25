# Mathematics

[Library modules of the next dialect](README.md)

`env.std.math` holds the functions of an `f64`: whole numbers, roots, powers and
logarithms. [Angles](#angles), [complex numbers](#complex-numbers),
[vectors](#vectors) and [pairs](#pairs) have modules of their own. Each function answers
for every number, and none can fail. Where IEEE 754 has no number for an answer, as for
`sqrt (-1)`, it is a NaN.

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
$ lyren exec --next num.lyr num/f64.lyr num/wide.lyr math.lyr years.lyr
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
of `x`. Below zero a number has whole powers only. `f64.to_i64` of
`env.std.num.f64` makes a whole number an integer.

## Angles

`env.std.math.angle` holds the sine, cosine and tangent of an angle in radians, their
inverses, and the angle toward a point:

```text
$ cat bearing.lyr
let env.std.math
let env.std.math.angle

let degrees : f64 -> f64 :=
  | a -> a * 180 / math.pi

// The degrees between north and the way to a point, from -180 to 180.
let bearing : f64 -> f64 -> f64 :=
  | east north ->
    angle.toward north east
      |> degrees
      |> math.round

let main :=
  | () -> (bearing 1 1, bearing (-1) 0, angle.sin 1e22)
$ lyren exec --next num.lyr num/f64.lyr num/wide.lyr math.lyr math/angle.lyr bearing.lyr
value (45, -90, -0x1.b453ab76bf397p-1)
```

| Function | Answer |
| --- | --- |
| `sin x`, `cos x`, `tan x` | Of an angle of any size, and NaN for an infinite one |
| `asin x`, `acos x` | The angle with that sine or cosine, and NaN beyond 1 |
| `atan x` | The angle with that tangent, from `-pi / 2` to `pi / 2` |
| `toward x y` | The angle from the way to `(1, 0)` to the way to `(x, y)`, from `-pi` to `pi` |
| `quarters x` | The quarter turns in the size of an angle, modulo 4 or one more than that, and what is left of it as a [pair](#pairs) |

C calls `toward x y` `atan2 (y, x)`. It takes the point as one writes it. The number
`math.pi` is not quite half a turn, so `angle.sin math.pi` is `0x1.1a62633145c07p-53`
and not 0.

## Complex numbers

`env.std.num.complex` holds a number as a real and an imaginary part, `re` and `im`.

```text
$ cat quadratic.lyr
// The two numbers x with x^2 - 4 * x + 13 = 0.
let env.std.num.complex

let main :=
  | () -> (
    let middle   := complex.of 2 0;
    let distance := complex.sqrt (complex.of (2 * 2 - 13) 0);
    (middle |> complex.plus distance, middle |> complex.less distance)
  )
$ cd lyren/std/next
$ lyren exec --next num.lyr num/f64.lyr num/wide.lyr math.lyr math/angle.lyr \
    num/complex.lyr quadratic.lyr
value (complex (re 2, im 3), complex (re 2, im -3))
```

| Function | Answer |
| --- | --- |
| `of x y` | `x + y i` |
| `of_polar r t` | The number of the size `r` at the angle `t` |
| `plus b a`, `less b a`, `times b a`, `over b a` | `a + b`, `a - b`, `a * b` and `a / b` |
| `mirrored a` | The conjugate |
| `size a`, `direction a` | The distance to zero and the angle to the real axis |
| `sqrt a` | The root to the right of the imaginary axis, or on its upper half |
| `exp a`, `log a` | `e^a` and the logarithm whose imaginary part is `direction a` |

A product, a quotient and a root round each part once, also where its terms nearly
cancel. This holds while the parts are zero or between 2^-400 and 2^400. A quotient by
zero has two NaN parts. The functions take loans, so a number serves for several steps.

Against 100,100 answers of 80 digits each product, quotient and root was the nearest
number in both parts. `exp` was off by up to 1.92 units in the last place and the real
part of `log` by up to 1.71, since they round more than once. The parts lay between
2^-15 and 16. That is a measurement too: allow for three units.

## Vectors

`env.std.num.vector` holds an arrow in space as three parts, `x`, `y` and `z`.

```text
$ cat slope.lyr
// The normal of a triangle and the angle at its first corner.
let env.std.num.vector

let main :=
  | () -> (
    let corner := vector.of 1 1 0;
    let right  := vector.of 4 1 0 |> vector.less corner;
    let up     := vector.of 1 1 2 |> vector.less corner;
    let normal := vector.cross right up;
    (vector.between right up, vector.unit normal)
  )
$ cd lyren/std/next
$ lyren exec --next num.lyr num/f64.lyr num/wide.lyr math.lyr math/angle.lyr \
    num/vector.lyr slope.lyr
value (0x1.921fb54442d18p+0, some (vector (x 0, y -1, z 0)))
```

| Function | Answer |
| --- | --- |
| `of x y z` | The vector of these parts |
| `plus b a`, `less b a`, `by k a` | `a + b`, `a - b` and `k` times `a` |
| `dot a b` | The inner product, 0 at a right angle |
| `cross a b` | The vector at a right angle to both, as long as the area between them |
| `size a` | The length |
| `unit a` | The vector of size 1 in that direction, or `none` for the zero vector |
| `between a b` | The angle between two vectors, from 0 to pi |

An inner product, a size and each part of `cross` and `unit` round once, also where
their terms nearly cancel. This holds while the parts are zero or between 2^-400 and
2^400. `between` rounds more than once: it was off by up to 2.3 units in the last place
in 21,000 answers, a quarter of them for nearly parallel vectors.

Vectors of other lengths and matrices are not here. A type of an array has no name yet,
and a native program has no record that holds one.

## Accuracy

Rounding alone costs up to half a unit in the last place. `round`, `floor`, `ceil`,
`truncate` and `remainder` are exact, and `sqrt` is always the nearest number. The
others were compared with 200,000 answers of 60 digits or more each: numbers of every
size, subnormal ones, and those next to 1 and to the ends of the range. The
greatest error of each was 0.5000 units, so at most a few of its 200,000 answers were
not the nearest number. It was 0.5031 units for the functions of angles, whose
arguments go up to the greatest number and lie next to multiples of `pi / 2`, and
some 20 in 200,000 answers were not the nearest. That is a measurement and no proof.
Allow for one unit.

The digits come from pairs of numbers, see below, and from published methods:

- `sqrt` takes steps of Newton and then tests on which side of the middle between
  two numbers the root lies. `cbrt` takes steps of Halley and one with a pair.
- `exp` takes out multiples of the logarithm of 2 in three parts, after Cody and
  Waite, and sums Taylor's series.
- `sin`, `cos` and `tan` take quarter turns out after Payne and Hanek. That needs
  1,152 bits of `2 / pi`, which a program computed with whole numbers for this
  table. Then they sum Taylor's series.
- `atan` takes the angle of the nearest eighth out and sums the series of the rest.
  `asin`, `acos` and `toward` ask it for the angle of a quotient of pairs.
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
$ lyren exec --next num.lyr num/f64.lyr num/wide.lyr thirds.lyr
value (0x1p-54, 0x1p-55, (0x1.5555555555555p-2, 0x1.5555555555555p-56))
```

| Function | Answer |
| --- | --- |
| `sum x y`, `product x y` | The exact sum and product of two `f64`, after Knuth and Dekker |
| `of_u64 n` | A whole number, exactly |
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
15,000 or 5,000 of them. The reference evaluator has room for
two hundred calls of `power` in a run and for more of the others.

## Tests

[edges.lyr](../../../tests/next/math/edges.lyr) holds each function at both zeros, a
NaN, infinite numbers and both ends of the range.
[many.lyr](../../../tests/next/math/many.lyr) and
[beside.lyr](../../../tests/next/math/beside.lyr) compare 13,900 answers with those of
Python's `decimal` module, [pairs.lyr](../../../tests/next/math/pairs.lyr) 1,500 pairs
with exact fractions, and [laws.lyr](../../../tests/next/math/laws.lyr) checks eight
laws. [angles.lyr](../../../tests/next/math/angles.lyr) compares 2,460 answers with
sums of 300 bits. The [transcript](../../../tests/next/math/transcript.txt) runs them
as native programs. For complex numbers
[many.lyr](../../../tests/next/complex/many.lyr) compares 1,200 products, quotients and
roots with fractions and 80 digits,
[edges.lyr](../../../tests/next/complex/edges.lyr) each function on the axes and at the
ends of the range, and a [transcript](../../../tests/next/complex/transcript.txt) runs
them. The [vectors](../../../tests/next/vector/transcript.txt) have the same three, with
1,200 answers of 300 random pairs.
