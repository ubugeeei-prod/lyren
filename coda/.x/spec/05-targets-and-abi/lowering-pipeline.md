# Lowering pipeline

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
[pass-interface.md](../04-verification/pass-interface.md) and
[translation-validation.md](../04-verification/translation-validation.md).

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
[target-descriptor.md](target-descriptor.md). The memory profile is one of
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
  (T1) and, for signed operations, the `INT_MIN / -1` check (T2). `shl`,
  `lshr`, and `ashr` emit the shift-range check (T3). `rotl` and `rotr` use
  the count modulo the width and do not trap. `ctlz`, `cttz`, `ctpop`,
  `bitreverse`, and `bswap` use a target instruction when the target has one
  and a target-independent sequence otherwise; `bswap` is legal only for
  widths 8, 16, 32, 64, and 128. The `with_overflow` forms return the wrapping
  value and the overflow flag in two lanes; they do not trap.
- **Floating point.** `f16`, `f32`, and `f64` use IEEE 754 round-to-nearest-even.
  NaNs are not canonicalized; the bit pattern of a NaN operand is preserved
  where the target instruction preserves it, and the target sequence must not
  convert a signaling NaN to a quiet NaN except where the IEEE operation
  itself requires it. `fadd`, `fsub`, `fmul`, `fdiv`, `fneg`, `fabs`,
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
  emits the target trap with the same code; `unreachable` emits T0. `diverge`
  emits a nonreturning target loop; it must not be lowered to a return or to a
  trap. `tailcall` and `tailcall_indirect` are lowered to a true tail call on
  native targets; Wasm32 rejects them with V706. A tail call whose callee
  stack argument layout differs from the caller's is rejected with V706.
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
- **Vector, mask, and wide values.** A vector value is legalized to its
  declared vector lanes and element type. A 128-bit vector uses one vector
  lane; a 256-bit vector uses two vector lanes; a 512-bit vector uses four
  vector lanes. A vector operation that requires a target feature that the
  descriptor does not declare is rejected with V711, or is legalized to the
  documented exact software sequence when the operation permits software
  lowering. A mask value is legalized to its integer representation when the
  mask width is at most 64 bits, or to an aggregate temporary when it is
  wider. An arbitrary-width integer `int<N>`/`uint<N>` is legalized to its
  integer lanes for widths up to 128 bits and to an aggregate temporary for
  wider widths. Arithmetic on a wide integer uses the exact wrapping,
  division, remainder, shift, comparison, and conversion rules of the type
  system; division and remainder emit the divisor-zero and signed-overflow
  checks T1 and T2. `f128` is legalized to two 64-bit float lanes on x86-64,
  AArch64, and Wasm and to a 16-byte aggregate temporary on the board; its
  arithmetic and conversions use exact software sequences. `fin<N>` is
  legalized to the representation of its underlying width and emits the
  range check T38 when the value can be outside the declared range.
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
chain from the entry of the operation to the operation itself. The state token
is threaded through the chain; a trap block consumes the state token and
terminates. The successful path carries the state token to the operation. The
guard chain must not mutate memory, must not allocate, must not call an
effectful function, and must not change the observable event order. A store
checks every condition before writing any byte. A `copy` with `overlap false`
checks overlap before copying. An atomic operation checks alignment and
ordering before the atomic instruction. A failed check traps with its code
before any mutation.

The origin, bounds, permission, and initialization checks use the target
profile's checked-memory representation. The lowering pipeline fixes the
check order, the trap code, and the pre-mutation obligation; the concrete
sequence is emitted by `backend-elf64.md` or `backend-wasm.md`. A backend may
not reorder the checks, merge two checks into a different trap code, or drop a
check without a proof record. A check that the target cannot implement is
rejected with V706.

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
[abi-and-calling-convention.md](abi-and-calling-convention.md). Every scalar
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

## 6. Stage 3: instruction selection

**Input.** Call-lowered LIR, the target descriptor, the target feature set,
the pattern table, the cost model, and the optimization profile.

**Output.** Machine IR. Machine IR contains target instructions, virtual
registers, explicit definitions and uses, flag definitions and uses, memory
operands, basic block labels, call and return instructions, and fixups. Each
machine instruction carries the LIR source position, the wire offset, the
required feature set, and the trap code if it can trap.

**Preconditions.** Calling-convention lowering succeeded. Every LIR operation
has at least one legal target pattern. The target's trap and ordering rules
are known. The register constraints of the ABI are known. The pattern table
is complete for the closed v1 instruction set.

**Postconditions.** Each selected target sequence simulates the source
transition, or a finite sequence with a decreasing stutter measure. Traps are
preserved with the same code and the same position in the observable event
order. Effects, state use, memory ordering, volatile and device events, and
divergence are preserved. No memory access is added beyond the source access
and the internal stack or spill access. The ABI and register constraints are
satisfied. Every virtual register is defined once. Every flag use is dominated
by its definition. Every selected instruction's required features are declared.
Unsupported target semantics are rejected with V706.

**Failure policy.** Instruction selection is a required stage. A candidate
pattern that fails validation is rejected and the next candidate is tried; if
no candidate validates, the stage fails and publication is blocked. A
recognized target feature that is not implemented and is required by a
selected pattern is rejected with V706. A module that uses a feature not
declared is rejected with V711. A budget exhaustion blocks publication.

### 6.1 Simulation relation

The simulation relation `R-value-equivalence-v1` relates a source LIR state
and a machine state. At every source instruction boundary, each live source
SSA value is represented by a virtual register, a memory temporary, or a
spill slot in the machine state. The relation maps the machine's memory to the
source's origins up to a lifetime-preserving injection; the machine's stack and
spill slots are internal and are not part of the source's observable memory.
Flags are auxiliary state: they are not source values, and a machine sequence
must define or kill every flag it uses before a use.

A selected sequence may take more than one machine step for one source
transition. The stutter measure is the number of remaining machine
instructions in the selected sequence. Each machine step decreases the
measure, and the sequence ends at the next source boundary. A sequence may not
stutter indefinitely. A sequence that cannot be decomposed into a finite
decreasing measure is rejected.

The simulation obligations are:

1. **Values.** Every source result is represented by the machine result at the
   next source boundary. Every source operand is read from the machine state
   that represents it. Narrow values are narrowed or extended according to the
   source type.
2. **Traps.** If the source transition can trap with code C, the machine
   sequence traps with C at the corresponding position in the observable event
   order. If the source transition cannot trap, the machine sequence does not
   trap, except for the resource traps T19 and T20 admitted by the resource
   contract.
3. **Effects.** Every source effect occurs in the same order. A volatile or
   MMIO access is not merged, reordered, or removed. A fence or atomic
   ordering is preserved. A trace, dynamic call, GC barrier, GC safepoint,
   exception throw, catch, or cleanup, and external event is preserved.
4. **Memory.** The source access and the machine access cover the same bytes
   with the same alignment and the same permission. The machine does not add a
   memory access beyond the source access and the internal stack or spill
   access. The internal stack or spill access is not observable by the source
   program.
5. **Divergence.** A source execution that diverges has a machine execution
   that diverges. A source execution that terminates does not become divergent
   unless the machine exhausts a resource contract.
6. **Features.** Every machine instruction's required feature set is a subset
   of the target feature set. A feature variant body uses only features in its
   variant feature set, and a feature check does not license a feature outside
   the checked variant.
7. **ABI.** The machine sequence satisfies the register constraints, the stack
   alignment, the callee-saved contract, and the argument and result locations
   of the calling convention, including vector, wide, view, collection, GC,
   exception, dynamic, and dispatch values.

### 6.2 Selection patterns

The pattern table is a deterministic list. Each entry has a pattern identity,
the source opcode and operand types, the target sequence, the required target
features, the side conditions, the trap map, the stutter measure, the proof
rule, and the checker revision. The following entries show the pattern form
and the obligations for the instruction groups that define traps, features,
and ordering.

