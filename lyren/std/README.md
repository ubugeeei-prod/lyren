# Standard library

This package exercises the same manifest and test runner as application
packages. Run `lr test //std:spec` at the workspace root or in a member.
The suite links the local utf8 and arithmetic libraries before evaluating
its named cases. It is also a dependency of the workspace check task.

| Function | Contract |
| --- | --- |
| utf8_valid_prefix | Returns the byte length of the longest well-formed UTF-8 prefix. Compare with the input length to check a whole buffer. |
| checked_add, checked_sub, checked_mul | Return exact n on success or overflow when the unsigned 32-bit result is out of range. |
| checked_shl, checked_shr | Return shifted n for a count below 32 or invalid_shift for any other count. Bits moved past either end are discarded. |

The UTF-8 scanner accepts embedded NUL. It stops at the leading byte of a
truncated or invalid sequence. It rejects overlong encodings, surrogates,
standalone continuation bytes and values above U+10FFFF. This API does
not normalize text or count grapheme clusters.

## Atomic orders

[sync/atomic.lr](sync/atomic.lr) states the order rules of
[memory model 1](../.x/spec/22-memory.md#operations) as types for the
[dependent checker](../compiler/dependent/). The package build skips it.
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
cat lyren/std/sync/atomic.lr tests/dependent/atomic/memory_cas_release.lr > unit.lr
lr check --dependent unit.lr
```

This reports E37 at `trivial`. Diagnostics print reduced tables, so
`forall (p : type 0) -> p` stands for `empty`.

The checked definition receives the operations as parameters, since the
fragment has no primitives, effects or sealed modules. A definition that
declares a weaker operation type of its own escapes the tables. Cells
hold u32 and evidence stays explicit until the checker inserts implicit
arguments. Only order legality is checked. Executions, races, progress
and target support are not. See the
[memory rows](../../tests/compiler/evidence/README.md#memory-rows).
