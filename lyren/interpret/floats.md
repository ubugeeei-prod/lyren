# Floating numbers

How the [reference evaluator](README.md) runs `float 16`, `f32` and `f64`,
by [chapter 14](../.x/spec/14-data.md#approximation-and-mathematical-evidence)
and [numeric profile 1](../.x/spec/15-numeric.md#floating-semantics). A
`float 128` needs more than the 64 bits that a number keeps here, so a
numeral at that type is unsupported 1.

## Literals

A numeral is an exact rational. It rounds once, straight to its type, to
nearest with ties to even: `f32 16777217` is 16777216, and
`f32 0x1.000001000000001p+0` is one step above 1, where a stop at `f64`
would give 1. Subnormal numbers stay, a value past the greatest finite one
gives an infinity, and `-0` and `-0.0` keep their sign. No conversion goes
through a machine float.

The evaluator learns a numeral's type where a type is written: from the
constructor `f32` or `f64`, a signature, an input, a result, a field, a
payload or the type of a local. Until then a numeral is a number without a
scalar. If one leaves `main` like that in a unit that names a floating type,
the run is unsupported 1, since the number may be a floating one that
nothing rounded. A unit that names none runs as before.

[literals.lyr](literals.lyr) reads a numeral that is no integer of 64 bits
into a long integer, multiplies or divides it by a power of ten and keeps
the highest 64 bits, with the rest jammed into the lowest one. A format
keeps at most 53 bits, so [floats.lyr](floats.lyr) still sees a tie as a
tie. Every literal of a source has a value: one past 10^5000 or below
10^-5000 rounds as such a power does. The work counts as steps, one for
each forty bytes, so 220 numerals such as `987654321e-323` or one of 7,000
digits fit in a run, and more end with `limit 6`.

## Printing

The observer prints a finite number as a numeral that names it exactly: an
integer below 2^64 in decimal, as `16777216`, and any other in hex, as
`0x1.999999999999ap-4` for `f64 0.1`. A subnormal number starts with `0x0.`
and has the least normal exponent, so `f64 5e-324` is
`0x0.0000000000001p-1022`. The rest prints as `-0`, `inf`, `-inf` and `nan`.

The [RUN.NUM cases](../.x/tests/evaluation/numbers/rounding.lyr) pin these.
