# Numeral tests

Three programs of the [syntax tests](README.md) check
[numerals.lyr](../../../lyren/syntax/numerals.lyr), which reads a numeral
token's exact value into IEEE bits in an explicit rounding mode, and
[decimal.lyr](../../../lyren/syntax/decimal.lyr), which reads it into a
fixed decimal coefficient. None of them parses, so the
[document runner](../document/runner.lyr) builds them from the arena, the
lexer, the output buffer and [checks.lyr](checks.lyr) alone.

## Bits

[bits.lyr](bits.lyr) reads the 11
[literal vectors](../../../lyren/.x/tests/syntax/literals/vectors.lyr) through
[numerals.lyr](../../../lyren/syntax/numerals.lyr), each with its width, its
numeral and its expected hex, and names a failure by its case, SYN.LIT.754 to
764, whose programs show the same bits through the checker, the evaluator and
the generator. Then 12 more cases cover a binary16 tie that rounds to infinity, 1 in
binary64, exponents up and down with both signs, a zero, and five
numerals without bits: an
exponent past the bound, `1.2.3`, a bare `1e`, width 24 and `1e-380` in
binary128, past the precision. Each of those must leave the output
empty, and binary128 `0.1` after them must still read
`3ffb999999999999999999999999999a`. A copy of numerals.lyr that rounded
ties away from zero failed SYN.LIT.756 with `3f800001`, and one that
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
underflows. Copies of numerals.lyr that tested tininess before rounding,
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

15 more read hex numerals. R189's `0x1.8p+1` is 3 in binary64, `0xff`,
`0xAbP-4` and `0x1e1`, whose `e` is a digit, are exact binary32 values,
and so are `0x1.99999ap-4`, the binary32 nearest 0.1, and
`0x1.fffffep+127`, the largest. `0x1p-1074` is the smallest binary64
subnormal and `0x1p-1075` a tie that rounds to the even zero and
underflows, `-0x1p-24` the negative smallest binary16 subnormal, and
`0x1.fffffffffffff8p+1023` ties between the largest binary64 and 2^1024
and overflows. `0x1p+1259` overflows binary16, while `0x1p+1264` lies
past the bound of the integers here and, like `0X1p0`, a bare `0x` and
`0x1p`, gets no bits. The main numerals.lyr read no hex and failed
`hex_point`, and a copy that took three binary places per hex digit
after the point read `4018000000000000`, 6, for it.

Two oracles of the program's own then compute binary32 bits and flags
with u32 arithmetic, apart from numerals.lyr. 2^-k for k from 1 to 151,
spelled `0.` and 5^k padded to k digits, is exact down to the smallest
subnormal 2^-149, ties to the even zero at 2^-150 and rounds to zero at
2^-151, both underflowing. 1,000 integers from the ZX81 generator are
any u32, one in [2^24, 2^25), where every odd one is a tie, or one below
2^24, which is exact, each with a drawn sign and mode, and spelled as
drawn in decimal or as eight hex digits with a drawn point and the
binary exponent that takes it back, such as `0x1234.5678p+16`;
the oracle rounds each to 24 significant bits in its mode and calls it
inexact when a bit below them is set. All 1,221 conversions run in one
set of `numeral_work` integers. A copy whose byte spans lost their two
spare bytes failed SYN.LIT.754 with `1fff`. The runner checks
`bits: 11 literal vectors, 36 cases and 23 in other modes, binary16 to binary128, 151 powers of one half, 1000 signed integers in drawn modes, in decimal or hex, all with their flags`.

## Agreement

[agree.lyr](agree.lyr) holds the lexer and numerals.lyr to one numeral
grammar, since each reads it on its own: the lexer ends a number token,
numerals.lyr reads its value. A ZX81 generator draws 2,000 sources of up
to five bytes from `0`, `1`, `2`, a point, `e`, `E`, both signs, `x`, `p`,
an underscore and a space, so every exponent stays within the bound of
380. Each number token must have binary64 bits, and each error token that
starts with a digit, such as `1e`, `0x1p` or `1_0`, none. A lexer that
kept a bare `e` in its number failed on `0e`. Then 1,000 sources start
with `0x` and draw up to five more bytes from `0`, `1`, `9`, `a`, `F`, a
point, `p`, `P`, both signs, `x`, an underscore and a space. The main
lexer, which made every hex numeral an error token, failed on
`0x1p19+`. The runner checks
`agree: 2000 drawn sources, 308 number tokens with bits, 217 suffixed numerals without`
and `agree: 1000 drawn after 0x, 249 hex number tokens with bits, 751 without`.

## Decimals

