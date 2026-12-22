# Numeral tests

Three programs of the [syntax tests](README.md) check
[numerals.lr](../../../lyren/syntax/numerals.lr), which reads a numeral
token's exact value into IEEE bits in an explicit rounding mode, and
[decimal.lr](../../../lyren/syntax/decimal.lr), which reads it into a
fixed decimal coefficient. None of them parses, so the
[document runner](../document/runner.lr) builds them from the arena, the
lexer, the output buffer and [checks.lr](checks.lr) alone.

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

23 more name the other rounding modes. `1.1` and `-1.1` at binary32 move
toward zero, positive and negative infinity on their own side, `2049` in
binary16 ties to the even 2048 or away to 2050, and `1.5` stays exact.
`1e39` and `-1e39` overflow to infinity where the mode rounds the
magnitude up, away from zero among them, and to the largest finite value
otherwise, while `65520` rounds toward zero to 65504 without overflow.
Toward positive infinity `1e-45` reaches the smallest subnormal and
2^-126 - 3·2^-152 reaches 2^-126 without underflow, but 2^-126 -
2^-150, exact with an unbounded exponent, underflows; toward zero
2^-126 - 2^-152 stays subnormal, and toward negative infinity the
negative 2^-126 - 3·2^-152 reaches -2^-126. A sixth mode gives no bits.
Copies that never rounded a direction up, sent every overflow to
infinity, called a half step not tiny or ignored the sign failed
`toward_positive`, `largest_toward_zero`, `up_half` and `negative_down`.

Two oracles of the program's own then compute binary32 bits and flags
with u32 arithmetic, apart from numerals.lr. 2^-k for k from 1 to 151,
spelled `0.` and 5^k padded to k digits, is exact down to the smallest
subnormal 2^-149, ties to the even zero at 2^-150 and rounds to zero at
2^-151, both underflowing. 1,000 integers from the ZX81 generator are
any u32, one in [2^24, 2^25), where every odd one is a tie, or one below
2^24, which is exact, each with a drawn sign and mode; the oracle rounds
each to 24 significant bits in its mode and calls it inexact when a bit
below them is set. All 1,206 conversions run in one set of `numeral_work`
integers. A copy whose byte spans lost their two spare bytes failed
`bits_half` with `1fff`. The runner checks
`bits: 11 literal vectors, 21 cases and 23 in other modes, binary16 to binary128, 151 powers of one half, 1000 signed integers in drawn modes, all with their flags`.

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
rounds to 2. Ten more take the other modes: toward zero 9.995 is 999
without overflow, toward positive infinity 9.991 overflows while -9.991
gives -999, toward negative infinity -9.991 overflows, away from zero
0.005, -0.005 and 2.5 give 1, -1 and 3, toward positive infinity -0.001
gives 0 without a minus, 1.25 stays exact, and a sixth mode gives
nothing. Then a ZX81 generator draws 1,000 numerals of up to six digits
with up to three after the point, a sign, a mode, p up to 6 and s up to
p, and an oracle of u32 arithmetic, apart from numerals.lr, rounds each
in its mode and calls it overflowed at 10^p. Copies of decimal.lr that
truncated, admitted 10^p itself, wrote `-0` or sized the division by n
alone, which read `1e-380` as 2, failed `numeric_decimal` twice,
`unsigned_zero` and `tiny`, and the drawn numerals alone catch copies of
numerals.lr that never round a direction up or ignore the sign.

The same program then reads integers at fixed widths through
`numeral_integer`. Its 25 cases begin with R192: -128 is in range at a
signed width of 8, and 128 and -129 are not. `numeric_signed`'s signed
width 1 holds -1 and 0 and neither 1 nor -2. An unsigned width takes no
negative value but `-0`, 2.0 and 100e-2 are integers while 1.5 and 1e-1
are fractional, the 32-bit bounds hold on both sides, a numeral of 380
digits fits a signed width of 65535, and widths 0 and 65536, `1e400` and
`1.2.3` decide nothing. 400 integers drawn with a sign, a width of 1 to
32, a signedness and a magnitude below 2^(width + 1) are checked against
an oracle of u32 arithmetic. Copies of decimal.lr that refused the
negative bound itself, took a fraction for its integer part or let an
unsigned width hold one more bit failed `signed_low`, `fraction` and
`octet_past`, the last also through the drawn integers alone. The runner
checks the two lines
`decimals: 25 cases and 10 in other modes, 1000 drawn, 421 past their precision`
and `integers: 25 cases, 400 drawn, 104 in range`.
