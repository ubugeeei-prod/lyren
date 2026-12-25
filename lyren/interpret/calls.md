# Calls at run time

A call evaluates its callee, then its arguments once, left to right, in
the caller's scope, then runs the clause in a frame of its own. As
[functions](../.x/spec/28-computation.md#functions) describe:

- The input of a pipeline `x |> f a` runs before `f` and `a` and waits as
  a temporary owner of the caller's frame until the call takes it as its
  last argument, so it drops once if the stage fails first. A place runs
  nothing: the call lends or takes it in its turn.
- Too few arguments make a partial application. The call does not start,
  and the partial application keeps the function or clause value and the
  values supplied so far. A later call binds those first, then its own
  arguments, so `twice (first (note "once" 7))` logs `once` a single time.
  It shares the values it keeps, except a resource or a future that an
  owner or a lent temporary supplied: the partial application owns that
  one, as the frame of the call that has not started would, moves like a
  resource and drops it when it is dropped. The call that binds it takes
  it, once, so a second call finds it moved, invalid 1. A place lent to
  a `ref` or `mut` input stays a view, and every later call binds it as
  one. A view of a future, and a callee that owns its captures, stay
  unsupported 5.
- Arguments left over apply to the call's value, as application
  associates left. `make (note "a" 5) (note "b" 9)` runs `make`'s body
  before it evaluates the second argument, and logs `a,made,b`.
- A callee of several clauses takes one input, and its clauses form a
  group for each head of that input's type, an overload set when there
  are several heads. The checker selected the group whose head the
  argument's static type has, which the image does not carry. So the
  argument runs first, as any argument does, and its value selects the
  group whose input may take it, by a class that every type of one head
  shares: unit, a Boolean, a number of any integer type or a `fin`,
  text, an option, a function, a cell, or a nominal value of one declaration, read through
  aliases and through `ref` and `mut`. A number that a constructor such
  as `u8 n` or `i8 n` made, or an addition, carries its scalar, see
  [Addition](operators.md#addition), and takes only an input of that scalar. So does
  a top-level number whose signature writes its scalar, as
  `let big : u32 := 256`, so `widen big`
  runs the `u32` clause of `widen`, the value of a call whose clause
  writes its result scalar, as `| () : u32 -> 256` for
  `widen (size ())`, and a numeral bound to an input that writes its
  scalar, as the 7 of `relay 7` for `| (x : u8) -> describe x`, once the
  clause that binds it is chosen. Where one head alone may take the
  value, it is the checker's choice. A value that two heads may take, as
  a numeral typed by its context, which a `u8` and a `u32` input both
  take, selects none, and the call is unsupported 2 rather than guessed.
  So is a set whose
  clauses do not all lend, or all take, their argument, before it runs,
  since how it runs depends on the clause. The
  [inference replay](../../tests/compiler/inference/) pins the choice
  with case dispatch, where the first clause would give another
  candidate's value.
- The clauses of a group are one function, as
  [clauses](../.x/spec/04-typed-clauses.md) make them, in source order,
  also around another head's clauses. Each names the argument after its
  own binder and runs its guard once, in the callee's frame, and its
  entry is recorded. A failed guard destroys nothing, so the next clause
  finds the argument intact. The first clause whose guard holds, or that
  has none, runs, and a guarded group reports it as a guarded match
  reports its arm, so `pick (handle 1)` with a failing guard runs the
  fallback: `entries 1 body spend drops spend value 7`. A guard takes a
  level of its own.

## Calls in last position

A call in last position ends the body that it stands in: as the body itself, as
the last expression of its parentheses or its sequence, as the body of the arm that
a match selects or as the right side of `∧` or `∨`. Its clause takes over the frame
of that body, see [frames.lyr](frames.lyr). So a loop such as
`| n -> down (n - 1)`, also one through several functions or clause values,
takes no level of evaluation for its turns, and only the limits on steps and values
end it. The value of the loop has the type that each of its clauses writes.

The frame stays until the call ends when something in it lasts as long: a resource
or a future that it owns, an arena, or a place that a pointer reads. The call then
runs in a frame of its own, one level deeper, and so does every call that is not in
last position, as `count` in `1 + count (n - 1)`.
