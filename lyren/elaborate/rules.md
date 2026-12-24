# Rules of the next-dialect checker

What the [checker](README.md) asks of a unit of its [fragment](README.md#fragment),
rule by rule. Anything else that parses is unsupported, not rejected. The
[rules of declarations](declarations.md) are signatures, clauses and their
inputs, type parameters, sums, records and overload sets.

- **Scope.** A local wins over a declaration and a declaration over the
  prelude. An unknown name and a second declaration of a name are
  rejected, except that an unbound name of one letter from `a` to `z` or
  from `α` to `ω` in a type, as in `let same : a -> a := ...`, is an
  implicit type parameter by chapter 10, see
  [type parameters](declarations.md). A
  longer or capital name, as `item` or `T`, and an expression name stay
  scope errors. A binding scope, as in
  `let {public} parse := ...`, comes before the name and changes no
  lookup, since every name is visible to the whole unit. The group filter
  checks what it asks of the binding's interface.
- **External bindings.** A record declaration whose first three fields
  give values to `subject`, `direction` and `symbol`, in that order, is
  the metadata record of
  [chapter 35](../.x/spec/35-abi.md#binding-and-target-selection), since
  the language has no other syntax for one. `target`, `convention` and
  `failure` must follow, in that order and with nothing after them, or
  the binding is unsupported. Any other record stays ordinary, and so
  does one that only states the types of these fields.

  The checker reads each word from a quoted literal. A raw or multiline
  literal, an escape, a hole and a name may spell the same word, so they
  are unsupported. Any other value is a type error, as is a word that
  the field does not admit: a direction other than `export` or `import`,
  a symbol that is no nonempty ASCII C identifier, a target other than
  `x86_64-linux-none` or `thumbv7m-none-eabi`, a convention other than
  the one of its target, `sysv64` or `aapcs32-base`, and a failure
  policy other than `infallible`, since the chapter spells no fallible
  one. A second binding of the same target, direction and symbol is a
  type error at that symbol.

  The subject must name a function that the unit declares. A value that
  is no function is a type error, and a constructor or a clause value is
  unsupported. Every input and the result must have a place in a C
  signature: an integer of 8, 16, 32 or 64 bits, `f32`, `f64`, a raw
  pointer or a record of these. A lone unit input states no parameters
  and a unit result no value. A `bool`, an option, a `fin`, any other
  number type and a type parameter have no place, a type error at the
  subject. A loan, a slice, a text, a box, a function and a nominal
  wrapper would cross through a lowering that the checker does not know,
  so they are unsupported, as are 64-bit integers and floats on the
  board, which [chapter 36](../.x/spec/36-freestanding.md#board-contract)
  leaves open. A subject that may fail or suspend is an effect error,
  since neither crosses an infallible boundary.

  The checker does not compare an import with an export of the same
  symbol, and it checks no layout or requested offset.
  [ABI.LINK](../.x/tests/abi/link/fields.lyr) shows each rule, and its
  [gaps](../.x/tests/abi/link/gaps.lyr) keep what is unsupported.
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
  is `u32`. Full Lyren keeps an exact number there, which this fragment
  lacks, so a numeral that no `u32` holds, such as `4294967296`, `-1` or
  `1.5`, is unsupported, and so is an operation such as `1 - 2`, which must
  not wrap.
  All uses of a local, or of a declaration that is a numeral, share one
  type, where full Lyren generalizes it, so a use at a second number type is
  unsupported. [INF.NUM](../.x/tests/inference/numerals/open.lyr) shows each
  rule.
- **Floating types.** A numeral checked against a floating type, as in
  `f32 1.5` or the body of `| () : float 64 -> 1e2`, is accepted whatever
  its spelling, since rounding never rejects a numeral. The four formats
  differ from one another and from every integer type. A decimal width
  other than 16, 32, 64 and 128 is a type error at the width, and any
  other width expression is unsupported, as is the constructor
  `float w e`. The checker does not round. The
  [evaluator](../interpret/floats.md) rounds a numeral to the type it has
  here, for every format but `float 128`.
- **Local bindings.** In a sequence, `let x := e;` checks `e` and binds
  `x` from the next element to the end of the sequence, as chapter 02
  evaluates `e` once and shares it, and `let _ := e;` consumes the value.
  `e` cannot see the new binding, so `let x := x;` names an unknown `x`
  unless an outer one exists. `let n : u8 := 3;` checks the value against
  the written type first, so `256` there is a type error at the numeral.
  Otherwise the local takes the value's own type, and its uses give a
  numeral one, as in `let n := 3;`. A later binding of the same name
  shadows an earlier one. A local is dropped at the end of its sequence,
  so the sequence's value must hold no loan of it: a sequence that binds
  a local gives a truth value, a number, a text, unit or a product of
  these, and any other value, such as a loan or a function, is
  unsupported, as are several names or a pattern, `let x := mut e;` and
  `let _ := with h;`.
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
  and `f64 1.5 + f32 2.5` is a type error at the right operand. An operand
  of any other type is unsupported. The
  [reference evaluator](../interpret/operators.md) runs these at up
  to 64 bits, so `u8 255 + u8 1` returns 0, as row judgments_wrap says,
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
- **Equality.** `x = y` is the type of the paths from `x` to `y`, by
  [chapter 10](../.x/spec/10-elaboration.md#binding-update-and-equality).
  This fragment reads it as the condition of a guard, see Guards, and in
  `decide_bool (x = y)`, which gives the `bool` of its decision and takes
  the same propositions, joined ones too. No conversion applies
  elsewhere: `x = y` where a `bool` is expected is a type error, and so is
  `decide_bool ready` for a truth value, a number, a text or unit. An
  argument of `decide_bool` that moves a place or has an effect is
  unsupported, since a decision is total and pure and a proposition
  consumes nothing. So are an order such as `a < b`, which chapter 10
  states propositions with and this fragment reads as a truth value,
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
  in `u8 1 << 8`, is a type error at the count, as law R131 asks. Any
  other count is unsupported: without a proof it needs a check that
  requests `fail invalid_shift`, and this fragment has neither proofs nor
  that name. `>>` on a signed type is unsupported, since no chapter says
  whether it copies the sign bit. A numeral on the left is unsupported. At
  a width that is no power of two a count close to it is read only when
  it is spelled in decimal digits.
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
  `when n ≤ 255`. So may a mask or a shift: `u8 (x & 255)`. Any other
  conversion needs a check that requests `fail out_of_range`, a name that
  this fragment lacks, so it is unsupported, as is one of a `fin` or a
  floating number. An operand whose type is open, as a match of numerals or
  a name for one, takes the type that the conversion names, or `u32` where a
  guard or a mask proves that the value fits. By law R126 no conversion is
  implicit. `widen x` of the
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
  `n` is unsupported, as after a conversion. Every other divisor is
  unsupported, also one that the arm for 0 refutes. So are the names without
  two operands. `/` and `%` between integers are operator errors at the
  operator.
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
  runs them at up to 64 bits. A member counts by its own spelling, so an
  import that renames `sub` does not change `checked.sub`. `sub` and `mul`
  are no prelude words and stay free as names.
- **Comparisons of floating numbers.** `ieee.equal x y` and `bits.equal x y`
  take two numbers of one floating type by the rule of `+` and give a `bool`.
  [Chapter 10](../.x/spec/10-elaboration.md#binding-update-and-equality)
  keeps both apart from the path `x = y`, which stays unsupported on floating
  numbers. The [reference evaluator](../interpret/floats.md#equality) runs
  them. No chapter gives them a meaning at another type, so there they are
  unsupported, and so is a call with one operand. `equal` counts by its own
  spelling as `sub` does: an import that renames it changes neither
  comparison, it stays free as a name, and alone it is a scope error.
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
  at widths above 256. `uint width` and `int width` are not read yet.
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
  its child, and unit for `join ()`. `race` gives one of the results, so its
  children have one type. A child of another type is a type error there, and
  so is `race ()`, which has no winner, at the call. A component that is no
  future is a type error at it. `join` or `race` as a value of its own and a
  product with labels are unsupported.
- **Cells.** A cell owns its contents and never copies. `cell.set`
  needs only a shared loan, yet it replaces the contents, so it adds
  `state`: shared access does not make interior mutation pure, see
  regions for the writes that hide. A cell's
  contents agree both ways when cell types unify. Every thread shares a
  top-level value, so one that holds a cell would need `sync`, which is
  unsupported.
- **Regions.** A loan of `ref {r} t` or `mut {r} t` names its region, and
  a write through it has the effect `state r`. The coarse `state` is that
  of any region: it covers `state r`, which does not cover it, and a
  write through a loan without a region has it, as do writes to two
  regions together. A callee's region stands for the state of what the
  call lends, so a write to the caller's loan of `q` is `state q` there.
  A loan keeps its region in a record or an array, so for `h.link` or
  `xs[0]` that is a loan the state is that of this loan, also where `h`
  or `xs` is a local.
  A write to an owned cell of the computation or to a new one hides, as
  [chapter 21](../.x/spec/21-resources.md) allows, since no one else
  observes it. A cell that a clause value or a future captured, or that a
  guard only reads, keeps the coarse effect. Where a declaration names a
  region, only a loan of that region fits it.
- **Fin.** `fin n` holds the naturals below `n`, so `fin 4` takes 3 and
  no 4, and `fin 0` takes nothing. The bound is a numeral of decimal
  digits that fits a `u32`, and any other spelling or expression there is
  unsupported. A numeral checked against `fin n` is a type error unless
  it is such a natural. The tree image keeps the width of a number rather
  than its value, so a nonzero hex or exponent spelling that fits a word
  is unsupported. A `fin` agrees only with its own bound, all bounds
  share one head for overloads, and neither an operator nor a text hole
  takes one.
- **Slices.** `slice A` borrows a contiguous initialized range of `A`,
  as [chapter 21](../.x/spec/21-resources.md#places-bits-and-raw-memory)
  describes. The fragment has no length index, so `slice A` is the only
  form. `slice.get : u32 -> ref (slice A) -> option (ref A)` looks up one
  element as [chapter 43](../.x/spec/43-operations.md#storage-text-and-services)
  gives it. The lookup is total and adds no failure effect, so a pure
  guard may use it, and a shared input reborrows an exclusive slice for
  reading. The index is still `u32`, the default integer type. Chapter 43
  asks for the target index type, which
  [layout queries](README.md#layout-queries) give. `slice.at` and `slice.split_at` need a checked
  length and are missing. No slice can be constructed yet, because the
  array view of [chapter 10](../.x/spec/10-elaboration.md#application)
  is missing, so an array where a loan of such a slice belongs is
  unsupported. A local or declaration named `slice` hides the word.
- **Storage.** `box t` and `vector t` own what they hold and never copy, so
  a second consuming use of a place is an ownership error. `box e` and
  `box.init e` give a box of the payload's type and add the `alloc` and
  `fail` effects, so a pure signature does not admit them. Here the
  direct initializer `box.init` has the same type as `box`. `vector t` has
  no construction form yet. `arena n` makes a `provider` from a `u32`
  capacity, and `alloc p` makes a handler from a provider. A `with` scope
  of that handler checks its body as it is, as
  [construction in place](../.x/spec/25-placement.md) asks. The
  [placement replay](../../tests/compiler/placement/README.md) owns those
  rules in the generator.
- **Storage regions.** A provider that a name or a field names outlives the
  scope that uses it. The arena of `with (alloc (arena n)) (e)` has no name,
  so this checker takes its region to end with the scope. A box that `e`
  makes and gives as its value, alone or in an option, escapes that region
  and is rejected for `region` at the scope. Numbers, truth values and unit
  hold no storage, and a scope whose body requests none gives only what was
  there before. A body whose effects hold a variable may request some, as
  the callback that has them does. Any other value of such a scope is
  unsupported `region`, as is one of a scope whose provider another
  expression computes: a type does not name the region of its storage, so
  the box that a function returns may lie in the arena or not. Only the
  value is followed. A box that leaves by a write to an outer cell, as in
  MEM.ALLOC.034, or in the result of a call that took the arena, as in
  MEM.ALLOC.035, is still accepted, and so is one made under a name that a
  match binds to a new arena.
- **Pointers.** `ptr t` is a raw pointer that only reads and `ptr_mut t`
  one that also writes. `ptr.from_ref` derives the first from a `ref`
  origin and `ptr.from_mut` the second from a `mut` origin, as
  [addresses and access authority](../.x/spec/23-provenance.md) asks.
  Neither has an effect. `ptr.read` reads through `ptr`, `ptr.write`
  writes through `ptr_mut`, and both request `unsafe`. A `ptr` where
  `ptr_mut` is expected is a type error, since a write may not recover
  permission from a shared view, and a `ptr_mut` does not narrow to a
  `ptr` yet. The boundary `with unsafe (e)` discharges `unsafe` from `e`
  and adds its other effects to the enclosing computation. Every other
  handler leaves `unsafe` in place. The sequence form
  `let _ := with unsafe;` is unsupported. A pointer keeps no loan of its
  origin, as a `ref` result keeps none.
- **Projections.** `p.name` gives the field `name` of the record that `p`
  holds, also through a `ref` or `mut` loan of it, as
  [chapter 26](../.x/spec/26-destruction.md#field-projection-functions)
  reads it: `p` is read through a shared loan and stays where it is. A
  copyable field read by value is a copy, so `s.width + s.height` reads
  `s` twice. A shared use reads the field in place, so it need not copy:
  a text hole, a callee, the next projection of a path
  such as `f.inner.width`, and a `ref` input, which borrows a part of `p`
  for the call. So `poke s s.width`, whose first input is `mut`, is an
  ownership error at `s.width`, while a copy of `s.width` ends before the
  call starts. A part of a [packed record](README.md#explicit-layouts) may
  lie at any address, so a `ref` input borrows one only when its type has the
  alignment one. A label that the record does not declare, and any field of
  a scalar, are type errors at the label. A receiver whose type is still
  unknown is unsupported, since full Lyren waits until it is known. So is
  a field that does not copy read by value, which would move out alone,
  and a field for a `mut` input, which would lend its own place: both
  need places inside a record, as
  [INF.PROJ](../.x/tests/inference/patterns/records.lyr) shows.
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
- **Effects.** A call adds the effects of the arrow it saturates,
  wherever a callee performed them. A clause infers its effects unless
  its result names them, as in `: bool / log`, which bounds the body. A
  function type in a signature or an input has exactly the effects it
  names. A pure function fits where wider effects are allowed. Top-level
  initialization runs none.
- **Effect rows.** A row is a union: its order and a repeated effect mean
  nothing, and `state, state r` is `state`. `diverge` counts anywhere in
  it. Effects named beside a variable are not part of what the variable
  stands for, so a function with `/ log, e` never fits where pure is
  expected.
- **Effect variables.** A variable is rigid in the clause that binds it, and
  an [effect parameter](declarations.md) in its whole declaration.
  Each use of a function has variables of its own, as
  [chapter 10](../.x/spec/10-elaboration.md#check-a-known-domain) asks of
  omitted parameters, so a call solves two uses of `run` among its arguments
  apart. It keeps on a stack what each argument says of them. A function
  adds its effects, as `apply ready x` solves `e` to pure, and a function
  that takes one allows no more than its input names, as `use` in
  `higher use noisy` allows none. The call takes the least effects that fit,
  in any order of the arguments, and without any it is a type error.
  The type that the call gives keeps them: `run noisy`, which still waits
  for an input, has the effects of `noisy`. A variable that a later input
  names stays open beside them, so `both noisy` takes a function of any
  effects and logs whatever that does. A variable that no argument solves
  stays in the call's effects, so no guard and no bound without it admits
  the call. A clause value keeps its body's effects latent until a call.
  [EFF.ROW](../.x/tests/effects/rows/solved.lyr) shows these.
- **Open effects.** An argument may allow a variable more than the others
  add while a later input names it. Then two types fit a partial
  application, as when `size` takes a function that may log and runs none:
  `both size` may wait for a pure function and be pure, or for one that logs
  and log too. Neither is the better, and
  [chapter 28](../.x/spec/28-computation.md#effects) asks for an annotation.
  Here every such partial application is unsupported `effects`, also one
  whose wider type would be the better. So is one whose type needs two
  variables in one row, and a failure that meets a payload of another type
  through a variable.
- **Handlers.** `with h (e)` evaluates the handler `h` once, then checks
  `e` as a computation of its own, as
  [handler values](../.x/spec/28-computation.md#handler-values) asks.
  The prelude's `attempt` handles every failure of what it protects, so
  `fail` leaves the effects of `e` and every other effect joins the
  enclosing computation: under a pure signature or in a guard,
  `(with attempt (risky stop); 2)` is accepted where `(risky stop; 2)`
  is an effect error, while a `log` inside the scope still reaches the
  signature. A known value that is no handler, as `u32 3` in
  `with (u32 3) (e)`, is a type error at it. An `alloc p` scope has the
  type and effects of `e`, see storage. An `attempt` scope gives
  `result t e`. A sequence discards that of any element but the last, and
  of the last before a trailing semicolon. [Results](results.md#kept-scopes)
  says when a scope anywhere else is supported. A body whose effects
  hold an effect variable is unsupported too, since the variable may
  stand for failures that the result would tell apart. A place moved
  inside the scope counts as moved after it, as
  [EFF.FAIL](../.x/tests/effects/failure/discards.lyr) and
  [EFF.HANDLE](../.x/tests/effects/handlers/values.lyr) show.
- **Ownership.** A nominal value, an option of one, an exclusive loan
  and an unsolved type never copy. A consuming use moves the place, and
  any later use of it is rejected, unless its type was unsolved and turned
  out to copy. While the type is unsolved, a use that needs a copy is
  unsupported. A `ref` input lends its argument, a
  `mut` input lends it exclusively and a call lends the function. An
  exclusive loan given to a `ref` input is reborrowed for reading, unless
  the input takes that loan whole, as `ref (mut t)` does, and a shared
  loan given to a `mut` input is a type error. A match owns its
  subject. Arms are alternatives: each starts from the moved states
  before the match, and afterwards a place counts as moved if any arm
  moved it. A declared value can be lent but never moved out.
  [MEM.OWN](../.x/tests/ownership/owners/uses.lyr) shows the moves and
  the loans below.
- **Borrow-checking boundary.** The call checks below cover a fragment of
  the [target algorithm](../.x/spec/26-destruction.md#borrow-checking).
  Call-local state cannot establish general region inference across loops,
  escaping references or cancellation. See [Suite 48](../../tests/compiler/destruction/).
- **Loans.** A local lent to a call, perhaps in parentheses, stays lent
  until the call returns, after its later arguments. While it is lent it
  may be lent shared again or copied: moving it and lending it
  exclusively are rejected. An exclusive loan takes effect as its call
  starts, so a shared loan to another argument of the same call
  conflicts with it, as in `append stream stream` for a `mut` and a
  `ref` input. A reader inside an argument's own call has ended by then,
  so `reserve stream (size stream)` is accepted, and so is a copy.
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
- **Named operators.** `(_ - _)` names the subtraction with both inputs
  open, as [chapter 02](../.x/spec/02-language.md#operators-as-functions)
  says. The parse filter makes it the clause `| x y -> x - y`, whose inputs
  have names that no unit can spell, so a signature types it like any other
  clause. With both inputs `(_ - _) x y` is `x - y`, for every operator. With
  one, `(_ - _) (u8 7)` is the function `u8 -> u8` that subtracts its input
  from 7: the operand gives the type of both, and a numeral leaves it open.
  `y |> (_ - _) x` is `x - y` too, but `y` runs first. One operand is enough
  for the operators that compute a number from two of one type or order them.
  For `∧`, `∨`, `<<` and `>>` it is unsupported, since the first two delay
  their second input and a shift needs its count, and so are more than two
  inputs, and `(_ - _)` where no signature types it, as an argument or a
  value. A product as the first input is a type error at the
  operator. `(_ = _)`, `(_ → _)` and `(_ |> _)` name nothing, since these
  keep their own judgments, and neither does `(_ - 1)`: a lone `_` is an
  unknown name there. [INF.OP](../.x/tests/inference/operators/names.lyr)
  shows these.
- **Failure payloads.** `fail x` raises `x` past every frame up to its
  handler, and each of them drops what it owns as the failure leaves. So
  the payload may keep no loan of it, as the boundaries of
  [typed failure composition](../.x/spec/21-resources.md#typed-failure-composition)
  ask. Without an attempt scope that is every owned binding in scope.
  Inside one it is what was bound since the scope began: an arm's
  payload, or the input of a clause value. What was bound before stays in
  place, so `(with attempt (fail (same h)); 2)` is accepted. A call whose
  result holds a `ref` or a `mut` may keep every loan it took, so a
  payload that holds one keeps each such loan that a call inside it took
  for such a result. So `fail (same h)`, for an owned input `h` and
  `same : ref handle -> ref handle`, is an ownership error at the
  payload, and so are `fail (grab h)` for `grab : mut handle -> mut
  handle`, `fail (same (same h))` and `fail (pick h g)`, while `fail h`
  moves `h` into the failure and `fail (size (same h))` raises a `u32`.
  An element that a sequence drops takes its loans with it, so
  `fail (same h; r)` raises only `r`. A local carries the loans that its
  value may keep, and so does a name that an arm binds in a matched
  value. So `(let k := same h; fail k)` is an ownership error at `k`. Of
  several loans the newest binding they borrow from stands for all, since
  whatever drops one binding drops the newer ones too. A value of a type
  that holds no loan, as a number, carries none.

  A clause value or a future counts as raised where it is made, unless it
  is the value of a local, as in `let f := | () : u32 -> fail (same h)`.
  Then it counts wherever the local is used, so `with attempt (f ())`
  is accepted and `f ()` outside a scope is an ownership error at `f`,
  even where the use only passes `f` on. Another name for `f` and a local
  clause value that uses it carry the same loans. What the clause value
  itself binds is dropped wherever it runs, so a loan of its own input is
  rejected at the payload. One made inside an attempt scope runs there or
  never: a scope that keeps its result refuses a value that holds a
  function, and this fragment cannot read one back from a cell.

  A number read from a field carries no loan of the record, but a loan of
  the field does. Four loans pass unchecked: that of a loan input, that
  of a temporary, one in a field of a record that is itself the payload,
  and one in a future or among the captures of a clause value that is
  itself the payload.
  [Ownership](../.x/tests/effects/failure/ownership.lyr),
  [discards](../.x/tests/effects/failure/discards.lyr) and
  [boundaries](../.x/tests/effects/failure/boundaries.lyr) of EFF.FAIL hold
  these cases, the temporary and the record pending.
- **Guards.** Every guard is checked in every arm and clause, whatever
  the subject. It starts with no effects and must end with none. Each
  place bound before the guard is external to it: the candidate payload,
  the clause inputs and every other capture. The guard may lend an
  external place shared or copy it. Moving it or lending it exclusively
  is rejected. Locals made inside the guard follow the ordinary rules.
  The condition is a truth value or a proposition with a decision
  procedure, by
  [chapter 10](../.x/spec/10-elaboration.md#decidable-guards-and-relation-laws).
  This fragment has a procedure for `x = y` where both are integers of one
  type or both truth values. Its operands follow the rule of `+`, so in
  `n = 0` the numeral takes the type of `n`. Nothing decides an equality
  of two functions or of two values of a type parameter, a decision error
  at the equality. One of any other type is unsupported. `∧`, `∨` and `¬`
  join propositions with propositions and truth values with truth values,
  as [chapter 12](../.x/spec/12-kernel.md#logical-elaboration) reads them:
  `(n = 0) ∧ ready` is a type error at `ready`, which `ready = true`
  would state. `=` binds loosest, so `n = 0 ∧ ready` equates `n` with
  `0 ∧ ready`. The body does not see the path that its guard decided yet.
  [PRF.REL](../.x/tests/evidence/relations/guards.lyr) shows each case.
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
  a loan or a type still unknown. At an open numeral a pattern asks for an
  integer type and has to fit the one that the numeral takes.
  [TYP.MATCH](../.x/tests/types/matches/integers.lyr) and the
  [judgment replay](../../tests/compiler/judgments/README.md#adjacent-cases)
  show each case.
- **Coverage.** An unguarded arm covers its pattern and a guarded arm
  covers nothing. Every value of the subject's type must match some
  unguarded arm: a name covers everything, a Boolean needs `true` and
  `false`, an option `none` and, under `some`, patterns that cover the
  payload in turn, an integer type a numeral for each of its values, as
  `0` and `1` for a `u1`, and any other type a name. So `some (some n)`,
  `some none` and `none` cover `option (option u8)`, while `some none` and
  `none` alone leave `some (some _)` uncovered, a coverage error at the
  match, as [TYP.MATCH](../.x/tests/types/matches/options.lyr) shows.
  `none` under `some` is the constructor, never a binder, and while a
  local has the name `none` or `some`, a pattern that spells it is
  unsupported. On a sum, a product or an option of one, the check splits
  the subject by constructor wherever an arm looks at it, so
  `node (leaf, _)` and `node (_, leaf)` leave `node (node _, node _)`
  uncovered, and `(true, _)` and `(_, true)` leave `(false, false)`. An
  arm on one that earlier arms already cover is unsupported, since no
  chapter says whether it is an error. Numerals in a payload split its
  integer by value, so `leaf 0` and `leaf 1` cover a `u1` and leave most
  of a `u8`. Each distinct one takes a level of depth, so more than 45 or
  so of them end with `limit depth`, and one past 256 bits is unsupported.
  A record pattern binds a name or `_` to each field, so it covers every
  record, also under `some`. The check walks the payloads in a loop, one
  step a level, and scans the arms at each level. An unguarded clause
  covers its whole input, which every input type of this fragment
  inhabits, and a guarded clause covers nothing.
