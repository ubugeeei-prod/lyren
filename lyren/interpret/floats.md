# Floating numbers

How the [reference evaluator](README.md) runs `float 16`, `f32` and `f64`,
by [chapter 14](../.x/spec/14-data.md#approximation-and-mathematical-evidence)
and [numeric profile 1](../.x/spec/15-numeric.md#floating-semantics). A
`float 128` needs more than the 64 bits that a floating number keeps here,
so a numeral at that type is unsupported 1.

## Literals

A numeral is an exact rational. It rounds once, straight to its type, to
nearest with ties to even: `f32 16777217` is 16777216, and
`f32 0x1.000001000000001p+0` is one step above 1, where a stop at `f64`
would give 1. Subnormal numbers stay, a value past the greatest finite one
gives an infinity, and `-0` and `-0.0` keep their sign. No conversion goes
through a machine float.

The checker tells the evaluator the [type of a numeral](operators.md) that
its uses gave, as in `0.5 + 1 < x`. The evaluator learns that of any other one
where a type is written: from the constructor `f32` or `f64`, a signature, an
input, a result, a field, a payload or the type of a local. Until then a
numeral is a number without a scalar. If one leaves `main` like that in a unit
that names a floating type, the run is unsupported 1, since the number may be
a floating one that nothing rounded. A unit that names none runs as before.

An integer numeral is exact until then, in as many words as it needs, since
a `u256` may stand beside an `f32`. [literals.lyr](literals.lyr) reads any
other numeral, with a point or an exponent, into a long integer and
multiplies or divides it by a power of ten. Rounding takes the highest 64
bits of either, with the rest jammed into the lowest one. A format keeps at
most 53 bits, so the rounding still sees a tie as a tie. Every
literal of a source has a value: one past 10^400 or below 10^-400 rounds as
such a power does. The work counts as steps, one for each forty bytes, so
220 numerals such as `987654321e-323` or one of 7,000 digits fit in a run,
and more end with `limit 6`.

## Operators

[reals.lyr](reals.lyr) runs `+`, `-`, `*` and `/` on two numbers of one
format. Each gives the exact result rounded once, so `x * x - y` rounds twice, and
nothing is contracted or reordered. A sum of zero is `0` unless both terms
are `-0`. An invalid operation, such as `inf - inf` or `inf * 0`, gives the
positive quiet NaN whose only fraction bit is the highest, and so does any
operation on a NaN. Division by zero is no failure:
`f64 1 / 0` is `inf`, `f64 1 / (-0.0)` is `-inf` and `f64 0 / 0` is `nan`.

`<`, `>`, `≤` and `≥` compare the numbers: the two zeros are equal, and a
NaN stands in no order, not even with itself. So `x < y` and `x ≥ y` may
both be false. An operation counts as the steps of one on integers. The
[RUN.NUM operators](../.x/tests/evaluation/numbers/float_operators.lyr)
and [float_operators](../../tests/compiler/execution/cases/float_operators.lyr)
pin these runs.

## Fast types

A product and the sum that alone uses it may round once at a fast type, by
[chapter 15](../.x/spec/15-numeric.md#floating-semantics), instead of once each.
That is all the profile permits, so a run may have more than one right value.
The evaluator never fuses, which is always permitted. It gives the same bits at
`fast f32` as at `f32`:

```lyren
let rest :=
  | (x : fast f32) (y : fast f32) -> x * x - y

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

`x = y` is a path and no comparison, and the checker does not accept it on
floating numbers.
[Chapter 10](../.x/spec/10-elaboration.md#binding-update-and-equality) names
two comparisons beside it. `ieee.equal x y` compares the numbers: the two
zeros are equal, and a NaN equals nothing, not even itself. `bits.equal x y`
compares every bit, so the zeros differ and a NaN equals one with the same
sign and payload.

A program cannot make two NaNs that differ yet. Arithmetic gives the one quiet
NaN of [chapter 15](../.x/spec/15-numeric.md#floating-semantics), no numeral
spells a NaN, and no operation turns bits into a number or changes a sign bit.
`bits.equal` reads all words of a number, but no case can show that it
tells two payloads apart. The
[float_equality](../../tests/compiler/execution/cases/float_equality.lyr) row
and the [RUN.NUM relations](../.x/tests/evaluation/numbers/float_relations.lyr)
pin both comparisons.

## Printing

The observer prints a finite number as a numeral that names it exactly: an
integer below 2^64 in decimal, as `16777216`, and any other in hex, as
`0x1.999999999999ap-4` for `f64 0.1`. A subnormal number starts with `0x0.`
and has the least normal exponent, so `f64 5e-324` is
`0x0.0000000000001p-1022`. The rest prints as `-0`, `inf`, `-inf` and `nan`.

The [RUN.NUM cases](../.x/tests/evaluation/numbers/rounding.lyr) pin these.
