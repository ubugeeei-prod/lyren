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
| held_moved | A clause lends a list and then consumes it. | unsupported expression at `xs` |
| held_matched | A clause matches on a list. | unsupported expression at `xs` |
| held_element | A clause reads `xs[1]` and outlives the array. | unsupported expression at `xs` |

Each list drops once, at the end of the scope that made it. The checker accepts all
ten. The evaluator gives the same values, and `value 5`, `value 3`, `value 3` and
`value 4` for the last four.

## Guards beside a loan

When only guards tell clauses apart, a match takes the first input that has a name as
its subject, so the subject may be a loan or a function. Each arm names it then.

| Case | What it shows | Native result |
| --- | --- | --- |
| guard_loan | A sum over a lent array ends by a guard on the index. | `value 11` |
| guard_function | Two guards beside a function that holds a local. | `value 37` |
| guard_calls | A guard calls the function that the arm names. | `value 5` |
