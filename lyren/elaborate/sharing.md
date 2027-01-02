# Shared owners at a task boundary

The [checker](sharing.lyr) recognizes `rc t`, `arc t`, `mutex t`, `rw_lock t`,
`guard t` and `read_guard t` as types of one argument. Each handle moves, even
when `t` copies. A declaration or import that gives the name another meaning
still wins. See [chapter 21](../.x/spec/21-resources.md#sharing-and-asynchronous-work).

## Strong and weak handles

`rc.new x` and `arc.new x` take ownership of `x` and request one slot from the
current provider. Their row includes `alloc, fail oom`. A failed request
drops the input. The [three count operations](counted_words.lyr) borrow
one handle, change its count state and may fail with `out_of_range`.

| Operation | Input | Result |
| --- | --- | --- |
| `clone` | Strong or weak | A new handle of the same family and strength |
| `downgrade` | Strong | Weak |
| `upgrade` | Weak | `some` with a fresh strong handle, or `none` |

The checker infers the weak type. Both kinds move and carry the storage
region of the same control block. Both obey the family's transfer rule.
The checker refuses an escape from a temporary arena even for a weak
handle. Construction requires a payload free of loans and linear duties.

A function may count a value of its type parameter, as in
`let counted : t -> rc t / alloc, fail oom := | x -> rc.new x`. Then each use of it may
let `t` stand for no type with [a loan](../../tests/soundness/ownership/counted_letter_lends.lyr)
or [a lock](../../tests/soundness/ownership/counted_letter_locks.lyr) in it.

The [evaluator](../interpret/counts.lyr) clears the payload and drops it
when the strong count reaches zero. It releases the slot when both counts
are zero. In [MEM.SHARE.054](../.x/tests/ownership/sharing/counts.lyr),
`close` drops the last strong handle and destroys `token`. The weak handle
outlives that call. Its release in `main` destroys the `rc` block. The trace
reads `drops close,main destroys token,rc`.

The evaluator schedules one worker. An upgrade cannot suspend between the
zero test and the increment. The [spawn and cancellation
cases](../.x/tests/ownership/sharing/counts.lyr) exercise ownership at task
boundaries. They do not test simultaneous access on different processors.

The [native generator](../generate/counts.md#workers) can share counts for
direct `arc` captures, including a box or another `arc` holding plain data.
MEM.SHARE.104 checks
that the parent sees the child's release. The [worker
program](../../tests/compiler/program/shared_counts.lyr) also puts an
upgrade and the last release in separate tasks.

## Payload destruction

For `arc.new (token 7)` and `rc.new (token 7)` the
[cleanup planner](owned_locals.lyr) marks the direct construction. The
[checker](destructors.lyr) verifies the prelude operation and the registered
receiver in its defining module. The block takes that receiver even when
its request for storage fails. Otherwise the last strong release runs
`drop` once, before the remaining fields end. A weak handle keeps only
the control block alive.

The checker accepts a pure destructor or one that logs. It charges `log`
at construction because the provider can refuse the block. After that,
any strong owner can be the last. A function that takes such an owner
needs the effect even for a wildcard input, an owned record field or an
owner it forwards. The checker follows call results, including clones
and upgrades, and charges a consuming capture to the future or closure.
Borrowing the handle or keeping a weak handle adds no release effect.

The [cleanup cases](../.x/tests/ownership/sharing/cleanup.lyr) cover the
last clone, provider refusal, unwinding, owned fields, a spawn, cancellation
and missing effects. See [native workers](../generate/counts.md#workers)
for which of these tasks can leave the caller.

## Borrowing the payload

`rc.view` has type `ref {r} (rc a) -> ref {r} a`. For `arc.view` the
input is `ref {r} (arc a)`. The result borrows the payload through that
strong handle. A view leaves both counts unchanged. Upgrade a weak
handle first and take the view in the `some` arm.

Tasks can fill one table together without a lock: each takes a clone of
an `arc` whose payload has a `vec (atomic u32)`, and stores into the
elements through [its own view](../../tests/soundness/ownership/arc_view_by_ref_twin.lyr).
The `vec` keeps its length, since nobody has an exclusive loan of it.

The [view cases](../.x/tests/ownership/sharing/views.lyr) follow the
loan through a second handle, a mutex guard and a child task. In
MEM.SHARE.086 the parent lends an atomic cell to its child. It can
drop the owner after `p.await`. Moving that drop before the await
is an ownership error in MEM.SHARE.099.

The view preserves the payload type, including refinements. In
MEM.SHARE.087 a child writes 8 through an `arc` holding an atomic
cell of numbers below 9. Its parent reads 8 through another handle.
The same store of 9 is a type error in MEM.SHARE.102. MEM.SHARE.088
checks an update through a mutex whose two numbers must sum to eight.

## Transfer

`spawn` may move the work to another worker. A local future may retain an `rc`.
Spawning that same future is an ownership error, including when the future has
a name. A task's result has to cross back too. The [walk](crossing.lyr) looks
through records, products, payloads, loans and captures. It asks separately
whether a worker can take a value (send) or share it (sync).

A body that reads only a field or an element which copies captures that part alone.
So a task may take `r.n` where `r.c` is a `ref (cell u32)`, and `r.c` itself is
refused like the cell. Every other use of `r` in the body keeps its own answer. See
[task_part_hides_use](../../tests/soundness/ownership/task_part_hides_use.lyr).

| Type | Take | Share |
| --- | --- | --- |
| `rc t`, `guard t`, `read_guard t` | Never | Never |
| `ptr t`, `ptr_mut t` | Never | Never |
| `slice t` | sync of `t` | sync of `t` |
| `mut (slice t)` | send of `t` | sync of `t` |
| `arc t` | send and sync of `t` | send and sync of `t` |
| `mutex t` | send of `t` | send of `t` |
| `rw_lock t` | send of `t` | send and sync of `t` |
| A record, also one with a [layout](layouts.md#explicit-layouts) of its own | send of each field | sync of each field |

For example, a mutex grants exclusive access, so an `arc (mutex (cell u32))`
can cross. An `arc (rw_lock (cell u32))` could let two readers change the
same cell and stays local. In a function that sends an `arc (mutex a)` the
caller must establish send of `a`. Substituting `cell u32` works and `rc u32`
fails.

A `slice t` is a shared loan like `ref t`, so a task that takes one still shares the
elements. Two tasks with one `slice (cell u32)` could write one cell at once, as in
EFF.TASK.043, also when an option holds the slice (EFF.TASK.044). Numbers can cross in
one (EFF.TASK.045). A `mut (slice t)` lends its elements to one task alone, like a
`mut` of the array (EFF.TASK.046).

For a file view, put the scope inside the callback of `fs.map_read`.
Two tasks can read the same `bytes` there. In
[EFF.HOST.129](../.x/tests/effects/host/mapped.lyr) each
`spawn (future (read data i))` lends the view until the task finishes.
The scope joins both tasks before the callback returns and the mapping
ends. Passing `read data i` directly to `spawn` supplies a number where
a future is required (EFF.HOST.130). A task in an enclosing scope could
outlive the mapping, as in
[EFF.HOST.100](../.x/tests/effects/host/mapped_escapes.lyr).

Each kind of type has a row in `passage_of` or in `sent_parts_of`. One without a row
crosses nowhere and is reported as `unsupported sync`. The walk used to let such a type
pass, and so did a slice of cells, a raw pointer and a packed record that lends a cell
(EFF.TASK.047).

A raw pointer says nothing about who else reaches its place, and it copies. Two tasks
with one pointer could write at once, as in MEM.SHARE.257. So it stays with its worker,
also inside of an option or an `arc`. `with unsafe` permits the access and does not
change that. A task can take a pointer to a place of its own, as in MEM.SHARE.258, and
a future that stays on that worker may hold one. When a second future captures the
first, it takes the same pointer with it. Spawning the second is rejected (MEM.SHARE.260),
while awaiting both locally is allowed (MEM.SHARE.261).

`join` and `race` make one future of several, and the arms of a match give one of
several. The result holds the captures of each, so one pointer or `rc` among them keeps
it on its worker, whatever the order (MEM.SHARE.263-267). It still runs locally
(MEM.SHARE.268-269), and without such a capture it can cross (MEM.SHARE.270).

The same holds where futures meet inside of a type: in the options, tuples or results
that arms give, in the arguments of a generic function, and in a cell and what is set
there (MEM.SHARE.271-276). Unification then writes the stricter answer into both types.
Each use of a function has futures of its own in its result, so what one call meets says
nothing about the next one (MEM.SHARE.278). A function that also takes a future may give
that one, as `second (future ())` or a local name of a generic function does. Its result
stays with its inputs, and what one call meets counts for all (MEM.SHARE.280-282).

### Functions that stay on their worker

The type of a function does not name what it captured. The checker notes on the type of
a clause value that its captures may not cross, but where two function types meet only
one of them goes on, and its note with it. So the function also gets a row in the table
of [kept loans](loans.md), at the place `place_stays` ([homebound.lyr](homebound.lyr)).
The row goes wherever a loan of the function would go: with a name, an element, an arm, a
field, a payload of a failure or the result of a call. What captures a name asks the
type and the rows. If only a row says it, the finding stands at `spawn`.

A call may put a function into each place that it can write and that has room for one:

- a place that it is lent as `mut`,
- a place that the callee or an argument already holds exclusively, as `set f` holds `f`,
  also through a local name or a clause value.

No function goes into a [cell](loans.md#what-a-call-stores) yet.

The effects do not tell, since a write through `mut` has none, and neither does the
callee. So if any *other* argument stays on its worker, each such place does from then
on. That is an argument with such a row, or one whose type never crosses, as
`ref (cell u32)`, from which the callee may make a function. A type that does not tell
adds no row: for a type parameter the caller has to answer, and a function with `state`
shows it in the effects of whatever runs it.

The place is that of an exclusive loan in the table, whatever expression gave it: `f`,
`mut f` or a call that returns one of several. A call whose result keeps no loan has
these rows too if it is lent room for a function, see `keeping` in
[stores.lyr](stores.lyr). It does not matter whether the `mut` stands in a pair, an
option, a record or the result of a function.

The path of a row tells the parts of an argument apart, but only four levels deep, not in
an option and not from the 31st component on. If a place and a function that stays have
the same path, the place may take the function, so a task that runs what is there is
`unsupported sync`. Nothing goes from one to the other inside of the callee, whose body
was judged, or of an argument like `() -> ()`, which lets out nothing that it holds.

A function cannot name a place that its caller lent. So what it reads from an input that
leads to one, as `k : () -> mut (() -> u32)` or `q : (mut (() -> u32), u32)`, has a row
at `place_callers`. The row also goes with the value, into a pair, an arm, a prefix or a
clause value. If a function that stays may go there, that is `unsupported sync`. Such an
input has no row if one beside it in the same clause never crosses, as `ref (cell u32)`.
Then the caller sees at its call that the place stays. An input of a clause value that a
further body captures always has the row.

Two callers may give these two inputs, as in `feed (init c)` for
`init : ref (cell u32) -> mut (() -> u32) -> ()`. So a function that stays goes to no
input that is itself lent room for a function, as `mut (() -> u32) -> ()`. The callee may
lend it a place of its own and give that to a task, and its type does not tell. The other
way round, `lend (init f)` with the inputs of `init` swapped, `f` may take a function
over a cell of `lend`, so a task that runs `f` is `unsupported sync`. A callee may also
take the prefix as a value of any type, as in `feed apply (init c)`, where `apply` calls
its first argument with its second. So a type parameter in the declared type counts as
such a function if what the call gives for it is one. It may also stand for the input of
such a function, as in `lend : (a -> ()) -> (ptr u32 -> a) -> ()`. So whether `lend` may
give `init f` something that stays is asked of the type at the call, not of the declared
one.

The type `((() -> u32) -> ()) -> ()` does not tell either that a callee such as
`give := | k -> … k (| () -> look c)` gives `k` a function over its own cell. Its body
does, so the input of `k` gets the note that it stays, also if `give` hands `k` on to
another function that does so. After `give (| g -> put f g)` a task that runs `f` is
`unsupported sync`, and it is accepted if what `give` hands over keeps nothing.

A callee may also hand its input to a task. Only the part of the argument that it hands
over counts, so a pair may hold a function that stays beside the one that the task runs.
A task may also run what an input gives, as `make ()`. Then no function that stays goes
to `make`, nor to any other input that gives a function of the same type, since a call
does not say which input its result came from. That means the inputs of the same
declaration only, also if its check starts within that of another one that names it.
A type declared with `new` has one note for all its uses. So once a function spawns a
part of it, no other one takes such a value with a function that stays.

| Program | Verdict |
| --- | --- |
| `apply (set f) (\| () -> look c); spawn (future (f ()))` with a cell `c` | `ownership` at `spawn` ([EFF.TASK.903](../.x/tests/effects/tasks/chosen.lyr)) |
| The same with a constant or a number in the function | Accepted (EFF.TASK.904) |
| The same if the task runs a function in another place `g` | Accepted |
| `set f (\| () -> look c); run f`, where `run` spawns its input, also as a `ref` or a `mut` | `ownership` at `run` |
| `set (mut f) (\| () -> look c); f ()`, or the same with `pick_mut b f g` | Accepted. A task that runs `f`, or `g` for the second one, is an `ownership` error |
| `run_first (\| () -> 1, \| () -> look c)`, which spawns the first of a pair | Accepted. With the two swapped it is an `ownership` error |
| Only a call that may have passed the function on says so, as `pick : (() -> u32) -> (() -> u32) -> () -> u32` | `unsupported sync` |
| A function stores one that stays in a place of its caller, and no input of it shows why | `unsupported sync` in that function |
| `put (k (), 1) (\| () -> look c)` for an input `k : () -> mut (() -> u32)`, also with `put (k ())` as a prefix | `unsupported sync` |
| The same beside an input `ref (cell u32)`, or into a place of its own | Accepted |
| The same in a clause value whose own inputs do not show it, as `\| c -> (\| slot -> put slot (\| () -> peek p))` | `unsupported sync` |
| `feed (init c)`, where `feed` lends its input a place of its own, whether or not a task runs that | `unsupported sync` |
| `feed (\| slot -> put slot (\| () -> u32 7))` | Accepted |
| `feed apply (init c)`, where `feed : (b -> mut (() -> u32) -> ()) -> b -> u32` | `ownership` at `feed`. With a number for `c` it is accepted |
| `lend (init f) (\| x -> x)`, where `lend : (a -> ()) -> (ptr u32 -> a) -> ()`, also with `g u32` for `a`; then a task runs `f` | `unsupported sync`. With a number for the pointer it is accepted |
| `run (\| () -> (\| () -> look c))`, where `run` spawns what its input gives | `ownership` at `run`. Accepted if `run` only calls it |
| `run (make c)`, where `make` hides `look c` in a type declared with `new` and `run` spawns a part of it | `unsupported sync` |

A place stays so even if a later call writes another function there. The pairs
`task_function_*` in [the attacks](../../tests/soundness/README.md) hold these rules.

### Functions that hand their input on

A function may give its input to another one that spawns it. Then a caller has to know
that as well, as in

```lyren
let run : (() -> u32) -> u32 / async :=
  | g -> (
    with scope
      let t := spawn (future (g ()))
      t.await
  )

let again : (() -> u32) -> u32 / async :=
  | g -> run g
```

The note that an input crosses stands on its type. So a call that gives an argument to
such an input puts the note on each input that the argument may come from
([relays.lyr](relays.lyr)). An argument comes from every name in it, and a local from
every name in the value of its binding, so `let k := | () -> g ();` and `run k` count as
well. A local of a pattern and a place that may change come from every input with room
for a function. A call to a function whose check is still open waits until the recursive
group ends, since its inputs may get the note later.

A written type such as `(() -> u32) -> u32` does not tell that its input goes to a task.
So `run` is no value of that type where somebody else calls it, since a callee may give it
a function over a cell of its own. The written type of a declaration takes the note
instead, as in `let job : (() -> u32) -> u32 / async := run`, since every caller of `job`
asks that type. Where a letter stands for the input, as in
`apply : (a -> b / e) -> a -> b / e`, the call that solves the letter asks.

| Program | Verdict |
| --- | --- |
| `again (\| () -> look c)` with a cell `c`, also through a closure, a local, a field of a record or a recursive group | `ownership` at `again` |
| `apply run (\| () -> look c)` | `ownership` at `apply` |
| `lend run` or `lend (\| g -> run g)`, where `lend : ((() -> u32) -> u32 / async) -> u32 / async` | `unsupported sync` at `lend` |
| `run` in a field of a record with such a type, as a result, an element or an arm beside a function without the note, or behind a local `let f : (() -> u32) -> u32 / async := run;` | `unsupported sync`. Without the written type `let f := run;` is accepted |
| `again : act -> u32 / async`, which spawns a function in a payload of the sum `act` | `unsupported sync` in `again` |
| A future that a call gives, as `spawn (make (\| () -> look c))` | `ownership` at `spawn` |
| `ptr.write p (\| () -> u32 2)`, since no type names the place behind `p` | `unsupported sync` |

The pairs `task_relayed_*`, `task_sender_*` and `task_group_*` in the attacks hold these.

## Suspension

An effect that may suspend checks the live bindings of the current body.
Dropping a guard in only one arm leaves it live on the other path.
Moving it to another name keeps it live too. A loan of the guard also
requires the guard to survive until the last use of that loan.
In `both g later.await` the first argument has moved out of `g`, but the
callee has yet to take it. The [pending counts](duties.lyr) keep that guard
until the call, as they do for earlier components of a product. Only the
linear count matters on failure. Capturing an owned guard in a function
or future remains unsupported.

## Checking the boundary

Run `lyr check` on the source of a [worker
case](../.x/tests/ownership/sharing/workers.lyr) or a [transfer
case](../.x/tests/ownership/sharing/transfers.lyr). MEM.SHARE.040 fails
at the await in the second argument. MEM.SHARE.045 moves a reader guard,
drops it and can wait. These cases start with typed parameters. They make
no execution claim.

## Not yet

A function whose result is a function or a future does not say what a hidden capture of it
keeps, as `make : ref u32 -> () -> u32` with a raw pointer inside. Neither does one that
lends a payload of a sum a place.
Handles inside captured containers and deeper payload ownership still keep
native tasks local.
[Local joins and races](../generate/turns.md#children-that-pause)
can take futures that own handles, including [some nested results](../.x/tests/ownership/sharing/contents.lyr).
A view needs a local place, including an input or a projection, or an
[owner without a name](loans.md#owners-without-a-name), as in `size (rc.view (rc.clone
x))`. Any other temporary is unsupported there, such as one that holds a loan.
Transferring a deferred destructor from a local into a block,
effects beyond `log` and inferring
a release effect from an abstract type parameter remain open.
[Mutexes](mutexes.md) support `try_lock`, `lock`, whole-value writes and
[recovery](mutexes.md#recovery) with a declared check on a copy.
[Native workers](../generate/counts.md#shared-mutexes) can share plain
payloads. [Reader-writer locks](mutexes.md#reader-writer-locks) allow
several workers to read together and one worker at a time to write.
