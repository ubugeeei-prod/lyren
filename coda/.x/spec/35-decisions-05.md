# Coda Wire v1 Architecture Decision Records · 5

[← 35-decisions-04](35-decisions-04.md) · [Contents](README.md) · [35-decisions-06 →](35-decisions-06.md)

[Coda Wire alpha](contracts.md#extension-proposal) · “Wire v1” here denotes this proposal · Part 5 of 10

## ADR-033: Globals have static origins and constant-expression initializers

**Status:** Accepted.

**Context:** Wire v1 has module-level globals with a type, an initializer, an
alignment, a linkage, a visibility, and an optional constant flag. A global
has a static allocation origin, and its address is produced by
`addr_of @global`. The closed constant-expression set is `const`, `null`,
`addr_of @symbol`, `struct_make`, `array_make`, `enum_make`, and `bitcast` of
constant expressions. `state` and `cert` cannot appear in a constant
expression, and a global type must be a first-class non-linear type.

**Decision:** Every global has a static allocation origin. Its initializer is
a constant expression from the closed set. The type is a first-class non-linear
type; `state`, `cert`, `never`, and `multi` are rejected. A non-null pointer
constant is not allowed; a pointer initializer uses `null` or
`addr_of @symbol`. The alignment is a power-of-two byte alignment; when
absent, the natural alignment of the type is used. Linkage is one of
`private`, `internal`, `external`, `weak`, or `linkonce`. Visibility is
`default`, `hidden`, or `protected`. The optional `constant` flag makes the
global read-only after initialization. A module may use a global address only
through `addr_of @global`.

**Rationale:** A static origin gives the verifier a known lifetime and a known
initial state for a global. A constant-expression initializer can be evaluated
without running program code, which keeps module loading deterministic and
avoids hidden constructors. Restricting globals to non-linear types prevents a
linear token from escaping the function that must consume it.

**Consequences:** The verifier must check global types (V310), initializers
(V518), linkage (V209), visibility (V210), alignment (V308), and duplicate
global names (V206). The interpreter must initialize globals before entry.
The backend must place each global in the target's object format and preserve
linkage and visibility. A pass must not turn a mutable global into a constant
or remove a global that is reachable through `addr_of`. A non-null pointer
global initializer is rejected.

**Rejected Alternatives:**

1. **Allow runtime initializer functions or constructors.** Rejected because
   hidden initialization would make module loading depend on execution order
   and would complicate the freestanding contract. A constant expression is
   evaluable before entry.
2. **Allow uninitialized mutable globals.** Rejected because the initial
   value would be unspecified and a load could observe an uninitialized byte.
   The v1 contract has no implicit zero initialization and no poison.
3. **Allow non-null pointer constants in initializers.** Rejected because a
   non-null pointer constant would need an origin and a target address before
   the module is placed. `addr_of @symbol` supplies a symbol-relative address
   with a static origin.
4. **Put `state` or `cert` in a global.** Rejected because linear values must
   be consumed exactly once and cannot be stored in memory, an aggregate, or a
   global. A global would let a token escape its function.

**Related Files:** [`02-modules.md`](02-modules.md),
[`05-scalar.md`](05-scalar.md),
[`14-verifier.md`](14-verifier.md),
[`09-memory.md`](09-memory.md),
[`23-provenance.md`](../../../lyren/.x/spec/23-provenance.md),
[`36-registry.md`](36-registry.md).

**References:** MASTER-LEDGER §3.5, §9.4, §10.5; `coda/.x/spec/semantics.md`
allocation origin; `lyren/.x/spec/23-provenance.md` static origins.

## ADR-034: Resource contracts are function attributes checked by a separate checker

**Status:** Accepted.

**Context:** A function may carry a resource contract with optional unsigned
64-bit fields: `max_alloc_calls`, `max_alloc_bytes`, `max_stack_bytes`,
`max_work`, `max_ops`, `max_live_heap`, and `max_suspensions`. An absent
field means unbounded. The
resource checker verifies the declared bounds after lowering and after
register allocation. A required resource contract that is not met blocks
publication. The contract is not a type; it is a function attribute checked by
the resource checker. The verifier has V627 for a malformed resource attribute
and V815 for a static resource limit or declared budget that is exceeded.
The v1 async feature provides a suspension instruction, and a nonzero
`max_suspensions` is a real bound.

**Decision:** A resource contract is an optional function attribute, not a
type. Its fields are optional unsigned 64-bit values; an absent field is
unbounded. The resource checker verifies the declared bounds after lowering
and after register allocation. A required resource contract that is not met
blocks publication. A malformed resource attribute is rejected with V627. A
module or function that exceeds a hard limit or a declared budget is rejected
with the corresponding V8xx code. A resource contract must not be used to
justify an unsafe operation or to change the function's effect set. In Wire
v1, `max_suspensions` bounds `suspend` executions and may be nonzero. A
source suspension bound is lowered to it.

**Rationale:** Resource bounds describe quantities such as allocation count,
allocation bytes, stack bytes, work, and suspensions. They are not types of
values, and they may be checked at a stage where physical stack and frame
layout are known. Keeping them as attributes lets the type system and the
effect system stay independent of the cost checker. Requiring the check after
lowering and register allocation ensures that spill slots, frames, and
target-specific code are included.

**Consequences:** The verifier must check the resource attribute syntax (V627)
and any static resource limit (V815). The resource checker must run after
lowering and after register allocation, and its result must be part of the
publication record. A pass that changes allocation, stack, work, or suspension
must preserve or strengthen the bound and must record the cost-model inputs.
A backend must not publish a function whose required bound is unmet. A module
that omits a bound is unbounded for that field, not implicitly zero.

**Rejected Alternatives:**

1. **Make resource bounds part of the type system.** Rejected because cost is
   a quantity, not a value type, and the type system cannot express the
   physical stack and frame costs that appear after register allocation. A
   type-level bound would also complicate type equality and structural
   matching.
2. **Check resource bounds only at run time.** Rejected because a required
   bound must block publication before execution. A run-time check would not
   prevent a module from being published with an impossible guarantee.
3. **Ignore resource contracts until after publication.** Rejected because a
   declared bound is a contract with the caller. An unmet required bound must
   block publication, and the cost model must record the check.
4. **Use one global bound for every function.** Rejected because allocation
   count, allocation bytes, stack bytes, work, and suspensions are different
   quantities with different units. A single bound would lose the distinction
   and could not be compared with the checker's measurements.

**Related Files:** [`12-effects.md`](12-effects.md),
[`16-passes.md`](16-passes.md),
[`14-verifier.md`](14-verifier.md),
[`20-lowering.md`](20-lowering.md),
[`31-cost.md`](../../../lyren/.x/spec/31-cost.md),
[`36-registry.md`](36-registry.md).

**References:** MASTER-LEDGER §12.2 and §13; `lyren/.x/spec/31-cost.md`
resource contracts; `lyren/.x/spec/21-resources.md` cost accounting;
`lyren/.x/spec/37-decisions.md` D15 through D17.

## ADR-035: Ownership, borrowing, and linearity are frontend concerns; Coda enforces runtime state and permissions

**Status:** Accepted.

**Context:** Lyren checks names, types, evidence, usage, effects, and lifetime
obligations before erasure. Its usage judgments cover moves, partial
initialization, borrowing, regions, destruction, and linear obligations.
Coda receives the runtime values, explicit cleanup paths, and closures that
remain after that checking. The v1 type system has only two linear types,
`state` and `cert`, and its memory model tracks origins, permissions, and
initialization. Issue #16 records the obligation to erase only proven
irrelevant terms, compute layouts, and lower through a single adapter. Issue
#17 records the obligation to extend Coda beyond single-block i32.

**Decision:** Ownership checking, borrow checking, region inference, and
source-level linearity are frontend concerns. Coda does not implement a
source-language borrow checker or a region system. Coda enforces the runtime
obligations that remain: linear use of `state` and `cert`, memory state and
permission flow, allocation origins, initialization, bounds, alignment, and
the explicit cleanup paths emitted by the frontend. A front end must check
usage and lifetimes before lowering and must erase evidence that is
computationally irrelevant. Any source fact that Coda needs at optimization or
validation time must be represented as a Coda certificate, a declared
assumption, or an explicit runtime check. The Coda verifier does not check
source ownership, borrowing, source linearity, drop order, nominal type
identity, or the source effect row. The Lyren-to-Coda adapter has its own
validation obligations, including a differential comparison with the reference
evaluator, an independent IR build, a proof or observation record, an erasure
check, a layout and ABI check, and a source-level negative corpus. A Coda
runtime trap such as T8, T10, or T11 is a defense, not a source ownership
proof.

**Rationale:** A source-language borrow checker depends on source types,
regions, and evidence that Coda deliberately erases. Moving it into Coda would
make the shared IR source-language specific and would force other front ends
to reproduce Lyren's type system. Keeping it in the frontend lets each source
language check its own ownership rules, while Coda enforces the runtime
properties that any backend must preserve.

**Consequences:** The Lyren-to-Coda lowering must erase irrelevant evidence,
specialize known dictionaries, and lower runtime values, cleanup paths, and
closures. Coda's verifier must check state and certificate linearity (V603,
V604, V605), linear placement (V310, V629), origins (V613), permissions
(V612), initialization (V610), and bounds (V611). A pass must preserve the
cleanup path and the linear obligations; it may not drop a cleanup instruction
because a source-level borrow has ended. Tests must include a lowered program
with an explicit cleanup path and a rejected module that tries to store a
linear token. The adapter validation record must name the erased evidence,
the retained obligations, the source effect row, the Coda declaration, the
target descriptor, the memory profile, the feature set, the layout revision,
the resource contract, and the checker revision. A source obligation that Coda
cannot check remains a frontend certificate, a declared assumption, or an
explicit runtime check, and an assumption is not reported as a proof.

