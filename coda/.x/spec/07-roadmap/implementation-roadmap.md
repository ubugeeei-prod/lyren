# Coda Implementation Roadmap

Status: proposed sequencing and evidence plan for implementing Wire v1 as
the complete Lyren 0.15 lowering target. This file fixes the phase order,
entry and exit gates, required evidence, issue mapping, acceptance-corpus
policy, risk register, and rollback rules. It does not change the semantics
chapters. It is bound by
[ADR-050](../00-rationale/adr-ledger.md), which keeps B0 native as the
bootstrap path and makes Coda the target main backend, by
[ADR-054](../00-rationale/adr-ledger.md), which requires a reference
interpreter, differential tests, and negative verifier cases, and by
[ADR-064](../00-rationale/adr-ledger.md), which makes Wire v1 the complete
Lyren 0.15 target and defines every required feature as a v1 feature. Wire
v0 is frozen by [ADR-003](../00-rationale/adr-ledger.md); Wire v1 is a new
format with its own reader.

## 1. How to read the phases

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
[MASTER-LEDGER.md](../MASTER-LEDGER.md) section 4 applies to every example and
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
[ADR-064](../00-rationale/adr-ledger.md). Every Lyren 0.15 feature is a v1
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
[lyren-and-b0-integration.md](lyren-and-b0-integration.md) section 3.10 is
normative for feature flags, v1 design status, implementation phase, and
acceptance tests. The Coda effect set is an over-approximation of runtime
operations and does not replace source effect-row checking.

### 1.1 Entry condition for Wire v1

Coda is implemented in Lyren, and Lyren's self-host in `lyren/` does not pass
through Coda. Language work in `lyren/` therefore comes first. Phase 0 covers
existing behavior and can run at any time. Phase 1 starts only when both of
these hold:

1. The Wire v1 design is approved. This specification set is a proposal; the
   [README](../README.md) states the approval rule.
2. The Lyren compiler handles enough syntax to implement Wire v1 in Lyren.

**Open decision.** "Enough syntax" has no agreed list yet. Before Phase 1
starts, the project records the language forms the implementation uses and the
compiler entry point that must accept them, with a passing example of each.
This file does not choose that list.

