# Results in the next-dialect checker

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
lone `ok` or `err` binds the value like any other name. A sum of the unit
may declare constructors `ok` and `err`, which hide the prelude's.

Coverage splits a result into its two cases. `never` is the standard type
without constructors, so an alternative that would carry one has no value
and needs no arm: `ok v` alone covers a `result u32 never`. An `err _`
there is an arm that nothing reaches, unsupported as on a sum, wherever it
stands among the arms.

A result copies when both its parts do, as [chapter 21](../.x/spec/21-resources.md#copying)
says, and the second use of one that may hold an owner is an ownership error. As for
a sum, no chapter gives a variance, so two results agree both ways.
[TYP.MATCH](../.x/tests/types/matches/results.lyr) shows each rule.

## Sums without a name

`(a | b)` is the sum of
[chapter 02](../.x/spec/02-language.md) whose alternatives have no name of their own.
`inl` makes and matches the first one and `inr` the second one:

```lyren
let pick : (u16 | u32) -> u32 :=
  | (inl _) -> 1
  | (inr n) -> n

let main := | () -> pick (inr 4)
```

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

`with attempt (e)` keeps its result anywhere but where a sequence discards it,
as `let _ := with attempt (e);` does. The effects of a computation name the type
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
unsupported. A text literal is a `str` in `fail "text"` if the row, or `attempt str`
around it, has a `str` and no `string`. Elsewhere it takes `string` at once and is
unsupported under an expected `result t str`, while any other type of error than the
expected one is a type error.
[EFF.FAIL](../.x/tests/effects/failure/kept.lyr) shows each rule.

### Errors with a text

The error of a kept scope may hold a `str`, alone or in a record or a sum:

```lyren
let check : str -> u32 -> u32 / fail str :=
  | name 0 -> fail name
  | _ n    -> n

let main :=
  | () -> match with (attempt str) (check "three" 0) with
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

```lyren
let work : u64 -> u32 / alloc, fail oom, fail bounds :=
  | i -> (
    let xs : array u32 3 := [1, 2, 3];
    let (box n) := box (u32 7);
    xs[i] + n
  )

let main :=
  | () -> match with attempt (work 9) with
    | ok n        -> n
    | err (inl _) -> 0
    | err (inr _) -> 1
```

The order of the alternatives follows from the types and from nothing else, so another
order of the requests or of the row gives the same type, and a type that is expected
there changes no tag. The types of the prelude come in the order of their names, which
is `bool`, `bounds`, `int`, `invalid_shift`, `oom`, `out_of_range`, `string`, `uint` and
`zero_divisor`. `u8` is `uint 8`, so `u8`, `u16` and `u32` come in the order of their
widths. The types that one module declares come in the order of the bytes of their
names.

[captures.lyr](captures.lyr) finds this order, and the evaluator and the generator read
it from the [answers](README.md) of the settling filter. These bodies are unsupported
`effects`, since the order or the type is not known:

- A type of the prelude beside one that the program declares, or two types of different
  modules. The chapter compares fully qualified names, and no chapter spells that of a
  type of the prelude or of one in a module without a header.
- A type that holds others, as a tuple, an option, a declared type with an argument or
  such a sum itself, beside another type.
- A name with letters beyond ASCII beside another one.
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

```lyren
let retry : (u32 -> u32 / (fail u8, e)) -> u32 -> u32 / fail u8, e :=
  | f n -> match with (attempt u8) (f n) with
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
