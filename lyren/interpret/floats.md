# Floating numbers

How the [reference evaluator](README.md) runs `float 16`, `f32`, `f64` and
`float 128`, by
[chapter 14](../.x/spec/14-data.md#approximation-and-mathematical-evidence)
and [numeric profile 1](../.x/spec/15-numeric.md#floating-semantics).

The evaluator and the trace printer share the [format table](words/formats.lyr)
in the full dialect. It gives exponent and significand widths for the four binary
formats, with or without one fast marker. A rational uses the same record kind
but has no exponent field. The evaluator also uses this module for the exponent
bias and for separating a sign from the magnitude of a half, single or double.

## Literals

A numeral is an exact rational. It rounds once, straight to its type, to
nearest with ties to even: `f32 16777217` is 16777216, and
`f32 0x1.000001000000001p+0` is one step above 1, where a stop at `f64`
would give 1. Subnormal numbers stay, a value past the greatest finite one
gives an infinity, and `-0` and `-0.0` keep their sign. No conversion goes
through a machine float.

A float that is known only at run time changes its format in
[reals.lyr](reals.lyr) by one rounding of its significand, and
[rounding.lyr](rounding.lyr) turns it into an integer. Of a number of 128 bits both
take the highest 64 and what the bits below them say about a tie.

The checker tells the evaluator the [type of a numeral](operators.md) that
its uses gave, as in `0.5 + 1 < x`. The evaluator learns that of any other one
where a type is written: from the constructor `f32` or `f64`, a signature, an
input, a result, a field, a payload or the type of a local. A written
`box (fast f32)` gives its payload the single precision format even when
the checker leaves the width of the literal open. In a two-argument call
with the same type variable on both inputs, as in `a -> a -> a`, a fast
float in either position also sets the format of a bare numeral in the other.
This choice belongs to the call. Distinct type variables give no such
evidence, and the evaluator does not search inside products. Until then a
numeral is a number without a scalar. If one leaves `main` like that in a unit
that names a floating type, the run is unsupported 1, since the number may be
a floating one that nothing rounded. A unit that names none runs as before.

An integer numeral is exact until then, in as many words as it needs, since
a `u256` may stand beside an `f32`. [literals.lyr](literals.lyr) reads any
other numeral, with a point or an exponent, into a long integer and
multiplies or divides it by a power of ten. A literal keeps the highest 128
bits, with the rest jammed into the lowest one. Rounding takes those for
`float 128`, which keeps 113 bits, and the highest 64 for the other formats,
which keep at most 53, so the rounding still sees a tie as a tie. Every literal of a
source has a value: one past 10^4933 or below 10^-4966 rounds as such a power
does, without computing it. The work counts as steps, one for each 25 bytes, so a
hundred numerals such as `1e-4965` or one of 40,000 digits fit in a run, and more
end with `limit 6`. The format that takes the literal does not matter: 150 such as
`1e-4000` fit at `f32`.

A run reads the digits of a literal once. Each use gets a copy of the exact value, since
the calls of [one function](../elaborate/awaited.md#a-number-that-the-calls-fix) can round
it to different formats, as
[INF.NAME.634–637](../.x/tests/inference/names/widths.lyr) do.

An integer written with a point or exponent can use the same two words as
one written in digits when its magnitude is below 2^64. The evaluator checks
that every bit below the units place is zero, including the bit that records
any discarded remainder. It then applies the sign. A [pattern](../../tests/compiler/judgments/cases/pattern_exponent.lyr)
compares this integer directly. A [sequence number](../../tests/compiler/judgments/cases/scaled_words.lyr)
of 90071992547409930e-1 thus keeps its last bit even though rounding it to
`f64` would lose that bit. Larger scaled integers remain unsupported.

## Operators

[reals.lyr](reals.lyr) runs `+`, `-`, `*` and `/` on two numbers of one format,
and [quadruple.lyr](quadruple.lyr) the finite ones of `float 128`, with the
whole numbers of [wide.lyr](wide.lyr). Each gives the exact result rounded once,
so `x * x - y` rounds twice, and nothing is contracted or reordered. A sum of
zero is `0` unless both terms are `-0`. An invalid operation, such as
`inf - inf` or `inf * 0`, gives the positive quiet NaN whose only fraction bit
is the highest, and so does any operation on a NaN. Division by zero is no
failure: `f64 1 / 0` is `inf`, `f64 1 / (-0.0)` is `-inf` and `f64 0 / 0` is
`nan`.

For formats up to binary64, [long division and square root](words/radix.lyr)
share a trial subtraction with two-word integer division. Integer pairs start
with the low word. The floating loops start with the high word and produce
57 bits, setting the last bit if any remainder survives for rounding.

For binary128 division, the [quotient](words/quotient.lyr) of the normalized
significands lies between one half and two. Its first 116 bits include the
units bit. Bit 117 records whether the remainder is nonzero. This lets
`quad_rounded` distinguish a tie from a quotient just above it even when
the result is [subnormal](../.x/tests/evaluation/numbers/quadruple.lyr).

[Word comparisons](words/order.lyr) order magnitudes before accounting for
signs. At 128 bits the high word and a sticky bit suffice to classify a number,
but [the order](quadruple.lyr) needs all four words. For `<`, `>`, `≤` and `≥`
the two zeros are equal, and a NaN
stands in no order, not even with itself. So `x < y` and `x ≥ y` may both be
false. An operation counts as a step more than one on integers, a quotient as four
more, and at `float 128` each as 16 or 32 on top of that.

[fused.lyr](fused.lyr) runs `fma x y z`, which is `x * y + z` rounded once, so
`fma x x (-16785408)` of the `f32` 4097 is `1`, where `x * x - 16785408` is `0`. The
product is a whole number times a power of two, and `z` is moved to the same power and
added before the one rounding. An invalid product or sum gives the NaN above, also where
`z` is a NaN. A sum of zero has the sign of a sum of two terms. The operands run from
left to right, and a `z` that a pipeline gives runs first.
[RUN.NUM fused](../.x/tests/evaluation/numbers/fused.lyr) and
[float_fused](../../tests/compiler/execution/cases/float_fused.lyr) pin it.

The
[RUN.NUM operators](../.x/tests/evaluation/numbers/float_operators.lyr), the
[cases of 128 bits](../.x/tests/evaluation/numbers/quadruple.lyr) and the rows
[float_operators](../../tests/compiler/execution/cases/float_operators.lyr) and
[float_quadruple](../../tests/compiler/execution/cases/float_quadruple.lyr) pin
these runs.

## Fast types

A product and the sum that alone uses it may round once at a fast type, by
[chapter 15](../.x/spec/15-numeric.md#floating-semantics), instead of once each.
That is all the profile permits, so a run may have more than one right value.
The evaluator never fuses, which is always permitted. It gives the same bits at
`fast f32` as at `f32`:

```lyren full
let env.core.(arith.(fast), num.(f32))

let rest : fast f32 -> fast f32 -> fast f32 :=
  | x y -> x * x - y

let main :=
  | () -> rest 4097 16785408
```

The run prints `0`. **`1` is as right**, the value with one rounding, and a
backend may give it. So the value of a fast run is one permitted outcome and no
reference for another implementation where the two differ. The decision that
chapter 15 wants on record is the same for every run: nothing was contracted.
[RUN.NUM.992](../.x/tests/evaluation/numbers/fast.lyr) checks this program and
claims no value. The row
[fast_rest](../../tests/compiler/execution/cases/fast_rest.lyr) pins the choice
of this evaluator. Open is whether the `-` above counts as the consuming add.

## Equality

`x = y` is a path and no comparison. The checker accepts it on floating numbers
[as a proposition](../elaborate/propositions.md#what-a-proposition-says) alone.
[Chapter 10](../.x/spec/10-elaboration.md#binding-update-and-equality) names
two comparisons beside it. `ieee.equal x y` compares the numbers: the two
zeros are equal, and a NaN equals nothing, not even itself. `bits.equal x y`
compares every bit, so the zeros differ and a NaN equals one with the same
sign and payload.

The prelude names `f32.nan` and `f64.nan` give the positive quiet NaN of
[chapter 15](../.x/spec/15-numeric.md#floating-semantics), with bits
`0x7fc00000` and `0x7ff8000000000000` respectively. A local or a declaration
can hide the name before the dot. [PRF.REL.040–045](../.x/tests/evidence/relations/laws.lyr)
run these cases. Other payloads come from their bits, as in
`bits.f64 9218868437227405313`, and `bits.equal` tells two payloads apart. The
[float_equality](../../tests/compiler/execution/cases/float_equality.lyr) row
and the [RUN.NUM relations](../.x/tests/evaluation/numbers/float_relations.lyr)
pin both comparisons.

## Bits

`bits.u64 x` gives the bits of an `f64` and `bits.f64 n` the number with the bits
`n`. `bits.u32` and `bits.f32` do so for an `f32`. The evaluator keeps a number
and its bits in the same words, so [reals.lyr](reals.lyr) only makes a record of
the other type, and a payload or a sign cannot change. A step up in the bits of
a positive number is the next number, so
`bits.f64 (bits.u64 1 + 1)` is `0x1.0000000000001p+0`. The
[RUN.NUM bits](../.x/tests/evaluation/numbers/float_bits.lyr) pin these.

## Printing

The observer prints a finite number as a numeral that names it exactly: an
integer below 2^64 in decimal, as `16777216`, and any other in hex, as
`0x1.999999999999ap-4` for `f64 0.1`. A subnormal number starts with `0x0.`
and has the least normal exponent, so `f64 5e-324` is
`0x0.0000000000001p-1022`. The rest prints as `-0`, `inf`, `-inf` and `nan`.

The [display module](words/display.lyr) extracts the exponent and fraction
in Full. It checks every discarded bit before printing a normal number in
decimal. [Whole and fractional neighbors](../../tests/compiler/execution/cases/float_display.lyr)
exercise shifts by zero and by a whole word, including the largest unsigned
64-bit integer and the half step above it in binary128.

The [RUN.NUM cases](../.x/tests/evaluation/numbers/rounding.lyr) pin these.

### Inside a text

A [floating hole](float_text.lyr) takes the shortest decimal in its own
format. Scale the significand and the midpoints on both sides to integers
at a common decimal scale. At each precision, test the truncated prefix
and its successor against the endpoints. The first precision that admits
either gives the shortest length. Use the remaining digits to break a tie.
The [examples](../../tests/elaboration/floats/holes.lyr) cover `f32` and `f64`,
both directions of a tie, subnormals and the two exponent transitions.
[Those of 16 and 128 bits](../.x/tests/evaluation/numbers/float_texts.lyr)
use the same steps with longer integers. [float_digits.lyr](float_digits.lyr) has the
steps themselves, which the [runtime](../generate/runtime_float_text.lyr) of a
generated program joins too.