**Rejected Alternatives:**

1. **Move the Lyren borrow checker into Coda.** Rejected because Coda must
   serve other front ends and cannot depend on Lyren's source types, regions,
   or evidence. It would also make the shared IR source-language specific.
2. **Model regions and loans as first-class Coda types.** Rejected because
   regions and loans are erased before runtime, and representing them would
   add types and proof obligations that a backend cannot execute. Coda's
   memory model tracks origins and permissions instead.
3. **Remove linearity from Coda and rely only on frontend checking.** Rejected
   because the state token orders memory effects and carries permission; the
   verifier must check its use in the module it receives. A frontend flag
   would be an unverifiable assumption.
4. **Trust a frontend "checked" flag without rechecking the lowered body.**
   Rejected because the lowering could introduce a malformed state flow,
   an invalid origin, or an invalid permission. The Coda verifier must check
   the module it receives.

**Related Files:** [`09-memory.md`](09-memory.md),
[`11-state.md`](11-state.md),
[`14-verifier.md`](14-verifier.md),
[`15-validation.md`](15-validation.md),
[`26-lyren.md`](26-lyren.md),
[`21-resources.md`](../../../lyren/.x/spec/21-resources.md),
[`23-provenance.md`](../../../lyren/.x/spec/23-provenance.md),
[`26-destruction.md`](../../../lyren/.x/spec/26-destruction.md),
[`10-elaboration.md`](../../../lyren/.x/spec/10-elaboration.md).

