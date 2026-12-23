# Control instructions and terminators

Status: normative Wire v1 instruction reference. This file is part of
`02-ir-v1`. The authoritative list of mnemonics, effects, trap codes, and
verifier error codes is [MASTER-LEDGER.md](../MASTER-LEDGER.md). The grammar is
in [wire-format.md](wire-format.md), the type system is in
[type-system.md](type-system.md), and SSA, dominance, and CFG rules are in
[cfg-and-ssa.md](cfg-and-ssa.md).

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
Scalar instructions are in [instructions-scalar.md](instructions-scalar.md),
aggregate instructions are in [instructions-aggregate.md](instructions-aggregate.md),
pointer instructions are in [instructions-pointer.md](instructions-pointer.md),
and memory instructions are in
[instructions-memory.md](../03-memory-and-effects/instructions-memory.md).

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
[state-tokens-and-linearity.md](../03-memory-and-effects/state-tokens-and-linearity.md).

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

## 4. Terminators

### 4.1 `br`

Syntax:

```
br %cond, ^then(a1, a2), ^else(b1, b2)
```

Types: `%cond` is `i1`. Each edge argument must match the corresponding block
parameter of the successor. Effects: none. Traps: none.

Semantics: if `%cond` is `1`, control transfers to `^then` with the `then`
arguments; if `%cond` is `0`, control transfers to `^else` with the `else`
arguments. Only the selected edge executes. All edge operands are evaluated
simultaneously before the successor parameters are assigned. The unselected
edge's arguments are not evaluated at run time. If the function carries a state
token, both edges must carry it, and the verifier treats the two uses as
mutually exclusive.

Verifier rules: V415 (`invalid_branch_condition`) if `%cond` is not `i1`;
V412 and V413 for edge arity and types; V406 for an unknown block; V402 if an
edge targets the entry block; V603, V604, and V605 for state linearity.

Valid example:

```
fn @pick(%s0: state, %c0: i1, %x0: i32) -> (i32, state) cc coda effects { read } inline normal {
  ^dispatch(%s0: state, %c0: i1, %x0: i32):
    br %c0, ^left(%s0, %x0), ^right(%s0, %x0)

  ^left(%s1: state, %x1: i32):
    %r1 = add i32 %x1, 1
    return %r1, %s1

  ^right(%s2: state, %x2: i32):
    %r2 = sub i32 %x2, 1
    return %r2, %s2
}
```

The state `%s0` is passed to both edges. At run time exactly one edge executes,
so the state is consumed once on each path. Passing the state to one edge and
not to the other is rejected with V412 or V605. The successor block parameters
`%s1` and `%s2` are distinct SSA values; reusing `%s0` as a block parameter in
`^left` or `^right` would be a duplicate value definition (V408).

Invalid examples:

```
br %x, ^left(%s), ^right(%s)   // V415: %x is i32, not i1
br %c, ^left(%s)               // V412: edge arity mismatch
br %c, ^entry(%s), ^left(%s)   // V402: entry block has no predecessors
```

### 4.2 `jmp`

Syntax:

```
jmp ^target(a1, a2)
```

Types: each argument matches the successor block parameter. Effects: none.
Traps: none.

Semantics: unconditional transfer to `^target`. All arguments are evaluated
simultaneously before the successor parameters are assigned. A `jmp` is a
loop back edge when it targets a block that dominates it. If the function
carries a state token, the state is an argument on the single edge.

Verifier rules: V406 for an unknown block; V412 and V413 for edge arity and
types; V402 if the target is the entry block; V603, V604, and V605 for state
linearity.

Valid example:

```
fn @walk(%s0: state, %x0: i32, %y0: i32) -> (i32, state) cc coda effects { read } inline normal {
  ^loop(%s0: state, %x0: i32, %y0: i32):
    %c0 = icmp ult i32 %x0, %y0
    br %c0, ^body(%s0, %x0, %y0), ^done(%s0, %x0)

  ^body(%s1: state, %x1: i32, %y1: i32):
    %x2 = add i32 %x1, 1
    jmp ^loop(%s1, %x2, %y1)

  ^done(%s2: state, %xd: i32):
    return %xd, %s2
}
```

