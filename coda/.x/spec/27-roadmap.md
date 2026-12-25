# Coda Implementation Roadmap

[← 26-lyren-04](26-lyren-04.md) · [Contents](README.md) · [27-roadmap-02 →](27-roadmap-02.md)

[Development plan](contracts.md) · Milestones describe intended work. · Part 1 of 4

This chapter continues in the following files.

- [27 · 4. Phase 2: Memory, state, effects, and atomics](27-roadmap-02.md)
- [27 · 7. Phase 5: Sessions, artifacts, versioning, Lyren lowering, Coda backend](27-roadmap-03.md)
- [27 · 9. Phase 7: v1 target profiles, linking, and completion](27-roadmap-04.md)

Status: proposed sequencing and evidence plan for implementing Wire v1 as
the complete Lyren 0.15 lowering target. This file fixes the phase order,
entry and exit gates, required evidence, issue mapping, acceptance-corpus
policy, risk register, and rollback rules. It does not change the semantics
chapters. It is bound by
[ADR-050](35-decisions.md), which keeps B0 native as the
bootstrap path and makes Coda the target main backend, by
[ADR-054](35-decisions.md), which requires a reference
interpreter, differential tests, and negative verifier cases, and by
[ADR-064](35-decisions.md), which makes Wire v1 the complete
Lyren 0.15 target and defines every required feature as a v1 feature. Wire
v0 is frozen by [ADR-003](35-decisions.md); Wire v1 is a new
format with its own reader.

## 1. How to read the phases

