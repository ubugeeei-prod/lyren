# Turns of tasks in native code

Tasks calling `give_turn`, `pass_time`, waiting [connection
operations](../elaborate/host.md#connections), or `async`
`run_command`/`pour_file`/`take_text` ([host ops](../elaborate/host.md)) suspend in the
same order as the [evaluator](../interpret/ownership.md#turns-of-tasks). Units and
functions without pauses emit none of this machinery.

## Functions that pause

Because S0 cannot suspend mid-function, a pausing callee returns status `3` with a frame
holding its bound variables, child frame, and suspension point number (unit calls
outside scopes keep status/child in the check; [later
frames](../../.x/bench/retries.md#pauses) need neither). [resumes.lyr](resumes.lyr)
replays to each point and reloads variables; consecutive unit calls share a replay and
tail-call the same check/continuation. `resume` dispatches by point number; tail calls
forward the callee's frame directly for constant-space pausing loops.

`settle_pauses` propagates pauses from callees to callers after typing; pausing
functions must fit in one frame without [parts.lyr](parts.lyr). Open
[handlers](../elaborate/handlers.md#in-native-code) store their link in the frame,
restoring the caller's link on pause and reinstalling the child's link on resume or
cancel.

## Loop parts

A [loop](parts.md#loop-states) runs in its own part sharing point numbers with its
caller. [iterations.lyr](iterations.lyr) saves caller bindings/groups/matches and binds
captures + loop state; `next` tail-calls the part; [resumes.lyr](resumes.lyr) keeps only
the active point on replay. On pause, the caller saves its frame pointing to the part's
frame (move-tracking cells stay live until return/failure); cancellation unwinds the
child first (cleaning up both partial next state and remaining current state). Inside
`scope`, the part captures and drives the queue
([iteration_turns.lyr](../.x/tests/ownership/places/iteration_turns.lyr)). When a loop
ends `let _ := with attempt;`, [handlers.lyr](handlers.lyr) clears the function's
last-step flag so returning arms let the handler wrap the result
([MEM.PLACE.298–299](../.x/tests/ownership/places/iteration_parts.lyr)).

## Tasks that pause

When a task or scope body may pause—or when a match arm, `attempt`, or `with alloc`
[spawns/awaits a task](../.x/tests/evaluation/units/task_paths.lyr)—scopes keep runtime
queues in the machine. Only taken paths enqueue frames; match-selected futures carry
their [dispatcher](dispatch.lyr) tag and captures; awaiting in one arm leaves the task
pending in others.

- Children run under the enclosing scope's provider and failure handlers (an inner
  `attempt` catches only its own body; child failure still ends the scope even when
  awaited inside `attempt`; [tasks.lyr](tasks.lyr) retains the callee through await and
  `note_submissions` accounts for effects at scope exit; local `join`/`race` children
  use await-site handlers; see
  [task_provider.out](../../tests/compiler/placement/values/task_provider.out)).
- Local [providers](runtime.md) open across a pause store their handle in the frame and
  close on resume-exit or cancellation.
- On task failure, remaining frames unwind in spawn order with an uncatchable failure.
- [queues.lyr](queues.lyr) marks functions called inside scope bodies or reachable from
  spawns/local children so nested scopes suspend their own queues, stopping at the old
  tail to avoid starving outer peers
  ([task_turns.lyr](../.x/tests/evaluation/units/task_turns.lyr)). Both queue kinds take
  ready results without polling new siblings, while actual waits give fresh siblings
  their first turn ([scope_calls.lyr](../.x/tests/evaluation/units/scope_calls.lyr)).

## Selected handles

When a match selects a spawned task, [queues.lyr](queues.lyr) returns the queue link as
one owned word typed with the shared scope and result type; `.await`, `join`, and `race`
read that link directly. `attempt` can hold a link in `ok` (dropped unopened only on
success, leaving the task queued until scope exit;
[task_handles.lyr](../.x/tests/evaluation/units/task_handles.lyr),
[futures.md](../../tests/compiler/placement/futures.md)).

## Tasks for the scope of a caller

A function that [submits to its caller's
scope](../elaborate/recursion.md#tasks-for-the-scope-of-a-caller) takes the number of that
scope at `machine_lent` as its first statement ([submissions.lyr](submissions.lyr)). The
caller writes it right before the call, also in front of a tail call. No other way into
such a function exists, so `check_lent` refuses a start as a task, a clause or `main`. For
awaits, groups and attempts in the function the scope is one more open scope around it.

- What the tasks fail with is noted for each function apart from its own failures. It joins
  those of the code around the scope, not those of an attempt around the call.
- A wait in the function gives the queue one round and pauses. `lent_wait` says so at
  `machine_lent`, and the scope then goes on without a round of its own. So does the await
  of such a task in a scope that the function opens itself. A `give_turn`, or any other
  pause in there, leaves that round to the scope. The order is that of the evaluator
  ([submitted.lyr](../.x/tests/effects/tasks/submitted.lyr)).

Only a program with such a wait has these helpers.

## Returned groups

Functions and `attempt` return local `join`/`race` groups by packing child captures into
a product (rebuilt at `.await`; nested groups travel inside parents even without
owners). In matches where corresponding children have differing code, local children
carry a [dispatcher tag](stored.md#arms-that-give-different-functions) + captures (arm
calls bind first) and submitted children carry their [queue link](#selected-handles);
arms must agree on operation, labels, child result types, and submitted scopes.

- Copyable children try [ordinary places](stored.md) first, retrying with per-child
  widths if a capture fails to fit or total exceeds 40 words
  ([RUN.UNIT.643–644](../.x/tests/evaluation/units/task_results.lyr) carry 4 words
  across a pause and fit 11 empty children in 11 words; no retry record spent when
  already fitting). [Widths](widths.lyr) can be collected together for
  adjacent independent functions. The [replay probe](../../.x/bench/retries.md)
  compares their finished output with a separate pass per request.
- Owning children try concrete groups first, then tag via [one_of.lyr](one_of.lyr)
  ([MEM.SHARE.613–616](../.x/tests/ownership/sharing/joins.lyr): 616 uses 0 words for 10
  empty same-function children). [Selected children](queues.lyr) move once;
  [dispatch.lyr](dispatch.lyr) groups by width/result type so one slot can hold `arc` on
  one arm and `box` on another.
- Differing tagged widths retry with per-position max widths (zero-padded; 0-capture
  slots take 1 tag and no drop; [631](../.x/tests/ownership/sharing/contents.lyr) and
  [632](../.x/tests/ownership/sharing/race_captures.lyr) use 13 of [40
  words](products.lyr)). When tagged arms disagree, [one_of.lyr](one_of.lyr) measures
  all remaining arms before retrying (so
  [RUN.UNIT.645](../.x/tests/evaluation/units/task_results.lyr) uses 12 of 32 [retry
  records](taken.lyr) across 6 matches; see
  [625–626](../.x/tests/ownership/sharing/join_slots.lyr),
  [633](../.x/tests/ownership/sharing/contents.lyr)).
- Unopened groups and [pre-first-poll cancelled frames](resumes.lyr) drop actual
  captures by tag ([holders.lyr](holders.lyr)); paused children own their own cleanup
  ([617–618](../.x/tests/ownership/sharing/join_slots.lyr), [619–620,
  627–629](../.x/tests/ownership/sharing/race_captures.lyr),
  [630](../.x/tests/ownership/sharing/contents.lyr),
  [RUN.UNIT.593–616](../.x/tests/evaluation/units/group_values.lyr)).

## Children that pause

Local `join`/`race` futures owning [counted handles](counts.md) push onto the unwind
stack while assembling and pack via `keep_group` ([joins.lyr](joins.lyr); dropping
before `.await` drops children right-to-left). When a `join` child or first `race` child
may pause, `join_run` polls unfinished children in round-robin, returning status `3`
with the children block as frame.

- **Cleanup & drop rows.** [Closing a
  join](../.x/spec/29-concurrency.md#closing-and-publication) on failure/cancellation
  drops slots in argument order (non-pausing joins use reverse unwind entries; pausing
  joins store `1 + drop_row` in word 2, cleared by `child_pair`, and `drop_child_result`
  in [runtime_counts.lyr](runtime_counts.lyr) compacts word 7 + words 9+ in place;
  [joins.lyr](../.x/tests/ownership/sharing/joins.lyr),
  [contents.lyr](../.x/tests/ownership/sharing/contents.lyr)). A non-pausing first
  `race` child runs directly and drops losers in argument order
  ([races.lyr](../.x/tests/ownership/sharing/races.lyr)).
- **Submitted tasks.** Unwind stack holds task ID until consumed; `task_cancel` marks
  done and unwinds pending frames; races poll their first task in place; dropping a
  handle alone lets the task run. [Spawned owning
  results](../.x/tests/evaluation/units/task_results.lyr) always use the queue (last
  word = `1 + drop_row`, word 6 = abandoned; `drop_task_result` copies the result to a
  temporary row to keep queue links intact;
  [RUN.UNIT.443–452](../.x/tests/evaluation/units/child_turns.lyr),
  [count_submitted.lyr](../../tests/compiler/program/count_submitted.lyr)).
- **Task races.** [task_races.lyr](../.x/tests/evaluation/units/task_races.lyr) keeps
  task IDs in input order across open scopes, checks completed results before polling,
  polls under each task's own scope handlers, stops at first report, and yields
  unfinished rounds to the enclosing queue.
- **Delayed cleanup & descriptor close.** For [delayed
  cleanup](../elaborate/results.md#delayed-cleanup), [locals.lyr](locals.lyr) emits
  next-binding work before testing cancellation `w` and the scope's failure flag.
  An interruption in the body leaves the result uninitialized. Its words can hold
  a sibling's error. A resume point in the work means the result is live and
  unwinds after the work. The resumed turn finishes with cancellation masked.
  Subsequent turns in this work yield only when the caller can still poll
  ([RUN.UNIT.803–815](../.x/tests/evaluation/units/deferred_owners.lyr),
  [891–905](../.x/tests/evaluation/units/deferred_turns.lyr)).
  For [immediate local awaits](../.x/tests/effects/tasks/cleanup_await.lyr)
  in this work, [futures.lyr](futures.lyr) emits the body in the same
  frame. Each turn therefore sees the same cancellation state. There is
  no extra child to poll after the parent stops scheduling this frame.
  A [timer in mandatory work](../.x/tests/evaluation/units/timer_cleanup.lyr)
  keeps its original request. After cancellation, `work_step` polls that
  request with cancellation masked until the driver reports its deadline.
  A new timer still submits once. A nested queue marks work with mode 2
  so a failed queue saves the first error and drains the current request
  without starting another task. Normal polls still give peers a turn.
  A save made for one poll stays out of the frame. On resume, `go_on`
  saves the current failure again. This keeps the slots of [locals acquired
  by the work](../.x/tests/effects/tasks/cleanup_locals.lyr) in the same
  order on every path. Nested drops finish before the outer work
  restores the saved failure and reports cancellation.
  On a cancelled poll, [open_wrappers](pauses.lyr) reinstalls the
  selectors of explicit attempts around the stop. The last cleanup
  word links the selectors, innermost first. Only an attempt entered
  with an empty race slot can take a new failure. The first error stays
  in that slot until every child of the protected group has finished.
  On the way out, [finish_failures](raised.lyr) drops a matching payload
  and reopens the slot for the next failure. See the destruction order
  in [RUN.UNIT.734–736](../.x/tests/evaluation/units/task_cleanup.lyr).
  An attempt **inside** the work returns to that work as usual.
  See [RUN.UNIT.937–952](../.x/tests/evaluation/units/cleanup_handlers.lyr).
  For [fallible work](../.x/tests/evaluation/units/cleanup_failures.lyr)
  a successful race leaves the winner in its slot during a first pass over
  the losers. Only the first cleanup failure can replace that success.
  The decision at `machine_cleanup` is followed by the 14 payload words
  allowed by [lower_fail](failures.lyr) and the selector link. The type
  determines how many words the destructor reads. See
  [RUN.UNIT.737–750](../.x/tests/evaluation/units/wide_cleanup.lyr).
  If main returns the error in a result, [emit_claim](shown_arrays.lyr)
  passes every payload word to the destructor before reporting the value.
  When [an owned error](../.x/tests/evaluation/units/cleanup_payloads.lyr)
  moves there, `restore_work` returns a success tag for the child's cleanup
  result. Its unwind action then sees unit. Later errors keep their failure
  tags and the losing frames destroy their own payloads.
  [task_cancel](tasks.lyr) marks the submitting scope as failed only
  when its own cleanup fills the waiting slot. The existing task_past
  check then passes that failure through attempts inside the scope.
  [RUN.UNIT.985–999](../.x/tests/evaluation/units/task_cleanup.lyr)
  reverse the order of local and submitted losers and check both owners.
  For a task that fails during a [cleanup turn](../.x/tests/evaluation/units/cleanup_turns.lyr),
  the queue holds the reason and payload in a block until the work ends.
  The following turn skips polling that failed queue. [tasks.lyr](tasks.lyr)
  restores the original failure before unwinding the protected result.
  Fixed-descriptor close pushes `(fd, destructor)` onto the unwind stack, running once
  on return/request/failure/cancel while preserving pending errors/results
  ([EFF.HOST.075–076](../.x/tests/effects/host/cleanup.lyr)).

### Mixed groups

[mixed.lyr](mixed.lyr) gives submitted children frames referencing their original task
(local captures travel in the group product; inner groups rebuild before parent queue
lookup to prevent double polling). A trailing word tracks whether a
[join](../.x/tests/evaluation/units/turns.lyr) served the queue this round or a
[race](../.x/tests/evaluation/units/task_races.lyr) saw a pre-completed task; nested
groups sharing a queue poll tasks in place ([evaluator
order](../interpret/ownership.md#turns-of-children)). Cancelling calls `task_cancel`
once; task failure ends its original scope while local failure is catchable by an
enclosing `attempt`. Local children opening scopes yield/drain/cancel cleanly
([RUN.UNIT.502–506](../.x/tests/evaluation/units/futures.lyr),
[mixed_scopes.lyr](../../tests/compiler/program/mixed_scopes.lyr)).

### Nested groups

A nested `join`/`race` slot executes one inner round per parent turn
([RUN.UNIT.220](../.x/tests/evaluation/units/child_turns.lyr)). Word 1: `0` unstarted,
`1` paused, `2` result; word 3 bit 4 marks a group (pre-poll cancel drops captures
right-to-left; post-pause closes slots in argument order); low bits of word 3 give
result start (`6` option, `7` ordinary, skip for unit) and word 8 counts extra words
from 9+ (`take_join` in [joins.lyr](joins.lyr),
[RUN.UNIT.431–442](../.x/tests/evaluation/units/nested_turns.lyr)).

## Tasks that wait for the host

[`pass_time`](../elaborate/host.md) suspends with a request block as its frame;
[loops.lyr](loops.lyr) emits the event loop:
- Each [batch](../.x/spec/29-concurrency.md#commitment) sees uniform time/completions;
  poll order breaks ties; the loop blocks only after a progress-free round;
  awaiting/draining serves the old tail before a new round; handle races poll in place
  ([ties.lyr](../../tests/compiler/wasm/poll/ties.lyr),
  [handle_ties.lyr](../../tests/compiler/wasm/poll/handle_ties.lyr)); unlinking is O(1)
  ([RUN.UNIT.654](../.x/tests/evaluation/units/times.lyr)).
- Pluggable driver API: `driver_submit`, `driver_command`, `driver_file`, `driver_net`,
  `driver_ready`, `driver_wait`, `driver_finish`, `driver_cancel` (last two omitted in
  timer-only programs). One request word tracks pending descriptor/handle (`0` when
  complete).

| Driver | Target | Wait strategy |
| --- | --- | --- |
| [program_loop.lyr](program_loop.lyr) | Native user program | `epoll_wait` on Linux ([queue_process.lyr](../compiler/backends/native/queue_process.lyr)), fallback `poll` ([poll_process.lyr](../compiler/backends/native/poll_process.lyr)); polls OS every 4th active round while tasks remain runnable |
| [wasi_times.lyr](wasi_times.lyr) | [WASI command](../build/wasm.md#timers) | Host monotonic sleep (files always ready) |
| [wasi3_net.lyr](wasi3_net.lyr) | WASI 0.2/0.3 + [connections](#connections-in-a-command-of-wasi) | Host sleep on connections or clock |
| [runtime_trace.lyr](runtime_trace.lyr) | Tests / evaluator | Virtual clock jumps to next deadline; recorded command/file answers ready immediately |
| [runtime_rest.lyr](runtime_rest.lyr) | [Wasm poll](../build/web/poll.md) (timers, no Workers) | [Rests](#a-program-that-rests) until host resumes |
| [runtime_poll.lyr](runtime_poll.lyr) | Wasm poll (imports/workers/non-Coda) | Returns ticket; advances to deadline or [reply wait](../build/web/promises.md#timed-replies) |

### A program that rests

Because browser/Wasm pages have one call stack, requests `S` and `R` make all `main`
scopes yield into `tasks_alone`; when a round makes no progress and timers/replies
remain, `loop_rest` saves `main`'s frame, schedules wakeup, and returns (`main`,
`main_first`, `loop_rest`, `main_last`). [rests.lyr](rests.lyr) uses the [program
machine](rest.files) for import-free `S`; [Promise
imports](../../coda/graph/poll.md#promise-callbacks) (`resume_imports` in
[poll_promises.lyr](poll_promises.lyr)) and Worker parents (`R`, even for [timers
alone](poll_timer.lyr)) keep the checked machine. Direct file calls and
[cleanup timers](../../tests/compiler/wasm/poll/cleanup_timer.lyr) require
the stacked `V` or `W` driver. A cancelled child drains its pending request
inside `work_step`. Only the stacked driver can return to the host from
that wait before the child returns to `tasks_alone` and `loop_rest`.

### Programs beside the tasks

Started commands hold one end of a completion pipe (output goes to an unnamed file so
writers never block, and errors that the command takes to a second one). Once the last
writer has closed it, the driver waits for the direct child and then reads the files
([closed.lyr](../../tests/stdlib/process/closed.lyr)). So a
command that closes its end and goes on, as `lsof` does, can hold up the other tasks and
its time limit until it ends.
Cancelled commands run on unless [configured to
terminate](../elaborate/host.md#how-a-program-starts), which spawns `/bin/sh` `kill` for
the direct child. Chained commands pipe output to the immediately following command
(closing if unclaimed or on cancel). Startup failures complete immediately.

### Files beside the tasks

Linux uses `io_uring` ([program_ring.lyr](program_ring.lyr),
[ring_process.lyr](../compiler/backends/native/ring_process.lyr)) alongside `epoll` for
up to 8 concurrent files in 4,096-byte chunks. Without `io_uring` (macOS, restricted
containers, Linux `< 6.5`) or for a 9th file, reads execute synchronously before
yielding (avoid reading named pipes whose writer starts later in another task).
`pour_file` copies octets into the vec only upon resume; cancellation stops
asynchronously while retaining chunk buffers until completion.

### Connections beside the tasks

Non-blocking sockets
([socket_process.lyr](../compiler/backends/native/socket_process.lyr),
[program_net.lyr](program_net.lyr), OS-agnostic [program_talks.lyr](program_talks.lyr))
retry at task turns; cancelled requests consume no peers/bytes (earlier requests may
complete [partial text](../.x/spec/51-channels.md#stage-and-acceptance)). Only one task
per worker waits on `accept` per port (waking one task per worker). Read sockets stay
registered in `epoll` until close (closing wakes local-worker readers; finish
other-worker readers first); concurrent reads/writes duplicate the fd. `tell_peer`
writes on submit (retrying on EAGAIN); `pour_peer` receives directly into the borrowed
vec (recorded runs populate on resume).

### Connections in a command of WASI

[wasi3_net.lyr](wasi3_net.lyr) + [wasi3_net_calls.lyr](wasi3_net_calls.lyr) replace
`program_net.lyr` for WASI 0.2/0.3
([streams](../../coda/component/README.md#connections-of-wasi-03)). Pending requests
share an event ID per connection action, cleared on host notification; cancelling the
last waiter ends the host wait; unwaited calls close their connection.
On WASI 0.2 a send can yield after the stream has accepted bytes.
The sender takes the [pending count](../../coda/component/README.md#connections-of-wasi-02)
into word 8 of its request before yielding. On a wake it checks the flush
and returns that count once. Only a sender with a zero count retries the bytes.
[webassembly.lyr](../cli/webassembly.lyr) picks `wasi3_net.lyr` whenever `driver_find`,
`driver_net`, or `host_open_port` appears (even in strings), else `wasi_times.lyr` (both
use [wasi_loop.lyr](wasi_loop.lyr); files add [program_paths.lyr](program_paths.lyr);
sockets/timers alone use [program_streams.lyr](program_streams.lyr)).

## Tasks on other workers

[Wasm workers](../build/web/workers.md) share the scope budget via
[poll_workers.lyr](poll_workers.lyr) with narrower captures/results. Native `with (scope
n) (e)` runs up to `n - 1` tasks on OS [threads](../compiler/backends/native/workers.md)
(global cap 16; nested scopes inside workers stay local; [away.lyr](away.lyr),
[program_away.lyr](program_away.lyr)), each receiving a memory copy (writes stay local
except [shared counts](counts.md#workers) and [shared
mutexes](counts.md#shared-mutexes)).

A task offloads at its first turn when:
- scope specifies `n` with `< n - 1` active workers,
- `spawn (future (e))` writes the future inline,
- effects `<= {async, diverge, state, alloc, net}` (count-sharing tasks may log, not use
  `net`),
- borrowed mutations go only through shared mutexes,
- result is number/`fin`/`bool`/`()`/enum/`string` or product `<= 32` words (never
  `str`),
- it never pauses or has [connections](#tasks-with-connections) (plus
  [counts.md](counts.md#workers) restrictions).

Checker marks `spawn` (private), `spawn`+`future` (connections), or `future` (logging,
requires direct `arc` capture, non-pausing). Logging/non-retryable tasks buffer
length-prefixed chunks (terminated by 0) to an unnamed file printed on join in
completion order; new `string` results transfer via unnamed file (overflow retries
private tasks or reports limit on shared-count tasks). Tasks naming a declared arena
stay local ([arena_grants.lyr](../../tests/compiler/program/arena_grants.lyr)). Private
tasks hitting table limits or enclosing arenas fall back and re-run locally (reducing
scope worker budget by 1); shared-count/mutex tasks never retry once started. Workers
close a completion pipe (always awaited, even on scope failure). With
[`--steps`](../build/commands.md#steps) each has as many steps as the program (exit status 1
on exhaustion).

### Tasks with connections

`net` tasks run their own `epoll`/`join`/`race` loop so `with scope 4` serves one port
across workers. Because external I/O cannot replay:
- Tasks naming a declared arena, capturing a vec, or inside `with (alloc r)` stay local;
  timer-only tasks without `net` stay local.
- Worker table/text exhaustion exits with status 3.
- Scope cancellation or normal early exit closes a wakeup pipe read by the worker's
  `epoll` (stopping at next turn). After a trap or without fuel the first thread closes
  nothing and waits for its workers. So a worker that waits for a line, a connection or a
  time sleeps at most half a second, looks at the
  [status of its caller](../compiler/backends/native/workers.md#shared-memory) and ends
  itself with status 1 (`heed_caller` in [program_loop.lyr](program_loop.lyr)). One that
  has work looks every fourth round of its loop. Only a task that never gives up its turn
  goes on.

### Lines between workers

`pair_peers` ([program_lines.lyr](program_lines.lyr),
[program_line_waits.lyr](program_line_waits.lyr)) allocates two 32,768-byte
[shared-memory](../compiler/backends/native/workers.md#shared-memory) rings per channel
even with 1 worker. [program_messages.lyr](program_messages.lyr) locks per copy, queues
full texts or [rendezvous](../std/channel.md#cancellation), re-checks after marking
empty/full, writes a wakeup byte only to sleeping workers, and spins adaptively before
sleeping (up to ~2,000 checks, doubling on line wakeup, halving on other wakeups;
60-byte round-trip on 4 cores: 24 µs vs 74 µs without spinning).

### What a thread costs

Memory-copy spawn cost (2025 server): ~0.3 ms base + up to 0.5 ms per used MiB (~3 ms at
`--memory` 256 MiB). Functions whose tasks exceed machine capacity stay single-worker.
Tests and evaluator always use 1 worker.

## What is unsupported

- Spawned tasks returning lists or counted handles stay on the scope's worker (worker
  result format transfers only plain words/texts).
- If a [later group argument fails](../.x/tests/ownership/sharing/attempts.lyr) during
  assembly, earlier futures drop captures while outer handles meant for later futures
  remain with the caller ([failure handlers](lowering.md)).
- Synchronous destructors and deferred descriptor closes cannot pause in a handler.
  Children may [share returning handlers](../elaborate/handlers.md#turns-of-a-clause)
  only with copyable inputs or a box held by a saved frame or the handler itself.
