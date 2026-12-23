# Sessions, caching, and artifact storage

Status: normative for the current v0 native session library and for the
v1 session architecture. The v0 API is frozen as implemented. The v1 API
is a new architecture with distinct names, distinct status values, and
content-addressed storage. The two APIs do not alias each other.

## 1. Session model

A session is a long-lived incremental compilation context. A session owns
a published module generation, a fragment cache, counters, and a rollback
snapshot. A v0 session owns a published model, a published Wasm module,
four counters, and a FIFO fragment cache. A v1 session owns a published
generation manifest, content objects, counters, and leases. In both
models a failed update preserves the published state, and staging is not
part of the published state.

The v0 session is a single-process library. The caller allocates one
workspace with `session_workspace 0`. The caller owns the input buffer.
An update consumes its input synchronously and keeps its own source copy.
The session does not write the input window during start, reset, or
replace. Only the caller writes that window during updates.
`session_save` writes the published module over the input window
explicitly.

The v0 build order is:

```
coda/wire.lr
coda/native/session_wire.lr
coda/native/index.lr
coda/native/order.lr
coda/native/instructions.lr
coda/native/module.lr
coda/native/session_verify.lr
coda/native/session_cache.lr
coda/native/session_module.lr
coda/native/session.lr
coda/native/session_edit.lr
optional coda/native/session_replace.lr
caller source with its own main
```

The one-shot verifier and compiler files `verify.lr` and `main.lr` are
not part of a session build. The recoverable session reader returns
status values instead of trapping. The C0 source limit for a session
build is 81,919 bytes. A session build needs no host imports.

## 2. v0 API

All v0 calls take the workspace `b` returned by `session_workspace 0`.
`input` is a byte buffer containing Wire v0 JSON, and `offset` and
`length` are its zero-based range.

| Call | Arguments | Return | Operation |
| --- | --- | --- | --- |
| `session_workspace` | `0` | workspace bytes | Allocate the 862,800-byte workspace once. Install the vocabulary and Wasm header. |
| `session_start` | `b limit input offset length` | `0`, `1`, or `2` | Cold build. Reset the cache after a successful stage. Clamp the cache limit to 24 bits. |
| `session_reset` | `b input offset length` | `0`, `1`, `2`, or `3` | Replace the published module using reuse, an in-place function patch, or an unchanged keep. |
| `session_replace` | `b input offset length` | `0`, `1`, `2`, or `3` | Replace one function by decoded name through the full path. |
| `session_rebuild` | `b` | `0`, `1`, or `3` | Recompile the published source with reuse. |
| `session_size` | `b` | `u32` | Published Wasm length. Initially zero. |
| `session_emit` | `b` | `0` | Write the published module to standard output without allocating. |
| `session_rebuilt` | `b` | `u32` | Number of cache misses in the published build. |
| `session_reused` | `b` | `u32` | Number of cache hits in the published build. |
| `session_omitted` | `b` | `u32` | Number of dead functions not emitted. |
| `session_cached` | `b` | `u32` | Number of retained cache entries. |
| `session_current` | `b` | bytes | Fresh copy of the published Wasm module. |
| `session_snapshot` | `b` | `(bytes, u32, u32, u32)` | Fresh copy of the module plus rebuilt, reused, and dead-function counts. |
| `session_input` | `b` | `u32` | Start offset of the input window, 108,016. |
| `session_capacity` | `b` | `u32` | Capacity of the input window, 108,000. |
| `session_save` | `b` | `u32` | Copy the module into the input window and return its length, or zero if the module is empty or larger than the window. |
| `session_matches` | `b length` | bool | Whether the input window contains the current module at the supplied length. |