[decimals.lyr](decimals.lyr) reads numerals into the fixed decimal form
`decimal p s` through `numeral_decimal`. Its 28 cases begin with
`numeric_decimal` of [numeric.jsonl](../../../lyren/.x/tests/numeric.jsonl):
9.995 at `decimal 3 2` rounds to the even 1000 and overflows, so nothing
is written. Around it, 9.985 and 9.975 both round to the even 998, 9.994
to 999 and 9.99 is exact; -9.995 overflows and -9.99 gives -999.
`0.005`, `-0.004` and `-0` give `0` without a minus, `0.015` rounds to 2,
`1000` overflows at three digits although it is exact, and exponents
scale both ways. 38 nines and `0.1` at `decimal 38 38` fill the widest
form, `1e38` overflows it, and `1e-380` rounds to 0. p 0, p 39, s above
p, `1.2.3` and a bare `1e` give no coefficient, and `2.5` after them
rounds to 2. Hex `0x1.8` is 1.50 at `decimal 3 2`, `0x1p-3` is 0.125,
and `0x1p-4`, 0.0625, ties at two decimals to the even 0.06. Ten more take the other modes: toward zero 9.995 is 999
without overflow, toward positive infinity 9.991 overflows while -9.991
gives -999, toward negative infinity -9.991 overflows, away from zero
0.005, -0.005 and 2.5 give 1, -1 and 3, toward positive infinity -0.001
gives 0 without a minus, 1.25 stays exact, and a sixth mode gives
nothing. Then a ZX81 generator draws 1,000 numerals of up to six digits
with up to three after the point, a sign, a mode, p up to 6 and s up to
p, and an oracle of u32 arithmetic, apart from numerals.lyr, rounds each
in its mode and calls it overflowed at 10^p. Copies of decimal.lyr that
truncated, admitted 10^p itself, wrote `-0` or sized the division by n
alone, which read `1e-380` as 2, failed `numeric_decimal` twice,
`unsigned_zero` and `tiny`, and the drawn numerals alone catch copies of
numerals.lyr that never round a direction up or ignore the sign.

The same program then reads integers at fixed widths through
`numeral_integer` of [integers.lyr](../../../lyren/syntax/integers.lyr). Its 40 cases begin with R192: -128 is in range at a
signed width of 8, and 128 and -129 are not. `numeric_signed`'s signed
width 1 holds -1 and 0 and neither 1 nor -2. An unsigned width takes no
negative value but `-0`, 2.0 and 100e-2 are integers while 1.5 and 1e-1
are fractional, the 32-bit bounds hold on both sides, `-1e77` fits a
signed width of 65535, and widths 0 and 65536, `1e78` at width 257 and
`1.2.3` decide nothing. At width 256 `1e77` fits unsigned but not signed,
and `1e78` is out of range. `-0x1p65534` is the lowest value of a signed
width of 65535. An exponent of twenty nines leaves zero in range, makes 1
too large for 128 bits and 10 a fraction when negative. In hex, `0xff` fills an octet that `0x100`
passes, `-0x80` is the lowest signed octet, `0x1.8` is fractional, and
`0x1p4` fits five bits while `0x1p5` does not. 400 integers drawn with a sign, a width of 1 to
32, a signedness and a magnitude below 2^(width + 1) are checked against
an oracle of u32 arithmetic. Copies that refused the
negative bound itself, took a fraction for its integer part or let an
unsigned width hold one more bit failed `signed_low`, `fraction` and
`octet_past`, the last also through the drawn integers alone. The runner
checks the two lines
`decimals: 28 cases and 10 in other modes, 1000 drawn, 421 past their precision`
and `integers: 40 cases, 400 drawn, 104 in range`.

## Numeric profile observations

Each row of [numeric.jsonl](../../../lyren/.x/tests/numeric.jsonl) has a
separate observation. The [profile](../../../lyren/.x/spec/15-numeric.md)
specifies the results. Diagnostic wording belongs to the CLI transcript.

| Row | Observation |
| --- | --- |
| `numeric_zero` | [RUN.NUM.577](../../../lyren/.x/tests/evaluation/numbers/widths_arbitrary.lyr) rejects `u0`. |
| `numeric_signed` | [Signed one-bit cases](decimals.lyr) accept −1 and 0 and reject −2 and 1. |
| `numeric_limit` | [RUN.NUM.575](../../../lyren/.x/tests/evaluation/numbers/widths_arbitrary.lyr) evaluates `u65535 1`. |
| `numeric_large` | [RUN.NUM.576](../../../lyren/.x/tests/evaluation/numbers/widths_arbitrary.lyr) rejects `u65536`. |
| `numeric_decimal` | [Decimal rounding](decimals.lyr) carries 9.995 to 10.00, outside precision 3. |
| `numeric_tiny` | [The exact subnormal](bits.lyr) has word 1 and no flags. |
| `numeric_payload` | [A bit copy](../../elaboration/floats/strict_single.lyr) keeps 0x7fc00025. |
| `numeric_nan` | [Addition](../../elaboration/floats/strict_single.lyr) yields 0x7fc00000. |
| `numeric_finite` | [TYP.ARITH.057](../../../lyren/.x/tests/types/arithmetic/conversions.lyr) rejects conversion of a known infinity. |
| `numeric_intermediate` | [An unbounded product](../../elaboration/floats/intermediate.lyr) fails the pure signature. [A bounded one](../../elaboration/floats/bounded.lyr) needs no allocation. |
| `numeric_fused` | [The square of 4097](../../elaboration/floats/strict_single.lyr) gives 0 after separate subtraction and 1 with explicit fusion. |

The [binary32](../../elaboration/floats/strict_single.lyr) and
[binary64](../../elaboration/floats/strict_double.lyr) programs repeat the same
operations at compile time and at run time. The
[transcript](../../elaboration/floats/transcript.txt) compares each result with
the expected words in both the evaluator and native code. In order, the
pairs exercise separate and fused arithmetic, a tie at 1, division by 10,
negative zero, the least subnormal, overflow and the one-lane root of 2.
The wider literal formats remain [syntax observations](bits.lyr).
