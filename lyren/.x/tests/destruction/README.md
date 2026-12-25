# Destruction scenario programs

Each program realizes one row of [destruction.jsonl](../destruction.jsonl)
under [partial moves and destruction](../../spec/26-destruction.md).
Its first line names the row. The
[destruction replay](../../../../tests/compiler/destruction/README.md)
checks each program with the
[next-dialect checker](../../../elaborate/rules.md), and the
[reference evaluator](../../../interpret/) runs each program the checker
accepts.

The rows start from the file example: a `file_stream` record of two owned
fields, `file` and `buffer`. Its custom destructor is not part of the
checker's fragment, which has no form that declares one. The first two
rows are about loans of the whole stream and do not depend on it. In
destruction_partial the stream's own resource stands where its
destructor would run: the evaluator destroys it first when it destroys a
whole stream, so a run that never names `file_stream` after `destroys`
never ran a whole-stream destructor. In destruction_cancel the suspended
owner is a future: making it moves the stream into it, nothing runs until
an await, and dropping it unawaited cancels it. The fragment has no
suspension inside a running body, so a cancelled future has always taken
everything its body would consume, and none of it has moved on yet.

| Row | Program | Checked |
| --- | --- | --- |
| destruction_reserve | [destruction_reserve.lyr](destruction_reserve.lyr): `reserve stream (size stream)`, a `mut` input and a count that `size` reads through a `ref` input | accepted, `size`'s loan ends before `reserve` starts, and `grow` destroys the stream, then `buffer`, then `file` |
| destruction_overlap | [destruction_overlap.lyr](destruction_overlap.lyr): `append stream stream` for a `mut` and a `ref` input | rejected ownership at the second `stream`, whose shared loan lasts as long as the call, and run anyway, `append` never starts: invalid 6 |
| destruction_partial | [destruction_partial.lyr](destruction_partial.lyr): `file_stream (file := file_handle 1, buffer := fail (reason 7),)` | accepted, `open` destroys the file it gave, no whole stream is destroyed, and the failure reaches main's caller |
| destruction_cancel | [destruction_cancel.lyr](destruction_cancel.lyr): `future (close stream);`, a future that takes the stream and is dropped unawaited | accepted, the cancelled future destroys the stream, then `buffer`, then `file`, each once, and `start`'s frame destroys none of them again |
| nll_reserved_move | [nll_reserved_move.lyr](nll_reserved_move.lyr): `reserve stream (close stream)`, a `mut` input whose reservation the later argument's call would move out of | rejected ownership at the inner `stream`, and run anyway, the move stops at that `stream` while `reserve`'s loan is pending: invalid 6 |
| nll_last_use | [nll_last_use.lyr](nll_last_use.lyr): `(size stream; append stream)`, a shared read whose last use is its call, then a write | accepted, and `grow` destroys the stream once |
| nll_later_use | [nll_later_use.lyr](nll_later_use.lyr): `measure stream (append stream)`, a write inside the argument of the read that still holds the stream | rejected ownership at the inner `stream`, and run anyway, `append` never starts: invalid 6 |
| nll_reborrow | [nll_reborrow.lyr](nll_reborrow.lyr): `(bump stream; size stream)` through a `mut` input, the parent, after the child reborrow of `bump` ended | accepted, and `own` destroys the stream once |
| nll_parent | [nll_parent.lyr](nll_parent.lyr): `reserve stream (bump stream)` through that parent while `reserve`'s child reborrow is reserved | rejected ownership at the inner `stream`, and run anyway, `bump` never starts: invalid 6 |
| storage_transfer | [storage_transfer.lyr](storage_transfer.lyr): `keep (make 7)`, where `make` gives its caller a box that `keep` takes | accepted, `make` releases nothing, and `keep` destroys the payload, then the box, once each |
| storage_double | [storage_double.lyr](storage_double.lyr): `(release block; release block)`, two calls that each take the same box | rejected ownership at the second `block`: the first call took the box and its duty to release the block. Run anyway, it ends as invalid 1 at the same `block`, a value used after its move |
| storage_partial | [storage_partial.lyr](storage_partial.lyr): the fields `a` and `b` of a record take a box each, and the payload of the second fails | accepted, `build` destroys the payload of `a`, then its box, once each, and frees nothing for `b` |
| storage_raw | [storage_raw.lyr](storage_raw.lyr): `release (address block)`, where `address` copies the box's address as a `ptr` | rejected type at the argument: a pointer names the block but does not own it |

These rows are pending until the feature in the second column exists.

| Row | Missing |
| --- | --- |
| destruction_inside, destruction_required, destruction_transitive, destruction_opaque, destruction_branch, destruction_defer, destruction_order, destruction_conditional, destruction_escape | A form that declares a custom destructor, which the specification leaves open, and moves out of a field. The checker reads or lends one. |
| destruction_private, destruction_outside, destruction_change, destruction_lto | The same, private representations and published move grants. |
| destruction_parent, destruction_child, destruction_dependent | The same for nested fields, and fields whose types depend on others. |
| destruction_read, destruction_restore, destruction_join, destruction_borrow, destruction_disjoint | Moves out of a field and the liveness of each field. |
| destruction_linear | A fixture. [MEM.OWN.095](../ownership/owners/duties.lyr) checks a forgotten `linear` value. |
| destruction_twice | The word `no_drop`. The checker rejects it for scope, which is not the rule of the row. The case [taken_twice](../../../../tests/compiler/destruction/cases/taken_twice.lyr) checks the rule on a declared wrapper. |
| destruction_indices | Places such as `mut xs[i]`, and a result that keeps the loan of its input. `swap (at i xs) (at j xs)` is accepted today, where `at` gives an exclusive element of the slice `xs`. |
| destruction_split | A checked split, as `slice.split_at` or two ranges of an array, and a slice or an array that `main` can make, since an accepted program has to run. |
| storage_grow | A vector that a program can make and grow, and a result that keeps the loan of its input. A slice that a function gives is accepted today after its vector grew. |
| storage_pinned | A pinned type. The checker rejects the word `pin` for scope, which is not the rule of the row. |
| The other `nll_` rows | Loans held by locals or captures past a call, loops, suspension and region bounds, which the [borrow contract](../../spec/26-destruction.md#borrow-checking) ends at a last use. In the fragment a loan lives as long as its call, so the five `nll_` rows above have no loan outside a call. nll_capture's clause value, which holds an exclusive reborrow while the owner is read, is accepted by the checker today. |
| The other `storage_` rows | Storage providers that a program writes, operations that grow, reset or pin a block, weak owners and cancellation. |
