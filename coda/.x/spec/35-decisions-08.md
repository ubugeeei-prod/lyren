# Coda Wire v1 Architecture Decision Records · 8

[← 35-decisions-07](35-decisions-07.md) · [Contents](README.md) · [35-decisions-09 →](35-decisions-09.md)

[Extension proposal](contracts.md#extension-proposal) · “Wire v1” here denotes the proposed format · Part 8 of 9

## ADR-057: The internal `coda` ABI version is 1 and every artifact carries an ABI version record

**Status:** Accepted.

**Context:** The internal `coda` convention is target-specific and may change
when all participants rebuild, but the specification did not give it a version
or a place in the target identity. An object built with one internal layout
could be linked with another when the target descriptor and feature set
matched. The Lyren design requires an internal ABI version separate from the
compiler, library, and exchange-format versions, and requires the linker or
host to detect a mismatch.

**Decision:** The internal `coda` ABI version of Wire v1 is 1. It identifies
the physical contract of the `coda` convention: scalar lanes, aggregate
temporaries, hidden result buffers, stack arguments, callee-saved state, stack
alignment, and tail-call eligibility. It is not the compiler revision, the
wire version, the target descriptor version, or the library version.

Every emitted ET_REL object, ET_EXEC image, ET_DYN image, ELF32 object, raw
flash image, Wasm module, component, and Mach-O or PE/COFF object or
executable that carries Wire v1 code records the internal ABI version and the
target descriptor digest in a canonical 42-byte ABI version record. The
record has magic `CABI`, record format version 1, internal ABI version 1,
wire major and minor, the target descriptor digest, and a 16-bit ABI
extension flag field. The ABI extension flags and `CABX` records are those of
ADR-068. The record is stored in the target's ABI record section or custom
section, including the ELF64 and ELF32 `.coda.abi` section, the Wasm
`coda.abi` custom section, the Mach-O `__TEXT,__coda_abi` section, the
PE/COFF `.codaabi` section, and the board raw flash header.

The canonical target identity sequence is the complete v1 sequence of
ADR-068 and `target-descriptor.md` section 10, which includes the internal ABI
version. The checked interface kind 1, the cache key, and object and Wasm
metadata include the internal ABI version. A linker, loader, or host binding that reads
the record rejects an object or module whose internal ABI version, wire
version, or target descriptor digest differs from the consumer's. An ELF64 or
Mach-O linker rejects the mismatch as a link error; a PE/COFF linker or loader
and a Coda Wasm host reject it with V718. A record with the wrong magic,
format version, extension flags, or length is V718.

**Rationale:** A versioned internal ABI lets a linker or host reject an
incompatible object without freezing the internal convention. Keeping the
version out of the compiler revision lets an optimization-only compiler change
reuse compatible objects, while an ABI change forces regeneration. Putting the
version in the target identity binds every artifact digest to the convention
that produced it.

**Consequences:** The verifier checks the ABI version record and rejects a
mismatch with V718. A backend emits the record in the location fixed for its
object format. A linker or host binding checks the record before resolving
symbols. A compiler-only change does not change the internal ABI version; an
ABI change does. Tests cover a compiler-only change that reuses an object, an
ABI version change that fails the link or host check, a malformed record, and
the target descriptor digest in the record.

**Rejected Alternatives:**

1. **Use the compiler revision as the ABI version.** Rejected because an
   optimization-only change would force every object to regenerate, and an ABI
   change could be missed when the compiler revision was not updated.
2. **Rely on the target descriptor digest alone.** Rejected because the digest
   includes the target identity, not the physical internal convention; two
   internal layouts could share a target descriptor.
3. **Check the ABI only at the source or module level.** Rejected because an
   object or Wasm module can be linked after separate compilation; the
   artifact must carry the version for the linker or host to check.
4. **Make the internal convention stable forever.** Rejected because the
   internal convention may change when all participants rebuild; versioning it
   is cheaper than freezing implementation details.

**Related Files:** [`19-abi.md`](19-abi.md),
[`18-targets.md`](18-targets.md),
[`20-lowering.md`](20-lowering.md),
[`22-elf64.md`](22-elf64.md),
[`21-wasm.md`](21-wasm.md),
[`23-backends.md`](23-backends.md),
[`24-sessions.md`](24-sessions.md),
[`36-registry.md`](36-registry.md).

**References:** MASTER-LEDGER §8.1, §9.1, §10.7, and §14; review-abi H-1, M-1,
and M-4; `lyren/.x/spec/32-toolchain.md` ABI and storage formats;
`lyren/.x/spec/35-abi.md` native profile.

## ADR-058: Wire v1 stays a closed core; Lyren 0.15 coverage and lowering contracts are explicit

**Status:** Superseded by ADR-064.

**Context:** Lyren 0.15 has SIMD and vector types, arbitrary-width integers,
OS threads, TLS, channels, blocking, async and futures, cancellation, effect
handlers, `fail` and `with attempt`, `state r`, lexical-scope arena and stack
values, mutable borrowed FFI views, runtime target feature dispatch, niche
layouts, fast-math, GC, dynamic linking, exception handling, core debug, and
component and board targets. Extending the closed v1 core for each feature
would enlarge the verifier and the translation-validation relation. The
design review requires an explicit record of what v1 can lower and what is
unsupported or reserved.

**Decision:** Wire v1 stays a closed core. The type, instruction, effect,
attribute, trap, and target sets in MASTER-LEDGER are not extended by Lyren
0.15 features. The Lyren 0.15 feature coverage matrix in
`26-lyren.md` section 3.10 records each feature as
core supported, v1 lowerable, v1 unsupported, or future wire version. A
v1-lowerable feature is represented only through the lowering contract in
section 3.11; it does not add a v1 core type, instruction, effect token, or
resource field.

The v1 lowering contracts include per-lane scalarization for SIMD with
preserved unaligned access, masks, reductions, strict floating order, and the
no-read-past rule; legalization for arbitrary-width integers; external runtime
calls for threads, TLS, channels, and blocking; a state machine for async,
futures, cancellation, and effect handlers; a result value or control flow for
`fail` and `with attempt`; the state token for `state r`; function outlining
or an explicit free for lexical-scope stack values; an external runtime call
for arena reset; the binding record for mutable borrowed views; a
module-fixed feature set with feature-specific modules or functions for
runtime dispatch; and a conservative representation or rejection for niche
layouts and fast-math. The Coda effect set is an over-approximation of runtime
operations and does not replace source effect-row checking. `blocking`,
`async`, `fail`, and `state r` have no direct effect token.

The component target profile and identity are defined in v1 as the target
descriptor digest plus the WIT world digest, the WIT world version, and the
Canonical ABI revision. The v1 backend does not emit a component and rejects
emission with V706; the component backend is Phase 6. The reference
interpreter is single-threaded, and a thread-dependent run is
`Inconclusive(unsupported_model)`. The adapter has a separate validation
boundary.

**Rationale:** A closed core makes the verifier and translation-validation
relation finite and reproducible. An explicit feature matrix lets a front end
use the parts of Lyren 0.15 that v1 can lower without pretending that the
unsupported parts are represented. Recording the lowering contract separately
from the core keeps a future wire version free to add a native representation
without breaking v1.

**Consequences:** The reader rejects an unknown type, opcode, feature, or
target operation before execution. A feature that the matrix marks
unsupported is reported as unsupported or deferred, not silently lowered to a
different meaning. Tests cover each v1-lowerable contract and each unsupported
or future boundary, including V706 for component emission and V707 for TLS.
The roadmap Phase 5 and Phase 6 acceptance criteria reference the matrix and
the lowering contracts.

**Rejected Alternatives:**

1. **Add every Lyren 0.15 feature to v1.** Rejected because the verifier and
   the translation-validation relation would grow without a bounded core, and
   several features need a runtime or scheduler model that v1 does not have.
2. **Declare the features unsupported without a lowering contract.** Rejected
   because a front end could not tell whether a feature is intentionally
   unsupported, lowerable through a documented contract, or reserved for a
   future wire version.
3. **Add feature-specific v1 instructions without a wire version change.**
   Rejected because the v1 instruction set is closed and the reader must
   reject unknown required semantics.
4. **Treat the Coda effect set as a source effect-row checker.** Rejected
   because the Coda tokens are an over-approximation and do not carry the
   source operation identity or effect polymorphism.

**Related Files:** [`26-lyren.md`](26-lyren.md),
[`27-roadmap.md`](27-roadmap.md),
[`12-effects.md`](12-effects.md),
[`19-abi.md`](19-abi.md),
[`18-targets.md`](18-targets.md),
[`README.md`](README.md),
[`36-registry.md`](36-registry.md).

**References:** MASTER-LEDGER §1, §4, and §15; `lyren-and-b0-integration.md`
sections 2.1, 3.10, 3.11, 3.12, and 3.13; review-ir H-01, H-02, H-05, H-07,
and M-08; review-effects H-4, H-5, H-8, and H-9; `lyren/.x/book/language-design.pdf`
design 0.15 sections 5 through 9 and 14.

## ADR-059: LTO is a build and link layer with summary and body selection

**Status:** Accepted.

**Context:** The Lyren design requires `dev`, `release`, `size`, and `full`
profiles, summary indexes, selected bodies, deterministic work and growth
budgets, an explicit full LTO request, and the preservation of exports,
function pointers, and external registration roots. The v1 pass set is closed
to eleven passes, and the earlier ADR-043 and ADR-044 wording did not state
where LTO lives.

**Decision:** The v1 pass set remains the closed set of eleven passes and the
fixed order. LTO is a build and link layer, not a twelfth pass. It selects
summaries and bodies and a subset of the closed pass set under a deterministic
budget. The profiles are `dev`, `release`, `size`, and `full`. `dev` uses
function-local compilation and reachability and imports no body from another
unit; `release` uses a summary index and selected bodies with a per-package
work and growth budget; `size` prioritizes reachability and byte savings with
a per-package budget; `full` uses every reachable body and is an explicit
request recorded in the option set.

A summary record contains the function signature, effect set, resource
contract, target feature set, exported roots, body digest, summary digest, and
cost-model inputs. The summary digest is the summary identity. A summary read
is recorded separately from a body dependency: a query that reads only a
summary records the summary identity and does not add the body identity; a
query that imports a body records both the body identity and the summary
identity that selected it. The cache key includes the selected profile, the
budget, the summary identity, and the summary-read and body-dependency
records. Reachability preserves the entry, all exports, address-taken
functions, function pointers, Wasm table entries, external linkage symbols,
and external registration roots. A function whose address is observable is not
merged with another function on byte equality.

**Rationale:** Keeping the pass set closed preserves the proof-record and
validator contract. A build and link layer can read a summary, choose a body,
and apply a profile budget without adding a new IR pass whose proof obligation
would be outside the closed validator. Separating a summary read from a body
dependency lets a caller record exactly how much of a callee it observed and
invalidates only the affected entries.

**Consequences:** The build and link layer records the profile, budget,
summary identity, and summary-read and body-dependency distinction. The pass
interface records the cost-model inputs and the selected profile. The roadmap
defines the profile table in section 7.11 and the integration plan in section
3.14. A change to the profile, summary identity, or imported body invalidates
the dependent entry. Tests compare cold, warm, and post-eviction builds and
confirm that an explicit full LTO request is recorded and a non-requested
build does not use full LTO.

**Rejected Alternatives:**

1. **Add an LTO pass to the closed set.** Rejected because the closed set and
   its proof obligations are fixed for v1; a build and link layer can perform
   the selection without a new IR pass.
2. **Make full LTO the default.** Rejected because the design requires full
   LTO to be an explicit request and a non-requested build to keep its selected
   bodies.
3. **Record only the imported body identity.** Rejected because a query that
   reads a summary without importing the body must be invalidated when the
   summary changes; the summary identity is a separate dependency.
4. **Let reachability drop an address-taken function.** Rejected because a
   function pointer or external registration root can reach it; the root set
   includes address-taken functions, function pointers, table entries, and
   external registration roots.

**Related Files:** [`24-sessions.md`](24-sessions.md),
[`16-passes.md`](16-passes.md),
[`20-lowering.md`](20-lowering.md),
[`27-roadmap.md`](27-roadmap.md),
[`26-lyren.md`](26-lyren.md),
[`36-registry.md`](36-registry.md).

**References:** MASTER-LEDGER §13 and §14; review-abi H-3, M-1, M-5, and M-6;
review-ir H-09 and section 6; `lyren/.x/spec/32-toolchain.md` optimization
budgets; `lyren/.x/spec/34-artifacts.md` logical work budget.

## ADR-060: `max_suspensions` is 0 in v1; suspension is a future wire version

**Status:** Superseded by ADR-064.

**Context:** Wire v1 has no suspension instruction, but the resource contract
has a `max_suspensions` field and an earlier ADR-030 described the field as a
bound on a lowered state machine that may suspend. A state machine lowered to
ordinary blocks and memory has no Coda suspension point. The source-level
suspension count is a property of the runtime and scheduler that polls the
state machine.

**Decision:** Every Wire v1 function has zero suspension points and
`max_suspensions` must be 0. A nonzero value is rejected with V627. A source
suspension bound is recorded in the lowering record or observation and belongs
to the runtime or scheduler contract, not to the Coda function. A module that
uses an async or coroutine intrinsic is rejected as an unknown instruction.
A future wire version that adds a suspension instruction defines its own
Coda-level field and semantics.

**Rationale:** A Coda-level suspension count would be a false claim when the
core has no suspension operation. Recording the source bound outside the
function preserves the source contract without inventing a v1 meaning. It
also keeps the resource contract closed and lets a future wire version add a
suspension operation with a real checker obligation.

**Consequences:** The static verifier rejects a nonzero `max_suspensions` with
V627. The adapter records the source suspension bound in the lowering record
or observation. The reference interpreter has no suspension transition. The
pass pipeline preserves the absence of suspension and does not treat a state
machine poll as a Coda suspension. Tests cover the V627 rejection and the
lowering record for an async state machine.

**Rejected Alternatives:**

1. **Let `max_suspensions` count source state-machine yields.** Rejected
   because the Coda function has no suspension instruction; the number would
   not correspond to any Coda operation or checker obligation.
2. **Reserve the field as unbounded in v1.** Rejected because an absent field
   means unbounded; leaving a suspension bound unvalidated would hide an
   unsupported feature. A nonzero value is explicitly rejected.
3. **Add a suspension instruction to v1.** Rejected because it would require a
   scheduler, resumption values, and cancellation semantics outside the closed
   v1 core.
4. **Drop the field.** Rejected because the resource contract shape is fixed
   for v1 and a future wire version can reuse it with a defined meaning.

**Related Files:** [`12-effects.md`](12-effects.md),
[`14-verifier.md`](14-verifier.md),
[`16-passes.md`](16-passes.md),
[`13-execution.md`](13-execution.md),
[`26-lyren.md`](26-lyren.md),
[`27-roadmap.md`](27-roadmap.md),
[`36-registry.md`](36-registry.md).

**References:** MASTER-LEDGER §12.2; ADR-030; review-effects H-7; review-ir
H-05; `lyren/.x/spec/28-computation.md` state machine; `lyren/.x/spec/29-concurrency.md`
cancellation and suspension.

## ADR-061: `cert_disjoint` is consumed by a same-block `state_split`; `state_split` has no runtime trap

**Status:** Accepted.

**Context:** `cert_disjoint` does not consume or produce a state, so its facts
were not tied to the state at the consuming split. The operational semantics
also listed a T23 trap for a certificate mismatch, but the certificate is a
static proof with no runtime representation. `state_split_sync` has no runtime
synchronization object, so T15 cannot check an arbitrary external protocol.

**Decision:** `cert_disjoint` is a pure certificate instruction. Its result
must be consumed by a `state_split` in the same block, with no state-consuming
or state-producing instruction between them. A certificate passed through a
block parameter, branch edge, or switch edge is rejected with V606.
`state_split` has no runtime trap and no T23 case; the certificate is erased
after the verifier checks it, and the runtime creates two state values from the
input state.

`state_split_sync` traps with T15 only on a violation of the synchronization
protocol that the reference interpreter models, such as an unbalanced
acquisition or a split or merge that does not match the modeled protocol. A
run that depends on a protocol the interpreter does not model is
`Inconclusive(unsupported_model)`, not a trap and not a successful execution.
The verifier checks the sync declaration and records it as an external
assumption; it does not prove the protocol implementation. T23 remains for a
general invalid state token use at run time and is not a `state_split`
certificate mismatch.

**Rationale:** Tying the certificate to the state at the consuming split
prevents a free, reallocation, or other state-changing instruction from
invalidating the disjointness fact between the certificate and the split.
Making `state_split` trap-free matches the fact that its certificate has no
runtime representation. Limiting T15 to the modeled protocol keeps the
interpreter's outcome honest: an unmodeled protocol is an unsupported model,
not a trap.

**Consequences:** The verifier rejects a certificate use outside the same-block
split (V606) and a malformed or unproved certificate (V622). The interpreter
has no `state_split` T23 transition and reports T15 only for the modeled
protocol. A pass preserves the certificate-to-split ordering and the sync
assumption. Tests cover a certificate passed through a block parameter, an
intervening state instruction, a certificate mismatch, a modeled protocol
violation, and an unmodeled protocol run.

**Rejected Alternatives:**

1. **Let `cert_disjoint` consume or produce a state.** Rejected because the
   certificate is a proof of range disjointness, not a memory operation; adding
   a state operand would change the instruction's effect and operands.
2. **Give the certificate a runtime representation and trap with T23.**
   Rejected because the certificate is erased and has no runtime value; a
   runtime check would duplicate the static proof.
3. **Make T15 check every external synchronization protocol.** Rejected because
   the reference interpreter has no thread model or protocol implementation for
   an arbitrary declaration; an unmodeled run must be inconclusive.
4. **Remove T23 entirely.** Rejected because T23 still describes a general
   invalid state token use that the interpreter can observe; it is no longer
   used for a `state_split` certificate mismatch.

**Related Files:** [`11-state.md`](11-state.md),
[`10-access.md`](10-access.md),
[`13-execution.md`](13-execution.md),
[`14-verifier.md`](14-verifier.md),
[`12-effects.md`](12-effects.md),
[`36-registry.md`](36-registry.md).

**References:** MASTER-LEDGER §3.5, §5.7, §7, and §10.6; review-effects M-3,
M-9, and M-10; review-ir H-06; ADR-013 and ADR-016.

## ADR-062: Variable-length boundary data fixes five points in the binding record

**Status:** Accepted.

**Context:** The Lyren ABI requires variable-length boundary data to fix five
points: address, length, owner, writeability, and release function. The v1 ABI
defined slice, span, and owned span with address, length, owner, and release
function, but did not define writeability or a binding record schema. A
read-only view and a mutable borrowed view were therefore indistinguishable to
the generated C header and the linker.

**Decision:** A binding record is the canonical, versioned, hashed description
of one external boundary declaration. It fixes the five points for
variable-length data: address, length, owner, writeability, and release
function. A slice is a borrowed typed view and a span is a borrowed byte view;
the default writeability is `read_only`, and a binding contract must set
`writeable=true` for a mutable borrowed view. An owned span transfers ownership
on the successful return edge, is writeable, and requires a release function
called exactly once. A null address is permitted only for a zero length.
Wire v1 also has first-class `mut slice<T>` and `mut span` types whose
writeability is part of the type; the binding record's writeability must
agree with the declared view type.

The record schema includes the target descriptor digest, direction, symbol,
convention, kind, element, address and length positions, length unit, owner,
writeability, release function, alignment, empty and null rules, lifetime,
failure policy, library version, ABI version, and effects. A C header,
manifest, or layout assertion generated from the record must preserve
writeability, kind, element or byte width, length unit, alignment, empty and
null rules, owner, and release function. A read-only view is generated with a
const-qualified pointer; a writeable view is generated without const. A
generated declaration that differs from the record in writeability, layout, or
release function is rejected with V705 before the call. A write through a
read-only view is a binding contract violation; the core verifier cannot
observe a foreign write, so the binding layer rejects the contract at
generation or link time. The binding record's canonical digest is included in
checked interface kind 1 and in every cache key that depends on the boundary.

**Rationale:** Writeability is part of the contract, not an implementation
detail. Recording it in one canonical binding record lets the generated C
header, the Coda declaration, and the linker check agree. A read-only default
prevents a mutable borrowed view from being assumed where the source did not
grant one. Including the record digest in the interface identity prevents two
builds with different contracts from sharing an artifact.

**Consequences:** The binding layer validates the record and rejects a missing
field, an owned span marked read-only, or a header that disagrees with the
record (V705). The ABI chapter defines the schema and the five-point
correspondence table. The checked interface kind 1 and the cache key include
the binding record digest. Tests cover a read-only write rejection, a
writeable view round trip, a header and layout mismatch, an owned span
writeability mismatch, and a zero-length null view.

**Rejected Alternatives:**

1. **Rely on the binding record alone and omit `mut slice<T>` and `mut span`.**
   Rejected because the type system needs a writable borrowed view with an
   explicit writeability and a checked read-only conversion; the binding
   record remains the external boundary contract and must agree with the type.
2. **Default to writeable.** Rejected because a foreign callee could write
   through a view that the source intended as read-only; the safe default is
   read-only.
3. **Check writeability only in the core verifier.** Rejected because the core
   verifier cannot observe a write performed by foreign code; the binding
   layer and the generated header are the boundary check.
4. **Omit the binding digest from the interface identity.** Rejected because
   two builds with different writeability, ownership, or release contracts
   would share a cached artifact.

**Related Files:** [`19-abi.md`](19-abi.md),
[`20-lowering.md`](20-lowering.md),
[`18-targets.md`](18-targets.md),
[`24-sessions.md`](24-sessions.md),
[`25-versioning.md`](25-versioning.md),
[`36-registry.md`](36-registry.md).

**References:** MASTER-LEDGER §8.1, §10.7, and §14; review-abi H-2 and M-7;
`lyren/.x/spec/35-abi.md` binding and target selection; `lyren/.x/spec/32-toolchain.md`
ABI and storage formats; ADR-023.

## ADR-063: Coda translation validation covers Coda passes; the adapter has separate validation obligations

**Status:** Accepted.

**Context:** Coda's translation validation recomputes a transform's obligation
from the Coda input and output bodies. The Lyren-to-Coda adapter is a different
translation: it erases source types, evidence, ownership, and effect rows and
produces Wire v1. A Coda verifier acceptance does not show that the adapter
preserved the source meaning. The review requires the trust boundary to be
explicit and the adapter to have its own evidence.

**Decision:** Coda translation validation targets the Coda passes and Coda
target lowering. It validates a Coda input against a Coda output. It does not
validate the Lyren-to-Coda adapter and does not prove that the adapter
preserved the source meaning. The Coda verifier checks the module it receives.
It does not check source ownership, borrowing, source linearity, drop order,
nominal type identity, or the source effect row. A Coda runtime trap such as
T8, T10, or T11 is a defense, not a source ownership proof.

The adapter has separate validation obligations: a differential comparison
against the Lyren reference evaluator for the same source and inputs; an
independent IR build that reproduces the same module from the same checked
inputs; a proof or observation record that names the erased evidence, the
retained obligations, the source effect row, the Coda declaration, the target
descriptor, the memory profile, the feature set, the layout revision, the
resource contract, and the checker revision; an erasure check that confirms
that no proof term, region, loan, or source type enters the module and that no
retained computation is dropped; a layout and ABI check against the binding
record and the target descriptor; and a source-level negative corpus for move,
borrow, linearity, drop order, cleanup order, and effect-row obligations. A
source obligation that Coda cannot check remains a frontend certificate, a
declared assumption, or an explicit runtime check, and an assumption is not
reported as a proof.

**Rationale:** Translation validation is sound only for the relation it
checks. The Coda passes transform Coda to Coda, while the adapter transforms
Lyren to Coda; treating one as the other would hide the source-level trust
boundary. A separate adapter validation record makes the source obligations
visible and lets an auditor distinguish Coda verifier evidence from adapter
evidence.

**Consequences:** The exit criterion for "Coda is Lyren's IR and backend"
requires both the Coda verifier evidence and the adapter validation evidence.
A Coda verifier acceptance alone does not establish that the source ownership,
borrowing, linearity, or effect row was preserved. The roadmap Phase 5
validation plan records the adapter layer, the differential comparison, the
independent IR build, the erasure check, the layout and ABI check, and the
source-level negative corpus. Tests distinguish a Coda pass validation from an
adapter validation and do not report a trap as a source ownership proof.

**Rejected Alternatives:**

1. **Treat the Coda verifier as the adapter verifier.** Rejected because the
   Coda verifier has no source types, regions, loans, or effect rows to check;
   it cannot establish the erased source obligations.
2. **Require Coda translation validation to cover the adapter.** Rejected
   because the adapter input is a checked Lyren term and the Coda validator
   consumes only Wire v1; covering the adapter would make Coda depend on Lyren
   semantics and proof terms.
3. **Trust a frontend "checked" flag.** Rejected because a lowering could
   introduce a malformed state flow, an invalid origin, or an invalid
   permission. The Coda verifier must still check the module it receives.
4. **Report an assumption as a proof.** Rejected because an assumption is an
   unverified premise. The lowering record must state whether each remaining
   obligation is a certificate, an assumption, or an explicit runtime check.

**Related Files:** [`15-validation.md`](15-validation.md),
[`14-verifier.md`](14-verifier.md),
[`13-execution.md`](13-execution.md),
[`26-lyren.md`](26-lyren.md),
[`27-roadmap.md`](27-roadmap.md),
[`36-registry.md`](36-registry.md).

**References:** MASTER-LEDGER §13 and §16; review-effects H-9; review-ir M-01;
ADR-035, ADR-051, and ADR-054; `lyren/.x/spec/32-toolchain.md` lowering and
Coda; `lyren/.x/spec/12-kernel.md` translation certificates.
