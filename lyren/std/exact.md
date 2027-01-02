# Exact numbers

[Standard library modules](modules.md)

[Ratios](#ratios) count with fractions and round nothing. [Intervals](#intervals) say
between which two ratios a number lies. [Decimals](#decimals) count money and round where
the program says how. A step gives its answer, or the cause for which there is none.

## Ratios

```text
$ cat cake.lyr
let env.std.num.rational
// What is left of a cake once a third and two ninths of it are eaten.
let left : () -> rational.ratio / fail rational.cause :=
  | () -> (
    let third  := (rational.of 1 3)?;
    let ninths := (rational.of 2 9)?;
    let eaten  := (third |> rational.plus ninths)?;
    let cake   := rational.whole 1;
    (cake |> rational.less eaten)?
  )

let main :=
  | () ->
    let rest := with attempt
      left ()
    match rest with
      | ok cake -> rational.shown cake
      | err _   -> "none"
$ lyr exec num/f64.lyr \
    num/wide.lyr num/rational.lyr cake.lyr
value "4/9"
```

| Function | Answer |
| --- | --- |
| `whole n` | The ratio `n / 1` |
| `of a b` | The ratio `a / b`, reduced |
| `exactly a b` | The same without a result to open, for a `b` that the program shows not to be 0, as `exactly 1 3`. `exactly 1 0` does not compile |
| `plus y x`, `less y x`, `times y x`, `over y x` | `x + y`, `x - y`, `x * y` and `x / y` |
| `order x y` | What `x` is to `y`, as an [`ordering`](cmp.lyr) |
| `absolute x` | `x` without its sign |
| `of_f64 y` | The number that an `f64` holds, or `none` |
| `near x` | The nearest `f64` |
| `limited cap x` | The nearest ratio with a denominator at most `cap` |
| `rounded n x` | The nearest ratio with `n` binary digits, for an `n` from 1 to 62 |
| `shown x` | The text, as `"-3/2"`, and `"4"` for a whole number |

- A `ratio` has an `i64` as `top` and a `u64` as `low`. Two equal ones have equal
  parts, since `low` is above zero and no number divides both.
- The cause is `by_zero` or `out_of_range`. A step is out of range only if its
  answer does not fit. What lies between has 128 bits, so
  `9223372036854775807/2` plus itself is `9223372036854775807`.
- `of_f64` rounds nothing. `of_f64 0.1` is `3602879701896397/36028797018963968`, since
  no `f64` is a tenth, so `of_f64 y |> less x` tells how far `y` is from `x`. It has no
  answer for a number whose parts do not fit, as `0x1p-64`, an infinite one and a NaN.
- `near` uses pairs for large parts. If the pair leaves the nearest neighbour
  in doubt, it compares the ratio with the midpoint by cross multiplication.
  [A change of one](../../tests/stdlib/rational/midpoints.lyr) in a denominator
  close to 2^62 can decide which neighbour to take.
- `limited` takes a positive `u64` bound and returns a reduced ratio. When
  two answers are equally close, take the one with the smaller denominator.
  Between consecutive integers take the one nearer zero at a tie. A zero
  denominator gives `by_zero` even at a zero bound, which otherwise gives
  `out_of_range`.
- `rounded` takes a number in the middle between two to the one whose last digit is 0. So
  `rounded 3` makes 1 of 9/8 and 3/2 of 11/8.
- Whole numbers of more than 64 bits are a [`big`](big.md), and no ratio has one yet.
- Denominators grow quickly. The sum of `1/n` for the `n` up to 46 fits, and the one
  up to 47 does not. A long sum of measured numbers wants an `f64`.
- The functions take loans, so a ratio serves for several steps.
- A program can also write a ratio by its parts, as
  `rational.ratio (top := 1, low := 2)`. The four arithmetic operations
  and `absolute` return reduced parts even for a record with common
  factors. Every zero result has denominator one. `shown` displays the
  supplied parts without changing them. A zero denominator gives
  `by_zero`, even alongside a zero numerator. For that input `near`
  answers NaN and `order` puts it behind all others of its sign.
- [Two clocks](../../tests/stdlib/rational/reduced.lyr) give durations
  of 1800000000/3600000000 and 1200000000000/3600000000000 hours.
  Their denominators multiply to more than a `u64` can hold, but the
  total of 5/6 hour at 42 units per hour still costs exactly 35.

A [frame clock](../../tests/stdlib/rational/frames.lyr) at 30,000 ticks
per second measures a frame as `0.03336666666666667` seconds. The exact
ratio from `of_f64` has denominator 72057594037927936. Applying
`limited 30000` gives 1001/30000, so 30,000 frames last exactly 1001 seconds.
For 355/113 the best answer under a bound of 10 is 22/7, and under 100 it
is 311/99. The search uses the quotients in Euclid's algorithm, shortening
the last step to keep the denominator within the bound. Comparing integer
residuals keeps the choice exact even when the two bounds round to the same
`f64`.

[many.lyr](../../tests/stdlib/rational/many.lyr) compares 2,500 answers with those of
Python's `fractions`, on parts from one bit up to 63, and
[edges.lyr](../../tests/stdlib/rational/edges.lyr) those at the ends of the range.
[binary.lyr](../../tests/stdlib/rational/binary.lyr) does the same for 1,000 answers of
`rounded` and `of_f64` and takes 500 ratios back to their `f64`.
The [transcript](../../tests/stdlib/rational/transcript.txt) runs them as native
programs and shows the error for a bare number in the place of a ratio.

## Intervals

`env.std.num.interval` holds all numbers between two ratios, `least` and `greatest`. A
step gives the narrowest interval with each answer, so bounds stay bounds.

```text
$ cat area.lyr
// A plate of 3/2 by 7/3, where each side is measured to 1/20.
let env.std.(num.interval, num.rational)

let main :=
  | () -> with attempt
    let off    := (rational.of 1 20)?
    let short  := (rational.of 3 2)?
    let long   := (rational.of 7 3)?
    let width  := (short |> interval.around off)?
    let height := (long |> interval.around off)?
    let area   := (width |> interval.times height)?
    interval.shown area
$ lyr exec area.lyr
value ok "[3973/1200, 4433/1200]"
```

| Function | Answer |
| --- | --- |
| `between x y` | The interval with these ends, in either order |
| `at x` | The one number `x` |
| `around d x` | All numbers at most `d` away from `x` |
| `plus y x`, `less y x`, `times y x` | `x + y`, `x - y` and `x * y` |
| `square x` | Tight bounds for one value of `x` multiplied by itself |
| `sqrt p x` | Tight bounds for square roots on the grid of multiples of 2^-p |
| `over y x` | The least and greatest values of `x / y` when `y` excludes zero |
| `has n x` | Whether `n` lies in `x` |
| `width x` | How far the ends are from each other |
| `cos d n`, `sin d n` | An interval of at most `d` that has the cosine or the sine of `n`, from -1 to 1 |
| `shown x` | The text, as `"[-1/2, 3]"` |

- A product looks at all four products of the ends. `[-2, 3]` times `[-4, 1]` is
  `[-12, 8]`, and no pair of equal ends gives both numbers.
- `square` uses the same input twice. When zero is in the interval the
  lower end is zero and only the farther end needs squaring. For a
  [distance](../../tests/stdlib/rational/distance.lyr) with horizontal
  displacement in `[-2, 3]` and height 4, the squared distance lies in
  `[16, 25]`. Applying `sqrt 0` gives `[4, 5]`.
- For `sqrt p`, round the lower root down and the upper root up to the
  requested grid. For example, `sqrt 8` on the point 2 gives
  `[181/128, 363/256]` since 362² < 2 × 256² < 363². Reject negative
  inputs and precision outside 0 through 63 with `out_of_range`.
  Both operations accept either order of ends, reject a zero denominator
  first with `by_zero` and report `out_of_range` if a reduced end cannot fit.
- For division, either end of either interval can come first. A divisor
  containing zero, even at an end, or a ratio with a zero denominator gives
  `by_zero`. Only a bound that cannot fit after reduction gives `out_of_range`.
  Divide the two pairs of ends that give the bounds directly. The reciprocal
  of `1/18446744073709551615` is too large, but dividing that number by itself
  still gives one.
- [A trip](../../tests/stdlib/rational/quotients.lyr) of 99 to 101 km in
  1.9 to 2.1 hours has an average speed between 330/7 and 1010/19 km/h.
- `cos` and `sin` stop their series where the next term is at most `d`. The terms change
  signs and shrink, so the number lies between the last two sums. That is a proof and no
  measurement, as the [accuracy](math.md#accuracy) of the functions of `f64` is.
- The cause is that of a ratio. A small `d` needs long denominators, so it can be out of
  range.
- `x |> less x` is not zero, since the two intervals could stand for different numbers.

[bounds.lyr](../../tests/stdlib/rational/bounds.lyr) has each sign of a product, both
sides of each end and the inputs without an answer.
[turned.lyr](../../tests/stdlib/rational/turned.lyr) has intervals with the greater end
first, products that fail between two that fit and long series.

## Decimals

A `decimal` is a number of units with up to 18 places, so 19.99 is 1999 units of 2
places.

```text
$ cat bill.lyr
// A bill of three meals at 12.90 with 8.1 percent of tax, shared by four.
let env.std.(num.decimal, num.decimal.(cause, decimal, half_from_zero))

let bill : () -> decimal / fail cause :=
  | () -> (
    let meal  := (1290 |> decimal.of 2)?;
    let rate  := (1081 |> decimal.of 3)?;
    let meals := (meal |> decimal.times (decimal (units := 3, places := 0)))?;
    let taxed := (meals |> decimal.times rate)?;
    (taxed |> decimal.rounded half_from_zero 2)?
  )

let main :=
  | () ->
    let billed := with attempt
      bill ()
    match billed with
      | ok total -> (decimal.shown total, parts total)
      | err _    -> ("none", "none")

let parts : decimal -> string :=
  | total -> match total |> decimal.share 4 with
    | ok s  ->
      "${s.extra} pay ${decimal.shown s.larger}, others ${decimal.shown s.smaller}"
    | err _ -> "none"
$ lyr exec bill.lyr
value ("41.83", "3 pay 10.46, others 10.45")
```

| Function | Answer |
| --- | --- |
| `read text` | The decimal in a text such as `"-12.90"`, with the places that it writes |
| `read_rounded rounding p text` | The entire written decimal rounded once to `p` places |
| `of p n` | The decimal of `n` units with `p` places |
| `of_f64 rounding p x` | The binary value of `x` rounded once to `p` decimal places |
| `near x` | The nearest `f64`, choosing the even neighbor at a tie |
| `plus y x`, `less y x` | `x + y` and `x - y`, exactly, with the places of the longer one |
| `times y x` | `x * y`, exactly, with the places of both together |
| `times_rounded rounding p y x` | `x * y` rounded once to `p` places |
| `over rounding p y x` | `x / y` with `p` places |
| `rounded rounding p x` | `x` with `p` places |
| `share n x` | `x` in `n` shares that lose no unit |
| `order x y` | What `x` is to `y`, as an [`ordering`](cmp.lyr) |
| `shown x` | The text with all its places, as `"-0.05"` |

| Rounding | Takes, for a number between two neighbors |
| --- | --- |
| `half_to_even`, `half_from_zero`, `half_to_zero` | The nearest one. In the middle the one with an even last digit, the one farther from zero or the one nearer to it |
| `from_zero`, `to_zero` | The one farther from zero or nearer to it |
| `up`, `down` | The greater or the lower one |

For a product at a chosen scale, use
`price |> decimal.times_rounded half_to_even 2 rate`. The
[charge](../../tests/stdlib/decimal/product.lyr) for 2.50 at a rate of
1.002000000000000001 is just above 2.505 and rounds to 2.51. Rounding the
rate to three places first would give 2.50. Here `times` alone returns
`out_of_range` because the exact product needs 20 places.

`times_rounded` accepts inputs and an output scale of up to 18 places each.
The intermediate product can use all 36 places. Check the units against the
`i64` limits after rounding, as in the [decimal rule](../.x/spec/15-numeric.md#decimal-and-storage).
When `times` fits, rounding its result gives the same answer.

- The cause is `by_zero` or `out_of_range`. The units are an `i64`, so money with two
  places goes up to 92 quadrillion.
- `share` gives a record. `extra` people get `larger` and the others `smaller`, which
  differ by one unit, or not at all without an extra one.
- `1.5` and `1.50` are equal for `order`. They stay two decimals, since the places say
  how exact an amount is.
- A program can write a decimal by its parts, as
  `decimal.decimal (units := 3, places := 0)`. One with more than 18 places is out of
  range in every step. `order` still compares it, and `shown` writes `"7e-19"`.
- `read` gives a [problem](parse.md) for a text that is no decimal. A digit stands on both
  sides of the point, no comma is one, and more than 18 places are too large.
- A decimal knows no currency.

### Quoted amounts

Use `line |> decimal.read_rounded half_to_even 2` to round a written
amount directly to cents. The [quote](../../tests/stdlib/decimal/quoted.lyr)
`"2.5050000000000000000000000001"` gives 251 cents. Replacing the final
digit by zero makes a tie, which gives 250. The reader keeps only the first
discarded digit and whether any later digit is nonzero. Shorter amounts
receive the missing zeros.

An optional sign precedes one or more decimal digits. A point, if present,
must have digits after it. More than 18 output places give `outside too_large`
immediately. Otherwise check the entire text, even beyond the last retained
digit. A missing digit at the end gives `unfinished` and an unexpected byte
gives `stray` with its offset. Only then check the rounded units for
`outside too_small` or `outside too_large`. Use `read` to keep the original
scale and reject excess places.

### Binary readings

Use `x |> decimal.of_f64 half_to_even 2` when the input is an `f64`.
The binary value of `2.675` lies just below the decimal midpoint, so the
[amount to split](../../tests/stdlib/decimal/binary.lyr) is 2.67.
Multiplying by 100 first would lose that distinction. If the input is
the text `"2.675"`, use `decimal.read` to keep the exact decimal midpoint.

The conversion multiplies the significand by 10^p as an integer and uses
the exponent to place the binary point. Only the final units round. Both
zeros give zero units. A NaN, infinity, more than 18 places or units outside
the signed 64-bit range after rounding give `out_of_range`.

`decimal.near` rounds the ratio of units to 10^p directly, including for
units too large for an exact `f64`. It returns `ok` with the nearest number
or `err out_of_range` for more than 18 places. Neither direction allocates.

### Decimal checks

[many.lyr](../../tests/stdlib/decimal/many.lyr) compares 4,900 answers with those of
Python's `decimal`, and [edges.lyr](../../tests/stdlib/decimal/edges.lyr) each rounding
of a tie and the ends of the range.
[places.lyr](../../tests/stdlib/decimal/places.lyr) has decimals of equal places and
roundings to fewer and to more places, and
[read.lyr](../../tests/stdlib/decimal/read.lyr) reads what `shown` writes. The
[transcript](../../tests/stdlib/decimal/transcript.txt) runs them as native programs
and shows the error for a quotient without a rounding.

Both modules work on [sizes of 128 bits](num/u128.lyr) between their steps.
[divided.lyr](../../tests/stdlib/decimal/divided.lyr) has their division at the ends of
its ways.
