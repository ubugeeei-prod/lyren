# Type system, layout, and type validation · 4

[← 03-types-03](03-types-03.md) · [Contents](README.md) · [04-values →](04-values.md)

[Extension proposal](contracts.md#extension-proposal) · “Wire v1” here denotes the proposed format · Part 4 of 4

## 11. Linear type placement rules

### 11.1 Intuition

A linear value is a capability that must be accounted for on every path. The
type system decides where a linear type may appear; the CFG and linearity rules
decide that it is used exactly once. `state` and `region<@r>` order effects;
`cert` proves disjointness; the linear handles account for futures, tasks,
threads, continuations, handlers, and handler scopes. None may be hidden in
memory or in an aggregate, because a load or a copy could duplicate it.

### 11.2 Formal rules

The linear types are `state`, `cert`, `region<@r>`, `future<R, T>`,
`task<R, T>`, `thread<R, T>`, `cont<A, B>`, `handler<H>`, and `handler_scope`.
A linear value may appear as:

- a function parameter;
- a function result;
- a block parameter;
- an instruction result;
- an instruction operand;
- an edge argument;
- a call argument;
- a return argument;
- a `trap`, `unreachable`, `diverge`, `fail`, `throw`, or `resume_unwind`
  operand.

A linear value may not appear as a struct field, an enum payload, an array
element, a tuple element, a global type, a memory access type, a constant
expression, or a `select` type. A linear type in one of those positions is
rejected with V310. The verifier also reports V629 for a linear type placed in
memory or an aggregate. A linear type in a function parameter or result is
allowed; the state token positions are fixed by section 10.5.

A linear value is defined once and must be used exactly once on every execution
path that continues. A definition alone is not a use. A value passed to two
successor edges of a `br` or `switch` is used once per path because the edges
are mutually exclusive. A value passed to a call, a return, a trap, an
unreachable, or a diverge is consumed. A value that is used twice on one path is
rejected with V604. A value that is not used on a path is rejected with V605. A
linearity violation is rejected with V603. A `cert` value is consumed by
`state_split` and by no other instruction; a `cert` used by another instruction
is rejected with V603 or V606. A `state_split` consumes one state and one cert
and produces two states. A `state_merge` consumes two states and produces one
state. A `state_split_sync` consumes one state and produces two states.

### 11.4 Handle consumption and placement

`future<R, T>` is consumed by `future_poll`, `future_take`, `future_cancel`,
`future_drop`, and `future_submit`; `future_poll` consumes and returns the
handle. `task<R, T>` is consumed by `task_await`, `task_cancel`, and
`task_drop`. `thread<R, T>` is consumed by `thread_join`, `thread_await`,
`thread_race`, and `thread_detach`. `cont<A, B>` is consumed exactly once by
`resume` or `abort`. `handler<H>` is consumed by `handler_install`.
`handler_scope` is consumed by `handler_remove` or implicitly by a
state-consuming terminator of the current function. A handle that is not
consumed on a path is rejected with V603 or V605; a handle used twice is
rejected with V604. A handle that is moved to a child thread is consumed by the
thread instruction; a `cont` or `handler_scope` cannot cross a thread boundary
and is rejected with V636. A future handle is not passed to a thread; it is
submitted and becomes a task. A region token is thread-local and cannot be
captured by a future, passed to a thread, or stored in memory.

`exception` is non-linear but its lifetime is the dynamic extent of the
catching handler. It may be a function parameter, a function result, a block
parameter, an instruction operand, or an instruction result, but it is not a
field, an array element, a tuple element, a global, a memory value, or a
constant. An `exception` in one of those positions is rejected with V639. A use
of an exception handle after its handler has returned or resumed the unwind is
rejected with V639 or traps T29.

A view type records writeability. `slice<T>` and `span` are read-only;
`mut slice<T>` and `mut span` are writable. A store through a read-only view is
rejected with V612. The `view_read` instruction converts a writable view to a
read-only view; the reverse conversion does not exist. A `vec<T>` and
`owned_span` are owned; `vec_release` and `owned_span_release` release the
buffer and are checked for the `free` effect and T11. A use of a released
buffer is rejected by the memory rules with T8 or T11. The source ownership and
borrowing obligations are frontend concerns; Coda checks the runtime operation
and the writeability recorded in the type.

### 11.3 Examples

A valid stateful loop passes the state to every edge:

```
^entry(%s: state, %x: i32):
  jmp ^loop(%s, %x)

^loop(%s_loop: state, %x_loop: i32):
  %c = icmp ult i32 %x_loop, 10
  br %c, ^body(%s_loop, %x_loop), ^done(%s_loop)

^body(%s_body: state, %x_body: i32):
  %x2 = add i32 %x_body, 1
  jmp ^loop(%s_body, %x2)

^done(%s_done: state):
  return %s_done
```

The state `%s_loop` is passed to both edges of the branch. At run time exactly one
edge executes. The state is not duplicated. The back edge passes the state to
the loop header parameter. The loop is valid.

An invalid use that duplicates the state:

```
^entry(%s: state):
  %a = load i32, %p, align 4, state %s
  %b = load i32 %q align 4 state %s    // V604: %s is used twice
```

An invalid use that stores the state in an aggregate:

```
type @bad = struct { @s: state }       // V310 and V629
```

An invalid use that stores the state in memory:

```
%s2 = store state, %s, %p, align 1, state %s1  // V609: state is not memory-storable
```

A valid certificate use:

```
%len = const i64 16
%c = cert_disjoint %a, %len, %b, %len
%sa, %sb = state_split %s, %c
```

The certificate `%c` is consumed by `state_split`. The state `%s` is consumed by
`state_split` and two states are produced.

An invalid certificate use:

```
%len = const i64 16
%c = cert_disjoint %a, %len, %b, %len
%r = add i32 %x, 1
%s2 = state_split %s, %c
%c2 = add i64 %c, 1                  // V603: cert is used by an instruction other than state_split
```

## 12. Type validation error codes

The V3xx namespace covers types and layout. The complete table is in
[`36-registry.md`](36-registry.md). The following table lists every V3xx
code, its condition, and an example.

| Code | Name | Condition | Example |
| --- | --- | --- | --- |
| V300 | `unknown_type` | type constructor or alias is unknown | `type @x = @missing` |
| V301 | `invalid_type_constructor` | type expression is malformed, including a malformed `int`/`uint`/`fin`/`range`/`vector`/`mask`/view/collection/handle/sum constructor | `ptr<i32>`, `vector<i1, 4>`, `int<0>` |
| V302 | `invalid_array_length` | array length is negative, too large, or not an integer | `array -1 i32` |
| V303 | `invalid_struct_type` | struct fields are malformed | `struct { @x }` |
| V304 | `invalid_enum_type` | enum has no variants, a malformed variant, or a malformed niche form | `enum { }`, `enum niche { @none: unit, @some: i32 }` |
| V305 | `invalid_function_type` | function type is malformed | `fn<cc coda, (i32)>` |
| V306 | `invalid_address_space` | address space is not declared | `ptr<9>` when 9 is undeclared |
| V307 | `invalid_pointer_type` | pointer type is malformed | `ptr<300>` |
| V308 | `invalid_alignment` | alignment is not a power of two or exceeds the target limit | `align 3` or `align 32` with maximum 16 |
| V309 | `layout_overflow` | layout size or offset overflows the target address space | `array 4294967295 i64` on a 32-bit target |
| V310 | `invalid_linear_type_placement` | a linear type appears in an aggregate, global, memory, or constant position | `struct { @s: state }`, `struct { @f: future<R, i32> }` |
| V311 | `invalid_multi_type` | `multi` is used outside a signature result list | `struct { @m: multi }` |
| V312 | `invalid_unit_never_use` | `unit` or `never` is used where a value is required | `const unit 0` |
| V313 | `invalid_aggregate_field_type` | aggregate field type is not first-class | `struct { @u: unit }`, `struct { @e: exception }` |
| V314 | `invalid_function_parameter_or_result` | parameter or result type is invalid | `fn @f(%x: unit) -> (i32)` |
| V315 | `invalid_calling_convention` | calling convention is not in the closed set | `cc fastcall` |
| V316 | `invalid_effect_set` | effect row contains an unknown or inconsistent token or has an inconsistent state-token signature | `effects { read }` with no state parameter |
| V317 | `invalid_memory_ordering` | memory ordering is not in the closed set | `ordering monotonic` |
| V318 | `invalid_trap_code` | trap code is not in T0 through T38 | `trap T99` |
| V319 | `invalid_target_layout_override` | target descriptor overrides layout illegally | a target descriptor that changes struct field order |

V310 is the type-system placement error for a linear type in a forbidden
position. V629 is the verifier's corresponding linear-in-memory-or-aggregate
error. V316 covers both an unknown effect token and an inconsistent effect set,
including a state effect without a state token and a state token without a
state effect. V315 and V317 are shared with the instruction and target
chapters. V318 is shared with the terminator rules and accepts T0 through T38.
V319 is a target-descriptor error; the fixed layout algorithm in section 9
cannot be overridden by a target descriptor.

The type-system also references the following V-codes from the effect,
handle, and feature namespaces. The complete tables are in the master ledger
and `14-verifier.md`.

| Code | Name | Type-system condition |
| --- | --- | --- |
| V502 | `wrong_operand_type` | an operand does not have the type required by the instruction, including a range or vector lane mismatch |
| V503 | `invalid_result_type` | a result type does not follow the instruction, including a vector, view, or built-in-sum result |
| V505 | `invalid_constant` | a literal is outside the value range of `int<N>`, `uint<N>`, `f128`, `fin<N>`, or `range<T, L, H>` |
| V506 | `invalid_conversion` | a conversion pair is not allowed, including a range/base conversion, a GC conversion, or a vector lane conversion |
| V508 | `invalid_arithmetic_width` | an integer or float width is outside the closed set or outside the `int`/`uint` width limit |
| V510 | `invalid_select_type` | the select type is not a first-class non-linear type |
| V518 | `invalid_global_initializer` | a constant expression is not a `const_type` or does not match the declared type |
| V519 | `invalid_function_reference` | a function reference or indirect call is malformed or unsupported |
| V602 | `state_type_mismatch` | a state token operand or result is not `state` or `region<@r>` |
| V624 | `effect_signature_mismatch` | the declared row does not cover an instruction or call token |
| V625 | `effect_not_allowed_by_profile` | a token image is not allowed by the memory or target profile |
| V628 | `invalid_effect_combination` | the effect row or memory profile combination is inconsistent |
| V629 | `linear_type_in_memory_or_aggregate` | a linear type is placed in memory or an aggregate |
| V630 | `invalid_effect_row` | a row, row variable, allowance, or declared operation is malformed |
| V631 | `effect_row_mismatch` | the declared row does not cover an instruction, call, handler, or fail/throw contribution |
| V632 | `invalid_allowance` | an instantiation violates a row-variable allowance |
| V633 | `invalid_handler` | a handler type, installation, removal, perform, resume, or abort is malformed |
| V634 | `invalid_continuation` | a continuation type, one-shot use, or escape is invalid |
| V635 | `invalid_fail` | a fail, try, alloc_try, or failure handler is malformed |
| V636 | `invalid_thread` | a thread instruction, handle, entry signature, or ownership transfer is invalid |
| V637 | `invalid_channel` | a channel type or channel operation is invalid |
| V638 | `invalid_future` | a future or task instruction, handle, suspension, or linear capture is invalid |
| V639 | `invalid_exception` | an exception declaration, throw, catch, landing pad, unwind, or exception placement is invalid |
| V640 | `invalid_gc` | a GC reference, root, barrier, or collection is invalid |
| V641 | `invalid_region` | a region declaration, token, effect, or authority is invalid |
| V642 | `invalid_dynamic` | a dynamic import, export, loader operation, or symbol is invalid |
| V643 | `invalid_feature_dispatch` | a feature_test, requires attribute, feature variant, or dispatch table is invalid |
| V644 | `invalid_debug_record` | a core debug record is malformed or would alter execution semantics |
| V720 | `unsupported_thread_model` | the target or environment cannot support the declared thread model |
| V721 | `invalid_dynamic_linkage` | a dynamic import, export, relocation, or loader declaration is invalid |
| V722 | `unsupported_dynamic_linking` | the target cannot support dynamic linking |
| V723 | `unsupported_gc` | the target cannot support GC references |
| V724 | `unsupported_exceptions` | the target cannot support exception unwinding |
| V725 | `unsupported_feature_dispatch` | the target cannot support runtime feature detection |
| V726 | `invalid_unwind_abi` | the unwinding ABI or exception table is inconsistent with the target |
| V727 | `invalid_thread_abi` | the thread entry or thread ABI is inconsistent with the target |

## 13. Cross-references

- The text and binary grammar is in [`17-wire.md`](17-wire.md).
- CFG, SSA, dominance, and edge rules are in
  [`04-values.md`](04-values.md).
- The scalar, control, aggregate, and pointer instruction references are in
  `instructions-scalar.md`, `instructions-control.md`,
  `instructions-aggregate.md`, and `instructions-pointer.md`.
- The memory model, state token rules, and memory instructions are in
  `09-memory.md`,
  `11-state.md`, and
  `10-access.md`.
- Effect rows, threads, async, handlers, fail, regions, GC, exceptions, and
  dynamic linking are defined in
  `12-effects.md`.
- The target descriptor and calling conventions are in
  `18-targets.md` and
  `19-abi.md`.
- The verifier rule index and the operational semantics are in
  `14-verifier.md` and
  `13-execution.md`.