| Source operation | x86-64 pattern | AArch64 pattern | Wasm32 pattern | Requirements and traps |
| --- | --- | --- | --- | --- |
| `add`, `sub`, `mul` (wrapping) | `add`, `sub`, `imul` | `add`, `sub`, `mul` | `i32` or `i64` add, sub, mul | No trap. |
| `udiv`, `urem` | `xor` + `div` with zero check | compare + `udiv` with zero check | `i32.div_u`, `i32.rem_u` with zero check | T1. |
| `sdiv`, `srem` | checks + `idiv` | checks + `sdiv` | checks + `i32.div_s`, `i32.rem_s` | T1, T2. |
| `shl`, `lshr`, `ashr` | shift + range check | shift + range check | shift + range check | T3. |
| `icmp` | `cmp` + `setcc` | `cmp` + `cset` | `i32.eq`, `i32.lt_s`, `i32.lt_u` | No trap. |
| `fcmp` | `ucomis` + `setcc` | `fcmp` + `cset` | `f32` or `f64` comparison | No trap; NaN predicates. |
| `select` scalar | `cmov` | `csel` | `select` | No trap. |
| `select` aggregate | branch + copy | branch + copy | branch + copy | No inactive load. |
| `load` checked | guards + `mov` | guards + `ldr` | guards + `i32.load` or `i64.load` | T4, T5, T6, T7, T8, T9, T13, T16. |
| `store` checked | guards + `mov` | guards + `str` | guards + `i32.store` or `i64.store` | T4, T5, T6, T8, T9, T13, T16. |
| `copy` | guards + `rep movs` or loop | guards + loop | guards + `memory.copy` or loop | T4, T5, T6, T7, T8, T9, T21. |
| `fill` | guards + `rep stos` or loop | guards + loop | guards + `memory.fill` or loop | T4, T5, T6, T8, T9. |
| `atomic_load`, `atomic_store` | `mov` with ordering | `ldar`, `stlr`, or `ldxr`/`stxr` | `i32.atomic.load`, `i32.atomic.store` | T4, T5, T6, T8, T9, T14; `threads` on Wasm. |
| `atomic_rmw` | `lock` operation or `lock cmpxchg` loop | LSE or load-linked/store-conditional | `i32.atomic.rmw` | T4, T5, T6, T8, T9, T14; `cx16` for `i128` on x86-64; `threads` on Wasm. |
| `cmpxchg` | `lock cmpxchg` | `cas` or loop | `i32.atomic.rmw.cmpxchg` | T4, T5, T6, T8, T9, T14. |
| `fence` | `mfence` or `lfence`/`sfence` | `dmb` | `atomic.fence` | No trap. |
| `fadd`, `fsub`, `fmul`, `fdiv` | `addss`/`addsd`, and the matching operations | `fadd`, `fsub`, `fmul`, `fdiv` | `f32` or `f64` operations | Baseline features. |
| `fma` | `vfmadd` or private helper | `fmadd` | exact software sequence | `fma` and `avx` enable the hardware sequence on x86-64; AArch64 baseline; Wasm32 exact software. |
| `f16` arithmetic | software sequence | `fadd`/`fmul` and the matching half-precision operations | software sequence | `fp16` on AArch64; software on x86-64 and Wasm32. |
| `frem` | exact helper | exact helper | exact helper | No libc. |
| `fptoui`, `fptosi` | convert + range check | convert + range check | software + range check | T13. |
| `ptr_add`, `ptr_sub` | `lea` or `add` | `add` | `i32.add` | T2, T4. |
| `enum_payload` | tag compare + branch | tag compare + branch | tag compare + branch | T12. |
| `br` | `jcc`, `jmp` | `b.cond`, `b` | `br_if`, `br` | No trap. |
| `switch` | jump table or branch tree | jump table or branch tree | `br_table` | No trap. |
| `call` | `call` | `bl` | `call` | Callee effects and traps. |
| `call_indirect` | `call` after null check | `blr` after null check | `call_indirect` with table type check | T8, T13. |
| `tailcall` | restore frame + `jmp` | restore frame + `b` | `return_call` with `tail-call`, else V706 | No stack growth. |
| `trap` | target trap sequence | target trap sequence | `unreachable` | Same code. |
| `diverge` | nonreturning loop | nonreturning loop | `loop` with `br` to itself | No return. |
| vector lane operations | SSE/AVX/AVX-512 sequence | NEON/SVE sequence | `v128` sequence with `simd128` | Feature per pattern; exact lane semantics. |
| vector load/store, unaligned | vector move or split lanes | NEON/SVE load or store | `v128.load`/`store` or split | T4, T5, T6, T8, T9; alignment mode recorded. |
| vector reduction, shuffle | horizontal sequence | NEON/SVE sequence | `v128` sequence | Feature per pattern; deterministic. |
| wide integer arithmetic | lane sequence | lane sequence | `i64` lane sequence | Exact modulo semantics; T1, T2, T3. |
| `f128` arithmetic | software sequence | software sequence | software sequence | Exact binary128 rounding. |
| `fin` range check | compare and branch | compare and branch | compare and branch | T38 on out-of-range. |
| `slice`/`span` access | pointer and length guards | pointer and length guards | offset and length guards | T4, T5, T6, T8, T9; T21 for overlap. |
| GC store, root, barrier | barrier sequence | barrier sequence | barrier sequence | T30 on missing barrier; GC effect. |
| GC safepoint | call or inline check | call or inline check | call or inline check | Stack map; T30 on root violation. |
| `throw`, `catch`, `landingpad` | unwind call and landing pad | unwind call and landing pad | Wasm tag and `try_table` | T29 on `nounwind` violation. |
| dynamic call | PLT/GOT sequence | PLT/GOT sequence | module import | T32 on unresolved dynamic symbol; Mach-O uses stub/lazy pointer and PE uses IAT. |
| feature check and dispatch | mask test and table branch | mask test and table branch | mask test and table branch | T33 on no matching variant. |

The pattern table may select a shorter sequence when the target features
allow it. The selection is deterministic and uses the cost model of section
13. A pattern that introduces a trap where the source has none is rejected
unless the trap is T19 or T20 admitted by the resource contract. A pattern
that removes a source trap is rejected unless the trap is proven unreachable
by the verifier. A pattern that changes the order of volatile, MMIO, atomic,
trace, or external events is rejected.

### 6.3 Traps and flags

Every trap code T0 through T38 is represented in the target. A target trap is
materialized as a trap block that records the code and terminates the
execution. The trap block is shared per function and code when it is
semantically identical; sharing must not change the observable order. A trap
occurs before any mutation caused by the trapping instruction. A store that
checks bounds, alignment, permission, and encodability traps before the first
byte is written. A `copy` with `overlap false` traps before the first byte is
copied. A conversion traps before the result is used.

Flags are target state, not source values. A machine instruction that defines
flags records a flag definition; a machine instruction that uses flags records
a flag use. The register allocator treats flags as a register class with fixed
definitions. A flag value that is live across a call is not preserved unless
the target ABI preserves it; the selector must not create such a live range.
The selector must not assume that a flag survives an instruction that clobbers
it.

## 7. Stage 4: register allocation

**Input.** Machine IR, the target register file and register classes, the ABI
constraints, the target feature set, the liveness facts, the resource
contracts, and the budgets.

**Output.** Allocated machine IR and a register-allocation witness. The
allocated machine IR replaces every virtual register with a physical register
or a spill slot. The witness maps every live SSA value at every boundary to a
register or an initialized spill. The witness is evidence; it is stored in
artifact section kind 3 and is not part of the executable.

**Preconditions.** Instruction selection succeeded. The machine IR is
SSA-shaped with explicit definitions and uses. The liveness facts are computed
from the CFG, the block parameters, the call clobbers, and the trap edges. The
target register file, register classes, and fixed constraints are known. The
stack alignment and callee-saved sets are known. The resource contract is
known.

**Postconditions.** Every live SSA value at every boundary is mapped to a
register or an initialized spill. No two interfering values share a register.
Every definition dominates its uses. A value live across a call is in a
callee-saved register or is spilled before the call and reloaded after it. A
value in a caller-saved register is not live across a call. The fixed
argument, result, stack-pointer, frame-pointer, and link registers are
respected. The stack alignment is preserved. The callee-saved contract is
preserved. The frame size is within the resource contract. Spill and reload
traffic preserves the value and does not change observable memory. State and
certificate values are not spilled as ordinary data; they are erased before
this stage, and any remaining state or certificate value is a compiler error.
The trap behavior is preserved. The witness covers every boundary.

**Failure policy.** Register allocation is a required stage. A witness that
fails validation blocks publication. A budget exhaustion (`max_iterations 32`,
`max_registers_per_class 256`, `max_spill_slots 65536`) blocks publication. A
value that cannot be assigned because every register is clobbered and no
spill slot is available is a failure, not a silent drop.

### 7.1 Register classes and fixed constraints

The v1 register classes are:

- **Integer class**: general-purpose registers and the function-reference
  register on Wasm as a table index. The stack pointer and the frame pointer
  are reserved and are not allocatable.
- **Float class**: floating-point registers. On Wasm the float class is the
  `f32` and `f64` local types.
- **Vector class**: vector registers on x86-64, AArch64, and the board with
  `vfp`; `v128` locals on Wasm. A vector value wider than one vector register
  occupies consecutive vector registers or a vector temporary. A mask value
  uses the integer class when its width is at most 64 bits and the aggregate
  class otherwise.
- **Flag class**: condition flags. Flags are not allocatable; they have fixed
  definitions and uses.
- **Local class**: Wasm locals. Wasm has no physical register file; the
  allocator assigns virtual values to locals and spills to the linear-memory
  stack.

Fixed constraints include the argument registers, the result registers, the
hidden result pointer register, the stack pointer, the frame pointer, the link
register, the `X8` indirect result register of `aapcs64`, and the `RCX` shadow
space and hidden result pointer of `win64`. AArch64 reserves `X16` and `X17`
as scratch registers for veneers and helper sequences, `X18` as the platform
register, and `X30` while it holds the link register; none of these is
allocatable for a live value. x86-64 reserves `RSP` and the frame pointer
`RBP`; `R10` and `R11` are available between calls but are argument lanes at
a call boundary. A value that must be in a fixed register is precolored. A
move from a fixed register to another register is inserted at the boundary
and is checked for parallel-move cycles.

The allocator also records every live GC reference in the stack map of the
function. A GC reference that is live across a safepoint is assigned a
location that the stack map can describe: a register, a stack slot, a spill
slot, or a hidden result buffer. A GC reference is never allocated to a
register that the target does not preserve across a call unless the stack map
records the spill. An exception reference and a cont<A,B> handle are
allocated like ordinary pointer values, but they are not spilled across a
`nounwind` boundary. A feature variant's body is allocated independently; the
dispatch table itself is read-only data and is not allocated to registers.

The callee-saved set is the target set of
`abi-and-calling-convention.md` section 4.3. The allocator may use a
callee-saved register for a value that is live across a call; the frame stage
saves and restores the register. The allocator may use a caller-saved register
for a value that is not live across a call. A value that is live across a call
and is not in a callee-saved register is spilled before the call and reloaded
after it.

### 7.2 Live ranges and boundaries

A boundary is a point at which the witness records the location of every live
value. The boundaries are: the entry of a block, the exit of a block, each
instruction before and after it, each call site before and after the call,
each trap site before the trap, and each parallel edge move before and after
the move. A value is live at a boundary if it has a definition that dominates
the boundary and a use reachable from the boundary without an intervening
redefinition.

The witness records for each boundary the set of live values and their
locations. A value that is dead at a boundary is not recorded. A value that is
defined by the instruction at a boundary is recorded after the instruction. A
value that is used by the instruction is recorded before the instruction. A
block parameter is recorded at the block entry and at each predecessor's edge
move. The parallel edge move is simultaneous: all edge operands are read
before any successor parameter is written. The allocator checks that the
simultaneous move does not lose a value and does not clobber a register before
its last use. A move cycle is resolved with a scratch register or a spill slot
of the appropriate class; the resolution is recorded in the witness.

### 7.3 Register-allocation witness

