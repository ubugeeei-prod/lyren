# Coda Implementation Roadmap · 2

[← 27-roadmap](27-roadmap.md) · [Contents](README.md) · [27-roadmap-03 →](27-roadmap-03.md)

[Development plan](contracts.md) · Milestones describe intended work. · Part 2 of 4

## 4. Phase 2: Memory, state, effects, and atomics

### 4.1 Scope

Phase 2 implements the memory model of
[`09-memory.md`](09-memory.md), the state token
and linearity rules of
[`11-state.md`](11-state.md),
the memory instructions of
[`10-access.md`](10-access.md),
and the effects, atomics, volatile, MMIO, trace, sync declarations, memory
profiles, and resource contracts of
[`12-effects.md`](12-effects.md).
It implements the V6xx and V7xx verifier rules, the memory state in the
reference interpreter, the trap-before-mutation rule, the closed trap set
T0-T38, and the feature gates for `coda.v1.memory`, `coda.v1.atomics`,
`coda.v1.sync`, and `coda.v1.cert`.

Phase 2 does not implement target code generation. It implements the
target-descriptor checks that are required to verify memory operations:
declared address spaces, pointer width, endianness, permissions, alignment,
object format, calling conventions, and the target feature set. It implements
the memory-profile checks: `single_thread`, `release_acquire`,
`sequentially_consistent`, and `device`.

### 4.2 Dependencies

Phase 2 depends on Phase 1. Its normative inputs are the memory, state,
effects, and verifier chapters. It depends on the target-descriptor portion
of issue #75 and on issue #17 for the memory extension. The v0 path remains
unchanged. The B0 native path remains separate and is not used as the Coda
memory model.

### 4.3 Deliverables

- A memory verifier for address spaces, pointer types, origins and
  generations, liveness, initialized byte ranges, permissions and authority,
  provenance, alignment, validity, and memory state.
- A state-linear verifier for `state` and `cert`, branch-exclusive transfer,
  joins with permission intersection, splits with a disjointness certificate
  or a declared synchronization protocol, and merges.
- An interpreter for `alloc`, `free`, `load`, `store`, `copy`, `fill`,
  `atomic_load`, `atomic_store`, `atomic_rmw`, `cmpxchg`, `fence`, `trace`,
  `cert_disjoint`, `state_split`, `state_split_sync`, and `state_merge`.
- A sync-declaration reader and checker for `mutex`, `rwlock`, `semaphore`,
  `atomic`, and `external`, with the closed ordering and scope sets.
- A memory-profile checker that rejects disallowed atomics, sync splits and
  merges, volatile operations, and MMIO operations.
- A resource-contract checker for `max_alloc_calls`, `max_alloc_bytes`,
  `max_stack_bytes`, `max_work`, `max_suspensions`, `max_ops`, and
  `max_live_heap`.
- A resource-contract mapping for the Lyren integration. `max_work` is a Coda
  work unit, and a Lyren cost nat is converted through the target cost table
  and recorded. `max_alloc_bytes` is cumulative, and a peak heap bound is
  lowered to `max_live_heap`. `max_suspensions` is a real bound on `suspend`
  executions, and a source suspension bound is lowered to it. A `par` bound
  uses the v1
  parallel composition rule implemented with the v1 thread and async
  features in Phase 6: work, copy, and allocation upper bounds add, latency
  is the maximum, and stack is accounted per thread or as a declared total.
  A Phase 2 build that has not yet reached Phase 6 rejects a module that uses
  `par`; `par` is a v1 feature and is not sequentialized silently.
- A trap implementation with the closed T0-T38 set and the rule that a
  failed guard traps before any mutation.
- Fixtures for positive and negative memory, state, effect, atomic, sync,
  and resource cases.

### 4.4 Completion criteria

- A state token is consumed exactly once on every continuing path. A path
  that reaches a return or another terminator without consuming state is
  rejected. A token used twice on one path is rejected.
- A branch transfers the same state token to every successor exclusively. A
  join computes the intersection of permissions and cannot mint permissions.
- A split requires a verified disjointness certificate or a declared
  synchronization protocol. A merge cannot create authority.
