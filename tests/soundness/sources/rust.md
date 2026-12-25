# Rust

What made the Rust compiler accept a program that breaks memory, by mechanism, and what
each means here. Read on 25 December 2026, all in `rust-lang/rust`: the titles of the 776
issues with the label `I-unsound`, 181 of them open, and of 172 the text: all 110 about
borrows, moves and drops, and most of the others here about lifetimes, functions and
traits. The rest of the list, the code of the borrow checker and the advisories for
crates are still to come. A bare number belongs to that repository.

The names are files of [ownership](../ownership), [types](../types),
[numbers](../numbers) and [code](../code). A name with `_twin` or another ending stands
for its neighbors, too. "Absent" says that Lyren lacks the feature, and what has to hold
once it comes.

## Regions

| Mechanism | There | Here |
| --- | --- | --- |
| A function type is compared one loan at a time, so its result may borrow from another input | #57170, #80176, #84366, #99158 | Was a hole. Refused since `function_regions.lyr`: `function_region_in_field`, `_in_array`, `_in_arms`, `_by_parameter`, `_of_clause`, `_flipped`, `_in_default` |
| A result names a region that no input gives | #29861, #32330, #130347 | Refused: `region_from_nowhere`, `region_from_nowhere_in_option` |
| A type implies a bound that nobody checks | #25860, #57265, #84591, #91068, #98543, #100051 | A type implies no bound here: `implied_bounds` |
| A region leaves its scope inside another type | #29793, #40288, #48803, #53432, #119564, #144312, #28609, #164250 | Refused: `region_by_pair`, `_by_array`, `_by_type_parameter`, `_by_future`, `_by_record`, `_by_record_pattern` |
| A closure or a function type hides the region of its result | #84366, #98693, #112056, #112905 | Refused: `region_by_closure`, `region_by_function_type` |
| A callback gets a loan that is shorter than it asks | #114936 | Refused: `region_of_callback`, `region_of_other_callback` |
| Variance through a place that may change | #25860, #71550, #134407 | A `mut` and a cell compare their contents both ways: `variance_cell_of_functions`, `variance_input_of_cell`, `variance_of_constructor` |
| A foreign function invents a region | #35851 | An import with a loan in its type is unsupported: `foreign_function_lends`. When [the boundary](../../../lyren/.x/spec/35-abi.md) takes loans, each region of a result has to come from an input |

## Loans

| Mechanism | There | Here |
| --- | --- | --- |
| A value that was never mutable is lent exclusively | #46023, #69114 | Was a hole for all types but arrays and vectors. Refused since `places.lyr`: `place_of_*`, `place_captured`, `place_in_future`, `place_by_pointer`, `exclusive_loan_*`, `declared_pair_lent` |
| An exclusive loan is read after another one began | #38899, #39465, #51117, #53142 | Refused: `exclusive_loan_read_later`, `vector_grows_under_loan` |
| A call reads or moves its receiver in a later argument | #56254, #160598, #164163, #166316 | The loan of the receiver starts with the call. Reading is accepted, moving and keeping a loan is refused: `argument_reads_receiver`, `argument_moves_receiver`, `argument_keeps_loan_of_receiver` |
| A closure or a generic function hides a loan | #53432, #164337, #164421, #164546 | Refused: `loan_through_closure_call`, `loan_through_generic`, `loan_in_given_function` |
| The index of a place is no use of it | #154676, #160525, #161852 | Refused: `index_changes_array`, `vector_grows_in_index`, `vector_grows_in_value` |
| Code that never runs is not checked | #160669, #164420 | Every arm is checked: `local_lent_in_dead_arm` |
| A loan is written to a place that lives longer | #29053, #40288 | An element that holds a loan is unsupported: `loan_written_to_array`, `place_of_loan` |
| A reference to a packed field is not aligned | #27060, #82523, #99838, #115396 | Lending such a field is unsupported, and reading copies it: `packed_field_lent`, `packed_field_given` |
| A loan lives in a static of the thread | #17954, #45704, #49682, #165290 | Absent. Such a loan must not outlive its thread, nor cross a suspension |
| Two ways to borrow part of a pattern, by `ref pin` and explicit projections | #157011, #157615, #157634 | Absent. Pinning would need its own rule for each projection |

## Moves, failure and drops

