# Coda Implementation Roadmap · 4

[← 27-roadmap-03](27-roadmap-03.md) · [Contents](README.md) · [28-wire-v0 →](28-wire-v0.md)

[Development plan](contracts.md) · Milestones describe intended work. · Part 4 of 4

## 9. Phase 7: v1 target profiles, linking, and completion

### 9.1 Scope

Phase 7 implements the remaining v1 target features of
[ADR-064](35-decisions.md): Mach-O for `x86_64-apple-darwin`
and `aarch64-apple-darwin`; PE/COFF for `x86_64-pc-windows-msvc` and
`aarch64-pc-windows-msvc`; the board, Thumb, and AAPCS32 profile for
`thumbv7m-unknown-none-eabi`; the Wasm Component backend with version-locked WIT
worlds and the Canonical ABI; and dynamic linking with dynamic imports,
dynamic exports, a loader, relocation, and symbol resolution. Phase 7 also
completes the v1 target descriptor for the full target set and the ABI rules
for `win64`, AAPCS32, `pic`, `pie`, and the `large` code model.

Phase 7 implements the target validators, ABI fixtures, freestanding and
board audits, component identity, and dynamic-linking contract for these
targets. It does not add a new wire version; every target and feature is
selected by the v1 target descriptor and its `coda.v1.*` feature flag.

### 9.2 Dependencies

Phase 7 depends on Phase 6 and Phase 4. It depends on the target descriptor,
ABI, backend, and freestanding chapters, on issue #75, and on the v1 feature
semantics of Phase 6. Dynamic linking depends on the target descriptor and
the session and cache identity. The board profile depends on the board
descriptor, startup, vector and interrupt handling, and raw flash image. The
component backend depends on the WIT world and Canonical ABI contracts. The
B0 native path remains separate.

### 9.3 Deliverables

- A Mach-O backend with target descriptors, object format rules, symbol
  naming, relocation models, and entry-point rules for the Apple targets.
- A PE/COFF backend with target descriptors, object format rules, symbol
  decoration, the `win64` calling convention, relocation models, and
  entry-point rules for the Windows targets.
- A board, Thumb, and AAPCS32 backend with the board descriptor, board
  startup, vector and interrupt handling, memory ranges, the AAPCS32 return
  convention, and raw flash images.
- A Wasm Component backend with version-locked WIT worlds, the Canonical ABI,
  component identity, and emission. The backend emits a component for a
  component target; it does not silently fall back to Preview 1.
- A dynamic-linking layer with dynamic imports, dynamic exports, loader
  rules, relocation, symbol resolution, and lifetime rules.
- Target validators and ABI fixtures for every Phase 7 target, including the
  board and AAPCS32 scenarios, the component WIT and Canonical ABI cases, and
  the dynamic-linking cases.
- A completion record that maps every v1 feature flag and every target
  profile to its implementation phase and acceptance evidence.

### 9.4 Completion criteria

- Every Phase 7 target passes its target validator and its ABI fixtures. The
  object format is checked for the required headers, relocations, symbols,
  and entry rules.
- A Mach-O or PE/COFF image has the required object format, symbol naming,
  relocation, and entry rules. The `win64` convention is checked.
- A board program uses the board descriptor, startup, vector and interrupt
  handling, and raw flash image. The AAPCS32 return convention is checked.
- A component program uses a version-locked WIT world and the Canonical ABI.
  The component identity is part of module identity and every cache key. The
  backend emits the component; it does not silently fall back to Preview 1.
- A dynamic-linking program has an explicit loader, relocation, symbol
  resolution, and lifetime contract. A dynamic dependency in a freestanding
  image is rejected.
- A trap code maps to the target's observable failure with the same code. A
  prepared exception frame uses the v1 unwinding ABI; an unprepared frame is
  rejected. No output falls back silently to another target, profile, or the
  B0 path.
- The complete v1 feature set of
  [ADR-064](35-decisions.md) is implemented. Every feature flag
  and target profile has its implementation phase and acceptance evidence.
  The C3 feature coverage matrix of
  [`26-lyren.md`](26-lyren.md) section 2.1 is
  complete.
- The v0 cases, the 47 native cases, the sessions, the WASI polynomial, the
  14 semantics rows, the B0 path, and the Phases 1 through 6 behavior remain
  unchanged.

