# Rules of declarations in the next-dialect checker

What the [checker](README.md) asks of signatures, the inputs of clauses,
type parameters, sums, records and overload sets. The [other rules](rules.md)
hold inside them. [Higher kinds](#higher-kinds) are a step in progress.

- **Signatures.** A written signature is the type every use sees. The
  declaration's effects must fit within the written ones, so a pure
  signature cannot hide a `log` of its body: a mismatch only in the
  effects of its clauses is an effect error. A function that is a value, as
  an argument, a local or what a clause returns, has to have the type that
  is expected of it, so one with other effects is a type error. Function
  types compare their domains the other way round: where a caller of a
  logging test is expected, a function that needs a pure test does not fit.
- **Inputs without a type.** Under a signature an input may be a name
  alone, as in `let add : u32 -> u32 -> u32 := | x y -> x + y`, and has the
  type that the signature gives there. `_` and `(x)` are such names too.
  The body is checked against what the signature gives after the inputs,
  so 200 is an octet in `let small : u32 -> u8 := | n -> 200`. A clause
  value has the same rules wherever a signature gives it a type: as the
  body of a clause, of an arm or of a sequence, and as a local. A written
  type that the signature does not accept is a type error at that input,
  and so is an input more than the signature has. Of several clauses the
  signature chooses those whose first input has the head that it accepts, as
  of an overload set, and says nothing about the others. Without a signature a
  name alone is unsupported `binder`, and so is a pattern. So is either in an
  argument, as in `map (| x -> x + 1) v`, since no reader of the tree image
  would find its type there.
- **Clauses by pattern.** Under a signature the clauses of a value are one
  function, as [chapter 4](../.x/spec/04-typed-clauses.md#one-lexical-overload-set)
  says. One of them may have a pattern in place of an input: a constructor,
  a numeral or anything else that the pattern of an arm may be. The set then
  means one clause that matches its input, so `| 0 -> 1 | n -> n * 2` is
  `| m -> match m with | 0 -> 1 | n -> n * 2` with a name `m` that no source
  spells. Guards, coverage, recursion and moves are those of that match. An
  input that each clause gives the same name, or `_`, stays an input, so the
  match in `| f none -> none | f (some x) -> some (f x)` is on the second
  input alone, and `f` drops after what an arm binds. Every other input is part
  of the subject, also one that only has several names, as the second in
  `| true x -> x | _ y -> y + 1`. Several of them are one
  [product](products.md), which the match tries from left to right, clause by
  clause. A type that a clause writes beside its pattern has to be the one that
  the signature gives there, as in `(0 : u32)`. If each clause tells the type of
  one input and these types differ, the clauses are an overload set,
  unsupported `binder`. A clause that only names what an earlier one took
  without a guard is a coverage error at its bar, as chapter 4 says. Any other
  clause that the checker finds to take no value is unsupported `pattern`, as
  such an arm is. The clauses of a local and of what a clause returns have the
  same rules where a signature gives them a type.
- **Names in one group.** `| (x y : u32) -> x - y` has two inputs, as
  [chapter 4](../.x/spec/04-typed-clauses.md#one-application-rule) says: each
  name of the group, `_` included, is an input of the written type. The
  parse filter splits the group, so every clause that may write a type may
  group names, also under a signature, where the type has to fit what the
  signature gives each of them. A letter in the type, as in `(x y : a)`, is
  one parameter for all of them. A group that holds anything but names, as
  `(some x : option u32)`, is one pattern with its type.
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
  constructor has no payload or one, and a payload of several parts, as
  `(a, shape a)`, is a [product](products.md). Of a second parameter, a
  labeled part, a stated result, a `lazy` part and a payload that holds a
  loan or a cell, none is read, and neither is a parameter spelled as a
  word of the prelude, as `option`, unless that word is `ieee` or `bits`,
  which name no type. Each use of a constructor instantiates
  the parameter afresh, and its arguments, the expected type and a match
  subject unify with it, so `leaf true` is no `shape u32`. No chapter
  gives the variance of a parameter, so two instances must agree both
  ways: where only one direction holds, as with a pure and a logging
  function, the unit is unsupported `effects`.

  A pattern `leaf p` matches the payload against `p`, so `node (l, r)`
  binds both parts and `node p` the pair. A constructor of another sum is
  a type error. A payload that the pattern leaves out or adds, one name
  bound twice in a pattern, and a constructor matched through a loan have
  no meaning in a chapter yet, so they are unsupported `pattern`.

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
- **Results.** `result t e` has the constructors `ok` and `err` and matches
  as an option does. [Results](results.md) gives its rules.
- **Products.** `(a, b)` has the type `(t, u)`, `(a,)` the type `(t,)`, and a
  pattern `(p, q)` takes one apart. [Products](products.md) gives their rules.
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
- **Type parameters.** An unbound letter from `a` to `z` or from `α` to
  `ω` introduces a type parameter where it first occurs in the written
  signature of a function, as in `let same : a -> a := ...`, or, without a
  signature, in the typed inputs and the result of its one clause, as in
  `let same := | (x : a) : a -> x`. Its scope is the declaration, as
  chapter 10 says, so the later ones share it, and under a signature an
  `a` in the clause is the `a` of the signature. The clause must fit the
  signature for every choice, so `| (x : u32) : u32 -> x` is no
  `a -> a`. The body cannot choose a parameter: it agrees
  only with itself, so `| (x : a) : u32 -> x` is a type error at `x`,
  and a value of its type never copies, since it may stand for a nominal
  value. Each use instantiates every parameter with an unknown of its
  own, a recursive use under a signature included, so
  `(same true; same 3)` checks `same` at `bool` and at `u32`, and
  `map double (some 21)` checks both parameters of
  `map : (a -> b) -> option a -> option b` at `u32`. A call checked
  against a type meets it first, so `same 255` in the body of
  `| () : u8 -> same 255` is an octet and `same 256` a type error there.
  Using a moved value of a parameter's type again is unsupported
  `generic`, since chapter 10 copies it under an obligation on the
  parameter, as INF.USE.014 says, which this fragment does not infer. A
  new letter anywhere else stays unsupported `generic`: in a clause under
  a signature, which full Lyren compares with it up to the names of the
  parameters, in the signature of a value, in several clauses, a body, a
  clause value, a record field or a nominal representation, and as the
  name of an input, as `a` in `(x : a) (a : u32)`, since chapter 10
  reserves later binder names. A letter that a local binds names that
  value, which no type of this fragment reads: unsupported `type`. A
  parameter named as a value is unsupported `expression`, and several
  clauses under a generic signature or inside a generic function are
  unsupported `generic`, since a use would have to instantiate every
  candidate, unless they are clauses by pattern.
- **Effect parameters.** An unbound letter after a slash introduces an
  effect parameter in the same places, as `e` in
  `map : (a -> b / e) -> option a -> option b / e`. It stands for all the
  effects that a function passed there has. The body may do what the
  signature writes and what the functions with that letter do, so it may
  call `f`, and a `log` of its own is an effect error. Each use has a row of
  its own, so `map` with a pure function is pure and `map log` logs. So has a
  recursive use under a signature. Two functions with one letter share the
  row, which holds the effects of both. A parameter that only the result
  names holds for every row. The body has to give a function without other
  effects there, and the effects of a call of it stay open, which no guard
  admits. A letter has one role in a signature: one that is a type and an
  effect, or a region and either, is a type error at its second role, and so
  is one that names a declaration, an input or a local of the body. A longer
  name, as in `/ noise`, is unsupported `effects`, and so is a new letter in
  any place where a type parameter is unsupported. Several clauses may stand
  under a signature whose parameters are all effects.
- **Binders.** Braces name type parameters at the start of a signature, as
  in `{a : type} -> a -> a`, or before the inputs of a clause without one,
  as in `| {a : type} (x : a) : a -> x`. A name may be longer than a letter,
  and `{a b : type}` binds two. It holds in the rest of the signature and in
  the clause, and after a slash there it is a type error, since it stands for
  no effect. The sort is `type`, whose level is open, `type 0` or `type u`,
  whose level is a parameter that `{u : level}` may name first. A level is
  no type, so `{a : type u} -> u -> a` is a type error, and a longer level
  without a binder is a scope error. Every type of this checker lives in
  level zero, so `type 1` and `type (u + 1)` are unsupported `binder`.

  A use finds a parameter by its arguments or by the type expected of it.
  One that the type does not name, as `a` in `{a : type} -> u32 -> u32`,
  stays open, so the use is unsupported `generic`. So are a name that the
  signature has already used, a clause that binds parameters under a
  signature and binders in the signature of a value. So is the name of a
  declaration or of a prelude type, as `u32`, since the stages after this one
  read the names in types without their scope. Braces after an explicit input
  or inside a type are unsupported `type`, and a clause whose last input is
  such a binder is unsupported `pattern`.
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
  the choice: unsupported. So is a clause that binds `{e : effect}` alone,
  here or after `with`, since it has no input to split at.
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

## Higher kinds

This section is the plan of a step in progress, of which the binders of
plain types are done. A type parameter may stand for a constructor such as
`option`, which takes a type and gives one:

```lyren
let keep : {f : type -> type} -> {a : type} -> f a -> f a :=
  | x -> x

let kept := keep (some 3)

let empty := keep {f := option} {a := bool} none
```

- **Representation.** The record of a parameter, kind 42, also keeps its
  sort, here `type -> type`. An applied type `f a` is a record of its own, kind 47, with its head
  and its argument. A type function, kind 48, has one parameter and a body:
  `option` is `| x -> option x`, and an alias such as `let maybe := option`
  and the clause `| _ -> option u8` are type functions too. An application
  whose head becomes a type function turns into the body at once, with the
  argument in the place of the parameter.
- **Unification.** Each use gives `f` and `a` unknowns of their own. The rule
  is the one of
  [chapter 42](../.x/spec/42-inference.md#recovering-omitted-constructors):
  `?f ?a` against `option u8` makes `?f` the constructor without its last
  argument and equates `?a` with that argument. A type without such an
  argument, as `bool`, a nominal type or a function, proposes nothing, so the
  call has to write `f`. Two unknown heads wait for a later argument. The
  checker never invents a constant function and never takes a solution back,
  so two demands that differ are a type error in either order. Inside the
  body `f` is rigid: `f a` agrees with `f b` only where `a` agrees with `b`.
- **Written arguments.** `{f := option}` after the function gives a parameter
  by its name, before any other argument is read. Its value is a type of the
  parameter's sort, so `{f := bool}` and `{a := option}` are type errors.
- **Levels.** Every type of this checker lives in `type 0`. A parameter of
  `type 0` takes no universe: `{a := type 0}` is a type error, as
  [chapter 11](../.x/spec/11-levels.md) says. Where the level is open the
  same argument is unsupported.
- **Other stages.** The group filter reads a name in braces as a binder and
  no reference. Types are erased in the evaluator, which skips binders and
  arguments in braces. The generator makes instances only for letters that
  stand for types, so only a use of another function is unsupported there.
- **Unsupported.** Other sorts, as `(type -> type) -> type`, sums and records
  with such a parameter, an operation with parameters of its own as a field
  or an input, since that is a higher rank, and a recovered head that is a
  loan, a future or a product.
