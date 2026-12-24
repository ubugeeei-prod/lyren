# Coda Wire v1 Specification

**Status.** Design proposal. The project has no agreed Coda design beyond Wire
v0, and nothing in Wire v1 is implemented. This set proposes that design. It
becomes the project's design only after the review required by
[roles and review](../../../.github/CONTRIBUTING.md#roles-and-review).
Until then "normative" in a chapter status line, and "Accepted" in an ADR,
mean that the text binds the other files of this proposal. They do not mean
that the project has approved it. The exceptions are
[`semantics.md`](semantics.md) and the frozen Wire v0 contract, which describe
existing behavior.

This proposal does not change Wire v0, the v0 reader,
the existing verifier, the existing Wasm emitter, the existing incremental
sessions, the existing RPN front end, or the requirements in
[`semantics.md`](semantics.md). Wire v0 remains the only executable Coda
format in this checkout. Wire v1 is specified here as the complete lowering
target.

**Relationship to the Lyren compiler.** Coda is an IR and backend implemented
in Lyren. It does not read Lyren source and does not compile itself; the Lyren
compiler builds it. Lyren's self-host is contained in `lyren/` and does not
pass through Coda today. Coda beyond Wire v0 is implemented, and the Lyren
compiler is then routed through it, once that compiler handles enough syntax.
The [roadmap entry condition](07-roadmap/implementation-roadmap.md#11-entry-condition-for-wire-v1)
and [integration section 5.2](07-roadmap/lyren-and-b0-integration.md#52-building-with-the-coda-backend)
state the order.

**Authority.** [`MASTER-LEDGER.md`](MASTER-LEDGER.md) fixes every name, type,
instruction, error code, trap code, target, limit, effect, and ADR
identifier used by the chapters in this directory. If a chapter and the
ledger differ in detail, the ledger wins and the chapter is corrected. The
ledger is also the index of the ADR decisions and the file map. This README
is the entry point, the reading guide, and the glossary; it is not a second
source of normative names.

**v1 completeness.** [ADR-064](00-rationale/adr-ledger.md#adr-064-wire-v1-is-the-complete-lyren-015-target-no-required-feature-is-deferred-to-a-later-wire-version)
makes Wire v1 the complete Lyren 0.15 target. SIMD/vector, arbitrary-width
integers, f128, fin, exceptions/unwinding, async/coroutine, effect handlers
and continuations, threads/TLS/channels/blocking, GC, dynamic linking, niche
layouts, core debug, Mach-O/PE/COFF, board/Thumb/AAPCS32, Wasm Component,
fast-math, mutable views, runtime feature dispatch, fail/with attempt, state
regions, arena/stack scopes, and slice/vec/tuple forms are v1 features. The
closed v1 feature set has 30 flags and the closed v1 target set has 12
triples. The detailed chapters implement that scope; a reader that needs the
authoritative names, feature requirements, trap codes, or target profiles
uses [`MASTER-LEDGER.md`](MASTER-LEDGER.md).

**Audience.** Front-end authors who need a checked lowering target, verifier
and interpreter implementers, backend implementers, reviewers who audit
translation validation and publication gates, and readers who need to
distinguish the frozen Wire v0 format from the Wire v1 design.

## 1. Purpose of this specification set

Coda is a standalone, source-language-independent, typed SSA intermediate
representation with an explicit control-flow graph, explicit memory state,
explicit traps, and explicit target metadata. A source front end checks its
own names, types, evidence, ownership, and lifetime obligations, erases what
a machine does not need, and lowers the remaining runtime program to Coda.
Coda then verifies that program, transforms it under validation, and lowers
it to Wasm or to a native object. The specification set exists so that every
one of those steps has one written contract and one observable failure
outcome.

The set defines the following areas, each in its own directory:

1. The rationale, design principles, non-goals, and the full ADR record
   (`00-rationale`).
2. The frozen Wire v0 format and the explicit v0-to-v1 migration policy
   (`01-wire-v0`).
3. The Wire v1 canonical text and binary formats, the complete v1 type system,
   the CFG and SSA rules, the module and symbol rules, and the instruction
   reference for scalar, wide, vector, range, control, aggregate, view,
   collection, and pointer operations (`02-ir-v1`).
4. The memory model, allocation origins, generations, liveness,
   initialization, permissions, provenance, state tokens, certificates,
   the 20-token effect set and general effect rows, atomics, memory profiles,
   threads, channels, async, handlers, failure, regions, GC, exceptions,
   dynamic linking, feature dispatch, and resource contracts
   (`03-memory-and-effects`).
5. The static verifier, the operational semantics, the pass interface, and
   translation validation (`04-verification`).
6. Target descriptors, calling conventions, the ABI, the lowering pipeline,
   the ELF64 backend, the Wasm backend, and the Mach-O, PE/COFF, board,
   Thumb, AAPCS32, and Wasm Component backends (`05-targets-and-abi`).
7. Sessions, cache keys, invalidation, leases, eviction, versioning, the
   LYRA 1.0 artifact container, and security boundaries
   (`06-sessions-and-ops`).
8. The phased implementation roadmap and the Lyren and B0 integration plan
   (`07-roadmap`).
9. Complete worked programs, end-to-end lowering examples, and negative
   verifier examples (`08-cookbook`).

The integration chapters also record the Lyren 0.15 feature coverage matrix
([section 3.10](07-roadmap/lyren-and-b0-integration.md#310-lyren-015-feature-coverage-matrix)),
the v1 lowering contracts
([section 3.11](07-roadmap/lyren-and-b0-integration.md#311-lowering-contracts)),
the effect-row mapping
([section 3.12](07-roadmap/lyren-and-b0-integration.md#312-effect-row-mapping)),
the adapter validation boundary
([section 3.13](07-roadmap/lyren-and-b0-integration.md#313-translation-validation-and-the-adapter-trust-boundary)),
and the build profiles and LTO boundary
([integration section 3.14](07-roadmap/lyren-and-b0-integration.md#314-build-profiles-and-lto),
[roadmap section 7.11](07-roadmap/implementation-roadmap.md#711-build-profiles-and-lto)).

The closed pass set and fixed order are `verify`, `fold-constants`,
`simplify-arithmetic`, `dce`, `load-elimination`, `block-fusion`, `inline`,
`reachability`, `instruction-selection`, `register-allocation`, and
`layout-optimization`. LTO is a build and link layer, not an additional pass.

The specification set is deliberately closed. The type set, instruction
set, opcode set, attribute set, effect set, trap code set, verifier error
code set, target triple set, and feature set are finite. A reader rejects
unknown required semantics before execution, optimization, or publication.
An implementation may add a local convenience, but it may not add a silent
meaning to a Wire v1 construct. New meaning requires a new version, a new
feature flag, and an ADR.

## 2. Relationship to Wire v0, `semantics.md`, and the implementation

### 2.1 Wire v0 is frozen

Wire v0 is the existing JSON format. It has one block per function, `i32`
values, earlier-operand references, checked call arity, a single result, and
the P1 through P9 diagnostics. Its reader, its limits, its raw byte offsets,
its Wasm v1 emitter, and its incremental session behavior are frozen. A v0
reader never accepts a Wire v1 module. A Wire v1 reader may expose a
separate v0 compatibility mode, but that mode runs the v0 rules, reports
P-codes, and must not silently upgrade v0 semantics to v1 semantics. The
normative v0 contract is
[`01-wire-v0/normative-v0.md`](01-wire-v0/normative-v0.md); the migration
rules are
[`01-wire-v0/v0-to-v1-migration.md`](01-wire-v0/v0-to-v1-migration.md).

### 2.2 `semantics.md` remains the execution and validation contract

[`semantics.md`](semantics.md) is the existing contract for scalar
execution, the graph and memory extension, and pass obligations. Its first
section defines current Wire v0. Its graph extension states requirements for
the next internal representation and grants no new v0 encodings. Its pass
obligations state that a proof record names the input and output, rule, side
conditions, simulation relation, and checker revision, and that Wire v0
verification alone establishes none of the later lowering claims. The Wire
v1 chapters expand that contract into concrete grammar, types, instructions,
verifier rules, interpreter transitions, and validators. They do not replace
it and do not weaken it.

### 2.3 The existing implementation

The following paths exist and are the implementation of Wire v0. They are
not changed by this specification set.

| Path | What it is | Status |
| --- | --- | --- |
| [`coda/README.md`](../../README.md) | Wire v0 user guide, limits, P-code table, session description | Existing |
| [`coda/verify.lr`](../../verify.lr) | One-shot Wire v0 verifier; reads one complete JSON module from standard input | Existing |
| [`coda/wire.lr`](../../wire.lr) | Scalar helpers shared with the native sessions | Existing |
| [`coda/native/`](../../native/) | Native sessions, RPN front end, module and instruction helpers | Existing |
| [`coda/examples/poly.json`](../../examples/poly.json) | Wire v0 example input | Existing |
| [`coda/examples/poly.wasm`](../../examples/poly.wasm) | Expected Wasm output for the example | Existing |
| [`coda/.x/spec/semantics.md`](semantics.md) | Execution semantics and pass obligations | Existing |
| [`coda/.x/spec/MASTER-LEDGER.md`](MASTER-LEDGER.md) | Wire v1 name, type, code, target, limit, effect, and ADR ledger | Design proposal |
| [`coda/.x/spec/`](.) | Wire v1 chapters, cookbook, roadmap, and this index | Design proposal |

The v1 verifier, reference interpreter, pass pipeline, translation-validation
checkers, ELF64 backend, Wasm v1 backend, session v1 implementation, and
artifact container implementation are not present in this checkout. They
are implementation work tracked by issues #16, #17, #75, and #76, and by the phases
in [`07-roadmap/implementation-roadmap.md`](07-roadmap/implementation-roadmap.md).

### 2.4 Naming: Coda and Plectra

Coda is the current name. Plectra is the legacy name. The rename direction
in repository history is `plectra/` to `coda/` (commit `1ca47c67`). Some
open issue titles still use Plectra; the specification, the ledger, and this
index use Coda. The naming rules are recorded in ADR-002 and in
[`07-roadmap/lyren-and-b0-integration.md`](07-roadmap/lyren-and-b0-integration.md#7-naming-coda-and-plectra).

### 2.5 What is and is not established here

This specification establishes contracts for the format, verification,
execution, transformation, targets, and storage. It does not establish that
an implementation exists. A module that passes the specified verifier has
been checked against the written rules; a transform that passes the
specified validator has a recomputed obligation; a target image that passes
the specified target checks has passed both Coda checks and target checks.
None of those claims is evidence that Wire v1 is implemented in this
checkout. The roadmap distinguishes specification work from implementation
work for that reason.

## 3. Complete table of contents

The inventory below is the complete file list of `coda/.x/spec/` at the time
this index was written. Every file that exists is listed, and every file
that is listed exists. No chapter is marked planned: each row names a final
file with its role. The word count is the output of `wc -w` for that file at
the measurement point and describes scale, not a frozen contract. This index
is listed as "this file" because a self-referential count would change when
the row was added. The ledger is the authority for normative content; the
word counts are descriptive. Backticked inline paths are relative to the
specification root, `coda/.x/spec/`; Markdown links are relative to the
containing file.

### 3.1 Core index and execution contract

| File | Role | Words |
| --- | --- | ---: |
| [`README.md`](README.md) | This index, reading guide, glossary, and file inventory | this file |
| [`MASTER-LEDGER.md`](MASTER-LEDGER.md) | Authoritative names, types, instructions, error codes, trap codes, targets, limits, effect rows, memory-model summary, ADR index, and file map | 21,369 |
| [`semantics.md`](semantics.md) | Existing execution, graph-extension, and pass-obligation contract | 720 |

### 3.2 `00-rationale`

| File | Role | Words |
| --- | --- | ---: |
| [`00-rationale/design-philosophy.md`](00-rationale/design-philosophy.md) | Position of Coda, final goal, design principles, authority grant model, resource-contract boundary, non-goals, success criteria, terminology, normative language, and issue and ADR alignment | 8,622 |
| [`00-rationale/comparison-with-other-irs.md`](00-rationale/comparison-with-other-irs.md) | Comparison with LLVM IR, Cranelift CLIF, MLIR, QBE, and WebAssembly, with adopted and rejected ideas and reasons | 9,397 |
| [`00-rationale/adr-ledger.md`](00-rationale/adr-ledger.md) | Full ADR records ADR-001 through ADR-068 with context, decision, consequences, and rejected alternatives | 39,705 |

### 3.3 `01-wire-v0`

| File | Role | Words |
| --- | --- | ---: |
| [`01-wire-v0/normative-v0.md`](01-wire-v0/normative-v0.md) | Frozen Wire v0 schema, names, numbers, values, limits, diagnostics, scalar execution, Wasm output, native sessions, and the v0/v1 boundary | 5,658 |
| [`01-wire-v0/v0-to-v1-migration.md`](01-wire-v0/v0-to-v1-migration.md) | Migration policy, reader selection, module and effect mapping, diagnostic and session mapping, Wasm compatibility, limits, tests, and procedure | 5,441 |

### 3.4 `02-ir-v1`

| File | Role | Words |
| --- | --- | ---: |
| [`02-ir-v1/wire-format.md`](02-ir-v1/wire-format.md) | Canonical text and binary grammar, lexical rules, section payloads, reader and writer algorithms, version and feature flags, limits, round-trip properties, and worked example | 21,619 |
| [`02-ir-v1/type-system.md`](02-ir-v1/type-system.md) | Primitive, vector, wide, range, view, handle, pointer, linear, unit, never, function, and aggregate types; effect rows; structural equality; aliases; layout; signatures; linear placement; and V3xx diagnostics | 17,354 |
| [`02-ir-v1/cfg-and-ssa.md`](02-ir-v1/cfg-and-ssa.md) | Module, function, and body structure; basic blocks; block parameters; SSA; dominance; edge arguments; phi comparison; terminators; unreachable blocks; multiple results; and V4xx diagnostics | 9,206 |
| [`02-ir-v1/instructions-scalar.md`](02-ir-v1/instructions-scalar.md) | Constants, addresses, selection, integer arithmetic and bit operations, wide and `f128` and range forms, overflow results, comparisons, floating-point operations, conversions, and vector and mask instructions | 8,251 |
| [`02-ir-v1/instructions-control.md`](02-ir-v1/instructions-control.md) | Direct and indirect calls, branches, switch, return, trap, unreachable, diverge, tail calls, threads, channels, async, handlers, fail, exceptions, dynamic linking, feature dispatch, trap code table, and V5xx diagnostics | 9,464 |
| [`02-ir-v1/instructions-aggregate.md`](02-ir-v1/instructions-aggregate.md) | Struct, array, enum, niche, and tuple construction, extraction, insertion, tag and payload operations, aggregate select, view and collection operations, and V5xx diagnostics | 5,889 |
| [`02-ir-v1/instructions-pointer.md`](02-ir-v1/instructions-pointer.md) | Address spaces, pointer types, null, provenance, address-of, pointer arithmetic, pointer difference, integer conversions, address-space casts, bitcasts, vector memory, view memory, GC, TLS, and region memory | 6,195 |
| [`02-ir-v1/modules-and-symbols.md`](02-ir-v1/modules-and-symbols.md) | Module structure, features, identity, target descriptor, memory profile, type aliases, sync, effect, region, exception, thread-local, dynamic, and dispatch declarations, globals, imports, exports, functions, symbol resolution, and module validation | 11,654 |

### 3.5 `03-memory-and-effects`

| File | Role | Words |
| --- | --- | ---: |
| [`03-memory-and-effects/memory-model.md`](03-memory-and-effects/memory-model.md) | Addresses and address spaces, pointers, origins and generations, liveness, initialized byte ranges, authority grants, provenance, alignment, validity, memory state, access rules, V6xx diagnostics, examples, and implementation notes | 9,916 |
| [`03-memory-and-effects/state-tokens-and-linearity.md`](03-memory-and-effects/state-tokens-and-linearity.md) | State and certificate tokens, linear values, the linearity judgment, branch and join, split and merge, certificate ordering, synchronization trust boundaries, state-pure functions, V6xx diagnostics, examples, and pass obligations | 9,879 |
| [`03-memory-and-effects/instructions-memory.md`](03-memory-and-effects/instructions-memory.md) | Allocation, free, load, store, copy, fill, atomic access, fence, trace, disjointness certificates, state split and merge, examples, and pass obligations | 8,432 |
| [`03-memory-and-effects/effects-and-concurrency.md`](03-memory-and-effects/effects-and-concurrency.md) | Effect tokens and rows, atomics, volatile and MMIO, trace, sync declarations, memory profiles, resource contracts, threads, channels, async, handlers, fail, regions, GC, exceptions, dynamic linking, feature dispatch, concurrency and split/merge, ownership, V6xx diagnostics, examples, and pass obligations | 18,267 |

### 3.6 `04-verification`

| File | Role | Words |
| --- | --- | ---: |
| [`04-verification/static-verifier.md`](04-verification/static-verifier.md) | What the verifier establishes, diagnostic format, check order, v0 P1-P9 compatibility, V1xx through V8xx rules including V630-V651 and V720-V739, reader and writer validation, verifier and interpreter boundary, and rejection examples | 23,247 |
| [`04-verification/operational-semantics.md`](04-verification/operational-semantics.md) | Execution model, interpreter state, transition rules for values, memory, calls, and terminators, threads, async, handlers, GC, exceptions, fuel and limits, determinism, relation to Wire v0 scalar semantics, and examples | 16,454 |
| [`04-verification/pass-interface.md`](04-verification/pass-interface.md) | Closed pass set, pipeline order, `PassContract` schema, preconditions and postconditions, preserved observable properties, cost model, optimization budgets, summary and LTO identity, determinism, failure policy, artifact integration, and examples | 6,273 |
| [`04-verification/translation-validation.md`](04-verification/translation-validation.md) | Simulation relation, origin injection, proof record schema, independent validator, validation obligations by pass, fallback and publication policy, trust model, metadata, and examples | 6,716 |

### 3.7 `05-targets-and-abi`

| File | Role | Words |
| --- | --- | ---: |
| [`05-targets-and-abi/target-descriptor.md`](05-targets-and-abi/target-descriptor.md) | Descriptor fields, the 12 closed v1 target profiles, address spaces, calling conventions, target features, object formats, relocation and code models, freestanding, Wasm, component, and board profiles, entry symbols, complete target identity sequence, component and board identity, cache key, V7xx diagnostics, and examples | 14,019 |
| [`05-targets-and-abi/abi-and-calling-convention.md`](05-targets-and-abi/abi-and-calling-convention.md) | Boundary model, convention set, linear tokens at boundaries, internal `coda` convention and internal ABI version 1, the 42-byte `CABI` record, `CABX` extension records, external conventions, argument classification, aggregate and span passing, binding writeability, callbacks, status protocol, ownership, freestanding boundaries, exception, GC, dynamic, and feature-dispatch ABI, mismatch diagnostics, and examples | 20,627 |
| [`05-targets-and-abi/lowering-pipeline.md`](05-targets-and-abi/lowering-pipeline.md) | Verification, legalization, calling-convention lowering, instruction selection before register allocation, stack frames, call sequences, relocation, emission, ABI version record, LTO boundary, debug and source-map artifacts, cost and budgets, translation validation, and examples | 18,361 |
| [`05-targets-and-abi/backend-elf64.md`](05-targets-and-abi/backend-elf64.md) | ELF64 output for x86_64 and AArch64: headers, sections, symbol tables, relocations, static executable layout, freestanding profile, stack rules, instruction selection, linking, V7xx diagnostics, and examples | 14,242 |
| [`05-targets-and-abi/backend-wasm.md`](05-targets-and-abi/backend-wasm.md) | Wasm Core32, WASI Preview 1, and v1 Component profiles, ABI version record, binary structure, types, memory, imports and exports, call lowering, state token erasure, trap lowering, floating-point semantics, WASI, WIT and Canonical ABI, relation to the v0 emitter, diagnostics, and examples | 14,255 |
| [`05-targets-and-abi/backend-future.md`](05-targets-and-abi/backend-future.md) | v1 Mach-O, PE/COFF, board, Thumb, and AAPCS32 backends | 10,512 |

### 3.8 `06-sessions-and-ops`

| File | Role | Words |
| --- | --- | ---: |
| [`06-sessions-and-ops/sessions-and-caching.md`](06-sessions-and-ops/sessions-and-caching.md) | Session model, v0 API and counters, v0 cache key and eviction, v0 in-place edit and rollback, v1 session architecture, 20-field v1 cache key with target/ABI/feature metadata, summary and LTO identity, invalidation, eviction, leases, artifact container use, determinism and limits, and v0/v1 API separation | 7,028 |
| [`06-sessions-and-ops/versioning-and-security.md`](06-sessions-and-ops/versioning-and-security.md) | Version axes, v0 and v1 versioning, the complete target and ABI axes, LYRA 1.0 container, source maps, compatibility, untrusted input validation, trust boundaries, remote cache trust, sandboxing, hash trust, limits, and error handling | 9,477 |

### 3.9 `07-roadmap`

| File | Role | Words |
| --- | --- | ---: |
| [`07-roadmap/implementation-roadmap.md`](07-roadmap/implementation-roadmap.md) | Phases 0 through 7, build profiles and LTO table, dependencies, deliverables, completion criteria, differential tests, conformance corpus, negative validation, performance validation, risks, rollback, issue mapping, acceptance corpus strategy, gates, and risk register | 18,130 |
| [`07-roadmap/lyren-and-b0-integration.md`](07-roadmap/lyren-and-b0-integration.md) | Position and invariants, stage map, lowering contract, Lyren 0.15 feature coverage matrix, lowering contracts, effect-row mapping, adapter validation boundary, build profiles and LTO, B0 downgrade, self-hosting and reproducibility, issue resolution for #16, #17, #75, and #76, naming, consistency with the toolchain contract, validation plan, and risks | 16,358 |

### 3.10 `08-cookbook`

| File | Role | Words |
| --- | --- | ---: |
| [`08-cookbook/examples-basics.md`](08-cookbook/examples-basics.md) | v0 and v1 arithmetic, recursion, branches, loops, multiple results, direct and indirect calls, switches, traps, divergence, and a verification checklist | 8,596 |
| [`08-cookbook/examples-memory-and-effects.md`](08-cookbook/examples-memory-and-effects.md) | Allocation, store, load, free, copy, fill, branch transfer, control-flow join intersection, certificates, state split and merge union, synchronization, atomics, fences, volatile and MMIO, traps, and effect declarations | 9,982 |
| [`08-cookbook/examples-end-to-end.md`](08-cookbook/examples-end-to-end.md) | Lyren source, erased runtime function, complete Coda IR v1 module, verification, ABI and physical signature, binding writeability boundary, pass pipeline and proof record, Wasm lowering, x86_64 lowering, results, and ownership erasure | 5,170 |
| [`08-cookbook/examples-negative-verifier.md`](08-cookbook/examples-negative-verifier.md) | The two diagnostic namespaces, Wire v0 P1 through P9 examples, and Wire v1 V-code examples for V116, V201, V300, V302, V310, V314, V316, V318, V403, V408, V410, V412, V418, V600, V601, V602, V604, V605, V607, V608, V610, V611, V612, V613, V614, V618, V619, V622, V624, V625, V700, V704, V708, V712, V812, and V815 | 21,877 |

## 4. Reading guides

Each course is a reading order, not a prerequisite tree. A reader may enter
at any course. The shortest course gives the mental model; the other courses
add the contract that a particular role must apply.

### 4.1 Shortest course

Read these five files in order. This course gives the position, the names,
the core IR, the format, and the verification gate.

1. [`00-rationale/design-philosophy.md`](00-rationale/design-philosophy.md):
   read sections 1, 2, 3, 4, and 6. You will be able to state what Coda is,
   what it is not, and why verification gates execution, optimization, and
   publication.
2. [`MASTER-LEDGER.md`](MASTER-LEDGER.md): read sections 1 through 10. You
   will see the closed type set, the complete instruction set, the effect
   set, the trap code set, and the verifier error code set. This is the file
   to return to when a chapter uses a name you do not recognize.
3. [`02-ir-v1/cfg-and-ssa.md`](02-ir-v1/cfg-and-ssa.md): read sections 1
   through 4 and section 7. You will see the module, function, block,
   block-parameter, SSA, dominance, and terminator rules that replace phi
   nodes.
4. [`02-ir-v1/wire-format.md`](02-ir-v1/wire-format.md): read sections 1
   through 5 and section 9. You will see why Wire v1 has canonical text and
   binary forms and why JSON is not a v1 encoding.
5. [`04-verification/static-verifier.md`](04-verification/static-verifier.md):
   read sections 1, 2, and 3. You will see what the verifier establishes,
   what a diagnostic looks like, and the order in which failures are
   reported.

After this course, read one complete program from
[`08-cookbook/examples-basics.md`](08-cookbook/examples-basics.md) and trace
it against the rules you have read.

### 4.2 IR beginner course

This course builds the IR from values to modules. Read the files in this
order.

1. [`00-rationale/design-philosophy.md`](00-rationale/design-philosophy.md):
   sections 1, 3, 4, and 6.
2. [`00-rationale/comparison-with-other-irs.md`](00-rationale/comparison-with-other-irs.md):
   sections 1, 2, 3, 6, and 7. The comparison shows why Coda rejects
   `undef`, `poison`, `freeze`, no-wrap flags, `inbounds`, implicit alias
   assumptions, and open-world dialects.
3. [`02-ir-v1/type-system.md`](02-ir-v1/type-system.md): sections 1 through
   13. The three-stage sections give an intuition, formal rules, and
   examples for each type category.
4. [`02-ir-v1/cfg-and-ssa.md`](02-ir-v1/cfg-and-ssa.md): sections 1 through
   9. Pay particular attention to section 5 (simultaneous edge assignment)
   and section 8 (unreachable blocks).
5. [`02-ir-v1/instructions-scalar.md`](02-ir-v1/instructions-scalar.md):
    sections 1 through 12.
6. [`02-ir-v1/instructions-aggregate.md`](02-ir-v1/instructions-aggregate.md):
    sections 1 through 11.
7. [`02-ir-v1/instructions-pointer.md`](02-ir-v1/instructions-pointer.md):
    sections 1 through 6.
8. [`02-ir-v1/instructions-control.md`](02-ir-v1/instructions-control.md):
    sections 1 through 7.
9. [`02-ir-v1/modules-and-symbols.md`](02-ir-v1/modules-and-symbols.md):
   sections 1 through 11.
10. [`02-ir-v1/wire-format.md`](02-ir-v1/wire-format.md): sections 1
    through 5 and section 9.
11. [`08-cookbook/examples-basics.md`](08-cookbook/examples-basics.md):
    sections 1 through 11.
12. [`04-verification/operational-semantics.md`](04-verification/operational-semantics.md):
    sections 1 through 5.

A useful exercise after step 9 is to write a small function with a loop, a
block parameter, a switch, and a trap, then check it against the V4xx and
V5xx rules. A useful exercise after step 11 is to change one instruction in
a cookbook example and predict the verifier rejection before reading the
negative examples.

### 4.3 Implementer course

This course follows the implementation order: format, verifier, interpreter,
passes, targets, sessions.

1. [`MASTER-LEDGER.md`](MASTER-LEDGER.md): sections 1 through 17.
2. [`02-ir-v1/wire-format.md`](02-ir-v1/wire-format.md): the complete file.
   The canonical reader and writer rules are in sections 8, 15, 16, and 20.
3. [`02-ir-v1/cfg-and-ssa.md`](02-ir-v1/cfg-and-ssa.md): the complete file.
4. [`04-verification/static-verifier.md`](04-verification/static-verifier.md):
   the complete file. Implement the check order of section 3 first; a
   verifier that reports a later failure before an earlier one is
   nonconforming even if both failures are real.
5. [`04-verification/operational-semantics.md`](04-verification/operational-semantics.md):
   the complete file. The reference interpreter is the oracle for valid
   programs; the verifier is the oracle for invalid programs.
6. [`04-verification/pass-interface.md`](04-verification/pass-interface.md)
   and
   [`04-verification/translation-validation.md`](04-verification/translation-validation.md):
   the complete files. Implement the pass set as the closed sequence in
   `pass-interface.md` section 1.
7. [`05-targets-and-abi/target-descriptor.md`](05-targets-and-abi/target-descriptor.md),
   [`05-targets-and-abi/abi-and-calling-convention.md`](05-targets-and-abi/abi-and-calling-convention.md),
   and
   [`05-targets-and-abi/lowering-pipeline.md`](05-targets-and-abi/lowering-pipeline.md):
   the complete files.
8. [`05-targets-and-abi/backend-elf64.md`](05-targets-and-abi/backend-elf64.md)
   and
   [`05-targets-and-abi/backend-wasm.md`](05-targets-and-abi/backend-wasm.md)
   and
   [`05-targets-and-abi/backend-future.md`](05-targets-and-abi/backend-future.md):
   the complete files.
9. [`06-sessions-and-ops/sessions-and-caching.md`](06-sessions-and-ops/sessions-and-caching.md)
   and
   [`06-sessions-and-ops/versioning-and-security.md`](06-sessions-and-ops/versioning-and-security.md):
   the complete files.
10. [`07-roadmap/implementation-roadmap.md`](07-roadmap/implementation-roadmap.md):
    use the phase gates to decide what is finished.

The v0 implementation must keep working through all of this. Build and test
the v0 verifier, compiler, RPN front end, and sessions exactly as
[`coda/README.md`](../../README.md) describes. Do not change v0 bytes or
P-codes to make a v1 test pass.

### 4.4 Auditor course

This course is for a reader who must check trust boundaries, proof records,
and publication gates.

1. [`00-rationale/adr-ledger.md`](00-rationale/adr-ledger.md): read the
   "How to read this ledger" section and ADR-010, ADR-011, ADR-020,
   ADR-040, ADR-041, ADR-042, ADR-043, ADR-046, ADR-052, and ADR-053; then
   read ADR-056 through ADR-068 for the authority, internal ABI, feature
   coverage, LTO, suspension, certificate, writeability, adapter validation,
   effect-row, linear-handle, GC/exception, and target/ABI decisions.
2. [`00-rationale/design-philosophy.md`](00-rationale/design-philosophy.md):
   sections 3.1, 3.2, 3.3, 3.4, 3.8, 3.9, 3.10, 4, 5, 7, 8, and 9.
3. [`semantics.md`](semantics.md): the complete file. The last section is
   the boundary between the existing v0 verification and later lowering
   claims.
4. [`04-verification/static-verifier.md`](04-verification/static-verifier.md):
   sections 1, 2, 3, 14, 15, 16, and 17 through 25.
5. [`04-verification/operational-semantics.md`](04-verification/operational-semantics.md):
   sections 1, 2, 5, 6, 7, and 9 through 18.
6. [`04-verification/translation-validation.md`](04-verification/translation-validation.md):
   the complete file. Check the proof record schema, the independent
   validator, the trust model, and the fallback and publication policy.
7. [`06-sessions-and-ops/versioning-and-security.md`](06-sessions-and-ops/versioning-and-security.md):
   the complete file. Check the untrusted input, trust boundary, remote
   cache trust, sandboxing, and hash trust rules.
8. [`06-sessions-and-ops/sessions-and-caching.md`](06-sessions-and-ops/sessions-and-caching.md):
   sections 7 through 12.
9. [`07-roadmap/implementation-roadmap.md`](07-roadmap/implementation-roadmap.md):
   sections 1, 9, 10, 11, 12, and 13.

An audit should treat the verifier, the reference interpreter, the
translation validators, and the artifact reader as a trusted base with
separate obligations. A hash is an integrity check, not a proof of type
safety, proof validity, or execution safety.

### 4.5 Wire v0 compatibility course

This course is for a reader who must preserve the frozen v0 behavior while
adding a v1 path.

1. [`coda/README.md`](../../README.md): the complete file. The P1 through P9
   table, the limits, and the session description are the v0 user contract.
2. [`01-wire-v0/normative-v0.md`](01-wire-v0/normative-v0.md): the
   complete file.
3. [`01-wire-v0/v0-to-v1-migration.md`](01-wire-v0/v0-to-v1-migration.md):
   the complete file.
4. [`04-verification/static-verifier.md`](04-verification/static-verifier.md):
   section 4 (v0 P1-P9 compatibility) and section 14.
5. [`06-sessions-and-ops/sessions-and-caching.md`](06-sessions-and-ops/sessions-and-caching.md):
   sections 1 through 6 (v0 session model, API, counters, cache key,
   in-place edit, limits) and section 12 (v0/v1 API separation).
6. [`semantics.md`](semantics.md): sections 1 and 2.
7. [`08-cookbook/examples-negative-verifier.md`](08-cookbook/examples-negative-verifier.md):
   sections 1 and 2.

The compatibility invariants are: a v0 reader never accepts a v1 module; a
v1 reader may expose a separate v0 compatibility mode; that mode uses v0
rules, v0 limits, v0 offsets, and P-codes; a v0 cache entry is not a v1
content object; and a v1 session update never silently upgrades v0 JSON to
v1 semantics.

### 4.6 Direct routes to specialized concepts

| Concept | First read | Formal rule | Worked example |
| --- | --- | --- | --- |
| Block parameter | [CFG section 2.1](02-ir-v1/cfg-and-ssa.md#21-intuition) | [CFG section 2.2](02-ir-v1/cfg-and-ssa.md#22-formal-rules) | [CFG section 2.3](02-ir-v1/cfg-and-ssa.md#23-examples) |
| Dominance | [CFG section 4.1](02-ir-v1/cfg-and-ssa.md#41-intuition) | [CFG section 4.2](02-ir-v1/cfg-and-ssa.md#42-formal-rules) | [CFG section 4.3](02-ir-v1/cfg-and-ssa.md#43-examples) |
| State token | [State tokens section 2](03-memory-and-effects/state-tokens-and-linearity.md#2-intuition) | [State tokens section 3.1](03-memory-and-effects/state-tokens-and-linearity.md#31-state-token) | [State tokens section 10](03-memory-and-effects/state-tokens-and-linearity.md#10-examples) |
| Provenance | [Memory model section 2](03-memory-and-effects/memory-model.md#2-intuition) | [Memory model section 3.6](03-memory-and-effects/memory-model.md#36-provenance) | [Memory model section 6.10](03-memory-and-effects/memory-model.md#610-pointer-round-trip) |
| Simulation relation | [Translation validation section 1.1](04-verification/translation-validation.md#11-modules-configurations-and-observations) | [Translation validation section 1.3](04-verification/translation-validation.md#13-the-relation) | [Translation validation section 8.1](04-verification/translation-validation.md#81-positive-validated-folding) |
| Calling convention | [ABI section 1](05-targets-and-abi/abi-and-calling-convention.md#1-boundary-model) | [ABI section 2](05-targets-and-abi/abi-and-calling-convention.md#2-convention-set-and-resolution) | [ABI section 19](05-targets-and-abi/abi-and-calling-convention.md#19-examples) |
| Authority grant | [Memory model section 2](03-memory-and-effects/memory-model.md#2-intuition) | [Memory model section 3.5](03-memory-and-effects/memory-model.md#35-permissions-and-authority) | [State tokens section 10.3](03-memory-and-effects/state-tokens-and-linearity.md#103-correct-join-with-permission-intersection) |
| Internal ABI version | [ABI section 2.1](05-targets-and-abi/abi-and-calling-convention.md#21-internal-abi-version-and-abi-version-record) | [ABI section 2.1](05-targets-and-abi/abi-and-calling-convention.md#21-internal-abi-version-and-abi-version-record) | [ABI section 19](05-targets-and-abi/abi-and-calling-convention.md#19-examples) |
| Binding writeability | [ABI section 8](05-targets-and-abi/abi-and-calling-convention.md#8-slices-spans-owned-spans-and-mutable-views) | [ABI section 8.4](05-targets-and-abi/abi-and-calling-convention.md#84-binding-record-and-writeability) | [integration section 3.11](07-roadmap/lyren-and-b0-integration.md#311-lowering-contracts) |
| LTO profile | [Integration section 3.14](07-roadmap/lyren-and-b0-integration.md#314-build-profiles-and-lto) | [Roadmap section 7.11](07-roadmap/implementation-roadmap.md#711-build-profiles-and-lto) | [Sessions section 8.1](06-sessions-and-ops/sessions-and-caching.md#81-summary-lto-and-specialization-identity) |
| Feature coverage matrix | [Integration section 3.10](07-roadmap/lyren-and-b0-integration.md#310-lyren-015-feature-coverage-matrix) | [Integration section 3.11](07-roadmap/lyren-and-b0-integration.md#311-lowering-contracts) | [Roadmap Phase 5](07-roadmap/implementation-roadmap.md#7-phase-5-sessions-artifacts-versioning-lyren-lowering-coda-backend) |
| Adapter validation boundary | [Integration section 3.13](07-roadmap/lyren-and-b0-integration.md#313-translation-validation-and-the-adapter-trust-boundary) | [Translation validation section 1](04-verification/translation-validation.md#1-simulation-relation) | [ADR-063](00-rationale/adr-ledger.md#adr-063-coda-translation-validation-covers-coda-passes-the-adapter-has-separate-validation-obligations) |

## 5. Glossary

Each entry gives a short definition and three links: an intuition, a formal
rule or definition, and a worked example. Where a source file has no
heading named "Intuition", "Formal", or "Examples", the link names the
section that plays that role. The definitions in the master ledger and in
the linked chapter are authoritative; the sentence here is a guide.

- **Coda** — A standalone, source-language-independent typed SSA intermediate
  representation with an explicit CFG, explicit memory state, explicit traps,
  and explicit target metadata; Wire v1 is its current specification and
  Wire v0 its frozen predecessor. Intuition:
  [design philosophy section 1.1](00-rationale/design-philosophy.md#11-what-coda-is).
  Formal: [master ledger section 1](MASTER-LEDGER.md#1-scope-and-versioning).
  Examples:
  [design philosophy section 6.1](00-rationale/design-philosophy.md#61-core-terms).
- **Wire v0** — The frozen JSON encoding with one block per function, `i32`
  values, earlier-operand references, a single result, and P1 through P9
  diagnostics. Intuition:
  [design philosophy section 1.3](00-rationale/design-philosophy.md#13-wire-v0-wire-v1-and-current-status).
  Formal: [Wire v0 section 1](01-wire-v0/normative-v0.md#1-module-schema).
  Examples:
  [Wire v0 section 7](01-wire-v0/normative-v0.md#7-scalar-execution-semantics).
- **Wire v1** — The canonical text and binary encoding for typed SSA with a
  CFG, block parameters, memory state tokens, traps, and target metadata;
  JSON is not a v1 encoding. Intuition:
  [design philosophy section 1.3](00-rationale/design-philosophy.md#13-wire-v0-wire-v1-and-current-status).
  Formal:
  [wire format section 4](02-ir-v1/wire-format.md#4-module-text-grammar).
  Examples:
  [wire format section 21](02-ir-v1/wire-format.md#21-worked-example).
- **Plectra** — The legacy name of Coda. The rename direction in repository
  history is `plectra/` to `coda/` (commit `1ca47c67`); the specification
  uses Coda while some open issue titles still use Plectra. Intuition:
  [design philosophy section 6.3](00-rationale/design-philosophy.md#63-resolved-distinctions).
  Formal:
  [ADR-002](00-rationale/adr-ledger.md#adr-002-the-current-name-is-coda-plectra-is-the-legacy-name).
  Examples:
  [Lyren integration section 7](07-roadmap/lyren-and-b0-integration.md#7-naming-coda-and-plectra).
- **Module** — A closed compilation unit named `@name` in the text form (a
  string validated as an identifier in the binary form); the module name is
  an identifier, not a module symbol, and is part of the module identity. A
  module contains exactly one target descriptor, exactly one memory profile,
  and declarations of types, syncs, globals, imports, functions, exports,
  effects, regions, exceptions, thread-locals, dynamic imports and exports,
  dispatches, and debug records. Intuition:
  [CFG section 1.1](02-ir-v1/cfg-and-ssa.md#11-intuition). Formal:
  [modules and symbols section 2](02-ir-v1/modules-and-symbols.md#2-module-structure).
  Examples:
  [modules and symbols section 12.1](02-ir-v1/modules-and-symbols.md#121-a-complete-module).
- **Function** — A named typed body with ordered parameters and results, a
  calling convention, an effect row over the closed 20-token set, optional
  inline, `requires`, `unwind`, and resource attributes, and one or more
  basic blocks. A function has no linkage or
  visibility field: every function is module-internal unless it is exported,
  an exported function is external with default visibility, every import is
  external, and only globals carry linkage and visibility. If the function
  has state effects, its first parameter is `state` and its last result is
  `state`. Intuition:
  [CFG section 1.1](02-ir-v1/cfg-and-ssa.md#11-intuition). Formal:
  [modules and symbols section 9](02-ir-v1/modules-and-symbols.md#9-functions).
  Examples:
  [CFG section 1.3](02-ir-v1/cfg-and-ssa.md#13-examples).
- **Basic block** — A labeled sequence of non-terminator instructions with
  zero or more typed block parameters and exactly one terminator. Intuition:
  [CFG section 2.1](02-ir-v1/cfg-and-ssa.md#21-intuition). Formal:
  [CFG section 2.2](02-ir-v1/cfg-and-ssa.md#22-formal-rules). Examples:
  [CFG section 2.3](02-ir-v1/cfg-and-ssa.md#23-examples).
- **Block parameter** — A typed parameter of a block supplied positionally
  by every incoming edge; it replaces phi nodes, and all edge operands are
  evaluated simultaneously before any successor parameter is assigned.
  Intuition:
  [CFG section 2.1](02-ir-v1/cfg-and-ssa.md#21-intuition). Formal:
  [CFG section 2.2](02-ir-v1/cfg-and-ssa.md#22-formal-rules). Examples:
  [CFG section 2.3](02-ir-v1/cfg-and-ssa.md#23-examples). Comparison with
  phi nodes:
  [CFG section 6](02-ir-v1/cfg-and-ssa.md#6-block-parameters-compared-with-phi-nodes).
- **Terminator** — The single instruction that ends a block and transfers
  control or terminates execution: `br`, `jmp`, `switch`, `return`, `trap`,
  `unreachable`, `diverge`, `tailcall`, `tailcall_indirect`, `fail`, `throw`,
  or `resume_unwind`. Intuition:
  [CFG section 7.1](02-ir-v1/cfg-and-ssa.md#71-intuition). Formal:
  [control instructions section 4](02-ir-v1/instructions-control.md#4-terminators).
  Examples:
  [CFG section 7.3](02-ir-v1/cfg-and-ssa.md#73-examples).
- **SSA** — Static single assignment: each local value is defined once,
  local value names are unique within a function across all blocks, and
  every use is dominated by its definition or bound by a block parameter.
  Intuition:
  [CFG section 3.1](02-ir-v1/cfg-and-ssa.md#31-intuition). Formal:
  [CFG section 3.2](02-ir-v1/cfg-and-ssa.md#32-formal-rules). Examples:
  [CFG section 3.3](02-ir-v1/cfg-and-ssa.md#33-examples).
- **Dominance** — A definition dominates a use when every path from the
  entry block to the use passes through the definition; a use must be
  dominated by its definition. Intuition:
  [CFG section 4.1](02-ir-v1/cfg-and-ssa.md#41-intuition). Formal:
  [CFG section 4.2](02-ir-v1/cfg-and-ssa.md#42-formal-rules). Examples:
  [CFG section 4.3](02-ir-v1/cfg-and-ssa.md#43-examples).
- **Linear type** — A type whose values must be used exactly once on every
  execution path that continues; the linear types are `state`, `cert`,
  `region<@r>`, `future<R, T>`, `task<R, T>`, `thread<R, T>`, `cont<A, B>`,
  `handler<H>`, and `handler_scope`.
  Intuition:
  [type system section 4.1](02-ir-v1/type-system.md#41-intuition). Formal:
  [type system section 4.2](02-ir-v1/type-system.md#42-formal-rules).
  Examples:
  [type system section 4.3](02-ir-v1/type-system.md#43-examples). Linearity
  judgment:
  [state tokens section 4](03-memory-and-effects/state-tokens-and-linearity.md#4-linearity-judgment).
- **State token** — A linear value of type `state` that orders memory and
  effect steps: each stateful instruction consumes one state and produces
  one, and branch edges transfer it exclusively. A function with one or more
  state effects has exactly one `state` parameter, first, and exactly one
  `state` result, last; a function with no state effect has neither.
  A control-flow join intersects the authority grant sets of the incoming
  paths, while `state_merge` unions the grants of a matching split or sync;
  neither operation can mint authority.
  Intuition:
  [state tokens section 2](03-memory-and-effects/state-tokens-and-linearity.md#2-intuition).
  Formal:
  [state tokens section 3.1](03-memory-and-effects/state-tokens-and-linearity.md#31-state-token).
  Examples:
  [state tokens section 10](03-memory-and-effects/state-tokens-and-linearity.md#10-examples).
- **Cert** — A linear value of type `cert` produced by `cert_disjoint` and
  consumed by `state_split`; it witnesses a disjointness claim that the
  verifier checks. The result of `cert_disjoint` must be consumed by a
  `state_split` in the same block, with no state-consuming or state-producing
  instruction between them; a certificate passed through a block parameter or
  edge is V606. `state_split` has no runtime trap. Intuition:
  [type system section 4.1](02-ir-v1/type-system.md#41-intuition). Formal:
  [state tokens section 3.2](03-memory-and-effects/state-tokens-and-linearity.md#32-certificate-token).
  Examples:
  [state tokens section 10](03-memory-and-effects/state-tokens-and-linearity.md#10-examples).
- **Effect** — A declared observable capability drawn from the closed set of
  16 state effects (`read`, `write`, `alloc`, `free`, `external`, `sync`,
  `atomic`, `volatile`, `mmio`, `trace`, `blocking`, `async`, `gc`, `region`,
  `dynamic`, `handler`) and 4 control effects (`trap`, `diverge`, `fail`,
  `throw`); a function's effect row must cover the effects of every
  instruction and call in its body. An instruction whose Traps column is
  non-empty, including the `trap` and `unreachable` terminators, contributes
  `trap`, and a call contributes the callee's control effects and effect row.
  With `coda.v1.effect_rows`, the effect position is a general row of tokens,
  parameterized operation items, declared operation items, and an optional
  tail variable with an allowance. The closed Coda effect row is an
  over-approximation of runtime operations and does not replace source
  effect-row checking.
  Intuition:
  [design philosophy section 3.3](00-rationale/design-philosophy.md#33-explicit-memory-state-token-and-effect).
  Formal:
  [effects and concurrency section 2](03-memory-and-effects/effects-and-concurrency.md#2-effect-tokens).
  Examples:
  [effects and concurrency section 12.1](03-memory-and-effects/effects-and-concurrency.md#121-effect-declaration-and-coverage).
- **Feature** — A member of the closed 30-flag v1 module feature set from
  `coda.v1.core` through `coda.v1.exceptions`. A feature is required when the
  module uses a construct belonging to it; a reader must understand every
  declared feature. Target features are a separate per-architecture set in
  the target descriptor. Formal:
  [master ledger section 15](MASTER-LEDGER.md#15-versioning-and-feature-flags).
  Examples:
  [wire format section 17.2](02-ir-v1/wire-format.md#172-module-feature-set).
- **Effect row** — A finite set of built-in tokens, parameterized operation
  items (`fail<T>`, `throw<T>`, `state<@r>`), declared operation items
  (`@op<T...>`), and an optional tail variable, with an optional closed
  allowance on each variable. Rows combine by union; function types are
  covariant in the row; a handler subtracts explicit items only. The feature
  is `coda.v1.effect_rows`. Formal:
  [effects and concurrency section 14](03-memory-and-effects/effects-and-concurrency.md#14-general-effect-rows-and-effect-polymorphism).
  Examples:
  [type system section 6.4](02-ir-v1/type-system.md#64-effect-rows-and-polymorphism).
- **State-pure** — A function whose effect set contains no state effect; it
  may contain `trap`, `diverge`, `fail`, or `throw` control effects and has
  no state parameter or result. Intuition:
  [design philosophy section 6.3](00-rationale/design-philosophy.md#63-resolved-distinctions).
  Formal:
  [state tokens section 8](03-memory-and-effects/state-tokens-and-linearity.md#8-state-pure-functions).
  Examples:
  [effects and concurrency section 12.2](03-memory-and-effects/effects-and-concurrency.md#122-state-pure-total-and-pure).
- **Total** — A function whose effect set contains none of `trap`, `diverge`,
  `fail`, and `throw`; it may still have state effects. T19
  (`stack_overflow`) and T20 (`fuel_exhausted`) are run-contract traps
  outside the function effect set. Intuition:
  [design philosophy section 6.3](00-rationale/design-philosophy.md#63-resolved-distinctions).
  Formal:
  [master ledger section 4](MASTER-LEDGER.md#4-function-effects-and-purestate-puretotal-terminology).
  Examples:
  [effects and concurrency section 12.2](03-memory-and-effects/effects-and-concurrency.md#122-state-pure-total-and-pure).
- **Pure** — A function whose effect set is empty; it has no state effects
  and no `trap`, `diverge`, `fail`, or `throw` effect. A run contract can still stop its
  execution with T19 (`stack_overflow`) or T20 (`fuel_exhausted`), which are
  run-contract traps outside the function effect set. Intuition:
  [design philosophy section 6.3](00-rationale/design-philosophy.md#63-resolved-distinctions).
  Formal:
  [master ledger section 4](MASTER-LEDGER.md#4-function-effects-and-purestate-puretotal-terminology).
  Examples:
  [effects and concurrency section 12.2](03-memory-and-effects/effects-and-concurrency.md#122-state-pure-total-and-pure).
- **Trap code** — A code in the closed T0 through T38 runtime trap namespace;
  a trap is a terminal observable failure that occurs before any mutation
  caused by the trapping instruction. T19 (`stack_overflow`) and T20
  (`fuel_exhausted`) are run-contract traps and are not function effect
  tokens. Intuition:
  [design philosophy section 6.3](00-rationale/design-philosophy.md#63-resolved-distinctions).
  Formal:
  [master ledger section 7](MASTER-LEDGER.md#7-trap-codes). Examples:
  [control instructions section 5](02-ir-v1/instructions-control.md#5-trap-code-table).
- **Verifier error code** — A code in the Wire v1 V-code namespace (V100
  through V819); Wire v0 keeps P1 through P9, and a verifier rejection is
  reported before execution and has no trace. Intuition:
  [static verifier section 1](04-verification/static-verifier.md#1-what-the-verifier-establishes).
  Formal:
  [master ledger section 10](MASTER-LEDGER.md#10-verifier-error-codes).
  Examples:
  [static verifier section 16](04-verification/static-verifier.md#16-worked-rejection-examples).
- **Allocation origin** — The identity of one allocation, mapping, global,
  function, or constant object; allocation creates a fresh origin even when
  the numeric address is reused. Intuition:
  [memory model section 2](03-memory-and-effects/memory-model.md#2-intuition).
  Formal:
  [memory model section 3.2](03-memory-and-effects/memory-model.md#32-origins-and-generations).
  Examples:
  [memory model section 6.1](03-memory-and-effects/memory-model.md#61-correct-allocation-store-load-and-free).
- **Generation** — A monotonically increasing value assigned at origin
  creation; the pair `(origin, generation)` identifies one lifetime, and a
  pointer is valid only while its recorded generation matches. Intuition:
  [memory model section 2](03-memory-and-effects/memory-model.md#2-intuition).
  Formal:
  [memory model section 3.2](03-memory-and-effects/memory-model.md#32-origins-and-generations).
  Examples:
  [memory model section 6.7](03-memory-and-effects/memory-model.md#67-incorrect-stale-pointer-after-address-reuse).
- **Provenance** — The origin, generation, offset, extent, and authority
  associated with a pointer; it is verifier and interpreter state, not a
  field of `ptr<AS>`. Intuition:
  [memory model section 2](03-memory-and-effects/memory-model.md#2-intuition).
  Formal:
  [memory model section 3.6](03-memory-and-effects/memory-model.md#36-provenance).
  Examples:
  [memory model section 6.10](03-memory-and-effects/memory-model.md#610-pointer-round-trip).
- **Authority grant** — A triple `(origin, [lo, hi), atom)` that permits one
  authority atom over a byte range of a live origin. `heap`, `arena`, `stack`,
  mutable `global`, and `thread_local` origins start with `read`, `write`,
  `atomic`, and `volatile`; constant data starts with `read`; function code
  starts with `execute`; external and device mappings follow their contracts.
  A certificate split partitions the non-read grants by the certified ranges,
  a matching merge unions them, and a control-flow join intersects them.
  Intuition:
  [memory model section 2](03-memory-and-effects/memory-model.md#2-intuition).
  Formal:
  [memory model section 3.5](03-memory-and-effects/memory-model.md#35-permissions-and-authority).
  Examples:
  [memory model section 6.8](03-memory-and-effects/memory-model.md#68-incorrect-alignment-and-permission).
- **Permission** — An authority atom (`read`, `write`, `atomic`, `volatile`,
  `mmio`, `execute`) carried by a grant and inherited by pointers; no v1
  instruction widens authority. Intuition:
  [memory model section 2](03-memory-and-effects/memory-model.md#2-intuition).
  Formal:
  [memory model section 3.5](03-memory-and-effects/memory-model.md#35-permissions-and-authority).
  Examples:
  [memory model section 6.8](03-memory-and-effects/memory-model.md#68-incorrect-alignment-and-permission).
- **Liveness** — An origin's status (`live`, `freed`, `returned`,
  `unmapped`, `reset`); a pointer is live only when its origin is live and
  its generation matches. Intuition:
  [memory model section 2](03-memory-and-effects/memory-model.md#2-intuition).
  Formal:
  [memory model section 3.3](03-memory-and-effects/memory-model.md#33-liveness).
  Examples:
  [memory model section 6.6](03-memory-and-effects/memory-model.md#66-incorrect-double-free-and-invalid-free).
- **Initialized range** — The set of initialized byte offsets recorded for
  an origin; reading an uninitialized value byte traps with T7, and
  initialization facts are path-sensitive. Intuition:
  [memory model section 2](03-memory-and-effects/memory-model.md#2-intuition).
  Formal:
  [memory model section 3.4](03-memory-and-effects/memory-model.md#34-initialized-byte-ranges).
  Examples:
  [memory model section 6.3](03-memory-and-effects/memory-model.md#63-incorrect-uninitialized-load).
- **Memory profile** — The module's single declared visibility and
  allowed-memory contract: `single_thread`, `release_acquire`,
  `sequentially_consistent`, or `device`, with `allow_atomics`,
  `allow_mmio`, `allow_volatile`, and `thread_scope`. Intuition:
  [design philosophy section 3.3](00-rationale/design-philosophy.md#33-explicit-memory-state-token-and-effect).
  Formal:
  [effects and concurrency section 7](03-memory-and-effects/effects-and-concurrency.md#7-memory-profiles).
  Examples:
  [effects and concurrency section 12.7](03-memory-and-effects/effects-and-concurrency.md#127-atomics-under-a-single-thread-profile).
- **Sync declaration** — A module-level external synchronization assumption
  with a closed kind (`mutex`, `rwlock`, `semaphore`, `atomic`, `external`),
  an ordering from the memory ordering set (`relaxed`, `acquire`, `release`,
  `acq_rel`, `seq_cst`), and a scope (`thread`, `process`, `device`). The
  verifier checks its syntax, kind, ordering, and scope and records the
  assumption; it does not prove the protocol implementation. The reference
  interpreter traps with T15 only on a violation of the protocol it models;
  an unmodeled protocol run is `Inconclusive(unsupported_model)`. Intuition:
  [design philosophy section 3.3](00-rationale/design-philosophy.md#33-explicit-memory-state-token-and-effect).
  Formal:
  [modules and symbols section 6](02-ir-v1/modules-and-symbols.md#6-sync-effect-region-exception-and-thread-local-declarations).
  Examples:
  [effects and concurrency section 12.10](03-memory-and-effects/effects-and-concurrency.md#1210-sync-declaration-and-trust-boundary).
- **Target descriptor** — The module's single declared machine contract:
  triple, endianness, pointer width, features, address spaces, calling
  conventions, stack alignment, maximum alignment, object format, relocation
  model, code model, freestanding flag, dynamic linking, dynamic loader,
  symbol versioning, unwind model, GC model, debug model, feature dispatch,
  optional Wasm profile, and optional component and board blocks. The
  address-space set and calling-convention set must equal the selected
  target profile's sets, and `features` must contain the profile's required
  baseline feature. A missing baseline feature or a wrong `freestanding`
  flag is V712; V710 is a freestanding module-contract violation such as an
  import or ambient service. The canonical target identity sequence includes
  the internal ABI version 1 and every descriptor field; a component target
  adds the WIT world digest, the WIT world version, and the Canonical ABI
  revision as a component identity tuple, and a board target adds the board
  block. See [section 7.6](#76-target-profiles).
  Intuition:
  [target descriptor section 1](05-targets-and-abi/target-descriptor.md#1-position-of-the-descriptor).
  Formal:
  [target descriptor section 2](05-targets-and-abi/target-descriptor.md#2-descriptor-record-and-field-validation).
  Examples:
  [target descriptor section 11](05-targets-and-abi/target-descriptor.md#11-examples).
- **ABI** — The mapping from a Coda signature to physical registers, stack
  slots, and result locations; it changes representation, not values, effect
  order, or trap order. The internal `coda` ABI version is 1, and every
  emitted object or executable on every target carries the mandatory 42-byte
  `CABI` record with the target descriptor digest and 16-bit ABI extension
  flags; extension metadata travels in `CABX` records. Intuition:
  [ABI section 1](05-targets-and-abi/abi-and-calling-convention.md#1-boundary-model).
  Formal:
  [ABI section 2](05-targets-and-abi/abi-and-calling-convention.md#2-convention-set-and-resolution).
  Examples:
  [ABI section 19](05-targets-and-abi/abi-and-calling-convention.md#19-examples).
- **Calling convention** — One of `coda`, `c`, `sysv64`, `aapcs64`, `win64`,
  `aapcs32`, or `wasm`; the target descriptor must declare exactly the selected target
  profile's calling-convention set, and the convention is part of a function
  type's structural identity. Intuition:
  [ABI section 1](05-targets-and-abi/abi-and-calling-convention.md#1-boundary-model).
  Formal:
  [ABI section 2](05-targets-and-abi/abi-and-calling-convention.md#2-convention-set-and-resolution).
  Examples:
  [ABI section 19](05-targets-and-abi/abi-and-calling-convention.md#19-examples).
- **Internal ABI version** — The version of the physical `coda` calling
  convention; it is 1 in Wire v1 and is independent of the compiler revision,
  the wire version, the target descriptor version, and the library version.
  It is part of the target identity and is recorded in the 42-byte `CABI`
  record of every object and executable together with the target descriptor
  digest.
  Intuition:
  [ABI section 2.1](05-targets-and-abi/abi-and-calling-convention.md#21-internal-abi-version-and-abi-version-record).
  Formal:
  [ADR-057](00-rationale/adr-ledger.md#adr-057-the-internal-coda-abi-version-is-1-and-every-artifact-carries-an-abi-version-record).
  Examples:
  [lowering pipeline section 15](05-targets-and-abi/lowering-pipeline.md#15-worked-examples).
- **Writeability** — The binding-contract field that distinguishes a
  read-only borrowed view from a mutable borrowed view. The default is
  `read_only`; a slice or span is writeable only when the binding record sets
  `writeable=true`, and an owned span is writeable and requires a release
  function. The generated C header and layout assertion must agree with the
  record; a disagreement is V705. Intuition:
  [ABI section 8](05-targets-and-abi/abi-and-calling-convention.md#8-slices-spans-owned-spans-and-mutable-views).
  Formal:
  [ABI section 8.4](05-targets-and-abi/abi-and-calling-convention.md#84-binding-record-and-writeability).
  Examples:
  [integration section 3.11](07-roadmap/lyren-and-b0-integration.md#311-lowering-contracts).
- **Cache key** — A canonical tagged length-delimited byte string that
  identifies a cached result; it includes at least the wire version, target
  descriptor digest or component identity tuple, memory profile, feature set,
  query kind and schema version, compiler semantics, logical origin with
  package nominal identity and version, module declaration identity, function
  identity and signature with effect rows, allowances, and the resource
  contract, body identity, resolved call indices, option set including the selected LTO
  profile and any explicit full-LTO request, ordered input observations,
  layout identity, proof or evidence identity, source edition, artifact
  container and section codec versions, internal ABI version and ABI version
  record digest, ABI extension flags and extension record digests, feature
  variant set and dispatch table, dynamic symbol and exception/GC metadata,
  debug options and debug section digests, component and board identity,
  binding record digests, summary identity with the summary-read and body-import
  distinction, SCC or declaration-group identity and group digest, and
  retention class. The full field list is in
  [sessions section 8](06-sessions-and-ops/sessions-and-caching.md#8-v1-cache-key).
  Intuition:
  [sessions section 1](06-sessions-and-ops/sessions-and-caching.md#1-session-model).
  Formal:
  [sessions section 8](06-sessions-and-ops/sessions-and-caching.md#8-v1-cache-key).
  Examples:
  [pass interface section 10.4](04-verification/pass-interface.md#104-cache-reuse-after-an-unrelated-edit).
- **Session** — A long-lived incremental compilation context that owns a
  published generation, content objects, counters, a rollback snapshot, and
  leases; a failed update preserves the published state. Intuition:
  [sessions section 1](06-sessions-and-ops/sessions-and-caching.md#1-session-model).
  Formal:
  [sessions section 7](06-sessions-and-ops/sessions-and-caching.md#7-v1-session-architecture).
  Examples:
  [sessions section 10](06-sessions-and-ops/sessions-and-caching.md#10-artifact-container-use).
- **Artifact container** — The LYRA 1.0 exchange container: a 48-byte
  header, 64-byte section entries, kinds 1 through 14, and SHA-256 digests;
  it is not an executable format and does not replace the Wire v1 reader.
  Intuition:
  [versioning section 1](06-sessions-and-ops/versioning-and-security.md#1-version-axes).
  Formal:
  [versioning section 4](06-sessions-and-ops/versioning-and-security.md#4-artifact-container-lyra-10).
  Examples:
  [sessions section 10](06-sessions-and-ops/sessions-and-caching.md#10-artifact-container-use).
- **Translation validation** — The independent recheck of a transform's
  semantic obligation; the validator recomputes the obligation from the
  input and output bodies and does not trust the optimizer's claim.
  Intuition:
  [translation validation section 1](04-verification/translation-validation.md#1-simulation-relation).
  Formal:
  [translation validation section 2](04-verification/translation-validation.md#2-proof-record-schema).
  Examples:
  [translation validation section 8](04-verification/translation-validation.md#8-examples).
- **Simulation relation** — A relation between source and target
  configurations, with a lifetime-preserving origin injection and a
  well-founded stutter measure, that preserves observations, traps,
  divergence, and resource bounds. Intuition:
  [translation validation section 1.1](04-verification/translation-validation.md#11-modules-configurations-and-observations).
  Formal:
  [translation validation section 1.3](04-verification/translation-validation.md#13-the-relation).
  Examples:
  [translation validation section 8.1](04-verification/translation-validation.md#81-positive-validated-folding).
- **Proof record** — The canonical evidence for one validated rewrite,
  naming input, output, rule, side conditions, relation, resource bound,
  assumptions, obligations, checker revision, coverage, provenance, and
  status; it is stored in an artifact section and never in the emitted
  program. Intuition:
  [translation validation section 1](04-verification/translation-validation.md#1-simulation-relation).
  Formal:
  [translation validation section 2](04-verification/translation-validation.md#2-proof-record-schema).
  Examples:
  [translation validation section 2.1](04-verification/translation-validation.md#21-example-record).
- **Cost model** — A deterministic static model that reports the quantities
  `code_bytes`, `data_bytes`, `stack_bytes`, `heap_bytes`, `work_units`,
  `estimated_cycles`, `suspensions`, and `copy_bytes` with a status of
  `exact`, `proved_upper_bound`, `estimate`, `measurement`, or `unknown`.
  Intuition:
  [design philosophy section 3.8](00-rationale/design-philosophy.md#38-bounded-resources).
  Formal:
  [pass interface section 5](04-verification/pass-interface.md#5-cost-model).
  Examples:
  [pass interface section 10](04-verification/pass-interface.md#10-examples).
- **Optimization budget** — A deterministic bound on the work a pass may
  perform, expressed in exact integers and included in the cache key; budget
  exhaustion stops the pass and never selects a different optimization from
  wall-clock time. Intuition:
  [design philosophy section 3.8](00-rationale/design-philosophy.md#38-bounded-resources).
  Formal:
  [pass interface section 6](04-verification/pass-interface.md#6-optimization-budgets).
  Examples:
  [pass interface section 10.2](04-verification/pass-interface.md#102-rejected-optional-folding).
- **Resource contract** — An optional function attribute with unsigned 64-bit
  fields `max_alloc_calls`, `max_alloc_bytes`, `max_stack_bytes`, `max_work`,
  `max_ops`, `max_live_heap`, and `max_suspensions`, checked after lowering
  and after register allocation.
  A malformed field is V627; a declared bound that cannot be met blocks
  publication. `max_alloc_bytes` is cumulative requested bytes, while the cost
  model's `heap_bytes` is a live high-water mark. Intuition:
  [design philosophy section 3.8](00-rationale/design-philosophy.md#38-bounded-resources).
  Formal:
  [effects and concurrency section 8](03-memory-and-effects/effects-and-concurrency.md#8-resource-contracts).
  Examples:
  [integration section 3.9](07-roadmap/lyren-and-b0-integration.md#39-resource-contracts).
- **`max_suspensions`** — The resource-contract field for suspension points.
  ADR-064 makes suspension a v1 feature, so the field counts v1 suspension
  points. The earlier zero rule (ADR-060) is superseded. Intuition:
  [design philosophy section 3.8](00-rationale/design-philosophy.md#38-bounded-resources).
  Formal:
  [effects and concurrency section 8](03-memory-and-effects/effects-and-concurrency.md#8-resource-contracts).
  Examples:
  [ADR-064](00-rationale/adr-ledger.md#adr-064-wire-v1-is-the-complete-lyren-015-target-no-required-feature-is-deferred-to-a-later-wire-version).
- **Feature coverage matrix** — The table in
  [integration section 3.10](07-roadmap/lyren-and-b0-integration.md#310-lyren-015-feature-coverage-matrix)
  that records each Lyren 0.15 feature as a v1 feature, with its feature flag,
  implementation phase, lowering contract, and test. ADR-064 makes all of
  these v1 features; the earlier lowerable/unsupported/future split is
  superseded. Intuition:
  [integration section 3.10](07-roadmap/lyren-and-b0-integration.md#310-lyren-015-feature-coverage-matrix).
  Formal:
  [ADR-064](00-rationale/adr-ledger.md#adr-064-wire-v1-is-the-complete-lyren-015-target-no-required-feature-is-deferred-to-a-later-wire-version).
  Examples:
  [integration section 3.11](07-roadmap/lyren-and-b0-integration.md#311-lowering-contracts).
- **LTO profile** — One of the build and link profiles `dev`, `release`,
  `size`, or `full`. LTO is a build and link layer, not a twelfth pass; the
  closed eleven-pass set is unchanged. Full LTO is an explicit request; a
  summary read is recorded separately from a body dependency. Intuition:
  [integration section 3.14](07-roadmap/lyren-and-b0-integration.md#314-build-profiles-and-lto).
  Formal:
  [roadmap section 7.11](07-roadmap/implementation-roadmap.md#711-build-profiles-and-lto).
  Examples:
  [sessions section 8.1](06-sessions-and-ops/sessions-and-caching.md#81-summary-lto-and-specialization-identity).
- **Adapter validation boundary** — The boundary between Coda translation
  validation and the Lyren-to-Coda adapter. Coda translation validation covers
  the Coda passes and target lowering; the adapter has separate obligations
  (differential comparison, independent IR build, proof or observation record,
  erasure check, layout and ABI check, and source-level negative corpus). The
  Coda verifier does not check source ownership, borrowing, source linearity,
  drop order, nominal type identity, or the source effect row. Intuition:
  [integration section 3.13](07-roadmap/lyren-and-b0-integration.md#313-translation-validation-and-the-adapter-trust-boundary).
  Formal:
  [ADR-063](00-rationale/adr-ledger.md#adr-063-coda-translation-validation-covers-coda-passes-the-adapter-has-separate-validation-obligations).
  Examples:
  [translation validation section 1](04-verification/translation-validation.md#1-simulation-relation).
- **ADR** — An Architecture Decision Record: a numbered record with context,
  decision, consequences, and rejected alternatives; ADR-001 through ADR-068
  are indexed in the master ledger and expanded in the ADR ledger.
  Intuition:
  [ADR ledger introduction](00-rationale/adr-ledger.md#how-to-read-this-ledger).
  Formal:
  [ADR-001](00-rationale/adr-ledger.md#adr-001-coda-is-standalone-and-source-language-independent).
  Examples:
  [design philosophy section 9](00-rationale/design-philosophy.md#9-adr-alignment).

## 6. Normative language

The words MUST, MUST NOT, SHOULD, and MAY are used as follows. MUST and
MUST NOT state requirements whose violation makes a module invalid, a
transform unvalidated, or an artifact nonconforming. SHOULD states a
requirement that an implementation may deviate from only with a recorded,
reviewed reason; the deviation is not silently accepted. MAY states a
permitted implementation choice. The definitions are given in
[design philosophy section 7](00-rationale/design-philosophy.md#7-normative-language).

A requirement on an implementation covers its readers, writers, verifier,
reference interpreter, passes, backends, session layer, and artifact layer.
A module that exceeds a hard limit is rejected with V815
(`resource_limit_exceeded`), except that an encoded or decoded module above
67,108,864 bytes is V117 (`input_too_large`), a string or constant data value
above 16,777,216 bytes is V816 (`string_or_constant_too_long`), an identifier
above 96 bytes is V201 (`name_too_long`) in both text and binary form, and an
instruction-specific limit is V817 (`instruction_limit_exceeded`). The
address-space count and target-feature count limits use V815. V819
(`module_limit_exceeded`) is reserved for a module-wide limit that has no
more specific V8xx code; v1 does not emit V819 for the limits in the
ledger's hard-limit table. A local resource limit lower than a normative
hard limit is permitted only if it rejects with a V8xx code and never
truncates or reinterprets input.
Diagnostic wording is not the semantic oracle. The semantic oracle is the
error codes, trap codes, accepted or rejected modules, emitted bytes, and
observable execution behavior.

## 7. Versioning and compatibility

### 7.1 Independent version axes

Coda has independent version axes. A change on one axis does not imply a
change on another. The axes are the Wire format, the Wire feature set, the
artifact container, the section codecs, the target descriptor, the memory
profile, the compiler semantics, the internal ABI, the library or interface
version, the cache key schema, and the source edition. The complete table is in
[versioning and security section 1](06-sessions-and-ops/versioning-and-security.md#1-version-axes).
The Wire version is not the artifact container version. A Wire v1 module
can be stored in a LYRA 1.0 kind 4 section. A Wire v0 module keeps its own
JSON reader and is not converted to Wire v1 by packaging.

### 7.2 Wire versions

Wire v0 has one version value, `0`. Any other version value is rejected
with P4. Wire v0 has no minor version, no feature flag, and no compatibility
negotiation. Wire v1 is major version 1 and minor version 0. A reader
accepts major 1 and minor 0 only. A wrong major is V101; a newer minor is
V102 unless a future specification explicitly defines a compatibility mode.
There is no silent acceptance of an unknown minor.

### 7.3 Feature flags

The closed v1 module feature set and its canonical requirements are:

| Feature | Required when the module uses |
| --- | --- |
| `coda.v1.core` | every module |
| `coda.v1.memory` | `ptr<AS>`, any pointer instruction, `state`, any state effect, any memory instruction, any global, `trace`, or `cert_disjoint` |
| `coda.v1.atomics` | `atomic_load`, `atomic_store`, `atomic_rmw`, `cmpxchg`, or `fence` |
| `coda.v1.sync` | any `sync` declaration, `state_split`, `state_split_sync`, or `state_merge` |
| `coda.v1.cert` | `cert`, `cert_disjoint`, or `state_split` |
| `coda.v1.fnptr` | a `fn` type, a function reference, `addr_of` of a function, `call_indirect`, or `tailcall_indirect` |
| `coda.v1.simd` | any `vector<T, N>` or `mask<N>` type or any vector or mask instruction |
| `coda.v1.wideint` | `int<N>` or `uint<N>` with `N` outside the closed 8/16/32/64/128 set or any instruction on such a type |
| `coda.v1.f128` | `f128` or any `f128` operation |
| `coda.v1.fin` | `fin<N>`, `range<T, L, H>`, `range_from_int`, or `range_to_int` |
| `coda.v1.threads` | a thread instruction, a `thread<R, T>` handle, or the `blocking` effect |
| `coda.v1.tls` | a `ptr<6>` type, a thread-local access, a `thread_local` declaration, `tls_get`, or `tls_set` |
| `coda.v1.channels` | a `channel<T>` type or a channel instruction |
| `coda.v1.async` | a `future<R, T>` or `task<R, T>` type, an async instruction, or the `async` effect |
| `coda.v1.handlers` | a `handler<H>` or `cont<A, B>` type, a handler instruction, or the `handler` effect |
| `coda.v1.effect_rows` | a row with a row variable or allowance, a declared `effect` operation, or a parameterized operation item |
| `coda.v1.gc` | a `gc<AS>` type, a GC instruction, or the `gc` effect |
| `coda.v1.fail` | `fail`, `try`, `alloc_try`, a failure handler, or the `fail` effect |
| `coda.v1.state_regions` | a `region` declaration, a `region<@r>` type, a region instruction, or the `region` effect |
| `coda.v1.exceptions` | an exception declaration or type, a throw/catch/landing-pad instruction, or the `throw` effect |
| `coda.v1.dynamic` | a dynamic import or export, a dynamic instruction, or the `dynamic` effect |
| `coda.v1.debug` | a core debug record |
| `coda.v1.feature_dispatch` | `feature_test`, a `requires` attribute, a dispatch table, or a per-function feature variant |
| `coda.v1.niche` | an `enum niche` type |
| `coda.v1.fastmath` | a fast-math attribute |
| `coda.v1.arena` | an `alloc` with kind `arena` or a stack/arena scope lowering |
| `coda.v1.mutable_views` | `mut slice<T>` or `mut span` |
| `coda.v1.collections` | a `slice<T>`, `mut slice<T>`, `span`, `mut span`, `owned_span`, `vec<T>`, or `tuple<...>` type or instruction |
| `coda.v1.component` | a Wasm Component, WIT world, or Canonical ABI profile |
| `coda.v1.board` | a board, Thumb, or AAPCS32 target profile |

`state_split` requires both `coda.v1.sync` and `coda.v1.cert`, and also
`coda.v1.memory` because it consumes and produces `state` tokens.
`state_split_sync` and `state_merge` require `coda.v1.sync`; `cert_disjoint`
requires `coda.v1.cert` and `coda.v1.memory`. The feature set is closed under
the implications `coda.v1.atomics`, `coda.v1.sync`, and `coda.v1.cert` imply
`coda.v1.memory`; `coda.v1.threads`, `coda.v1.tls`, `coda.v1.gc`,
`coda.v1.dynamic`, `coda.v1.state_regions`, `coda.v1.arena`, and
`coda.v1.collections` imply `coda.v1.memory`; `coda.v1.mutable_views` implies
`coda.v1.collections`; `coda.v1.state_regions` implies `coda.v1.effect_rows`;
`coda.v1.handlers`, `coda.v1.fail`, and `coda.v1.exceptions` additionally
require `coda.v1.effect_rows` when the construct uses a parameterized
operation item or a general effect row; a module targeting
`thumbv7m-unknown-none-eabi` must declare `coda.v1.board`, and a module
targeting `wasm32-component` must declare `coda.v1.component`. A
feature is required when the module uses any type, instruction, or attribute
that belongs to it. A reader must understand every declared feature. An
unknown feature is V116 or V102. Target features are a separate
per-architecture set declared in the target descriptor; a recognized target
feature that a backend does not implement is accepted in the descriptor only
when no v1 instruction or type requires it. There is no silent downgrade and
no silent acceptance of an unknown required feature.

### 7.4 Error namespaces

The three namespaces are distinct. P1 through P9 are the frozen Wire v0
verifier diagnostics. V100 through V819 are the Wire v1 verifier
diagnostics. T0 through T38 are the runtime traps. A v0 diagnostic is never
reported for a v1 module, and a V-code is never reported for a v0 module.
A runtime trap is not a verifier error: a verifier rejection has no
execution trace, and a trap occurs before any mutation caused by the
trapping instruction.

### 7.5 Artifact container

The artifact container is LYRA 1.0. It has a 48-byte header, 64-byte section
entries, section kinds 1 through 14, and SHA-256 digests of stored bytes. For
Coda, kind 1 carries the checked interface, kind 4 carries a Wire v1 binary
module, kind 5 carries a target object or Wasm module, kind 6 carries a
source map, kind 7 carries dependency observations, kinds 8 through 13 carry
GC, unwind, debug, component, board, and dynamic metadata, and kind 14
carries the ABI extension records. The container does not replace the Wire v1 reader; the kind 4
payload is still verified by the Wire v1 reader. The container is an
exchange artifact, not an executable format, and it is kept out of
executables.

### 7.6 Target profiles

The target descriptor's profile sets are closed and must match the selected
triple exactly:

| Triple | Address spaces | Calling conventions | Required baseline feature |
| --- | --- | --- | --- |
| `x86_64-unknown-linux-gnu` | 0, 1, 2, 3, 4, 5, 6, 7 | `coda`, `c`, `sysv64` | `sse2` |
| `aarch64-unknown-linux-gnu` | 0, 1, 2, 3, 4, 5, 6, 7 | `coda`, `c`, `aapcs64` | `neon` |
| `x86_64-unknown-none` | 0, 1, 2, 3, 4, 5, 7 | `coda`, `c`, `sysv64` | `sse2` |
| `aarch64-unknown-none` | 0, 1, 2, 3, 4, 5, 7 | `coda`, `c`, `aapcs64` | `neon` |
| `wasm32-unknown-unknown`, `wasm32-wasi`, `wasm32-component` | 0, 1, 2, 3, 4, 5, 6 | `coda`, `c`, `wasm` | none |
| `x86_64-apple-darwin` | 0, 1, 2, 3, 4, 5, 6, 7 | `coda`, `c`, `sysv64` | `sse2` |
| `aarch64-apple-darwin` | 0, 1, 2, 3, 4, 5, 6, 7 | `coda`, `c`, `aapcs64` | `neon` |
| `x86_64-pc-windows-msvc` | 0, 1, 2, 3, 4, 5, 6, 7 | `coda`, `c`, `win64` | `sse2` |
| `aarch64-pc-windows-msvc` | 0, 1, 2, 3, 4, 5, 6, 7 | `coda`, `c`, `win64` | `neon` |
| `thumbv7m-unknown-none-eabi` | 0, 1, 2, 3, 4, 5, 7 | `coda`, `c`, `aapcs32` | `thumb2` |

A descriptor must declare exactly the profile's address-space set and
calling-convention set, and its `features` set must contain every required
baseline feature. The canonical target identity sequence includes the
internal ABI version 1 and every descriptor field. It may add optional
recognized target features. A missing
baseline feature is V712 (`invalid_target_descriptor_field`), as is a wrong
descriptor field such as `freestanding false` on `x86_64-unknown-none` or
`aarch64-unknown-none`. V710 (`freestanding_violation`) is a module-contract
violation, such as an import or ambient service in a module whose descriptor
declares `freestanding true`. Every triple in the table is v1 supported.
Object formats are `elf64`, `elf32`, `macho64`, `coff64`, and `wasm`;
stack alignment is 16 for ELF64, Mach-O, PE/COFF, Wasm, and component
profiles and 8 for the board; maximum alignment is 64 for x86-64, 16 for
AArch64 and Wasm, and 8 for the board. The complete target ABI profile table,
including relocation, dynamic linking, unwind, GC, debug, and feature
dispatch, is in
[target descriptor section 3.2](05-targets-and-abi/target-descriptor.md#32-target-abi-profile-table).

## 8. Non-goals

The following are outside Coda's scope. Each boundary is intentional and
each is recorded in an ADR. The full table is in
[design philosophy section 4](00-rationale/design-philosophy.md#4-non-goals).

The v1 features that were previously listed here (core debug, exceptions, async, SIMD, wide integers and f128, GC, dynamic linking, and niche layouts) are now v1 features under ADR-064.

1. A general-purpose compiler framework. Coda is a closed low-level IR, not
   a framework for arbitrary dialects or passes (ADR-001, ADR-044).
2. A multi-level high-level IR. High-level optimization and source-language
   dialects live before Coda (ADR-001).
3. A source language. Coda defines no source syntax, type system, or module
   system (ADR-001).
4. A proof checker or proof-term store. Lyren evidence is erased before
   lowering; Coda checks certificates, not proof terms (ADR-051).
5. Undefined-behavior-based optimization licenses. There is no `undef`,
    `poison`, `freeze`, `nsw`, `nuw`, or `inbounds` (ADR-010).
6. Open-world dialects. Unknown required semantics are rejected before
    optimization (ADR-007, ADR-038).
7. Alias analysis as an unchecked assumption. Alias facts are hints or
    certificates, not unverified permissions (ADR-013, ADR-016).
8. Dependence on LLVM, MLIR, or Cranelift. Coda learns from them but does
    not require them to build or run (ADR-001).
9. A bootstrap seed. B0 remains the bootstrap path; Coda is the target main
    backend (ADR-050).
10. A package manager or build driver. Those are separate tooling layers
    (ADR-045).
11. An artifact container replacement. Coda artifacts use LYRA 1.0 sections;
    Wire v1 keeps its own reader (ADR-046).
12. A guarantee of termination. Recursive cycles may diverge; fuel is
    bounded and inconclusive for divergence (ADR-030).
13. Unconditional determinism. Determinism is relative to the declared
    target, memory, and environment contracts (ADR-037, ADR-038).
14. Safety of foreign code and hardware. External assumptions are explicit;
    violating one voids that boundary's guarantee (ADR-053).
15. A replacement for the Wasm validator. Wasm validation is a target check,
    not Coda translation validation (ADR-048).
16. A replacement for the Component Model or WASI. Wasm Core is the
    low-level target; component and WASI are separate boundary contracts
    (ADR-048).
17. Recovery after a trap. A trap is terminal; no cleanup or unwind is
    promised after it (ADR-029).
18. Ownership and borrow enforcement. Ownership, borrowing, and linearity
    are frontend concerns; Coda enforces runtime state and permissions
    (ADR-035).
## 9. Open issues #16, #17, #75, and #76

The implementation work is tracked by four open issues. This specification
set states the commitments that the work must satisfy; it does not close the
issues. The issue titles still use the legacy name Plectra in some places.
The research notes in `.work/coda-spec-research/` record the issue bodies,
comments, stale paths, and inferred dependency order.

| Issue | Topic | Coda commitments | Primary chapters | Research notes |
| --- | --- | --- | --- | --- |
| #16 | Lower checked runtime terms through a single adapter | Erase only proven irrelevant terms, compute layouts, lower runtime values, cleanup paths, closures, and layouts, compare observations with a reference evaluator, and preserve independent IR builds | [`02-ir-v1/wire-format.md`](02-ir-v1/wire-format.md), [`07-roadmap/lyren-and-b0-integration.md`](07-roadmap/lyren-and-b0-integration.md) | [roadmap research](../../../.work/coda-spec-research/roadmap.md), [Lyren specification research](../../../.work/coda-spec-research/lyren-spec.md) |
| #17 | Extend Coda beyond single-block `i32` | Typed control flow, calls, memory operations, verifier rejection categories, versioning, and reference-execution comparison for valid Wasm output | [`02-ir-v1/cfg-and-ssa.md`](02-ir-v1/cfg-and-ssa.md), [`02-ir-v1/instructions-control.md`](02-ir-v1/instructions-control.md), [`03-memory-and-effects/memory-model.md`](03-memory-and-effects/memory-model.md) | [roadmap research](../../../.work/coda-spec-research/roadmap.md), [Lyren specification research](../../../.work/coda-spec-research/lyren-spec.md) |
| #75 | External ABI, target layout, and Wasm component boundaries | Target descriptors, pointer spaces, calling conventions, field layout, failure across boundaries, freestanding contracts, and the separation of Wasm Core from Component and WASI | [`05-targets-and-abi/target-descriptor.md`](05-targets-and-abi/target-descriptor.md), [`05-targets-and-abi/abi-and-calling-convention.md`](05-targets-and-abi/abi-and-calling-convention.md), [`05-targets-and-abi/backend-wasm.md`](05-targets-and-abi/backend-wasm.md) | [roadmap research](../../../.work/coda-spec-research/roadmap.md), [Lyren specification research](../../../.work/coda-spec-research/lyren-spec.md) |
| #76 | Artifact compatibility and cache eviction | Version negotiation, identity and invalidation keys, atomic publication, limits, leases, eviction order, and the relationship between the Wire reader and the LYRA 1.0 container | [`06-sessions-and-ops/sessions-and-caching.md`](06-sessions-and-ops/sessions-and-caching.md), [`06-sessions-and-ops/versioning-and-security.md`](06-sessions-and-ops/versioning-and-security.md) | [roadmap research](../../../.work/coda-spec-research/roadmap.md), [Lyren specification research](../../../.work/coda-spec-research/lyren-spec.md) |

The commitments are also summarized in
[design philosophy section 8](00-rationale/design-philosophy.md#8-relation-to-open-issues).
The research notes record that #17 is an IR-extension prerequisite for #16,
that #75 supplies the ABI and target-layout constraints for #17, and that
#76 constrains wire versioning, cache keys, and artifact compatibility.
Those dependency statements are research observations, not
normative requirements; the roadmap phases in
[`07-roadmap/implementation-roadmap.md`](07-roadmap/implementation-roadmap.md)
are the planning record.

## 10. Maintaining this specification

A change to a normative name, type, instruction, error code, trap code,
target, limit, or effect starts in
[`MASTER-LEDGER.md`](MASTER-LEDGER.md). The affected chapter is then updated
to match, and this inventory is updated if a file is added, removed, or
renamed. A decision that changes the contract requires an ADR entry in
[`00-rationale/adr-ledger.md`](00-rationale/adr-ledger.md) and an index row
in the master ledger. A change that affects the frozen v0 behavior is out of
scope for this set; it requires a separate decision and must not be made by
editing these chapters.

The word counts in section 3 were re-measured with `wc -w` on 2026-12-24
after the self-host correction; the README row is "this file" because a
self-referential count would change when the row was added. Re-measure them
when the set is frozen. The counts are descriptive, and the ledger remains the authority for
normative content. This specification set is a design proposal, and no
implementation file has been changed by it.
