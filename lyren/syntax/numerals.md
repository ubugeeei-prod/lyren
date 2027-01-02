# Numeral values

Three files of the [syntax library](README.md) read the value of a numeral
from its token span. [integers.lyr](integers.lyr) checks it at a fixed integer
width, [numerals.lyr](numerals.lyr), after integers.lyr, gives its IEEE bits,
and [decimal.lyr](decimal.lyr), after both, its coefficient in a fixed decimal
form. They need only [arena.files](arena.files) besides, so a unit that holds a
tree image but no parser can append them.

## IEEE bits

`numeral_bits b out work start end width mode` in [numerals.lyr](numerals.lyr)
reads the source from `start` to `end` as an exact signed rational: an
optional minus, digits with at most one point and an optional exponent
after `e` or `E` with an optional sign, or after `0x` hex digits with at
most one point and an optional binary exponent after `p` or `P`, each hex
digit after the point worth four binary places. So R189's `0x1.8p+1` is
24·2^-3, 3, exactly. It writes the IEEE bits of
binary16, binary32, binary64 or binary128, as `width` names, rounded once
in `mode`, into `out` as lowercase hex after its eight-byte header, most
significant digit first, and returns `encoded` with the
[flags](../.x/spec/15-numeric.md#floating-semantics) of the conversion,
the sum of `numeral_inexact`, `numeral_underflow` and `numeral_overflow`.

For several widths of one token, the [editor](../lsp/literals.lyr) calls
\`numeral_read b out work start end 0\` once. Each \`numeral_convert out work value
width mode\` rounds the same exact numerator and denominator. Between conversions,
\`numeral_restart out work\` clears the quotient and resets the output. Encoding
the sign of zero also uses the quotient, so the numerator stays zero.

A value that is not exactly representable is inexact, one that rounds to
infinity overflows, and an inexact value underflows when it is tiny after
rounding: rounded to the format's precision with an unbounded exponent,
it stays below the smallest normal value. So the exact smallest binary32
subnormal of `numeric_tiny` in [numeric.jsonl](../.x/tests/numeric.jsonl)
raises no flag, while 2^-126 - 3·2^-152, which the wider subnormal step
rounds up to 2^-126, still underflows, and 2^-126 - 2^-152 does not. The
[literal vectors](../.x/tests/syntax/literals/vectors.lyr) of the
[profile](../.x/spec/01-profile.md#replay) fix the rounding:

- One rounding to nearest, ties to even, from the exact value, so
  SYN.LIT.757 reads `3f800001` where rounding through binary64
  first would tie down.
- Subnormals keep their bits, a tie below the smallest one rounds to an
  even zero with its sign, and `-0.0` keeps the sign.
- A value past the largest finite one, or a tie halfway to the next
  power, rounds to infinity: `65520` is `7c00` in binary16.

The [numeric profile](../.x/spec/15-numeric.md#floating-semantics) has
every rounding take its mode explicitly, and a literal takes
`numeral_nearest_even`. The others are `numeral_nearest_away`,
`numeral_toward_zero`, `numeral_toward_positive` and
`numeral_toward_negative`. A direction moves the magnitude up only on its
own side of zero, so `1.1` at binary32 is `3f8ccccd` toward positive
infinity and `-1.1` is `bf8ccccc`. Past the largest finite value a mode
that rounds the magnitude up, or either nearest mode, gives infinity and
the others the largest finite value, both overflowing, so `1e39` toward
zero is `7f7fffff`. Tininess after rounding follows the mode too: rounding
toward positive infinity takes 2^-126 - 3·2^-152 to 2^-126 without
underflow, as an unbounded exponent rounds it there as well, while
2^-126 - 2^-150, exact with an unbounded exponent, still underflows.
Another mode returns `no_bits`.

The arithmetic uses six unsigned integers of 160 bytes, which
`numeral_work 0` allocates once and every call reuses, so converting
numerals allocates nothing. Each step reads and writes only the low bytes
that can hold its values: `0.1` at binary64 works in 9 bytes and takes
about 0.66 ms on Apple silicon, and the 81-digit numeral of SYN.LIT.757
about 1 ms, where a version that swept all 160 bytes per step took over
10 ms, and one that allocated its integers per numeral stopped before
400 conversions. A numeral with more than 380 digits, an exponent that moves
the point more than 380 places, a hex numeral of more than 311 digits or
whose power of two could take either integer to 2^1264, such as
`0x1p+1264`, a value whose quotient would not fit
those integers, such as `1e-380` in binary128, a malformed numeral or
another width returns `no_bits` and leaves `out` empty. So the work per
numeral is bounded and never a rounded guess.

## Fixed decimals

`numeral_decimal b out work start end p s mode` in [decimal.lyr](decimal.lyr)
reads the same exact
value into the fixed decimal form `decimal p s` of the
[numeric profile](../.x/spec/15-numeric.md#decimal-and-storage): the
coefficient c, the value times 10^s rounded once in `mode`, written in
decimal with a minus only before a nonzero negative c, since the form has
no signed zero. It returns `coefficient`, with `numeral_inexact` when
rounding changed the value, or `past_precision` when abs(c) reaches 10^p
after rounding, writing nothing. So `numeric_decimal` of
[numeric.jsonl](../.x/tests/numeric.jsonl), 9.995 at `decimal 3 2` to
nearest even, is past it: it rounds to the even 1000, which three digits
cannot hold, while 9.985 rounds to 998 and 9.995 toward zero to 999. p
outside 1 to 38, s above p, another mode, a malformed numeral or one past
the bounds above has `no_coefficient`.

## Fixed integers

`numeral_integer b x start end width form` in [integers.lyr](integers.lyr)
checks a literal at a `signed` or `unsigned` integer width the way
[the data chapter](../.x/spec/14-data.md) does: the sign counts before the
range and nothing is truncated. It returns `numeral_in_range` or
`numeral_out_of_range`, so R192's -128 is in range at a signed width of 8
while 128 is not, and a signed width of 1 holds only -1 and 0. A value
with a fraction is `numeral_fractional`, while 2.0 is an integer.
`numeral_size` finds the bits, for the [parse filter](../elaborate/parse.lyr)
too, without a division: exactly in hex, and in decimal for up to 380
digits, 77 of them from the exponent. A larger integer has over 256 bits,
so past that width it is `numeral_unread`, as the
[numeric profile](../.x/spec/15-numeric.md) has a literal past a compiler
budget be inconclusive, and so are a malformed numeral and a width outside
1 to 65535.