- `cert_disjoint` is a runtime disjointness proof over live origins and
  ranges. It is not a source proof term. The adapter emits it only when the
  Coda verifier can check the pointer and length operands. Otherwise the
  adapter emits an explicit runtime guard or records a declared
  synchronization protocol assumption, and an assumption is not reported as a
  proof. Multiple intervals use nested splits.
- An allocation creates a fresh origin even at a reused address. A free
  consumes the matching owner. A stale pointer to a freed or reused address
  is rejected. A double free, an invalid free, a null dereference, an
  uninitialized read, an out-of-bounds access, a misaligned access, and a
  missing-permission access each produce the declared V or T code.
- A failed guard traps before mutation. The test observes that the memory
  bytes are unchanged after the trap.
- The effect rule is exact. A function containing `load` declares `read` and
  `trap`. A function containing `store` declares `write` and `trap`. A
  function containing `alloc` declares `alloc` and `trap`. A function
  containing `free` declares `free` and `trap`. A function containing
  `atomic_load` declares `atomic`, `read`, and `trap`. A function containing
  `atomic_store` declares `atomic`, `write`, and `trap`. A function
  containing `atomic_rmw` or `cmpxchg` declares `atomic`, `read`, `write`,
  and `trap`. A function containing `fence` declares `atomic` and `sync`. A
  function containing `trace` declares `trace`. A function containing
  `state_split` declares `sync`. A function containing `state_split_sync` or
  `state_merge` declares `sync` and `trap`. A function containing
  `cert_disjoint` declares no effect and has no trap. A call contributes the
  callee's effects.
- The Coda effect set is an over-approximation of runtime operations. It does
  not replace source effect-row checking. The v1 general effect rows of
  `coda.v1.effect_rows` represent the source effect families. A blocking
  operation uses the v1 thread and blocking instructions; an async operation
  uses the v1 async instructions; a catchable `fail` uses the v1 fail and try
  instructions; an observable `state r` uses the v1 region state token of
  `coda.v1.state_regions`. These features are implemented in Phase 6 and
  selected by their feature flags. A Phase 2 module that uses them before
  Phase 6 is rejected, not lowered to a different construct.
- `max_suspensions` is a real bound on `suspend` executions. A source
  suspension bound is lowered to it, and the v1 async feature represents
  suspension with its instructions and effect rows.
- The memory profile rejects an atomic under `single_thread`, an MMIO or
  volatile access when not allowed, and a state split or merge when the
  profile does not allow the sync effect.
- An unknown required semantics is rejected before optimization. An unproved
  raw precondition requires an explicit checked guard or a declared external
  assumption.
- The 94 v0 cases, 47 native cases, sessions, WASI polynomial, and 14
  semantics rows remain unchanged.

### 4.5 Differential tests

- Each memory instruction is compared with hand-derived traces for
  successful access, each trap code, and the no-mutation-after-trap rule.
- The reference interpreter's memory state is compared with a second
  implementation of the check order (liveness, bounds by subtraction,
  alignment, permission, initialization, decoding) on the same inputs. A
  difference is a defect in one of the two implementations, not a new rule.
- Atomic operations are compared with the ordering table and the
  compare-exchange success and failure ordering table.
- State-token programs are compared with the linearity examples in the state
  chapter, including branch, join, split, merge, and state-pure functions.
- The Phase 2 reference interpreter is single-threaded. A run whose result
  depends on interthread visibility is `Inconclusive(unsupported_model)`, not
  a pass, a trap, or divergence. A thread or future differential test uses
  the explicit v1 runtime model implemented in Phase 6 or records the
  inconclusive outcome.
- A `cert_disjoint` case is checked as a runtime disjointness proof over live
  origins and ranges. An assumption used in place of a certificate is reported
  as an assumption, not as a proof.
- Once the Wasm backend exists in Phase 4, the same programs are executed in
  Wasm and compared with the reference interpreter. Phase 2 records the
  expected observables so that comparison is ready.

### 4.6 Conformance corpus

The Phase 2 corpus contains positive and negative cases for every address
space, every allocation kind, every access width and alignment, every
permission combination, every memory profile, every atomic operation and
ordering, every sync declaration kind, every scope, every state-token
pattern, every certificate pattern, and every resource-contract field. It
includes the memory and pass-obligation rows of the 14 semantics rows. It
includes the worked examples from the memory, state, and effects chapters as
executable cases.

### 4.7 Negative validation

