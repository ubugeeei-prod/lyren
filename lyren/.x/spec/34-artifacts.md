# Development artifacts and incremental reuse

[33 · Self-hosted builds](33-build.md) · [Contents](README.md) · [35 · External boundaries, profile 1](35-abi.md)

## Container 1.0

Use this format for new development exchange artifacts only. Existing
seed images, solver commands, IR wire formats and executable formats
keep their own readers. All integers are unsigned little endian.
The header is exactly 48 bytes in the following order.

| Bytes | Field |
| --- | --- |
| 0..4 | ASCII LYRA |
| 4..6 | major 1 |
| 6..8 | minor 0 |
| 8..40 | SHA-256 of canonical target descriptor |
| 40..44 | section count, 1 through 4096 |
| 44..48 | zero reserved word |

The target descriptor is the UTF-8 sequence of target triple, ABI profile,
endianness, decimal pointer width and comma-separated sorted enabled
feature names, each terminated by LF, including the last field. Use
canonical ASCII target names without whitespace or embedded commas.
A target mismatch is a miss.

Exactly count entries of 64 bytes follow. In order each contains u32
kind, u32 flags, u64 offset, u64 stored length, u64 expanded length
and a 32-byte SHA-256 digest of the stored bytes. Kind 1 is the required
checked interface, 2 transparent definitions, 3 evidence, 4 IR, 5 code,
6 spans and 7 dependency observations. Bit 0 means required. All other
bits are zero. Require kind 1 with flags 1 and nonempty contents.
Kinds strictly increase. Payloads follow in index order with no gaps,
overlap or trailing data. No compression in 1.0. Both lengths agree.
Cap a section at 256 MiB and the whole file at 1 GiB. Check all arithmetic
and lengths before allocating or slicing.

Reject another major, reserved bits or an unknown required kind. Accept
a higher minor only for additive optional kinds with unchanged framing.
Check bounds even for skipped kinds. Verify the digest of each consumed
section before decoding it. A missing, invalid or unsupported demanded
payload cannot satisfy a query. Section codecs carry independent pinned
versions. Untrusted hashes never certify a type, proof or executable.
Require independent checking or a trusted local producer. No remote
native cache trust by default. Keep the container out of executables.

## Query identity

Keep [producer inference inputs](42-inference.md#producer-owned-public-inference)
with the exported scheme. Import queries observe the checked interface.
A consumer's search override applies to its own goals. It cannot re-key
the producer's proof search or change the imported scheme.

Use tagged length-delimited encodings with ordered fields. A key includes
query kind and schema, relevant compiler semantics, pinned edition,
logical origin, target inputs read, options and ordered input observations.
Normalize paths relative to logical roots. Include resolution failures,
selected dictionaries, rule budgets and grammar identities where read.
An empty recorded input list and an unavailable trace differ. Never use
wall clock, worker order or checkout path as semantic identity.

Recheck observed inputs in order, replace obsolete branch edges and prune
unchanged outputs. Separate signature, evidence, body, summary, object
and source-map keys. A changed proof rechecks its evidence. Invalidate
a client only if it observed a changed result, including conversion or
an imported inline body. LTO decisions use stable symbol order and
logical work and growth budgets. A time limit may abort, never silently
select a different optimization. Recheck revisions at publication.

## Storage pressure

Use immutable content objects. Write and validate in a private temporary
file, flush, atomically install the object, then publish one complete
manifest with a generation check. Flush required parent metadata before
reporting durable success. A stale writer cannot replace a newer manifest.
After interruption retain the old or new complete generation. Reclaim
unreferenced temporary data on restart. Readers acquire leases atomically
with selection. Pin all referenced objects until the last lease ends.

The local budget counts unique stored bytes including indexes and staged
writes. Default to 512 MiB per workspace, with zero disabling persistence.
Reserve before writing. Evict unleased recomputable entries by oldest
last committed use generation, then largest reclaimable byte count, then
ascending digest bytes. Update use generations at build commit in stable
query order. Recompute shared-byte counts after each eviction. Never
evict user outputs, lockfiles, active inputs or bootstrap seeds. If no
space remains, skip insertion and finish uncached. Eviction cannot change
the semantic result. A [model](../tests/models.md#cache-model) replays these
rules.

## Evolution

During pre-alpha replace superseded profiles directly and invalidate
incompatible caches. Once stable, pin the edition in each package. Accept
an earlier supported edition at a checked interface boundary. Publish
the supported set in the toolchain manifest. Removing a supported reader
or changing source meaning requires an explicit major transition and a
resolved-source migration with before/after checks. An unsupported input
fails before interpretation. No implicit rewriting on ordinary builds.
