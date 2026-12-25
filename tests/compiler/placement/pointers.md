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
| inner_mixed | Elements that are records with arrays of small and wide numbers, records, options and rows. | `heap 0` and `value ((50, 2, 5000000000, 6000000000), (77, 6, 13, -30, -1), (none, 60, 8, 4), (5, 7, some 9, 6, 3), (8, 5000000000, 1, -3))` |
| inner_returned | Calls take such an element or an array in it as a `mut` input. One fails while another waits, and one after a write. | `heap 0` and `value (err bounds, ok 1, err bounds, (70, 9, 5), (33, 9, 7))` |
| inner_copied | Such an element copies into another one, a local, a literal, a function value, an option and a field, and both sides change after that. | `heap 0` and `value ((2022, 9922), (2022, 21, 2022), (19844, 9922, 9907))` |
| inner_late | Calls read elements of 20 words from the block behind writes to them: an array of the element, a word, an exchange and a whole new element. | `heap 0` and `value ((801020201, 8), (203020202, 1), (102010402, 4), (104010404, 6), 4, 4, 8)` |
| inner_order | The first arguments are copies of what an element holds. A call behind them writes its array, the element or both, or stands in an index that fails. | `heap 0` and `value ((101137, 17), (202227, 200780), (101143, 202220), (202344, 100357), ok 101125, err bounds)` |
| inner_traded | `mem.swap` and `mem.replace` of such elements in a field beside a box, also where the new value fails. | `heap+5 heap-5`, then `value (err "zero", ok 48, (9, 7, 80), (2, 4))` |
| inner_found | `slice.get` gives such an element to a guard, an arm and a function. | `heap 0` and `value (15, 6, 9, 100)` |
| inner_exchanged | `mem.swap` of the arrays in two elements. | unsupported expression at `cs` |
| inner_held | A clause reads an element of an array in an element and outlives both. | `heap 0` and `value 8` |
| inner_printed | An array of such records as a result. | unsupported result at `main` |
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
values there are worked out by hand. It accepts the thirteen about inner arrays, and the
evaluator gives the same values, and for the refused ones `value (3, 90)` for
inner_escape, `value (1, 40, 6, 1)` for inner_exchanged and
`value [crate (cells [1, 2], tag 3), crate (cells [4, 5], tag 6)]` for inner_printed.