The status values are per call, not a uniform status for every function.
The update calls are `session_start`, `session_reset`, `session_replace`,
and `session_rebuild`; only these return the 0-through-3 update status.
`session_start` returns 0 on success, 1 for invalid Wire, and 2 for an
invalid input range. It never returns 3 because it does not require a
previous model. `session_reset` returns 3 when no model exists, 2 for an
invalid range, 1 for a full-path rejection, and 0 on success.
`session_replace` returns 3 when no model or no replacement target exists,
2 for an invalid range or an oversized splice, 1 for invalid Wire or a
replacement that does not parse as one function object optionally followed
by whitespace, and 0 on success.
`session_rebuild` returns 3 when no model exists, 1 for a stage failure,
and 0 on success; it has no range argument and never returns 2.

`session_emit` returns 0 and writes the module to standard output. When
the published length is zero it writes nothing. `session_size`,
`session_emit`, the four counter calls, `session_current`,
`session_snapshot`, `session_input`, `session_capacity`, `session_save`,
and `session_matches` do not return the 0-through-3 update status.
These update calls produce no diagnostics and no module output. Only
`session_emit` writes module output.

`session_current` allocates a fresh buffer and copies the published
module. A zero-length module yields an empty buffer. The returned buffer
is mutable and independent of the session; later updates do not change
it. `session_snapshot` returns a fresh copy and the current rebuilt,
reused, and dead-function counters. It has the same independence rule.

`session_save` returns 0 when the published module is empty or larger
than the 108,000-byte input window. Otherwise it copies the module over
the input window and returns the module length. `session_matches` returns
false when the supplied length is zero, exceeds the input window, differs
from the published length, or when any byte differs. The caller may write
the input window during updates; the session itself does not write that
window except through `session_save`.

The cache limit is set only by `session_start`. `session_reset`,
`session_replace`, and `session_rebuild` do not change it. The reference
value is 4,096. Zero disables caching. The limit is stored in 24 bits and
is clamped to 16,777,215. A cache limit of zero uses the standalone
preparation path and never settles.

## 3. v0 counters

The published counters are set by the publish step:

* `session_rebuilt` is the number of cache misses, which is the number of
  live fragments encoded during the build.
* `session_reused` is the number of live functions minus the number of
  rebuilt functions.
* `session_omitted` is the total function count minus the live function
  count.
* `session_cached` is the number of entries retained by the commit step.

A cold build with a positive limit starts with an empty cache and
therefore misses every live function. A cold build with limit zero
reports rebuilt equal to the live function count, reused equal to zero,
cached equal to zero, and never settles. An unchanged settled reset
reports rebuilt equal to zero and reused equal to the live function
count, changes neither the module nor the cache, and keeps the existing
dead-function count. A dead-function-only in-place edit also takes the
unchanged path and reports the same counters. A live-function in-place
edit reports rebuilt equal to zero when the edited function hits the
cache and equal to one when it misses; reused is the live count minus
rebuilt. The cached count is bounded by both the limit and the 234,984
byte cache capacity.

## 4. v0 cache key and eviction

A v0 cache entry consists of four 24-bit cells for the source block
pointer and bucket link, the bucket pointer, the key size, and the
fragment size, followed by the key bytes and the fragment bytes.

The key bytes are:

1. The decoded function name followed by NUL.
2. The arity as one byte.
3. The `ret` value index as two little-endian bytes.
4. For each instruction, one tag byte and its payload:
   * `const` tag 65, followed by the value as four little-endian bytes.
   * `call` tag 16, followed by the decoded target name and NUL, the
     final Wasm function index as two little-endian bytes, the target
     arity as one byte, and each argument value index as two
     little-endian bytes.
   * `add`, `sub`, and `mul` tags 106, 107, and 108, each followed by its
     two operand value indices as two little-endian bytes each.

The bucket is `hash * 37 + byte`, reduced modulo 2,048. The hash selects
only a bucket. Equality compares the complete key bytes. A callee body
edit that does not change the callee's final function index leaves the
caller's key unchanged, so callers can hit. A callee renumbering caused
by dead-function removal or function insertion changes the caller's key
and invalidates it.

