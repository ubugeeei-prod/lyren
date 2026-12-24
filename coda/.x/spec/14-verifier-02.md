# Static verifier · 2

[← 14-verifier](14-verifier.md) · [Contents](README.md) · [14-verifier-03 →](14-verifier-03.md)

[Extension proposal](contracts.md#extension-proposal) · “Wire v1” here denotes the proposed format · Part 2 of 4

## 9. CFG, SSA, and dominance: V4xx

A function has one or more basic blocks; the first block is the entry block.
The entry block has no predecessors. Every block ends with exactly one
terminator. Branch and switch edge arguments are matched by position against
the successor's block parameters. All edge operands are evaluated
simultaneously before any successor block parameter is assigned. A branch
that carries a state token passes it to every successor edge exclusively;
the verifier treats the two edge uses as mutually exclusive uses of one
linear state. A linear handle of the v1 feature set follows the same
exclusive-transfer rule. The state is not duplicated at run time.

| Code | Name | Stage | Condition | Report point |
| --- | --- | --- | --- | --- |
| V400 | `missing_entry_block` | 4 | A function has no blocks. | Function close. |
| V401 | `multiple_entry_blocks` | 4 | A function has more than one entry marker. | Second entry marker. |
| V402 | `entry_has_predecessors` | 4 | An edge targets the entry block. | Edge. |
| V403 | `block_missing_terminator` | 4 | A block has no terminator. | Block close. |
| V404 | `block_multiple_terminators` | 4 | A block has more than one terminator. | Second terminator. |
| V405 | `duplicate_block_label` | 4 | A block label is duplicated. | Second label. |
| V406 | `undefined_block_label` | 4 | A branch target is not a block. | Target label. |
| V407 | `undefined_value` | 5 | An operand refers to no definition. | Operand. |
| V408 | `duplicate_value_definition` | 5 | A local value is defined twice. | Second definition. |
| V409 | `use_before_definition` | 5 | A use does not follow its definition in the same block. | Use. |
| V410 | `dominance_violation` | 5 | A use is not dominated by its definition. | Use. |
| V411 | `unreachable_cross_block_use` | 5 | A cross-block use in an entry-unreachable region lacks a block parameter. | Use. |
| V412 | `edge_arity_mismatch` | 5 | Edge argument count differs from successor parameters. | Edge argument list. |
| V413 | `edge_type_mismatch` | 5 | Edge argument type differs from successor parameter type. | Offending edge argument. |
| V414 | `block_parameter_type_mismatch` | 5 | Entry block parameters differ from function parameters. | Entry block parameter list. |
| V415 | `invalid_branch_condition` | 6 | A branch condition is not `i1`. | Condition operand. |
| V416 | `invalid_switch_type` | 6 | A switch value is not an integer. | Switch value. |
| V417 | `duplicate_switch_case` | 6 | A switch case value is duplicated. | Second case value. |
| V418 | `missing_switch_default` | 6 | A switch has no default. | Switch token. |
| V419 | `return_signature_mismatch` | 6 | Return values differ from function results. | Return operand list. |

Dominance is defined on the CFG of the function with the entry block as
root. A block `D` dominates a block `U` when every path from the entry block
to `U` passes through `D`. A definition in `D` dominates a use in `U` when
`D` dominates `U` and, when `D` equals `U`, the definition precedes the use
in instruction order. A definition does not dominate itself; a use before
the definition in the same block is V409. Block parameters are definitions
at block entry and dominate the block body. The entry block parameters
dominate the whole function. A cross-block use whose definition is not in a
dominating block is V410. A use in a reachable block of a definition in an
unreachable block is V410 because the unreachable definition does not
dominate the reachable block.

### 9.1 Unreachable blocks

A block is entry-reachable when there is a path from the entry block to it
along CFG edges. Every block, including an entry-unreachable block, is
verified. The verifier checks the opcodes, operands, types, terminator,
edges, effects, linearity, and memory operations of unreachable blocks with
the same rules as reachable blocks. The following rules are specific to
unreachable blocks.

- A use in an entry-unreachable block may refer only to a definition earlier
  in the same block, to a block parameter of that block, or to a value
  defined in a block that dominates the unreachable block under the
  dominance relation restricted to the subgraph of entry-unreachable blocks.
  A cross-block use that does not satisfy this rule is V411.
- An unreachable block may not rely on entry-block parameters directly. A
  value passed from a reachable region into an unreachable block must travel
  as an edge argument and a block parameter. A direct use of a reachable
  definition in an unreachable block is V411.
- An edge from an unreachable block to a reachable block is allowed. Its
  arguments are checked for arity and type exactly as for any other edge.
- An unreachable block must still end with exactly one terminator. A missing
  or duplicate terminator is V403 or V404 regardless of reachability.
- A trap, effect, or call in an unreachable block is checked for type,
  effect, and state linearity, but it is not required to be reachable at run
  time. The verifier does not remove unreachable blocks and does not report
  them as errors. The `reachability` pass may remove an unreachable block
  only under its pass contract in [`16-passes.md`](16-passes.md).
- A definition in an unreachable block that has no use is legal. A value
  defined in an unreachable block and used in another unreachable block must
  satisfy the restricted dominance rule above.
- The entry block is never unreachable. A function whose only block is the
  entry block is reachable.

### 9.2 Edge binding

For each edge, the verifier snapshots the edge operands in source order,
checks their count against the successor's block parameters (V412), and
checks each operand type against the corresponding parameter type (V413).
The successor's parameters are assigned simultaneously. A loop back edge is
checked the same way. A conditional branch has two edges; each edge's
arguments are checked independently. A branch condition is `i1` (V415). A
switch has an integer value (V416), unique case constants (V417), and a
required default (V418). A return terminator's operand list must match the
function result list in count, order, and type (V419). A tail call's result
signature must match the caller's result signature (V514) and its effect
set must be covered by the caller (V624).

## 10. Instructions and operands: V5xx

The v1 instruction set is closed. An opcode not in MASTER-LEDGER §5 or §6 is
V500. Every instruction has a fixed operand grammar and result grammar. The
verifier checks the opcode, then the operand count, then attributes, then
literal legality, then operand types, then result types, then instruction
specific rules. A result list in parentheses is a multi-result instruction.
A state effect consumes a state operand and produces a state result in the
positions fixed by the signature.

| Code | Name | Stage | Condition | Report point |
| --- | --- | --- | --- | --- |
| V500 | `unknown_opcode` | 6 | An opcode is not in the v1 instruction set. | Opcode. |
| V501 | `wrong_operand_count` | 6 | An instruction has the wrong operand count. | Instruction. |
| V502 | `wrong_operand_type` | 6 | An operand type does not match the instruction. | Offending operand. |
| V503 | `invalid_result_type` | 6 | A result type is not valid for the instruction. | Result binding or instruction. |
| V504 | `invalid_instruction_attribute` | 6 | An attribute is unknown or invalid. | Attribute. |
| V505 | `invalid_constant` | 6 | A constant does not fit its type or is malformed. | Literal. |
| V506 | `invalid_conversion` | 6 | A conversion pair is not allowed. | Conversion instruction. |
| V507 | `invalid_comparison_predicate` | 6 | A predicate is invalid for the operand type. | Predicate. |
| V508 | `invalid_arithmetic_width` | 6 | An integer or float width is not in the closed set. | Type token. |
| V509 | `invalid_shift_amount` | 6 | A shift or rotate operand type is invalid. | Operand. |
| V510 | `invalid_select_type` | 6 | A select type is not first-class and non-linear. | Type operand. |
| V511 | `invalid_call_target` | 6 | A call target is not a function or import. | Callee symbol. |
| V512 | `invalid_call_arity` | 6 | A call argument count differs from the signature. | Call operand list. |
| V513 | `invalid_call_signature` | 6 | Call argument or result types differ from the signature. | Offending argument or result. |
| V514 | `invalid_tailcall` | 6 | A tail call does not match the caller signature. | Tail call. |
| V515 | `invalid_indirect_call` | 6 | A function reference type does not match the call. | Indirect call. |
| V516 | `invalid_aggregate_field_or_index` | 6 | A field, variant, or array index is invalid. | Index. |
| V517 | `invalid_enum_variant` | 6 | An enum variant does not exist. | Variant. |
| V518 | `invalid_global_initializer` | 6 | A global initializer is not a constant expression of the type. | Initializer. |
| V519 | `invalid_function_reference` | 6 | A function reference is malformed or unsupported. | Reference. |

The verifier checks the following instruction-specific rules.

- `const`: the literal is an integer, a float, or `null` of a declared
  pointer type. An integer literal fits its declared type; an `i1` literal
  is `0` or `1`. A float literal is an exact hexadecimal bit pattern or a
  decimal or exponent literal rounded to nearest-even. A `null` pointer
  constant is allowed; a non-null pointer constant is not.
- `addr_of`: the symbol is a global or function. The result is `ptr<AS>` or
  `fn<...>`. The address space is declared.
- `select`: the condition is `i1` and the selected type `T` is first-class
  and non-linear.
- `bitcast`: source and destination have the same size, and the pair is one
  of integer-to-same-width-integer, `f16` to `i16` and back, `f32` to `i32`
  and back, `f64` to `i64` and back, `ptr<AS>` to `ptr<AS>`, or `fn<...>` to
  `ptr<AS>` and back when the target declares the function address space. A
  size change, a pointer bitcast across address spaces, or a bitcast
  involving `state`, `cert`, `never`, or `unit` is V506.
- Integer arithmetic: both operands have the same integer type. `udiv`,
  `urem`, `sdiv`, and `srem` trap on divisor zero; `sdiv` and `srem` also
  trap on `INT_MIN / -1`. `shl`, `lshr`, and `ashr` require a shift count
  below the width. `rotl` and `rotr` use the count modulo the width.
  `bswap` requires a width of 8, 16, 32, 64, or 128 bits.
- `icmp`: all ten predicates are legal for integers and `i1`; only `eq` and
  `ne` are legal for pointers. A pointer ordering comparison is V507.
- `fcmp`: the fourteen predicates `oeq`, `one`, `olt`, `ole`, `ogt`, `oge`,
  `ord`, `uno`, `ueq`, `une`, `ult`, `ule`, `ugt`, `uge` are legal for
  floats. An integer operand is V502.
- Floating point: both operands have the same float type. `fptrunc` takes a
  wider float to a narrower float; `fpext` takes a narrower float to a wider
  float. `fptoui` and `fptosi` take a float and an integer and trap with T13
  on an out-of-range or NaN value. `uitofp` and `sitofp` take an integer and
  a float.
- Conversions: `trunc` takes a wider integer to a narrower integer; `zext`
  and `sext` take a narrower integer to a wider integer; `ptrtoint` and
  `inttoptr` require the pointer width to equal the integer width;
  `addrspacecast` requires both address spaces declared and the target to
  allow the cast; `ptr_add` and `ptr_sub` take `ptr<AS>` and `i64`;
  `ptr_diff` takes two `ptr<AS>` and requires the same live origin.
- Aggregates: `struct_make` and `struct_extract` and `struct_insert` check
  field names against the struct type; `array_make` and `array_insert` take
  exactly `N` elements; `array_extract` and `array_insert` use an integer
  literal index below `N`; `enum_make` and `enum_payload` check the variant;
  `enum_tag` returns `i32`.
- Memory: `alloc` takes a result pointer type, an `i64` size, an alignment
  literal, a kind, and a state; `free` takes a pointer and a state; `load`
  and `store` take a type, a pointer, an alignment literal, a state, and
  optional `volatile` or `mmio`; `copy` and `fill` take pointers, lengths,
  and a state; atomic instructions take an ordering and an alignment;
  `fence` takes an ordering and a state; `trace` takes an event id literal
  and a state; `cert_disjoint` takes two pointer and length pairs;
  `state_split` takes a state and a certificate; `state_split_sync` takes a
  state and a sync symbol; `state_merge` takes two states.
- Calls: `call` takes a callee symbol and arguments; `call_indirect` takes a
  function reference and arguments. The signature must match; the function
  reference type must match the call. A call to a stateful function consumes
  one state argument and produces one state result.
- Threads: `thread_spawn` takes an entry symbol or function reference, the
  entry arguments, the child state, and the parent state, and returns
  `(thread<R, T>, state)`; the entry signature is `(state, args) ->
  (T, state)` when it has state effects, and the handle type's `R` and `T`
  are the entry's effect row and result type. `thread_join`,
  `thread_await`, and `thread_race` consume the handle or handles and the
  parent state and return `(T, state)`; `thread_detach` consumes the handle
  and returns the parent state. `thread_yield` and `blocking_point` take and
  return the state. A missing or invalid entry signature, handle type,
  ownership transfer, or detached-safety condition is V636.
- Channels: `channel_new` takes a capacity literal and the state and
  returns `(channel<T>, state)`. `channel_send`, `channel_try_send`,
  `channel_recv`, `channel_try_recv`, and `channel_close` take the channel
  handle and the state; the blocking variants additionally take the value
  or return the result. A linear element type, an invalid operation, or a
  mismatched result type is V637.
- Futures, tasks, and suspension: `future_new` takes a body symbol or
  function reference, non-linear captures, and the state and returns
  `(future<R, T>, state)`. `future_poll` takes the future handle, a waker,
  and the state and returns `(poll<T>, future<R, T>, state)`.
  `future_take`, `future_waker`, `future_cancel`, `future_drop`,
  `future_submit`, `task_await`, `task_cancel`, `task_drop`, `wake`,
  `suspend`, and `cancel_checkpoint` follow the operand and result grammar
  of `07-control.md`. A linear capture, a linear value
  live across `suspend` other than the state, a mismatched handle, or a
  mismatched body row or result type is V638.
- Handlers and continuations: `handler_new` takes an implementation
  reference and returns `handler<H>`; `handler_install` takes the handler
  and the state and returns `(handler_scope, state)`; `handler_remove`
  takes the scope and the state and returns the state; `perform` takes the
  operation symbol, arguments, and the state and returns the operation
  result and the state; `resume` and `abort` take the continuation, a value,
  and the state and return the operation result and the state. A malformed
  handler, installation, removal, performance, resumption, or abort is
  V633. A continuation that is not consumed exactly once, is used after its
  handler is removed, or escapes is V634.
- Recoverable failure: `try` takes the callee symbol or function
  reference, arguments, and the state when its row contains a state effect,
  and a handler symbol; it returns the handler and normal result types and
  the state when stateful. `fail` is a terminator taking the payload type,
  the payload value, and the state when the function has a state token. A
  malformed failure type, handler, or `alloc_try` use is V635.
- Exceptions: `try_exc` takes the callee, arguments, the state when
  stateful, and an exception handler; `exception_tag` takes an `exception`
  and returns `i32`; `exception_payload` takes a type and an `exception` and
  returns that type; `landingpad` takes the state when the containing
  function has a state token and returns the exception and the state; `throw`
  and `resume_unwind` are terminators. A malformed exception declaration,
  throw, catch, landing pad, or unwind is V639.
- Dynamic linking and feature dispatch: `dynamic_load` takes a library
  symbol and the state and returns `(module_handle, state)`;
  `dynamic_resolve` takes the handle, a symbol, and the state and returns
  `(ptr<AS>, state)`; `dynamic_unload` takes the handle and the state and
  returns the state; `feature_test` takes a target feature name and returns
  `i1`. A malformed dynamic declaration or operation is V642; a malformed
  `feature_test` or `requires` attribute is V643.
- Garbage collection, regions, and TLS: `gc_alloc` takes the result GC
  type, a size, an alignment, and the state and returns `(gc<AS>, state)`;
  `gc_root` and `gc_unroot` take a stack-slot pointer and the state and
  return the state; `gc_barrier` takes two GC references and the state and
  returns the state; `gc_safepoint` and `gc_collect` take and return the
  state. `region_create` takes a region symbol, a pointer, a length, and
  the state and returns `(region<@r>, state)`; `region_split` takes a
  region token and a certificate and returns two region tokens;
  `region_merge` takes two region tokens of the same region and returns one;
  `region_join` takes a region token and the state and returns the state.
  `tls_get` takes a thread-local symbol and the state and returns
  `(ptr<6>, state)`; `tls_set` takes a thread-local symbol, a value of the
  declared type, and the state and returns the state. A malformed GC
  construct is V640; a malformed region construct is V641.
- SIMD, wide integers, `f128`, `fin`, collections, and views: the
  instruction set and operand grammars are fixed by
  `05-scalar.md`, `instructions-aggregate.md`, and
  `type-system.md`. The verifier checks lane count and width, shuffle and
  permute indices, reduction order, wide-integer width and overflow form,
  `f128` literal and operation form, `fin` bounds, collection layout and
  element type, and mutable-view writeability per section 23. A failure is
  V645-V651.
- Terminators: `br`, `jmp`, `switch`, `return`, `trap`, `unreachable`,
  `diverge`, `tailcall`, `tailcall_indirect`, `fail`, `throw`, and
  `resume_unwind` are the complete set. `trap`, `unreachable`, `fail`,
  `throw`, and `resume_unwind` consume the current state when the function
  has a state token. `unreachable` always traps with T0. `diverge` never
  returns. `fail` raises a recoverable failure; `throw` raises an exception;
  `resume_unwind` continues unwinding. A tail call has no state or results
  after the terminator.

## 11. Effects, state, and linearity: V6xx

Effect tokens are a closed set of 16 state effects (`read`, `write`,
`alloc`, `free`, `external`, `sync`, `atomic`, `volatile`, `mmio`, `trace`,
`blocking`, `async`, `gc`, `region`, `dynamic`, `handler`) and 4 control
effects (`trap`, `diverge`, `fail`, `throw`). A function with one or more
non-region state effects has exactly one `state` parameter, which is first,
and exactly one `state` result, which is last. A function with region
effects has a `region<@r>` parameter and result for each region effect; a
function with only region state effects has the region tokens as its state
tokens and no global `state`; a function with both has the global `state`
first, then the region tokens in declared order, and the results have the
region tokens in declared order, then the global `state` last. A function
with no state effect has no `state` parameter, no region token, and no
`state` result. A function's declared effect set is a superset of the
effects of every instruction and every call in its body.

With `coda.v1.effect_rows`, the declared effect is a general row of built-in
tokens, parameterized operation items (`fail<T>`, `throw<T>`, `state<@r>`,
and declared `@op<T...>`), and an optional tail variable. The row's token
image is the union of the token images of its items; the tail variable's
token image is the union of the token images of its allowance. The verifier
checks the token image against the body and the memory profile, and checks
the item row against the body, calls, handlers, and allowances. Section 17
fixes the row algebra and the checks.

The v1 feature set adds linear handles beyond `state` and `cert`:
`region<@r>`, `future<R, T>`, `task<R, T>`, `thread<R, T>`, `cont<A, B>`,
`handler<H>`, and `handler_scope`. Each is defined once and used exactly
once on every continuing path; it may be a function parameter, a function
result, a block parameter, an instruction result, or an instruction operand,
and it may not be stored in memory, placed in an aggregate, or passed
through a global. A linear handle follows the same exclusive branch
transfer and exactly-once analysis as `state`. A handle that is not
consumed exactly once on a continuing path is V603, V604, or V605. A handle
placed in memory or an aggregate is V310 or V629. A handle transferred to
another thread is allowed only by the thread instructions of section 18;
`cont`, `region<@r>`, `handler`, and `handler_scope` are thread-local and a
cross-thread use is V636. A linear handle captured by a future body is
V638.

| Code | Name | Stage | Condition | Report point |
| --- | --- | --- | --- | --- |
| V600 | `missing_state_operand` | 7 | An effectful instruction lacks a state operand. | Instruction. |
| V601 | `unexpected_state_operand` | 7 | An instruction has a state operand where none is allowed. | Operand. |
| V602 | `state_type_mismatch` | 7 | A state operand or result type is not `state`. | Operand or result. |
| V603 | `state_linearity_violation` | 7 | A state is not used exactly once on a path. | Definition or use that establishes the violation. |
| V604 | `state_used_twice` | 7 | A state is used twice on one path. | Second use. |
| V605 | `state_missing_on_path` | 7 | A path reaches a return or terminator without consuming state. | Terminator. |
| V606 | `invalid_state_split_merge` | 7 | Split or merge operands or results are malformed, including an overlapping non-identical grant at a merge and a certificate use outside the same-block split. | Instruction. |
| V607 | `invalid_address_space_access` | 8 | An access address space is not declared or not allowed. | Address space. |
| V608 | `invalid_access_alignment` | 8 | An access alignment is invalid or too small. | Alignment literal. |
| V609 | `invalid_access_type` | 8 | A load or store type is not memory-storable. | Type. |
| V610 | `uninitialized_access` | 8 | The verifier proves an access can read uninitialized bytes. | Access. |
| V611 | `out_of_bounds_access` | 8 | The verifier proves an access can be outside the live allocation. | Access. |
| V612 | `invalid_permission` | 8 | The verifier proves an access can lack the required permission. | Access. |
| V613 | `invalid_origin` | 8 | The verifier proves a pointer can have no live origin. | Pointer operand. |
| V614 | `double_free` | 8 | The verifier proves a free can target an already-freed allocation. | Free. |
| V615 | `invalid_free` | 8 | A free target is not an allocation owner. | Free. |
| V616 | `allocation_size_overflow` | 8 | An allocation size or offset overflows. | Allocation size. |
| V617 | `invalid_pointer_conversion` | 8 | A pointer conversion is not allowed by the target. | Conversion. |
| V618 | `invalid_volatile_mmio` | 8 | A volatile or MMIO attribute is invalid or not allowed by the memory profile, address space, or access type. | Attribute. |
| V619 | `invalid_atomic_ordering` | 8 | An atomic ordering is invalid for the instruction. | Ordering. |
| V620 | `invalid_atomic_type` | 8 | An atomic type or width is not allowed. | Type. |
| V621 | `invalid_atomic_operation` | 8 | An atomic operation is not allowed for the type. | Operation. |
| V622 | `invalid_disjointness_certificate` | 8 | A certificate is malformed or does not prove disjointness. | Certificate instruction. |
| V623 | `invalid_sync_protocol` | 8 | A sync symbol or scope is invalid. | Sync symbol. |
| V624 | `effect_signature_mismatch` | 7 | Function effects do not cover an instruction or call. | Instruction or call. |
| V625 | `effect_not_allowed_by_profile` | 7 | A non-volatile, non-MMIO effect token (such as `atomic`, `sync`, or `trace`) is not allowed by the memory or target profile. | Function signature or instruction. |
| V626 | `invalid_external_trace` | 7 | A trace event or external effect is malformed. | Event id or call. |
| V627 | `invalid_resource_attribute` | 7 | A resource contract is malformed, including an invalid field value or an unsupported field combination. | Resource field. |
| V628 | `invalid_effect_combination` | 7 | An effect combination is inconsistent. | Function signature. |
| V629 | `linear_type_in_memory_or_aggregate` | 8 | `state` or `cert` is placed in memory or an aggregate. | Placement. |
| V630 | `invalid_effect_row` | 7 | An effect row, row variable, allowance, or declared operation is malformed. | Row item, variable, or operation declaration. |
| V631 | `effect_row_mismatch` | 7 | A declared row does not cover an instruction, call, handler, or fail or throw contribution. | Instruction, call, or signature. |
| V632 | `invalid_allowance` | 7 | An instantiation violates a row variable allowance. | Instantiation or call. |
| V633 | `invalid_handler` | 6 or 7 | A handler type, installation, removal, performance, resumption, or abort is malformed. | Handler instruction or type. |
| V634 | `invalid_continuation` | 6 or 7 | A continuation type, one-shot use, or escape is invalid. | Continuation use or type. |
| V635 | `invalid_fail` | 6 | A `fail`, `try`, `alloc_try`, or failure handler is malformed. | Instruction, terminator, or handler. |
| V636 | `invalid_thread` | 6 or 7 | A thread instruction, handle, entry signature, ownership transfer, or detached-safety condition is invalid. | Thread instruction or entry. |
| V637 | `invalid_channel` | 6 | A channel type or channel operation is invalid. | Channel type or instruction. |
| V638 | `invalid_future` | 6 or 7 | A future or task instruction, handle, suspension, linear capture, or row binding is invalid. | Future or task instruction. |
| V639 | `invalid_exception` | 6 | An exception declaration, throw, catch, landing pad, or unwind is invalid. | Declaration or instruction. |
| V640 | `invalid_gc` | 6 or 8 | A GC reference, root, barrier, or collection is invalid. | GC type or instruction. |
| V641 | `invalid_region` | 6 or 8 | A region declaration, token, effect, or authority is invalid. | Region declaration or instruction. |
| V642 | `invalid_dynamic` | 6 or 8 | A dynamic import, export, loader operation, or symbol is invalid. | Declaration or instruction. |
| V643 | `invalid_feature_dispatch` | 6 | A `feature_test` or `requires` attribute is invalid. | Instruction or attribute. |
| V644 | `invalid_debug_record` | 6 | A core debug record is malformed or would alter execution semantics. | Debug record. |

The state and certificate rules are:

- `state` and `cert` are linear types. A linear value is defined once and
  used exactly once on every execution path that continues.
- A linear value may be a function parameter, a function result, a block
  parameter, an instruction result, or an instruction operand. It may not be
  stored in memory, placed in an aggregate, or passed through a global.
- A `state` value may not be duplicated or dropped except by a terminator
  that consumes it (`return`, `trap`, `unreachable`, `diverge`, or a branch
  that passes it to every successor). A branch edge that carries state
  carries it exclusively; the verifier treats the two edge uses as mutually
  exclusive uses of one state.
- A `cert` value is consumed by `state_split`. It may not be used for any
  other instruction. The result of `cert_disjoint` must be consumed by a
  `state_split` in the same block, with no state-consuming or
  state-producing instruction between them; a certificate passed through a
  block parameter or edge is V606.
- A function with state effects has exactly one state parameter, first, and
  exactly one state result, last. A call to a stateful function consumes one
  state and produces one state result. A call to a state-pure function
  consumes no state and produces no state result.
- The exactly-once analysis is a forward dataflow over the CFG. At entry the
  state parameter is available. An instruction that consumes state makes it
  unavailable and produces a new state. At a branch, the state is passed to
  every successor edge; the two edge uses are alternatives, not a
  duplication. At a join, the state must be available on every incoming
  edge, and the joined state is the result of merging the incoming states.
  A path that reaches a terminator without consuming the available state is
  V605. A use of a state that is not available is V603. A second use of the
  same state on one path is V604.
- A state token is per thread. A thread's state token is created by
  `thread_spawn` from a state produced by `state_split` or
  `state_split_sync`; it is not shared with another thread as an ordinary
  value. The parent state and the child state are concurrent from the spawn
  until the join, await, or race. The child's private origins are
  invalidated at thread exit; the child's shared origins are merged into the
  parent at join or await. A state token cannot be stored in memory, captured
  by a future, or sent through a channel.
- A linear handle of section 11 is consumed by the instruction or
  terminator that owns it. A `future<R, T>` is consumed and returned by
  `future_poll` and consumed by `future_take`, `future_cancel`,
  `future_drop`, or `future_submit`. A `task<R, T>` is consumed by
  `task_await`, `task_cancel`, or `task_drop`. A `thread<R, T>` is consumed
  by `thread_join`, `thread_await`, `thread_race`, or `thread_detach`. A
  `handler<H>` is consumed by `handler_install`. A `handler_scope` is
  consumed by `handler_remove` or by a state-consuming terminator of the
  current function. A `cont<A, B>` is consumed by `resume` or `abort`. A
  `region<@r>` is consumed and produced by the region and memory
  instructions of section 22. A handler clause that returns without
  consuming its continuation is V634. A handler scope that is left live on
  a continuing path is V603 or V605.
- `state_split` requires a `cert` produced by `cert_disjoint`. The
  certificate is checked by the verifier against the pointer and length
  operands. `state_split_sync` requires a declared sync symbol with a
  matching scope and ordering. `state_split` partitions the `write`,
  `atomic`, `volatile`, and `mmio` grants according to the certified
  ranges and may duplicate `read` grants. `state_merge` unions the
  authority grant sets of its two states; a matching certificate split
  supplies disjoint grants, a matching sync split supplies identical
  grants, and overlapping grants that are not the same grant are V606. A
  control-flow join intersects the grant sets of the incoming edges. A
  merge or join cannot mint permissions. A malformed split or merge is
  V606.
- The verifier checks the memory profile against every effect: an atomic
  effect requires `allow_atomics`; MMIO requires `allow_mmio`; volatile
  requires `allow_volatile`; a `sync` split or merge requires a model that
  allows synchronization. A non-volatile, non-MMIO violation is V625; a
  volatile or MMIO violation is V618.
- A module that uses `coda.v1.threads` requires a `thread_scope` of
  `process` or `device`; the `single_thread` profile rejects `thread_spawn`
  with V625. A module that uses `coda.v1.tls` requires address space 6. The
  `async`, `gc`, `region`, `dynamic`, and `handler` effects are governed by
  their feature flags and target capabilities rather than by a separate
  profile allow flag; a target that cannot support the feature rejects the
  module with the corresponding V72x code.

## 12. Memory, provenance, and atomics

The memory model has allocation origins, liveness, initialized byte ranges,
permissions, and provenance. An allocation creates a fresh origin even at a
reused address. A pointer value is opaque and carries an address space. The
verifier's memory analysis is a definite-violation analysis. It computes
abstract facts about origins, bounds, initialization, permissions, and
liveness. It rejects a module when it proves that an access can violate a
rule on at least one reachable path. When it cannot decide, it accepts the
module and the mandatory runtime check in
[`13-execution.md`](13-execution.md) decides the outcome.

The abstract facts are:

- Origin facts: each allocation site and each global has a distinct origin.
  `alloc` produces a pointer to a fresh origin. `addr_of @global` produces a
  pointer to the global's static origin. `ptr_add` and `ptr_sub` preserve
  the origin and adjust the offset. `addrspacecast` preserves the origin
  when the target allows it. `inttoptr` produces a pointer with an unknown
  origin. `ptr_diff` requires both pointers to have the same live origin.
- Bounds facts: an origin has a known size or an unknown size. A pointer has
  an offset interval. An access of `n` bytes at an offset is in bounds when
  the interval is within `[0, size - n]` with no wrap. A size computation
  that overflows is V616.
- Initialization facts: an origin has an initialized byte-range set. A store
  initializes exactly its footprint. A load requires the footprint to be
  initialized; otherwise V610 when the analysis proves the gap.
- Permission facts: an origin has a grant set `(origin, [lo, hi), atom)`
  from the address space, the allocation kind, and the state discipline.
  The initial grants include `atomic` and `volatile` for `heap`, `arena`,
  `stack`, mutable `global`, and `thread_local` origins. A store requires a
  write grant covering its footprint; a load requires a read grant
  covering its footprint. A volatile or MMIO access has the additional
  permission and ordering obligations of the target and memory profile. A
  `state_split` partitions the `write`, `atomic`, `volatile`, and `mmio`
  grants by the certified ranges and may duplicate `read` grants; a
  `state_merge` unions matching grants; a control-flow join intersects the
  grant sets. A missing permission is V612 when the analysis proves it.
- Liveness facts: an origin is live until `free` or the end of its automatic
  lifetime. A free of a freed origin is V614; a free of a non-owner is V615.
  A use of a pointer to a freed or never-live origin is V613.
- Garbage-collection facts: a GC origin is created by `gc_alloc` with the
  kind `gc`, the initial grants `read`, `write`, `atomic`, and `volatile`,
  and no owner capability. Its lifetime ends when the collector reclaims it;
  a `free` of a GC origin is V615 and traps with T11. A GC reference is
  shared and non-linear. `ptrtoint` and `inttoptr` on a GC reference are
  V617; `ptr_add` and `ptr_sub` preserve the GC origin. A reference to a
  collected origin traps with T8. The roots are the module globals of GC
  type, the stack slots marked with `gc_root`, the live SSA values of GC
  type at a safepoint, the channel buffers that hold GC references, the
  exception objects that hold GC references, and the thread-local instances
  that hold GC references. A store of a GC reference into a GC origin
  requires a `gc_barrier` in the same block with no intervening safepoint; a
  missing barrier is V640.
- Region facts: a `region<@r>` token carries the grants for the region's
  origins, and the global state carries the grants for the origins outside
  the region. A memory instruction's state operand may be `state` or
  `region<@r>`; the verifier checks the accessed pointer's origin against
  the grants of the consumed token. An access outside the region is V612 or
  V641. A region token is thread-local and may not be stored in memory,
  captured by a future, or passed to another thread.
- Thread-local facts: address space 6 is thread-local. A `thread_local`
  declaration creates one origin per thread at thread start with thread
  lifetime and the initial grants `read`, `write`, `atomic`, and `volatile`.
  A TLS access from a thread other than the owner is V607 and traps with T6.
  A `free` of a thread-local origin is V615 and traps with T11.
- Dynamic facts: a `dynamic_resolve` result is an external origin declared
  by the loader contract. `dynamic_unload` invalidates the library's
  origins; a pointer to an unloaded origin traps with T8. A dynamic symbol
  resolution does not create a GC origin.
- Exception facts: an exception object is owned by the unwinding runtime.
  Its lifetime is the dynamic extent of the handler that catches it. A use
  of an exception handle after the handler returns or resumes the unwind is
  V639 and traps with T29. An exception object that holds a GC reference is
  a GC root while it is live.

The analysis is flow-sensitive over the CFG and deterministic. It uses a
fixed worklist order (blocks in declaration order, instructions in order),
a finite abstract domain with widening to unknown, and a fixed iteration
bound. An unknown fact fails a proof and yields the corresponding V-code
only when the failure is definite; an unknown fact that is not definite is
left to the runtime check. The verifier must be sound: if it accepts, the
runtime checks cover every access that the analysis could not prove. It may
be incomplete: it may reject a module that would be safe at run time.

Atomic operations require an address aligned to the access size, a type in
`i8`, `i16`, `i32`, `i64`, `i128`, or a pointer type where the operation
allows it, and an ordering allowed for the instruction. The allowed orderings
are: `atomic_load` uses `relaxed`, `acquire`, or `seq_cst`; `atomic_store`
uses `relaxed`, `release`, or `seq_cst`; `atomic_rmw` and `cmpxchg` success
use `relaxed`, `acquire`, `release`, `acq_rel`, or `seq_cst`; `cmpxchg`
failure uses `relaxed`, `acquire`, or `seq_cst`; `fence` uses `acquire`,
`release`, `acq_rel`, or `seq_cst`. An invalid ordering is V619. The
`atomic_rmw` operations are `add`, `sub`, `and`, `or`, `xor`, `xchg`, `min`,
`max`, `umin`, and `umax`. The integer operations apply to `i8` through
`i128`; `xchg` also applies to `ptr<AS>`. A violation is V620 or V621.

`alloc` kinds are `heap`, `arena`, and `stack`. `gc_alloc` creates the `gc`
kind, and a `thread_local` declaration creates a thread-local origin with
thread lifetime. A `stack` allocation has automatic lifetime ending at
function return; `free` on a stack allocation is rejected. A frontend that
needs a shorter lexical lifetime outlines the scope as a function or lowers
the allocation to `heap` or `arena` with an explicit `free`. An `arena`
allocation uses the arena context recorded in the state; arena creation,
selection, and reset are external runtime contracts, not core instructions.
A target may restrict which address spaces support which kinds. An
allocation in an address space that does not support the kind is V607 or
V706. A `free` of an `arena` allocation is required to release the
arena-owned object. A GC origin is not freed by `free`; a thread-local origin
is not freed by `free`. `trace` takes an event id literal and a state; a
malformed event or external effect is V626.
