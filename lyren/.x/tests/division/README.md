# Integer division programs

These programs realize rows of [division.jsonl](../division.jsonl) with
the native toolchain. The [CLI suite](../../../build/tests/division.lr)
makes each program the `app` member of an `lr new` project and lets the
driver build it twice: with `--profile release` as a native product,
and as a B0 image. The suite lowers that image with the host's emitter
as built and after the [fold pass](../../../compiler/opt/fold.lr). It
checks the exit status, stdout and an empty stderr of all three on the
host target: Linux x86-64 in CI and arm64 Mach-O on Apple silicon.

| Rows | Program | stdin | stdout |
| --- | --- | --- | --- |
| all six `seed_*` | `write (expr)` for the row's `expr` | none | one byte, or exit 1 for `trap` |
| all eight `pair_*` | [pairs.lr](pairs.lr) | the row's type, `x` and `y` | the row's `expect` verbatim |
| exhaustive | [exhaustive.lr](exhaustive.lr) | `i1` to `i8`, `u1` to `u8` | `int 8: 65280 pairs and 256 zero divisors` |

## S0 rows

A row with an `expr` field is an S0 revision 7 expression. The suite
compiles it inside `let main := | (_ : u32) -> write (expr)` without
any library, as the seed sees it. A value is the single byte written
with status 0. A trap is status 1 with nothing written.

The fold pass computes `7 / 3`, `7 % 3` and `4294967295 % 256` while
compiling, so those three folded images write a constant. It leaves
both zero divisors in place, so the folded `7 / 0` and `7 % 0` still
trap at run time, and it leaves the unselected `1 / 0` arm alone. The
suite requires the same observation from every variant. It prints how
many S0 images the fold pass changed and fails if it changed none, so
the comparison cannot pass vacuously.

## Pair rows

The suite reads every row with an `x` field from the JSONL file and
compiles [pairs.lr](pairs.lr) after the
[division library](../../../std/division.lr). It passes the row's
`type`, `x` and `y` to the program, for example `i8 -7 3`, and requires
the row's `expect` text, here `[-3, 2, -2, -1]`. The program elaborates
each operand with `literal_word`, so `-128` fits `i8` and `128` prints
`out_of_range` instead of wrapping. It checks the divisor once and
prints `zero_divisor`, or each result as a signed decimal.

## Exhaustive formats

One run checks one format. For every pair of words it checks the
divisor, then compares div, mod, quot and rem with an oracle that never
divides: it starts from `q = 0` and `r = x` and moves `r` by whole
divisors into the interval each definition requires, keeping
`x = q * y + r` in biased integers. The check runs for every pair, so
each zero divisor is refused on its own and every other word yields
evidence. The first disagreement prints the format, the operands, the
operation and the expected word, then traps. Width 8 takes about half
of a native program's fuel, so each format gets its own run.

The fold pass stops at calls, so it never reaches the library's
arithmetic, and the folded images of both library programs are
identical to the originals. Their folded runs guard against a future
pass that changes a result.

## Remaining rows

* `slash`, `percent`, `zero`, `transparent`, `unknown` and `pure` need a
  next-dialect checker that resolves integer types and infers effects.
* `caught`, `guard`, `stale`, `order` and `over` have no programs yet.
  The library's check returns `zero_divisor` as data, so a caller
  handles it with an ordinary match instead of an effect handler.
* `fraction` and `ieee` need rational and binary64 arithmetic.
