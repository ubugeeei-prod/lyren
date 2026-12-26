# Effects in the checker

What the [checker](README.md) asks of effect rows, handlers and failures.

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
  expected. `io`, `fs.read` and `fs.write` are three effects, and none covers another.
  A row holds any number of variables, regions and failure types, each an entry
  of its own: `/ e, f` needs both, `/ state r, state s` allows writes to the two
  regions, and `/ fail u8, fail u16` fails with either type. An alias names the
  same type, so `/ fail u16, fail small` with `let small := u16` has one entry.
  [Brackets](../.x/spec/28-computation.md#rows) group a row, as in `/ (log, e)`, and
  `let web : effect := (io, fail u16)` names one, for `/ web, e`. A letter in such a
  declaration is unsupported `effects`. A longer name that nothing declares is a
  scope error, and one that names another kind of declaration is unsupported.
  A bare `fail` stands for a failure of any type and `state` for any region, and
  both cover the entries that name one. Where a signature lists the failures, one
  of another type is an effect error.
  [EFF.ROW](../.x/tests/effects/rows/several.lyr) and
  [EFF.FAIL](../.x/tests/effects/failure/several.lyr) show rows of several entries,
  and [named rows](../.x/tests/effects/rows/named.lyr) the brackets and the names.
- **Failures of the language.** The five names of
  [chapter 30](../.x/spec/30-execution.md#operation-preconditions) are types that
  copy: `oom`, `zero_divisor`, `bounds`, `invalid_shift` and `out_of_range`.
  `box x`, `box.init` and the constructors of a recursive sum request `alloc, fail
  oom`, a division whose divisor may be zero requests `fail zero_divisor` and the
  index of a vector `fail bounds`. The name is the constructor of the one value, too:
  `oom ()`, by [chapter 30](../.x/spec/30-execution.md#prelude-failure-values). So
  `fail (oom ())` requests `fail oom`, as an operation does. A written row that leaves
  such a failure out is an effect error at the payload of `fail`, as at the index of
  `xs[i]`, and not at the signature. `fail oom` would raise the constructor, which is
  unsupported `effects`, and so is `oom ()` in a pattern as `pattern`.
  [EFF.FAIL](../.x/tests/effects/failure/named.lyr) and
  [EFF.JOIN](../.x/tests/effects/joins/values.lyr) show them.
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
  whose wider type would be the better. A row with several open variables
  takes the effects that the arguments before it gave to them, as `f` in
  `run : (a -> a / e) -> (a -> a / d) -> (f : a -> a / (e, d)) -> ...` does
  after two functions that log and fail. With any other effect it is unsupported,
  since no rule says which variable takes the rest. So is a failure that meets a
  payload of another type through a variable. A local whose effects a call left
  open gives each use effects of its own. A cell and a local that is lent
  exclusively are one place for all uses, and
  [chapter 9](../.x/spec/09-types.md#inference-contract)
  never generalizes what can be written. So such a use is unsupported until the
  local states its type, as `let held : cell (u32 -> u32 / log) := cell (make 1)`
  does.
- **Alternatives.** The arms of a match and the elements of an array share the shape of
  the first one, unless a type is written. The rows of its functions grow with every
  later one, as [latent effect joins](../.x/spec/28-computation.md#joining-latent-effects)
  ask, so `[calm, loud]` and `[loud, calm]` both hold functions that may log. That
  reaches the result of an arrow, a product, an array and an option, see
  [joins.lyr](joins.lyr). The inputs of such functions have to be the same, so a
  function that takes `u8 -> u8` and one that takes `u8 -> u8 / log` are a type error in
  either order. Where a written row leaves out an effect of an arm or an element, that
  is an effect error there. An argument that has too many effects stays a type error.
  The first alternative still fixes every other type around a function, as a box, a
  cell, a future in an array, `result` and a sum. A local whose type is open, as after
  `let n := none`, takes the effects of the alternatives before it, so in
  `[some loud, n]` calling what `n` holds logs. See
  [EFF.JOIN](../.x/tests/effects/joins/parts.lyr).
- **Handlers.** `with h (e)` evaluates the handler `h` once, then checks
  `e` as a computation of its own, as
  [handler values](../.x/spec/28-computation.md#handler-values) asks.
  The prelude's `attempt` handles every failure of what it protects, so
  `fail` leaves the effects of `e` and every other effect joins the
  enclosing computation: under a pure signature or in a guard,
  `(with attempt (risky stop); 2)` is accepted where `(risky stop; 2)`
  is an effect error, while a `log` inside the scope still reaches the
  signature. A function takes `e` as its last input, see
  [handlers of a program](handlers.md). A known value that is no handler, as `u32 3` in
  `with (u32 3) (e)`, is a type error at it. An `alloc p` scope has the
  type and effects of `e`, see storage. An `attempt` scope gives
  `result t e`. A sequence discards that of any element but the last, and
  of the last before a trailing semicolon. [Results](results.md#kept-scopes)
  says when a scope anywhere else is supported. `attempt e` handles the failures
  of [one type](results.md#one-failure-of-several). A body whose effects
  hold an effect variable is unsupported too, since the variable may
  stand for failures that the result would tell apart. `attempt u8` may protect
  a body whose variables stand
  [beside `fail u8`](results.md#one-failure-of-several). A place moved
  inside the scope counts as moved after it, as
  [EFF.FAIL](../.x/tests/effects/failure/discards.lyr) and
  [EFF.HANDLE](../.x/tests/effects/handlers/values.lyr) show.
- **Failure payloads.** `fail x` raises `x` past every frame up to its
  handler, and each of them drops what it owns as the failure leaves. So
  the payload may keep no loan of it, as the boundaries of
  [typed failure composition](../.x/spec/21-resources.md#typed-failure-composition)
  ask. Without an attempt scope that is every owned binding in scope.
  Inside one it is what was bound since the scope began: an arm's
  payload, or the input of a clause value. What was bound before stays in
  place, so `(with attempt (fail (same h)); 2)` is accepted. A payload of
  any type counts, also a record, a text, a function or a future, and it
  keeps what [any value](loans.md) of its calls keeps. So `fail (same h)`,
  for an owned input `h` and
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
  never: a scope that keeps its result refuses a value that holds a
  function, and one that went [into a cell](loans.md#what-a-call-stores) does not
  come back out of it.

  A number read from a field carries no loan of the record, but a loan of
  the field does. A payload that borrows a temporary owner, as in
  `fail (same (make ()))`, is `unsupported region`. So is one that may borrow
  what the failure drops, if [its type or its part](loans.md#open-parts) does
  not tell, as in `fail (make h)` with `make : ref handle -> u32 -> u32`. `x?`
  raises the error of `x` by the same rules.

  A payload that borrows a number that was only computed, as
  `fail (same_count (size r))` or `fail (same_count 1)` does, is an ownership
  error, since the failure drops that temporary. A local that keeps such a
  loan keeps the temporary in place, so a scope opened after it may handle the
  failure. A top-level value and a text literal are no temporaries. The loan of
  a loan input passes, as in `let stop := | (h : ref handle) : u32 -> fail h`,
  since a caller holds its place.

- **Payloads of callees.** That caller is asked in turn. A call may raise what
  came in with its arguments, as far as a
  [result](loans.md#what-keeps-a-loan) of the type of the payload would hold it.
  So `| (h : handle) : u32 -> stop h` is an ownership error at the call, and
  `first g (same h)` is accepted for `first : ref {r} handle -> ref handle ->
  u32 / fail (ref {r} handle)`. A returned function or future keeps the loans
  that its declared failure payload can carry, a direct `fork (future e)` inside
  an `attempt` checks `e` against the scope's outer handler, and a checked bare
  `fail` declaration checks what its body raised. Other retained loans without a
  payload type stay `unsupported region`.

  An effect variable stands for no such payload. In `apply : (ref handle -> u32 / e) ->
  ref handle -> u32 / e` the loan of the inner input ends with the call that `apply`
  makes, and `e` belongs to the caller of `apply`. So `apply stop` is an ownership
  error when a concrete loan escapes through `e`, and `unsupported region` for
  opaque function or future loans, see `raises_own` in
  [function_regions.lyr](function_regions.lyr). The same holds for the parameter of an
  [entry](handlers.md#entries-with-parameters) and for a payload that is or holds a
  function. A bare `fail` there is unsupported if some `fail x` or `x?` of the unit may
  raise a loan to a caller. Nor does a type letter in a payload that the row names
  itself take such a loan, as `x` in `owns : (ref handle -> u32 / fail x) -> handle ->
  u32 / fail x`. A payload whose loan has a region of the signature around the call
  passes.

  [Ownership](../.x/tests/effects/failure/ownership.lyr),
  [discards](../.x/tests/effects/failure/discards.lyr),
  [payloads](../.x/tests/effects/failure/payloads.lyr),
  [captures](../.x/tests/effects/failure/captures.lyr),
  [callees](../.x/tests/effects/failure/raised.lyr) and
  [boundaries](../.x/tests/effects/failure/boundaries.lyr) of EFF.FAIL hold
  these cases.

## Checks

An index, a divisor, the count of a shift and a conversion to a narrower type are safe
if a proof shows it. Without a proof either way
[chapter 30](../.x/spec/30-execution.md#operation-preconditions) checks the place when
the program runs, if the row around it names the failure. The row is the one that the
clause or its signature writes:

```lyren
let xs : array u32 4 := [1, 2, 3, 4]

let at : u32 -> u32 / fail bounds :=
  | i -> xs[i]
```

Without `/ fail bounds` that `xs[i]` is an effect error at the index, also where a clause
writes the result alone, as in `| (i : u32) : u32 -> xs[i]`. So is a place without a proof
in a guard or in the value of a declaration, which have no effects, and in the function
with which a [handler](handlers.md) answers a request, which may not fail.

The prover answers only when all types are known, so a row that the body gives cannot
wait for it. Where no row is written, an index, a bound of a range, the count of a shift
or a number to convert gets a check if it is an input or a name of an arm and nothing in scope speaks
of its value: `| (i : u32) -> xs[i]` has `fail bounds` in its row, and
`with attempt (xs[i])` catches it. `| (n : u32) -> u8 n` has `fail out_of_range`. Any
other place there without a proof is unsupported, and so is one beside a value that has
to be used.

`with (attempt bounds) (xs[ys[i]])` has the type `result t bounds` whether or not the
index is proved, by [chapter 21](../.x/spec/21-resources.md#effects-and-handlers). So the body of `attempt e` may fail with `e`, and with
what the row of the clause around it names, and a place there gets its check. The body of
an `attempt` without a type tells nothing, since the failures in it fix the type of the
result.

An index and a [range](slices.md) fail with `bounds`, a divisor with `zero_divisor`, a count with
`invalid_shift` and a conversion with `out_of_range`. RUN.PROG shows the
[checks](../.x/tests/evaluation/programs/checks.lyr) in the evaluator and the program.