| Mechanism | There | Here |
| --- | --- | --- |
| A part is moved twice | #41126, #44834, #66502 | Refused: `part_moved_twice` |
| A constant is moved out or lent exclusively | #38520, #49955 | Refused: `constant_moved`, `constant_lent`. Before [ownership.lyr](../../../lyren/elaborate/ownership.lyr) asked `use_declared`, a divisor could change: `declared_divisor_lent` |
| A failure after a move drops a value twice or never | #42903, #47949 | Each failure drops what is still owned: `moved_before_failure` |
| A failure carries a loan out | #47470 | Unsupported: `failure_carries_loan` |
| A handler gives a loan of its body, or runs twice | #46557, #105084, #152463 | `handled_body_gives_loan`, `handler_runs_twice`, `continuation_twice` |
| A future outlives what it borrows | #47516, #144155 | Refused: `future_outlives_owner`, and `future_ends_first` is accepted |
| A destructor sees what it borrows destroyed | #26656, #52786, #90838, #148854 | Absent: no program writes a destructor yet. A type with one may only hold loans that live longer than its value |
| A destructor fails, and a half-built or half-moved value is dropped again | #30380, #83618, #159334, #159368, #159370, #164902 | Absent for the same reason. A library that calls it must stand in a whole state first |
| A drop runs asynchronously | #161026, #164614, #164704, #164706, #164721, #164843, #164901 | Absent. What is dropped then crosses suspensions like any other owner |
| Untagged unions escape the checks of moves and drops | #45157, #52786 | Absent |

## Patterns and evidence

| Mechanism | There | Here |
| --- | --- | --- |
| A guard changes, moves or lends what it tests | #27282, #29723, #31287, #160599, #161578, #167033 | Refused: `guard_moves_name`, `guard_moves_subject`, `guard_reads_subject`, `guard_writes_subject` |
| What a test said is used after a write | #27282, #65909, #73609 | A write ends what was known. The proof is asked again, and is unsupported: `divisor_lent`, `divisor_changed_by_closure`, `_in_future`, `_in_attempt`, `index_changed_by_loan`, `evidence_after_write`, `refined_place_as_number` |
| Matching without a name for the value skips the check | #45045, #51415, #58299 | A pattern without a name reads its subject: `guard_reads_subject` |
| A place that was never written is mentioned | #164705, #164738 | A local has a value from its `let` on. There is no way to declare one without |

## Order of evaluation

| Mechanism | There | Here |
| --- | --- | --- |
| An assignment or an operator runs its sides in another order than the check assumes | #27868, #52126, #71117, #141038 | From left to right, and the right side before a write. The evaluator and native code agree: `left_operand_first`, `arguments_in_order`, `components_in_order` |
| A copy shares its place with the original | #56797, #73609 | `subject_copied`, `copy_sees_write`, `place_takes_copy`, `place_takes_array` |

## What Lyren has no form of

| Feature | There | What has to hold when it comes |
| --- | --- | --- |
| Specialization of an implementation | #31844, #33017, #40582, #45982, #67194, #79457, #85863, #85873, #89948, #105782, #164306 | Regions are erased, so no choice may depend on one |
| Projections of associated types, and overlapping or foreign implementations | #57893, #84533, #97104, #98117, #99554, #104005, #107377, #114061, #141713, #164506 | A projection is well formed only with the bounds of its implementation. Equal inputs find one implementation, everywhere |
| Dynamic objects of a trait | #57893, #72315, #120217, #154619, #156920 | A cast keeps the regions and the parameters of the trait |
| Hidden result types | #84305, #84657, #97104, #151861, #153140, #153597, #155520, #161038, #163886 | A hidden type shows each region that it may hold |
| Tail calls that a program asks for | #144916 | The result keeps its region, and no local is lent to the callee |
| Inline assembly | #45695, #167629 | Its operands move, read and write like those of a call |

## Holes that this list led to

| Hole | Issue |
| --- | --- |
| Tasks share a cell through an option, a pair, an array, a future or a callback | [2923](https://github.com/ubugeeei-prod/lyren/issues/2923) |
| A declared divisor changes after its test | [2932](https://github.com/ubugeeei-prod/lyren/issues/2932) |
| A function lends another argument than its type says | [2934](https://github.com/ubugeeei-prod/lyren/issues/2934) |
