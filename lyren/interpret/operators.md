# Operators

How the [reference evaluator](README.md) runs the operators on integers and
truth values. [Floats](floats.md#operators) says how the ones on floating
numbers run.

`+`, `-` and `*` on two integers of one type run their left operand, then
their right one, and wrap at the width of that type, by the rules that
[Addition](#addition) gives for `+`: `u32 3 - 7` is 4294967292,
`i8 (-128) * (-1)` is -128 and `u64 4294967297 * 4294967299` keeps
17179869187, the product modulo 2^64. `<`, `>`, `≤` and `≥` run their
operands in the same order and compare them as signed or unsigned numbers
of that type, so `i8 (-1) < 1` is true and `u8 255 < 1` false. The
condition `x = y` of a guard runs its operands in that order too and holds
when the two numbers, or the two truth values, are the same, and
`decide_bool (x = y)` gives that truth value.

`a ∧ b` runs `b` only after `a` gave true, and `a ∨ b` only after
false, as [chapter 21](../.x/spec/21-resources.md#effects-and-handlers)
lets the other value ignore the delayed right side. A skipped operand
logs nothing, fails nothing and moves nothing: in `now ∧ close h` with
`now` false, `h` stays with its owner, whose frame drops it. The
[RUN.EVAL cases](../.x/tests/evaluation/terms/connectives.lyr) and the
[RUN.NUM comparisons](../.x/tests/evaluation/numbers/comparisons.lyr) pin
these runs.

## Results that may overflow

`checked.add x y`, `overflowing.add x y` and `saturating.add x y` run
their operands as `x + y` does and find its width the same way. A sum
that fits gives `some` of it, `false` and the sum. One that leaves the
range gives `none`, `true` and the end of the range that it passed:
`saturating.add (i8 (-128)) (-1)` is -128 and
`checked.add (u64 18446744073709551615) 1` is `none`. The checker chose
these result types, since
[chapter 14](../.x/spec/14-data.md#arithmetic) names none. The three run
at every width that `+` does.
A sum fits a signed type unless it lies on the wrong side of its first
operand, which the sign of the second one tells, so the evaluator needs
no wider number. The
[RUN.NUM sums](../.x/tests/evaluation/numbers/sums.lyr) pin each result.

The same words before `.sub` and `.mul` do so for `x - y` and `x * y`:
`saturating.sub (u32 3) 4` is 0 and `saturating.mul (i8 64) (-3)` is -128.
A difference is on the wrong side of its first operand the other way
round. The evaluator multiplies the distances of two factors from zero and
compares that product, of up to 128 bits, with the end of the range on its
side. Past 64 bits it compares the exact product with the wrapped one. The
[RUN.NUM differences and products](../.x/tests/evaluation/numbers/bounded.lyr)
pin them, and [bounded_widths](../../tests/compiler/execution/cases/bounded_widths.lyr)
compares each width with a name up to 64 bits with Python's integers.

## Lanes

[lanes.lyr](lanes.lyr) keeps a [vector or a mask](../elaborate/lanes.md) as a list
with one value for each lane. An operator on two vectors gives each pair of lanes to
the code that runs it on two scalars, from the first lane on, so a lane wraps, rounds
and compares exactly as they do, on every machine. `select_lanes` reads the mask and
takes the lane of one vector. Arguments run once, from left to right, before any lane
does. Each lane costs a step and a value record, and one more record where it holds a
new value. A vector with more lanes than there are records ends the run with `limit
5`. A load takes the numbers of the elements, which a later write to an element
leaves alone, and a store writes lane by lane once both arguments have run. A vector
prints as `[0, 5]` and a mask as `[true, false]`.

## Bits

`a & b`, `a | b` and `a ^ b` run their operands like `+` and join the two
words of each, which hold its two's complement, so `i16 (-3) & 255` is
253. `~a` flips the bits within the width: `~(u8 5)` is 250 and
`~(i8 5)` is -6. `a << n` drops the bits that leave the width, so
`u8 255 << 1` is 254 and `i8 64 << 1` is -128, and `a >> n` of an unsigned
number brings in zeros. The width of a shift comes from `a` alone. A
count that is not below it and `>>` of a signed number, which the checker
never accepts, are unsupported 1. The
[RUN.NUM bits](../.x/tests/evaluation/numbers/bits.lyr) pin these runs, and
[bits_widths](../../tests/compiler/execution/cases/bits_widths.lyr)
compares each width with Python's integers.

## Conversions

`u32 x` of a number of another type makes a new number, so `x` keeps its
own type. Its words stay as they are, since they hold the value extended
past its width. The checker accepts a conversion only when the
destination holds the value, and one that does not is unsupported 1,
never cut to the width. The
[RUN.NUM conversions](../.x/tests/evaluation/numbers/conversions.lyr) pin
these runs, and
[wide_conversions](../../tests/compiler/execution/cases/wide_conversions.lyr)
those to and from types of more than 64 bits.

## Division

`div x y`, `mod x y`, `quot x y` and `rem x y` run their operands like `+`
and find the width the same way. The magnitudes divide, by S0's `/` when
both fit a word and otherwise one bit at a time, and the signs then decide
as [chapter 16](../.x/spec/16-division.md#arithmetic) asks: for 7 and -3
the four give -3, -2, -2 and 1. The least number by -1 gives itself and
remainder 0. A divisor of 0 raises `zero_divisor` once both operands ran,
and it unwinds as `fail` does. The [RUN.NUM quotients](../.x/tests/evaluation/numbers/quotients.lyr)
pin these runs, and
[division_widths](../../tests/compiler/execution/cases/division_widths.lyr)
compares each width with a name up to 64 bits with Python's integers.
[quotients.lyr](quotients.lyr) divides numbers of more bits by long division
with digits of 16 bits, and
[wide_division](../../tests/compiler/execution/cases/wide_division.lyr) compares
seven of those widths. Two numbers of a type without a width, as `nat`, do not
divide yet, which the checker refuses.

## Wide numbers

Every operator runs at each width from 1 to 65535, the
range of [numeric profile 1](../.x/spec/15-numeric.md), and wraps, compares
and shifts as at the smaller widths: `u128 0 - 1` is 2^128 - 1 and
`saturating.add (i128 1 << 127) (-1)` is -2^127. A number of a type of more
than 64 bits, and a numeral that no type reached, is exact. Its record
holds two words and its sign, or the offset of more words when two do not
hold it. Those lie in value records of their own, and a number keeps no
word that only repeats its sign. [wide.lyr](wide.lyr) computes an exact
result, or its words up to the width, and then wraps it.

An operation asks for its records and its steps before it starts, so a
number too large for the run ends it with a limit, never with wrong bits:

| Work | Cost | Largest that a run holds |
| --- | --- | --- |
| Keeping a number | one record per four words | about 1,270 numbers of 65,535 bits, then `limit 5` |
| `+`, `-`, `&`, `\|`, `^`, `~`, a shift, an order | two steps per five words | about 2,400 at 65,535 bits, then `limit 6` |
| `*` | one step per six products of two words | one of two numbers of 110,000 bits, then `limit 6` |
| A division | two steps per three products of a word of the divisor and one of the quotient | two of a number of 65,535 bits by one of half as many, then `limit 6` |
| Reading a numeral | one step per six digits, and for a decimal one per six products of a word | a decimal numeral of 20,000 digits, then `limit 6` |
| Printing in decimal | 6n² + 20n of the observer's 4,750,000 units for n words, see [digits.lyr](digits.lyr) | 28,000 bits, then `value other` |

The checker counts a decimal numeral of at most 380 digits past 256 bits,
and a hex one below 2^65533. Numbers of `nat` and `int` have no width, so an
operator gives its exact result, within the same limits:
`18446744073709551615 + 1` is 2^64 at both. The checker reports
[what they lack](../elaborate/rules.md), as a division and the operators on
bits.
[exact_numbers](../../tests/compiler/execution/cases/exact_numbers.lyr)
compares both types with Python's integers, and
[exact_steps](../../tests/compiler/execution/cases/exact_steps.lyr) reaches a
limit by squaring.
[wide_bits](../../tests/compiler/execution/cases/wide_bits.lyr),
[wide_sums](../../tests/compiler/execution/cases/wide_sums.lyr) and
[wide_bounds](../../tests/compiler/execution/cases/wide_bounds.lyr) compare
widths from 65 to 1,000 with Python's integers, and
[wide_steps](../../tests/compiler/execution/cases/wide_steps.lyr),
[wide_arms](../../tests/compiler/execution/cases/wide_arms.lyr),
[wide_values](../../tests/compiler/execution/cases/wide_values.lyr) and
[wide_unprinted](../../tests/compiler/execution/cases/wide_unprinted.lyr)
reach the limits.

## Addition

An addition of two integers of one type runs its left operand, then its
right one, and wraps the sum at the width of that type, as
[fixed-width addition](../.x/spec/14-data.md#arithmetic) does:
`u8 255 + 1` is 0, `u32 4294967295 + 1` is 0 and `i8 127 + 1` is -128.
A number keeps its low word first, the prelude word of its scalar second
and its high word third. The two words hold its two's complement, which
a signed scalar extends past its width with copies of its sign bit and
an unsigned one with zeros, as
[numeric profile 1](../.x/spec/15-numeric.md) reads signed values. So
`u64 4000000000 + u64 1000000000` carries into the high word and is
5000000000, and `i64 (-5) + 3` is -2, which the observer prints with
its minus. Every width from 1 to 64 runs this way, whether a prelude
word names it or not: `i7 (-64) - 1` is 63, as
[RUN.NUM.780 to 785](../.x/tests/evaluation/numbers/widths_arbitrary.lyr)
show for a few. A minus right before a number belongs to the numeral, as
the checker reads it, so `i8 (-128)` holds -128. A number of more bits is
kept [in as many words as it needs](#wide-numbers). The
[RUN.NUM cases](../.x/tests/evaluation/numbers/fixed.lyr) pin each width's
wrap. The checker types the addition by
its left operand, while the evaluator keeps one kind for every integer
value, so it reads the width first from what the source
writes for the left operand: an application of a scalar's constructor,
as `u8` or `i64`, another
addition, or a local or capture
whose binder is written with an integer type, as the input of
`| (x : u8) -> x + 1`, or a transparent alias of one, such as
`let meters := u32`, which it unfolds as the checker does. A declared value gives its
signature's type, and a call that supplies every input of a declared
function gives the width that the result annotation of every clause
writes, past any effects. The candidate of a set, or the clause of a
group, that the call runs has that width too, so
`describe (seconds 3) + 1` adds as an octet when every candidate of
`describe` writes `u8`. When one candidate writes `u32` instead, the
checker still knows the width from the candidate it chose, which the
evaluator does not keep. A call of a local or a capture whose binder is
written with a function type gives the width of the type that its arrows
give once the call's arguments are applied, past any effects, so
`f (u8 255) + 1` is an octet addition for `(f : u8 -> u8 / log)` and a
`u32` one for `(f : u8 -> u32)`.

Where nothing written shows the width, the left operand's value may
carry it. A constructor, as `u8 n` or `i16 n`, gives a number that
carries its width, since the checker typed `n` with the constructor's
scalar and a value is used at one type only, and an addition's sum
carries the width it wrapped at.
So `describe (hours 3) + 1` is a `u32` addition when the hours candidate
gives `u32 255`, `g (u8 255) + 1` is an octet one when `g` is an arm's
binder, and so is a match or a sequence whose value is `u8 255`, as in
`(log "first"; u8 255) + 1`. A call's value takes the width that the
result type of the clause it ran writes, which the checker held the body
to, so `g 255 + 1` is an octet addition when that clause is
`| (x : u8) : u8 -> x`, and so is `x + (u8 100)` for the arm's binder of
`match small () with | x -> ...` when small writes `u8`, or a future's
awaited call of it. Of an overload set, the candidate that ran decides,
not the first one. The width goes into the record, as `u8 n` writes it,
so a call takes no new record, and the 5,555 calls of call_values make
600 in all. An input that writes its scalar gives the
numeral it binds that width the same way, so `g 255 + 1` is an octet
addition for `| (x : u8) -> x` too, which writes no result type.
A type written for a declared sum or an option, as `shape u8` or
`option i8`, also gives the numbers in fields of the sum's parameter and
under `some` their width, so `r + 1` for the r of `leaf r` wraps 255 to 0
at `shape u8` and gives 256 at `shape u32`
([TYP.MATCH.129 to 131](../.x/tests/types/matches/payloads.lyr)), and
`r - 1` for the r of `some r` wraps -128 to 127 at `option i8`
([RUN.NUM.730 to 740](../.x/tests/evaluation/numbers/payloads.lyr)). A
numeral that the checker held to a type, as the `3` of `u8 3` or of a call
whose input is written, carries no type of its own until that one reaches it.
Any other one, whose [type](../elaborate/rules.md) its uses gave or the
default, has its type from the start, since the checker's request `E` tells
it. So `| () : u8 -> 255 + 1` gives 0 and `0.1 + 0.2 < f64 0.3` false
([INF.NUM.014, 015 and 028 to 031](../.x/tests/inference/numerals/open.lyr)).
When the left value is a numeral without a type, as in `0 < n`, the right
operand shows it in the same ways, since the checker gave both one type. An
operation where neither shows it stays unsupported 1 rather than guess the
width. Its operands run before that is known.

```lyren
let bump :=
  | (f : u8 -> u8) : u8 -> f (u8 255) + 1

let same :=
  | (x : u8) : u8 -> x

let main :=
  | () -> bump same
```

```text
$ printf I | cat - tests/compiler/execution/cases/add_local_call.lyr | parse > add_local_call.image
$ printf C | cat - add_local_call.image | elaborate > add_local_call.checked
$ printf C | cat - add_local_call.checked add_local_call.image | settle
accepted
$ printf L | cat - add_local_call.image | interpret | observe
entries 0 body - drops - value 0
```

The arrow written for `f` gives the call its octet, so 255 plus 1 is 0.
An overload set reads the same way when its candidates agree:

```text
$ printf L | cat - add_set_result.image | interpret | observe
entries 0 body - drops describe logs seconds value 0
```

Here [add_set_result](../../tests/compiler/execution/cases/add_set_result.lyr)
called `describe (seconds 3) + 1`, whose candidates both write
`u8 / log`: the seconds candidate logged and gave 255, `describe`'s frame
dropped the seconds handle, and the sum is 0.
