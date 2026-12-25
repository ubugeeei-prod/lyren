# Programs of pointers

The [value programs](values.md) of what the generator's guide says about
[pointers](../../../lyren/generate/lowering.md), and what the checker and the evaluator
say of them.

| Program | Shows | Observed |
| --- | --- | --- |
| pointer_shared | Pointers that read, from a function, in a function value and in a future. | `value (7, 4, 0x1p-1, 3)` |
| pointer_place | Writes from a call, an arm and a function value, and copies from before them. | `log 2`, `log 3`, then `value (6, 1, 11)` |
| pointer_input | A function writes its own input, and a second local hides a written one. | `value (false, 4)` |
| pointer_request | A written local as the input of an operation, which copies it. | `value 40` |
| pointer_failure | A write before a failure stays. | `value (3, ok 2, err 30)` |
| place_turns | 100,000 turns whose number has a record, since a call takes it, in a unit that writes a local. | `value 705282704` |
| place_kept | 100,000 turns with a written local around the match or in its arm. | `value (705082704, 705082705)` |
| place_moved | 20,000 turns that also pass a box on. | `heap+3 heap-3`, then `value 60003` |
| place_owner | A box that lives across the match goes after the last call, so its turns keep their frames. | `heap+3 heap+2 heap+1 heap+0 heap-0 heap-1 heap-2 heap-3`, then `value 12` |
| place_lent | A last call takes a loan of a field, the address of a place or a function that holds it. The place ends after the call. | `value (7, 4, 4, (7, 6))` |
| place_tries | A match and a call end an attempt, and the place around it is written later. | `value (11100, 16004, 18007)` |
| array_ends | 20,000 turns each: an array with a lent element, around a match, passed on and copied. | `value (200030000, 3, 180001, 12)` |
| array_ends_views | A last call takes a loan, a slice, a text, a function or an element of an array, which ends after it. | `value (1326, 1326, 218, 892, 100)` |
| array_ends_owner | A box beside the array goes after the last call, so its turns keep their frames. | `heap+3 heap+2 heap+1 heap+0 heap-0 heap-1 heap-2 heap-3`, then `value 12` |
| inner_packed | Rows of three octets that are written, copied and read. | `value (30, 40, 60, 7, 9, 3, 50)` |
| inner_fails | A literal whose second or third row fails, which drops the rows before it. | `value (ok 12, err "three", err "three", 70)` |
| inner_lent | A `mut` input takes an element of a row, and an index past either end. | `value (ok (), err bounds, err bounds, 1, 2, 3, 5)` |
| inner_borrowed | A `ref` input takes a row, whose copy ends after the call. | `value (34, 23412, 1)` |
| inner_shown | Three levels as a result. | `value [[[1, 2]], [[3, 4]]]` |
| inner_escape | A function gives back a slice of the row that it borrowed. | unsupported expression at `pick` |
| whole_shown | A result with arrays in a record, a tuple and other arrays. The machine knows how many blocks it has. | `value (pair (left [1, 2, 9], right ([-5, 7], true), more [[8], [3]]), [some 1, none])` |
| whole_written | 10,003 turns that write and exchange two arrays through loans, and `mem.replace` of rows. | `value ([4, 5, 1, 2, 3], [4, 5, 1, 2, 3], [4, 5, 1, 2, 3], ([[2, 3], [2, 3]], [[7, 1], [2, 3]]))` |
| whole_fails | The right side of `a := e;` fails, which leaves `a` as it was. | `value (ok (), [10, 6], err "zero", [12, 6])` |
| inner_written | Fields that are arrays and rows of arrays beside a box, also up to a failure. | `heap+4 heap-4`, then `value (ok (), (3, 7), err "zero", 4, [3, 5, 5], [[7, 8, 9], [1, 2, 3]])` |
| pointer_wide | A write to a `u64`. | unsupported expression at `x` |
| pointer_held | A pointer in a tuple. | unsupported expression at `ptr.from_ref x` |
| pointer_unnamed | A pointer to a value without a name. | unsupported expression at `(u32 3)` |

The checker accepts all of them. The evaluator gives the same values and logs, and
`value 4294967298` and `value 6` for pointer_wide and pointer_held. The run of
pointer_unnamed ends there as invalid, since the place ended before the access.

The checker accepts the six about places too. The evaluator gives the same values for
place_owner and place_tries. It does not write fields yet, and place_turns, place_kept
and place_moved reach its limits, so the values of these four are worked out by hand.

The checker accepts the three about arrays that end. The evaluator gives the same values
for array_ends_views and array_ends_owner and reaches its limits in array_ends, so the
values there are worked out by hand. It accepts the six about inner arrays, and the
evaluator gives the same values, and `value (3, 90)` for inner_escape.
