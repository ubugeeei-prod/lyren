# Provenance programs

Each program realizes one row of [provenance.jsonl](../provenance.jsonl)
with the [pointer library](../../../bootstrap/provenance/). Its first line repeats the
row's id and scenario. It imports the library and [io.lyr](io.lyr) by
name, so `lyr exec` runs it, except where C0 rejects it. The
[provenance replay](../../../../tests/compiler/provenance/) checks that
a program's first line says `allowed` exactly when the row allows the
access, and pins every line it prints.

Unless a row says otherwise, a program reserves an eight-byte slot at
address 4096 of a pool of eight-byte slots and stores the bytes 0x11
through 0x88 into it through its live owner. Offsets count
from the start of that reservation. A load reports the storage bytes it
touched, which stay zero for every refusal.

| Row | Program | Observation |
| --- | --- | --- |
| origin | [origin.lyr](origin.lyr): tag the address, strip it, derive from the original pointer | `allowed 0x44332211` |
| ffi | [ffi.lyr](ffi.lyr): a foreign function answers address + 4, `foreign.view` from the kept loan | `allowed 0x88776655` |
| mmio | [mmio.lyr](mmio.lyr): `register_at` the timer's status, `volatile_load_u32` | `allowed 0x00000001` |
| unaligned | [unaligned.lyr](unaligned.lyr): `load_unaligned_u32` at offset 1 | `allowed 0x55443322` |
| end | [end.lyr](end.lyr): `with_address` offset 8 | `allowed pointer at offset 8`, no storage touched |
| empty | [empty.lyr](empty.lyr): `view` of zero bytes at offset 8 | `allowed view of 0 bytes at offset 8` |
| typed | [typed.lyr](typed.lyr): `offset` one u32 element, `load_u32` | `allowed 0x88776655` |
| integer | [integer.lyr](integer.lyr): `unchecked_load_u32` of an address | C0 rejects with E11 at the call |
| reuse | [reuse.lyr](reuse.lyr): `release`, `reserve` at the same address, `load_u32` through the old pointer | `refused dead_origin` |
| reset | [reset.lyr](reset.lyr): `view` the reservation, `reset`, `load_u32` through the view | `refused dead_origin` |
| stale | [stale.lyr](stale.lyr): `unregister`, release, reserve and register again, call back with the old handle | `refused stale_registration` |
| cross | [cross.lyr](cross.lyr): the first origin at the second reservation | `refused outside_origin` |
| subobject | [subobject.lyr](subobject.lyr): a byte `view` of offsets 0 to 3, `with_address` offset 5 | `refused outside_origin` |
| exclusive | [exclusive.lyr](exclusive.lyr): `share`, then `store_u32` through the loan | `refused read_only` |
| one_past | [one_past.lyr](one_past.lyr): `load_u8` at offset 8 | `refused outside_origin` |
| range | [range.lyr](range.lyr): `load_unaligned_u32` at offset 6 | `refused outside_origin` |
| alignment | [alignment.lyr](alignment.lyr): `load_u32` at offset 1 | `refused misaligned` |
| wrap | [wrap.lyr](wrap.lyr): `view` of 1,073,741,823 u32 elements | `refused wrapping_range` |
| unknown | [unknown.lyr](unknown.lyr): `load_unaligned_u32` before any store | `refused uninitialized` |
| dead_empty | [dead_empty.lyr](dead_empty.lyr): `release`, then an empty `view` | `refused dead_origin` |
| space | [space.lyr](space.lyr): `volatile_load_u32` of a RAM pointer holding the status register's number | C0 rejects with E11 at the call |
| direction | [direction.lyr](direction.lyr): `volatile_store_u32` to the read-only status register | `refused register_direction` |
| width | [width.lyr](width.lyr): `volatile_load_u8` of the u32 status register | `refused register_width` |
| unmap | [unmap.lyr](unmap.lyr): `unmap`, then `volatile_load_u32` through the old pointer | `refused dead_origin` |