The witness is a deterministic record. It contains:

| Field | Meaning |
| --- | --- |
| `function` | Function identity and signature. |
| `target` | Target identity digest and register file. |
| `mir_digest` | Digest of the machine IR before allocation. |
| `boundaries` | Ordered list of boundaries with the live values at each boundary. |
| `assignments` | For each live value at each boundary, a register or a spill slot. |
| `spill_slots` | Spill slot identifier, size, alignment, and frame offset. |
| `fixed_constraints` | Precolored values and the fixed register or slot. |
| `call_clobbers` | Caller-saved registers clobbered by each call. |
| `callee_saved` | Callee-saved registers used by the function and saved by the frame. |
| `stack_alignment` | Required alignment and the alignment at each call site. |
| `iterations` | Number of allocation iterations used. |
| `budget_used` | Budget fields consumed. |
| `checker_revision` | Verifier and validator revision. |

The witness satisfies the obligations O-REG-1 through O-REG-7 of
`translation-validation.md`:

1. **O-REG-1**: every live value at every boundary maps to a register or an
   initialized spill.
2. **O-REG-2**: simultaneous moves are checked; no value is lost and no
   register is clobbered before its last use.
3. **O-REG-3**: stack alignment and callee-save rules hold.
4. **O-REG-4**: the frame size is within the resource bound.
5. **O-REG-5**: spill and reload traffic preserves the value and does not
   change observable memory.
6. **O-REG-6**: state and certificate values are preserved as values and are
   not spilled as ordinary data unless the target explicitly permits it. In
   v1 they are erased before allocation.
7. **O-REG-7**: the trap behavior is preserved.

The witness is independently validated. The validator recomputes the liveness
facts from the machine IR, checks every assignment, checks every interference
edge, checks every call clobber, checks every callee-saved save and restore,
and checks every spill and reload. A witness that relies on an optimizer
assertion, a sample, or an untrusted hint is rejected.

### 7.4 Spill and reload

A spill slot is allocated for a value that cannot stay in a register. The slot
size is the maximum of 8 bytes and the value's representation size; the
alignment is the maximum of 8 bytes and the value's alignment. `i128` uses 16
bytes and 16-byte alignment. `f16`, `f32`, `f64`, `i1`, `i8`, `i16`, `i32`,
and pointers use an 8-byte slot. An aggregate value is represented by its
memory temporary pointer; a spilled aggregate spills the pointer in an 8-byte
slot, not the aggregate bytes. A spill slot is in the function's stack frame
and is not observable by the source program.

A vector spill uses the vector's full size and alignment, capped by the
target's maximum alignment; a 128-bit vector uses 16 bytes, a 256-bit vector
uses 32 bytes, and a 512-bit vector uses 64 bytes. A wide integer up to 128
bits uses two 8-byte slots; a wider wide integer is represented by its
temporary pointer and spills the pointer. An `f128` uses 16 bytes and 16-byte
alignment on x86-64, AArch64, and Wasm and a 16-byte temporary pointer on the
board. A view class value spills its words in consecutive slots. A GC
reference spill is recorded in the stack map; the spill slot is a GC root
while the reference is live. An exception reference or cont<A,B> handle
spills like a pointer and is recorded in the stack map or the exception
metadata as required.

A spill is emitted after the value's definition and before the first point at
which the register is needed for another value. A reload is emitted before a
use that is not covered by the current register assignment. The spill and
reload instructions must not trap, must not change the value, must not change
the memory ordering, and must not access memory outside the stack frame. A
spill of a pointer preserves the pointer's origin in the translation-validation
record; the runtime bits are stored and loaded, and the verifier's origin
metadata is not written to memory. A spill of a NaN preserves the bit pattern.
A spill of an `i1` preserves 0 or 1. A spill slot is initialized before its
first read; an uninitialized spill is a compiler error.

The allocator minimizes spill traffic with the cost model. A value that is
live across a call prefers a callee-saved register. A value that is used once
after a call may be spilled and reloaded rather than moved to a callee-saved
register when the cost model says the spill is cheaper. The cost model uses
`copy_bytes`, `code_bytes`, `estimated_cycles`, and `work_units`; it does not
use elapsed compilation time. The spill decision is recorded in the witness
and is deterministic.

## 8. Stage 5: stack-frame construction

**Input.** Allocated machine IR, the frame constraints, the stack alignment,
the callee-saved set, the outgoing argument area requirements, the resource
contract, and the target profile.

**Output.** Framed machine IR and a frame layout record. The framed machine IR
contains the prologue, the epilogue, the stack slots, the callee-saved saves
and restores, the outgoing argument area, the stack probes when required, and
the stack limit check. The frame layout record gives every slot's offset,
size, alignment, and purpose.

**Preconditions.** Register allocation succeeded. Every spill slot is known.
The maximum outgoing argument area is known from the call sites. The maximum
stack argument size is known from the calling convention. The target's stack
growth direction, frame pointer rule, and stack limit rule are known. The
resource contract is known.

**Postconditions.** The frame is 16-byte aligned on the 64-bit and Wasm
targets and 8-byte aligned on the board. Every slot is within the frame and
does not overlap another slot. The callee-saved registers used by
the function are saved and restored before every return, including the
tail-call return and the trap path. The stack pointer is restored on every
return path. The outgoing argument area is large enough for every call site
and is 16-byte aligned. The hidden result buffer, aggregate temporaries,
spill slots, local stack allocations, and dynamic stack allocation area are
present. The frame size is within `max_stack_bytes`. The prologue and epilogue
preserve the ABI. A stack overflow traps with T19. The frame layout record is
complete and deterministic. On the board the frame is 8-byte aligned and the
startup stack is the board stack top. Every GC safepoint has a stack map that
describes every live GC reference in the frame. Every exception-capable
function has the frame description and landing-pad metadata required by the
target's unwind model. Every feature variant has its own frame and dispatch
entry. Every dynamic call has its relocation fixup.

**Failure policy.** A frame that exceeds `max_stack_bytes` is rejected with
V815 or a resource-contract failure. A required resource contract that is not
met blocks publication. A dynamic stack allocation that cannot be checked
against the stack limit is rejected with V706. A stack probe that the target
requires and that the backend cannot emit is rejected with V706.

### 8.1 Frame layout

The frame layout is built in the following order. Offsets are relative to the
frame pointer on x86-64 and AArch64, and relative to the stack pointer on
Wasm32. The target's stack grows down on the native targets and down in the
Wasm linear memory.

1. **Incoming stack arguments.** The caller's stack argument area is at
   positive offsets from the frame pointer. The callee reads it but does not
   free it.
2. **Return address.** On x86-64 the return address is at the top of the
   incoming frame. On AArch64 the link register is saved in a slot when the
   function calls another function.
3. **Saved frame pointer.** The previous frame pointer is saved in the
   prologue when a frame pointer is used. v1 uses a frame pointer on the
   native targets and a global frame pointer on Wasm32.
4. **Saved callee-saved registers.** Each callee-saved register used by the
   function has one slot, aligned to the register size.
5. **Local slots.** Local slots hold aggregate temporaries, enum temporaries,
   array temporaries, and `alloc` with kind `stack` whose size is statically
   known. Each slot is aligned to the type's alignment. A zero-sized local
   occupies no slot.
6. **Dynamic stack allocation area.** An `alloc` with kind `stack` whose size
   is dynamic reserves a runtime-sized area below the fixed frame. The size is
   rounded up to 16 bytes. The stack pointer is adjusted by the rounded size
   and checked against the stack limit; a violation traps with T19.
7. **Spill slots.** Each spill slot has the size and alignment of section
   7.4. The slots are ordered by allocation order for determinism.
8. **Outgoing argument area.** The area is the maximum over all call sites of
   the stack argument size, the hidden result pointer if it is passed on the
   stack, the shadow space on `win64`, and the alignment padding. The area is
   16-byte aligned.
9. **Alignment padding.** The total frame size is rounded up to 16 bytes.

The frame pointer is at the top of the frame. On x86-64 the prologue saves the
previous frame pointer, sets the new frame pointer, subtracts the frame size
from the stack pointer, and saves the callee-saved registers. On AArch64 the
prologue saves the frame pointer and the link register, subtracts the frame
size, and saves the callee-saved registers. On Wasm32 the prologue saves the
current stack pointer in the frame, adjusts the global stack pointer, and
stores the saved pointer. The epilogue reverses the prologue and restores the
stack pointer. A function with multiple returns uses one epilogue or a
per-return epilogue with the same restore sequence; the choice is
deterministic.

A frame larger than 4,096 bytes emits a stack probe sequence that touches each
page in order before any access to the frame. A target that provides a stack
limit check uses the check; a hosted target uses the probe and the limit
check. A freestanding target uses the board stack bounds. A probe must not
change the observable event order and must not trap with a code other than
T19.

### 8.2 Resource contract and stack bytes

The frame layout record reports the static frame size, the dynamic stack
allocation high-water mark, the outgoing argument area, the spill slots, and
the stack alignment. The `max_stack_bytes` resource contract is checked
against the high-water mark after register allocation and after frame
construction. A static frame that exceeds the bound is rejected. A dynamic
allocation whose high-water mark cannot be bounded statically requires a
runtime stack check; if the check is not emitted, the resource contract is
not met and publication is blocked. The resource checker does not use elapsed
time or a sample; it uses the frame record and the allocation record.

The prologue checks the stack limit when the function has a dynamic stack
allocation, an unbounded call graph, or a resource contract with
`max_stack_bytes`. The check compares the new stack pointer with the target's
stack limit and traps with T19 before the frame is written. A frame larger
than 4,096 bytes emits a stack probe that touches each page before the frame
is used.

## 9. Stage 6: call-sequence materialization

**Input.** Framed machine IR, the target ABI, the calling conventions, the
callee-saved contract, the stack alignment, and the call sites.

