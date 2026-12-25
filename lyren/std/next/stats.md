# Statistics

[Library modules of the next dialect](README.md)

`env.std.stats` tells the count, mean, variance and deviation of a row of numbers in
one pass, and keeps none of them.

```text
$ cat grades.lyr
// The marks of a class. They are all that there are, so the variance is that of the
// whole.
let env.std.stats
let env.std.stats.(sample, whole)

let main :=
  | () -> (
    let marks := stats.empty () |> stats.add 1 |> stats.add 3 |> stats.add 5;
    told (marks |> stats.add 7)
  )

let told : sample -> (option f64, option f64) :=
  | marks -> (stats.mean marks, stats.variance whole marks)
$ cd lyren/std/next
$ lyren exec --next num.lyr num/f64.lyr num/wide.lyr stats.lyr grades.lyr
value (some 4, some 5)
```

| Function | Answer |
| --- | --- |
| `empty ()` | A sample of no number |
| `add x s` | The sample with one more number |
| `mean s` | The mean, or `none` for an empty sample |
| `variance extent s` | The mean of the squared distances to the mean |
| `deviation extent s` | The square root of the variance |

- The extent is `whole` if the numbers are all that there are. It is `drawn` if they
  stand for more, as measurements do. Then the variance divides by one less than the
  count, after Bessel, and one number has none.
- A `sample` has the fields `count` and `sum` to read.
- The [update](stats.lyr) is that of Youngs and Cramer from 1971, on
  [pairs](math.md#pairs). It adds squares and never subtracts them. So equal numbers
  have the variance 0, and four numbers around 1000000007 lose no digit of theirs.
- A sample with a NaN or an infinite number answers NaN. The other answers hold while
  the numbers and their distances to the mean are zero or between 2^-400 and 2^400.
- A native program adds 16,000 numbers in less than a second.

The median is not here, since it has to keep the numbers. Neither is the sample of two
samples together: a native function takes 14 words, and two samples have 20.

[many.lyr](../../../tests/next/stats/many.lyr) compares 240 rows of up to 34 numbers
with exact fractions of Python, bit by bit, and
[edges.lyr](../../../tests/next/stats/edges.lyr) samples that are small, cancel or lie
at the ends of an `f64`. The [transcript](../../../tests/next/stats/transcript.txt)
runs them as native programs and shows the error for a bool in the place of an extent.
