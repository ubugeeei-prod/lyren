# Ownership at run time

How the [reference evaluator](README.md) moves, lends and drops values.

Only a value of a `new` type, a [box](storage.md), a record with a field that owns
something, or an option that holds one of these, is a resource and moves. Every other
value is shared by all of its uses, so a record of numbers copies and is never
destroyed. Whether a record copies shows in what it holds here and in its type in the
checker, which so refuses more programs than a run does.
Each call has a frame of bindings. An owner drops what it still holds when its
frame ends, in reverse order of acquisition, and a view never does.

- An argument for a `ref` or `mut` input is lent: a place, in
  parentheses too, stays with its owner and the callee's binding is a
  view. Any other argument moves, and the callee owns it. A temporary
  lent to such an input belongs to the callee's frame, which drops it as
  the call ends, while the input only lends it. An implicit input such as
  `{e : effect}` takes no argument and one in braces, as `{f := option}`, gives
  none, since effects and types are not values.
- A type letter may stand for a loan. In `apply size h`, for `apply` of type
  `(a -> b) -> a -> b` and a `size` that takes a `ref`, the checker solves `a`
  from `size` and lends `h`. The evaluator reads that off the arguments before
  `h`: a function that lends where its type names the letter, or a loan for an
  input that the letter types itself. A partial application keeps it for its
  next 32 inputs. A name that braces bind works as a letter does. A call that
  writes a loan in braces, as `{a := ref t}`, or a function that may give one,
  as `{f := (| t -> t)}`, is unsupported 2, since no argument shows it.
- A view lends what its owner holds only while that lives. Using a view
  whose resource was dropped, as when a clause value or a partial
  application keeps the view longer than the owner, ends the run as
  invalid 5. The resource may be in an option or a cell that the view
  lends.
- A `mut` input holds what it lends alone once its call starts. A call
  whose other input holds the same resource, lent or owned, as
  `append stream stream` for a `mut` and a `ref` input, never starts:
  invalid 6 at the call. Nor does one whose resource a call around it
  has been lent and not started yet, as `refill` in
  `reserve stream (refill stream)`, since that loan lasts as long as
  `reserve`. A reader inside an argument's own call has ended by then,
  and a copied `u32` holds no resource. Nor does a call whose other
  input is a clause value or a future that keeps the resource through a
  capture its body names, as `reserve h (| () -> peek h)`: the call could
  read it while the `mut` input holds it. Every named binding of the
  maker is captured, so a body that never names `h` keeps no reader of
  it, and one that binds an `h` itself, as in `(| () -> (let h := u32 4; h))`,
  is unsupported 5 there. Nor does a call while a future of the caller that
  has not run, alone or inside an option, a sum, a product or a scope, keeps
  such a reader, as `bump h` in
  `match future (size h) with | pending -> (bump h; pending.await)`, since a
  suspended computation keeps its loans until it completes or is cleaned up.
  After `pending.await` the same `bump h` runs. Until its call starts, or
  becomes a partial application, an argument lent from a place is pending, and
  then a view.
- Nor may a place move while a loan of it is pending, as `close stream`
  in `measure stream (close stream)`: the move itself is invalid 6, the
  first event that breaks the rule, even when no call reads the stream
  later, so such a run no longer completes. A clause value or a future
  made there that consumes the place moves it too, where it is made.
  Nor may it move while a future of the frame that has not run keeps a
  reader of it, as `close h` in `match future (size h) with | pending
  -> (close h; pending.await)`: invalid 6 at that `h`, where the run
  used to go on until the awaited future read the dropped handle.
- A top-level value that holds a resource has no owner. It is made at its first
  use, every use lends it, and nothing drops it. The checker rejects a use that
  would move it, which is invalid 1, and one for a `mut` input, which is
  invalid 6.
- A consuming use of a view, as a result or a match subject, gives a
  loan: a value that lends the view's value and drops nothing. An
  argument or a subject binds a loan as a view, so a function can return
  its `ref` input and the loan is lent on. Passing a loan whose resource
  was dropped, as a loan of a temporary its callee dropped, is invalid 5.
  A field that holds a resource gives a loan in the same way, as `p.file` for a
  result `ref handle`. One that [moves](../elaborate/rules.md) out of a local leaves the
  record, which drops the other fields when it ends. A write fills the field again and
  drops nothing then. In a unit that names `ptr.from_mut` such a write is unsupported 1.
  No other value keeps a loan: a field, an option, a cell's contents, a
  representation or `main`'s value that would is unsupported 3.
