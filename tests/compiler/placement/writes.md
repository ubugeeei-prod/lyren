# Programs of writes

The [value programs](values.md) of what the generator's guide says about
[writes](../../../lyren/generate/arrays.md#writes), and what the checker and the
evaluator say of them.

| Program | Shows | Observed |
| --- | --- | --- |
| write_elements | The index runs, then the right side, which may read or write the array, and then the write. Elements of one, two and no words. | `log value 4`, then `value ((5, 35, 30, 4), (1, 4294967298))` |
| write_kinds | Elements that are tuples, options and a `fin`. | `value ((1, true, 2), (7, true, 18446744073709551615), some 5, none, some 3)` |
| write_loans | Writes through exclusive inputs, a returned loan and a loan of a loan, which the owner reads. | `value (1011, 2128, 6050, 20, 28)` |
| write_failure | The right side fails after an earlier write, and the array of the caller is dropped. | `fail zero_divisor` |
| write_records | Elements of several words that `mut` inputs take: a record whole, by its fields and through a slice, two at once, an option and a `u64`. | `value ((2, 7, 0, some 23), (4294967297, some 4))` |
| write_undone | A call that takes a record of an array fails after it wrote one field, which stays written. | `value (7, 8, 4, 1)` |
| write_swapped | Callees that swap and replace what `mut` inputs lend: elements of one and of several words, and fields. | `value ((none, some 1, none, some 3), (9, 4, 5), (9, 6, 7))` |
| write_fields | Fields of elements that `mut` inputs take: one inside another, two of one element, and one in a call that fails. | `value ((24, 5000000000, 21), (9, some 24, true), (77, 10, 5))` |
| write_beside | Arguments that read by value what the same call lends to a `mut` input: an element, a field of it and what holds both. | `value ((1, 3, 2, 9, 9), (7, 5, 9, 9))` |
| write_arrays | Elements of an array in a record: two at once, one in a call that fails, and fields of them. | `value (36, (5, 21, 77, 14), (11, 23, 5000000000, true))` |
| write_captured | Function values that lend and write elements of an array around them, also of one in a record that moves after that or into them. | `value (5437, 6294, (3, 1, 8, 6), (4, 5, 3))` |
| write_loop | 100,000 turns that write through one loan. | `value (1249950000, 1249975000, 1250000000, 1250025000)` |
| write_fixed | A write to an array that a plain `let` bound. | rejected ownership at `xs` |
| write_shared | A write through a shared slice. | rejected type at `s` |
| write_past | `xs[4] := 9` of four elements. | rejected type at `4` |
| write_type | `xs[0] := true` of words. | rejected type at `true` |
| write_reader | A shared slice for a `mut (slice u32 2)`. | rejected type at `s` |
| write_unproved | `a[i] := 1` where nothing bounds `i`, so the program checks it. | `value 1` |
| write_closed | A clause value that writes through a loan that it captured. | unsupported input at `s` |
| write_place | `mut xs[0]` of an array that a plain `let` bound gives a new place with a copy of the element. | `value 1` |
| write_lent | `mut x` of a mutable place lends `x`, and without the answers of the checker the generator cannot tell. | unsupported name at `mut` |

The checker accepts write_elements, kinds, loans, failure and loop. The first, the third
and the fourth run there and give the same values, the same log and the same failure.
The evaluator does not store a tuple yet, and write_loop reaches its limit of values, so
these two values come from the rules. write_records, write_undone, write_swapped,
write_fields, write_beside, write_arrays and write_captured pass the checker and the
evaluator gives the same values. The checker gives the same verdicts as the generator,
at the same offsets, for the rejected programs. It accepts write_unproved, whose clause
without a result gets `fail bounds` from its body, write_place and write_lent, which
gives 5. It leaves write_closed unsupported as well.
