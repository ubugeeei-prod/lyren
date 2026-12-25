# Programs of wide values

The [value programs](values.md) of what the generator's guide says about the
[40 words](../../../lyren/generate/README.md) of a value, and what the checker and the
evaluator say of them. tuple_long, record_long and option_wider there have one word more.

| Program | Shows | Observed |
| --- | --- | --- |
| row_tuple | A tuple of 40 words, the most that a value has. | `value (1, 2, 3, ..., 40)` |
| row_option | A result with 39 words behind its tag. | `value err (1, 2, 3, ..., 39)` |
| row_full | A record of 40 words is made, given on and held by a function value. | `value 5000001010` |
| row_parts | A function value holds 40 words and its call follows, so the function goes on in parts. | `value 40` |
| row_owner | The last of 40 words is a box. | `heap+5 heap-5 heap+6 heap-6`, then `value 90` |
| row_given | An input whose box lies behind the first 14 words. | unsupported input at `w` |
| row_last | A box at the 14th word of the inputs, the last place for an owner. | `heap+20 heap-20`, then `value 20` |
| row_past | A box at the 15th word. | unsupported input at `held` |
| row_held | A function value with 41 words. | unsupported input at `ends` |

The checker accepts them all. The evaluator gives the same values, 1 for row_given,
20 for row_past and 1004 for row_held.
