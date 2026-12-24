# Effects and concurrency · 2

[← 12-effects](12-effects.md) · [Contents](README.md) · [12-effects-03 →](12-effects-03.md)

[Extension proposal](contracts.md#extension-proposal) · “Wire v1” here denotes the proposed format · Part 2 of 5

## 7. Memory profiles

A module contains exactly one memory profile:

```
memory_profile @single_thread {
  model single_thread
  allow_atomics false
  allow_mmio false
  allow_volatile false
  thread_scope thread
}
```

The closed model set is:

| Model | Meaning |
| --- | --- |
| `single_thread` | no interthread visibility; atomics, sync split and merge, and MMIO are rejected |
| `release_acquire` | explicit acquire and release orderings; atomics allowed; no `seq_cst` requirement |
| `sequentially_consistent` | all atomics and fences are sequentially consistent |
| `device` | device and MMIO ordering; volatile and MMIO allowed |

`allow_atomics`, `allow_mmio`, and `allow_volatile` are booleans.
`thread_scope` is `thread`, `process`, or `device`. An instruction whose non-volatile, non-MMIO effect is not allowed by the memory or target profile is rejected with V625. A volatile or MMIO access that the profile, address space, or access
type does not allow is rejected with V618.
The `atomic` and `volatile` permission atoms granted to ordinary
allocations do not by themselves permit the `atomic` or `volatile`
effects; `allow_atomics` and `allow_volatile` still control the effect
permission.

The model constrains the flags and the scope:

- `single_thread` requires `allow_atomics` false, `allow_mmio` false,
  `allow_volatile` false, and `thread_scope` `thread`. Any instruction
  with an `atomic`, `sync`, `volatile`, or `mmio` effect is rejected.
  A profile that contradicts these requirements is V628.
- `release_acquire` requires `allow_atomics` true when the module uses an
  atomic instruction. It permits the orderings of the atomic table. It
  does not require `seq_cst`. It may set `allow_volatile` or `allow_mmio`
  true only when the corresponding effects are declared and the target
  supports them. Its `thread_scope` is `thread` or `process`. A scope that
  exceeds the target or operating environment is V623 or V706.
- `sequentially_consistent` requires `allow_atomics` true when the module
  uses an atomic instruction. Every atomic operation and fence is
  sequentially consistent. A declared weaker ordering is strengthened to
  `seq_cst` by the profile. The verifier still checks that the declared
  ordering is legal for the instruction. Its `thread_scope` is `thread`
  or `process`.
- `device` requires `allow_mmio` true and `allow_volatile` true for
  device access, and `thread_scope` `device`. It permits volatile and MMIO
  accesses subject to the device contract. It permits atomic operations
  subject to the target's atomic support and the `allow_atomics` flag.
  A device access without the `mmio` attribute is rejected.

The profile determines interthread visibility. A token orders effects
within a path; the profile determines the cross-thread rules. The
`single_thread` profile has no interthread visibility. The
`release_acquire` profile uses the access-based rules with explicit
acquire and release orderings. The `sequentially_consistent` profile adds
a single total order for all atomic operations and fences. The `device`
profile uses the device contract for MMIO ordering and visibility.

A profile is part of the module identity and every cache key. A change to
the profile invalidates a cached result that depends on it. A profile
that contradicts the module's effects, sync declarations, or target
capabilities is rejected before execution. A generic client must specify
the target byte order, the scalar layouts, the synchronization profile,
the trap policy, and the imported effects. Unknown required semantics are
rejected before optimization.

The `single_thread` profile permits cooperative `async` tasks, effect
handlers, recoverable failure, state regions, garbage collection,
exceptions, dynamic linking, runtime feature dispatch, and thread-local
storage for its one thread, because those features do not require
interthread visibility. It rejects `thread_spawn`, channel operations, and
every instruction with the `sync`, `atomic`, `volatile`, or `mmio` effect.
`thread_spawn` and the thread operations require a `thread_scope` of
`process` or `device` and a profile that allows `sync`.

## 8. Resource contracts

A function may carry a resource contract:

```
resource {
  max_alloc_calls 0
  max_alloc_bytes 4096
  max_stack_bytes 128
  max_work 1000
  max_ops 1000
  max_live_heap 4096
  max_suspensions 0
}
```

The fields are optional unsigned 64-bit values. An absent field means
unbounded. The resource checker verifies the declared bounds after
lowering and after register allocation. A required resource contract that
is not met blocks publication. A resource contract is not a type; it is a
function attribute checked by the resource checker. A malformed contract
is V627. A statically exceeded budget is V815. A source bound that does
not fit an unsigned 64-bit field is rejected by the adapter; Coda does
not silently truncate it or treat it as unbounded.

The fields mean:

- `max_alloc_calls` bounds the number of allocation instructions executed
  by the function and the threads and tasks it joins or awaits. An
  attempted allocation counts even when it fails. The count includes
  heap, arena, stack, GC, channel, future, thread, task, exception-object,
  and dynamic loader allocations. Exceeding the bound traps with T18.
- `max_alloc_bytes` bounds the cumulative number of requested allocation
  bytes over the same set of allocations. An attempted allocation counts
  even when it fails. Exceeding the bound traps with T18. This is a
  cumulative quantity; the cost model's `heap_bytes` is a live high-water
  mark and is a different quantity.
- `max_stack_bytes` bounds the stack storage used by the function,
  including stack allocations and the target frame. The bound is per
  thread: a spawned thread's stack is bounded by its entry function's
  contract, not by the parent's. Exceeding the bound traps with T19 or
  T18.
- `max_work` bounds the abstract work units executed by the function.
  The unit is the Coda work unit defined by the target cost table; it is
  not the Lyren `cost nat` operation count. An adapter converts a source
  cost bound with the target cost table and records the conversion in the
  lowering record. Exceeding the bound traps with T20 `fuel_exhausted`.
  The reference interpreter's fuel is a separate run budget, not this
  quantity.
- `max_ops` bounds the effect operation count of the function. Each
  instruction with a state or control effect counts one operation; a call
  adds the callee's operation count; a `par` composition sums. A Lyren
  `cost n` flow maps to `max_ops` when the adapter preserves the
  operation count. Exceeding the bound traps with T35 `operation_limit`.
  `max_work` is the target-weighted quantity; `max_ops` is the operation
  count; both are resource bounds and are checked independently.
- `max_live_heap` bounds the maximum live heap bytes of the function,
  including heap, arena, and GC-managed bytes but not stack bytes.
  Exceeding the bound traps with T18.
- `max_suspensions` bounds the number of `suspend` instructions executed
  by the function and the threads and tasks it joins or awaits. A
  function that uses `coda.v1.async` may declare a nonzero bound; the
  resource checker requires a finite static bound on every path and
  rejects an unbounded suspension loop with V815. Exceeding the bound
  traps with T34 `suspension_limit`. A module that uses `suspend` without
  `coda.v1.async` is rejected with V116. The earlier rule that
  `max_suspensions` must be 0 is superseded by ADR-064.

The resource contract is separate from the effect set. An effect row
states what a computation may request. A bound limits a quantity. An
effect does not imply a bound, and a bound does not imply an effect. The
resource checker counts attempted allocations, including failed ones,
separately from successful reservations. It counts arena reservations
even when the general heap is absent. It uses exact natural arithmetic and
does not wrap a budget. An exhausted analysis is not success.

Lyren's `par (l, r)` executes both flows, so its bound is
`bound l + bound r`. Coda v1 has thread, channel, future, task, and state
region instructions, so a source `par` is represented by the v1
operations that execute both sides. The parallel composition rule is:

- work, operation count, allocation calls, allocation bytes, live heap,
  copy bytes, and suspension counts add;
- latency is the maximum of the two sides;
- stack is per thread and is bounded by each thread's own contract;
- a detached thread or task is not included in the parent's work,
  operation, allocation, or suspension bounds; its own entry contract
  applies;
- a joined, awaited, or raced child is included in the parent's bounds
  and is summed with the parent's own work;
- a `state_split` treats both result states as concurrent and sums their
  work, copy, allocation, operation, and suspension quantities.

The effect amount of a source flow is a `flow` value: `cost n`, `seq l r`,
`alt l r`, or `par l r`. Its `bound` is `n`, `bound l + bound r`,
`max (bound l) (bound r)`, or `bound l + bound r`, respectively. The
effect amount is a quantity; the effect row is the set of possible
operations. A flow does not add effects to a row, and a row does not imply
a bound.

The hard limits of the ledger are normative:

| Limit | Value |
| --- | ---: |
| Encoded or decoded module size | 67,108,864 bytes |
| Types per module | 65,536 |
| Functions per module | 65,536 |
| Globals per module | 65,536 |
| Sync declarations per module | 65,536 |
| Imports per module | 65,536 |
| Exports per module | 65,536 |
| Blocks per function | 65,536 |
| Instructions per function | 1,000,000 |
| Instructions per module | 16,777,216 |
| Block parameters per block | 1,024 |
| Function parameters | 1,024 |
| Function results | 1,024 |
| Struct fields per struct | 4,096 |
| Enum variants per enum | 4,096 |
| Type nesting depth | 64 |
| Identifier bytes | 96 |
| String or constant data bytes | 16,777,216 |
| Address spaces | 256 |
| Target features | 1,024 |
| Sections per container | 4,096 |
| Array length | 4,294,967,295 |

A module that exceeds a hard limit is rejected with the corresponding V8xx
code. An implementation may impose a lower limit for a local resource, but
it must reject with a V8xx code and must not silently truncate or
reinterpret the input. A lowering may improve a physical bound but cannot
legalize a disallowed source effect. There is no implicit fallback
allocation. A semantic no-allocation contract is distinct from an observed
zero allocator call count after optimization.

## 9. Concurrency, split, and merge

A concurrent access requires either a verified disjointness certificate
or a declared synchronization protocol. The certificate is produced by
`cert_disjoint` and consumed by `state_split`. The protocol is named by a
sync declaration and used by `state_split_sync`. A `state_merge` joins the
two states. The state token rules are in
`state-tokens-and-linearity.md`.

The concurrency rules are:

- **Disjoint split.** `state_split` consumes a state and a certificate. It
  produces two states that are treated as concurrent. The certificate
  proves that two byte ranges are disjoint. The verifier requires that
  every concurrent write, atomic, volatile, and MMIO access is confined to
  the certified ranges or is otherwise proven disjoint, and that a `free`
  or invalidation covers only an origin whose full range lies within its
  result's certified range. Read access may
  overlap. The split partitions the `write`, `atomic`, `volatile`, and
  `mmio` grants according to the two certified ranges and may duplicate
  `read` grants. The split has no runtime trap. The certificate has no
  runtime representation. The `cert_disjoint` result is consumed by the
  `state_split` in the same block with no state-consuming or
  state-producing instruction between them.
- **Protocol split.** `state_split_sync` consumes a state and a sync
  symbol. It produces two states that are treated as concurrent. The
  declared protocol is the justification for overlapping access. The
  verifier checks the declaration, the scope, the ordering, and the
  profile. The implementation of the protocol is outside the verifier's
  trust boundary. The reference interpreter models a minimal protocol and
  traps with T15 on a violation of that model; a run that depends on an
  unmodeled protocol is `Inconclusive(unsupported_model)`.
- **Merge.** `state_merge` consumes the two states and produces one. The
  result authority grant set is the union of the two input grant sets. A
  matching certificate split supplies disjoint grants; a matching sync
  split supplies identical grants that merge idempotently. Overlapping
  grants that are not the same grant are rejected with V606 and trap with
  T15 at run time. An origin present in only one input is not carried
  into the result; the merge is valid only when that origin is not live.
  The result
  initialized bytes are the union. The result provenance fragments are the
  union for disjoint pointer cells. The result trace prefix set is the
  union. The merge cannot mint authority. A merge violation traps with
  T15.

A control-flow join is not a concurrent merge. At a control-flow join, the
authority is the intersection of the incoming paths, an origin is
definitely live only when it is live on every path, and a byte is
definitely initialized only when it is initialized on every path. The
trace prefix set is the union. The join cannot mint authority. The
difference between a control-flow join and a concurrent merge is fixed by
the state token rules.

The memory profile must allow `sync` for a split, a sync split, or a
merge. The `single_thread` profile rejects every `sync` effect. A module
that uses a split or a merge under `single_thread` is rejected with V625.
A module that uses an atomic instruction under `single_thread`
is rejected. A module that uses volatile or MMIO access under a profile
that does not allow it is rejected.

## 10. Ownership and resource handling

Ownership, borrowing, and source-language linearity are frontend
concerns. Coda enforces runtime state and access authority (ADR-035). The
boundary is:

- A frontend proves its ownership, borrow, move, partial-initialization,
  destruction, and linearity obligations. It lowers the remaining
  obligations into Coda state discipline, checked guards, and declared
  external assumptions.
- Coda verifies the resulting state linearity, origin liveness,
  initialized byte ranges, authority, alignment, trap order, atomic
  ordering, sync declarations, memory profile, and resource contracts.
- Coda does not accept a source-level borrow proof as a Coda proof. A
  frontend that erases an ownership check must discharge the obligation in
  its own system and must not rely on Coda to enforce it.
- The core Coda linear types are `state` and `cert`. The v1 feature set
  adds the linear handle types `region<@r>`, `future<R, T>`, `task<R, T>`,
  `thread<R, T>`, `cont<A, B>`, `handler<H>`, and `handler_scope` (section
  12 of `state-tokens-and-linearity.md`). The state token orders effects;
  it is not an object-ownership token. The certificate token proves
  disjointness; it is not an ownership token. The owner capability used
  by `free` is a runtime capability recorded by `alloc`.
- Coda does not require every heap or arena allocation to be freed. An
  allocation that remains live at the end of an execution is a leak, not
  an invalid operation. The reference interpreter reports reachable
  retained owners and unreachable allocations separately. A resource
  contract may bound allocation calls or bytes; an unmet bound is a
  resource failure.
- Coda does not enforce a destructor schedule, a move checker, or a
  borrowing discipline. The frontend must lower the required destruction
  and release operations into explicit `free` instructions and state
  uses, or into a declared external boundary.
- A stack allocation is released by the return of the allocating
  function. A global, constant, or function origin has module lifetime.
  A thread-local origin has thread lifetime. An arena origin is released
  by `free` or by an arena reset. An external origin is released by its
  contract. A `free` of a non-freeable origin, including a stack or
  thread-local origin, is invalid.
- Core `alloc` is terminal on failure and never returns a failure value.
  A frontend that must recover an allocation failure lowers the allocation
  to an imported external allocator whose contract returns a pointer and a
  status, and branches on the status in ordinary control flow, or uses
  `alloc_try`, which returns a pointer, a success flag, and the state
  without trapping on resource exhaustion. The `fail` control effect and
  the `try` instruction carry the source failure value; a Coda trap is
  never used for a recoverable source failure. The `coda.v1.fail` feature
  provides `alloc_try`, `fail`, and `try`.
- An arena context is established and reset by the external runtime under
  an `external` contract, with an explicit cleanup path for a reset. Coda
  has no core instruction to create, select, or reset an arena context.
- A lexical stack scope is lowered by outlining the scope as a function,
  so that the return ends the stack origin, or by lowering the allocation
  to `heap` or `arena` with an explicit `free`. Coda has no instruction
  that ends a stack origin at a lexical scope boundary.
- A garbage-collected origin is managed by the collector, not by `free`.
  Its lifetime ends when the collector reclaims it; `free` of a GC origin
  is rejected with V615 and traps with T11. GC references are non-linear
  and are tracked by roots and write barriers (section 20).
- A thread has its own state token, stack, TLS instances, and handler
  stack. A thread-local origin has thread lifetime; a stack origin has the
  lifetime of its thread's frame. A heap, arena, GC, global, or external
  origin may be shared between threads subject to the memory profile and
  the happens-before rules (section 15).
- A state region token is a linear state token restricted to a region's
  origins. A region effect is discharged when the token is joined; local
  state is eliminated at the function boundary (section 19).
- An exception object is owned by the unwinding runtime, not by a user
  allocation. Its lifetime is the dynamic extent of the handler that
  catches it. A recoverable failure is a control effect with a value; it
  is not an exception object and not a trap (sections 18 and 21).

A resource contract is the Coda-level quantitative contract. A frontend's
resource row maps to Coda effects and resource attributes. The Coda
resource checker validates the declared bounds after lowering and after
register allocation. A required bound that is not met blocks publication.
A lowering may improve a physical bound but cannot legalize a disallowed
source effect. The cost model and the pass obligations are in
`../16-passes.md` and
`../15-validation.md`.

## 11. Verifier error codes

The following V6xx codes are normative for this file.

| Code | Name | Condition |
| --- | --- | --- |
| V600 | `missing_state_operand` | an effectful instruction lacks a state operand |
| V601 | `unexpected_state_operand` | a state operand appears where none is allowed |
| V602 | `state_type_mismatch` | a state operand or result is not `state` |
| V603 | `state_linearity_violation` | a linear value is not used exactly once on a path |
| V604 | `state_used_twice` | a linear value is used twice on one path |
| V605 | `state_missing_on_path` | a path reaches a terminator without consuming its state |
| V606 | `invalid_state_split_merge` | a split or merge operand or result is malformed, including an overlapping non-identical grant at a merge and a certificate use outside the same-block split |
| V607 | `invalid_address_space_access` | an access address space is not declared or not allowed |
| V608 | `invalid_access_alignment` | an access alignment is invalid or too small |
| V609 | `invalid_access_type` | a load or store type is not memory-storable |
| V610 | `uninitialized_access` | an access may read an uninitialized byte |
| V611 | `out_of_bounds_access` | an access may be outside the live allocation |
| V612 | `invalid_permission` | an access may lack the required authority |
| V613 | `invalid_origin` | a pointer may have no live origin |
| V614 | `double_free` | a free may target an already-freed origin |
| V615 | `invalid_free` | a free target is not an allocation owner |
| V616 | `allocation_size_overflow` | an allocation size or offset overflows |
| V617 | `invalid_pointer_conversion` | a pointer conversion is not allowed by the target |
| V618 | `invalid_volatile_mmio` | a volatile or MMIO attribute is invalid or not allowed by the memory profile, address space, or access type |
| V619 | `invalid_atomic_ordering` | an atomic ordering is invalid for the instruction |
| V620 | `invalid_atomic_type` | an atomic type or width is not allowed |
| V621 | `invalid_atomic_operation` | an atomic operation is not allowed for the type |
| V622 | `invalid_disjointness_certificate` | a certificate is malformed or does not prove disjointness |
| V623 | `invalid_sync_protocol` | a sync symbol or scope is invalid |
| V624 | `effect_signature_mismatch` | a function effect set does not cover an instruction or call |
| V625 | `effect_not_allowed_by_profile` | a non-volatile, non-MMIO effect token (such as `atomic`, `sync`, or `trace`) is not allowed by the memory or target profile |
| V626 | `invalid_external_trace` | a trace event or external effect is malformed |
| V627 | `invalid_resource_attribute` | a resource contract is malformed, including an invalid field value or an unsupported field combination |
| V628 | `invalid_effect_combination` | an effect combination is inconsistent |
| V629 | `linear_type_in_memory_or_aggregate` | `state` or `cert` is placed in memory or an aggregate |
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

The following V7xx codes are normative for target and ABI conditions
relevant to this file.

| Code | Name | Condition |
| --- | --- | --- |
| V700 | `unknown_target_triple` | the target triple is not in the closed v1 set |
| V701 | `unsupported_endianness` | the endianness is not supported by the target |
| V702 | `invalid_pointer_width` | the pointer width is not 32 or 64 or does not match the target |
| V703 | `unknown_target_feature` | a feature is not in the target's recognized set |
| V704 | `unsupported_calling_convention` | a calling convention is not supported by the target |
| V705 | `abi_mismatch` | a function or import ABI does not match the target profile |
| V706 | `unsupported_target_operation` | an operation is not supported by the target |
| V707 | `invalid_address_space_mapping` | an address space mapping is malformed or unsupported |
| V708 | `invalid_stack_alignment` | the stack alignment is not valid for the target |
| V709 | `invalid_linkage_for_target` | the linkage or visibility is not supported by the object format |
| V710 | `freestanding_violation` | the module violates the freestanding target contract |
| V711 | `target_feature_mismatch` | the module uses a feature not declared by the target |
| V712 | `invalid_target_descriptor_field` | a target descriptor field is invalid |
| V713 | `unsupported_wasm_profile` | the Wasm profile is not supported |
| V714 | `unsupported_object_format` | the object format is not supported by the target |
| V715 | `invalid_relocation_model` | the relocation model is not supported in v1 |
| V716 | `invalid_code_model` | the code model is not supported in v1 |
| V717 | `invalid_symbol_decoration` | the symbol decoration violates the target ABI |
| V718 | `invalid_target_abi` | the internal ABI version, wire version, or target descriptor digest differs from the consumer, the ABI version record is malformed, or an explicit convention is inconsistent with the target |
| V719 | `target_layout_mismatch` | the layout does not match the target descriptor |
| V720 | `unsupported_thread_model` | the target or operating environment cannot support the declared thread model |
| V721 | `invalid_dynamic_linkage` | a dynamic import, export, relocation, or loader declaration is invalid |
| V722 | `unsupported_dynamic_linking` | the target cannot support dynamic linking |
| V723 | `unsupported_gc` | the target cannot support garbage-collected references |
| V724 | `unsupported_exceptions` | the target cannot support exception unwinding |
| V725 | `unsupported_feature_dispatch` | the target cannot support runtime feature detection |
| V726 | `invalid_unwind_abi` | the unwinding ABI or exception table is inconsistent with the target |
| V727 | `invalid_thread_abi` | the thread entry or thread ABI is inconsistent with the target |

The verifier reports the first unproved condition. A verifier rejection
has no execution trace and is reported before execution. A runtime trap
is an observable termination with the listed trap code.