The negative set includes a missing state operand, an unexpected state
operand, a state type mismatch, a state used twice, a state missing on a
path, a malformed split or merge, an undeclared or disallowed address space,
an invalid access alignment, a non-storable access type, a possibly
uninitialized access, a possibly out-of-bounds access, a possibly missing
permission, an origin without a live allocation, a double free, an invalid
free, an allocation-size overflow, an invalid pointer conversion, an invalid
volatile or MMIO attribute, an invalid atomic ordering, an invalid atomic
type, an invalid atomic operation, an invalid disjointness certificate, an
invalid sync protocol, an effect signature mismatch, a missing effect
declaration, an invalid external trace, an invalid resource attribute, an
inconsistent effect combination, and a linear type placed in memory or an
aggregate. Each case records the expected V or T code and the check order.

### 4.8 Performance and resource validation

Phase 2 measures the cost of origin tracking, initialized-range tracking,
permission tracking, state split and merge, and atomic operations. It tests
the resource-contract bounds and the effect-set checks at their boundaries.
It verifies that fuel is charged before each transition, including return,
and that entry setup costs zero. It verifies that a fuel stop, stack
exhaustion, or engine limit is reported as inconclusive, not as divergence.
It verifies that the Coda budgets are separate from the B0 prototype values
of 1 MiB memory, 5,000,000,000 fuel, and 64 bytes per instruction. It records
the memory footprint of the verifier and interpreter at the v1 limits.

### 4.9 Risks

- State-token linearity and permission intersection are easy to implement
  with a hidden widening rule.
- Atomic semantics may drift toward a weaker ordering model.
- The memory model may accidentally reuse the B0 stack-machine memory
  assumptions.
- The trap-before-mutation rule may be implemented only for explicit guards.
- Resource contracts may be checked only after optimization.
- The target-descriptor dependency may be resolved differently by the
  frontend and the backend.

### 4.10 Rollback

Each feature is gated by the closed feature set. If the memory, atomic,
sync, or certificate feature is incorrect, the affected feature can be
rejected while `coda.v1.core` remains usable. The v0 path and the B0 native
path remain untouched. A failed optional rewrite retains the last checked
body. A required failed validation blocks publication. No permission is ever
minted to make a module pass.

## 5. Phase 3: Passes and translation validation

### 5.1 Scope

Phase 3 implements the closed pass pipeline and the validation framework of
[`16-passes.md`](16-passes.md) and
[`15-validation.md`](15-validation.md).
The fixed pipeline order is: `verify`, `fold-constants`,
`simplify-arithmetic`, `dce`, `load-elimination`, `block-fusion`, `inline`,
`reachability`, `instruction-selection`, `register-allocation`, and
`layout-optimization`. A pipeline is a subsequence that preserves this
relative order, and `verify` is always first.

Phase 3 implements the `PassContract` schema, the proof-record schema, the
simulation relation, origin injection, the stutter measure, the deterministic
cost model, the optimization budgets, the optional and mandatory failure
policies, and the independent validator that recomputes obligations from both
the input and output bodies. The target-independent passes
(`verify`, `fold-constants`, `simplify-arithmetic`, `dce`,
`load-elimination`, `block-fusion`, `inline`, `reachability`) are executable
in Phase 3. The target-dependent passes (`instruction-selection`,
`register-allocation`, `layout-optimization`) are specified and validated
in Phase 3 and become executable with their target semantics in Phase 4.

The v1 pass set remains the closed set of eleven passes. LTO is not a twelfth
pass; it is a build and link layer defined in Phase 5. A profile may select a
subset of the closed set but may not add a pass or change a pass's semantics.
`inline` remains the same-module pass; a build or link layer that imports a
callee body from a summary records the summary read separately from the body
dependency.

The new v1 types and instructions introduced by the features of Phases 6 and
7 are handled by the existing eleven passes. No feature adds a pass unless a
later ADR adds one; a pass that cannot handle a new type or instruction
rejects the module instead of dropping the construct.

Coda translation validation validates Coda input against Coda output. It does
not validate the Lyren-to-Coda adapter. The adapter has separate validation
obligations: a differential comparison with the reference evaluator, an
independent IR build, a proof or observation record, an erasure check, a
layout and ABI check, and a source-level negative corpus. The Coda verifier
does not check source ownership, borrowing, linearity, drop order, or the
source effect row. The trust boundary is recorded in
[`26-lyren.md`](26-lyren.md) section 3.13.

