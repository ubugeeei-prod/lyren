# Kept loans

Three files implement the part of
[borrow checking](../.x/spec/26-destruction.md#borrow-checking) that
follows a loan past the call that took it. [loans.lyr](loans.lyr) keeps the
table of loans, [loan_types.lyr](loan_types.lyr) reads from the type of a
callee which of them its result holds, and [flow.lyr](flow.lyr) joins the
states of names where paths meet. [rules.md](rules.md) states the loans of
one call.

## What keeps a loan

A value may keep a loan past the call that took it, and the name it is
bound to keeps it as long as the name is used. The declared type of the
callee tells which loans the
[result of a call](../.x/spec/26-destruction.md#loans-of-results-callbacks-and-failures)
keeps. The body is never read.

- A type parameter holds what came in as that parameter. For
  `first : a -> b -> a`, `v` in `let v := first (view x) (view y);` keeps the
  loan of `x` and not that of `y`.
- A loan of a named region holds what came in with that region. For
  `left : ref {r} t -> ref t -> ref {r} t`, `left x y` keeps the loan of `x`.
- A loan without a region holds every loan that came in, as `pick x y` does
  for `pick : ref t -> ref t -> ref t`.
- A function among the inputs passes on what it was given, so
  `apply view (view x)` keeps the loan of `x` for `apply : (a -> b) -> a -> b`.
- A result that holds no loan, as a number, keeps none.

A partial application retains the loans it was given, also those that its
calls do not give back. A clause value keeps the loans of the places that
its body lends, a future those until it ends or is dropped, and a name that
a pattern binds those of the subject. Another name for a value keeps the
same loans. A lent field of a record is a loan of the record that owns it,
but a path through a field that holds a shared loan only passes that loan
on. Where an input is a loan of a loan, as in `ref (mut t)`, a name of type
`mut t` lends its own place and not what it lends itself.

## When a loan ends

Moving the owner or lending it exclusively ends a shared loan of it, and
any use of it ends an exclusive one. That use is accepted by itself. Only
if a name that held the loan is used later is it an ownership error, at
the use that ended the loan. So `let v := view x; shut x; size v` is
rejected at `shut x`'s argument, and `let n := size v; shut x; n` is
accepted, as chapter 26 keeps a loan live only while a later use may reach
it. A value that no name holds yet is always used later, so
`after (view x) (shut x)` is rejected, and dropping a pending future uses
its loans.

A value may not leave a clause, an arm or a clause value with a loan of
what is bound there: `keep : t -> ref t` with the body `view h` is an
ownership error at `view h`.

## Paths

The state of a name is a set of facts, each true on some path to the code
being checked: the name moved, it is still there, it lost a loan, or a
future in it lost one that it owes. Paths that meet unite their facts. So a
name may have moved in one arm and lost its loan in another, and a future
that one arm awaits may still wait after the match.

- Only a path that goes on joins the others. An arm that ends in `fail`
  leaves no mark on the code after its match, and nothing after a failure
  adds a verdict about loans.
- The states at each call that may fail inside an attempt scope join those
  at its end, since the failure goes on there. `fail` drops what was bound
  since the scope began, with its pending futures.
- The right operand of `∧` and `∨` runs on one of two paths.
- A pattern `_` leaves its part in the subject. If the part may own a
  pending future, the loans of that future last through the arm.

## Open parts

These uses are `unsupported region`, and never accepted.

- Whether a function that a call gives, or a sum whose type does not show
  it, keeps a loan, once the owner has changed.
- The result of a callback that takes a loan without a region and gives a
  type parameter that may hold it, as `with_handle (handle 1) view` for
  `with_handle : handle -> (ref handle -> b) -> b`. The spec refuses it.
- How long a temporary lent to a call lives, once the call's result is used.
- Giving away a name whose type is not known yet, as `n` in
  `let n := none; let r := view n; let p := n;`, once `r` is used after it.
  That use copies `n` or moves it, as its type will tell.

A name of a type that is not known yet may lose a loan before a use fixes
that type. The type then tells: `counts o` with `o : option u32` uses no
loan, and `reads o` with `o : option (ref t)` is `unsupported region`.

A name keeps the declared type of the function that it holds, also after
some arguments. So with `let q := second (view x);`, `q (view y)` keeps the
loan of `y` and not that of `x`. A function that comes out of a match, a
field or a call has only the type of this use, which may no longer tell two
type parameters apart, so a call of it keeps the loans of each argument
whose type fits its result.

[MEM.BORROW](../.x/tests/ownership/borrows/locals.lyr) shows each case, with
the [values](../.x/tests/ownership/borrows/values.lyr) that keep a loan, the
[paths](../.x/tests/ownership/borrows/paths.lyr) and the
[results](../.x/tests/ownership/borrows/results.lyr) of calls.