The back edge `jmp ^loop(%s1, %x2, %y1)` passes the state and the updated value.
A swap edge `jmp ^loop(%s1, %y1, %x2)` is well-defined by the parallel assignment
rule. The loop block is the entry block; its parameters mirror the function
parameters, and every other block parameter and instruction result has a
distinct name.

Invalid example:

```
jmp ^loop(%s, %x)   // V412: ^loop expects three parameters
```

### 4.3 `switch`

Syntax:

```
switch iN %v, default ^d(d1, d2), case C1 ^a1(a1, a2), case C2 ^a2(b1, b2)
```

`iN` is an integer type in `I`; `%v` has type `iN`. `C1` and `C2` are integer
literals of type `iN`. The case list may contain zero or more cases; the
`default` edge is required. Each case value must be unique, else V417. Each
case literal must fit `iN`, else V505. The switch value must be an integer;
a float, pointer, or aggregate selector is rejected with V416
(`invalid_switch_type`). Effects: none. Traps: none.

Semantics: compares the `iN` bit pattern of `%v` with each case constant. If a
case matches, control transfers to that case's edge; otherwise control transfers
to the `default` edge. Case values are unique, so at most one case matches.
Case order is not significant for matching; the canonical writer emits cases in
ascending unsigned value order. All edge operands are evaluated simultaneously
before the successor parameters are assigned. If the function carries a state
token, every edge, including the default, must carry it.

Verifier rules: V416 (`invalid_switch_type`) for a non-integer selector; V417
(`duplicate_switch_case`) for a duplicate case value; V418
(`missing_switch_default`) when the default edge is absent; V412 and V413 for
edge arity and types; V406 for an unknown block; V402 if an edge targets the
entry block; V505 for a case literal that does not fit `iN`; V603, V604, and
V605 for state linearity.

Valid example:

```
switch i32 %tag, default ^other(%s), case 0 ^zero(%s), case 1 ^one(%s)
```

Invalid examples:

```
switch f32 %x, default ^d(%s)                      // V416: float selector
switch i32 %x, default ^d(%s), case 0 ^a(%s), case 0 ^b(%s)  // V417
switch i32 %x, case 0 ^a(%s)                       // V418: missing default
switch i1 %x, default ^d(%s), case 2 ^a(%s)        // V505: 2 does not fit i1
```

### 4.4 `return`

Syntax:

```
return a1, a2
```

Types: the argument list must match the function's result list in count, order,
and type. Effects: none. Traps: none.

Semantics: returns the listed values to the caller. If the function has state
effects, the last result is `state` and the last argument must be the current
state token; the return consumes that token. If the function has no state
effects, no state argument is present. A `return` has no successors. The
caller receives the values in signature order.

Verifier rules: V419 (`return_signature_mismatch`) if the argument count or any
argument type differs from the function result list; V605 if the function has
a state token and the return does not consume it; V603 and V604 for linearity;
V600 and V601 for a state operand in the wrong position; V602 for a state type
mismatch. A `return` in a function whose declared results are empty must have no
arguments.

Valid example:

```
fn @f(%s: state, %x: i32) -> (i32, state) cc coda effects { read } inline normal {
  ^entry(%s: state, %x: i32):
    %r = add i32 %x, 1
    return %r, %s
}
```

Invalid examples:

```
return %x                  // V419: function has two results
return %r                  // V605: state result is missing
return %s, %r              // V419: state is not the last result
```

### 4.5 `trap`

Syntax:

```
trap T<code>
trap T<code>, state %s
```

`T<code>` is a trap code from T0 through T38. The `state %s` operand is present
exactly when the containing function has a state token. Effects: `trap`. Traps:
the listed `T<code>`.

Semantics: unconditionally terminates execution with the listed trap code. The
trap occurs before any mutation caused by the trapping instruction; in a
terminator there is no following instruction. The terminator has no successors.
If the function has a state token, the token is consumed by the trap; a trap
does not return the state to the caller. The code is a static constant; the
runtime reports the same code.

Verifier rules: V318 (`invalid_trap_code`) if the code is not in T0 through T38;
V600 if the function has a state token and the `state` operand is absent; V601
if the function has no state token and a `state` operand is present; V602 if the
operand is not `state`; V624 if the function's effect set does not contain `trap`. A `trap` terminator is allowed in a state-pure function; in that case it
has no `state` operand.

Valid examples:

```
trap T1
trap T8, state %s
```

Invalid examples:

