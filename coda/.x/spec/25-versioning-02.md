# Versioning, artifacts, and security · 2

[← 25-versioning](25-versioning.md) · [Contents](README.md) · [26-lyren →](26-lyren.md)

[Extension proposal](contracts.md#extension-proposal) · “Wire v1” here denotes the proposed format · Part 2 of 2

## 8. Trust boundaries

The following boundaries are explicit.

* **Frontend to Coda IR.** A frontend checks names, types, evidence,
  usage, effects, and lifetime obligations before erasure. It lowers
  runtime values, explicit cleanup paths, and closures into Coda. Coda
  independently verifies the received IR. Coda must not require a Lyren
  installation or Lyren proof terms. A fact that Coda needs must be
  present as a Coda-checkable fact or certificate, not as an unverified
  assertion. Coda type equivalence is structural, but the frontend preserves
  the source package's nominal identity and version in the checked interface,
  the binding records, and the cache key; the structural type alone does not
  erase that origin.
* **Verifier to backend.** The verifier accepts a complete module before
  a backend consumes it. A backend must not assume properties that the
  verifier did not check. Each transform pass has preconditions,
  postconditions, preserved observations, a proof record, and an
  independent validation obligation. An optional rejected rewrite keeps
  the last checked body. A required failed validation blocks publication.
* **Backend to output.** A backend validates its Wasm or object output
  before publication. A failed validation blocks publication. Output is
  written to a private destination and published only on success. A
  process is used for one request and output is kept private until the
  process exits zero.
* **Session to artifact store.** The cache is untrusted storage. A cache
  entry is selected by a full key and a content digest. The digest is
  verified before decoding. A stale writer cannot replace a newer
  manifest. A reader acquires a lease atomically with selection and pins
  referenced objects until the last lease ends.
* **Container to payload.** The container digest is an integrity check,
  not a type or execution proof. A payload must still be decoded and
  verified by its own reader. An untrusted hash never certifies a type,
  proof, or executable. Kinds 8 through 14 carry metadata, not executable
  authority; each metadata payload is validated against its target, module,
  feature, and ABI identity before use.
* **ABI record to object consumer.** The 42-byte `CABI` record and the `CABX`
  extension records are untrusted metadata until their magic, format version,
  internal ABI version, wire version, target descriptor digest, flags, type,
  length, and payload digest are checked. A linker, loader, or host rejects a
  mismatch with V718 or V735. The record does not replace the object's own
  verifier.
* **Target feature dispatch to body selection.** The runtime feature mask is
  target state, not a source value. A feature check may guard only a call to a
  variant whose feature set is a subset of the checked features. A dispatch
  table with no matching variant traps with T33, and an unguarded cross-feature
  link is rejected with V732. The mask cannot authorize a variant that the
  target descriptor or the module feature set does not declare.
* **Host to target.** A freestanding target does not require libc, CRT,
  a runtime, a dynamic loader, or host OS services. Wasm imports are
  explicit. A dynamic loader resolves only declared dynamic imports and
  symbols, and a component host binds only the declared WIT world and
  Canonical ABI revision. A host that cannot enforce required isolation fails
  closed.
* **User to tool.** The user's input is untrusted. A verifier writes no
  bytes on success. A rejection writes one diagnostic line and exits 1.
  A compiler writes output only on success. A session update returns a
  status and does not write module output; only an explicit emit call
  writes output.
* **Hash provider to tool.** The hash implementation is trusted code. A
  digest cannot authenticate its own implementation. An initial pin
  requires an independent trust path.

## 9. No remote cache trust

There is no remote native cache trust by default. A remote cache entry is
untrusted input. Its digest may be checked, but the digest does not
certify that the payload is a valid module, a valid object, or a safe
executable. The consumer must decode and verify the payload with the
same reader and verifier it would use for a local input.

A remote cache is not part of the v0 session API. The v0 session reads
only its local workspace. A v1 session uses local content objects and
leases. The specification does not define a remote trust mode. A
deployment that adds a remote producer must define an explicit trust
policy, pin the producer identity, verify the content digest, and still
run the verifier. The cache key must include the complete target descriptor
identity, target feature set and feature-dispatch mode, internal ABI version,
42-byte ABI version record, ABI extension flags and `CABX` records, memory
profile, module feature set, source edition, artifact container and section
codec versions for kinds 1 through 14, query kind, compiler semantics, package
nominal identity and version, module declaration identity, function identity
and signature, effect row and allowances, feature variant set, dispatch table,
resource contract, body identity, resolved call indices, summary identity, SCC
or declaration-group identity, options, GC, unwind, dynamic, debug, component,
and board metadata identities, and ordered observations so that a remote entry
for another target or configuration cannot be selected.

A cache hit must be byte-identical to a cold build. A cache entry that
fails key recomputation, digest verification, or semantic verification is
discarded or rejected; it is never executed. A cache miss must not change
the semantic result. A cache entry cannot cause the tool to trust an
unverified type, proof, or executable.

## 10. Sandboxing

Execution is sandboxed by the following rules.

* Use a fresh process per request. Keep output private until the child
  exits zero. Forward diagnostics on failure and publish the destination
  only on success.
* Provide only declared inputs. Do not grant ambient filesystem, network,
  clock, entropy, environment, or process-spawning access. A host that
  cannot enforce the required isolation must fail closed.
* Bound execution by fuel, stack, memory, allocation, and work limits. A
  resource contract is a function attribute checked after lowering and
  after register allocation. A required resource contract that is not
  met blocks publication. The contract covers `max_alloc_calls`,
  `max_alloc_bytes`, `max_stack_bytes`, `max_work`, `max_suspensions`,
  `max_ops`, and `max_live_heap`; the `par` composition sums the additive
  quantities and takes the maximum latency.
* The native runtime may trap on exhausted runtime fuel or allocation.
  Such a process is discarded. This is separate from recoverable Wire
  rejection and from the Coda scalar execution fuel.
* A Wasm output has no imports unless the selected target profile
  declares them. The v0 emitter emits no imports, no memory, and no
  table. A v1 module with imports requires an explicit target profile and
  explicit host bindings.
* A Coda source map, proof record, or dependency observation is evidence
  outside the executable. Core debug records, GC metadata, unwind metadata,
  dynamic metadata, component metadata, board metadata, and ABI extension
  records are metadata outside the executable semantics. They are not
  executed and are not placed inside an executable image unless the target
  contract places a loadable metadata section there. Stripping debug metadata
  does not change the loadable image.
* A container is not executed. Its payloads are decoded and verified by
  their own readers. The container is kept out of executables. Kinds 8
  through 14 are validated as metadata and never grant execution authority.
* A target runtime feature mask is bounded to the recognized target feature
  set. A host that cannot supply the mask for the selected feature-dispatch
  mode fails closed, and a dispatch table with no matching variant traps with
  T33. A dynamic loader is granted only the declared dynamic imports and
  symbols; it receives no ambient library search or environment access.
* The comptime evaluator for a build plan grants only tracked
  observations of declared inputs. It rejects ambient environment access,
  clocks, entropy, arbitrary reads, writes, process spawning, network
  access, and unsafe escapes, including through helpers. The evaluator
  must enforce these limits at its host boundary. A declared tool
  invocation constructs data without running it.

## 11. Hash trust

SHA-256 is used for content identity, section integrity, target descriptor
identity, ABI version record and `CABX` extension payload digests, component
world digests, GC, unwind, dynamic, debug, component, board, and
feature-dispatch metadata digests, cache keys, and source map binding. The
permitted cryptographic
dependency is approved, statically linked SHA-256 code for content
identities. No general-purpose TLS stack, certificate store, credential
helper, or signing library is covered by this exception. Any further
primitive requires a separate reviewed change to the allowlist. There is
no subprocess per hash in the target design.

A digest cannot authenticate its own implementation. An initial pin
requires an independent trust path. Before admitting a hash provider, pin
the upstream source, release, exact revision, independently verified
source digest, license, transitive inputs, generated sources, build tools,
and flags. Record supported targets, maintenance ownership, and security
update ownership. Review changes and rebuild affected binaries on
updates. Test the linked boundary against upstream known-answer vectors
and an independent implementation. Include empty and binary inputs,
chunked reads, and supported target variants. Compare successive clean
builds and inspect link maps and inputs for forbidden libraries,
allocation dependencies, startup dependencies, undefined symbols,
program headers, and dynamic entries. Reject any forbidden dependency even
in a static binary.

An untrusted hash never certifies a type, a proof, or an executable. A
digest match is evidence of byte identity only. The consumer must still
run the relevant verifier. A source map digest binds the map to a module
and a target descriptor, but it does not prove that the mapping is
correct. A `CABX` payload digest binds the extension metadata to the record,
but it does not prove that the metadata is consistent with the target or the
module; the verifier still checks it. A GC, unwind, dynamic, debug, component,
or board metadata digest binds the metadata to one artifact and target, but it
does not prove the metadata is semantically valid. A cache key digest
identifies a cache entry, but it does not prove that the entry's payload is
safe.

## 12. Limits

The v0 reader limits are:

| Limit | Value |
| --- | ---: |
| Input bytes | 819,200. |
| Functions per module | 10,000. |
| Instructions per function | 10,000. |
| Arguments per function | 128. |
| Arguments per call | 128. |
| Distinct names | 10,000. |
| Name length | 96 decoded bytes. |
| `ret` raw guard | 10,128. |
| Termination | Unchecked. |

The v0 native session limits are 862,800 workspace bytes, 108,000 input
bytes, 108,000 model bytes, 3,000 distinct names, 4,096 symbol slots,
234,984 cache bytes, 2,048 cache buckets, 3,000 live-function queue
entries, and a 24-bit cache limit clamped to 16,777,215. These are session
implementation limits. They are not Wire v0 reader limits and are not v1
limits. They are specified in `sessions-and-caching.md`.

The v1 hard limits are:

| Limit | Value |
| --- | ---: |
| Encoded or decoded module | 67,108,864 bytes. |
| Types per module | 65,536. |
| Functions per module | 65,536. |
| Globals per module | 65,536. |
| Sync declarations per module | 65,536. |
| Imports per module | 65,536. |
| Exports per module | 65,536. |
| Blocks per function | 65,536. |
| Instructions per function | 1,000,000. |
| Instructions per module | 16,777,216. |
| Block parameters per block | 1,024. |
| Function parameters | 1,024. |
| Function results | 1,024. |
| Struct fields per struct | 4,096. |
| Enum variants per enum | 4,096. |
| Type nesting depth | 64. |
| Identifier bytes | 96. |
| String or constant data bytes | 16,777,216. |
| Address spaces | 256. |
| Target features | 1,024. |
| Sections per container | 4,096. |
| Array length | 4,294,967,295. |
| Module features | 30 (closed set). |
| Effect tokens | 20 (closed set). |
| Calling conventions | 7 (closed set). |
| Effect declarations per module | 65,536. |
| Region declarations per module | 65,536. |
| Exception declarations per module | 65,536. |
| Thread-local declarations per module | 65,536. |
| Dynamic imports per module | 65,536. |
| Dynamic exports per module | 65,536. |
| Dispatch declarations per module | 65,536. |
| Dispatch variants per dispatch | 1,024. |
| Effect row items per row | 1,024. |
| Effect row variables per function or type | 64. |
| Effect declaration parameters | 1,024. |
| Effect declaration type parameters | 64. |
| Vector lanes per vector or mask | 65,535. |
| Vector total bits | 65,536. |
| Arbitrary-width integer width | 65,535 bits. |
| `fin` bound | `u64` (1 through `2^64 - 1`). |
| Debug records per module | 16,777,216. |

The artifact limits are:

| Limit | Value |
| --- | ---: |
| Header | 48 bytes. |
| Section entry | 64 bytes. |
| Section count | 1 through 4,096. |
| Section payload | 256 MiB. |
| Whole container file | 1 GiB. |
| Default workspace budget | 512 MiB. |
| Zero workspace budget | Disables persistence. |

A v1 function resource contract may declare `max_alloc_calls`,
`max_alloc_bytes`, `max_stack_bytes`, `max_work`, `max_suspensions`,
`max_ops`, and `max_live_heap`. The fields are optional unsigned 64-bit
values. An absent field means unbounded. `max_suspensions` is a real bound on
suspend executions, `max_ops` bounds effect operation count, and
`max_live_heap` bounds the live heap high-water mark. The `par` composition
sums work, operation count, allocation calls, allocation bytes, live heap,
copy bytes, and suspension counts, takes the maximum latency, and counts stack
per thread. A required resource contract that is not met blocks publication.
A resource contract is a function attribute, not a type, and is part of the
function identity and cache key.

A local implementation may impose a lower limit for memory, cache, work,
or storage. It must reject with a V8xx code and must not silently
truncate or reinterpret the input. A limit failure is distinct from a
verifier rejection, a runtime trap, and divergence.

## 13. Error handling

The error namespaces are P for v0, V for v1 verifier, and T for runtime
traps. P1-P9 are frozen for Wire v0. V1xx through V8xx are defined by the
v1 verifier, including V630 through V651 and V720 through V739. T0 through
T38 are defined for v1 runtime traps; T24 through T35 are the concurrency,
async, exception, GC, region, dynamic, feature, suspension, and operation
traps, and T36 through T38 are the target-specific board, component, and range
traps. A trap occurs before any mutation caused by the trapping instruction.
A verifier rejection precedes execution and has no execution trace.

The following outcomes are distinct and must not be conflated:

* **Rejection.** The input is invalid. The reader reports a diagnostic
  and does not produce a module or executable. A v0 rejection writes
  `P<reason>@<offset>` and traps. A v1 rejection reports a V code.
* **Runtime trap.** A valid module executes and reaches a trap code. The
  trap is observable termination with that code. No mutation from the
  trapping instruction occurs.
* **Divergence.** A valid module does not terminate. A bounded
  interpreter that stops at a fuel limit, a host stack exhaustion, or an
  engine limit is inconclusive; it does not prove divergence.
* **Unsupported input.** A construct is valid in a later version or
  feature but is not supported by this reader. It is rejected, not
  ignored. A feature that is recognized but not implemented is accepted
  only when no instruction or type requires it. An ABI extension flag or
  record that the consumer does not understand is rejected with V735; an
  unknown required container kind is rejected; an unknown required feature is
  rejected with V116 or V102.
* **Resource exhaustion.** A local resource limit is exceeded. The tool
  reports a resource error and does not publish a partial result. A
  native runtime trap on exhausted fuel or allocation discards the
  process.

A failed session update preserves the published generation, counters,
cache, and leases. Staging is not part of the published state. A failed
full-path update fails before publication. A failed in-place edit falls
back to the full path before changing the cache, module, or model. A
failed pass validation blocks publication. An optional rejected rewrite
retains the last checked body. A required failed validation blocks
publication.

A failed artifact decode does not publish a partial container. The digest
of each consumed section is verified before decoding. A section with an
unknown required kind, a reserved bit, a bad length, a bad order, a gap,
an overlap, or trailing data is rejected. A missing required payload
cannot satisfy a query. A skipped optional section still has its bounds
checked. A failed GC, unwind, dynamic, debug, component, or board metadata
decode does not publish the metadata and does not satisfy a query that
demands it. A failed `CABI` or `CABX` check rejects the object with V718 or
V735. A dispatch table with no matching variant traps with T33; an unguarded
cross-feature link is rejected with V732.

A failed source map decode does not affect the Wire v1 module. The
module remains usable without the map. A source map with a target or
module mismatch is rejected. A source map is not used to authorize
execution.

A failed cache lookup is a miss. A cache entry with a bad key, bad
digest, or failed semantic verification is discarded or rejected and is
never executed. A cache miss may recompute, but it must not change the
semantic result. A cache hit must be byte-identical to a cold build.

An unknown diagnostic code is outside the normative behavior of this
specification. A tool must not emit a reserved code. A tool must not use
a diagnostic text as a semantic identity. A tool must not treat a
successful parse as a successful verification.
