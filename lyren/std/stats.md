# Statistics

[Standard library modules](modules.md)

`env.std.stats` tells the count, mean, variance and deviation of a row of numbers in
one pass, and keeps none of them.

```text
$ cat grades.lyr
// The marks of a class. They are all that there are, so the variance is that of the
// whole.
let env.core.(num.(f64), option.(option))
let env.std.(stats, stats.(sample, whole))

let main :=
  | () -> (
    let marks := stats.empty () |> stats.add 1 |> stats.add 3 |> stats.add 5;
    told (marks |> stats.add 7)
  )

let told : sample -> (option f64, option f64) :=
  | marks -> (stats.mean marks, stats.variance whole marks)
$ lyr exec grades.lyr
value (some 4, some 5)
```

| Function | Answer |
| --- | --- |
| `empty ()` | A sample of no number |
| `add x s` | The sample with one more number when the count fits in a u64 |
| `repeated n x` | A sample of `n` copies of `x`, the empty sample for zero |
| `combine b a` | Both batches together, or `none` if their counts overflow `u64` |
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

The median is not here, since it has to keep the numbers.

## Combining batches

Use `a |> stats.combine b` to pool two sets of readings. Both inputs remain
available. An empty batch leaves the other unchanged. A batch combined with
itself counts every observation twice. For example, the two
[classes](../../tests/stdlib/stats/combine.lyr) with marks 1, 3 and 5, 7
each have variance 1. Together they have mean 4 and variance 5.

For positive counts `m` and `n`, add the two sums and the two spreads. The spread
is the sum of squared distances from the mean. Moving to the shared mean adds
`(mean_a - mean_b)^2 * m * n / (m + n)` to that spread. The calculation uses the
low parts too. Rounding can differ from adding the readings one at a time.
Combining takes constant space and work, with no allocation. A nonfinite reading
still gives NaN. Only [count overflow](../../tests/stdlib/stats/combine_limits.lyr)
gives `none`, before any floating arithmetic.

## Frequency counts

Use `stats.repeated n x` for a value `x` observed `n` times. Combine one
such sample per bin of a histogram. In
[frequencies.lyr](../../tests/stdlib/stats/frequencies.lyr), two ratings
of 1, four of 3 and two of 5 have mean 3 and variance 2 for the whole.
The work depends on the number of bins, even for counts above 2^53.

The count is a `u64`. Zero gives the empty sample even for a NaN or infinity.
A positive count of a finite reading in range gives that mean and zero spread.
For a nonfinite reading the mean and spread are NaN. The usual minimum counts
for queries still apply. To check room for one more observation, use
`s |> stats.combine (stats.repeated 1 x)`.

A large frequency times a reading can need 117 bits. For two constant bins
the spread uses the readings themselves. For opposite signs the high parts
of the products cancel before the low parts are added. This keeps the one
excess reading in a nearly balanced pair of opposite ratings. A pair of
numbers still has limited precision. With nearly equal counts of adjacent
ratings, the stored sum can give a mean at either neighbor.

## Paired readings

Use `env.std.stats.paired` when two observations belong together. In a
[calibration](../../tests/stdlib/stats/calibration.lyr), ticks on one clock
are near 2^40 and readings on another are twice as large. The mean of
the rounded products equals the product of the means, yet the covariance
of the clocks is 10. Subtracting the first pair before multiplying keeps
the small differences.

```lyren
let env.std.(stats, stats.paired)

let main :=
  | () -> (
    let s :=
      paired.empty ()
        |> paired.add 1 2
        |> paired.add 2 3
        |> paired.add 3 5;
    (paired.covariance stats.whole s, paired.predict 4 s)
  )
```

Here the whole covariance is 1. The least squares line has slope 3/2
and intercept 1/3, giving 19/3 at four.

| Operation | Result |
| --- | --- |
| `empty ()` | No readings |
| `add x y s` | Both samples updated with the new pair, while the count fits in a u64 |
| `covariance extent s` | Sum of centered products divided by the same count as for variance |
| `correlation s` | Pearson correlation, from -1 to 1 |
| `predict x s` | Fitted y at x, minimizing the sum of squared vertical errors |

The fields `s.x` and `s.y` are ordinary samples. Use the same minimum
counts for covariance as for variance. Correlation and prediction need
at least two pairs and a varying x. A constant y has no correlation but
predicts that constant. Missing results give `none`. Nonfinite readings
give NaN for defined queries. See the [edge cases](../../tests/stdlib/stats/paired_edges.lyr).

For offsets u and v from the first pair, the sum of centered products
is `(n * sum(u*v) - sum(u) * sum(v)) / n`. Keep both parts of each
sum and product. Divide by the product of the separate square roots of
the spreads for correlation, so a product of two large spreads need
never fit. For prediction divide the centered sum by the x spread to
find the slope, then evaluate around the means. This takes constant
space with the same input range as a single sample. Products of mixed
sign can still lose precision near cancellation, and extrapolation can
leave the range of an `f64`.

## Checks

[many.lyr](../../tests/stdlib/stats/many.lyr) compares 240 rows of up to 34 numbers
with exact fractions of Python, bit by bit, and
[edges.lyr](../../tests/stdlib/stats/edges.lyr) samples that are small, cancel or lie
at the ends of an `f64`. The [transcript](../../tests/stdlib/stats/transcript.txt)
runs them as native programs and shows the error for a bool in the place of an extent.
