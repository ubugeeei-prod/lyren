# Versioning, artifacts, and security

Status: normative for Wire version policy, Coda artifact mapping, source
maps, compatibility, untrusted input handling, trust boundaries, cache
trust, sandboxing, hash trust, limits, and error handling. Wire v0 is
frozen. Wire v1 is a new format. The LYRA 1.0 container is an exchange
container, not an executable format.

## 1. Version axes

Coda has independent version axes. A change on one axis does not imply a
change on another.

| Axis | Values | Owner |
| --- | --- | --- |
| Wire format | v0 (JSON, version 0); v1 (major 1, minor 0) | Coda wire specification |
| Wire feature set | The closed set of thirty `coda.v1.*` feature flags of section 3 | Coda wire specification |
| Artifact container | LYRA major 1, minor 0 | LYRA container specification |
| Section codecs | Independent pinned version per kind | Coda artifact specification |
| Target descriptor | Complete canonical v1 target identity sequence: target triple, default C ABI, endianness, pointer width, sorted target features, internal ABI version, object format, relocation model, code model, stack alignment, maximum alignment, freestanding flag, dynamic linking model, dynamic loader, symbol versioning model, unwind model, GC model, debug model, feature-dispatch mode, Wasm profile, component identity tuple, and board block | Target and ABI specification |
| Target feature set | The closed per-architecture recognized target feature set and the descriptor feature-dispatch mode | Target and ABI specification |
| Component identity | Target descriptor digest, WIT world content digest, WIT world version, and Canonical ABI revision | Component target profile |
| Board identity | Board block and raw flash header | Board target profile |
| GC, unwind, dynamic, and debug models | `gc_model`, `unwind_model`, `debug_model`, `dynamic_linking`, `dynamic_loader`, and `symbol_versioning` descriptor fields | Target and ABI specification |
| Memory profile | `single_thread`, `release_acquire`, `sequentially_consistent`, `device` | Coda memory specification |
| Compiler semantics | Tool identity, pass pipeline, checker revision | Coda implementation |
| Internal ABI | `coda` convention Wire v1, internal ABI version 1; recorded in the 42-byte `CABI` record in object, Wasm, component, Mach-O, PE/COFF, board, and executable metadata | Coda ABI specification |
| ABI extension flags and records | 16-bit flags in the `CABI` record and `CABX` records for the dynamic, unwind, GC, debug, component, board, and feature-dispatch extensions | Coda ABI specification |
| Library or interface version | Per checked binding record and exported interface | Library or binding |
| Cache key schema | Query kind, query schema, ordered fields | Coda session specification |
| Source edition | Frontend source edition, when a frontend attaches one | Source language |

The Wire format is the IR exchange format. The source edition, compiler,
library or interface version, internal binary ABI, and IR exchange format are
separate axes: a change on one axis does not imply a change on another. A
compiler change that does not alter the physical ABI keeps the internal ABI
version. A library version change does not change the Wire format. An IR
exchange format change is a Wire version or feature change, not a library
version change. The ABI extension flags and records are an extension of the
internal ABI identity: a change to an extension flag, an extension type, or an
extension payload digest changes the object identity and the cache key without
changing the Wire version, the internal ABI version, or the target descriptor
digest. A component or board identity is part of the target identity and of
the artifact identity.

The wire version is not the artifact container version. A Wire v1 module
can be stored in a LYRA 1.0 kind 4 section. A Wire v0 module keeps its own
JSON reader and is not converted to Wire v1 by packaging. The complete target
descriptor is part of module identity and part of every cache key. A target
mismatch is a cache miss, not a semantic match. The LYRA container kinds are
kind 1 through kind 14; the target descriptor digest binds the target features,
the target capability models, the component identity, and the board identity
to the container, every section, and every cache key.

## 2. Wire v0 versioning

Wire v0 has one version value, `0`. A module with any other `version`
value is rejected with P4 at the value position. There is no v0 minor
version, no v0 feature flag, and no v0 compatibility negotiation. The v0
schema is closed: only `version`, `exports`, and `functions` at module
level, and only `name`, `args`, `body`, and `ret` at function level. The
instruction set is closed to `const`, `add`, `sub`, `mul`, and `call`.
Unknown fields are P4. Unknown instructions are P8.

The v0 reader keeps its P1-P9 diagnostics, its raw byte offsets, its
819,200-byte input cap, its 10,000-function and 10,000-instruction
limits, its 128-argument limit, its 96-byte name limit, and its 10,000
distinct-name limit. These are frozen. A v0 reader never accepts a v1
module. A v1 reader may expose an explicit v0 compatibility mode, but
that mode uses v0 rules and emits P diagnostics with v0 offsets.

