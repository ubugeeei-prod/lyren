# Rules of numbers

What the [next-dialect checker](README.md) accepts of numbers, their types and
their operators, beside its [other rules](rules.md). Every use of a chapter
names it.

- **Floating types.** A numeral checked against a floating type, as in
  `f32 1.5` or the body of `| () : float 64 -> 1e2`, is accepted whatever
  its spelling, since rounding never rejects a numeral. The four formats
  differ from one another and from every integer type. A decimal width
  other than 16, 32, 64 and 128 is a type error at the width, and any
  other width expression is unsupported, as is the constructor
  `float w e`. The checker does not round. The
  [evaluator](../interpret/floats.md) rounds a numeral to the type it has
  here, for every format but `float 128`.
- **Arithmetic.** Both operands of `+`, `-` and `*` have one integer
  type, any of `u8` to `u128`, `i8` to `i128` and the other widths, which
  the result has too, and it wraps at that width, as
  [chapter 14](../.x/spec/14-data.md#arithmetic) asks. The left operand,
  checked first as it runs first, gives the type, so in `u8 255 + 1` the
  numeral is an octet and in `i8 1 + (-2)` an `i8`, while `u8 255 + 256`,
  `i8 1 - 128`, `u16 1 + (-1)` and `i8 1 * u8 2` are type errors at the
  right operand: no conversion joins two integer types, not even two of
  one size. A numeral on the left takes the type of the right operand
  instead, so `10 - u32 3` is a `u32` and `256 - u8 1` a type error at
  the numeral. So does arithmetic on numerals alone, as `1 + 2` in
  `1 + 2 < x`. Two such operands, as in `4294967295 + 1`, whose type full
  Lyren solves from what surrounds them, are unsupported unless `nat` or
  `int` is expected, see exact integers. No arithmetic takes a truth value,
  so `true + 2` is a type error at `true`, as row judgments_bad_add of
  [judgments.jsonl](../.x/tests/judgments.jsonl) says. Two operands of one
  floating type follow the same rule and give that type, as in
  `f64 0.1 + 0.2`, by [chapter 15](../.x/spec/15-numeric.md#floating-semantics),
  and `f64 1.5 + f32 2.5` is a type error at the right operand. An operand
  of any other type is unsupported. The
  [reference evaluator](../interpret/operators.md) runs these at every
  width, so `u8 255 + u8 1` returns 0, as row judgments_wrap says,
  and [RUN.NUM.645](../.x/tests/evaluation/numbers/operators.lyr) wraps
  `i8 (-128) - 1` to 127.
- **Comparisons.** `<`, `>`, `≤` and `≥` take their operands by the
  same rule and give a `bool`. On floating numbers they are the numeric
  comparison of [chapter 15](../.x/spec/15-numeric.md#floating-semantics),
  unordered on NaN, so guards `x < y` and `x ≥ y` leave a case out. An
  order of truth values or texts is unsupported, since no chapter gives
  these operators one, and so is a chain such as `a < b < c`, which shares its middle
  operand and stops at the first false comparison, by
  [chapter 2](../.x/spec/02-language.md#operators-and-extension-scopes).
- **Bit operations.** `a & b`, `a | b` and `a ^ b` take two integers of
  one type by the rule of `+` and give that type, and `~a` gives the type
  of `a`, as [chapter 14](../.x/spec/14-data.md#arithmetic) asks. A bare
  bar ends a clause body, so an or there stands in a group, as in
  [chapter 5](../.x/spec/05-bars.md). `|` after a name that nothing binds,
  as in `(leaf u8 | empty)`, may be a sum and is unsupported, never out of
  scope. Truth values and floating numbers are unsupported operands, since
  no chapter gives them a strict operator, and so is `~3`, whose type its
  surroundings give.
- **Shifts.** `a << n` and `a >> n` have the type of `a`.
  [Chapter 30](../.x/spec/30-execution.md#operation-preconditions) asks
  for a nonnegative count below the width, so a numeral that is none, as
  in `u8 1 << 8`, is a type error at the count, as law R131 asks. Any
  other count is unsupported: without a proof it needs a check that
  requests `fail invalid_shift`, and this fragment has neither proofs nor
  that name. `>>` on a signed type is unsupported, since no chapter says
  whether it copies the sign bit. A numeral on the left is unsupported. At
  a width that is no power of two a count close to it is read only when
  it is spelled in decimal digits.
- **Floating division.** `x / y` on two numbers of one floating type has that type.
  It follows the rule of `+` and needs no evidence about `y`, since
  [chapter 16](../.x/spec/16-division.md#failure-and-evidence) asks for
  that on integers and rationals only and
  [chapter 14](../.x/spec/14-data.md#arithmetic) leaves IEEE division to
  the floating rules.
- **Conversions.** The name of an integer type applied to a number of
  another one converts it, as `u32 x` for a `u8`.
  [Chapter 30](../.x/spec/30-execution.md#operation-preconditions) asks
  that the destination hold the value. The types prove it when it holds
  every value of the source. By law R133 a guard may too, on a local that
  it compares with a numeral, perhaps under `&&`: `u8 n` after
  `when n <= 255`. So may a mask or a shift: `u8 (x & 255)`. Any other
  conversion needs a check that requests `fail out_of_range`, a name that
  this fragment lacks, so it is unsupported, as is one of a `fin` or a
  floating number. A numeral that comes first in a match, a sequence or a
  call takes the type that the conversion names, and later values must
  agree with it. By law R126 no conversion is implicit. `widen x` of the
  [design example](../.x/spec/00-design.md) is no prelude name yet.
- **Division.** `div`, `mod`, `quot` and `rem` take their operands by the
  rule of `+` and give their type, by
  [chapter 16](../.x/spec/16-division.md#failure-and-evidence). A zero
  numeral as the divisor, also under a constructor as in `u8 0` or as the
  value of a declaration that the divisor names, is a type error, and any
  other one needs no check. An input or a name of an arm needs a check, so
  the division adds the effect `fail`, if nothing in scope may say that it
  is nonzero: no guard, no left operand of `&&` or `||`, and no match but
  on another such name. After an arm `0` without a guard the names of the
  later arms, and that subject, are nonzero and need no check. Every other
  divisor is unsupported. So are the names without two operands. `/` and `%`
  on an integer are operator errors.
- **Other operators.** `%` on anything else and `**` are unsupported.
- **Bounded results.** `checked.add x y`, `overflowing.add x y` and
  `saturating.add x y` take two integers by the rule of `+`.
  [Chapter 14](../.x/spec/14-data.md#arithmetic) asks the first for a
  result, the second for an overflow flag and the third to clamp. For
  operands of type `t` they have the types `option t`, `bool` and `t`.
  `sub` and `mul` in the place of `add` give the same three forms of a
  difference and a product. Floating operands are unsupported, since
  [chapter 15](../.x/spec/15-numeric.md#floating-semantics) asks an explicit
  checked operation on them for other reports. A call needs both operands,
  so `checked.add x` is unsupported too. The [reference evaluator](../interpret/operators.md#results-that-may-overflow)
  runs them at every width. A member counts by its own spelling, so an
  import that renames `sub` does not change `checked.sub`. `sub` and `mul`
  are no prelude words and stay free as names.
- **Comparisons of floating numbers.** `ieee.equal x y` and
  `bits.equal x y` give a `bool` for two numbers of one floating type, by
  the rule of `+`. [Chapter 10](../.x/spec/10-elaboration.md#binding-update-and-equality)
  keeps both apart from the path `x = y`, which stays unsupported on
  floating numbers. The [reference evaluator](../interpret/floats.md#equality)
  runs them. No chapter gives them a meaning at another type, so there they
  are unsupported, and so is a call without both operands. `equal` alone is a
  scope error.
- **Integer widths.** `u24` or `i7` names a type and its constructor, as
  `u8` does, unless the unit declares that name. A width of zero or above
  65535 is a type error at the name, and one that starts with a zero, as
  `u08`, is unsupported. Range checks are exact at every width, except
  that a numeral too long for the parse filter to count is unsupported
  at widths above 256. `uint width` and `int width` are not read yet.
- **Exact integers.** `nat` holds the naturals and `int` every integer, with
  no greatest one, as [chapter 15](../.x/spec/15-numeric.md) has them. A
  numeral checks against `int` when it has no fraction and against `nat` when
  it is not negative either. Both types copy, no conversion joins them with
  each other or with a fixed width, and no list of numerals covers them.
  `+`, `*`, the orders and equality take both and never wrap, and `-` takes
  `int`. Arithmetic on numerals alone checks against either type, so
  `let x : int := 1 - 2;` is -1. When two such operands are compared, or a
  text hole holds one, nothing else can constrain them, so they are of type
  `int`, by [chapter 14](../.x/spec/14-data.md#literal-elaboration):
  `4294967295 + 1 < 2` is false. Unsupported are
  - the difference of two `nat`, since no chapter gives `2 - 3` a value,
  - `&`, `|`, `^`, `~`, the shifts, `checked.add` and `div` with their
    siblings, which this fragment has for a fixed width,
  - `nat x` of a number that is no `nat`, `int` as a value and `int 8`,
  - `succ`, which [chapter 4](../.x/spec/04-typed-clauses.md) uses,
  - arithmetic on numerals alone at a fixed width or without an expected
    type, and beside a numeral with a fraction.

  The type `int -> int` of a square does not show that its result may need
  storage, which R125 asks of an interface.
- **Fin.** `fin n` holds the naturals below `n`, so `fin 4` takes 3 and
  no 4, and `fin 0` takes nothing. The bound is a numeral of decimal
  digits that fits a `u32`, and any other spelling or expression there is
  unsupported. A numeral checked against `fin n` is a type error unless
  it is such a natural. The tree image keeps the width of a number rather
  than its value, so a nonzero hex or exponent spelling that fits a word
  is unsupported. The bound may stand under `comptime` or be the name of a
  declaration without a written type that holds a numeral, see
  [values at build time](stages.md).
  A `fin` agrees only with its own bound, all bounds
  share one head for overloads, and neither an operator nor a text hole
  takes one.
- **Numeral patterns.** A numeral matches the one value it names of an
  integer type, also under `some`. It must fit the type as a numeral
  checked against it does, so `256` at `u8`, `(-1)` at `u32` and `1.5` are
  type errors at the pattern, and so is any numeral where the subject is
  no number. The parser reads a negative one only in parentheses. Values
  are compared, never spellings: `16`, `0x10` and `1.6e1` are one pattern,
  and so are `0` and `(-0)`. Integers of at most 256 bits are compared
  exactly, and two wider ones of as many bits count as one. A numeral that
  an earlier unguarded arm already matches, by its value or a name, is
  unsupported: chapter 04 makes such a clause of a function an error, but
  no chapter speaks of an arm. So is a numeral at a floating type, a `fin`,
  a loan or a type still unknown.
  [TYP.MATCH](../.x/tests/types/matches/integers.lyr) and the
  [judgment replay](../../tests/compiler/judgments/README.md#adjacent-cases)
  show each case.
