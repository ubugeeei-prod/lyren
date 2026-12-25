# Rust

What made the Rust compiler or a crate break memory in a safe program, by mechanism, and
what each means here. Read on 25 December 2026:

- `rust-lang/rust`, the 776 issues with the label `I-unsound`, 181 of them open: all
  titles, and the beginning of the text of 629. The other 147 are faults of LLVM and of
  single targets. Of the open ones also the beginning of the first comments. A bare
  number belongs to that repository.
- The [advisories for crates](https://rustsec.org), the 518 that are marked unsound or
  stand under memory corruption, memory exposure or thread safety: their titles and first
  sentences. Those for Rust itself, 26 in two lists, by title.
- [unsafe-code-guidelines](https://github.com/rust-lang/unsafe-code-guidelines), the 479
  issues, by title.
- The code of the [compiler](https://github.com/rust-lang/rust/tree/main/compiler) for
  conflicts of loans, reborrows and variance, and what its comments say about patterns,
  drops, regions and Polonius. Of its tests for loans, drops and regions many names.

Not read: the discussions behind the first comments, the tests themselves, the rules for
traits and coherence, and the code of the crates.

The names are files of [ownership](../ownership), [types](../types),
[numbers](../numbers), [effects](../effects), [code](../code) and
[library](../library). A name with `_twin` or another ending stands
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
| A place is lent for a region that the signature names, and another one protects it | own | Refused: `callback_lends_other_region`, `callback_in_option_lends`, `callback_in_pipeline_lends`, `callback_in_clause_lends`, `callback_lends_element`, `callback_lends_through_mut`, `callback_takes_local`, `recursion_lends_other_region` |
| An exclusive loan is lent on as a shared one for another region | own | Refused: `callback_reads_exclusive_loan`, `callback_reads_unnamed_loan`, `callback_reads_renamed_loan`, `callback_reads_loan_in_array`, `callback_takes_slot_of_loan`, `callback_takes_range`, `callback_shows_write` |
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
| A call keeps a loan in what another argument lends | `add_reborrow_constraint` and the variance of `&mut` in [the borrow checker](https://github.com/rust-lang/rust/tree/main/compiler/rustc_borrowck) | The type shows it for a loan. For a function it does not, and that was a hole: `function_stored_in_lent_cell`, `_by_writer`, `_by_option`, `_by_runner`, `_later`, `_by_future`, `loan_stored_by_writer`. No cell gives a function or a loan back, under no name of its type: `function_read_by_parameter`, `_by_constructor`, `function_kept_from_attempt`, `failure_kept_from_attempt` |
| Which accesses meet which loans | `check_access_for_conflict` and `place_components_conflict` | 504 programs with each loan of a record against each use, 396 with futures and tasks, 449 with ranges of an array. No loan was missed. A slice of a slice keeps the loan of the first one, which refuses more than it has to |

## Moves, failure and drops

| Mechanism | There | Here |
| --- | --- | --- |
| A part is moved twice | #41126, #44834, #66502 | Refused: `part_moved_twice` |
| A pattern on a loan takes the owner out | #54597 | Refused through `ref`, unsupported through `mut`, over seven kinds of values: `pattern_moves_out_of_loan`, `_of_nested_loan` |
| A constant is moved out or lent exclusively | #38520, #49955 | Refused: `constant_moved`, `constant_lent`. Before [ownership.lyr](../../../lyren/elaborate/ownership.lyr) asked `use_declared`, a divisor could change: `declared_divisor_lent` |
| A failure after a move drops a value twice or never | #42903, #47949 | Each failure drops what is still owned: `moved_before_failure` |
| An owner moves on some paths only, and a flag decides at the end whether to drop it | `elaborate_drop` in [the passes over MIR](https://github.com/rust-lang/rust/tree/main/compiler/rustc_mir_transform) | 3231 random programs that move handles through pairs, options, records and single arms, with failures: each was dropped once, with the right value in both engines. 169 that use a moved one were refused |
| A product with owners is taken apart, passed on or half built when it fails | `elaborate_drop`, #30380 | 2100 random programs with tuples and records of boxes. 807 ran in native code: the right value, each box released once, and in the order of the evaluator |
| A place gives its owner back for a new one, and the new one does not come | RUSTSEC-2021-0005 and the group of double drops | `replace_fails_in_argument`, `replace_around_request`, `replace_in_doubled_body`. 1113 random programs with cells of boxes ran in native code, and each box was released once |
| A failure carries a loan out | #47470 | Unsupported: `failure_carries_loan` |
| A handler gives a loan of its body, or runs twice | #46557, #105084, #152463 | `handled_body_gives_loan`, `handler_runs_twice`, `continuation_twice` |
| A future outlives what it borrows | #47516, #144155 | Refused: `future_outlives_owner`, and `future_ends_first` is accepted |
| A destructor sees what it borrows destroyed | #26656, #52786, #90838, #148854 | Absent: no program writes a destructor yet. A type with one may only hold loans that live longer than its value |
| A destructor fails, and a half-built or half-moved value is dropped again | #30380, #83618, #159334, #159368, #159370, #164902 | Absent for the same reason. A library that calls it must stand in a whole state first |
| A future or a task is dropped before or in the middle of its run | #161026, #164614, #164843, #164901 | What it owns is dropped once, also when it fails or something beside it does: `future_never_run`, `future_run_twice`, `failure_beside_task`, `failure_in_task` |
| A drop runs asynchronously | #164704, #164706, #164721 | Absent. What is dropped then crosses suspensions like any other owner |
| Untagged unions escape the checks of moves and drops | #45157, #52786 | Absent |

## Patterns and evidence

| Mechanism | There | Here |
| --- | --- | --- |
| A guard changes, moves or lends what it tests | #27282, #29723, #31287, #160599, #161578, #167033 | Refused: `guard_moves_name`, `guard_moves_subject`, `guard_reads_subject`, `guard_writes_subject` |
| What a test said is used after a write | #27282, #65909, #73609 | A write ends what was known. The proof is asked again, and is unsupported: `divisor_lent`, `divisor_changed_by_closure`, `_in_future`, `_in_attempt`, `index_changed_by_loan`, `evidence_after_write`, `refined_place_as_number` |
| Matching without a name for the value skips the check | #45045, #51415, #58299 | A pattern without a name reads its subject: `guard_reads_subject` |
| A place that was never written is mentioned | #164705, #164738 | A local has a value from its `let` on. There is no way to declare one without |
| A match misses a value, or takes the wrong arm once it is compiled | #36728, #49973, #78496, #89485, #124150 | 6400 random matches over sums, options, products and numbers, with guards, against a model that counts out all values: each match with a gap was refused, all others took the right arm in the evaluator, and in native code where it runs them |
| A numeral at the limit of its type is taken for another, or a gap there is missed | `rustc_pattern_analysis` | Seven types of integers, each at both limits: one beyond is a type error, a missing arm is refused. Texts, floats and ranges are unsupported in patterns |
| An empty type makes code unreachable that runs | #47563, #59972, #117288, #165323 | A constructor that holds `never` may be left out. One that holds an empty array of it may not: `empty_array_of_never` |

## Tasks

| Mechanism | There | Here |
| --- | --- | --- |
| A wrapper is sent to a thread though its content may not go there. The largest group of advisories, 83 | #41622, RUSTSEC-2020-0044, RUSTSEC-2020-0072, RUSTSEC-2020-0099, RUSTSEC-2020-0125, RUSTSEC-2020-0130 | No type declares that it may cross. The checker looks into each one: `task_cell`, `_in_option`, `_in_pair`, `_in_array`, `_in_sum`, `_in_record`, `_in_list`. Was a hole for an unknown constructor: `task_cell_by_constructor` |
| A closure or a future hides what it retains | #84366, #132104, #144442, RUSTSEC-2020-0151 | The row of effects tells: `task_cell_by_callback`, `task_cell_in_future`. This holds as long as every access to a cell has the effect `state` |
| A future moves after it lent a part of itself | #63818, #153688, #159443 | No program polls a future by hand, and a task that has begun [stays on its worker](../../../lyren/.x/spec/29-concurrency.md) |
| The count of owners wraps | #25841, #30031, #108706 | `rc` of the library has a limit and refuses at it. A record that served all its generations is never used again |

## Types

| Mechanism | There | Here |
| --- | --- | --- |
| Evidence that needs itself | #29859, #33344, #43784, #109387, #135011, #135246 | The only evidence that is searched for is a default, and one that needs itself is unsupported: `default_of_itself`, `default_through_function` |
| A default is not checked against its type | #62211, #74816 | Refused: `default_breaks_refinement`. What it may fail with shows in the type of its user: `default_fails_quietly`, `_nested`, `_partial`, `_in_callback` |
| A function for all types is taken from one for some, or the unknown type gets out | #54302, #161404, #164547 | Refused: `polymorphic_input_of_numbers`, `polymorphic_input_escapes` |
| An unknown constructor or projection hides a region | #99840, #100041 | Refused: `constructor_changes_region`, `constructor_keeps_loan` |
| Two types have one identity at run time | #10389, #33703, #97156, #129014 | Absent. Nothing asks for a type at run time |

## Values at build time

| Mechanism | There | Here |
| --- | --- | --- |
| A static or a constant that needs itself | #71078, #143047 | Refused by the filter for groups: a value is no function, so it may not take part in a circle: `value_in_circle` |
| Arithmetic at build time differs from that at run time | #50811, #50814 | One evaluator computes both. Sixteen sums at the limits of the types agree with native code: `built_below_zero` |
| An expression in a type has two values | #147317, #164574, #164601 | A length may only name what does not depend on its place. No expression asks where it stands |

## Compiled code

| Mechanism | There | Here |
| --- | --- | --- |
| A value is built in the place that it is computed from | #111005, #120613, #141313, #162997 | The value is complete before it is written, also if it fails halfway: `element_from_itself`, `element_written_in_value`, `element_half_written` |
| Two floats are taken for one because they are equal | #128243 | `zero_keeps_its_sign` |
| The stack runs over into other memory | #18072, #43241, #126747 | A function that nests asks for room first and ends with `the call stack is full`. 1,900 calls ran, and 2,500 ended that way |
| Equal loads are joined across a write, or a dead local is used | #78192, #119366, #130853, #143491, #155884 | A matter of the passes of Coda, which have their own checks |

## Raw memory

What unsafe code may rely on, by the questions of the unsafe-code-guidelines. The next
dialect has `ptr.from_ref`, `ptr.from_mut`, `ptr.read` and `ptr.write`, and no way to
move a pointer. So for most of them the right column names the rule that has to hold.

| Question | There | Here |
| --- | --- | --- |
| May an integer become a pointer, and which one | 507, 547, 630 | Only with an origin that the program names, see [chapter 23](../../../lyren/.x/spec/23-provenance.md) |
| What an address one past the end and an access of no bytes may do | 490, 503, 529 | Chapter 23: the one marks an end, the other still needs a live origin |
| May a pointer to a part reach the whole | 622 | Chapter 23: a loan of a part is never widened |
| What a volatile access allows | 582, 610, 615 | Chapter 23: neither permission nor atomicity |
| Are padding and values that were never written kept or read | 518, 555, 599 | [Chapter 24](../../../lyren/.x/spec/24-layout.md) never reads them as a tag. No chapter says whether a copy keeps it |
| Which bytes are a value of a type | 510, 513, 516, 633 | Chapter 24 gives each type a domain, and chapter 23 asks for a value of it at each read |
| Do atomic and ordinary accesses of other sizes race | 548, 585 | [Chapter 22](../../../lyren/.x/spec/22-memory.md) takes the rules of C++20. It does not speak of two sizes at one address |
| May the source and the target of a copy overlap | 549 | No chapter says so, and no copy of a range exists. It has to say it |
| Does a tail call end the loans of its caller | 491, 523 | Here a call that gets a loan of a local keeps the frame: `tail_call_keeps_array`, `tail_call_keeps_temporary` |

## Variance

| Mechanism | There | Here |
| --- | --- | --- |
| A type is converted inside a place that may be written, or against the direction of a function | `rustc_hir_analysis/src/variance`, #25860, #134407 | 840 conversions of effects, failures and regions in 22 contexts and 48 pairs of them: only the one that the context allows is accepted. A declared type compares its parameters both ways, so there is no variance to compute |

## Order of evaluation

| Mechanism | There | Here |
| --- | --- | --- |
| An assignment or an operator runs its sides in another order than the check assumes | #27868, #52126, #71117, #141038 | From left to right, and the right side before a write. The evaluator and native code agree: `left_operand_first`, `arguments_in_order`, `components_in_order` |
| A copy shares its place with the original | #56797, #73609 | `subject_copied`, `copy_sees_write`, `place_takes_copy`, `place_takes_array` |

## Libraries

| Mechanism | There | Here |
| --- | --- | --- |
| A callback fails while owners are out of place, and one is dropped twice. 43 advisories | #60977, #81740, #85613, #158165, RUSTSEC-2021-0005, RUSTSEC-2021-0011, RUSTSEC-2021-0047 | The library of the next dialect has no `unsafe`, so the checker counts the owners. The functions of lists dropped each owner once with the storage ending at every point: `list_map_out_of_storage`, `list_filter_out_of_storage` |
| An order or another callback contradicts itself | #80335, #156491, #158265, RUSTSEC-2021-0053 | `sort` gives back all five owners under two orders that lie. Only native code ran that, since the evaluator reached its limit |
| A reader reports more bytes than it was offered, or gets a buffer without values. 90 advisories about such buffers | #80894, #120603, #164946, RUSTSEC-2021-0094 | `io` refuses a count above its offer. No region or array exists without values |
| A text stops being UTF-8 | #78498, #81138, #156491, RUSTSEC-2021-0019 | 1942 sequences at the limits of the format and 288 pairs of offsets agree with another decoder, in both engines |
| A sum of lengths wraps before it is tested. 47 advisories | #48006, #72624, #122760, RUSTSEC-2021-0003, RUSTSEC-2026-0007 | An access of a wrong index stops the program. So a wrap gives a wrong answer and no access outside |
| The length that an iterator promises is wrong | #48006, #82282, #135103, #167048, RUSTSEC-2021-0048 | No function trusts a promised length |
| A name or an argument is taken for a part of a command | CVE-2024-24576, CVE-2024-43402 | A program starts with `execve`, so no shell reads the words, and a NUL inside one is an error. `host.tool` gave a name to `env` that could be an option, which is mended |
| A tree is removed along a link that another program puts there | CVE-2022-21658 | Open: [3007](https://github.com/ubugeeei-prod/lyren/issues/3007) |
| The size of a repeated text wraps | CVE-2018-1000810 | `text.repeat` adds one text after the other and computes no size |
| Text that reorders itself hides what the source does | CVE-2021-42574 | The lexer refuses the characters everywhere, and a text writes them with an escape: `code/reorders_comment`, `reorders_doc_comment`, `reorders_text`, `reorders_raw_text`, `reorders_lines`, `reorders_hole`, `reorders_name`, `reorders_label`, `reorders_code`, `kernel/reorders_comment` |
| A safe function trusts an address that it was given. 14 advisories | RUSTSEC-2021-0152 | `ptr.read` has the effect `unsafe`, and only `with unsafe` ends it |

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
| Tasks share a cell for which an unknown constructor stands | [2964](https://github.com/ubugeeei-prod/lyren/issues/2964) |
| A declared divisor changes after its test | [2932](https://github.com/ubugeeei-prod/lyren/issues/2932) |
| A function that lends a value stays in a cell after that value is gone | [2976](https://github.com/ubugeeei-prod/lyren/issues/2976) |
| A callback gives a loan of another region than its type says | [2992](https://github.com/ubugeeei-prod/lyren/issues/2992), [3000](https://github.com/ubugeeei-prod/lyren/issues/3000) |
| A function lends another argument than its type says | [2934](https://github.com/ubugeeei-prod/lyren/issues/2934) |
