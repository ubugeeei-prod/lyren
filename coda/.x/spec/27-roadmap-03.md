# Coda Implementation Roadmap · 3

[← 27-roadmap-02](27-roadmap-02.md) · [Contents](README.md) · [27-roadmap-04 →](27-roadmap-04.md)

[Development plan](contracts.md) · Milestones describe intended work. · Part 3 of 4

## 7. Phase 5: Sessions, artifacts, versioning, Lyren lowering, Coda backend

### 7.1 Scope

Phase 5 implements the v1 session architecture, the cache keys and
invalidation rules, the artifact container, version negotiation, leases,
eviction, atomic publication, and the relationship between the Wire reader
and the LYRA 1.0 container. It resolves issue #76. It implements the single
Lyren-to-Coda lowering adapter of issue #16, including erasure, layout, state
tokens, calls, traps, effects, ownership, borrowing, linearity, and resource
contracts. It lets the Lyren compiler select Coda as its backend and
implements the B0 downgrade, as described in
[`26-lyren.md`](26-lyren.md).

Phase 5 also implements the Lyren 0.15 feature coverage matrix and the v1
lowering contracts of
[`26-lyren.md`](26-lyren.md) sections 3.10
through 3.14. It implements the effect-row mapping, the resource-contract
mapping, the adapter validation boundary, and the build profiles and LTO
boundary. The v1 features are selected by their `coda.v1.*` feature flags and
lowered to the v1 types, instructions, and effect rows defined by the v1
design, for a producer that declares them. For Lyren the adapter lowers most of
them to words, calls and branches (ADR-075,
[chapter 43](43-lyren.md#4-how-lyren-reaches-words-calls-and-branches)). Feature semantics and target backends implemented in Phases 6 and 7
lower through the same adapter as they land.

The v1 session is architecture-level and content-addressed. Its cache key
includes the query kind and schema, the module feature set, the target
descriptor, the memory profile, the calling conventions, the pass pipeline
profile, the compiler semantics, the pinned edition, the logical origin, the
options, and the ordered input observations. A target mismatch is a miss. A
failed update preserves the published model, module, counters, and cache.
The artifact container is used for new development exchange artifacts only.
The Wire v1 reader remains its own reader; the container does not replace it.

### 7.2 Dependencies

Phase 5 depends on Phase 4, issue #75, issue #17, and issue #76. The lowering
adapter depends on issue #16 and on the runtime terms from C1, C2, and C3
(issues #10, #11, #12, and #13). The Coda-backend builds and B0
downgrade depend on the bootstrap provenance work of issues #8, #29, and #14,
and on the artifact and package work of issues #19, #20, and #21. The B0 path
remains the bootstrap path throughout.

### 7.3 Deliverables

- A v1 session library with `session_v1_open`, `session_v1_update`,
  `session_v1_query`, `session_v1_snapshot`, `session_v1_lease`,
  `session_v1_release`, `session_v1_publish`, `session_v1_evict`, and
  `session_v1_close`, with the v1 status values. It reuses content fragments
  and publishes complete generations atomically without requiring a v0
  in-place patch path.
- A v1 cache key and invalidation record. A callee edit can reuse its
  callers while a reindexed target invalidates them. Layout, target, feature,
  memory profile, and pass pipeline changes invalidate the relevant entries.
- A LYRA 1.0 artifact reader and writer with the 48-byte header, 1 through
  4,096 sections, 64-byte entries, kinds 1 through 14, the required kind 1
  section, strictly increasing kinds, contiguous payloads, digest
  verification before decoding, and the 256 MiB section and 1 GiB file caps.
- A version-negotiation layer for the independent version axes: Wire format,
  module feature set, artifact container, section codecs, target descriptor,
  memory profile, compiler semantics, cache key schema, and source edition.
- A lease and eviction layer with the default 512 MiB workspace budget,
  immutable content objects, temporary write and validation before atomic
  installation, a generation check on manifest publication, and no eviction
  of user outputs, lockfiles, active inputs, or bootstrap seeds.
- A single Lyren-to-Coda lowering adapter. It checks names, types, evidence,
  usage, effects, and lifetime obligations before erasure; keeps transparent
  computation where conversion reads it; erases only proven irrelevant
  evidence; specializes known dictionaries; lowers runtime values, explicit
  cleanup paths, and closures; and produces Wire v1, a Coda certificate, a
  declared assumption, or an explicit runtime check.
- A C0 optional Coda backend for the S0 subset, followed by C1, C2, and C3
  lowering.
- The Lyren 0.15 feature coverage matrix and v1 lowering contracts for every
  feature of [ADR-064](35-decisions.md): SIMD and vectors,
  arbitrary-width integers, `f128`, `fin`, threads, TLS, channels, blocking,
  async, futures, and cancellation, effect handlers, continuations, and
  effect rows, recoverable `fail` and `with attempt`, `state r`, arena and
  stack lexical scope, mutable borrowed FFI views, runtime target feature
  dispatch, `unit` and `never`, and first-class slice, vec, tuple, and array
  forms, plus niche layouts, fast-math, GC, exceptions and unwinding, core
  debug, dynamic linking, the component target, and the board profile. Each
  feature is selected by its `coda.v1.*` feature flag and lowered to the v1
  type, instruction, and effect row defined for it. A lowering that cannot
  represent a source construct rejects it with an explicit lowering error; it
  does not lower it to a different semantics.
- A build-profile and LTO layer for `dev`, `release`, `size`, and `full`. It
  selects a subset of the closed pass set, records summary reads separately
  from body dependencies, preserves exports, function pointers, and external
  registration roots, and requires an explicit request for full LTO.
- A self-host responsibility record for design 17.1: B0 is the small readable
  seed image executed by the seed executor, C0 owns syntax, type checking, and
  ELF output, the B0 native lowerer is the separate B0 native path, the first
  C0 image provenance is the temporary Rust transcription, and Coda is the
  optional backend that becomes the main backend. A fixed point is
  reproducibility evidence, not correctness evidence.
- A differential replay that compares the C0 B0 path, the C0 Coda path, and
  the reference evaluator on the same source and inputs.
- A build of the Coda tools, and a self-build of the Lyren compiler, by the
  Lyren compiler with the Coda backend, plus a recorded B0 downgrade
  procedure.

### 7.4 Completion criteria

- A cold build, a one-function edit, and an unchanged rebuild of the same
  pinned source produce the same bytes, and a failed update preserves the
  published state. The v0 session suite is unchanged, and a v1 session reads
  no v0 cache entry.
- A malformed container, a wrong major version, a reserved bit, an unknown
  required kind, a truncated input, a mixed-version container, a concurrent
  reader, a tight disk budget, and an unknown optional kind each behave as
  the contract requires. An unknown optional kind is skipped with bounds
  checked; an unknown required kind is rejected. A digest is verified before
  a section is decoded. Untrusted hashes never certify a type, proof, or
  executable.
- The lowering adapter produces a v1 module that the Coda verifier accepts
  independently. The execution matches the Lyren reference evaluator for the
  same inputs, including normal result, trap, divergence, and resource
  exhaustion. Unsupported input is reported as unsupported, not as a negative
  pass, a rejection, or a trap.
- The erased evidence is recorded. The remaining Coda obligations are
  recorded as certificates, declared assumptions, or explicit runtime checks.
  No Lyren proof term is passed into the executable semantics.
- The feature coverage matrix is implemented. Every v1 feature has its
  recorded contract, feature flag, implementation phase, and acceptance test.
  A feature is selected by its `coda.v1.*` flag; a module that uses a feature
  declares the flag. A source construct that the adapter cannot represent is
  rejected with an explicit lowering error, not lowered to a different
  semantics. The source effect row and the Coda declaration are both
  recorded.
- The adapter validation boundary is enforced. The Coda verifier acceptance
  is not treated as a source ownership, borrowing, linearity, or effect-row
  proof. The adapter's differential, independent IR build, erasure, layout,
  and ABI records are present.
- `max_suspensions` is a real bound on `suspend` executions; a source
  suspension bound is lowered to it, and v1 async suspension is represented
  by the async instructions and effect rows. A `par` bound uses
  the v1 parallel composition rule with work, copy, and allocation upper
  bounds added, latency as the maximum, and stack accounted per thread or as
  a declared total; the v1 thread and async features implement it in Phase 6.
- A thread or future program whose observation depends on interthread
  visibility is compared with the explicit v1 runtime model implemented in
  Phase 6 or reported as `Inconclusive(unsupported_model)`.
- C1 modules, polymorphism, and borrowing lower to Coda without carrying
  source types, regions, loans, or evidence into the module. C2 effects and
  dependent elaboration lower to Coda effect rows and tokens, state tokens,
  traps, and explicit checks, and the independent evidence checker remains
  distinct from the Coda verifier. C3 paths, universes, and remaining
  language lower their runtime control, memory, calls, and the v1 feature
  constructs of section 3.10; formal definitions, executable judgments, and
  theorems remain in Lyren.
- The Lyren compiler, using the Coda backend and pinned inputs, builds the
  Coda tools and itself, and its self-build reaches a reproducible fixed
  point. The fixed point is reported as reproducibility, not as correctness.
  The independent audit of the first image and the seed provenance work are
  recorded.
- The self-host responsibility split is recorded: B0 is the small readable
  seed image executed by the seed executor, C0 owns syntax, type checking, and
  ELF output, the B0 native lowerer is the separate B0 native path, and Coda
  is the optional backend that becomes the main backend. The first C0 image
  provenance and the independent audit are recorded.
- The B0 native path is downgraded to bootstrap-only only after Coda
  independently demonstrates equivalent observables on shared programs. B0
  remains the seed, the bootstrap path, and the handoff path. B0 and Coda
  keep separate verifiers, pipelines, and acceptance evidence.

### 7.5 Differential tests

- The C0 B0 path, the C0 Coda path, and the Lyren reference evaluator are
  compared on the C0 examples, the corpus subset, and generated programs.
  Differences are recorded with the first differing observable and the
  inputs. Rejection, unsupported input, trap, divergence, and resource
  exhaustion are separate outcomes.
- The v1 session is compared with the standalone compiler and with a cold
  build for the same inputs. The v1 session is compared with the v0 session
  only for separation, never for a shared cache.
- Artifact readers are compared with the container specification for
  required and optional sections, version negotiation, digest failure,
  truncation, and concurrent publication.
- The self-host generations are compared for binaries, public types, and
  test results under pinned inputs. The first generation where a
  representation changes is recorded.
- The feature coverage cases compare each v1 feature with its recorded
  lowering contract and its v1 semantics: SIMD lane and scalar equivalence,
  wide-integer arithmetic and conversion, thread and TLS execution under the
  declared model, channel and blocking behavior, async, future, and
  cancellation state machines, handler dispatch and one-shot resume,
  recoverable `fail`, `state r` region tokens, arena and stack scope,
  mutable borrowed FFI views, runtime feature dispatch, `unit` and `never`,
  and slice, vec, tuple, and array length.
- A thread or future program whose observation depends on interthread
  visibility is compared with the explicit v1 runtime model implemented in
  Phase 6 or reported as `Inconclusive(unsupported_model)`.
- The build profiles are compared on the same inputs. A profile selects only a
  subset of the closed pass set, full LTO is an explicit request, and a
  summary read is distinguished from a body dependency.

### 7.6 Conformance corpus

The Phase 5 corpus contains v1 session lifecycle, reuse, rollback, bounds,
capacity, eviction, lease, and concurrent-reader cases; artifact container
positive and negative cases; version-negotiation cases; cache-invalidation
cases; lowering cases for the C0 subset and for each C1, C2, and C3 runtime
term; erased-evidence records; resource-contract lowering cases; and
  self-host generation records. It includes the feature coverage cases for every
  row of the matrix in
  [`26-lyren.md`](26-lyren.md) section 3.10,
  including the features whose semantics land in Phases 6 and 7, the
  effect-row mapping cases, the adapter validation records, and the
  build-profile and LTO cases. It includes the 94 v0 cases, the 47 native
  cases, and the 14 semantics rows, which remain unchanged in their own mode.

### 7.7 Negative validation

The negative set includes a rejected session edit that changes the published
state, a v1 session that reads a v0 cache entry, a v0 session that accepts a
v1 module, a cache hit after a target or feature change, a cache hit after a
layout change, an eviction of a leased object, a stale writer that replaces a
newer manifest, an artifact with a bad digest, an artifact with a missing
required section, an artifact with a reserved bit, an artifact with an
unknown required kind, an artifact with trailing data, an artifact with a
section over 256 MiB, an artifact over 1 GiB, a remote cache trust attempt,
and a proof term that appears in executable semantics. The lowering negative
set includes erasing a retained branch, erasing a retained effect, dropping
an observable argument computation, removing a zero-use argument without
proof, keeping a proof term as a runtime value, widening a permission,
  reviving a stale origin, dropping a cleanup obligation, and claiming
  unsupported input as a passing rejection. It also includes a feature used
  without its `coda.v1.*` feature flag, a catchable `fail` lowered to a trap,
  a recoverable allocation lowered to the core `alloc` trap, a SIMD load past
  the last element, a wide integer truncated instead of represented at its
  declared width, a thread operation without `coda.v1.threads`, an async
  operation without `coda.v1.async`, a handler operation without
  `coda.v1.handlers`, a niche layout without a checked invariant, a
  fast-math reassociation outside its contract, a feature variant mixed in
  one module without `coda.v1.feature_dispatch`, a component emitted without
  a WIT world, a board target emitted without a board descriptor, a summary
  read reported as a body dependency, a profile pass outside the closed set,
  a source effect row dropped, and a Coda verifier acceptance reported as a
  source ownership proof.

### 7.8 Performance and resource validation

Phase 5 measures cold, warm, no-op, and post-eviction builds; one-function
edits; proof edits; peak memory; cache footprint; bytes rewritten; work
repeated; and lowering time. It checks the 512 MiB default workspace budget,
the 256 MiB section cap, the 1 GiB file cap, the 1 through 4,096 section
count, and the session workspace and input limits. It reports the cache hit
ratio and the retained bytes. It records the cost of the lowering adapter
separately from the cost of the Coda verifier and the target backend. It
  checks that a time limit aborts a search without changing the selected
  optimization. It reports the cost of SIMD vector execution against a scalar
  peer, wide-integer arithmetic, thread, TLS, channel, and blocking
  operations, async and future state machines, handler dispatch, arena and
  stack scope, mutable views, and runtime feature dispatch separately. It
  records the build-profile summary and body work, the LTO budget use, and
  the deployed bytes for each profile.

### 7.9 Risks

- The lowering adapter may erase a term that is still observable.
- The Coda verifier and the Lyren evidence checker may be conflated.
- The session cache may reuse a fragment after a layout, target, feature, or
  pass pipeline change.
- The artifact container may be treated as an executable format or as a
  trusted cache.
- The B0 downgrade may remove the bootstrap path prematurely.
- A self-host fixed point may be mistaken for correctness.
- A v1 session may accidentally read a v0 cache entry.
- A v1 feature may be lowered to a different construct that changes its
  semantics, or used without its feature flag.
- The Coda verifier acceptance may be reported as a source ownership, borrowing,
  linearity, or effect-row proof.
- A thread or future program may be reported as a pass, a trap, or divergence
  instead of the declared model outcome or `Inconclusive(unsupported_model)`.
- A summary read may be reported as a body dependency, or a profile may select
  a pass outside the closed set.
- The separate B0 native path and the design 17.1 C0 ELF responsibility may be
  conflated.

### 7.10 Rollback

The v1 session is separate from the v0 session and can be disabled. The
artifact container is versioned and can be bypassed while keeping the Wire
reader. The B0 native path is never removed; the default can revert to B0 if
the Coda equivalence evidence is withdrawn. A failed update preserves the
published session state. A failed optional rewrite retains the last checked
body. A failed required validation blocks publication. No v0 cache entry and
no B0 seed is rewritten by a Coda operation.

### 7.11 Build profiles and LTO

The v1 pass set is the closed set of eleven passes. LTO is a build and link
layer, not a twelfth pass. A profile selects a subsequence of the closed set
that preserves the fixed order, and `verify` is always first. A profile may
not add a pass or change a pass's semantics. `inline` remains the same-module
pass; the build and link layer records a summary read separately from a body
dependency.

| Profile | Summary and body use | Pass subset | Budget | LTO scope |
| --- | --- | --- | --- | --- |
| `dev` | Function-local compilation and reachability. A summary supplies a signature for a direct call. No body import from another unit. | The function-local transform passes and `reachability`; target-dependent passes run in the lowering stages. | A deterministic local work budget. | No cross-module body import. |
| `release` | A summary index and selected bodies. A callee body may be imported when the summary and budget select it. | A subset of the closed eleven that includes `inline` with selected body import. | A deterministic per-package work and growth budget. | Selected-body LTO. |
| `size` | A summary index with reachability and duplicate removal. Byte savings are prioritized. | A subset of the closed eleven that includes `reachability` and `layout-optimization`. | A deterministic per-package size budget. | Selected-body LTO with size priority. |
| `full` | Every reachable body. Full LTO is an explicit request. | All eleven passes. | A deterministic full budget. | Explicit full LTO. |

The roots of reachability are the entry, all exports, address-taken functions,
function pointers, Wasm table entries, external linkage symbols, and external
registration roots. An export, function pointer, or external root is
preserved. An address-observable function is not merged with another function
on byte equality. The cost-model inputs, the selected profile, the budget, the
summary identity, and the summary-read and body-dependency records are part of
the cache key. A summary is not trusted after its checker revision or its
inputs change. The exact profile fields and the pass-interface cache-key fields
are owned by the pass-interface chapter; this roadmap fixes the build and link
boundary.

## 8. Phase 6: v1 feature semantics and runtime

### 8.1 Scope

No part of this phase is a condition for Lyren (ADR-075).

Phase 6 implements the v1 features of
[ADR-064](35-decisions.md) whose semantics are not implemented
in Phases 1 through 5. The features are: SIMD and vectors (`coda.v1.simd`);
arbitrary-width integers (`coda.v1.wideint`), `f128` (`coda.v1.f128`), and
`fin` (`coda.v1.fin`); threads (`coda.v1.threads`), TLS (`coda.v1.tls`),
channels (`coda.v1.channels`), and blocking; async, futures, and cancellation
(`coda.v1.async`); effect handlers, continuations, and general effect rows
(`coda.v1.handlers`, `coda.v1.effect_rows`); recoverable `fail`
(`coda.v1.fail`) and `with attempt`; state regions
(`coda.v1.state_regions`); arena and stack
lexical scopes (`coda.v1.arena`); mutable borrowed views
(`coda.v1.mutable_views`); runtime target feature dispatch
(`coda.v1.feature_dispatch`); garbage-collected references (`coda.v1.gc`);
exceptions and unwinding (`coda.v1.exceptions`); niche layouts
(`coda.v1.niche`); fast-math (`coda.v1.fastmath`); core debug information
(`coda.v1.debug`); and first-class collection forms (`coda.v1.collections`).

Phase 6 implements the v1 types, instructions, attributes, effect rows,
verifier rules, reference interpreter semantics, adapter lowering, and tests
for these features. It does not implement the target profiles and object
formats of Phase 7. The Phase 6 semantics are target-independent; a Phase 7
target backend lowers them. A feature is selected by its `coda.v1.*` flag. A
Phase 6 build advertises the features it implements and rejects a module that
requires a feature outside that set. No feature is deferred to another wire
version.

### 8.2 Dependencies

Phase 6 depends on Phase 5. It depends on the v1 type, instruction, effect,
memory, verification, target-descriptor, and ABI chapters for each feature,
on the C1, C2, and C3 runtime terms of issues #10, #11, #12, and #13, and on
the single adapter of issue #16. The target feature set and target descriptor
come from Phase 4. The target-dependent lowering of the new types and
instructions is Phase 7. The reference interpreter's thread and async model is
part of Phase 6.

### 8.3 Deliverables

- A v1 SIMD and vector type system, mask types, lane operations, unaligned
  load and store, reductions, shuffles, target feature requirements, and
  strict lane semantics, with verifier rules, reference interpreter
  execution, and adapter lowering.
- v1 arbitrary-width signed and unsigned integer types, `f128`, and `fin`
  with exact width, alignment, arithmetic, conversion, literal, and ABI
  rules, with verifier rules, reference interpreter execution, and adapter
  lowering.
- v1 thread creation, join, await, race, detach, channel, TLS address space
  6, and blocking instructions with a defined thread model, state split and
  merge, quiescence, and cleanup rules, with a reference interpreter model
  and adapter lowering.
- v1 async and coroutine intrinsics for suspend, resume, poll, wake, and
  cancel, with one-owner futures, explicit submission, commit-order
  cancellation, no implicit stack or task allocation, and cleanup, with
  reference interpreter execution and adapter lowering.
- v1 effect handler and continuation types and instructions with one-shot
  resume, cleanup on the non-resumed path, general effect rows, and effect
  polymorphism, with verifier rules, reference interpreter execution, and
  adapter lowering.
- v1 `fail`, `try`, and `catch` instructions and effect rows, with
  recoverable allocation through the v1 allocator status contract, cleanup
  on the failure path, and the terminal `alloc` trap contract preserved,
  with reference interpreter execution and adapter lowering.
- v1 per-region state tokens and region effect rows for observable
  `state r`, with linearity, local elimination, and per-thread state rules,
  with verifier rules, reference interpreter execution, and adapter lowering.
- v1 arena create, select, and reset and stack save and restore
  instructions with lexical scope, lifetime, explicit cleanup, and
  use-after-scope rejection, with verifier rules, reference interpreter
  execution, and adapter lowering.
- v1 mutable borrowed slice and span views with explicit writeability and
  write authority, with verifier rules, reference interpreter execution, and
  adapter lowering through the binding record.
- v1 runtime target feature dispatch with per-function feature variants, a
  feature ABI, a runtime feature check, recorded variants, and cache-key
  identity, with reference interpreter execution and adapter lowering.
- v1 garbage-collected reference types, roots, write barriers, and
  collection, with verifier rules, reference interpreter execution, and
  adapter lowering.
- v1 exception types, throw, catch, landing pads, cleanup, and the
  unwinding ABI with a prepared-frame boundary, with reference interpreter
  execution and adapter lowering; a trap remains terminal and is not an
  exception.
- v1 niche layouts with a checked forbidden-encoding invariant, a live-value
  left inverse, disjoint alternative codes, and a conservative fallback when
  a witness is missing, and v1 fast-math attributes with an explicit
  reassociation, contraction, and fusion contract and a strict IEEE fallback,
  with verifier rules, reference interpreter execution, and adapter lowering.
- v1 core debug information with a version, a wire encoding, and a
  source-map correspondence that does not change execution, with verifier
  rules and tests.
- v1 first-class slice, vec, and tuple forms with length, capacity,
  ownership, drop, and limit rules, with verifier rules, reference
  interpreter execution, and adapter lowering.
- A feature-advertisement record for the Phase 6 build and fixtures for each
  feature.

### 8.4 Completion criteria

- Every feature flag listed in section 8.1 is implemented by the Phase 6
  reader, verifier, reference interpreter, and adapter. A build that
  advertises a feature implements it; a module that requires a feature outside
  the advertised set is rejected with the feature error.
- SIMD preserves lane semantics, masks, unaligned accesses, reductions,
  shuffles, and target feature requirements. The last element is not read
  past. Strict floating evaluation order is preserved, and no reassociation,
  contraction, or FMA is introduced unless the source names it.
- An arbitrary-width integer has its exact declared width, alignment,
  arithmetic, and conversion. `f128` has its exact format and rounding.
  `fin` has its range invariant, checked extension, and ABI boundary rule.
- A thread program has a defined thread model, thread lifetime, join,
  await, race, detach, and quiescence contract. TLS uses address space 6.
  A channel preserves ownership, capacity, and close. A blocking operation
  uses the v1 blocking contract. A thread-dependent observation outside the
  reference model is `Inconclusive(unsupported_model)`.
- An async program has one owner per future, explicit submission for
  independently scheduled work, no implicit stack or task allocation, and
  cancellation that follows commit order. A poll after consumption and a
  stale wake that resurrects a completed task are rejected. Cleanup runs on
  cancellation and on the non-resumed path.
- An effect handler program consumes a one-shot continuation at most once and
  discharges cleanup on the non-resumed path. A general effect row and an
  effect-polymorphic function preserve their row; the source row and the
  Coda row are both recorded.
- A catchable `fail` is not a Coda trap. A recoverable allocation uses the
  v1 allocator status contract. The core `alloc` remains terminal with T18
  and T2. Cleanup runs on the failure path.
- A `state r` region token is linear, is not stored, duplicated, or dropped,
  and is eliminated at the function boundary when it is local. State is
  independent per thread.
- An arena or stack scope is released at its lexical exit. A reset or
  save and restore is explicit. A use after the scope is rejected. The
  adapter does not invent an observable release.
- A mutable borrowed view is writeable only when the binding record states
  `writeable=true`; a write through a read-only view is rejected.
- A feature-gated function is selected by an explicit runtime feature check.
  One module does not mix feature variants without
  `coda.v1.feature_dispatch`. A feature change is a cache miss, and a feature
  check that selects a function for an unsupported feature is rejected.
- A garbage-collected object that is rooted is not collected. Write
  barriers and the collection contract are checked.
- An exception crosses only a prepared frame through the landing pad and
  unwinding ABI. An exception across an unprepared frame is rejected. A trap
  remains terminal.
- A niche layout is accepted only with a checked invariant. A missing
  optional witness selects the conservative layout. An invalid witness is
  rejected. A fast-math program preserves its declared contract and has a
  strict IEEE fallback.
- A debug section changes no execution result, trap code, or memory state.
- A first-class slice, vec, or tuple form preserves length, capacity,
  ownership, drop, and limit rules. A length that cannot be represented is
  rejected, not truncated.
- The v1 semantics, diagnostics, limits, and bytes of Phases 1 through 5 are
  unchanged. The v0 cases, the 47 native cases, the sessions, the WASI
  polynomial, and the 14 semantics rows remain unchanged. The B0 native path
  remains separate and is not a fallback for a v1 feature.

### 8.5 Differential tests

- A vector program is compared with a scalar reference implementation for
  every element and the tail boundary. Unaligned, mask, reduction, shuffle,
  and floating-order cases are compared.
- A wide-integer or `f128` program is compared with an exact-width reference
  for arithmetic, conversion, and the ABI boundary. A `fin` program is
  compared with its range reference.
- A thread, TLS, channel, or blocking program is compared with the explicit
  v1 runtime model for interthread visibility, lifetime, quiescence,
  cancellation, wake, and cleanup. The reference interpreter reports an
  observation outside the model as `Inconclusive(unsupported_model)`.
- An async program is compared with the reference interpreter and with a
  second implementation of the explicit state machine for suspension, wake,
  cancellation, and cleanup.
- A handler program is compared with the reference interpreter for one-shot
  resume, non-resume cleanup, and cancellation. An effect-row program is
  compared for row preservation and effect polymorphism.
- A `fail` program is compared with the reference interpreter for a caught
  failure, an uncaught failure, cleanup on failure, and the core `alloc`
  trap.
- A `state r` program is compared for linearity, branch and join, local
  elimination, and per-thread state. An arena or stack program is compared
  for reset, save and restore, lexical scope, and use-after-scope rejection.
- A mutable view is compared for a read-only write rejection and a writeable
  round trip. A feature-dispatch program is compared with the baseline
  function and the feature-specific function on the same inputs.
- A GC program is compared for root retention, write barrier, and collection.
  An exception program is compared for landing pad, cleanup, prepared-frame
  boundary, and unprepared-frame rejection.
- A niche layout is compared with the conservative layout for size and for
  every live value. A fast-math program is compared with its strict IEEE
  peer for the declared error contract.
- A debug build is compared with a non-debug build for execution results and
  deployed bytes. A collection program is compared for length, capacity,
  ownership, drop, and limit.
- The C0 B0 path, the C0 Coda path, and the Lyren reference evaluator are
  compared on the feature corpus.

### 8.6 Conformance corpus

The Phase 6 corpus contains positive and negative cases for every feature in
section 8.1: vector and scalar-equivalence, mask, shuffle, reduction,
unaligned, and tail cases; wide-integer, `f128`, and `fin` literal,
arithmetic, conversion, and ABI cases; thread, TLS, channel, blocking, and
quiescence cases; async suspension, wake, cancellation, and cleanup cases;
handler and continuation cases; effect-row and effect-polymorphism cases;
`fail` and `with attempt` cases; state-region cases; arena and stack scope
cases; mutable-view cases; feature-dispatch and feature-ABI cases; GC root,
barrier, and collection cases; exception, landing-pad, and unwinding cases;
niche positive, negative, and fallback cases; fast-math and strict IEEE
comparison cases; core debug cases; and slice, vec, and tuple cases. The v1
corpus of Phases 1 through 5 and the v0 corpus are retained unchanged.

### 8.7 Negative validation

The negative set includes a feature used without its `coda.v1.*` feature flag;
a SIMD instruction on a target without the feature; an unsupported vector
width; a malformed `f128` literal; an arbitrary-width conversion that is not
defined; a `fin` value outside its range; a thread operation on a target
without the feature; a TLS access without address space 6; a channel operation
after close; an async reentrant poll; a poll after consumption; a use after
cancellation; a stale wake that resurrects a completed task; a handler
continuation resumed twice; a non-resumed continuation with an undischarged
cleanup; a catchable `fail` lowered to a trap; a recoverable allocation
lowered to the core `alloc` trap; a state token stored, duplicated, or
dropped; an arena or stack use after its lexical scope; a write through a
read-only mutable view; a feature variant mixed in one module without
`coda.v1.feature_dispatch`; a feature check that selects a function for an
unsupported feature; a garbage collection of a rooted object; an exception
that crosses an unprepared frame; an invalid niche witness; a niche value that
collides with an alternative code; a fast-math reassociation outside its
contract; a debug section that changes an execution result; a collection
length that is truncated; and a thread-dependent observation reported as a
pass, a trap, or divergence.

### 8.8 Performance and resource validation

Phase 6 reports the size, working set, cycles, and tail latency of each
feature, the cost of vector execution against a scalar peer, the cost of
wide-integer arithmetic, the cost of thread creation, join, TLS access,
channel and blocking operations, the cost of async state machines against a
blocking peer, the cost of handler dispatch, the cost of arena and stack
scope, the cost of mutable views, the cost of runtime feature checks, the
cost of GC roots and barriers, the cost of exception landing pads, the code
bytes saved by a niche layout, the cost of fast-math against strict IEEE, the
overhead of a debug sidecar, and the cost of collection forms. It checks that
a user byte limit is met after final linking. It reports estimate and
measurement separately and pins hardware, versions, workloads, and flags.

### 8.9 Risks

- A feature may be implemented in the reader but not in the verifier,
  interpreter, or adapter.
- SIMD may read past the last element or change floating or atomic events.
- A wide-integer or `fin` invariant may be assumed instead of checked.
- A thread model may leave data races, TLS lifetime, cancellation, or
  quiescence outside the guarantee.
- Async may introduce an implicit allocation or a scheduling decision.
- A handler continuation may be resumed twice or lose cleanup on the
  non-resumed path.
- `fail` may be lowered to a trap, or a recoverable allocation to the core
  terminal `alloc`.
- A state region token may be duplicated or widened, or an arena or stack
  reference may outlive its scope.
- A mutable view may be treated as writeable without the binding record.
- A feature dispatch may mix feature variants or select an unsupported
  function.
- A GC root or write barrier may be missing.
- An exception may cross an unprepared frame.
- A niche invariant may be assumed; a fast-math contract may be applied where
  strict IEEE is required.
- Debug information may leak into an executable.
- The Coda effect rows may be treated as a replacement for source effect-row
  checking.

### 8.10 Rollback

Each Phase 6 feature is selected by its `coda.v1.*` feature flag. A feature
can be disabled for a build without changing the Wire v1 format; a module
that requires a disabled feature is rejected with the feature error. The v0
path, the B0 native path, and the Phase 1 through Phase 5 behavior remain
available. A failed validation blocks publication of the affected feature
artifact, not the rest of v1. No feature is silently lowered to a different
construct and no output falls back to B0.
