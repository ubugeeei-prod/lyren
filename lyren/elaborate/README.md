# Next-dialect checking

This library checks a complete next-dialect tree from the
[syntax library](../syntax/) without running it. It covers the fragment
that [pure guards](../.x/spec/06-guards.md) need: typed clauses, nominal
types, options, shared and exclusive loans, effects and ownership. S0,
C0 and the [dependent checker](../compiler/dependent/) keep their own
rules.

The checker does not parse. The parse filter writes a tree image, and
the checker loads it, so its unit carries only the parser's arena. Build
the parse filter from the five parser sources `arena.lr`, `lexer.lr`,
`expressions.lr`, `groups.lr` and `clauses.lr` and [parse.lr](parse.lr).
For the checker, concatenate `lyren/syntax/arena.lr`,
[tree.lr](tree.lr), then these files in this order with one LF between
files.

1. [arena.lr](arena.lr) holds the registers, tables, limits and verdicts
   that the [group filter](#recursive-groups) shares.
2. [words.lr](words.lr) reads the prelude words and compares names. The
   [reference evaluator](../interpret/) shares it. The words are spelled
   once, as a table that the first lookup copies into the syntax arena
   where a parser keeps its token rows, so a new prelude word is one more
   entry, and its code is its place in the table.
3. [types.lr](types.lr) builds, copies and unifies types and selects a
   candidate of an overload set by the head of its input.
4. [scope.lr](scope.lr) finds declarations and locals.
5. [ownership.lr](ownership.lr) decides how a use treats a place, lends
   places to calls and keeps the moved states that match arms start from.
6. [effects.lr](effects.lr) holds effect sets, solves effect variables
   per call and unifies effects.
7. [expressions.lr](expressions.lr) checks names, applications, groups,
   sequences and clause values, and records the default calls it
   resolves.
8. [guards.lr](guards.lr) checks match arms, their patterns, coverage and
   guards.
9. [declarations.lr](declarations.lr) reads type expressions, checks
   clauses and declarations and provides `elaborate_unit`.
10. [print.lr](print.lr) writes text and decimals. The evaluator and the
    guard replay share it.
11. [report.lr](report.lr) prints a verdict.
12. [records.lr](records.lr) checks record declarations with field
    initializers and the construction of records by label.

Append [main.lr](main.lr) for the filter. Drop indentation and
whole-line comments with [bind_input.lr](../build/native/bind_input.lr)
before compiling, as the workspace builder does. Trimmed, the filter
takes 81,880 of C0's 81,919 input bytes and the parse filter 52,293.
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

A type is `bool`, `u32`, `u8`, `u64`, `str`, `string`, `()`, a nominal type,
`option t`, `ref t`, `mut t`, `cell t` or a function `a -> b`. A
function may name the effects of the call that saturates it after its
result: `a -> b / log`. The effect names are `log`, `state`, `async`,
`fail`, `diverge` and `random`. The prelude supplies `true`, `false`,
`some`, `none`, `cell : a -> cell a`,
`cell.set : ref (cell a) -> a -> () / state`,
`log : string -> () / log`, `fail : a -> b / fail`, which raises its
input and never returns, and the scalar constructors `u32 : u32 -> u32`
and `u8 : u8 -> u8`, as in `u8 3`.

An implicit input `{e : effect}` binds an effect variable, which a
function type in the same clause may name: `(f : a -> b / e)` and the
result `: b / e`. The variable takes no argument.

An expression is a name, a number, a string, an application, an
addition `a + b`, `()`, a parenthesized expression, a sequence
`(a; b)`, a clause value such as `(| (h : ref handle) -> true)`, a
future `future e`, its postfix await `f.await` or a match. An arm's
pattern is `some x`, `none`, `true`, `false`, `_` or a name for the
whole subject. Any arm may have a guard.

## Rules

- **Scope.** A local wins over a declaration and a declaration over the
  prelude. An unknown name and a second declaration of a name are
  rejected. A binding scope, as in `let {public} parse := ...`, comes
  before the name and changes no lookup, since every name is visible to
  the whole unit. The group filter checks what it asks of the binding's
  interface.
- **Types.** Arguments, arm results and annotations unify. A clause
  result annotation fixes the type before its body is checked, so the
  body is checked against it. A match checked against a type, as such a
  body, an argument or a typed value is, checks each arm against it, so
  under `: u8` the arms `1` and `2` are octets. Otherwise each arm is
  checked against the result that the earlier arms fixed, so after an
  arm of `u8 1` the numeral `2` is an octet, and after an arm of a pure
  function a function that logs is a type error. A guard must be
  Boolean. A numeral checked against `u8` or `u32`, as an argument, a
  constructor body, a typed value or the body of `| () : u8 -> 255`,
  must spell an integer within the type, so `u8 256`, `u32 4294967296`
  and `1.5` are type errors. Its digits compare with the largest value
  one at a time, so a numeral of any length is checked exactly and never
  truncated. No word holds the largest `u64`, so a numeral checked
  against `u64` must fit a `u32` here: `u64 4294967296` and `1.5` there
  are unsupported, never out of range.
  Elsewhere it is a `u32`, and a
  numeral that no `u32` holds, such as `4294967296` or `1.5`, is
  unsupported: full Lyren keeps its exact value until a type is chosen,
  and this fragment has no such type. A text literal checked against
  `str` borrows it. Elsewhere it is a `string`. Parentheses change
  neither literal, so `(255)` checks as an octet.
- **Addition.** Both operands of `+` have one integer type, `u8`, `u32`
  or `u64`, which the addition has too, and it wraps at that width. The
  left operand, checked first as it runs first, gives the type, so in
  `u8 255 + 1` the numeral is an octet, while `u8 255 + 256` and
  `u8 1 + u32 2` are type errors at the right operand. A truth value
  cannot be added, so `true + 2` is a type error at `true`, as row
  judgments_bad_add of [judgments.jsonl](../.x/tests/judgments.jsonl)
  says. A numeral on the left, as in `1 + u8 2` or `4294967295 + 1`,
  whose type and exact value full Lyren solves from the whole addition,
  an operand of any other type and any operator other than `+` are
  unsupported. The [reference evaluator](../interpret/README.md#addition)
  adds where its left operand shows the width, so `u8 255 + u8 1`
  returns 0, as row judgments_wrap says.
- **Text.** Both text types allow the escapes `\\`, `\"`, `\'`, `\$`,
  `\n`, `\r`, `\t`, `\0` and `\u{H}` with one to six hex digits that
  name a scalar, outside the surrogates. Any other escape, `\xHH`
  included, is a literal error at its backslash. `${` opens a hole, whose
  expression is checked like any other, reading its places through
  shared loans, so `"x=${nope}"` is a scope error and `"${h}${h}"` no
  use after a move. How a hole's value renders is not specified for this
  fragment, so a literal with holes is unsupported once its holes check,
  and so is a raw literal such as `raw "\d+"`, which keeps its
  backslashes. Byte literals are unsupported,
  so naming `bytes` is never an unknown name. So is an integer scalar
  other than `u8`, `u32` and `u64`, such as `i8` or `u128`, unless the
  unit declares that name, as a type and as a value. `u64` is a type
  but no value here, so `u64 3` is unsupported too.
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
- **Overload sets.** A function of clauses with several input heads is a
  set of candidates, one per head, each checked as a function of its own.
  Chapter 42 splits a set at its leftmost input that tells the
  candidates apart, and this fragment splits only at the first: while
  each first input has a head of its own, the candidates may take any
  number of inputs, and `combine true` is the bool candidate's function
  of the rest. A clause of several inputs that repeats a first head would
  split later: unsupported. A clause of one input whose input has the
  head of an earlier unguarded clause could never be selected, so it is
  a coverage error, also when an alias names the same nominal or scalar
  type; guarded clauses form groups, below. An application selects by
  its first argument. A numeral takes the one candidate whose input is a
  number and checks there, so `widen (u8 256)` fails at the
  numeral. Any other argument is synthesized once and takes the
  candidate whose input has its head, and the call adds that candidate's
  effects. A numeral that two candidates take is ambiguous, even 256 or
  `(256)` between `u8` and `u32`, and so is an argument whose type is
  still unknown or that is itself a set: neither range nor a result
  annotation chooses. A set has no type of its own, so a value that
  names one without applying it is ambiguous, unless a function type is
  expected of it, as the written type of the value, a function input or
  a function result annotation is. That type supplies the input that
  splits the set: its domain chooses the candidate whose input has the
  same head, and the candidate's arrow, effects included, must then fit
  it, so `let chosen : meters -> u32 := describe` takes the meters
  clause. A known domain that no candidate takes, and a known type that
  is no function, leave no candidate: a type error. A domain still
  unknown, or an unknown in place of the function, as the argument of
  `some` is, blocks the choice: unsupported. A
  clause may have a guard, checked as in a match arm before its body. A
  guard covers nothing, so chapter 42 checks the group of each head
  apart: a later clause of a head that only guarded clauses have reached
  joins that group, in source order, as one function whose clauses'
  arrows must agree, and an unguarded one completes it, as
  `| (x : u8) when small x -> 1 | (y : u8) -> 2` does. A group that no
  unguarded clause completes, a lone guarded clause included, is a
  coverage error at its last guard, and a clause after an unguarded one
  of its head is unreachable. A call of a group may run any of its
  clauses, so the group's effects join theirs: after a pure guarded
  clause, a fallback that logs makes the group log, and its pure callers
  are effect errors. Functions in the clauses' results must still agree
  with their effects, and a difference there is unsupported. Clauses
  that all share one head are one ordinary function, as chapter 04
  prefers, not a set.
- **Records.** A field is `name : type`, `name : type := value` or
  `name := value`, whose initializer then fixes the type. Each
  initializer is checked once, in declaration order, with the earlier
  fields in scope, so reading a later field or its own is a scope error,
  and it may not move an earlier field away. A record is constructed by
  label, as in `size (width := 512,)`, or from `()`. An unknown label, a
  label given twice, a value of another type and a required field left
  out are type errors. A field left out runs its initializer, whose
  effects join the call, and a given field suppresses it.
- **Generic default.** `default ()` takes unit and constructs the type
  its context fixes. The target must be a nominal type with a unit
  operation: a unit entry, or for a record the empty input when every
  field has an initializer. Its declaration is the origin of the derived
  dictionary, also through an alias, and the call runs that operation,
  with all initializers' effects for a record. Checked against a
  known nominal type, as an argument or the body of a clause with a
  result annotation is, the call resolves at once and the entry's effects
  join the computation that makes it, so a guard that calls `default ()`
  for a type whose unit entry is random is impure. A target fixed only
  after the call, as by a declaration's written signature or the
  `option` around it, is resolved at the end of the declaration, where
  an entry with effects is unsupported. The availability of a default
  never chooses the target: an unknown target in a value is rejected as
  ambiguous, a type without a unit entry has no default and a scalar has
  no implicit zero. An unknown target in a function would need
  generalization, so it is unsupported. `default` itself is no value.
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
- **Guards.** Every guard is checked in every arm and clause, whatever
  the subject. It starts with no effects and must end with none. Each
  place bound before the guard is external to it: the candidate payload,
  the clause inputs and every other capture. The guard may lend an
  external place shared or copy it. Moving it or lending it exclusively
  is rejected. Locals made inside the guard follow the ordinary rules.
- **Coverage.** An unguarded arm covers its pattern and a guarded arm
  covers nothing. An option match needs `some` and `none`, a Boolean
  match `true` and `false`, and any other subject `_` or a name. An
  unguarded clause covers its whole input, which every input type of
  this fragment inhabits, and a guarded clause covers nothing.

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
trapped before the limit. A parenthesized expression whose child links
back to it is unwrapped without a budget and still runs out of native
fuel.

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
[binding scopes](#binding-scopes) first. A unit goes on
to the checker only once the filter accepts it. Concatenate
`lyren/syntax/arena.lr`, `tree.lr`, `words.lr`, `print.lr`, `arena.lr`,
`scope.lr` and `report.lr`, which give it the checker's declaration
table, scope rules, limits and verdicts without any type, then these
files and [recursion.lr](recursion.lr) for the filter. The checker's
effect sets, moved states and default resolutions stay in its own files,
so this unit does not carry them. Trimmed, it takes 81,854 bytes.

1. [groups.lr](groups.lr) holds the filter's arena and reads what each
   declaration is: a sum, which declares its constructors as names of
   the unit, a record, a nominal type, a transparent alias of a type, a
   function or another value.
2. [references.lr](references.lr) records which declarations each one
   names in its signature and value. Clause inputs, arm patterns, local
   bindings and record fields shadow declarations, since a local wins
   over a declaration, and a constructor stands for its sum. The same
   walk reads the interface of each public binding.
3. [components.lr](components.lr) finds the strongly connected
   components of these references with Tarjan's search, which keeps its
   own stack, since B0 code has only 255 native frames. A component is a
   recursive group when a member names a member, itself included.
4. [positivity.lr](positivity.lr) checks each group that holds a sum, a
   record or a nominal type.
5. [termination.lr](termination.lr) reads the calls of each group of
   functions as size-change graphs and closes them.

Request `G` prints `accepted` followed by each decided group, as in
`accepted inductive nat total even,odd` or `accepted coinductive stream
productive ones`, or the verdict with its detail and source offset.

```text
$ printf I | cat - lyren/.x/tests/recursion/recursion_negative.lr | parse > negative.image
$ printf G | cat - negative.image | groups
rejected positivity@207
```

Each field of a sum's constructors, each stated field type of a record
and a nominal type's representation may name the group only strictly
positively.

- **Direct and product.** A member, a member applied to arguments free
  of the group as `tree a`, and a product of positive parts are
  positive. A member applied to the group itself, as `tree (tree a)`,
  is not.
- **Functions.** The domain of a function type must be free of the
  group, so `tree -> nat` and `(tree -> nat) -> nat` are rejected: two
  negations repair nothing. The codomain is checked in turn.
- **Aliases.** A transparent alias that names the group belongs to it,
  and its body is checked where it occurs.
- **Summaries.** A type applied to an argument that names the group
  must keep that parameter strictly positive. The filter checks the
  parameter at the type's own declaration: `list a` with `cons (a, list
  a)` keeps it, while `test a` with `check (a -> bool)` and an alias
  family `| a -> (a -> bool)` do not. The prelude's `option`, `future`
  and `lazy` keep theirs. `ref`, `mut`, `cell` and any parameter of the
  type being declared, such as `f` in `| (f : type -> type) -> ...`,
  have no summary, so the group may not occur inside them: covariance
  alone is not strict positivity.
- **Coinduction.** A group that occurs under `lazy` is coinductive,
  since its values may go on forever, and every other group of types is
  inductive.
- **Results.** A constructor may state its result, as an indexed family
  does in `nil : ilist a 0` and `cons (a, ilist a n) : ilist a (succ n)`.
  The result's arguments may refine the family's indices, yet an index
  that names the group, as `shape (shape a)`, hides another occurrence of
  it and is rejected. The arguments are references of the sum, so an
  index alone can make a family recursive.

A rejection carries the offset of the offending occurrence. An
initializer that states its type, as `next := (none : option link)`,
gives the field that type, which is checked like a stated field type.
A field typed only by any other initializer could hide the group, as
`next := | (l : link) -> 0` does, so any occurrence in that initializer
offends.

Chapter 08 also requires a stated result to be the family that declares
the constructor. While it reads each sum's references, in any group or
none, the filter rejects for `type` a result whose head is not that
family, as `leaf : nat` in a `tree` or a constructor of `a` that states
`b`. A result in parentheses is read inside them. Whether a result keeps
the family's parameters, as `tree a` must in `| a -> ( ... )`, is not
checked yet. A family split into one clause per index, as D04 allows in
`| a 0 -> ( | nil ) | a (succ n) -> ( | cons (a, ilist a n) )`, is no
function, yet the filter does not read its constructors or their
positivity: a clause list any of whose clauses yields a sum is
unsupported `type`, so neither a function's checks nor a false
acceptance apply. That clause may follow one that yields another type,
as `| 0 -> u32 | (succ n) -> ( | mk (bad n -> u32) )` does.

A group of functions is total when the filter certifies it, and
otherwise it retains `diverge`: such a definition may run, yet it never
reduces during conversion. A member whose written signature names no
`diverge` on the arrow its clause saturates asks to be total, and a
group that cannot be certified rejects it for `termination` at the call
that starts a failing loop or at the escaping use.

- **Sizes.** An input has its own size. Decomposing it with a
  constructor of an inductive sum gives payloads that are strictly
  smaller, in a match arm and in a clause's input pattern alike, as `n`
  in `| (succ n) -> drain n`. A name that binds the whole subject or
  input, or a local `let` of a sized name, keeps the size. A rebuilt
  value, a call's result and anything else relate to no input. A payload
  of a coinductive sum is no smaller, since its value may go on forever.
  Arms, inputs and local bindings bind their names with one rule, in
  which a name with a written type, as `(cons : t)`, is bound even when
  a constructor is spelled the same. A product built as a match
  subject relates to no input as a whole, yet each part of a product
  pattern takes the size of the subject's part in its position: in
  `match (m, n) with | (succ p, q) -> f p q`, `p` is smaller than `m`.
- **Graphs.** Each call of a member records how the callee's first four
  inputs relate to the caller's: smaller, equal or unknown. The graphs
  are closed under composition, and every idempotent graph of a member
  back to itself must shrink one input on its diagonal. A call that
  swaps two inputs, as `f n m` in `| (succ m) (n : nat) -> f n m`,
  shrinks neither on its own, yet two such calls in a row shrink both.
  A loop may still shrink a later input of a wider member, which no
  graph shows, so a group with such a member that fails is unsupported
  `recursion`, not rejected.
- **Escapes.** A member used other than in a full call, as an argument
  or by partial application, may be called from anywhere, so its group
  is not certified.
- **Gaps.** A call in parentheses, as `(f m) n`, reads as a partial
  application of `f` that escapes, so a group that terminates is still
  rejected for `termination`.
- **Values.** A value in a group runs before the program and cannot
  retain `diverge`, so its group must be certified, values alone such as
  `let count : u32 := count` included.

A group whose functions all have a written result that is a sum of a
coinductive group, as `stream` or `stream a`, and whose values all have
such a written type, need not end: each observation must yield a
constructor, which chapter 08 calls productive and which the filter
checks instead of termination, as D56 asks. A function that asks to be
total, or any value, is rejected for `productivity`.

- **The place returned.** A clause body is the place its function
  returns, and a value's initializer is its place. The place runs
  through a group, the end of a sequence and every arm of a match. A
  constructor of a coinductive sum there delays each argument in a
  field typed `lazy t` until the next observation, and such an argument
  is in the place again, so `cons (1, cons (2, f ()))` delays both.
- **Guards.** A call of a member, or a name of a value member, that
  stands in a delayed place is guarded and records no graph, so `let
  ones : stream := cons (1, ones)` is productive. One that stands
  anywhere else in the place returned, as in `first () := second ()`, is
  an unguarded edge.
- **Consumers.** Any other use consumes what the member yields: one in a
  strict field, in a `let`, a match subject or the argument of any other
  function, even one with a `lazy` input or a local that shares a
  constructor's name. The code around it may force the lazy fields that
  guard the member's own calls before the next observation, as
  `tail_of (ones ())` does, and every member of the group is reachable
  from that member, so no guard of the group would hold. Such a use
  fails the group like an escape. The stream of another group, which is
  productive on its own, may be consumed.
- **No loop.** The unguarded edges may form no loop at all, even one
  that shrinks an input, since chapter 08 admits a group only when
  deleting its guarded edges leaves no cycle. An escaping member fails
  the group as before.

As for termination, only the group's own calls are decided. A call of a
function that may diverge before the constructor, as `cons (spin 1,
ones ())`, is an effect, which the checker requires the signature to
name.

Its limits are the checker's, 8,192 references between declarations,
recorded once per declaration, and per group of functions 512 graphs and
65,536 steps of their closure, each meeting of two graphs, entry and
comparison taking one. Its own arena takes 86,108 bytes beside the
syntax arena and the checker's. The search visits each declaration and
follows each reference once. On Apple silicon, 200 functions naming 40
others each, 8,000 references, took 0.29 s of user time to read, parse
and check, and 210 of them end with `limit references`. A chain of 24
member aliases unfolded one inside another ends with `limit depth`,
while 23 are accepted. A summary that needs another's takes a level of
depth of its own, so 15 types whose summaries each need the next one's
are accepted and a 16th ends with `limit depth`. Before it did, a chain
of 22 overflowed the native frames and stopped without a verdict. A ring
of 10 functions, each calling the next on the same input, retains
`diverge` after 0.18 s, and a ring of 14 ends with `limit calls` after
0.19 s. No one call is to blame for a group that spends its steps or
fills its graphs, so the limit points at the group's root.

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
written future types, failure handlers, randomness, usage annotations,
linear values, one-shot clause values, destructors, products other than
records, positional and spread record arguments, field projection, sums,
selections other than `.await` and `cell.set`, local `let`, other
imports, scopes beyond one module and on local bindings, abstract types
with default evidence, a constructor
set used as a value, candidates that split after their first input,
literal clauses,
joining effects inside a group's result and running an overload set or
a function of several clauses, also a candidate that an expected type
chose, are missing, although the
parser reads several of them. A minus
before a numeral, which full Lyren reads as part of the literal, and a
fraction of zeros such as `2.0`, which spells an integer, are not
checked as numerals: the first is unsupported and the second is
rejected like any fraction. A numeral without an expected type is a
`u32` at once, where full Lyren solves its constraints before it
defaults the literal. An expected type reaches neither the argument of
`some` nor the end of a sequence, so `some 3` checked against
`option u8` and `(log "x"; 255)` in the body of `: u8` are still type
errors. Nor do arms join their types: after an arm of a pure function
one that logs is rejected where full Lyren would give the match the
type that may log. A loan ends when its call returns even if the result
keeps it, as a `ref` result, an option of a loan or a partial
application can, and a clause value or a future that uses a place keeps
no loan of it: both need regions. The checker never runs a program. The
[reference evaluator](../interpret/) runs what it accepted, and the
[guard replay](../../tests/compiler/guards/README.md), the
[construction replay](../../tests/compiler/defaults/README.md), the
[judgment replay](../../tests/compiler/judgments/README.md) and the
[destruction replay](../../tests/compiler/destruction/README.md) use
both. The [inference replay](../../tests/compiler/inference/README.md)
checks overload sets and binding scopes with the group filter and the
checker and runs two of its cases.
