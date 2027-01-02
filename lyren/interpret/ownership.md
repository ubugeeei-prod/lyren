# Ownership at run time

How the [reference evaluator](README.md) moves, lends, and drops values.

## Moves, loans, and drops

Owners (`new` values, [boxes](storage.md), counted handles, cells, arrays/records
holding owners) move; plain records copy and never drop (determined dynamically by value
contents here, statically by type in the checker). Each call frame drops remaining owned
bindings in reverse acquisition order; views never drop.

- **Custom destructors.** For a [custom
  destructor](../elaborate/declarations.md#destructors), the callee acquires its input
  before any local (even for `_`) and calls `drop` after locals end, before returning or
  unwinding. Forwarding transfers the duty; pre-transfer failure leaves cleanup with the
  caller. Implicit `attempt` preserves the original payload in `err` even with multiple
  failure types. A record normally gets its resource from the name that holds it.
  For a direct transfer, [take_record](counts.lyr) gives it one at most once.
  A vec or channel takes a marked construction. A [generic call](../elaborate/owned_paths.md#published-field-moves)
  can take a fresh record without that mark. The evaluator checks for a destructor
  on the record declaration and remembers the answer. Both an immediate argument
  and a [resumed argument](pauses.lyr) pass through [bind_call_input](letters.lyr)
  once the value is ready. A
  [planned call on fields](../elaborate/owned_paths.md#moving-a-field) is the end of its
  owner: `end_by_fields` disarms the resource first, and the other fields drop alone.
- **Argument passing & temporaries.** `ref`/`mut` inputs borrow places as views; other
  inputs move. Temporaries lent to `ref`/`mut` (or enclosing a lent
  [part](#parts-of-temporaries)) belong to the callee's frame, but drop
  behind the inputs that moved into it. A lent
  number or truth value lasts until the body around the call ends, as [Chapter
  26](../.x/spec/26-destruction.md) says, so a partial application may keep it, see
  [kept_numbers.lyr](kept_numbers.lyr). If a returned loan keeps another temporary
  alive, checker `E` answers let
  [lasting.lyr](lasting.lyr) bind it around the enclosing expression. Implicit inputs
  (`{e : effect}`, `{f := option}`) take/pass no values.
- **Type letters & braced loans.** In `apply size h`, the evaluator infers loan passing
  for type letter `a` from earlier arguments (kept for up to 32 remaining inputs in
  partial applications; braced names work alike). For explicit braced loans (`{a := ref
  t}`, `{f := (| t -> t)}`) on single-clause declared functions, checker-marked shared
  loans run when all other arguments are marked loans, declared functions, or ownerless
  closures (re-checked per call:
  [letter_hidden.lyr](../../tests/compiler/execution/cases/letter_hidden.lyr),
  [letter_owning.lyr](../../tests/compiler/execution/cases/letter_owning.lyr); partial
  apps with `<= 32` uniform-parameter inputs work via [letters.lyr](letters.lyr),
  [letter_waiting.lyr](../../tests/compiler/execution/cases/letter_waiting.lyr); else
  `unsupported 2`; see
  [letter_written.lyr](../../tests/compiler/execution/cases/letter_written.lyr),
  [letter_identity.lyr](../../tests/compiler/execution/cases/letter_identity.lyr)).
  Where no argument shows the loan (`some h`, `same h`), checker `E` marks `h`
  ([RUN.UNIT.318–329](../.x/tests/evaluation/units/lent_owners.lyr)).
- **View liveness & exclusivity (`invalid 5`, `invalid 6`).** Using a view (including
  via option/cell) after its owner dropped is `invalid 5`. A `mut` input requires
  exclusive access at call start: aliasing another input (`append stream stream`), an
  active outer pending loan (`reserve stream (refill stream)`), a sibling closure/future
  capturing a read of it ([lending walk](captures.md) excludes labels and shadowed
  locals; ambiguous cases stay `unsupported 5`), or an unawaited future of the caller
  (`match future (size h) with | pending -> (bump h; pending.await)`) is `invalid 6`.
  Moving a place under a pending loan (`reserve h (close h)` in `idle_reserve.lyr`:
  `rejected ownership@324` / `invalid 6@324`) or an unawaited future reader is also
  `invalid 6`. Top-level owning values initialize once, always lend, never drop (moving
  = `invalid 1`; `mut` = `invalid 6`).
- **Returning & storing loans.** Returning/matching a view yields a non-dropping loan
  (also for owning fields `p.file`). Moving a field out of a local leaves remaining
  fields to drop at scope exit; overwriting refills without dropping (`unsupported 1` in
  units naming `ptr.from_mut`). Options store shared owner loans, exclusive number/bool
  loans, or array loans; `ok`/`err`/`inl`/`inr` store shared owner loans; loans in
  fields, cells, representations, or `main`'s value are `unsupported 3`.
- **Containers, handles, concurrency.**
  - *Closures & futures:* run in their own frame (drops attributed to caller); unused
    captures in a run drop on exit. See [captures](README.md#captures).
  - *`join` / `race`:* run children in input order to completion or
    [turn](#turns-of-children); failure or winning `race` drops held results/losers in
    input order ([chapter 29](../.x/spec/29-concurrency.md#closing-and-publication));
    unawaited groups drop right-to-left.
  - *`with scope` / `spawn`:* `with (scope n)` evaluates `n` and uses 1 worker. Awaiting
    a pending task drains prior tasks in spawn order; scope exit runs leftover tasks;
    dropping a handle does not cancel its task (result drops immediately). Scope/task
    failure cancels pending tasks in spawn order (uncatchable by inner `attempt`; inner
    scopes drop first).
  - *Counted handles & cells:* `rc.view`/`arc.view` return a shared loan without
    changing refcounts; last strong release drops payload even with weak handles alive.
    `cell` and `atomic` move and drop contents on drop/`cell.set` (single-threaded
    sequential semantics per [chapter 22](../.x/spec/22-memory.md)).
  - *Array loans:* marked sharing records ([array_loans.lyr](array_loans.lyr)) never
    copy so writes propagate through aliases, arms, tuples, options, letters, and
    returns (writing a non-place wrapped array like `put (some ys)` is `unsupported`).
  - *Sums, results, products, nesting:* sums and `result` own payloads and take bound
    payloads out on match; products evaluate left-to-right and drop right-to-left (`|
    (x, _) z -> 3` drops `z`, `x`, unnamed;
    [RUN.UNIT.053](../.x/tests/evaluation/units/products.lyr)). Nesting `> 64` levels
    hits `limit 7` (constructor payload, product, record, array, box, owning
    closure/future/partial app = 1 level; each `n` levels reduces eval depth by `ceil(n
    / 2)`).
- **Matches & guards.** Subject binds to a hidden owner (or view if lent); arm patterns
  bind views while testing (numeral patterns compare sign + all words; unreadable
  literals like `0x1p64` give `unsupported 1` when tried). Guards record an entry and
  leave owners intact on failure; on success, views promote to owners (extracting owning
  record fields per chapter 26, e.g. TYP.MATCH.025) and unclaimed parts drop after the
  match. `mut t` patterns copy ancestor records unless `ptr` is used
  ([lent_patterns.lyr](lent_patterns.lyr); `option (mut u32)` binds the stored loan in
  [RUN.UNIT.315–317](../.x/tests/evaluation/units/passed_places.lyr)). After `main`
  returns, its value drops and every resource must have dropped exactly once.

## Parts of temporaries

`peek [box 1, box 2][0]` (or `[[box 1], [box 2]][1][0]`, `(made ()).right`) lends a part
while [lent_parts.lyr](lent_parts.lyr) records the outermost temporary so whoever ends
the borrow (callee frame, failing sibling arg, or `vec.len`) drops the whole container
once ([RUN.UNIT.358–366](../.x/tests/evaluation/units/lent_parts.lyr)).
- Non-owning parts copy (whole drops immediately after read, or after call for `ref`
  inputs); out-of-bounds indices drop the array before raising `bounds`.
- Partial applications own the temporary for lent owners (non-owning parts copy and drop
  immediately). `vec.view`/`vec.append` on a temporary-array vec is `unsupported 3`.

## Turns of tasks

`give_turn` ([host.md](../elaborate/host.md)) yields a task to the back of its scope
queue ([RUN.UNIT.169](../.x/tests/evaluation/units/turns.lyr); no-op outside a scope).
Completed tasks return immediately; awaiting a pending task runs queued tasks until done
(new tasks start; first yielded task ends the round); body `give_turn` gives each
waiting task one turn; body exit drains remaining tasks. Failure unwinds paused tasks
innermost-first and drops waiting tasks in spawn order (merging up to 2
increasing-address runs in [tasks.lyr](tasks.lyr) or scanning for oldest;
[RUN.UNIT.653](../.x/tests/evaluation/units/task_paths.lyr)).

Nested scopes inside tasks keep their own queues and yield pending rounds to enclosing
queues ([RUN.UNIT.462–472](../.x/tests/evaluation/units/task_turns.lyr)); scopes opened
by called functions yield nearest-first while lexically nested handle races poll
participants directly ([RUN.UNIT.512](../.x/tests/evaluation/units/task_results.lyr),
[scope_calls.lyr](../.x/tests/evaluation/units/scope_calls.lyr)).

To match [native order](../generate/turns.md), [pauses.lyr](pauses.lyr) unwinds and
rebuilds tree-walk frames across supported suspension points:
- **Reuse & receivers:** Resuming consumes a pause (reusing frame descriptions/retained
  owners unless tail-calling,
  [RUN.UNIT.677–678](../.x/tests/evaluation/units/scope_calls.lyr); timer polls reuse
  saved bindings if unchanged without moves/arenas/pointers,
  [RUN.UNIT.679](../.x/tests/evaluation/units/times.lyr)). Await receivers can pause
  before handing off to the resulting future/group/task
  ([RUN.UNIT.690–695](../.x/tests/evaluation/units/await_turns.lyr)).
- **Expressions & writes:** Both infix operands (propagating right-side width,
  [RUN.UNIT.176](../.x/tests/evaluation/units/turns.lyr); short-circuit `&&`/`||`,
  [RUN.UNIT.473–479](../.x/tests/evaluation/units/operand_turns.lyr)), unary `!`/`~`
  ([RUN.UNIT.655–658](../.x/tests/evaluation/units/operand_turns.lyr)), postfix `?`
  ([task_split_failures](../../tests/compiler/coda/next/task_programs.txt)), local/field
  writes (resolving target on success,
  [MEM.PLACE.223–230](../.x/tests/ownership/places/empty_cancel.lyr)), indexed writes
  (pre-checked index; nested writes re-resolve target,
  [RUN.UNIT.669–675](../.x/tests/evaluation/units/index_turns.lyr)), `mem.replace`
  values ([MEM.PLACE.314–316](../.x/tests/ownership/places/empty_cancel.lyr)),
  single-payload prelude calls (`some`, `u8`, `log`, `fail`,
  [RUN.UNIT.659–663](../.x/tests/evaluation/units/payload_turns.lyr)), direct
  nominal constructor arguments (the owner starts only when the argument
  returns, [RUN.UNIT.183–189](../.x/tests/evaluation/units/partial_array.lyr),
  [RUN.UNIT.222–229](../.x/tests/evaluation/units/array_resume.lyr)), by-value
  positional declared-function args (not pipelines, reordered, borrowed, or closure
  calls, [RUN.UNIT.664–668](../.x/tests/evaluation/units/calls.lyr)), tuple/array
  literals ([MEM.PLACE.290, 297](../.x/tests/ownership/places/iteration_parts.lyr),
  [RUN.UNIT.369–370](../.x/tests/evaluation/units/owned_collections.lyr)), and `attempt`
  scopes ([MEM.PLACE.292–297](../.x/tests/ownership/places/iteration_parts.lyr)).
- **User-defined handlers:** Body pauses save handler inputs and post-`k` continuations
  (run newest-first on return; cancellation cleans up body under handler before dropping
  inputs/continuations,
  [EFF.HANDLE.859–866](../.x/tests/effects/handlers/meetings.lyr)). Answer clauses and
  post-`k` work can pause under outer handlers/providers/scopes
  ([EFF.HANDLE.867–876](../.x/tests/effects/handlers/answers.lyr)). Once a continuation
  starts, its call owns the captures. It drops
  [what remains](../../tests/compiler/execution/cases/waiting_box.lyr)
  on return or [cancellation](../../tests/compiler/execution/cases/waiting_turn.lyr).
  A clause gives up a turn of the computation that asked, so tasks of the scope around
  the request go on also where the handler stands outside of it; a nested scope gives
  them a round, then pauses itself
  ([EFF.HANDLE.941–948](../.x/tests/effects/handlers/bodies.lyr)).
  Shared handlers
  queue waiting requests with copyable inputs
  ([EFF.HANDLE.877–883](../.x/tests/effects/handlers/requests.lyr)) or a single
  [retained box](../elaborate/retained_inputs.lyr) (`share_answers` in
  [requests.lyr](requests.lyr),
  [EFF.HANDLE.886–894](../.x/tests/effects/handlers/owned.lyr)) or [replaced
  box](../elaborate/handlers.md#turns-of-a-clause) tracked through moved first-parameter
  chains ([EFF.HANDLE.917–918](../.x/tests/effects/handlers/chains.lyr),
  [EFF.HANDLE.899](../.x/tests/effects/handlers/replacements.lyr)). For a [pending
  replacement](../.x/tests/effects/handlers/pending.lyr), the queue keeps a hold on the
  original box across repeated pauses: a cancelled product drops completed components as
  usual except a held input stays with the queue, released only when a successful answer
  returns a distinct box (and the payload must have no ownership of its own).
  Any other clause takes the boxes of its handler as owners. At cancellation
  [kept_owners.lyr](kept_owners.lyr) marks each box that the handler had, and the ones
  that the unwinding reaches come back ([EFF.HANDLE.949–951,
  966–972](../.x/tests/effects/handlers/cancelled_owners.lyr)). If the clause had lost
  one, whatever asks the handler for its inputs next is `unsupported 2`.
- **Unsupported pauses:** other arguments, guards, indices, traced writes, synchronous
  destructors, deferred descriptor closes, shared handlers with moving inputs other than
  [boxes](../elaborate/handlers.md#turns-of-a-clause) or
  non-returning operations, and in-construction values holding an arena (bound arenas
  may wait).

### Times

`pass_time` suspends until a virtual deadline ([loops.lyr](loops.lyr)); the clock
advances to the next deadline only when all tasks wait
([RUN.UNIT.236](../.x/tests/evaluation/units/times.lyr); ties break by input order;
inside submitted tasks the queue reaches the old tail first). `async`
`run_command`/`pour_file`/`take_text` take recorded answers then pause like `pass_time 0
0` ([EFF.HOST.051](../.x/tests/effects/host/waits.lyr); `pour_file` writes its vec on
resume).

### Turns of children

`join`/`race` children run in input-order rounds ([joins.lyr](joins.lyr),
[RUN.UNIT.217](../.x/tests/evaluation/units/child_turns.lyr)), ending the round as soon
as the scope decides; one round is one parent turn (top-level task-only `join` awaits
sequentially).

- **Mixed groups:** [mixed join](../.x/tests/evaluation/units/turns.lyr) gives the first
  pending task's queue one spawn-order round (nested/cross-queue slots poll in place);
  [mixed race](../.x/tests/evaluation/units/task_races.lyr) gives local futures
  input-order turns and polls submitted tasks in place if none is ready. When a local
  future wins or fails, sibling spawned tasks release captures/frames/results and skip
  on later queue turns; a race starting with a task polls it in place
  ([RUN.UNIT.443–452](../.x/tests/evaluation/units/child_turns.lyr), [native
  turns](../generate/turns.md#children-that-pause)).
- **Task races & delayed cleanup:** Task-only races check completed results first, then
  poll in place in input order under each task's own scope handlers, cancelling losers
  before returning ([task_races.lyr](../.x/tests/evaluation/units/task_races.lyr),
  [task_results.lyr](../.x/tests/evaluation/units/task_results.lyr)). Pausing inside
  [delayed cleanup](../elaborate/results.md#delayed-cleanup) keeps the pause in the
  binding for the protected body or the work itself. Cancellation restores frames
  outside-in. It starts untouched work after releasing the inner scope or finishes
  the paused work before releasing the saved outcome. A call whose argument still waits
  has not started, so `drop_scope` and a failing `resume_argument` end its arguments in
  reverse order, as `finish_chosen` does
  ([EFF.TASK.060–072](../.x/tests/effects/tasks/unstarted_calls.lyr)). A parent
  encountering a failed child while yielding or awaiting runs that cleanup immediately.
  A sibling's error remains with the parent even when the interrupted body could raise
  the same type
  ([RUN.UNIT.331–342](../.x/tests/evaluation/units/cancellation.lyr),
  [803–815](../.x/tests/evaluation/units/deferred_owners.lyr),
  [891–905](../.x/tests/evaluation/units/deferred_turns.lyr)).
  During [a timer wait](../.x/tests/evaluation/units/timer_cleanup.lyr),
  `finish_work` isolates the cancelled frame from the old queue. A new
  request waits in the body. An existing request keeps its deadline
  through `finish_turns` and `go_on_turn`. Both paths advance the same
  test clock before the parent can publish a result.
  [drop_attempt](handlers.lyr) checks only a new failure from closing
  its protected body. A matching handler drops the abandoned result
  without resuming the continuation. The synthetic attempt before
  a transfer only delays propagation. See
  [RUN.UNIT.937–952](../.x/tests/evaluation/units/cleanup_handlers.lyr).
  A race holds the selected value apart from the losing slots until their
  work ends. [deliver_winner](joins.lyr) drops it on a new cleanup failure.
  When [cancel_task](tasks.lyr) first raises that failure it also marks
  the task's own scope as failed. An attempt inside the scope still
  catches a local sibling's earlier failure. See
  [RUN.UNIT.985–999](../.x/tests/evaluation/units/task_cleanup.lyr).
  [enter_receiver](frames.lyr) marks the destructor receiver before
  a tail call moves the bindings into the reused frame. Otherwise its
  release runs the destructor a second time. See
  [EFF.TASK.920–923](../.x/tests/effects/tasks/tail_drops.lyr).
  [poll_work](pauses.lyr) saves the continuation before polling a parent
  queue so a failing task still leaves the remaining work to run
  ([906–920](../.x/tests/evaluation/units/cleanup_failures.lyr),
  [921–936](../.x/tests/evaluation/units/cleanup_turns.lyr)).
