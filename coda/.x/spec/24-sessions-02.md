# Sessions, caching, and artifact storage · 2

[← 24-sessions](24-sessions.md) · [Contents](README.md) · [25-versioning →](25-versioning.md)

[Extension proposal](contracts.md#extension-proposal) · “Wire v1” here denotes the proposed format · Part 2 of 2

## 10. Artifact container use

A v1 session stores its outputs in the LYRA 1.0 container. The container
header is exactly 48 bytes: ASCII `LYRA`, major 1, minor 0, the SHA-256 of
the complete canonical v1 target identity sequence, a section count from 1
through 4,096,
and a zero reserved word. Each section entry is 64 bytes: a u32 kind, u32
flags, u64 offset, u64 stored length, u64 expanded length, and a 32-byte
SHA-256 digest of the stored bytes. Section kinds strictly increase.
Payloads follow in index order with no gaps, overlap, or trailing data.
There is no compression in version 1.0. Both lengths agree. A section is
capped at 256 MiB and the whole file at 1 GiB. A compression flag bit is not
defined in version 1.0; a 1.0 reader rejects a nonzero flag bit other than the
required bit 0. Compression is a storage-layer or upper-cache responsibility
and may be introduced only by a future container minor with unchanged
framing or by a separate content codec. The digest of a section is over its
stored bytes, not over a decompressed form; a compression layer is verified
separately before a section is decoded.

For Coda, the section kinds are:

| Kind | Name | Required flag | Coda use |
| --- | --- | --- | --- |
| 1 | Checked interface | Required | Target descriptor, internal ABI version and ABI extension flags, binding record digests, exports, function signatures, effect rows, feature set, memory profile, summary records, and the component identity tuple when applicable. |
| 2 | Transparent definitions | Optional | Type aliases, constant definitions, and transparent module definitions. |
| 3 | Evidence | Optional | Translation-validation proof records, disjointness certificates, feature contracts, cleanup records, and checked assumptions. |
| 4 | IR | Optional | Wire v1 binary module. |
| 5 | Code | Optional | Target object or Wasm module, including the raw flash image for a board target. |
| 6 | Source map | Optional | `CSM1` source map for the Wire v1 module. |
| 7 | Dependency observations | Optional | Ordered input observations used by the build or session. |
| 8 | GC metadata | Optional; required when `coda.v1.gc` is declared and the artifact carries GC metadata | Module root table, per-function stack maps, safepoint table, handle-table layout, barrier kind, and collector entry points. |
| 9 | Unwind metadata | Optional; required when `coda.v1.exceptions` is declared and the artifact carries unwind metadata | Unwind tables, personality references, landing-pad table, exception type table, and cleanup actions. |
| 10 | Debug metadata | Optional; required only when the debug option selects debug metadata | Debug section table and the wire-to-code debug correspondence. |
| 11 | Component metadata | Required for a component target | Component identity tuple, WIT world, world version, world digest, and Canonical ABI revision. |
| 12 | Board metadata | Required for a board target | Board identity, board block, vector table, startup, interrupt map, and raw flash layout. |
| 13 | Dynamic metadata | Optional; required when `coda.v1.dynamic` is declared and the artifact has dynamic symbols or relocations | Dynamic symbol table, version references, and dynamic relocation metadata. |
| 14 | ABI extension records | Optional; required when any ABI extension flag is set | The `CABX` records for the extension types present in the artifact. |

Kind 1 carries the required checked interface, kind 2 carries transparent
definitions, and kind 3 carries evidence. The container does not replace the
Wire v1 reader. A v1 reader must still verify the Wire v1 module. The
container digest is not a proof of type safety or execution safety. A missing,
invalid, or unsupported demanded payload cannot satisfy a query. The digest of
every consumed section is verified before decoding. Bounds are checked even
for skipped kinds. Unknown required kinds are rejected. A higher minor is
accepted only for additive optional kinds with unchanged framing.

Kind 1 records the internal ABI version, the binding record digests, and, for
a component target, the WIT world content digest, world version, and Canonical
ABI revision. Kind 1 also records the ABI extension flags and the extension
record digests. Kind 5 carries the target object or Wasm module, the 42-byte
ABI version record, and the same component identity when the target is
component; for a board target it carries the raw flash image. Kind 11 records
the component identity tuple and the WIT world, and kind 12 records the board
identity and board block. A consumer that reads any of these kinds compares
the identities and treats a mismatch as a miss or a rejection.

The v1 session writes kind 4 for the IR, kind 5 for the code output, kind
6 for the source map, and kind 7 for dependency observations. The dependency
observations are the same ordered observations that appear in the cache key.
The source map is optional and is not part of executable semantics. The
session writes kind 8 for GC metadata, kind 9 for unwind metadata, kind 10 for
debug metadata, kind 11 for component metadata, kind 12 for board metadata,
kind 13 for dynamic metadata, and kind 14 for ABI extension records when the
module feature set, target profile, or debug option requires them. Each new
kind is optional at the container level; its required flag bit is set when the
artifact's declared feature set or target profile makes the payload mandatory,
and the payload is absent when the feature is not used. The GC, unwind,
dynamic, debug, component, board, and feature-dispatch metadata digests are
the same digests that appear in cache key field 17. The artifact container is
not an executable image and is kept out of executables.

## 11. Determinism and limits

A v1 session must produce byte-identical output for cold, warm, and
post-eviction builds of the same semantic input. A cache hit must produce
output identical to a cold build. A cache miss may recompute, but it must
not choose a different optimization because of elapsed time, worker
order, or host identity. A time limit may abort a build; it must not
silently select a different optimization. Optimization budgets are
deterministic. The canonical v1 writer and the canonical Wasm backend
determine the output byte order.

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

A v1 session may impose a lower local limit for memory, cache, work, or
storage. It must reject with a V8xx code and must not silently truncate
or reinterpret input. A local limit change is part of the session option
set and therefore part of the cache key. A local limit does not change
the language semantics. The v0 session limits in section 6 are not v1
limits.

A v1 function resource contract may declare `max_alloc_calls`,
`max_alloc_bytes`, `max_stack_bytes`, `max_work`, `max_suspensions`,
`max_ops`, and `max_live_heap`. The fields are optional unsigned 64-bit
values; an absent field means unbounded. `max_suspensions` is a real bound on
suspend executions, not a zero-only field. `max_ops` bounds effect operation
count, and `max_live_heap` bounds the live heap high-water mark. The `par`
composition sums work, operation count, allocation calls, allocation bytes,
live heap, copy bytes, and suspension counts, takes the maximum latency, and
counts stack per thread. The resource contract is a function attribute and is
part of the function identity and cache key field 8. A required contract that
cannot be met is rejected with a V8xx code; the session does not silently
truncate or reinterpret the input.

## 12. v0 and v1 API separation

The v0 API names in section 2 remain frozen. The v1 API names in section
7 are new. No v0 call is redefined to mean a v1 operation. The v0 status
values are the per-call values in section 2; the v1 status values are the
four values in section 7. They are separate contracts: a v1 call must not
be interpreted with v0 status meanings even where numeric codes coincide.
A v0 session workspace is not a v1 session handle. A v0 cache entry is
not a v1 content object. A v0 in-place edit, FIFO eviction, and settlement
rule are v0 behavior; a v1 session may use content-addressed reuse and
atomic publication without implementing an in-place patch path. A v1
reader may expose a v0 compatibility mode, but that mode must tag its
result as v0 and must preserve v0 limits, P codes, and offsets. A v0
reader never accepts a v1 module, and a v1 session update never silently
upgrades v0 JSON to v1 semantics.