All live-function lookups complete before insertion and FIFO eviction.
A hit does not change insertion order. Eviction removes the oldest
entries from the front until both the entry limit and the 234,984-byte
capacity are satisfied. New misses are appended from the pending area.
If discarding every old entry still leaves the pending entries above the
limit, the commit skips entries from the front of the pending area and
appends the remainder; `session_cached` is the retained count after the
skip. A commit settles the cache only when it performs neither eviction
nor a skip. A hit-only build settles. A build with limit zero never
settles. An eviction or a skip prevents settlement.

A settled session that receives the byte-identical published source
reports rebuilt equal to zero and reused equal to the live count without
rescanning. `session_rebuild` always recompiles the published source and
consults the cache. A settled session still attempts an in-place edit
when the input differs from the model inside one function object. Other
differences take the full path.

## 5. v0 in-place edit, fallback, and rollback

An in-place edit is attempted only by the settled path of
`session_reset`. `session_replace` and `session_rebuild` always use the
full path. The in-place edit conditions are:

1. The previous build's staging area is current.
2. The first difference is after the module opening brace.
3. One enclosing function object contains every difference; the bytes
   before and after that object match the model; the object may be longer
   or shorter.
4. The new object decodes to the same symbol and the same arity.
5. Every name in the new object resolves to an existing symbol.
6. The new object ends where the input ends.
7. Every callee is already live.
8. The encoded call sequence names the same function indices in the same
   order.
9. The code section size keeps its LEB128 width.

If any condition fails, the session falls back to the full path before
changing the cache, module, or model. The in-place edit itself never
rejects an update; only the full path rejects input. An edit to exports,
an edit spanning several objects, an input that only extends or truncates
the model, a new callee, and a code section size that needs another
LEB128 byte all take the full path. Replacement always takes the full
path.

On success, the edited function's body entry is overwritten with the new
encoding. Later code entries are moved, and the code section size is
updated. Other live functions are not read, indexed, or encoded again. A
dead-function edit does not change the module and reports the same
counters as an unchanged reset. When the object length changes, the
session moves the rest of staging and its final NUL, copies the rest of
the input into the model, and shifts declaration offsets behind the
object. This adds two passes over the bytes after the object and a scan
of every symbol and declaration offset. A resized body moves later code
entries.

A failed update, including a failed restart, preserves the published
model, module, counters, and FIFO. Staging may be discarded. A full-path
failure occurs before the model, module, or cache is changed.
`session_start` resets the cache only after the stage succeeds, so a
rejected restart keeps the old cache. A full path with cold set resets
the cache; `session_reset`, `session_replace`, and `session_rebuild` use
the existing cache. `session_replace` reads the replacement into staging,
splices it into a pending copy of the model, and then validates and
compiles the complete source. A splice larger than 108,000 bytes returns
status 2.

## 6. v0 limits and differential behavior

| Item | Value |
| --- | --- |
| Workspace | 862,800 bytes. |
| Input window | 108,000 bytes starting at 108,016. |
| Model | 108,000 bytes. |
| Module reservation | 120,000 bytes. |
| Pending and splice area | 108,000 bytes. |
| Cache area | 234,984 bytes. |
| Cache buckets | 2,048. |
| Cache limit | 24 bits, clamped to 16,777,215. |
| Distinct names | 3,000. |
| Symbol slots | 4,096. |
| Live-function queue | 3,000 entries. |
| Session instances per process | One. |
| Caller arena budget after the workspace | 120,240 bytes. |

The arena does not free allocations. The native runtime can trap on
exhausted runtime fuel or allocation. Such a process is discarded. These
native runtime limits are separate from recoverable Wire rejection and
from the Coda scalar execution fuel. The v0 differential suite sends every
input from the 94 Wire cases and the 36 Wire inputs among the native cases
to both the standalone compiler and the session probe. For an accepted
input of at most 108,000 bytes, the probe must emit the same Wasm bytes.
Every other input must yield a single `R`, including inputs larger than
108,000 bytes that the standalone compiler accepts in its 819,200-byte
buffer. The probe's warm pass calls `session_rebuild`; cold and warm bytes
must agree and the warm rebuild count must be zero.

## 7. v1 session architecture

