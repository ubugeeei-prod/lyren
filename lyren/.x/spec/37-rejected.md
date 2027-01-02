# Rejected alternatives and existing solutions

[Design decisions](37-decisions.md) · [Contents](README.md) · [Decision queue](39-open.md)

Use this index before proposing a new spelling. **Superseded** identifies a
change from an earlier draft. **Rejected** applies only to the form the linked
rule excludes. **Covered** identifies an existing way to express the operation.
It leaves other spellings open. Use **Deferred** only when a recorded decision
explains the postponement and when to revisit it.

Entries without a status describe tradeoffs for which the cited sources
record no decision on the proposed syntax.

The linked contracts govern the language. The examples below are fragments.
When revisiting a choice, give a pair of examples that distinguish the proposal
from the current rule and link the decision or open issue.

## ALT001 · Same-name fields

**Superseded.** In the [Japanese draft](../book/language-design.html)
(p. 366, R165), an expected label could turn the bare `x` in
`point (x, y := 4)` into a named field. [R165 today](../tests/types/products/labels.lyr#L136)
rejects that call. Write `point (x := x, y := 4)`.

[Explicit labels](02-language.md#labels-spread-and-assignment) keep a bare
name positional regardless of the expected type. Neither `:x` nor `x :=`
stands for `x := x`. The latter stays incomplete while editing, so the editor
can report a missing value.

## ALT002 · Dedicated conditional keywords

**Rejected.** The [conditional rule](02-language.md#grouping-and-evaluation)
uses a match on a truth value or guarded clauses for branching. The
[book](../book/language-design.html) (p. 26) explicitly rules out dedicated
conditional keywords.

A failed [guard](06-guards.md) lets the next clause try the same input.
That is why it cannot consume the input or mutate external state. A proposed
postfix condition that skips a step and returns unit would have a different
failure path. The rule does not settle that proposal separately.

## ALT003 · Argument placeholders in pipelines

[Operator names](02-language.md#operators-as-functions) use underscores for
declared holes. They provide no general argument placeholder. A
[pipeline](02-language.md#stage-boundaries-and-partial-application) evaluates
`x` first in `x |> f y` and supplies it last. For a binary function,
`x |> flip f y` supplies it first using [flip](../../std/function.lyr).

A proposal for `x |> f _ y` would need to specify where the hole is in scope
and preserve evaluation order. The operator rule alone does not decide whether
to add such a hole only inside pipelines.

**Rejected.** A [named goal](55-laws-and-goals.md#open-goals) such as `?step`
cannot stand for an argument or an unfinished proof. Query the expected type
at the cursor. The postfix `?` retains its ordinary meaning.

## ALT004 · Trailing callbacks

**Covered.** [D20 and D21](37-decisions.md#adopted-directions) distinguish
two callback boundaries. In `each xs with | x -> visit x` the clauses supply
the final argument. In `let x := with f a; body` the rest of the sequence
becomes the callback. Both reuse [clause syntax](02-language.md#control-as-application).

## ALT005 · Inspecting a value in a pipeline

**Covered.** In `x |> tap look`, [tap](43-operations.md#functions) lends
the value to the callback and returns the same value. The
[signature](../../std/function.lyr) preserves the callback's effects.
A callback that needs exclusive access would require a different contract.

## ALT006 · Chaining successful results

**Covered.** In `r |> result.and_then f`, [and_then](43-operations.md#results)
runs `f` on success and preserves the error on failure. This keeps failure
as data. [Postfix propagation](21-resources.md#typed-failure-composition)
instead requests the failure effect. [D18](37-decisions.md#adopted-directions)
records both ways to represent failure.

## ALT007 · Automatic flattening of optional projections

The [book](../book/language-design.html) (§14.21) distinguishes missing input
from a conversion that returned no value. For `f` returning an option,
`option.map f` preserves that distinction as `none` versus `some none`.
[option.and_then](43-operations.md#optional-values) combines both into `none`.
An optional projection that always flattened its result would lose that
distinction. The existing spelling `response.await?.users` already means
[await, propagate, then select](02-language.md#projections-and-pipelines).

## ALT008 · Lazy defaults

The [book](../book/language-design.html) (§5.5) illustrates a lazy argument
with `unwrap_or cached (read_default ())`. The default runs only on absence.
In the [current library](../../std/option.lyr), `or_value` takes an
ordinary value and `or_else` runs a callback on absence but returns an option.
Compare both the evaluation trace and the result type when proposing a shortcut.
[Repeated question marks](21-resources.md#typed-failure-composition) already
propagate nested results in `x??`.

## ALT009 · Smart casts and conditional bindings

A [guard can establish bounds](00-design.md#language) for later indexing.
A [refinement](../../elaborate/refinements.md) records a predicate on a
value. Neither example establishes an implicit change from `option t` to
`t` for an existing name. A pattern such as `some x` binds the payload
explicitly. A proposal to reuse the original name should explain when a
write invalidates the fact and which value remains available if a guard fails.

## ALT010 · Loans of some fields in a type

**Covered.** [View types](https://arxiv.org/abs/2611.20576) let a reference name the
fields that it may touch, so that a method takes the whole record and leaves the other
fields free. Here a function takes the fields themselves, and its signature says so:

```lyren full
let env.core.(
  effect.(state),
  mem.(mut, ref),
  num.(u32),
)

let counters := (
  hits   : u32,
  misses : u32,
  name   : u32,
)

let note : mut u32 -> ref u32 -> () / state :=
  | hits name -> (
    hits := hits + name;
    ()
  )

let main :=
  | () -> (
    let c    := mut (counters (hits := 1, misses := 2, name := 3));
    let kept := ref c.misses;
    note (mut c.hits) (ref c.name);
    c.hits * 10 + kept
  )
```

`main` is `42`, and `note (mut c.misses)` is rejected while `kept` is in use. A second
kind of reference would say the same in the type of the record, and each new field
would raise the question which views have it.

## ALT011 · States of a resource as a feature of their own

**Covered.** [Revocable capabilities](https://doi.org/10.1145/3808323) track whether a
resource is open or closed. An owner with an index in its type does that already, since
the step to the next state moves it:

```lyren full
let env.core.(
  effect.(fail),
  failure.(oom),
  mem.(alloc, box),
  num.(u32),
  universe.(type),
)

let opened := (
  | is_open
)

let closed := (
  | is_closed
)

let file :=
  | (s : type) -> (
    | fd (box u32)
  )

let start : u32 -> file closed / alloc, fail oom :=
  | n -> fd (box n)

let open : file closed -> file opened / alloc, fail oom :=
  | (fd (box n)) -> fd (box (n + 1))

let close : file opened -> u32 :=
  | (fd (box n)) -> n

let main : () -> u32 / alloc, fail oom :=
  | () -> close (open (start 3))
```

`close (start 3)` is rejected for the index, and a second `close` of one file as a use
after a move. A `linear` payload would add that somebody has to close it. The checker
still answers `unsupported generic` for one in a sum with a parameter.