### 5.2 Dependencies

Phase 3 depends on Phase 2. It depends on the pass-interface and
translation-validation chapters, the verifier predicates that name
preconditions and postconditions, and the module revision, input facts,
target features, and memory profile that the pass contract must validate.
It depends on issue #17 for the CFG and memory that the passes transform.
The artifact and cache integration of the pass pipeline is completed with
issue #76 in Phase 5.

### 5.3 Deliverables

- A pass framework that checks each contract, records the input and output
  module identities, the pass pipeline profile, the target descriptor, the
  memory profile, and the checker revision.
- A proof record for every rewrite that names the input, output, rule, side
  conditions, simulation relation, and checker revision. The record is stored
  outside the executable, in an artifact section of kind 3 evidence or kind 4
  IR metadata.
- An independent validator that recomputes the obligations from both bodies
  and does not trust an optimizer assertion.
- A simulation relation that preserves entry ABI, returns, externally
  observable memory, traps, calls, volatile and device events, and
  divergence. Internal origins are matched up to a lifetime-preserving
  injection.
- A stutter measure that decreases on every finite internal step.
- A deterministic cost model and budget. Wall-clock time, worker order, and
  checkout path are never semantic identity. A time limit may abort a
  search, but it may never silently select a different optimization.
- A failure policy: a rejected optional rewrite retains the last checked
  body; a required failed validation blocks publication.
- A validation-boundary record that separates Coda pass validation from the
  Lyren-to-Coda adapter validation. The record names the adapter's separate
  obligations and the source properties that the Coda verifier does not
  check.
- Test fixtures for each pass and each validation obligation.

### 5.4 Completion criteria

- Constant folding evaluates the exact operator in its declared width and
  preserves traps. A trapping operation is not folded away.
- Dead-code elimination requires the absence of effects, failure, and
  divergence. A trapping instruction is not removed.
- Load elimination requires the same live origin, interval, decoding, state,
  and non-observable access, with no intervening invalidation. A load across
  a store or an aliasing call is not eliminated.
- Block fusion preserves parallel edge moves. Inline preserves trap and
  failure multiplicity. Reachability preserves exports, address-taken
  functions, and external registration roots.
- Register allocation produces a witness that maps every live SSA value to a
  register or an initialized spill at every boundary, with simultaneous
  moves, clobbers, stack alignment, and callee saves checked.
- Instruction selection simulates each transition or a finite sequence with
  a decreasing stutter measure. Layout optimization uses the deterministic
  cost model and reports the selected codec, the remaining checks, and the
  missed constraints.
- The validator rejects a transformation that removes a trap, duplicates a
  trap, removes a reachable block, breaks a parallel move, clobbers a live
  register, or moves a trap past an observable event.
- Every pass record is deterministic. Cold, warm, and post-eviction runs of
  the same pinned inputs produce the same selected rewrites.
- The effect set of the output covers every instruction and call. A pass
  cannot drop the `trap` effect of an instruction whose Traps column is
  non-empty, and it cannot add a trap that the source did not have.

### 5.5 Differential tests

- For each accepted transformation, the input and output are executed in the
  reference interpreter on the same inputs and compared for the preserved
  observables: result, trap, divergence, volatile and device events,
  and externally observable memory.
- The validator is compared with the pass's own proof record. A pass that
  claims a rule the validator cannot recompute is rejected.
- The pipeline is compared with a no-optimization pipeline on the same
  module. The observables must agree.
- A randomized generator produces valid modules and runs the pipeline under
  a fixed seed and a fixed budget. The seed and the budget are recorded.

### 5.6 Conformance corpus

The Phase 3 corpus contains a positive and a negative case for each pass and
each validation obligation: folding a pure total operation, folding a
trapping operation, removing a dead pure instruction, removing a dead
trapping instruction, eliminating a redundant load, eliminating a load
across a store, fusing a block with a parallel move, inlining a call with a
trap, removing a reachable block, removing an unreachable block, allocating a
register with a clobber, selecting an instruction with a trap mismatch, and
optimizing a layout with a deterministic cost tie. It includes the
pass-obligation rows of the 14 semantics rows and the worked examples from
the pass-interface and translation-validation chapters.