A v1 session is a content-addressed incremental compilation context. It
owns a published generation manifest, immutable content objects, a
fragment cache, counters, a rollback snapshot, and leases. The v1 API is
separate from the v0 API, is versioned separately, and uses the following
names:

| Call | Arguments | Return | Operation |
| --- | --- | --- | --- |
| `session_v1_open` | target descriptor, memory profile, feature set, options, storage root | `(status, session)` | Create a session with no published generation. |
| `session_v1_update` | session, input kind, input bytes, options | status | Verify, compile, and stage a new complete generation; publish only through `session_v1_publish`. |
| `session_v1_query` | session, query kind, query identity, options | `(status, payload)` | Return a content object for a signature, evidence, body, summary, object, source-map, or metadata query. |
| `session_v1_snapshot` | session, generation | `(status, snapshot)` | Return an immutable snapshot of a published generation. |
| `session_v1_lease` | session, generation | `(status, lease)` | Acquire a lease that pins every object referenced by the generation. |
| `session_v1_release` | lease | status | Release one lease. |
| `session_v1_publish` | session, generation | status | Atomically publish a complete generation after validation. |
| `session_v1_evict` | session, budget | status | Evict unleased recomputable entries within the budget. |
| `session_v1_close` | session | status | Release session-owned resources after all leases end. |

The v1 status values are:

* 0: success.
* 1: rejected input. The accompanying diagnostic is a V code with a
  location; no published generation changes.
* 2: invalid range, capacity, or resource limit. The input is not
  truncated or reinterpreted.
* 3: missing session, generation, target, or lease.

A v1 update reads its input, verifies the complete module, computes or
restores content fragments, and stages a complete generation. A separate
`session_v1_publish` installs the staged generation atomically. A failed
verification, a failed pass validation, a failed resource check, or a
failed atomic install leaves the previous published generation, counters,
cache, and leases unchanged. Staging is not part of the published state.
A required failed validation blocks publication. An optional rejected
rewrite retains the last checked body.

The v1 published state is a generation manifest with a generation number.
A stale writer cannot replace a newer manifest. A reader acquires a lease
atomically with selection, and all referenced objects stay pinned until
the last lease ends. Temporary writes are validated and flushed before
atomic installation. After an interruption, the old or new complete
generation is retained. Unreferenced temporary data is reclaimed on
restart.

The v1 counters are:

* `rebuilt`: content fragments regenerated in the committed generation.
* `reused`: content fragments restored from the cache.
* `dead`: functions removed from the committed generation by reachability
  from the selected roots.
* `cached`: content entries retained after the commit.
* `bytes`: unique stored bytes referenced by the committed generation.

## 8. v1 cache key

The v1 cache key is a canonical tagged length-delimited byte string with
ordered fields. The key includes:

1. The wire version: major and minor.
2. The complete target descriptor digest: SHA-256 of the canonical v1 target
   identity sequence of `target-descriptor.md` section 10. The sequence covers
   the target triple, default C ABI, endianness, pointer width, sorted declared
   target features, internal ABI version, object format, relocation model,
   code model, stack alignment, maximum alignment, freestanding flag, dynamic
   linking model, dynamic loader, symbol versioning model, unwind model, GC
   model, debug model, feature-dispatch mode, Wasm profile, the component
   identity tuple, and the board block. For a component target, the component
   identity tuple of the target descriptor digest, the WIT world content
   digest, the WIT world version, and the Canonical ABI revision is part of
   this field. For a board target, the board identity and board block are part
   of this field. The target feature set and the descriptor's feature-dispatch
   mode are therefore distinct from the module feature set in field 4.
3. The memory profile: model name, allow flags, and thread scope.
4. The module feature set: the sorted required feature names from the closed
   thirty-flag v1 feature set of `versioning-and-security.md` section 3. A
   module may declare a flag it does not use; the declared flag remains part
   of the module identity. The module feature set is distinct from the target
   feature set in field 2.
5. The query kind and query schema version: signature, evidence, body,
   summary, object, source map, or artifact metadata for a GC, unwind, debug,
   component, board, dynamic, or ABI extension record.