**Output.** Machine code with call sequences and fixups. The output contains
argument moves, hidden result pointer setup, aggregate temporary setup, stack
argument copies, callee-saved save and restore, parallel moves, indirect-call
checks, tail-call jumps, callback pair setup, status output pointer setup,
owned-span release setup, and entry stubs. The output records, for each call
site, whether a tail-call terminator was emitted as a tail call or lowered to
a normal call.

**Preconditions.** The frame is built. The ABI assignment is known. The call
sites are known. The callee-saved contract is known. The stack alignment is
known. The target supports the required call, indirect-call, and tail-call
operations.

**Postconditions.** Every call passes its arguments in the physical locations
of its convention. Every result is received in its physical location. The
hidden result pointer is passed in the correct position. The stack is
16-byte aligned at every call. The callee-saved registers are preserved. The
argument moves do not clobber a live value. A parallel move cycle is resolved
without losing a value. An indirect call checks the function reference for
null and, on Wasm, for the table type. A tail call restores the frame and
jumps; it does not grow the stack. An eligible tail call is emitted as a true
tail call; a tail call with aggregate temporaries, a hidden result buffer in
the caller's frame, or pending cleanup is not tail-position eligible and is
lowered to a normal call followed by a return with the same result list. The
lowering records the choice. A callback is passed as a function reference and
a context pointer, with the context first. A status function receives the
output pointer as its final parameter. An owned span passes the pointer,
length, context, and release function; a pending owned-span release is not
left in a tail position. The entry stub calls `coda_entry` and exits with the
returned status. The state token is compile-time and is not passed to the
stub. A dynamic call uses the target's PLT, stub, IAT, or module import and
records the dynamic symbol version. An exception call records the landing pad
and unwind metadata; a `nounwind` boundary is checked. A GC safepoint records
the stack map and emits the collector check. A feature dispatch call selects
the matching variant and records the feature check. The Mach-O `_main`
wrapper, the PE entry stub, the board startup, and the component WIT entry
are emitted when required.

**Failure policy.** A call sequence that cannot satisfy the ABI, the stack
alignment, or the parallel-move constraints is rejected with V706. A tail call
that is ineligible under `abi-and-calling-convention.md` section 4.6 is
lowered to a normal call, not rejected. A target that has no tail-call
instruction at all rejects the terminator with V706. An indirect call on a
target without the required table or signature check is rejected with V706. A
required fixup that cannot be represented is deferred to stage 7 and rejected
there if it cannot be resolved. A dynamic symbol that cannot be resolved is a
load-time error or V733. An exception crossing a `nounwind` boundary is
rejected with V729. A GC reference that is live across a call without a stack
map entry is rejected with V728. A feature variant with no matching dispatch
entry traps with T33, and an unguarded cross-feature link is rejected with
V732.

### 9.1 Parallel moves and clobbers

Argument assignment is a parallel move: all sources are read before any
destination is written. The lowering checks the move graph for cycles. A cycle
is resolved with a scratch register of the correct class or with a spill slot.
The scratch register must not be an argument or result register that is live.
The resolution is recorded in the call sequence record. A move from a
callee-saved register to a caller-saved argument register does not clobber the
callee-saved register. A move that writes a caller-saved register that is live
across the call is a compiler error; the allocator should have spilled or
moved that value. The call sequence must not rely on a flag value that the
call clobbers.

### 9.2 Calls, tail calls, and indirect calls

A direct call uses the target's call instruction. The callee is identified by
its symbol or its module-local function identity. A direct call to an import
uses the import's symbol and convention. A call to a function with state
effects has no physical state argument or result; the state token is erased.
A call to a function with an aggregate result uses the hidden result pointer
of the convention. A call to a function with a status result receives the
status in the result register and the output pointer in the final parameter.

An indirect call uses the function reference's convention and signature. The
null check traps with T8 before the call. On Wasm, the table type check traps
with T13. The call sequence must not fabricate a function reference from an
integer or a data pointer. A tail call restores the caller's frame, moves the
arguments, and jumps to the callee. The tail call's argument moves must not
overwrite the caller's frame while the callee still needs it. The tail call
does not return to the caller; it returns to the caller's caller. A tail call
to an import uses the import's symbol and convention. A tail call on Wasm32 is
emitted as `return_call` when the `tail-call` feature is declared and is
rejected with V706 when the feature is absent. A tail call on the board uses
the AAPCS32 branch and frame rules. A tail call that carries an aggregate
temporary, a hidden result buffer in the caller's frame, a vector or view
temporary, a pending owned-span, `vec`, handler, cont<A,B>, GC-root, or
other cleanup is not emitted as a tail call: the sequence is a normal call
followed by a return, and the call sequence record marks it lowered.
Ownership of an owned span or `vec` transfers only on the successful `return`
edge, not on a `tailcall` terminator.

### 9.3 Entry stubs and boundary wrappers

The entry stub for a native target calls `coda_entry` with the physical
signature of section 9 of `target-descriptor.md` and exits with the returned
status. The state token is compile-time and is not passed to the stub. The
entry stub does not call libc, does not run constructors, and does not
initialize a runtime. The Wasm `core32` profile exports `coda_entry` directly. The
`wasi_preview1` profile emits a `_start` wrapper that calls `coda_entry` and
returns from `_start`; a nonzero status is passed to `proc_exit` when the
module imports it, and otherwise the wrapper traps. The component profile is
emitted by the v1 backend with a WIT entry and canonical lift/lower wrappers.
The Mach-O executable emits a `_main` wrapper that calls `_coda_entry` and
returns its status. The PE image emits an entry stub that calls `coda_entry`
and `ExitProcess`. The board image places the Coda reset handler named by
`board.startup` at the reset vector; its generated prologue sets `SP`, copies
the data image, and zeroes BSS, its body runs the Coda handler, and its
generated epilogue calls `coda_entry` and halts with the status. A boundary
wrapper for a status function, an
owned span, a callback, or a slice is a binding-level artifact; the core
lowering emits the physical signature and the binding layer generates the
matching declaration and layout assertions from the binding record of
`abi-and-calling-convention.md` section 8.4. The generated declaration
preserves writeability: a read-only slice or span becomes a const-qualified
pointer and a writeable view becomes a non-const pointer.

## 10. Stage 7: relocation and symbol resolution

**Input.** Machine code with fixups, the symbol table, the section layout, the
object format, the target descriptor, the relocation model, and the code
model.

**Output.** A resolved object or image. The output contains the final section
offsets, the symbol table, the relocation records for a relocatable object,
the resolved relocations for an executable image, and the entry point.

**Preconditions.** The machine code is generated. Every symbol is defined,
imported, or declared as a dynamic import. The object format is supported. The
relocation model is one of the models allowed for the target. The code model
is `small`. The target's relocation rules, dynamic symbol rules, TLS rules,
unwind tables, GC metadata, and debug sections are known.

**Postconditions.** Every fixup is resolved or recorded as a relocation. Every
relocation is one of the target's v1 relocation types. Every relocation is
within its range and alignment. Every symbol has a final value. A static
model emits no dynamic relocation, dynamic loader, PLT, GOT, or interpreter.
A `pic`, `pie`, or `dynamic` model emits the target's dynamic symbol table,
relocation sections, PLT, GOT, stub, IAT, or module import as required, and
records the dynamic symbol versions. A dynamic symbol has a final binding
kind and version. The entry point is the entry stub, the platform wrapper,
the board startup, or the component WIT entry. The object passes the target's
reader checks. The relocation record is deterministic and sorted.

**Failure policy.** An unresolved symbol is rejected with V203. A relocation
whose value does not fit is a link error reported as V813; the image is not
published with a truncated value. An unsupported relocation type is rejected
with V706. A dynamic request that the target or feature set does not support
is rejected with V722. An object format that does not match the profile is
rejected with V714. A component target is emitted by the component backend;
an unsupported component operation is rejected with V706 or V730. An
unresolved dynamic symbol is a load-time error or V733.

### 10.1 ELF64 relocations

The v1 ELF64 backend emits only the following relocation types. A relocation
type outside this set is rejected with V706.

x86-64:

| Number | Type | Meaning | Range and overflow check |
| ---: | --- | --- | --- |
| 0 | `R_X86_64_NONE` | No operation; used only as a padding entry. | None. |
| 1 | `R_X86_64_64` | 64-bit absolute address. | Any 64-bit value. |
| 2 | `R_X86_64_PC32` | 32-bit PC-relative address. | `-2^31` through `2^31 - 1`; overflow is V813. |
| 4 | `R_X86_64_PLT32` | 32-bit PC-relative call or jump to an external, weak, or linkonce symbol. A static link resolves the symbol without a PLT; a dynamic link uses the PLT entry. | `-2^31` through `2^31 - 1`; overflow is V813. |
| 10 | `R_X86_64_32` | 32-bit zero-extended absolute address in the small code model. | `0` through `2^32 - 1`; overflow is V813. |
| 11 | `R_X86_64_32S` | 32-bit sign-extended absolute address in the small code model. | `-2^31` through `2^31 - 1`; overflow is V813. |
| 24 | `R_X86_64_PC64` | 64-bit PC-relative address in a table. | Any 64-bit value. |

AArch64:

