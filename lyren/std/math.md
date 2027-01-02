# Mathematics

[Standard library modules](modules.md)

`env.std.math` provides total, non-failing `f64` operations (rounding, roots, powers, logarithms, hyperbolic functions); out-of-domain IEEE 754 results return NaN (e.g., `sqrt (-1)`). [Angles](#angles), [complex numbers](#complex-numbers), [vectors](#vectors), and [pairs](#pairs) live in dedicated modules.

```text
$ cat years.lyr
let env.std.math
let doubled : f64 -> f64 := | rate -> math.log 2 / math.log1p rate |> math.ceil
let main := | () -> (doubled 0.03, math.hypot 3 4, (-7) |> math.remainder 2.5)
$ lyr exec years.lyr
value (24, 5, -2)
```

| Function | Behavior |
| --- | --- |
| `pi`, `e` | Nearest `f64` to each constant |
| `round x`, `floor x`, `ceil x`, `truncate x` | Nearest even, down, up, and toward-zero integer `f64` |
| `remainder y x` | Exact remainder of `x / y` after truncating the quotient, with sign of `x` |
| `sqrt x`, `cbrt x` / `hypot x y` | Square root, cube root / overflow- and underflow-safe distance to `(x, y)` |
| `exp x`, `expm1 x` / `log`, `log2`, `log10`, `log1p` | `e^x`, accurate `e^x - 1` near 0 / logs (`e`, 2, 10) and accurate `ln(1 + x)` near 0 |
| `power y x` | `x^y` (`x \|> math.power 2` squares `x`; negative bases allow whole exponents only) |
| `sinh`, `cosh`, `tanh`, `asinh`, `acosh`, `atanh` | Hyperbolic functions and inverses |

Convert whole `f64` results with `f64.to_i64` in `env.std.num.f64`. `math.hypot` avoids spurious underflow/overflow (e.g., `(3 * 2^-1074, 4 * 2^-1074)` gives `5 * 2^-1074`; see [hypot.lyr](../../tests/stdlib/math/hypot.lyr) for spacing transitions and midpoints).

## Angles

`env.std.math.angle` operates in radians:

```text
$ cat bearing.lyr
let env.std.(math, math.angle)
let degrees : f64 -> f64 := | a -> a * 180 / math.pi
let bearing : f64 -> f64 -> f64 := | east north -> angle.toward north east |> degrees |> math.round
let main := | () -> (bearing 1 1, bearing (-1) 0, angle.sin 1e22)
$ lyr exec bearing.lyr
value (45, -90, -0x1.b453ab76bf397p-1)
```

| Function | Behavior |
| --- | --- |
| `sin x`, `cos x`, `tan x` | Any finite angle (NaN for infinity) |
| `asin x`, `acos x`, `atan x` | Inverse trig (`asin`/`acos` return NaN for `\|x\| > 1`; `atan` returns `[-pi/2, pi/2]`) |
| `toward x y` | Angle from `(1, 0)` to `(x, y)` in `[-pi, pi]` (argument order `(x, y)`, unlike C `atan2(y, x)`) |
| `quarters x` | Quarter-turn count (`mod 4` or `+ 1`) and remainder as a [pair](#pairs) |

Because `math.pi` is rounded, `angle.sin math.pi` is `0x1.1a62633145c07p-53`, not `0`. Even when slope falls halfway between subnormals—e.g., `(2, 3 * u)` with least positive `f64` `u` has slope `1.5 * u`—its angle is slightly smaller, so `angle.toward` and `complex.direction` both return `u` ([shallow.lyr](../../tests/stdlib/math/shallow.lyr)).

## Complex numbers

`env.std.num.complex` stores `re` and `im` (`f64`) and takes loans so values can be reused across steps.

```text
$ cat quadratic.lyr
let env.std.num.complex
let main := | () -> (
  let middle := complex.of 2 0;
  let distance := complex.sqrt (complex.of (2 * 2 - 13) 0);
  (middle |> complex.plus distance, middle |> complex.less distance)
)
$ lyr exec math/angle.lyr num/complex.lyr quadratic.lyr
value (complex (re 2, im 3), complex (re 2, im -3))
```

| Function | Behavior |
| --- | --- |
| `of x y` / `of_polar r t` | `x + y i` / polar form |
| `plus b a`, `less b a`, `times b a`, `over b a` | `a + b`, `a - b`, `a * b`, `a / b` |
| `mirrored a` / `size a`, `direction a` | Conjugate / magnitude and argument |
| `sqrt a` / `exp a`, `log a` | Principal root (right/upper half-plane) / `e^a` and principal log (`im = direction a`) |

- For finite inputs, products and quotients keep intermediate products at their own scales and round each part once (dividing the smallest nonzero complex number by itself yields `1`; division by zero gives `(NaN, NaN)`). Close ties compare the numerator against midpoint times squared divisor norm—e.g., for `t = 2^-27`, `re((1 - t³ i)/(1 + t i)) = 1 - 2^-54`, where one extra bit in the imaginary numerator breaks the tie ([range.lyr](../../tests/stdlib/complex/range.lyr), [norm.lyr](../../tests/stdlib/complex/norm.lyr)).
- `sqrt` handles any finite magnitude ([scaled_roots.lyr](../../tests/stdlib/complex/scaled_roots.lyr)), rounding each part once when parts are 0 or in `[2^-400, 2^400]`; the smaller component uses the original imaginary part so e.g. `sqrt(2^1000 + 2^-500 i)` rounds to `2^500 + 2^-1001 i`.
- `log` rescales overflowing or subnormal magnitudes so even `(f64::MAX, f64::MAX)` has a finite real log ([log_range.lyr](../../tests/stdlib/complex/log_range.lyr)).
- Measurement against 100,100 80-digit references (parts in `[2^-15, 16]`): `times`, `over`, `sqrt` were correctly rounded; `exp` reached 1.92 ULP and `re(log)` 1.71 ULP (multi-rounding; allow 3 ULP).

## Vectors

`env.std.num.vector` holds 3D `f64` vectors (`x`, `y`, `z`). Arbitrary-length vectors await named array types and records containing arrays in native code.

```text
$ cat slope.lyr
let env.std.num.vector
let main := | () -> (
  let corner := vector.of 1 1 0;
  let right := vector.of 4 1 0 |> vector.less corner;
  let up := vector.of 1 1 2 |> vector.less corner;
  (vector.between right up, vector.unit (vector.cross right up))
)
$ lyr exec math/angle.lyr num/vector.lyr slope.lyr
value (0x1.921fb54442d18p+0, some (vector (x 0, y -1, z 0)))
```

| Function | Behavior |
| --- | --- |
| `of x y z` / `plus b a`, `less b a`, `by k a` | Construct / `a + b`, `a - b`, `k * a` |
| `dot a b` / `cross a b` | Inner product / cross product |
| `size a` / `unit a` / `between a b` | Length / unit vector (or `none` for zero) / angle in `[0, pi]` (0 if either is zero) |

- For finite inputs, `size`, `unit`, `dot`, and each component of `cross` round once. `unit` still succeeds when length overflows (e.g., scaling `(3, 4, 5)` by least positive `f64` or `7 * 2^1019`, [range.lyr](../../tests/stdlib/vector/range.lyr)); `dot`/`cross` survive massive cancellation (e.g., `2^1800 - 2^1800 + 3` or two half-subnormal products summing to a subnormal, [areas.lyr](../../tests/stdlib/vector/areas.lyr)).
- For parts 0 or in `[2^-400, 2^400]`, coordinates split into pairs; outside that range, exponents stay separate and signed 54-bit blocks sum top-down (three tails shift a block by `< 3` units, continuing through cancellation or near midpoints via shared [columns.lyr](num/columns.lyr)).
- `between` scales each vector independently (invariant from least positive `f64` to `2^1023`, [corner.lyr](../../tests/stdlib/vector/corner.lyr)); across 65,536 finite pairs (including near-parallel), max error was <= 2 ULP.

## Matrices

`env.std.num.matrix` stores dynamically sized `f64` matrices in row-major order inside a `vec` (0-indexed rows/columns). Tested in [tables.lyr](../../tests/stdlib/math/tables.lyr).

```text
$ cat turn.lyr
let env.std.num.matrix
let main := | () -> with attempt
  let points := matrix.made 2 2 (| (i : u32) (j : u32) -> [1, 4, 2, 5][i * 2 + j & 3])
  let turn   := matrix.made 2 2 (| (i : u32) (j : u32) -> [0, -1, 1, 0][i * 2 + j & 3])
  match turn |> matrix.times points with
    | ok made -> (matrix.shape made, matrix.at 0 1 made, matrix.at 1 1 made)
    | err e   -> (e.left, none, none)
$ lyr exec turn.lyr
value ok ((2, 2), some -5, some 4)
```

| Function | Behavior |
| --- | --- |
| `made m n f` / `shape a` / `at i j a` | Build `m x n` matrix / `(m, n)` / `option f64` |
| `plus b a`, `times b a` / `turned a` | `a + b`, `a * b` (left-to-right stepwise rounding) or `err mismatch` (`left`, `right` shapes) / transpose |

## Slopes

Automatic and symbolic differentiation without finite-difference step sizes: `env.std.num.dual` (non-allocating forward-mode `(value, slope)`) and `env.std.math.term` (allocating expression tree with reverse-like evaluation and pretty-printing).

```text
$ cat slopes.lyr
let env.std.(math.term, math.term.(name, number), num.dual, num.dual.(dual, still))
let up : dual -> dual := | x ->
  x |> dual.times x |> dual.plus (still 3 |> dual.times x) |> dual.plus (still 1)
let main := | () -> with attempt
  let formula := name "x" |> term.times (name "x")
    |> term.plus (number 3 |> term.times (name "x")) |> term.plus (number 1)
  (dual.derived up 2, term.slope "x" (| (_ : str) -> f64 2) formula, term.shown formula)
$ lyr exec slopes.lyr
value ok ((11, 7), 7, "x * x + 3 * x + 1")
```

| Module | Functions |
| --- | --- |
| `dual` | `still x` (slope 0), `moving x` (slope 1), `plus`/`less`/`times`/`over`, `wide_times`/`wide_over` (extra-precision slope), `through v s x` (chain rule for external `f64` functions, e.g., `through (angle.sin x.value) (angle.cos x.value)`), `derived f x` |
| `term` | `number x`, `name n`, `plus`/`less`/`times`/`over`, `value at t`, `slope n at t` (evaluates values once then propagates down), `shown t` (preserves grouping, e.g., `a + (b + c) = 0` vs `a + b + c = 1` at `a = 2^54, b = -2^54, c = 1` in [grouping.lyr](../../tests/stdlib/math/grouping.lyr)) |

By default both round stepwise as `f64`. When slope products nearly cancel, `wide_times` and `wide_over` scale finite operands by powers of two, retain low parts in `u*y + x*v` or `(u*y - x*v)/(y*y)`, and round the slope once (ties to even; integer-product tie-break for quotients; stepwise fallback for zero divisor or nonfinite inputs). Examples in [dual_slopes.lyr](../../tests/stdlib/math/dual_slopes.lyr): for `h = 2^-52` at `x = 1`, `(x*(1+h)-h)/(x-h)` recovers `-h²/(1-h)²` instead of `0`; with least positive `t`, `y = 2^53 + 2`, `u = (2^52 + 1)*t` at `x = 0`, `(t + u*x)/(y - t*x)` has slope `t/2 + (t/y)²` rounding to `t` (or `0` with `+`). See also [formulas.lyr](../../tests/stdlib/math/formulas.lyr).

## Digits of pi

`env.std.math.pi.digits n` returns the nearest [big integer](big.md) to `pi * 2^(n - 2)` rounded once at precision `n` (e.g., `pi.digits 23 = 6588397`, whereas re-rounding `f32`'s 24 digits gives `6588398`; `pi.digits 24 |> big.near |> f64.scale (-22)` gives `f32` pi). [pi.lyr](math/pi.lyr) uses binary splitting on the Chudnovsky series starting with 8 guard bits and doubling until the interval rounds uniquely, failing with `oom` if `2^30` guard bits still leave ambiguity ([pi_large.lyr](../../tests/stdlib/math/pi_large.lyr) includes a case requiring two doublings).

## Accuracy

`round`, `floor`, `ceil`, `truncate`, and `remainder` are exact; `sqrt` uses single-lane IEEE `sqrt` (correctly rounded). Against >= 200,000 >= 60-digit references per function (spanning subnormals, near-1, and range extremes): max measured error was `0.5000` ULP for non-trig functions and `0.5031` ULP for trig functions (up to `f64::MAX` and near multiples of `pi / 2`, ~20 non-nearest in 200,000). These are measurements, not proofs; allow 1 ULP.

Methods (using [pairs](#pairs)):
- `cbrt`: polynomial estimate + midpoint-cube tie check.
- `exp`: 3-part Cody-Waite `ln 2` reduction + Taylor series.
- `sin`, `cos`, `tan`: 3-part Cody-Waite quarter-turn reduction up to `2^20`, Payne-Hanek fallback (1,152 bits of `2 / pi`) near `pi / 2` multiples, eighth-turn boundaries, and larger angles, then Taylor series.
- `atan`: nearest-eighth reduction + series; `asin`, `acos`, `toward` call `atan` on pair quotients.
- `log`: `atanh` series; general `power` and hyperbolic functions combine `log` and `exp` via pairs.

### Powers

For [small integer exponents](math/powers.lyr) (`<= 34`), separate the power of two from the base significand, square with pairs, take reciprocals before scaling for negative exponents, and round once at subnormal spacing. Why stop at 34: a midpoint has <= 54 bits, and `3^35` already exceeds that; powers of two only tie at `2^-1075`. For fractional exponents `p / 2^j`, if rounding is uncertain, check whether `j` exact square roots exist by exact squaring; otherwise fall back to general `power` (e.g., `262143^3 = 18014192351838207`, where [volumes.lyr](../../tests/stdlib/math/volumes.lyr) rounds edge/face calculations to `18014192351838208`; see [power_ties.lyr](../../tests/stdlib/math/power_ties.lyr)).

### Single numbers first

Before falling back to pairs, `exp`, `expm1`, `log`, `log2`, `log10`, `log1p`, general `power`, `cbrt`, hyperbolic functions/inverses, `asin`, `acos`, `atan`, and `toward` query [env.std.math.single](math/single.lyr), while `sin`, `cos`, `tan` query [env.std.math.wave](math/wave.lyr). Each computes an `f64` sum plus an error bound ("doubt"); if both ends of the interval round to the same `f64`, that result is returned directly (otherwise pairs run—1 to 30 per 1,000 inputs, 1 in 10,000 for `cbrt`, higher near cancellations like `power` near 1 or `log1p` near `2^-6`).

- `exp` / `log`: `2^n c (1 + r + v)` (`16` values `c = 2^(j/16)`, `|r| <= ln 2 / 32`) and `k ln 2 - log c + log(1 + r)` (`64` fractions `c` of `128`), with pair tables and exact split products (7/26-bit factors vs 26+27-bit halves); doubt is `2^-50 r^2` (`exp`) and `2^-51` (`log`), `<= 2^-61` relative.
- `expm1`, hyperbolic functions, `power`: exact sum/product on top of `exp`/`log` (dedicated series near 0 for `expm1`/`sinh` with exact `x^2 / 2`); `asinh`/`acosh`/`atanh` use `log1p` of a pair built via exact sums, one quotient, one `sqrt`, and exact residual products.
- `atan`, `asin`, `acos`, `toward`: eighth-table reduction (`|rest| <= 1/16`, `pi/2 - atan(1/x)` above 1), doubt `2^-50 * rest^3`.
- `sin`, `cos`, `tan`: quarter-turn reduction to `t + x` (51 table entries at `1/64` multiples stored as multiple of `2^-27` + tail, `|x| <= 2^-7`), exact product with top 26 bits of `x`, short series for `cos x - 1` and `sin x - x`, doubt `2^-63`; `tan` uses quotient + exact residual.
- `cbrt`: exponent `3k + r`, degree-4 polynomial, multiply by `2^(r/3)`, exact cube of top 17 bits, `w` (`|w| < 2^-13`), `(1 + w)^(1/3)` series, doubt `2^-50 * series + 2^-75`, exact `2^k` scaling. Close cases ([cube_roots.lyr](../../tests/stdlib/math/cube_roots.lyr)) do one Halley step + pair correction and compare against exact 3x18-bit-column cubes of adjacent midpoints (`odd / 2^53`).

Validation (measurement, not proof): compared against 500-bit `mpmath` on >= 300,000 inputs each—none exceeded half its doubt and every accepted fast-path answer was correctly rounded. Compared against pairs-only: 11 differences in 9.5 billion inputs for the first 10 functions (5 `log`, 4 `log1p`, 1 `log2`, 1 `power`, all improving 0.50000 -> 0.49999 ULP); 0 differences across 135–210M inputs for the 7 inverses and 258M/210M for `tan`/`cbrt`; 2,749 (`sin`) and 2,129 (`cos`) improvements in 258M inputs (pairs up to 0.5023 ULP -> correctly rounded). Wasm x86-64 speedups vs pairs: 4–6x (`exp`/logs), 4x (`power`/`expm1`/hyperbolics), ~2x (`asin`/`acos`/`atan`/`toward`), 5/3x (`cbrt`), 3/2x (`tan`), 10/7x (`sin`/`cos`).

## Pairs

`env.std.num.wide` represents a ~106-bit number as a normalized pair of `f64` values (`hi + lo`).

```text
$ cat thirds.lyr
let env.std.num.wide
let main := | () -> (
  f64 0.1 + 0.2 - 0.3,
  wide.sum 0.1 0.2 |> wide.less (0.3, 0) |> wide.near,
  (1, 0) |> wide.over (3, 0)
)
$ lyr exec thirds.lyr
value (0x1p-54, 0x1p-55, (0x1.5555555555555p-2, 0x1.5555555555555p-56))
```

| Function | Behavior |
| --- | --- |
| `sum x y`, `product x y` / `of_u64 n` | Exact `f64` sum/product (Knuth/Dekker) / exact `u64` conversion |
| `plus`, `less`, `times`, `over`, `by c`, `root`, `step z c s` | Pair arithmetic, `2^k` scaling, `sqrt`, Horner step `c + z * s` |
| `near x` / `near_sum y x` / `rounded n x` | Nearest `f64` / nearest `f64` to sum of two normalized pairs (ties to even) / nearest `f64` to `x * 2^n` (`x in [0.5, 4)`, subnormals included) |

Use `wide.product a b |> wide.near_sum (wide.product c d)` for sums of two products so intermediate rounding does not drop tie-breaking terms (e.g., `2^-160` near `1.5` in [midpoints.lyr](../../tests/stdlib/complex/midpoints.lyr)). For inputs/outputs 0 or in `[2^-400, 2^400]` (no infinite pairs), errors are within ~1 part in `2^104` (`plus`/`less`), ~2 parts in `2^104` (`root`), and a few parts in `2^100` (`times`/`over`; e.g., [#6853](https://github.com/lyren-lang/lyren/issues/6853) measured ~1.25 and ~2.25 parts in `2^104`, though larger errors may occur). `rounded` preserves the low-part sign through subnormal tie tests ([subnormal.lyr](../../tests/stdlib/math/subnormal.lyr): `1.5 * 2^-1074` -> `2 * 2^-1074`, `(1.5 - 2^-60) * 2^-1074` -> `2^-1074`).

## Cost

All math functions allocate nothing. In native code without Coda `f64` lowering (software `f64`), `exp`/`log` take ~70 us and `power` ~220 us (program fuel allows ~15,000 or ~5,000 calls). With Coda, `sqrt` is one hardware instruction. The reference evaluator supports ~200 `power` calls per run (more for other functions).

## Tests

Native transcripts: [math](../../tests/stdlib/math/transcript.txt) ([edges.lyr](../../tests/stdlib/math/edges.lyr), [many.lyr](../../tests/stdlib/math/many.lyr) + [beside.lyr](../../tests/stdlib/math/beside.lyr) with 13,900 `decimal` checks, [pairs.lyr](../../tests/stdlib/math/pairs.lyr) with 1,500 exact-fraction checks, [laws.lyr](../../tests/stdlib/math/laws.lyr) with 8 laws, [angles.lyr](../../tests/stdlib/math/angles.lyr) with 2,460 300-bit checks, [single.lyr](../../tests/stdlib/math/single.lyr) with 352 fast-path + 3 fallback-required cases per function), [complex](../../tests/stdlib/complex/transcript.txt) ([many.lyr](../../tests/stdlib/complex/many.lyr) 1,200 80-digit checks, [edges.lyr](../../tests/stdlib/complex/edges.lyr)), and [vector](../../tests/stdlib/vector/transcript.txt) (1,200 answers over 300 random pairs).
