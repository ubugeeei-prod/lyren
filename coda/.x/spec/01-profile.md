# Proposal scope and terminology

[← 00-design-02](00-design-02.md) · [Contents](README.md) · [01-profile-02 →](01-profile-02.md)

[Extension proposal](contracts.md#extension-proposal) · “Wire v1” here denotes the proposed format · Part 1 of 3

This chapter continues in the following files.

- [01 · 5. Glossary](01-profile-02.md)
- [01 · 7. Versioning and compatibility](01-profile-03.md)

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

The following chapters group related requirements.

1. The rationale, design principles, non-goals, and the full ADR record
   ([design rationale](00-design.md)).
2. The frozen Wire v0 format and the explicit v0-to-v1 migration policy
   ([compatibility](28-wire-v0.md)).
3. The Wire v1 canonical text and binary formats, the complete v1 type system,
   the CFG and SSA rules, the module and symbol rules, and the instruction
   reference for scalar, wide, vector, range, control, aggregate, view,
   collection, and pointer operations ([IR](02-modules.md)).
4. The memory model, allocation origins, generations, liveness,
   initialization, permissions, provenance, state tokens, certificates,
   the 20-token effect set and general effect rows, atomics, memory profiles,
   threads, channels, async, handlers, failure, regions, GC, exceptions,
   dynamic linking, feature dispatch, and resource contracts
   ([memory and effects](09-memory.md)).
5. The static verifier, the operational semantics, the pass interface, and
   translation validation ([verification](13-execution.md)).
6. Target descriptors, calling conventions, the ABI, the lowering pipeline,
   the ELF64 backend, the Wasm backend, and the Mach-O, PE/COFF, board,
   Thumb, AAPCS32, and Wasm Component backends ([targets and ABI](18-targets.md)).
7. Sessions, cache keys, invalidation, leases, eviction, versioning, the
   LYRA 1.0 artifact container, and security boundaries
   ([sessions](24-sessions.md)).
8. The phased implementation roadmap and the Lyren and B0 integration plan
   ([planning](26-lyren.md)).
9. Complete worked programs, end-to-end lowering examples, and negative
   verifier examples ([examples](30-examples.md)).

The integration chapters also record the Lyren 0.15 feature coverage matrix
([section 3.10](26-lyren-02.md#310-lyren-015-feature-coverage-matrix)),
the v1 lowering contracts
([section 3.11](26-lyren-03.md#311-lowering-contracts)),
the effect-row mapping
([section 3.12](26-lyren-03.md#312-effect-row-mapping)),
the adapter validation boundary
([section 3.13](26-lyren-03.md#313-translation-validation-and-the-adapter-trust-boundary)),
and the build profiles and LTO boundary
([integration section 3.14](26-lyren-03.md#314-build-profiles-and-lto),
[roadmap section 7.11](27-roadmap-03.md#711-build-profiles-and-lto)).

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
[`28-wire-v0.md`](28-wire-v0.md); the migration
rules are
[`29-migration.md`](29-migration.md).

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
| [`README.md`](../../README.md) | Wire v0 user guide, limits, P-code table, session description | Existing |
| [`coda/verify.lr`](../../verify.lr) | One-shot Wire v0 verifier; reads one complete JSON module from standard input | Existing |
| [`coda/wire.lr`](../../wire.lr) | Scalar helpers shared with the native sessions | Existing |
| [`coda/native/`](../../native) | Native sessions, RPN front end, module and instruction helpers | Existing |
| [`coda/examples/poly.json`](../../examples/poly.json) | Wire v0 example input | Existing |
| [`coda/examples/poly.wasm`](../../examples/poly.wasm) | Expected Wasm output for the example | Existing |
| [`semantics.md`](semantics.md) | Execution semantics and pass obligations | Existing |
| [`36-registry.md`](36-registry.md) | Wire v1 name, type, code, target, limit, effect, and ADR ledger | Design proposal |
| [`coda/.x/spec/`](README.md) | Wire v1 chapters, cookbook, roadmap, and this index | Design proposal |

The v1 verifier, reference interpreter, pass pipeline, translation-validation
checkers, ELF64 backend, Wasm v1 backend, session v1 implementation, and
artifact container implementation are not present in this checkout. They
are implementation work tracked by issues #16, #17, #75, and #76, and by the phases
in [`27-roadmap.md`](27-roadmap.md).

### 2.4 Naming: Coda and Plectra

Coda is the current name. Plectra is the legacy name. The rename direction
in repository history is `plectra/` to `coda/` (commit `1ca47c67`). Some
open issue titles still use Plectra; the specification, the ledger, and this
index use Coda. The naming rules are recorded in ADR-002 and in
[`26-lyren-04.md`](26-lyren-04.md#7-naming-coda-and-plectra).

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
