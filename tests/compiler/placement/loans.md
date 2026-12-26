# Programs of lent owners

The [value programs](values.md) of what the generator's guide says about a
[loan of an owner](../../../lyren/generate/lowering.md), and what the checker and the
evaluator say of them.

| Program | Shows | Observed |
| --- | --- | --- |
| lent_owner | Calls borrow a list and a tree of boxes, and pass them on. | Each drops once at the end of `main`, then `value 18` |
| lent_whole | A `mut` input of a word and of a list, read through a `ref` input. | `value 66` |
| lent_back | Functions that give a loan back, bound and lent again. | `value 18` |
| lent_blocks | A pattern names an array and a vector of boxes in a slot. Both change, and a write drops the old box. | `heap+8 heap-5`, at the end `heap-N heap-6 heap-8 r-[2] heap-1`, then `value 472` |
| lent_replaced | An arm writes a whole vector that it names, then an element of it, exchanges it with another one and replaces that. | `heap-1 r-[1]` for the first vector, `heap-8` for the element and `heap-7 r-[1]` for the last one, then `value (1, 2, 6, 4, 9)` |
| lent_rows | A call takes a row of a field as a `mut` input. One fails while another waits for its argument, and one fails after a write. | `heap 0` and `value (err bounds, 4, ok 2, (9, 2, 8), (9, 5, 8))` |
| lent_traded | An input lends a row of its field on and replaces another, and two rows swap. | `heap 0` and `value ((9, 9, 8), [8, 4], 9, (6, 7, 5, 9))` |
| lent_row_held | A function value would keep a row that it borrowed. | unsupported input at `bump` |
| lent_wide | Calls change an element of 18 words and a field of 17 words. One fails after its write, and one while the element waits. | `heap 0` and `value ((ok 210, 100, 7, 224), (err "nine", 9, 126), (err "zero", 100, 117), (1, 65, 65, 5))` |
| lent_wide_held | Calls change an element of 17 words of a vector and of an array in a field, and one of 16 words. The elements beside them keep their words. | `heap 0` and `value (((101, 116, 7, 223), (7, 223, 101, 116)), (1, 101, 116, 7, 223, 5), (1, 7, 122, 201, 215, 5))` |
| lent_made | A list made for a recursive call. The caller drops it after the call. | `heap+N heap-N`, then `value 8` |
| lent_box | `box list` as an input, a result, a written type and a loan. | `value 12` |
| lent_after | A list made for a loan beside an owned argument. | unsupported expression at `(cons (2, nil))` |
| lent_record | Calls borrow a record, a record in it and its fields. One is made for its call. | after `heap+7`: `heap-7 heap-6 heap-5 heap-3 heap-2 heap-1`, then `value (5, 5, 30, 19)` |
| lent_failing | The argument after a lent tuple fails. A tuple of the scope stays, and one made for the call goes. | `heap+3 heap+4 a+8 a!9 a-8 heap-4 heap-3`, then `heap-6 heap-5` and `value 3` |
| lent_turns | 200,000 turns pass the loan of a record on. | `value 800000` |
| lent_clause | A clause holds the loan of a record and lends it and its fields. | `heap-2 heap-1`, then `value 43` |
| lent_holder | Matches on loans of an option, a result and a sum in a part, with a guard and with a binder for the sum inside. | Six slots, each once, then `value (272, 7, 4, 10)` |
| lent_late | The argument after a lent option fails. An option of the scope stays, and one made for the call goes. | `heap+3 a+8 a!9 a-8 heap-3`, then `value 8` |
| lent_sum | Loans of declared sums with a box, by themselves and in a part. | `heap-9 heap-1 heap-5 heap-4`, then `value 1328` |
| lent_generic | The loan of a record with type parameters, opened by a pattern. | `heap-5 heap-1`, then `value 24` |
| lent_returned | A function gives the loan of a tuple back. | `heap+1 heap-1`, then `value 3` |
| lent_behind | A tuple made for a loan behind an owned argument. | unsupported expression at its first `box` |
| lent_letter | `ref a` takes an owner. | `heap+N heap-N`, then `value 7` |
| lent_shared | A shared loan where an exclusive one is asked for. | rejected type at `xs` |
| lent_written | A pointer that would write a list. | unsupported expression at `xs` |
| lent_place | A function gives a `mut u32` back. | unsupported expression at `n` |