### 9.5 Differential tests

- Each Phase 7 target is compared with the reference interpreter for result,
  trap code, divergence, and observable events.
- A Mach-O or PE/COFF program is compared with its checked peer declaration
  and its ABI fixture. A board program is compared with the board descriptor
  and the AAPCS32 ABI peer.
- A component program is compared with its WIT world and Canonical ABI peer.
  The component identity is compared for a cache miss after a WIT or ABI
  change.
- A dynamic-linking program is compared with a static peer for the declared
  observable contract. A freestanding dynamic dependency is rejected.
- The C0 B0 path, the C0 Coda path, and the reference evaluator are compared
  on the Phase 7 targets and the shared programs.

### 9.6 Conformance corpus

The Phase 7 corpus contains target-descriptor and object-format cases for
Mach-O, PE/COFF, the board profile, and the Wasm component profile;
`win64`, AAPCS32, `pic`, `pie`, and `large` code model cases; board startup,
vector, interrupt, and raw flash cases; component WIT and Canonical ABI
cases; and dynamic-linking relocation, symbol, and lifetime cases. The v1
corpus of Phases 1 through 6 and the v0 corpus are retained unchanged.

### 9.7 Negative validation

The negative set includes an unknown target triple; an unsupported object
format; an unsupported calling convention; an ABI mismatch; a missing board
descriptor; a board target without the board startup or vector table; a
component emitted without a WIT world or Canonical ABI; a component identity
that omits the WIT world or ABI revision; a silent fallback from component to
Preview 1; a dynamic dependency in a freestanding image; a dynamic relocation
without an explicit contract; a Mach-O or PE/COFF symbol decoration error; a
`win64` or AAPCS32 return convention mismatch; and an output that falls back
silently to another target or to B0.

### 9.8 Performance and resource validation

Phase 7 reports per-root retention, loadable code, constants, initialized
data, zero-fill, noinit, alignment waste, relocations, unwind tables,
symbols, debug sidecars, total file bytes, and peak RAM for each target. It
counts data once in flash and once in RAM where a board profile applies. It
counts actual load ranges and gaps in a raw image and never treats an ELF
file length as a ROM budget. It reports the cost of dynamic linking against
static linking, the cost of the component boundary, and the cost of the board
startup and interrupt path. It checks that a user byte limit is met after
final linking. It reports estimate and measurement separately and pins
hardware, versions, workloads, and flags.

### 9.9 Risks

- A target ABI may be implemented from a mismatched specification.
- A Mach-O, PE/COFF, or board symbol, relocation, or entry rule may be wrong.
- A board startup, vector, or interrupt path may be incomplete.
- A component WIT world or Canonical ABI revision may be lost from identity.
- A component backend may fall back silently to Preview 1.
- Dynamic linking may reintroduce a runtime dependency into a freestanding
  image.
- A prepared and unprepared frame boundary may be conflated.
- The C3 feature coverage matrix may be declared complete while a Phase 7
  target or feature is missing.
- The separate B0 native path and the design 17.1 C0 ELF responsibility may be
  conflated.

### 9.10 Rollback

Each Phase 7 target is selected by its explicit target descriptor and feature
set and can be disabled without changing the Wire v1 format. A module that
requires a disabled target is rejected with the target error. The v0 Wasm
emitter, the B0 native backend, and the Phases 1 through 6 v1 behavior remain
available. A failed target validation blocks publication of that target
artifact. No output falls back silently to another target, another profile,
or the B0 path.

## 10. Issue mapping and dependency order

The four open issues are not independent. The order below is the closure
order. An issue may have early evidence in an earlier phase, but it closes
only when its acceptance examples, contracts, and negative controls are met.

