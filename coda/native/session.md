# Native Coda sessions

## Build order

From the repository root, concatenate these files in order. Append one
caller with its own `main`. Use a private build directory D.

```
P=coda/native
Q=tests/compiler/coda-native
cat coda/wire.lyr "$P/session_wire.lyr" \
  "$P"/{index,order,instructions,module,session_verify}.lyr \
  "$P"/{session_cache,session_module,session,session_edit}.lyr > "$D/lib.lyr"
cat "$D/lib.lyr" "$P/session_replace.lyr" > "$D/checks.lyr"
cat "$D/checks.lyr" "$Q/lifecycle_fixtures.lyr" > "$D/lifecycle.lyr"
cat "$D/lifecycle.lyr" "$Q/session.lyr" > "$D/unit.lyr"
cat "$D/lifecycle.lyr" "$Q/session_reuse.lyr" > "$D/reuse.lyr"
cat "$D/checks.lyr" "$Q/session_bounds.lyr" > "$D/bounds.lyr"
cat "$D/checks.lyr" "$Q/session_capacity.lyr" > "$D/capacity.lyr"
cat "$D/checks.lyr" "$Q/edit_fixtures.lyr" > "$D/editing.lyr"
cat "$D/editing.lyr" "$Q/edit_paths.lyr" > "$D/paths.lyr"
cat "$D/paths.lyr" "$Q/session_edits.lyr" > "$D/edits.lyr"
cat "$D/paths.lyr" "$Q/session_shifts.lyr" > "$D/shifts.lyr"
cat "$D/paths.lyr" "$Q/session_bodies.lyr" > "$D/bodies.lyr"
cat "$D/editing.lyr" "$Q/session_moves.lyr" > "$D/moves.lyr"
cat "$D/checks.lyr" "$Q/session_limits.lyr" > "$D/large.lyr"
cat "$D/checks.lyr" "$Q/session_probe.lyr" > "$D/probe.lyr"
```

Suites that share helpers keep them in fixture files between checks.lyr
and their entry, so that each unit stays within the C0 source limit.

[coda.lyr](../../.x/coda.lyr) holds the same lists. Append
`session_replace.lyr` only to call `session_replace`. C0 once read
at most 81,919 source bytes, and the timed benchmark only fits without it.
Keep the [standalone compiler](README.md) unchanged. Leave out
`verify.lyr` and `main.lyr` in session builds. The one-shot verifier traps on
a rejected module. The recoverable reader supplies the same symbol layout
and `intern` for the shared indexer. The session needs no host imports.

## Calling the library

Allocate `let b := session_workspace 0;` once. Supply Wire v0 JSON as a
byte buffer, zero-based offset and byte count. Use one session per process.
An update consumes its input synchronously and keeps its own source copy.

| Call | Operation |
| --- | --- |
| `session_start b limit input offset length` | Build cold with a u32 limit |
| `session_reset b input offset length` | Replace the module with reuse, patch one function or keep it |
| `session_replace b input offset length` | Replace one function by decoded name |
| `session_rebuild b` | Recompile the published source with reuse |

Pass a complete function object to replace. Supply 4096 for the reference
cache limit. Zero selects the standalone preparation pass without caching.
Each call returns 0 on success, 1 for invalid Wire, 2 for an invalid range
or oversized candidate, or 3 for a missing session or replacement target.
A failed update, including a failed restart, preserves the published model,
module, counters and FIFO. Calls produce no diagnostics or module output.

* `session_size b` gives the published Wasm length, initially zero.
  `session_emit b` writes the module to stdout without allocating.
* `session_rebuilt b`, `session_reused b`, `session_omitted b` and
  `session_cached b` count misses, hits, dead functions and retained entries.
* `session_current b` copies the current Wasm into a fresh buffer.
  `session_snapshot b` returns `(module, rebuilt, reused, omitted)` with
  the same copy semantics. Lyren buffers are mutable. Editing a returned
  copy cannot affect the session, and later updates cannot change that copy.
* For generated input, write directly into `b` beginning at `session_input b`.
  Pass `b` and that offset as the input range. Only the caller writes this
  window during updates. Keep the length within `session_capacity b`.
* To retain a large snapshot without allocating, `session_save b` copies
  the module over the input window and returns its length, or zero if empty
  or too large. Check `session_matches b length` after subsequent updates.
  Supply edits in a separate buffer while retaining that window.

