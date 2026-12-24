# Computation programs

These programs realize rows of [computation.jsonl](../computation.jsonl)
with the native toolchain. The [CLI suite](../../../build/tests/executable.lyr)
builds each one with `--profile release` as the `app` member of a
`lyren new` project. It checks the exit status and both output streams, or
the row that the [cost query](../../../compiler/README.md#effects-and-arena-cost)
prints for a function.

| ID | Program | Observation |
| --- | --- | --- |
| computation_strict | [strict.lyr](strict.lyr) | Exit 0 with `ABABCABD` on stdout. |
| computation_row | [rows.lyr](rows.lyr) | `answer` row `{write}`, 0 requests, 0 bytes |
| computation_count | [rows.lyr](rows.lyr) | `pair_cells` row `{alloc}`, 2 requests, 2 bytes |

## Strict prefixes

The supplied arguments `write 65` and `write 66` print A and B once, when
the prefix is bound. Each of the two calls prints the retained A and B,
then its own argument. Direct calls that evaluated the arguments again
would print `ABABCABABD`. S0 revision 7 keeps a
[prefix](../../spec/s0/#currying-and-products) only in a local binding,
so this covers partial application of words. It says nothing about
labeled product inputs or delayed inputs.

## Effect rows

S0 has no declared effects, so the query infers the operations a call
may request from the code C0 emits: alloc, read and write. Both arms of
`answer` write, and its row names write once. `pair_cells` requests two
allocations from C0's arena, the only allocation handler in S0. Its row
names alloc once and still counts two requests.

## Remaining rows

S0 has no places, ownership, function values, handlers or futures.

* `computation_split`, `computation_overlap` and `computation_escape`
  need loans of places. S0 also rejects every escaping prefix, so the
  copy that `computation_escape` must still accept cannot run.
* `computation_move`, `computation_twice` and `computation_zero` need
  owned and linear captures. S0 lets a prefix run twice, but without
  ownership that cannot tell `computation_move` from `computation_twice`.
* `computation_pointer`, `computation_opaque` and `computation_open`
  need function values.
* `computation_lazy`, `computation_region`, `computation_delegate`,
  `computation_handler`, `computation_tail` and `computation_repeat`
  need effect rows with handlers, regions and continuations.
* Eight rows from `computation_unpolled` to `computation_recursive` need
  futures.