| Issue | Phase | Closure condition | Depends on |
| --- | --- | --- | --- |
| #17 Extend Coda beyond single-block i32 | Phases 1 and 2 | Typed control flow, calls, memory operations, traps, effects, state tokens, versioning, and verifier rejection categories are implemented; valid modules are compared with reference execution; the v0 path is unchanged. The complete v1 feature set of ADR-064 is recognized and selected by its feature flags; the lowering contracts and the feature coverage matrix are recorded. | #75 target-descriptor and layout parts; Phase 0 baseline. |
| #75 External ABI, target layout, and Wasm component boundaries | Phases 1, 2, 4, and 7 | Target descriptors, pointer spaces, calling conventions, field layout, symbol naming, ownership of variable-size values, failure across boundaries, freestanding contracts, and the separation of Wasm Core, WASI Preview 1, and the component target profile and identity are implemented and tested. The Phase 4 backend emits ELF64, Wasm Core32, and WASI Preview 1 and rejects component emission with V706; the Phase 7 backend emits the component and implements the board, Thumb, and AAPCS32 profile. The component identity and the board profile are v1 targets. | #17 memory and target operations; the ABI and freestanding chapters; the v1 feature semantics of Phase 6. |
| #76 Artifact compatibility and cache eviction | Phases 1, 3, and 5 | Required and optional sections, version negotiation, identity and invalidation keys, atomic publication, limits, leases, eviction order, edition support, cold and warm builds, changed proofs, negative lookups, inlining, unknown sections, truncation, mixed versions, concurrent readers, and a tight disk budget are implemented. | #17 versioning; #75 target identity; Phase 3 pass pipeline; #19, #20, and #21 for the build, package, and performance integration. |
| #16 Lower checked runtime terms to Coda | Phases 5, 6, and 7 | The single adapter erases only proven irrelevant terms, computes layouts, lowers runtime values, cleanup paths, closures, effects, traps, state tokens, ownership, borrowing, linearity, and resource contracts, compares execution with the reference evaluator, preserves independent IR builds, and reports boundary cases and remaining gaps. It implements the feature coverage matrix, the v1 lowering contracts for every feature of ADR-064, the effect-row mapping, the resource-contract mapping, and the adapter validation boundary. Every feature is selected by its `coda.v1.*` flag and lowered to its v1 type, instruction, and effect row; a source construct that cannot be represented is rejected with an explicit lowering error. | #17; #75; the C1, C2, and C3 runtime terms of #10, #11, #12, and #13; the v1 feature semantics of Phase 6 and the target profiles of Phase 7. |

The dependency order is:

