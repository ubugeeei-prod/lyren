# Programs of slices

The [value programs](values.md) of what the generator's guide says about
[slices](../../../lyren/generate/arrays.md#slices), and what the checker and the
evaluator say of them.

| Program | Shows | Observed |
| --- | --- | --- |
| slice_ranges | Every form of a range that the checker proves, of arrays and of slices. | `value (20, 30, 40, 40, 60)` |
| slice_kinds | Slices of elements of two and four words and of a signed number. | `value ((4294967298, 18446744073709551615), (3, "c", true), -2)` |
| slice_passed | Slices as inputs and results, one whose length is hidden, in a clause value and in a future. | `value (3722, 307, 4000, 6)` |
| slice_order | What is selected, the bounds and the index run once and in this order. | `log 1` to `log 5`, `log pick`, `log 6`, then `value (24, 50)` |
| slice_parts | Ranges of an array in a field, a row and an element. An index on the way and a bound that change a number run once and in order. Exclusive ranges write in place, two at a time, and a call that fails leaves what it wrote. | `value ((57, 67, 45, 78), (3, 34, 35, 97, 8))` |
| slice_failure | A call fails while a slice lends the array of its caller. | `fail zero_divisor` |
| slice_loop | 100,000 turns that pass a slice on. | `value 250000` |
| slice_hidden | An index of a `slice u32` that nothing bounds, so the program checks it. | `value 4` |
| slice_unproved | `xs[n..4]` where nothing bounds `n`, so the program checks the range. The checker asks for a row that names the failure. | `value 0` |
| slice_open | `xs[1..n & 3]`, whose bounds nothing compares, so the program does. The checker asks for a row here too. | `value 0` |
| slice_past | `xs[1..3]` of two elements. | rejected type at `3` |
| slice_backwards | `xs[3..2]`. | rejected type at `3` |
| slice_longer | Two elements for a `slice u32 3`. | rejected type at `xs` |
| slice_viewed | An array for a `slice u32 2`. | unsupported expression at `xs` |
| slice_unit | A range of an array that the unit declares. | `value 5` |
| slice_rows | `slice.get` and `slice.at` give rows of nested arrays: to arms, a guard, a let and a call, and one that nothing names. | `value (12, 134, 56, 9, 634, 6, 12, 0)` |
| table_bits | Floating numbers given as their bits, a NaN with a payload too, beside numerals, in an option and in a tuple. | `value (0x1p-1, 1, 9218868437227405313, 0x1p-1, (some 0x1p-1, 3), (none, 0x1p-1))` |
| table_cases | Tables of a sum, an enumeration, options and results, one behind another. | `value ((3, 1, 2), (75, 0, 12, 108), some (1, some 4294967296), err "no")` |
| table_functions | A table of functions of the unit, one of them generic, and of clauses. | `value (49, 49)` |
| table_kinds | [Constant tables](../../../lyren/generate/arrays.md#constant-tables) of numbers of one to four words, of truth values and of texts. | `value ((18446744073709551615, -4294967297, 255), ("add", "a\nb", false), 0x1p-1, 340282366920938463463374607431768211455)` |
| table_lent | A table for a `ref (array u32 4)`, a slice of one that a function gives back, and an array beside it. | `value (6, 0, some 7, 0, 11)` |
| table_many | 30,000 reads of a table of 300 elements. | `value (1258474700, 55166, 58743, 25792)` |
| table_passes | A table of records, each a name, a number and a function. | `value (("twice", 10, 2), ("grow", 31, 7))` |
| table_tuples | A table of tuples, which hold a text and a tuple, in front of another table. | `value ((2, "sub", (5, 4294967296)), (0, "none", (0, 0)), 99)` |
| text_full | A table of 2,048 texts with 32,768 bytes, as many of both as the runtime holds, each read once. | the first four, the last four and `32768` |
| packed_kinds | Arrays, [tables](../../../lyren/generate/arrays.md#elements-of-less-than-a-word), `stack.array` and slices of elements of one or two bytes, with writes through a loan and a part read as `bytes`. | `value (-1, -128, 65535, 258, -1, 32767, -32768, false, 255, -3, 200, 205, 160)` |
| packed_letters | Slices of truth values and of `i16` for a letter, and `slice.get` of octets. | `value (4, false, true, 2, -7, 254)` |
| packed_given | `main` gives an array of `i8`. | `value [-1, 127, -128, 0, 7]` |
| packed_vectors | Vectors of `u8`, `i16` and `bool` that grow, are written, popped and viewed as `bytes`, some through a function for any element. | `value (16, 7, 99, -300, 32767, some -1, false, true)` |
| packed_view | A push after the last use of a view as `bytes`. MEM.ALLOC.186 refuses one before it. | `value (1, 1, 2)` |
| slice_guessed | A slice of `[4, 5]`, which a binding names, for a `slice u8 2`. | unsupported expression at `xs` |
| slice_generic | A slice for a type parameter. | unsupported instance at `xs` |
| slice_option | A slice in an option. | unsupported instance at `xs` |

The checker accepts slice_ranges, kinds, passed, order and failure, whose runs give
the same values and logs or fail as the programs do, and slice_loop, whose run
reaches limit 7, so its value comes from the rules. It accepts slice_unit and
the tables, whose runs agree, but that of table_many reaches a limit. It also accepts
slice_guessed, generic and option, whose verdicts are the generator's own. The first two
run and give 5, and the last one is unsupported there. It rejects
slice_hidden, which states no failure, and gives the same verdicts as the generator, at
the same offsets, for the others.
