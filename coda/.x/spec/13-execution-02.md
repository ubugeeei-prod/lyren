# Operational semantics · 2

[← 13-execution](13-execution.md) · [Contents](README.md) · [13-execution-03 →](13-execution-03.md)

[Coda Wire alpha](contracts.md#extension-proposal) · “Wire v1” here denotes this proposal · Part 2 of 3

## 4. Transition rules for terminators and control

### 4.1 Guard order and traps before mutation

Every instruction and terminator performs its runtime guards in a fixed
order before any state mutation. The order is:

1. Null check: a pointer operand that is null traps with T9 before any other
   check that would dereference it. `free` is the exception: its null
   check traps with T11, and it runs before the liveness check.
2. Origin and liveness check: a pointer with no live origin, or an origin
   that is freed, traps with T8. `free` is the exception: an already freed
   origin traps with T10.
3. Bounds check: the access footprint must lie within the live allocation,
   computed by subtraction without wrap; otherwise T4.
4. Alignment check: the access address must be aligned to the required
   alignment; otherwise T5.
5. Permission check: the access must have the required permission for the
   address space and the allocation kind; otherwise T6.
6. Initialization check: a load must find every byte of its footprint
   initialized; otherwise T7.
7. Encoding and value-domain check: a value that cannot be encoded for its
   type at a load, store, or call boundary, or a float-to-integer conversion
   that is out of range or NaN, traps with T13. A `fin` range violation, a
   checked `f128` conversion outside its declared range, or a wide-integer
   range violation traps with T38.
8. Operation-specific protocol check: an atomic ordering or type violation
   traps with T14; a synchronization violation traps with T15; an MMIO or
   volatile fault traps with T16; an invalid operation traps with T22; an
   invalid state token use that is not a `state_split` certificate mismatch
   traps with T23; an overlap violation traps with T21; an
   enum tag mismatch traps with T12; a stack limit traps with T19; a resource
   limit traps with T18; a fuel limit traps with T20.

The feature-specific guards run after the memory guards of steps 1 through 7
and before the resource guards of step 8, in this order: a thread guard
(T24), a channel guard (T25), a future or task guard (T26), a continuation
guard (T27), an unhandled-operation guard (T28), an exception guard (T29), a
GC guard (T30), a region guard (T31), a dynamic-link guard (T32), a feature
guard (T33), a suspension guard (T34), and an operation guard (T35). Each
guard checks the handle, the state of the runtime object, and the
preconditions of the operation before any mutation. A thread that is not the
owner of a thread-local origin, a channel that is closed, a future that is not
ready, a continuation whose handler is removed, a GC origin that is collected,
a region token used outside its region, a dynamic origin that is unloaded, a
required feature that is absent, a suspension budget that is exhausted, and an
operation budget that is exhausted each trap with the corresponding code
before the instruction changes memory, the state, or the trace.

A trap occurs before any mutation caused by the trapping instruction. The
interpreter must not partially write a destination, create an allocation,
mark an allocation freed, split or merge a state, or emit a trace event
before every guard of the instruction has passed. The guards of a `copy`
check both ranges and the overlap rule before the first byte is written. The
guards of an `alloc` check the size, alignment, address space, and resource
budget before the origin is created. The guards of a `free` check the
pointer, origin, liveness, ownership, and permission before the origin is
marked freed. A `state_split` has no certificate guard and no runtime trap;
its certificate is a static proof, and the interpreter only partitions the
grants.

For a division or remainder a zero divisor traps with T1, and every other input
has a result. On a range type the zero check comes first, then T3 for a shift
amount, then T2 for a result outside the range. For a conversion, the
out-of-range or NaN check traps with T13 before any result is produced; a
`fin`, checked `f128`, or wide-integer range check traps with T38.

### 4.2 Terminators

- `br %cond, ^then(args), ^else(args)`: evaluates the condition. The
  condition is `i1`. Only the selected edge executes. The selected edge's
  arguments are evaluated and assigned to the successor's block parameters
  simultaneously. The unselected edge's arguments are not evaluated and no
  effect of the unselected edge occurs. The state, if present, is passed to
  the selected edge only.
- `jmp ^target(args)`: evaluates the arguments, assigns the successor's block
  parameters simultaneously, and transfers. No condition. No trap.
- `switch iN %v, default ^d(args), case C1 ^a(args), ...`: evaluates the
  switch value, selects the unique case equal to the value, or the default
  when no case matches. Only the selected edge executes. Cases are unique and
  the default is required; the verifier has checked both.
- `return args`: evaluates the return values, pops the current frame, and
  binds the values into the caller's continuation or finishes the run. The
  return values match the function result signature. If the function has a
  state result, the return value includes the final state token; the state
  is consumed by the return.
- `trap T<code>, state %s` or `trap T<code>`: terminates the run with the
  specified code. When the function has a state token, the terminator
  consumes it before terminating. The state is not used after the trap.
- `unreachable, state %s` or `unreachable`: terminates the run with T0.
  Consumes the state if present.
- `diverge, state %s` or `diverge`: never returns. Consumes the state if
  present. A bounded interpreter does not return from a `diverge`; it runs
  until the budget stops it and reports `Inconclusive`.
- `tailcall @callee(args)`: performs a tail call. The callee's results are
  returned directly to the current frame's caller. The terminator consumes
  the current state when the caller has one and produces no state or results
  after the terminator. The callee's traps apply. The verifier has checked
  the signature match (V514).
- `tailcall_indirect %fn(args)`: the same as `tailcall` with a function
  reference operand. Traps with T8 for an invalid function pointer and T13
  for a signature mismatch. The verifier has checked the function reference
  (V515).
- `fail T, %value, state`: raises a recoverable failure with payload
  `%value` of type `T` and transfers to the nearest `try` handler for `T` in
  the current thread. If no handler exists, the failure propagates out of the
  function as a failure return. The state token is consumed when present. A
  failure is not a trap and does not terminate the process unless it is
  uncaught at the boundary.
- `throw @exception, %value, state`: creates an exception object with the
  tag of `@exception` and the payload `%value`, and raises it. The exception
  unwinds to the nearest handler or landing pad in the current thread; if none
  exists, it propagates out of the function. The state token is consumed when
  present and passed to the landing pad. An uncaught exception is a distinct
  termination outcome, not a T-code.
- `resume_unwind %e, state`: continues unwinding after a landing pad has run
  cleanup. The exception handle `%e` is consumed. The state token is consumed
  when present. The terminator has the `throw` effect and traps with T29 when
  `%e` is not a live caught exception.

### 4.3 Block parameters and edge evaluation

When a terminator selects an edge, the interpreter snapshots all edge
operands in source order, then assigns them simultaneously to the
successor's block parameters. A loop back edge is evaluated the same way; the
new values do not overwrite the operands before the snapshot. If an edge
argument evaluation can trap, the trap occurs before the assignment. A
conditional branch evaluates only the selected edge's arguments; the
unselected edge's arguments are not evaluated, so a trapping expression in an
unselected edge does not trap. The verifier has checked that the edge arity
and types match the successor parameters.

## 5. Fuel, stack, memory, and engine limits

### 5.1 Work units and fuel

The interpreter charges work units before each transition. The charge is:

- `1` for every instruction and terminator, including `return` and every
  control transfer.
- `1 + ceil(length / 8)` for `copy` and `fill`, where `length` is the `i64`
  byte length operand.
- `1 + ceil(size / 64)` for `alloc`, where `size` is the `i64` byte size.
- `1 + ceil(size / 64)` for `alloc_try` and `gc_alloc`, where `size` is the
  `i64` byte size.
- `1 + ceil(width / 64)` for an arbitrary-width integer, `f128`, or `fin`
  instruction, where `width` is the bit width of the type.
- `1 + ceil(lanes / 8)` for a vector or mask instruction, where `lanes` is
  the lane count.
- `1` for `thread_yield`, `blocking_point`, `suspend`, `cancel_checkpoint`,
  `future_new`, `future_waker`, `wake`, `future_cancel`, `future_drop`,
  `task_cancel`, `task_drop`, `handler_new`, `handler_install`,
  `handler_remove`, `perform`, `resume`, `abort`, `channel_new`,
  `channel_send`, `channel_try_send`, `channel_recv`, `channel_try_recv`,
  `channel_close`, `gc_root`, `gc_unroot`, `gc_barrier`, `gc_safepoint`,
  `gc_collect`, `region_create`, `region_split`, `region_merge`,
  `region_join`, `tls_get`, `tls_set`, `dynamic_load`, `dynamic_resolve`,
  `dynamic_unload`, `feature_test`, `exception_tag`, `exception_payload`,
  `landingpad`, and `try_exc`.
- `1` plus the work of the child or polled body for `thread_spawn`,
  `thread_join`, `thread_await`, `thread_race`, `thread_detach`,
  `future_poll`, `future_submit`, `task_await`, and `try`; the work of a
  child thread or a submitted task is charged to that thread or task as it
  executes, and the observing transition charges only its own cost.
- `1 + ceil(lanes / 8)` for a vector reduction, in addition to the per-lane
  work of the reduction tree.
- `0` for entry setup, including the entry frame's initial binding.
- `0` for a scheduler step that selects a ready thread; the transition the
  scheduler enables charges its own work.

If the remaining fuel is less than the charge of the next transition, the run
traps with T20 before the transition and before any mutation of that transition.
The fuel is a declared run budget, not a property of the program; the program's
resource contract may also declare a `max_work` bound, which the resource checker
verifies statically. The reference interpreter's fuel and the resource contract's
`max_work` are separate quantities. Fuel exhaustion is an observable trap T20 and
is inconclusive for the mathematical question of whether the program would diverge
without the bound. T20 is a run-contract trap and is not a function effect token:
a pure function (empty effect set) or a total function (no `trap` or `diverge`
effect) has no trap effect, yet a run with bounded fuel can stop it with T20. A
program that sets its own budget charges it with `spend` of
[chapter 43](43-lyren.md#6-budgets), and running out of that ends the run
*exhausted*, which is no trap (ADR-073). The effect set describes the program's
declared control effects; the run contract describes the bounded execution
environment.

### 5.2 Stack and memory limits

The stack limit is checked before a frame push. If the new total stack bytes
would exceed the limit, the run traps with T19 before the push. T19 is a
run-contract trap and is outside the function effect set. The memory
limit is checked before an allocation commits; if the new allocation would
exceed the memory limit, the run traps with T18 before the origin is created.
The allocation-count limit and the trace-event limit are checked the same
way, before the allocation or the event. A limit that is not declared is
unbounded. An implementation may impose a lower local limit, but it must
report that it stopped there and must not silently truncate.

T19 is the last resort for a program that did not ask. Lyren
[has to know before a frame is entered](../../../lyren/.x/spec/31-cost.md#stack-capacity)
whether there is room and to report a failure otherwise. A program does this with
the `room` and `enter` charges of [chapter 43](43-lyren.md#5-stack-capacity), and
the image reserves enough stack for them. T19 cannot occur in such a program
(ADR-073).

The stack limit is per thread. A spawned thread's stack is bounded by its
entry function's contract, not by the parent's. The operation limit is
checked before an effect operation commits; an operation that would exceed
`max_ops` traps with T35 before the operation. The live-heap limit is
checked before an allocation commits; an allocation that would raise the live
heap above `max_live_heap` traps with T18 before the origin is created. The
suspension limit is checked before a `suspend` commits; a suspension that
would exceed `max_suspensions` traps with T34 before the state is suspended.
The allocation-call, allocation-byte, and live-heap limits count an attempted
allocation even when it fails. A thread or task that is detached is bounded by
its own contract; a joined, awaited, or raced child's quantities are summed
into the parent's contract.

### 5.3 Engine limits and inconclusive results

A run is `Inconclusive(reason)` when the interpreter stops without a
program-level termination. The reasons are:

- `host_stack_exhausted`: the interpreter's own frame stack or host call
  stack is exhausted before the declared stack limit is reached.
- `engine_limit`: an implementation resource limit that is not part of the
  declared run budget is reached.
- `unsupported_model`: the module uses a concurrent memory profile or an
  external contract that the reference interpreter does not model.
- `external_model_missing`: an external call has no selected model.
- `unsupported_schedule`: the run depends on a schedule not covered by the
  declared scheduler input.
- `unsupported_blocking`: a blocking operation has no modeled waiter.
- `unsupported_executor`: the run depends on an executor the interpreter does
  not model.
- `unsupported_collector`: the run depends on a moving collector.
- `unsupported_abi`: the run depends on a handler or continuation ABI the
  interpreter does not model.
- `unsupported_dynamic`: the run depends on dynamic loading or relocation.

A fuel stop, a host stack exhaustion, or an engine limit is inconclusive for
mathematical divergence. The bounded interpreter never claims that a program
diverges merely because its budget stopped. It reports the trap code when a
declared budget is exhausted (T20 for fuel, T19 for stack, T18 for resource)
and reports `Inconclusive` when the interpreter itself cannot continue.

The interpreter is invoked with an explicit run contract that names the
target descriptor, the memory profile, the feature set, the external models,
the allocation policy, and the budgets. A missing model is unsupported, never
success. A host passthrough is not a model. A run whose target or feature set
does not match the module is rejected before execution, not run.

## 6. Determinism, scheduling, and the external boundary

A module that does not use `coda.v1.threads` executes on one thread. The
transition function is deterministic: for a given configuration there is
exactly one enabled transition, and it yields exactly one successor
configuration or one trap. There is no scheduler choice, no address-space
randomization, no host-address dependence, and no wall-clock dependence. The
address allocator is a deterministic monotonic bump allocator per address
space. The frame stack order is deterministic. The order of the external trace
is the program's effect order.

A module that uses `coda.v1.threads` executes on a set of threads with an
explicit scheduler. The scheduler is the input `S` of the configuration; the
default is a deterministic round-robin over ready threads in ascending thread
identity order. For a fixed module, fixed invocation input, fixed target
descriptor, fixed feature set, and fixed scheduler, the transition function is
deterministic. There is no host thread, no real-time guarantee, and no
fairness guarantee beyond the scheduler input. The scheduler selects a ready
thread; a blocked thread is not ready until its modeled waiter is satisfied;
a suspended future or task is not ready until a waker or the executor makes
it ready. A run whose result depends on a schedule not covered by the input
is `Inconclusive(unsupported_model)`.

The interpreter tracks the happens-before relation of section 9. A data race
is an invalid execution: when two conflicting accesses to the same non-atomic
location are unordered by happens-before, the run ends with
`InvalidExecution(data_race)`. A data race is not a trap and has no T-code. A
volatile access is not a synchronization edge and does not justify a race.

Concurrent memory profiles are modeled explicitly by the thread model. A
module that declares `release_acquire` or `sequentially_consistent` and uses
atomics executes under the explicit thread model with the declared ordering;
a run that depends on interthread visibility not covered by the declared
synchronization is `Inconclusive(unsupported_model)`. The target memory model
and the thread model are declared inputs. A nondeterministic profile's
permitted observations are defined by the explicit thread model, not by the
reference interpreter's default.

A `state_split_sync` is checked against the minimal synchronization protocol
that the interpreter models for its declaration kind, such as matching
acquire and release pairs for a mutex-like declaration. A violation of that
modeled protocol traps with T15. A run that depends on a protocol the
interpreter does not model is `Inconclusive(unsupported_model)`. The
interpreter does not prove the implementation of the named protocol.

The unsupported models are: an OS thread scheduler, a real-time or fairness
guarantee, dynamic loading or relocation, a blocking operation with no
modeled waiter, a moving collector, an unmodeled executor, and an unmodeled
handler or continuation ABI. An unmodeled case is not a trap and not a
successful execution. A statically known violation is rejected before
execution with a V-code; a reached runtime violation traps with its T-code.

External calls, clocks, entropy, interrupts, and devices are modeled through
explicitly selected contracts. The reference interpreter does not call the
host. An external call consumes a model that returns a value or a failure and
records an `external_call` event. A missing model is `Inconclusive` or a
pre-execution rejection, never a host call.

## 7. Relation to the Wire v0 scalar semantics

Wire v0 is the frozen JSON format with one block, `i32` values, earlier
operands, checked call arity, and a single result. Its scalar contract is in
[`semantics.md`](semantics.md). The v0 interpreter has these rules: validate
the entire module first; invoke an export at its declared arity; values are
elements of the integers modulo 2^32; signed wire literals map to residues;
a frame consists of the function, the next instruction index, and an ordered
vector initially containing the arguments; a call snapshots argument values
in operand order, advances and suspends the caller, and pushes a fresh callee
frame; at end of block the return index is selected, the frame is popped and
the value appended to the waiting caller, or the outermost return finishes;
every listed instruction runs even when its result is unused; a recursive
cycle can diverge; a fuel stop, host stack exhaustion, or engine limit is
inconclusive for mathematical divergence; a bounded interpreter charges one
unit before each transition including return; entry setup costs zero; a
verifier rejection precedes execution and has no trace.

The v1 reference interpreter, restricted to the migrated v0 fragment, agrees
with the v0 scalar interpreter on the observable result and the fuel count.
The explicit migration is:

- Add one target descriptor and one memory profile to the module. The target
  descriptor and the memory profile are required by v1 and have no v0
  counterpart.
- Map each v0 function to one v1 function with one block `^entry`. The block
  parameters match the v0 arguments in count, order, and type `i32`.
- Map each v0 instruction at index `i` to a v1 instruction producing SSA
  value `%i`. `const` maps to `const i32`. `add`, `sub`, and `mul` map to the
  v1 instructions of the same names on `i32`. `call` maps to `call` with the
  same callee and argument values. No v0 instruction has a v1 trap.
- Map the v0 `ret` index to a `return` terminator returning `%ret`.
- Preserve the function name, the export list, and the call graph.

The migrated module is verified by the v1 verifier with V-codes. The v1
interpreter executes it with the same frame discipline, the same argument
snapshot, and the same one-unit-per-transition fuel charge. Because the
migrated fragment uses only `const`, `add`, `sub`, `mul`, `call`, and
`return`, and because those v1 instructions do not trap, the run either
returns the same `i32` residue or diverges. The final memory is empty in both
models. The v0 P-codes remain authoritative for v0 input; the v1 verifier
never accepts a v0 JSON module. A v1 reader may expose a separate v0
compatibility mode that runs the v0 reader and reports P-codes; it must not
silently upgrade v0 semantics to v1 semantics.

The v1 graph, memory, and effect rules are requirements for the new
representation. They grant no new v0 encodings. A v0 module is never
executed by the v1 interpreter without the explicit migration, and a v1
module is never executed by the v0 interpreter.

## 8. Examples

### 8.1 Positive example: checked division and memory

Consider this accepted v1 function, which takes a state token, stores a
value, divides by a nonzero constant, and returns the quotient:

```
fn @example(%s: state, %p: ptr<0>, %a: i32) -> (i32, state)
    cc coda effects { write, trap } {
  ^entry(%s: state, %p: ptr<0>, %a: i32):
    %one = const i32 1
    %s1 = store i32 %a, %p, align 4, %s
    %two = const i32 2
    %q = sdiv %a, %two
    %r = add %q, %one
    return %r, %s1
}
```

The run with `a = 7`, a pointer to a live 4-byte origin, and a valid state
token proceeds as follows. The entry setup costs zero. `const 1` costs one
unit and binds `%one`. `store` costs one unit; its guards pass (the pointer
is non-null, its origin is live, the 4-byte footprint is in bounds, the
alignment is 4, the write permission is present, and the value is encodable);
the store writes the four bytes and produces `%s1`. `const 2` costs one unit.
`sdiv` costs one unit; the divisor is 2, so no T1; the result is 3.
`add` costs one unit; the result is 4. `return` costs one unit and finishes
with `Return((4, state))`. The trace is empty. The final memory contains the
four stored bytes. The work count is 6.

The same module with a divisor of zero would not be rejected by the verifier
if the divisor is a run-time value. The interpreter would trap with T1 before
the store only if the store followed the division; in this module the store
precedes the division, so the store has already occurred and is retained in
the observation. A trap occurs before the mutation caused by the trapping
instruction, not before earlier instructions.

### 8.2 Negative example: trap before mutation

Consider a `copy` with `overlap false` whose source and destination ranges
overlap. The guards run in order: the null checks, the origin and liveness
checks, the bounds checks of both ranges, the alignment checks, the
permission checks, the initialization check of the source, and the overlap
check. The overlap check fails with T21. No byte of the destination is
written. The run ends with `Trap(T21)` and the trace collected before the
copy. The verifier accepted the module because the overlap is a run-time
property of the pointer values.

### 8.3 Negative example: verifier rejection precedes execution

A function declares effects `{ read }` but calls a function with effect
`write`. The v1 verifier rejects the module with V624 at the call before any
frame is pushed. No trace is produced, no fuel is charged, and the interpreter
is not invoked. This is not a trap and does not have a T-code. The v0
namespace is unaffected.

### 8.4 Negative example: state linearity

A function with a state parameter uses the state in a `store` and then uses
the same state value again in a second `store`. The verifier rejects the
module with V604 at the second use. The interpreter is not invoked. A module
that the verifier accepted but that reaches a state use with an invalid token
at run time is a T23 trap; the verifier's linearity check is the primary
defense and the interpreter's token check is the second line of defense.

### 8.5 Positive example: v0 scalar agreement

The v0 module `{"version":0,"exports":["double"],"functions":[{"name":"double","args":1,"body":[["add",0,0]],"ret":1}]}`
migrates to a v1 function with one block, `%0 = add %arg0, %arg0`, and
`return %0`. For the argument 4 the v0 interpreter returns 8 and charges one
unit for the `add` transition and one for the return, for a total of 2. The
v1 interpreter returns the same `i32` residue 8 with the same work count. The
v0 verifier reports P-codes for the v0 module; the v1 verifier reports
V-codes for the migrated module. Neither reader accepts the other format.

### 8.6 Negative example: fuel and inconclusive

A module with a recursive call cycle and no base case is accepted by the
verifier. The interpreter runs until the declared fuel is exhausted and then
returns `Trap(T20)`. The same run with an interpreter that stops on a host
limit before the declared fuel is exhausted returns `Inconclusive(engine_limit)`.
Neither result is `Diverge`. A claim that the program diverges requires an
argument about the mathematical semantics, not a bounded run.

## 9. Threads, scheduling, channels, TLS, and blocking

This section defines the execution model of `coda.v1.threads`,
`coda.v1.tls`, `coda.v1.channels`, and the `blocking` effect.

### 9.1 Thread creation and the scheduler

`thread_spawn %entry(args, %s_child), state %s0` consumes the child state
`%s_child` and the parent state `%s0`, publishes the parent state to the
child, and starts the child. It returns `(thread<R, T>, state)`: the parent
state is the parent's own state, and the handle holds the child's final state
until join, await, race, or detach. The child thread is created with the entry
function's frame stack, the child state token, an empty handler stack, and
fresh thread-local instances. The child status is `ready`.

The spawn publishes the parent state: every write in the parent state before
the spawn happens-before the child entry. The parent must not use the child
state after the spawn and must not use the parent state concurrently with the
spawn. A linear argument is moved to the child and is not available in the
parent. A child that receives a heap or arena owner becomes the owner for the
purposes of the state.

The scheduler selects one ready thread at a time and executes one transition
on it. The default scheduler is round-robin over ready threads in ascending
thread identity order. A thread that is blocked, suspended, or finished is not
ready. A scheduler step charges zero work units; the transition it enables
charges its own work. The child's executed work is charged to the child, not
to the parent.

When a child thread finishes, its private origins (stack and thread-local) are
invalidated, its handler scopes are removed, and its shared origins remain in
`M`. The child's final state is stored in its thread handle. A joined, awaited,
or raced child's shared origins are merged into the parent at the join, await,
or race; a detached child's shared writes are published without a join edge.

### 9.2 Join, await, race, and detach

`thread_join %h, state %s0` consumes the handle and the parent state, blocks
the parent until the child completes, synchronizes with the child completion,
merges the child's final state into the parent state, and returns
`(T, state)`. The child's private origins are invalidated at thread exit; the
child's shared origins are merged. A child trap, failure, or exception is
delivered to the parent through the join; the parent's row includes the
child's corresponding control effect.

`thread_await %h, state %s0` is the cooperative await in an async context. It
has the same merge and delivery rules as `thread_join`; the current task may
suspend while waiting. `thread_race %ha, %hb, state %s0` waits for the first
child to complete, cancels the other, merges the winner's state, discards the
loser's state after cancellation, and returns the winner's result and the
merged state. The two children have the same result type `T`. The loser's
cleanup effects are part of the instruction's row.

`thread_detach %h, state %s0` consumes the handle, detaches the child,
discards the child's final state, and returns the parent state. The child must
be detached-safe: no argument and no origin the child can reach may be a
parent-local stack or thread-local origin. A detached child's uncaught
failure, exception, or trap is an uncaught thread termination and is not
delivered to the parent.

A thread join or await is a synchronization merge, not a control-flow join.
The result authority is the union of the parent and child grants justified by
the split, and the result initialized bytes are the union. Overlapping grants
that are not the same grant trap with T15. A merge cannot mint authority.

### 9.3 Happens-before and data races

The happens-before relation is the transitive closure of these edges:

- a spawn publishes the parent state to the child entry;
- a child completion synchronizes with the parent's observation in join,
  await, or race;
- a channel send synchronizes with the corresponding receive;
- a mutex unlock synchronizes with the next acquisition of the same lock;
- an atomic release synchronizes with an acquire that reads it;
- a detached thread's completion publishes its shared writes, but the parent
  has no join edge and observes them only through another synchronization
  operation.

Scheduling, wall time, `thread_yield`, and a volatile access alone add no
happens-before edge. Two conflicting accesses to the same non-atomic location
(at least one of which is a write) that are not ordered by happens-before form
a data race. A data race ends the run with `InvalidExecution(data_race)`. A
data race is not a trap and has no T-code. The interpreter tracks the
happens-before relation and the access history of each shared origin; it
reports the first unordered conflicting access in the deterministic transition
order.

### 9.4 Channels

`channel_new capacity, state` creates a channel with the given capacity;
capacity 0 is a rendezvous channel. The channel owns values in transit.
`channel_send %ch, %value, state` blocks while the channel is full, transfers
ownership of the value into the channel, and returns the state.
`channel_try_send %ch, %value, state` does not block; it returns `i1` (1 when
the value was sent, 0 when the channel was full) and the state. The value is
consumed; on failure it is discarded. `channel_recv %ch, state` blocks while
the channel is empty and not closed; it returns `(channel_result<T>, state)`
with `value(T)` for a received value or `closed` when the channel is closed
and empty. `channel_try_recv %ch, state` is the non-blocking receive with the
same result type. `channel_close %ch, state` closes the channel; buffered
values remain receivable, and after the buffer is empty a receive returns
`closed`. A send on a closed channel traps with T25.

The channel buffer is a FIFO queue. A blocking send waits until the channel has
space or a receiver takes the value; a blocking receive waits until a value is
available or the channel is closed and empty. A send happens-before the
corresponding receive. The channel handle may be copied; closing it closes the
channel for all copies. A channel element that is a GC reference is a root
while the channel is live. The channel object is not freed by `free`; its
runtime lifetime ends when it is closed and unreachable.

### 9.5 Thread-local storage

A `thread_local @name : T = init` declaration creates one origin per thread at
thread start with thread lifetime and the initial grants `read`, `write`,
`atomic`, and `volatile`. The initializer is a constant expression and is
evaluated per thread at thread start. `tls_get @name, state` returns
`(ptr<6>, state)` to the current thread's instance; `tls_set @name, %value,
state` stores a value of the declared type into the current thread's instance
and returns the state. A TLS access from a thread other than the owner traps
with T6. A thread exit invalidates its thread-local origins; a pointer to an
invalidated TLS origin traps with T8. A `free` of a thread-local origin traps
with T11. A GC reference stored in a thread-local instance is a root; thread
exit unroots it.

### 9.6 Blocking

The `blocking` state effect means that the operation may block the executing
thread. `thread_join`, `thread_await`, `channel_send`, `channel_recv`,
`blocking_point`, and imported blocking calls contribute `blocking`. The
interpreter models a blocking operation as a wait with the scheduler. A
blocking operation with no modeled waiter is
`Inconclusive(unsupported_blocking)`. A blocking operation does not add a
happens-before edge by itself; the synchronization operation that accompanies
it, such as a join or a channel transfer, supplies the edge.
