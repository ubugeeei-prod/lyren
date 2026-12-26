# Rules of the next-dialect checker

What the [checker](README.md) asks of a unit of its [fragment](README.md#fragment),
rule by rule. Anything else that parses is unsupported, not rejected. The
[rules of declarations](declarations.md) are signatures, clauses and their
inputs, type parameters, sums, records and overload sets. Pages of their own
have the rules for [guards and patterns](guards.md) and for
[external bindings](bindings.md).

- **Scope.** A local wins over a declaration and a declaration over the
  prelude. An unknown name and a second declaration of a name are
  rejected, except that an unbound name of one letter from `a` to `z` or
  from `α` to `ω` in a type, as in `let same : a -> a := ...`, is an
  implicit type parameter by chapter 10, see
  [type parameters](declarations.md). A
  longer or capital name, as `item` or `T`, and an expression name stay
  scope errors. A binding scope, as in
  `let {pub} parse := ...`, comes before the name and changes no
  lookup, since every name is visible to the whole unit. The group filter
  checks what it asks of the binding's interface.
- **Types.** Arguments, arm results and annotations unify. A clause
  result annotation fixes the type before its body is checked, so the
  body is checked against it. A match checked against a type, as such a
  body, an argument or a typed value is, checks each arm against it, so
  under `: u8` the arms `1` and `2` are octets. Otherwise each arm is
  checked against the result that the earlier arms fixed, so after an
  arm of `u8 1` the numeral `2` is an octet, and after an arm of a pure
  function a function that logs is a type error. A sequence checked
  against a type checks its last element against it, so `(log "x"; 255)`
  under `: u8 / log` ends in an octet and `256` there is a type error at
  the numeral. A guard must be
  Boolean. A numeral checked against an integer type, as an argument, a
  constructor body, a typed value or the body of `| () : u8 -> 255`,
  must spell an integer within the type, so `u8 256`, `u64
  18446744073709551616` and `1.5` are type errors. A minus right before
  a number belongs to the numeral, so `-128` is an `i8`, while `128` at
  `i8` and `-1` at `u8` are type errors. The parse filter reads every
  digit and records how many bits the value has, so a numeral of any
  length is checked exactly at these widths and never truncated. A hex numeral, as `0xff` or
  `0x1.8p+1`, which is 3, is an integer when no one bit falls below its
  point, and fits when its bits fit the type's width. So is a decimal
  numeral whose digits below the point, once its exponent moves it, are
  zeros, as `2.0`, `1e2` and `1.5e1`. Elsewhere what uses the numeral
  gives it a type, see open numerals. A minus before anything else, as
  `-n`, or a space apart, as `- 1`, is an operation and unsupported. A text
  literal checked against `str` borrows it. Elsewhere it is a `string`.
  Parentheses change neither literal, so `(255)` checks as an octet.
- **Open numerals.** A numeral that no type is expected of takes the type
  that it meets later, since [chapter 10](../.x/spec/10-elaboration.md#from-source-to-an-explicit-term)
  gives a literal its default last. So the 7 of `or_value 7 (some (u8 3))`
  is an octet, a later arm gives an earlier `0` its type, and the uses of
  `let n := 7;` give `n` one. A numeral outside the type that it meets is a
  type error at the numeral, as 300 would be in place of the 7. An operator
  on two open numerals leaves the type open, so in `let x : u8 := 255 + 1`
  the sum is an octet. A type that is still open where its declaration ends
  is `u32`. Full Lyren keeps an exact number there, which this fragment does
  only in a comparison and a hole, see exact integers. So a numeral that no
  `u32` holds, such as `4294967296`, `-1` or `1.5`, is unsupported, and so is
  an operation such as `1 - 2`, which must not wrap. Nor must a later one, so
  for `let f := | () -> 4294967295` the sum `f () + 1` is unsupported at its
  right operand, while `f () + u32 1` has the width of that operand.
  All uses of a local, or of a declaration that is a numeral, share one
  type, where full Lyren generalizes it, so a use at a second number type is
  unsupported, as is `n + 1` for an octet beside `u16 n`. Once a use has fixed
  such a type, any mismatch of number types in the declaration is, since that
  use may have a part in it. Only the 256 of `let n := 256; next n`, whose one
  use asks for an octet, is a type error there.
  [INF.NUM](../.x/tests/inference/numerals/open.lyr) shows each rule.
- **Floating types.** A numeral checked against a floating type, as in
  `f32 1.5` or the body of `| () : float 64 -> 1e2`, is accepted whatever
  its spelling, since rounding never rejects a numeral. The four formats
  differ from one another and from every integer type. A decimal width
  other than 16, 32, 64 and 128 is a type error at the width, and any
  other width expression is unsupported, as is the constructor
  `float w e`. The checker does not round. The
  [evaluator](../interpret/floats.md) rounds a numeral to the type it has
  here.
- **Fast types.** `fast t` is a type of its own for a floating format `t`, or
  for an alias of one. Chapter 14 calls `fast f32` a contract, and the book puts
  what the contract permits into the type, so it is no mode of a scope. It takes
  numerals, `+`, `-`, `*`, `/`, the orders, `ieee.equal` and `bits.equal` as `t`
  does. `fast f32` and `f32` do not mix: an operator or an input that meets
  both is a type error, since chapter 2 converts no value silently. No chapter
  names a conversion between them, so there is none. `fast u32` is a type error
  at `u32`, and `fast a` of a parameter, `fast (fast f32)` and the constructor
  `fast f32 e` are unsupported. `fast` is no reserved word, and a declaration
  of that name hides it. The
  [evaluator](../interpret/floats.md#fast-types) says which value it gives.
- **Local bindings.** In a sequence, `let x := e;` checks `e` and binds
  `x` from the next element to the end of the sequence, as chapter 02
  evaluates `e` once and shares it, and `let _ := e;` consumes the value.
  So does `drop e`, see [chapter 21](../.x/spec/21-resources.md#usage-and-lifetime),
  which gives unit. `drop` alone, as an argument or a value, is unsupported.
  `linear e` gives a value of type `linear t` for `e` of type `t`, which each
  path has to consume by one action: `drop`, a call that takes a `linear t` or
  the result of the function. The end of a scope, `_`, a discard, a second use
  and a failure while a name or an argument has the value are ownership errors.
  A loan of type `ref (linear t)` consumes nothing. No `linear t` stands for a
  `t`, so a function that may drop its input in silence takes none.
  Unsupported are a linear value in a field, sum or another linear value,
  one that a letter stands for, a capture or partial application of one, an
  await with one around, a match or projection on one, a result of `main`, a
  loan for `ref t`, and `linear` of a loan, function, box, vector or letter.
  A result or product may hold one and inherits its linear duty.
  `e` cannot see the new binding, so `let x := x;` names an unknown `x`
  unless an outer one exists. `let n : u8 := 3;` checks the value against
  the written type first, so `256` there is a type error at the numeral.
  Otherwise the local takes the value's own type, and its uses give a
  numeral one, as in `let n := 3;`. A later binding of the same name
  shadows an earlier one. A local is dropped at the end of its sequence,
  so the sequence's value must hold no loan of it: one that surely does is
  an ownership error. Nor may it keep the [arena](regions.md) of a local. A
  local that the value took with it is not dropped, as `b` in
  `(let b := box 3; some b)`. So `(let x := e; r)` gives what
  `match e with | x -> r` does, a value of any type. A pattern takes the
  value apart, see [below](#bindings-of-a-pattern). `let x := mut e;` makes a
  [mutable place](#mutable-places).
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
  the numeral. No arithmetic takes a truth value, so `true + 2` is a type
  error at `true`, as row judgments_bad_add of
  [judgments.jsonl](../.x/tests/judgments.jsonl) says. Two operands of one
  floating type follow the same rule and give that type, as in
  `f64 0.1 + 0.2`, by [chapter 15](../.x/spec/15-numeric.md#floating-semantics),
  and `f64 1.5 + f32 2.5` is a type error at the right operand. A shared loan of
  a number is an operand like the number, by
  [chapter 26](../.x/spec/26-destruction.md#numbers-behind-a-loan). An operand
  of any other type is unsupported. The
  [reference evaluator](../interpret/operators.md) runs these at every
  width, so `u8 255 + u8 1` returns 0, as row judgments_wrap says,
  and [RUN.NUM.645](../.x/tests/evaluation/numbers/operators.lyr) wraps
  `i8 (-128) - 1` to 127.
- **Comparisons.** `<`, `>`, `≤` and `≥` take their operands by the
  same rule and give a `bool`. On floating numbers they are the numeric
  comparison of [chapter 15](../.x/spec/15-numeric.md#floating-semantics),
  unordered on NaN, so guards `x < y` and `x ≥ y` leave a case out. Two texts of one
  type have the order of their bytes, by
  [chapter 14](../.x/spec/14-data.md#operations-of-the-prelude), and a literal beside
  a `str` is a `str`. An order of truth values is unsupported, since no chapter gives
  these operators one, and so is a chain such as `a < b < c`, which shares its middle
  operand and stops at the first false comparison, by
  [chapter 2](../.x/spec/02-language.md#operators-and-extension-scopes).
- **Equality.** `x = y` is the type of the paths from `x` to `y`, by
  [chapter 10](../.x/spec/10-elaboration.md#binding-update-and-equality).
  This fragment reads it as the condition of a guard, see Guards, and in
  `decide_bool (x = y)`, which gives the `bool` of its decision and takes
  the same propositions, joined ones too. No conversion applies
  elsewhere: `x = y` where a `bool` is expected is a type error, and so is
  `decide_bool ready` for a truth value, a number, a text or unit. An
  argument of `decide_bool` that moves a place or has an effect is
  unsupported, since a decision is total and pure and a proposition
  consumes nothing. So are orders alone such as `a < b`, which chapter 10
  states propositions with and this fragment reads as a truth value there,
  `decide`, whose value holds a witness, and `x = y` as any other value.
  `==` and `!=` belong to the first dialect: they are operator errors at
  the operator, in a guard and anywhere else.
- **Truth values.** `a ∧ b`, `a ∨ b` and `¬a` take and give a `bool`.
  `∧` and `∨` delay `b`, which `a` may
  [skip](../.x/spec/21-resources.md#effects-and-handlers), so what `b`
  does counts as what an arm of a match does: a place that it moves
  counts as moved afterwards, and its effects join the computation, so
  a guard `ready ∧ (log "x"; true)` is an effect error. `b` runs after
  `a`, so it cannot use what `a` moved. A number, a text or unit as an
  operand is a type error at it. Any other operand that is no `bool` is
  unsupported on the left, where
  [chapter 12](../.x/spec/12-kernel.md#logical-elaboration) reads the
  same operators on propositions, and a type error on the right, once the
  left one is a `bool`.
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
  in `u8 1 << 8`, is a type error at the count, as law R131 asks. For any
  other count, an integer of any type or a `fin`, the [prover](../prove/README.md)
  looks for a proof, as for both shifts of `(x << n) | (x >> (32 - n))` after an arm
  for 0 and `when n < 32`. A count that is never below the width is a type error too.
  Without a proof either way it needs a [check](effects.md#checks) that requests
  `fail invalid_shift`. That is an effect error where the row does not name it. `>>` on
  a signed type is unsupported, since no chapter says whether it copies the sign bit. A
  numeral on the left is unsupported. At a width that is no power of two a count close
  to it is read only when it is spelled in decimal digits.
- **Division.** `x / y` on two numbers of one floating type has that type.
  It follows the rule of `+` and needs no evidence about `y`, since
  [chapter 16](../.x/spec/16-division.md#failure-and-evidence) asks for
  that on integers and rationals only and
  [chapter 14](../.x/spec/14-data.md#arithmetic) leaves IEEE division to
  the floating rules.
- **Conversions.** The name of an integer type applied to a number of
  another one converts it, as `u32 x` for a `u8`. An alias such as
  `let word := u32` names the same type, so `word x` is that conversion.
  [Chapter 30](../.x/spec/30-execution.md#operation-preconditions) asks
  that the destination hold the value. The types prove it when it holds
  every value of the source. By law R133 a guard may too, on a local that
  it compares with a numeral, perhaps under `∧`: `u8 n` after
  `when n ≤ 255`. So may a mask or a shift: `u8 (x & 255)`. For any other
  conversion the [prover](../prove/README.md) looks for a proof in what the
  program computes and compares around it, as for `u8 (b - a)` after
  `b - a < 200`. If it shows that no number which comes there fits, as in `u8 n`
  after `when 255 < n`, the conversion is a type error. Without a proof either
  way it needs a [check](effects.md#checks) that requests `fail out_of_range`. That is
  an effect error where the row does not name it. A conversion of a `fin` or a floating
  number is unsupported. An operand whose type is open, as a match
  of numerals or a name for one, takes the type that the conversion names, or `u32` where
  a guard, a mask or the numeral of `mod x 7` proves that the value fits. By law
  R126 no conversion is implicit. `widen x` of the
  [design example](../.x/spec/00-design.md) is no prelude name yet.
- **Evidence after a loan.** A proof about one read authorizes no other
  read, and [a possible write ends it](../.x/spec/26-destruction.md#evidence-across-mutation).
  Whoever takes a local as `mut` may write to it, at once or later through
  a pointer that it kept. So from its first exclusive loan on no guard
  proves anything about that local, not even a guard after the loan. Give
  the number a new name, as in `match n with | m when m ≤ 255 -> u8 m`:
  `m` is a copy, which the loan does not reach. A clause value may run
  again, and what a guard proves of a local around it has to hold for every
  run. So once `| k -> u8 n` relies on a guard that compares `n`, an
  exclusive loan of `n` is unsupported.
- **Integer division.** `div`, `mod`, `quot` and `rem` take two integers by
  the rule of `+` and give their type, by
  [chapter 16](../.x/spec/16-division.md#failure-and-evidence). A zero
  numeral as the divisor is a type error, and any other one needs no check.
  So is one under the name of an integer type, as in `u8 0`, or behind the
  name of a constant, at most eight constants away. An input or a name of an
  arm needs a check, so the division adds the effect `fail`, if nothing in
  scope may say that it is nonzero: no guard, neither its own nor that of an
  earlier clause for the same type, no left operand of `∧` or `∨`, and no
  match but on another such name. An arm for 0 without a guard excludes zero:
  in the later arms the number that they name is nonzero, and so is the local
  that the match reads, until the match ends or a loan may write to it. A
  division by a nonzero name needs no check. A clause value may run again, so
  once `| k -> div x n` relies on an arm for 0 around it, an exclusive loan of
  `n` is unsupported, as after a conversion. For every other divisor the
  [prover](../prove/README.md) looks for a proof: `div x n` after `when 0 < n` needs
  no check, `div x (n + 1)` after `when n < 9` neither, and a divisor that is always
  zero there, as in the arm for 0, is a type error. Without a proof either way the row
  has to let the division [fail](effects.md#checks). The names without two operands are
  unsupported. `/` and `%`
  between integers are operator errors at the operator.
- **Other operators.** `%` of other numbers and `**` are unsupported.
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
- **Fused product and sum.** `fma x y z` takes three numbers of one floating type and
  gives that type. [Chapter 14](../.x/spec/14-data.md#arithmetic) shows its order, and
  by [chapter 15](../.x/spec/15-numeric.md#floating-semantics) `x * y + z` is rounded
  once. One operand has to show the type: `fma 2.0 3.0 z` takes that of `z`. Three
  numerals are unsupported, whatever the call is checked against, and so are integers,
  vectors, a call without exactly three operands and `fma` as a value. A local or a
  declaration may take the name. In `z |> fma x y` the input is `z`. The
  [evaluator](../interpret/floats.md#operators) runs every format.
- **Comparisons of floating numbers.** `ieee.equal x y` and `bits.equal x y`
  take two numbers of one floating type by the rule of `+` and give a `bool`.
  [Chapter 10](../.x/spec/10-elaboration.md#binding-update-and-equality)
  keeps both apart from the path `x = y`, which stays unsupported on floating
  numbers. The [reference evaluator](../interpret/floats.md#equality) runs
  them. No chapter gives them a meaning at another type, so there they are
  unsupported, and so is a call with one operand. `equal` counts by its own
  spelling as `sub` does: an import that renames it changes neither
  comparison, it stays free as a name, and alone it is a scope error.
- **Bits of floating numbers.** `bits.u64 x` takes an `f64` and gives a `u64`,
  `bits.f64 n` goes back, and `bits.u32` and `bits.f32` do the same with an
  `f32`, as [chapter 15](../.x/spec/15-numeric.md#floating-semantics) says. The
  operand is checked against its type as an argument is, so `bits.u64 (f32 1)` is
  a type error at `f32` and `bits.f32 4294967296` one at the numeral.
  [RUN.NUM](../.x/tests/evaluation/numbers/float_bits.lyr) shows each. Any other
  type after the dot, a second operand and `bits.u64` without one are
  unsupported.
- **Text.** Both text types allow the escapes `\\`, `\"`, `\'`, `\$`,
  `\n`, `\r`, `\t`, `\0` and `\u{H}` with one to six hex digits that
  name a scalar, outside the surrogates. Any other escape, `\xHH`
  included, is a literal error at its backslash, before or after a hole.
  A raw literal such as `raw "\d+${x}"` keeps every byte as written, so
  it has no escapes and no holes. `${` opens a hole, whose expression is
  checked like any other, reading its places through shared loans, so
  `"x=${nope}"` is a scope error and `"${h}${h}"` no use after a move.
  A field in a hole is read in place too, so `"${r.id} ${r.title}"`
  leaves `r` where it is. A hole's value renders as text, as
  [quotation and interpolation](../.x/spec/14-data.md#quotation-and-interpolation)
  asks: an integer in decimal, as R220 renders a sum, and text as it is,
  as R221 renders a nested string. So a literal whose holes hold integers
  or text, as `"n=${u8 255 + 1}"` or `"a${"b${1}"}"`, is a `string`,
  multiline ones included. How any other type renders, such as a truth
  value or a nominal handle, is not specified for this fragment, so its
  hole is unsupported once every part of the literal checks, and an
  error in a later part wins over it. A literal with holes makes new text
  each time it runs, so against `str`, which borrows text that exists, it
  is unsupported too. Byte literals are unsupported,
  so naming `bytes` is never an unknown name.
- **Integer widths.** `u24` or `i7` names a type and its constructor, as
  `u8` does, unless the unit declares that name. A width of zero or above
  65535 is a type error at the name, and one that starts with a zero, as
  `u08`, is unsupported. Range checks are exact at every width, except
  that a numeral too long for the parse filter to count is unsupported
  at widths above 256. `uint 32` and `int 7` are other names of the types `u32` and
  `i7`. A width that is an input, as in `uint n`, and one that decimal digits do not
  spell are not read yet, and neither is `uint 32 3`, which makes a value.
- **Exact integers.** `nat` holds the naturals and `int` every integer, with
  no greatest one, as [chapter 15](../.x/spec/15-numeric.md) has them. A
  numeral checks against `int` when it is an integer and against `nat` when it
  is not negative either. Both types copy, and no list of numerals covers
  them. `+`, `*`, the orders and equality take both and never wrap, and `-`
  takes `int`. So `let x : int := 1 - 2;` is -1. When whole numerals, or sums,
  differences and products of them, are compared with one another, or a hole of
  a text holds one, no other use can fix their type, so it is `int`, the
  default of [chapter 14](../.x/spec/14-data.md#literal-elaboration):
  `4294967295 + 1 < 2` is false. The rule of conversions holds here too: every
  integer type fits `int` and every unsigned one `nat`, while `u8 n` of an
  `int` needs a guard for both ends, as `when (0 ≤ n) ∧ (n < 256)`.
  Unsupported are
  - the difference of two `nat`, since no chapter gives `2 - 3` a value there,
  - `&`, `|`, `^`, `~`, the shifts and `checked.add` with its siblings, which
    chapter 14 describes for a fixed width, and `div` with its siblings,
  - `int 8` and `int n` for a `nat`, since
    [chapter 2](../.x/spec/02-language.md) applies a type to its width in this
    form too, and `int` as a value,
  - `succ`, which [chapter 4](../.x/spec/04-typed-clauses.md) uses.

  The type `int -> int` of a square does not show that its result may need
  storage, which R125 asks of an interface.
- **Futures.** `future e` retains `e` without running it, so making a
  future has no effect and the effects of `e` stay latent in its type.
  Its moves happen when it is made, since a future owns its captures. A
  future has one owner and never copies. `.await` consumes it and adds
  `async` and its latent effects.
- **Scopes of futures.** `join` and `race` take one product of futures, as in
  `join (f, g)`, `join (f,)` or `jobs |> join`, and give a future, as
  [chapter 29](../.x/spec/29-concurrency.md#inputs-and-effects) says. Making
  a scope runs no child, so it has no effect, and it consumes every future of
  its product. Awaiting it has the effects of all children, also of those that
  lose a race. `join` gives the product of their results, each at the place of
  its child and with its label, and unit for `join ()`. `race` gives one of the
  results, so its children have one type. A child of another type is a type
  error there, and so is `race ()`, which has no winner, at the call. A
  component that is no future is a type error at it. `join` or `race` as a value
  of its own is unsupported.
- **Scopes of tasks.** `with scope (e)` runs `e`, and `fork f` in `e` gives the
  scope a future to run. The scope ends once its tasks have, so none outlives
  it, see [chapter 29](../.x/spec/29-concurrency.md#scope-arbitration).
  `fork f` is a task, which `.await`, `join` and `race` take like a future. The
  scope may run a task from the fork on until it ends itself. So `async` and the
  effects of the task are those of the scope, also when nothing awaits the task,
  and an await of it adds `async` alone. The failure of a task is one of its
  scope: an `attempt` around the scope catches it, and one in `e` around the
  await does not. A task that catches its own failure, as
  `fork (future (with attempt (e)))`, gives it as data. The `u32` `n` of
  `with (scope n) (e)` changes no rule for `e`.

  A task in the value of its scope, alone or in a product, or a join of one is a
  `region` error at the scope. A task of a scope further out may leave the inner
  one. No other type tells the scope of a task in it. So a task in an option, a
  result, an array or a cell, one that a future or a clause value uses, and one
  where a function takes a future or a value of any type are unsupported. So is
  a task beside a future in the arms of a match. `fork` goes to the scope around
  it in the same function. Where there is none, as in a clause value or in
  another future, it is unsupported, since no effect row says that a function
  forks. A task keeps the [loans](loans.md#functions-and-futures) of its future
  up to its await. One that nobody awaits may run after the names of `e` are
  gone, see [tasks that nobody awaits](loans.md#tasks-that-nobody-awaits).

  A task may not share a cell with anybody, see
  [chapter 21](../.x/spec/21-resources.md#sharing-and-asynchronous-work). That is
  an `ownership` error at the name of the cell in the future, or of a record, a
  sum or a loan that leads to one. The task may own a cell and borrow anything
  else, also exclusively. A function or a future whose effects have `state` may
  retain a cell, and its type does not say which. So `fork` of what uses one is
  `unsupported sync` at its name. A function with `async` in its row may give a
  task what its letters and type parameters stand for. So may one whose type has such
  a function in any part, as an option of one that it gives or an input of its
  callback. A use of either is `unsupported sync` if a letter of that row stands for
  `state`, or if a parameter, or an unknown constructor `f` with its argument, stands
  for a type that does not cross.
- **Cells.** A cell owns its contents and never copies. `cell.set`
  needs only a shared loan, yet it replaces the contents, so it adds
  `state`: shared access does not make interior mutation pure, see
  regions for the writes that hide. A cell's
  contents agree both ways when cell types unify. Every thread shares a
  top-level value, so one that holds a cell would need `sync`, which is
  unsupported.
- **Atomic cells.** `atomic t`, its operations and their memory orders have
  [rules of their own](atomics.md).
- **Regions.** A loan of `ref {r} t` or `mut {r} t` names its region, and
  a write through it has the effect `state r`. The coarse `state` is that
  of any region: it covers `state r`, which does not cover it, and a
  write through a loan without a region has it, as do writes to two
  regions together. A callee's region stands for the state of what the
  call lends, so a write to the caller's loan of `q` is `state q` there.
  A loan keeps its region in a record or an array, so for `h.link` or
  `xs[0]` that is a loan, and for a part of what it lends, the state is that of
  this loan, also where `h` or `xs` is a local.
  A write to an owned cell of the computation or to a new one hides, as
  [chapter 21](../.x/spec/21-resources.md) allows, since no one else
  observes it. A cell that a clause value or a future captured, or that a
  guard only reads, keeps the coarse effect. Where a declaration names a
  region, only a loan of that region fits it. A slice has the region of what it
  borrows, see [its state](slices.md#state).
- **Regions of functions.** Two function types that name regions have to agree in
  what each result borrows from. So `second`, which gives its second loan back, does
  not fit a field, an element or an arm of type
  `ref {a} t -> ref {b} t -> ref {a} t`, and `flip second` does. The names do not
  matter. Two functions are a type error there though no call of them could go
  wrong, which is the price of comparing types alone and no defect. A clause value
  takes part with the type that it has by itself, so `| (x y : ref t) -> x`, whose
  result may lend each input, does not fit. Nor does a function that wants two
  loans of one region, as `ref {a} t -> ref {a} t -> u32`, where the type keeps
  them apart.
- **Fin.** `fin n` holds the naturals below `n`, so `fin 4` takes 3 and
  no 4, and `fin 0` takes nothing. A numeral checked against `fin n` is a
  type error unless it is such a natural. The tree image keeps the width of a
  number rather than its value, so a nonzero hex or exponent spelling that fits
  a word is unsupported. The bound is an [index](indices.md).
  A `fin` agrees only with its own bound, all bounds
  share one head for overloads, and neither an operator nor a text hole
  takes one.
- **Slices.** `slice A` borrows a contiguous initialized range of `A`, as
  [chapter 21](../.x/spec/21-resources.md#places-bits-and-raw-memory) says, and
  `slice A n` states its length. A range of an array makes a
  [slice](slices.md). `slice.len : ref (slice A) -> u32` counts the elements, and
  `slice.get : u32 -> ref (slice A) -> option (ref A)` looks up one as
  [chapter 43](../.x/spec/43-operations.md#storage-text-and-services) gives it.
  The lookup is total and adds no failure effect, so a pure guard may use it,
  and a shared input reborrows an exclusive slice for reading. The index is
  still `u32`, the default integer type. Chapter 43 asks for the target index
  type, which [layout queries](layouts.md#layout-queries) give.
  [slice.at](slices.md#an-element-that-is-there) takes a `fin n`, and `slice.split_at`
  is missing. The [general `len`](slices.md#general-length) counts a slice and any other
  value that has a length. A local or declaration named `slice` hides the word.
- **Storage.** `box t` and `vector t` own what they hold and never copy, so
  a second consuming use of a place is an ownership error. `box e` and
  `box.init e` give a box of the payload's type and add the `alloc` and
  `fail` effects, so a pure signature does not admit them. Here the
  direct initializer `box.init` has the same type as `box`. A
  [vector](vectors.md) grows instead. `arena n` makes a `provider` from a `u32`
  capacity, and `alloc p` makes a handler from a provider. A `with` scope
  of that handler checks its body as it is, as
  [construction in place](../.x/spec/25-placement.md) asks. So an argument
  or a receiver lends the place that the body names:
  `append (with (alloc r) (h)) h` makes the two loans of `append h h`, as
  MEM.OWN.024 shows. `attempt` consumes what its body gives instead. The
  [placement replay](../../tests/compiler/placement/README.md) owns those
  rules in the generator.
- **Storage regions.** No box or vector may outlive the arena that serves it.
  [Storage regions](regions.md) says which ways out are rejected, which are
  unsupported and which are still open.
- **Pointers.** `ptr t` is a raw pointer that only reads and `ptr_mut t`
  one that also writes. `ptr.from_ref` derives the first from a `ref`
  origin and `ptr.from_mut` the second from a `mut` origin, as
  [addresses and access authority](../.x/spec/23-provenance.md) asks.
  Neither has an effect. An input `x : mut u16` is a shared origin too, whose
  pointer is a `ptr u16`: a `ref` input of an unknown type reads through an
  exclusive loan. `ptr.read` reads through `ptr`, `ptr.write`
  writes through `ptr_mut`, and both request `unsafe`. A `ptr` where
  `ptr_mut` is expected is a type error, since a write may not recover
  permission from a shared view, and a `ptr_mut` does not narrow to a
  `ptr` yet. The boundary `with unsafe (e)` discharges `unsafe` from `e`
  and adds its other effects to the enclosing computation. Every other
  handler leaves `unsafe` in place. The sequence form
  `let _ := with unsafe;` does the same for the rest of its sequence, and
  what ran before it keeps its effects. A pointer keeps no loan of its
  origin, unlike a `ref` result, see [kept loans](loans.md).
- **Projections.** `p.name` gives the field `name` of the record that `p`
  holds, or the component `name` of a [product with labels](products.md), alone or
  in a type of its own, also through a `ref` or `mut` loan of it, as
  [chapter 26](../.x/spec/26-destruction.md#field-projection-functions)
  reads it: `p` is read through a shared loan and stays where it is. A
  copyable field read by value is a copy, so `s.width + s.height` reads
  `s` twice. A shared use reads the field in place, so it need not copy:
  a text hole, a callee, the next projection of a path
  such as `f.inner.width`, and a `ref` input, which borrows a part of `p`
  for the call. So `poke s s.width`, whose first input is `mut`, is an
  ownership error at `s.width`, while a copy of `s.width` ends before the
  call starts. A part of a [packed record](layouts.md#explicit-layouts) may
  lie at any address, so a `ref` input borrows one only when its type has the alignment
  one. A label that the record does not declare, and any field of a scalar, are type
  errors at the label. A receiver whose type is still unknown is unsupported. A field
  that does not copy moves out of a local that has it, as in `let n := p.name;`. A later
  use of `p` or `p.name` is an ownership error until a write gives the field back. A
  move out of a capture or in a guard is unsupported. Out of `xs[0].name` it is an
  ownership error, see [vectors](vectors.md), and out of a loan where a type needs the
  owner, see [taken.lyr](taken.lyr). A field for a `mut` input lends its own place, see
  [updates](updates.md).
- **Fields as loans.** Where the type needed is a `ref t`, as for the result of
  `ref person -> ref (box u8)`, `p.name` lends the field where it lies, copyable or not,
  as [chapter 26](../.x/spec/26-destruction.md#field-projection-functions) asks. A field
  that stores a `ref t` gives that loan instead. The value keeps the loan of `p`, so it
  cannot leave the scope of a `p` that the scope owns, and it has the region of the last
  loan on the path. Where a `mut t` is needed, a field behind a `ref` is a type error,
  and `p.name` of a local `p : mut {r} t` lends that field alone from there on, so any
  other loan of it ends. The same holds for `xs[i]`, since indexing selects a
  [place](../.x/spec/30-execution.md#indexing) too. A `mut r` without a region gives a
  `mut` without one. Unsupported are a `mut` of a part of an own local, or for a named
  region of a loan without one, one of an element that is not directly in a local array
  or slice, a field of what a stored `mut` lends, a stored text or slice as a `ref`, a
  named region that no loan on the path has and a field of a temporary. With no type
  needed, as in `| (p : ref person) -> p.name`, a field that does not copy is still
  unsupported. See [demands.lyr](demands.lyr) and its
  [cases](../.x/tests/ownership/projections/results.lyr).
- **Generic default.** `default ()` takes unit and constructs the type
  its context fixes. The target must be a nominal type with a unit
  operation: a unit entry, or for a record the empty input when every
  field has an initializer. Its declaration is the origin of the derived
  dictionary, also through an alias, and the call runs that operation,
  with all initializers' effects for a record. Checked against a
  known nominal type, as an argument or the body of a clause with a
  result annotation is, the call resolves at once and the entry's effects
  join the computation that makes it, so a guard that calls `default ()`
  for a type whose unit entry is random is impure. While a declaration
  whose check still runs has been used recursively, a call whose entry
  may diverge is unsupported recursion: the entry may run that
  declaration and so the call again, the circular derivation that
  [chapter 07](../.x/spec/07-defaults.md#generic-default) rejects, as
  when a function with a written signature takes the default of a type
  whose entry calls it. An entry that runs a recursion whose check has
  ended still resolves. A target fixed only after the call, as by a
  declaration's written signature or the `option` around it, is resolved
  at the end of the declaration, where an entry with effects is
  unsupported. The availability of a default
  never chooses the target: an unknown target in a value is rejected as
  ambiguous, a type without a unit entry has no default and a scalar has
  no implicit zero. An unknown target in a function would need
  generalization, so it is unsupported. `default` itself is no value.
- **Circular default.** What a unit entry uses, directly or through
  functions, values and aliases, cannot take the default that the entry
  derives, a type error. A type is known by name while its clauses are
  checked, but its constructors are not, so a clause that constructs its
  own type is unsupported recursion. So is taking the default from
  another clause of the type, from an entry of another type or from a
  record's initializer, since the unit entry may never run those. An
  entry that only passes on a function that takes the default is
  rejected when the type comes first, and accepted when the function
  does, since the entry then lacks the function's `diverge`.
- **Ownership.** [copies.lyr](copies.lyr) tells what copies. A record, a sum, a result,
  an option and a product copy when all their parts do, and a value of a `new` type, an
  exclusive loan and an unsolved type never do. An array copies if its elements do,
  wherever it stands. A `string` owns its text and moves, while `log`, an operation of
  the host, a hole of a text, `=` and an order only read it, and a `str` copies. A
  consuming use moves the place, and any later use of it is rejected, unless its type
  was unsolved and turned out to copy. While the type is unsolved, a use that needs a
  copy is unsupported. A `ref` input lends its argument, a `mut` input lends it
  exclusively and a call lends the function. An exclusive loan given to a `ref` input is
  reborrowed for reading, unless the input takes that loan whole, as `ref (mut t)` does,
  and a shared loan given to a `mut` input is a type error. A match owns its subject.
  Arms are alternatives: each starts from the moved states before the match, and
  afterwards a place counts as moved if any arm moved it. A declared value can be lent
  but never moved out. [MEM.OWN](../.x/tests/ownership/owners/uses.lyr) shows the moves
  and the loans below.
- **Borrow-checking boundary.** The call checks below cover a fragment of
  the [target algorithm](../.x/spec/26-destruction.md#borrow-checking).
  They follow loans forward through one clause, by place and not by field:
  lending a field lends the place that owns it. The loans that a value keeps
  are known by [its parts](loans.md#parts).
  General region inference is missing: a cell of this computation that
  [takes on a loan](loans.md#what-a-call-stores), and what a function's type
  leaves open, need it. A loop is a recursive call, whose loans its signature
  bounds. See
  [Suite 48](../../tests/compiler/destruction/).
- **Loans.** A local lent to a call, perhaps in parentheses, stays lent
  until the call returns, after its later arguments. While it is lent it
  may be lent shared again or copied: moving it and lending it
  exclusively are rejected. What an exclusive loan or a pointer may write
  agrees in its effects both ways, so a local that holds a pure function
  fits no `mut (u32 -> u32 / log)`: the call could leave one that logs, as
  [EFF.ROW](../.x/tests/effects/rows/places.lyr) shows. An exclusive loan
  takes effect as its call starts, so a shared loan to another argument of
  the same call conflicts with it, as in `append stream stream` for a `mut`
  and a `ref` input. A reader inside an argument's own call has ended by
  then, so `reserve stream (size stream)` is accepted, and so is a copy.
- **Pipelines.** `x |> f a` is the call `f a x`, as
  [chapter 02](../.x/spec/02-language.md#checking-and-evaluation) says, and
  `x |> (f a)` calls what `f a` gives. The input runs first, so if both
  sides name a local, the input is checked before the stage: what it moves is
  gone for the stage, as in `h |> keep (read h)`, and a loan that ends with it
  does not stop the stage from moving the place, as in `read h |> keep h`.
  Such a stage has to call a function by its name: a group, an overload set or
  a type there is unsupported. In every other pipeline the order shows in no
  verdict, so the call is checked as `f a x`, where the arguments of a generic
  stage give a numeral its type. A mismatch of the input is reported at the
  stage. [INF.PIPE](../.x/tests/inference/pipelines/order.lyr) shows these.
- **Kept loans.** A value may keep a loan past the call that took it. A
  name whose loan a later move or exclusive loan of the owner ended is an
  ownership error if it is used again, see [loans.md](loans.md).

What it asks of effects, handlers and failures stands in [effects.md](effects.md).

## Mutable places

`let x := mut e;` takes the value of `e` and makes `x` a place that may change, as
[chapter 21](../.x/spec/21-resources.md) asks of every exclusive loan. A plain `y`
is copied or moved there, so an owned input `h` gets such a place by `let h := mut h;`.
If `e` is a place that may change, `mut e` lends it anywhere, so `mut p.x` is a loan.
[places.lyr](places.lyr) asks the question for every way to such a loan: an argument
of a `mut` input, `ptr.from_mut x`, a range `mut xs[a..b]`, `xs[i] := e;` and the
[writes](updates.md) `x := e;` and `p.y := e;`.

- What a plain `let`, a declaration, an owned input or a name of a pattern binds is
  never lent exclusively, an ownership error at that place. It holds for values that
  copy too, since a copy made earlier or later could otherwise see the write.
- What lies behind an exclusive loan may be lent on. A new value has no place, so for
  a `mut` input it is an ownership error. With `id : a -> a` the loan goes inward, and
  `set (id x) 7` lends `x`. So it does into a block and each arm of a match, whose loan
  may be of any arm's place. `let q : mut u32 := x;` lends `x` too, but no tuple does yet.
- The value may be a number, a truth value, a text, a product, a record, a sum, an
  option, a result, a cell, a box, an atomic cell, an owner of a nominal type, an
  array, a vector or a [function](updates.md#functions-in-a-place). It may hold no loan,
  for a write could store another one there, which nothing follows yet.
- Unsupported are a place for a future, a task, a provider or a value of a type
  parameter, and `mut p.0`. `ptr.write` through `ptr.from_mut x` changes a number or
  a truth value, and other types only pass the checker.

`tests/soundness/ownership/place_*` shows each type with and without `mut`.

## Bindings of a pattern

`let (a, b) := e; body` means `match e with | (a, b) -> body`, as
[chapter 02](../.x/spec/02-language.md#declarations-and-scope) says. The body is the
rest of the sequence, so the names stand in the scope of the sequence as those of any
other `let` do. The checker, the [evaluator](../interpret/) and the
[generator](../generate/) read it there, see [openings.lyr](openings.lyr), and no
stage nests what follows.

- Any pattern of an arm may stand there: a product in a product, a record by its
  labels as `(x := a, y := b)`, `_`, `()`, a part with its type as `(a : u8, b)`, and
  the constructor of a type of one shape, as `handle n` or `box p`.
- `let (a, b) : t := e;` checks `e` against `t` before a name is bound. The pattern
  then opens the checked value, so `(300, 3)` against `(u8, u32)` is a type error at
  `300`.
- Each part that owns something moves to its name and is dropped once. What `_`
  leaves out stays with the value and drops with it.
- The pattern has to take every value. `let (a, 1) := e;` is a coverage error at the
  pattern, and `let (a, b, c) := e;` for a pair a type error there.
  [RUN.UNIT](../.x/tests/evaluation/units/openings.lyr) shows these rules.
- The names keep the sizes that [recursion](recursion.md) reads, also under a type.

A run of bindings is as long as the [limit](limits.md) `bindings` allows, 512 names in
scope, whether plain or by pattern: 250 patterns of two names pass every stage, and 300
end with `limit bindings`.

Not yet: a pattern that binds a name twice, a pattern after `:= with h`, and one at the top of a unit, which the parser refuses. The generator takes
[products that own something](../generate/owners.md) apart too, within its
[gaps](../generate/README.md#not-yet).