```
trap T99                 // V318: code is not in T0 through T38
trap T1, state %s        // V601: the containing function has no state token
trap T1                  // V600: the containing function has a state token
```

### 4.6 `unreachable`

Syntax:

```
unreachable
unreachable, state %s
```

Types: the optional `state` operand is present exactly when the containing
function has a state token. Effects: `trap`. Traps: T0 (`unreachable`).

Semantics: always traps with T0. The terminator has no successors. The optional
state token is consumed. `unreachable` is a checked trap, not an optimizer
assumption: a verified module that reaches this terminator terminates with T0.
A pass may use the fact that the terminator does not continue, but it must
preserve the T0 observation if the block is reachable.

Verifier rules: V624 if the function's effect set does not contain `trap`;
V600 and V601 for the presence of the state operand; V602 for a state type
mismatch.

Valid example:

```
unreachable, state %s
```

Invalid example:

```
unreachable, state %s   // V601: the containing function has no state token
```

### 4.7 `diverge`

Syntax:

```
diverge
diverge, state %s
```

Types: the optional `state` operand is present exactly when the containing
function has a state token. Effects: `diverge`. Traps: none.

Semantics: execution does not continue and does not return. The terminator has
no successors. The optional state token is consumed. Divergence is not a trap:
there is no T-code and no observable termination with a trap code. A program
that reaches `diverge` does not terminate. A bounded interpreter may stop at its
fuel limit; that stop is inconclusive for mathematical divergence and is
reported as T20 only by an execution engine with an explicit fuel or work
budget, as described in section 5.

Verifier rules: V624 if the function's effect set does not contain `diverge`;
V600 and V601 for the presence of the state operand; V602 for a state type
mismatch. A function that can diverge must declare `diverge`; a caller of that
function must also declare `diverge`.

Valid example:

```
fn @spin(%s: state) -> (state) cc coda effects { read, diverge } inline normal {
  ^entry(%s: state):
    diverge, state %s
}
```

Invalid example:

```
diverge, state %s   // V624 if the function's effects do not contain diverge
```

### 4.8 `tailcall`

Syntax:

```
tailcall @callee(a1, a2)
```

Types: `@callee` is a defined function or an import. Each argument must match
the callee's parameter list. The callee's result list must equal the caller's
result list in count, order, and type. The callee's calling convention must
equal the caller's calling convention. The callee's effects must be a subset of
the caller's declared effects. Parameter lists may differ; the caller computes
the arguments.

Effects: the callee's effects. Traps: the callee's traps. The caller must
declare `trap` if the callee can trap and `diverge` if the callee can diverge.

Semantics: calls the callee and returns the callee's results as the caller's
results. The current frame is replaced by the callee's frame, so no instruction
or state value remains after the terminator. If the caller has a state token and
the callee has state effects, the state is passed as the first argument and the
callee's state result is the caller's state result; the result lists match, so
the state result is the last result on both sides. If the caller has a state
token and the callee has no state effects, the caller's result list contains a
state result while the callee's does not, so the result lists cannot match and
the tail call is rejected with V514. The symmetric case, a state-pure caller
tail-calling a stateful callee, is also rejected with V514. A tail call whose
callee has a different calling convention is rejected with V514. A target that
cannot represent a tail call rejects it with V706
(`unsupported_target_operation`); the v1 Wasm Core32 profile has no tail-call
instruction and rejects a tail call with V706.

Tail-call eligibility. A `tailcall` terminator is emitted as a tail call only
when the ABI guarantees that the transfer is safe after the caller's frame is
torn down. A terminator is not tail-position eligible when it has an aggregate
argument that needs a caller-owned temporary, a stack argument area that would
overlap the callee's incoming area, a hidden result buffer in the caller's
frame, or a pending cleanup on the return edge (an owned-span release, a
callback revocation, or an explicit cleanup call). An ineligible terminator is
lowered to a normal call followed by a return with the same result list; the
lowering preserves effects, traps, and the return-edge ownership transfer. The
backend records the lowered choice. A `tailcall` is not a successful return
edge: an owned span's release is transferred only on a successful `return`
edge. A target with no tail-call instruction rejects the terminator with V706;
the v1 Wasm32 profiles do. A callee signature that cannot be represented in
the caller's convention is rejected with V514 or V706.