## 3. Wire v1 versioning

Wire v1 is major 1, minor 0. A reader accepts major 1 and minor 0 only.
A wrong major is V101 `unsupported_major_version`. A newer minor is V102
`unsupported_minor_version` unless a future specification explicitly
defines a compatibility mode for that minor. There is no silent
acceptance of an unknown minor.

The v1 type set, instruction set, opcode set, attribute set, error code
set, trap code set, target triple set, and feature set are closed. An
unknown type constructor, opcode, attribute, error code, trap code,
target triple, or feature is rejected. A reader that encounters an
unknown code in a diagnostic is outside the normative behavior of this
specification.

The feature set is closed and contains thirty flags:

| Feature | Required when the module uses |
| --- | --- |
| `coda.v1.core` | Always; every module requires this feature. |
| `coda.v1.memory` | `ptr<AS>`, any pointer instruction, `state`, any state effect, any memory instruction, any global, `trace`, or `cert_disjoint` |
| `coda.v1.atomics` | `atomic_load`, `atomic_store`, `atomic_rmw`, `cmpxchg`, or `fence`. |
| `coda.v1.sync` | Any `sync` declaration, `state_split`, `state_split_sync`, or `state_merge`. |
| `coda.v1.cert` | `cert`, `cert_disjoint`, or `state_split`. |
| `coda.v1.fnptr` | An `fn` type, function reference, `addr_of` of a function, `call_indirect`, or `tailcall_indirect`. |
| `coda.v1.simd` | Any vector or mask type, or any vector instruction. |
| `coda.v1.wideint` | `int<N>` or `uint<N>` outside the closed 8/16/32/64/128 set, or any wide-integer instruction. |
| `coda.v1.f128` | `f128` type or any `f128` operation. |
| `coda.v1.fin` | `fin<N>` type or any `fin` operation. |
| `coda.v1.threads` | Thread creation, join, await, race, detach, `thread<R,T>`, or blocking. |
| `coda.v1.tls` | A `ptr<6>` type, a thread-local access, a `thread_local` declaration, `tls_get`, or `tls_set`. |
| `coda.v1.channels` | Any `channel<T>` type or channel instruction. |
| `coda.v1.async` | Async or coroutine intrinsics, suspend, resume, poll, wake, or cancel. |
| `coda.v1.handlers` | A handler or `cont<A,B>` type or instruction. |
| `coda.v1.effect_rows` | General effect rows or effect polymorphism. |
| `coda.v1.fail` | `fail`, `try`, or catch instruction. |
| `coda.v1.state_regions` | Per-region state token or region effect row. |
| `coda.v1.arena` | Arena create or reset, or stack save or restore. |
| `coda.v1.mutable_views` | Mutable borrowed slice or span. |
| `coda.v1.feature_dispatch` | Runtime target feature dispatch or per-function feature variant. |
| `coda.v1.gc` | GC reference type, root, write barrier, safepoint, or collection. |
| `coda.v1.exceptions` | Exception type, throw, catch, landing pad, or unwinding. |
| `coda.v1.niche` | Niche layout or niche attribute. |
| `coda.v1.fastmath` | Fast-math attribute. |
| `coda.v1.debug` | Core debug information. |
| `coda.v1.collections` | First-class slice, vec, or tuple form. |
| `coda.v1.dynamic` | Dynamic import, dynamic export, loader, or dynamic relocation. |
| `coda.v1.component` | Wasm Component, WIT world, or Canonical ABI. |
| `coda.v1.board` | Board, Thumb, or AAPCS32 target profile. |

`state_split` requires both `coda.v1.sync` and `coda.v1.cert`, and it also
requires `coda.v1.memory` because it consumes and produces `state`.
`cert_disjoint` requires `coda.v1.cert` and `coda.v1.memory`.
`state_split_sync` and `state_merge` require `coda.v1.sync`.
Declaring address space 6 in the target descriptor does not by itself require
`coda.v1.tls`; a `ptr<6>` type, a thread-local access, a `thread_local`
declaration, `tls_get`, or `tls_set` does.
`coda.v1.atomics`, `coda.v1.sync`, `coda.v1.cert`, `coda.v1.threads`,
`coda.v1.tls`, `coda.v1.gc`, `coda.v1.dynamic`, `coda.v1.state_regions`,
`coda.v1.arena`, and `coda.v1.collections` imply `coda.v1.memory`.
`coda.v1.mutable_views` implies `coda.v1.collections`, and
`coda.v1.state_regions` implies `coda.v1.effect_rows`. `coda.v1.handlers`,
`coda.v1.fail`, and `coda.v1.exceptions` additionally require
`coda.v1.effect_rows` when the construct uses a parameterized operation item
or a general effect row. A module targeting `thumbv7m-unknown-none-eabi` must
declare `coda.v1.board`; a module targeting `wasm32-component` must declare
`coda.v1.component`.