6. The compiler semantics: tool identity, pass pipeline identity, and
   checker revision.
7. The logical origin: module or package identity, normalized relative to
   a logical root. The package nominal identity and version that the query
   depends on are included. The module declaration identity and the declaration
   table digests are included: effect declarations with their kind, token
   image, type parameters, parameters, and result; region declarations;
   exception declarations; thread-local declarations; dynamic import and
   dynamic export declarations; dispatch declarations; and core debug records.
   A checkout path is never part of the key.
8. The function identity and signature: module symbol, parameter types,
   result types, calling convention, and effect row. The effect row records
   its built-in tokens, parameterized operation items (`fail<T>`, `throw<T>`,
   `state<@r>`, and declared `@op<T...>`), tail variables, allowances, and
   token images. The function identity also records the row binders, the
   `requires` feature set, the `unwind` pad identity, the feature variant set
   and dispatch table entries with their feature predicates, body identities,
   and priorities, and the resource contract fields `max_alloc_calls`,
   `max_alloc_bytes`, `max_stack_bytes`, `max_work`, `max_suspensions`,
   `max_ops`, and `max_live_heap`, including the `par` composition. The
   function identity records the GC root and stack-map identity, the exception
   landing-pad and cleanup identity, the dynamic symbol identity, and the core
   debug record identity attached to the function.
9. The body identity: the content digest of the canonical v1 body bytes.
10. The resolved call indices: the ordered final function indices of every
    direct and indirect call target, together with the callee identities. The
    field records the dynamic import identity for a dynamic call and the
    dispatch variant identity for a feature-dispatched call.
11. The option set: optimization profile, selected LTO profile, whether full
    LTO was explicitly requested, deterministic work and growth budgets, and
    any query-specific option. The field records the debug option and debug
    model, the feature-dispatch option, the selected GC, unwind, dynamic,
    component, and board metadata options, and any local memory, cache, work,
    or storage limit.
12. The ordered input observations: every input read, with its kind,
    logical path, content digest, and success or failure status. This list
    includes unsuccessful lookups, searched scopes, selected dictionaries,
    rule budgets, and grammar identities when they were read. It also records
    reads of the target descriptor, declaration tables, feature variant sets,
    dispatch tables, and GC, unwind, dynamic, debug, component, and board
    metadata.
13. The layout identity when a query depends on layout. The field covers the
    layout of vector and mask types, arbitrary-width integers, `f128`, `fin`
    and range types, slice, span, owned-span, `vec`, and tuple forms, GC
    references, channels, exceptions, handlers and continuations, thread,
    task, and future handles, module handles, `poll<T>`, and
    `channel_result<T>`, together with niche layout and the target layout
    overrides.
14. The proof or evidence identity when a query depends on proof. The field
    covers the translation-validation proof record, the feature contract, the
    cleanup record, the GC, unwind, dynamic, and debug metadata identities,
    and the checked-interface evidence.
15. The source edition attached by the frontend, or an explicit absence
    marker.
16. The artifact container major and minor and the section codec version for
    every kind, from kind 1 through kind 14, that produced or will consume the
    result.
17. The internal ABI version, the 42-byte ABI version record digest, and the
    ABI extension identity. The record digest covers the `CABI` magic, record
    format version, internal ABI version, wire major and minor, target
    descriptor digest, and the 16-bit ABI extension flags. The extension
    identity records every present extension type (`dynamic`, `unwind`, `gc`,
    `debug`, `component`, `board`, and `feature_dispatch`), its format
    version, type, flags, payload length, and payload SHA-256 digest. The field
    also records the binding record digests. The GC, unwind, dynamic, debug,
    component, board, and feature-dispatch metadata digests are therefore part
    of the key through this field.
18. The summary identity when the query reads a published summary, together
    with a flag that distinguishes a summary read from an imported body. A
    body import also records the body identity and the summary identity that
    selected it. The summary record identity covers the function signature,
    effect row and allowances, resource contract, target feature set, feature
    variant set and dispatch table, exported roots, body digest, summary
    digest, and cost-model inputs, together with the GC, unwind, dynamic,
    exception, and debug metadata the summary depends on.
