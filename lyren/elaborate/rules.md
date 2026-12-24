# Rules of the next-dialect checker

What the [checker](README.md) asks of a unit of its [fragment](README.md#fragment),
rule by rule. Anything else that parses is unsupported, not rejected.

- **Scope.** A local wins over a declaration and a declaration over the
  prelude. An unknown name and a second declaration of a name are
  rejected, except that an unbound name of one letter from `a` to `z` in
  a type, as in `let same : a -> a := ...`, is an implicit type parameter
  by chapter 10, see **Type parameters** below. A
  longer or capital name, as `item` or `T`, and an expression name stay
  scope errors. Greek letters, which may also abbreviate a parameter,
  are not read as such yet. A binding scope, as in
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
  zeros, as `2.0`, `1e2` and `1.5e1`. Elsewhere it is a `u32`, and a
  numeral that no `u32` holds, such as `4294967296`, `-1` or `1.5`, is
  unsupported: full Lyren keeps its exact value until a type is chosen,
  and this fragment has no such type. A minus before anything else, as
  `-n`, or a space apart, as `- 1`, is an operation and unsupported. A text literal checked against
  `str` borrows it. Elsewhere it is a `string`. Parentheses change
  neither literal, so `(255)` checks as an octet.
- **Floating types.** A numeral checked against a floating type, as in
  `f32 1.5` or the body of `| () : float 64 -> 1e2`, is accepted whatever
  its spelling, since rounding never rejects a numeral. The four formats
  differ from one another and from every integer type. A decimal width
  other than 16, 32, 64 and 128 is a type error at the width, and any
  other width expression is unsupported, as are the constructor
  `float w e` and arithmetic. No filter rounds yet, so the evaluator
  reports a unit that names a floating type as unsupported.
- **Local bindings.** In a sequence, `let x := e;` checks `e` and binds
  `x` from the next element to the end of the sequence, as chapter 02
  evaluates `e` once and shares it, and `let _ := e;` consumes the value.
  `e` cannot see the new binding, so `let x := x;` names an unknown `x`
  unless an outer one exists. `let n : u8 := 3;` checks the value against
  the written type first, so `256` there is a type error at the numeral.
  Otherwise the local takes the value's own type, except that a numeral
  without a written type, as in `let n := 3;`, is unsupported: full Lyren
  solves its type from the uses of `n`, and this fragment would fix a
  `u32` at once and reject an octet use. A later binding of the same name
  shadows an earlier one. A local is dropped at the end of its sequence,
  so the sequence's value must hold no loan of it: a sequence that binds a
  local gives a truth value, an integer, a text or unit, and any other
  value, such as a loan or a function, is unsupported, as are several
  names or a pattern, `let x := mut e;` and `let _ := with h;`.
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
  the numeral. Two numerals, as in `4294967295 + 1`, whose type and exact
  value full Lyren solves from what surrounds them, are unsupported. No
  arithmetic takes a truth value, so `true + 2` is a type error at
  `true`, as row judgments_bad_add of
  [judgments.jsonl](../.x/tests/judgments.jsonl) says. An operand of any
  other type is unsupported. The
  [reference evaluator](../interpret/operators.md) runs these at up
  to 64 bits, so `u8 255 + u8 1` returns 0, as row judgments_wrap says,
  and [RUN.NUM.645](../.x/tests/evaluation/numbers/operators.lyr) wraps
  `i8 (-128) - 1` to 127.
- **Comparisons.** `<`, `>`, `<=` and `>=` take their operands by the
  same rule and give a `bool`. An order of truth values, texts or
  floating numbers is unsupported, since no chapter gives these operators
  one, and so is a chain such as `a < b < c`, which shares its middle
  operand and stops at the first false comparison, by
  [chapter 2](../.x/spec/02-language.md#operators-and-extension-scopes).
- **Equality.** `x = y` is the type of the paths from `x` to `y`, by
  [chapter 10](../.x/spec/10-elaboration.md#binding-update-and-equality).
  This fragment reads it only as the condition of a guard, see Guards.
  `==` and `!=` belong to the first dialect: they are operator errors at
  the operator, in a guard and anywhere else.
- **Truth values.** `a && b`, `a || b` and `!a` take and give a `bool`.
  `&&` and `||` delay `b`, which `a` may
  [skip](../.x/spec/21-resources.md#effects-and-handlers), so what `b`
  does counts as what an arm of a match does: a place that it moves
  counts as moved afterwards, and its effects join the computation, so
  a guard `ready && (log "x"; true)` is an effect error. `b` runs after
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
  scope. Truth values are unsupported operands, since no chapter gives
  them a strict operator, and so is `~3`, whose type its surroundings
  give.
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
- **Other operators.** Division, `%` and `**` are unsupported.
- **Checked sums.** `checked.add x y`, `overflowing.add x y` and
  `saturating.add x y` take their operands by the rule of `+`.
  [Chapter 14](../.x/spec/14-data.md#arithmetic) asks the first for a
  result, the second for an overflow flag and the third to clamp. For
  operands of type `t` this fragment gives them the types `option t`,
  `bool` and `t`. A call needs both operands, so `checked.add x` is
  unsupported. The [reference evaluator](../interpret/operators.md#sums-that-may-overflow)
  runs them at up to 64 bits.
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
- **Signatures.** A written signature is the type every use sees. The
  declaration's effects must fit within the written ones, so a pure
  signature cannot hide a `log` of its body, and a mismatch only in
  effects is an effect error. Function types compare their domains the
  other way round: where a caller of a logging test is expected, a
  function that needs a pure test does not fit.
- **Recursion.** A recursive use sees the written signature. The checker
  certifies no termination itself. In a unit that declares no sum nothing
  shrinks structurally, so the signature must admit `diverge` on the
  arrow its clause saturates. In a unit that declares one, the
  [group filter](README.md#recursive-groups), which runs first, has
  already certified each group that asks to be total. A recursion without a signature is
  unsupported, since it would need monomorphic inference of the group.
- **Sums.** `let shape := | a -> ( | leaf a | empty )` declares a sum of
  at most one type parameter and its constructors, which are names of the
  unit like any other declaration, so a second `leaf` is a scope error. A
  constructor has no payload, one field or a parenthesized pair. Of a
  second parameter, a third field, a labeled field, a stated result, a
  `lazy` field and a payload that holds a loan or a cell, none is read.
  Each use of a constructor instantiates the parameter afresh, and its
  arguments, the expected type and a match subject unify with it, so
  `leaf true` is no `shape u32`. No chapter gives the variance of a
  parameter, so two instances must agree both ways: where only one
  direction holds, as with a pure and a logging function, the unit is
  unsupported `effects`.

  A pattern `leaf p` matches the payload against `p`, and `node (l, r)`
  binds both parts. A constructor of another sum is a type error. A name
  for a whole pair, a payload that the pattern leaves out or adds, one
  name bound twice in a pair, and a constructor matched through a loan
  have no meaning in a chapter yet, so they are unsupported `pattern`.

  A sum that names itself directly in a payload holds a unique handle, as
  [chapter 25](../.x/spec/25-placement.md) says, so constructing a payload
  requests storage and may fail. The checker infers `alloc` and `fail` for
  it. Chapter 08 builds such values under pure signatures, so where only
  this storage breaks a signature, a bound, a guard or a top-level value,
  the unit is unsupported `effects`, not rejected. Mutually recursive sums
  and a sum that recurs only behind a function or another type may be
  declared and matched. Which member holds the handle is open, so
  constructing a payload of one is unsupported `recursion`.

  A sum that is recursive or holds an owner moves when it is used, so a
  second use is an ownership error. Whether another sum copies is open, so
  its second use is unsupported `generic`. A match moves the payloads that
  its arm binds out of the subject, and what the arm does not bind is
  dropped there.
- **Generalization.** Full Lyren generalizes a pure binding whose type
  keeps an unknown, as `let v := none`, and each use instantiates it.
  Apart from the type parameters of a function, below, this checker has
  no generalization, so a use of such a declaration whose value, option,
  nominal representation or function result is
  still unknown is unsupported `generic`, never checked at the first
  use's type: `let f := | (x : u32) -> none` used at `option u32` and
  `option bool` is no type error. The declaration alone still checks,
  and a result annotation leaves nothing unknown. The search follows a
  function's result through any number of inputs as a loop, so a
  function of 50 inputs ends with `generic`, not `limit depth`.
- **Type parameters.** In the typed inputs and the result of a function
  of one clause and no written signature, an unbound letter from `a` to
  `z` introduces a type parameter where it first occurs, and the later
  ones in the clause share it, as chapter 10 asks of
  `let same := | (x : a) : a -> x`. The body cannot choose it: it agrees
  only with itself, so `| (x : a) : u32 -> x` is a type error at `x`,
  and a value of its type never copies, since it may stand for a nominal
  value. Each use instantiates every parameter with an unknown of its
  own, so `(same true; same 3)` checks `same` at `bool` and at `u32`, and
  `map double (some 21)` checks both parameters of
  `map : (a -> b) -> option a -> option b` at `u32`. A call checked
  against a type meets it first, so `same 255` in the body of
  `| () : u8 -> same 255` is an octet and `same 256` a type error there.
  Using a moved value of a parameter's type again is unsupported
  `generic`, since chapter 10 copies it under an obligation on the
  parameter, as INF.USE.014 says, which this fragment does not infer. A
  new letter anywhere else stays unsupported `generic`: in a written
  signature, which full Lyren compares with the clause up to the names of
  its parameters, in several clauses, a body, a clause value, a record
  field or a nominal representation, after a type that names a later
  declaration, and as the name of an input, as `a` in `(x : a) (a : u32)`,
  since chapter 10 reserves later binder names. A letter that a local
  binds names that value, which no type of this fragment reads:
  unsupported `type`. A parameter named as a value is unsupported
  `expression`, and clauses of several heads made inside a generic
  function are unsupported `generic`, since a use would have to
  instantiate every candidate.
- **Futures.** `future e` retains `e` without running it, so making a
  future has no effect and the effects of `e` stay latent in its type.
  Its moves happen when it is made, since a future owns its captures. A
  future has one owner and never copies. `.await` consumes it and adds
  `async` and its latent effects.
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
  reading. The fragment has no target index type, so the index is `u32`,
  the default integer type. `slice.at` and `slice.split_at` need a checked
  length and are missing. No slice can be constructed yet, because the
  array view of [chapter 10](../.x/spec/10-elaboration.md#application)
  needs an array. A local or declaration named `slice` hides the word.
- **Storage.** `box t` and `vec t` own what they hold and never copy, so
  a second consuming use of a place is an ownership error. `box e` and
  `box.init e` give a box of the payload's type and add the `alloc` and
  `fail` effects, so a pure signature does not admit them. Here the
  direct initializer `box.init` has the same type as `box`. `vec t` has
  no construction form yet. `arena n` makes a `provider` from a `u32`
  capacity, and `alloc p` makes a handler from a provider. A `with` scope
  of that handler checks its body as it is, as
  [construction in place](../.x/spec/25-placement.md) asks. The
  [placement replay](../../tests/compiler/placement/README.md) owns those
  rules in the generator.
- **Storage regions.** A provider that a name or a field names outlives
  the scope that uses it. The arena of `with (alloc (arena n)) (e)` has no
  name, so this checker takes its region to end with the scope. A box
  that `e` makes and gives as its value, alone or in an option, escapes
  that region and is rejected for `region` at the scope. Numbers, truth
  values and unit hold no storage, and a scope whose body requests none
  gives only what was there before. Any other value of such a scope is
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
- **Construction.** Constructor clauses after `with` take one input
  each, and each body checks against the representation. They replace
  the representation constructor, so a type with only a unit entry
  rejects `only 5`. No two take an input of the same head, so a second
  unit entry is a coverage error. Applying the type selects a clause as
  an application selects a candidate of an overload set, below, and gives
  the nominal type: `retry_count 256` fails at `u8` without trying the
  unit clause. A nominal identity belongs to its declaration: an alias
  keeps it, and a second `new` with the same clauses is another type.
- **Overload sets.** Clauses whose first inputs have several heads are a
  set of candidates, one per head, each checked as a function of its own.
  Chapter 42 splits a set at its leftmost input that tells the candidates
  apart. This fragment splits at the first, so a candidate may take more
  inputs and `combine true` is the bool candidate's function of the rest;
  a clause of several inputs that repeats a first head would split later:
  unsupported. A clause of one input with the head of an earlier
  unguarded clause could never be selected, a coverage error, also when
  an alias names the same nominal or scalar type. An application selects
  by its first argument. A numeral takes the one candidate whose input is
  a number and checks there, so `widen (u8 256)` fails at the numeral.
  Any other argument is synthesized once and takes the candidate whose
  input has its head, and the call adds that candidate's effects. A
  numeral that two candidates take is ambiguous, even 256 or `(256)`
  between `u8` and `u32`, and so is an argument whose type is still
  unknown or that is itself a set: neither range nor a result annotation
  chooses. A set has no type of its own, so naming one without applying
  it is ambiguous unless a function type is expected of it, as a written
  type, a function input or a result annotation is. The domain of that
  type chooses the candidate whose input has its head, and the
  candidate's arrow, effects included, must then fit it, so
  `let chosen : meters -> u32 := describe` takes the meters clause. A
  known domain that no candidate takes, and a known type that is no
  function, leave no candidate: a type error. An unknown domain, or an
  unknown in place of the function, as the argument of `some` is, blocks
  the choice: unsupported.
- **Groups.** A clause may have a guard, checked as in a match arm before
  its body. A guard covers nothing, so chapter 42 checks the group of
  each head apart: a later clause of a head that only guarded clauses
  have reached joins that group, in source order, as one function whose
  clauses' arrows must agree, and an unguarded one completes it, as
  `| (x : u8) when small x -> 1 | (y : u8) -> 2` does. A group that no
  unguarded clause completes, a lone guarded clause included, is a
  coverage error at its last guard, and a clause after an unguarded one
  of its head is unreachable. A call may run any clause of the group, so
  the group's effects join theirs: a fallback that logs after a pure
  guarded clause makes the group log, and its pure callers are effect
  errors. Functions in the clauses' results must still agree with their
  effects, or the check is unsupported. Clauses that all share one head
  are one ordinary function, as chapter 04 prefers, not a set.
- **Records.** A field is `name : type`, `name : type := value` or
  `name := value`, whose initializer then fixes the type. Each
  initializer is checked once, in declaration order, with the earlier
  fields in scope, so reading a later field or its own is a scope error,
  and it may not move an earlier field away. A record is constructed by
  label, as in `size (width := 512,)`, or from `()`. An unknown label, a
  label given twice, a value of another type and a required field left
  out are type errors. A field left out runs its initializer, whose
  effects join the call, and a given field suppresses it.
- **Record patterns.** A record pattern follows the declaration order as
  construction does, as
  [chapter 02](../.x/spec/02-language.md#labels-spread-and-assignment)
  asks of both: `(width := w, height := h)` gives every field of the
  subject's record, each label with a name that binds that field, or
  `_`. The match owns the subject, so the names own their fields, and a
  later use of a subject that does not copy is an ownership error. An
  unknown or repeated label and a positional element are type errors, as
  in construction. A field left out, also by a label out of order, is
  unsupported for now: chapter 02 rejects a missing required field but
  does not say what a pattern without a field that has an initializer
  means, and the checker does not tell the two apart yet. So is a field
  with a pattern of its own, such as `limit := some n`, which coverage
  would have to check field by field, and a subject that is no record, a
  loan of one or still unknown, as
  [TYP.MATCH](../.x/tests/types/matches/records.lyr) shows.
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
  call starts. A label that the record does not declare, and any field of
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
- **Effect variables.** A variable is rigid in the clause that binds it.
  A call never copies the callee's type: it keeps its own solutions on a
  stack, and an argument's function type solves the callee's variable,
  as `apply ready x` solves `e` to pure. A variable that no argument
  solves stays in the call's effects, so no guard and no bound without
  it admits the call. A clause value keeps its body's effects latent
  until a call.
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
  type and effects of `e`, see storage. An `attempt` scope gives `result t e`, which this fragment cannot hold, so it
  supports only a scope that a sequence discards: any element but the
  last, and the last before a trailing semicolon. A body whose effects
  hold an effect variable is unsupported too, since the variable may
  stand for failures that the result would tell apart. A place moved
  inside the scope counts as moved after it, as
  [EFF.FAIL](../.x/tests/effects/failure/discards.lyr) and
  [EFF.HANDLE](../.x/tests/effects/handlers/values.lyr) show.
- **Ownership.** A nominal value, an option of one, an exclusive loan
  and an unsolved type never copy. A consuming use moves the place, and
  any later use of it is rejected. A `ref` input lends its argument, a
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
  They follow loans forward through one clause, by place and not by field.
  General region inference is missing: a loan written into a cell or a
  field, and what a function's type leaves open, need it. A loop is a
  recursive call, whose loans its signature bounds. See
  [Suite 48](../../tests/compiler/destruction/).
- **Loans.** A local lent to a call, perhaps in parentheses, stays lent
  until the call returns, after its later arguments. While it is lent it
  may be lent shared again or copied: moving it and lending it
  exclusively are rejected. An exclusive loan takes effect as its call
  starts, so a shared loan to another argument of the same call
  conflicts with it, as in `append stream stream` for a `mut` and a
  `ref` input. A reader inside an argument's own call has ended by then,
  so `reserve stream (size stream)` is accepted, and so is a copy.
- **Kept loans.** A value may keep a loan past the call that took it. A
  name whose loan a later move or exclusive loan of the owner ended is an
  ownership error if it is used again, see [loans.md](loans.md).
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
  `fail (same h; r)` raises only `r`. A local carries its kept loans, so
  `(let k := same h; fail k)` is an ownership error at `k`. Of several
  loans the newest binding they borrow from stands for all, since whatever
  drops one binding drops the newer ones too.

  A clause value or a future counts as raised where it is made, unless it
  is the value of a local, as in `let f := | () : u32 -> fail (same h)`.
  Then it counts wherever the local is used, so `with attempt (f ())`
  is accepted and `f ()` outside a scope is an ownership error at `f`,
  even where the use only passes `f` on. Another name for `f` and a local
  clause value that uses it carry the same loans. What the clause value
  itself binds is dropped wherever it runs, so a loan of its own input is
  rejected at the payload. One made inside an attempt scope runs there or
  never: the scope's value is discarded, and this fragment cannot read a
  function back from a cell.

  A number read from a field carries no loan of the record, but a loan of
  the field does. A payload may hold a loan wherever its type leaves room
  for one: in a field of a record, however it is nested, and among the
  captures of a clause value too. A payload that borrows a temporary, as in
  `fail (same_count (size r))`, is an ownership error, since the failure
  drops what the payload computed. A local that holds such a loan is taken
  to lose it at the end of its own scope at the latest, so the failure is
  accepted while the scope that handles it leaves the local in place. If the
  temporary cannot be copied the payload is unsupported.
  Two loans pass unchecked: that of a loan input and one that only the
  callee knows of, as when a call gives a function or a sum whose type shows
  no loan.
  [Ownership](../.x/tests/effects/failure/ownership.lyr),
  [discards](../.x/tests/effects/failure/discards.lyr) and
  [boundaries](../.x/tests/effects/failure/boundaries.lyr) of EFF.FAIL hold
  these cases.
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
  a loan or a type still unknown.
  [TYP.MATCH](../.x/tests/types/matches/integers.lyr) and the
  [judgment replay](../../tests/compiler/judgments/README.md#adjacent-cases)
  show each case.
- **Coverage.** An unguarded arm covers its pattern and a guarded arm
  covers nothing. Every value of the subject's type must match some
  unguarded arm: a name covers everything, a Boolean needs `true` and
  `false`, an option `none` and, under `some`, patterns that cover the
  payload in turn, an integer type a numeral for each of its values, as
  `0` and `1` for a `u1`, and any other type a name. So `some (some n)`,
  `some none` and `none` cover `option (option u8)`, while `some none`
  and `none` alone leave `some (some _)` uncovered, a coverage error at
  the match, as [TYP.MATCH](../.x/tests/types/matches/options.lyr)
  shows. `none` under `some` is the constructor, never a binder, and
  while a local has the name `none` or `some`, a pattern that spells it is
  unsupported. On a sum, or an option of one, the check splits the subject
  by constructor wherever an arm looks at it, so `node (leaf, _)` and
  `node (_, leaf)` leave `node (node _, node _)` uncovered. An arm on a sum
  that earlier arms already cover is unsupported, since no chapter says
  whether it is an error. Numerals in a payload split
  its integer by value, so `leaf 0` and `leaf 1` cover a `u1` and leave
  most of a `u8`. Each distinct one takes a level of depth, so more than 45 or so
  of them end with `limit depth`, and one past 256 bits is unsupported. A
  record pattern binds a name or `_` to each field, so it covers every
  record, also under `some`. The check walks the payloads in a loop, one
  step a level, and scans the arms at each level. An unguarded clause
  covers its whole input, which every input type of this fragment
  inhabits, and a guarded clause covers nothing.