### 5.7 Negative validation

The negative set includes a pass contract with a missing precondition, a
missing postcondition, a missing preserved property, a missing budget, a
missing proof record, a stale checker revision, a proof record that does not
name the input or output, a validator that trusts the optimizer, a
non-deterministic budget, a wall-clock selection, a fold of a trapping
operation, a DCE of a trapping instruction, a load elimination across a
store, an inline that duplicates a trap, a register-allocation clobber, an
instruction-selection trap mismatch, a reachability removal of a reachable
block, a block fusion that breaks a parallel move, and a required failed
validation that was published. Each case records the expected rejection and
the expected retained body.

### 5.8 Performance and resource validation

Phase 3 measures pass time separately from the compile time of the
implementations, records the proof-record size, the validator cost, and the
number of rewrites. It records code bytes, working set, cycles, and tail
latency for the packed-kernel and explicit-tag-kernel comparison. It checks
that a budget exhaustion aborts the search and never selects a different
optimization. It reports estimate and measurement separately. It checks that
the proof-only data is outside the deployed image.

### 5.9 Risks

- The simulation relation may be too weak to catch a real difference.
- The validator may share code with the pass it validates and therefore share
  a defect.
- The cost model may use elapsed time or unstable order.
- A proof record may be treated as evidence after its checker revision
  changes.
- The optional-failure path may publish an unvalidated body.

### 5.10 Rollback

The pipeline profile is part of the cache key. A pass can be removed from a
pipeline without changing the format. An optional failed validation retains
the last checked body. A required failed validation blocks publication. The
artifact and cache layer never replaces a checked body with an unvalidated
one. The v0 path has no pass pipeline and is unaffected.

## 6. Phase 4: ELF64 x86_64 and AArch64, and Wasm

### 6.1 Scope

Phase 4 implements the target backends of
[`18-targets.md`](18-targets.md),
[`19-abi.md`](19-abi.md),
[`20-lowering.md`](20-lowering.md),
[`22-elf64.md`](22-elf64.md), and
[`21-wasm.md`](21-wasm.md). It completes issue
#75 for external ABI, target layout, pointer spaces, field layout, symbol
naming, ownership of variable-size values, failure across boundaries, and
the separation of Wasm Core, WASI Preview 1, and the component target profile.
Phase 4 emits Wasm Core32 and WASI Preview 1. The component target profile
and identity are defined in v1; the component backend and its version-locked
WIT worlds and Canonical ABI are implemented in Phase 7. Until Phase 7 a
component target is rejected with V706, and the completed v1 emits it. There
is no silent fallback from component to Preview 1.

The v1 target set is complete under
[ADR-064](35-decisions.md): `x86_64-unknown-linux-gnu`,
`aarch64-unknown-linux-gnu`, `x86_64-unknown-none`,
`aarch64-unknown-none`, `wasm32-unknown-unknown`, `wasm32-wasi`,
`wasm32-component`, `x86_64-apple-darwin`, `aarch64-apple-darwin`,
`x86_64-pc-windows-msvc`, `aarch64-pc-windows-msvc`, and
`thumbv7m-unknown-none-eabi`. The object format is ELF64 for the Linux and
freestanding x86_64 and AArch64 targets, Wasm for the Wasm targets, Mach-O
for the Apple targets, PE/COFF for the Windows targets, and a raw flash image
for the board target. Phase 4 implements the Linux, freestanding, and Wasm
targets. Phase 7 implements the Mach-O, PE/COFF, board, Thumb, and AAPCS32
targets, the Wasm component backend, and dynamic linking. Relocation models
`static`, `pic`, and `pie`, code models `small` and `large`, the freestanding
flag, the `win64` calling convention, and the AAPCS32 return convention are
checked per target.

Phase 4 makes the target-dependent passes executable: register allocation,
instruction selection, and layout optimization. It implements the internal
`coda` calling convention and the external `c`, `sysv64`, `aapcs64`, and
`win64` conventions; the `win64` convention is exercised by the Phase 7
PE/COFF target. It
implements the platform ABI for each supported target, argument
classification, return registers, stack alignment, callee-saved state, slices
as pointer and unsigned target-sized length in elements, owning transfers
with a context and matching release operation, fallible functions returning a
signed i32 status, output-slot initialization only on success, and no
exception, unwind, suspension, or cancellation across an unprepared frame. A
prepared frame uses the v1 exception or async boundary of Phases 6 and 7. A
trap is terminal and is not an exception.

