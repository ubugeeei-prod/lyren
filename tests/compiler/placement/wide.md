# Programs of wide values

The [value programs](values.md) of what the generator's guide says about the
[40 words](../../../lyren/generate/README.md) of a value, and what the checker and the
evaluator say of them. tuple_long, record_long and option_wider there have one word more.

| Program | Shows | Observed |
| --- | --- | --- |
| row_tuple | A tuple of 40 words, the most that a value has. | `value (1, 2, 3, ..., 40)` |
| row_option | A result with 39 words behind its tag. | `value err (1, 2, 3, ..., 39)` |
| row_full | A record of 40 words is made, given on and held by a function value. | `value 5000001010` |
| row_parts | A function value holds 40 words that a call gave and its call follows, so the function goes on in parts. | `value 46` |
| row_owner | The last of 40 words is a box. | `heap+5 heap-5 heap+6 heap-6`, then `value 90` |
| row_given | An input whose last word of 40 is a box. | `heap+5 heap-5`, then `value 1` |
| row_last | A box at the 14th word of the inputs. | `heap+20 heap-20`, then `value 20` |
| row_past | A box at the 15th word. | `heap+20 heap-20`, then `value 20` |
| row_boxed | Two records of 31 words are alive at once, each in a box. | `heap+105 heap+N heap+160 heap+N heap-105 heap-160`, then `value (51, 216, 6)`. A box that a pattern opens tells no drop |
| row_held | A function value with 41 words. | unsupported input at `ends` |
| rows_copied | A record of 20 words is copied and changed, and the next calls read it from its cells. | `value (103124, 110012, 2085, 2190)` |
| rows_changed | The second argument writes what the first one read, and the names do not fit. | limit 6 at `b` |
| rows_order | The same with 16 words, where they fit: a call, a call in a call, an arm and an index behind the copy. | `value ((103225, 1619), (206340, 1619), (103116, 1619), ok 103121, err bounds)` |
| rows_both | Two records of 20 words, each in cells made from what a call gave. | `value (103203, 110203, 2085)` |
| rows_picked | A call takes one such record from a local and one from another call, and the function goes on in a part before the result has names. | `value (2190, 103)` |
| rows_read | One expression reads five elements of 20 words and a field of a sixth. | `value 10223` |
| owners_most | A record with 14 boxes and four numbers between them. | each box requested and dropped once, then `value 18` |
| owners_past | A record with 15 boxes. | unsupported input at `r` |
| owners_ends | A box at both ends of a record of 40 words. | `heap+100 heap+200 heap-200 heap-100`, then `value 338` |
| owners_mixed | Two inputs of 11 words have their boxes between numbers. | six boxes, each dropped once, then `value 1063` |
| owners_fails | The same callee fails while it holds a box of each. | the same drops, then `fail bounds` |
| owners_apart | Two boxes behind 15 numbers. The result is the one from the heap, not the one from the arena that closes. | `a+2 heap+1 a-2 heap-1`, then `value 1` |
| owners_escape | The result is the other one. | rejected region at `a` |
| owners_held | The result comes out of an option behind the numbers. | `a+2 heap+1 a-2 heap-1`, then `value 1` |
| owners_held_escape | That option holds the box from the arena. | rejected region at `a` |

The checker accepts them all but owners_apart, owners_escape, owners_held and
owners_held_escape, which it leaves unsupported `region`. The evaluator gives the same
values for the ones that the checker accepts, 19 for owners_past, 1004 for row_held and
(103229, 2085, 2190) for rows_changed.
