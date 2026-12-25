# Programs of lent owners

The [value programs](values.md) of what the generator's guide says about a
[loan of an owner](../../../lyren/generate/lowering.md), and what the checker and the
evaluator say of them.

| Program | Shows | Observed |
| --- | --- | --- |
| lent_owner | Calls borrow a list and a tree of boxes, and pass them on. | Each drops once at the end of `main`, then `value 18` |
| lent_whole | A `mut` input of a word and of a list, read through a `ref` input. | `value 66` |
| lent_back | Functions that give a loan back, bound and lent again. | `value 18` |
| lent_made | A list made for a recursive call. The caller drops it after the call. | `heap+N heap-N`, then `value 8` |
| lent_box | `box list` as an input, a result, a written type and a loan. | `value 12` |
| lent_after | A list made for a loan beside an owned argument. | unsupported expression at `(cons (2, nil))` |
| lent_letter | `ref a` takes an owner. | unsupported instance at `xs` |
| lent_shared | A shared loan where an exclusive one is asked for. | rejected type at `xs` |
| lent_written | A pointer that would write a list. | unsupported expression at `xs` |
| lent_place | A function gives a `mut u32` back. | unsupported expression at `n` |

The checker rejects lent_shared at the same offset and accepts the others. The
evaluator gives the same values, and `value 6`, `value 7` and `value 4` for
lent_after, lent_letter and lent_place. It does not support the pointer of
lent_written either.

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

Each list that is only lent drops once, at the end of the scope that made it. The
checker accepts all ten. The evaluator gives the same values, and `value 5` for
held_made and `value 4` for held_element.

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

Each box drops once. The checker accepts all but taken_escapes, whose region it leaves
unsupported. The evaluator gives the same values and `value 5` for taken_forked. It
leaves taken_arm, taken_inner and taken_field unsupported.

## Guards beside a loan

When only guards tell clauses apart, a match takes the first input that has a name as
its subject, so the subject may be a loan or a function. Each arm names it then.

| Case | What it shows | Native result |
| --- | --- | --- |
| guard_loan | A sum over a lent array ends by a guard on the index. | `value 11` |
| guard_function | Two guards beside a function that holds a local. | `value 37` |
| guard_calls | A guard calls the function that the arm names. | `value 5` |