A feature is required when the module uses any type, instruction, or
attribute that belongs to it. A reader must understand every declared
feature. An unknown feature is V116 `invalid_feature` or V102
`unsupported_minor_version`. There is no silent downgrade and no silent
acceptance of an unknown required feature. A feature that is recognized
but not implemented by a backend is accepted in the target descriptor
only when no v1 instruction or type requires it. A required
unimplemented feature is V706 `unsupported_target_operation` or V711
`target_feature_mismatch`.

A v1 module contains exactly one target descriptor and exactly one memory
profile. The target descriptor is part of module identity and of every
cache key. The target set is closed. Every triple in the table is v1
supported, and there is no future target status. The v1 triples are
`x86_64-unknown-linux-gnu`, `aarch64-unknown-linux-gnu`,
`x86_64-unknown-none`, `aarch64-unknown-none`,
`wasm32-unknown-unknown`, `wasm32-wasi`, `wasm32-component`,
`x86_64-apple-darwin`, `aarch64-apple-darwin`,
`x86_64-pc-windows-msvc`, `aarch64-pc-windows-msvc`, and
`thumbv7m-unknown-none-eabi`. Other triples are V700
`unknown_target_triple`. The object formats are `elf64`, `elf32`, `wasm`,
`macho64`, and `coff64`; the closed calling-convention set is `coda`, `c`,
`sysv64`, `aapcs64`, `win64`, `aapcs32`, and `wasm`; the unwind models are
`itanium`, `seh`, `wasm_eh`, and `board`; the GC models are `manual`,
`tracing`, and `generational`; the debug models are `dwarf`, `codeview`, and
`wasm_name`; and the feature-dispatch modes are `none`, `module`, and
`function`. The complete target identity sequence is the one in
`target-descriptor.md` section 10. A recognized target feature that is not
implemented by the v1 backend is accepted only if no v1 instruction or type
requires it.

Wire v1 fixes the internal `coda` ABI version to 1. The version is part of the
target identity sequence, the 42-byte `CABI` ABI version record, checked
interface kind 1, and every cache key. The record carries the record format
version, the internal ABI version, the wire major and minor, the target
descriptor digest, and a 16-bit ABI extension flag field. The flags cover the
dynamic, unwind, GC, debug, component, board, feature-dispatch, exceptions,
TLS, mutable-view, SIMD, wide-integer, `f128`, `fin`, handler, and collection
extensions. An object that sets a flag carries the matching `CABX` extension
record; a flag without its metadata, or metadata without its flag, is rejected
with V735. The extension records carry the dynamic, unwind, GC, debug,
component, board, and feature-dispatch metadata, each with its own format
version and payload SHA-256 digest. A future ABI change requires a new wire
version or a new convention or feature; a compiler revision that does not
change the physical ABI keeps version 1, and a change to an ABI extension
requires a new internal ABI version and a new wire version or convention.

LTO is a build and link layer over the closed eleven-pass set; it does not
add an IR transform pass. A summary identity is part of the cache key and
covers the new types, instructions, effect rows and allowances, feature
variants, dispatch tables, resource contract, and GC, unwind, dynamic,
exception, and debug metadata. A summary read is recorded separately from a
body import, and full LTO is an explicit request recorded in the option set.
The `dev`, `release`, `size`, and `full` profiles are build and link profiles
defined by the roadmap and integration documents; they do not change the Wire
format or the internal ABI version.

Wire v1 has canonical text and canonical binary encodings. The writer
emits the canonical text form and the canonical binary form. JSON is not
a v1 encoding. The text form uses UTF-8 with LF line endings. Comments
start with `//` and end at LF. Identifiers match
`[a-z][a-z_0-9]{0,95}` and are compared by exact UTF-8 bytes. Integer
literals are decimal or `0x` hexadecimal with an optional leading `-`.
Floating-point literals are an exact hexadecimal bit pattern or a
decimal or exponent literal rounded to nearest-even; the canonical writer
emits the hexadecimal bit pattern. Pointer constants are `null` of a
declared pointer type; non-null pointer constants are produced by
`addr_of` or computed at run time.

