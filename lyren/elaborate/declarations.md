# Rules of declarations in the next-dialect checker

What the [checker](README.md) asks of signatures, the inputs of clauses,
type parameters, also of a [higher kind](#higher-kinds), inputs that take
[type parameters of their own](#polymorphic-inputs), sums, records and
overload sets. The [other rules](rules.md) hold inside them.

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
  name alone is unsupported `binder`, unless a function states a
  [polymorphic type](#polymorphic-inputs) for it, and so is a pattern. The check
  still goes on, see [what the uses tell](awaited.md).
- **Clause values without a type.** A name alone also takes its type from a
  function type that the checker knows and no signature writes beside it, as
  in `twice (| x -> x + 1)` for `twice : (u32 -> u32) -> u32`, in a field of a
  record or under a signature that is an [alias](README.md#fragment). If letters
  of that type stand for something that the last argument tells, as in
  `option.map (| x -> x + 1) (some (u32 3))`, that argument is
  [checked first](../.x/spec/42-inference.md#inference-across-an-application), though
  it still runs last. `some 3` tells nothing, since its number may have any type, and
  neither does an argument between the two, such as the 0 of a `list.fold`. The later
  stages read in the source whether an input lends its argument. So a loan there needs
  a written type, and so does a type that may still turn out to be one: a letter, or
  what is unknown so far. Each is unsupported `binder`. So is a pattern that is no name
  and no product of names.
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
  `| true x -> x | _ y -> y + 1`, and one with a product of names whose
  type is written as a loan, as in `ref (box u32, u32)`, since only a
  [pattern](../.x/spec/26-destruction.md#patterns-through-a-loan) looks through
  the loan. Several of them are one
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
  certifies no termination itself. The
  [group filter](README.md#recursive-groups), which runs first, has
  already certified each group whose signature does not admit `diverge` on the
  arrow that its clause saturates. It reads no types, so one thing is left to the
  checker: a function of such a group that lends a number exclusively is
  unsupported `recursion`, as a write through the loan could undo a step that
  the filter counted. A recursion without a signature is
  unsupported, since it would need monomorphic inference of the group.
- **Sums.** `let shape := | a -> ( | leaf a | empty )` declares a sum with a
  type parameter and its constructors, which are names of the
  unit like any other declaration, so a second `leaf` is a scope error. A sum
  may have several parameters, as `| k v -> ( | leaf | node (k, v) )`. A type
  gives one argument for each, in their order, as in `tree string u32`. With
  fewer or more it is a type error, and one name for two parameters is a scope
  error. Where a constructor of one argument is wanted, as for the `f` of
  [higher kinds](#higher-kinds), such a type stands for that of its last one. A
  constructor has no payload or one, and a payload of several parts, as
  `(a, shape a)`, is a [product](products.md). Of a labeled part, a stated
  result, a `lazy` part and a payload that holds a
  loan or a cell, none is read, and neither is a parameter spelled as a
  word of the prelude, as `option`, unless that word is `ieee` or `bits`,
  which name no type. Each use of a constructor instantiates
  the parameters afresh, and its arguments, the expected type and a match
  subject unify with it, so `leaf true` is no `shape u32`. No chapter
  gives the variance of a parameter, so two instances must agree both
  ways: where only one direction holds, as with a pure and a logging
  function, the unit is unsupported `effects`.

  A pattern `leaf p` matches the payload against `p`, so `node (l, r)`
  binds both parts and `node p` the pair. A constructor of another sum is
  a type error. A payload that the pattern leaves out or adds and one name
  bound twice in a pattern have no meaning in a chapter yet, so they are
  unsupported `pattern`.

  A sum that names itself directly in a payload holds a unique handle, as
  [chapter 25](../.x/spec/25-placement.md) says, so constructing a payload
  requests storage and may fail. The checker infers `alloc, fail oom` for
  it. A function with a written type, or with a row behind its result, must
  [name both](../.x/spec/25-placement.md#storage-in-contracts). Where nothing else is
  missing, the unit is rejected `storage` at the first such constructor of the
  declaration, and the editor says what to write. A missing `log` beside them is an
  effect error at the signature as always, and so is a call of a function that says
  `/ alloc, fail oom`. In a guard the request is an effect error too. A value of the
  top level has no row to write, so it is unsupported `effects`.

  Each sum of a mutual group is a handle too, as `tree` and `forest` are when `tree`
  has `node forest` and `forest` has `more (tree, forest)`. The outermost check of the
  group finds its sums once it has read all payloads.

  A box or a vector already breaks the cycle. So a sum that leads back to itself only in
  one of them, as `cons (u32, box list)` does, stays in line: `cons` requests nothing,
  and `box` does. A sum that recurs behind a function or a record with type parameters
  may be declared and matched. Constructing a payload of one is unsupported `recursion`.

  A sum that is recursive or may hold an owner moves when it is used, so a
  second use is an ownership error. Any other sum [copies](../.x/spec/21-resources.md#copying). A match moves the payloads that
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
  `map : (a -> b) -> option a -> option b` at `u32`. No unknown takes a
  type that contains it, as `self none some` would ask for under
  `self : option a -> (option a -> a) -> a`: a type error. A call checked
  against a type meets it first, so `same 255` in the body of
  `| () : u8 -> same 255` is an octet and `same 256` a type error there.
  Using a moved value of a parameter's type again asks that the
  [parameter copies](#copies-of-a-type-parameter). A
  new letter anywhere else but in the type of a
  [local function](#local-functions) stays unsupported `generic`: in a clause under
  a signature, which full Lyren compares with it up to the names of the
  parameters, in the signature of a value, in several clauses, a body, a
  clause value, a record field or a nominal representation, and as the
  name of an input, as `a` in `(x : a) (a : u32)`, since chapter 10
  reserves later binder names. In a clause under a signature that writes no types an
  input may have the name of a letter, as `| a -> a` for `a -> a`. A letter that a local binds names that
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
  name, as in `/ noise`, is a scope error, unless a [declaration](effects.md)
  names a row. Unsupported `effects` is what a new letter gives in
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
  read the names in types without their scope. A prelude word that is no type
  alone, as `result`, may name a type but no constructor. Braces after an
  explicit input or inside a type are unsupported `type`, and a clause whose
  last input is such a binder is unsupported `pattern`.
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
  `let chosen : meters -> u32 := describe` takes the meters clause.
  In `apply pick x` with `apply : (a -> b) -> a -> b`, the last argument
  can tell `a` before the name `pick` has to choose. Checking `x` first
  supplies the head of the first input of `pick` through the same `a`.
  An expected `b` alone cannot supply it. The order of evaluation stays
  the same. As for a clause value, a call with locals on both sides cannot
  change the order of checking their uses this way.
  A known domain that no candidate takes, and a known type that is no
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
- **Records with type parameters.** One clause may bind type parameters for the
  fields, as in `| a -> (compare : a -> a -> u32, name : string)`. The rules for
  the parameters are those of a sum. Each label is a name of its own. So where a
  label is an input of the clause, as in `| x y -> (x : u32, y : u32)`, the body
  is a product of values. `order u32` is a type and `order` alone is none. A
  construction finds the arguments from the values and from the type expected of
  it, and a projection or a pattern has them in the place of the parameters. A
  pattern may name the record that it opens, as `order (compare := f, name := _)`
  does. The name of another record is a type error, even if the labels agree. A
  field that holds a loan or a cell by its declaration is unsupported `type`, as
  in the payload of a sum, while an argument may be one, as in
  `held (ref string)`. A field that holds the record itself is unsupported
  `recursion`. [TYP.MATCH](../.x/tests/types/matches/families.lyr) shows each.
- **Record patterns.** A record pattern follows the declaration order as
  construction does, as
  [chapter 02](../.x/spec/02-language.md#labels-spread-and-assignment)
  asks of both: `(width := w, height := h)` gives every field of the
  subject's record, each label with a pattern for that field, as in
  `(title := _, limit := some n)`. The match owns the subject, so the names
  own what they match, and a later use of a subject that does not copy is an
  ownership error. Behind a loan nothing moves out: a name binds a part that
  copies by value and any other as a loan. Coverage reads the arms field by
  field, as it reads the components of a product, so an arm that no value
  reaches is unsupported. One name for two fields is too. An
  unknown or repeated label and a positional element are type errors, as
  in construction. A field left out, also by a label out of order, is
  unsupported for now: chapter 02 rejects a missing required field but
  does not say what a pattern without a field that has an initializer
  means, and the checker does not tell the two apart yet. So is a subject
  that is no record or still unknown.
  [TYP.MATCH](../.x/tests/types/matches/records.lyr) shows them.

## Copies of a type parameter

```lyren
let twice : a -> (a, a) :=
  | x -> (x, x)
```

By [chapter 21](../.x/spec/21-resources.md#copying) `twice 3` is fine and
`twice (box 3)` is not. [copied.lyr](copied.lyr) keeps a note about that:

| Step | What happens |
| --- | --- |
| The body uses `x` again after its move. | The parameter `a` gets the note. So does each parameter in the type of `x`, if the type copies once they do. |
| Somebody uses the name `twice`, with or without a call. | The unknown for `a` gets the note. |
| The unknown stands for a type, at once or later. | The type has to copy. If it is a parameter of the function around the use, that one gets the note. |
| The use comes before the note, as in a group of functions. | The use leaves a link, and the note follows it. |

So the note reaches a use through other functions, arguments, fields, payloads, partial
applications, closures and [entries](handlers.md). MEM.OWN.117–126 and
the programs `copied_*` in [tests/soundness](../../tests/soundness/README.md) go these
ways. A refused use is `rejected copy` at its place, and the editor says that
the function uses the value twice.

- A mutable place, an exclusive use and an input with `@ 1` get no note.
- What a use puts there may be a shared loan or a text. The type of the function tells
  what its result lends, so the loan is followed as in `pair s s`. In the body
  itself a second use of a value whose type holds a parameter and a loan is unsupported
  `generic`.
- A function without owners and an array of values that copy are unsupported `generic`
  where a note asks for a copy. A `string` moves there, as chapter 21 says.
- A parameter of a [local function](#local-functions) or of an input
  `{a : type} -> a -> a` gets no note, since no use would see it: unsupported `generic`.
- A function that uses itself and has no signature gets no note either: unsupported
  `recursion`.
- Reading a cell `cell a` with `cell.get` still needs a type that copies by itself, as
  EFF.STATE.042 says.
- Nothing of this is left in the program that runs. An instance copies the words of a
  type that is known, and needs no flag and no clone.
- Nobody sees the note in the type of a function yet, since hover shows no types
  of this dialect and nothing compares the interfaces of two versions. Until then an
  exported function that starts to copy breaks its users without a warning.

## Higher kinds

A type parameter may stand for a constructor such as `option`, which takes a
type and gives one:

```lyren
let lift : {f : type -> type} -> ((a -> b) -> f a -> f b) -> (a -> b) -> f a -> f b :=
  | map g x -> map g x
```

- **Sorts.** The [binder](#rules-of-declarations-in-the-next-dialect-checker)
  `{f : type -> type}` names one, where both levels are open or `0`. A letter
  needs no binder when its kind can only be this one, as
  [chapter 10](../.x/spec/10-elaboration.md#which-names-can-be-omitted) asks:
  in `(a -> b) -> f a -> f b` the arrow says that `a` is a type. In
  `f a -> f a` nothing says so, and `f` is unsupported `generic`. `f` alone is
  no type, `a` takes no argument and `f a a` is one too many: each is a type
  error.
- **Inference.** Each use gives `f` and `a` unknowns of their own and finds
  them by the rule of
  [chapter 42](../.x/spec/42-inference.md#recovering-omitted-constructors).
  `f a` against `option u8` makes `f` the constructor `option` and equates `a`
  with `u8`, and against `result t e` it makes `f` the constructor `result t`.
  Every other occurrence of `f` then has to agree, so two arguments that
  propose different constructors are a type error in either order. The
  constructor is an `option`, `result t`, `cell`, `box`, `vector`, `ptr`,
  `ptr_mut` or a sum with a parameter. A `bool`, a nominal type, a function or
  an array, which ends with its length, has no last argument of that kind, so
  such an argument is a type error: the checker never invents a constant
  function. It says unsupported `generic` where the chapter leaves the answer
  open: for a `ref`, a `mut`, a `slice`, a future and an explicit layout, and
  for `g b` where `g` is a parameter of the function around the use. Write
  `{f := g}` there. Only a [polymorphic input](#polymorphic-inputs) that is
  handed on tells `f` by such a type.
- **Written arguments.** Braces right after the name of a function write its
  type parameters, as in `keep {f := option} {a := u8} none`, or `{u := 0}` for
  a level. They come in the order of the binders, and the call tells those
  that they leave out. With braces alone, as in `keep {f := option}`, the use
  is the function at these types. An argument of `f` is a constructor: its
  name, `result t`, a parameter of the function around the use, as in
  `{f := g}`, or a clause from a type to a type, as `(| x -> option x)`. Only a
  clause can drop its input. After `{f := (| _ -> option u8)}` the type `f a`
  says nothing about `a`, so `a` then needs an argument too. A type of another
  kind, as in `{f := bool}` or `{f := option u8}`, a name that the function
  does not bind and a second argument for one parameter are type errors.
  Unsupported are another order, a name that stands for effects, a level above
  zero, a constructor that inference leaves open as well, and braces after
  anything but the name of such a function.
- **Aliases.** A declaration whose value names a constructor is an alias of
  it: `let maybe := option`, `let parsed := result u32`, or the name of a sum
  with a parameter or of another alias. `maybe u8` is `option u8` and
  `{f := maybe}` is `{f := option}`. Alone it is no type, so `(x : maybe)` is a
  type error, and as a value it is unsupported. `cell` and `box` alone are the
  functions that make a cell and a box, so `let kept := cell` is no alias.
  Unsupported are `ref`, `mut`, `future`, `fin` and `result` alone, a clause
  such as `| a -> option a` and a whole type such as `option u32`, unless it is
  a word such as `u32`.
- **Order.** The type expected of a call and its arguments are read from left
  to right, and a later one may tell `f`, as in
  `choose (keep (fail 3)) (some 3)`. Two uses that both leave their
  constructor open are not kept for later: where they meet, or where the
  unit ends without an answer, the use is unsupported `generic`.
- **Regions.** The type of a box names the [region](regions.md) that served it,
  so a box that tells `f` gives its region to every `f a` of that use. The
  result of the call may lie in any arena that its arguments bring, and the one
  that ends first counts, as for a parameter `a` that stands for a box. What a
  value of type `f a` keeps beside that is noted as for a sum. Before a use has
  told `f`, nothing can note it, so a call that is given an arena there is
  unsupported `region`. A task may not leave its scope, so as an argument for
  `f a` it is unsupported `region` too.
- **Inside the body** `f` is a constructor that nobody knows, so `f a` agrees
  only with `f b` where `a` and `b` agree both ways, as the arguments of a sum
  do. A pattern such as `some y` does not match it, and like a value of type
  `a` its value never copies.
- **Representation.** The record of a parameter, kind 42, keeps its sort in
  its second byte. Kind 48 is an applied parameter and kind 49 a type
  function: a parameter of its own and the body around it, so `option` is the
  body `option x` for the parameter `x`. An application whose head is unknown
  is an unknown too, which keeps the application as its second word and waits
  in a list at the head. Solving the head gives each of them its type at once,
  so the [settling filter](README.md) reads no open application.
- **Levels.** Every type of this checker lives in level zero, so it compares no
  levels. A named level beside a constructor, as in `{f : type u -> type u}`
  or `{a : type u}` with an `f` in scope, is unsupported `binder`.
- **Other stages.** The [group filter](README.md#recursive-groups) reads a
  name in braces as a binder, and the name before `:=` as that of a parameter,
  so neither is a reference to a declaration. The
  [reference evaluator](../interpret/) runs such a function as any other,
  since it reads no type, and passes over the arguments in braces. The
  [generator](../generate/) makes instances only for letters that stand for
  types. A unit may declare a function with a constructor or with names in
  braces, and only a use of it is unsupported there.
- **Unsupported.** Other sorts, as `type -> type -> type` and
  `(type -> type) -> type`, and a sum or a record with such a parameter. A
  dictionary holds its operations at the types where the
  function uses them, each as an input of its own, as `map` in `lift`, in a
  product or in a record, see
  [INF.KIND.034 and 035](../.x/tests/inference/constructors/functions.lyr).

## Destructors

By [chapter 26](../.x/spec/26-destruction.md#declaring-a-destructor) a `drop` beside a
type of its module is the destructor of that type. A `drop` that breaks the contract of
one is `rejected destructor` at its name:

```lyren
let file := new u32

let drop : ref file -> () :=
  | _ -> ()
```

- **The contract.** One input: a value of a type that the module declares with `new`, as
  a record or as a sum, also through an alias. The type moves, and each of its arguments
  is a parameter of its own. The result is `()`, and the row has no `fail`, `async` or
  `diverge`. Each clause of an overload set is held to it.
- **Where it holds.** In each module that declares a type, and for a type of another
  module everywhere. In a module without one a `drop` is an ordinary function, as in
  MEM.OWN.092. So is a local function, and an import such as `env.files.(drop := close)`
  declares nothing.
- **Unsupported.** No stage runs a destructor at the end of an owner yet. So one that
  keeps the contract is unsupported `destructor`, and no program gives an answer in
  which its message or its write is missing. The same goes for a type that copies for
  some arguments alone and for a row with a letter, which chapter 26 does not name.
- **Not decided.** The chapter refuses a second input too, but `drop n xs` of
  [list.lyr](../std/next/list.lyr) has one beside the type `list`. A `drop` with two
  inputs stays an ordinary function
  ([#3114](https://github.com/ubugeeei-prod/lyren/issues/3114)).
- **Which verdict wins.** This check comes last, so a program with another error is
  rejected for that error.

[destructors.lyr](destructors.lyr) decides this. The attacks named `destructor_` in
[tests/soundness/ownership](../../tests/soundness/ownership) try to pass it.

## Local functions

The type of a local function introduces parameters as that of a declaration does, and
they belong to the local. The function may read what is around it, so this is how a
handler comes to know a local:

```lyren
let ask : u32 -> u32 / ask

let main : () -> (u32, bool) :=
  | () -> (
    let base := 5;
    let give : (() -> a / (ask, e)) -> a / e :=
      | (ask n k) -> k (n + base)
      | x         -> x;
    let sum := with give (ask 1 + ask 2);
    (sum, with give (ask 1 < sum))
  )
```

- **Own letters.** A letter that nothing around the local has bound is a type or an
  effect parameter of the local. Each use gives it an unknown of its own, as a use of a
  declaration does. A letter of the function around is the parameter of that function,
  so it is one type for all uses.
- **Clauses alone.** The value has to be clauses that stand right there. Whatever runs
  gives one value with one type: a call, one with too few arguments, a cell, a box, a
  block or a name. `let c : cell (option a) := cell none;` would take a number and give
  a box. A new letter in the type of such a local is unsupported `generic`. To assign to
  a local with letters is an ownership error.
- **Inputs alone.** Without a signature the inputs of the clause introduce the letters, as
  in `let run := | (f : u32 -> u32 / e) (n : u32) -> f n;`. Each use of `run` has the
  effects of its own argument. The generator takes such a local with letters for
  effects, and none with a letter for a type.
- **The surroundings.** They hold one type each, so nothing of them may depend on a
  letter of the local. `| x -> cell.set c x` with a cell from outside is a type error,
  or unsupported `generic` where the type of the cell is still open. An effect of a
  function from outside is not one that `e` stands for. A clause has to say it.
- **Regions.** A local may name the region of a loan around it, and takes no loan of
  another region. A region of its own beside a letter of its own is unsupported
  `region`.
- **One use.** `let g := same;` is one use of `same`, so `g` has one type. As an
  argument `same` fits an input that takes one type and a polymorphic one.
- **Once.** A function that ends an owner from outside runs once and has no letters:
  unsupported `generic`. One that keeps something of a local arena is unsupported
  `region`. One that only lends a place from outside stays beside that place.
- Binders in braces, as `let f : {a : type} -> a -> a := ...`, are unsupported `type`
  for a local, and a letter for a constructor, as `g` in `g a`, is unsupported
  `generic`.

[local_types.lyr](local_types.lyr) decides this. The attacks named `local_` in
[tests/soundness/types](../../tests/soundness/types) try to pass it.

## Polymorphic inputs

An input may be a function that works for every type, so the body can use it at
several. Its type has binders in parentheses, or a name that stands for it:

```lyren
let poly := {a : type} -> a -> a

let use : poly -> (u32, bool) :=
  | f -> (f (u32 7), f true)

let main :=
  | () -> use (| x -> x)
```

- **The type.** Binders in braces before a function type make a polymorphic one.
  It is the type of an input, also in a product of inputs, as
  `(({a : type} -> a -> a) -> b) -> b` nests them, or of an alias such as
  `poly`. As any other type, such as a result, a part of an `option` or the type
  of a declaration, it is unsupported `type`, or `generic` where an alias names
  it. The function type has to name each parameter, since a use could not tell
  it otherwise. It may name letters of the signature around it too, as `b` in
  `({a : type} -> a -> b) -> b`, and those are one type for all uses.
- **A use** of the input gives each parameter an unknown of its own, as a use of
  a declared function does. Two uses are apart, but a local such as `let g := f`
  is one use.
- **An argument** has to work for a type that nothing is known of, as
  [chapter 10](../.x/spec/10-elaboration.md#check-a-known-domain) asks. That is a
  clause value, a declared function with type parameters, or another polymorphic
  input, where the names of the parameters do not count. A function on `u32`
  alone is a type error. So is one that lets the unknown type out, into the
  result of the call, the payload of a failure or a cell around the argument.
- **An input without a type** takes the one that declared functions state where
  the clause hands them the input itself, as `use` does in
  `| f -> (f true, use f)`. All calls in the clause count, so earlier uses of the
  input meet that type too. Two functions that state different types are a type
  error at the input, whichever comes first. A type that names a parameter of its
  function tells nothing, and neither does a function that a name in the clause
  hides. An input that no function tells is unsupported `binder`, also if a
  function takes it as `u32 -> u32`.
- **Clause values** write no type for such an input, since no name stands for
  it. `| x -> x` takes its argument. An input of a type such as `ref a`, which
  lends, needs a declared function that says so.
- **Constructors.** In the type of an argument `a` stands for every type, so
  `g a` against any type tells the whole of `g`: with
  `use : ({a : type} -> a -> g a) -> g u32` the call `use (| x -> (x, 7))` has the
  result `(u32, u32)`. This is a scoped pattern of
  [chapter 42](../.x/spec/42-inference.md#recovering-omitted-constructors). So a
  `result` maps by its value as well, where its last argument is the cause. A
  constructor that would name another such type is a type error.
- **Open parts.** A part of that type may still be open, as the value in
  `err "gone"`. It may name `a` too, so it is a function of `a` that the rest of
  the argument tells: after `| none -> err "gone"` the arm `| some x -> ok x`
  makes `g a` the type `result a string`. A part that is the same for two
  types does not read `a`. If the whole argument leaves a part open, then the
  last argument of the type is `a`, as for any other constructor, and any
  other part is one type for every `a`.
- **Order.** A clause value such as `| x -> x` does not tell the `f` of an input
  `{a : type} -> f a -> g a`. So a call of a declared function that gives it one
  and then further arguments checks the last of them first, as in
  `both (| x -> x) (some 3, some true)`, and the input of a pipeline comes
  first there too. Where a local stands on both sides the order stays, since
  one of them may move it. The type of that argument only proposes `f`. If the
  rest of the call does not fit it, the call is unsupported `generic`. The type
  expected of the call comes after all arguments.
- **Handed on.** An input that is the argument itself keeps its binders. So with
  a `t` of type `{a : type} -> f a -> g a` the call `use t` tells the
  constructors that `use` leaves open. The same holds for a parameter such as
  `{f : type -> type}` in the type of the input.
- **No loan for a parameter.** The stages after this one learn from the written
  type of an input whether it lends, and a clause value writes none here. So a
  use at a loan or a slice is unsupported `region`. An `option` of a loan is
  fine, since an input of that type takes it.
- **One level.** A type with a polymorphic input lives above the types that
  `{a : type 0}` ranges over. No unknown stands for one: `id use` is
  unsupported `generic`, and never a type error.
- **Representation.** The record of a polymorphic type, kind 57, holds the
  function type and the newest of its parameters. To open one, each parameter
  gets an unknown or, for an argument, a parameter that no signature has, and
  the function type is copied around it. After an argument the checker looks
  through all records and payloads from before it for such a parameter, which
  costs a step for each 1,024 records.
- **Other stages.** The [reference evaluator](../interpret/) reads no type and
  runs such a program as any other. The [generator](../generate/) says that an
  input of such a type is unsupported.
- **Unsupported.** A level or an effect as a parameter, more than 16
  parameters, a name that the signature has already and a named region. So is a
  function that takes a polymorphic input over `type` where one over
  `type 0` is asked for, or the other way round, since this checker compares no
  levels.