**References:** MASTER-LEDGER §3.5, §5.7, §13; `lyren/.x/spec/32-toolchain.md`
"Lowering and Coda"; `lyren/.x/spec/10-elaboration.md` erasure and
relevance; issues [#16](https://github.com/ubugeeei-prod/lyren/issues/16) and
[#17](https://github.com/ubugeeei-prod/lyren/issues/17).

## ADR-036: Wire v1 uses text and binary; JSON is not a v1 encoding

**Status:** Superseded by ADR-069.

**Context:** Wire v0 is JSON. Wire v1 must carry typed SSA, block structure,
explicit memory state, target metadata, and a closed instruction set. The
master ledger says Wire v1 has a canonical text form and a canonical binary
form, and that JSON is not a Wire v1 encoding; JSON remains only the Wire v0
encoding. The v1 reader, verifier, and cache must agree on one canonical
representation for each module.

**Decision:** Wire v1 has a canonical text form and a canonical binary form.
JSON is not a Wire v1 encoding. A v1 reader must reject a JSON module as v1;
JSON input is handled only by the v0 reader. The text grammar and binary
encoding are defined in `wire-format.md`. The canonical writer emits canonical
text, and the binary encoder emits the canonical binary encoding. A reader
accepts the canonical form and rejects malformed, truncated, or non-canonical
encodings according to the V1xx rules.

**Rationale:** JSON is verbose, lacks a native representation for typed SSA
and binary data, and makes canonicalization depend on object key order and
number formatting. A canonical binary form is compact and deterministic for
caching, and a canonical text form is readable and reviewable. Keeping JSON
for v0 only avoids a second, ambiguous v1 syntax.

**Consequences:** The v1 reader must identify the format and must not fall
back to JSON. The v1 writer must emit canonical text or canonical binary
according to the requested form. A module that is not in canonical form is
rejected or normalized according to the wire-format contract, and the choice
must be explicit. Cache keys and artifact content must use the canonical
encoding. v0 JSON handling remains in the v0 reader and is not shared as a v1
parser.

**Rejected Alternatives:**

1. **Use JSON as the v1 encoding and extend the v0 schema.** Rejected because
   JSON cannot represent binary sections and typed SSA without an object
   convention, and canonicalization would depend on key order and number
   formatting. The v1 contract needs a canonical text and binary form.
2. **Use binary only and make text a debug dump.** Rejected because a
   canonical text form is needed for review, tests, and human-readable
   diagnostics. A debug dump would not be a normative encoding.
3. **Allow several equivalent encodings for the same module.** Rejected
   because cache hits must be byte-identical to a cold build and artifact
   identity must be content-addressed. Multiple encodings would make the same
   module have different bytes.
4. **Keep JSON for v1 and add a separate binary format later.** Rejected
   because the first v1 contract must define both forms; adding a second form
   later would create a compatibility gap and a second reader.

**Related Files:** [`17-wire.md`](17-wire.md),
[`28-wire-v0.md`](28-wire-v0.md),
[`README.md`](../../README.md),
[`25-versioning.md`](25-versioning.md),
[`36-registry.md`](36-registry.md).

**References:** MASTER-LEDGER §1 and §2; `coda/README.md` "Wire format v0";
`lyren/.x/spec/34-artifacts.md` container and canonical identity.

## ADR-037: The binary encoding is canonical and deterministic; the writer emits canonical text

**Status:** Accepted.

**Context:** Wire v1 must support caching, artifact identity, and exact-byte
tests. The master ledger fixes a canonical binary form and a canonical text
form. The wire format has sections in a fixed order, a closed set of sections,
and V1xx codes for malformed headers, wrong section order, duplicate or
missing sections, truncated input, trailing bytes, and invalid encodings. The
session and cache contracts require that a cache hit produce byte-identical
output to a cold build.

**Decision:** The binary encoding is canonical and deterministic. A writer
emits the canonical binary form, and a reader rejects a non-canonical or
malformed encoding according to the V1xx rules. The canonical text form has a
fixed lexical and grammatical form, and the writer emits canonical text. A
module's canonical bytes are its identity for caching and artifacts. The
reader must check section order, required sections, lengths, UTF-8, integer
and float encodings, flags, and trailing bytes before semantic verification.

**Rationale:** Canonical bytes make content-addressed caching, artifact
identity, and exact-byte regression tests possible. If two encodings of the
same module were accepted, a cache key could miss or two artifacts could
represent the same module. A canonical text form gives the same determinism to
review and tests without a second semantic interpretation.

**Consequences:** The reader must enforce V100-V119 before semantic checks.
The writer must sort or order sections and fields exactly as `wire-format.md`
requires and must not emit optional whitespace or alternate numeric forms in
canonical text. A cache key must use the canonical bytes. A test that
re-encodes a module must produce byte-identical output. A module with trailing
bytes, duplicate sections, or a non-canonical integer is rejected.

**Rejected Alternatives:**

1. **Accept any well-formed encoding and normalize internally.** Rejected
   because cache keys and artifact digests would depend on the input spelling,
   and two equivalent modules would have different identities. Canonical input
   makes identity stable.
2. **Let the writer choose a pretty or compact text form.** Rejected because
   the canonical text form must be reproducible. A choice of whitespace would
   make exact-byte tests and reviews depend on the writer revision.
3. **Use a JSON canonicalization with sorted keys.** Rejected because JSON
   still cannot carry typed SSA and binary sections without an object
   convention. The v1 formats are defined directly, not as a JSON profile.
4. **Accept non-canonical input and repair it silently.** Rejected because a
   reader that silently repairs input hides malformed encodings and makes the
   error behavior depend on the repair. The reader must reject or explicitly
   normalize under a documented rule.

**Related Files:** [`17-wire.md`](17-wire.md),
[`24-sessions.md`](24-sessions.md),
[`25-versioning.md`](25-versioning.md),
[`14-verifier.md`](14-verifier.md),
[`36-registry.md`](36-registry.md).

**References:** MASTER-LEDGER §1, §2, §10.1, §14; `coda/README.md` exact
`poly.wasm` checks; `lyren/.x/spec/34-artifacts.md` content identity and
cache keys.

## ADR-038: Versioning uses major, minor, and required feature flags; no silent acceptance

**Status:** Accepted.

**Context:** Wire v0 is a single JSON format. Wire v1 has a major version of
1 and a minor version of 0. A reader accepts major 1 and minor 0 only; a newer
minor is rejected with V102 unless a future specification defines a
compatibility mode. The module declares a feature set from the closed 30-flag
feature list of ADR-064. A feature is required when the module
uses any type, instruction, or attribute that belongs to it. A reader must
understand every declared feature; an unknown feature is rejected with V116
or V102. There is no silent downgrade or silent acceptance of an unknown
required feature. Issue #76 asks for artifact compatibility and version
negotiation contracts.

**Decision:** Versioning uses a major version, a minor version, and required
feature flags. Wire v1 defines major 1 and minor 0. A reader accepts major 1
and minor 0 only, and rejects a newer minor with V102 unless a future
specification explicitly defines a compatibility mode. A module declares a
feature set from the closed 30-flag list. A feature is required when the module uses
any type, instruction, or attribute that belongs to it. A reader must
understand every declared feature; an unknown feature is rejected with V116
or V102. There is no silent downgrade, no silent acceptance of an unknown
required feature, and no inference of a feature from a module's content.

**Rationale:** A version number alone cannot describe optional capabilities
that a reader may or may not implement. Required feature flags let a reader
reject an unsupported module before decoding its semantics. The rule that a
reader must understand every declared feature prevents a module from claiming
a feature whose meaning the reader would ignore. A closed feature set makes
the set of legal modules finite and testable.

**Consequences:** The reader must check the major and minor versions
(V101, V102), the feature list (V116), and the module's use of each feature.
The writer must declare every required feature and must not declare a feature
that the module does not use if the contract forbids it. The cache key must
include the wire version and the feature set. The artifact container must
keep its own version negotiation separate from the Wire version, as required
by issue #76. A newer minor must not be accepted by a v1.0 reader.

**Rejected Alternatives:**

1. **Accept any newer minor version and ignore unknown features.** Rejected
   because a reader could silently misinterpret a construct it does not
   understand. The contract requires rejection of an unknown required feature.
2. **Infer features from the instructions and types in the module.** Rejected
   because inference would not distinguish an optional feature that a reader
   must implement from a construct it can ignore, and it would make a module's
   contract depend on reader analysis. The module declares its features.
3. **Use only a single version number with no feature flags.** Rejected
   because optional capabilities such as atomics, certificates, and function
   pointers need independent negotiation. A single number would force every
   reader to implement every feature at once.
4. **Allow a v1 reader to downgrade an unsupported module to v0.**
   Rejected because v0 and v1 have different semantics, readers, and error
   namespaces. Downgrading would silently change the program.

**Related Files:** [`25-versioning.md`](25-versioning.md),
[`17-wire.md`](17-wire.md),
[`14-verifier.md`](14-verifier.md),
[`24-sessions.md`](24-sessions.md),
[`36-registry.md`](36-registry.md).

**References:** MASTER-LEDGER §1 and §15; `lyren/.x/spec/34-artifacts.md`
version negotiation; issue
[#76](https://github.com/ubugeeei-prod/lyren/issues/76).

## ADR-039: Error namespaces are P (v0), V (v1 verifier), and T (runtime traps)

**Status:** Accepted.

**Context:** The existing Wire v0 verifier reports P1-P9 with a byte offset and
LF, and a rejection writes the diagnostic and traps. Wire v1 has a V-code
namespace covering module, header, encoding, names, types, CFG, instructions,
memory, target, and limits. Runtime failures have T0-T38 trap codes. A
verifier rejection precedes execution and has no execution trace, while a trap
is an execution event with a code. The two namespaces must not be confused.

**Decision:** Error namespaces are separate: P1-P9 for Wire v0, the V1xx-V8xx
namespace for the Wire v1 verifier, and T0-T38 for runtime traps. A code not
listed in the relevant namespace is reserved and must not be emitted. A v0
reader emits only P codes; a v1 verifier emits only V codes; a runtime emits
only T codes. A verifier rejection has no execution trace and is reported
before execution. A trap is an execution event that terminates with the same
code on every target. A diagnostic message may include a byte offset or
source location, but the code and the rejection-versus-trap distinction are
the semantic oracle.

**Rationale:** Separate namespaces make it impossible to confuse a malformed
module with a runtime failure. The existing v0 diagnostics must remain
unchanged for existing tests and sessions. A closed V namespace lets a test
assert the exact reason without parsing free-form text. A closed T namespace
lets a backend report the same failure as the interpreter.

**Consequences:** The v0 verifier must keep P1-P9 and its offset format. The
v1 verifier must emit only listed V codes and must reject an unknown code in
a diagnostic. The interpreter and backends must emit only T codes for runtime
traps and must not report a verifier rejection as a trap. Tests must check
the code and the distinction between rejection, trap, divergence, and timeout.
Diagnostic wording may change, but the code must not.

**Rejected Alternatives:**

1. **Use one error namespace for verifier and runtime failures.** Rejected
   because a verifier rejection has no trace and a trap has an execution
   event. A single namespace would make it impossible to tell whether a
   failure occurred before or during execution.
2. **Reuse the P codes for Wire v1.** Rejected because the v0 P codes
   describe a JSON schema, names, arity, and indices that do not cover v1
   types, CFG, memory, target descriptors, or limits. Reusing them would
   conflate two formats and break v0 diagnostics.
3. **Use trap codes as verifier codes for operations that can trap.** Rejected
   because a module that passes verification is not trapping; the trap code
   describes a possible runtime event. The verifier has separate codes for
   invalid trap codes and invalid instructions.
4. **Use free-form diagnostic strings without codes.** Rejected because the
   repository treats diagnostic wording as unfrozen and the code as the
   semantic oracle. Tests must not depend on text.

**Related Files:** [`14-verifier.md`](14-verifier.md),
[`13-execution.md`](13-execution.md),
[`README.md`](../../README.md),
[`semantics.md`](semantics.md),
[`36-registry.md`](36-registry.md).

**References:** MASTER-LEDGER §7 and §10; `coda/README.md` P1-P9 table and
offset rule; `coda/.x/spec/semantics.md` rejection and trap distinction;
`lyren/.x/spec/32-toolchain.md` diagnostic wording policy.

## ADR-040: Limits are normative and deterministic

**Status:** Accepted.

**Context:** Wire v1 has hard limits for module size, type count, function
count, global count, sync declaration count, import and export count, blocks
per function, instructions per function and module, block parameters, function
parameters and results, struct fields, enum variants, type nesting depth,
identifier bytes, string and constant data bytes, address spaces, target
features, sections per container, and array length. The v0 format has its own
limits. A module that exceeds a hard limit is rejected with the corresponding
V8xx code. An implementation may impose a lower limit for a local resource,
but it must reject with a V8xx code and must not silently truncate or
reinterpret the input. The artifact container has its own section and file
limits.

**Decision:** The hard limits in MASTER-LEDGER §12.1 are normative and
deterministic. A module that exceeds a hard limit is rejected with the
corresponding V8xx code. An implementation may impose a lower limit for a
local resource, but it must reject with a V8xx code and must not silently
truncate or reinterpret the input. Limits are part of the module contract and
must be checked before allocation, decoding, or optimization where the
corresponding arithmetic could overflow. The artifact container's limits are
separate and are checked by the container reader.

**Rationale:** A limit that is not normative lets one implementation accept a
module that another rejects, which breaks reproducible builds and
cross-target tests. A deterministic limit also lets a verifier check
resource-exhaustion conditions before allocating memory for an untrusted
module. Allowing a lower local limit with an explicit rejection preserves the
ability to run on a small host without silently changing the module's
meaning.

**Consequences:** The verifier must check each hard limit and emit the
matching V8xx code. The reader must check lengths and counts before decoding
and must not trust a declared length that exceeds a limit. The writer must
not emit a module above a hard limit. The cache and artifact layer must check
its own limits before slicing or decoding. Tests must include boundary cases
at each limit and one case just above it.

**Rejected Alternatives:**

1. **Leave limits to each implementation.** Rejected because a module could
   be accepted on one host and rejected on another, and a cache or artifact
   could have a different effective contract. The limits are part of the
   normative format.
2. **Silently truncate or clamp an oversized value.** Rejected because
   truncation changes the module's meaning and can turn a rejected input into
   a valid but different program. The contract requires rejection.
3. **Use one global size limit for all resources.** Rejected because a large
   number of small functions, a deep type, and a large string exhaust
   different resources. Separate limits make the rejection reason precise.
4. **Allow an implementation to accept a module above a limit when it has
   enough memory.** Rejected because acceptance would depend on the host and
   would break the deterministic contract. A local implementation may lower a
   limit, but it must reject rather than accept above the normative limit.

**Related Files:** [`14-verifier.md`](14-verifier.md),
[`17-wire.md`](17-wire.md),
[`13-execution.md`](13-execution.md),
[`25-versioning.md`](25-versioning.md),
[`36-registry.md`](36-registry.md).

**References:** MASTER-LEDGER §12.1; `coda/README.md` v0 limits;
`lyren/.x/spec/34-artifacts.md` container limits.

## ADR-041: Passes have explicit pre/postconditions and simulation relations

**Status:** Accepted.

**Context:** The v1 pass pipeline contains transforms that can change control
flow, memory operations, calls, and code layout. The existing Coda semantics
requires each transform pass to have a contract with input IR version and
target descriptor, preconditions as verifier predicates, postconditions as
verifier predicates, preserved observable properties, cost-model inputs and a
deterministic budget, a proof record for every rewrite, an independent
validation obligation, and an optional or mandatory failure policy. The Lyren
kernel chapter requires each lowering pass to be proved or checked by a
translation certificate covering trace, failure, resource bound, and ABI.

**Decision:** Every transform pass has an explicit contract. The contract
names the input IR version and target descriptor; states preconditions and
postconditions as verifier predicates; states the preserved observable
properties; names cost-model inputs and a deterministic budget; requires a
proof record for every rewrite; states an independent validation obligation;
and states whether a failed validation is optional or mandatory. A pass must
not rely on optimizer assertions or on passing samples as a proof. A rejected
optional rewrite retains the last checked body. A required failed validation
blocks publication. The simulation relation relates the input and output
bodies and includes entry ABI, returns, externally observable memory, traps,
calls, volatile and device events, and divergence.

**Rationale:** A pass without an explicit contract cannot be validated
independently. The contract makes the pass's assumptions and guarantees
inspectable, and the simulation relation gives the validator a precise
obligation. This follows the repository's existing pass obligations and the
Lyren requirement that lowering be related by a simulation with a finite
internal step and a well-founded stutter measure.

**Consequences:** The pass pipeline must check the contract of every pass.
The verifier must be able to evaluate the preconditions and postconditions
on the input and output bodies. The proof record must name the input and
output, rule, side conditions, simulation relation, and checker revision.
The validator must recompute obligations from both bodies. A pass must not
publish a required failure. The pipeline must record the cost-model inputs
and the budget it used.

**Rejected Alternatives:**

1. **Give each pass an implicit contract in its implementation.** Rejected
   because the validator and a reviewer could not inspect the assumptions or
   check the preserved properties. An explicit contract is required for
   translation validation.
2. **Treat a passing test suite as proof of a pass.** Rejected because
   passing samples do not establish a universal simulation relation. The
   repository explicitly forbids counting passing samples as a proof.
3. **Trust optimizer assertions and skip the independent validator.**
   Rejected because the optimizer is the component being checked. An
   independent validator must recompute obligations from the input and output
   bodies.
4. **Use a single simulation relation for all passes without per-pass
   conditions.** Rejected because different passes preserve different
   properties and have different preconditions. A single relation would be
   too weak to check the pass-specific obligations.

**Related Files:** [`16-passes.md`](16-passes.md),
[`15-validation.md`](15-validation.md),
[`semantics.md`](semantics.md),
[`12-kernel.md`](../../../lyren/.x/spec/12-kernel.md),
[`41-semantics.md`](../../../lyren/.x/spec/41-semantics.md),
[`36-registry.md`](36-registry.md).

**References:** MASTER-LEDGER §13; `coda/.x/spec/semantics.md` pass
obligations; `lyren/.x/spec/12-kernel.md` translation certificates;
`lyren/.x/spec/41-semantics.md` lowering simulation.