## Integration point and cost

The reader checks all declarations, including dead code. A replacement
must parse as exactly one object. The complete splice must also pass
validation, including existing calls to the edited function. Only then
does the session publish and compile the new source.

After `number_functions`, `session_sections` calls `prepare_cached` in
sorted order. Its `prepare_fragment` replaces the direct `encode_function`
call in `prepare_sections`. A hit restores the encoded instruction block
and its length. A miss runs the native encoder and stages the new key.
No hook needs adding to the standalone files.

Keys compare decoded names, arity, result, operations, operands and each
call's final Wasm index. Hashes only select a bucket. A callee edit can
reuse its callers while reindexing a target invalidates them. All lookups
finish before insertion and FIFO eviction. Hits keep their insertion order.
The module writer always regenerates sections, local declarations and
return instructions. Validation, indexing and assembly still scan the module.

A commit that evicts and skips nothing settles the cache: every live
fragment is retained. A build with only hits does too. Retention limit
zero never settles. Resubmitting the byte-identical published source to a
settled session would hit every fragment and change nothing. So
`session_reset` compares the input with the stored model and reports zero
rebuilt and every live function reused, without rescanning.

## Editing one function in place

[session_edit.lyr](session_edit.lyr) handles a settled reset whose input
differs from the model inside one function object. The comparison that
looks for an unchanged source also finds the first difference. The
enclosing function object must contain every difference, so the input
must end with the bytes that follow that object in the model. Whatever
lies between is the new object, which may be longer or shorter.

Staging still holds the last build's decoded source, symbols, blocks and
function indices. Only stage_input discards it. When the length changes,
the session first moves the rest of staging and its final NUL, so that
staging still mirrors the new source one byte later. Symbols behind the
object point at their moved names and bodies. The session then copies
the new object over the old one in staging and reads it with the
session reader. It must decode to the same symbol and arity, resolve
every name to an existing symbol and end where the input says. Each
callee must already be live, and the encoded calls must name the same
indices in the same order. The live set and every index then stay the
same, so every other live function would hit the cache. The edited
function is prepared and committed exactly as a full build would. Its
body entry is written over the old one. The code section comes last, so
a body of another size only moves the later entries and changes the
section size, which must keep its LEB128 width. A dead function cannot
change the module, so the session reports what it reports for an
unchanged reset. Publishing copies the new object into the model. After
a length change it also copies the rest of the input and moves the
declaration offsets behind the object.

Any failed condition, including an invalid object, falls back to the
full path before the cache, module or model changes. Only the full path
rejects input. An edit to the exports or several objects, an input that
only extends or truncates the model, a new callee or a code section size
that needs another LEB128 byte take it too, as does `session_rebuild`.
Replacement always takes the full path. A length change adds two passes
over the bytes after the object, one through staging and one into the
model, and a scan of every symbol and declaration offset. A resized body
moves the later code entries. No other function is read, indexed or
encoded again.

The 862,800-byte workspace fits the current C0 arena. Session input and
the complete edited source are each limited to **108,000 bytes**. The
one-shot compiler still accepts up to 819,200 bytes. The scratch area for
pending keys doubles as splice storage. Each key including its header
fits its Wire declaration, and code fits the corresponding instruction
text. Together one batch needs at most 216,000 bytes. The FIFO has a
234,984-byte ceiling in addition to the caller's entry limit.

At most 3,000 names fit in 108,000 bytes, so a session interns them in
4,096 symbol slots, a quarter of the one-shot table. The queue of live
functions follows the table and ends the workspace. Names that differ
only in a final digit have consecutive base-37 hashes, which would fill
runs of adjacent slots. Fibonacci hashing spreads them before linear
probing. A cold build of 1,024 functions stays within about 1% of its
time with the larger table, while callers gain 96 KiB of arena.

The arena never frees allocations. Budget roughly 117 KiB total for caller
literals, other buffers and detached snapshots. Prefer the input window,
save and emit for large modules or repeated builds. The native runtime can
trap on exhausted fuel or allocation. Such a process must be discarded.
These limits are separate from recoverable Wire rejection.

## Native checks

The Linux bootstrap job runs [coda_sessions.lyr](../../.x/coda_sessions.lyr)
as its own native program. It compiles each check as an ordinary C0 unit
and requires empty stdout and stderr. A failed assertion exits 1 after
printing `P`, its case number, `@` and the observed value. Run the three
resource cases in separate invocations to give each a fresh fuel budget.