The v1 verifier uses the V-code namespace. V1xx covers module, header,
and encoding. V2xx covers names and symbols. V3xx covers types and
layout. V4xx covers CFG, SSA, and dominance. V5xx covers instructions and
operands. V6xx covers memory, state, effects, and the new feature semantics;
V630 through V644 cover effect rows, handlers, continuations, fail, threads,
channels, futures, exceptions, GC, regions, dynamic linking, feature dispatch,
and debug records, and V645 through V651 cover SIMD, wide integers, `f128`,
`fin`, collections and views, niche layout, and fast-math. V7xx covers target
and ABI; V720 through V727 cover the target capability checks for threads,
dynamic linkage, GC, exceptions, feature dispatch, unwind ABI, and thread ABI,
and V728 through V739 cover the target-specific GC, unwind, component, debug,
feature-mix, dynamic-symbol, board, ABI-extension, debug-model, board-profile,
component-identity, and symbol-versioning checks. V8xx covers limits and
resources. A code not listed in the master ledger is reserved and must not be
emitted. The v0 verifier keeps P1-P9. Runtime traps use T0 through T38: T24
through T35 are the concurrency, async, exception, GC, region, dynamic,
feature, suspension, and operation traps, and T36 through T38 are the
target-specific board, component, and range traps. The three namespaces are
distinct.

## 4. Artifact container LYRA 1.0

The container is used for new development exchange artifacts. Existing
seed images, solver commands, IR wire formats, and executable formats
keep their own readers. The container does not replace the Wire v1
reader. The header is exactly 48 bytes:

| Bytes | Field |
| --- | --- |
| 0..4 | ASCII `LYRA` |
| 4..6 | Major 1 |
| 6..8 | Minor 0 |
| 8..40 | SHA-256 of the complete canonical v1 target identity sequence |
| 40..44 | Section count, 1 through 4,096 |
| 44..48 | Zero reserved word |

All integers are unsigned little endian. The target descriptor digest is the
SHA-256 of the complete canonical v1 target identity sequence of
`target-descriptor.md` section 10: the target triple, default C ABI,
endianness, decimal pointer width, comma-separated sorted enabled target
feature names, decimal internal ABI version, object format, relocation model,
code model, stack alignment, maximum alignment, freestanding flag, dynamic
linking model, dynamic loader, symbol versioning model, unwind model, GC
model, debug model, feature-dispatch mode, Wasm profile, component identity
fields, and board identity fields, with each field terminated by LF including
the last field. Target names are canonical ASCII without whitespace or
embedded commas. A target mismatch is a miss.

Exactly the section count follows, with each entry exactly 64 bytes:
u32 kind, u32 flags, u64 offset, u64 stored length, u64 expanded length,
and a 32-byte SHA-256 digest of the stored bytes. The kinds are:

| Kind | Name | Required flag | Coda use |
| --- | ---: | --- | --- |
| 1 | Checked interface | Required | Target descriptor, internal ABI version, ABI extension flags and extension record digests, binding records, exports, function signatures, effect rows, feature set, memory profile, summary records, and the component WIT world digest, world version, and Canonical ABI revision when applicable. |
| 2 | Transparent definitions | Optional | Type aliases, constant definitions, and transparent module definitions. |
| 3 | Evidence | Optional | Translation-validation proof records, disjointness certificates, feature contracts, cleanup records, and checked assumptions. |
| 4 | IR | Optional | Wire v1 binary module. |
| 5 | Code | Optional | Target object or Wasm module, including the raw flash image for a board target; the component identity tuple when the target is component. |
| 6 | Source map | Optional | `CSM1` source map for the Wire v1 module. |
| 7 | Dependency observations | Optional | Ordered input observations used by the build or session. |
| 8 | GC metadata | Optional; required when `coda.v1.gc` is declared and the artifact carries GC metadata | Module root table, per-function stack maps, safepoint table, handle-table layout, barrier kind, and collector entry points. |
| 9 | Unwind metadata | Optional; required when `coda.v1.exceptions` is declared and the artifact carries unwind metadata | Unwind tables, personality references, landing-pad table, exception type table, and cleanup actions. |
| 10 | Debug metadata | Optional; required only when the debug option selects debug metadata | Debug section table and the wire-to-code debug correspondence. |
| 11 | Component metadata | Required for a component target | Component identity tuple, WIT world, world version, world digest, and Canonical ABI revision. |
| 12 | Board metadata | Required for a board target | Board identity, board block, vector table, startup, interrupt map, and raw flash layout. |
| 13 | Dynamic metadata | Optional; required when `coda.v1.dynamic` is declared and the artifact has dynamic symbols or relocations | Dynamic symbol table, version references, and dynamic relocation metadata. |
| 14 | ABI extension records | Optional; required when any ABI extension flag is set | The `CABX` records for the extension types present in the artifact. |

A summary record is a kind 1 checked-interface payload with a summary record
type; its summary digest is the summary identity. No separate LYRA kind is
introduced for summaries in version 1.0.

