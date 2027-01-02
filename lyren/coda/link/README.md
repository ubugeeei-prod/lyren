# Linking Wire objects

[`coda_link`](main.lyr) reads one request on standard input and writes a
Wire v2 module. A refusal writes a diagnostic and exits with status 1.
The executable request starts with the object count. Each object has a
length followed by the Wire bytes from [request O](../separate.lyr).
Only `main` is public in the result.

## Library request

[Chapter 32](../../.x/spec/32-toolchain.md#linking-several-roots) allows
several roots of **one build**. Use this request directly with the linker.
The executable driver still chooses one entry. Independently built
libraries keep separate memories.

All numbers are little-endian u32. The build key is 32 opaque bytes.
Keep each member's key and slot with its bytes when storing or retrieving it.

| Field | Meaning |
| --- | --- |
| `LIB1` | Four literal bytes in place of the executable count |
| Build key | Expected identity of the plan, including the internal calling convention and placement |
| Member count | Number of distinct reachable units, including the roots |
| For each member | Root flag (0 or 1), stored build key, slot, Wire length, Wire bytes |

The producer resolves dependencies once and assigns dense slots starting
at zero in a stable order. It plans data offsets, pages, frame capacity
across calls, heap, failure tags and callback identities for the entire
graph before emitting addresses. Supply a shared unit once. The key
comparison catches a member from a different build. It assumes a trusted
producer and storage that preserves the member record.

[The reader](library.lyr) rejects missing or repeated slots, mismatched
keys, incompatible memory plans and missing agreement markers. It reads
definitions in slot order. Each root contributes its local function
exports from Wire section 7, except for the internal `agrees_` marker.
Give different bindings distinct external names. A stub cannot be an
export. An exported function cannot require an unguarded processor feature.
[Reachability](reach.lyr) starts at the union of those exports, so calls
and function references can keep private definitions in another unit
alive. Only the roots' public names appear in the output.

## Replaying the example

The [package test](../../build/tests/coda.lyr) assembles the four
[fixtures](../../build/tests/roots/). It sends the three member records
in both orders, compares the linked bytes, and evaluates both images and
the independent single unit. With a boot in place, the tools are under
`$(dirname "$(cat .work/boot-path)")/workspace-tools`.

`first 41` acquires the single heap slot and passes it and a callback
to `consume`. The latter calls back with the stored value, gives the slot
back and returns failure tag 7. The handler calls `second` in the same
memory. The two results are 42 and 11. The tens digit counts shared
initializations and the units digit counts releases. Calling `second`
on fresh memory returns 10. The test also replaces one member with
a duplicate definition, repeats a slot and substitutes a record with
a different build key.
