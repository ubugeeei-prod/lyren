# Provenance programs

Each program realizes one row of [provenance.jsonl](../provenance.jsonl)
with the [pointer library](../../../std/ptr/). Its first line repeats the
row's id and scenario. It is compiled after the library and
[io.lr](io.lr) and run, except where C0 rejects it. The
[provenance replay](../../../../tests/compiler/provenance/) checks that
a program's first line says `allowed` exactly when the row allows the
access, and pins every line it prints.

Unless a row says otherwise, a program reserves an eight-byte slot at
address 4096 of a pool of eight-byte slots and stores the bytes 0x11
through 0x88 into it through the live exclusive origin. Offsets count
from the start of that reservation. A load reports the storage bytes it
touched, which stay zero for every refusal.

| Row | Program | Observation |
| --- | --- | --- |
| origin | [origin.lr](origin.lr): tag the address, strip it, derive from the original pointer | `allowed 0x44332211` |
| unaligned | [unaligned.lr](unaligned.lr): `load_unaligned_u32` at offset 1 | `allowed 0x55443322` |
| end | [end.lr](end.lr): `at` offset 8 | `allowed pointer at offset 8`, no storage touched |
| empty | [empty.lr](empty.lr): `view` of zero bytes at offset 8 | `allowed view of 0 bytes at offset 8` |
| typed | [typed.lr](typed.lr): `advance` one u32 element, `load_u32` | `allowed 0x88776655` |
| integer | [integer.lr](integer.lr): `unchecked_load_u32` of an address | C0 rejects with E11 at the call |
| cross | [cross.lr](cross.lr): the first origin at the second reservation | `refused outside_origin` |
| one_past | [one_past.lr](one_past.lr): `load_u8` at offset 8 | `refused outside_origin` |
| range | [range.lr](range.lr): `load_unaligned_u32` at offset 6 | `refused outside_origin` |
| alignment | [alignment.lr](alignment.lr): `load_u32` at offset 1 | `refused misaligned` |
| wrap | [wrap.lr](wrap.lr): `view` of 1,073,741,823 u32 elements | `refused wrapping_range` |
| unknown | [unknown.lr](unknown.lr): `load_unaligned_u32` before any store | `refused uninitialized` |

Each program then prints adjacent cases. The tagged address itself is
misaligned. Offset 9 has no origin, and one byte at offset 8 leaves it.
Two u32 elements reach the one-past marker and three leave the origin.
[integer_derived.lr](integer_derived.lr) differs from integer.lr only
where the pointer is bound, derives it from the live reservation and
reads. The second reservation reads through its own origin, and a second
pool with a reservation at the very same address refuses the first
origin as `other_pool`. The last byte at offset 7 reads, and so does an
unaligned load at offset 4. The wrapped end of the refused view, 4092,
lies below the origin's end, which is why the end is checked against the
last address first. A byte length that overflows and a typed offset that
wraps are refused the same way. A store initializes only its own bytes.

## Pending rows

| Rows | Needs |
| --- | --- |
| reuse, reset, dead_empty | releasing a slot and resetting the pool |
| subobject, exclusive | narrowed and shared loans |
| ffi, stale | scoped foreign loans and callback registrations |
| mmio, space, direction, width, unmap | device mappings and volatile access |