Bit 0 of the flags word means required. All other flag bits are zero.
Kind 1 must be present with flags 1 and nonempty contents. Kinds 2 through 7
and 8 through 14 are optional at the container level; the required bit is set
when the artifact's declared feature set, target profile, or debug option makes
the payload mandatory. Kind 8 is required for a module that declares
`coda.v1.gc` and carries GC metadata, kind 9 for a module that declares
`coda.v1.exceptions` and carries unwind metadata, kind 10 only when the debug
option selects debug metadata, kind 11 for a component target, kind 12 for a
board target, kind 13 for a module that declares `coda.v1.dynamic` and carries
dynamic metadata, and kind 14 for an artifact whose ABI version record sets an
extension flag. A kind whose feature is not used is absent. Kinds strictly
increase. Payloads follow in index order with no gaps, overlap, or trailing
data. There is no compression in version 1.0. Both length fields must agree. A
section is capped at 256 MiB and the whole file at 1 GiB.
All arithmetic and lengths are checked before allocation or slicing. A
compression flag bit is not defined in version 1.0; a 1.0 reader rejects a
nonzero flag bit other than the required bit 0. Compression is a storage-layer
or upper-cache responsibility and may be introduced only by a future container
minor with unchanged framing or by a separate content codec. A section digest
is over its stored bytes, not over a decompressed form; a compression layer is
verified separately before a section is decoded.

Another major version is rejected. Reserved bits are rejected. An unknown
required kind is rejected. A higher minor is accepted only for additive
optional kinds with unchanged framing. Bounds are checked even for
skipped kinds. The digest of every consumed section is verified before
decoding. A missing, invalid, or unsupported demanded payload cannot
satisfy a query. Section codecs carry independent pinned versions.
Untrusted hashes never certify a type, proof, or executable. Require
independent checking or a trusted local producer. No remote native cache
trust is granted by default. The container is kept out of executables.

For Coda, kind 4 carries a Wire v1 binary module and not Wire v0 JSON.
Kind 5 carries a target object or a Wasm module produced from the v1
module. Kind 6 carries the source map described in section 5. Kind 7
carries the ordered dependency observations that also appear in the v1
cache key. Kind 8 carries GC metadata, kind 9 carries unwind metadata, kind
10 carries debug metadata, kind 11 carries component metadata, kind 12
carries board metadata, kind 13 carries dynamic metadata, and kind 14 carries
the `CABX` ABI extension records. The kind 4 payload is still verified by the
Wire v1 reader; the container digest is an integrity check, not a type check.
A v1 module inside kind 4 must be self-contained enough to verify without the
container, because the container does not add semantic information. The
metadata kinds 8 through 14 are not executable code and do not replace the
Wire v1 verifier or the target object reader. Their digests are part of the
artifact identity and of the v1 cache key.

## 5. Source maps

Debug information and source maps travel in artifact sections, not in the
core executable semantics of Wire v1. A source map is kind 6, and debug
metadata is kind 10. Core debug records are the Wire v1 module section 17
records of the wire format and have no effect, instruction, or trap. A source
map and debug metadata are optional. Stripping them does not change the Wire
v1 module, its verification result, or its execution. A source map and debug
metadata are untrusted input.

Coda source map codec 1 has this payload layout. All integers are
unsigned little endian:

1. Four ASCII bytes `CSM1`.
2. u8 wire major, u8 wire minor.
3. u8 flags, which must be zero in codec 1.
4. u8 reserved, which must be zero in codec 1.
5. u32 file count.
6. u32 entry count.
7. 32-byte SHA-256 of the complete canonical v1 target identity sequence.
8. 32-byte SHA-256 of the Wire v1 binary module bytes.

The file table follows in ascending file id order. Each file record is:

* u32 file id, zero through file count minus one.
* u32 path length.
* UTF-8 path bytes. The path is relative to a logical root, uses `/` as
  the separator, contains no NUL, no empty segment, no `.` segment, and
  no `..` segment, and does not begin with `/`. A checkout path is never
  stored.
* 32-byte SHA-256 of the source file bytes.
* u8 encoding: 0 for UTF-8 text, 1 for opaque bytes.

The mapping table follows in canonical order. Each mapping record is:

* u32 function index.
* u32 block index.
* u32 instruction index.
* u64 wire offset.
* u64 wire length.
* u32 file id.
* u64 source offset.
* u64 source length.
* u32 line, one-based, or zero when unknown.
* u32 column, one-based byte column, or zero when unknown.
* u8 kind: 0 whole instruction, 1 operand, 2 terminator, 3 block header,
  4 type, 5 function header, 6 symbol. Values 7 through 255 are reserved.

