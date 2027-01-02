# Programs of pointers

The [value programs](values.md) of what the generator's guide says about
[pointers](../../../lyren/generate/lowering.md), and what the checker and the evaluator
say of them.

| Program | Shows | Observed |
| --- | --- | --- |
| pointer_shared | Pointers that read, from a function, in a function value and in a future. | `value (7, 4, 0x1p-1, 3)` |
| pointer_place | Writes from a call, an arm and a function value, and copies from before them. | `log 2`, `log 3`, then `value (6, 1, 11)` |
| pointer_input | A function writes its own input, and a second local hides a written one. | `value (false, 4)` |
| pointer_lent | Two pointers to a field that a function lends, one of them through a function that picks an input. The generator gives the value, since nothing asks for an address. | `value 42` |
| pointer_lent_address | The call runs once. The pointer to a field of its result names the same field of the input even when its neighbor holds the same value. | `log lend`, then `value (8, 0, false)` |
| pointer_loan_fields | Fields of a record from a call, which owns a box and holds loans. The box ends once the field is read, and a plain field gets a place of its own. | `heap+2 heap-2` and `heap+1 heap-1` three times each, then `value 2` |
| pointer_lent_generic | A closure hands on a generic record whose argument is a loan. The path through it names the owner. | `log d1`, then `value 0` |
| pointer_copied_loan | A function in a place hands on a loan that the generator copied, as the declaration that gives it writes no result. | unsupported expression at `addr (f x)` |
| pointer_copied_record | The same with a loan in a field of a record. | unsupported expression at `(f o)` |
| pointer_copied_alias, pointer_copied_names | The result is a loan by the name of an alias, and in the second so is the input. | unsupported expression at `addr (f x)` |
| pointer_copied_part | A tuple gives such a function. | unsupported expression at `addr (f x)` |
| pointer_read_loan, pointer_read_field | A closure or a local reads a field that is a loan, which gives the words behind it. | unsupported expression at `addr` |
| pointer_copied_result, pointer_copied_choice | A call gives a loan in a result or a generic sum, and an arm takes it out. | unsupported input at `result`, unsupported field at `a` |
| pointer_copied_sum, pointer_copied_new | The same for a plain sum and for a type of its own, which the checker does not read yet. | unsupported expression at `addr`, and at `p` |
| pointer_read_part, pointer_read_arm | A closure takes the loan out of a tuple by a pattern or an arm. | unsupported expression at `addr` |
| pointer_read_letter, pointer_read_element | The loan goes through `id` or an array. | unsupported expression at `addr` |
| pointer_read_outside, pointer_read_place | The pattern stands around the closure, or the function lies in a place. | unsupported expression at `addr` |
| pointer_label_step, pointer_label_arm | Behind `let q := v.r;` a pattern `boxed (q := k,)` takes a record apart. Its `q` is a label, so the last `q` is still the loan. | unsupported expression at `addr` |
| pointer_label_outside | That pattern stands around the closure. | unsupported expression at `addr` |
| pointer_label_input | A label or a type of the first input has the name of the second one, which gives its loan on. | `value (0, 0)` |
| pointer_word_arm, pointer_word_part, pointer_word_label | Behind `let true := v.r;` an arm `true` still compares with the word, also in a tuple, with a type, behind a label and by the name of an import. So the last `true` is the loan. | unsupported expression at `addr` |
| pointer_word_step | `let y := true;` behind that local copies the loan. | unsupported expression at `addr` |
| pointer_word_value | Such a local holds a number, or has the name of a constructor, which it hides. | `value (false, false, true)` |
| pointer_lent_path | `ref v.r.b` and `ref o.v.r.b` lend the place behind the loan, from closures, a place, a declaration and a step. | six times 0, then `false` twice |
| pointer_read_value | The same patterns take numbers out, which have places of their own. | `value (false, false, false, false, 0)` |
| pointer_read_beside | An arm gives on a loan under a written result, which says nothing of the function in a place beside it. | `value (false, 0)` |
| pointer_request | A written local as the input of an operation, which copies it. | `value 40` |
| pointer_failure | A write before a failure stays. | `value (3, ok 2, err 30)` |
| place_turns | 100,000 turns whose number has a record, since a call takes it, in a unit that writes a local. | `value 705282704` |
| place_kept | 100,000 turns with a written local around the match or in its arm. | `value (705082704, 705082705)` |
| place_moved | 20,000 turns that also pass a box on. | `heap+3 heap-3`, then `value 60003` |
| place_owner | A box that lives across the match goes after the last call, so its turns keep their frames. | `heap+3 heap+2 heap+1 heap+0 heap-0 heap-1 heap-2 heap-3`, then `value 12` |
| place_partial | An empty record acquires y then x. They end newest first. | `heap+2 heap+1 heap-1 heap-2`, then `value 7` |
| place_complete | Writing z publishes the same record. Its fields end in reverse declaration order. | `heap+2 heap+1 heap-2 heap-1`, then `value 7` |
| place_exchanged | Writing `h.tag` leaves g newest. Replacing h with `mem.replace` or `mem.swap` makes h newest. | `heap-1 heap-2`, then `heap-2 heap-3 heap-1` and `heap-2 heap-4 heap-1`, then `value 123` in parts |
| place_lent_owner | A call borrows y. Leaving it alone or updating its box keeps x newest. Writing or replacing the whole y makes it newest. | `heap-1 heap-2`, then `heap-2 heap-1 heap-3`, `heap-2 heap-4 heap-1` and `heap-2 heap-5 heap-1`, then `value 6` |
| place_lent_swap | Swap a slice element with a whole field, directly and through a returned loan. In both directions the new field drops first. | `r-4 r-1 r-2` twice, then `value 1` |
| place_arms | Each arm fills the same two fields in its own order. | `heap+2 heap+1 heap-1 heap-2 heap+3 heap+4 heap-4 heap-3`, then `value 12` |
| place_array | The second call gets the block of the first for an array that nothing writes. The third call writes behind a move and once more. | `heap+1 heap+2 heap-2 heap-1 heap+3 heap+4 heap-4 heap-3 heap+5 heap+6 heap+7 heap+8 heap-6 heap-5 heap-8 heap-7`, then `value 123` |
| place_failed | The last write fails before publication. | `heap+2 heap+1 heap-1 heap-2`, then `value 9` |
| place_cancel | Cancellation drops the unfinished replacement before the live fields and before the parent returns. | `heap+2 heap+1 heap+4 log ready log winner heap-4 heap-1 heap-2 log returned`, then `value 4` |
| place_replace | The old fields end newest first and the new record ends in reverse declaration order. | `heap+2 heap+1 heap+3 heap+4 heap-1 heap-2 heap-4 heap-3`, then `value 7` |
| place_recursive | Each invocation drops its own fields on return. | `heap+12 heap+2 heap+11 heap+1 heap+10 heap+0 heap-0 heap-10 heap-1 heap-11 heap-2 heap-12`, then `value 1` |
| place_lent | A last call takes a loan of a field, the address of a place or a function that holds it. The place ends after the call. | `value (7, 4, 4, (7, 6))` |
| place_tries | A match and a call end an attempt, and the place around it is written later. | `value (11100, 16004, 18007)` |
| array_ends | 20,000 turns each: an array with a lent element, around a match, passed on and copied. | `value (200030000, 3, 180001, 12)` |
| array_ends_views | A last call takes a loan, a slice, a text, a function or an element of an array, which ends after it. | `value (1326, 1326, 218, 892, 100)` |
| array_ends_owner | A box beside the array goes after the last call, so its turns keep their frames. | `heap+3 heap+2 heap+1 heap+0 heap-0 heap-1 heap-2 heap-3`, then `value 12` |
| inner_packed | Rows of three octets that are written, copied and read. | `value (30, 40, 60, 7, 9, 3, 50)` |
| inner_fails | A literal whose second or third row fails, which drops the rows before it. | `value (ok 12, err "three", err "three", 70)` |
| inner_lent | A `mut` input takes an element of a row, and an index past either end. | `value (ok (), err bounds, err bounds, 1, 2, 3, 5)` |
| inner_borrowed | A `ref` input takes a row in place as `(block, start)` without copying. | `value (34, 23412, 1)` |
| inner_shown | Three levels as a result. | `value [[[1, 2]], [[3, 4]]]` |
| inner_escape | A function gives back a slice of the row that it borrowed. | `value (3, 90)` |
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
| pointer_indexed | One index evaluation per shared pointer, including a failed lookup. | `log 1`, `log 2`, then `value (ok 4294967303, err bounds)` |
| pointer_snapshot_address | A copied array element has no observable address. | unsupported expression at `samples` |
| pointer_held | A pointer in a tuple. | `value 6` |
| pointer_payload | A pointer in a generic record, which the payload of a sum holds. | `value 42` |
| pointer_wide | A write to a `u64`. | `value 4294967298` |
| pointer_unnamed | A pointer to a value without a name. | unsupported expression at `(u32 3)` |

The checker accepts all of them. The evaluator gives the same values and logs.
For pointer_unnamed it gives 3, as the place lasts until the body ends.

The checker accepts the six about places too. The evaluator gives the same values for
place_owner and place_tries. It does not write fields yet, and place_turns, place_kept
and place_moved reach its limits, so the values of these four are worked out by hand.

The checker accepts the three about arrays that end. The evaluator gives the same values
for array_ends_views and array_ends_owner and reaches its limits in array_ends, so the
values there are worked out by hand. It accepts the thirteen about inner arrays, and the
evaluator gives the same values, and for the refused ones `value (1, 40, 6, 1)` for
inner_exchanged and
`value [crate (cells [1, 2], tag 3), crate (cells [4, 5], tag 6)]` for inner_printed.
