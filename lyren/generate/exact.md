# Other widths and exact numbers

## Integers of any width up to 128 bits

An integer is as many words as its bits need, the lowest first, and its highest word is
cut to the rest after each operation, as a `u8` is. So a `u24` is one word and an `i33`
two. A signed one keeps copies of its sign above its bits. The functions that a program
writes for `u128` serve these widths too, as `sum_i33`.

`div` and its siblings take a number of 33 to 64 bits as a `u64` or an `i64` and a
longer one as a `u128` or an `i128`, since the zeros or signs above its bits make it the
same number there. The absolute value of a remainder is less than that of its divisor
and an unsigned quotient is no more than its dividend, so neither is cut. A signed
quotient is, for the least number by -1.

A place of such an integer has a record for each of its words, as that of a `u64`, so
`mut u5` and `mut i70` lend it. A bit field of a packed record is a value of its own here
and shares no word, so writing it is no different.

The numerals of a type below eight bits can cover it, so a match on a `u1` with arms for
0 and 1 needs no other one.

## Exact numbers

A `nat` is 160 bits and an `int` 160 with its sign, inline and without storage, which
holds every number of a fixed width here. Nothing wraps: `+`, `-` and `*` count the bits
that their result can have, from

- the decoded magnitude of a numeral, including one matched under `some`,
- a [top-level value](../.x/tests/inference/numerals/top_level.lyr) initialized
  by a numeral (including a signed or parenthesized one), an exact sum,
  difference or product, or a [block with a known result](../.x/tests/inference/numerals/locals.lyr),
  unless a local binds the name at this use,
- the width of `x` under `nat x` or `int x`,
- a direct call to a single clause with one named input and a body of
  `nat e` or `int e`, if the checker supplied the fixed type of `e`,
- the operands of an operator inside,
- an immutable local whose initializer has a bound,
- an immutable local bounded on every open side by arm or clause guards
  ([evidence.lyr](evidence.lyr)): `<`, `≤`, `>`, `≥` or `=` against a numeral,
  combined across `∧` and nested arms. A `nat` needs an upper bound (such as
  `n < 100` in [TYP.ARITH.152](../.x/tests/types/arithmetic/digits.lyr)), while an
  `int` needs both a lower and an upper bound (such as `-100 < n ∧ n < 100` or
  `n = 7`). Guard rows pop when leaving the arm, apply to steady local bindings
  only (never to `mut` places or shadowed names), and ignore disjunctions,
  negations and `!=`.

For `x - y` on two naturals, use the bound of `x`. The checker may prove
`y ≤ x`. Otherwise compare all five unsigned words of the two evaluated
operands and request `fail out_of_range` when `x < y`. Only the success arm
subtracts. The proof belongs to the infix, separate from its magnitude
and the type of a literal on the right. An operator section such as
`(_ - _) 3` lowers the same infix with 3 on the left.

A short spelling such as `1e19` needs 64 bits. Its square fits, but its cube needs
190 bits. The generator reads the magnitude before applying a sign. It saves a
bound with the local after reading the initializer in the outer scope, so a new
binding of the same name cannot use the old bound by mistake. The generator saves the
bound on the final expression of a block before leaving its scope. It clears
the scratch word on each lowering of a block or operator. A later use of a
constant reads only that bound, so a name in the caller cannot change the
meaning of an initializer. An unknown bound still costs the full width. See the
[placement examples](../../tests/compiler/placement/lists/exact.txt) and
[grid capacity](../../tests/programs/grid_capacity.lyr).

[Measurement span](../../tests/programs/measurement_span.lyr) widens each
reading to an `int` before subtracting. The generator reads the conversion
mark in the callee. A [local function](../../tests/elaboration/refusals/exact_shadowed.lyr)
with the same name does not inherit a bound from the declaration.

Any other operand may fill its words. A result that may need more is unsupported
`expression`. So `nat 18446744073709551615 + nat 1` runs, and so does `nat x * nat x` of
a `u64`, while `n + n` of an input does not. That one needs
[storage](../.x/spec/15-numeric.md#exact-numbers-at-run-time), which this generator does
not request yet, although the [checker](../elaborate/exact.md) admits it.

A numeral that 160 bits do not hold is unsupported, too.

For `f32.round` and `f64.round`, [the generator](conversions.lyr) extends fixed
integers to the same five words as `nat` and `int`. The [runtime](runtime_fused.lyr)
takes the sign and magnitude before it selects the four words to normalise.
When the fifth word of the magnitude is nonzero, the upper four hold at least
97 significant bits. The lowest word then only needs to say whether it was
zero, as the tie in [TYP.ARITH.106](../.x/tests/types/arithmetic/integer_floats.lyr)
shows.

## Not yet

- Integers of more than 128 bits, unsupported `name`.
- Bounds across mutable places and calls whose result type alone gives no range.
- A cell of a `nat` or an `int`, as of a `u128`.
