# Computation programs

These programs realize rows of [computation.jsonl](../computation.jsonl)
with the native toolchain. The [CLI suite](../../../build/tests/executable.lr)
builds each one with `--profile release` as the `app` member of an
`lr new` project and checks the exit status and both output streams.

| ID | Program | Observation |
| --- | --- | --- |
| computation_strict | [strict.lr](strict.lr) | Exit 0 with `ABABCABD` on stdout. |

The supplied arguments `write 65` and `write 66` print A and B once, when
the prefix is bound. Each of the two calls prints the retained A and B,
then its own argument. Direct calls that evaluated the arguments again
would print `ABABCABABD`. S0 revision 7 keeps a
[prefix](../../spec/s0/#currying-and-products) only in a local binding,
so this covers partial application of words. It says nothing about
labelled arguments or delayed inputs.

## Remaining rows

No other row runs yet. S0 has no places, ownership, function values,
effects or futures.

* `computation_split`, `computation_overlap` and `computation_escape`
  need loans of places. S0 also rejects every escaping prefix, so the
  copy that `computation_escape` must still accept cannot run.
* `computation_move`, `computation_twice` and `computation_zero` need
  owned and linear captures. S0 lets a prefix run twice, but without
  ownership that cannot tell `computation_move` from `computation_twice`.
* `computation_pointer`, `computation_opaque` and `computation_open`
  need function values.
* Eight rows from `computation_lazy` to `computation_repeat` need effect
  rows and handlers.
* Eight rows from `computation_unpolled` to `computation_recursive` need
  futures.
