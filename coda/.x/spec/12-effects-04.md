# Effects and concurrency · 4

[← 12-effects-03](12-effects-03.md) · [Contents](README.md) · [12-effects-05 →](12-effects-05.md)

[Coda Wire alpha](contracts.md#extension-proposal) · “Wire v1” here denotes this proposal · Part 4 of 5

## 15. Threads, thread-local storage, channels, and blocking

### 15.1 Thread model and per-thread state

A module that uses `coda.v1.threads` executes on a set of threads. Each
thread has a thread identity, its own state token, its own stack, its own
thread-local instances, and its own handler stack. The state token is
per thread: a state token belongs to one thread and is not shared with
another thread except through the explicit thread operations below.

A function executed by a thread has the thread's state token as its first
parameter and last result when it has state effects. A function with no
state effects has no state token. A state token cannot be passed to a
child thread as an ordinary argument; the child's state token is created by
`thread_spawn` from a state that the parent produced with `state_split` or
`state_split_sync`. The parent passes the child state as the entry
function's state argument. The parent's state token and the child's state
token are concurrent after the spawn.

The thread instructions are:

- `thread_spawn`: consumes the child state and the parent state, publishes
  the parent state to the child, starts the child, and returns the parent
  state and a linear thread handle.
- `thread_join`: consumes the thread handle and the parent state, blocks
  until the child completes, synchronizes with the completion, merges the
  child's final state into the parent state, and returns the child's result
  and the merged parent state.
- `thread_await`: the cooperative await for a thread handle in an async
  context; it has the `sync`, `blocking`, and `async` effects and the same
  state merge as `thread_join`.
- `thread_race`: consumes two thread handles and the parent state, waits
  for the first completion, cancels the other, merges the winner's state,
  discards the loser's state after cancellation, and returns the winner's
  result and the merged parent state.
- `thread_detach`: consumes the thread handle and the parent state,
  detaches the child, discards the child's final state, and returns the
  parent state.
- `thread_yield`: a scheduling point with the `sync` effect and no
  happens-before edge.
- `blocking_point`: an explicit blocking point with the `blocking` effect.

A thread handle `thread<R, T>` is a linear handle; `R` is the child
entry's effect row and `T` is its single result type. A child entry with
multiple results wraps them in a struct. The child entry signature is
`(state, args...) -> (T, state)` when it has state effects. The handle
holds the child's final state until join, await, race, or detach. A
detached thread's handle is consumed and its final state is discarded.

The spawn publishes the parent state to the child: every write in the
parent state before the spawn happens-before the child entry. The join
synchronizes the child's completion with the parent's observation. The
parent must not use the child state after the spawn and must not use the
parent state concurrently with the spawn. The child's private origins
(stack and thread-local) are invalidated at thread exit; the child's
shared origins (heap, arena, GC, global, external) are merged into the
parent state at join or await. A merge of overlapping non-identical grants
is V606 and traps with T15.

`thread_detach` requires the child entry to be detached-safe: every
argument and every origin the child can reach must be owned by the child or
have a lifetime that outlives the child. A pointer to a parent-local stack
or thread-local origin passed to a detached child is rejected with V636.
The child's uncaught failure, exception, or trap is an uncaught thread
termination; it is not delivered to the parent. A joined or awaited child's
uncaught failure, exception, or trap is delivered to the parent through the
join or await, and the parent's row includes the child's corresponding
control effect.

Ownership transfer: the arguments to `thread_spawn` are moved to the
child. A linear argument is consumed by the spawn and is not available in
the parent. A child that receives a heap or arena owner becomes the owner
for the purposes of the state; the frontend ensures the parent does not use
the value. The verifier checks the linear use and the thread affinity; the
reference interpreter detects a use of an invalidated parent-local origin.

The memory profile must allow the `sync` effect and must have a
`thread_scope` of `process` or `device` for a module that uses
`thread_spawn`. The `single_thread` profile rejects `thread_spawn` with
V625. A module that uses a thread instruction without `coda.v1.threads` is
rejected with V116.

### 15.2 Thread-local storage

Address space 6 is thread-local. A module may declare:

```
thread_local @counter : i64 = const i64 0
```

A `thread_local` declaration creates one origin for each thread at thread
start. The origin has thread lifetime and the initial authority `read`,
`write`, `atomic`, and `volatile`. The initializer is a constant
expression and is evaluated per thread at thread start. The declaration
requires `coda.v1.tls` and a target descriptor that declares address space
6.

`tls_get @name, state` returns a `ptr<6>` to the current thread's
instance; `tls_set @name, %value, state` stores a value of the declared
type into the current thread's instance. `tls_get` has the `read` effect;
`tls_set` has the `write` effect. A TLS access from a thread other than
the owner is rejected with V607 and traps with T6. A thread exit
invalidates its thread-local origins. A `thread_local` origin cannot be
freed by `free`; a `free` of it is V615 and traps with T11. The
`single_thread` profile allows TLS for the one thread; a multi-thread
profile checks the owner.

A GC reference stored in a thread-local instance is a root; the thread
exit unroots it. A thread-local instance is initialized at thread start and
is not shared. A target that does not provide thread-local storage rejects
the module with V707 or V720.

### 15.3 Channels

`channel<T>` is a non-linear runtime handle; `T` is a first-class
non-linear type. A linear type cannot be a channel element. `channel_new
capacity, state` creates a channel with the given capacity; capacity 0 is a
rendezvous channel. The channel owns values in transit.

- `channel_send %ch, %value, state` blocks while the channel is full,
  transfers ownership of the value into the channel, and returns the state.
- `channel_try_send %ch, %value, state` does not block. It returns `i1`
  (1 when the value was sent, 0 when the channel was full) and the state.
  The value is consumed; on failure it is discarded.
- `channel_recv %ch, state` blocks while the channel is empty and not
  closed. It returns `(channel_result<T>, state)`. The result is `value(T)`
  for a received value or `closed` when the channel is closed and empty.
- `channel_try_recv %ch, state` is the non-blocking receive with the same
  result type.
- `channel_close %ch, state` closes the channel. Buffered values remain
  receivable; after the buffer is empty, receive returns `closed`. A send
  on a closed channel traps with T25.

The blocking variants contribute the `blocking` effect in addition to
`sync`. A send happens-before the corresponding receive. The channel handle
may be copied; closing it closes the channel for all copies. The channel
object is not freed by `free`; its runtime lifetime ends when the channel is
closed and unreachable. The `coda.v1.channels` feature is required.

A channel transfer does not transfer a state token. The element type is
non-linear, so a state, certificate, region token, future, task, thread
handle, continuation, or handler cannot be sent through a channel. A
channel element that is a GC reference is allowed; the collector treats
the channel buffer as a root while the channel is live.

### 15.4 Blocking and happens-before

The `blocking` state effect means that the operation may block the
executing thread. A function that can block has a state token and declares
`blocking`. `thread_join`, `thread_await`, `channel_send`,
`channel_recv`, `blocking_point`, and imported blocking calls contribute
`blocking`. A `no_block` allowance rejects a call to a function whose row
contains `blocking`. An async task that blocks a worker thread has
`blocking` in its row; the executor contract records whether a worker may
block.

The happens-before edges of section 3.1 are extended:

- a spawn publishes the parent state to the child entry;
- a child completion synchronizes with the parent's observation in join,
  await, or race;
- a channel send synchronizes with the corresponding receive;
- a mutex unlock synchronizes with the next acquisition of the same lock;
- an atomic release synchronizes with an acquire that reads it;
- a detached thread's completion publishes its shared writes, but the
  parent has no join edge and observes them only through another
  synchronization operation.

Scheduling, wall time, `thread_yield`, and a volatile access alone add no
happens-before edge. A data race is an invalid execution. The reference
interpreter detects a data race and reports it as an invalid execution, not
as a trap.

### 15.5 Reference interpreter thread model

The interpreter executes a set of threads with an explicit scheduler. The
scheduler is an input to the run; the default schedule is deterministic
round-robin over ready threads. A run whose result depends on a schedule
not covered by the input is `Inconclusive(unsupported_model)`. The
interpreter tracks per-thread state, thread identities, the happens-before
relation, channel buffers, thread handles, thread-local instances, and the
handler stack. It reports a data race as an invalid execution. It models
blocking as a wait with the scheduler; a blocking operation with no
modeled waiter is `Inconclusive(unsupported_model)`. A thread that traps,
fails, or throws follows the delivery rules of section 15.1. The
interpreter does not model an OS thread scheduler or a real-time guarantee.

### 15.6 Interpreter fuel, stack, determinism, and unsupported models

The reference interpreter charges fuel for every executed instruction. The
charge is the instruction's target work unit plus one; an instruction with
a size- or length-dependent cost charges the target cost table's amount.
`thread_spawn`, `thread_join`, `channel_send`, `channel_recv`,
`future_poll`, `suspend`, `handler_install`, `perform`, `resume`, `throw`,
`landingpad`, `gc_collect`, and `dynamic_resolve` each charge their
instruction cost and any work they perform. Fuel exhaustion stops the run
with T20 `fuel_exhausted`. Fuel is a run budget separate from `max_work`,
`max_ops`, and `max_suspensions`; an execution engine may stop before a
declared resource bound is reached.

Each thread has its own stack. A stack overflow stops the thread with T19;
a joined or awaited child's T19 is delivered to the parent, and a detached
child's T19 is an uncaught thread termination. Stack origins are
invalidated at frame return, thread exit, or unwinding after the landing
pad runs.

The interpreter is deterministic for a fixed input, fixed target
descriptor, fixed feature set, and fixed schedule. The schedule, the
initial thread set, and any executor configuration are declared inputs. A
run whose result depends on an input not declared, or on a feature the
interpreter does not model, is `Inconclusive(unsupported_model)`. The
unsupported cases include an OS thread scheduler, a real-time or fairness
guarantee, dynamic loading or relocation, a blocking operation with no
modeled waiter, a moving collector, an unmodeled executor, and an
unmodeled handler or continuation ABI. An unmodeled case is not a trap and
not a successful execution. A statically known violation is rejected
before execution with a V-code; a reached runtime violation traps with its
T-code.

## 16. Async, futures, and cancellation

### 16.1 Futures and tasks

A future is a one-owner state machine. `future<R, T>` is a linear handle;
`R` is the body's effect row and `T` is its single result type. The body is
a function `(state, args...) -> (T, state)` with row `R`. A body with
multiple results wraps them in a struct. The body does not run at
`future_new`.

- `future_new @body(args), state` creates a future and captures the
  arguments. The arguments must be first-class non-linear types; a linear
  value cannot be captured. It returns `(future<R, T>, state)`. Effects:
  `alloc`, `async`.
- `future_poll %f, %w, state` consumes the future handle and the state,
  polls the body once with the state, and returns
  `(poll<T>, future<R, T>, state)`. The state is passed in and out; it is
  never stored in the future. On `ready(T)` the returned handle is ready;
  `future_take` consumes it and yields `T`. On `pending` the returned
  handle is the suspended future. The waker `%w` is notified when the
  future becomes ready. Effects: `async` plus the body's row `R`.
- `future_take %f, state` consumes a ready future and returns `(T, state)`.
  A `future_take` on a non-ready future traps with T26.
- `future_waker %f, state` returns `(waker, state)`; the waker is a
  non-linear handle that can be copied and does not own the future.
  `wake %w, state` marks the future ready; waking a completed or cancelled
  future is a no-op. Effects: `async`.
- `future_cancel %f, state` consumes the future and runs its cancellation
  cleanup. It returns `(i1, state)`: 1 when a cancellation was committed,
  0 when the future was already complete and its result was discarded.
  Effects: `async` plus the cleanup's row.
- `future_drop %f, state` consumes the future and releases its captures. If
  the future is suspended, it runs the cancellation cleanup. Effects:
  `async` plus the cleanup's row.
- `future_submit %f, state` consumes the future and splits the parent
  state into the task state and the parent state with a synchronization
  split. It returns `(task<R, T>, state)`. The task runs on the module's
  executor. Effects: `async`, `sync`, `alloc`.
- `task_await %t, state` awaits a task, merges the task state into the
  parent state, and returns `(T, state)`. Effects: `async`, `blocking`,
  and the task's control effects.
- `task_cancel %t, state` and `task_drop %t, state` cancel or destroy a
  task and merge or discard its state. Effects: `async`, `blocking`, and
  the cleanup's row.

The task handle holds the task's state token as a linear capability. The
state token is not stored in memory; the executor invokes the task with the
state token and returns it. A task handle is linear and is consumed by
await, cancel, or drop. A task's uncaught failure, exception, or trap is
delivered to await; a detached task's uncaught outcome is an uncaught task
termination.

`poll<T>` is a built-in sum type with the variants `pending` (payload
`unit`) and `ready` (payload `T`). `channel_result<T>` is a built-in sum
type with the variants `closed` (payload `unit`) and `value` (payload `T`).
The two types are available with `coda.v1.async` and `coda.v1.channels`
respectively. They are ordinary tagged values and can be matched with the
enum operations.

### 16.2 Suspension points and linearity

`suspend` is the suspension point inside a coroutine body:

```
%s1 = suspend, state %s0
```

It consumes the state token, returns `pending` with the state to the
poller, and resumes with the state supplied by the next poll. Its effect
is `async`; it has no trap. The state token is passed in and out and is
never stored in the future. `cancel_checkpoint` is an explicit
cancellation point with the `async` effect; if a cancellation is pending,
it runs the cleanup and returns the cancelled outcome.

No linear value other than the state token passed through the suspension
may be live across a `suspend`. A region token, future handle, task
handle, thread handle, continuation, handler scope, or certificate must be
consumed before `suspend`; otherwise the verifier reports V638. A function
that suspends declares `async`. A function that polls a future contributes
the future body's row; the poller must cover it.

The future handle is one-owner. A use of a consumed future handle is
rejected with V638 or V604. A future cannot be stored in memory or an
aggregate because it is linear. A local future is polled by its owner; a
future that must run on another thread is submitted and becomes a task.

### 16.3 Cancellation, commit order, and cleanup

Each suspension point is a commit point. Effects before the last
suspension are committed and observable. A cancellation is delivered at the
next `suspend` or `cancel_checkpoint`; effects after the commit point are
not executed. Cleanup runs for live resources in reverse acquisition
order. Cleanup is not cancelled. A `shield` is a frontend flag that delays
the cancellation check; the runtime does not deliver a cancellation during
cleanup.

A cancellation does not unwind through exceptions. It returns a cancelled
outcome at the checkpoint or the cancel instruction. An exception or
failure thrown during cleanup replaces the cancellation outcome and
propagates; the future is destroyed. A cancelled future's handle is
consumed and its result is discarded.

An adapter for [structured concurrency](https://github.com/ubugeeei-prod/lyren/blob/a12ed0e2/lyren/.x/spec/29-concurrency.md)
of Lyren also keeps these rules. Within a batch, parent cancellation precedes a
deadline, and the deadline precedes ready children in argument order. Mandatory
cleanup runs under the cancellation mask. The optional history of secondary
events holds `(ordinal, parent ordinal, branch, kind)` in storage of the caller,
16 entries by default, and counts omitted events with a saturating `u64`.

`max_suspensions` counts `suspend` executions in the function and the
threads and tasks it joins or awaits. The resource checker requires a
finite static bound on every path and rejects an unbounded suspension loop
with V815. Exceeding the bound traps with T34.

### 16.4 Reference interpreter future model

The interpreter models a future as a suspended state machine with
non-linear captures. `future_poll` runs the body until a `suspend` or a
completion; `suspend` returns `pending`; a waker sets a ready flag. The
scheduler polls ready tasks in a deterministic queue order. A local future
is polled by its owner; a submitted task is polled by the executor. A
cancellation is delivered at the next checkpoint and runs cleanup
synchronously. A run that depends on an executor or a schedule not modeled
by the interpreter is `Inconclusive(unsupported_model)`. The interpreter
does not store a state token in a suspended frame.

## 17. Effect handlers and continuations

### 17.1 Handler values and installation

`handler<H>` is a linear handler value. `H` is a closed row of handled
operations with explicit items and no tail. `handler_new @impl` constructs
a handler from an implementation function with the uniform handler ABI.
`handler_install %h, state` consumes the handler and installs it on the
current thread's handler stack; it returns `(handler_scope, state)`.
`handler_remove %scope, state` removes the handler, runs its cleanup, and
consumes the scope. The `handler` state effect covers installation,
removal, performance, resumption, and abort.

A `handler_scope` is linear. It must be consumed by `handler_remove` or by
a state-consuming terminator of the current function. A terminator that
consumes the state removes every handler scope of the function and runs
the cleanup before transferring control. A path that leaves a handler scope
live and continues is rejected with V603 or V605.

`perform @op(args), state` performs the operation `@op`. It contributes the
operation item `@op` and the `handler` token, consumes and produces the
state, and transfers to the nearest installed handler for `@op`. The
handler clause receives the operation arguments and a one-shot continuation
`cont<A, B>`. The continuation captures the current thread's stack up to
the handler and the state. The continuation is linear and one-shot.

`resume %cont, %value, state` resumes the continuation with a value of type
`A` and returns the operation's result of type `B`; it consumes the
continuation. `abort %cont, %value, state` aborts the continuation, returns
`%value` of type `B` to the perform site, runs the handler's cleanup, and
consumes the continuation. A handler clause must consume its continuation
exactly once by `resume` or `abort`; a clause that returns without consuming
it is rejected with V634.

### 17.2 Handler effect row

Installing a handler with `H` requires every item of `H` to be an explicit
item of the ambient row. The residual row is `(ambient \ H) ∪ R_handler`,
where `R_handler` is the row of the handler clauses and their cleanup. The
verifier checks that the handler handles every item of `H` and that the
residual row covers the body. A handler whose `H` is not a subset of the
ambient row is V633. An operation performed under a handler that does not
handle it propagates to the next handler or to the caller; the function's
residual row includes it.

A `perform` with no installed handler in the thread and no matching item in
the function's residual row traps with T28. A continuation is valid only
while its handler is installed. Using a continuation after the handler is
removed traps with T27; the verifier rejects a provable escape with V634.
A continuation cannot cross a thread boundary; the verifier rejects a
`cont` passed to a thread instruction with V636.

### 17.3 Cleanup and failure relation

`handler_remove` runs the handler's cleanup. An abort or escape runs the
continuation's cleanup. A state-consuming terminator removes the function's
handler scopes and runs their cleanup. The cleanup's effects are part of
`R_handler`. An exception thrown during cleanup unwinds and replaces the
current outcome.

A recoverable failure `fail<T>` is a built-in control operation. The `try`
instruction of section 18 is a handler for `fail<T>`. An effect handler
does not intercept a trap, an exception, or a cancellation; those are
separate mechanisms. A handler clause that throws unwinds through the
handler, and the handler's cleanup runs during the unwind.

### 17.4 Runtime and reference model

The handler stack is part of the thread state. A handler value has a
uniform runtime ABI: a code pointer, an environment pointer, and the
handled row identity. The continuation captures the stack segment and the
state. The backend implements the handler stack by stack switching or by a
CPS lowering; the ABI owner records the chosen convention. The reference
interpreter models the handler stack and continuation capture explicitly.
It enforces one-shot use, reports T27 and T28 for invalid use, and reports
a continuation escape as V634 when the verifier can prove it.

## 18. Recoverable failure and attempt

### 18.1 Failure values and control

A recoverable failure carries a value of a declared failure type. `fail<T>`
is a built-in control operation; its token image is `fail`. A failure is a
control effect, not a trap. It does not terminate the process unless it is
uncaught at the boundary.

`fail T, %value, state` is a terminator that raises a failure with
payload `%value` of type `T`. It consumes the state
and has the `fail` control effect. The failure transfers to the nearest
`try` handler for that failure in the current thread; if none exists, it
propagates out of the function as a failure return, and the function
declares `fail`.

`try @callee(args) catch @handler` calls `@callee` and installs a handler
for the callee's `fail` effects. The handler is a function
`(state, T) -> (R..., state)` when the try has a state token, or
`(T) -> (R...)` when it is state-pure; the try's result types match the
handler's results and the callee's normal results. The callee's `fail<T>`
effects are discharged. The try's row is
`(callee row \ fail<T>) ∪ handler row`. If the handler itself fails, the
try's row includes `fail`. The try consumes and produces the state when its
row contains a state effect; a state-pure try has no state operand or
result. A malformed handler is V635.

`alloc_try` is the fallible allocation instruction. It returns
`(ptr<AS>, i1, state)`: on failure the pointer is null and the flag is 0.
It has the `alloc` effect and traps with T2, T4, and T6 for a size,
address-space, or permission error; it does not trap T18. A source
allocation failure is lowered to a check of the flag followed by a `fail`
or a result value. Core `alloc` remains terminal with T2 and T18. A
recoverable allocation failure is never represented by a Coda trap.

### 18.2 Trap boundary and cleanup

A Coda trap is terminal and cannot be caught. A `fail` is recoverable and
typed. A source `fail` must not lower to a trap. A function that declares
`fail` is not total; a function that catches all of its failures and
declares no residual `fail` may be total in its residual row.

On the failure path, the callee's state at the fail point is passed to the
handler. The callee's stack origins are invalidated at function exit; the
handler runs with the state at the fail point and with the callee's cleanup
already applied. The handler's cleanup runs on the failure path. A failure
from a spawned thread is delivered to join or await and the parent's row
includes `fail`; a detached thread's uncaught failure is an uncaught thread
termination.

The `with attempt` construct lowers to `try` over an outlined function.
The handler converts the failure into a result value. An uncaught failure
at the process boundary is a distinct termination outcome, not a T-code.

## 19. State regions

### 19.1 Region tokens and effect rows

A module may declare `region @r`. The effect item `state<@r>` has token
image `region`. A region token `region<@r>` is a linear state token
restricted to the region's origins. A function with the `state<@r>` effect
has a `region<@r>` parameter and result; the position rule is fixed in
`state-tokens-and-linearity.md`.

A function with only region state effects has the region tokens as its
state tokens and no global `state` token. A function with both a region
effect and another state effect has the global `state` token first, then
the region tokens in declared order; the results have the region tokens in
declared order, then the global `state` token last. A memory instruction's
state operand may be `state` or `region<@r>`; the verifier checks the
pointer's origin against the grants of the consumed token.

`region_create @r, %ptr, %len, state` partitions the global state. The
region token receives the grants that intersect the range
`[%ptr, %ptr + %len)`; the global state retains the rest. The range must
be within a live origin. `region_join %region, state` returns the region's
grants to the global state. `region_split %region, %cert` partitions a
region token by a disjointness certificate; `region_merge %ra, %rb` merges
two `region<@r>` tokens from a matching split or synchronization split. The
certificate and synchronization rules are the same as for `state_split`
and `state_merge`.

A region token's grants are a subset of the state's grants at creation.
The verifier checks that a function with a region effect accesses only the
region's origins; an access outside the region is V612 or V641. A region
token cannot be captured by a future, passed to another thread, or stored
in memory. A region effect is thread-local.

### 19.2 Local state elimination and resources

A region created and joined within a function does not escape. The
function has no residual region effect, and the frontend may eliminate the
local state. Coda verifies that the region token is consumed exactly once.
A region effect that escapes the function remains in the function's row
and its region token appears in the signature.

A region's work, operation, allocation, and suspension quantities count in
the enclosing function's resource contract. A region used in a concurrent
split or a parallel composition follows the `par` rule of section 8; the
bounds add. A region token itself has no resource bound.

## 20. Garbage collection

### 20.1 GC references and origins

`gc<AS>` is a non-linear reference to a GC-managed origin. `gc_alloc`
creates a GC origin with the kind `gc` and the initial authority `read`,
`write`, `atomic`, and `volatile`. A GC origin has no owner capability;
`free` of it is V615 and traps with T11. GC references are shared and
non-linear.

A GC reference cannot be converted to or from an integer; `ptrtoint` and
`inttoptr` on a GC reference are V617. This permits a moving collector. A
`ptr_add` or `ptr_sub` on a GC reference preserves the GC origin and is
allowed within the object. The reference interpreter uses a non-moving
mark-sweep collector.

`gc_alloc gc<AS>, <size>, align <align>, state` returns `(gc<AS>, state)`. It has
the `alloc` and `gc` effects and traps with T2, T4, T6, and T18. The origin
has an empty initialized set and an empty provenance map, like `alloc`.

### 20.2 Roots, barriers, and collection

Module globals of GC type are roots. A stack slot marked with `gc_root` is
a root; `gc_unroot` removes the mark. Live SSA values of GC type are roots
at a safepoint. The verifier requires a GC reference stored in a stack slot
across a safepoint to be rooted.

`gc_barrier %object, %new, state` records that `%new` is reachable from
`%object`. It has the `gc` effect and traps with T30 when `%object` is not
a GC origin. Every store of a GC reference into a GC origin must be
followed by a `gc_barrier` in the same block with no intervening safepoint;
a missing barrier is V640.

`gc_safepoint, state` is a cooperative safepoint; `gc_collect, state`
requests a collection. Both have the `gc` effect and no trap. The collector
marks from the roots and reclaims unreachable GC origins. It does not
reclaim a stack, heap, arena, global, or external origin. A use of a
reference to a collected origin traps with T8. A correct program has no such
reference.

### 20.3 State, ownership, threads, and traps

GC liveness is determined by the collector's roots, not by the state
token. The state token orders mutations, barriers, and safepoints. A GC
origin is not owned by the state; source ownership of a GC reference is a
frontend concern.

Each thread has its own roots. A collection requires all threads to reach a
safepoint or be stopped by the collector. A thread exit unroots its stack
and thread-local roots. A GC object reachable from a shared root survives.
A GC reference in a channel buffer or an exception object is a root while
the channel or exception is live.

The `gc` state effect is required for every GC instruction. A target that
cannot support GC rejects the module with V723. The reference interpreter
models roots, barriers, safepoints, and a mark-sweep collection. A run that
depends on a moving collector is `Inconclusive(unsupported_model)`.
