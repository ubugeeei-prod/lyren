# Integer division programs

These programs realize rows of [division.jsonl](../division.jsonl) with
the [division library](../../../std/division.lr) and the native
toolchain. The [CLI suite](../../../build/tests/division.lr) compiles
the library before each program and builds it with `--profile release`
as the `app` member of an `lr new` project. It checks the exit status,
stdout and an empty stderr of every run on the host target: Linux
x86-64 in CI and arm64 Mach-O on Apple silicon.

| Rows | Program | stdin | stdout |
| --- | --- | --- | --- |
| all eight `pair_*` | [pairs.lr](pairs.lr) | the row's type, `x` and `y` | the row's `expect` verbatim |
| exhaustive | [exhaustive.lr](exhaustive.lr) | `i1` to `i8`, `u1` to `u8` | `int 8: 65280 pairs and 256 zero divisors` |

## Pair rows

The suite reads every row with an `x` field from the JSONL file. It
passes the row's `type`, `x` and `y` to the program, for example
`i8 -7 3`, and requires the row's `expect` text, here `[-3, 2, -2, -1]`.
The program elaborates each operand with `literal_word`, so `-128` fits
`i8` and `128` prints `out_of_range` instead of wrapping. It prints each
result as a signed decimal, or `zero_divisor` for a failed operation.

## Exhaustive formats

One run checks one format. For every pair of words it compares div,
mod, quot and rem with an oracle that never divides: it starts from
`q = 0` and `r = x` and moves `r` by whole divisors into the interval
each definition requires, keeping `x = q * y + r` in biased integers.
Every zero divisor is checked separately and must fail all four
operations. The first disagreement prints the format, the operands,
the operation and the expected word, then traps. Width 8 takes about
half of a native program's fuel, so each format gets its own run.

## Remaining rows

* The six `seed_*` rows are S0 revision 7 expressions. They run through
  C0 itself, not this library.
* `slash`, `percent`, `zero`, `transparent`, `unknown` and `pure` need a
  next-dialect checker that resolves integer types and infers effects.
* `caught`, `guard`, `stale`, `order` and `over` need nonzero evidence
  and an effect handler. The library returns `zero_divisor` as data, so
  a caller handles it with an ordinary match.
* `fraction` and `ieee` need rational and binary64 arithmetic.