Verifier rules: V511 for a call target that is not a function or import; V512
and V513 for argument count and types; V514 (`invalid_tailcall`) if the callee
does not match the caller signature, calling convention, or result list; V624 for a missing effect; V501, V502, and V503 for the instruction form.

Valid example:

```
fn @even(%s0: state, %n0: i32) -> (i32, state) cc coda effects { read, diverge } inline normal {
  ^entry(%s0: state, %n0: i32):
    %z = const i32 0
    %c = icmp eq i32 %n0, %z
    br %c, ^yes(%s0), ^no(%s0, %n0)
  ^yes(%s1: state):
    %one = const i32 1
    return %one, %s1
  ^no(%s2: state, %n1: i32):
    %m = sub i32 %n1, 1
    tailcall @odd(%s2, %m)
}

fn @odd(%s0: state, %n0: i32) -> (i32, state) cc coda effects { read, diverge } inline normal {
  ^entry(%s0: state, %n0: i32):
    %z = const i32 0
    %c = icmp eq i32 %n0, %z
    br %c, ^yes(%s0), ^no(%s0, %n0)
  ^yes(%s1: state):
    %zero = const i32 0
    return %zero, %s1
  ^no(%s2: state, %n1: i32):
    %m = sub i32 %n1, 1
    tailcall @even(%s2, %m)
}
```

Both functions have the same calling convention, the same result list
`(i32, state)`, and the same effect set. The `tailcall` passes the state as the
first argument. The effect set contains `diverge` because the mutual recursion
can fail to terminate for negative inputs; the verifier does not prove
termination.

Invalid example:

```
tailcall @pure_helper(%x)   // V514: callee has no state result; caller does
```

### 4.9 `tailcall_indirect`

Syntax:

```
tailcall_indirect %fn(a1, a2)
```

`%fn` has type `fn<cc, effects, (P1, P2, P3) -> (R1, R2)>`. The arguments must
match the parameter list. The result list must equal the caller's result list
exactly. The calling convention must equal the caller's calling convention. The
effects in the `fn` type must be a subset of the caller's declared effects.

Effects: the effects in the `fn` type, plus `trap` because the tail call can
raise T8 or T13. Traps: the callee's traps, T8 (`invalid_pointer`), and T13
(`invalid_conversion`).

Semantics: evaluates `%fn` and the arguments, then replaces the current frame
with the referenced callee's frame. A null or origin-less function reference
traps T8 before transfer. A reference whose runtime signature cannot be
reconciled with the static `fn` type traps T13 before transfer. If the callee
has state effects, the state is passed as the first argument and the callee's
state result is the caller's state result. The signature, calling convention,
and result-list rules are the same as for `tailcall`. A target that cannot
represent an indirect tail call rejects it with V706; the v1 Wasm Core32
profile rejects `tailcall_indirect` with V706.

The tail-call eligibility rules of `tailcall` apply to
`tailcall_indirect`: an indirect tail call with an aggregate temporary, a
hidden result buffer in the caller's frame, or a pending cleanup is lowered to
a normal indirect call followed by a return. The lowering records the choice.

Verifier rules: V515 if the function reference type does not match the call;
V512 and V513 for argument count and types; V514 if the result list or calling
convention does not match the caller; V624 for effect coverage; V116 if the
`coda.v1.fnptr` feature is absent; V501, V502, and V503 for the instruction
form.

Valid example:

```
fn @forward(%s: state, %fn: fn<cc coda, effects { read }, (state, i32) -> (i32, state)>, %x: i32)
    -> (i32, state) cc coda effects { read, trap } inline normal {
  ^entry(%s: state, %fn: fn<cc coda, effects { read }, (state, i32) -> (i32, state)>, %x: i32):
    tailcall_indirect %fn(%s, %x)
}
```

Invalid example:

```
tailcall_indirect %fn(%x)   // V514: the caller's result list is (i32, state), the fn type returns (i32)
```

### 4.10 `fail`

Syntax:

```
fail T, %value, state %s
fail T, %value
```

Types: `T` is the failure payload type; `%value` has type `T`. The `state`
operand is present exactly when the
containing function has a state token. Effects: `fail`. Traps: none.

