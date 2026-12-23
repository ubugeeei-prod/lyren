# Next-dialect checking

This library checks a complete next-dialect tree from the
[syntax library](../syntax/) without running it. It covers the fragment
that [pure guards](../.x/spec/06-guards.md) need: typed clauses, nominal
types, options, shared and exclusive loans, effects and ownership. S0,
C0 and the [dependent checker](../compiler/dependent/) keep their own
rules.

The checker does not parse. The parse filter writes a tree image, and
the checker loads it, so its unit carries only the parser's arena, not
its registers and token table. Build the parse filter from the six
parser sources `arena.lr`, `tokens.lr`, `lexer.lr`, `expressions.lr`,
`groups.lr` and `clauses.lr`, then
[integers.lr](../syntax/integers.lr) and [parse.lr](parse.lr).
For the checker, concatenate `lyren/syntax/arena.lr`,
[tree.lr](tree.lr), then these files in this order with one LF between
files.

1. [arena.lr](arena.lr) holds the registers, tables, limits and verdicts
   that the [group filter](#recursive-groups) shares.
2. [words.lr](words.lr) names the codes of the prelude words and compares
   names. The [reference evaluator](../interpret/) shares it. The words
   are spelled once, as the table `install_prelude` of
   [parse.lr](parse.lr), so a new prelude word is one more entry, and its
   code is its place in the table.
3. [types.lr](types.lr) builds, copies and unifies types and selects a
   candidate of an overload set by the head of its input.
4. [scope.lr](scope.lr) finds declarations and locals.
5. [ownership.lr](ownership.lr) decides how a use treats a place, lends
   places to calls and keeps the moved states that match arms start from.
6. [effects.lr](effects.lr) holds effect sets, solves effect variables
   per call, unifies effects and checks handler scopes.
7. [expressions.lr](expressions.lr) checks names, applications, groups,
   sequences and their local bindings, text literals and clause values. A
   call checked against a type meets it before its arguments. The file
   is two lines short of the 666-line limit.
8. [guards.lr](guards.lr) checks match arms, their patterns, coverage and
   guards.
9. [declarations.lr](declarations.lr) reads type expressions, checks
   clauses and declarations and provides `elaborate_unit`.
10. [print.lr](print.lr) writes text and decimals. The evaluator and the
    guard replay share it.
11. [report.lr](report.lr) prints a verdict.
12. [records.lr](records.lr) checks record declarations with field
    initializers, the construction of records by label, the projection
    of their fields and the unit operation that a `default` call runs.

Append [main.lr](main.lr) for the filter. It checks the `default` calls
and keeps the table of the ones the checker resolves, which request `E`
below writes. Trim the unit with
[bind_input.lr](../build/native/bind_input.lr) before compiling, as the
workspace builder does. Trimmed, the filter takes 77,147 of C0's 81,919
input bytes and 20,689 of its 21,999 tokens, and the parse filter 58,812
bytes and 16,851 tokens. Its tokens bind first: the [resource report](../../.x/coverage.md)
fails a packaged tool above 21,486.
The [group filter](#recursive-groups) checks recursive groups before
any type, in a unit of its own.
Each filter reads a request byte first. Request `I` of the parse filter
writes the image of its source, and request `C` of the checker prints
`accepted` or the verdict and its source offset. Request `E` writes, for
a unit that `C` accepts, the resolutions that the reference evaluator
reads after the same image: `LTR1`, the number of `default` calls, then
each call's node and the name node of the nominal declaration whose unit
entry it runs, as little-endian words. Any other unit makes `E` write
nothing and trap.

```text
$ printf I | cat - lyren/.x/tests/guards/log.lr | parse > log.image
$ printf C | cat - log.image | elaborate
rejected effect@407
```

An image holds a header, the source and the node records, which load at
the addresses they had in the parser's arena. [tree.lr](tree.lr) names
the node kinds that its readers use, and the image carries the parser's
own codes for its first thirty-five kinds, up to the hole, the last one
that a reader reads, so a renumbered kind fails the load instead of
misreading a tree. A malformed image is an unsupported tree.
The parse filter also writes facts that need no type into the node
records, so each is computed once and its code takes no room in the
readers: the code of the prelude word that a name spells, how many bits
the value of a numeral has, and whether a negated one is a power of two,
as `node_fact` in [arena.lr](../syntax/arena.lr) describes.
[integers.lr](../syntax/integers.lr) counts the bits, for the editor's
hover too, and the checker compares them with the width of the type. An
image starts with
`LTI4`, and a reader rejects the `LTI3` images that lack these facts.
A syntax limit makes the parse filter print only `L<reason>@<offset>`
and trap.
Both filters move the image one byte per call: the 54,776-byte unit
below has a 391,370-byte image, which took 0.21 s of user time to write
and 0.13 s to read and check. The [code generator](../generate/) loads
the same images.

## Fragment

A unit is a sequence of declarations, and each name is visible in the
whole unit. A declaration is checked on first use, so a clause can call a
later declaration. A use of a declaration whose check is still running
is recursive, and only a declaration with a written signature may be
used that way.

| Declaration | Meaning |
| --- | --- |
| `let handle := new u32` | A nominal type. `handle 1` constructs one. |
| `let retry_count := new u8 with \| () -> 3 \| (n : u8) -> n` | A nominal type built only by its constructor clauses. |
| `let alias := retry_count` | The same nominal type and constructors. |
| `let word := u32` | A transparent alias: the scalar type itself, and `word 3` is `u32 3`. |
| `let f := \| (x : t) : r -> body` | One clause with typed inputs. |
| `let describe := \| (m : meters) -> 1 \| (s : seconds) -> true` | An overload set: one candidate per head of the first input, selected by it. |
| `let v : t := e` | A value. Top-level initialization has no effect. |
| `let env.std.default.(default)` | Imports `default`, the only library name a unit can import yet. |
| `let {public} seconds := new u32` | A public binding. Its interface may name only public declarations, see [binding scopes](#binding-scopes). `{self}` is the scope of a binding without one. |
| `let size := (width : u32 := 3, height : u32 := width,)` | A record: a nominal type over labeled fields, each with an optional initializer. |
| `let wire_header := layout packed header` | The explicit packed layout of the record `header`: a different type with no implicit conversion. |

A type is `bool`, an integer type, `str`, `string`, `()`, a nominal type,
`option t`, `ref t`, `mut t`, `cell t`, `layout packed t` for a record
`t` or a function `a -> b`. The packed layout is a distinct type whose
representation is the record's, so `wire_header (magic := 1,)`
constructs one, but a `header` and a `layout packed header` do not
convert. Only the packed modifier is read here; `layout c` and
`layout (align n)` remain unsupported. A
function may name the effects of the call that saturates it after its
result: `a -> b / log`. The effect names are `log`, `state`, `async`,
`fail`, `diverge` and `random`. The prelude supplies `true`, `false`,
`some`, `none`, `cell : a -> cell a`,
`cell.set : ref (cell a) -> a -> () / state`,
`log : string -> () / log`, `fail : a -> b / fail`, which raises its
input and never returns, a constructor for each integer type, such
as `u8 : u8 -> u8` in `u8 3`, and the failure handler `attempt`. The
integer types are `u8`, `u16`, `u32`, `u64`, `u128`, `i8`, `i16`, `i32`,
`i64` and `i128`.

An implicit input `{e : effect}` binds an effect variable, which a
function type in the same clause may name: `(f : a -> b / e)` and the
result `: b / e`. The variable takes no argument.

An expression is a name, a number, a string, an application, an
addition `a + b`, `()`, a parenthesized expression, a sequence
`(a; b)`, a clause value such as `(| (h : ref handle) -> true)`, a
future `future e`, its postfix await `f.await`, a field projection
`p.name`, a match or a handler scope `with attempt (e)` whose value a
sequence discards. An arm's pattern is a name for what it matches, `_`,
`none`, `true`, `false`, `some p` with a pattern `p` for the payload,
as in `some (some n)` or `some none`, or a record pattern such as
`(width := w, height := _)`, and parentheses change none of them. Any
arm may have a guard. A subject that is a `ref` or `mut` loan matches a
name, which binds the loan. No chapter says yet how a constructor
matches through a loan, as chapter 26 says how a projection reads
through one, so `some n` against a `ref (option u8)` is unsupported,
not a type error.

## Rules

- **Scope.** A local wins over a declaration and a declaration over the
  prelude. An unknown name and a second declaration of a name are
  rejected, except that an unbound name of one letter from `a` to `z` in
  a type, as in `let same : a -> a := ...`, is an implicit type parameter
  by chapter 10, which this fragment lacks: unsupported `generic`. A
  longer or capital name, as `item` or `T`, and an expression name stay
  scope errors. Greek letters, which may also abbreviate a parameter,
  are not read as such yet. A binding scope, as in
  `let {public} parse := ...`, comes before the name and changes no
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
  zeros, as `2.0`, `1e2` and `1.5e1`. Elsewhere it is a `u32`, and a
  numeral that no `u32` holds, such as `4294967296`, `-1` or `1.5`, is
  unsupported: full Lyren keeps its exact value until a type is chosen,
  and this fragment has no such type. A minus before anything else, as
  `-n`, or a space apart, as `- 1`, is an operation and unsupported. A text literal checked against
  `str` borrows it. Elsewhere it is a `string`. Parentheses change
  neither literal, so `(255)` checks as an octet.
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
  shadows an earlier one. A local is dropped at the end of its
  sequence, so the sequence's value must hold no loan of it: a sequence
  that binds a local gives a truth value, an integer, a text or unit, and
  any other value, such as a loan or a function, is unsupported. Several
  names or a pattern, `let x := mut e;` and `let _ := with h;` are
  unsupported too.
- **Addition.** Both operands of `+` have one integer type, any of `u8`
  to `u128` and `i8` to `i128`, which the addition has too, and it wraps
  at that width, as [chapter 14](../.x/spec/14-data.md#arithmetic) asks
  of fixed-width addition. The
  left operand, checked first as it runs first, gives the type, so in
  `u8 255 + 1` the numeral is an octet and in `i8 1 + (-2)` an `i8`,
  while `u8 255 + 256`, `i8 1 + 128`, `u16 1 + (-1)` and
  `i8 1 + u8 2` are type errors at the right operand: no conversion
  joins two integer types, not even two of one size. A truth value
  cannot be added, so `true + 2` is a type error at `true`, as row
  judgments_bad_add of [judgments.jsonl](../.x/tests/judgments.jsonl)
  says. A numeral on the left, as in `1 + u8 2` or `4294967295 + 1`,
  whose type and exact value full Lyren solves from the whole addition,
  an operand of any other type and any operator other than `+` are
  unsupported. The [reference evaluator](../interpret/README.md#addition)
  adds where its left operand shows the width, so `u8 255 + u8 1`
  returns 0, as row judgments_wrap says, and an `i8` sum of 127 and 1
  returns -128, as [RUN.NUM.541](../.x/tests/evaluation/numbers/fixed.lr)
  says.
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
  so naming `bytes` is never an unknown name. So is an integer scalar
  of another width, such as `u24`, unless the unit declares that name, as
  a type and as a value, as in `u24 3`.
- **Signatures.** A written signature is the type every use sees. The
  declaration's effects must fit within the written ones, so a pure
  signature cannot hide a `log` of its body, and a mismatch only in
  effects is an effect error. Function types compare their domains the
  other way round: where a caller of a logging test is expected, a
  function that needs a pure test does not fit.
- **Recursion.** A recursive use sees the written signature. Nothing in
  this fragment shrinks structurally, since it reads no sums, so the
  checker certifies no termination and the signature must admit
  `diverge` on the arrow its clause saturates. The
  [group filter](#recursive-groups) certifies structural descent over
  sums before the checker runs. A recursion without a signature is
  unsupported, since it would need monomorphic inference of the group.
- **Generalization.** Full Lyren generalizes a pure binding whose type
  keeps an unknown, as `let v := none`, and each use instantiates it.
  This checker has no generalization, so a use of such a declaration
  whose value, option, nominal representation or function result is
  still unknown is unsupported `generic`, never checked at the first
  use's type: `let f := | (x : u32) -> none` used at `option u32` and
  `option bool` is no type error. The declaration alone still checks,
  and a result annotation leaves nothing unknown. The search follows a
  function's result through any number of inputs as a loop, so a
  function of 50 inputs ends with `generic`, not `limit depth`.
- **Futures.** `future e` retains `e` without running it, so making a
  future has no effect and the effects of `e` stay latent in its type.
  Its moves happen when it is made, since a future owns its captures. A
  future has one owner and never copies. `.await` consumes it and adds
  `async` and its latent effects.
- **Cells.** A cell owns its contents and never copies. `cell.set`
  needs only a shared loan, yet it replaces the contents, so it adds
  `state`: shared access does not make interior mutation pure. A cell's
  contents agree both ways when cell types unify. Every thread shares a
  top-level value, so one that holds a cell would need `sync`, which is
  unsupported.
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
  [TYP.MATCH](../.x/tests/types/matches/records.lr) shows.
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
  [INF.PROJ](../.x/tests/inference/patterns/records.lr) shows.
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
  `with (u32 3) (e)`, is a type error at it, and `alloc` is unsupported.
  The scope gives `result t e`, which this fragment cannot hold, so it
  supports only a scope that a sequence discards: any element but the
  last, and the last before a trailing semicolon. A body whose effects
  hold an effect variable is unsupported too, since the variable may
  stand for failures that the result would tell apart. A place moved
  inside the scope counts as moved after it, as
  [EFF.FAIL](../.x/tests/effects/failure/discards.lr) and
  [EFF.HANDLE](../.x/tests/effects/handlers/values.lr) show.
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
  [MEM.OWN](../.x/tests/ownership/owners/uses.lr) shows the moves and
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
- **Failure payloads.** `fail x` raises `x` past every frame up to its
  handler. Outside an attempt scope, the frame of the declaration that
  raises it drops what it owns as the failure leaves, so the payload may
  keep no loan of it, as the boundaries of
  [typed failure composition](../.x/spec/21-resources.md#typed-failure-composition)
  ask. A call whose result holds a `ref` or a `mut` may keep every loan
  it took, so a payload that holds one keeps each loan of an owned
  binding that a call inside it took for such a result. So
  `fail (same h)`, for an owned input `h` and
  `same : ref handle -> ref handle`, is an ownership error at the
  payload, and so are `fail (grab h)` for `grab : mut handle -> mut
  handle`, `fail (same (same h))` and `fail (pick h g)`, while `fail h`
  moves `h` into the failure,
  `fail (size (same h))` raises a `u32`, and
  `(with attempt (fail (same h)); 2)` handles the failure inside the
  frame. A clause value's failure may leave the declaration wherever the
  value is called, so its raise counts as the declaration's even inside
  an attempt scope. Without regions the payload's value is not traced to
  its loans: a loan that the payload drops, as in `fail (same h; r)`,
  counts as well, while the loan of a loan input passes unchecked.
  [EFF.FAIL](../.x/tests/effects/failure/ownership.lr) holds these
  cases, the limits pending.
- **Guards.** Every guard is checked in every arm and clause, whatever
  the subject. It starts with no effects and must end with none. Each
  place bound before the guard is external to it: the candidate payload,
  the clause inputs and every other capture. The guard may lend an
  external place shared or copy it. Moving it or lending it exclusively
  is rejected. Locals made inside the guard follow the ordinary rules.
- **Coverage.** An unguarded arm covers its pattern and a guarded arm
  covers nothing. Every value of the subject's type must match some
  unguarded arm: a name covers everything, a Boolean needs `true` and
  `false`, an option `none` and, under `some`, patterns that cover the
  payload in turn, and any other type a name. So `some (some n)`,
  `some none` and `none` cover `option (option u8)`, while `some none`
  and `none` alone leave `some (some _)` uncovered, a coverage error at
  the match, as [TYP.MATCH](../.x/tests/types/matches/options.lr)
  shows. `none` under `some` is the constructor, never a binder. A
  record pattern binds a name or `_` to each field, so it covers every
  record, also under `some`. The check walks the payloads in a loop, one
  step a level, and scans the arms at each level. An unguarded clause
  covers its whole input, which every input type of this fragment
  inhabits, and a guarded clause covers nothing.

## Verdicts

The first verdict wins and carries the source offset where it arose.
A rejection names the violated rule. A recovered tree, a missing feature
or an exhausted limit is never a rejection.

| Verdict | Detail |
| --- | --- |
| `rejected` | `effect`, `ownership`, `type`, `scope`, `coverage`, `positivity`, `literal`, `termination`, `ambiguous` or `productivity` |
| `unsupported` | `tree`, `binder`, `recursion`, `clauses`, `pattern`, `expression`, `type`, `effects`, `sync`, `import`, `generic` or `visibility` |
| `limit` | `declarations`, `bindings`, `types`, `steps`, `depth`, `snapshots`, `nesting`, `solutions`, `resolutions`, `references`, `calls` or `candidates` |

## Limits and cost

| Limit | Bound |
| --- | --- |
| `declarations` | 1,024 in 1,024 name buckets |
| `bindings` | 512 |
| `types` | 4,096 records of 16 bytes |
| `steps` | 400,000 |
| `depth` | 48 nested checks of expressions, unifications, type expressions and parameter summaries |
| `snapshots` | 4,096 bytes of moved states for match arms |
| `nesting` | 8 declarations checked within one another |
| `solutions` | 128 solved effect variables in the calls being checked |
| `resolutions` | 256 `default` calls in a unit |
| `references` | 8,192 references between declarations, in the group filter |
| `calls` | 512 size-change graphs and 65,536 steps of their closure per group, in the group filter |
| `candidates` | 32 clauses of a function, an overload set or a nominal type's constructors |

A clause compares its input's head with every earlier candidate, and
each selection scans the candidates, uncounted by `steps`. Without this
bound, 920 overload clauses or 1,000 constructor clauses ran out of
native fuel without a verdict. With 32, the densest unit the parser
admits, 5,120 applications that each scan 32 candidates, took 0.36 s of
user time to read and check on darwin-01, against 0.20 s when one clause
takes them all.

A declaration is checked on its first use, so a use of a later
declaration nests its check inside the user's. Each level takes about 13
of the 255 native frames that B0 code has, and a chain of 26 such uses
trapped before the `nesting` limit existed. Within the parser's own
nesting limits, the deepest expression inside eight nested checks still
ends with a verdict. A call walks its arguments in a tail call and ends
their loans after the last one, so an argument takes no frame of its
own. Before that, eight nested checks of calls of 21 arguments each
trapped without a verdict, and so did one call of 236 arguments
([wide_readers](../../tests/compiler/destruction/cases/wide_readers.lr)).
Binding a clause's inputs still takes a frame for each input: a clause
of 236 inputs ends with a verdict at the top level, and one of 244 traps.

A tree image is input like any other, and its links are not checked
when it loads. A match checked against a type takes a level of depth
without passing through synthesis, so an image whose first arm links
back to its own match ends with `limit depth`. When every match was
synthesized, each level took more native frames, and the same image
trapped before the limit. Each hole of a string must end past the text
and holes before it, so holes linked into a ring end as `unsupported
tree` where the walk meets one again. A ring of holes that all checked
used to run out of native fuel. So did a ring of a match's arms, which
reach no verdict of their own either: each arm must start past the one
before it, so the ring ends as `unsupported tree` at the first arm met
again. A parenthesized expression whose child
links back to it is unwrapped without a budget and still runs out of
native fuel.

The arena takes 102,528 bytes beside the syntax arena. On Apple silicon
a 54,776-byte unit of 400 functions, each matching an option with a
guarded arm, took 0.48 s of user time to read, parse and check in one
process. Parsing alone took 0.30 s. Before declaration names were
hashed, the same unit ran out of native fuel after 1.2 s.

## Recursive groups

The group filter checks what
[recursive groups and productivity](../.x/spec/08-recursion.md) asks
of a unit after name resolution and before any type: it finds the
recursive groups, checks that each group of types is strictly positive
and decides whether each group of functions terminates or, when it
returns a stream, is productive. It checks the
[binding scopes](#binding-scopes) first, and a unit goes on to the
checker only once the filter accepts it. [recursion.md](recursion.md)
describes its files, rules, verdicts and limits.

### Binding scopes

Every module binding has a scope, `self` when it has none, as
[binding visibility](../.x/spec/18-interfaces.md#binding-visibility)
describes. A unit is one module, so a scope changes no lookup in it, but
a public binding's interface must be valid throughout its audience: a
name there of a declaration bound without `{public}` is rejected for
`scope` at that name. A constructor is public with its sum. A body may
call private helpers, and it is never read. A public set whose input
names a private head, which
[exported overloads](../.x/spec/42-inference.md#interface-and-editing)
rejects, is one such error.

| Public binding | Its interface |
| --- | --- |
| `let {public} f : t := ...` | The written type `t`. |
| `let {public} f := \| (x : a) : r -> ...` | Each clause's input types and result annotation. |
| `let {public} distance := meters` | A transparent alias is the type it names, all of it. |

Scope words are contextual, so a declaration named `public` leaves
`{public}` the public scope. Each of these stops as unsupported
`visibility`, never as a rejection:

- a scope other than `self` and `public`, as `{package}` or `{super}`,
  which names an audience beyond one module, and `{public}` before an
  import or anything else but a name;
- a function clause without a result annotation or with an untyped
  input, and a value without a written type, whose interface holds an
  inferred type that this filter cannot see;
- a binder inside a type, as `(n : u32) -> array u8 n`, whose name may
  shadow a declaration for the rest of the type;
- a private name inside a public sum, record or nominal type, which may
  seal what it holds.

The [inference replay](../../tests/compiler/inference/README.md) shows
each case.

## Not yet

Effect rows of several variables, recursion without a signature,
the group filter's certificates in the checker, reading a cell, `sync`,
isolated local state,
written future types, results and the scopes that keep them, handler
values outside a scope, `alloc` and its providers, the sequence form
`let _ := with h;`, randomness, usage annotations,
linear values, one-shot clause values, destructors, products other than
records, positional and spread record arguments, projections that move
a field or lend it exclusively, the leading-dot projection function `.name`,
sums, module paths, local `let`, other
imports, scopes beyond one module and on local bindings, abstract types
with default evidence, a constructor set used as a value, candidates
that split after their first input, literal clauses, joining effects
inside a group's result and running an overload set or a function of
several clauses, also a candidate that an expected type chose, are
missing, although the parser reads several of them. A numeral without an expected type is a
`u32` at once, where full Lyren solves its constraints before it
defaults the literal. Nor do arms join their types: after an arm of a
pure function one that logs is rejected where full Lyren would give the match the
type that may log. A loan ends when its call returns even if the result
keeps it, as a `ref` result, an option of a loan or a partial
application can, and a clause value or a future that uses a place keeps
no loan of it: both need regions. Only a raise reads the loan that a
call's result keeps, see failure payloads, so a clause that returns
`same h` for an owned input `h` is still accepted. The checker never
runs a program. The
[reference evaluator](../interpret/) runs what it accepted, and the
[guard replay](../../tests/compiler/guards/README.md), the
[construction replay](../../tests/compiler/defaults/README.md), the
[judgment replay](../../tests/compiler/judgments/README.md) and the
[destruction replay](../../tests/compiler/destruction/README.md) use
both. The [inference replay](../../tests/compiler/inference/README.md)
checks overload sets and binding scopes with the group filter and the
checker and runs two of its cases.