19. The strongly connected component (SCC) or declaration-group identity and
    its group digest when the query depends on mutually recursive
    declarations. The field covers declaration groups for effect, region,
    exception, dispatch, and debug tables and the groups formed by effect
    polymorphism and feature-variant specialization.
20. The retention class of the entry: `public_contract` for a checked
    interface or index, or `recomputable` for transparent definitions, IR,
    code, source maps, GC and unwind metadata, debug metadata, dynamic
    metadata, dependency observations, and other derived artifact sections.

An empty recorded input list and an unavailable trace are distinct key
values. Wall-clock time, worker order, and checkout path are never
semantic identity. The key uses a tagged length-delimited encoding so
that field boundaries are unambiguous. The cache key digest is SHA-256
over the canonical key bytes. A cache entry stores the key bytes and the
content object digest; the object digest is verified before decoding.

Signature, evidence, body, summary, object, source-map, and metadata keys are
separate. A changed proof rechecks its evidence. A client is invalidated
only when it observed a changed result, including a conversion result or
an imported inline body. An unchanged result fingerprint stops
propagation. An obsolete branch edge is replaced when its input changes.
Observed inputs are rechecked in order. Revisions are rechecked at
publication.

### 8.1 Summary, LTO, and specialization identity

The pass set remains the closed set of eleven passes. LTO is a build and link
layer that selects summaries and bodies under a deterministic budget; it is
not a new IR transform pass. `inline` and `reachability` may read a published
summary. A summary record contains the function signature, effect row with its
items and allowances, resource contract, target feature set, feature variant
set and dispatch table, exported roots, body digest, summary digest, and
cost-model inputs. The summary record also carries the identities of the new
types and instructions it covers, the GC root, barrier, and safepoint contract,
the unwind, landing-pad, and exception-table contract, the dynamic symbol and
versioning contract, and the core debug record identity. The summary digest is
the summary identity. A summary record is stored as a LYRA kind 1
checked-interface payload with a summary record type; no separate LYRA kind is
introduced in version 1.0. The summary record type is extended for the new
types, instructions, effect rows, feature variants, and metadata without a new
container kind.

The summary identity changes when a new type, instruction, effect row, row
allowance, feature variant, dispatch table, target feature set, resource
contract field, or GC, unwind, dynamic, exception, or debug metadata record
that the summary covers changes. A summary record that omits the identity of a
new type or instruction it describes is not a valid summary. The summary
record remains kind 1 and is covered by the kind 1 section digest.

A summary read is recorded separately from a body dependency. A query that
reads a summary without importing the body records the summary identity in
field 18 and does not add the body identity as a dependency. A query that
imports the body records both the body identity and the summary identity that
selected it. `inline` and `reachability` that use a summary record the summary
identity; a caller that imports an inline body records the callee body digest
and the summary identity used for the choice. A feature-dispatch selection
records the summary identity and the selected variant identity. A query that
reads GC, unwind, dynamic, exception, or debug metadata from a summary records
the metadata identity and does not add the body identity unless the body is
imported.

The LTO profile is one of `dev`, `release`, `size`, or `full` as build and
link profiles; their pass subsets and per-package budgets are defined by
the roadmap and integration documents. Full LTO is an explicit request and is
recorded in the option set; a build that does not request it does not use full
LTO. Deterministic work and growth budgets are assigned per package and are
recorded in the option set. A change to the selected profile, the summary
identity, the target feature set, the feature variant set, the dispatch table,
the resource contract, or the imported body invalidates the dependent entry.
The closed eleven-pass set and the LTO profiles are unchanged; the new types,
instructions, effect rows, and metadata are handled by the existing passes and
the existing summary and body records.