Semantics: raises a recoverable failure carrying `%value` and transfers to
the nearest `try` handler for `T` in the current thread. If no
handler exists, the failure propagates out of the function as a failure
return. The state token is consumed when present. A failure is not a trap
and does not terminate the process unless it is uncaught at the boundary.

Verifier rules: V635 if the failure type, payload type, or handler is
malformed; V600, V601, and V602 for the state operand; V624 if the
function's effect set does not contain `fail`. The `coda.v1.fail` feature
is required.

### 4.11 `throw`

Syntax:

```
throw @exception, %value, state %s
throw @exception, %value
```

Types: `@exception` is a declared exception symbol with payload type `T`;
`%value` has type `T`. The `state` operand is present exactly when the
containing function has a state token. Effects: `throw`. Traps: none.

Semantics: creates an exception object with the tag of `@exception` and the
payload `%value`, and raises it. The exception unwinds to the nearest
handler or landing pad in the current thread; if none exists, it
propagates out of the function. The state token is consumed when present
and passed to the landing pad. An uncaught exception is a distinct
termination outcome, not a T-code.

Verifier rules: V639 if the exception symbol, payload type, or handler is
malformed; V600, V601, and V602 for the state operand; V624 if the
function's effect set does not contain `throw`. The `coda.v1.exceptions`
feature is required.

### 4.12 `resume_unwind`

Syntax:

```
resume_unwind %e, state %s
resume_unwind %e
```

Types: `%e` has type `exception`. The `state` operand is present exactly
when the containing function has a state token. Effects: `throw`. Traps:
none.

Semantics: continues unwinding after a landing pad has run cleanup. The
exception handle `%e` is consumed. The state token is consumed when
present.

Verifier rules: V639 if `%e` is not a live caught exception; V600, V601,
and V602 for the state operand; V624 if the function's effect set does not
contain `throw`. The `coda.v1.exceptions` feature is required.

## 5. Trap code table

Trap codes are a closed set T0 through T38. The verifier checks that every
`trap` terminator uses a listed code (V318). A runtime trap maps to observable
termination with the same code. A trap occurs before any mutation caused by the
trapping instruction. Trap codes are distinct from verifier error codes: a
verifier rejection has no execution trace and is reported before execution.

