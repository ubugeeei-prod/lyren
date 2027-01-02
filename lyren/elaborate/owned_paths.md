# From construction to cleanup

The [declaration check](declarations.md#destructors) requires a destination
for every construction. The following cases extend ordinary locals and
owned inputs. See [RUN.PROG.404–415](../.x/tests/evaluation/programs/owned_paths.lyr)
and [416–423](../.x/tests/evaluation/programs/required_paths.lyr) for the calls, drops and order observed by the two runtimes.

## Discarding a named owner

In `let _ := h`, the wildcard takes the whole value at that step.
[owned_discards.lyr](owned_discards.lyr) recognizes the local through
parentheses. For a `new` type the ordinary wildcard move runs the destructor.
The planner leaves no second call at scope exit. If a future captures
the local for that discard, cancellation before the step closes the capture.
Cancellation after the step finds it already gone.

For a record, the planner keeps the wildcard binding as the argument
of the destructor, giving it a private name. The checker still sees
the original move and any annotation in `let _ : file := h`.
When calls, other owners, patterns or a prelude `defer` intervene, the
record keeps its place in the unwind order. An input first moves to
a local in the selected body. A pattern that binds the owner or the
destructor stops the search. Labels and initializer reads bind neither.
The search also follows a parenthesized sequence in final position.
An explicit `drop h` uses the same search. The written call stays in
place, even in a local initializer. Its resolved head must still name
the declared destructor. A `new` value already has its own unwind entry.

The [binding fact](images.md) protects the record until the discard
moves it into the call. A failure or cancellation before that step
destroys newer owners first. Afterwards only the remaining owners
unwind. The [evaluator](../interpret/locals.lyr) gives the record a
resource and the [generator](../generate/owners.md#who-drops-it) uses
the existing unwind entry. Other bindings keep their original scopes.

[RUN.UNIT.420–429](../.x/tests/evaluation/units/discards.lyr) check the
order, capture, failure, cancellation, repeated use and cleanup effect.
[RUN.UNIT.569–581](../.x/tests/evaluation/units/record_discards.lyr)
check annotations, partial moves, bindings kept or consumed across the
discard and cancellation on both sides of it.
[RUN.UNIT.106–123](../.x/tests/evaluation/units/record_unwind.lyr)
check nested patterns, name resolution, overlapping lifetimes and the
order of cleanup on resume, failure and cancellation.
[RUN.UNIT.124–132](../.x/tests/evaluation/units/explicit_drop.lyr)
check written calls, including a missing effect and a second move.

## Linear patterns

Only an explicit operation can discharge a [linear duty](rules.md).
[linear_cleanup.lyr](linear_cleanup.lyr) checks the resolved names after
type checking. A single unguarded arm or a `let` may open a fresh owner,
directly or through a local. A move to another name preserves the duty.
Each path through the body must reach the declared destructor or a function
that takes the owner into its own cleanup scope. A local function with the
same name cannot stand in for either one. The checker keeps the ordinary
usage errors for a second move and an unused payload.

A product pattern gives each linear part to its own name. An owner with a
destructor in such a part has no plan yet and stays unsupported.

## Return and branch

[owned_locals.lyr](owned_locals.lyr) recognizes a unary function with a
written signature and one unguarded clause returning a direct construction.
The constructor may be the last expression of a sequence, including after
a suspension. The result type is read separately from the effect row.
The caller acquires the owner only when the call succeeds.
[RUN.UNIT.829–838](../.x/tests/evaluation/units/factories.lyr) cancel or
fail before construction and after the transfer. They also check the drop
effects and the order of cleanup in a task and a local future.
Passing the function as a value, returning a local through an arbitrary
expression and returning an owner from `main` have no such plan.

An unguarded unary function can also return its own whole input.
[owned_inputs.lyr](owned_inputs.lyr) follows the name across calls,
simple bindings of other names and written defers. Before entry the caller owns the
argument. A failure or cancellation in the call unwinds the callee's
input after its deferred work. A successful return moves the input into
the result, including when the caller drops that result immediately.
The possibility of cancellation charges the input's destructor effects
at a pause even when the normal path transfers the input.
[RUN.UNIT.873–890](../.x/tests/evaluation/units/returned_inputs.lyr)
check both sides of the call and a join of a task and a local future.

The same rule composes through a chain such as `keep (keep f)`. Each
call must take one owned input and return the same declared type. A call
that forwards its own parameter can appear before the callee. A future
ending in such a call takes the input at capture, even if the first
poll never happens. Both runtimes follow the protected body of a
generated cleanup to find the result behind its temporary name.
[RUN.UNIT.969–984](../.x/tests/evaluation/units/call_chains.lyr) check
the order of calls, cancellation, failure and reuse after a move.

For `let held := keep (payload (u32 1))` with `keep : a -> a`,
the planner cannot name a concrete result type at the declaration.
After resolution, [the checker](owner_calls.lyr) verifies the direct
call, the single owning argument and the same declared parameter on
both sides of the arrow. A local binding can then use the ordinary
cleanup of its instantiated type. A nested call must still pass its
own destination check. Returning an owner directly from `main` has
[no such destination](../../tests/soundness/ownership/destructor_generic_destination.lyr).

For [a record with an owned field](../../tests/soundness/ownership/destructor_record_return_twin.lyr),
the caller guards the record until the call takes it. A callee that
can pause guards its parameter until the return moves it out.
[Reusing the original binding](../../tests/soundness/ownership/destructor_record_return.lyr)
is a move error. Even a chain starting with a fresh record must
[declare the drop effect](../../tests/soundness/ownership/destructor_record_return_effect.lyr).

The [split client](../build/tests/mixed.lyr) passes both a `new` value
and a record through `p |> (keep)` with `keep : a -> a` and
`keep : payload -> payload`. Cancellation or failure inside
`keep` drops the input there. After a successful return, cancellation
drops the local, or closes the stream first if it already took the
local. [A second use](../../tests/soundness/ownership/destructor_generic_return.lyr)
of the returned value is a move error.

A local `future` can end with a construction of a nominal owner or
a record with owned fields. For `future (keep p)`, the capture takes
`p` immediately. A fresh record made in the body only exists once the
construction succeeds. On completion [the evaluator](../interpret/retained.lyr)
gives a fresh result a cleanup resource and preserves an existing one.
[RUN.FUT.001–006](../.x/tests/evaluation/futures/records.lyr) check unpolled
captures, transfer on resume, a mixed join, a race and a sibling failure.

The prelude check distinguishes this from a call of a local named `future`.
An unpolled future owns its captures but has no result to drop. A task can
finish before its handle is awaited. Discarding the handle must therefore
account for the result's destructor even if the scope collects it later.
[RUN.UNIT.839–853](../.x/tests/evaluation/units/future_owners.lyr) check
this difference, a losing task with a completed result and a failed join.

A future returning an existing local or input takes ownership at capture.
The original binding stays live across earlier calls and their cancellation.
Once captured, the value belongs to the future even if it is never polled.
The body can return the name directly or after calls and simple bindings.
The search stops at a possible shadowing binding. An initializer can
still move the owner, in which case the checker rejects the later use.
[RUN.UNIT.953–968](../.x/tests/evaluation/units/return_bindings.lyr)
check this for parameters and captures across a suspension, including
cleanup of intervening locals on success, failure and cancellation.
The search for the capture follows immediate
awaits, spawned futures and operands of a join or race.
A record moves into the future at the same point whether the handle is
named or used inline. [RUN.FUT.007–012](../.x/tests/evaluation/futures/records.lyr)
check the record and its box, including cancellation and shadowing.
[RUN.UNIT.854–872](../.x/tests/evaluation/units/future_captures.lyr)
check the transfer, including a second use and an omitted log effect.
[Native lowering](../generate/taken.lyr) uses the planned result even when
the body is unreachable. A nominal literal keeps its words as aliases so
the drop helper needs no syntax tree to recover its value.

A future can also consume its input in a direct call before its last
expression. It takes that input at capture. A call outside a future takes
it at entry. Both the planner and the native generator follow the
statements before the call and stop at a shadowing binding.
[EFF.TASK.976–991](../.x/tests/effects/tasks/early_transfers.lyr) exercise
unpolled futures and cancellation on either side of the call.
A [nested defer](../.x/tests/effects/tasks/nested_transfers.lyr) introduces
no source name. Continue through its protected body only when the
registration resolves to the prelude. The inner work must still have
its own input on every exit.
The prelude's `fail f` takes the owner into the failure. The frame
retains the duty until that step, including during cancellation. An
attempt receiving the error owns it until discard, a match or rethrow.
For a nominal error with a `bool` or `u32` representation, the
[native report](../generate/raised.lyr) runs the destructor on the
active arm and keeps its word for printing. See
[EFF.TASK.924–938](../.x/tests/effects/tasks/cleanup_errors.lyr).

When a prefix before a direct transfer can suspend, the original
binding still owns the nominal on cancellation. A failure resumes
the generated attempt before matching its error arm. When a written
defer takes the input, the caller must also cover cancellation before
registration. [EFF.TASK.939–947](../.x/tests/effects/tasks/transfer_turns.lyr)
check both sides of registration and transfer.

An owner wrapped directly in a prelude `some`, `ok`, `err`, `inl` or `inr`
gets `cleanup_holder` in [owned_inputs.lyr](owned_inputs.lyr), and a unary
function returning a match over nominal owners plans its arms in
[owned_locals.lyr](owned_locals.lyr). The checker verifies that the head
still resolves to the prelude and that the nominal receiver's destructor
has no effect beyond `log`, charging that effect wherever the owner or its
holder ends normally, is discarded or unwinds on failure. Both the
evaluator and the native generator run the nominal destructor once on each
live arm and skip it on non-owning arms or moved values, also for a value that a match
makes and for a numeral of the type
([RUN.PROG.821–828 and 850–855](../.x/tests/evaluation/programs/owned_values.lyr)).
The row of a function counts the destructors of all that it drops. `counted_declared` in
[destructors.lyr](destructors.lyr) walks the fields of a record with parameters and the
payloads of a declared sum once for each declaration, and the arguments apart, see
[MEM.OWN.419–421](../.x/tests/ownership/owners/generic_destructors.lyr).
Heap storage (boxes, cells, vecs, reference-counted blocks, declared and recursive sums)
and fixed arrays preserve these drop rows eagerly, running custom destructors in reverse
order on exit or unwinding. Generic calls record which type parameters are dropped or overwritten (including
through `mut` places, `mem.replace`, `vec.pop`, `vec.truncate`, `cell.set`,
place assignments and unannotated generalized parameters, propagating dropped
metavariable marks across unification, higher-kinded waking, scoped pattern
raising and future arm joins in `solve_meta`) in
[cleanup_effects.lyr](cleanup_effects.lyr) and charge the instantiated
destructor effects at each call site, while higher-rank parameter calls charge
owned (and stateful mutable) instantiations at the call site, leaving read-only
`ref`, non-retiring `mut` and `mem.swap` pure. Closures, futures and chained
partial applications that capture an owner with a `/ log` destructor carry a
drop-effect flag on their synthesized type (preserved across future/region
rebuilds and arm joins) so discarding them locally or through a generic requires
`/ log`, while coercing them to a plain arrow type (including returning one or
passing one to an effect-polymorphic callback) stops as unsupported rather than
erasing `/ log` or rejecting non-owning closures. Like a latent effect, the flag is
compared in one direction: a pure drop fits where one may log. An unknown that took
a plain future widens when a later argument for it has the flag, unless a drop, a
callback or a copy already relied on the pure drop. [One kind of input](#callbacks-that-log)
takes such a closure. Destructors that move their
own receiver whole stop at the declaration instead of scheduling recursive
cleanup, and constructors inside a destructor or its helpers are tracked in the
termination call graph (respecting local shadowing) so wrapped owners cannot
bypass Chapter 26's non-divergence rule. See
[RUN.PROG.424](../.x/tests/evaluation/programs/owned_paths.lyr),
[RUN.PROG.752, 755–764 and 799–800](../.x/tests/evaluation/programs/owned_holders.lyr),
[RUN.PROG.765–780](../.x/tests/evaluation/programs/owned_holder_edges.lyr) and
[RUN.PROG.781–798](../.x/tests/evaluation/programs/owned_holder_guards.lyr).

For a final match on a Boolean name with unguarded Boolean or wildcard
patterns, [owned_inputs.lyr](owned_inputs.lyr) gives each arm the incoming
owner. A transfer hands it on. An arm that keeps it runs its cleanup even
if the arm fails. The decision precedes these scopes, so evaluating the
subject must be unable to fail.

For a discard inside a later match or loop, the enclosing binding
keeps the duty through the decision and every suspension. Only a move
in the selected arm disarms it. A `next` ends the current iteration's
locals, and the [loop check](updates.md#loop-headers) verifies the next
use of an outer owner. An arm that shadows a name has its own binding.

An arm can also move the receiver to a new binding before moving a
field. The destination registers its own [field plan](#moving-a-field).
For a terminal match or loop, the planner carries the live bindings
through nested decisions. A path taking a field can transfer the
receiver to a field plan on entry. Intervening fresh receivers of
the same type with no later uses transfer after it in acquisition
order, so they still close before it. A back edge without a move
retains the outer bindings. A following statement, a shadow or an
unproven intervening lifetime prevents this implicit transfer.
See [RUN.UNIT.133–140](../.x/tests/evaluation/units/field_exits.lyr)
and [RUN.UNIT.582–589](../.x/tests/evaluation/units/field_paths.lyr).

When all paths leave the receiver in place, the binding can register
one field plan before the decision. The plan survives a common step and
a pause. [MEM.PLACE.412–419](../.x/tests/ownership/places/branch_fields.lyr)
compare keeping the buffer with moving it to an arm local. Only the
first path still owns the buffer after the match. On either path a later
owner closes first, even on cancellation or failure.

For `let h := mut (file ...)`, [plan_mutable](owned_fields.lyr) looks
through the initializer to the fresh construction. It requires the same
field plan and rules out uses of the whole receiver. Replacing a buffer
restores that field for the next turn. If cancellation precedes the write,
only the local that took it owns that buffer. After the write the record
also owns the replacement. See
[MEM.PLACE.420–429](../.x/tests/ownership/places/iteration_fields.lyr)
for zero turns, repeated writes, nested projections and both pauses.

A written `drop h` in one arm may share a continuation with a move of
`h.buffer` in another. The [guard](images.md) stays on the original
binding. The whole move consumes it, while a field move leaves it armed.
The [checker](field_moves.lyr) looks up the resolved destructor at the
move. For a plain record in its defining module it can follow a helper
call or a sequence of calls on receiver projections. Every argument
must be a field path. An opaque use still needs the whole record.

In [MEM.PLACE.430–440](../.x/tests/ownership/places/conditional_fields.lyr)
the written drop closes the old file before the shared pause. On the
other path the moved buffer ends with its arm local. The old file then
closes after the newer one, even if the pause is cancelled or followed
by failure. In 438 cancellation ends the arm local before both files.
439 rejects taking the parent of a required field. In 440 neither path
leaves a buffer to use after the pause.

The [checker](destructors.lyr) remembers a field move separately from
the joined whole-value state. A direct projection needed by the
destructor cannot move. If one path would leave an incomplete record
for a whole-record unwind, the checker reports unsupported until it can
plan the [remaining fields](#moving-a-field) for that path.
[RUN.UNIT.246–260](../.x/tests/evaluation/units/owner_exits.lyr)
check the two outcomes of a branch, iteration exits, both sides of a
pause, and the errors for a moved input or a required field.

## Destructors of types with parameters

`let drop : stream a -> () / log := | s -> close s.state` is the destructor of `stream a`
for every `a`. Each argument of `stream` has to be a parameter of its own, so `stream u32`
and `pair a a` are refused, since other values of the type would have no destructor.
Some field must keep each instance from copying, as `box u32` or `box a` does. A record
with only `label : u32` and `body : a` is refused, since `slot u32` would copy, see
[MEM.OWN.431](../.x/tests/ownership/owners/generic_destructors.lyr). The
parse filter plans by the head: [owned_head](receivers.lyr) takes `stream` from the written
type, and [declared_record](grant_paths.lyr) finds the fields behind the parameters. The
planned `drop s` is then an ordinary call of a generic function.

An engine that unwinds a value looks for the destructor itself and needs the same rule. The
evaluator compares the head. The direct Coda path and the generator also make the instance
for the arguments of the type, see `des_instance` in
[destructors.lyr](../coda/destructors.lyr) and `destructor_for` in
[owners.lyr](../generate/owners.lyr). A record like `node a` that holds an
`option (box (node a))` or a `vec (node a)` may have one too, see
[MEM.OWN.422](../.x/tests/ownership/owners/generic_destructors.lyr) and
[423–430](../.x/tests/ownership/owners/recursive_destructors.lyr). A sum has none. See
[MEM.OWN.407–418](../.x/tests/ownership/owners/generic_destructors.lyr).

A field moves out of a local whose type can hold a loan if the field itself cannot, as
`s.state` out of any `stream a`. The loans stay with the other fields. Moving `s.buffer`
where `a` is still a parameter is unsupported. The local has to hold the field itself. With
`s : ref (stream a)` it stays, see [loans](loans.md#parts).

## Fields in futures and closures

When a future consumes `p.left`, it takes that field at construction. A
sibling such as `p.right` can move into another child of the same `join`.
The caller cannot use `p.left` or all of `p` again until the field is
restored. See [chapter 28](../.x/spec/28-computation.md#functions) and
[RUN.UNIT.753–759](../.x/tests/evaluation/units/other_fields.lyr).

[Field moves](field_moves.lyr) resolve a consuming projection of an outer
local before reading the receiver, which may already lack a sibling.
[The checker](callees.lyr) reads the unit again with a binding at the
construction site, as in `(let a := p.left; future (use a))`. The ordinary
move rules check the initializer and the future takes the local through
the same capture path as a written name. A shared use or a copy does
not introduce that binding. Guards, counted inputs and loans keep their
existing restrictions.

A closure takes a field in the same way: `| () -> use p.left` reads as
`(let a := p.left; | () -> use a)`. So it runs at most once, and a call that may
run it more often refuses it. Every other `p.left` in the body reads `a`, too, as
in `| () -> look p.left + use p.left`.

The body can name more than that field. By [chapter 28](../.x/spec/28-computation.md#functions)
the uses that overlap it meet at their nearest common path, which
[capture_paths.lyr](capture_paths.lyr) finds:

| Body | Takes | Leaves with the caller |
| --- | --- | --- |
| `use p.left` | `p.left` | `p.right` |
| `use p.left + look p.right` | `p.left`, and has a loan of `p.right` | `p.right` once the closure or future has ended |
| `look q.p + use q.p.left` | `q.p` | The other fields of `q` |
| `look p + use p.left` | All of `p` | Nothing |

All of `p` goes at the start of the body, which reads as `(let p := p; look p + use p.left)`.
The name is a local of the body then, so the ordinary rules judge what follows: `use
p.left + look p` is a use after the move, and `p.left := e;` in between gives the field
back. If `p` is a place to write to, the body gets one as well, with `let p := mut p;`
behind the first binding. The same holds for a field that the body writes or names twice.
It writes to its own place, and the caller may fill the one that the field left.

A local that has lost a field lends the others to a body like any other one, so nobody
takes or writes them while the closure or the future may still run. If a pattern in the
body binds the letters of `p` again, paths with these letters may start at either local.
Then the check stops as unsupported. See [MEM.OWN.390–406](../.x/tests/ownership/owners/captured_fields.lyr),
[RUN.UNIT.621–625](../.x/tests/evaluation/units/closure_fields.lyr) and the attack
[parted_owner_lent](../../tests/soundness/ownership/parted_owner_lent.lyr).

The [resolution](requests.md#what-the-later-stages-read) lets each reader
[build the same binding](field_captures.lyr) before using node numbers.
The evaluator, generator and direct Coda path can then drop the field on
cancellation or failure without dropping the caller's remaining fields.

## Callbacks that log

`run (| n -> shut a) 0` may end the callback, and with it `a`, anywhere inside `run`.
`mark_callbacks` in [cleanup_effects.lyr](cleanup_effects.lyr) lets an input take a
closure whose captures log if

- the function has a signature and clauses,
- the row of the call that gives all inputs has `log`,
- its result holds no function, future or type parameter, and
- the input itself is written as a function with `log`.

The input then has the drop-effect flag in the signature. So the body may call it, drop
it or give it to another such input, while returning it, storing it at a plain type or
handing it to a function without `log` is unsupported `destructor`. That also holds in
a unit whose callers pass only closures that own nothing. A clause that calls a function
from around it owns that function and gets its flag.

The flag tells `log` from `log, alloc`. An input of a `/ log, alloc` function may
allocate as it ends only if `cleanup_allocates` in [destructors.lyr](destructors.lyr)
finds a destructor of the unit that does. Otherwise the input only logs, and the body
may give it to a function with `log` alone. The written row of the destructor tells,
since a signature may open before the destructor is checked. Without a signature its
checked type does, and one that is still to be checked counts as allocating. See
[MEM.BORROW.817 and 818](../.x/tests/ownership/borrows/partial_owners.lyr) and the
attack `destructor_callback_log_alloc_forward`.

`held_callee` takes the flag away for a call that gives a function back. Such a call has
not run, so nothing charged its `log`, and it takes no closure whose captures log. An
input with an effect variable, as in `(u32 -> u32 / e) -> u32 / e`, takes none either.
See [MEM.OWN.384 and 385](../.x/tests/ownership/owners/called_rests.lyr) and the attacks
`destructor_closure_*_callback` in [tests/soundness/ownership](../../tests/soundness/ownership).

## Moving a field

For a fresh nominal value in a named field, as in `left := file 7`,
[owned_locals.lyr](owned_locals.lyr) marks the constructor as a transfer
to the aggregate. The checker still verifies the resolved constructor.
If a later initializer fails, the initialized prefix owns the cleanup.
Once a future captures the field, its cleanup goes with the future.
See [RUN.UNIT.705–707](../.x/tests/evaluation/units/other_fields.lyr).

[Chapter 26](../.x/spec/26-destruction.md#the-checked-interface) requires
the fields used by the destructor to remain available. For a destructor
`| s -> close s.file s.key`, [owned_fields.lyr](owned_fields.lyr) schedules
`close f.file f.key` at the end of the local or input's scope. For a sequence
such as `(close s.file; unlock s.key)`, one deferred action preserves
the order of the calls. The [declaration check](destructors.lyr) checks
each copied helper against the original call at its source position.
The root of the first projection identifies the receiver type. Only its
destructor may contain the original call. A local with the same name
cannot take its place.

[kept_work.lyr](kept_work.lyr) records the cleanup tree against the binding
while checking the scope and its cleanup. A move by the source must leave
every projection in the tree available. A helper can borrow a field that
a later call consumes. A loan of `file` may end before cleanup.
[Moving it](field_moves.lyr) gives an ownership error at
the move, with the label after `required` in the [reason](README.md#reasons).
A move of `buffer` leaves the other fields in place, even at the last
written use. The second move row tells the [generator](../generate/field_moves.lyr)
to keep them until scope exit, as it does for a loan of a sibling.

RUN.PROG.416 moves two boxes before closing the file and releasing the
remaining tail. RUN.PROG.418 returns a box from an owned input. RUN.PROG.419
checks both helper arguments on failure. RUN.PROG.420–423 cover a borrowed
key across branches, a copied tag and the whole receiver required by an
explicit drop. [RUN.PROG.425–429](../.x/tests/evaluation/programs/required_paths.lyr)
check the second call's requirements and the order of cleanup on normal
return, resumption, cancellation by a race and failure after a pause.

For `match s.active with | true -> close s.file | false -> unlock s.key`,
both `file` and `key` must stay live even if the constructor sets `active`
to a constant. A move of `buffer` leaves the decision to cleanup. Only
the selected call consumes a box, then the other box drops with the
record. [RUN.PROG.962–972](../.x/tests/evaluation/programs/branch_fields.lyr)
cover both arms, rejection at the move, a guard, an empty arm, resumption,
failure and cancellation at the first or second pause.
[RUN.PROG.856–866](../.x/tests/evaluation/programs/inner_fields.lyr) move the field into
a future inside the scope, and the
[same sources](../../tests/compiler/coda/next/README.md#orders-of-destructors) run through
Coda.

A guard can compare a field, a local name or a literal with
another such operand. In `let flag := s.active` the initializer runs once
at cleanup. The rest of the sequence can match on `flag`. A pattern
binding is visible in its guard and body. If either kind of binding has
the caller's name for the record, the copy gives that binding and its
reads a private name. The roots of the copied projections still name
the record. The checker verifies each helper against its declaration.

The plan sees separate clauses before [arms.lyr](arms.lyr) joins them.
In `| s when s.active -> close s.file | other -> unlock other.key`, each
clause names its own receiver. Once all its uses are field paths,
the copied clauses can match on `()`. This tests the guards in order
without reading the partially moved record. The requirements include
both bodies and every guard. See
[RUN.PROG.973–984](../.x/tests/evaluation/programs/bound_fields.lyr).

The plan keeps every step of a path such as `s.tag.active`. The checker
finds the owner at its root. When comparing a move with a requirement,
it drops trailing steps from the longer path until the depths agree.
The two paths overlap if all the remaining labels agree. For example,
`close s.pair.file` keeps both `pair` and `pair.file` from moving and
still allows `pair.buffer` and `other.file` to move. A helper borrowing
all of `pair` also prevents a move of `pair.buffer`. See
[RUN.PROG.985–999](../.x/tests/evaluation/programs/nested_fields.lyr)
for reads, borrows and moves across normal and suspended exits.

This plan covers inline records of boxes, `bool` and `u32`, including
nested records. The defining module can infer the fields. Clients need
[published field moves](#published-field-moves). Helper arguments must
be field paths. A nested nominal type, a loan in the record, an opaque
use of the receiver or a binding hiding it still requires the complete record.

The plan starts at a local that a fresh value initializes and at an input. A
name that a pattern gives, as the `f` of `some f` behind `vec.pop`, and a name
that such an owner moves into have no scheduled call. Their destructor takes
the whole value where it ends, so a field cannot leave before.
[ends_whole](field_moves.lyr) says `unsupported destructor` there, see
[destructor_popped_field.lyr](../../tests/soundness/ownership/destructor_popped_field.lyr).
A function that takes the owner as its input can move the field, as
[its twin](../../tests/soundness/ownership/destructor_popped_field_twin.lyr)
does.

A scheduled call on fields is the only end of its owner. The engines drop what
is left of the value without its destructor, also if no field moved and
the plan follows from a loan alone. RUN.PROG.876–879 in
[owned_elements.lyr](../.x/tests/evaluation/programs/owned_elements.lyr) count
the calls for elements of a vec and a channel and for such plans.

## Published field moves

On `5f53e756a3`, the provider and client in
[the package test](../build/tests/grants/) had no way to publish a promise.
The `lib` constructor rejected `contracts` with E12. Without the metadata
the client got N31 at `s.buffer`. Keeping the stream whole logged
`after` then `closed` once in each engine.

For full-dialect targets, [select a constant](../build/packages.md#field-move-contracts)
in the defining module. The driver appends `let env.contracts := stream_contract`
before that module closes in the joined source. This is the header used by
[the replay](../.x/tests/ownership/places/grants.lyr). A sibling target's
unselected product has an internal `env.unselected_contract` header. The
linker checks its constant form and removes it without setting field facts.
Neither a matching name in another module nor a reference to an imported
subject can grant a move.

[Linking](move_grants.lyr) requires a private constant product with
`subject` then `moves`, a public record and a local destructor covered by
the field plan. Resolve literal paths through the defining tuple. Compare
names in NFC and reject a repeated grant. A required ancestor or descendant
also conflicts, even in a different branch. Unknown uses cannot support
a promise. Validation runs without a client.

[The checker](field_moves.lyr) uses the module of the enclosing declaration
and the original type declaration. Only the exact projection in a generated
cleanup belongs to the provider. A client still needs its own grant before
specialization or inlining. A grant on `pair.buffer` gives no right to
`pair` or `pair.file`. A client rejection omits the private helper path.
The example hides the file in an opaque handle. Field visibility still
follows the enclosing record, and generic helpers can take a concrete
box. [Split interfaces](../coda/split/README.md#ownership) carry these
same permissions and the text that plans the cleanup. The subject can have type
parameters, and one promise is for all arguments, see
[MEM.PLACE.452 and 453](../.x/tests/ownership/places/grants.lyr).

In [the race with an owned buffer](../build/tests/grants/app/owned.lyr),
the client supplies an `option payload` or a fresh `payload` to the
provider's `stream a`. For `enter (payload (u32 1))`, the cleanup plan
cannot see the concrete input of `open : a -> stream a`. After resolution,
[generic_owner_input](owner_calls.lyr) checks that the declared input
is a type parameter and its instance names the same owner. A loan
instance does not take it. This path requires a declared function, one
explicit argument and a result that is not a function. There is no later
argument that could fail before the callee takes ownership.

For `let p := payload (u32 1); let s := enter p;`, the caller must
still drop `p` if it fails or is cancelled before the call. The
[local plan](owned_discards.lyr) recognizes a unary declaration with a
type parameter as its input, unless a local could hide the declaration.
It keeps the owner on the unwind stack and leaves the call's cleanup
fact for the result. The checked use moves the owner or borrows it, as in
[`take {a := ref payload} p`](../../tests/soundness/ownership/destructor_generic_move_twin.lyr).
A move to a second name after a pause continues the plan at that binding
for both a `new` type and a record.

Before planning local cleanup, [owner_callee](lent_owners.lyr) checks
the declaration behind `(enter) p` and `p |> (enter {a := payload})`.
It looks through plain parentheses and applications with only explicit
type arguments. A possible local shadow or a value argument, as in
`p |> (f x)`, stops the search before any links change.

Once the callee is known, `take_callee` moves the inner type arguments
ahead of the outer arguments. The pipeline still evaluates its input
first. Vacated applications and parentheses become empty groups because
[check_owner_sites](destructors.lyr) scans the whole arena and would
otherwise see an extra use of the factory.

The same search covers `(enter) (payload (u32 1))` and
`some (payload (u32 1)) |> (enter)`. In the pipeline, `plan_bindings`
must still visit `some` to see it take the payload. Keep the construction
in its original slot and allocate only the surrounding parentheses.
A borrowing call instead needs the original slot for the scope that
binds the temporary, as in [RUN.PROG.839 and 840](../.x/tests/evaluation/programs/unnamed_owners.lyr).
With [an explicit loan](../../tests/soundness/ownership/destructor_fresh_loan.lyr)
the caller still owns the temporary. Keeping the stage grouped lets
the checker diagnose a loan that would escape in the stream.

Cancelling at the first pause after `enter` runs the stream destructor
before the payload in its buffer. Once the buffer moves to a later binding, that
binding ends first on cancellation, return or failure. The
[package test](../build/tests/mixed.lyr) checks both orders in the
interpreter and in a separately compiled native program.
If the [callee fails after a pause](../../tests/soundness/ownership/destructor_fresh_stage_twin.lyr),
dropping the input logs once before the handler returns. Omitting
[`log` from the caller](../../tests/soundness/ownership/destructor_fresh_stage.lyr)
is an effect error.

## An owner that a call borrows

`look (file 3)` for a `look : ref file -> u32` leaves the owner with the caller, and the
call [ends it](../.x/spec/26-destruction.md#borrow-checking). [lent_owners.lyr](lent_owners.lyr)
gives it a name in front of the plan of the locals, as in `(let t := file 3; look t)`. So
its drop runs behind the call, also when the call fails, and two owners of one call end in
reverse order. All later stages see an ordinary local.

This needs a function of the program with a written type, whose result cannot hold this
loan.
The constructor or a function of the program makes the owner. Each can come from another
module, by path or under the new name of an import. An input `ref a` borrows an owner of
any type. A result of type `b` counts as one without this loan, since only what arrives as
`b` can be in it. Only names and literals may stand in front of it, since they
would run after it now. Behind a name the owner must write no place, as in
`both n (set n)`, and what makes it no `async`, since another task could write there. A
call that suspends keeps the owner in its frame, so a lost race ends it. Everything else
stays `unsupported destructor`. See
[RUN.PROG.833 to 843](../.x/tests/evaluation/programs/unnamed_owners.lyr) and the attacks
`unnamed_owner_*` in [tests/soundness/ownership](../../tests/soundness/ownership).

In `look (view (file 3))` for a `view : ref file -> ref file` the owner lives to the end
of the expression around. [lent_ends.lyr](lent_ends.lyr) puts the name in front of that
one, as in `(let t := file 3; look (view t))`. The expression is the value of a binding
or an assignment, a step, a body, a guard, or the right side of `∧` and `∨`. The way
from there to the owner goes through arithmetic, calls and the subject of a match, whose
owner lasts through the arms. A call on its left runs first, so it gets a name in front
of the owner: `other () + look (view (file 3))` becomes `(let a := other (); let t :=
file 3; a + look (view t))`, and `both (view (file 3)) (view (file 4))` names both
owners and the first view. Such a call has a written type without type parameters in its
result. Sums, differences and products with one get a name as well. Anything else than
that, a name or a literal on the left is not supported yet, nor is a call that writes a
place while a name in front of it may read it. A field of a result counts as well, as in
`look (hold (file 3)).at`.

[lent_types.lyr](lent_types.lyr) tells from the written types whether a result can hold
the loan that an input takes of its owner:

| Result | Holds the loan of an input |
| --- | --- |
| `ref t` without a region | of any type `ref u` |
| `ref {r} t` | of type `ref {r} u` with the same name, and no other |
| `option`, `result`, `box`, `vec`, a tuple | if one of its parts can |
| a type of the program | if one of its arguments, fields or payloads can |
| a type parameter | never that of a `ref t` |
| a function, or a type from elsewhere | not known, so the call stays unsupported |

So in `look (pick (file 3) (file 4))` with `pick : ref {r} file -> ref {q} file -> ref {r}
file` the second owner ends with `pick` and the first one behind `look`. With the loan of
the second one in the result, the first owner would have to end before one that is made
later. No nested scopes say that, so it stays unsupported. See
[RUN.PROG.801 to 813](../.x/tests/evaluation/programs/unnamed_kinds.lyr).

The body of a `future` is such an expression, too. In `future (slow (view (file 3)))` the
owner is made at the first poll and belongs to the state of the future. It ends with the
result, with a failure or when the future is cancelled, and a future that nobody polls
never makes it. See [RUN.PROG.880 to 883](../.x/tests/evaluation/programs/unnamed_futures.lyr).

So is the body of a [lazy input or local](calls.md#lazy-inputs). In `pick ready (look
(view (file 3)))` only `force` makes the owner, which ends before `force` returns, also
when the body fails. The row of the input needs the effects of the destructor. The
parse filter writes the clause around such a body behind the nodes of the source, so the
search for these expressions covers all nodes that it made. See
[MEM.BORROW.799 to 808](../.x/tests/ownership/borrows/unnamed_lazies.lyr).

The input of a pipeline is lent in the same way, as in `file 3 |> look` or `open 3 |> view |>
look`. It runs before the other inputs of its call, so it ends behind their owners, and nothing
has to stand on its left. A stage that is a function of the unit becomes the call before the
plan of the locals, and any other one later in [parse.lyr](parse.lyr).

When a fresh nominal owner (from its constructor or a planned factory) is lent
directly to a partial application of a declared function, as in
`let f := add (file 40);`, [`call_keeps_owner`](owner_calls.lyr)
accepts the construction and `supply_call`/`partial_cleanup` in
[cleanup_effects.lyr](cleanup_effects.lyr) propagate the destructor's drop bits
(`/ log` or `/ log, alloc`) onto the returned arrow (refusing non-quiet destructors
such as `/ state` or `/ alloc`). Dropping `f` uncalled or completing `f`—including
multi-argument and piped calls stepping through an intermediate logging-drop arrow via
`note_called_drop` in [writes.lyr](writes.lyr) and [candidates.lyr](candidates.lyr)—
charges those drop bits. `mark_returned_logging` leaves the returned arrow of a `/ log`
non-higher-order factory open while its body is checked so only factories that actually
return a logging-drop arrow keep those bits after `close_spine` (rejecting pure sinks
and `/ log`-only callbacks for `/ log, alloc` drops), while ordinary `/ log` factories
stay plain. See [MEM.BORROW.749–750, 798 and
809–812](../.x/tests/ownership/borrows/unnamed_kept.lyr),
[MEM.BORROW.813–816](../.x/tests/ownership/borrows/partial_owners.lyr) and
`destructor_partial_factory_*` and `destructor_callback_log_alloc` in
[tests/soundness/ownership](../../tests/soundness/ownership).

## Array elements

For `let xs := [a, file 2]`, [the filter](owned_arrays.lyr) marks
the fresh construction and recognizes the move of `a` into the literal.
A sequence may do work before its last expression gives the element.
The ordinary use checker consumes each input. Reading `xs[i]` still lends
a noncopying value. The checker still reports `unsupported destructor`
when a local `drop` hides the destructor of the element type during
construction. An unrelated array has no such restriction.
See [the shadowing case](../../tests/soundness/ownership/destructor_array_shadow.lyr).

During construction each completed element has its own cleanup. A failure
or cancellation drops only that prefix, last to first. Once a prefix exists,
[the checker](arrays.lyr) charges its destructor effects if a later element
can suspend or leave early, even when the function returns the finished array.
See [partial arrays](../.x/tests/evaluation/units/partial_array.lyr)
and [resumption](../.x/tests/evaluation/units/array_resume.lyr).

On success the array takes over all the elements. Its last owner drops them
in reverse order. Moving the array transfers the cleanup and changes its
position among live owners. The [native block](../generate/arrays.md#values)
carries the drop tag, including for elements wider than one word.
See [moves and exits](../.x/tests/evaluation/units/array_moves.lyr)
and [loans and effect rows](../.x/tests/evaluation/units/owned_collections.lyr).

## Vec elements

[owned_vecs.lyr](owned_vecs.lyr) starts at a local initialized by
`mut (vec.empty_in r ())`. It bounds the number of live elements by
counting straight-line pushes of fresh owners of a direct `new u32` type.
It accepts measurements and discarded pops, and refuses to plan if any
other expression names the vec. The [generator of a
unit](../generate/vecs.md) ends an element by its type, including a `new`
type or a record with a destructor
([lacking_destructor.lyr](../../tests/compiler/placement/values/lacking_destructor.lyr)).

Any other insertion keeps the element in the vec: a pop that escapes, a
truncation, a transfer to another binding, growth in a loop, and `write`
or `put` through a tail guard. There the plan marks only the call as the
[holder](owned_locals.lyr) of the new owner, or of the local that moves
into it. The evaluator and Coda end what a vec or a guard holds by its
type, the last element first, and the checker counts the effects of the
destructor where the vec may end
([vec_takes_owners](../../tests/compiler/coda/next/owned_cleanup_programs.txt),
[destructor_vec_quiet_push.lyr](../../tests/soundness/ownership/destructor_vec_quiet_push.lyr)).
A new owner in `box`, or a push inside an arm that moves an outer local,
still has no plan.

Every push whose result is discarded becomes a match. Only its error
arm calls the declared destructor on the returned element. A discarded
pop calls it on `some`. One more such pop per possible push runs at scope
exit. Popping an empty vec yields `none`, so an early failure, a
refused push or a previous pop cannot cause a double drop. Reallocation
transfers existing elements without running any of those calls. The
vec binding releases the buffer last.

The [member names](../syntax/vec_members.lyr) are shared by the parser,
checker, evaluator and generator. The checker verifies that every marked
call still resolves to the prelude and that every drop names the declared
destructor. [RUN.UNIT.350–357](../.x/tests/evaluation/units/owned_collections.lyr)
check both the log order and the independent native buffer events.