```
"$D/unit" < /dev/null
"$D/reuse" < /dev/null
"$D/bounds" < /dev/null
"$D/edits" < /dev/null
"$D/shifts" < /dev/null
"$D/bodies" < /dev/null
"$D/moves" < /dev/null
"$D/capacity" < /dev/null
"$D/large" < /dev/null
printf S | "$D/large"
printf N | "$D/large"
"$D/probe" < coda/examples/poly.json > "$D/session.wasm"
cmp coda/examples/poly.wasm "$D/session.wasm"
printf '{}' | "$D/probe"
```

The lifecycle and reuse suites share lifecycle_fixtures.lyr, which holds
small polynomial modules and hand-encoded Wasm, including the changed
arithmetic opcode and shifted call index. The lifecycle suite covers
snapshots, rollback after invalid edits, unknown and injected functions
and renumbering. The reuse suite covers FIFO eviction, canonical
spellings and a hash collision. Evicting and limit-zero sessions repeat
an identical reset on the full path. A settled one keeps its module and
still accepts the next edit after a failed update. The bounds suite calls
each update on an empty session, clamps the limit to 24 bits and rejects
ranges past the buffer or across the stored model. It fills the model
to capacity, so a longer replacement must fail and an equally long one
must fit.

The edit, shift and body suites take the base module from
edit_fixtures.lyr and the comparison from edit_paths.lyr. They reset each
edit twice from the same cold start, the second time after a rejected
update has discarded staging. Status, module bytes and all four counters
must agree with and without eviction. Only a full build rewrites the
module header, so a mark over its first byte shows that the first reset
took the expected path. The edit suite keeps the length. It covers live,
dead and recursive bodies, a moved name field, an escaped name, a wider
constant and each fallback named above. The shift suite changes the
length, including a name that the moved tail overwrites in staging, and
extends or truncates the module. The body suite grows the first and
last entries, shrinks one in between, resizes two in a row and needs a
second byte for the section size.

The move suite chains edits on the same base module. Successive edits,
a revert that hits the cache and a later rebuild must agree with a cold
build. A replacement must find a name moved within its object. After
successive edits that moved every later object, a rebuild, a cold start
and a replacement must agree.

The capacity suite fills the input window to one byte below capacity,
with spaces between the first object and the last two. A reset two
bytes longer fails with status 2 and keeps the module, counters, cache,
model and staging. One byte longer, the first object grows in place
until staging and the model end at their last byte. A mark on the
module header, which follows the model, must survive, and the result
must match the full path. Edits of the last object through the moved
symbols, a shrink that hits the cache, a rebuild and a cold start must
then agree.

The resource cases exercise 8,500 constants, the input boundary,
byte-budget eviction and an allocation-free snapshot. With N, 2,400
declared names resolve a forward call, and a module that needs a 3,001st
name is refused without disturbing the next build. The probe accepts
one module on stdin. Its warm pass calls `session_rebuild`, so it still
restores every fragment. Success requires cold and warm bytes to agree
with zero warm rebuilds. It emits the warm Wasm or a single `R` on
rejection. It does not execute Wasm.

## Differential cases

The suite then treats the [standalone compiler](README.md) as an oracle.
It feeds every input from the [94 Wire cases](../../tests/compiler/coda/)
and the 36 Wire inputs among the [native cases](../../tests/compiler/coda-native/)
to both programs. Those cases cover verifier rules, number forms, escapes,
renumbering, collisions and LEB boundaries. When the compiler accepts an
input of at most 108,000 bytes, the probe must emit the same Wasm. Every
other input must yield just `R`, including larger ones that the compiler
accepts in its 819,200-byte buffer. [coda.lyr](../../.x/coda.lyr)
lists the sources of both generators. They are ordinary C0 units. `G`
and a two-digit ID select a case. The Wire generator also reads
poly.json to EOF. Build the [standalone compiler](README.md) as
`compile` and the Wire generator as `wire`.

```
(printf G07; cat coda/examples/poly.json) | "$D/wire" > "$D/case.json"
"$D/compile" < "$D/case.json" > "$D/case.wasm"
"$D/probe" < "$D/case.json" > "$D/session.out"
cmp "$D/case.wasm" "$D/session.out"
```

On compiler status 1, compare the probe output with `R` instead.