### 6.2 Dependencies

Phase 4 depends on Phase 3. It depends on the target descriptor, ABI, and
backend chapters, on the complete memory and effect model from Phase 2, and
on issue #75. It depends on issue #17 for the CFG and memory it lowers. It
must not depend on the B0 native backend as its verifier or its IR. It may
compare observables with the B0 native path.

### 6.3 Deliverables

- An ELF64 static backend for x86_64 and AArch64, including ELF headers,
  program headers, section layout, relocation handling, symbol naming,
  entry-point selection, and static linking without libc, CRT, a dynamic
  loader, or a language runtime.
- A Wasm backend for Core32, WASI Preview 1, and the component profile
  identity boundary. Wasm Core uses numeric signatures and linear memory.
  WASI Preview 1 uses explicit wasm32 preview1 imports. The v1 component
  identity is the target descriptor digest plus the WIT world content digest,
  the WIT world version, and the Canonical ABI revision. The Phase 4 backend
  emits Core32 and WASI Preview 1 and rejects component emission with V706.
  The Phase 7 component backend emits a component from version-locked WIT
  worlds and the Canonical ABI. There is no silent fallback from component
  to Preview 1.
- A target validator for ELF headers, load ranges, static linking,
  freestanding dependencies, undefined symbols, and forbidden libraries, and
  a Wasm validator and Wasmtime execution check for Wasm output.
- A Coda translation validator for the v1-to-target lowering, using the
  simulation relation and proof records from Phase 3.
- ABI fixtures for the first native profile: Linux x86_64, little-endian,
  System V AMD64 LP64, fixed 8/16/32/64-bit integers, f32, f64, thin pointers
  in the declared address space, and nonempty C-layout records. Field layout
  is declaration order at the next multiple of alignment; the total size is
  rounded up to the maximum field alignment; padding is ignored in equality
  and zeroed before exporting a serialized image.
- WASI fixtures and component-profile fixtures that exercise the boundary.

### 6.4 Completion criteria

- A verified v1 module emits a static ELF64 image for x86_64 and AArch64 with
  no dynamic loader, no libc, no CRT, and no language runtime. The image's
  exit status, standard output, trap, and divergence match the
  reference interpreter for the same program and inputs.
- A verified v1 module emits a Wasm Core32 module that passes the Wasm
  validator and executes in Wasmtime with the same observables. WASI Preview
  1 emits the required imports and `_start`. A component target identity is
  defined. The Phase 4 backend rejects component emission with V706; the
  Phase 7 backend emits a component from a version-locked WIT world and the
  Canonical ABI. It does not silently fall back to Preview 1.
- Every trap that the interpreter can produce is mapped to the target's observable
  failure. The code is a diagnostic (ADR-071). A trap is terminal. No unwinding
  crosses an unprepared frame.
- The target descriptor is part of module identity and every cache key. A
  target mismatch is a miss, not a semantic match. A feature that the target
  does not support is rejected with V706 or V711.
- A module that does not use runtime dispatch has a fixed target feature set.
  Runtime target feature dispatch is a v1 feature
  (`coda.v1.feature_dispatch`), with per-function feature variants and a
  feature ABI implemented in Phase 6. The module records the variants, the
  runtime check selects a variant, and a feature change is a cache miss. A
  module does not mix feature requirements without declaring the dispatch
  feature.
- The external ABI rejects an incompatible import or export before linking
  whenever signatures are available. An untyped external symbol requires an
  explicit unsafe declaration. A symbol that violates the target ABI is
  rejected.
- Freestanding output satisfies the freestanding contract: no ambient OS,
  no libc, no CRT, no dynamic loader, no hidden initialization, and no
  forbidden helper. A static link alone does not establish the absence of
  libc; the link inputs, archive members, map, relocations, undefined
  symbols, and load headers are inspected.
- The same verified module emits byte-identical ELF64 and Wasm output across
  cold, warm, and post-eviction builds.
- The v0 Wasm output and the v0 compatibility profile are unchanged. The v0
  and v1 Wasm contracts are not conflated: the v0 compiler exports the
  functions named by the v0 module and has no host imports; the B0 Wasm
  backend has its own imports and entry contract.

