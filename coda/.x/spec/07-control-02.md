# Control instructions and terminators · 2

[← 07-control](07-control.md) · [Contents](README.md) · [07-control-03 →](07-control-03.md)

[Extension proposal](contracts.md#extension-proposal) · “Wire v1” here denotes the proposed format · Part 2 of 3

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