| Code | Name | Meaning | Instructions that can raise it |
| --- | --- | --- | --- |
| T0 | `unreachable` | executed an `unreachable` terminator | `unreachable` |
| T1 | `div_zero` | integer division or remainder by zero | `udiv`, `sdiv`, `urem`, `srem` |
| T2 | `overflow` | signed division overflow, pointer arithmetic overflow, allocation size overflow | `sdiv`, `srem`, `ptr_add`, `ptr_sub`, `alloc` |
| T3 | `shift_range` | shift amount is at least the integer width | `shl`, `lshr`, `ashr` |
| T4 | `bounds` | access outside the live allocation or out of bounds | `alloc`, `load`, `store`, `copy`, `fill`, `atomic_load`, `atomic_store`, `atomic_rmw`, `cmpxchg`, `ptr_add`, `ptr_sub` |
| T5 | `alignment` | access alignment is less than required | `load`, `store`, `copy`, `fill`, `atomic_load`, `atomic_store`, `atomic_rmw`, `cmpxchg` |
| T6 | `permission` | access lacks the required permission | `alloc`, `free`, `load`, `store`, `copy`, `fill`, `atomic_load`, `atomic_store`, `atomic_rmw`, `cmpxchg` |
| T7 | `uninitialized` | access reads an uninitialized byte | `load`, `copy` |
| T8 | `invalid_pointer` | pointer has no live origin or is invalid for the access | `free`, `load`, `store`, `copy`, `fill`, `atomic_load`, `atomic_store`, `atomic_rmw`, `cmpxchg`, `call_indirect`, `tailcall_indirect`, `ptr_diff`, `addrspacecast` |
| T9 | `null_deref` | null pointer dereference | `load`, `store`, `copy`, `fill`, `atomic_load`, `atomic_store`, `atomic_rmw`, `cmpxchg` |
| T10 | `double_free` | free of an already-freed allocation | `free` |
| T11 | `invalid_free` | free of a pointer that is not an allocation owner | `free` |
| T12 | `invalid_enum` | enum payload extraction with the wrong tag | `enum_payload` |
| T13 | `invalid_conversion` | out-of-range or NaN numeric conversion; unencodable value | `fptoui`, `fptosi`, `store`, `call_indirect`, `tailcall_indirect` |
| T14 | `atomic_violation` | invalid atomic ordering, type, or operation at run time | `atomic_load`, `atomic_store`, `atomic_rmw`, `cmpxchg` |
| T15 | `sync_violation` | synchronization protocol or state merge/split violation | `state_split_sync`, `state_merge` |
| T16 | `mmio_fault` | MMIO or volatile access fault | `load`, `store`, `copy`, `fill` |
| T17 | `external_failure` | external call reported failure | `call`, `call_indirect`, `tailcall`, `tailcall_indirect` to an import whose effect set contains `external` and `trap` |
| T18 | `resource_exhausted` | allocation, arena, or resource budget exhausted | `alloc` |
| T19 | `stack_overflow` | native stack limit exceeded | native target stack growth, including `call`, `call_indirect`, `tailcall`, `tailcall_indirect` |
| T20 | `fuel_exhausted` | bounded execution fuel exhausted | execution engine with an explicit fuel or work budget |
| T21 | `overlap` | copy with `overlap false` observed overlapping ranges | `copy` |
| T22 | `invalid_operation` | operation not valid for the target or value | target-defined operations that the target descriptor rejects at run time |
| T23 | `invalid_state` | invalid state token use at run time | state operations whose runtime guard fails |
| T24 | `thread_error` | invalid thread handle or thread operation | `thread_spawn`, `thread_join`, `thread_await`, `thread_race`, `thread_detach` |
| T25 | `channel_error` | invalid channel operation, including a send on a closed channel | `channel_send`, `channel_try_send`, `channel_recv`, `channel_try_recv`, `channel_close` |
| T26 | `future_error` | invalid future or task operation, including a take or await on a non-ready handle | `future_poll`, `future_take`, `future_cancel`, `future_drop`, `task_await`, `task_cancel`, `task_drop` |
| T27 | `continuation_error` | invalid continuation operation, including use after its handler is removed | `resume`, `abort` |
| T28 | `unhandled_operation` | a perform has no installed handler | `perform` |
| T29 | `exception_error` | invalid exception handle or malformed exception operation | `throw`, `try_exc`, `exception_tag`, `exception_payload`, `resume_unwind` |
| T30 | `invalid_gc_operation` | invalid GC operation, including a barrier on a non-GC origin | `gc_barrier`, `gc_root`, `gc_unroot` |
| T31 | `invalid_region` | invalid region token or region authority use | `region_create`, `region_split`, `region_merge`, `region_join` |
| T32 | `dynamic_link_error` | dynamic symbol resolution, load, unload, or relocation failure | `dynamic_load`, `dynamic_resolve`, `dynamic_unload` |
| T33 | `feature_unavailable` | a required target feature is absent at run time | call to a function with a `requires` attribute |
| T34 | `suspension_limit` | the declared `max_suspensions` bound is exceeded | execution engine with a suspension budget |
| T35 | `operation_limit` | the declared `max_ops` bound is exceeded | execution engine with an operation budget |
| T36 | `board_fault` | a board vector table, startup, interrupt, or memory-map access is invalid | board startup, vector table, interrupt entry, or board memory-map access |
| T37 | `component_abi_violation` | a Canonical ABI lift, lower, borrow, handle, or component boundary is invalid | component lift, lower, borrow, handle, or component call boundary |
| T38 | `range_violation` | a `fin`, `f128`, or wide-integer conversion is outside its declared range | `fin` range conversion, checked `f128` conversion, or wide-integer range conversion |

The `trap` terminator accepts any code in the table. A `trap T<code>` whose
code is not in the table is rejected with V318. A trap terminator's code is
static; the runtime reports exactly that code. T20 is raised by a bounded
execution engine when a declared fuel or work budget is exhausted; a fuel stop
is inconclusive for mathematical divergence and is not proof that the program
diverges. T19 and T22 are raised by the target runtime or by an execution
engine, not by an instruction whose semantics is defined entirely in the IR.

## 6. Verifier rule index