| Number | Type | Meaning | Range and overflow check |
| ---: | --- | --- | --- |
| 0 | `R_AARCH64_NONE` | No operation; used only as a padding entry. | None. |
| 257 | `R_AARCH64_ABS64` | 64-bit absolute address. | Any 64-bit value. |
| 258 | `R_AARCH64_ABS32` | 32-bit absolute address. | `0` through `2^32 - 1`; overflow is V813. |
| 259 | `R_AARCH64_ABS16` | 16-bit absolute address in a table. | `0` through `2^16 - 1`; overflow is V813. |
| 260 | `R_AARCH64_PREL64` | 64-bit PC-relative address. | Any 64-bit value. |
| 261 | `R_AARCH64_PREL32` | 32-bit PC-relative address. | `-2^31` through `2^31 - 1`; overflow is V813. |
| 262 | `R_AARCH64_PREL16` | 16-bit PC-relative address. | `-2^15` through `2^15 - 1`; overflow is V813. |
| 263 | `R_AARCH64_MOVW_UABS_G0` | Bits 0 through 15 of an absolute address, checked. | Low 16-bit chunk. |
| 264 | `R_AARCH64_MOVW_UABS_G0_NC` | Bits 0 through 15 of an absolute address, unchecked. | Low 16-bit chunk. |
| 265 | `R_AARCH64_MOVW_UABS_G1` | Bits 16 through 31, checked. | Second 16-bit chunk. |
| 266 | `R_AARCH64_MOVW_UABS_G1_NC` | Bits 16 through 31, unchecked. | Second 16-bit chunk. |
| 267 | `R_AARCH64_MOVW_UABS_G2` | Bits 32 through 47, checked. | Third 16-bit chunk. |
| 268 | `R_AARCH64_MOVW_UABS_G2_NC` | Bits 32 through 47, unchecked. | Third 16-bit chunk. |
| 269 | `R_AARCH64_MOVW_UABS_G3` | Bits 48 through 63. | High 16-bit chunk. |
| 270 | `R_AARCH64_MOVW_SABS_G0` | Signed low 16-bit chunk of an absolute address. | Signed low 16-bit chunk. |
| 271 | `R_AARCH64_MOVW_SABS_G1` | Signed second 16-bit chunk. | Signed second 16-bit chunk. |
| 272 | `R_AARCH64_MOVW_SABS_G2` | Signed third 16-bit chunk. | Signed third 16-bit chunk. |
| 274 | `R_AARCH64_ADR_PREL_LO21` | `ADR` to a local symbol. | `-2^20` through `2^20 - 1`; overflow is V813. |
| 275 | `R_AARCH64_ADR_PREL_PG_HI21` | Page-relative high 21 bits for `ADRP`. | Signed 21-bit page displacement; overflow is V813. |
| 276 | `R_AARCH64_ADR_PREL_PG_HI21_NC` | Page-relative high 21 bits without the overflow check. | Page displacement. |
| 277 | `R_AARCH64_ADD_ABS_LO12_NC` | Low 12 bits of an absolute address. | Low 12 bits. |
| 278 | `R_AARCH64_LDST8_ABS_LO12_NC` | Low 12 bits of a byte access address. | Low 12 bits. |
| 279 | `R_AARCH64_TSTBR14` | Branch offset for `TBZ` or `TBNZ`. | Signed 14-bit word displacement; overflow is V813. |
| 280 | `R_AARCH64_CONDBR19` | Branch offset for `B.cond`. | Signed 19-bit word displacement; overflow is V813. |
| 282 | `R_AARCH64_JUMP26` | Branch offset for `B`. | Signed 26-bit word displacement; overflow is V813. |
| 283 | `R_AARCH64_CALL26` | Call offset for `BL`. | Signed 26-bit word displacement; overflow is V813. |
| 284 | `R_AARCH64_LDST16_ABS_LO12_NC` | Low 12 bits of a halfword access address. | Low 12 bits. |
| 285 | `R_AARCH64_LDST32_ABS_LO12_NC` | Low 12 bits of a word access address. | Low 12 bits. |
| 286 | `R_AARCH64_LDST64_ABS_LO12_NC` | Low 12 bits of a doubleword access address. | Low 12 bits. |
| 299 | `R_AARCH64_LDST128_ABS_LO12_NC` | Low 12 bits of a 128-bit access address. | Low 12 bits; the access must be 16-byte aligned. |

The `pic`, `pie`, and `dynamic` models additionally emit the target's dynamic
relocation types: `R_X86_64_GOTPCREL`, `R_X86_64_GOTPCRELX`,
`R_X86_64_REX_GOTPCRELX`, `R_X86_64_GLOB_DAT`, `R_X86_64_JUMP_SLOT`,
`R_X86_64_RELATIVE`, `R_X86_64_IRELATIVE`, and the TLS relocations
`R_X86_64_TLSGD`, `R_X86_64_TLSLD`, `R_X86_64_DTPOFF32`, `R_X86_64_DTPOFF64`,
`R_X86_64_TPOFF32`, and `R_X86_64_TPOFF64` on x86-64;
`R_AARCH64_ADR_GOT_PAGE`, `R_AARCH64_LD64_GOT_LO12_NC`,
`R_AARCH64_TLSGD_*`, `R_AARCH64_TLSLD_*`, `R_AARCH64_TLSIE_*`,
`R_AARCH64_TLSLE_*`, `R_AARCH64_TLSDESC_*`, `R_AARCH64_GLOB_DAT`,
`R_AARCH64_JUMP_SLOT`, `R_AARCH64_RELATIVE`, and `R_AARCH64_IRELATIVE` on
AArch64. A dynamic relocation is emitted only when `coda.v1.dynamic` is
declared and the descriptor's relocation model and loader support it. A
thread-local relocation is emitted only when `coda.v1.tls` is declared and
address space 6 is declared. The static model accepts no dynamic or TLS
relocation. The backend also accepts `R_X86_64_8`, `R_X86_64_PC8`,
`R_X86_64_16`, `R_X86_64_PC16`, and `R_AARCH64_LD_PREL_LO19` in an input
object and resolves them; the Coda writer emits no 8-bit or 16-bit address
relocation and no literal-pool relocation. A relocation outside the accepted
set is rejected with V706. A shared object, position-independent executable,
or dynamic image requires the matching relocation model and `coda.v1.dynamic`;
an unsupported request is rejected with V715 or V722.

### 10.2 Wasm indices

A Wasm module has no relocations. The emitter resolves every function index,
table index, global index, memory index, type index, element index, and data
segment offset before the module is written. A function reference is a table
index; a call is a function index; a global access is a global index. The
resolver checks that every index is in range and that every signature matches.
An out-of-range index is a compiler error; it must not be encoded. A Wasm
module that uses a mutable imported or exported global requires
`mutable-globals`; an atomic instruction requires `threads`; a function with
more than one scalar result requires `multi-value`; a vector instruction
requires `simd128`; a tail call requires `tail-call`; an exception operation
requires `exception-handling`. A dynamic Wasm module records its symbol table
in the `coda.dynamic` custom section and resolves imports and exports through
the host or component linker. A Wasm exception module records its landing
pads and types in the `coda.eh` custom section. A Wasm GC module records its
root maps and stack maps in the `coda.gc` custom section. A Wasm debug module
records the `name` and `coda.debug` custom sections. A component records its
identity in the component ABI extension record.

### 10.3 Sections and symbols

An ET_REL object has the core sections in the following order: the null
section, `.text`, `.rodata`, `.data`, `.bss`, `.symtab`, `.strtab`,
`.shstrtab`, `.rela.text`, `.rela.rodata`, `.rela.data`, `.coda.abi`, and
`.note.GNU-stack`. Every core section is present, including an empty section.
The `.coda.abi` section carries the 42-byte ABI version record of
`abi-and-calling-convention.md` section 2.1. The core relocation sections are
`.rela.text`, `.rela.rodata`, and `.rela.data`; `.bss` has no file bytes and
no relocation section. A module with the corresponding feature additionally
emits the target sections: `.eh_frame` and `.gcc_except_table` for exceptions,
`.coda.gc` for GC metadata, `.coda.abi.ext` for ABI extension records,
`.coda.debug` and the DWARF `.debug_*` sections for debug, `.tdata`, `.tbss`,
`.rela.tdata`, and `.rela.tbss` for TLS, and, for a dynamic model, `.dynsym`,
`.dynstr`, `.hash` or `.gnu.hash`, `.dynamic`, `.rela.dyn`, `.rela.plt`,
`.plt`, `.got`, `.got.plt`, `.interp`, and the dynamic sections required by
the model. A section that the target or feature set does not require is not
emitted. The backend does not emit `.init_array`, `.fini_array`, `.ctors`,
`.dtors`, `.init`, `.fini`, `.preinit_array`, `.comment`, `.note.gnu.build-id`,
`.zdebug_*`, `.group`, `.llvm_addrsig`, `.ARM.attributes`, or a `.data.rel.ro`
section unless a later v1 rule requires it. The AArch64 writer adds the
local mapping symbol `$x` at offset zero of `.text`; the x86-64 writer adds no
mapping symbol. The `.note.GNU-stack` section has size zero and flags zero, so
the linked stack is non-executable.

An ET_EXEC image has a loadable image and may have a section header table when
it carries non-allocatable debug or ABI extension sections; the default image
without debug has no section header table. A static ET_EXEC has an `RX` load
segment for text and read-only data, an `RW` load segment for data and BSS,
and a non-executable `PT_GNU_STACK`. A dynamic ET_EXEC or ET_DYN image
additionally has `PT_INTERP`, `PT_DYNAMIC`, and the load segments required by
the dynamic model. A module with exceptions has `PT_GNU_EH_FRAME` and the
allocatable `.eh_frame` and `.gcc_except_table` sections; a module with TLS
has `PT_TLS`; a module with debug has non-allocatable `.debug_*` sections; a
module with GC has the allocatable `.coda.gc` section. The Coda ABI note
`PT_NOTE` is present in every loadable image that carries the 42-byte ABI
version record. The symbol and section metadata for an executable may also be
carried in the optional LYRA artifact sections; the executable itself remains
the loadable image. The entry stub begins at `0x400120` in the default image.

The symbol table order is fixed: the null symbol, the file symbol, the local
symbols in declaration order (including local functions, local globals,
section symbols, mapping symbols, and generated trap or entry symbols), then
the global and weak symbols in declaration order (including exported
functions, exported globals, external definitions, and undefined imports). A
Coda function with `cc coda` has a local symbol; its name is the Coda
identifier unless it collides with a public symbol, in which case the writer
uses a local name with the prefix `.Lcoda.`. The entry symbol is the public
symbol `coda_entry` with `STB_GLOBAL`, `STT_FUNC`, and `STV_DEFAULT`. An
undefined symbol is an import or a dynamic import. `STT_TLS` is emitted only
when `coda.v1.tls` and address space 6 are declared; otherwise it is rejected
with V709 or V717. `SHN_COMMON` and `STT_GNU_IFUNC` are rejected with V709 or
V717. A dynamic symbol has a `STB_GLOBAL`, `STB_WEAK`, or `STB_LOCAL` binding
and a version when the profile supports symbol versioning. A duplicate symbol,
a decoration collision, or a symbol that violates the object format is
rejected with V717 or V709.

