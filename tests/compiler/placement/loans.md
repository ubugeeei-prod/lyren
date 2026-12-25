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