The Lyren compiler is routed through Coda later, by the issue #16 adapter in
Phase 5. [Integration section 5.2](lyren-and-b0-integration.md#52-building-with-the-coda-backend)
gives the build stages.

## 2. Phase 0: Wire v0 freeze and baseline

### 2.1 Scope

Phase 0 freezes the behavior specified in
[01-wire-v0/normative-v0.md](../01-wire-v0/normative-v0.md). It records the
exact bytes and status of the existing verifier, compiler, RPN front end,
native sessions, WASI polynomial, and the Wire semantics oracle. It adds a
runner for the 14 rows of `coda/.x/tests/semantics.jsonl`, because that file
is referenced as a specification oracle but has no executing runner in this
checkout. Phase 0 does not change the v0 reader, the P1-P9 diagnostics, the
v0 limits, the Wasm v1 emitter, or the native sessions. Phase 0 freezes only
Wire v0. Every Lyren 0.15 feature is a v1 feature of
[ADR-064](../00-rationale/adr-ledger.md) implemented in Phases 1 through 7.

Phase 0 also performs a documentation correction pass that changes no
semantics: it records that S0 is revision 7 while
[32-toolchain.md](../../../../lyren/.x/spec/32-toolchain.md) still says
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
[wire-format.md](../02-ir-v1/wire-format.md): canonical text and binary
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
[ADR-064](../00-rationale/adr-ledger.md) and rejects unknown features.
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
[ADR-064](../00-rationale/adr-ledger.md), including the features whose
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
[section 1.1](#11-entry-condition-for-wire-v1). Its normative inputs are
[wire-format.md](../02-ir-v1/wire-format.md),
[type-system.md](../02-ir-v1/type-system.md),
[cfg-and-ssa.md](../02-ir-v1/cfg-and-ssa.md),
[instructions-scalar.md](../02-ir-v1/instructions-scalar.md),
[instructions-control.md](../02-ir-v1/instructions-control.md),
[instructions-aggregate.md](../02-ir-v1/instructions-aggregate.md),
[instructions-pointer.md](../02-ir-v1/instructions-pointer.md),
[modules-and-symbols.md](../02-ir-v1/modules-and-symbols.md),
[static-verifier.md](../04-verification/static-verifier.md), and
[operational-semantics.md](../04-verification/operational-semantics.md).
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
  set of [ADR-064](../00-rationale/adr-ledger.md) and the features that the
  build implements. A module that requires a feature outside that set is
  rejected with the feature error.
- Round-trip tests for the five properties in
  [wire-format.md](../02-ir-v1/wire-format.md) section 20: binary round trip,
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
  [ADR-064](../00-rationale/adr-ledger.md) is recognized. An unknown feature
  is rejected with V116. A module that requires a feature outside the
  build's advertised feature set is rejected with the feature error and is
  not accepted or lowered to a different construct.
- The 94 v0 cases, 47 native cases, sessions, WASI polynomial, and 14
  semantics rows remain unchanged.

### 3.5 Differential tests

- The reference interpreter is compared with hand-derived expected results
  for every core instruction family.
- Each nonrecursive v0 module is migrated by the explicit procedure in
  [v0-to-v1-migration.md](../01-wire-v0/v0-to-v1-migration.md), verified, and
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

## 4. Phase 2: Memory, state, effects, and atomics

### 4.1 Scope

Phase 2 implements the memory model of
[memory-model.md](../03-memory-and-effects/memory-model.md), the state token
and linearity rules of
[state-tokens-and-linearity.md](../03-memory-and-effects/state-tokens-and-linearity.md),
the memory instructions of
[instructions-memory.md](../03-memory-and-effects/instructions-memory.md),
and the effects, atomics, volatile, MMIO, trace, sync declarations, memory
profiles, and resource contracts of
[effects-and-concurrency.md](../03-memory-and-effects/effects-and-concurrency.md).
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
[pass-interface.md](../04-verification/pass-interface.md) and
[translation-validation.md](../04-verification/translation-validation.md).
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
[lyren-and-b0-integration.md](lyren-and-b0-integration.md) section 3.13.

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
  register, or changes a trap code.
- Every pass record is deterministic. Cold, warm, and post-eviction runs of
  the same pinned inputs produce the same selected rewrites.
- The effect set of the output covers every instruction and call. A pass
  cannot drop the `trap` effect of an instruction whose Traps column is
  non-empty, and it cannot add a trap that the source did not have.

### 5.5 Differential tests

- For each accepted transformation, the input and output are executed in the
  reference interpreter on the same inputs and compared for the preserved
  observables: result, trap code, divergence, volatile and device events,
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
[target-descriptor.md](../05-targets-and-abi/target-descriptor.md),
[abi-and-calling-convention.md](../05-targets-and-abi/abi-and-calling-convention.md),
[lowering-pipeline.md](../05-targets-and-abi/lowering-pipeline.md),
[backend-elf64.md](../05-targets-and-abi/backend-elf64.md), and
[backend-wasm.md](../05-targets-and-abi/backend-wasm.md). It completes issue
#75 for external ABI, target layout, pointer spaces, field layout, symbol
naming, ownership of variable-size values, failure across boundaries, and
the separation of Wasm Core, WASI Preview 1, and the component target profile.
Phase 4 emits Wasm Core32 and WASI Preview 1. The component target profile
and identity are defined in v1; the component backend and its version-locked
WIT worlds and Canonical ABI are implemented in Phase 7. Until Phase 7 a
component target is rejected with V706, and the completed v1 emits it. There
is no silent fallback from component to Preview 1.

The v1 target set is complete under
[ADR-064](../00-rationale/adr-ledger.md): `x86_64-unknown-linux-gnu`,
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
  exit status, standard output, trap code, and divergence match the
  reference interpreter for the same program and inputs.
- A verified v1 module emits a Wasm Core32 module that passes the Wasm
  validator and executes in Wasmtime with the same observables. WASI Preview
  1 emits the required imports and `_start`. A component target identity is
  defined. The Phase 4 backend rejects component emission with V706; the
  Phase 7 backend emits a component from a version-locked WIT world and the
  Canonical ABI. It does not silently fall back to Preview 1.
- Every trap code that the interpreter can produce is mapped to the target's
  observable failure with the same code. A trap is terminal. No unwinding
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
- A trap code may map to a different native failure.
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
[lyren-and-b0-integration.md](lyren-and-b0-integration.md).

Phase 5 also implements the Lyren 0.15 feature coverage matrix and the v1
lowering contracts of
[lyren-and-b0-integration.md](lyren-and-b0-integration.md) sections 3.10
through 3.14. It implements the effect-row mapping, the resource-contract
mapping, the adapter validation boundary, and the build profiles and LTO
boundary. The v1 features are selected by their `coda.v1.*` feature flags and
lowered to the v1 types, instructions, and effect rows defined by the v1
design. The adapter does not scalarize SIMD, legalize an arbitrary-width
integer to a closed width, externalize threads or async, or erase handlers,
fail, state regions, arenas, or mutable views as a substitute for the v1
feature. Feature semantics and target backends implemented in Phases 6 and 7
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
  feature of [ADR-064](../00-rationale/adr-ledger.md): SIMD and vectors,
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
  [lyren-and-b0-integration.md](lyren-and-b0-integration.md) section 3.10,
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

Phase 6 implements the v1 features of
[ADR-064](../00-rationale/adr-ledger.md) whose semantics are not implemented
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

## 9. Phase 7: v1 target profiles, linking, and completion

### 9.1 Scope

Phase 7 implements the remaining v1 target features of
[ADR-064](../00-rationale/adr-ledger.md): Mach-O for `x86_64-apple-darwin`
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
  [ADR-064](../00-rationale/adr-ledger.md) is implemented. Every feature flag
  and target profile has its implementation phase and acceptance evidence.
  The C3 feature coverage matrix of
  [lyren-and-b0-integration.md](lyren-and-b0-integration.md) section 2.1 is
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
   [section 1.1](#11-entry-condition-for-wire-v1), then Phase 1 core, which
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
of [lyren-and-b0-integration.md](lyren-and-b0-integration.md) section 3.10 and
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
