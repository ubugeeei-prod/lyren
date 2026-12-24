# Control instructions and terminators · 3

[← 07-control-02](07-control-02.md) · [Contents](README.md) · [08-pointers →](08-pointers.md)

[Extension proposal](contracts.md#extension-proposal) · “Wire v1” here denotes the proposed format · Part 3 of 3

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