The section layout is deterministic. Section offsets are assigned in section
index order with each section's alignment; padding bytes are zero. The
relocation records are sorted by section, offset, symbol index, and type. No
timestamp, build path, host name, or random value is written. The output is
byte-identical for the same inputs.

### 10.4 Other target relocations

The ELF32 board writer emits the ARM Thumb-2 relocation types for the
`.text`, `.rodata`, `.data`, `.ARM.exidx`, and `.ARM.extab` sections. A direct
call or branch uses the Thumb branch relocation for the selected instruction;
a literal address uses the ARM absolute or PC-relative relocation; a
read-only constant uses the section-relative relocation; a function pointer in
data uses the 32-bit absolute relocation. The board profile has no dynamic
relocation and no TLS relocation. The board raw flash image has no
relocations; every address is resolved before the image is written.

The Mach-O writer emits the x86-64 and ARM64 relocation types of
`backend-future.md` section 2.5, including the GOT and TLVP relocations for a
dynamic model and TLS, the branch relocations for calls and tail calls, and
the page-relative relocations for data. The PE/COFF writer emits the x86-64
and ARM64 relocation types of `backend-future.md` section 6.3, including the
image-relative and section-relative relocations, the import and IAT
relocations for a dynamic model, and the base relocation entries for a
relocatable image. The Wasm writer emits no relocations; it resolves every
function, table, global, memory, type, element, and data-segment index before
emission and records dynamic symbols in `coda.dynamic`.

A relocation whose target section, symbol, addend, or range is invalid is
rejected with V706 or V813. A dynamic relocation whose symbol version or
binding kind is invalid is rejected with V733. An exception or GC relocation
that points outside its metadata section is rejected with V729 or V728.

## 11. Stage 8: emission

**Input.** The resolved object or image, the target descriptor, the source map
artifact, the proof records, the options, and the artifact container request.

**Output.** The target bytes; the code artifact (kind 5); the proof records
(kind 3); the source map (kind 6) when present; the Wire v1 module (kind 4)
when the container is requested; the checked interface (kind 1); the GC,
unwind, debug, component, board, and dynamic metadata (kinds 8 through 13)
when present; the ABI extension records (kind 14) when present; and the
dependency observations (kind 7) when the container is requested.

**Preconditions.** Every required stage validated. Every resource contract is
met. Every ABI, relocation, and symbol check passed. The source map is
consistent with the module and the target. The target is supported. The output
size is within the artifact limits.

**Postconditions.** The emitted bytes are canonical. The ELF64 header,
program headers, sections, symbols, and relocations are valid. The Wasm module
passes the Wasm validator; a component passes the component validator; a
Mach-O, PE/COFF, ELF32, or raw flash image passes its target validator. The
output contains only reachable code and data. The output contains no proof
term, no certificate, no compiler state, and no package index. The source map
is a separate kind 6 artifact. The proof records are separate kind 3
artifacts. Core debug sections are emitted only when the debug option is
enabled; they are non-allocatable and do not change the loadable image. The
output carries the 42-byte ABI version record and the ABI extension records
required by the module. The emission is atomic: a failure writes no output
byte. The output is byte-identical to a cold build.

**Failure policy.** A failed emission writes no bytes. A failed target
validation does not replace Coda verification; both must pass. A failed source
map decode does not affect the module or the executable; the map is optional.
A container that fails a digest or framing check is rejected.

### 11.1 ELF64 emission

The executable is `ET_EXEC` for the static and dynamic models or `ET_DYN` for
the PIE model. The header records the target machine, the entry point, the
program header count, and the flags. A default image without debug has
`e_shoff`, `e_shnum`, and `e_shstrndx` zero; an image with non-allocatable
debug or ABI extension sections has a section header table for those sections.
The static program header table has an `RX` load segment, an `RW` load
segment, and a non-executable `PT_GNU_STACK`; a dynamic image additionally has
`PT_INTERP`, `PT_DYNAMIC`, and the load segments required by the model; a
module with exceptions has `PT_GNU_EH_FRAME`; a module with TLS has `PT_TLS`.
The entry point is the entry stub of section 9.3, at `0x400120` in the default
image. A static executable has no interpreter, dynamic section, dynamic symbol
table, relocation table, PLT, GOT, TLS segment, or `DT_NEEDED` entry. A
dynamic executable has the dynamic sections, dynamic symbols, dynamic
relocations, PLT, GOT, interpreter, and `DT_NEEDED` entries required by its
relocation model. The relocatable object is `ET_REL`, has no program headers,
and has the sections of section 10.3 for its feature set. The backend checks
the header fields, the segment permissions, the section offsets, the symbol
table, the relocation ranges, the dynamic symbol versions, the unwind tables,
the GC metadata, and the debug sections before publication. Symbol and section
metadata for an executable may also be carried in the optional LYRA artifact
sections; the executable remains the loadable image.

### 11.2 Wasm emission

The Wasm module uses the type, import, function, table, memory, global, export,
element, code, and data sections in the canonical order. The function types
match the physical signatures. The imports are the declared imports. The
memory is memory 0 with the declared limits. The globals include the stack
pointer and the module globals. The exports include `coda_entry` and the
declared exports. The element section initializes the function table. The code
section contains the function bodies. The data section contains the
initialized globals and constant data. The module is validated by the Wasm
validator before publication. A component module is emitted by the v1
component backend with its core module, canonical lift and lower operations,
WIT imports and exports, and component identity. The backend emits one
`coda.abi` custom section after the last core section carrying the 42-byte ABI
version record. A module with exceptions emits the tag section and the
`coda.eh` custom section; a module with GC emits the `coda.gc` custom
section; a module with debug emits the `name` and `coda.debug` custom
sections; a module with dynamic linking emits the `coda.dynamic` custom
section. The source map remains a separate kind 6 artifact and is not embedded
in the module.

### 11.3 Mach-O, PE/COFF, ELF32, and raw flash emission

The Mach-O backend emits an `MH_OBJECT`, `MH_EXECUTE`, or `MH_DYLIB` with the
sections, symbols, relocations, load commands, dynamic stub and GOT data,
unwind tables, GC metadata, debug sections, and ABI records of
[backend-future.md](backend-future.md). The PE/COFF backend emits a COFF
object, PE image, or PE DLL with the sections, symbols, relocations, import
and export directories, SEH tables, GC metadata, CodeView debug sections, and
ABI records of [backend-future.md](backend-future.md). The ELF32 board backend
emits an ELF32 object or executable with the vector table, startup, interrupt
vectors, unwind tables, GC metadata, debug sections, and ABI records of
[backend-future.md](backend-future.md). The board raw flash output emits the
vector table at offset zero, the flash header with the ABI record and board
identity, the code and read-only data, and the initialized data image. Each
backend validates its output against its target reader before publication.

### 11.4 Artifact mapping

The Coda artifact uses the LYRA 1.0 container of
`lyren/.x/spec/34-artifacts.md`. Kind 1 carries the checked interface:
target descriptor digest, internal ABI version, ABI extension flags and
record digests, binding records, exports, signatures, effect rows, feature
set, memory profile, and summary records. Kind 2 carries transparent
definitions. Kind 3 carries the proof records and evidence. Kind 4 carries the
Wire v1 binary module. Kind 5 carries the target object, Wasm module, or raw
flash image. Kind 6 carries the source map. Kind 7 carries the dependency
observations. Kind 8 carries GC metadata. Kind 9 carries unwind metadata.
Kind 10 carries debug metadata. Kind 11 carries component metadata. Kind 12
carries board metadata. Kind 13 carries dynamic metadata. Kind 14 carries the
`CABX` ABI extension records. The container does not replace the Wire v1
reader. The proof records and the source map are not part of the executable.
The code artifact digest, the Wire module digest, the target digest, the ABI
extension digests, the GC, unwind, and dynamic metadata digests, and the
debug section digests bind the artifact to one module.

## 12. Debug and source-map artifacts

Wire v1 defines the Coda source map codec 1 (`CSM1`) as a kind 6 artifact.
The source map maps Wire v1 byte ranges to source file ranges. It is produced
from the front end and the binding; the lowering pipeline consumes it and
preserves it unchanged because the Wire v1 module is immutable. The source map
is optional, untrusted, and has no effect on verification, optimization, or
execution. It binds the target descriptor digest and the Wire v1 binary module
digest. A map for another target or another module is rejected. The map's
records are ordered by function, block, instruction, wire offset, and source
offset; a duplicate record is rejected; every wire range lies inside the
module; every file id exists; every source range lies inside the source file
when the file bytes are available.

The lowering pipeline does not embed the source map in the executable. When
the debug option is enabled and the module declares `coda.v1.debug`, the
pipeline emits the target's debug sections of
[abi-and-calling-convention.md](abi-and-calling-convention.md) section 17:
DWARF version 5 for ELF64, ELF32, Mach-O, and the board; CodeView for PE/COFF;
the `name` and `coda.debug` custom sections for Wasm and component; and the
non-loaded `.debug_*` sections of the ELF32 board output. Debug sections are
non-allocatable and are not loaded. The pipeline's wire-to-code correspondence
is part of the translation-validation proof record: for each function, block,
instruction, call site, and trap site, the record gives the code section,
offset, length, and the corresponding Wire offset and length. The record is
evidence in kind 3; it is not a debug artifact and is not published in the
executable. The debug sections may reference the kind 3 wire-to-code record
and the kind 6 `CSM1` source map. A debugger that needs source positions
composes the kind 3 wire-to-code record with the kind 6 `CSM1` source map. A
debug section that changes the loadable image is rejected with V731. A
consumer that needs a standard machine-code debug format uses the target's
`debug_model` section; it must not embed that format in an executable unless
the debug option requests it.

