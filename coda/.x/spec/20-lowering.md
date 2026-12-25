# Lowering pipeline

[← 19-abi-04](19-abi-04.md) · [Contents](README.md) · [20-lowering-02 →](20-lowering-02.md)

[Coda Wire alpha](contracts.md#extension-proposal) · “Wire v1” here denotes this proposal · Part 1 of 4

This chapter continues in the following files.

- [20 · 6. Stage 3: instruction selection](20-lowering-02.md)
- [20 · 10. Stage 7: relocation and symbol resolution](20-lowering-03.md)
- [20 · 15. Worked examples](20-lowering-04.md)

Status: normative for Wire v1.0. This file defines the complete pipeline from
a verified Wire v1 module to target code. It covers verification,
legalization, calling-convention lowering, instruction selection, register
allocation, stack-frame construction, call-sequence materialization,
relocation, emission, the register-allocation witness, spill and reload,
stack alignment and callee-saved state, frame layout, the instruction-selection
simulation relation, target feature handling, debug and source-map artifacts,
the cost model, and the optimization budgets. It also covers the v1 complete
target features added by ADR-064: SIMD and vector values, arbitrary-width
integers, `f128`, `fin`, slice/vec/tuple and mutable-view values, handlers and
continuations, thread and channel<T> handles, exception landing pads and
unwinding, garbage collector roots and barriers, dynamic symbols and
relocations, runtime feature dispatch, core debug metadata, Wasm Component,
and the board profile. It refines MASTER-LEDGER
sections 9, 13, and 14 and the pass contracts of
[`16-passes.md`](16-passes.md) and
[`15-validation.md`](15-validation.md).

## 1. Relationship to the pass set

MASTER-LEDGER section 13 fixes the closed set of IR transform passes:
`verify`, `fold-constants`, `simplify-arithmetic`, `dce`, `load-elimination`,
`block-fusion`, `inline`, `reachability`, `instruction-selection`,
`register-allocation`, and `layout-optimization`. The numbering of that
list is a pass-set index, not an execution order. The lowering pipeline fixes
the execution order.

The IR transform passes `fold-constants`, `simplify-arithmetic`, `dce`,
`load-elimination`, `block-fusion`, `inline`, and `reachability` run on the
verified Wire v1 module before the stages below, in the order selected by the
pipeline profile. Their contracts are the pass contracts of
`pass-interface.md`. The lowering pipeline starts with a verified, optimized
module. It includes `instruction-selection` and `register-allocation` as the
two closed passes that operate on target-level IR, followed by
`layout-optimization` as the last closed pass before `build-stack-frame`.
The stages `legalize`, `lower-calling-conventions`, `build-stack-frame`,
`materialize-calls`, `resolve-relocations`, and `emit` are target-lowering
stages. They are not IR transform passes and cannot be invoked as standalone
passes. They still have the contract form of this document: input, output,
preconditions, postconditions, failure policy, proof record, and validation
obligation.

The pipeline is deterministic. It is a function of the verified module, the
target descriptor, the memory profile, the module feature set, the target
feature set, the ABI extension flags, the feature variants and dispatch
tables, the binding record digests, the options, the budgets, the stage
order, and the checker revision. The same inputs produce byte-identical
target code and the same proof records on every run and every host.

## 2. Stage overview

| Stage | Name | Required phase | Input | Output |
| ---: | --- | --- | --- | --- |
| 0 | `verify` | verification | Wire v1 module | verified module and verification record |
| 1 | `legalize` | legalization | verified module, target profile, features | legalized LIR |
| 2 | `lower-calling-conventions` | calling convention | legalized LIR, target ABI | call-lowered LIR |
| 3 | `select-instructions` | instruction selection | call-lowered LIR, pattern table | machine IR |
| 4 | `allocate-registers` | register allocation | machine IR, register file | allocated machine IR and witness |
| 5 | `build-stack-frame` | stack frame | allocated machine IR, frame constraints | framed machine IR and frame record |
| 6 | `materialize-calls` | calling convention | framed machine IR, ABI | machine code with call sequences and fixups |
| 7 | `resolve-relocations` | relocation | machine code, symbols, object format | resolved object or image |
| 8 | `emit` | emission | resolved object or image | target bytes, code artifact, proof records |

The phases `lower-calling-conventions` and `materialize-calls` together
implement the calling-convention phase required by the task list. Stage 2
assigns physical argument and result locations and inserts hidden result
pointers, aggregate temporaries, and stack argument areas. Stage 6
materializes the actual argument moves, callee-saved save and restore,
parallel moves, tail-call jumps, and indirect-call checks. Stage 3 and stage 4
are the closed `instruction-selection` and `register-allocation` passes.
The closed `layout-optimization` pass runs between stage 4 and stage 5; it is
not a separate numbered stage. Stage 5 is the stack-frame phase. Stage 7 is
the relocation phase. Stage 8 is the emission phase.

Every stage has a proof record. A stage whose validation is inconclusive,
unsupported, or failed blocks publication. An optional candidate inside a
required stage that fails validation is rejected and the next candidate is
tried; if no candidate validates, the stage fails. The last checked body is
never replaced by an unvalidated partial result. A failed stage leaves the
published module, cache, and counters unchanged.

## 3. Stage 0: verification

**Input.** A complete Wire v1 module in text or binary form, the target
descriptor, the memory profile, the module feature set, and the target
feature set.

**Output.** A verified module, its module identity, and a verification
record. The record contains the wire version, the internal ABI version, the
module name, the target descriptor digest, the memory profile, the module
feature set, the target feature set, the ABI extension flags, the feature
variants and dispatch tables, the function count, the global count, the import
and export counts, the dynamic symbol count, the exception and GC metadata
counts, the debug section count, and the resource contracts. The record
contains no proof record.

**Preconditions.** The encoded or decoded module is at most 67,108,864 bytes.
The major version is 1 and the minor version is 0. The section order is the
fixed order. The module feature set is a subset of the closed module feature
set. The target descriptor is one of the profiles of
[`18-targets.md`](18-targets.md). The memory profile is one of
the four models. Every hard limit of MASTER-LEDGER section 12 is satisfied.

**Postconditions.** Every V-code check passes. The module is closed: every
type, opcode, attribute, trap code, target triple, target feature, and calling
convention is in its closed set. SSA, CFG, dominance, edge arity, edge types,
state linearity, origin liveness, bounds, alignment, permission,
initialization, atomic ordering, and target/ABI cross-checks hold. The
verification record is present. No byte of the input is modified.

**Failure policy.** The first applicable V-code is reported at its fixed
report point. No output byte is written. No proof record is produced. A
verifier rejection precedes execution and has no trace. A module that is
rejected is not lowered.

**Notes.** Verification is not a rewrite. The pass has no simulation
obligation. The target descriptor is validated before instructions that
depend on target features, calling conventions, address spaces, or layout.
A module that uses a target feature not declared by its descriptor is
rejected with V711; a module that uses a recognized but unimplemented target
feature is rejected with V706. A module that uses a target operation that the
target cannot implement is rejected with V706 before legalization.

## 4. Stage 1: legalization

**Input.** The verified module, the target descriptor, the target feature
set, the memory profile, the options, and the resource contracts.

**Output.** Legalized LIR. LIR is the backend's internal representation. It
is not a published Wire v1 module and is not accepted by the Wire v1 reader.
LIR keeps the SSA values, the CFG, the block parameters, the state tokens, the
effect order, and the trap order of the input. It adds explicit guard blocks
for undischarged checks, explicit temporary storage for aggregates, explicit
scalar lanes for multi-lane types, and explicit target operations for
expanded semantics. Each LIR instruction carries a source position, a wire
offset, a trap map, and a feature requirement set.

**Preconditions.** The module is verified. The target profile is supported.
Every type and instruction is in the closed v1 set. The target feature set
contains every baseline feature and every feature required by the module. The
memory profile allows every effect used by the module. The resource
contracts are present and well-formed.

**Postconditions.** Every remaining operation is legal for the target. Every
type is represented by target-representable lanes or by a memory layout. Every
check that the verifier did not discharge is an explicit guard with the trap
code fixed by this document. Every certificate is validated and erased. Every
`state` token is still present and linear. Every aggregate has an explicit
memory temporary. No target feature is used that the descriptor does not
declare. The values, traps, effects, memory ordering, origins, and divergence
of the input are preserved. The translation from Wire v1 to LIR is recorded
in a proof record with the rule identifiers, side conditions, simulation
relation, and checker revision.

**Failure policy.** Legalization is a required stage. An operation that the
target cannot represent, a required feature that the descriptor does not
declare, a missing allocator, a missing trace sink, a tail call on a target
without tail calls, or a memory check that cannot be emitted is rejected with
V706, V711, V722, V726, V723, V736, V725, V728, V729, or V710 before emission.
A dynamic, exception, GC, debug, component, board, or feature-dispatch
operation that the target or feature set does not support is rejected with the
corresponding V7xx code. There is no silent fallback to a different operation.

### 4.1 Legalization rules

The following rules are complete for the closed v1 instruction set. Each rule
names the condition, the LIR form, and the preserved obligations.

- **Integer widths.** `i1`, `i8`, `i16`, `i32`, `i64`, and `i128` are legal
  on every target. On a 64-bit target `i128` is split into two `i64` lanes;
  on a 32-bit target it is split into two `i64` Wasm values. `add`, `sub`,
  and `mul` use the target's wrapping arithmetic and preserve modulo-2^width
  semantics. `udiv`, `sdiv`, `urem`, and `srem` emit the divisor-zero check
  (T1). A signed operation on a machine whose division traps for `INT_MIN / -1`
  avoids that division and produces `INT_MIN` or 0. `shl`, `lshr`, `ashr`,
  `rotl`, and `rotr` use the count modulo the width and do not trap; a width
  that the machine does not mask itself needs an explicit mask. `ctlz`, `cttz`, `ctpop`,
  `bitreverse`, and `bswap` use a target instruction when the target has one
  and a target-independent sequence otherwise; `bswap` is legal only for
  widths 8, 16, 32, 64, and 128. The `with_overflow` forms return the wrapping
  value and the overflow flag in two lanes; they do not trap.
- **Floating point.** `f16`, `f32`, and `f64` use IEEE 754 round-to-nearest-even.
  An arithmetic NaN result is the canonical one on every target. Moves, loads,
  stores, `bitcast`, `fneg`, `fabs`, and `copysign` keep the bits of a NaN,
  signaling or not. `fadd`, `fsub`, `fmul`, `fdiv`, `fneg`, `fabs`,
  `copysign`, `fsqrt`, `fceil`, `ffloor`, `ftrunc`, `froundeven`, and `fcmp`
  use target instructions or exact software sequences. `frem` uses an exact
  target-independent sequence or a backend-provided helper that is emitted
  into the module; the helper is not a libc call. `fma` is fused: x86-64 uses
  `vfmadd` or `vfnmadd` when `fma` and `avx` are declared and a generated
  private helper otherwise; AArch64 uses the baseline fused multiply-add; and
  Wasm32 uses an exact software sequence. `f16` arithmetic and comparisons on
  x86-64 and Wasm32 use exact software sequences; on AArch64 they require
  `fp16` and otherwise the module is rejected with V711. `f16` conversions use
  a generated private helper when `fp16` is absent. `fptrunc` and `fpext` preserve
  the IEEE rounding and NaN rules. `fptoui` and `fptosi` emit the
  out-of-range and NaN check (T13) before the conversion. `uitofp` and
  `sitofp` use round-to-nearest-even and do not trap.
- **Bitcast and pointers.** `bitcast` is legal only for the pairs of
  MASTER-LEDGER section 5.5: same-width integers, `f16`/`i16`, `f32`/`i32`,
  `f64`/`i64`, `ptr<AS>`/`ptr<AS>`, and `fn`/`ptr<4>` when address space 4 is
  declared. A size-changing bitcast, a cross-address-space bitcast, or a
  bitcast involving `state`, `cert`, `never`, or `unit` is rejected. `ptr_add`
  and `ptr_sub` use a signed `i64` byte offset. On a 32-bit target the offset
  is checked for representability and the result is checked for address-space
  overflow; a failure traps with T2 or T4. `ptr_diff` requires both pointers to
  have the same live origin and traps with T8 otherwise. `ptrtoint` and
  `inttoptr` require the address-space pointer width to equal the integer
  width. `addrspacecast` is legal only for the mappings allowed by the target
  descriptor; a cast between `device` and a data address space, or between
  `function` and a data address space, is rejected with V707.
- **Aggregates.** `struct_make`, `struct_extract`, `struct_insert`,
  `array_make`, `array_extract`, `array_insert`, `enum_make`, `enum_tag`, and
  `enum_payload` are legalized to explicit memory temporaries with the Coda
  layout. A struct is written field by field at its declared offsets; a
  zero-sized field writes no bytes. An array is written element by element;
  a zero-length array writes no bytes. An enum writes the tag at offset zero
  and the active payload at the payload offset; `enum_tag` reads the tag;
  `enum_payload` emits the tag check and traps with T12 before reading the
  payload. Padding bytes are never read as a value. `select` on a scalar is a
  target select or a branch. `select` on an aggregate is a branch that copies
  the selected temporary; it does not load an inactive field and does not
  speculate an access from the unselected arm.
- **Memory.** `alloc`, `free`, `load`, `store`, `copy`, `fill`, `atomic_load`,
  `atomic_store`, `atomic_rmw`, `cmpxchg`, `fence`, and `trace` are legalized
  as follows. `alloc` with kind `stack` is a frame allocation. `alloc` with
  kind `heap` or `arena` requires an explicit allocator import with an
  external convention and the `alloc` effect; without it the allocation is
  rejected with V706. A freestanding target has no allocator and rejects
  `alloc` with kind `heap` or `arena` with V706. `free` with a stack
  allocation is rejected with V607 or V706; `free` with a heap or arena
  allocation calls the matching release import. `load`, `store`, `copy`, and
  `fill` emit the guard chain of section 4.2 for every check the verifier did
  not discharge. `atomic_load`, `atomic_store`, `atomic_rmw`, and `cmpxchg`
  use the target's atomic instruction or a load-linked/store-conditional
  sequence. Wasm32 atomics require `threads`; `i128` atomics require `cx16`
  on x86-64 and are rejected with V706 on Wasm32. `fence` maps the ordering to
  the target fence. `trace` requires an explicit trace sink import with the
  `trace` effect; without it the instruction is rejected with V706. A
  freestanding target has no trace sink and rejects `trace` with V706.
- **Control.** `br`, `jmp`, `switch`, `return`, `trap`, `unreachable`,
  `diverge`, `tailcall`, and `tailcall_indirect` keep their CFG form. `trap`
  emits the target trap, and so does `unreachable`. `diverge`
  emits a nonreturning target loop; it must not be lowered to a return or to a
  trap. `tailcall` and `tailcall_indirect` are lowered to a true tail call on
  native targets and on Wasm with `tail-call`; Wasm without that feature rejects
  them with V706. The callee may take more arguments than the caller (ADR-072).
- **Calls.** `call` and `call_indirect` remain calls until stage 2. The
  callee's effects, traps, and state use are unchanged. A call to a function
  with state effects consumes one state token and produces one state token;
  the state lanes remain in LIR until stage 2.
- **Certificates and synchronization.** `cert_disjoint` is checked against the
  verifier's disjointness rules; a valid certificate is erased, and an invalid
  certificate is rejected with V622. `state_split` with a certificate is
  erased after the certificate is validated and has no runtime trap;
  `state_split_sync` records the sync declaration and emits the target barrier
  required by the memory profile, with T15 limited to a violation of the
  protocol the reference interpreter models and an unmodeled protocol reported
  as `Inconclusive(unsupported_model)`; `state_merge` records the union of the
  grants of a matching split or sync and emits no runtime code, while a
  control-flow join intersects the incoming grant sets. `fence` maps to the
  target fence; the atomic operations carry the ordering. The sync assumption
  is part of the translation-validation record.
- **Constants.** Integer constants are encoded in the target's byte order and
  width. Floating-point constants are emitted as exact bit patterns; a NaN
  constant is not canonicalized. A null pointer constant is emitted as zero in
  the target address space; a non-null pointer constant does not exist.
- **Vector, mask, and wide values.** A vector value is legalized to its declared
  vector lanes and element type. A 128-bit vector uses one vector lane; a 256-bit
  vector uses two vector lanes; a 512-bit vector uses four vector lanes. A vector
  operation that requires a target feature that the descriptor does not declare is
  rejected with V711, or is legalized to the documented exact software sequence
  when the operation permits software lowering. A mask value is legalized to its
  integer representation when the mask width is at most 64 bits, or to an
  aggregate temporary when it is wider. An arbitrary-width integer
  `int<N>`/`uint<N>` is legalized to its integer lanes for widths up to 128 bits
  and to an aggregate temporary for wider widths. Arithmetic on a wide integer
  uses the exact wrapping, division, remainder, shift, comparison, and conversion
  rules of the type system; division and remainder emit the divisor-zero check T1.
  `f128` is legalized to two 64-bit float lanes on x86-64, AArch64, and Wasm and
  to a 16-byte aggregate temporary on the board; its arithmetic and conversions
  use exact software sequences. `fin<N>` is legalized to the representation of its
  underlying width and emits the range check T38 when the value can be outside the
  declared range.
- **Views, collections, handlers, and handles.** A slice or span is legalized
  to two integer lanes (address, length); a mutable slice or span has the same
  representation and carries its writeability in the type and binding record.
  An owned span is legalized to four integer lanes (address, length, context,
  release function). A `vec` is legalized to a four-word aggregate temporary
  (address, length, capacity, allocator context). A `tuple` is legalized to
  its field layout. A handler is legalized to a two-word aggregate (function
  reference, context). A cont<A,B>, thread<R,T>, or channel<T> is legalized
  to one opaque integer lane. A handler or cont<A,B> that is live across a
  GC safepoint is recorded in the stack map; a cont<A,B> buffer is in
  address space 2 and is not moved. A view or collection operation preserves
  its length, alignment, null, ownership, and writeability obligations.
- **GC references and barriers.** A `gc<AS>` is legalized to one integer lane
  with the target's null representation and object alignment. A GC store,
  root, handle, pin, or safepoint is legalized to the target's GC operation.
  A store of a GC reference into a heap object, global, thread-local root, or
  stack root emits the write barrier selected by the target's GC model before
  the store completes. A safepoint records a stack map of every live GC
  reference. A GC operation that requires an ambient collector on a `manual`
  model is rejected with V728 unless the module defines or imports the
  collector functions. The GC metadata is emitted by the backend.
- **Exceptions and landing pads.** A `throw`, `catch`, `landingpad`,
  `cleanup`, `resume`, or exception type is legalized to the target's
  unwinding model. A landing pad receives the exception reference and the
  type selector; its cleanup runs before it catches, resumes, or returns. A
  `nounwind` function has no landing pad and rejects propagation with T29. A
  trap is terminal and is never a landing pad. The exception object, type
  table, call-site table, and cleanup actions are emitted in the target's
  unwind metadata of section 13 of `abi-and-calling-convention.md`.
- **Dynamic symbols and relocations.** A dynamic import, dynamic export, or
  dynamic global is legalized to the target's dynamic symbol table entry and
  the selected relocation model. A direct call to an interposable symbol uses
  the PLT, stub, IAT, or module import of the target; a call to a local or
  hidden symbol may use a direct relocation. A dynamic symbol version is
  legalized to the target's versioning model. An unresolved dynamic symbol is
  recorded as a load-time relocation and is not a silent zero.
- **Runtime feature variants.** A function with feature variants is legalized
  to one body per variant and a dispatch table. A feature check is legalized
  to a read of the target feature mask and a branch. A variant body may use
  only instructions whose required feature set is a subset of its feature
  set. A dispatch table with no matching variant traps with T33. A feature
  requirement survives inlining, cloning, and specialization.
- **Debug metadata.** A core debug record is legalized to the target's debug
  sections or custom sections of `abi-and-calling-convention.md` section 17.
  Debug metadata is non-allocatable, is not loaded, and does not change the
  source program's values, traps, effects, exception behavior, GC behavior, or
  execution order. The wire-to-code correspondence remains in the proof record
  and the source map remains a separate kind 6 artifact.
- **Component and board targets.** A component target is legalized to the
  component binary with its core module, canonical lift and lower operations,
  WIT imports and exports, `coda_realloc` and `coda_post_return`, and component
  identity. A board target is legalized to the ELF32 or raw flash layout with
  its vector table, startup, interrupt vectors, memory map, and ABI record.
  The component and board legalization preserve the same values, traps,
  effects, exception, GC, dynamic, and debug obligations as the native
  targets.

### 4.2 Check order and trap preservation

A checked memory operation preserves the trap semantics of MASTER-LEDGER
section 5.7 and the operational semantics. The checks execute in the following
fixed order before any mutation:

| Order | Check | Trap code | Applies to |
| ---: | --- | --- | --- |
| 1 | null pointer | T9 | load, store, copy, fill, atomic operations |
| 2 | live origin and legal address space | T8, V607, T6 | load, store, copy, fill, atomic operations |
| 3 | bounds by subtraction | T4 | load, store, copy, fill, atomic operations |
| 4 | alignment | T5 | load, store, copy, fill, atomic operations |
| 5 | permission | T6 | load, store, copy, fill, atomic operations |
| 6 | initialization | T7 | load, copy, atomic load |
| 7 | decoding and validity | T12, T13, T8 | load, atomic load, enum payload, conversion, store of an unencodable value |
| 8 | overlap | T21 | copy with `overlap false` |
| 9 | device or volatile fault | T16 | volatile or MMIO access |
| 10 | atomic ordering, type, or operation | T14 | atomic operations |

A check that the verifier proved unreachable is not emitted; the proof record
names the obligation that discharged it. Every remaining check is emitted as
a guard block with the condition and the trap code. The guard blocks form a
chain from the entry of the operation to the operation itself. Guards with no
event between them may share one trap block (ADR-071). The state token
is threaded through the chain; a trap block consumes the state token and
terminates. The successful path carries the state token to the operation. The
guard chain must not mutate memory, must not allocate, must not call an
effectful function, and must not change the observable event order. A store
checks every condition before writing any byte. A `copy` with `overlap false`
checks overlap before copying. An atomic operation checks alignment and
ordering before the atomic instruction. A failed check traps with its code
before any mutation.

The origin, bounds, permission, and initialization checks use the target profile's
checked-memory representation. The lowering pipeline fixes the check order, the
trap code, and the pre-mutation obligation; the concrete sequence is emitted by
`backend-elf64.md` or `backend-wasm.md`. A backend may not move a check past an
event or drop a check without a proof record. It may order and merge the checks of
one operation, since each of them stops the run. A check that the target cannot
implement is rejected with V706.

### 4.2.1 ABI trap codes

The v1 concurrency specification defines trap codes T24 through T35:
T24 `thread_error`, T25 `channel_error`, T26 `future_error`,
T27 `continuation_error`, T28 `unhandled_operation`, T29 `exception_error`,
T30 `invalid_gc_operation`, T31 `invalid_region`, T32 `dynamic_link_error`,
T33 `feature_unavailable`, T34 `suspension_limit`, and T35 `operation_limit`.
This target and ABI specification does not redefine those codes. Where the
target lowering or ABI raises an exception, GC, dynamic-link, or feature
condition, it uses T29, T30, T32, or T33 respectively.

The target-specific trap codes added by this specification are T36 through
T38. A trap is terminal and is never an exception; no landing pad, cleanup,
destructor, or release function runs on a trap. A trap is distinct from a
status, a `fail`, and a `throw`.

| Code | Name | Condition |
| ---: | --- | --- |
| T36 | `board_fault` | A board vector table, startup, interrupt, or memory-map access violates the board contract. |
| T37 | `component_abi_violation` | A Canonical ABI lift, lower, borrow, handle, or component boundary operation is invalid. |
| T38 | `range_violation` | A `fin` value, `f128` conversion, or wide-integer conversion is outside its declared range. |

### 4.3 Target feature handling

The target feature set is an input to legalization and instruction selection.
The legalizer must not introduce an instruction whose required feature is
absent. The pattern table records the required feature set of every target
pattern. A baseline feature is required in the descriptor; a construct that
requires an optional feature is rejected with V711 when the feature is not
declared. A recognized feature that the v1 backend does not implement is
accepted only when no construct uses it; a use is rejected with V706.

A feature requirement survives inlining, cloning, and in-module
specialization. A specialized copy of a function carries the union of the
caller's and callee's feature requirements. A runtime branch may not license
an instruction that the descriptor does not declare. v1 supports runtime
target feature dispatch through the descriptor field `feature_dispatch` and
the module feature `coda.v1.feature_dispatch`; a module with
`feature_dispatch none` fixes the feature set for the whole module, a module
with `module` has one variant per module, and a module with `function` has
per-function variants, a dispatch table, and feature checks. A feature check
may license an instruction only in a variant whose declared feature set
contains the required feature. A variant whose feature set is not a subset of
the descriptor feature set is rejected with V711 or V725. A target feature
change is a target descriptor change and therefore a module identity change
and a cache invalidation. A linker must not silently merge modules with
different feature sets; a cross-feature call must be guarded by a feature
check or dispatched through a dispatch table, and an unguarded link is
rejected with V732.

The legalizer's choice among semantically equivalent target sequences is
deterministic. When two sequences are legal and have equal cost, the tie is
broken by the stable pattern identity. The legalizer records the chosen
sequence, the features it requires, the variant it belongs to, the checks it
emitted, the checks it discharged, and the proof rule in the stage's proof
record.

## 5. Stage 2: calling-convention lowering

**Input.** Legalized LIR, the target descriptor, the calling conventions of
every function and import, the target ABI, and the binding contracts.

**Output.** Call-lowered LIR. Every function has a physical signature and a
physical result convention. Every call has explicit argument and result
locations. Every aggregate argument has a caller-owned temporary. Every
aggregate result or result list with more than two results has a hidden result
buffer pointer. Every external boundary has the physical signature of its
convention. The `state` and `cert` lanes are erased. The entry stub and the
Wasm `_start` wrapper are present when required.

**Preconditions.** Legalization succeeded. Every type is representable in its
convention. Every import and export uses an external convention. The entry
signature follows the entry protocol. The target features required by the
conventions are declared. The memory profile allows the effects of every
boundary function.

**Postconditions.** Every function has a physical signature that matches
[`19-abi.md`](19-abi.md). Every scalar
value is assigned to its class's lane or stack slot. Every aggregate is passed
by pointer in the internal convention and by the platform classification in an
external convention. The hidden result pointer is in the position fixed by
the convention. No `state` or `cert` value occupies a physical location.
Every vector, mask, wide value, view, collection, handler, cont<A,B>,
thread<R,T>, channel<T>, GC reference, and exception reference is assigned to
its class's lane, stack slot, temporary, or hidden result buffer. Every call's
argument and result locations are explicit. Every dynamic call has its PLT,
stub, IAT, or module import and its dynamic symbol version. Every exception
call and landing pad has its unwind metadata reference. Every GC safepoint has
its stack-map entry. Every feature variant has its dispatch entry. The entry
protocol, the Wasm `_start` wrapper, the Mach-O `_main` wrapper, the PE entry
stub, the board startup, and the component WIT entry are present when
required. The ABI is preserved through every later stage.

**Failure policy.** A signature that is not representable is rejected with
V705. An import or export that uses `coda` is rejected with V705. A convention
not supported by the target is rejected with V704. A missing feature is
rejected with V711. A target operation needed by the convention is rejected
with V706. The stage does not silently add an allocation, a closure, a
pointer metadata, a proof, or a dictionary to a signature.

The details of the physical assignment are the rules of
`abi-and-calling-convention.md` sections 4 and 5. The lowering records the
following decisions in the proof record: the convention, the physical
parameter and result lists, the hidden result pointer position, the aggregate
temporaries, the stack argument area size, the callee-saved contract, the
stack alignment, the vector and wide-value classification, the view and
collection classification, the GC root and stack-map layout, the exception
landing-pad and unwind-table layout, the dynamic symbol table and relocation
model, the feature variant and dispatch table, the internal ABI version, the
ABI extension flags, the binding record digests, and the status, owned-span,
callback, GC, unwind, and dynamic binding patterns.
The status, owned-span, and callback patterns are checked by the binding layer;
the core verifier checks the physical ABI signature.
