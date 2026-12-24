# Synchronization

Exchange between tasks, and the orders of atomic operations. This package is
`//std/sync` and has one library, `channel`. Run `lyren test //std/sync:spec`
to check it.

## Word channels

[channel.lyr](channel.lyr) models sync.send for one sender and one receiver of
words in a caller's region. `channel_in region` returns both ends, distinct
types over the same region, or `channel_too_small` below 12 bytes. `send x tx`
returns `sent` or `send_failed (x, reason)` with `receiver_closed` or
`channel_full` and changes nothing; `receive rx` returns the oldest item,
`channel_empty` or `channel_closed`; `close_receiver rx` drops the queued
items and returns their count. It makes no claim about threads, memory orders
or progress. The [operations programs](../../.x/tests/operations/README.md)
check operations_channel.

## Atomic orders

[atomic.lyr](atomic.lyr) states the order rules of
[memory model 1](../../.x/spec/22-memory.md#operations) as types for the
[dependent checker](../../compiler/dependent/), so no target names it.
Each operation type asks for evidence that a table permits its order:
`load_order`, `store_order`, `fence_order`, or `exchange_orders` for the
success and failure orders of a comparison. A permitted order reduces
its table to `unit`, which `trivial` inhabits. A forbidden order reduces
it to `empty`, and an order unknown at the call leaves it unreduced.
Both reject `trivial` with E37. A generic definition can take
`(legal : load_order o)` and leave the obligation to a caller that
knows `o`.

The fragment has no imports, so put the library before the program.

```
cat lyren/std/sync/atomic.lyr tests/dependent/atomic/memory_cas_release.lyr > unit.lyr
lyren check --dependent unit.lyr
```

This reports E37 at `trivial`. Diagnostics print reduced tables, so
`∀ (p : type 0) -> p` stands for `empty`.

The checked definition receives the operations as parameters, since the
fragment has no primitives, effects or sealed modules. A definition that
declares a weaker operation type of its own escapes the tables. Cells hold
u32. Evidence stays explicit, since no other argument would fix an
[implicit one](../../compiler/dependent/README.md#implicit-inputs). Only
order legality is checked. Executions, races, progress and target support
are not. See the
[memory rows](../../../tests/compiler/evidence/README.md#memory-rows).