1. Phase 0 baseline, then the entry condition of
   [section 1.1](27-roadmap.md#11-entry-condition-for-wire-v1), then Phase 1 core, which
   provides the typed CFG, calls, traps, and versioning needed by every later
   phase.
2. Phase 2 memory, state, effects, and atomics, which completes the #17
   memory extension and the memory-related part of #75.
3. Phase 3 passes and translation validation, which makes optimization and
   target lowering independently checkable.
4. Phase 4 ELF64 and Wasm targets, which completes the initial target part
   of #75.
5. Phase 5 sessions, artifacts, versioning, #16 lowering, #76 artifacts, and
   Lyren compiler builds through the Coda backend.
6. Phase 6 v1 feature semantics and runtime: SIMD, arbitrary-width integers,
   `f128`, `fin`, threads and TLS, channels and blocking, async and futures,
   effect handlers and effect rows, recoverable `fail`, state regions, arena
   and stack scope, mutable views, feature dispatch, GC, exceptions and
   unwinding, niche, fast-math, core debug, and first-class collections.
7. Phase 7 v1 target profiles and linking: Mach-O, PE/COFF, board, Thumb,
   AAPCS32, Wasm Component, and dynamic linking. Phase 7 closes the target
   part of #75 and completes the v1 feature set of ADR-064.

The bootstrap provenance issues #8, #29, and #14 run in parallel with Coda
work but are not Coda blockers. They become prerequisites for the B0
downgrade and the self-host trust statement. The C1, C2, and C3 issues #10,
#11, #12, and #13 supply the syntax that the entry condition names before
Phase 1. Their remaining work runs in parallel with Phases 1 through 4 and is
a prerequisite for the full closure of #16. The artifact, package, and
performance issues #19, #20, and #21 are prerequisites for the full closure
of #76.

## 11. Acceptance corpus strategy

### 11.1 The 94 Wire v0 cases

The 94 Wire v0 cases are the frozen v0 regression corpus. They remain in v0
mode. Their expected P codes, byte offsets, exit status, and exact output
bytes are not edited to make a v1 implementation pass. They serve three
purposes: a v0 regression check, the input set for the explicit v0-to-v1
migration tests, and the oracle for the v0 Wasm compatibility profile. A v0
case is not a v1 conformance case. A migrated v0 module is a new v1 case with
its own recorded target descriptor, memory profile, and expected result.

### 11.2 The 47 native cases

The 47 native cases cover the compiler, the RPN front end, hand-encoded Wasm,
and the polynomial execution. They remain in the v0 native path. Their Wire
inputs are part of the session probe differential: 36 Wire inputs among the
47 cases are fed to both the standalone compiler and the session probe.
Inputs of at most 108,000 bytes must produce the same Wasm; every other input
must produce only `R`. These cases are not v1 conformance cases. They are
regression cases for the v0 path and comparison inputs for the Coda backend.

### 11.3 The 14 semantics rows

The 14 rows of `coda/.x/tests/semantics.jsonl` are specification oracles for
scalar execution, the graph extension, memory, and pass obligations. They
are not a complete execution corpus. Phase 0 adds a runner; the runner
records for each row the phase that owns the rule, the expected outcome, and
the fuel budget. A row that belongs to a later phase is reported as
unsupported until that phase implements it. Unsupported is never counted as
a passing rejection and never hidden from the coverage denominator. The
scalar rows, including the `double` and identity-caller examples, are
Phase 0 and Phase 1 evidence. The graph rows are Phase 1 evidence. The memory
rows are Phase 2 evidence. The pass-obligation rows are Phase 3 evidence.
New rows for v1 features are added under a new schema version and do not
change the 14 existing rows.

### 11.4 New v1 corpus

The v1 corpus is organized by rule family: module and encoding (V1xx), names
and symbols (V2xx), types and layout (V3xx), CFG, SSA, and dominance (V4xx),
instructions and operands (V5xx), memory, state, and effects (V6xx), target
and ABI (V7xx), limits and resources (V8xx), runtime traps (T0-T38), pass and
validation obligations, migration, sessions and artifacts, target output,
lowering, and feature coverage. The lowering cases include the feature matrix
of [`26-lyren.md`](26-lyren.md) section 3.10 and
the adapter validation boundary of section 3.13. Every row of the matrix is a
case family, including the features implemented in Phases 6 and 7. Each case
records the input bytes, the mode (v0, v1, or v0 compatibility), the target
descriptor, the memory profile, the module feature set, the expected outcome
(accept, reject, trap, divergence, inconclusive, or unsupported), the exact
diagnostic code and offset where applicable, the fuel budget where applicable,
and the expected artifact identity where applicable. Each case records a rule
identity, a path, and a SHA-256 digest. The runner verifies those three fields
and uses one input per process.

### 11.5 Oracle independence

The v0 oracle is the exact v0 byte output and the P code with its offset. The
v1 oracle is the reference interpreter. The Wasm oracle is the Wasm validator
and Wasmtime execution. The native oracle is execution on the declared
target. The ABI oracle is the checked peer declaration and the C17 and C++20
reference pairs in 12 combinations. The shared-program oracle is the B0
native path for the observables of exit status, standard output, trap code,
and divergence. The lowering oracle is the Lyren reference evaluator. No
oracle is allowed to be the implementation under test. A thread or future
program whose observation depends on interthread visibility uses the explicit
v1 runtime model implemented in Phase 6 or is recorded as
`Inconclusive(unsupported_model)`.

### 11.6 Coverage rules

The coverage denominator includes unsupported cases. A passing rejection
means the implementation matched the expected rejection, not that it executed
the input. The runner exit status is 0 when every selected case passes, 1
when a case fails or errors, and 2 when the selection is incomplete or
empty without a failure. A passing rejection must match the expected code and
offset. A coverage report must not infer a pass from a truncated or
duplicate log. An unsupported or inconclusive case is counted in the
denominator and is not reported as a pass, a rejection, or a trap.

## 12. Cross-phase gates

| Gate | Exit condition | Evidence |
| --- | --- | --- |
| G0 | Wire v0 is frozen and the baseline reproduces. | 94 v0, 47 native, sessions, WASI polynomial, 14 semantics rows, two paths. |
| Entry | Wire v1 implementation may start. | The approved design, the recorded language-form list, and a passing example of each form at the named Lyren compiler entry point. |
| G1 | The v1 core reader, writer, verifier, and interpreter are accepted. | V1xx-V5xx and V8xx negative cases, round-trip properties, fuel cases, v0 compatibility. |
| G2 | Memory, state, effects, and atomics are accepted. | V6xx and V7xx cases, trap-before-mutation, resource contracts, memory-profile cases. |
| G3 | Passes and translation validation are accepted. | Pass contracts, proof records, independent validation, negative transformations. |
| G4 | The initial ELF64 and Wasm targets are accepted. | Target validation, interpreter comparison, ABI fixtures, freestanding audit, determinism. |
| G5 | Sessions, artifacts, versioning, lowering, and Lyren compiler builds through the Coda backend are accepted. | Session differential, container negative cases, C0-C3 lowering, feature coverage matrix and lowering contracts, adapter validation records, build profiles and LTO, self-host generations, B0 downgrade gate. |
| G6 | The v1 feature semantics and runtime are accepted. | Every Phase 6 feature flag implemented by the reader, verifier, interpreter, and adapter; SIMD, wide-integer, `f128`, `fin`, thread and TLS model, channel and blocking, async and future, handler and effect row, `fail`, state region, arena and stack, mutable view, feature dispatch, GC, exception and unwinding, niche, fast-math, core debug, and collection cases. |
| G7 | The v1 target profiles, linking, and completion are accepted. | Mach-O, PE/COFF, board, Thumb, AAPCS32, Wasm Component and WIT, dynamic linking, target and ABI validation, the complete feature coverage matrix, and the C3 coverage record. |

No gate is closed by a fixed point alone. No gate is closed by a sample. No
gate is closed by a negative test that was counted as a positive execution.

## 13. Risk register and rollback principles

The shared risks are:

1. The v0 contract is accidentally changed.
2. The B0 bootstrap path is replaced before Coda has equivalent evidence.
3. The B0 verifier, IR, or limits are reused as Coda semantics.
4. The v1 reader accepts an unknown version, feature, type, or opcode.
5. A state token is duplicated, dropped, or widened.
6. A failed guard mutates memory before trapping.
7. A pass removes or duplicates a trap.
8. A proof record is trusted after its checker revision changes.
9. The artifact container is treated as an executable format or as a trusted
   cache.
10. A fixed point is reported as correctness.
11. A v0 and v1 session share a cache entry.
12. A target, layout, feature, or pass pipeline change fails to invalidate a
    cache entry.
13. A legacy name or a stale path is mistaken for the current contract.
14. A v1 feature is lowered to a different construct that changes its
    semantics, or is used without its `coda.v1.*` feature flag.
15. Coda verifier acceptance is reported as a source ownership, borrowing,
    linearity, or effect-row proof.
16. A thread or future observation is reported as a pass, a trap, or
    divergence instead of the declared model outcome or
    `Inconclusive(unsupported_model)`.
17. A summary read is reported as a body dependency, or a profile selects a
    pass outside the closed set.
18. The separate B0 native path and the design 17.1 C0 ELF responsibility are
    conflated.
19. The Coda effect set is treated as a replacement for source effect-row
    checking.
20. The component target profile or identity is conflated with component
    emission, a component or board target is emitted without its WIT world or
    board descriptor, or a prepared frame boundary is conflated with an
    unprepared one.

The rollback principles are:

1. Keep Wire v0 and the B0 native path buildable and tested.
2. Put every v1 feature behind an explicit version and feature flag.
3. Reject unknown versions, features, types, opcodes, attributes, error
   codes, trap codes, targets, and address spaces.
4. Retain the last checked body after an optional failed validation.
5. Block publication after a required failed validation.
6. Preserve the published session state after a failed update.
7. Never silently fall back from one target, profile, or format to another.
8. Keep proof terms, package indexes, compiler state, and debug sidecars out
   of the executable.
9. Never rewrite a v0 cache entry, a v0 byte, or a B0 seed from a Coda
   operation.
10. Record the first generation and the expected representation change for
    every migration.
11. Keep the v1 feature set closed and complete. Every declared feature is
    selected by its `coda.v1.*` feature flag and is implemented by a reader,
    verifier, or backend that declares it. A feature that a build does not
    implement is rejected with the feature error, not lowered to a different
    construct.
12. Keep the adapter validation boundary separate from the Coda verifier
    boundary, and keep the Coda effect set an over-approximation.
13. Keep B0 native, the B0 seed executor, the design 17.1 C0 ELF
    responsibility, and the Coda backend as distinct contracts.
14. Count unsupported and inconclusive cases in the denominator; never report
    them as a pass, a rejection, or a trap.
