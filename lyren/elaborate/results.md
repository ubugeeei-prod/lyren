# Results in the Lyren checker

What the [checker](README.md) asks of `result t e`, beside the
[other rules](rules.md). [results.lyr](results.lyr) checks it.

`result t e` is the prelude's type of ordinary data that
[chapter 21](../.x/spec/21-resources.md#typed-failure-composition) gives
the alternatives `ok`, which carries a `t`, and `err`, which carries an
`e`. The type takes both arguments. `result` of one is unsupported, and
alone it is an unbound name, as `option` is. `ok 7` leaves `e` to what
surrounds it, so the 7 is an octet under `: result u8 string`, and a value
whose `e` nothing gives is unsupported `generic` as `none` is.

A match takes `ok p` and `err p` with any pattern for the payload. On any
other subject they are type errors, or while a local or a
declaration that is no constructor has the name, unsupported `pattern`. A
lone `ok` or `err` against a result is the constructor without its payload,
which [chapter 2](../.x/spec/02-language.md#constructor-patterns) rejects, as it
does a lone `some` against an option. `ok _` tests for success and `_` takes
every value. Neither word is a keyword, so against any other type a lone `ok`
binds the value like any other name. A sum of the unit
may declare constructors `ok` and `err`, which hide the prelude's.

Coverage splits a result into its two cases. `never` is the standard type
without constructors, so an alternative that would carry one has no value
and needs no arm. `ok v` alone covers a `result u32 never`. An `err _`
there is [empty in isolation](../.x/spec/53-coverage.md#empty-and-indexed-inputs)
and may stand before or after `ok v`. A wildcard after `ok v` is shadowed.

A result copies when both its parts do, as [chapter 21](../.x/spec/21-resources.md#copying)
says, and the second use of one that may hold an owner is an ownership error. As for
a sum, no chapter gives a variance, so two results agree both ways.
[TYP.MATCH](../.x/tests/types/matches/results.lyr) shows each rule.

## Sums without a name

`(a | b)` is the sum of
[chapter 02](../.x/spec/02-language.md) whose alternatives have no name of their own.
`inl` makes and matches the first one and `inr` the second one:

```lyren full
let env.core.(num.(u16, u32), result.(inl, inr))

let pick : (u16 | u32) -> u32 :=
  | (inl _) -> 1
  | (inr n) -> n

let main :=
  | () -> pick (inr 4)
```

For a single input, `| inl x ->` and `| inr y ->` may leave out the parentheses,
as `ok` and `err` may. If the signature takes two inputs, `| inl x ->` binds two
names. Write `| (inl x) y ->` to test the first input and name the second.

All that this page says of the values of a result holds for such a sum: what its
constructors leave open, the patterns and their coverage, a side of type `never`, the
copies and the moves. But the two are different types. `ok` makes no sum, `inl` matches
no result and `x?` of a sum is a type error. The order of the alternatives counts, and
`(u8 | u8)` has two.

No chapter says how three alternatives in a row group. So `(a | b | c)` is unsupported
`type`, and `(a | (b | c))` is not. An alias of such a type is unsupported, as one of a
result is. `inl` and `inr` are no keywords: a declaration or a local takes the name.
[TYP.MATCH](../.x/tests/types/matches/alternatives.lyr) shows each rule.

## Propagation

`x?` checks as `match x with | ok value -> value | err cause -> fail cause`
with the prelude's words, whatever the unit declares. It consumes `x`, has
the type that `ok` carries and requests `fail e`, or nothing when `e` is
`never`. It takes the whole application before it, and each mark of `x??`
removes one layer. A value that is no result, as an option, is a type
error at it, and a loan is unsupported `pattern`, as in that match. The value
keeps the loans of `x`, and an error that keeps a loan of what the failure
drops is an ownership error, as in `fail x`. An `e` that is inhabited despite
holding `never`, such as `option never`, keeps `fail e`; one whose reachability
is undecided here stays unsupported `effects`.
[Chapter 02](../.x/spec/02-language.md#stage-boundaries-and-partial-application)
says which operand a mark in a pipeline takes.
[EFF.FAIL](../.x/tests/effects/failure/postfix.lyr) shows each rule.

## Kept scopes

`with attempt (e)` produces a result. Use `let _ := with attempt (e);`
to discard it explicitly. The effects of a computation name the type
of its failure when they have one: `fail (u8 3)` requests `fail u8`, a function
passes on what its body requests, a call solves an effect variable to it, and a
signature may write it, as `: u32 / fail string`. So `with attempt (risky true)`
is a `result u32 u32` for a `risky` that gives a `u32` or fails with 7, and a
body that cannot fail gives `result t never`. Failures of equal types are one,
as those with `small` and `big 2` of one sum. Each call of a generic function
has a failure type of its own, a recursive call included.

Where a `result t e` is expected, the body checks against `t`, so a body of
`3` gives an octet for `result u8 never`. `e` comes from the body alone,
since [chapter 21](../.x/spec/21-resources.md#typed-failure-composition)
finds the failures before it looks at what surrounds them. The same body is
no `result u32 string`, a type error.

A body may fail with several types. Its result holds a
[sum of them](#several-failures) then. [`attempt e`](#one-failure-of-several) takes them
one at a time, and `let _ :=` drops the result whatever the failures are. A bare
`/ fail` and the failure of a record's initializer leave the type unknown, and so
does a type that is open where a function without a written row ends, as that of
`fail none`. A scope that is kept is then unsupported `effects`. So is one whose
value may hold a loan or a function, or whose payload may hold a function or any loan
but a text, since the result outlives what the body dropped. A record or a declared
sum of plain parts, such as numbers, holds neither. Storage fails with [`oom`](effects.md) and a division with
`zero_divisor`, so `with attempt (box 3)` is a `result (box u32) oom`.

Arms do [not join their types](README.md#not-yet). So where a function or a
future of a known type must stand, as in the second arm of a match, one that
fails with another type is unsupported `effects` even in a scope whose result
is discarded.

A failure of another type than those that a signature writes is an effect
error. A numeral has no type of its own, so `fail 5` under a row
of `fail u8` or an expected `result t u8` raises an octet, see
[open numerals](rules.md). So it does under a row of `fail u8, fail bool`, where the
octet is the only number. Under a row of two integer types it is
unsupported. The literal of `fail "text"` is a `string` if the row or the expected
error has one and no `str`, and a `str` otherwise. Any other type of error than the
expected one is a type error.
[EFF.FAIL](../.x/tests/effects/failure/kept.lyr) shows each rule.

### Text literals

By [chapter 14](../.x/spec/14-data.md#literal-ownership) a literal without a hole is a
`str`, unless a `string` is expected where it is built. What expects one may stand behind
the literal: another arm, the argument after it or the row of its failure. So its type
stays open until it meets a text type, see [open_texts.lyr](open_texts.lyr). It is a
`str` for good

- once a `let` binds it, so a later use as a `string` is a type error,
- once a use copies it, since a `string` does not copy,
- in a function that lacks arguments, which may then be called again,
- at the end of its declaration.

A literal that becomes a `string` adds `alloc, fail oom` to the row of its function, also
if another arm decides that. A literal without text, as `""` or `raw ""`, [adds
nothing](../.x/spec/14-data.md#literal-ownership). Beside an operator, as in
`name = "a"`, it stays a `str`. A literal that a `ref string` input borrows is a
`string`. A literal with a hole is always one. The callers of a function with a bare
`/ fail` or without a signature know if it raises literals alone, so what they lend it
may be dropped, see
[payloads.lyr](payloads.lyr). [MEM.TEXT](../.x/tests/ownership/text/fixed.lyr) and
[EFF.FAIL](../.x/tests/effects/failure/texts.lyr) show these rules. The settling filter
[tells](answers.lyr) the filters behind the checker which literals became a `str`.

### Errors with a text

The error of a kept scope may hold a `str`, alone or in a record or a sum:

```lyren full
let env.core.(
  effect.(attempt, fail),
  num.(u32),
  result.(err, ok),
  text.(str),
)

let check : str -> u32 -> u32 / fail str :=
  | name 0 -> fail name
  | _ n    -> n

let main :=
  | () ->
    let checked := with attempt str
      check "three" 0
    match checked with
      | ok n  -> n
      | err t -> str.len t
```

This gives 5. A failure drops what the frames on its way own, so a text of such an
owner is rejected where it is [raised](effects.md). Any other loan that a failure
carries is one of the result of the scope, as the result of a call keeps those that its
type has room for. So an owner that lent a text to the error may not move while the
result is still used. [caught_loans.lyr](caught_loans.lyr) notes these loans where they
are raised.

Unsupported `effects` is a scope that runs a function or a future from outside itself
by its name, since the name does not tell which loan the failure would carry, and one
with more than 128 such loans.
[EFF.FAIL](../.x/tests/effects/failure/lent.lyr) shows each rule.

## Several failures

`with attempt (body)` around failures of two types gives an error of type `(a | b)`,
and of three types `(a | (b | c))`, as
[chapter 21](../.x/spec/21-resources.md#typed-failure-composition) builds it:

```lyren full
let env.core.(
  array.(array),
  effect.(attempt, fail),
  failure.(bounds, oom),
  mem.(alloc, box),
  num.(u32, u64),
  result.(err, inl, inr, ok),
)

let work : u64 -> u32 / alloc, fail oom, fail bounds :=
  | i -> (
    let xs : array u32 3 := [1, 2, 3];
    let (box n) := box (u32 7);
    xs[i] + n
  )

let main :=
  | () ->
    let worked := with attempt
      work 9
    match worked with
      | ok n        -> n
      | err (inl _) -> 0
      | err (inr _) -> 1
```

The order of the alternatives follows from the types and from nothing else, so another
order of the requests or of the row gives the same type, and a type that is expected
there changes no tag. The types of the prelude come first, in the order of their names,
which is `array`, `bool`, `bounds`, `box`, `fin`, `int`, `invalid_shift`, `oom`, `option`,
`out_of_range`, `result`, `stack_full`, `str`, `string`, `uint`, `vec` and `zero_divisor`. `u8` is `uint 8`,
so `u8`, `u16` and `u32` come in the order of their widths. Declared types follow, in the order of the paths of their modules and then of
their names, so `env.demo.a.zeta` is before `env.demo.b.alpha`. Paths compare name by
name. The last module of a unit has no path and is before the others. An import that
renames a type does not move it. The tree does not hold the path of a module, so the
checker reads it in the [header](../modules/headers.lyr) behind the last declaration.
Tuples are the last.

Two types with one head compare by what they hold, from left to right, and numbers among
that compare as numbers. So `option bool` is before `option u8`, `array u8 2` before
`array u8 10`, and `(bool, u8)` before `(u8, bool)`. A tuple that begins another one is
before it. [Held](../.x/tests/effects/failure/held.lyr) has a case for each of these. A
part that is not known, as in `option a` beside `option u8`, leaves the order open, while
`option a` is before `u8` whatever `a` becomes.

[captures.lyr](captures.lyr) finds this order, and the evaluator and the generator read
it from the [answers](README.md) of the settling filter. The evaluator keeps no types. If
a value may be of two types of the sum, as `none` of two options, its run is unsupported.
These bodies are unsupported
`effects`, since the order or the type is not known:

- Such a sum itself beside another type. Those that read the type of the error would take
  its alternatives for those of the error.
- A function, or a type that holds a loan, a function or a parameter of the declaration
  around the attempt. The error would keep loans whose place in the sum nothing notes.
- `()` or a floating number where it decides the order, and two tuples whose
  labels differ. No chapter gives these a place, see
  [captured_labels](../../tests/soundness/effects/captured_labels.lyr).
- A name with letters beyond ASCII beside another one of its module, since nothing here
  normalizes names, and two modules one of whose paths has a capital or such a letter.
- A parameter of the declaration, a numeral without a type of its own or an effect
  variable, which may stand for one more failure.

## One failure of several

`with (attempt e) (body)` takes the failures whose payload has the type `e` and gives
`result t e`, whether the body can fail so or not. Every other failure leaves this
scope as it leaves a call: it joins the row around the scope, a value that must be
used may not wait there, and what the body moved may be gone where an attempt further
out goes on. Aliases of one type take the same failures and two nominal types never do.

Which failure is taken is decided here and not when the program runs. So a payload
that may still become an `e` makes the scope unsupported `effects`: one of a type that
is not known yet, a text or a loan that differs, or a parameter of the declaration,
which a use of it could replace by `e`. A failure that passes the scope and may hold
storage of an arena is unsupported `region`.

An effect variable in the body may stand for `fail e`, and then the scope is unsupported
`effects`. It may not if some input names the failure beside it:

```lyren full
let env.core.(
  effect.(attempt, fail),
  num.(u8, u32),
  result.(err, ok),
)

let retry : (u32 -> u32 / (fail u8, e)) -> u32 -> u32 / fail u8, e :=
  | f n ->
    let first := with attempt u8
      f n
    match first with
      | ok x  -> x
      | err _ -> f (n + 5)
```

By rule 8 of [chapter 28](../.x/spec/28-computation.md#handlers-by-clauses) a letter
holds none of the entries beside it. So a call of `retry` may not put `fail u8` into
`e`, by another argument or by a letter of its own that could hide one. That is an
effect error at the call, as for the [letters](handlers.md#how-it-works) of a handler
by clauses. A bare `fail` there is unsupported `effects`. This holds for a payload
whose type is the same in every use, so not for `(fail a, e)`.
[EFF.FAIL](../.x/tests/effects/failure/letters.lyr) shows these.

`let _ := with attempt;` and `let _ := with (attempt e);` protect the rest of their
sequence, which is a sequence of its own, as `with unsafe` does. The names bound there
end with it, and what stands before it is not protected.
[EFF.FAIL](../.x/tests/effects/failure/selected.lyr) shows each rule.

## Delayed cleanup

`let _ := with defer e;` runs the rest of its sequence and then `e`, also when the rest
fails. The parse filter writes it as [cleanups.lyr](cleanups.lyr) says:

```text
(let r := with attempt (rest); let w := with attempt (e;); let v := r?; w?; v)
```

So `e` reads and moves what is there after the rest, and a value that must be consumed
has one use on each way out. A failure of `e` drops the value of the rest and leaves in
its place. If the rest has failed already, that failure stays the primary one by
[chapter 29](../.x/spec/29-concurrency.md#recovery), and the one of `e` is dropped. Work
that was delayed earlier still runs in both cases. The rest keeps the type and the row of
effects that are expected of the whole. The effects of `e` are those of the function around
it. The value of `e` is discarded.

`with (defer e) (body)` says the same for a body in parentheses. Any other place of
`defer`, as `let x := with defer e;`, names nothing.

`e` is all that follows `defer`. The parser reads `with defer close f` as a call of
`defer` with two inputs, and the filter makes it `defer (close f)`, so a call needs
no parentheses. [EFF.FAIL.413–418](../.x/tests/effects/failure/deferred_calls.lyr)
check calls, an atom and the control in parentheses.

When the entire rest is a direct unary request that never returns, the
scope ends before its handler clause starts, as [chapter 28](../.x/spec/28-computation.md)
requires. For `stop x` the filter protects `x`, then runs `e`, then sends the
result to `stop`. A failure of `x` runs `e` and propagates without a request.
Nested scopes put the last cleanup first. The filter leaves a call with a
possible earlier local binder alone. The checker verifies that the moved
call really names a non-resuming operation and that `e` cannot fail.
[EFF.FAIL.380 and 389–391](../.x/tests/effects/failure/deferred.lyr) check
the payload, a destructor, a shadowing local and a failure before dispatch.

The rest and `e` may each raise [several failures](#several-failures). The two
generated `?` nodes restore each effect separately. For example, if the rest can
fail with a `bool` or a `u32`, the original payload still reaches the corresponding
`attempt bool` or `attempt u32` after cleanup. A `?` written in the source raises
the entire error, including a sum, as [EFF.FAIL.297](../.x/tests/effects/failure/sums.lyr)
shows.

A protected rest may suspend when the cleanup is pure, logs or fails
with a single `bool`, `u32`, `string`, `box` or nominal error represented
by a `bool`, a `u32` or a flat product of up to 14 of these scalars.
The work itself may yield in a sequence of direct `give_turn ()` calls,
[timer waits](../.x/tests/evaluation/units/timer_cleanup.lyr) with
two number literals (`pass_time seconds nanos`), literal log messages
and a direct failure with a
name, scalar literal or direct nominal construction from a number.
It may also [await an immediate local future](../.x/tests/effects/tasks/cleanup_await.lyr)
whose body follows the same rules, including nested awaits. A wildcard
binding may discard the result. An indirect wait can need another poll
from outside the cancelled frame and remains unsupported here.
An [attempt inside the work](../.x/tests/evaluation/units/cleanup_handlers.lyr)
can handle a failure and continue the cleanup. Its protected body
must obey the same restrictions on suspension. A handler around the
cancelled code instead discards the captured result, as required by
[chapter 29](../.x/spec/29-concurrency.md#closing-and-publication).
The work can [acquire a local owner](../.x/tests/effects/tasks/cleanup_locals.lyr)
through a checked nominal constructor applied to a number. A wildcard
drops the temporary immediately. Named locals live until transfer or
the end of the block, even if a turn interrupts that block.
Its result or error can carry an owner. Cancellation inside the rest
finds no result yet. Cancellation inside the cleanup finds the saved
outcome and must discharge it once the work finishes. A cleanup gets
ordinary turns until cancellation. Then it finishes any remaining
turns immediately, starting at the interrupted call.
After a successful race report, the first failure of mandatory work
replaces the selected success. The remaining work still runs and the
race drops the withheld winner. An earlier failure keeps its payload.
The first error moves to the caller. Each later error stays in its
own frame for destruction. See
[RUN.UNIT.906–920](../.x/tests/evaluation/units/cleanup_failures.lyr),
[921–936](../.x/tests/evaluation/units/cleanup_turns.lyr),
[718–733](../.x/tests/evaluation/units/cleanup_payloads.lyr),
[737–748](../.x/tests/evaluation/units/wide_cleanup.lyr) and
[EFF.TASK.924–938](../.x/tests/effects/tasks/cleanup_errors.lyr).
The [evaluator](../interpret/ownership.md#turns-of-children)
and [generator](../generate/turns.md#children-that-pause) run the work of
each active scope before the winner of a race or a sibling's failure is
visible. Neither an unstarted child nor a child cancelled before registration
has that cleanup. See [RUN.UNIT.331–342 and 367](../.x/tests/evaluation/units/cancellation.lyr),
[803–815](../.x/tests/evaluation/units/deferred_owners.lyr)
and [891–905](../.x/tests/evaluation/units/deferred_turns.lyr).

At each suspension the checker remembers which owners and fields the
innermost cleanup could find missing. A deferred read or move must be valid
there as well as on return and failure. Putting a field back after a pause
is too late for cancellation. The inner cleanup can put it back before the
outer cleanup uses it. Only the work sees these extra paths, so a successful
return can still use a field restored after the pause. See the
[scoped field](../../tests/soundness/ownership/cancel_scoped_field_twin.lyr)
and [nested cleanup](../../tests/soundness/ownership/cancel_field_refill_twin.lyr).

There is a simpler case for closing a descriptor. A direct `drop_peer n`,
`close_file n` or `watch_signals n` on an immutable local `u32` needs only a copy of the
number. The checker resolves the operation, checks the call and charges
its effect to the enclosing row. The rest keeps its entire row, even when
only a callback knows which failures it can raise. The host closes
synchronously. Its `result` is discarded. A [handler](handlers.md) can
answer the request. Its clause must resume, and a clause that pauses
is still unsupported in native code. The
[native unwind stack](../generate/turns.md#children-that-pause) runs the
close without converting the outcome to a `result`. See
[EFF.HOST.075–078](../.x/tests/effects/host/cleanup.lyr).

Other work, including a call through a local of the same name or one with
a computed argument, still uses the two attempts. For such work the
checker reports unsupported `effects` in these cases, see
[kept_work.lyr](kept_work.lyr):

| What | Why |
| --- | --- |
| An unknown failure type or a single anonymous sum payload | Cleanup cannot distinguish it from the sum that `attempt` builds |
| An `e` that may suspend outside the sequence above | The parent can only drive turns and timer requests during cancellation |
| Other cleanup errors or effects when the rest may suspend | A race reserves 14 payload words for the first failure |
| A non-resuming request outside the direct case above | It passes every `attempt` |
| A fallible `e` before such a request | Its failure would replace the pending request |
| A rest or an `e` with the effects of a callback | They may be any of these |

The [destructor of a local](declarations.md#destructors) uses the same scopes.
[EFF.FAIL](../.x/tests/effects/failure/deferred.lyr) shows the rules of `defer`.
[RUN.PROG](../.x/tests/evaluation/programs/endings.lyr) checks their order together.
[RUN.PROG.395–397](../.x/tests/evaluation/programs/owned_inputs.lyr) check typed
failures on both sides of an ownership transfer.
