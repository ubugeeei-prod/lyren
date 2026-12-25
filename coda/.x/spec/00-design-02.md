# Coda Design Philosophy · 2

[← 00-design](00-design.md) · [Contents](README.md) · [01-profile →](01-profile.md)

[Coda Wire alpha](contracts.md#extension-proposal) · “Wire v1” here denotes this proposal · Part 2 of 2

## 4. Non-goals

The following are outside Coda's scope. Each boundary is intentional.

| Non-goal | Boundary | ADR |
| --- | --- | --- |
| General-purpose compiler framework | Coda is a closed low-level IR, not a framework for arbitrary dialects or passes. | ADR-001, ADR-044 |
| Multi-level high-level IR | High-level optimization and source-language dialects live before Coda. | ADR-001 |
| Source language | Coda defines no source syntax, type system, or module system. | ADR-001 |
| Proof checker or proof-term store | Lyren evidence is erased before lowering; Coda checks certificates, not proof terms. | ADR-051 |
| Undefined-behavior-based optimization licenses | No `undef`, `poison`, `freeze`, `nsw`, `nuw`, or `inbounds`. | ADR-010 |
| Open-world dialects | Unknown required semantics are rejected before optimization. | ADR-038, ADR-064 |
| Alias analysis as an unchecked assumption | Alias facts are hints or certificates, not unverified permissions. | ADR-013, ADR-016 |
| Dependence on LLVM, MLIR, or Cranelift | Coda learns from them but does not require them to build or run. | ADR-001 |
| Bootstrap seed | B0 remains the bootstrap path; Coda is the target main backend. | ADR-050 |
| Package manager or build driver | Those are separate tooling layers. | ADR-045 |
| Artifact container replacement | Coda artifacts use the LYRA 1.0 container sections; Wire v1 keeps its own reader. | ADR-046 |
| Guarantee of termination | Recursive cycles may diverge; fuel is bounded and inconclusive for divergence. | ADR-054 |
| Unconditional determinism | Determinism is relative to declared target, memory, and environment contracts. | ADR-037, ADR-038 |
| Safety of foreign code and hardware | External assumptions are explicit; violating one voids that boundary's guarantee. | ADR-053 |
| Replacement for the Wasm validator | Wasm validation is a target check, not Coda translation validation. | ADR-048 |
| Replacement for the Component Model or WASI | Wasm Core is the low-level target; component and WASI are separate boundary contracts. | ADR-048 |
| Recovery after a trap | A trap is terminal and cannot be caught; no cleanup or unwind is promised after it. | ADR-011, ADR-067 |
| Ownership and borrow enforcement | Ownership, borrowing, and linearity are frontend concerns; Coda enforces runtime state and permissions. | ADR-035 |

The v1 features that were previously listed here (core debug, exceptions, async, SIMD, wide integers and f128, GC, dynamic linking, and niche layouts) are now v1 features under ADR-064.

## 5. Success criteria

The following criteria define when a Coda implementation is complete enough
to serve its role. Each criterion names observable evidence. The status
column distinguishes Wire v0 evidence that exists in this checkout from Wire
v1 evidence that remains future work.

| ID | Criterion | Observable evidence | Status |
| --- | --- | --- | --- |
| S1 | Whole-module verification gates execution | Invalid modules are rejected with a listed code before execution; rejection has no trace. | v0 implemented; v1 specified |
| S2 | Complete v1 feature set | The closed 30-flag v1 feature set, its types, instructions, effects, and the closed 12-target set are complete; unknown required types, opcodes, attributes, features, and target triples are rejected before optimization. | v1 specified |
| S3 | No deferred undefined behavior | The grammar and semantics contain no `undef`, `poison`, or `freeze`; invalid preconditions are rejected, checked, trapped, or declared. | v0 implemented; v1 specified |
| S4 | State linearity and ordering | State and region tokens and linear handles are consumed exactly once per path; branch edges are exclusive; splits require certificates or sync declarations; control-flow joins intersect grants and state merges union matching split grants. | v1 specified |
| S5 | Independent translation validation | Every pass has a proof record and a validation obligation recomputed from input and output; required failure blocks publication. | v1 specified |
| S6 | Twelve target profiles | ELF64 x86-64 and AArch64, freestanding ELF64, Wasm Core32, WASI Preview 1, Wasm Component, Mach-O, PE/COFF, and the ELF32 board image are emitted and target-validated. | v0 Wasm only; v1 specified |
| S7 | Byte determinism | Cold, warm, and post-eviction builds produce identical bytes; canonical writers produce canonical text and binary. | v0 exact-output evidence; v1 specified |
| S8 | Standalone operation | Coda builds and runs without Lyren, LLVM, MLIR, or Cranelift; other front ends use it without Lyren proof terms. | v0 toolchain evidence; v1 contract |
| S9 | Bounded resources | Hard limits and resource contracts are enforced with V8xx rejections and T18, T19, T20, T34, and T35 traps. | v1 specified |
| S10 | Evidence quality | Reference-interpreter differential tests, negative verifier cases, boundary cases, and reproducible artifacts exist. | v0 tests exist; v1 specified |
| S11 | Wire v0 preservation | The v0 reader, diagnostics, and emitted bytes do not change; a v0 reader never accepts v1. | Implemented |
| S12 | Issue alignment | The decisions for #16, #17, #75, and #76 are reflected in the relevant chapters and observations. | Tracked by those issues |
| S13 | Lyren lowering agreement | Checked Lyren terms lower through a single adapter and their observations agree with a reference evaluator; independent IR builds remain possible. | Tracked by #16 |

Meeting S1 through S13 does not mean that Coda proves termination, proves
unconditional determinism, or makes foreign code safe. Those limits are
stated in the non-goals and in the declared-assumption rules.

## 6. Terminology

The tables below use the three-stage form required for specialized concepts:
an intuition, a formal definition, and positive and negative examples.

### 6.1 Core terms

| Term | Intuition | Formal definition | Examples |
| --- | --- | --- | --- |
| Coda | The checked low-level boundary after erasure. | Standalone, source-language-independent, typed SSA IR with explicit CFG, memory state, traps, and target metadata. | Valid: a module accepted by the v1 verifier and emitted to Wasm and ELF64. Invalid: a module carrying a Lyren proof term. |
| Wire | The serialized form of a Coda module. | Tools exchange the JSON of upstream Wire v1; canonical text is a notation, and canonical binary is on hold (ADR-069). | Valid: a v1 binary module with the v1 magic and version. Invalid: JSON submitted to a v1 reader as a v1 module. |
| Module | A complete compilation unit. | Closed container with exactly one target descriptor, exactly one memory profile, and declarations of types, syncs, globals, imports, functions, exports, effects, regions, exceptions, thread-locals, dynamic imports and exports, dispatches, and debug records. | Valid: a module with one target and one memory profile. Invalid: a module with two target descriptors, rejected as malformed. |
| Function | A named, typed, effect-annotated body. | Ordered parameter list, ordered result list, calling convention, effect row, optional inline, `requires`, `unwind`, and resource attributes, and one or more basic blocks. | Valid: `fn @f(%a: i32) -> (i32) cc coda effects { } { ... }`. Invalid: a function with a `state` result and no state effect. |
| Basic block | A straight-line sequence with one exit. | A label, zero or more typed parameters, a sequence of non-terminator instructions, and exactly one terminator. | Valid: a block ending in `jmp ^exit`. Invalid: a block with two terminators (V404). |
| Terminator | The single instruction that transfers control or ends the block. | One of `br`, `jmp`, `switch`, `return`, `trap`, `unreachable`, `diverge`, `tailcall`, `tailcall_indirect`, `fail`, `throw`, `resume_unwind`. | Valid: `br %c, ^then(%s), ^else(%s)`. Invalid: a `br` whose condition is not `i1` (V415). |
| SSA value | A value defined once and used under dominance. | A local value named by `%name`, defined by an instruction result or a block parameter, with a fixed type. | Valid: define `%0 = const i32 1` then use `%0`. Invalid: use before definition (V409) or duplicate definition (V408). |
| Block parameter | The explicit replacement for phi nodes. | A typed parameter of a block, supplied positionally by every incoming edge, with all edge operands evaluated before any successor parameter is assigned. | Valid: `^loop(%i: i32, %s: state)` with `jmp ^loop(%n, %s)`. Invalid: missing argument (V412) or wrong type (V413). |
| Type | A value's static classification. | Primitive, pointer, vector or mask, view or collection, handle, reference, built-in sum, function, or aggregate type from the closed v1 set; type aliases are transparent and equality is structural. | Valid: `ptr<0>` for a generic pointer. Invalid: an undeclared address space (V306). |
| Effect | A declared observable capability of a function or instruction. | A token from the closed set of 16 state effects and 4 control effects, or an item in a general effect row; a function's row covers its body's effects. | Valid: a function declaring `{ read }` whose body contains only loads. Invalid: a function declaring `{ }` whose body writes (V624). |
| State token | A linear witness of memory and effect order. | A value of type `state` or `region<@r>` consumed and produced by memory steps and stateful calls, transferred exclusively along branch edges. | Valid: a load consumes `%s` and produces `%s1`. Invalid: two uses of `%s` on one path (V604). |
| Certificate | A linear witness of disjointness. | A value of type `cert` produced by `cert_disjoint` and consumed by `state_split`; the verifier checks the disjointness claim. | Valid: `%c = cert_disjoint %a, %la, %b, %lb` then `state_split %s, %c`. Invalid: using `%c` as an operand of any other instruction. |
| Memory profile | The module's declared visibility and allowed-memory contract. | Exactly one of `single_thread`, `release_acquire`, `sequentially_consistent`, and `device`, with `allow_atomics`, `allow_mmio`, `allow_volatile`, and `thread_scope`. | Valid: `single_thread` with `allow_atomics false`. Invalid: an atomic instruction under `single_thread` (V625 when `atomic` is declared; V624 when the declaration omits it). |
| Target descriptor | The module's declared machine contract. | Triple, endianness, pointer width, features, address spaces, calling conventions, stack alignment, maximum alignment, object format, relocation model, code model, freestanding flag, dynamic linking, dynamic loader, symbol versioning, unwind model, GC model, debug model, feature dispatch, optional Wasm profile, and optional component and board blocks. | Valid: `x86_64-unknown-linux-gnu` with declared address spaces. Invalid: an undeclared triple (V700). |
| Trap | An observable terminal failure. Its code is a diagnostic (ADR-071). | A runtime event with a T-code from T0 through T38, terminal, occurring before mutation, preserving earlier observables. | Valid: `trap T1` for division by zero. Invalid: a trap code outside T0 through T38 (V318). |
| Feature | A declared v1 capability. | A member of the closed 30-flag set from `coda.v1.core` through `coda.v1.exceptions`; required when the module uses a construct belonging to it. | Valid: a module using atomics declares `coda.v1.atomics`. Invalid: an unknown feature name (V116). |

### 6.2 Verification terms

| Term | Intuition | Formal definition | Examples |
| --- | --- | --- | --- |
| Verifier rejection | A checked "no" before anything runs. | A diagnostic with a V-code and no execution trace, produced before execution, optimization, or publication. | Valid: `V404` for a block with two terminators. Invalid: a rejection that occurs after partial execution. |
| V-code | The verifier's error namespace. | A code from V100 through V819, listed in the master ledger; unknown codes are reserved and must not be emitted. | Valid: `V500` for an unknown opcode. Invalid: a diagnostic naming a code not in the ledger. |
| T-code | The runtime trap namespace. | A code from T0 through T38, distinct from verifier error codes. | Valid: `T2` for pointer arithmetic overflow. Invalid: `P5` used as a runtime trap code. |
| Declared assumption | An explicit external premise. | A sync declaration, import signature, target feature, or memory profile condition recorded in the module contract; violating it voids that boundary's guarantee. | Valid: a sync declaration for a mutex with ordering and scope. Invalid: an unstated assumption that a foreign call does not write memory. |
| Translation validation | Rechecking a transform's semantic obligation. | An independent checker recomputes the simulation obligation from the input and output bodies using the proof record's rule, side conditions, and checker revision. | Valid: a load-elimination proof record with recomputed side conditions. Invalid: trusting the optimizer's assertion alone. |
| Proof record | The audit trail of one rewrite. | A record naming input, output, rule, side conditions, simulation relation, and checker revision. | Valid: a record whose checker revision is pinned. Invalid: a record that names only the output body. |
| Simulation relation | The statement of what "preserved" means for a transform. | A relation between source and target observations under the declared target, memory, and environment contract. | Valid: a relation preserving traps, calls, volatile events, and divergence. Invalid: a relation that compares only normal return values. |
| Resource contract | A declared upper bound on runtime resources. | Optional unsigned 64-bit fields `max_alloc_calls`, `max_alloc_bytes`, `max_stack_bytes`, `max_work`, `max_ops`, `max_live_heap`, and `max_suspensions`, checked after lowering and register allocation. | Valid: a function with `max_alloc_bytes 4096`. Invalid: a required bound that is not met and still published. |
| Observable property | A behavior a transform must preserve. | Entry ABI, returns, externally observable memory, traps, calls, volatile and device events, divergence, and required progress under the declared profile. | Valid: preserving a volatile store across a transform. Invalid: deleting a call because its result is unused. |
| Trusted base | The components whose correctness is assumed. | The verifier, the reference interpreter, the translation validators, and the artifact reader, each with its own proof obligations. | Valid: an independently audited checker revision. Invalid: a hash alone treated as certification of a proof or executable. |

### 6.3 Resolved distinctions

- **Coda and Plectra.** Coda is the current name. Plectra is the legacy name.
  The rename direction is `plectra/` to `coda/` (ADR-002). Issue titles may
  still use the old name; the specification uses Coda.
- **Wire v0 and Wire v1.** v0 is frozen JSON with one block and `i32`
  values. v1 is canonical text and binary with typed SSA, a CFG, memory
  state, and target metadata. A reader must not silently upgrade v0 to v1.
- **Pure, state-pure, and total.** A function is *pure* when its effect set
  is empty. It is *state-pure* when it has no state effect but may have
  `trap`, `diverge`, `fail`, or `throw`. It is *total* when its effect set
  contains none of `trap`, `diverge`, `fail`, and `throw`. A state-pure
  function has no state parameter or result (ADR-025).
- **Effect, trap, failure, exception, and divergence.** An effect is a
  declared capability. A trap is a terminal runtime event with a code. A
  failure is a recoverable typed control effect caught by `try`. An exception
  is a typed unwind caught by `try_exc`. Divergence is non-return without a
  trap. They are distinct observations.
- **Block parameter and phi.** A block parameter is a typed parameter of a
  block supplied by every incoming edge; Coda does not have phi nodes
  (ADR-005). Edge operands are evaluated simultaneously before assignment.
- **Certificate and proof record.** A certificate is a runtime-linear token
  consumed by `state_split`. A proof record is metadata about a transform
  rewrite. They live at different levels and are not interchangeable.
- **State token and authority grant.** A state token orders effects along a
  path. Authority is a set of grants `(origin, [lo, hi), atom)` that permit
  reads, writes, atomic operations, volatile access, MMIO access, or
  execution over a range of a live origin. The token carries the state; the
  state contains the grants.
- **State and cert.** Both are linear. A state token orders memory steps; a
  certificate witnesses disjointness for a split. A certificate is consumed
  only by `state_split`.

## 7. Normative language

The words MUST, MUST NOT, SHOULD, and MAY are used as follows.

- **MUST** and **MUST NOT** state requirements whose violation makes a module
  invalid, a transform unvalidated, or an artifact nonconforming.
- **SHOULD** states a requirement that an implementation may deviate from
  only with a recorded, reviewed reason; the deviation is not silently
  accepted.
- **MAY** states a permitted implementation choice.

A requirement on an implementation includes its readers, writers, verifier,
passes, backends, session layer, and artifact layer. A local resource limit
lower than a normative hard limit is permitted only if it rejects with a V8xx
code and never truncates or reinterprets input. Diagnostic wording is not the
semantic oracle; error codes, trap codes, accepted or rejected modules, and
emitted bytes are.

## 8. Relation to open issues

This document states commitments that the open issues must satisfy. It does
not close any of them.

| Issue | Topic | Coda commitment | Primary chapters |
| --- | --- | --- | --- |
| #16 | Lower checked runtime terms through a single adapter | The adapter erases irrelevant evidence, specializes known dictionaries, lowers runtime values, cleanup paths, closures, and layouts, and produces an independently verifiable module. Observations are compared with a reference evaluator, and independent IR builds remain possible. | `17-wire.md`, `26-lyren.md` |
| #17 | Extend Coda beyond single-block `i32` | Typed control flow, calls, memory operations, verifier rejection categories, versioning, and a reference execution comparison for valid Wasm output. | `04-values.md`, `07-control.md`, `09-memory.md` |
| #75 | External ABI, target layout, and Wasm component boundaries | Target descriptors, pointer spaces, calling conventions, field layout, failure across boundaries, freestanding contracts, and the separation of Wasm Core from Component and WASI. | `18-targets.md`, `19-abi.md`, `21-wasm.md` |
| #76 | Artifact compatibility and cache eviction | Version negotiation, identity and invalidation keys, atomic publication, limits, leases, eviction order, and the relationship between the Wire reader and the LYRA 1.0 container. | `24-sessions.md`, `25-versioning.md` |

## 9. ADR alignment

| Principle or topic | ADRs | Normative chapters |
| --- | --- | --- |
| Standalone and source-language independent | ADR-001, ADR-002, ADR-051 | This file, `02-modules.md` |
| Wire versioning and compatibility | ADR-003, ADR-036, ADR-038, ADR-055 | `29-migration.md`, `17-wire.md`, `25-versioning.md` |
| Typed SSA and explicit CFG | ADR-004, ADR-005, ADR-006 | `04-values.md`, `07-control.md` |
| Closed type set and structural equality | ADR-007, ADR-008, ADR-009 | `03-types.md` |
| No implicit poison and explicit traps | ADR-010, ADR-011, ADR-029 | `12-effects.md`, `13-execution.md` |
| State tokens, certificates, branch and join | ADR-012, ADR-013, ADR-014, ADR-015, ADR-016, ADR-056, ADR-061 | `11-state.md` |
| Atomics, volatile, MMIO, and trace | ADR-017, ADR-018, ADR-019 | `12-effects.md` |
| Origins, provenance, and opaque pointers | ADR-020, ADR-021 | `09-memory.md` |
| Targets and ABI | ADR-022, ADR-023, ADR-047, ADR-048, ADR-049, ADR-057, ADR-062 | [targets and ABI](18-targets.md) |
| Effects and multiple results | ADR-024, ADR-025, ADR-026 | `12-effects.md`, `03-types.md` |
| Function references, tail calls, and absent features | ADR-027, ADR-028, ADR-030, ADR-031, ADR-058, ADR-060 | `07-control.md` |
| Deterministic layout and globals | ADR-032, ADR-033 | `03-types.md`, `02-modules.md` |
| Resource contracts and limits | ADR-034, ADR-040, ADR-043, ADR-059, ADR-060 | `12-effects.md`, `16-passes.md` |
| Ownership is a frontend concern | ADR-035, ADR-063 | `09-memory.md` |
| Canonical encoding and deterministic output | ADR-037 | `17-wire.md` |
| Error namespaces | ADR-039 | `14-verifier.md` |
| Passes, validation, and cost | ADR-041, ADR-042, ADR-043, ADR-044 | `16-passes.md`, `15-validation.md` |
| Sessions, caching, artifacts | ADR-045, ADR-046 | [sessions](24-sessions.md) |
| Bootstrap and target path | ADR-050 | `27-roadmap.md` |
| Debug information and security | ADR-052, ADR-053 | `25-versioning.md` |
| Testing and migration | ADR-054, ADR-055, ADR-063 | `14-verifier.md`, `29-migration.md` |

## 10. Summary

Coda is a small, closed, standalone SSA intermediate representation. Its
final goal is to be the checked lowering target for Lyren and other front
ends, with the closed twelve-target set and verification at every gate. Its principles
are verification-first, no implicit poison, explicit memory state tokens and
effects, independent translation validation, standalone lightweight
determinism, Lyren independence, Wasm and native targets, bounded resources,
a complete closed v1 feature set, and distinct failure outcomes.

These principles are constraints on what an implementation may do. A module
that passes verification has been checked, not merely parsed. A transform
that passes validation has a recomputed obligation, not merely an optimizer's
claim. A target image has passed both its target validator and Coda's own
translation checks. A trap is an observable terminal event, not a permission
for the compiler to assume anything. Wire v0 remains exactly as it is, and
Wire v1 is specified as a new format with its own reader. The open issues
#16, #17, #75, and #76 carry the implementation work; this document fixes the
commitments that work must preserve.