The canonical order is ascending by function index, block index,
instruction index, wire offset, then source offset. A source map must not
contain duplicate mapping records. Every wire range must lie inside the
Wire v1 module bytes. Every file id must exist. Every source range must
lie inside the referenced source file when the file bytes are available.
A line or column value that is present must be consistent with the source
offset. A path must not escape its logical root. A map whose magic,
version, flags, reserved field, target digest, module digest, bounds,
references, ordering, or trailing bytes are invalid is rejected.

The target descriptor digest and module digest bind the map to one
module. A map for a different target or a different module is a mismatch.
A source map never influences verification, optimization, or execution.
A tool that uses a source map for diagnostics must treat its ranges as
claims and must not use them to authorize execution.

Wire v0 has no source map. A v0 module may be converted to v1 and then
receive a kind 6 map for the v1 module. The v0 JSON bytes are not mapped
by a v1 source map.

## 6. Compatibility

Compatibility is judged from the old client's viewpoint. A tightened
guarantee is compatible; a weakened guarantee is a break. The following
rules apply.

* Wire v0 and Wire v1 readers coexist. A v0 reader rejects v1. A v1
  reader rejects v0 unless an explicit compatibility mode is selected.
  A v0 compatibility mode reports v0 results with a v0 tag and keeps v0
  limits and diagnostics.
* A Wire v1 module is compatible only with the same major and minor, the
  complete target descriptor identity, the same target feature set and
  feature-dispatch mode, the same memory profile, and a feature set that the
  reader understands. The feature set is the closed thirty-flag set. An
  unknown required feature is rejected. A newer minor is rejected unless a
  future specification defines an explicit compatibility mode.
* An artifact container is compatible only within major 1. A higher minor
  is accepted only for additive optional kinds with unchanged framing.
  A target descriptor mismatch is a miss. Reserved bits and unknown
  required kinds are rejected. A missing required payload cannot satisfy
  a query. Kinds 8 through 14 follow the same rule: a reader that does not
  understand an optional kind skips it after checking its bounds, and a reader
  that sees an unknown required kind rejects the container.
* A v1 module may be stored in kind 4 and its code in kind 5. A consumer
  that changes the target descriptor, memory profile, feature set, or
  codec version must treat the old entry as a miss and recompute. The same
  applies to a change in the target feature set, feature-dispatch mode,
  component identity, board identity, or any of kinds 8 through 14.
* The v1 cache key includes the wire version, target descriptor identity
  with its complete sequence and target feature set (including the component
  identity tuple and board identity when applicable), internal ABI version,
  42-byte ABI version record, ABI extension flags and `CABX` records,
  memory profile, module feature set, source edition, artifact container and
  section codec versions for kinds 1 through 14, query kind, query schema,
  compiler semantics, package nominal identity and version, module declaration
  identity, function identity and signature, effect row and allowances,
  feature variant set, dispatch table, resource contract, body identity,
  resolved call indices, summary identity, SCC or declaration-group identity,
  options, layout identity, proof identity, GC, unwind, dynamic, debug,
  component, and board metadata identities, retention class, and ordered
  observations. A change to any of these invalidates the dependent entry. A
  v0 cache entry is not a v1 cache entry.
* The 42-byte `CABI` ABI version record is compatible only when the record
  format version, internal ABI version, wire major and minor, target
  descriptor digest, and 16-bit ABI extension flags match the consumer. The
  `CABX` extension records are compatible only when the extension format
  version, extension type, flags, length, and payload digest match. A missing
  record, a flag without its record, or a record without its flag is rejected
  with V735.
* A consumer that changes the ABI extension flags, the ABI extension record
  format, or the GC, unwind, dynamic, debug, component, board, or
  feature-dispatch metadata treats the old entry as a miss and revalidates the
  object or artifact. The internal ABI version remains 1; a change to the
  physical contract of an extension requires a new internal ABI version and a
  new wire version or convention.
* A feature variant, dispatch table, feature check, or runtime feature mask is
  compatible only when the target descriptor feature-dispatch mode and the
  variant feature sets match. A link that mixes feature variants without a
  guard or dispatch edge is rejected with V732. A dispatch table with no
  matching variant traps with T33.
* Coda type equivalence is structural, but checked interface and artifact
  identity retain the source package's nominal identity and version. A
  consumer that changes a package version treats the dependent entry as a
  miss even when the expanded type is unchanged. Module declarations, effect
  rows, and ABI extension records are part of the retained identity.
* A cache hit must produce byte-identical output to a cold build. Cold,
  warm, and post-eviction results must agree. A changed proof rechecks
  its evidence and invalidates a client only when the client observed a
  changed result.
