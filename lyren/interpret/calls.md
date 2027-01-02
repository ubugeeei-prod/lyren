# Calls at run time

A call evaluates its callee, then its arguments once, left to right, in
the caller's scope, then runs the clause in a frame of its own. As
[functions](../.x/spec/28-computation.md#functions) describe:

- The input of a pipeline `x |> f a` runs before `f` and `a` and waits as
  a temporary owner of the caller's frame until the call takes it as its
  last argument, so it drops once if the stage fails first. A place runs
  nothing, so the call lends or takes it in its turn. But if the stage may write
  the place, as in `i |> f (up i)`, a copy of it waits for an input that takes a
  value. The index of an element, as in `xs[i] |> f`, runs before the stage and once,
  so the element waits as a loan, or as a copy of everything in it if the stage may
  write it. A place with a resource needs no copy, as the checker lets no stage use it
  before the call takes it.
- A call takes the owners that its callee captured, also where a local holds
  the callee, as in `let f := | () -> drop h; f ()`. The call drops its
  remaining arguments first, then its remaining captures. This also holds
  when an argument fails before the body runs. A pause keeps the captures
  until the call finishes or is cancelled. See the cases of a
  [clause](../.x/tests/ownership/owners/temporary_calls.lyr) called where it is
  made and of a [named function](../.x/tests/ownership/owners/called_rests.lyr).
- Too few arguments make a partial application. The call does not start,
  and the partial application keeps the function or clause value and the
  values supplied so far. A later call binds those first, then its own
  arguments, so `twice (first (note "once" 7))` logs `once` a single time.
  It shares the values it keeps, except a resource or a future that an
  owner or a lent temporary supplied: the partial application owns that
  one, as the frame of the call that has not started would, moves like a
  resource and drops it when it is dropped. The call that binds it takes
  it, once, so a second call finds it moved, invalid 1, which the checker
  [refuses](../elaborate/calls.md#the-number-of-a-function). A place lent to
  a `ref` or `mut` input stays a view, and every later call binds it as
  one. A view of a future, and a callee that owns its captures, stay
  unsupported 5.
- A mutable local can hold a shared loan of an owner. When a call returns
  a mutable loan of that local, or a partial application borrows it,
  [the first loan or supplied argument](view_writes.lyr) identifies the
  local. Reborrows share its identity. Copying just the shared loan into
  a new local leaves the two independent. A call
  checks both ends of the link and reads the current contents. This lets
  two locals refer to the same owner and change independently. A pause
  saves the key with the local and restores its binding number on resume.
  See [separate locals](../../tests/soundness/ownership/place_partial_views.lyr)
  and [a returned loan across a pause](../../tests/soundness/ownership/place_returned_turn.lyr).
- Arguments left over apply to the call's value, as application
  associates left. `make (note "a" 5) (note "b" 9)` runs `make`'s body
  before it evaluates the second argument, and logs `a,made,b`.
- A callee of several clauses takes one input, and its clauses form a group for each
  head of that input's type, an overload set when there are several heads. The checker
  chose the group by the type of the argument, and its [answers](../elaborate/requests.md)
  give each name of a declared set, and of a type with clauses, the first clause of that
  group. The function that such a name gives [keeps the clause](chosen.lyr), so it runs
  also where the set is passed on, as `kind` in `use kind` for an input
  `str -> u32`. The clause tells how the argument goes in, too: one group may take a
  `u32` and another one a `ref string`.
- A set that a local holds has no such row, and neither has anything in a unit that comes
  without the answers. There the argument runs first, and its value selects the group
  whose input may take it, by a class that every type of one head shares: unit, a
  Boolean, a number of any integer type or a `fin`, text, an option, a function, a cell,
  or a nominal value of one declaration, read through aliases and through `ref` and
  `mut`. A number that a constructor such as `u8 n` made, an addition, a call or a value
  with a written type gave, or an input with a written type took, carries its scalar, see
  [Addition](operators.md#addition), and takes only an input of that scalar.
  A value that two heads may take, as a text for `str` and `string` or a numeral typed
  by its context for `u8` and `u32`, selects none, and the call is unsupported 2 rather
  than guessed. So is a set whose clauses do not all lend, or all take, their argument.
  The [inference replay](../../tests/compiler/inference/) pins this choice with case
  dispatch, where the first clause would give another candidate's value.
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
or a future that it owns, an arena, or a place that a pointer reads. A plain `mut`
local in a unit without raw pointers may still end once a captureless tail call has
evaluated purely plain arguments. The frame also stays for an immediate call that
owns captures. The call then runs in a frame of its own, one level deeper.

## Counting down in one frame

Reusing the frame still leaves a step for every expression and a fresh
value for every subtraction. Every 1,024 transfers, the evaluator looks
for complete rounds it can run together. It checks each node of the cycle
for the bindings and numbers found by ordinary evaluation. Each clause
must take one `u32` counter, or a `u32` counter and a `u32` accumulator
updated only by pure affine `u32` additions, and match the counter against
zero, then call a declaration with that counter minus a positive `u32`
literal in the unguarded fallback arm.

If a round takes `k` calls and subtracts `s` in total, an input `n` permits
`n / s` whole rounds. Every proper prefix subtracts less than `s`, so no
skipped test sees zero and no subtraction wraps. Charge one step for each
call and give the same clause a new value, `n % s`, plus the closed-form
accumulator modulo $2^{32}$ when present. The rest runs normally,
including the zero arm, any effects it performs and the enclosing handlers.
[RUN.EVAL.062 and 071–081](../.x/tests/evaluation/terms/calls.lyr) and
[RUN.PTR.017–018](../.x/tests/evaluation/units/pointers.lyr) and
[RUN.PTR.038–041](../.x/tests/evaluation/units/pointer_tails.lyr) cover
the result, cleanup and cases that must keep evaluating each turn.

## Waiting for an integer

In `1 + count (n - 1)`, the addition still needs the result of `count`.
The first time through, the evaluator keeps the frame. If it reaches the
same operation again while the first one is waiting, and the operation
ends the body, [operators.lyr](operators.lyr) can give the frame to the
right operand. The call must name a declaration whose signature gives
the same integer scalar of at most 64 bits, without an effect row.
The usual checks for leftover arguments and owners still apply.

Each waiting operation keeps its node and the left value in one arena record.
[frames.lyr](frames.lyr) applies them from the innermost out, so subtraction
keeps its order and each result wraps at its own width. Steps and values
still bound the run. [RUN.PROG.006, 737 and 738](../.x/tests/evaluation/programs/numbers.lyr)
cover a thousand additions, locals in a match and mutual recursion.
Calls with `/ diverge` keep the [ordinary depth bound](../../tests/compiler/execution/cases/depth_sum_over.lyr).
