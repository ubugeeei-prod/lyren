# Execution scenario replay

The `panic_free_` rows are [full-language requirements](../../../lyren/.x/spec/30-execution.md#panic-free-safe-code).
Pending rows do not establish compiler support. The bootstrap trap in
`execution_release` is deliberately limited to its recorded stage.

## Operation preconditions

Suite 47 compiles and runs [obligations.lyr](obligations.lyr) against
[obligations.txt](obligations.txt). Each row gives one outcome of evidence
checking. Columns represent a mandatory proof, a closed pure boundary,
a permitted failure and a local handler. D means direct execution, R
rejection, G a guard with outward failure and C a guard with local capture.
In order, proof permits all four, refutation rejects all four, an unknown
goal permits the last two, and invalid evidence rejects all four.

This finite decision model starts after proof replay. The `obligation_`
rows in [execution.jsonl](../../../lyren/.x/tests/execution.jsonl) are
pending end-to-end cases for [the full rule](../../../lyren/.x/spec/30-execution.md#operation-preconditions).
Model agreement does not establish inference or emitted code quality.

## Replay

Suite 47 runs the [execution scenarios](../../../lyren/.x/tests/execution.jsonl)
in the [reference evaluator](../../../lyren/interpret/), the interpreter
that [checked execution](../../../lyren/.x/spec/30-execution.md#integrated-mode)
describes, for the fragment of the
[next-dialect checker](../../../lyren/elaborate/). [replay.lyr](replay.lyr)
builds six programs: the parse filter, the checker's two filters, the
evaluator's two filters and a comparator made of the parser, the guard
replay's [rows.lyr](../guards/rows.lyr) and [check.lyr](check.lyr). Each unit
goes through `bind_input.lyr`, which drops comments and needless blanks.

For every [scenario program](../../../lyren/.x/tests/execution/interpret/)
and [adjacent program](cases/), the suite writes its tree image with
request `I` of the parse filter, checks the image with request `C` and
writes `<id> <verdict>`. After an `accepted` verdict the evaluator runs
the image with request `L`, and its observation follows on the same line.
It also runs a program refused for its [ownership](../../../lyren/elaborate/loans.md)
or a [storage region](../../../lyren/elaborate/regions.md), after `; `, as a witness of
what the rule prevents. No other refused program runs.

[fuel.lyr](fuel.lyr) runs [call_budget](cases/call_budget.lyr) once more, in an evaluator
with 3% more steps. That one has to end with its limit too. Otherwise a step became so
dear that a run may spend its native fuel first and end
[without a result](../../../lyren/interpret/README.md#steps).

```text
argument_failure accepted entries 0 body - drops explode,main failed "boom"@389
box_escape rejected region@277; invalid 5@231
```

The comparator reads those lines, the scenario rows, the adjacent
[cases.jsonl](cases.jsonl) and the first line of each program, which
names its row, so its input stays within the 128 KiB it reads. Its output
must match [rows.txt](rows.txt). It never chooses a program or an answer
by id: for each row it reads the expectation and the line of the program
whose first line names that id. A row without a program is listed as
pending, and a program without a row fails the replay.

- A scenario row's `expect` names a category of chapter 30, and the
  program must be accepted and its run end in that category, or it names
  a verdict alone.

  | Expectation | Verdict and run |
  | --- | --- |
  | `deliver declared failure` | accepted, ends with `failed`, an expected program failure |
  | `invalid execution` | accepted, `invalid` |
  | `unsupported model` | accepted, `unsupported` |
  | `inconclusive` | accepted, `limit`, an exhausted bound |
  | `completed trace only` | accepted, ends with `value` |
  | `accept` | accepted, ends with `value` |
  | `reject` | `rejected`, and nothing runs. An unsupported feature or an exhausted limit of the checker never passes. |

  A row with a program but any other expectation fails the replay.
- A case states its status and, once accepted or with a witness, its `run`: `completed`,
  `failed`, `invalid`, `unsupported` or `limit`, with `comptime` before
  it for a run that ended at build time. It may also name the
  `entries`, `body`, `drops` and `logs` of the run, its `failure` without
  the quotes of a text, and main's `value`. An empty field means the line
  has none. Log texts in these programs hold no space.

## Rows

Three rows have a program here. In `execution_shift` a checked operation
in the next dialect, `checked_count : option u32 -> u32 / fail`, receives
`none`, an input outside its contract, and the run delivers the failure
it declares. The fragment shifts by a numeral only, so the
[native program](../../../lyren/.x/tests/execution/shift.lyr) checks the
shift itself. In `panic_free_unwrap` a match takes the payload out of
any `option u32` without an arm for `none`, which the checker rejects
for coverage at the match, so no partial extraction can run. Its
neighbor `panic_free_fallback` adds `| none -> u32 0`, is accepted, and
the call with `none` returns 0. The other sixteen rows of chapter 30's
categories and fourteen `panic_free_` rows are pending in this suite.

| Rows | Missing from the fragment or the evaluator |
| --- | --- |
| release | a bounds-checked read |
| assume, foreign, safe | an optimizer, a trust manifest and an unsafe boundary |
| recycle, loan, copy, padding | storage, provenance and byte models |
| drop, leak, poll | an unchecked operation or a linear discharge that the checker cannot rule out |
| ffi | an external declaration without a model |
| limit, seed, revision, trace | schedules and replay manifests |
| panic_free_expect | a program only. A match on a result without an arm for `err` is rejected for coverage |
| panic_free_propagate, panic_free_oom | a program each, and their expectations in the table above. The operator `?` runs, and so does a request to a [full arena](../../../lyren/interpret/storage.md) |
| the other `panic_free_` rows | routines that end the program, unchecked assertions, refinements, reading a cell, an entry point's failure mapping, an index without a proof, foreign contracts, stack bounds and destructors |

## Adjacent cases

Each case changes one thing next to a row or another case.

| Case | Next to | Shows |
| --- | --- | --- |
| [valid_input](cases/valid_input.lyr) | execution_shift | An input inside the contract gives the value, and the failing arm never runs. |
| [sequence_stop](cases/sequence_stop.lyr) | execution_shift | The log before a failure stays, and the log after it never runs. |
| [sequence_complete](cases/sequence_complete.lyr) | sequence_stop | Without the failure both logs run in order. |
| [argument_failure](cases/argument_failure.lyr) | sequence_stop | The callee whose argument fails never starts. The failing frame drops its handle first, then main drops the argument it gave. |
| [argument_order](cases/argument_order.lyr) | argument_failure | Both arguments run, left to right, before the call. |
| [arm_failure](cases/arm_failure.lyr) | execution_shift | A committed arm fails, and the arm's owner drops the payload in its frame. |
| [unselected_failure](cases/unselected_failure.lyr) | arm_failure | Only the selected arm runs, so the arm that would fail never does. |
| [typed_failure](cases/typed_failure.lyr) | execution_shift | A nominal failure value is dropped once, after main. |
| [record_failure](cases/record_failure.lyr) | argument_failure | A failing initializer leaves the record unmade, and its frame drops the earlier field. |
| [log_argument](cases/log_argument.lyr) | sequence_stop | An operation whose argument fails never happens. |
| [cell_write](cases/cell_write.lyr) | argument_failure | A cell made for a write whose contents fail is dropped by its maker. |
| [capture](cases/capture.lyr) | argument_order | A clause value uses an input of its surroundings, captured where it is made. |
| [capture_binder](cases/capture_binder.lyr) | capture | An arm's binder is a place it can capture too. |
| [capture_escape](cases/capture_escape.lyr) | capture | A returned clause value keeps its capture after its maker's frame is gone. |
| [capture_caller](cases/capture_caller.lyr) | capture_escape | The caller's local of the same name only becomes the argument. |
| [capture_shadow](cases/capture_shadow.lyr) | capture_escape | The clause's own input shadows its capture. |
| [capture_hidden_owner](cases/capture_hidden_owner.lyr) | capture_shadow | An arm's binder `h` hides the maker's input `h`, a handle, which stays with the maker: `drops check`. |
| [capture_input_owner](cases/capture_input_owner.lyr) | capture_hidden_owner | The clause value's own input `f` hides the maker's handle `f` in its one clause, so the handle stays with the maker: `drops hold`. |
| [capture_nested](cases/capture_nested.lyr) | capture_escape | A clause made inside a running clause captures what that one captured. |
| [future_capture](cases/future_capture.lyr) | capture_escape | A future runs its body with its capture only when awaited, after main's earlier log. |
| [capture_unused](cases/capture_unused.lyr) | capture | A handle the clause never names stays with its frame, which drops it. |
| [capture_resource](cases/capture_resource.lyr) | capture_unused | A clause that consumes a handle of its surroundings owns it from where it is made, so the frame that drops the never-called clause, `ignore`'s, drops the handle. |
| [capture_future](cases/capture_future.lyr) | capture_resource | A clause that awaits a future of its surroundings owns it, so the second call finds it moved: `invalid 1`, where sharing it once let the call await it again. The checker rejects it. |
| [partial_once](cases/partial_once.lyr) | argument_order | A partial application runs its supplied argument once, though it is called twice. |
| [partial_clause](cases/partial_clause.lyr) | partial_once | A clause value can be applied partially too. |
| [partial_chain](cases/partial_chain.lyr) | partial_once | A partial application of a partial application keeps both arguments in order. |
| [partial_failure](cases/partial_failure.lyr) | argument_failure | A supplied argument that fails makes no partial application, and its caller never starts. |
| [partial_resource](cases/partial_resource.lyr) | capture_resource | A partial application owns the handle it supplied, and the call's frame drops it. |
| [over_order](cases/over_order.lyr) | argument_order | Arguments left over apply to the call's value, after its body ran. |
| [lookup_cost](cases/lookup_cost.lyr) | argument_order | 1,110 calls beside 200 unused declarations stay inside the step budget, since a lookup compares one name bucket. |
| [depth_within](cases/depth_within.lyr) | argument_order | A chain of 28 calls gives the value of its last one. |
| [tail_loop](cases/tail_loop.lyr) | depth_calls | 500 turns of a loop, each a call in last position, take one level of evaluation. |
| [tail_mutual](cases/tail_mutual.lyr) | tail_loop | So do two functions that call each other after a local and on the right side of `\|\|`. |
| [tail_values](cases/tail_values.lyr) | tail_loop | So do 100 clause values and partial applications that call each other in last position. |
| [tail_owner](cases/tail_owner.lyr) | tail_loop | A frame that owns a handle stays until the call in last position ends, and drops it then: `drops use,hold`. |
| [depth_calls](cases/depth_calls.lyr) | depth_within | Calls that each add to the value of the next one end with `limit 7`, where they used to run out of the evaluator's frames and print nothing. |
| [depth_sum](cases/depth_sum.lyr) | depth_calls | 40 calls, each of which adds to the value of the next one, are the most that fit: 39. |
| [depth_sum_over](cases/depth_sum_over.lyr) | depth_sum | One call more ends with `limit 7`. |
| [depth_operand](cases/depth_operand.lyr) | depth_calls | So do calls that each are the left operand of an addition. |
| [depth_records](cases/depth_records.lyr) | record_failure | Records whose initializers construct the next one, 40 deep, and keep its field end with `limit 7` too. |
| [depth_locals](cases/depth_locals.lyr) | depth_within | So do calls that each wait for the value of a local. |
| [record_wide](cases/record_wide.lyr) | depth_records | A record of 130 fields made below 22 calls is accepted and read, where the checker and the evaluator each nested frames for every field and ended without a line. |
| [call_values](cases/call_values.lyr) | lookup_cost | 5,555 calls make 600 value records, since a callee and a discarded unit are shared. |
| [call_budget](cases/call_budget.lyr) | call_values | 533,332 calls end with `limit 6` while native fuel is left, instead of stopping without a line. |
| [capture_budget](cases/capture_budget.lyr) | call_budget | Placing ten owned captures by their first uses in a long body, a hundred times, spends the steps: `limit 6` where the clause value starts, with no owner left half moved. |
| [query_budget](cases/query_budget.lyr) | call_budget | 4,096 queries of a nested record end with `limit 6`, since a query takes a step for each step of its walk. |
| [walk_budget](cases/walk_budget.lyr) | call_budget | Passing a tree of 127 nodes on in each of 100,000 turns ends with `limit 6`. The walks of the tree took no steps before and spent the native fuel. |
| [walk_within](cases/walk_within.lyr) | walk_budget | 1,000 such turns give their value. |
| [trace_budget](cases/trace_budget.lyr) | call_budget | A loop with a guard and a push in each turn ends with `limit 6`. The steps left fuel for the run but not for its trace of 10 MB, and the run printed nothing. |
| [cell_writes](cases/cell_writes.lyr) | walk_within | 40,000 writes of a cell give the last value, where the evaluator had no memory left after 16,450 and printed nothing. |
| [cell_write_budget](cases/cell_write_budget.lyr) | cell_writes | 200,000 end with `limit 6`. |
| [swap_writes](cases/swap_writes.lyr) | cell_writes | 40,001 swaps of two places leave 2 in the first. |
| [swap_budget](cases/swap_budget.lyr) | swap_writes | 200,000 end with `limit 6`, not with the native fuel. |
| [capture_view](cases/capture_view.lyr) | capture_resource | A clause that names a view of a handle keeps it, since nothing can consume a loan, and the owner's frame drops the handle once. |
| [capture_dangling](cases/capture_dangling.lyr) | capture_view | A returned clause keeps its view after the owner dropped the handle, and calling it reads the dropped handle: `invalid 5`. The checker reports it unsupported, since its type shows no loan. |
| [view_subject](cases/view_subject.lyr) | capture_view | A captured view as a match subject gives a loan, and the match drops nothing. |
| [future_view](cases/future_view.lyr) | future_capture | A future keeps a view too, and lends it only when awaited, after its maker's log. |
| [cell_view](cases/cell_view.lyr) | cell_write | A clause writes through its view of a cell, and the old handle drops in the call that runs the clause. |
| [partial_view](cases/partial_view.lyr) | partial_resource | A partial application keeps a lent argument as a view, so the later call drops nothing. |
| [partial_dangling](cases/partial_dangling.lyr) | partial_view | A returned partial application keeps its view after the owner dropped the handle: `invalid 5`. |
| [partial_option](cases/partial_option.lyr) | partial_dangling | The view lends an option whose handle the owner dropped with it: `invalid 5` at the read. |
| [partial_cell](cases/partial_cell.lyr) | partial_option | The same with a cell that holds the handle: `invalid 5`. |
| [option_wide](cases/option_wide.lyr) | add_wide | An option prints as its constructor applies, with its `u64` payload in decimal: `value some 5000000000`. Before: `value other`. |
| [option_nested](cases/option_nested.lyr) | option_wide | A payload that is itself `some` prints in parentheses: `value some (some 255)`. |
| [option_none](cases/option_none.lyr) | option_wide | `none`, typed by its function's result: `value none`. |
| [loan_return](cases/loan_return.lyr) | view_subject | A function returns its `ref` input, and the loan is an argument again. Only the owner drops the handle. |
| [loan_subject](cases/loan_subject.lyr) | loan_return | A returned loan as a match subject keeps its binder a view. |
| [loan_temporary](cases/loan_temporary.lyr) | loan_return | A loan of a temporary outlives the callee's frame, which dropped it: `invalid 5` at the next argument. The checker reports the use unsupported. |
| [loan_stored](cases/loan_stored.lyr) | loan_return | An option that would keep a loan stays `unsupported 3`. |
| [loan_cell](cases/loan_cell.lyr) | cell_view | `cell.set` writes through a returned loan of a cell. |
| [capture_temporary](cases/capture_temporary.lyr) | capture_view | A clause value keeps a view of a lent temporary, which the callee's frame drops. |
| [partial_temporary](cases/partial_temporary.lyr) | partial_view | A partial application owns a lent temporary until the call, whose frame drops it. |
| [capture_lend](cases/capture_lend.lyr) | capture_resource | A clause that only lends an owner's handle to a `ref` input keeps a view, and the owner's frame drops the handle. |
| [lend_then_move](cases/lend_then_move.lyr) | capture_lend | The owner still holds the handle after the clause ran, and moves it on. |
| [lend_escape](cases/lend_escape.lyr) | capture_lend | A returned lending clause reads the handle its maker's frame dropped: `invalid 5`. The checker rejects it. |
| [lend_shadow](cases/lend_shadow.lyr) | capture_lend | The clause's input spells the callee, so it stays `unsupported 5`. |
| [lend_match](cases/lend_match.lyr) | capture_lend | An arm's pattern inside the body binds the callee, so it stays `unsupported 5`. |
| [lend_cell](cases/lend_cell.lyr) | cell_view | A clause writes an owner's cell through `cell.set`, which only lends it. |
| [future_lend](cases/future_lend.lyr) | future_view | A future that only lends an owner's handle is awaited while the handle lives. |
| [lend_nested](cases/lend_nested.lyr) | capture_lend | A use thirteen expressions deep is beyond the walk: `unsupported 5`. |
| [capture_kept_reader](cases/capture_kept_reader.lyr) | capture_lend | A clause value that reads `h` goes to `reserve` beside `h` for a `mut` input, so the call never starts: `invalid 6`. The checker rejects it. |
| [capture_unnamed_reader](cases/capture_unnamed_reader.lyr) | capture_kept_reader | The clause value captures `h` but never names it, so it keeps no reader, and `reserve` runs: `value 5`. |
| [future_kept_reader](cases/future_kept_reader.lyr) | future_lend | `bump h` while the future that reads `h` is pending: `invalid 6` at the call. The checker rejects it. |
| [future_awaited_reader](cases/future_awaited_reader.lyr) | future_kept_reader | Awaited first, the future keeps no reader, and `bump h` runs: `value 1`. |
| [future_moved_reader](cases/future_moved_reader.lyr) | future_kept_reader | `close h` moves `h` while the future that reads it is pending: `invalid 6` at that `h`. |
| [future_awaited_move](cases/future_awaited_move.lyr) | future_moved_reader | Awaited first, the future lets `close h` take `h`: `value 1`. |
| [result_awaited](cases/result_awaited.lyr) | future_awaited_reader | The future's call of `size`, whose result is written `u8`, gives an octet, and after the await `bump h` runs: `value 201`. Before: `unsupported 1`. |
| [result_pending](cases/result_pending.lyr) | future_kept_reader | The same sum in the other order calls `bump h` while the future reads `h`: `invalid 6` at the call. |
| [capture_text](cases/capture_text.lyr) | capture_kept_reader | The text `"h"` is no use of `h`, so `reserve` runs: `value 3`. Before: `invalid 6`. |
| [capture_comment](cases/capture_comment.lyr) | capture_text | Nor is a comment that spells `h`: `value 3`. Before: `invalid 6`. |
| [capture_hole](cases/capture_hole.lyr) | capture_text | The hole of `"h ${peek h}"` uses `h`: the checker rejects it for ownership, and its run ends `invalid 6`. |
| [future_text](cases/future_text.lyr) | future_moved_reader | A pending future whose text is `"h"` lets `close h` take `h`: `value 4`. Before: `invalid 6`. |
| [capture_text_budget](cases/capture_text_budget.lyr) | capture_text | 72 such calls in each of 100 turns walk the names of the unit, and the steps end inside a walk: `limit 6` at that clause value, never a call that a missed reader lets start. |
| [lend_frames](cases/lend_frames.lyr) | depth_within | The walk at the depth limit fits in the evaluator's frames, and the call then ends with `limit 7`. |
| [capture_consume](cases/capture_consume.lyr) | capture_resource | A called clause moves its owned handle into `use`. |
| [capture_twice](cases/capture_twice.lyr) | capture_consume | A second call finds the owned handle moved out: `invalid 1`. The checker rejects it. |
| [capture_owner_escape](cases/capture_owner_escape.lyr) | capture_consume | A returned clause takes its maker's handle along, so the maker drops nothing. |
| [future_own](cases/future_own.lyr) | future_lend | A future owns the handle its body consumes, and awaiting it moves the handle on. |
| [future_unawaited](cases/future_unawaited.lyr) | future_own | An unstarted future still owns its handle and drops it when it is dropped. |
| [capture_two_owners](cases/capture_two_owners.lyr) | capture_consume | Two owners move in, bound and first used in one order, and `both` takes them out of their captures. |
| [capture_reversed_owners](cases/capture_reversed_owners.lyr) | capture_two_owners | The body first uses the owner bound second. Both move in, in the order of their first uses, and `discard`'s frame drops the clause value unrun. |
| [future_nested](cases/future_nested.lyr) | future_own | A future made by a future takes the handle along that the outer one owns, and awaiting it moves the handle on. Before: `invalid 1`. |
| [capture_handed](cases/capture_handed.lyr) | future_unawaited | A call of a clause value moves the handle that it owns into the future that it gives, and `main` drops it there. Before: `invalid 3`. |
| [capture_lend_consume](cases/capture_lend_consume.lyr) | capture_consume | One consuming use among lending ones moves the handle into the clause. |
| [future_once](cases/future_once.lyr) | capture_future | A clause that owns a future of its surroundings awaits it once. |
| [add_order](cases/add_order.lyr) | argument_order | An addition runs its left operand first, and `u8` 200 + 60 wraps to 4. |
| [add_wrap32](cases/add_wrap32.lyr) | add_order | The largest `u32` plus one is 0. |
| [add_wide](cases/add_wide.lyr) | add_wrap32 | Two `u64` numbers whose sum passes 2^32 carry into the high word: `value 5000000000`. Before: `unsupported 1`. |
| [add_wide_chain](cases/add_wide_chain.lyr) | add_wide | A second addition carries again from a sum that has a high word already: `value 12000000000`. |
| [add_wide_capture](cases/add_wide_capture.lyr) | add_wide | A clause value adds to the `u64` it captured, whose binder is written `u64`: `value 5000000000`. |
| [add_wide_constant](cases/add_wide_constant.lyr) | add_wide | A top-level numeral typed `u64` carries that width into the addition: `value 5000000000`. |
| [add_chain](cases/add_chain.lyr) | add_order | Addition associates left, and each octet sum wraps. |
| [add_input](cases/add_input.lyr) | add_order | `x + 1` for an input written `x : u8` wraps 255 + 1 to 0. |
| [add_capture](cases/add_capture.lyr) | add_input | A capture of that input adds as an octet too. |
| [add_alias](cases/add_alias.lyr) | add_input | The alias `meters` unfolds to u32, so the largest u32 plus one is 0. |
| [add_alias_octet](cases/add_alias_octet.lyr) | add_alias | Two aliases unfold to u8, so 255 + 1 is 0, not 256. |
| [add_result](cases/add_result.lyr) | add_input | A call of a function whose result is written `u8` adds as an octet. |
| [add_signature](cases/add_signature.lyr) | add_input | A declared value whose signature is `u8` adds as an octet. |
| [partial_owned_twice](cases/partial_owned_twice.lyr) | partial_resource | A second call of an owning partial application finds its handle moved: `invalid 1`. The checker rejects it. |
| [partial_unapplied](cases/partial_unapplied.lyr) | partial_resource | A never-applied owning partial application drops its handle when it is dropped. |
| [letter_lend](cases/letter_lend.lyr) | loan_return | The letter `a` of `(a -> b) -> a -> b` stands for a loan when the function takes a `ref`, and that of `a -> a -> a` when the first argument is one. So the call lends the place: `value 15`. Before: `invalid 1`. |
| [letter_apart](cases/letter_apart.lyr) | letter_lend | Of two letters only one stands for a loan, so the call lends one handle and takes the other: `value 11`. Before: `invalid 1`. |
| [letter_partial](cases/letter_partial.lyr) | letter_lend | A partial application keeps which of its inputs lend, also as an argument of `compose` or `flip`: `value 16`. Before: `invalid 1`. |
| [letter_dangling](cases/letter_dangling.lyr) | loan_temporary | A returned loan for a letter outlives its handle: `invalid 5` at its next use. The checker rejects it. |
| [letter_clause](cases/letter_clause.lyr) | capture_lend | Two clause values lend `h` to a letter, so they keep a view: `value 15`. Before: `invalid 1`. |
| [letter_held](cases/letter_held.lyr) | letter_clause | They lend it too when their maker holds the function and the loan in captures, lends a temporary, or gives the function some arguments: `value 34`. Before: `invalid 1`. |
| [shown_part](cases/shown_part.lyr) | letter_held | A pattern that looks through a loan names the box in a list and takes nothing, so `main` drops both boxes. |
| [letter_made](cases/letter_made.lyr) | letter_clause | A constructor takes what it is given, and neither what one makes nor an owner is a loan, so the clause values own their handles: `value 3`. |
| [letter_untold](cases/letter_untold.lyr) | letter_clause | The walk cannot tell how `compose more probe` takes the handle: `unsupported 5`. |
| [letter_call](cases/letter_call.lyr) | letter_untold | Nor how `left` does beside what a call gives: `unsupported 5`. |
| [letter_empty](cases/letter_empty.lyr) | letter_untold | Nor how `right` does beside a `none` in a capture, which may be lent or owned: `unsupported 5`. |
| [letter_shadow](cases/letter_shadow.lyr) | lend_shadow | Nor how `f` does, since an input of the clause value hides the `f` of `own`: `unsupported 5`. |
| [letter_local](cases/letter_local.lyr) | letter_shadow | Nor when a local of its body does. |
| [letter_frames](cases/letter_frames.lyr) | lend_frames | The walk to such a letter fits in the frames at the depth limit, and the call then ends with `limit 7`. |
| [letter_types](cases/letter_types.lyr) | call_budget | Calls that search long function types for a letter end with `limit 6` while native fuel is left. |
| [letter_inputs](cases/letter_inputs.lyr) | call_budget | So do calls that search the arguments of 24 inputs for one. |
| [letter_named](cases/letter_named.lyr) | letter_lend | Names that braces bind stand for loans as letters do, in calls, a partial application and clause values, so `own` keeps its handle: `value 27`. |
| [letter_written](cases/letter_written.lyr) | letter_named | No argument shows the loan that a call writes in braces as `{item := ref handle}`: `unsupported 2`. |
| [letter_identity](cases/letter_identity.lyr) | letter_written | Nor that a function in braces gives its own input, which may be a loan: `unsupported 2`. |
| [letter_inside](cases/letter_inside.lyr) | letter_untold | The walk cannot tell how a call takes the handle that writes in braces a function to a loan: `unsupported 5`. |
| [letter_given](cases/letter_given.lyr) | letter_inside | Nor how `apply` does when such a call is its first argument: `unsupported 5`. |
| [set_order](cases/set_order.lyr) | argument_order | An overload set's argument runs first, then its value, a seconds handle, selects the seconds candidate, which runs and gives 2. |
| [set_failure](cases/set_failure.lyr) | argument_failure | A failing argument of a set ends the call before any candidate is selected. |
| [set_widths](cases/set_widths.lyr) | set_order | `u8 7` carries its width, so of a u8 and a u32 candidate only the u8 one takes it, as the checker chose by the type: 1. |
| [set_relayed](cases/set_relayed.lyr) | set_widths | A numeral that `relay`'s input `x : u8` types takes that width there, so only the u8 candidate may take it: `value 1`. Before: `unsupported 2`. |
| [set_numeral](cases/set_numeral.lyr) | set_widths | A numeral selects the one candidate whose input is a number. |
| [set_alias](cases/set_alias.lyr) | set_order | An alias of meters in a candidate's input takes a meters handle and no seconds handle. |
| [set_option](cases/set_option.lyr) | set_numeral | `none` selects the option candidate over the Boolean one. |
| [set_constant](cases/set_constant.lyr) | set_numeral | `let big : u32 := 256` carries the width its signature writes, so `widen big` runs the `u32` clause: `value 2`. Before: `unsupported 2`. |
| [set_constant_octet](cases/set_constant_octet.lyr) | set_constant | Typed `u8`, the same numeral constant runs the `u8` clause: `value 1`. |
| [set_result](cases/set_result.lyr) | set_constant | The numeral of a clause whose result is written `u32` carries that width, so `widen (size ())` runs the `u32` clause: `value 2`. Before: `unsupported 2`. |
| [set_function](cases/set_function.lyr) | set_option | A function selects the candidate whose input is an arrow. |
| [set_closure](cases/set_closure.lyr) | set_order | A clause value of two candidates is a set too. |
| [set_modes](cases/set_modes.lyr) | set_order | Candidates that lend and take their argument unlike stay `unsupported 2`, before the argument runs. |
| [set_slice](cases/set_slice.lyr) | set_modes | A slice is a loan of an array value, so nothing tells the candidate for the array from the one for the slice: `unsupported 2`. |
| [set_constructor](cases/set_constructor.lyr) | set_option | A constructor clause is selected as a candidate is, so `none` selects the clause that takes an option. |
| [set_depth](cases/set_depth.lyr) | depth_within | A chain of 28 sets selects the u32 candidate at every level and gives the leaf's value. |
| [set_frames](cases/set_frames.lyr) | depth_calls | A chain of 62 sets, each of which adds to the value of the next one, ends with `limit 7`: selecting at the deepest level stays within the evaluator's frames. |
| [group_hit](cases/group_hit.lyr) | set_order | Two clauses of one head are one function: the first one's guard runs once and holds, and its body takes the handle. |
| [group_fallback](cases/group_fallback.lyr) | group_hit | The guard fails and destroys nothing, so the next clause finds the handle intact under its own binder. |
| [group_order](cases/group_order.lyr) | group_fallback | Two guards run in source order until one holds: two entries and the second clause's 2. |
| [group_apart](cases/group_apart.lyr) | group_fallback | A group's clauses on either side of another head's clause still form one group. |
| [group_constructor](cases/group_constructor.lyr) | set_constructor | Constructor clauses of one head run their guards the same way. |
| [group_value](cases/group_value.lyr) | set_closure | A clause value of one head is a group too. |
| [group_widths](cases/group_widths.lyr) | set_widths | A u8 group beside a u32 candidate: `u8 5` takes only the group, whose guard runs once and holds: 1. |
| [group_depth](cases/group_depth.lyr) | set_depth | A chain of 12 groups whose guard calls the next group holds at every level. |
| [group_frames](cases/group_frames.lyr) | set_frames | A chain of 62 such groups ends with `limit 7`, since a guard takes a level of its own. |
| [group_implicit](cases/group_implicit.lyr) | group_hit | A lone clause whose first input is `{e : effect}` is a group of its own and runs. |
| [capture_set](cases/capture_set.lyr) | capture_consume | A clause value hands its maker's handle to a set whose clauses all take their input, so it owns the handle, and the set's frame drops it. |
| [capture_set_modes](cases/capture_set_modes.lyr) | capture_set | A set whose clauses take and lend their input unlike leaves the use untold: `unsupported 5`. |
| [sum_frames](cases/sum_frames.lyr) | depth_within | A sum of 7 levels passed down 58 functions that each add to the value of the next one ends with `limit 7`: its levels reserve frames for the walks of it. Before, the filter ran out of them and printed nothing. |
| [sum_deepest](cases/sum_deepest.lyr) | sum_frames | A list of 63 cells and its `nil` are 64 levels, the most that a value nests. `main` drops it, one handle for each cell. |
| [sum_deeper](cases/sum_deeper.lyr) | sum_deepest | The 64th cell ends the run with `limit 7`. A generated program holds [deeper values](../placement/README.md#depth-of-a-drop). |
| [add_set_result](cases/add_set_result.lyr) | add_result | Both candidates of a set write `u8`, past `/ log`, so the call adds as an octet: the seconds candidate's 255 plus 1 is 0. |
| [add_group_result](cases/add_group_result.lyr) | add_set_result | Both clauses of a group write `u8`: the first guard fails, the second clause gives 255, and the sum is 0. |
| [add_set_mixed](cases/add_set_mixed.lyr) | add_set_result | Candidates that write `u8`, `u8` and `u32` leave the width of the call unwritten, but the hours candidate's `u32 255` carries its width: 256. |
| [add_local_call](cases/add_local_call.lyr) | add_input | `f (u8 255) + 1` for an input written `f : u8 -> u8` adds as an octet: 0. |
| [add_local_wide](cases/add_local_wide.lyr) | add_local_call | For `f : u8 -> u32` the arrow's result decides: 256. |
| [add_local_curried](cases/add_local_curried.lyr) | add_local_call | For `f : u8 -> u8 -> u8` with both arguments supplied, the second arrow's result: 0. |
| [add_local_effects](cases/add_local_effects.lyr) | add_local_call | For `f : u8 -> u8 / log`, past the effect: the callback logs `called`, and the sum is 0. |
| [add_local_untyped](cases/add_local_untyped.lyr) | add_local_call | A match binder bound to a function has no type written after it, but its result `u8 200` and each sum carry the width: `(200 + 100) + 250` is 38 in octets. |
| [add_relayed](cases/add_relayed.lyr) | add_local_untyped | That binder's result for a bare numeral, which its context types, takes the width that the result type of the clause the call ran writes: 0. Before: `unsupported 1`. |
| [add_match](cases/add_match.lyr) | add_local_untyped | No width is written for a match, but the arm that runs gives `u8 255`, which carries it: 0. |
| [add_sequence](cases/add_sequence.lyr) | add_match | A sequence's last element `u8 255` carries its width: the addition logs `first`, then gives 0. |
| [result_arm](cases/result_arm.lyr) | add_result | A numeral that a clause whose result is written `u8` gives carries that width into an arm's binder: 200 + 100 is 44. Before: `unsupported 1`. |
| [result_overload](cases/result_overload.lyr) | result_arm | The clause that the `u64` argument selects writes `u64`, not the first clause's `u8`: `value 5000000000`. |
| [input_relay](cases/input_relay.lyr) | add_relayed | The clause writes no result type, but its input `x : u8` gives the numeral it passes back its width: 255 + 1 is 0. Before: `unsupported 1`. |
| [input_wide](cases/input_wide.lyr) | input_relay | An input written `u64` gives the numeral 4000000000 its width, so the sum carries: `value 5000000000`. Before: `unsupported 1`. |
| [input_partial](cases/input_partial.lyr) | input_relay | A numeral that a partial application supplied takes its input's width when the call that completes it runs: 200 + 100 is 44. Before: `unsupported 1`. |
| [less_order](cases/less_order.lyr) | add_order | Both operands run, left to right, before they are compared. |
| [less_shown_right](cases/less_shown_right.lyr) | less_order | A left operand that carries no width takes the one that the right operand shows. |
| [float_literals](cases/float_literals.lyr) | bits_widths | 27 drawn numerals at `float 16`, `f32` and `f64`, ties and subnormal numbers among them, round as Python's rationals do. |
| [shift_literal](cases/shift_literal.lyr) | bits_widths | A count written `1.0` beside a floating type: `unsupported 1`, never a shift by the low word of its bits, which gave 3. |
| [set_float](cases/set_float.lyr) | set_widths | Of an `f32` and a `result u8 u8` candidate only the second takes a result: 2. |
| [float_operators](cases/float_operators.lyr) | float_literals | 18 drawn sums, differences and products and six comparisons at `float 16`, `f32` and `f64`, among them close neighbors, subnormal numbers and overflow, give what Python's rationals do. |
| [float_quotients](cases/float_quotients.lyr) | float_operators | 15 drawn quotients at `float 16`, `f32` and `f64`, three of them subnormal, give what Python's rationals do. |
| [fast_rest](cases/fast_rest.lyr) | float_quotients | `x * x - y` of `fast f32` rounds twice here. Chapter 15 also permits `1`, so the row pins a choice. |
| [fast_exported](cases/fast_exported.lyr) | foreign_export | A C signature of a `fast f32` is unsupported, since chapter 35 names `f32` alone. |
| [float_quadruple](cases/float_quadruple.lyr) | float_quotients | 16 drawn sums, differences, products and quotients at `float 128`, the last four subnormal, give what Python's rationals do. |
| [float_fused](cases/float_fused.lyr) | float_quotients | 20 drawn `fma x y z` at all four formats, for which one rounding and two differ, the last four subnormal or zero, give what Python's rationals do. |
| [float_fused_word](cases/float_fused_word.lyr) | float_fused | On integers `fma` is unsupported. |
| [float_equality](cases/float_equality.lyr) | float_quotients | 16 pairs at `float 16`, `f32` and `f64`, among them signed zeros, NaNs, infinities and subnormal numbers, compare by `ieee.equal` and `bits.equal` as Python's `struct` and `float` do. |
| [float_equality_word](cases/float_equality_word.lyr) | float_equality | On integers `bits.equal` is unsupported. |
| [float_equality_partial](cases/float_equality_partial.lyr) | float_equality | So is `ieee.equal` with one operand. |
| [less_unshown](cases/less_unshown.lyr) | less_shown_right | Neither operand shows a width, so the checker tells the evaluator that both are `u32`: `value true`. Before: `unsupported 1`. |
| [future_skipped](cases/future_skipped.lyr) | future_own | An awaited future whose `∧` skips the operand that consumes its captured handle drops the handle as its run ends. |
| [bits_widths](cases/bits_widths.lyr) | add_wide | `&`, `\|`, `^`, `~`, `<<` and, unsigned, `>>` at every width with a name up to 64 bits, against Python's integers. |
| [bounded_widths](cases/bounded_widths.lyr) | bits_widths | `checked`, `saturating` and `overflowing` with `sub` and `mul` at every width with a name up to 64 bits, at the ends of the range, against Python's integers. |
| [convert_widths](cases/convert_widths.lyr) | bits_widths | The ends of each integer type in every type that holds them, and a narrowing under a guard. |
| [division_widths](cases/division_widths.lyr) | add_wide | `div`, `mod`, `quot` and `rem` at every width with a name up to 64 bits, by divisors of both signs and by -1, against Python's integers. |
| [division_failure](cases/division_failure.lyr) | division_widths | A zero divisor raises `zero_divisor`, which unwinds like `fail`. |
| [wide_bits](cases/wide_bits.lyr) | bits_widths | The same at `u65`, `i128` and `u256`. Before: `unsupported 1`, as for each `wide_` case below. |
| [wide_sums](cases/wide_sums.lyr) | wide_bits | Sums, differences, products, clamped sums and order at `i65`, `u128`, `i256` and `u1000`, against Python's integers. |
| [wide_bounds](cases/wide_bounds.lyr) | bounded_widths | `checked`, `saturating` and `overflowing` with `sub` and `mul` at `i65`, `u128` and `i256`: products at each end of the range and one past it, against Python's integers. |
| [wide_conversions](cases/wide_conversions.lyr) | convert_widths | Conversions to and from `u65`, `i65`, `u128`, `i128`, `i129`, `u256` and `i300` keep the number, and a guard lets the ends of `i8`, `u64` and `u65` through. |
| [wide_division](cases/wide_division.lyr) | division_widths | `div`, `mod`, `quot` and `rem` at seven widths from 65 to 300 bits, also by -1 and by -2^64, whose words are zero, against Python's integers. |
| [wide_mixed](cases/wide_mixed.lyr) | wide_sums | Numerals of one, two, three and seven words at one `u256`, and an arm for 2^64: 7. |
| [wide_float](cases/wide_float.lyr) | float_literals | Integer numerals of more than 64 bits round once at `f32` and `f64`, at a tie and beside it, in a unit that also runs a `u128`. |
| [wide_steps](cases/wide_steps.lyr) | call_budget | The third product of two `u65535` near 2^65535 ends with `limit 6` before it starts. |
| [wide_values](cases/wide_values.lyr) | wide_steps | A loop that counts at `u65535` keeps 512 value records a turn and ends with `limit 5`. |
| [wide_unprinted](cases/wide_unprinted.lyr) | wide_steps | 2^65535 - 1 has more digits than the observer has work left for: `other`, in a log and as the value, while 7 between them prints. |
| [wide_arms](cases/wide_arms.lyr) | wide_steps | Arms of 24 hex digits at `u256`, tried until the steps end: `limit 6`. Before: no step for the digits, and no line. |
| [exact_numbers](cases/exact_numbers.lyr) | wide_sums | Sums, differences, products, orders and equality of `int` and `nat` at the borders of one to three words, against Python's integers. |
| [exact_steps](cases/exact_steps.lyr) | wide_steps | No width wraps a `nat`, so squaring 3 fourteen times ends with `limit 6`. |
| [numeral_arms](cases/numeral_arms.lyr) | call_budget | 800 calls that each try 40 arms of 20 digits stay within the native fuel: 7. Comparing signs and lengths in each arm ran out of it. |
| [text_budget](cases/text_budget.lyr) | wide_unprinted | Ten logs of 4,096 nested empty texts: the observer renders five and prints `other` for the rest. Before: it stopped in the middle of the line. |
| [value_budget](cases/value_budget.lyr) | text_budget | The value of `main` has a share of the observer's work that no log takes: a product of 32 texts prints six of them and then `other`, though the log before it spent the rest. |
| [text_bytes](cases/text_bytes.lyr) | text_budget | A text of 65,516 bytes and then -2^64, whose digits and minus take 21: past 65,536 bytes it prints `other`. |
| [text_room](cases/text_room.lyr) | text_bytes | A program that reads a text of 524,288 bytes: `limit 8` at the read, since the evaluator keeps 262,144. |
| [bound_value](cases/bound_value.lyr) | sequence_complete | `let x := u32 3; x + 1` gives 4. Before: `unsupported 1`, as for every `bound_` case below. |
| [bound_width](cases/bound_width.lyr) | bound_value | The `u8` that the local writes gives 255 its width: 255 + 1 is 0. |
| [bound_wide](cases/bound_wide.lyr) | bound_width | A local written `u128` gives 3 its width: 3 - 4 is past 2^64 - 1. Before: `unsupported 1`. |
| [bound_initializer](cases/bound_initializer.lyr) | bound_value | Each initializer sees the binding before its own: 3, then 4, then 8. |
| [bound_once](cases/bound_once.lyr) | argument_order | Two initializers log once each, in order, though `x` is read twice. |
| [bound_scope](cases/bound_scope.lyr) | bound_initializer | An inner `x` ends with its sequence, so the outer one is read after it: 6. |
| [bound_failure](cases/bound_failure.lyr) | argument_failure | A failing initializer binds nothing, and `main` drops the local before it. |
| [bound_loan](cases/bound_loan.lyr) | bound_value | A local that binds a loan views the handle, which its owner drops once. |
| [bound_dangling](cases/bound_dangling.lyr) | bound_loan | A local that views a dropped temporary is `invalid 5` at its first use. The checker reports the use unsupported. |
| [stored_loan](cases/stored_loan.lyr) | bound_loan | `cell.set c (same h)` puts a loan of `h` into a local cell. No name takes on a loan after it was bound yet, so it is unsupported. |
| [bound_opaque](cases/bound_opaque.lyr) | bound_dangling | `counter h` gives a `u32 -> u32`, whose type does not say whether it keeps `h`, so using it after `h` moved is unsupported. Run anyway, it completes. |
| [failed_opaque](cases/failed_opaque.lyr) | bound_opaque | The payload `counter h` does not say whether it keeps `h`, which the failure drops, so it is unsupported. Run anyway, it completes. |
| [raised_partial](cases/raised_partial.lyr) | failed_opaque | `let g := late h;` retains the loan of `h`, and its failure carries `ref handle` out of `main`, so `g 3` is rejected. Run anyway, it completes. |
| [bound_unread](cases/bound_unread.lyr) | bound_dangling | Without that use the run completes. |
| [bound_capture](cases/bound_capture.lyr) | capture | A clause value keeps the `n` it was made with, not a later `n`: 4 + 9. |
| [bound_inside](cases/bound_inside.lyr) | capture_lend | The lending walk goes past a local inside the clause value, so it still lends `h`. |
| [bound_hiding](cases/bound_hiding.lyr) | bound_inside | A local inside that takes the owner's name is what `close` gets, so the outer handle stays with `main`. |
| [bound_beside](cases/bound_beside.lyr) | bound_hiding | Such a local beside a `mut` input leaves the use untold: `unsupported 5`, not a false conflict. |
| [bound_future](cases/bound_future.lyr) | capture_future | A pending future in a local keeps its loan of `h`, so `bump h` is `invalid 6`. The checker rejects it. |
| [bound_cancelled](cases/bound_cancelled.lyr) | bound_future | `let _ := f;` ends that future and its loan, so `bump h` runs. |
| [bound_moved_arm](cases/bound_moved_arm.lyr) | bound_cancelled | One arm moves `c`, the other ends a loan it seemed to keep, and a later call takes `c` again: `invalid 1`. The checker rejects it. |
| [bound_awaited_arm](cases/bound_awaited_arm.lyr) | bound_future | Only the arm that does not run awaits the future, so `close h n` is `invalid 6`. The checker rejects it. |
| [subject_future](cases/subject_future.lyr) | bound_future | `_` leaves the future to the match, which drops it after the arm: `invalid 6` at the `h` that moves there. |
| [bound_failed_arm](cases/bound_failed_arm.lyr) | bound_failure | The arm that moves `h` fails, so it does not end the loan of `v` for the code after the match: 3. |
| [bound_callback](cases/bound_callback.lyr) | bound_opaque | `f h` gives a `b`, whose type does not say that it is a loan of `h`, which has ended: `invalid 5`. The checker reports the use unsupported. |
| [bound_callback_word](cases/bound_callback_word.lyr) | bound_callback | A number from the same callback keeps no loan: 3. |
| [loan_called](cases/loan_called.lyr) | loan_temporary | A clause value made from a temporary is called at once, after the frame that dropped the handle: `invalid 5`. The checker reports the call unsupported. |
| [bound_guard](cases/bound_guard.lyr) | bound_value | Two guards read an owner and a number bound before the match. |
| [bound_fields](cases/bound_fields.lyr) | record_failure | In `size (width := 7, height := width)` the second field reads the local `width`: 1. |
| [input_fields](cases/input_fields.lyr) | bound_fields | Nor does a field hide an input of its name: 1. Before: 7. |
| [bound_numeral](cases/bound_numeral.lyr) | bound_width | Numeral patterns test a local octet that wrapped to 0, and a later local takes its name: 1 + 10. |
| [bound_budget](cases/bound_budget.lyr) | call_budget | 64 locals read 5,120 times end with `limit 6`. |
| [box_full](cases/box_full.lyr) | argument_failure | A full arena fails with `oom` and never falls back to the heap. The payload drops, then the box still held. |
| [box_payload_failure](cases/box_payload_failure.lyr) | box_full | The payload of `box.init` fails after the reservation, so no second box exists. |
| [box_caller_arena](cases/box_caller_arena.lyr) | box_full | A function allocates in an arena that its caller owns, and the box drops before the arena ends. |
| [box_escape](cases/box_escape.lyr) | box_caller_arena | The arena ends with the call that returns its box: `invalid 5`. The checker rejects the call, as MEM.ALLOC.035 records. |
| [box_escape_cell](cases/box_escape_cell.lyr) | box_escape | A box leaves its arena's scope through a cell: `invalid 5`. The checker rejects the scope, as MEM.ALLOC.034 records. |
| [box_outlived_tree](cases/box_outlived_tree.lyr) | box_escape | A match reads a tree whose arena ended: `invalid 5`. The type of a sum does not say where its nodes lie, so the call is unsupported `region`. |
| [box_local_escape](cases/box_local_escape.lyr) | box_caller_arena | Locals end in reverse order, so the arena of the newer local ends while the older one still holds a box of it: `invalid 5`. |
| [box_match_escape](cases/box_match_escape.lyr) | box_escape | The subject of a match owns its arena, so the box that the arm gives away outlives it: `invalid 5` at the arm. |
| [box_arm_escape](cases/box_arm_escape.lyr) | box_escape | An arm of a match makes the arena that `build`'s input then owns: `invalid 5`. |
| [box_result_escape](cases/box_result_escape.lyr) | box_arm_escape | A call makes that arena: `invalid 5`. |
| [box_scope_escape](cases/box_scope_escape.lyr) | box_escape_cell | The scope's handler makes the arena at the end of a sequence, and the scope still owns it: `invalid 5` where the scope starts. The checker rejects the scope. |
| [box_clause_escape](cases/box_clause_escape.lyr) | box_escape | The input of a constructor clause owns its arena, so the constructed value holds a box that outlives it: `invalid 5`. |
| [box_letter_escape](cases/box_letter_escape.lyr) | box_escape_cell | A letter stands for the effects of a callback, so the scope may serve the box that it gives: `invalid 5`. |
| [box_letter_store](cases/box_letter_store.lyr) | box_letter_escape | The callback captured the cell and stores the box there itself: `invalid 5`. |
| [box_chosen_store](cases/box_chosen_store.lyr) | box_letter_store | A match chooses such a clause value, so no name tells what the callee captured: `invalid 5`. |
| [box_held_node](cases/box_held_node.lyr) | box_outlived_tree | main's value is a box of the heap that holds the leaf: `invalid 5`. Its value is not printed. |
| [box_failed_node](cases/box_failed_node.lyr) | box_held_node | The same leaf as main's failure: `invalid 5` instead of `failed leaf 1`. |
| [box_levels](cases/box_levels.lyr) | depth_records | Boxes nest at most 64 deep, and a cell between two of them hides none: the 65th ends with `limit 7`. |
| [partial_levels](cases/partial_levels.lyr) | box_levels | Partial applications that own one another are levels too: the 65th ends with `limit 7`. Before, 120 of them ran out of native frames and printed nothing. |
| [partial_wide](cases/partial_wide.lyr) | partial_levels | The arguments that a partial application keeps take no level: 12 of 20 arguments each run. Before, they ran out of native frames and printed nothing. |
| [box_float](cases/box_float.lyr) | float_literals | The numeral in `box 0.1` takes no width from `box (fast f32)`: `unsupported 1`, where the run gave `box other`. |
| [stage_failure](cases/stage_failure.lyr) | execution_shift | `comptime (at_least 0)` fails and has no value, so `main` never runs: `comptime failed "zero"` at the `fail`. |
| [stage_unreached](cases/stage_unreached.lyr) | stage_failure | The same expression in a function that `main` never calls stops the build too. |
| [stage_kept](cases/stage_kept.lyr) | stage_failure | The same function gives 7 for 7, so `main` holds it and has no effect. |
| [stage_budget](cases/stage_budget.lyr) | call_budget | 248,832 calls of `once` at build time end with `comptime limit 6`. |
| [stage_share](cases/stage_share.lyr) | stage_budget | 1,000 calls fit, and `main` still has the steps for 1,000 more. |
| [stage_owner](cases/stage_owner.lyr) | stage_kept | A handle made at build time would have many owners: `comptime unsupported 1`. |
| [stage_handle](cases/stage_handle.lyr) | stage_failure | The failure owns a handle, which the build drops: `comptime failed handle 1`, no leak. |
| [stage_unrounded](cases/stage_unrounded.lyr) | stage_failure | A failure takes out a number that no written type names, a floating one that nothing rounded: `comptime unsupported 1`. |
| [stage_dangling](cases/stage_dangling.lyr) | partial_dangling | A function value of the build keeps a view of a dropped handle. The first handle of `main` is another one, so the call is `invalid 5` too. The checker rejects it. |
| [stage_processor](cases/stage_processor.lyr) | stage_kept | A function that `comptime` calls asks the processor, which would be that of the build: `comptime unsupported 2`. |
| [stage_storage](cases/stage_storage.lyr) | stage_kept | A recursive constructor allocates, and no chapter says that a build may: `unsupported effects`. |
| [stage_index](cases/stage_index.lyr) | stage_kept | An index that must be evaluated is `unsupported type`, since the checker runs nothing. |
| [stage_argument](cases/stage_argument.lyr) | stage_kept | In `square comptime 7` the word is an argument of `square`: `unsupported type` at it, and never `square (comptime 7)`. |
| [foreign_call](cases/foreign_call.lyr) | foreign_export | `twice` has the body [foreign](../../../lyren/elaborate/bindings.md#foreign-functions), which the evaluator does not run: `unsupported 2` at the call. |
| [foreign_export](cases/foreign_export.lyr) | foreign_call | An export leaves `twice` as it is, which gives 6. |
| [foreign_value](cases/foreign_value.lyr) | foreign_call | The function goes through an alias, a generic function and an option: `unsupported 2`. |
| [foreign_unused](cases/foreign_unused.lyr) | foreign_call | A unit may declare a foreign function that its run never calls. |
| [foreign_main](cases/foreign_main.lyr) | foreign_unused | A foreign `main` has no body to run: `unsupported 4`. |
| [foreign_stage](cases/foreign_stage.lyr) | foreign_call | A build runs no foreign code: `comptime unsupported 2`, and `main` never runs. |
| [ptr_live_input](cases/ptr_live_input.lyr) | sequence_complete | The pointer is read while the input `n` lives. |
| [ptr_ended_input](cases/ptr_ended_input.lyr) | ptr_live_input | `n` ends with the call, and the read stops: `invalid 8`. |
| [ptr_new_input](cases/ptr_new_input.lyr) | ptr_ended_input | A later place does not revive the pointer, though it holds the same number: `invalid 8`. |
| [ptr_ended_write](cases/ptr_ended_write.lyr) | ptr_ended_input | A write after the end: `invalid 8`, the after_free of R092. |
| [ptr_lent_temporary](cases/ptr_lent_temporary.lyr) | ptr_ended_input | A temporary ends with the call it is lent to: `invalid 8`. |
| [ptr_stale_shared](cases/ptr_stale_shared.lyr) | ptr_fresh_shared | An exclusive pointer made later ends `q`: `invalid 9`. |
| [ptr_fresh_shared](cases/ptr_fresh_shared.lyr) | ptr_stale_shared | With `q` made after the write, the read gives 7. |
| [ptr_owner_read](cases/ptr_owner_read.lyr) | ptr_fresh_shared | The owner reads `x`, which ends the exclusive `p`: `invalid 9`. |
| [ptr_callee_write](cases/ptr_callee_write.lyr) | ptr_callee_read | The `mut` loan of the call ends `p`: `invalid 9`. |
| [ptr_callee_read](cases/ptr_callee_read.lyr) | ptr_callee_write | A `ref` loan leaves `p` alone. |
| [ptr_kept_loan](cases/ptr_kept_loan.lyr) | ptr_kept_loan_first | The write ends the loan that a partial application keeps: `invalid 6`. The checker rejects it. |
| [ptr_kept_loan_first](cases/ptr_kept_loan_first.lyr) | ptr_kept_loan | Called before the write, it gives 4 + 1, and `x` is then 5. |
| [ptr_captured](cases/ptr_captured.lyr) | ptr_kept_loan_first | `f` holds a loan of `x`, by [chapter 28](../../../lyren/.x/spec/28-computation.md#functions), so the checker rejects the write. The run cannot tell it from a copy: `unsupported 5`. |
| [ptr_bound_payload](cases/ptr_bound_payload.lyr) | ptr_live_input | `n` is a place that lasts as long as its arm, which reads 4. |
| [ptr_part_array](cases/ptr_part_array.lyr) | ptr_other_element | `xs := e;` writes each element, so it ends `p`: `invalid 9`. |
| [ptr_other_element](cases/ptr_other_element.lyr) | ptr_part_array | A write of `xs[2]` leaves `p` to `xs[1]` alone. |
| [ptr_part_moved](cases/ptr_part_moved.lyr) | ptr_part_array | `v` moves with its elements, so `p` names none any more: `invalid 9`. |
| [ptr_part_pushed](cases/ptr_part_pushed.lyr) | ptr_part_moved | A push may grow the vector and move its elements: `invalid 9`. |
| [ptr_part_record](cases/ptr_part_record.lyr) | ptr_part_array | `p := e;` writes the field too: `invalid 9`. |
| [ptr_part_lent](cases/ptr_part_lent.lyr) | ptr_part_record | The `mut` loan of the record takes its field along: `invalid 9`. |
| [ptr_part_ended](cases/ptr_part_ended.lyr) | ptr_part_array | The array ends with its group: `invalid 8`. |
| [ptr_payload_ended](cases/ptr_payload_ended.lyr) | ptr_bound_payload | The copy `n` ends with its arm: `invalid 8`. |
| [ptr_box](cases/ptr_box.lyr) | ptr_bound_payload | A pointer to a value with an owner in it is not followed yet: `unsupported 1`. |
| [slice_owner](cases/slice_owner.lyr) | sequence_complete | The option lends an element with a box in it, so the vector alone drops each box. The run ended as `invalid 2` where the option held the element itself. |

## Controls

[Controls](controls.md) lists the changes that made the replay fail when
the cases above were added.

## Run one program

Run the [packed filters](../../../lyren/elaborate/README.md#run-the-filters-by-hand)
on one program.

```bash
t=$(dirname "$(cat .work/boot-path)")/workspace-tools
printf I | cat - tests/compiler/execution/cases/sequence_stop.lyr | "$t/lsp_parse" > image
printf C | cat - image | "$t/lsp_check" > checked
printf C | cat - checked image | "$t/lsp_settle"
printf E | cat - checked image | "$t/lsp_settle" > solved
printf L | cat - image solved | "$t/next_run" | "$t/next_observe"
```

On darwin-01, beside other work, a replica of the suite's harness, whose
`build` links Mach-O objects, ran 143 programs in 13.5 s with the evaluator as
one filter and in 15.7 s at best with its run filter and observer.