Each program then prints adjacent cases. The tagged address itself is
misaligned. Offset 9 has no origin, and one byte at offset 8 leaves it.
Two u32 elements reach the one-past marker and three leave the origin.
[integer_derived.lyr](integer_derived.lyr) differs from integer.lyr only
where the pointer is bound, derives it from the live reservation and
reads. The second reservation reads through its own origin, and a second
pool with a reservation at the very same address refuses the first
origin as `other_pool`. The last byte at offset 7 reads, and so does an
unaligned load at offset 4. The wrapped end of the refused view, 4092,
lies below the origin's end, which is why the end is checked against the
last address first. A byte length that overflows and a typed offset that
wraps are refused the same way. A store initializes only its own bytes.

The new reservation in reuse.lyr has the old one's address, 4096, and
reads the word it stored, while deriving from the old pointer again and
releasing it again stay refused. A view of all its bytes is a loan and
cannot release it. A one-slot pool whose generation is already the
largest word retires that slot after one release, so the next reserve
reports `exhausted`. In reset.lyr the reset ends both live reservations,
the owner's origin dies too, and the next reservation lands at the same
address. In dead_empty.lyr the same empty view formed before the release,
and an empty byte view at the old one-past marker is refused as well.

The four-byte loan in subobject.lyr reads its own byte 3, refuses a read
at its one-past marker and cannot form a view of all eight bytes, while
the parent reads byte 5. While the loan is live it suspends the parent
over its bytes: the parent reads nothing at byte 2 and cannot lend bytes
0 to 3 a second time. After `end_loan` the loan and a view made from it
before read nothing, and the parent reads byte 3 again. In exclusive.lyr
the refused store changed nothing, so the shared loan still reads
0x44332211. While the loan is live it also freezes the owner's store,
though the owner still reads. A pointer derived from the shared loan
and a view of it are refused stores as well. Once ended, the shared
loan reads nothing, the owner's store goes through, and the owner
cannot end as a loan.

The foreign function in ffi.lyr is an S0 function that receives the loan's
address and length as numbers. Answers 6 bytes in and at the next
reservation leave the loan, an answer 2 bytes in is misaligned, and the
same good answer after the release meets a dead origin. In stale.lyr both
reservations sit at 4096 and both handles name registry slot 0. The
current handle reads the 0xcafef00d its reservation stored, ending the
expired handle again is refused, and once that reservation is released
the current handle's loan reads nothing either.

The device rows use one timer, mapped at 0x40000000 from a contract
with a read-write control register at offset 0, a read-only status
register at 4 and a write-only command register at 8, all u32. The
device reports status 1. Offsets 6 and 12 derive no register, and the
control register reads back the 0xaa stored into it. A refused access
reaches the device zero times. After the refused store the status still
reads 1, the control register takes the store and the command register
refuses a load. A u32 load reads the status the byte load could not.
After `unmap` the register does not derive again. After `remap` the old
pointer is still refused while a pointer from the new mapping reads.
[space_mapped.lyr](space_mapped.lyr) derives the status register from
the mapping instead of using the RAM pointer, reads 1, and reads RAM at
the same number through the RAM pointer's own origin as 0x88776655.

Every row of provenance.jsonl has a program.

## Byte model

[exhaustive.lyr](exhaustive.lyr) checks the RAM rules beyond the rows
against a model that never calls the library's checks. Each case keeps
its own copy of the reservation's bytes and initialization flags, and
knows whether it released the reservation and which range and
permission its pointer has. The model walks requested bytes one at a
time, adds and multiplies in 64 bits from 16-bit limbs and reads values
from its own bytes. It covers one-slot pools at 4096 and at 0xfffffff0,
reservations of 0 through 8 bytes, no word, one word or two words stored,
live or released reservations, and the owner, a shared loan and a byte
view from offset 1. At every address of the pointer's range it loads a
byte, loads a u32 aligned and unaligned and stores a u32. At the start
it forms views of 0, 1, 2, 3 and 1,073,741,823 elements of 1, 2, 4 and
8 bytes, ending each view it forms, and it derives the addresses just
outside the range. All 6,048 accesses, 6,240 views and 2,136 derivations
must give the same verdict, first rule and value. The first disagreement prints the case and stops
the program. A library that skipped the initialization test, or whose
range admitted one more byte, stopped it at its first affected case.