| Code | Name | Control use |
| --- | --- | --- |
| V116 | `invalid_feature` | a required feature is not declared |
| V318 | `invalid_trap_code` | a `trap` terminator uses a code outside T0 through T38 |
| V400 | `missing_entry_block` | the function has no blocks |
| V401 | `multiple_entry_blocks` | the function has more than one entry |
| V402 | `entry_has_predecessors` | an edge targets the entry block |
| V403 | `block_missing_terminator` | a block has no terminator |
| V404 | `block_multiple_terminators` | a block has more than one terminator |
| V405 | `duplicate_block_label` | a block label is duplicated |
| V406 | `undefined_block_label` | a branch target is not a block |
| V407 | `undefined_value` | an operand refers to no definition |
| V408 | `duplicate_value_definition` | a local value is defined twice |
| V409 | `use_before_definition` | a use does not follow its definition |
| V410 | `dominance_violation` | a use is not dominated by its definition |
| V411 | `unreachable_cross_block_use` | a cross-block use in an entry-unreachable region lacks a block parameter |
| V412 | `edge_arity_mismatch` | an edge argument count differs from the successor parameters |
| V413 | `edge_type_mismatch` | an edge argument type differs from the successor parameter type |
| V415 | `invalid_branch_condition` | a branch condition is not `i1` |
| V416 | `invalid_switch_type` | a switch value is not an integer |
| V417 | `duplicate_switch_case` | a switch case value is duplicated |
| V418 | `missing_switch_default` | a switch has no default |
| V419 | `return_signature_mismatch` | return values differ from the function results |
| V501 | `wrong_operand_count` | an instruction has the wrong operand count |
| V502 | `wrong_operand_type` | an operand type does not match the instruction |
| V503 | `invalid_result_type` | a result type is not valid for the instruction |
| V511 | `invalid_call_target` | a call target is not a function or import |
| V512 | `invalid_call_arity` | a call argument count differs from the signature |
| V513 | `invalid_call_signature` | call argument or result types differ from the signature |
| V514 | `invalid_tailcall` | a tailcall does not match the caller signature |
| V515 | `invalid_indirect_call` | a function reference type does not match the call |
| V600 | `missing_state_operand` | an effectful instruction lacks a state operand |
| V601 | `unexpected_state_operand` | an instruction has a state operand where none is allowed |
| V602 | `state_type_mismatch` | a state operand or result is not `state` |
| V603 | `state_linearity_violation` | a state is not used exactly once on a path |
| V604 | `state_used_twice` | a state is used twice on one path |
| V605 | `state_missing_on_path` | a path reaches a return or terminator without consuming state |
| V624 | `effect_signature_mismatch` | function effects do not cover an instruction or call |
| V625 | `effect_not_allowed_by_profile` | a non-volatile, non-MMIO effect token (such as `atomic`, `sync`, or `trace`) is not allowed by the memory or target profile |
| V630 | `invalid_effect_row` | an effect row, row variable, allowance, or declared operation is malformed |
| V631 | `effect_row_mismatch` | a declared row does not cover an instruction, call, handler, or fail/throw contribution |
| V632 | `invalid_allowance` | an instantiation violates a row variable allowance |
| V633 | `invalid_handler` | a handler type, installation, removal, perform, resume, or abort is malformed |
| V634 | `invalid_continuation` | a continuation type, one-shot use, or escape is invalid |
| V635 | `invalid_fail` | a `fail`, `try`, `alloc_try`, or failure handler is malformed |
| V636 | `invalid_thread` | a thread instruction, handle, entry signature, or ownership transfer is invalid |
| V637 | `invalid_channel` | a channel type or channel operation is invalid |
| V638 | `invalid_future` | a future or task instruction, handle, suspension, or linear capture is invalid |
| V639 | `invalid_exception` | an exception declaration, throw, catch, landing pad, or unwind is invalid |
| V640 | `invalid_gc` | a GC reference, root, barrier, or collection is invalid |
| V641 | `invalid_region` | a region declaration, token, effect, or authority is invalid |
| V642 | `invalid_dynamic` | a dynamic import, export, loader operation, or symbol is invalid |
| V643 | `invalid_feature_dispatch` | a `feature_test` or `requires` attribute is invalid |
| V644 | `invalid_debug_record` | a core debug record is malformed or would alter execution semantics |
| V704 | `unsupported_calling_convention` | a calling convention is not supported by the target |
| V706 | `unsupported_target_operation` | an operation is not supported by the target |
| V720 | `unsupported_thread_model` | the target or operating environment cannot support the declared thread model |
| V721 | `invalid_dynamic_linkage` | a dynamic import, export, relocation, or loader declaration is invalid |
| V722 | `unsupported_dynamic_linking` | the target cannot support dynamic linking |
| V723 | `unsupported_gc` | the target cannot support garbage-collected references |
| V724 | `unsupported_exceptions` | the target cannot support exception unwinding |
| V725 | `unsupported_feature_dispatch` | the target cannot support runtime feature detection |
| V726 | `invalid_unwind_abi` | the unwinding ABI or exception table is inconsistent with the target |
| V727 | `invalid_thread_abi` | the thread entry or thread ABI is inconsistent with the target |

