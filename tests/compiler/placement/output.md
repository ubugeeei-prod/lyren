# Programs that print

The [value programs](values.md) of `print`, `println` and `debug`, see
[chapter 30](../../../lyren/.x/spec/30-execution.md#output). A test spells what they
write as an entry of `log`, and [tests/stdlib/io](../../stdlib/io/transcript.txt) shows the
octets.

| Program | Shows | Observed |
| --- | --- | --- |
| debug_arrays | Two constructors use the same word for different arrays. | `log value flags ([true], numbers ([1, 2], end))`, then the same rows as the value |
| debug_boxes | A list of boxes that goes in and comes out. | `log value cons (box 3, cons (box 4, nil))`, then the same list as the value |
| debug_fields | A list of records, whose words lie in blocks, that goes in and comes out. | `log value cons (finding (line 1, width 9), cons (...))`, then `value 13` |
| debug_nested | A tuple and an option that hold a list of trees, which `main` gives in a tuple. | `log value (cons (node (leaf, leaf), nil), 3)`, the option's entry, then both as the value |
| debug_order | A number in a pipe, a pair and nested arrays, between `log` and `println`. | six entries, then `value 6` |
| debug_owner | A string that goes in and comes out, its loan, a box and its loan. | six entries, one drop, then the string and 7 |
| debug_parts | A tuple and a record that hold a list, which `main` gives in a tuple. | `log value (cons (1, cons (2, nil)), 3)`, the record's entry, then both as the value |
| debug_records | A list of records that hold lists, which goes in and comes out. | `log value cons (team (name "a", members cons (1, cons (2, nil))), nil)`, then the same list as the value |
| debug_slots | A list, a sum in slots, that goes in and comes out. | `log value cons (1, cons (2, nil))`, then `value 2` |
| debug_sums | A number of successors and a tree of an `i8`, a bool and itself, which `main` gives too. | `log value succ (succ zero)`, the tree's entry, then the same tree as the value |
| float_carried | Only a sum says that the program has floating numbers. A match reads them, and `main` gives an array of it. | `log true false`, then the three values |
| println_chosen | Arms that both give `print`, and a pair of `println` and `log`. | four entries, then `value 5` |
| println_order | `print` and `println` of a `str` and of a string, between two entries of `log`. | `log a`, `log b`, `log b`, `log b\ta`, `log c\n`, then `value 5` |
| println_value | `println`, `print` and `log` as functions that another one calls. | eight entries, then `value 5` |