The source map is preserved across every IR transform pass. A pass that
changes spans updates the map or records the new span; it does not drop a
span that a debugger or source map needs. A pass that changes the Wire module
produces a new module digest and invalidates the old map. A pass that changes
only proof terms with the same checked domain and codec leaves the layout
identity and the source map valid. The source map is not used to authorize
execution; its ranges are claims.

## 13. Cost model and budgets

The cost model is the deterministic static model of `pass-interface.md`
section 5. The quantities are `code_bytes`, `data_bytes`, `stack_bytes`,
`heap_bytes`, `work_units`, `estimated_cycles`, `suspensions`, and
`copy_bytes`. Each quantity has a status: `exact`, `proved_upper_bound`,
`estimate`, `measurement`, or `unknown`. A guarantee is never replaced by an
estimate. A measurement requires a workload, an artifact identity, and
hardware; a measurement is not a stage input and is not part of a budget
decision.

The lowering stages use the cost model as follows. Legalization records the
cost of each candidate expansion and selects the deterministic minimum. The
instruction selector records the cost of each candidate pattern and selects
the minimum. The register allocator records the spill and reload cost and
prefers the lower cost. The stack-frame stage records the frame size and the
stack alignment. The relocation and emission stages record the final
`code_bytes`, `data_bytes`, and relocation count. The cost record names the
quantity, the unit, the status, the value, the assumptions, the target, the
optimization profile, and the provenance. The record is stored in the
artifact and is not part of the emitted program. A cost claim that a later
stage invalidates is invalidated with the body, target, feature, layout, or
link change that caused it.

The optimization profile selects the objective. A speed profile prioritizes
estimated critical path and throughput, then deployed bytes. A size profile
prioritizes final deployed byte savings, including helpers and padding, then
estimated cycles. A tie is broken by the stable candidate identity, never by
elapsed compilation time, worker order, host address, or hash order. The
pipeline does not use wall-clock time to choose a layout or a pattern. A time
limit may abort a run; it must not silently select a different optimization.

The budgets are deterministic bounds on the work a stage may perform. The
defaults for the closed passes are those of `pass-interface.md` section 6:
`instruction-selection` uses `max_pattern_matches 1000000` and
`max_expansion_ratio 8`; `register-allocation` uses
`max_registers_per_class 256`, `max_spill_slots 65536`, and `max_iterations 32`;
`layout-optimization` uses `max_candidate_layouts 1024` and
`max_solver_steps 100000`. The lowering stages use the following defaults:

| Stage | Budget fields and defaults |
| --- | --- |
| `legalize` | `max_expansions_per_function 1000000`, `max_expansion_ratio 8`, `max_guard_blocks_per_function 65536`, `max_temporaries_per_function 65536`. |
| `lower-calling-conventions` | `max_argument_moves_per_call 4096`, `max_stack_argument_bytes 65536`, `max_parallel_move_cycle 64`. |
| `build-stack-frame` | `max_frame_bytes` equal to the function's `max_stack_bytes` when present and 1048576 otherwise; `max_probe_pages 65536`; `max_slots_per_function 65536`. |
| `materialize-calls` | `max_calls_per_function 1000000`, `max_parallel_move_cycle 64`. |
| `resolve-relocations` | `max_relocations_per_module 1000000`, `max_symbols_per_module 65536`. |
| `emit` | The artifact limits of 268435456 bytes per section and 1073741824 bytes per file. |

A stage stops when it reaches a budget and reports `budget_exhausted` with the
field that was reached. A required stage that exhausts a budget blocks
publication. An optional candidate that exhausts a budget is rejected and the
last checked candidate is retained. A budget may be lowered by a pipeline
profile and may not be raised above the target's hard limit. The budget is an
input to the stage and to the cache key.

The resource contracts of MASTER-LEDGER section 12.2 are checked after
legalization, after register allocation, and after frame construction. A
required `max_alloc_calls`, `max_alloc_bytes`, `max_stack_bytes`, `max_work`,
or `max_suspensions` that is not met blocks publication. The cost model's
`work_units` is not the reference interpreter's fuel; the two quantities are
separate. A resource contract is a function attribute, not a type. A pass may
strengthen a bound, never weaken a required one.

## 14. Translation validation and proof records

Every stage produces a proof record. The record names the input, the output,
the rule, the side conditions, the simulation relation, the target descriptor,
the target feature set, the memory profile, the checker revision, and the
validator revision. The validator recomputes the obligations from both bodies;
it does not trust an optimizer assertion, a pragma, a profile hint, or a
passing sample. A proof record without a validation record blocks publication
for a required stage. A rejected optional rewrite retains the last checked
body. A required failed validation blocks publication.

The stage-specific obligations are the pass obligations of `semantics.md` and
`translation-validation.md`: entry ABI, returns, externally observable memory,
traps, calls, volatile and device events, divergence, origins, resource
contracts, debug spans, and the simulation relation. The lowering pipeline
adds the following obligations:

1. **Legalization.** Every input value, trap, effect, and origin is preserved
   by the LIR form. Every undischarged check is an explicit guard. No target
   feature is used without a declaration.
2. **Calling conventions.** The physical signature is the Coda signature
   without the state and certificate lanes. Every argument and result is in
   its convention's location, including vector, wide, view, collection,
   handler, cont<A,B>, thread, channel<T>, GC, and exception values. The entry,
   status, owned-span, callback, GC, unwind, dynamic, and feature-dispatch
   protocols are satisfied.
3. **Instruction selection.** The simulation relation of section 6.1 holds.
   The stutter measure decreases. The trap map is exact. The feature
   requirement set is a subset of the target feature set.
4. **Register allocation.** The witness of section 7.3 satisfies O-REG-1
   through O-REG-7. The spill and reload traffic preserves values and origins.
5. **Stack frame.** The frame layout is complete and disjoint. The stack
   alignment, callee-saved saves, stack probes, and stack limit check hold.
   The resource bound is met.
6. **Call sequences.** The argument moves, hidden result pointers, stack
   argument copies, parallel moves, indirect-call checks, tail-call jumps,
   dynamic call sequences, exception landing pads, GC safepoints, feature
   dispatch entries, and entry stubs satisfy the ABI.
7. **Relocation.** Every fixup is resolved or recorded. Every relocation is in
   range. A static model emits no dynamic relocation, PLT, GOT, or interpreter.
   A dynamic model emits the target's dynamic sections, symbols, versions,
   relocations, and loader data.
8. **Emission.** The output is canonical, valid, reachable-only, and free of
   proof terms, certificates, compiler state, and package indexes. The source
   map is a separate kind 6 artifact. Debug sections are non-allocatable and
   do not change the loadable image. The 42-byte ABI version record and the ABI
   extension records are present.
9. **Exceptions.** Every throw, catch, landing pad, cleanup, and resume uses
   the target's unwind model; every `nounwind` boundary is checked; no trap
   runs cleanup.
10. **Garbage collection.** Every live GC reference at every safepoint is in
    the stack map; every GC store executes its barrier; every root and handle
    is recorded; the GC metadata is consistent with the target.
11. **Dynamic linking.** Every dynamic import, export, relocation, version,
    and loader entry is consistent with the target; an unresolved symbol is
    not silently zero.
12. **Feature dispatch.** Every variant is a subset of the descriptor feature
    set; every dispatch table has a matching entry or traps with T33; every
    cross-feature link is guarded or rejected with V732.
13. **Debug.** Every debug section is non-allocatable and does not change the
    loadable image; every debug record is consistent with the source map and
    the wire-to-code record.

A published artifact records the baseline module identity, the target
descriptor digest, the internal ABI version, the memory profile, the module
feature set, the target feature set, the ABI extension flags, the feature
variants, the dispatch tables, the pass results, the proof-record hashes, the
checker revision, the validator revision, the source map digest when present,
and the debug section digests when present. A failed update preserves the
published module, the counters, the cache, and the model.

## 15. Worked examples

### 15.1 x86-64: stack allocation, store, load, return

The verified Wire v1 function is:

```text
fn @stack_example(%s: state) -> (i32, state)
  cc coda effects { alloc, read, write, trap } inline normal {
  ^entry(%s: state):
    %p, %s1 = alloc ptr<1>, i64 4, align 4, stack, %s
    %v = const i32 7
    %s2 = store i32, %v, %p, align 4, %s1
    %x, %s3 = load i32, %p, align 4, %s2
    return %x, %s3
}
```

**Stage 0.** The module verifies. The `alloc` has a positive size, a power-of-two
alignment, the `stack` kind, and a `ptr<1>` result. The `store` and `load` use
the same origin. The state token is used once on the single path. The effect
set contains `alloc`, `read`, `write`, and `trap`; the `trap` effect is present
because the `alloc`, `store`, and `load` instructions have non-empty Traps
columns.

**Stage 1.** The stack allocation becomes a 4-byte frame slot aligned to 4.
The store and load have statically discharged checks: the origin is the
fresh stack allocation, the range is `[0, 4)`, the alignment is 4, the
permission is read and write, and the store initializes the bytes before the
load. No guard block is emitted. The constant is an `i32` 7. The LIR keeps the
state token.

**Stage 2.** The function uses `cc coda`; it is internal. The state parameter
and state result are erased. The physical signature is `() -> i32`. No
aggregate, no hidden result pointer, no stack argument area.

**Stage 3.** On x86-64 the selection is `MOV32mi` for the store and `MOV32rm`
for the load. The frame slot is not yet placed. The machine IR is:

```text
v0 = frame_slot 4, align 4
MOV32mi v0, 7
v1 = MOV32rm v0
RET v1
```

The store writes exactly four bytes. The load reads exactly four bytes. No
trap is emitted because every check is discharged. The result is in the
integer result lane.

**Stage 4.** The result value `v1` is assigned to `EAX`; `v0` is a frame slot,
not a register. No spill is needed. The witness records the single boundary
and the assignment `v1 -> EAX`. The stack alignment is 16.

**Stage 5.** The frame is:

| Offset from `RBP` | Size | Alignment | Purpose |
| ---: | ---: | ---: | --- |
| `-4` | 4 | 4 | stack allocation slot |
| `-16` | 12 | 8 | alignment padding to 16 |

