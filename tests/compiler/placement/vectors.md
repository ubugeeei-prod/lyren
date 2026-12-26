# Programs of vectors

The [value programs](values.md) of what the generator's guide says about
[vectors](../../../lyren/generate/vectors.md), and what the checker and the evaluator
say of them. The expected events and values come from the rules of
[collection storage](../../../lyren/.x/spec/43-operations.md#collection-storage).

| Program | Shows | Observed |
| --- | --- | --- |
| vector_words | Two calls push two words each through a loan, which grows it to 1, 2 and 4, a write reads another element and a fifth push gives the capacity 8. | `r+[8]`, `r-[4]`, `log 5 of 8, 9`, `value 250263001` |
| vector_wide | Records of six words move when the buffer grows, the third push gives its record back, and a write replaces the first one. | `r![4]`, `value ((4294967299, "w", some 4), 3)` |
| vector_owned | A write drops the old leaf, a refused push drops the new one, and the end drops the rest from the last to the first. The elements come from another arena than the buffer. | `s-1`, `r![4]`, `s-5`, `s-N`, `s-3`, `s-2`, `s-4`, `r-[2]` |
| vector_moves | Vectors of cells as results, inputs, arms and values without a name, each dropped once. | each `r+[2]` has its `r-[2]`, `value 222` |
| vector_failure | An index past the end fails in a call that owns one vector and borrows another. The owned one goes, the borrowed one keeps its push. | `heap-2`, `heap-1`, `r-[2]`, `value (err bounds, 5, 6)` |
| vector_empty | A record of `()` and `fin 1` and a sum of one constructor take no slots, and an `option ()` does. | `value (0, 2, 4294967295, some (), true)` |
| vector_marks | A sum of three constructors, each with `()`, takes a slot for its tag. | `value (some (green ()), green (), blue (), 4)` |
| vector_sole | An element that has one value takes no slot, and a read and a pop give that value with its tags. | `value (((), err 0, ok 0), some ((), err 0, ok 0), none)` |
| vector_index | Indexes of 64 bits and with a sign, past the end and before the start. | `value (ok 8, err bounds, err bounds, ok 7, err bounds)` |
| vector_picked | `attempt bounds` and `attempt zero_divisor` around a call that may fail with either. | `value (ok (err bounds), err zero_divisor, err bounds, ok (err zero_divisor))` |
| vector_loop | 2,000 pushes in a loop. | `value 2001000` |
| vector_cells | Two vectors of 600 cells, each written 600 times. | `r-[1024]`, `value 1200` |
| vector_popped | A pop of records of four words and of an element that is `none` itself. A push takes the free slot again. | `value (some (entry (key 4294967299, name "c")), 1, some none, none)` |
| vector_dropped | 2,200 cells and a box that a discarded pop drops at once, and pops of an empty vector. | `heap-2`, `log popped`, `heap-1`, `value 10` |
| vector_kept | A local for the box that a pop gives, which finds none. | `value 0` |
| vector_viewed | The lengths of views of an empty vector, before and after a push, and of pairs. The replay has no answers of the checker, so RUN.STORE.056 to 060 read elements. | `value (0, 2, 3, 1)` |
| vector_seen | A view of boxes. | unsupported expression at `vector.view` |
| vector_given | A match reads the push of an owned element. | `heap-1 r-[1]`, then `value 0` |
| vector_letters | Generic functions make, take, fill, shorten and measure a `vector a`, at a `u64`, a pair and a box. | `r-[4]`, `r-[2]`, `heap-4`, `heap-3`, `r-[2]`, `value ((some 4294967299, 3, 31), 2)` |
| vector_guessed | The literal of the first argument is a `string`, and the vector holds `str`. | unsupported instance at `xs` |
| vector_counted | The general `len` of a vector that its argument makes, which goes behind the count, and of one that a local keeps. | `r-[1]`, `r-[2]` for the first before the second begins, `value (2, 2, 6, 0, 3)` |
| vector_field | A record with a vector, which goes with it. | `value 1` |
| vector_fields | Pushes and pops of `h.xs` of a `mut` input and of `p.inner.xs` of a local, where nothing writes a place. | `heap-6` for the box of the pop, at the end `r-[1] heap-5 r-[2]`, then `value (1, 2, some 7)` |
| vector_steps | Functions as elements. The buffer moves two of them, a refused push gives one back and a pop another. | `r![4]`, then `value (42, ok 20, 35, 1)` |
| vector_parts | `xs[i].b := e;` drops the old box once the new one stands there, `f xs[0].b` lends the box alone, and two elements are lent to one call, which swaps their boxes. | `heap+7`, `heap-4`, `heap+9`, `heap-2`, `value (4, 7, 9)` |
| vector_parts_failing | A callee writes the box of the element that it got and fails after that. The element has the new box, which goes with the vector. | `heap+9`, `heap-2`, `heap-9`, `fail bounds` |
| vector_arrays | Calls take the arrays of two elements, and one fails after its write. Such an array is written, also with a value that fails, exchanged with another one and with a local, and replaced, also in a vector in a field and in a record of the element. | each `r+` has its `r-`, `heap 0` and `value ((1303, 740, err "nine", ok 40), (2008, 709, 406, err "zero"), (204, 507, 1), (204, 303, 0))` |
| vector_arrays_reused | The old array of an exchange and copies of an element and of its array are read after later pushes have taken the memory that the writes gave back. | `heap 0` and `value ((10203, 20304, 10203, 20304), 50907, 80808, 707172)` |
| vector_array_lent | Calls take an element and a row of an array in an element and a record of an inner array, and one fails after its write. Such parts are replaced and exchanged, also behind a vector in a field, with an index that changes a number and with one past the end. Later pushes take the freed memory, and a `ref` input reads the vector. | each `r+` has its `r-`, `heap 10` and `value (((15, 8, 13, 6), err bounds, 1, (3, 9, 40594)), ((7, 70809, 5, 40508), 40506, 70809, 12122))` |
| vector_array_parts | An element of an array in an element is written, also with a value that fails, and a row, also behind a vector in a field and beside an owner. The right sides push to another vector, and later pushes take the freed memory. Indices that change a number run once, before the right side reads it. | each `r+` has its `r-`, `heap 7` and `value (((20304, 10208, 70605), (1278, 9845, 5678)), (63, 10203, 422004), (7, 1234, 2371))` |
| vector_copied | Elements with arrays copy into locals, arguments, a result, an arm, an option and another element, also from a field, a tuple and an option. Later writes, an exchange, a pop and pushes do not reach the copies. | each `r+` has its `r-`, `heap 0` and `value ((204, 207, 507, 507, 507), (204, 103, 204, 807), (204, 207, 1), (2, 5))` |
| vector_copied_clause | A clause copies such an element and writes it after that, and another one gives a copy. The evaluator has no such capture yet, so the value comes from the rules. | `heap 0` and `value (205, 103, 107, 207)` |
| vector_copied_sum | An element that is a sum with an array is read by value. Its slot has no copy yet. | unsupported expression at `vs` |
| vector_index_once | An index that changes a number runs once in reads of an array in an element, in loans, writes and exchanges, also behind a field. One that fails has run once, and nothing is written. | each `r+` has its `r-` and `value ((15, 5, 94, 406, 6), (15, 8, 11), (7, 7), 15, (3, 6, 6))` |
| vector_part_late | A failure of `e` in `xs[0].b := e;` leaves the old box. | `log e runs` twice, `heap-2`, `fail bounds` |
| vector_part_past | The index of `xs[i].n := e;` is past the end, so `e` never runs. | `heap-2`, `fail bounds`, no log |
| box_wide | Boxes of a `u64`, a bool, a `u8` and an `option u32`, which a slot holds in its two words. Each event shows the first one. | `r+2`, `r+1`, `r+7`, `r+2`, `r-2`, `r-7`, `r-1`, `r-2` |

The checker accepts vector_words, failure, index, picked, loop, cells, given and
field. Their runs give the same values and logs, as far as they stay below limit 5,
which vector_loop and vector_cells reach, so their values come from the rules. The
verdicts of given and field are the generator's own. The checker leaves the others
unsupported: it types no vector of a record with a text behind a loan, no recursive
sum in an arena that a handler names and no match on `xs[i]`. The evaluator runs
vector_wide, moves and guessed to the same values.

A broken runtime shows in them, as these changes did:

- `vector_drop` skips the elements: vector_owned and vector_failure stop with
  `fault: a live slot has no owner`.
- `drop_elements` or the write keeps the cells: vector_cells stops without its last
  events, since a machine has 1,024 cells.
- A write drops the new element and not the old one: vector_owned stops with
  `fault: drop of a slot that is not live`.
- `vector_index` and `vector_get` let the length itself pass: vector_index and
  vector_failure stop with `fault: index past the end of an array`.
