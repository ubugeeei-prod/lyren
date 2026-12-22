# Numeral tests

Three programs of the [syntax tests](README.md) check
[numerals.lr](../../../lyren/syntax/numerals.lr), which reads a numeral
token's exact value into IEEE bits or a fixed decimal coefficient. None of
them parses, so the [document runner](../document/runner.lr) builds them
from the arena, the lexer, the output buffer and [checks.lr](checks.lr)
alone.

## Bits

[bits.lr](bits.lr) replays the 11
[literal vectors](../../../lyren/.x/tests/bits.jsonl) through
[numerals.lr](../../../lyren/syntax/numerals.lr). It reads each row's
width, literal and expected hex, and uses the id only to name a failure.
Then 12 more cases cover a binary16 tie that rounds to infinity, 1 in
binary64, exponents up and down with both signs, a zero, and five
numerals without bits: an
exponent past the bound, `1.2.3`, a bare `1e`, width 24 and `1e-380` in
binary128, past the precision. Each of those must leave the output
empty, and binary128 `0.1` after them must still read
`3ffb999999999999999999999999999a`. A copy of numerals.lr that rounded
ties away from zero failed `bits_tie` with `3f800001`, and one that
wrote two hex digits before refusing `1e-380` failed `precision`. Each
case also names its flags: the tie to infinity overflows inexactly and
binary128 `0.1` is inexact.

Nine more read the flags of binary32 values near the subnormal range.
`numeric_tiny` of [numeric.jsonl](../../../lyren/.x/tests/numeric.jsonl),
2^-149 written exactly, raises no flag, while `1e-45`, which rounds to
it, underflows inexactly and `1e39` overflows. 2^-126 and the largest
subnormal are exact. The rest test tininess after rounding, and their
decimals are spelled from m and k as m·5^k followed by `E-k`, so no long
literal can carry a typo. 2^-126 - 2^-152 and the tie 2^-126 - 2^-151
round to 2^-126 even with an unbounded exponent and are only inexact,
2^-126 - 3·2^-152 reaches 2^-126 only through the subnormal step, twice
as wide, and underflows, and 2^-126 - 5·2^-152 rounds down and
underflows. Copies of numerals.lr that tested tininess before rounding,
never called a normal result tiny, raised underflow for an exact
subnormal or counted the three-quarter tie as tiny failed
`rounds_normal`, `tiny_normal`, `numeric_tiny` and `tie_normal`.

Two oracles of the program's own then compute binary32 bits and flags
with u32 arithmetic, apart from numerals.lr. 2^-k for k from 1 to 151,
spelled `0.` and 5^k padded to k digits, is exact down to the smallest
subnormal 2^-149, ties to the even zero at 2^-150 and rounds to zero at
2^-151, both underflowing. 1,000 integers from the ZX81 generator are
any u32, one in [2^24, 2^25), where every odd one is a tie, or one below
2^24, which is exact; the oracle rounds each to 24 significant bits, ties
to even, and calls it inexact when a bit below them is set. All 1,183
conversions run in one set of `numeral_work` integers. A copy whose byte
spans lost their two spare bytes failed `bits_half` with `1fff`. The
runner checks
`bits: 11 literal vectors and 21 cases, binary16 to binary128, 151 powers of one half, 1000 integers and their flags`.

## Agreement

[agree.lr](agree.lr) holds the lexer and numerals.lr to one numeral
grammar, since each reads it on its own: the lexer ends a number token,
numerals.lr reads its value. A ZX81 generator draws 2,000 sources of up
to five bytes from `0`, `1`, `2`, a point, `e`, `E`, both signs, `x`, `p`,
an underscore and a space, so every exponent stays within the bound of
380. Each number token must have binary64 bits, and each error token that
starts with a digit, such as `1e`, `0x1` or `1_0`, none. A lexer that kept
a bare `e` in its number failed on `0e`. The runner checks
`agree: 2000 drawn sources, 308 number tokens with bits, 217 suffixed numerals without`.

## Decimals

[decimals.lr](decimals.lr) reads numerals into the fixed decimal form
`decimal p s` through `numeral_decimal`. Its 25 cases begin with
`numeric_decimal` of [numeric.jsonl](../../../lyren/.x/tests/numeric.jsonl):
9.995 at `decimal 3 2` rounds to the even 1000 and overflows, so nothing
is written. Around it, 9.985 and 9.975 both round to the even 998, 9.994
to 999 and 9.99 is exact; -9.995 overflows and -9.99 gives -999.
`0.005`, `-0.004` and `-0` give `0` without a minus, `0.015` rounds to 2,
`1000` overflows at three digits although it is exact, and exponents
scale both ways. 38 nines and `0.1` at `decimal 38 38` fill the widest
form, `1e38` overflows it, and `1e-380` rounds to 0. p 0, p 39, s above
p, `1.2.3` and a bare `1e` give no coefficient, and `2.5` after them
rounds to 2. Then a ZX81 generator draws 1,000 numerals of up to six
digits with up to three after the point, a sign, p up to 6 and s up to
p, and an oracle of u32 arithmetic, apart from numerals.lr, rounds each
to even and calls it overflowed at 10^p. Copies of numerals.lr that
truncated, admitted 10^p itself, wrote `-0` or sized the division by n
alone, which read `1e-380` as 2, failed `numeric_decimal` twice,
`unsigned_zero` and `tiny`. The runner checks
`decimals: 25 cases, 1000 drawn, 421 past their precision`.
