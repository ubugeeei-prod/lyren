# Integer division programs

These programs realize rows of [division.jsonl](../division.jsonl) with
the native toolchain. The [CLI suite](../../../build/tests/division.lyr)
makes each program the `app` member of a `lyr new` project and lets the
driver build it twice: with `--profile release` as a native product,
and as a B0 image. The suite lowers that image with the host's emitter
as built and after the [fold pass](../../../compiler/opt/fold/main.lyr).
The driver builds the folder from the checkout, outside the generated app.
Before running the rows, the suite compares a folded unsigned division
with its expected bytes and rejects an unreachable out-of-range jump. It
checks the exit status, stdout and an empty stderr of all three on the
host target: Linux x86-64 in CI and arm64 Mach-O on Apple silicon.

Every library program is compiled after [io.lyr](io.lyr), which reads
and prints decimals.

| Rows | Program | stdin | stdout |
| --- | --- | --- | --- |
| all six `seed_*` | `write (expr)` for the row's `expr` | none | one byte, or exit 1 for `trap` |
| all eight `pair_*` | [pairs.lyr](pairs.lyr) | the row's type, `x` and `y` | the row's `expect` verbatim |
| exhaustive | [exhaustive.lyr](exhaustive.lyr) | `i1` to `i8`, `u1` to `u8` | `int 8: 65280 pairs, 256 zero divisors and 256 words` |
| boundaries | [boundaries.lyr](boundaries.lyr) | none | `int 9 to 32: 336 boundary pairs and 96 literals` and the `uint` line |
| widths | [widths.lyr](widths.lyr) | `i1`, `u32`, `i0`, `u33` | `1`, `32`, then exit 1 with nothing written |
| `caught` | [pairs.lyr](pairs.lyr) | `u32 7 0`, adjacent `u32 7 3` | `zero_divisor`, `[2, 1, 2, 1]` |
| `over` | [pairs.lyr](pairs.lyr) | `i8 -128 -1`, `i8 -128 2`, `i8 127 -1` | `[-128, 0, -128, 0]`, `[-64, 0, -64, 0]`, `[-127, 0, -127, 0]` |
| `order` | [order.lyr](order.lyr) | `7 3`, `3 7`, `7 0` | `LR2`, `LR0`, `LRzero_divisor` |
| `stale` | [stale.lyr](stale.lyr) | byte 0, byte 7 | `2 zero_divisor`, `2 1` |
| | [stale_reject.lyr](stale_reject.lyr) | | `lyr check` E11 |
| `pure` | [pure.lyr](pure.lyr) | `9 2`, `9 0` | `4`, `0` |
| | [pure_reject.lyr](pure_reject.lyr) | | `lyr check` E11 |
| `guard` | [guard.lyr](guard.lyr) | byte 3, byte 0 | `B`, `Z` |
| | | | `lyr types`: `quot` is `integer -> u32 -> divisor -> u32` |
| migration | [decimal.lyr](decimal.lyr) | a decimal numeral, or other text | the bytes of the [old emitter](../../../../tests/bootstrap/c0/decimal.lyr) |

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
compiles [pairs.lyr](pairs.lyr) after the
[division library](../../../bootstrap/int/division.lyr). It passes the row's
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

The same run reads every word with `word_parts` and requires the sign
and magnitude that the oracle's two's complement gives it. Elaborating
that literal with `literal_word` must give the word back. The literals
just outside the format must be refused: M and -(M + 1) for `int w`,
where M is half the number of words, and the word count and -1 for
`uint w`.

The fold pass stops at calls, so it never reaches the library's
arithmetic, and the folded images of the library programs are
identical to the originals. Their folded runs guard against a future
pass that changes a result.

## Wide formats