## 7. Worked examples

### 7.1 A loop with state

```
fn @count(%s0: state, %n0: i32) -> (i32, state) cc coda effects { read } inline normal {
  ^entry(%s0: state, %n0: i32):
    %z = const i32 0
    jmp ^loop(%s0, %n0, %z)

  ^loop(%s1: state, %i0: i32, %acc0: i32):
    %c = icmp ult i32 %i0, %n0
    br %c, ^body(%s1, %i0, %acc0), ^done(%s1, %acc0)

  ^body(%s2: state, %i1: i32, %acc1: i32):
    %one = const i32 1
    %i2 = add i32 %i1, %one
    %acc2 = add i32 %acc1, %i1
    jmp ^loop(%s2, %i2, %acc2)

  ^done(%s3: state, %acc3: i32):
    return %acc3, %s3
}
```

The state is threaded through the block parameters `%s0`, `%s1`, `%s2`, and
`%s3`. Each branch edge carries one of these distinct state values exactly once,
and the back edge `jmp ^loop(%s2, %i2, %acc2)` passes the updated values in
parallel. Every local value name in the function is unique across all blocks.

### 7.2 A switch with a state token

```
fn @classify(%s0: state, %tag0: i32) -> (i32, state) cc coda effects { read } inline normal {
  ^entry(%s0: state, %tag0: i32):
    switch i32 %tag0, default ^other(%s0), case 0 ^zero(%s0), case 1 ^one(%s0)

  ^zero(%s1: state):
    %r1 = const i32 10
    return %r1, %s1

  ^one(%s2: state):
    %r2 = const i32 20
    return %r2, %s2

  ^other(%s3: state):
    %r3 = const i32 30
    return %r3, %s3
}
```

The switch is pure and total. The state is passed to the default edge and to
each case edge.

### 7.3 A trap and an unreachable block

```
fn @guarded(%s0: state, %p0: ptr<2>) -> (i32, state) cc coda effects { read, trap } inline normal {
  ^entry(%s0: state, %p0: ptr<2>):
    %v, %s1 = load i32, %p0, align 4, state %s0
    return %v, %s1

  ^dead(%s2: state):
    unreachable, state %s2
}
```

The `^dead` block is unreachable from the entry. It is still verified: it has
one terminator, the state is consumed by `unreachable`, and the function's
effects contain `trap`. The `unreachable` terminator traps T0 if it is ever
reached.

### 7.4 A divergent function and a caller

```
fn @spin(%s: state) -> (state) cc coda effects { read, diverge } inline normal {
  ^entry(%s: state):
    diverge, state %s
}

fn @caller(%s: state) -> (state) cc coda effects { read, diverge } inline normal {
  ^entry(%s: state):
    %s2 = call @spin(%s)
    diverge, state %s2
}
```

`@caller` declares `diverge` because the call to `@spin` can diverge. The state
is passed to `@spin` and the call's state result is consumed by the caller's
`diverge`. Removing `diverge` from `@caller` is rejected with V624.

### 7.5 A stateful tail call

```
fn @wrap(%s: state, %x: i32) -> (i32, state) cc coda effects { read } inline normal {
  ^entry(%s: state, %x: i32):
    %one = const i32 1
    %y = add i32 %x, %one
    tailcall @target(%s, %y)
}

fn @target(%s: state, %y: i32) -> (i32, state) cc coda effects { read } inline normal {
  ^entry(%s: state, %y: i32):
    return %y, %s
}
```

`@wrap` and `@target` have the same calling convention and the same result list
`(i32, state)`. The tail call passes the state as the first argument and
returns the callee's results as `@wrap`'s results. The tail call has no
instruction after it, and no state value remains after it.