The prologue saves `RBP`, sets `RBP` to `RSP`, and subtracts 16 from `RSP`.
The epilogue restores `RSP` from `RBP` and pops `RBP`. The frame size is 16.
No callee-saved register is used. No stack probe is needed. The outgoing
argument area is zero.

**Stage 6.** There are no calls. The call sequence is empty. The entry stub is
not emitted because the function is internal.

**Stage 7.** The function has no external symbol and no fixup. The code is
emitted in `.text`. The symbol is local. No relocation is emitted.

**Stage 8.** The emission writes the function bytes. The code artifact is
kind 5. The proof records are kind 3. The source map, if present, is kind 6 and
is unchanged.

### 15.2 x86-64: checked load with guard blocks

The verified function is:

```text
fn @load_param(%s: state, %p: ptr<0>) -> (i32, state)
  cc coda effects { read, trap } inline normal {
  ^entry(%s: state, %p: ptr<0>):
    %v, %s1 = load i32, %p, align 4, %s
    return %v, %s1
}
```

**Stage 0.** The module verifies. The `load` may trap; the function declares
`read` and `trap`. The pointer's origin and bounds are not statically known
from the signature.

**Stage 1.** The load's check chain is:

| Order | Check | Condition | Trap |
| ---: | --- | --- | --- |
| 1 | null | `%p == null` | T9 |
| 2 | live origin | the origin is live | T8 |
| 3 | bounds | `offset + 4 <= allocation size` | T4 |
| 4 | alignment | `%p mod 4 == 0` | T5 |
| 5 | permission | the origin has read permission | T6 |
| 6 | initialization | the four bytes are initialized | T7 |
| 7 | decoding | the four bytes are a valid `i32` | none |
| 8 | device | not a volatile or MMIO access | T16 |

The null and alignment checks are emitted as arithmetic guards. The origin,
bounds, permission, and initialization checks use the target profile's
checked-memory representation. The guard chain precedes the load. A failed
guard traps with its code before the load; the state token is consumed by the
trap block and continues on the successful path. The `i32` load has no
decoding trap because every 32-bit pattern is valid. The load is followed by
the return.

**Stage 2.** The state parameter and state result are erased. The physical
signature is `(ptr<0>) -> i32`. The pointer is passed in `RDI`. The result is
returned in `EAX`.

**Stage 3.** The selection emits the guard chain and `MOV32rm`. The guard
chain has one block per undischarged check. The trap blocks are shared per
function and code. The load is a single four-byte read. The sequence simulates
the source transition; the stutter measure is the number of guard instructions
before the load. No guard writes memory.

**Stage 4.** The pointer and the loaded value are assigned to `RDI` and `EAX`.
No spill is needed. The witness records the boundary before the load and the
boundary after it.

**Stage 5.** The frame has no local slots. The prologue and epilogue are the
minimal frame for the target. The stack is 16-byte aligned at the guard
blocks. The trap blocks do not require a frame restore because they terminate
the execution.

**Stage 6.** No call is present. The trap blocks emit the target trap sequence
with the fixed code.

**Stage 7.** The function has a local symbol and no relocation. The trap
blocks are in `.text`.

**Stage 8.** The code is emitted. The source map maps the load instruction and
the guard blocks to the Wire offsets of the original `load`. The proof record
names the discharged checks and the emitted checks.

### 15.3 Wasm32: two scalar results

The verified function is:

```text
fn @pair(%a: i32, %b: i32) -> (i32, i32)
  cc wasm effects { } inline normal {
  ^entry(%a: i32, %b: i32):
    %c = const i32 1
    %x = add i32 %a, %b
    %y = add i32 %a, %c
    return %x, %y
}
```

**Stage 0.** The module verifies. The target is `wasm32-unknown-unknown` with
`multi-value` in the target features. The function is exported with `cc wasm`.

**Stage 1.** The function is already legal. No checks and no traps. The
constant and the two additions are legal Wasm operations.

**Stage 2.** The physical signature is `(i32, i32) -> (i32, i32)`. The result
list has two scalar results and no aggregate, so the results are returned
directly. The target feature `multi-value` is required and declared.

**Stage 3.** The selection emits `i32.const 1`, `i32.add` twice, and `return`
with two values. The stutter measure is finite. The pattern requires
`multi-value`; the feature is present.

**Stage 4.** The allocator assigns the two parameters and the two results to
Wasm locals. No spill is needed. The witness records the locals.

**Stage 5.** The frame is empty; Wasm has no hardware stack. The linear-memory
stack pointer is unchanged.

**Stage 6.** There are no calls. The export `pair` is emitted with the physical
signature.

**Stage 7.** Wasm indices are resolved: the function index, the type index, and
the export index. No relocation is emitted.

**Stage 8.** The type, function, export, and code sections are emitted. The
Wasm validator accepts the module. The source map, if present, is kind 6. If
`multi-value` were absent, stage 2 would reject the function with V705.

### 15.4 Register-allocation witness example

For a function with a value `v2` that is live across a call, the witness
contains the following records:

```text
function @f
target x86_64-unknown-linux-gnu
boundary entry: v1 -> RDI, v2 -> RSI
boundary before call: v2 live -> spill slot 0 (8 bytes, align 8)
call: clobbers RAX, RCX, RDX, RSI, RDI, R8, R9, R10, R11, XMM0..XMM15
boundary after call: reload v2 -> R10
boundary exit: v3 -> RAX
```

The allocator chose a spill instead of a callee-saved register because the
cost model estimated the spill traffic as cheaper. The witness records the
spill slot's size, alignment, and frame offset. The validator recomputes the
liveness, checks that `v2` is not live in a caller-saved register across the
call, checks that the spill slot is initialized before the reload, and checks
that the reload does not change the value or the trap behavior.

### 15.5 Frame layout example

An x86-64 function that uses `RBX` and `R12`, has two 8-byte spill slots, and
makes a call with 24 bytes of stack arguments has the following frame:

| Offset from `RBP` | Size | Alignment | Purpose |
| ---: | ---: | ---: | --- |
| `-8` | 8 | 8 | saved `RBX` |
| `-16` | 8 | 8 | saved `R12` |
| `-24` | 8 | 8 | spill slot 0 |
| `-32` | 8 | 8 | spill slot 1 |
| `-56` | 24 | 8 | outgoing stack arguments |
| `-64` | 8 | 8 | alignment padding to 16 |

The frame size is 64 bytes. The prologue saves `RBP`, sets `RBP`, subtracts
64 from `RSP`, and saves `RBX` and `R12` in their slots. The epilogue restores
`RBX` and `R12`, restores `RSP` from `RBP`, and pops `RBP`. The stack is
16-byte aligned before the call. The callee-saved registers are restored on
every return path. No stack probe is needed because the frame is below 4,096
bytes.

## 16. Invariants and failure policy

The following invariants hold for every accepted module and every emitted
artifact:

1. Verification precedes legalization, and a rejected module is never lowered.
2. Legalization preserves values, traps, effects, memory ordering, origins,
   divergence, and resource contracts. Every undischarged check is an explicit
   guard in the fixed order of section 4.2.
3. Calling-convention lowering erases the state and certificate lanes and
   assigns every physical location according to the target convention.
4. Instruction selection simulates every source transition with a decreasing
   stutter measure and preserves traps, effects, memory ordering, and
   divergence.
5. Register allocation produces a witness that maps every live value at every
   boundary to a register or an initialized spill. Spill and reload traffic
   preserves the value and the origin.
6. Stack-frame construction produces a 16-byte-aligned frame with disjoint
   slots on the 64-bit and Wasm targets and an 8-byte-aligned frame on the
   board, with callee-saved saves and restores, the outgoing argument area,
   stack probes, and the stack limit check. The frame has the GC stack maps
   and exception metadata required by the target and is within the resource
   contract.
7. Call sequences satisfy the ABI, the stack alignment, the parallel-move
   rules, the indirect-call checks, the dynamic call sequences, the exception
   landing pads, the GC safepoints, the feature dispatch entries, and the
   tail-call rules. An ineligible tail call is lowered to a normal call and
   recorded; a pending owned-span, `vec`, handler, cont<A,B>, GC root, or
   other cleanup is not left in a tail position.
8. Relocation resolves every fixup or records a valid relocation. A static
   model emits no dynamic relocation, PLT, GOT, interpreter, or shared object;
   a dynamic model emits the target's dynamic sections, symbols, versions,
   relocations, and loader data.
9. Emission produces canonical bytes, contains only reachable code and data,
   and embeds no proof term, certificate, compiler state, or package index.
   Debug sections are non-allocatable and do not change the loadable image.
   The source map is a separate artifact.
10. Every stage has a proof record and an independent validation. A required
    stage that fails or exhausts its budget blocks publication. A failed update
    preserves the published module, counters, cache, and model.
11. The target feature set, the target descriptor, the memory profile, and the
    module feature set are part of the identity and of every cache key. The
    same inputs produce byte-identical output on every run and every host.
12. Debug and source-map artifacts are separate from the executable. The
    source map binds the target and module digests. The wire-to-code record is
    evidence in kind 3 and is not a debug artifact in the executable. Debug
    sections are non-allocatable and do not change the loadable image.
13. The internal ABI version is 1 and the target descriptor digest is recorded
    in the 42-byte ABI version record of every ET_REL object, ET_EXEC image,
    ET_DYN image, ELF32 object, raw flash image, Wasm module, component,
    Mach-O object or executable, and PE/COFF object or executable. The ABI
    extension flags and records are present and consistent. A linker or host
    rejects a core mismatch with V718 and an extension mismatch with V735.
    A module has one target feature variant per dispatch entry; modules with
    different feature sets are not merged unless every cross-feature call is
    guarded or dispatched, and an unguarded link is rejected with V732.
14. Every exception, GC, dynamic, debug, component, board, and feature
    dispatch obligation of `abi-and-calling-convention.md` is preserved by the
    lowering stages and recorded in the proof record.
