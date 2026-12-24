# Control instructions and terminators

[← 06-aggregates-02](06-aggregates-02.md) · [Contents](README.md) · [07-control-02 →](07-control-02.md)

[Extension proposal](contracts.md#extension-proposal) · “Wire v1” here denotes the proposed format · Part 1 of 3

This chapter continues in the following files.

- [07 · 4. Terminators](07-control-02.md)
- [07 · 6. Verifier rule index](07-control-03.md)

Status: normative Wire v1 instruction reference. This file is part of
[IR](02-modules.md). The authoritative list of mnemonics, effects, trap codes, and
verifier error codes is [`36-registry.md`](36-registry.md). The grammar is
in [`17-wire.md`](17-wire.md), the type system is in
[`03-types.md`](03-types.md), and SSA, dominance, and CFG rules are in
[`04-values.md`](04-values.md).

## 1. Scope

This file defines every Wire v1 control instruction and every terminator:

- non-terminator control instructions: `call`, `call_indirect`;
- terminators: `br`, `jmp`, `switch`, `return`, `trap`, `unreachable`,
  `diverge`, `tailcall`, `tailcall_indirect`, `fail`, `throw`, and
  `resume_unwind`;
- the v1 control instructions for threads, channels, futures and async,
  effect handlers and continuations, recoverable failure, exceptions,
  dynamic linking, and runtime feature dispatch.

It also defines the state-token discipline for branches and joins, the parallel
assignment of edge arguments, and the complete trap-code table T0 through T38.
Scalar instructions are in [`05-scalar.md`](05-scalar.md),
aggregate instructions are in [`06-aggregates.md`](06-aggregates.md),
pointer instructions are in [`08-pointers.md`](08-pointers.md),
and memory instructions are in
[`10-access.md`](10-access.md).

Every basic block ends with exactly one terminator. A block with no terminator
is rejected with V403; a block with more than one is rejected with V404. The
entry block has no predecessors; an edge that targets the entry block is
rejected with V402. A branch target that is not a block of the same function is
rejected with V406. All blocks, including blocks that are unreachable from the
entry, must be well-formed.

## 2. Common rules

### 2.1 Effects and control effects

The closed effect set is:

- state effects: `read`, `write`, `alloc`, `free`, `external`, `sync`,
  `atomic`, `volatile`, `mmio`, `trace`, `blocking`, `async`, `gc`,
  `region`, `dynamic`, `handler`;
- control effects: `trap`, `diverge`, `fail`, `throw`.

An instruction's state effects are fixed by its opcode and attributes. Its
control effects are:

- `trap` when the instruction's trap column is non-empty, or when the
  instruction is a `trap` or `unreachable` terminator, or when a `call` or
  `call_indirect` targets code whose effect set contains `trap`;
- `diverge` when the instruction is `diverge`, or when a `call`,
  `call_indirect`, `tailcall`, or `tailcall_indirect` targets code whose effect
  set contains `diverge`.
- `fail` when the instruction is a `fail` terminator, or when a `call`,
  `call_indirect`, `tailcall`, `tailcall_indirect`, `thread_join`,
  `thread_await`, `thread_race`, `task_await`, or a `try`/`try_exc`
  handler propagates a failure;
- `throw` when the instruction is a `throw` or `resume_unwind` terminator,
  or when a call or handler propagates an exception.

A function's declared effect set must contain every state and control effect
contributed by every instruction and every call in its body. An effect set that does not cover an instruction or call, including a missing required effect token, is rejected with V624 (`effect_signature_mismatch`). A declared effect set may contain effects that
the body does not use; the relation is a superset, not an equality.

A state-pure function has no state effects, no `state` parameter, and no
`state` result. It may declare `trap` or `diverge` and may therefore have
control effects. A pure function has no effects at all. A function with at
least one state effect has exactly one `state` parameter, in the first
parameter position, and exactly one `state` result, in the last result
position. No other parameter or result may be `state`.

A function may declare a state effect that its body does not exercise; the
declared set is a superset of the body's effects. The examples in this file
that thread a state token through a computation with no memory operation
declare `read` for this reason.

### 2.2 State tokens in control flow

A `state` value is linear: it is defined once and must be used exactly once on
every execution path that continues. A `state` value may be a function
parameter, a function result, a block parameter, an instruction result, or an
instruction operand. It may not be stored in memory, placed in an aggregate, or
passed through a global.

The state token is per thread. A thread's state is created by `thread_spawn`
from a state produced by `state_split` or `state_split_sync`; a state token
is not shared with another thread as an ordinary value. The v1 feature set
adds the linear handle types `region<@r>`, `future<R, T>`, `task<R, T>`,
`thread<R, T>`, `cont<A, B>`, `handler<H>`, and `handler_scope`. Each handle
follows the same use-exactly-once rule as `state`; the handle rules are in
`state-tokens-and-linearity.md` section 12.

The verifier rules for linearity are:

- V603 (`state_linearity_violation`): a state value is not used exactly once on
  a path;
- V604 (`state_used_twice`): a state value is used twice on one path;
- V605 (`state_missing_on_path`): a path reaches a return or terminator without
  consuming the state;
- V600 (`missing_state_operand`): an effectful instruction lacks a state
  operand;
- V601 (`unexpected_state_operand`): an instruction has a state operand where
  none is allowed;
- V602 (`state_type_mismatch`): a state operand or result is not `state`.

A terminator consumes the current state in exactly one of these ways:

- `br`, `jmp`, and `switch` pass the state to every successor edge. The state
  value appears as an edge argument on each edge. The verifier treats the two
  or more edge uses as mutually exclusive uses of one linear value, because
  only one edge executes at run time. The state is not duplicated at run time.
  Omitting the state from any edge is rejected with V412 (edge arity) or V605.
- `return` returns the state as the last result value. The returned state is
  consumed by the return.
- `trap`, `unreachable`, and `diverge` consume the state through the optional
  `state %s` operand. The operand is required when the containing function has
  a state token and is forbidden when it does not.
- `fail`, `throw`, and `resume_unwind` consume the state through the optional
  `state %s` operand with the same rule. The state is passed to the failure
  handler or landing pad.
- `tailcall` and `tailcall_indirect` pass the state as the first argument to
  the callee when the callee has state effects. The callee's state result is
  the caller's state result. No state value remains after the terminator.

A `state` value may not be dropped. A branch that carries a state token must
pass it on every edge, and a join block receives the state through its block
parameter. A join cannot mint a permission or duplicate a state. The full
split/merge rules are in
[`11-state.md`](11-state.md).

### 2.3 Edge arguments and simultaneous assignment

The syntax of an edge is `^label(a1, a2, a3)`, where each argument is an SSA
value. Branch, jump, and switch edges match the successor's block parameters
by position. The number of arguments must equal the number of successor block
parameters, else V412 (`edge_arity_mismatch`). Each argument type must equal the
corresponding parameter type, else V413 (`edge_type_mismatch`).

All edge operands are evaluated simultaneously before any successor block
parameter is assigned. This rule applies to conditional edges, unconditional
edges, switch edges, and loop back edges. A back edge that appears to swap two
values is well-defined: the right-hand sides are the values from before the
branch, and the successor parameters receive those values after all right-hand
sides are read. For example, a block with parameters `(%s: state, %x: i32,
%y: i32)` and an edge `jmp ^loop(%s, %y, %x)` swaps `%x` and `%y`; it does not
first overwrite one and then read the overwritten value. This is the parallel
move rule that the register allocator and the backend must preserve.

A conditional branch evaluates its condition and only the selected edge
executes. The unselected edge's arguments are not evaluated at run time, but
they are still verified for arity and type. A `switch` evaluates its selector
once and executes exactly one edge.

### 2.4 Terminator well-formedness

The following rules apply to every terminator:

- exactly one terminator per block (V403, V404);
- the terminator is the last instruction of the block;
- every successor label is a block of the same function (V406);
- the entry block is never a successor (V402);
- every edge has the arity and types required by the successor block (V412,
  V413);
- a terminator that consumes the state does so exactly once on each path
  (V603, V604, V605);
- a terminator with no successors (`return`, `trap`, `unreachable`, `diverge`,
  `tailcall`, `tailcall_indirect`, `fail`, `throw`, `resume_unwind`) is the
  end of its path.

A block that is unreachable from the entry is still verified. A cross-block use
in an entry-unreachable region requires an explicit block parameter; a use that
would rely on dominance from an unreachable region is rejected with V411
(`unreachable_cross_block_use`).

Local SSA value names are function-wide unique across all blocks. A block
parameter or instruction result that reuses a name defined in another block is
a duplicate value definition rejected with V408 (`duplicate_value_definition`).
The entry block's parameters mirror the function parameters and denote the same
values; every other block parameter and every instruction result has a distinct
name. The examples in this file follow this rule: the state threaded through a
loop is named `%s0` in the entry block, `%s1` in the loop header, `%s2` in the
loop body, and `%s3` in the exit block.

## 3. Non-terminator control instructions

### 3.1 `call`

Syntax:

```
%r1, %r2 = call @callee(%a1, %a2)
call @callee(%a1, %a2)
```

The result binding is present exactly when the callee's result list is
non-empty. A callee with one result uses one name; a callee with several
results uses one name per result in signature order.

Types: `@callee` is a module symbol naming a defined function or an import. The
argument list must match the callee's parameter list in count, order, and type.
The result types are the callee's result list. If the callee has state effects,
the first argument is `state` and the last result is `state`; the call consumes
the state argument and produces the state result. If the callee has no state
effects, the call has no state argument and no state result.

Effects: the callee's declared effects. Traps: the callee's traps. If the
callee can trap, the call can trap and the caller must declare `trap`. If the
callee can diverge, the call can diverge and the caller must declare `diverge`.
An import can trap only when its declared effect set contains `trap`; an import
that declares `external` and `trap` can raise T17. An import that declares
`external` without `trap` is a non-failing external call.

Semantics: evaluates the arguments in operand order, then transfers control to
the callee. On return, the callee's results become the call's results. The call
is an ordinary instruction; it may return multiple values and may be followed by
other instructions in the same block. The caller's state after the call is the
state result. The callee cannot observe the caller's other SSA values. The
callee's effects are visible to the caller through the declared effect set; an
inline or interprocedural pass must preserve the call's observable effects,
traps, and divergence.

Verifier rules: V511 (`invalid_call_target`) if `@callee` is not a function or
import; V512 (`invalid_call_arity`) if the argument count differs from the
signature; V513 (`invalid_call_signature`) if an argument or result type
differs from the signature; V501, V502, and V503 for the instruction form;
V624 if the caller's effect set does not cover the callee's effects. A call to a function whose calling convention is not supported by the target is rejected with V704 (`unsupported_calling_convention`). A call to an import whose non-volatile, non-MMIO effect the target or memory profile does not allow is rejected with V625; a volatile or MMIO access that the profile, address space, or type does not allow is rejected with V618. An operation the target does not support is rejected with V706 (`unsupported_target_operation`).

Valid example:

```
fn @use(%s: state, %x: i32) -> (i32, state) cc coda effects { read, trap } inline normal {
  ^entry(%s: state, %x: i32):
    %r, %s2 = call @load_add(%s, %x)
    return %r, %s2
}

fn @load_add(%s: state, %x: i32) -> (i32, state) cc coda effects { read, trap } inline normal {
  ^entry(%s: state, %x: i32):
    %p = addr_of @counter
    %v, %s2 = load i32, %p, align 4, state %s
    %r = add i32 %v, %x
    return %r, %s2
}
```

`@load_add` has state effects, so the call passes `%s` first and binds the state
result last. `@use` declares `read` and `trap`, which cover the callee's
effects.

Invalid examples:

```
%r = call @global(%x)          // V511: @global is a global, not a function
%r = call @load_add(%x)        // V512: state argument is missing
%r = call @load_add(%s, %s)    // V513: second argument is state, not i32
```

### 3.2 `call_indirect`

Syntax:

```
%r1, %r2 = call_indirect %fn(%a1, %a2)
call_indirect %fn(%a1, %a2)
```

`%fn` is a value of type `fn<cc, effects, (P1, P2, P3) -> (R1, R2)>`. The
argument list must match `(P1, P2, P3)`. The result list is `(R1, R2)`. The
calling convention, effects, and signature are carried by the `fn` type of the
reference; there is no separate type operand on the instruction.

Effects: the effects in the `fn` type, plus `trap` because the call can raise
T8 or T13. Traps: the callee's traps, T8 (`invalid_pointer`), and T13
(`invalid_conversion`). A `call_indirect` therefore requires the caller to
declare `trap` even when the referenced function is total.

Semantics: evaluates `%fn` and the arguments, then calls the referenced code.
A well-formed function reference produced by `addr_of @function` names a
defined function or an import. If `%fn` is null, or has no live code origin, the
call traps T8 before transferring control. If the referenced code's signature
cannot be reconciled with the static `fn` type, the call traps T13 before
transferring control. In a verified module, every `fn` value is structurally
typed; T13 is reachable only when a reference has been produced through an
unsafe conversion such as `inttoptr` and the target's runtime check cannot
confirm the signature. The callee's results become the call's results; the
callee's state argument and state result follow the same positions as for
`call`.

Verifier rules: V515 (`invalid_indirect_call`) if the function reference type
does not match the call's arguments or results; V512 and V513 for argument
count and types; V501, V502, and V503 for the instruction form; V624 for effect coverage; V116 if the module uses `call_indirect` without the
`coda.v1.fnptr` feature. A function reference value whose type is not a
function type is rejected with V502.

Valid example:

```
fn @dispatch(%s: state, %fn: fn<cc coda, effects { }, (i32) -> (i32)>, %x: i32)
    -> (i32, state) cc coda effects { read, trap } inline normal {
  ^entry(%s: state, %fn: fn<cc coda, effects { }, (i32) -> (i32)>, %x: i32):
    %r = call_indirect %fn(%x)
    return %r, %s
}
```

The call is state-pure from the `fn` type's point of view; `%s` is carried
through unchanged to the return. The function declares `trap` because the
indirect call can raise T8 or T13. The `coda.v1.fnptr` feature is required.

Invalid examples:

```
%r = call_indirect %f(%x)      // V515: %f is not a function type
%r = call_indirect %fn(%s)     // V513: %s is state, signature expects i32
```

### 3.3 Threads

#### `thread_spawn`

```
%h, %s1 = thread_spawn %entry(%arg, ..., %s_child), state %s0
```

`%entry` is a function reference or symbol with signature
`(state, args...) -> (T, state)`. `%s_child` is the child state token and is
the entry function's state argument. The instruction consumes `%s_child` and
the parent state `%s0`; it publishes the parent state to the child, starts
the child, and returns `(thread<R, T>, state)`, where `R` is the entry's
effect row. Effects: `sync`, `alloc`. Traps: T18, T24.

The parent must create `%s_child` with `state_split` or `state_split_sync`.
The parent state and the child state are concurrent after the spawn. A
linear argument is moved to the child. The `coda.v1.threads` feature is
required. A missing or invalid entry signature is V636.

#### `thread_join`

```
%t, %s1 = thread_join %h, state %s0
```

Operands: thread handle `%h`, `state`. Results: `(T, state)`. Effects:
`sync`, `blocking`, and the child's control effects. Traps: T15, T24, and
the child's traps.

The instruction blocks until the child completes, synchronizes with the
child completion, merges the child's final state into the parent state,
and returns the child's result and the merged state. The child's private
origins are invalidated at thread exit. A child trap, failure, or exception
is delivered to the parent. The `coda.v1.threads` feature is required.

#### `thread_await`

```
%t, %s1 = thread_await %h, state %s0
```

Operands: thread handle `%h`, `state`. Results: `(T, state)`. Effects:
`sync`, `blocking`, `async`, and the child's control effects. Traps: T15,
T24, and the child's traps.

The instruction is the cooperative await for a thread handle in an async
context. It has the same state merge and delivery rules as `thread_join`;
the current task may suspend while waiting. The `coda.v1.threads` feature
is required.

#### `thread_race`

```
%t, %s1 = thread_race %ha, %hb, state %s0
```

Operands: two thread handles, `state`. Results: `(T, state)`. Effects:
`sync`, `blocking`, and both children's control effects. Traps: T15, T24,
and both children's traps.

The instruction waits for the first child to complete, cancels the other,
merges the winner's state, discards the loser's state after cancellation,
and returns the winner's result and the merged state. The loser's cleanup
effects are in the instruction's row. The two children have the same result
type `T`. The `coda.v1.threads` feature is required.

#### `thread_detach`

```
%s1 = thread_detach %h, state %s0
```

Operands: thread handle `%h`, `state`. Results: `state`. Effects: `sync`.
Traps: T24.

The instruction detaches the child, discards the child's final state, and
returns the parent state. The child must be detached-safe: no argument or
reachable origin may be a parent-local stack or thread-local origin. The
`coda.v1.threads` feature is required.

#### `thread_yield` and `blocking_point`

```
%s1 = thread_yield, state %s0
%s1 = blocking_point, state %s0
```

Operands: `state`. Results: `state`. Effects: `sync` for `thread_yield`;
`blocking` for `blocking_point`. Traps: none.

`thread_yield` is a scheduling point with no happens-before edge.
`blocking_point` is an explicit blocking point. The `coda.v1.threads`
feature is required.

### 3.4 Channels

```
%c, %s1 = channel_new <capacity>, state %s0
%s1 = channel_send %c, %v, state %s0
%ok, %s1 = channel_try_send %c, %v, state %s0
%r, %s1 = channel_recv %c, state %s0
%r, %s1 = channel_try_recv %c, state %s0
%s1 = channel_close %c, state %s0
```

`channel<T>` is a non-linear runtime handle. `T` is a first-class
non-linear type. `channel_new` returns `(channel<T>, state)` and has the
`alloc` and `sync` effects; capacity 0 is a rendezvous channel. The
blocking send and receive have the `sync` and `blocking` effects; the
non-blocking variants and `channel_close` have `sync`. `channel_recv` and
`channel_try_recv` return `(channel_result<T>, state)`. A send on a closed
channel traps with T25. The blocking variants may block the thread. The
`coda.v1.channels` feature is required. A linear element type is V637.

### 3.5 Futures, async, and cancellation

```
%f, %s1 = future_new @body(%arg, ...), state %s0
%p, %f2, %s1 = future_poll %f, %w, state %s0
%v, %s1 = future_take %f, state %s0
%w, %s1 = future_waker %f, state %s0
%s1 = wake %w, state %s0
%ok, %s1 = future_cancel %f, state %s0
%s1 = future_drop %f, state %s0
%t, %s1 = future_submit %f, state %s0
%v, %s1 = task_await %t, state %s0
%ok, %s1 = task_cancel %t, state %s0
%s1 = task_drop %t, state %s0
%s1 = suspend, state %s0
%s1 = cancel_checkpoint, state %s0
```

`future<R, T>` and `task<R, T>` are linear handles. `future_new` creates a
future and captures non-linear arguments; it does not run the body. It has
the `alloc` and `async` effects. `future_poll` consumes and returns the
future handle, passes the state into the body and back, and returns
`(poll<T>, future<R, T>, state)`; it has the `async` effect plus the body's
row. `future_take` consumes a ready future. `future_waker` creates a
non-linear waker; `wake` marks the future ready. `future_cancel` and
`future_drop` consume the future and run cleanup. `future_submit` consumes
the future, splits the parent state into the task state and the parent
state, and returns a task handle; it has `async`, `sync`, and `alloc`.
`task_await` merges the task state and returns the result; it has `async`,
`blocking`, and the task's control effects. `suspend` is the suspension
point; it consumes and produces the state and has the `async` effect.
`cancel_checkpoint` delivers a pending cancellation. The `coda.v1.async`
feature is required. A linear value live across a `suspend` other than the
state is V638. A linear capture by `future_new` is V638.

### 3.6 Effect handlers and continuations

```
%h = handler_new @impl
%scope, %s1 = handler_install %h, state %s0
%s1 = handler_remove %scope, state %s0
%r, %s1 = perform @op(%arg, ...), state %s0
%r, %s1 = resume %cont, %value, state %s0
%r, %s1 = abort %cont, %value, state %s0
```

`handler<H>` is a linear handler value; `H` is a closed row of explicit
operation items. `handler_new` constructs a handler from a function
reference with the uniform handler ABI. `handler_install` consumes the
handler and installs it on the current thread's handler stack; it returns
`(handler_scope, state)`. `handler_remove` removes the handler, runs its
cleanup, and consumes the scope. `perform` contributes the operation item
and the `handler` token, consumes and produces the state, and invokes the
nearest installed handler. The handler clause receives the operation
arguments and a one-shot continuation `cont<A, B>`. `resume` consumes the
continuation and returns the operation result; `abort` consumes the
continuation, returns the abort value, and runs the handler's cleanup. A
clause that does not consume its continuation is V634. The `handler`
effect covers installation, removal, performance, resumption, and abort.
The `coda.v1.handlers` feature is required. A continuation used after its
handler is removed traps with T27; a `perform` with no matching handler
traps with T28.

### 3.7 Recoverable failure and attempt

```
%r, %s1 = try @callee(%arg, ...) catch @handler
```

The `try` instruction calls `@callee` and installs a failure handler for
the callee's `fail` effects. `@handler` is a function
`(state, T) -> (R..., state)` when the try has a state token, or
`(T) -> (R...)` when it is state-pure. The callee's `fail<T>` effects are
discharged; the try's row is `(callee row \ fail<T>) ∪ handler row`. The
instruction consumes and produces the state when its row contains a state
effect; a state-pure try has no state operand or result. A malformed
handler is V635. The `coda.v1.fail` feature is required. The `fail`
terminator is defined in section 4.10.

### 3.8 Exceptions and unwinding

```
%r, %s1 = try_exc @callee(%arg, ...) catch @handler
%tag = exception_tag %e
%v = exception_payload T, %e
%e, %s1 = landingpad, state %s0
%e = landingpad
```

`try_exc` calls `@callee` and installs an exception handler for the
callee's `throw` effects. The handler is
`(state, exception) -> (R..., state)` when the try has a state token, or
`(exception) -> (R...)` when it is state-pure. The callee's `throw` effect is
discharged; the try's row is `(callee row \ throw) ∪ handler row`.
`exception_tag` returns the tag of a caught exception; `exception_payload`
extracts a payload of type `T` and traps with T29 on a tag or payload type
mismatch. `try_exc` consumes and produces the state when its row contains a
state effect; a state-pure try has no state operand or result. `landingpad`
is the entry of a handler function or a function unwind pad block; it
receives the exception and the state when present from the unwinder. The
`throw` and `resume_unwind` terminators are defined in sections 4.11 and
4.12. A function with the `throw` effect may declare an `unwind ^pad` block
whose entry is `landingpad`. The `coda.v1.exceptions` feature is required.
A malformed exception declaration or handler is V639.

### 3.9 Dynamic linking and runtime feature dispatch

```
%m, %s1 = dynamic_load @library, state %s0
%p, %s1 = dynamic_resolve %m, @symbol, state %s0
%s1 = dynamic_unload %m, state %s0
%ok = feature_test @feature
```

`dynamic_load`, `dynamic_resolve`, and `dynamic_unload` have the `dynamic`
and `external` effects and trap with T32. A resolved symbol is an external
origin declared by the loader contract. `feature_test` is pure and
returns `i1`; it has no effect and no trap. A function may carry a
`requires { feature, ... }` attribute; a call to it on a target lacking a
required feature traps with T33 at the checked entry. The
`coda.v1.dynamic` and `coda.v1.feature_dispatch` features are required.
The target and ABI conditions are V720 through V739.
