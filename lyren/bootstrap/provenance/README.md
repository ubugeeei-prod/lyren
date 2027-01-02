# Addresses and origins

This package is `//std/provenance`. It separates numeric addresses from access
authority as [23-provenance.md](../../.x/spec/23-provenance.md) requires. Each
library uses those above it. Three suites check them: `//bootstrap/provenance:spec` has an
example of each rule, `//bootstrap/provenance:pool_spec` covers the bytes and loans of a pool
and origins that it did not give out, and `//bootstrap/provenance:device_spec` callbacks and
registers. No suite reaches the shapes that trap, such as a pool without slots.

| Library | What it holds |
| --- | --- |
| [slots](slots.lyr) | Records that a table reuses under a new generation |
| [origin](origin.lyr) | Addresses, origins and pointers, and how to derive one from another |
| [loan](loan.lyr) | The table of the views and shared loans of a pool |
| [pool](pool.lyr) | Reservations, loans and checked access to their bytes |
| [foreign](foreign.lyr) | Foreign calls and callbacks |
| [device](device.lyr) | Device registers |

In this S0 model, `offset p count width` receives the byte stride explicitly.
The [full dialect](../../.x/spec/23-provenance.md#one-derivation-rule)
infers it for `offset p count`. For a known transform `f`, specialize
`map_address p f` as `with_address p (f (address p))` with `p` already
bound. See the [executable example](../../.x/tests/provenance/typed.lyr).
S0 has no generic callback entry here.

- An address is a `u32`. Arithmetic on it, such as tagging and untagging
  low bits, grants nothing.
- A `pointer` is an address with its `origin`: the pool, one slot at one
  generation, a range of addresses ending in a one-past marker, and a
  permission. An address never becomes a pointer by itself. C0 rejects
  one where a pointer is expected as a type mismatch, E11, because the
  two types are nominally distinct.
- A permission is `shared`, which reads, `exclusive`, which also writes,
  or `owned`, which also releases. `reserve` returns the owner. A loan
  never gains a step: a view of an owned origin is `exclusive`, and
  everything made from a `share` loan stays `shared`. A byte view of part
  of a reservation lends only those bytes, and no view widens it again.
- A `pool` hands out slots of one size from storage that is a C0 region.
  Its creator names its identity and the address of its first byte.

```lyren
let env.core.num.(u32)
let env.s0.io.(write)
let env.deps.bootstrap.provenance.origin.(
  address, with_address, derived, derive_refused,
)
let env.deps.bootstrap.provenance.pool

let main : u32 -> u32 :=
  | _ -> (
    let heap := pool.create 1 4096 4 8;
    match pool.reserve heap 8 with
      | pool.reserved p -> match with_address p (address p + 8) with
        | derived _        -> write 65
        | derive_refused _ -> write 66
      | pool.oversized  -> write 67
      | pool.exhausted  -> write 68
  )
```

This program writes A: the one-past marker of an eight-byte reservation
is a valid pointer, though no byte there is accessible.

## Rules

| Operation | Checks, in order | Result |
| --- | --- | --- |
| `reserve heap n` | a free slot of at least n bytes | `reserved` owner, `oversized`, `exhausted` |
| `release heap p` | live origin, owned, the whole reservation, its first address | `released`, `release_refused` |
| `reset heap` | none | how many live reservations it ended |
| `address p` | none | the address |
| `with_address p a` | a lies in the origin's range, the one-past marker included | `derived`, `derive_refused` |
| `offset p count width` | count × width and the new address fit 32 bits, then `with_address` | same |
| `view heap p count width` | live origin, the byte length fits, the range, alignment, the other live loans, a free loan record | a loan narrowed to the view |
| `share heap p` | live origin, the other live loans, a free loan record | a shared loan of the same range at the same address |
| `end_loan heap p` | live origin, a loan rather than the owner | `released`, `release_refused` |
| `load_u8`, `load_u32`, `load_unaligned_u32` | live origin, range, alignment, the other live loans, initialization | `loaded`, `load_refused` |
| `store_u32` | live origin, range, alignment, a permission that writes, the other live loans | `stored`, `store_refused` |
| `unchecked_load_u32 heap p` | none | the word |

An origin is live while its pool has the same identity, its slot is
reserved at the same generation and its loan, with every loan above it,
is live. Release and reset end a reservation: its bytes become
uninitialized, its loans end and its generation moves on, so every
origin made from it is dead, even when the next reservation reuses the
address. Deriving from a dead origin again revives nothing. A slot at
the largest generation retires instead, so no generation repeats.

Views and shared loans form the tree of loans of the raw access model in
[18-interfaces.md](../../.x/spec/18-interfaces.md). Each is a record of
the pool's loan table, eight per slot, that names its parent loan, so a
child has at most its parent's rights. While a loan is live, an access
through any origin off its chain, ancestors and siblings alike, that
shares a byte with it is refused: an exclusive loan suspends every such
access as `suspended`, and a shared loan freezes every such write as
`frozen`. Forming a loan counts as an access, exclusive like a write and
shared like a read, so two exclusive loans never share a byte. `end_loan`
ends a loan and every loan made from it, frees their records and lifts
their conflicts, while the parent keeps its rights. The owner is loan 0
and ends only by release. A full table refuses a new loan as
`loans_exhausted`.

A range check covers the whole byte range and refuses an end past the
last 32-bit address as `wrapping_range` before it compares the end with
the origin, so a range that wraps cannot pass as a short one. An
explicit unaligned load relaxes alignment only. A view, even an empty
one, needs a live origin and an address aligned to the largest power of
two dividing its element width, at most eight. A refusal names the first
rule broken: `other_pool`, `dead_origin`, `outside_origin`,
`wrapping_range`, `misaligned`, `read_only`, `uninitialized`,
`suspended`, `frozen`, `not_owner`, `stale_registration`, `not_loan` or
`loans_exhausted`.

Every refusal returns before any storage byte is read or written.
`touched heap` counts the storage bytes that loads and stores have
accessed, so a program can observe that a refused request touched none.
`unchecked_load_u32` is the unsafe boundary. It still takes a pointer,
whose origin is the caller's justification. C0's own region bounds keep
even an unchecked load inside the pool's storage.

## Foreign calls and callbacks

In [foreign.lyr](foreign.lyr), foreign code sees only numbers. The caller
keeps a loan for the call and passes `foreign.view` the number that comes
back. It derives the number from that loan and forms a view of the expected
elements there, so the answer must lie in the loan, be aligned and arrive
while the loan is live. The number alone never chooses an origin.

A callback names a `registration`, never a pointer. `register` lends
the registry its own loan of a live pointer's range, never the owner,
and records it in a registry slot under the slot's current generation.
`callback_loan` returns that loan only for the current registration of
the slot. `unregister`, once the callbacks are quiescent, ends the loan
and moves the slot to the next generation, so an ended handle is
refused as `stale_registration`, even after the same slot registers a
loan of the same address again. The loan a callback receives is checked
again by every access, so a released reservation reads nothing, even
through a current handle.

| Operation | Checks, in order | Result |
| --- | --- | --- |
| `foreign.view heap loan n count width` | n lies in the loan, then those of `pool.view` | `derived`, `derive_refused` |
| `register callbacks heap p` | live origin, a free slot, a free loan record | `enrolled`, `registry_full`, `enroll_refused` |
| `callback_loan callbacks handle` | the registry, the slot, the generation | `derived`, `derive_refused` |
| `unregister callbacks heap handle` | the same | `released`, `release_refused` |

## Device registers

Platform code maps a device from a `contract`, which declares each
register's offset, width and direction. `device.map` accepts only a
verified contract, whose registers are 1, 2 or 4 bytes wide, aligned to
their width and disjoint, at an eight-byte aligned base whose mapping
ends before the last 32-bit address. A `register_pointer` lives in the
device's address space. It is a different type from a RAM `pointer`, so
C0 rejects either where the other is expected, even when both hold the
same number. The [module of the full dialect](../../std/device.md) has the same two sides
as types and leaves the accesses to a handler.

| Operation | Checks, in order | Result |
| --- | --- | --- |
| `register_at device offset` | a live mapping, a register declared at offset | `register_derived`, `register_refused` |
| `volatile_load_u8`, `volatile_load_u32` | the mapping, its generation, a declared register, its width, reads | `loaded`, `load_refused` |
| `volatile_store_u32` | the same, writes | `stored`, `store_refused` |
| `unmap device` | none | every register pointer dies |
| `remap device` | mapped, or unmapped before its last generation ended | `remapped`, `retired` |

Volatile access grants no permission by itself. A refused access returns
before the device sees it, and `device.accesses` counts the accesses it
did see. `unmap` moves the mapping to its next generation, so a pointer
derived before stays dead after `remap`, and a mapping at the largest
generation retires. `device.answer` writes the register file directly,
standing in for the hardware. Refusals add `other_device`,
`no_register`, `register_width` and `register_direction`.

## Limits

The full language keeps origins static and needs no word for them at run
time. S0 cannot check them statically, so each pointer carries its
origin, nine words, and every operation checks it at run time, walking
its loans up to the owner. That is the shadow state of checked
execution, not the release representation.

S0 cannot seal a type. A program that builds an origin with its
constructor passes only where the origin names a live reservation of the
pool, and live loans of it, and stays within its bytes, so a forgery
gains no more than that reservation already grants. Pools take their
identity from their creator for the same reason.

Addresses are 32 bits. A pool holds 1 to 4,096 slots, its base and slot
size are multiples of eight and its last one-past marker fits 32 bits.
Other shapes trap before any storage exists. A full-range copy of the
owner made with `with_address` is the owner, as a raw copy shares its origin.
Release and reset are not checked against live loans: they end them, so
their pointers die rather than block the owner. Foreign code is
an S0 function that receives and returns numbers, so no foreign contract
is checked beyond the elements a caller asks for, and no foreign API
returns fresh storage. A device is a register file in memory: no real
hardware, ordering, caches or interrupts take part, and volatile
accesses are not reordered because S0 does not reorder anything.
