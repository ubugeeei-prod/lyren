# Operational semantics · 3

[← 13-execution-02](13-execution-02.md) · [Contents](README.md) · [14-verifier →](14-verifier.md)

[Coda Wire alpha](contracts.md#extension-proposal) · “Wire v1” here denotes this proposal · Part 3 of 3

## 10. Futures, tasks, suspension, and cancellation

This section defines the execution model of `coda.v1.async`.

### 10.1 Future and task state machines

`future_new @body(args), state` creates a future record with its body, its
non-linear captures, and status `created`. The body does not run at
`future_new`. `future_poll %f, %w, state` consumes the future handle and the
state, polls the body once with the state, and returns `(poll<T>, future<R,
T>, state)`. The body runs until it executes `suspend` or completes. On
completion the poll returns `ready(T)` and the returned handle is ready. On a
suspension the poll returns `pending` and the returned handle is suspended.
The state is passed in and out of the body and is never stored in the future.
The waker `%w` is notified when the future becomes ready.

`future_take %f, state` consumes a ready future and returns `(T, state)`; a
`future_take` on a non-ready future traps with T26. `future_waker %f, state`
returns `(waker, state)`; the waker is a non-linear handle that can be copied
and does not own the future. `wake %w, state` marks the future ready; waking a
completed or cancelled future is a no-op. `future_cancel %f, state` consumes
the future and runs its cancellation cleanup; it returns `(i1, state)`: 1 when
a cancellation was committed, 0 when the future was already complete and its
result was discarded. `future_drop %f, state` consumes the future and
releases its captures; if the future is suspended, it runs the cancellation
cleanup.

`future_submit %f, state` consumes the future, splits the parent state into
the task state and the parent state with a synchronization split, and returns
`(task<R, T>, state)`. The task runs on the module's executor. `task_await
%t, state` awaits a task, merges the task state into the parent state, and
returns `(T, state)`. `task_cancel %t, state` and `task_drop %t, state` cancel
or destroy a task and merge or discard its state. A task handle holds the
task's state token as a linear capability; the state token is not stored in
memory. A task's uncaught failure, exception, or trap is delivered to await;
a detached task's uncaught outcome is an uncaught task termination.

### 10.2 Suspension

`suspend` consumes the state token, returns `pending` with the state to the
poller, and resumes with the state supplied by the next poll. Its effect is
`async`; it has no trap. No linear value other than the state token passed
through the suspension may be live across a `suspend`. A region token, future
handle, task handle, thread handle, continuation, handler scope, or
certificate must be consumed before `suspend`; the verifier rejects a live
linear value with V638.

`cancel_checkpoint` is an explicit cancellation point with the `async` effect.
If a cancellation is pending, it runs the cleanup and returns the cancelled
outcome. A `suspend` or `cancel_checkpoint` is a commit point: effects before
the last suspension are committed and observable, and effects after the commit
point are not executed when a cancellation is delivered.

### 10.3 Cancellation, commit order, and cleanup

A cancellation is delivered at the next `suspend` or `cancel_checkpoint`.
Cleanup runs for live resources in reverse acquisition order. Cleanup is not
cancelled. A cancellation does not unwind through exceptions; it returns a
cancelled outcome at the checkpoint or the cancel instruction. An exception or
failure thrown during cleanup replaces the cancellation outcome and
propagates; the future is destroyed. A cancelled future's handle is consumed
and its result is discarded.

The interpreter models a future as a suspended state machine with non-linear
captures. `future_poll` runs the body until a `suspend` or a completion;
`suspend` returns `pending`; a waker sets a ready flag. The scheduler polls
ready tasks in a deterministic queue order. A local future is polled by its
owner; a submitted task is polled by the executor. A cancellation is delivered
at the next checkpoint and runs cleanup synchronously. A run that depends on
an executor or a schedule not modeled by the interpreter is
`Inconclusive(unsupported_executor)` or `Inconclusive(unsupported_schedule)`.
The interpreter does not store a state token in a suspended frame.

### 10.4 Suspension bound

`max_suspensions` counts `suspend` executions in the function and in the
threads and tasks it joins or awaits. The resource checker requires a finite
static bound on every path and rejects an unbounded suspension loop with V815.
Exceeding the bound traps with T34 before the state is suspended. A module
that uses `suspend` without `coda.v1.async` is rejected with V116.

## 11. Effect handlers and continuations

This section defines the execution model of `coda.v1.handlers`.

### 11.1 Handler installation and removal

`handler_new @impl` constructs a handler value from an implementation function
with the uniform handler ABI: a code pointer, an environment pointer, and the
handled row identity. `handler_install %h, state` consumes the handler and
installs it on the current thread's handler stack; it returns
`(handler_scope, state)`. The handler record holds its handled row `H`, its
clauses, its cleanup, and its scope identity. Installing a handler with `H`
requires every item of `H` to be an explicit item of the ambient row; the
residual row is `(ambient \ H) ∪ R_handler`, where `R_handler` is the row of
the handler clauses and their cleanup.

`handler_remove %scope, state` removes the handler, runs its cleanup, and
consumes the scope. A terminator that consumes the state removes every
handler scope of the function and runs the cleanup before transferring
control. The cleanup's effects are part of `R_handler`.

### 11.2 perform, resume, and abort

`perform @op(args), state` contributes the operation item `@op` and the
`handler` token, consumes and produces the state, and transfers to the nearest
installed handler for `@op`. The handler clause receives the operation
arguments and a one-shot continuation `cont<A, B>`. The continuation captures
the current thread's stack segment up to the handler and the state token. The
continuation is linear and one-shot.

`resume %cont, %value, state` resumes the continuation with a value of type
`A` and returns the operation's result of type `B`; it consumes the
continuation. `abort %cont, %value, state` aborts the continuation, returns
`%value` of type `B` to the perform site, runs the handler's cleanup, and
consumes the continuation. A handler clause must consume its continuation
exactly once by `resume` or `abort`. A clause that returns without consuming
it is rejected with V634 when the verifier can prove it and traps with T27
otherwise. A second use of the same continuation traps with T27.

### 11.3 One-shot use, escape, and the handler stack

A continuation is valid only while its handler is installed. Using a
continuation after its handler is removed traps with T27; a provable escape is
V634. A continuation cannot cross a thread boundary; a `cont` passed to a
thread instruction is V636. A `handler` or `handler_scope` is thread-local. A
`perform` with no installed handler in the thread and no matching item in the
function's residual row traps with T28.

The handler stack is part of the thread state. The reference interpreter
models the handler stack and continuation capture explicitly. It enforces
one-shot use, reports T27 and T28 for invalid use, and reports a provable
continuation escape as V634 before execution. An effect handler does not
intercept a trap, an exception, or a cancellation. A handler clause that
throws unwinds through the handler, and the handler's cleanup runs during the
unwind. The `try` instruction of section 12 is a handler for `fail<T>`.

## 12. Recoverable failure, exceptions, and unwinding

This section defines the execution model of `coda.v1.fail` and
`coda.v1.exceptions`.

### 12.1 Failure and try

`fail T, %value, state` raises a recoverable failure with payload `%value` of
type `T` and transfers to the nearest `try` handler for `T` in the current
thread. If no handler exists, the failure propagates out of the function as a
failure return. The state token is consumed when present. A failure is not a
trap and does not terminate the process unless it is uncaught at the boundary.
The failure carries the state at the fail point.

`try @callee(args) catch @handler` calls `@callee` and installs a handler for
the callee's `fail` effects. The handler is `(state, T) -> (R, state)` when the
try has a state token and `(T) -> (R)` when it is state-pure; the try's result
types match the handler's results and the callee's normal results. The
callee's `fail<T>` effects are discharged. On the failure path, the callee's
state at the fail point is passed to the handler. The callee's stack origins
are invalidated at function exit; the handler runs with the state at the fail
point and with the callee's cleanup already applied. The handler's cleanup
runs on the failure path. The try consumes and produces the state when its row
contains a state effect; a state-pure try has no state operand or result.

`alloc_try` returns `(ptr<AS>, i1, state)`: on failure the pointer is null and
the flag is 0. It traps with T2, T4, and T6 for a size, address-space, or
permission error and does not trap T18. A source allocation failure is lowered
to a check of the flag followed by a `fail` or a result value. Core `alloc`
remains terminal with T2 and T18.

The `with attempt` construct lowers to `try` over an outlined function. The
handler converts the failure into a result value. An uncaught failure at the
process boundary is a distinct termination outcome, not a T-code.

### 12.2 Exceptions and throw

`throw @exception, %value, state` creates an exception object with the tag of
`@exception` and the payload `%value`, and raises it. The exception unwinds to
the nearest handler or landing pad in the current thread; if none exists, it
propagates out of the function. The state token is consumed when present and
passed to the landing pad. An uncaught exception is a distinct termination
outcome, not a T-code.

`try_exc @callee(args) catch @handler` calls `@callee` and installs an
exception handler for exceptions thrown by the callee. The handler is
`(state, exception) -> (R, state)` when the try has a state token and
`(exception) -> (R)` when it is state-pure; the try's result types match the
handler's results and the callee's normal results. The callee's `throw` effect
is discharged. The try consumes and produces the state when its row contains a
state effect; a state-pure try has no state operand or result.

`exception_tag %e` returns the `i32` tag of a caught exception.
`exception_payload T, %e` returns the payload of type `T` and traps with T29
when the tag or payload type does not match.

### 12.3 Landing pads and unwinding

`landingpad` is the entry of a handler or cleanup pad. It receives the
exception handle and, when the pad function has a state token, the state from
the unwinder and produces them as results. It is only allowed as the first
instruction of a handler function or of a function-level unwind pad block.
A function with the `throw` effect may declare an `unwind ^pad` block. The pad
starts with `landingpad`, runs cleanup, and ends with `resume_unwind` or a
normal return when it catches. The pad is entered only by unwinding.
`resume_unwind %e, state` rethrows the exception after cleanup; it is a
terminator with the `throw` effect and consumes the state. A `resume_unwind`
whose `%e` is not a live caught exception traps with T29.

When a frame is unwound, its landing pad runs before its stack origins are
invalidated; the state at the throw point is passed to the pad. Handler
cleanup runs in reverse order. An exception thrown in cleanup replaces the
original exception and unwinds from the cleanup. Unwinding does not cross an
unprepared external frame; a function that can throw across an external
boundary must declare the unwinding ABI contract. A target that cannot support
unwinding rejects the module with V724.

The exception object is owned by the unwinding runtime. Its lifetime is the
dynamic extent of the handler that catches it. After the handler returns or
resumes the unwind, the exception handle is invalid; a use is V639 or traps
with T29.

### 12.4 Trap boundary and uncaught outcomes

A Coda trap is terminal and cannot be caught. A `fail` is recoverable and
typed. An exception unwinds and can be caught. An uncaught failure and an
uncaught exception at the process boundary are distinct termination outcomes:
`UncaughtFailure(tag, value)` and `UncaughtException(tag, value)`. A function
that can throw declares `throw`, not necessarily `trap`.

An exception thrown in a future body propagates to the poller; the poll
instruction's row includes `throw`. A cancellation cleanup that throws
propagates as an exception. A child thread's uncaught exception is delivered
to join or await as an exception in the parent; a detached thread's uncaught
exception is an uncaught thread termination. A child thread's uncaught failure
is delivered to join or await as a failure in the parent; a detached thread's
uncaught failure is an uncaught thread termination.

## 13. Garbage collection

This section defines the execution model of `coda.v1.gc`.

### 13.1 GC origins and references

`gc_alloc gc<AS>, size, align, state` creates a GC origin with the kind `gc`,
the initial grants `read`, `write`, `atomic`, and `volatile`, an empty
initialized set, and no owner capability. It returns `(gc<AS>, state)`. The
origin has no owner capability; `free` of it traps with T11. A GC reference is
a shared, non-linear value. `ptrtoint` and `inttoptr` on a GC reference are
V617; `ptr_add` and `ptr_sub` preserve the GC origin and are allowed within the
object. `load`, `store`, `copy`, and `fill` accept a `gc<AS>` reference where a
`ptr<AS>` is expected.

### 13.2 Roots, barriers, and safepoints

The collector's roots are the module globals of GC type, the stack slots marked
with `gc_root`, the live SSA values of GC type at a safepoint, the channel
buffers that hold GC references, the exception objects that hold GC
references, and the thread-local instances that hold GC references. A thread
exit unroots its stack and thread-local roots. A collection requires all
threads to reach a safepoint or be stopped.

`gc_barrier %object, %new, state` records that `%new` is reachable from
`%object`. It traps with T30 when `%object` is not a GC origin. Every store of
a GC reference into a GC origin must be followed by a `gc_barrier` in the same
block with no intervening safepoint; a missing barrier is V640.
`gc_safepoint, state` is a cooperative safepoint at which the collector may
run; `gc_collect, state` requests a collection at the next safepoint. The
collector marks from the roots and reclaims unreachable GC origins; it does
not reclaim a stack, heap, arena, global, or external origin. A use of a
reference to a collected origin traps with T8.

### 13.3 Mark-sweep and determinism

The reference interpreter uses a non-moving mark-sweep collector. A collection
marks every GC origin reachable from the root set through the recorded barrier
edges and then sweeps the unmarked GC origins. The mark order and sweep order
are deterministic: origins are visited in ascending origin identity order.
GC liveness is determined by the roots, not by the state token; the state
token orders mutations, barriers, and safepoints. A GC object reachable from a
shared root survives. A run that depends on a moving collector is
`Inconclusive(unsupported_collector)`. A target that cannot support GC rejects
the module with V723.

## 14. State regions and dynamic linking

### 14.1 State regions

`region_create @r, %ptr, %len, state` partitions the global state. The region
token receives the grants that intersect the range `[%ptr, %ptr + %len)`; the
global state retains the rest. The range must be within a live origin.
`region_join %region, state` returns the region's grants to the global state.
`region_split %region, %cert` partitions a region token by a disjointness
certificate with the same rules as `state_split`; `region_merge %ra, %rb`
merges two `region<@r>` tokens from a matching split or synchronization split
with the same rules as `state_merge`. A region token is thread-local and may
not be stored in memory, captured by a future, or passed to another thread. A
region effect is local when the token is created and joined within one
function; the function has no residual region effect.

A region token's grants are a subset of the state's grants at creation. The
verifier checks that a function with a region effect accesses only the
region's origins; an access outside the region is V612 or V641. A region
token's work, operation, allocation, and suspension quantities count in the
enclosing function's resource contract; a concurrent split follows the `par`
rule and sums.

### 14.2 Dynamic linking

`dynamic_load @library, state` returns `(module_handle, state)` and has the
`dynamic` and `external` effects; it traps with T32 and T18.
`dynamic_resolve %handle, @symbol, state` returns `(ptr<AS>, state)`; the
pointer has an external origin declared by the loader contract. It has the
`dynamic` and `external` effects and traps with T32. `dynamic_unload %handle,
state` unloads the library and invalidates its origins; it has the `dynamic`
and `external` effects and traps with T32. A pointer to an unloaded origin
traps with T8. A dynamic symbol resolution does not create a GC origin.

The reference interpreter binds a dynamic import statically when the symbol is
available. It does not model dynamic loading or relocation; a run that depends
on them is `Inconclusive(unsupported_dynamic)`. A target that cannot support
dynamic linking rejects the module with V722.

## 15. Runtime feature dispatch and core debug

### 15.1 Feature dispatch

`feature_test @feature` returns `i1`: 1 when the running target supports the
named feature, 0 otherwise. It is pure, has no effect, and has no trap. The
result is fixed for one execution. A target that cannot support runtime
feature detection rejects the module with V725. A pass may fold the result to
a constant only when the target descriptor fixes the feature for the whole
program.

A function may carry a `requires { feature }` attribute. Calling a function
whose required feature is absent traps with T33 at the checked entry, unless
the verifier proves the feature is available for the whole target. The feature
requirement is part of the function identity and its ABI. A function with
`requires` cannot be inlined into a caller that lacks the feature unless the
caller guards the call; the pass preserves the guard.

### 15.2 Core debug

A core debug record is metadata. It has no effect token, no instruction, and
no trap. It does not consume the state, does not change trap order, does not
change effects, and does not change a resource bound. The interpreter ignores
the debug record for execution and preserves it in the observation metadata
when the artifact carries it. A malformed record is rejected with V644 before
execution.

## 16. SIMD, wide integers, f128, fin, collections, and mutable views

This section defines the execution model of the numeric and collection
features. The verifier has checked the static forms; the interpreter applies
the value rules and the guards below.

### 16.1 SIMD lanes

A vector value has a fixed lane count and an element value per lane. Vector
arithmetic applies the scalar operation to each lane independently. Strict
floating-point order is preserved: lane results are computed in the declared
lane order, each lane uses IEEE 754 round-to-nearest-even, and no reassociation
or fusion occurs unless a fast-math attribute permits it. A vector reduction
evaluates its tree in the fixed order named by the instruction. A vector
operation that can trap evaluates lanes in ascending lane index order; the
first lane that traps determines the trap code and no lane result is written.
A vector load or store checks the whole footprint with the bounds, alignment,
permission, and initialization guards of section 4.1. A lane index that is a
run-time value and is out of range traps with T22.

An unaligned attribute on a vector or wide access relaxes the alignment guard.
The access still checks bounds, permission, and initialization and traps with
T4, T6, or T7; it does not trap with T5 when the target supports the unaligned
access. A target that does not support the unaligned access rejects the
module with V645.

### 16.2 Wide integers

An `int<N>` or `uint<N>` value is an integer of width `N` with an unsigned
residue in `[0, 2^N)`. Arithmetic wraps modulo `2^N` for both signed and
unsigned types. A division or remainder traps with T1 on zero and for no other
input; a shift takes its amount modulo `N`. A
conversion between wide types and between a wide type and a closed-width type
is `trunc`, `zext`, or `sext` and follows the width rules. An overflow-with-
overflow form produces the wrapped result and a flag computed from the exact
mathematical result. A wide operation has no implicit conversion to a closed
width; the adapter inserts the conversion explicitly.

### 16.3 f128

An `f128` value is an IEEE 754 binary128 bit pattern with a 16-byte layout and
16-byte alignment. Arithmetic, comparison, and conversion use IEEE 754
round-to-nearest-even semantics, and a NaN result is the canonical one (ADR-076).
A conversion to a narrower float is `fptrunc` and one from a narrower float is
`fpext`. A conversion to an integer traps with T13 on an out-of-range or NaN
value. A checked conversion whose mathematical result lies outside the
destination's declared range traps with T38. A literal is an exact 128-bit
hexadecimal bit pattern. A target that does not implement `f128` rejects the
module with V647; it must not silently lower `f128` to a narrower float.

### 16.4 fin range types

A `fin<N>` value carries a closed range `[lo, hi]` and the minimum integer
width that holds the range. A constant outside the range is rejected with
V648. A conversion into a `fin` range or an arithmetic result outside the
range is a range violation and traps with T38. A conversion from a `fin`
value to an integer is exact. The runtime representation is the minimum
integer width; the range invariant is checked at every operation that can
leave the range.

### 16.5 Collections

A slice or span is a view value carrying an origin, a base, and a length; a
vec is an owned aggregate carrying a base, a length, and a capacity; a tuple
uses the struct layout. A slice or vec element type is a first-class non-linear
type; a linear element type is rejected with V649. An array length is an
unsigned 32-bit integer. A slice bounds access traps with T4 on an out-of-range
index. A vec is released by its explicit release or cleanup path; the
interpreter reports a double release or a use after release as an invalid
operation or an invalid pointer. A `channel<T>` element type follows the
channel rule of section 9.4, not the collection rule.

### 16.6 Mutable views

A mutable view (`mut slice` or `mut span`) carries write authority; a shared
view (`slice` or `span`) carries read authority. A write through a read-only
view is rejected with V649 and traps with T6 at run time. A mutable view and a
shared view of the same range may coexist only with a verified split or
certificate; an unpartitioned overlap is V606 or V649. A view cannot outlive
its origin; a use of a view into a freed or invalidated origin is V613 or traps
with T8. A view may be stored in memory as a view value; its origin, base, and
length are checked at each access.

### 16.7 Trap mapping

The numeric and collection features add no trap codes of their own; they use the
existing numeric codes and the target-specific T38 range code. They use T1 for
integer division by zero, T2 for a result outside a range type and pointer
arithmetic overflow, T3 for a shift amount on a range type, T4 for out-of-bounds
access, T5 for alignment, T6 for permission, T7 for uninitialized access, T13 for
an out-of-range or NaN float-to-integer conversion or an unencodable load, store,
or call-boundary value, T18 for resource exhaustion, T22 for an invalid run-time
operation such as an out-of-range dynamic lane index, and T38 for a `fin`, `f128`,
or wide-integer range violation. A static violation is rejected with V645-V651
before execution. T38 is a range violation of a `fin` value, a checked `f128`
conversion, or a wide-integer conversion; T13 is an out-of-range or NaN numeric
conversion and an unencodable load, store, or call-boundary value.

## 17. Resource limits, trap codes, and termination outcomes

### 17.1 Resource limits

The interpreter checks the declared run budget before the transition that
would exceed it. Fuel exhaustion traps with T20; stack overflow traps with
T19; allocation, live-heap, and resource exhaustion trap with T18; the
operation limit traps with T35; the suspension limit traps with T34. A trap
occurs before any mutation of the trapping transition. A thread's stack limit
is per thread. A joined, awaited, or raced child's work, operation count,
allocation calls, allocation bytes, live heap, copy bytes, and suspensions are
summed into the parent's contract; a detached child's contract applies to the
child. A `par` composition sums the quantities of both sides; latency is the
maximum; stack is per thread.

### 17.2 Trap codes

The trap code set is T0 through T38. T36-T38 are the target-specific codes
declared by the target descriptor and the target/ABI contract. T0 through
T23 are unchanged. The v1 feature and target-specific codes are:

| Code | Name | Meaning |
| --- | --- | --- |
| T24 | `thread_error` | invalid thread handle or thread operation |
| T25 | `channel_error` | invalid channel operation, including a send on a closed channel |
| T26 | `future_error` | invalid future or task operation, including a take or await on a non-ready handle |
| T27 | `continuation_error` | invalid continuation operation, including use after handler removal |
| T28 | `unhandled_operation` | a perform has no installed handler |
| T29 | `exception_error` | invalid exception handle or malformed exception operation |
| T30 | `invalid_gc_operation` | invalid GC operation, including a barrier on a non-GC origin |
| T31 | `invalid_region` | invalid region token or region authority use |
| T32 | `dynamic_link_error` | dynamic symbol resolution, load, unload, or relocation failure |
| T33 | `feature_unavailable` | required target feature absent at run time |
| T34 | `suspension_limit` | declared `max_suspensions` bound exceeded |
| T35 | `operation_limit` | declared `max_ops` bound exceeded |
| T36 | `board_fault` | board vector table, startup, interrupt, or memory-map access is invalid |
| T37 | `component_abi_violation` | Canonical ABI lift, lower, borrow, handle, or component boundary is invalid |
| T38 | `range_violation` | `fin`, `f128`, or wide-integer conversion is out of range |

A target-specific trap code is declared by the target descriptor and the
target/ABI contract. A data race is an invalid
execution, not a trap. An uncaught failure and an uncaught exception are
distinct termination outcomes, not T-codes. The reference interpreter reports
the code of a trap exactly. That report is a diagnostic and not an observation
of the program (ADR-071). The verifier has checked that every `trap` terminator
uses a code in the closed set (V318).

### 17.3 Target-specific verification codes

The target-specific verification codes V728-V739 are checked by the static
verifier before execution; the interpreter never reports a V-code. V728
`gc_boundary_violation` rejects an invalid GC reference, root, barrier, stack
map, or safepoint at a boundary. V729 `unwind_boundary_violation` rejects an
exception crossing a `nounwind` boundary or an invalid unwind table or
landing pad. V730 `component_abi_violation` rejects an invalid WIT world,
Canonical ABI operation, borrow scope, handle, or component export. V731
`debug_metadata_violation` rejects a debug section that changes the loadable
image or is inconsistent with the debug model. V732 `feature_mix_violation`
rejects a link that mixes feature variants without a guard or dispatch edge.
V733 `dynamic_symbol_violation` rejects an invalid dynamic symbol, import,
export, interposition, or version. V734 `board_vector_violation` rejects an
invalid vector table, startup, or interrupt handler. V735
`abi_extension_mismatch` rejects a missing, malformed, or mismatched ABI
extension record. V736 `invalid_debug_model` rejects a debug model or
section inconsistent with the target. V737 `invalid_board_profile` rejects a
missing, malformed, or inconsistent board block. V738
`invalid_component_identity` rejects an invalid component block or WIT
world. V739 `invalid_symbol_versioning` rejects an invalid symbol versioning
model or version.

### 17.4 Termination outcomes

A run ends with one of: `Return(v*)`, `Trap(code)`, `UncaughtFailure(tag,
value)`, `UncaughtException(tag, value)`, `InvalidExecution(reason)`,
`Inconclusive(reason)`, or the mathematical classification `Diverge`. The
bounded interpreter never returns `Diverge`; a fuel stop is T20 and a host or
engine stop is `Inconclusive`. The observation of a finite run is the tuple
`(termination, values, trace, memory)`, where `Trap(code)` counts as one
termination for all codes; the thread set, the scheduler input,
the resource counters, and the GC roots are part of the run summary and are
not externally observable by the program.

## 18. Worked v1 examples

### 18.1 Thread spawn and join

The parent splits its state into a child state and a parent state, calls
`thread_spawn` with the child state, and receives a `thread<R, T>` handle.
The child runs the entry function with the child state. The parent later calls
`thread_join` with the handle and its state; the join blocks until the child
completes, synchronizes with the child completion, and merges the child's
final state into the parent state. The parent's row includes `sync`,
`blocking`, and the child's control effects. A write before the spawn is
visible to the child; a write in the child after the spawn is visible to the
parent after the join.

### 18.2 Channel send and receive

The sender calls `channel_send` with a value and a state; the receiver calls
`channel_recv` with the channel and a state. On a rendezvous channel the send
waits until a receiver is ready, and the receive waits until a sender is
ready. The send happens-before the corresponding receive. The received result
is `value(T)`; after the channel is closed and empty the result is `closed`. A
send on a closed channel traps with T25.

### 18.3 Future poll, suspend, and cancel

`future_new` creates a future with its non-linear captures. `future_poll`
runs the body with the state; a `suspend` returns `pending` with the state,
and the returned handle is suspended. A waker makes the future ready; the next
poll resumes the body with the state supplied by the poller. A `ready(T)`
poll is consumed by `future_take`. A cancellation delivered at a checkpoint
runs the cleanup in reverse acquisition order and returns a cancelled outcome;
an exception thrown during cleanup replaces the cancellation and propagates.

### 18.4 Handler perform and resume

`handler_install` installs a handler with a handled row `H` on the thread's
handler stack. `perform @op(args), state` finds the nearest handler for `@op`
and transfers the arguments and a one-shot continuation `cont<A, B>`. The
clause calls `resume` with a value of type `A`; the perform site receives the
operation result of type `B` and the state. A second use of the continuation
traps with T27; a perform with no handler traps with T28.

### 18.5 Failure and try

`fail T, %value, state` raises a failure with payload `%value`; the nearest
`try` handler for `T` receives the state at the fail point and the payload.
The handler returns the normal result types and the state. If no handler
exists, the failure propagates out of the function; an uncaught failure at the
process boundary is `UncaughtFailure(tag, value)`, not a T-code.

### 18.6 Exception and landing pad

`throw @e, %value, state` creates an exception object and unwinds. The nearest
catching handler or the function-level `unwind ^pad` block runs its landing
pad before the frame's stack origins are invalidated. The pad receives the
exception handle and the state at the throw point, runs cleanup, and ends with
`resume_unwind` or a normal return when it catches. An uncaught exception at
the process boundary is `UncaughtException(tag, value)`, not a T-code.

### 18.7 GC root, barrier, and collection

`gc_alloc` creates a GC origin. A store of a GC reference into a GC origin is
followed by `gc_barrier` in the same block with no intervening safepoint. A
stack slot marked with `gc_root` is a root. `gc_collect` requests a collection
at the next safepoint; the collector marks from the roots and reclaims
unreachable GC origins. A use of a collected reference traps with T8.

### 18.8 SIMD lane trap order

A vector operation with lanes 0 through N-1 evaluates the lanes in ascending
index order. The first lane that traps determines the trap code; no lane
result is written. A vector load checks the whole footprint before any byte is
read; an unaligned attribute relaxes the alignment guard but not the bounds,
permission, or initialization guards.

### 18.9 Data race as an invalid execution

Two threads write the same non-atomic location without a happens-before edge.
The interpreter reports `InvalidExecution(data_race)` and not a trap. A run
that instead synchronizes the writes through a channel, a join, or an atomic
release and acquire pair has a happens-before edge and is not a data race.
