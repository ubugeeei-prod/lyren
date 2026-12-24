# Coda Wire v1 Architecture Decision Records · 6

[← 35-decisions-05](35-decisions-05.md) · [Contents](README.md) · [35-decisions-07 →](35-decisions-07.md)

[Extension proposal](contracts.md#extension-proposal) · “Wire v1” here denotes the proposed format · Part 6 of 9

## ADR-042: Translation validation uses proof records and independent checkers

**Status:** Accepted.

**Context:** The existing Coda semantics requires that every replacement be
validated against the module revision, input facts, target features, and
memory profile; that the structure be rechecked after rewriting; and that a
proof record name the input and output, rule, side conditions, simulation
relation, and checker revision. Obligations must be recomputed from both
bodies. Optimizer assertions must not be trusted, and passing samples must not
be counted as a proof. Evidence must be kept outside emitted programs. The
Lyren kernel chapter requires a translation certificate that covers trace,
failure, resource bound, and ABI. The Lyren execution chapter requires an
independent evidence checker and says that a fixed point checks reproducibility
but not correctness.

**Decision:** Translation validation uses a proof record and an independent
checker. The record names the input and output bodies, the rewrite rule, the
side conditions, the simulation relation, and the checker revision. The
checker recomputes the obligations from both bodies and does not trust the
pass's assertion. Validation uses the module revision, input facts, target
descriptor, target features, and memory profile. After a rewrite, the checker
rechecks the module structure. Evidence and proof records live outside the
emitted program, in artifact sections or build sidecars. An optional rejected
rewrite retains the last checked body; a required failed validation blocks
publication. A proof record for one module revision is invalidated when the
revision or its checked inputs change.

**Rationale:** A pass that validates itself can approve its own bug. An
independent checker that recomputes from both bodies gives a second path to
the same obligation. Keeping evidence outside the emitted program prevents
proof data from changing runtime layout or ABI, and it lets a consumer choose
whether to recheck. Rechecking structure after a rewrite catches malformed
output before it can be published.

**Consequences:** The validator must be independent of the pass
implementation and must have a named revision. The pipeline must retain the
last checked body for an optional rewrite and must stop publication for a
required failure. A cache key must include the checker revision and the
relevant input facts, so a changed proof or checker invalidates the result.
Tests must include a pass that produces a deliberately invalid rewrite and
must confirm that the validator rejects it. Evidence must not be placed in an
executable image.

**Rejected Alternatives:**

1. **Trust optimizer assertions and skip the independent checker.** Rejected
   because the optimizer is the component under validation. A bug in the pass
   would also approve its own output.
2. **Use a passing test suite as the proof.** Rejected because tests cover
   selected inputs and do not establish a universal simulation relation. The
   repository explicitly forbids counting passing samples as proof.
3. **Rely on the Wasm validator as the translation validator.** Rejected
   because Wasm validation checks the target's type and stack rules, not the
   source's memory token, trap order, effect, or origin semantics. A valid
   Wasm module can still fail to preserve the Coda source contract.
4. **Place the proof record inside the emitted module.** Rejected because
   evidence is not executable semantics and would change the program's layout
   and artifact identity. Evidence belongs in an artifact section or sidecar.
5. **Validate only the final backend output.** Rejected because a failure in
   an early pass would be harder to attribute and could already have changed
   the source contract. Each transform pass has its own validation obligation.

**Related Files:** [`15-validation.md`](15-validation.md),
[`16-passes.md`](16-passes.md),
[`semantics.md`](semantics.md),
[`12-kernel.md`](../../../lyren/.x/spec/12-kernel.md),
[`30-execution.md`](../../../lyren/.x/spec/30-execution.md),
[`36-registry.md`](36-registry.md).

**References:** MASTER-LEDGER §13; `coda/.x/spec/semantics.md` pass
obligations; `lyren/.x/spec/12-kernel.md` translation certificates;
`lyren/.x/spec/30-execution.md` independent evidence.

## ADR-043: The cost model and optimization budgets are deterministic

**Status:** Accepted.

**Context:** Optimization choices must be reproducible. The Lyren layout
chapter requires optimization candidates to be compared with a deterministic
target cost: speed is compared by critical path and throughput, then deployed
bytes; size is compared by final deployed byte savings including helpers and
padding, then estimated cycles; ties use stable candidate identity. Elapsed
compilation time is not used to select a layout. The toolchain contract
requires development builds to favor function-local compilation and
reachability, release builds to use summary indexes and selected imports with
deterministic work and growth budgets, and size builds to prioritize
reachability and savings. Full LTO must be explicitly requested. A time limit
may abort but must not silently choose a different optimization. The artifact
contract requires a logical work and growth budget and a stable symbol order.

**Decision:** The cost model and optimization budgets are deterministic. Cost
comparisons use declared target cost inputs, not wall-clock measurements.
Candidates are compared by the priority fixed for the selected optimization
profile, and ties are broken by a stable candidate identity. Optimization
budgets are logical work and growth budgets, not elapsed time. A time limit
may abort a computation, but an aborted computation must not silently select a
different optimization result. The v1 pass set remains the closed set of
eleven passes. LTO is a build and link layer: it selects summaries and bodies
and a subset of the closed pass set under a deterministic budget, and it does
not add an IR transform pass. The build and link profiles are `dev`,
`release`, `size`, and `full`. `dev` uses function-local compilation and
reachability; `release` uses a summary index and selected bodies; `size`
prioritizes reachability and byte savings; `full` uses every reachable body
and is an explicit request. Summary reads are recorded separately from
imported body dependencies. A summary record contains the function signature,
effect set, resource contract, target feature set, exported roots, body
digest, summary digest, and cost-model inputs. A cache key includes the
cost-model inputs, the selected profile, the summary identity, and the
summary-read and body-dependency records. A build that cannot complete a
budget must report the failure rather than publish a different result.

**Rationale:** A cost model based on elapsed time or worker scheduling makes
the same input produce different code on different machines. A deterministic
budget lets a cold build, a warm build, and a post-eviction build produce the
same result. Recording summary reads separately from body dependencies lets a
consumer see whether an optimization needed a full body or only a signature.
Treating LTO as a build and link layer keeps the closed pass set and its proof
records stable while still allowing summary-based selection across units.

**Consequences:** The pass pipeline must record the cost-model inputs, the
selected profile, the budget, and the summary identity for each decision. The
cache must include those inputs. A pass must not use wall-clock time to choose
among candidates. A time limit may abort and report, but it must not publish a
different optimization. The build layer must expose the summary-read and
body-dependency records. The reachability roots are the entry, all exports,
address-taken functions, function pointers, Wasm table entries, external
linkage symbols, and external registration roots; an address-observable
function is not merged with another function on byte equality. Tests must
compare cold, warm, and post-eviction builds and must confirm that the output
is byte-identical.

**Rejected Alternatives:**

1. **Use wall-clock or elapsed compile time to choose a layout or an
   optimization.** Rejected because the same input could produce different
   output on a slower or busier host, and a time limit would silently change
   the result. The repository requires a deterministic cost model.
2. **Use profile-guided or nondeterministic measurements as the selection
   rule.** Rejected because a profile is a workload-dependent input, not a
   property of the module. A measurement may be reported, but it cannot
   replace a deterministic cost comparison.
3. **Use a single unbounded optimizer pass with no budget.** Rejected because
   an unbounded search can run for an unpredictable time and can make the
   result depend on resource availability. A logical budget bounds the work
   without changing the selection rule.
4. **Abort a time-limited pass and silently keep a different optimization.**
   Rejected because the published code would depend on the timeout. A timeout
   may abort, and the build must report the abort or keep the last checked
   body.

**Related Files:** [`16-passes.md`](16-passes.md),
[`20-lowering.md`](20-lowering.md),
[`24-sessions.md`](24-sessions.md),
[`26-lyren.md`](26-lyren.md),
[`24-layout.md`](../../../lyren/.x/spec/24-layout.md),
[`31-cost.md`](../../../lyren/.x/spec/31-cost.md),
[`34-artifacts.md`](../../../lyren/.x/spec/34-artifacts.md).

**References:** MASTER-LEDGER §13; `lyren/.x/spec/24-layout.md` cost and
candidate rules; `lyren/.x/spec/31-cost.md` cost queries;
`lyren/.x/spec/32-toolchain.md` optimization budgets;
`lyren/.x/spec/34-artifacts.md` logical work budget.

## ADR-044: The v1 pass pipeline is a closed set

**Status:** Accepted.

**Context:** The v1 pass set is closed and ordered: `verify`,
`fold-constants`, `simplify-arithmetic`, `dce`, `load-elimination`,
`block-fusion`, `inline`, `reachability`, `instruction-selection`,
`register-allocation`, and `layout-optimization`. Each transform pass has
the contract in ADR-041. A module may be processed by a subset selected by the
optimization profile, but the set of available passes and their identities are
fixed. Unknown required semantics must be rejected before optimization.

**Decision:** The v1 pass pipeline is the closed set of eleven passes listed
in MASTER-LEDGER §13. The pipeline begins with `verify`. Each transform pass
has the explicit contract from ADR-041. A profile may select a subset of the
transform passes, but it may not add a pass outside the closed set or change a
pass's semantics. A module that requires a pass or an optimization that the
implementation does not support is rejected or left unoptimized according to
the pass's failure policy, not silently accepted as if the pass ran. A pass
identity is stable and is part of the proof record. LTO is a build and link
layer, not a new pass: it selects summaries and bodies and a subset of the
closed set under a deterministic budget. The build and link profiles are
`dev`, `release`, `size`, and `full`; full LTO is an explicit request. A
summary read is recorded separately from a body dependency. A summary is not
trusted after its checker revision or its inputs change.

**Rationale:** A closed pass set makes the pipeline reproducible and lets a
proof record name a pass that a validator can recognize. It also keeps the
trusted checking surface finite. An extensible pass registry would allow an
unknown pass to change semantics without a corresponding validator, which
conflicts with the requirement to reject unknown required semantics before
optimization.

**Consequences:** The pipeline must run `verify` before any transform and must
record the pass identity in each proof record. A profile may skip a transform
only if the skip preserves the contract and the result is still validated. The
cache key must include the pass set and the profile. A pass that is not in the
closed set must be rejected as unknown. Tests must include a module that
requires an unknown pass or an unsupported optimization and must confirm that
it is rejected or reported, not silently accepted. The build and link layer
must record the selected profile, the budget, the summary identity, and the
summary-read and body-dependency distinction. The profile table is in
`27-roadmap.md` section 7.11.

**Rejected Alternatives:**

1. **Allow a plugin or dialect pass registry.** Rejected because a plugin
   could introduce semantics that the verifier and translation validator do
   not understand. The v1 feature set must reject unknown required semantics before
   optimization.
2. **Use one large optimization pass with no named sub-passes.** Rejected
   because the proof record and the failure policy need a specific pass
   identity. A single pass would make it impossible to attribute a rewrite or
   to keep the last checked body for one optional transform.
3. **Make the pass set open but require every pass to register a
   validator.** Rejected because the registration mechanism itself would be a
   new extension point with its own trust and versioning rules. The v1 feature set
   fixes the pass set.
4. **Skip the initial verify pass when the module was produced by a trusted
   tool.** Rejected because the verifier must check the module it receives,
   and the translation validator must not trust a producer's assertion. The
   `verify` pass is the entry gate.

**Related Files:** [`16-passes.md`](16-passes.md),
[`20-lowering.md`](20-lowering.md),
[`24-sessions.md`](24-sessions.md),
[`26-lyren.md`](26-lyren.md),
[`27-roadmap.md`](27-roadmap.md),
[`14-verifier.md`](14-verifier.md),
[`semantics.md`](semantics.md),
[`36-registry.md`](36-registry.md).

**References:** MASTER-LEDGER §13 and §15; `coda/.x/spec/semantics.md` pass
obligations; `lyren/.x/spec/32-toolchain.md` optimization budgets.

## ADR-045: Sessions and caching are architecture-level and content-addressed

**Status:** Accepted.

**Context:** The existing Wire v0 session provides start, reset, replace,
rebuild, emit, size, current, snapshot, save, and matches operations. It owns
a published module, counters, a fragment cache, and a rollback snapshot. A
failed update preserves the published module, counters, cache, and model. The
call target index is part of the cache key because dead-function removal can
renumber a call. A cache hit must produce byte-identical output to a cold
build. Eviction is deterministic, and active inputs, user outputs, lockfiles,
and bootstrap seeds are never evicted. The v1 contract adds target descriptor,
memory profile, features, query kind and schema, function identity and
signature, body identity, resolved call indices, options, and ordered input
observations to the key. Issue #76 asks for artifact compatibility and cache
eviction contracts.

**Decision:** Sessions and caching are architecture-level and
content-addressed. A session owns a published module, a fragment cache,
counters, and a rollback snapshot. A failed update preserves the published
module, counters, cache, and model. A cache key includes at least the 20
fields of `sessions-and-caching.md` section 8: wire version; target descriptor
and component identity; memory profile; features; query kind and schema;
compiler semantics; logical origin and package nominal identity/version;
module declaration identity; function identity and signature with effect rows,
allowances, and the resource contract; body identity; resolved call indices;
options including LTO profile and full-LTO flag; ordered input observations;
layout identity; proof or evidence identity; source edition; container and
section codec versions for kinds 1 through 14; internal ABI version and
record digest, ABI extension flags and `CABX` records; summary
identity with summary-read/body-import distinction; SCC identity and group
digest; and retention class. The GC, unwind, dynamic, debug, component, and
board metadata identities participate in the key. A call target index is part of the key. A cache
hit must produce byte-identical output to a cold build. Eviction
uses a deterministic rule; active inputs, user outputs, lockfiles, and
bootstrap seeds are never evicted. A cancelled or failed calculation cannot
overwrite a newer snapshot.

**Rationale:** A session is the unit of incremental compilation, and a cache
key is the unit of reuse. If a key misses a semantic input such as a target
descriptor, memory profile, feature, or resolved call index, a warm build can
differ from a cold build. The existing v0 session already demonstrates the
rollback and call-index rules; the v1 contract generalizes them to the new
module metadata.

**Consequences:** The session must validate every input before publication and
must keep the previous published state on failure. The cache must record
ordered observations and include them in the key. The cache must produce the
same bytes on a hit and on a cold build. Eviction must respect the protected
classes and must not delete a leased or pinned object. The artifact container
must keep its own identity and version negotiation separate from the Wire
version. Tests must cover rollback, renumbering, eviction, warm and cold
equality, and concurrent readers.

**Rejected Alternatives:**

1. **Use an ad hoc process-local cache keyed by a source path or a wall-clock
   stamp.** Rejected because a path is not a semantic identity and a timestamp
   is not stable across machines. The cache key must name the semantic inputs
   and the ordered observations.
2. **Evict active inputs, user outputs, lockfiles, or bootstrap seeds when
   disk pressure is high.** Rejected because eviction must not delete
   unreconstructible or user-owned data. The repository's artifact contract
   protects those classes.
3. **Publish a partially updated module when one function fails.**
   Rejected because a partial module would be a new published state that no
   caller validated. A failed update must preserve the previous state.
4. **Ignore resolved call indices in the cache key.** Rejected because
   dead-function removal can renumber a live call; the existing v0 session
   already includes the final call index for this reason.
5. **Treat a warm build as allowed to differ from a cold build.** Rejected
   because cache reuse must be observationally transparent. A difference would
   make the cache a source of nondeterminism.

**Related Files:** [`24-sessions.md`](24-sessions.md),
[`25-versioning.md`](25-versioning.md),
[`session.md`](../../native/session.md),
[`README.md`](../../README.md),
[`32-toolchain.md`](../../../lyren/.x/spec/32-toolchain.md),
[`34-artifacts.md`](../../../lyren/.x/spec/34-artifacts.md),
[`33-build.md`](../../../lyren/.x/spec/33-build.md).

**References:** MASTER-LEDGER §14; `coda/README.md` "Incremental sessions";
`coda/native/session.md` cache key and rollback;
`lyren/.x/spec/32-toolchain.md` incremental builds; issue
[#76](https://github.com/ubugeeei-prod/lyren/issues/76).

## ADR-046: Coda artifacts use LYRA 1.0 container sections; Wire v1 keeps its own reader

**Status:** Accepted.

**Context:** The LYRA 1.0 container is a development exchange artifact with a
48-byte header, a section table, and section kinds: 1 checked interface, 2
transparent definitions, 3 evidence, 4 IR, 5 code, 6 source map, 7
dependency observations, 8 GC metadata, 9 unwind metadata, 10 debug metadata,
11 component metadata, 12 board metadata, 13 dynamic metadata, and 14 ABI
extension records. The container does not replace the existing seed image, solver
command, IR wire format, or executable format readers. The master ledger maps
Coda artifacts to kind 4 for a Wire v1 binary module, kind 5 for a target
object or Wasm module, kind 6 for a source map, and kind 7 for dependency
observations. The container has its own version, digest, and limits. The
Lyren artifact contract says an untrusted hash does not certify a type, proof,
or executable, and remote native cache trust is not the default.

**Decision:** Coda artifacts use the LYRA 1.0 container. Kind 1 carries the
checked interface, kind 2 carries transparent definitions, kind 3 carries
evidence, kind 4 carries a Wire v1 binary module, kind 5 carries a target
object, Wasm module, or raw flash image, kind 6 carries a source map, kind 7
carries dependency observations, kinds 8 through 13 carry GC, unwind, debug,
component, board, and dynamic metadata, and kind 14 carries the ABI extension
records. The container does
not replace the Wire v1 reader: a consumer that needs the module reads the
kind 4 payload with the Wire v1 reader and verifies it before use. The
container's header, section table, digest, and version negotiation are checked
by the container reader; the Wire version and feature flags are checked by the
Wire reader. An artifact with an unknown required section or a bad digest is
rejected before decoding. Proof and evidence data stay in the artifact
container or a sidecar, not in the executable image.

**Rationale:** A container gives one indexed envelope for modules, code,
source maps, and dependency observations without forcing one binary format to
absorb all of them. Keeping the Wire reader separate preserves the Wire
version contract and lets a consumer verify the module independently of the
container. The mapping also keeps proof data out of executable sections.

**Consequences:** The container reader must check the header, section count,
section order, lengths, digests, and limits before decoding a payload. The
Wire reader must check the Wire version, features, and semantics after the
container extracts kind 4. A cache key must distinguish the container
identity from the Wire identity. An artifact must not put proof terms or
debug-only data into the executable sections. Tests must include an unknown
required section, a truncated section, a bad digest, and a valid artifact that
round-trips the Wire module.

**Rejected Alternatives:**

1. **Embed the Wire module only inside the container and remove the Wire
   reader.** Rejected because the container does not define Wire semantics,
   and a consumer would still need the Wire reader to verify the kind 4
   payload. The container is an envelope, not a replacement format.
2. **Replace the container with the Wire format and put code, source maps,
   and dependency observations in Wire sections.** Rejected because those
   data are not core executable semantics. Putting them in Wire would change
   the module format and would violate the separation between IR and artifact
   metadata.
3. **Trust the container digest as a certificate for the type, proof, or
   executable.** Rejected because a digest identifies bytes and cannot
   authenticate its own producer. A consumer must verify the payload or trust
   a local producer.
4. **Put debug and source maps in the core Wire v1 format.** Rejected because
   debug information is not part of the executable semantics and would change
   the module identity. Kind 6 carries it in the artifact.

**Related Files:** [`25-versioning.md`](25-versioning.md),
[`24-sessions.md`](24-sessions.md),
[`17-wire.md`](17-wire.md),
[`34-artifacts.md`](../../../lyren/.x/spec/34-artifacts.md),
[`32-toolchain.md`](../../../lyren/.x/spec/32-toolchain.md),
[`36-registry.md`](36-registry.md).

**References:** MASTER-LEDGER §14; `lyren/.x/spec/34-artifacts.md` container
1.0 and kinds; `lyren/.x/spec/32-toolchain.md` artifact reader and proof-only
data; issue [#76](https://github.com/ubugeeei-prod/lyren/issues/76).

## ADR-047: ELF64 is the first native object format; x86_64 and aarch64; static linking in v1

**Status:** Superseded by ADR-064.

**Context:** The Lyren toolchain contract says to write ELF64 directly first;
relocatable ELF, Mach-O, and PE/COFF are follow-on targets. The v1 target set
includes `x86_64-unknown-linux-gnu`, `aarch64-unknown-linux-gnu`,
`x86_64-unknown-none`, and `aarch64-unknown-none`, all with ELF64 and
little-endian encoding. The target descriptor has `object_format`, `reloc_model`,
and `code_model` fields; v1 supports `static` relocation and `small` code
model. The native profile 1 uses Linux x86-64, little-endian, System V AMD64
LP64. Issue #75 asks for external ABI, target layout, and Wasm component
boundaries.

**Decision:** ELF64 is the first native object format in Wire v1. The v1
supported native triples are x86_64 and aarch64 for Linux GNU and bare-metal
`none`, all with ELF64 object format and little-endian encoding. The v1
relocation model is `static`, and the v1 code model is `small`. Mach-O and
PE/COFF are future target profiles. A v1 native backend writes ELF64 directly
and does not require a system linker, libc, CRT, or a host compiler. A target
descriptor for a supported native triple must declare the matching object
format, endianness, pointer width, and calling conventions. A module that
requests an unsupported object format or relocation model is rejected.

**Rationale:** The repository already produces static Linux x86-64 ELF for
the B0 native prototype and requires ELF64 to be first. Limiting v1 to ELF64
and static relocation keeps the first backend small and testable, and it
matches the freestanding and no-libc distribution contract. Mach-O and PE/COFF
have different symbol decoration, relocation, and section rules and are
better handled as later target profiles.

**Consequences:** The backend must emit ELF64 headers, sections, symbols, and
relocations for the selected triple. The verifier must check the target
triple (V700), object format (V714), relocation model (V715), code model
(V716), endianness (V701), pointer width (V702), and target ABI (V718). The
target descriptor must be part of the module identity and cache key. A module
that requests dynamic linking or a non-static relocation model is rejected in
v1. Tests must check ELF headers, entry behavior, and the absence of
unexpected dynamic dependencies.

**Rejected Alternatives:**

1. **Make Wasm the first native format and defer ELF64.** Rejected because
   the repository explicitly says to write ELF64 first and because the native
   B0 path already emits static Linux x86-64 ELF. Wasm remains a target
   profile, not the first native object format.
2. **Implement Mach-O and PE/COFF in v1.** Rejected because their symbol
   decoration, relocation, section, and startup rules differ from ELF64 and
   would expand the first backend. They are future target profiles.
3. **Support dynamic linking in v1.** Rejected because dynamic linking
   requires a loader, a runtime, and an ABI that the freestanding contract does
   not provide. The v1 relocation model is static.
4. **Emit a relocatable object first and require a system linker.** Rejected
   because the native profile is expected to produce standalone executables
   without a host linker. A relocatable-first design would make the first
   target depend on external tooling.

**Related Files:** [`22-elf64.md`](22-elf64.md),
[`18-targets.md`](18-targets.md),
[`19-abi.md`](19-abi.md),
[`32-toolchain.md`](../../../lyren/.x/spec/32-toolchain.md),
[`35-abi.md`](../../../lyren/.x/spec/35-abi.md),
[`36-registry.md`](36-registry.md).

**References:** MASTER-LEDGER §9.1, §11; `lyren/.x/spec/32-toolchain.md`
"ABI and storage formats"; `lyren/.x/spec/35-abi.md` native profile; issue
[#75](https://github.com/ubugeeei-prod/lyren/issues/75).

## ADR-048: Wasm Core, WASI Preview 1, and Component are target profiles; Wasm is not the IR

**Status:** Accepted.

**Context:** The v1 target set includes `wasm32-unknown-unknown`,
`wasm32-wasi`, and `wasm32-component`. The target descriptor has a
`wasm_profile` field with values `core32`, `wasi_preview1`, and `component`.
The Lyren ABI chapter defines Core32 with 32-bit offsets and linear memory,
Preview 1 with explicit `wasi_snapshot_preview1` imports, and Component with a
version-locked WIT world, Canonical ABI, and resource and borrow rules. The
toolchain contract says Wasm Core uses numeric signatures and linear memory,
and component and WASI contracts are specified separately. The Coda Wasm v1
emitter already exists for Wire v0. Issue #75 asks for Wasm Core versus
Component/WASI boundaries.

**Decision:** Wasm is a target profile, not the internal representation.
Wire v1 keeps typed SSA and an explicit CFG. The v1 Wasm target profiles are
Core32 (`wasm32-unknown-unknown`), WASI Preview 1 (`wasm32-wasi`), and
Component (`wasm32-component`). A module
declares the profile in its target descriptor. A Core32 module uses numeric
signatures and linear memory. A Preview 1 module uses explicit
`wasi_snapshot_preview1` imports and does not get an implicit WASI capability.
A Component module uses a version-locked WIT world and Canonical ABI; the
backend must validate lifted and lowered values, realloc and post-return
functions, and borrow and resource lifetimes. Async component proposals and
memory64 are outside the v1 profile. The v1 backend emits the component with
its WIT world and Canonical ABI. The component identity is the target
descriptor digest plus the WIT world content digest, the WIT world version,
and the Canonical ABI revision. A Preview 1 module must not silently fall back
to Core32 or to a different WASI profile.

**Rationale:** Wasm's stack machine and structured control flow are a target
contract, not the semantics Coda needs for verification. Keeping Wasm as a
profile lets the core check memory tokens and traps independently of Wasm
validation. Separate Core32, Preview 1, and Component profiles prevent a
module from assuming host capabilities that its target does not declare.

**Consequences:** The verifier must check the Wasm profile (V713), target
triple (V700), object format (V714), and target features (V711). The backend
must lower the verified CFG to Wasm structured control flow and must preserve
trap order and memory profile. The component backend implements the
Canonical ABI and the version-locked WIT world. A module must not use an
undeclared host import. The Wasm validator is an independent target check,
not a replacement for Coda translation validation. Tests must cover Core32,
Preview 1, a component profile, and a rejected unsupported profile.

**Rejected Alternatives:**

1. **Use Wasm as the internal representation and skip a separate Coda IR.**
   Rejected because Wasm's stack machine and structured control flow cannot
   express the Coda memory token, linear state, and trap contract directly,
   and Wasm validation does not check those source properties.
2. **Support only Wasm Core32 and reject WASI and Component.** Rejected
   because the repository defines separate WASI Preview 1 and Component
   profiles and issue #75 asks for their boundaries. Core32 alone would not
   cover the host-capability cases.
3. **Make Component the first Wasm profile.** Rejected because Component
   requires a WIT world, Canonical ABI, resource identities, and realloc and
   post-return functions. Core32 and Preview 1 are simpler and already have
   concrete contracts.
4. **Let a Preview 1 module use any WASI import implicitly.** Rejected because
   the target profile must declare its host capabilities. A silent fallback or
   an undeclared import would make the module depend on a host service that
   the target descriptor does not name.
5. **Treat Wasm validation as sufficient translation validation.** Rejected
   because Wasm validation checks target types and stacks, not the Coda
   source's memory token, trap order, or effects.

**Related Files:** [`21-wasm.md`](21-wasm.md),
[`18-targets.md`](18-targets.md),
[`19-abi.md`](19-abi.md),
[`35-abi.md`](../../../lyren/.x/spec/35-abi.md),
[`32-toolchain.md`](../../../lyren/.x/spec/32-toolchain.md),
[`36-registry.md`](36-registry.md).

**References:** MASTER-LEDGER §9.1 and §11; `lyren/.x/spec/35-abi.md`
WebAssembly profiles; `lyren/.x/spec/32-toolchain.md` Wasm Core and component
boundary; issue [#75](https://github.com/ubugeeei-prod/lyren/issues/75).

## ADR-049: Mach-O and PE/COFF are future target profiles

**Status:** Superseded by ADR-064.

**Context:** The v1 target set lists `x86_64-apple-darwin`,
`aarch64-apple-darwin`, `x86_64-pc-windows-msvc`, and
`aarch64-pc-windows-msvc` as future targets with Mach-O or COFF object formats.
The Lyren toolchain contract says ELF64 is first and Mach-O and PE/COFF are
follow-on targets. The target descriptor has object format values `elf64`,
`macho64`, `coff64`, `wasm`, and `none`. The v1 target set is closed; other
triples are rejected with V700. The backend-future file is the design home for
these profiles.

**Decision:** Mach-O and PE/COFF targets are future target profiles, not v1
supported targets. The v1 target set includes them only as recognized future
triples in the target table; a v1 module that requests one is rejected with
V700 or V714 until a later specification and backend define the profile. The
design for their object formats, symbol decoration, relocation, and entry
conventions lives in `backend-future.md`. A v1 backend must not map a Mach-O
or COFF request onto ELF64 silently.

**Rationale:** Mach-O and PE/COFF have different symbol naming, section
layout, relocation, and startup conventions. Treating them as future profiles
keeps the first ELF64 backend small and avoids claiming support before the
object format and ABI are specified. The target table still records the
intended direction so that the target namespace is stable.

**Consequences:** The verifier must reject an unsupported triple (V700) and
an unsupported object format (V714). The target descriptor may recognize a
future triple, but a v1 module cannot use it as a supported target. A backend
must not emit Mach-O or COFF in v1. Tests must include a future triple that is
rejected and an ELF64 module that is accepted.

**Rejected Alternatives:**

1. **Support Mach-O and PE/COFF in v1.** Rejected because their object-format,
   symbol, relocation, and startup rules are distinct from ELF64 and would
   expand the first backend. The repository marks them as follow-on targets.
2. **Remove future target names from the target table.** Rejected because the
   repository records the intended direction and the closed target namespace.
   Keeping the names as future entries avoids a later namespace change.
3. **Map a Mach-O or COFF request to ELF64.** Rejected because the object
   format, symbol decoration, and ABI are not interchangeable. A silent map
   would produce an executable that the target cannot load.
4. **Require a host linker to produce Mach-O or COFF from ELF64.** Rejected
   because the v1 native contract writes the object format directly and does
   not require a host toolchain. A conversion path would be a separate
   profile.

**Related Files:** [`23-backends.md`](23-backends.md),
[`18-targets.md`](18-targets.md),
[`22-elf64.md`](22-elf64.md),
[`32-toolchain.md`](../../../lyren/.x/spec/32-toolchain.md),
[`36-registry.md`](36-registry.md).

**References:** MASTER-LEDGER §9.1 and §11; `lyren/.x/spec/32-toolchain.md`
"ABI and storage formats"; `lyren/.x/spec/35-abi.md` binding and target
selection; issue [#75](https://github.com/ubugeeei-prod/lyren/issues/75).