Widths 9 through 32 are too wide to exhaust. For each of them
[boundaries.lyr](boundaries.lyr) checks 14 signed and 7 unsigned pairs
of boundary words against closed forms of the definitions over M, the
weight of the top bit. The minimum -M over -1 must give -M and
remainder 0 for both pairs, the maximum over the minimum must floor to
-1 with mod -1 and truncate to 0 with rem M - 1, and the unsigned U
over M must give 1 and M - 1. Width 32 is the one where 2M wraps to
zero in a word. Every literal edge is checked too: -M and M - 1 fit,
M and -(M + 1) do not, U fits and -1 and U + 1 do not.

[widths.lyr](widths.lyr) makes `int w` or `uint w` from stdin. Widths 1
and 32 work, while 0 and 33 trap before any operand is read. With `d` it
uses the following number directly as the divisor word of `7 quot y` in
`int 8`. The input `d255` prints 249, the word of -7. The forged `d0`
and the out-of-range `d256` and `d257` trap with no output.

## Evidence rows

These rows are realized in S0 with the library's evidence, not with
Lyren effects. `check_divisor` returns `zero_divisor` as data
where full Lyren infers `fail zero_divisor`, and a caller handles it
with an ordinary match where full Lyren would use `attempt`.

* `caught`: a zero u32 divisor read at run time comes back as
  `zero_divisor` with status 0. S0's own `7 / 0` traps instead.
* `over`: the divisor is checked at run time, whatever its sign. The
  operations then divide without a zero test and still give the minimum
  for -128 over -1.
* `order`: each operand writes its side before it reads, so `LR` shows
  one left-to-right evaluation of both before the check.
* `stale`: the evidence keeps the 3 it checked after the cell changes,
  so `7 quot` it stays 2. The fresh read must be checked again, and
  dividing by it unchecked is a type error, E11.
* `pure`: a function with a plain u32 result must handle the zero after
  the check. Dividing by the unchecked word is E11.
* `guard`: in the nonzero branch the divisor is evidence and `quot`
  returns a plain u32, as `lyr types` shows. The format bound proves
  [the divisor magnitude](../../../std/num/words/magnitudes.lyr) positive
  before either division.

The suite also runs `//compiler:cost` on the library before guard.lyr.
`check_divisor`, `div`, `mod`, `quot`, `rem`, `int` and `uint` must each
report no effect, no allocation request and no arena bytes. The
library traps on an impossible width or word by a zero division, since
`write 256` would add a write to every operation.

## Migrated emitter

[decimal.lyr](decimal.lyr) is the
[decimal emitter](../../../../tests/bootstrap/c0/decimal.lyr) of the early C0
fixtures with `quot` and `rem` in place of `/` and `%`, as the
[bootstrap transition](../../spec/16-division.md#bootstrap-transition) asks.
It writes the same bytes in the same order and divides only by a checked word.
The other arm of the check keeps the trap of the old operators.

The suite builds the old emitter too and takes its output as the expected
one. It compares

* 14 numbers around each byte, around the overflow check and at both ends
  of u32, in all three variants.
* Six texts that are no numeral of a word, in all three variants. Both forms
  write nothing for them.
* 256 drawn numbers of every width up to 32 bits, in the release product.

The drawn sequence is fixed, so a failure names the same input on every
host. The suite also spells the images for 42 and 4275878552. The second word
is 0xfedcba98, whose four bytes differ. So the place of each byte does not
rest on the old emitter alone.

## Remaining rows

* Lyren decides `slash`, `percent`, `zero` and `unknown` in its
  [quotients](../evaluation/numbers/quotients.lyr). `/` and `%` between
  integers are operator errors, no numeral 0 is a divisor, and an unknown
  divisor adds the effect `fail`. S0 accepts unsigned slash and rejects an
  unchecked divisor instead of inferring the effect.
* `transparent` needs a checker that computes `3 - 3`. The
  [Lyren checker](../../../elaborate/) leaves such a divisor
  unsupported, and S0 cannot evaluate it while checking.
* `fraction` needs rational arithmetic. `ieee` runs in the
  [reference evaluator](../../../interpret/floats.md#operators) instead:
  RUN.NUM.635 of the [float operators](../evaluation/numbers/float_operators.lyr)
  divides by both zeros.
