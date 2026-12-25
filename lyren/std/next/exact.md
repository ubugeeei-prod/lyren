# Exact numbers

[Library modules of the next dialect](README.md)

`env.std.num.rational` counts with fractions and rounds nothing. A step gives the
reduced answer, or the cause for which there is none.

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
$ lyren exec --next cmp.lyr num.lyr num/u64.lyr num/float.lyr num/wide.lyr \
    num/rational.lyr cake.lyr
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
- A program can also write a ratio by its parts, as `rational.ratio (top := 1, low := 2)`.
  The functions reduce one with a common divisor and call one with `low := 0` a
  division by zero. Two of them have no cause to give: `near` answers NaN for it, and
  `order` puts it behind all others of its sign.

[many.lyr](../../../tests/next/rational/many.lyr) compares 2,500 answers with those of
Python's `fractions`, on parts from one bit up to 63, and
[edges.lyr](../../../tests/next/rational/edges.lyr) those at the ends of the range.
The [transcript](../../../tests/next/rational/transcript.txt) runs them as native
programs and shows the error for a bare number in the place of a ratio.
