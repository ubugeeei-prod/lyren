# Coda Wire v1 Architecture Decision Records · 7

[← 35-decisions-06](35-decisions-06.md) · [Contents](README.md) · [35-decisions-08 →](35-decisions-08.md)

[Extension proposal](contracts.md#extension-proposal) · “Wire v1” here denotes the proposed format · Part 7 of 9

## ADR-050: B0 is the seed image and executor; C0 owns syntax, typing, and ELF; Coda is the optional main backend

**Status:** Accepted.

**Context:** The Lyren bootstrap has B0, S0, and C0 stages. B0 is a small,
readable seed instruction image executed by the small seed executor. It
validates a bounded instruction image before execution and checks integer
operations, calls, branches, storage, stream I/O, and fuel. C0 is the Lyren
compiler for the S0 subset and, under design 17.1, owns syntax, type checking,
and ELF output. The first C0 image came from a temporary Rust transcription
whose host tool is not in the checkout; the independent audit of that first
translation is issue #8. The B0 native lowerer in this checkout is the
separate B0 native path, not the design 17.1 C0 ELF path. C1 through C3 are
planned language stages. Lyren's self-host is contained in `lyren/` and does
not pass through Coda. Coda is a standalone IR and an optional backend that
becomes the main backend after bootstrap. Issue #16 lowers checked runtime
terms to Coda, and issue #17 extends Coda beyond single-block i32. A fixed
point is reproducibility evidence, not correctness evidence.

**Decision:** B0 is the bootstrap seed instruction image and the seed executor
contract. C0 owns syntax, type checking, and ELF output for its S0 subset. The
B0 native lowerer is a separate B0 native path for bootstrap and comparison;
it is not the C0 ELF path and not the Coda backend. Coda is an optional backend
for C0 through C3 that becomes the target main backend for ordinary programs
after bootstrap. Wire v1 implementation and that routing wait until the Lyren
compiler handles enough syntax. The Coda tools are written in Lyren and built
by the Lyren compiler, but the Coda verifier, pass pipeline, and target contracts are
independent of the implementation language and of B0. Coda is not a required
dependency of the bootstrap chain. A migration from B0 to Coda must preserve
the B0 observables, including exit status, output, traps, and divergence, and
must not silently replace the bootstrap path before Coda has independent
evidence. The first C0 image provenance is recorded, and a fixed point is
reported as reproducibility only.

**Rationale:** The bootstrap path must be small, reproducible, and independent
of the compiler it builds. Design 17.1 separates the seed executor, the C0
compiler and ELF writer, and the optional backend so that each has one
contract. Keeping Coda as an optional backend until it has independent
evidence lets the bootstrap chain remain self-contained, while the separate
B0 native path remains available for comparison and handoff. Treating the
fixed point as reproducibility avoids claiming that a byte-identical rebuild
proves the translating program correct.

**Consequences:** The bootstrap documentation and tests must keep the B0 seed
image, the C0 rebuild and ELF output, and the separate B0 native path distinct
from Coda tests. Coda must not be required to build the seed or the first
driver. The first C0 image provenance and the independent audit are recorded
with the bootstrap evidence. A Coda backend must be compared with B0 on shared
observables before it becomes the default. The roadmap must place Coda after
the B0 bootstrap and after the IR extension work, and the integration plan
must keep the design 17.1 responsibility split. A migration must record the
first generation, the expected representation changes, and the audit result.

**Rejected Alternatives:**

1. **Replace B0 with Coda immediately.** Rejected because the bootstrap chain
   needs a small, reproducible seed and an independently audited first image.
   Replacing it before Coda has equivalent evidence would make the bootstrap
   depend on the new compiler.
2. **Require the Coda backend to build Coda from the start.** Rejected
   because Coda is a set of Lyren programs. Its first build needs a Lyren
   compiler that works without Coda; requiring the Coda backend there would
   create a circular dependency. The repository requires a fixed point to
   check reproducibility, not correctness.
3. **Make B0 the Coda IR or reuse the B0 verifier for Coda.** Rejected because
   B0 is a bounded stack image with different operations, limits, and
   semantics. Sharing a verifier would conflate two contracts and would not
   give Coda typed SSA, memory tokens, or target metadata.
4. **Let the B0 native lowerer own the C0 ELF output path.** Rejected because
   design 17.1 assigns syntax, type checking, and ELF output to C0. The B0
   native path is separate and is retained for bootstrap and comparison.
5. **Treat the fixed point as correctness evidence.** Rejected because a
   byte-identical rebuild can reproduce a shared error. Correctness evidence
   is the independent verifier, the reference interpreter, differential tests,
   negative cases, target validators, ABI peer runs, and the independent audit
   of the first image.

**Related Files:** [`26-lyren.md`](26-lyren.md),
[`27-roadmap.md`](27-roadmap.md),
[`32-toolchain.md`](../../../lyren/.x/spec/32-toolchain.md),
[`33-build.md`](../../../lyren/.x/spec/33-build.md),
[`README.md`](../../README.md),
[`39-open.md`](../../../lyren/.x/spec/39-open.md),
[`36-registry.md`](36-registry.md).

**References:** MASTER-LEDGER §16; `lyren/.x/spec/32-toolchain.md`
"Repository and bootstrap stages" and "Lowering and Coda";
`lyren/.x/spec/33-build.md` bootstrap exit criteria; `coda/README.md`
future-work paragraph; issues
[#8](https://github.com/ubugeeei-prod/lyren/issues/8),
[#16](https://github.com/ubugeeei-prod/lyren/issues/16), and
[#17](https://github.com/ubugeeei-prod/lyren/issues/17).

## ADR-051: Coda does not depend on Lyren proof terms; Lyren erases evidence before lowering

**Status:** Accepted.

**Context:** The Lyren toolchain contract requires checking names, types,
evidence, usage, effects, and lifetime obligations before erasure; keeping
transparent computation available where conversion reads it; erasing
irrelevant evidence; specializing known dictionaries; and lowering runtime
values, explicit cleanup paths, and closures into an independently verifiable
IR. Other front ends must be able to use Coda without a Lyren installation or
Lyren proof terms. The Lyren kernel chapter requires a translation certificate
for each lowering pass. Issue #16 requires erasing only proven irrelevant
terms, computing layouts, lowering through a single adapter, comparing
execution with a reference evaluator, and preserving independent IR builds.

**Decision:** Coda does not depend on Lyren proof terms. Lyren checks names,
types, evidence, usage, effects, and lifetime obligations before lowering and
erases evidence that is computationally irrelevant. It specializes known
dictionaries and lowers runtime values, explicit cleanup paths, and closures.
The lowering produces Wire v1, a Coda certificate, a declared assumption, or
an explicit runtime check; it does not pass a Lyren proof term into the
executable semantics. The Coda verifier independently checks the module it
receives. A fact that Coda needs for optimization or validation must be
represented in a Coda contract that the verifier can check. Coda translation
validation covers the Coda passes and Coda target lowering; it does not
validate the Lyren-to-Coda adapter. The adapter has separate obligations: a
differential comparison with the Lyren reference evaluator, an independent IR
build, a proof or observation record, an erasure check, a layout and ABI check,
and a source-level negative corpus. The Coda verifier does not check source
ownership, borrowing, source linearity, drop order, nominal type identity, or
the source effect row.

**Rationale:** A proof term that the backend cannot check is an unverified
assumption. Erasing evidence before lowering keeps the executable IR small and
lets the Coda verifier check only the runtime contract. Specializing known
dictionaries and lowering runtime values preserves the behavior that the
source language needs without carrying source types into the backend. This is
also what allows non-Lyren front ends to use Coda.

**Consequences:** The Lyren-to-Coda adapter must be the single place where
checked Lyren terms become Wire v1. It must preserve evaluation order,
failure, divergence, cleanup, and resource bounds. Coda must not read Lyren
proof terms or require a Lyren installation. Tests must compare the Coda
execution with the Lyren reference evaluator on the same inputs and must
distinguish unsupported inputs from rejection, trap, and divergence. The
lowering record must state the erased evidence and the remaining Coda
obligations. The adapter validation record must name the erased evidence, the
retained obligations, the source effect row, the Coda declaration, the target
descriptor, the memory profile, the feature set, the layout revision, the
resource contract, and the checker revision. A Coda runtime trap is a defense,
not a source ownership proof. An assumption is not reported as a proof. The
exit criterion for Coda as Lyren's backend requires both the Coda verifier
evidence and the adapter validation evidence.

**Rejected Alternatives:**

1. **Pass Lyren proof terms into Coda and let the backend recheck them.**
   Rejected because Coda would depend on Lyren's type system and proof terms,
   and other front ends could not use the same backend. It also moves proof
   checking into the execution IR.
2. **Reconstruct Lyren source types from Coda types during optimization.**
   Rejected because Coda is an erased IR and does not carry source types,
   regions, or evidence. Reconstruction would be ambiguous and would make the
   optimizer depend on a specific front end.
3. **Trust a Lyren "checked" flag and skip Coda verification.** Rejected
   because the lowered module can contain a malformed state flow, an invalid
   origin, or an invalid target operation. Coda must check the module it
   receives.
4. **Lower source constructs such as dictionaries and evidence as ordinary
   runtime values.** Rejected because it would keep source-language constructs
   in the backend and would make the erased representation larger. Known
   dictionaries are specialized and irrelevant evidence is erased.

**Related Files:** [`32-toolchain.md`](../../../lyren/.x/spec/32-toolchain.md),
[`10-elaboration.md`](../../../lyren/.x/spec/10-elaboration.md),
[`12-kernel.md`](../../../lyren/.x/spec/12-kernel.md),
[`41-semantics.md`](../../../lyren/.x/spec/41-semantics.md),
[`15-validation.md`](15-validation.md),
[`26-lyren.md`](26-lyren.md),
[`semantics.md`](semantics.md),
[`36-registry.md`](36-registry.md).

**References:** MASTER-LEDGER §1 and §13; `lyren/.x/spec/32-toolchain.md`
"Lowering and Coda"; `lyren/.x/spec/10-elaboration.md` erasure and relevance;
`lyren/.x/spec/12-kernel.md` translation certificates; issue
[#16](https://github.com/ubugeeei-prod/lyren/issues/16).

## ADR-052: Debug information and source maps live in artifact sections, not core Wire v1

**Status:** Superseded by ADR-064.

**Context:** Wire v1's core semantics includes types, instructions, blocks,
memory state, traps, target descriptors, and limits. Debug information is not
part of the executable semantics. The artifact container has kind 6 for
source maps and kind 10 for debug metadata. The toolchain contract says proof terms, package indexes, and
compiler state must not be included in ordinary executables, and debug or
unwind metadata may be removed only when the selected profile permits it. The
Lyren inspection chapter requires source correspondence and stable
correspondence through erasure and optimization.

**Decision:** Debug information and source maps live in artifact sections, not
in the core Wire v1 format. A Coda artifact carries source maps in kind 6 and
dependency observations in kind 7. The Wire v1 module does not contain debug
information, source names, or source locations as executable semantics. A
compiler may keep source correspondence in a sidecar or artifact section, and
it may use that information for diagnostics and inspection. Debug metadata
must not change the module's execution, trap behavior, or memory layout.

**Rationale:** Debug data is large, optional, and often target-specific. If it
were part of the core module, it would change module identity and would make
every reader decode data that it may not need. Keeping it in an artifact
section lets a consumer load it on demand and lets a size build omit it when
the profile permits. It also keeps the executable image free of proof and
compiler state.

**Consequences:** The Wire v1 reader must not require debug data. The
artifact reader must load kind 6 only when a query asks for it and must check
its limits and digest. The writer must not put debug data into executable
sections. A pass may remove debug metadata when the selected profile permits,
but it must not change the source correspondence of a retained observation
without recording the change. Tests must include a module compiled with and
without a source map and must confirm that execution is identical.

**Rejected Alternatives:**

1. **Put debug information in the core Wire v1 module.** Rejected because it
   would change the module identity and would force every reader to decode
   optional data. Debug information is not executable semantics.
2. **Strip all debug information and forbid source maps.** Rejected because
   inspection, diagnostics, and source correspondence require a way to map
   emitted code to source. The artifact container provides that way.
3. **Embed DWARF or another target debug format in the executable image.**
   Rejected because the executable image must not carry proof, compiler state,
   or optional debug data unless a selected profile explicitly permits it.
   The artifact section is the default.
4. **Let debug metadata change optimization choices.** Rejected because debug
   data is not a semantic input. An optimization must be selected by the
   deterministic cost model, not by whether debug information is present.

**Related Files:** [`25-versioning.md`](25-versioning.md),
[`17-wire.md`](17-wire.md),
[`34-artifacts.md`](../../../lyren/.x/spec/34-artifacts.md),
[`24-layout.md`](../../../lyren/.x/spec/24-layout.md),
[`semantics.md`](semantics.md),
[`36-registry.md`](36-registry.md).

**References:** MASTER-LEDGER §1 and §14; `lyren/.x/spec/34-artifacts.md`
kind 6 source maps, kind 10 debug metadata, and kind 7 dependency observations; `lyren/.x/spec/32-toolchain.md`
executable contents and debug metadata; `lyren/.x/spec/24-layout.md`
proof-only data outside the deployed image.

## ADR-053: Untrusted input is verified before execution; no remote cache trust; explicit sandbox boundaries

**Status:** Accepted.

**Context:** A Coda module or artifact may come from an untrusted source. The
verifier must reject malformed input before execution, and a rejection has no
trace. The artifact contract says an untrusted hash does not certify a type,
proof, or executable, and remote native cache trust is not the default. A
consumer needs independent checking or a trusted local producer. The
execution chapter requires a safe well-typed program to have no undefined
execution under declared environment assumptions and requires unsupported
models to be rejected rather than treated as success. The freestanding and
target contracts define explicit external assumptions.

**Decision:** Untrusted input is verified before execution. A reader checks
the wire format, version, features, limits, and structure; the verifier checks
the semantic contract; only a verified module may execute or optimize. A
remote cache is not trusted by default, and a content digest is not a
certificate for a type, proof, or executable. A consumer must independently
check the payload or trust a local producer. Sandbox boundaries are explicit:
an external call, an import, a device access, or a host capability must be
declared, and an operation outside the declared boundary is rejected.
Unsupported models and exhausted exploration are reported as unsupported or
inconclusive, not as success.

**Rationale:** A digest identifies bytes but cannot authenticate the producer
or the meaning of the bytes. Verification before execution keeps a malformed
module from reaching a backend or an interpreter. Explicit sandbox boundaries
make the assumptions of a module inspectable and prevent a hidden host service
from becoming an undeclared dependency.

**Consequences:** The verifier must run before execution and must report a
rejection without a trace. The artifact reader must verify the digest and the
payload, and the consumer must still check the Wire module. A remote cache
must not be trusted without an independent check or a local trust decision.
The target descriptor and module contract must declare imports and external
effects. The interpreter must report unsupported models separately from
program failure. Tests must include an untrusted artifact with a valid digest
but an invalid module, an undeclared import, and a sandbox violation.

**Rejected Alternatives:**

1. **Trust a content digest as a certificate for the payload's type, proof,
   or executable.** Rejected because a digest authenticates bytes, not
   meaning, and a digest cannot authenticate its own implementation. A
   consumer must check the payload or trust a local producer.
2. **Execute a module before verification to save time.** Rejected because a
   malformed module could mutate state, trap in an uncontrolled way, or reach
   an operation that the verifier would have rejected. Verification precedes
   execution.
3. **Trust remote native caches by default.** Rejected because a remote cache
   is an untrusted input. The artifact contract requires independent checking
   or a trusted local producer.
4. **Rely on the host sandbox alone to enforce capability boundaries.**
   Rejected because the module contract must declare its imports and effects,
   and a host sandbox does not make an undeclared capability visible to the
   verifier. Both the module contract and the host boundary are needed.

**Related Files:** [`25-versioning.md`](25-versioning.md),
[`24-sessions.md`](24-sessions.md),
[`14-verifier.md`](14-verifier.md),
[`30-execution.md`](../../../lyren/.x/spec/30-execution.md),
[`34-artifacts.md`](../../../lyren/.x/spec/34-artifacts.md),
[`semantics.md`](semantics.md).

**References:** MASTER-LEDGER §10, §14; `lyren/.x/spec/30-execution.md`
checked execution and trust manifest; `lyren/.x/spec/34-artifacts.md`
untrusted hash and remote cache; `coda/.x/spec/semantics.md` verification
before execution.

## ADR-054: Testing uses a reference interpreter, differential tests, and negative verifier cases

**Status:** Accepted.

**Context:** Wire v0 has an existing verifier, a scalar execution contract, a
Wasm emitter, native sessions, and exact fixtures. The v1 graph and memory
rules have specification cases but no executable runner in the current
checkout. The execution contract says a bounded interpreter charges one unit
before each transition and that a fuel stop, host stack exhaustion, or engine
limit is inconclusive for mathematical divergence. A verifier rejection
precedes execution and has no trace. The test protocol requires an independent
oracle, reproducible replay, and separate categories for rejection, trap,
crash, timeout, and unsupported input. The reference interpreter models the
thread scheduler, channels, futures, handlers, GC, exceptions, and dynamic
loading; a run that depends on an unsupported schedule, blocking model,
executor, collector, ABI, or dynamic loader is
`Inconclusive(unsupported_model)`.

**Decision:** Wire v1 testing uses a reference interpreter, differential tests,
and negative verifier cases. The reference interpreter implements the
operational semantics and reports rejection, trap, divergence, timeout, and
unsupported input as distinct outcomes. The reference interpreter models the
explicit scheduler and reports `Inconclusive(unsupported_model)` for a run
that depends on a schedule, synchronization protocol, executor, collector,
ABI, or dynamic loader it does not model; an inconclusive run is not counted
as a pass, a trap, or a divergence.
Differential tests compare the reference interpreter with a backend or with
the v0 path where the programs overlap. Negative verifier cases cover each
V-code family and confirm that the module is rejected before execution. The
Lyren-to-Coda adapter is a separate validation layer with its own differential
comparison, independent IR build, erasure check, layout and ABI check, and
source-level negative corpus. Tests compare semantic observations, not
diagnostic wording; a code and a byte offset may be checked where the contract
fixes them. A bounded run that stops on fuel is reported as inconclusive, not
as divergence. Tests must be reproducible from a clean input and must not
depend on wall-clock time.

**Rationale:** A reference interpreter gives an independent oracle for the
semantics and catches a backend that emits valid but wrong code. Negative
verifier cases confirm that the verifier rejects malformed modules instead of
letting them reach execution. Differential tests compare two implementations
of the same contract, which is stronger than a single golden output. The
outcome categories prevent a timeout or a rejected module from being counted
as a passing trap.

**Consequences:** The test suite must include valid programs, rejected
modules, trapping programs, divergent programs, and unsupported inputs. It
must record the target, profile, features, memory profile, and input
observations. A differential test must use the same input and the same
observable definition for both paths. A negative test must assert the V code
or the rejection category, not a free-form message. A fuel-limited run must be
reported as inconclusive. A run with an unsupported schedule or model must be
reported as `Inconclusive(unsupported_model)`, not as a successful execution. The test
runner must not depend on a specific diagnostic wording. The adapter
validation layer records its own observations and negative cases; a Coda
verifier acceptance alone is not adapter validation evidence.

**Rejected Alternatives:**

1. **Test only positive programs.** Rejected because a verifier that accepts
   malformed modules would pass a positive-only suite. Negative verifier cases
   are required to check rejection before execution.
2. **Use only the Wasm validator as the oracle.** Rejected because the Wasm
   validator checks target types and stacks, not the Coda source contract.
   A reference interpreter and differential tests are needed.
3. **Compare exact diagnostic text as the semantic oracle.** Rejected because
   the repository treats diagnostic wording as unfrozen. The code and the
   rejection-versus-trap distinction are the semantic oracle.
4. **Treat a fuel stop or host limit as a proof of divergence.** Rejected
   because the execution contract says those stops are inconclusive for
   mathematical divergence. A separate bounded-execution category is required.
5. **Run only a single implementation without an independent oracle.**
   Rejected because the same bug could appear in the interpreter and the
   backend. A differential test and an independent reference are stronger.

**Related Files:** [`13-execution.md`](13-execution.md),
[`14-verifier.md`](14-verifier.md),
[`15-validation.md`](15-validation.md),
[`26-lyren.md`](26-lyren.md),
[`28-wire-v0.md`](28-wire-v0.md),
[`30-execution.md`](../../../lyren/.x/spec/30-execution.md),
[`32-toolchain.md`](../../../lyren/.x/spec/32-toolchain.md),
[`semantics.md`](semantics.md).

**References:** MASTER-LEDGER §13; `coda/.x/spec/semantics.md` scalar
execution and pass obligations; `lyren/.x/spec/30-execution.md` replay and
observation categories; `lyren/.x/spec/32-toolchain.md` test protocol.

## ADR-055: v0-to-v1 migration is explicit; v0 semantics are preserved and never silently upgraded

**Status:** Accepted.

**Context:** Wire v0 is frozen and has its own reader, P1-P9 diagnostics,
single-block i32 semantics, sessions, and Wasm v1 emitter. Wire v1 is a new
format with typed SSA, explicit CFG, memory, traps, and target metadata. The
existing v0 modules, sessions, and fixtures must remain usable. A v1 reader
may expose a separate v0 compatibility mode, but it must not silently upgrade
v0 semantics to v1 semantics. The master ledger says a v0 reader must never
accept a v1 module as v0. Issue #76 requires a migration policy and
compatibility observations.

**Decision:** Migration from Wire v0 to Wire v1 is explicit. A v0 module
remains a v0 module until a migration tool produces a v1 module and records
the migration. The migration preserves v0 observable behavior: modulo 2^32
arithmetic, call arity and recursion, exports, the return value, the v0
failure behavior, and the v0 diagnostics where a v0 consumer is used. The
migration maps each v0 function to a v1 function with typed SSA values,
explicit control flow, and the corresponding function signature. A v1 reader
may provide a separate v0 compatibility mode, but that mode must produce v0
semantics and P-code diagnostics, not v1 semantics. There is no automatic
in-place upgrade, no silent reader selection, and no silent acceptance of a v0
module as v1. The original v0 module remains usable after migration.

**Rationale:** A silent upgrade would change the program's meaning and its
error codes. It would also make a v0 test or artifact depend on which reader
opened it. An explicit migration gives the producer a chance to check the
translation and gives a consumer a clear version boundary. Keeping the
original v0 module available supports comparison and rollback.

**Consequences:** The migration tool must be deterministic and must record the
source and target versions, the target descriptor, the memory profile, and
any unsupported v0 construct. A v1 reader must reject a v0 module as v1 unless
the caller explicitly selects the v0 compatibility mode. The cache key must
include the wire version, so a v0 and a v1 module cannot collide. Tests must
compare the v0 and migrated v1 observations on the same inputs, including
modulo arithmetic, forward calls, recursion, and failure cases. A migration
must not claim to add memory or control-flow semantics that the v0 module did
not have.

**Rejected Alternatives:**

1. **Upgrade v0 modules in place when a v1 reader opens them.** Rejected
   because the module's version, error namespace, and semantics would change
   without the producer's knowledge. The migration must be explicit.
2. **Use one reader that auto-detects v0 or v1 from the input.** Rejected
   because auto-detection would make the accepted language depend on the
   reader's heuristics and could accept a malformed module under the wrong
   contract. The caller must select the version.
3. **Drop v0 support after v1 is available.** Rejected because v0 is frozen
   and has existing tests, sessions, and artifacts. Dropping it would remove
   the baseline and break existing consumers.
4. **Preserve v0 semantics by treating a v0 module as a v1 subset.** Rejected
   because v0 has different limits, diagnostics, and error behavior. A v1
   subset would silently change the observable contract.
5. **Migrate only the successful modules and reject the rest without a
   record.** Rejected because an unsupported construct must be reported with
   its source and reason, and a rejected migration must leave the original v0
   module usable.

**Related Files:** [`29-migration.md`](29-migration.md),
[`28-wire-v0.md`](28-wire-v0.md),
[`README.md`](../../README.md),
[`semantics.md`](semantics.md),
[`34-artifacts.md`](../../../lyren/.x/spec/34-artifacts.md),
[`36-registry.md`](36-registry.md).

**References:** MASTER-LEDGER §1 and §16; `coda/README.md` "Wire format v0";
`coda/.x/spec/semantics.md` scalar execution; `lyren/.x/spec/34-artifacts.md`
version evolution; issue
[#76](https://github.com/ubugeeei-prod/lyren/issues/76).

## ADR-056: Authority is a range-granular grant set; split, merge, and join have separate rules

**Status:** Accepted.

**Context:** The memory model, state-token chapter, and reference interpreter
must agree on what a state token carries. An origin-level permission set
cannot express the range restriction that a certificate gives a split, and a
single rule for combining states cannot serve both a control-flow join and a
concurrent merge. Lyren's `arc`, atomic, and volatile operations need authority
on ordinary heap, arena, stack, global, and thread-local origins. The review
found conflicting rules for split, merge, and initial authority.

**Decision:** Authority is a set of grants. A grant is
`(origin, [lo, hi), atom)`, where the atom is `read`, `write`, `atomic`,
`volatile`, `mmio`, or `execute`. The state token carries the current grant
set. The initial authority for `heap`, `arena`, `stack`, mutable `global`, and
`thread_local` is `read`, `write`, `atomic`, and `volatile`; constant globals
and constant data have `read`; function code has `execute`; external mappings
follow the external contract; device mappings have `mmio`, the access
direction, and `volatile` when the device contract declares volatile access.
The memory profile's `allow_atomics` and `allow_volatile` flags still control
whether the atomic and volatile effects are permitted.

`state_split` partitions the `write`, `atomic`, `volatile`, and `mmio` grants
of the input state by the two certified ranges; the first result receives the
part that intersects the first certified range and the second result receives
the remainder. `read` grants may be duplicated. `state_split` has no runtime
trap. `cert_disjoint` must be consumed by a `state_split` in the same block,
with no state-consuming or state-producing instruction between them; a
certificate passed through a block parameter or edge is V606.

`state_split_sync` keeps the input grants in both results under the declared
protocol. Its T15 trap covers only a violation of the protocol that the
reference interpreter models; a run that depends on an unmodeled protocol is
`Inconclusive(unsupported_model)`. `state_merge` unions the grants of a
matching split or sync. Identical grants merge idempotently, and overlapping
grants that are not the same grant are V606 and trap with T15 if reached at
run time. A control-flow join intersects the grant sets of the incoming
edges. Neither a merge nor a join can mint authority. `free` requires a
`write` grant over the full extent and the owner capability; there is no
`free` permission atom, and `free(null)` is T11.

**Rationale:** Range-granular grants make the certificate's restriction
expressible and let a split and its matching merge restore the original
authority. Union is sound for a matching merge because the split already
partitioned the grants; intersection is sound for a control-flow join because
only one incoming edge executes. Giving ordinary origins atomic and volatile
authority lets the v1 feature set represent Lyren's shared and device operations
without adding a grant-widening instruction. Keeping the profile flags as a
separate check preserves the profile contract.

**Consequences:** The verifier and interpreter must use the same grant model.
The verifier rejects a split or merge with malformed grants (V606), a
non-identical overlap at a merge (V606), and a certificate use outside the
same-block split (V606). The interpreter traps with T15 on a merge or modeled
protocol violation and reports `Inconclusive(unsupported_model)` for an
unmodeled protocol. A pass may not move an access across a split, merge, or
join in a way that widens authority. Tests cover atomic and volatile access on
each origin kind, split and merge round trips, control-flow join intersection,
non-identical overlap, certificate ordering, and `free(null)`.

**Rejected Alternatives:**

1. **Keep authority at origin granularity.** Rejected because a certificate
   restricts writes to a byte range and an origin-level set cannot express that
   restriction.
2. **Duplicate all authority at a split and intersect at a merge.** Rejected
   because the merge would lose the write authority that the split created and
   would allow overlapping concurrent writes.
3. **Union at a control-flow join.** Rejected because a path that never held a
   grant would gain it, violating the authority contract.
4. **Add a grant-widening instruction for atomic and volatile.** Rejected
   because the v1 feature set is closed; initial authority covers the ordinary
   origins, and a later revision can add a widening rule if needed.

**Related Files:** [`09-memory.md`](09-memory.md),
[`11-state.md`](11-state.md),
[`10-access.md`](10-access.md),
[`12-effects.md`](12-effects.md),
[`13-execution.md`](13-execution.md),
[`14-verifier.md`](14-verifier.md),
[`36-registry.md`](36-registry.md).

**References:** MASTER-LEDGER §3.5, §5.7, and §5.7.3; `coda/.x/spec/semantics.md`
memory and state requirements; review-effects H-1, H-2, M-1, M-2, M-3, M-4,
M-9, and M-10; `lyren/.x/spec/22-memory.md`.