* The v0 Wasm output is frozen. A v1 backend with the v0 output
  compatibility profile must reproduce the v0 bytes for a v0 module.
  General v1 output is validated Core Wasm and is not required to be
  byte-identical to v0 output.
* Diagnostic wording is not frozen. Diagnostic codes, offsets for v0, V
  codes for v1, and T codes for traps are stable within their version.
* Limits are normative. A v0 reader keeps its v0 limits. A v1 reader uses
  v1 limits. A local limit may be lower than a hard limit, but it must
  reject with a V8xx code and must not truncate or reinterpret input.
* LYRA 1.0 defines no compression. A 1.0 artifact with a nonzero compression
  flag bit or a compression layer is rejected. Compression may be added only
  by a future container minor with unchanged framing or by a separate content
  codec, and the cache key records the container minor and section codec
  version.
* Untrusted input, remote cache entries, and sandboxed outputs remain
  untrusted after a digest or version check. A digest match establishes byte
  identity only; the consumer still decodes and verifies the payload with its
  own reader. No remote native cache trust is granted by default.

The following table classifies changes from the old client's viewpoint. A
weakened guarantee is breaking; a strengthened guarantee is compatible.

| Change | Classification | Required action |
| --- | --- | --- |
| Add an effect to an existing external boundary or function contract. | Major (ABI break). | New wire version or feature; old callers need the added handling; recheck bindings. |
| Change a computation rule, evaluation order, trap condition, or proof rule. | Major. | New wire version; recheck proofs and evidence. |
| Reduce a guaranteed upper bound (for example a tighter resource bound). | Compatible. | Existing budgets still hold; no client change. |
| Increase a guaranteed upper bound or weaken a guarantee. | Major. | New wire version; old clients may violate the weaker guarantee. |
| Add a variant or option to a closed choice. | Major. | New wire version; closed sums and exhaustive switches break. |
| Add a candidate to an optimization, inline, LTO, or specialization choice. | Review. | The selection may change; recheck determinism and cache identity. |
| Change an external layout. | ABI break. | New target descriptor identity and internal ABI version; regenerate bindings and headers. |
| Change the internal ABI version. | ABI break. | New wire version or new convention or feature; regenerate objects and caches. |
| Add a feature flag to the closed v1 set. | Major. | New wire version; old readers reject the unknown feature with V116 or V102. |
| Remove a feature flag from the closed v1 set. | Major. | New wire version; old modules become invalid and must be migrated. |
| Add or change an ABI extension flag or `CABX` extension type. | ABI break. | New internal ABI version and wire version or convention; regenerate objects and caches. |
| Change the format version or payload digest of an ABI extension record. | ABI break or miss for the affected extension. | New extension format version or internal ABI version; revalidate the object and cache. |
| Change the complete target identity sequence or a descriptor field. | Module identity and cache miss; an ABI-visible change is an ABI break. | New target descriptor identity; regenerate code and caches. |
| Change the target feature set or feature-dispatch mode. | Module identity and cache miss; an ABI-visible change is an ABI break. | New target descriptor identity; regenerate code and caches. |
| Change the component identity tuple, WIT world, or Canonical ABI revision. | Module identity and cache miss; an incompatible change is a component ABI break. | New target descriptor identity and component metadata; revalidate the component. |
| Change the board block or board identity. | Module identity and cache miss; an ABI-visible change is a board ABI break. | New target descriptor identity and board metadata; regenerate the image. |
| Change the GC, unwind, dynamic, debug, or feature-dispatch model or metadata. | Module identity and cache miss; an ABI-visible change is an ABI break. | New target descriptor identity or ABI extension version; revalidate metadata. |
| Add or change a feature variant, dispatch table entry, or feature check. | Review. | The selection may change; recheck determinism and cache identity. |
| Add or change a resource contract field or the `par` composition. | Major. | New wire version; recheck bounds, resource checks, and caches. |
| Change a container minor. | Compatible only for additive optional kinds with unchanged framing; otherwise major. | Update the reader and cache identity. |
| Add an optional LYRA section kind in a higher minor. | Compatible. | Update the reader; an old reader skips the optional kind after checking bounds. |
| Add a required LYRA section kind or change container framing. | Major. | New container major; old readers reject the required kind. |
| Introduce LYRA compression. | Compatible only with unchanged framing and an explicit codec; otherwise major. | Update the reader and cache identity; verify the compression layer separately. |
| Change a section codec version. | Miss for that kind; an incompatible codec change requires a new kind or container major. | Recompute and revalidate the section. |
| Change a target descriptor. | Module identity and cache miss; an ABI-visible layout or convention change is an ABI break. | New module identity; regenerate code. |
| Change an untrusted input validation rule to accept more input. | Major when it weakens a guarantee; otherwise compatible. | Recheck the verifier, security boundary, and cache identity. |
| Change the remote cache trust policy. | Review; no trust is granted by default. | Define an explicit policy, pin the producer, verify the digest, and still run the verifier. |
| Change a sandbox boundary to grant more ambient access. | Major when it weakens isolation; otherwise compatible. | Recheck the host enforcement and fail closed. |
| Change the source edition. | Source-level compatibility; a source edition change does not change the Wire format. | Recheck source rules and migration. |
| Change the compiler version. | Compatible when the observable semantics and the internal ABI version are unchanged. | Reuse objects only when the internal ABI version matches. |
| Change the library or interface version. | Binding-level compatibility; a change in a binding record is a miss. | Recheck the binding record and library version. |