**For Lyren the order is that of [chapter 43](43-lyren.md#9-order-of-work).** It
starts from what upstream has, runs three tracks side by side, and asks for a
part of the features and one native target (ADR-075, ADR-077). The phases below
remain as the inventory of all work for the complete design, with evidence and
risks for each part. They are no order for Lyren.

| Phase | State upstream at `1a84ed0f6` | Steps of chapter 43 |
| --- | --- | --- |
| 0 | Without subject, since Wire v0 is gone | – |
| 1 | Reader, verifier and interpreter exist for the JSON format, with words, calls and tail calls | F1, P2 |
| 2 | Flat memory, input and output, charges. No owners | F2 to F4, P3 |
| 3 | A driver with nine passes. No proof records | After the tracks |
| 4 | Whole programs for arm64 on macOS. Wasm without memory. No x86-64 | M1 to M4 |
| 5 | A lifter from B0 images. No adapter | P1 |
| 6 | – | Only what Lyren needs |
| 7 | Mach-O objects for arm64 | After the tracks |

The work has eight phases, numbered 0 through 7. A phase starts only when
the exit criteria of every phase it depends on are met. A phase publishes
only when its own completion criteria are met. A phase may contain parallel
work inside its scope, but it may not borrow evidence from a later phase to
close an earlier gate.

Every phase is written with ten fields:

1. Scope.
2. Dependencies.
3. Deliverables.
4. Completion criteria.
5. Differential tests.
6. Conformance corpus.
7. Negative validation.
8. Performance and resource validation.
9. Risks.
10. Rollback.

The evidence classes are exact-output, differential, negative, resource,
and reproducibility. A passing rejection is not a positive execution. A
timeout, fuel stop, stack exhaustion, engine limit, or unsupported input is
not divergence. These outcomes stay distinct in every report:

- accept and execute to a normal result;
- verifier rejection with a P code (v0) or V code (v1) and no execution trace;
- runtime trap with a T0-T38 code;
- mathematical divergence;
- bounded execution that is inconclusive;
- unsupported input that the selected implementation does not claim to handle.

The canonical effect rule from
[`36-registry.md`](36-registry.md) section 4 applies to every example and
test in this roadmap. An instruction whose Traps column is non-empty
contributes the `trap` control effect to its containing function in addition
to its state effects. A function containing `load` declares `read` and
`trap`. A function containing `sdiv` declares `trap`. A function containing
`enum_payload` declares `trap`. A function containing `diverge` declares
`diverge`. A call, indirect call, or tail call contributes the callee's
`trap` and `diverge` control effects. The `diverge` effect is contributed only
by a `diverge` terminator or by a call to a function that declares `diverge`.
No instruction trap code adds an effect token beyond `trap`.

Wire v1 is the complete Lyren 0.15 lowering target under
[ADR-064](35-decisions.md). Every Lyren 0.15 feature is a v1
feature selected by a `coda.v1.*` feature flag: SIMD and vectors,
arbitrary-width integers, `f128`, `fin`, exceptions and unwinding, async and
coroutines, effect handlers and effect rows, threads, TLS, channels,
blocking, garbage-collected references, dynamic linking, niche layouts,
fast-math, core debug information, board and AAPCS32 target profiles, Wasm
Component, mutable borrowed views, runtime feature dispatch, recoverable
`fail`, state regions, arena and stack lexical scopes, and first-class
collection forms. The v1 feature set is closed and complete; an unknown
feature is rejected, and a module that does not use a feature does not
declare it. The roadmap orders implementation work and is not a wire-version
deferral. A v1 reader, verifier, or backend that declares a feature
implements that feature; a backend that cannot implement a declared target
feature rejects the module with the appropriate target error instead of
lowering it to a different semantics. The implementation order keeps the
core first: the C0, C1, C2, and C3 self-host stages, the B0 bootstrap path,
and the Coda main backend remain as specified. The feature coverage matrix in
[`26-lyren.md`](26-lyren.md) section 3.10 is
normative for feature flags, v1 design status, implementation phase, and
acceptance tests. The Coda effect set is an over-approximation of runtime
operations and does not replace source effect-row checking.

### 1.1 Entry condition for Wire v1

Coda is implemented in Lyren, and Lyren's self-host in `lyren/` does not pass
through Coda. An earlier form of this section made the work wait for more syntax
in the Lyren compiler. Upstream has answered that: its reader, verifier,
interpreter, passes and machine path are written in S0, the dialect that C0
compiles today. So no language feature blocks a step.

What remains is approval. Each new form is a consequential change to Wire v1 and
needs the [project review](../../../.github/CONTRIBUTING.md#roles-and-review)
before a reader accepts it.

The Lyren compiler is routed through Coda later, by the issue #16 adapter in
Phase 5. [Integration section 5.2](26-lyren-03.md#52-building-with-the-coda-backend)
gives the build stages.

## 2. Phase 0: Wire v0 freeze and baseline

### 2.1 Scope

Phase 0 freezes the behavior specified in
[`28-wire-v0.md`](28-wire-v0.md). It records the
exact bytes and status of the existing verifier, compiler, RPN front end,
native sessions, WASI polynomial, and the Wire semantics oracle. It adds a
runner for the 14 rows of `coda/.x/tests/semantics.jsonl`, because that file
is referenced as a specification oracle but has no executing runner in this
checkout. Phase 0 does not change the v0 reader, the P1-P9 diagnostics, the
v0 limits, the Wasm v1 emitter, or the native sessions. Phase 0 freezes only
Wire v0. Every Lyren 0.15 feature is a v1 feature of
[ADR-064](35-decisions.md) implemented in Phases 1 through 7.

Phase 0 also performs a documentation correction pass that changes no
semantics: it records that S0 is revision 7 while
[`32-toolchain.md`](../../../lyren/.x/spec/32-toolchain.md) still says
revision 6, it records that issue #16 and issue #17 titles use the legacy
name Plectra, it records the stale `docs/` and `src/bootstrap/` paths in old
issues, and it records the CI job-name differences between
`tests/compiler/coda-native/README.md` and the current workflows. The
correction pass does not edit code, does not change v0 expectations, and does
not close an open issue.

The correction pass also records that design book section 18.3 is the
historical Plectra v0 prototype (`src/ir`, `node cli.mjs`, version 0 JSON, and
a full scan on an unchanged input), and that the normative Coda v0 and v1
specification is `coda/.x/spec/`. It records the design 17.1 responsibility
split: B0 is the small readable seed instruction image executed by the small
seed executor; C0 owns syntax, type checking, and ELF output; the B0 native
lowerer in this checkout is the separate B0 native path and not the Coda
backend. The pass records the first C0 image provenance as a temporary Rust
transcription and the independent audit as issue #8. A fixed point is
reproducibility evidence, not correctness evidence.

### 2.2 Dependencies

Phase 0 depends on the current checkout only. The bootstrap chain must build
C0 and its native lowerer under pinned inputs before the baseline manifest is
written. The baseline must not depend on any v1 implementation.

### 2.3 Deliverables

- A baseline manifest that names the repository revision, pinned toolchain
  inputs, target, commands, input digests, output digests, exit status, and
  the first byte of every mismatch. It uses content identities and never
  wall-clock time, worker order, or checkout path as semantic identity.
- A `semantics.jsonl` runner with a versioned row schema. Each row records
  the module, the export, the input, the fuel budget, the expected outcome
  (normal result, trap, inconclusive, or rejection), and the phase that owns
  the rule. An unknown row schema is rejected, not skipped.
- A v0 freeze target that runs the 94 Wire cases, the 47 native cases, the
  session suites, the WASI polynomial, and the 14 semantics rows and compares
  exact bytes and status.
- A mapping from every v0 case to a corpus family and a rule identity.
- A historical-prototype and responsibility note for design book section
  18.3 and design 17.1. It names `coda/.x/spec/` as the normative Coda v0 and
  v1 specification, records the B0 seed and executor role, the C0 syntax, type
  checking, and ELF responsibility, and the separate B0 native path.
- A recorded statement of which v0 limits are frozen specification and which
  are implementation choices. The 819,200-byte input cap, 10,000 functions,
  10,000 instructions per function, 128 arguments, 96-byte names, and 10,000
  distinct names are frozen v0 contract. The one-shot workspace of 982,100
  bytes, the session workspace of 862,800 bytes, the session input limit of
  108,000 bytes, the 4,096 session slots, the 3,000-name session limit, and
  the 234,984-byte FIFO ceiling are implementation values that may not change
  without a recorded test update.

### 2.4 Completion criteria

- All 94 v0 verifier cases return the expected accept or reject outcome with
  the exact P code and the exact byte offset.
- All 47 native cases return the expected compiler, RPN, hand-encoded Wasm,
  or polynomial outcome, including exact Wasm bytes.
- Every session suite passes, including rollback, renumbering, eviction,
  capacity, resource, and probe behavior.
- The WASI polynomial passes for every input from -32768 through 32767 on
  both the compile path and the RPN path.
- The 14 semantics rows execute with exact fuel behavior. The known rows
  include a `double` example that needs two units for one add and one return,
  is inconclusive at one unit, and returns 18 at two units, and an identity
  callee caller example that completes at three units.
- No v0 output byte changes.
- The documentation correction records the historical v0 prototype and the
  C0, B0, and ELF responsibility split without changing semantics.
- The baseline manifest reproduces from two distinct paths and two distinct
  environments.

### 2.5 Differential tests

The v0 verifier is compared with the checked-in corpus oracle. The v0
compiler is compared with the checked-in Wasm files. The session probe is
compared with the one-shot compiler on the 94 Wire cases and the 36 Wire
inputs among the native cases: inputs of at most 108,000 bytes must emit the
same Wasm, and every other input must produce only `R`. The bounded
interpreter, once implemented, is compared with the hand-written semantics
rows. The `semantics.jsonl` rows are not allowed to be changed to make a
runner pass.

### 2.6 Conformance corpus

The corpus for Phase 0 is the frozen v0 set: 94 Wire cases, 47 native cases,
the session suites, the WASI polynomial, and the 14 semantics rows. Each case
records its mode (v0), its expected diagnostic code and offset, its expected
exit status, and its expected exact output. A case that depends on a context
records the context.

### 2.7 Negative validation

Every P1-P9 class has at least one rejecting case with an exact offset. The
negative set includes malformed input, an input of 819,201 bytes, an
unsupported version, a duplicate field, an unknown field, a missing field, a
duplicate declaration, a duplicate export, an unresolved name, an arity
mismatch, an invalid operand, an invalid return index, an unknown
instruction, and each count limit at its boundary and one above it. The
verifier must reject before execution and must produce no trace. A rejection
is never counted as an execution failure, and an unsupported case is never
counted as a passing rejection.

### 2.8 Performance and resource validation

Phase 0 records, but does not gate on, the existing session benchmark values
for 64 functions and 1,024 functions: cold build, one-function edit, and
unchanged rebuild, with median and 95th percentile over 31 samples after four
warmups. It records the one-shot workspace of 982,100 bytes, the session
workspace of 862,800 bytes, the session input and edited-source limits of
108,000 bytes, the 4,096 symbol slots, the 3,000-name limit, and the
234,984-byte FIFO ceiling. It records the B0 native prototype values of 1 MiB
memory, 5,000,000,000 fuel, and 64 bytes per instruction as bootstrap
prototype values, not as Coda budgets. The Phase 0 report states that no
performance threshold is established.

### 2.9 Risks

- The semantics oracle has no runner, so its 14 rows may contain expectations
  that were never executed.
- Historical measurements from a removed JavaScript reference may be
  mistaken for current measurements.
- The CI job names in older README files may be mistaken for current jobs.
- The legacy name Plectra and the old `docs/` paths may cause a reader to
  search the wrong locations.
- A v0 "freeze" that edits expectations to pass is not a freeze.

### 2.10 Rollback

Phase 0 is additive. The manifest, runner, and mapping are new files. If a
new runner disagrees with a v0 expectation, the specification oracle wins,
the v0 implementation is not changed, and the runner is corrected or its
case is marked as a harness defect. The rollback is to remove the new
harness files while keeping the frozen v0 implementation and its tests.

## 3. Phase 1: Wire v1 core reader, writer, verifier, interpreter

### 3.1 Scope

Phase 1 implements the Wire v1 core of
[`17-wire.md`](17-wire.md): canonical text and binary
readers, canonical text and binary writers, module structure, the target
descriptor fields needed for decoding, primitive and aggregate types,
transparent type aliases, functions, globals, imports, exports, blocks,
typed block parameters, SSA, dominance, edge arity and types, scalar
arithmetic and conversion instructions, aggregate instructions, pointer
instructions that do not require memory state, direct and indirect calls,
tail calls, terminators, multiple results, and trap and divergence
distinctions.

Phase 1 implements the V1xx-V5xx verifier rules and the V8xx limits. It
implements the reference interpreter for the core fragment, including fuel,
work units, stack and engine limits, and the distinction between divergence
and inconclusive execution. It implements an explicit v0 compatibility mode
as a separate reader. The v0 reader must reject v1 text and v1 binary; the
v1 reader in v1 mode must reject v0 JSON.

Phase 1 parses the complete module feature set of
[ADR-064](35-decisions.md) and rejects unknown features.
`coda.v1.core` and `coda.v1.fnptr` are executable in Phase 1. Memory,
atomics, sync, and certificates are owned by Phase 2, and the remaining v1
features are owned by Phases 6 and 7, while their feature declarations and
their type and instruction syntax are already recognized and validated in
Phase 1. A Phase 1 build advertises the features it implements; a module
that requires a feature outside that advertised set is rejected with the
feature error and is not accepted, skipped, or lowered to a different
construct. Phase 1 also enforces the canonical effect rule: any instruction
with a non-empty Traps column requires the containing function to declare
`trap`; a call contributes the callee's control effects; `diverge` comes only
from the `diverge` terminator or a callee that declares `diverge`.

Phase 1 recognizes every closed v1 feature of
[ADR-064](35-decisions.md), including the features whose
semantics are implemented in Phases 6 and 7. It does not implement those
semantics early and does not reject a feature merely because it is owned by a
later implementation phase. The reader and verifier record the module
feature set and check the feature implications. No feature is silently
lowered to a different semantics and no feature is deferred to another wire
version.

The Phase 1 reference interpreter is single-threaded. The v1 thread, async,
channel, and TLS model is implemented in Phase 6; until then a run whose
result depends on interthread visibility is `Inconclusive(unsupported_model)`.
It is not a trap, not divergence, and not a pass. In the completed v1, the
reference interpreter models the declared thread and async semantics, and a
run whose observation lies outside the declared model is
`Inconclusive(unsupported_model)`. Thread and future differential validation
uses the explicit v1 runtime model or records that inconclusive outcome.

### 3.2 Dependencies

Phase 1 depends on Phase 0 and on the entry condition of
[section 1.1](27-roadmap.md#11-entry-condition-for-wire-v1). Its normative inputs are
[`17-wire.md`](17-wire.md),
[`03-types.md`](03-types.md),
[`04-values.md`](04-values.md),
[`05-scalar.md`](05-scalar.md),
[`07-control.md`](07-control.md),
[`06-aggregates.md`](06-aggregates.md),
[`08-pointers.md`](08-pointers.md),
[`02-modules.md`](02-modules.md),
[`14-verifier.md`](14-verifier.md), and
[`13-execution.md`](13-execution.md).
The target-descriptor portion of issue #75 is a dependency, because pointer
width, endianness, address-space declarations, and object format are part of
module identity. Issue #17 is the owning issue for the core extension.

### 3.3 Deliverables

- A v1 reader for the canonical text form and the canonical binary form, and
  a writer that emits both canonical forms.
- A v1 verifier with the V1xx-V5xx and V8xx diagnostics in the documented
  check order. A decode error precedes a semantic error on the same
  construct.
- A reference interpreter for the core fragment, with frames, blocks, value
  stacks, block parameters, calls, returns, traps, divergence, and fuel. It
  charges one work unit before each transition, including return, and entry
  setup costs zero.
- A single-threaded interpreter contract. A run whose result depends on
  interthread visibility is reported as `Inconclusive(unsupported_model)`.
- A v0 compatibility mode that emits P1-P9 and the v0 byte offsets and uses
  the v0 limits.
- A feature-advertisement record for the build. It names the closed feature
  set of [ADR-064](35-decisions.md) and the features that the
  build implements. A module that requires a feature outside that set is
  rejected with the feature error.
- Round-trip tests for the five properties in
  [`17-wire.md`](17-wire.md) section 20: binary round trip,
  binary writer idempotence, text writer idempotence, text-to-binary
  agreement, and binary-to-text agreement.
- A test harness that separates acceptance, rejection, trap, divergence,
  inconclusive execution, and unsupported input.
- Core v1 fixtures in both text and binary form, with canonical forms
  recorded.

### 3.4 Completion criteria

- Every accepted v1 core fixture round-trips to the same module value and to
  the same canonical bytes.
- Every V1xx-V5xx negative fixture is rejected with the exact code and the
  documented check order.
- Every V8xx limit is tested at its boundary and one above it.
- A valid core module executes to a normal result; an explicit trap produces
  the declared T code; an explicit `diverge` terminator is reported as
  divergence, not as a trap or a timeout; a fuel stop is reported as
  inconclusive.
- A function that contains `sdiv` declares `trap`; a function that contains
  `enum_payload` declares `trap`; a function that calls a trapping callee
  declares `trap`; a function that contains `diverge` declares `diverge`; a
  function that declares neither and has no trapping instruction is accepted.
- The v0 reader rejects v1 text and v1 binary. The v1 reader rejects v0 JSON
  in v1 mode. The v0 compatibility mode accepts v0 JSON, emits only P codes,
  and preserves the 819,200-byte limit.
- Every closed v1 feature string of
  [ADR-064](35-decisions.md) is recognized. An unknown feature
  is rejected with V116. A module that requires a feature outside the
  build's advertised feature set is rejected with the feature error and is
  not accepted or lowered to a different construct.
- The 94 v0 cases, 47 native cases, sessions, WASI polynomial, and 14
  semantics rows remain unchanged.

### 3.5 Differential tests

- The reference interpreter is compared with hand-derived expected results
  for every core instruction family.
- Each nonrecursive v0 module is migrated by the explicit procedure in
  [`29-migration.md`](29-migration.md), verified, and
  executed in the v1 interpreter for the same inputs. The i32 result must
  match the v0 interpreter result.
- Every v0 rejection is compared with its mapped V diagnostic. The v0 reader
  must emit only P codes and the v1 verifier must emit only V codes.
- The interpreter's fuel counts are compared with the semantics rows and with
  hand-derived transition counts.
- The canonical writer is compared with the canonical writer of the same
  module after each normalization listed in the wire-format chapter.

### 3.6 Conformance corpus

The Phase 1 corpus contains core modules for every type constructor, every
scalar instruction family, every conversion pair, every comparison
predicate, every aggregate instruction, every terminator, direct calls,
indirect calls, tail calls, multiple results, type aliases, globals,
imports, exports, and canonicalization cases. The migration corpus contains
all 94 v0 cases converted under the explicit migration procedure. The 14
semantics rows that cover core execution are included; rows for memory and
passes are tagged with their owning phase and reported as unsupported until
that phase implements them.

### 3.7 Negative validation

The negative set includes an invalid module header, wrong magic, wrong major
version, wrong minor version, a malformed section order, a duplicate section,
a missing required section, truncated input, trailing bytes, invalid UTF-8,
an invalid string length, a non-canonical integer encoding, a malformed float
encoding, an invalid module name, an invalid flag, an invalid target
descriptor, an unknown feature, an over-limit input, too many sections, and
an inconsistent section length. It also includes duplicate symbols,
unresolved symbols, duplicate type aliases, duplicate fields, duplicate
variants, recursive type cycles, an undeclared address space, an invalid
alignment, layout overflow, a linear type in an aggregate or global, a
multi-result type outside a signature, an invalid calling convention, an
invalid effect set, an invalid memory ordering, an invalid trap code, a
missing entry block, multiple entry blocks, a predecessor to the entry block,
a missing terminator, multiple terminators, duplicate block labels,
undefined block labels, undefined values, duplicate value definitions,
use-before-definition, a dominance violation, edge arity and type mismatches,
an invalid branch condition, an invalid switch type, a duplicate switch
case, a missing switch default, a return signature mismatch, an unknown
opcode, a wrong operand count, a wrong operand type, an invalid result type,
an invalid instruction attribute, an invalid constant, an invalid
conversion, an invalid comparison predicate, an invalid arithmetic width, an
invalid shift amount, an invalid select type, an invalid call target, an
invalid call arity, an invalid call signature, an invalid tail call, an
invalid indirect call, an invalid aggregate field or index, an invalid enum
variant, an invalid global initializer, and an invalid function reference.
Each negative case names the expected code. A negative case that is not yet
implemented is reported as unsupported, not as a passing rejection.

### 3.8 Performance and resource validation

Phase 1 measures decode time, verify time, interpreter steps per work unit,
and peak memory for boundary modules. It checks that every limit is tested
before allocation, decoding, or optimization where the corresponding
arithmetic could overflow. The normative v1 limits are: encoded or decoded
module size 67,108,864 bytes; sections per container 4,096; types per module
65,536; functions per module 65,536; globals per module 65,536; sync
declarations per module 65,536; imports per module 65,536; exports per
module 65,536; blocks per function 65,536; instructions per function
1,000,000; instructions per module 16,777,216; block parameters per block
1,024; function parameters 1,024; function results 1,024; struct fields
4,096; enum variants 4,096; type nesting depth 64; identifier bytes 96;
string or constant data bytes 16,777,216; address spaces 256; target
features 1,024; array length 4,294,967,295; calling conventions 6; effect
tokens 12. A local implementation may impose a lower limit only by rejecting
with a V8xx code, never by truncating or reinterpreting.

### 3.9 Risks

- The interpreter's fuel model may drift from the written semantics.
- The v0 compatibility mode may accidentally share v1 state.
- The target-descriptor dependency on issue #75 may force a temporary
  descriptor subset.
- The enum tag width and the i32 return of `enum_tag` may be implemented
  inconsistently.
- The trap effect rule may be forgotten for implicit instruction traps.
- A canonical writer may normalize more than the specification permits.
- A reader may recognize a v1 feature flag without implementing its
  semantics and silently accept the module. The feature-advertisement record
  and its rejection test prevent this.

### 3.10 Rollback

The v1 reader and verifier are new modules selected by an explicit version.
The v0 path is never replaced. If a v1 rule is found incorrect, the affected
feature or target is disabled for that build, the module that requires it is
rejected with the feature error, and the v0 path remains available. A
rejected rewrite retains the last checked body. No module is silently
reinterpreted as v0, and no v0 module is silently upgraded to v1.