A specialization candidate is identified by its type arguments,
representation, operations, cleanup, effects, target feature set, and body
digest. The candidate identity also records the effect row and allowances,
the feature variant set, the dispatch table, the resource contract, and the GC,
unwind, and exception metadata that affect the specialization. Two candidates
may share a body only when those observations are identical and the function's
address is not observable; a function whose address is observable is not
shared. The candidate record and the body digest are part of the summary
identity and the cache key.

### 8.2 Nominal identity and package version

Coda type equivalence is structural. Structural equivalence does not erase the
source package's nominal identity: a checked interface, an artifact identity,
and the cache key retain the package nominal identity and version that the
query depends on. Field 7 records the package logical identity and version.
The core verifier compares expanded types; the binding layer and the checked
interface retain the nominal origin. A query that depends on a package version
misses when that version changes even when the expanded type is unchanged.
The module declaration identity in field 7 retains the effect, region,
exception, thread-local, dynamic import and export, dispatch, and debug
declarations, including their effect rows, token images, and declaration table
digests. A query that depends on a module declaration misses when that
declaration changes, even when every function body is unchanged.

The binding record and the ABI extension records are part of nominal and
artifact identity. A query that depends on a binding record or on a GC, unwind,
dynamic, debug, component, board, or feature-dispatch ABI extension record
misses when the record digest, the ABI extension flags, or the extension type
changes. The internal ABI version remains 1; the ABI extension flags and
records describe which extension metadata the artifact carries.

The v0 cache key and the v1 cache key are not interchangeable. A v0 key
has decoded names, arity, `ret`, opcodes, operands, call target names,
final Wasm indices, and target arities. A v1 key has the typed fields
listed above. A v1 session must not read a v0 cache entry, and a v0
session must not read a v1 content object as a v0 fragment.

## 9. v1 invalidation, eviction, and leases

A v1 entry is invalidated when any key field changes. A change to the
complete target descriptor identity, target feature set, target
feature-dispatch mode, memory profile, module feature set, query kind or
schema, compiler semantics, source edition, artifact container or section
codec version, internal ABI version, ABI version record, ABI extension flags,
ABI extension records, package nominal identity or version, module declaration
identity or declaration table digest, function signature, effect row or
allowance, feature variant set, dispatch table, resource contract, body
identity, resolved call indices, summary identity, SCC or declaration-group
identity, options, layout identity, proof identity, GC, unwind, dynamic,
debug, component, or board metadata identity, retention class, or an observed
input invalidates the dependent entry. A change to an unobserved input does
not. A changed callee body that does not change a caller's resolved call
indices and does not change the caller's body does not invalidate the caller's
body entry. A renumbering that changes a call index invalidates the caller. A
change to any function in a mutually recursive group invalidates the whole
group and recomputes the group's summaries and bodies together; a group
summary is not published from a partially updated group. A change to an effect
declaration, region declaration, exception declaration, dispatch declaration,
or debug record invalidates every query that depends on that declaration table
or on a function whose effect row or metadata refers to it. A summary read
that does not import a body does not add the body as a dependency, and a body
import adds both the body identity and the summary identity used to select it.

Eviction uses immutable content objects. The local budget counts unique
stored bytes including indexes and staged writes. The default budget is
512 MiB per workspace; zero disables persistence. Space is reserved
before writing. Eviction selects unleased entries in the `recomputable`
retention class first; only when no recomputable entry can satisfy the budget
does it select entries in the `public_contract` class. Within a class it
selects by oldest last committed use generation, then largest reclaimable byte
count, then ascending digest bytes. Use generations are updated at build
commit in stable query order. Shared-byte counts are recomputed after each
eviction. User outputs, lockfiles, active inputs, and bootstrap seeds are
never evicted. If no space remains, insertion is skipped and the build
finishes uncached. Eviction never changes the semantic result.

A lease pins every object referenced by the selected generation. The
lease is acquired atomically with selection. A referenced object cannot
be evicted until the last lease ends. A rollback snapshot is a retained
generation and is treated as referenced while it is retained. The
session keeps the previous complete generation available for rollback
until the new generation is published and the retention policy releases
it.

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