### 6.5 Differential tests

- The reference interpreter, the ELF64 image, and the Wasm module are
  compared on the same inputs for result, exit status, standard output, trap
  code, and divergence.
- The Coda native path and the B0 native path are compared on shared programs
  for the same observables. A difference is recorded with the program, the
  target, the inputs, and the first differing byte.
- The v1 backend is compared with the v0 Wasm output on the migrated
  overlapping fragment under the v0 output compatibility profile. The bytes
  must match.
- The ABI fixtures compare the generated headers, layout assertions, and
  manifest with the checked peer declarations. The C17 and C++20 reference
  pairs are run for 12 combinations: O0, Os, and O2, each in both roles. An
  incorrect return is detected.
- The 28 ABI scenarios and the 17 freestanding scenarios from issue #75 are
  specification oracles. The `ly_change` signature is tested in both
  directions.
- A thread or future program whose observation depends on interthread
  visibility is compared with the explicit v1 runtime model implemented in
  Phase 6 or reported as `Inconclusive(unsupported_model)`. The
  single-threaded reference interpreter is not an oracle for that observation
  until the v1 thread model lands.

### 6.6 Conformance corpus

The Phase 4 corpus contains the target-descriptor cases, the calling
convention cases, the argument-classification cases, the record-layout cases,
the padding cases, the slice and span cases, the owning-transfer cases, the
status-result cases, the failure-across-boundary cases, the symbol-naming
cases, the ELF header cases, the freestanding link-audit cases, the Wasm
Core cases, the WASI Preview 1 cases, and the component boundary cases. It
includes the v0 Wasm compatibility cases and the 94 v0 and 47 native cases
run through the v0 path unchanged.

### 6.7 Negative validation

The negative set includes an unknown target triple, an unsupported
endianness, an invalid pointer width, an unknown target feature, an
unsupported calling convention, an ABI mismatch, an unsupported target
operation, an invalid address-space mapping, an invalid stack alignment, an
invalid linkage for the object format, a freestanding violation, a target
feature mismatch, an invalid target descriptor field, an unsupported Wasm
profile, an unsupported object format, an invalid relocation model, an
invalid code model, an invalid symbol decoration, an invalid target ABI, a
target layout mismatch, and an unsupported instruction. The Wasm negative set
includes a module that fails validation, a component profile that requires a
Preview 1 import without declaring it, and a silent downgrade attempt. The
ELF negative set includes a dynamic dependency, a hidden CRT object, an
undefined symbol, a forbidden helper, a load range overlap, an oversized
region, and an unsupported relocation.

### 6.8 Performance and resource validation

Phase 4 reports per-root retention, loadable code, constants, initialized
data, zero-fill, noinit, alignment waste, relocations, unwind tables,
symbols, debug sidecars, total file bytes, and peak RAM. It counts data once
in flash and once in RAM where a board profile applies. It counts actual load
ranges and gaps in a raw image and never treats an ELF file length as a ROM
budget. It compares size builds with a matching hand-written peer at
identical target, safety checks, entry policy, and optimization settings. It
treats user byte limits as hard constraints after final linking, including
veneers and padding, and reports a missed limit even if the compiler
predicted success. It records runtime distributions, instructions,
allocations, stack, code duplication, executable bytes, clean builds,
one-function edits, no-op builds, proof edits, peak memory, cache footprint,
and write volume separately, with hardware, versions, workloads, and flags
pinned.

### 6.9 Risks

- A target ABI may be implemented from a mismatched specification.
- The Wasm structurization of an arbitrary CFG may lose parallel edge moves
  or trap order.
- A target may continue after a trap, or lose output written before it.
- A freestanding image may acquire a hidden helper or CRT object.
- The component, WASI, and Core contracts may be conflated.
- A prepared and unprepared frame boundary may be conflated, allowing an
  exception, suspension, or cancellation to cross an unprepared frame.
- The B0 native and Coda native outputs may be compared without equal
  budgets, making the comparison meaningless.

### 6.10 Rollback

Each target is selected by its explicit target descriptor and feature set. A
target backend can be disabled without changing the v1 format. The v0 Wasm
emitter and the B0 native backend remain available. A failed target
validation blocks publication. No output falls back silently to another
target, another profile, or the B0 path.