The checker rejects lent_shared at the same offset and accepts the others. The
evaluator gives the same values, and `value 6`, `value 4`, `value 3` and `value (1, 8)`
for lent_after, lent_place, lent_behind and lent_row_held. It reaches limit 6 at lent_turns, and it does not support
the clause of lent_clause or the pointer of lent_written.

## Changed beside an owner

A `mut` loan of a record with owners may change its numbers. The boxes stay.

| Program | Shows | Observed |
| --- | --- | --- |
| changed_passed | A `mut` loan of a record with a box is read and lent on. | `heap+1 heap-1`, then `value 14` |
| changed_count | Numbers change through a loan and in the local, also in a record inside. | `heap+1 heap-1`, then `value 1162` |
| changed_failing | A step fails after a write. | `heap+1 a+8 a!9 a-8 heap-1`, then `value 16` |
| changed_fields | Fields of three types change between two boxes. | `value (7, true, 8, 0)` |
| changed_moved | The record moves after a write. | `heap+1 heap-1`, then `value 5` |
| changed_taken | It moves so in one arm, into a clause that writes it, into a pattern, and before and after a step that fails. | Six boxes, each once, then `value ((106, 7), (307, 46))` |
| changed_owner | A new box takes the place of an old one. | `heap+1 heap+9 heap-1 heap-9`, then `value 4` |

The checker accepts these, and the evaluator gives the same values. For changed_taken it
does so without the clause, which it does not run.

## Held by functions and futures

| Program | Shows | Observed |
| --- | --- | --- |
| held_clause | A clause names two lists, and a function calls it twice. | `value 19` |
| held_nested | A clause inside another one names a list around both. | `value 24` |
| held_future | Futures name a list, alone and in a `join`. | `value (2, (3, 4))` |
| held_kinds | Clauses name a box, a cell and an array, whose elements they read and write. | `value (2, (5, 4, 6), 9)` |
| held_partial | `head xs` keeps the loan for its second input. | `value 11` |
| held_given | A function gives a clause back that names its loan. | `value 5` |
| held_made | A partial application keeps the loan of a list made for it. | unsupported input at `head` |
| held_moved | A clause lends a list and then takes it. | `value 3` |
| held_matched | A clause matches on a list, which takes it. | `value 3` |
| held_element | A clause reads `xs[1]` and outlives the array. | unsupported expression at `xs` |
| held_field_element | A clause reads `p.r[1]` and outlives the record. | unsupported expression at `p.r` |

Each list that is only lent drops once, at the end of the scope that made it. The
checker accepts all eleven. The evaluator gives the same values, and `value 5` for
held_made and `value 4` for the two on elements.

## Taken by functions and futures

A clause or a future whose body moves an owner takes it. The function value owns it
then, and drops it where nothing calls the function.

| Case | What it shows | Native result |
| --- | --- | --- |
| taken_called | A clause that is called and one that another function calls. | `value 11` |
| taken_idle | Neither is called, so the callee and the scope drop the boxes. | `value 3` |
| taken_arm | One arm moves the box, and the other one leaves it to be dropped. | `value 9` |
| taken_beside | A clause takes one box, lends another one and copies a number. | `value 21` |
| taken_inner | A clause in a clause lends a box or takes it from the outer one. | `value 13` |
| taken_partial | Two partial applications hold a box, and one is not called. | `value 7` |
| taken_future | A future awaits one that took a box, and a function gives one. | `value 11` |
| taken_places | Clauses take a cell and an array. | `value 12` |
| taken_escapes | A clause that holds a box leaves the arena of the box. | rejected region at `a` |
| taken_two | A clause takes two boxes. | `value 10` |
| taken_field | Clauses read a field of a record with a box, which stays outside. | `value 27` |
| taken_forked | A task takes a box. | unsupported expression at `fork` |
| taken_copies | Clauses write a captured array and copy it, and one writes a captured number twice. | see its `.out` |

Each box drops once. The checker accepts all but taken_escapes, whose region it leaves
unsupported. The evaluator gives the same values and `value 5` for taken_forked. It
leaves taken_field unsupported.

## Guards beside a loan

When only guards tell clauses apart, a match takes the first input that has a name as
its subject, so the subject may be a loan or a function. Each arm names it then.

| Case | What it shows | Native result |
| --- | --- | --- |
| guard_loan | A sum over a lent array ends by a guard on the index. | `value 11` |
| guard_function | Two guards beside a function that holds a local. | `value 37` |
| guard_calls | A guard calls the function that the arm names. | `value 5` |
