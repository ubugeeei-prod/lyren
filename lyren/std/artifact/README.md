# Artifacts

This package is `//std/artifact`. Its library `container` reads compiled
artifacts.

## Development containers

[container.lyr](container.lyr) reads the framing of
[Container 1.0](../../.x/spec/34-artifacts.md#container-10) from one region
holding the whole artifact. `read_container artifact target` takes the
32-byte target identity and returns `framed` with the interface section,
`target_miss`, or `rejected` with a `container_fault`. It checks the
size limit and the 48-byte header first, then the target, then each
index entry in order, and finally that the payloads end the artifact.
So damaged headers are faults even for another target, and the first
bad entry decides.

| Checked | Fault |
| --- | --- |
| at most 1 GiB, at least 48 bytes | `oversized_file`, `short_header` |
| `LYRA`, major 1, any minor | `wrong_magic`, `other_major` |
| 1 to 4096 entries, zero reserved word, room for the index | `section_count`, `reserved_word`, `short_index` |
| flags 0 or 1, strictly increasing kinds, no unknown required kind | `reserved_flags`, `kind_order`, `unknown_required` |
| equal u64 lengths below 256 MiB, payloads in index order without gaps | `compressed`, `oversized_section`, `misplaced_payload`, `short_payload` |
| one required nonempty kind 1, no bytes after the last payload | `bad_interface`, `missing_interface`, `trailing_bytes` |

The library never hashes. The caller's provider computes the target
identity from the target descriptor and the SHA-256 of the section's
stored bytes. `admit section digest` returns `admitted` with a
`verified_section` only when that digest equals the one in the index,
and `digest_mismatch` otherwise, also for a digest that is not 32 bytes.
A decoder should take only a `verified_section`. S0 cannot seal it, so
nothing stops a caller from building one by hand. A known kind other
than 1 and an unknown optional kind are skipped after their bounds are
checked. The reader copies no bytes, and its loops are self tail calls,
so the stack depth does not grow with the entry count.

`target_descriptor triple abi endianness pointer_bits features` returns
`canonical` with the bytes to hash: each name, the decimal width and the
feature list, each followed by LF. Names are nonempty printable ASCII
without space or comma. `features` holds the enabled names separated by
single commas in strictly increasing byte order, or nothing. A zero
width or any other field gives `not_canonical`, so a caller cannot hash
two spellings of one target. `fault_name` gives each fault its
constructor's name for reports.

The [std suite](../../bootstrap/libraries.lyr) builds containers in memory: each fault, both
sides of the count and section limits, an empty optional section, a
higher minor with an unknown optional kind and 4,096 entries. Its digests
are stand-in bytes, so it checks the comparison, not SHA-256. It also
spells descriptors and refuses unsorted, repeated and empty features
and names with a space, comma, LF or non-ASCII byte. The 1 GiB limit is
beyond C0's arena and has no case. The
[container replay](../../.x/tests/containers/README.md) runs every row of
containers.jsonl with real digests.
