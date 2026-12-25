# Exact numbers

[Library modules of the next dialect](README.md)

[Ratios](#ratios) count with fractions and round nothing. [Decimals](#decimals) count
money and round where the program says how. A step gives its answer, or the cause for
which there is none.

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
  | () -> match with attempt (left ()) with
    | ok rest -> rational.shown rest
    | err _   -> "none"
$ cd lyren/std/next
$ lyren exec --next cmp.lyr num.lyr num/u32.lyr num/u64.lyr num/u128.lyr num/f64.lyr \
    num/wide.lyr num/rational.lyr cake.lyr
value "4/9"
```

| Function | Answer |
| --- | --- |
| `whole n` | The ratio `n / 1` |
| `of a b` | The ratio `a / b`, reduced |
| `plus y x`, `less y x`, `times y x`, `over y x` | `x + y`, `x - y`, `x * y` and `x / y` |
| `order x y` | What `x` is to `y`, as an [`ordering`](cmp.lyr) |
| `near x` | The nearest `f64` |
| `shown x` | The text, as `"-3/2"`, and `"4"` for a whole number |

- A `ratio` has an `i64` as `top` and a `u64` as `low`. Two equal ones have equal
  parts, since `low` is above zero and no number divides both.
- The cause is `by_zero` or `out_of_range`. A step is out of range only if its
  answer does not fit. What lies between has 128 bits, so
  `9223372036854775807/2` plus itself is `9223372036854775807`.
- Denominators grow quickly. The sum of `1/n` for the `n` up to 46 fits, and the one
  up to 47 does not. A long sum of measured numbers wants an `f64`.
- The functions take loans, so a ratio serves for several steps.
- A program can also write a ratio by its parts, as
  `rational.ratio (top := 1, low := 2)`. The functions reduce one with a common
  divisor and call one with `low := 0` a division by zero. Two of them have no cause to
  give: `near` answers NaN for it, and `order` puts it behind all others of its sign.

[many.lyr](../../../tests/next/rational/many.lyr) compares 2,500 answers with those of
Python's `fractions`, on parts from one bit up to 63, and
[edges.lyr](../../../tests/next/rational/edges.lyr) those at the ends of the range.
The [transcript](../../../tests/next/rational/transcript.txt) runs them as native
programs and shows the error for a bare number in the place of a ratio.

## Decimals

A `decimal` is a number of units with up to 18 places, so 19.99 is 1999 units of 2
places.

```text
$ cat bill.lyr
// A bill of three meals at 12.90 with 8.1 percent of tax, shared by four.
let env.std.num.decimal
let env.std.num.decimal.(cause, decimal, half_from_zero)

let bill : () -> decimal / fail cause :=
  | () -> (
    let meal  := (1290 |> decimal.of 2)?;
    let rate  := (1081 |> decimal.of 3)?;
    let meals := (meal |> decimal.times (decimal (units := 3, places := 0)))?;
    let taxed := (meals |> decimal.times rate)?;
    (taxed |> decimal.rounded half_from_zero 2)?
  )

let main :=
  | () -> match with attempt (bill ()) with
    | ok total -> (decimal.shown total, parts total)
    | err _    -> ("none", "none")

let parts : decimal -> string :=
  | total -> match total |> decimal.share 4 with
    | ok s  ->
      "${s.extra} pay ${decimal.shown s.larger}, others ${decimal.shown s.smaller}"
    | err _ -> "none"
$ cd lyren/std/next
$ lyren exec --next cmp.lyr num.lyr num/u32.lyr num/u64.lyr num/u128.lyr num/decimal.lyr bill.lyr
value ("41.83", "3 pay 10.46, others 10.45")
```

| Function | Answer |
| --- | --- |
| `of p n` | The decimal of `n` units with `p` places |
| `plus y x`, `less y x` | `x + y` and `x - y`, exactly, with the places of the longer one |
| `times y x` | `x * y`, exactly, with the places of both together |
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

- The cause is `by_zero` or `out_of_range`. The units are an `i64`, so money with two
  places goes up to 92 quadrillion.
- `share` gives a record. `extra` people get `larger` and the others `smaller`, which
  differ by one unit, or not at all without an extra one.
- `1.5` and `1.50` are equal for `order`. They stay two decimals, since the places say
  how exact an amount is.
- A program can write a decimal by its parts, as
  `decimal.decimal (units := 3, places := 0)`. One with more than 18 places is out of
  range in every step. `order` still compares it, and `shown` writes `"7e-19"`.
- A decimal knows no currency and does not come in from a text.

[many.lyr](../../../tests/next/decimal/many.lyr) compares 4,900 answers with those of
Python's `decimal`, and [edges.lyr](../../../tests/next/decimal/edges.lyr) each rounding
of a tie and the ends of the range. The
[transcript](../../../tests/next/decimal/transcript.txt) runs them as native programs
and shows the error for a quotient without a rounding.

Both modules work on [sizes of 128 bits](num/u128.lyr) between their steps.