- A clause value runs in a frame of its own, like a declared function,
  and its drops count for the declaration that calls it.
- `future e` keeps `e` unevaluated. `.await` runs it in a frame of its
  own and gives its value. An owner that the future took and its run did
  not use, as `h` in `future (false ∧ close h)`, drops as the run ends.
- `join` and `race` keep the futures of a product. `.await` runs these
  children in input order, each one to its end or to its
  [turn](#turns-of-children). `join` holds each result until all children have
  one. The first failure ends the scope, which then drops the results that it
  holds and what the other children keep. The first child of a `race` that
  reports, with its value or its failure, ends the scope, so where none pauses
  only the first one starts. It drops both in input order, as [chapter 29](../.x/spec/29-concurrency.md#closing-and-publication)
  orders the reports of independent children. A scope that nothing awaits
  drops its children as a product does, the last one first.
- `fork f` in `with scope (e)` makes a task that waits, and `e` goes on.
  `with (scope n) (e)` evaluates `n` and then does the same with one worker, in tests too. The
  await of a task that waits runs all waiting tasks of its scope, in the order
  of their forks, and then gives the result of that one. When `e` has given its
  value and its locals are gone, the scope runs the tasks that are left. The
  owner of a task owns its result, so dropping it before the task ran does not
  stop the task, whose result then drops at once. The provider that serves the
  scope serves its tasks. A failure of `e` or of a task ends the scope: the tasks
  that still wait never start, and the scope drops what they captured in the
  order of the forks. No attempt inside a scope that the failure of its task ends
  catches that failure. An inner scope that it ends as well drops what waits
  there first. See [turns](#turns-of-tasks) for a task that pauses.
- A clause value or a future captures the places it may use where it is
  made, as [functions](../.x/spec/28-computation.md#functions) retain
  places. See [captures](README.md#captures).
- A cell moves like a resource and dropping it drops its contents.
  `cell.set` lends the cell, replaces the contents in place, so every
  loan sees the write, and drops the old contents in the running call. A
  cell made for the write alone is dropped after it.
- A loan of an array is a record that is marked as one and shares the rows of
  the array, see [array_loans.lyr](array_loans.lyr). No use copies it, so a write shows
  in the array wherever the loan has been: under another name, in an arm, a tuple or an
  option, behind a letter or in the result of a call. A write through any other array
  that is no place of its own is `unsupported`, as after `put (some ys)` for a place
  `ys`: nothing tells the evaluator that the option lends it.
- An atomic cell moves in the same way. The evaluator runs one thread, so each
  operation of [chapter 22](../.x/spec/22-memory.md) acts at once and the next one
  sees it, whatever their orders. A run shows sequential results only.
- A value of a declared sum is no resource of its own. It owns its
  payload, so it moves when the payload holds a resource. A match takes
  the bound payloads out of its subject and drops the others.
- A value of a result, `ok v` or `err x`, owns its payload as a value of a
  declared sum does, moves, drops and counts levels like one, and prints as
  its constructor applies, as in `value err 7`. A type written as
  `result u8 u32` gives the numbers in either payload their width.
- A product owns its components, which run once each from left to right.
  When a later one fails, those made before it drop. Dropping the
  product drops them from the last to the first. A pattern `(x, _)`
  takes the parts that it names out of the product and its owner keeps
  the rest, in an arm and as an input. So `| (x, _) z -> 3` drops `z`,
  then `x` and then the part that has no name, as
  [RUN.UNIT.053](../.x/tests/evaluation/units/products.lyr) runs.
- A value of more than 64 levels is `limit 7`. A constructor with a
  payload, a product, a record, an array and a box are a level each, and so
  is a clause value, a future or a partial application that owns something.
  What a cell, an option or a nominal value holds adds its own levels only.
  Dropping or matching a value takes native frames for each level, so once
  one of n levels exists, the run nests n / 2 levels less, rounded up.
  `cons (n, box rest)` takes two levels, so 31 such boxes fit. See
  [limits](README.md#limits-and-cost) for how a recursive function builds that many.
- A match evaluates its subject once and a hidden binding owns it, or
  views it when the subject is a loan. An arm's binder is a view of what
  its pattern matches, the payload under `some`, also nested, or the
  whole subject for a lone name. A record pattern, as `(width := w)`,
  matches when the pattern behind each label matches its field, binds views of
  what the names there match and leaves the record to the hidden owner. A pattern
  `t p` of a nominal type matches `p` with the representation in the same way. A numeral pattern matches the number it names and binds nothing:
  the signs and all words of the two are compared, since an `i128` -1 and
  18446744073709551615 share their first two words. A numeral that the
  evaluator does not read as a value either, as `1e2`, is unsupported 1
  once an arm with it is tried. Once the arm is taken, a binder of a field
  that holds a resource takes it out of the record, as chapter 26 moves `h`
  alone out of `s`: the arm drops it, or what it was given to does, and the
  hidden owner drops the rest after the arm, so `(h := x, n := m) -> close x + m`
  destroys the handle in `close` and then the record, as TYP.MATCH.025
  runs. A guard that fails first moves nothing.
- In a unit that writes a place, a name with a type `mut t` in a pattern is a loan of
  its part, see [lent_patterns.lyr](lent_patterns.lyr). Each record on the way to it is
  copied first, so a copy that the unit made of the whole before does not change. A unit
  that also names pointers is unsupported there.
- A guard runs once and its entry is recorded. When it fails, the arm's
  views are discarded and nothing is destroyed. The next arm sees the
  original owner intact.
- When the guard holds, or the arm has none, the view becomes the owner
  and the hidden owner gives up what the view holds, unless the subject
  is a loan, whose binder stays a view. Then the body runs. Whatever no
  arm took is dropped when the match ends.
- After `main` returns, its value is dropped and every resource must have
  been dropped exactly once.

The checker rejects a move under a pending loan, and the evaluator, run
anyway as suite 48 does, stops at the same place:

```text
$ printf I | cat - tests/compiler/destruction/cases/idle_reserve.lyr | parse > idle_reserve.image
$ printf C | cat - idle_reserve.image | elaborate > idle_reserve.checked
$ printf C | cat - idle_reserve.checked idle_reserve.image | settle
rejected ownership@324
$ printf D | cat - idle_reserve.image | interpret | observe
invalid 6@324
```

In `reserve h (close h)`, `close` takes `h` while `reserve`'s exclusive
loan of it is pending, and `reserve` never reads `h` afterwards, so
before moves asked for pending loans this run completed with `value 8`.

## Turns of tasks

A task that calls [`give_turn`](../elaborate/host.md) pauses. It waits behind the tasks
that wait already and goes on where it was, so two tasks can alternate, as
[RUN.UNIT.169](../.x/tests/evaluation/units/turns.lyr) shows:

- An await in the body of the scope runs the waiting tasks in turn until the awaited
  one is done. Tasks that come next and have not begun still begin, and the first one
  that paused ends the run of the queue.
- When the body itself calls `give_turn`, each task that waits then has one turn. The end
  of the body runs them until none is left.
- A failure drops what the waiting tasks hold in the order of their forks. One that
  paused drops its bindings as a failure at its pause would, the innermost first.
- Without a scope `give_turn` does nothing.

A native program has the same order, see [turns](../generate/turns.md). The
evaluator walks the tree, so a pause has to leave the native frames of the walk and
make them again. [pauses.lyr](pauses.lyr) does so for the levels that can keep what they
hold: a body, a sequence, the initializer of a local, the subject and an arm of a match,
a call and the await of a future. A turn is `unsupported` elsewhere:

- in an operand, an argument, a guard and under a handler,
- in a scope inside a task or a child, where others that no queue has would have to run
  too,
- beside a task in a `race`, or in a `join` that has other children too,
- while a binding of the task or the child holds an arena.

### Times

[`pass_time`](../elaborate/host.md) pauses a task until a deadline, and elsewhere is
`unsupported` where `give_turn` is. The clock is a number. It stands still while a task
can go on, and once every task waits it moves to the next deadline, as
[RUN.UNIT.236](../.x/tests/evaluation/units/times.lyr) shows. So a run waits for no time,
and its order is the same each time. [loops.lyr](loops.lyr) keeps the requests. Tasks
that give their turns without an end keep the clock where it is.

A `run_command`, `take_file` or `take_text` with `async` in its row takes the answer of the recorded run and then
pauses as `pass_time 0 0` does, see [EFF.HOST.051](../.x/tests/effects/host/waits.lyr).

### Turns of children

The children of a `join` or a `race` run in rounds, see [joins.lyr](joins.lyr). In each
round every child without a result runs in input order until it is done or pauses, as
[RUN.UNIT.217](../.x/tests/evaluation/units/turns.lyr) shows. The first one that
decides the scope ends the round, and no later child runs in it.

A round is one turn of whoever awaits the scope. In a task the task pauses after it. In
the body of a scope the waiting tasks then have one turn each, as after `give_turn`. A
child that is a `join` or a `race` itself has one of its own rounds as its turn. A
`join` of tasks alone awaits them one after another.