The axes are separate: a source edition change is a frontend concern, a
compiler change is an implementation concern, a library or interface change is
a binding concern, an internal ABI change is a binary concern, and an IR
exchange format change is a Wire version or feature concern. An ABI extension
change is an internal ABI and object-identity concern, a target feature or
feature-dispatch change is a target identity concern, and a component or board
change is a target-profile identity concern. A cache hit never crosses a
target, ABI, feature, or metadata mismatch.

An incompatible change requires an explicit major transition and a
resolved-source migration with before and after checks. An ordinary build
does not perform an implicit rewrite. An unsupported input fails before
interpretation.

## 7. Untrusted input validation

Every input is untrusted until validated. This includes Wire v0 JSON,
Wire v1 text, Wire v1 binary, LYRA containers, target descriptors,
memory profiles, feature sets, effect rows and allowances, module declaration
tables, feature variants, dispatch tables, runtime feature masks, resource
contracts, source maps, core debug records, GC, unwind, dynamic, component,
and board metadata, ABI version records, `CABX` ABI extension records,
dependency observations, cache keys, cache objects, option sets, and session
handles.

Validation occurs before use:

* Check all lengths, offsets, counts, and arithmetic before allocating,
  slicing, or indexing. Reject overflow and out-of-range values.
* Check UTF-8 and identifier rules. Check that names are in the closed
  identifier grammar and within 96 bytes.
* Check versions, majors, minors, features, target descriptors, target feature
  sets, feature-dispatch modes, memory profiles, address spaces, calling
  conventions, and object formats against the closed sets. Check the complete
  target identity sequence, the component block, the board block, and the
  internal ABI version.
* Check section order, section count, reserved bits, kind order, required
  flags, payload order, gaps, overlaps, trailing data, stored length,
  expanded length, and digest before decoding a payload.
* Check the Wire v1 module structure: module header, target descriptor,
  memory profile, type aliases, globals, imports, exports, functions,
  blocks, terminators, SSA dominance, edge arity and types, instruction
  operands, result types, effects, state linearity, memory permissions,
  atomics, orderings, conversions, trap codes, and resource limits. Check
  effect rows, row variables, allowances, operation items, token images,
  feature variants, dispatch tables, feature checks, resource contract fields
  including `max_ops`, `max_live_heap`, `max_suspensions`, and `par`, and the
  new module declarations and tables.
* Check the ABI version record and every `CABX` extension record: magic,
  format version, internal ABI version, wire version, target descriptor
  digest, flags, extension type, payload length, payload digest, and the
  matching metadata record. Reject a flag without its record or a record
  without its flag with V735.
* Check the Wire v0 module with the v0 rules: JSON structure, names,
  numbers, instructions, arity, value indices, exports, and limits.
* Check source maps against the module, target descriptor, file ids,
  ranges, paths, ordering, and digests. Check debug metadata, GC metadata,
  unwind metadata, dynamic metadata, component metadata, and board metadata
  against their target, module, and feature identities before use.
* Check cache keys and cache objects by recomputing their key and digest
  and by verifying the referenced module or object before use.

A verifier rejection precedes execution and has no execution trace. A
malformed input is rejected; it is not partially executed. An invalid
cache entry is a miss or a rejection, never a semantic result. An invalid
source map, debug record, GC metadata record, unwind metadata record,
dynamic metadata record, component metadata record, board metadata record, or
ABI extension record is rejected without affecting the Wire v1 module. A
missing, invalid, or unsupported demanded container payload cannot satisfy a
query. A section that is skipped for an optional kind still has its bounds
checked. A runtime feature mask is target state and is validated before a
feature check uses it; an unsupported mask cannot authorize a variant.

The v0 reader reports P1-P9. The v1 verifier reports V codes. Runtime
traps report T codes. A reader that encounters an unknown diagnostic code
is outside the normative behavior of this specification. A diagnostic
does not itself establish that an executable is safe.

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
