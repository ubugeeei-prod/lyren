# Attacks on the soundness of Lyren

Each program here tries to get something wrong past a checker, mostly in a way that
once worked in another language. Suite 70 runs all of them in the job `native`.

## The promise

1. What the [dependent checker](../../lyren/compiler/dependent/README.md) or
   [Tono](../../tono/README.md) accepts is a proof. No closed term has the empty type,
   under the assumptions of the
   [trusted base](../../lyren/compiler/dependent/trusted.md).
2. A program that the [Lyren checker](../../lyren/elaborate/README.md) accepts
   never gets stuck. It uses no value after its move, frees nothing twice, leaks no
   owner, reads nothing outside of its storage, divides by zero only with a declared
   failure, keeps its refinements and has no effect that its type does not name.
3. The [evaluator](../../lyren/interpret/README.md), the
   [generator](../../lyren/generate/README.md) and Coda give one answer.
4. A function of [lyren/std](../../lyren/std/README.md) keeps its contract for every
   input, also for one that somebody made to break it.

In doubt a stage says `unsupported`. It never says `accepted`.

## An attack

One program is one file, `AREA/NAME.lyr`. The areas are `kernel`, `types`, `ownership`,
`effects`, `numbers`, `code` and `library`. The first comments say what it is about:

```lyren
// attack: an owner that is given away twice
// source: rust-lang/rust#25860
// expect: rejected ownership
let env.core.num.(u32)

let one := new u32
```

| Key | Value |
| --- | --- |
| `attack` | The mechanism in one line |
| `source` | The bugs of other systems that it comes from, or `own` |
| `expect` | What has to become of the program, see below |
| `with` | For a program that imports modules: their files, from the root of the repository, in the order in which `lyr exec` takes them. There can be several such lines |

Other comments can stand between and behind them.

| Expectation | The program passes if |
| --- | --- |
| `refused` | a checker rejects it or does not support it |
| `rejected RULE`, `unsupported FEATURE`, `limit NAME` | the verdict has these words, as in `rejected ownership`. For the dependent checker the rule is its code, as in `rejected E58` |
| `value V` | it is accepted, the evaluator gives V, and if the generator takes it, the native program gives V, too |
| `failed V` | the same for a run that ends with the failure V, as `failed zero_divisor` |
| `accepted` | the dependent checker accepts it. Only the area `kernel` has this one |

The programs `reorders_*` hold characters that turn a line around. An editor may show
them in another order than their bytes have, and `lyr fmt` refuses them.

Next to each attack stands its twin, a program as near to it as possible that has to
work. It shows that the refusal comes from the rule and not from a feature that is
missing. If one file has the name `moved_twice`, call the other one `moved_once` and
say in its first line whose twin it is.

Write a function as anywhere else: `let f : u32 -> u32 := | n -> …`, or `let f := | n -> …`
where the checker finds the types. A type stays in the clause, as in `| (n : u32) -> …`,
only where the attack needs a result or an effect that nothing states, so that the
checker has to infer it.

`refused` does not take every refusal. A text that does not parse, a name that nothing
declares and a limit say nothing about an attack: `unsupported tree`, `rejected scope`,
`limit`, and E30, E31, E32, E39 and E65 of the dependent checker. If one of them is
meant, write it out, as `rejected scope`.

The area `kernel` goes to the dependent checker. All others go through the filters
`groups` and `check` of Lyren. An attack on a library of S0 is a case for the
suite of its package instead.

## Run them

One attack, with the message that a user sees:

```text
$ lyr check tests/soundness/ownership/moved_twice.lyr
$ lyr exec tests/soundness/ownership/moved_once.lyr
$ lyr exec --native tests/soundness/ownership/moved_once.lyr
$ lyr check --dependent tests/soundness/kernel/universe_in_itself.lyr
```

The [suite](../compiler/soundness/replay.lyr) looks for the files itself, so a new one
needs no entry in a list. A file at any other place below this directory fails, except
for a `README.md` and the pages of `sources/`. Run it as the other
[native suites](../compiler/native/README.md), with `--only 70`.

For an exhaustive check outside suite 70, [run all octet sums](sources/octet_sums.md)
against a counter in both execution modes.

## Read a failure

The suite goes through all programs and then names each one that is wrong:

```text
tests/soundness/types/variance.lyr: HOLE: it is accepted. The evaluator says ...
```

| Message | Meaning |
| --- | --- |
| `HOLE: it is accepted` | An attack came through. The promise is broken. Never change the expectation to make this go away |
| `the checker says ...` | A twin is refused, or an attack for another rule than the one in its head. A stricter checker can do this. Look whether it is right, then change the head or the program |
| `it is refused, but not for the attack` | The program has a slip, so it shows nothing |
| `the evaluator says ...`, `the native program says ...` | The run has another end. `invalid N@I` means that a rule was broken at run time, and so does a `fault` |
| `C0 refuses the generated program` | The generator wrote a program that does not compile |

Then come the counts:

```text
ownership: 1 refused by a rule, 0 as unsupported, 2 run natively, ...
only unsupported: tests/soundness/...
not native yet: tests/soundness/...
```

An attack that is only `unsupported` waits for a feature. When the feature comes, it
has to be refused by a rule, and this is the first place to look. A twin that is not
native yet has no program from the generator, so only the evaluator has run it.

## What a type hides

Many rules ask what a type holds: a cell at the top level, a guard over an `await`, a
value with a duty that nobody uses. Each has to look into records, sums, pairs and all
other types that hold one. Twice a declared record hid its content from such a rule.

So the suite writes programs itself, from the parts in
[contents.txt](../compiler/soundness/contents.txt): 11 contents, such as a cell, a
guard, a loan and a linear value, 15 containers, such as a record, a generic sum and a
function that captures, and 22 rules, such as the top level, `rc.new`, a task and a
second use. If the checker refuses a content in a rule, it must also refuse a
container that owns that content. It may give another reason.

```text
contents: 1439 programs, 0 pairs of a content and a rule wrong
```

| Line | Meaning |
| --- | --- |
| `cell in record in top: HOLE: it is accepted, but cell alone is refused` | The container hides its content from the rule. The program stands below the line |
| `...: it is refused, so the parts have a slip` | A number in a rule, a local container of a number or a content that is only dropped is refused. So the parts are wrong, or the checker is too strict |
| `...: it is refused, but not for the attack` | The text does not parse, or a name is not declared |

A new type that can hold others is a new `container`, and one that a rule treats
apart is a new `content`. If a change lets a declared type hold more than before, look
here first. An `accept CONTENT CONTAINER RULE` line requires the generated
program to pass. Both refusal and an unsupported verdict fail that expectation.

For example, a future has one owner. A closure that calls `look (ref y)`
only holds a [shared loan](../../lyren/.x/spec/26-destruction.md) of that
future. The closure can be copied and used twice. The loan still
[prevents an early await](ownership/future_lent_to_closure.lyr).
Its [twin](ownership/future_lent_to_closure_twin.lyr) reads the future
twice before consuming it.

This shows only that a container is as strict as its content. Whether a content is
refused where it should be is up to the attacks.

## The other corpora

The suites of the [evaluator](../compiler/execution/README.md), of the
[judgments](../compiler/judgments/README.md) and others know what each of their
programs has to give, but ask the evaluator alone. One of them had a constructor whose
clauses never ran natively, and nobody saw it. So the suite then goes through these
corpora, which [corpora.lyr](../compiler/soundness/corpora.lyr) lists. If the evaluator
ends with a value or a failure, the native program has to log the same and end alike.
The last line counts them:

```text
other corpora: 283 agree, 118 have no native run, 0 wrong
```

If the generator does not take a new program, name it in
[evaluated.txt](../compiler/soundness/evaluated.txt) with the reason, or the suite
fails with `the evaluator says ...; natively: unsupported ...`. So does one that stops
natively where its storage is full, as `fault: ...` or `limit ...` says. Never put a
program there that runs and gives something else. `evaluated.txt is old, now: ...` fails
nothing: the generator can do more or says something else, so repair the line, or
delete it if the program runs natively now.

Suite 41 and the suite of [program](../compiler/program/README.md) run their own programs
natively. A text for which the evaluator has no room is `other` in its line. If a log is
`other`, only the ends are compared. In a value, any one piece may stand for it and the
rest has to be the same.

## Faults of the prover

An attack is worth most if a mistake in a checker lets it through. So small mistakes
went into the [prover](../../lyren/prove/README.md) and into what reads programs for
it, one at a time: two operands swapped, an arm with the answer of another one, a line
left out, a number off by one. There were 163 drawn ones and some more by hand. Ten
of them made it accept what is false, and changed the verdict of no program without
imports in `tests` and `lyren/.x/tests`:

| Mistake | Noticed by, in `numbers` |
| --- | --- |
| `a << k` is `a * a` | `index_times_power` |
| `a >> k` is `k >> k` | `index_halved` |
| `a ^ b` is `a << b` | `index_crossed` |
| `a ^ b` is at most `a + a`, or at most `b + b` | `index_crossed`, `index_crossed_high` |
| `8 % (n + 5)` is computed although only one side is known | `index_of_constant` |
| A signed number of 8 bits goes down to -256 | `refinement_wraps_below` |
| A predicate `a ∧ b` holds if `a` does | `refinement_first_half` |
| A claim `¬(a ∨ b)` holds if `¬a` does, or if `¬b` does | `claim_misses_one`, `claim_misses_other` |

If you change a rule of the prover, make it wrong on purpose once and run suite 70. If
that stays green, the attack that is missing belongs to your change.

## Refusals that no program meets

A line that refuses something is worth as much as the program that meets it. There are
886 calls of `reject_rule` and `unsupported` in `lyren/elaborate` and `lyren/prove`. If
each one gives its own number instead of the place, one run over all programs without
imports tells which of them speak. On 25 December 2026 those were 420. Most of the
others turn away a form that this stage does not know. These guard a promise, have an
attack now, and without them the checker accepts it:

| Refusal | Attack |
| --- | --- |
| `reached_by_loan` in [field_moves.lyr](../../lyren/elaborate/field_moves.lyr), before a field leaves a local | `field_of_ref_named`, `field_of_mut_named`, `field_of_stored_ref_named`, `field_of_stored_mut_named` and the other forms with `field_of_ref` |
| `store_between` in [stores.lyr](../../lyren/elaborate/stores.lyr), where the loan is not known for certain | `result_kept_in_cell`, `result_kept_in_given_cell`, `result_kept_in_captured_cell` |
| `store_between`, with a loan and the storage of another function | `loan_kept_in_captured_cell` |
| `store_allows` in [stored_regions.lyr](../../lyren/elaborate/stored_regions.lyr), for another region than that of the storage | `region_stored_by_call` and the others with `region_stored`, and `region_stored_by_partial` for one that a partial call has kept |
| `store_allows`, where the storage has two regions or none that is known | `region_stored_in_pair`, `region_stored_by_partial_unnamed` |
| `loosen_local` in [local_regions.lyr](../../lyren/elaborate/local_regions.lyr), which takes the region out of the type of a local | `region_stored_in_local` and the others with `region_stored_in_local`. `region_stored_in_local_in_loop` needs the log of the loop, and `region_stored_in_local_by_second_run` the count of uses |
| `close_losses` in [arm_losses.lyr](../../lyren/elaborate/arm_losses.lyr), which joins what the arms of a match did, and `lose_again` for a function that may run again | `region_stored_in_local_in_arm`, `region_stored_in_local_in_inner_arm` and `region_stored_in_local_then_next`, and `region_stored_in_local_by_arms_twice` and `region_stored_in_local_by_loops_twice` |
| `check_owed` in [owed_regions.lyr](../../lyren/elaborate/owed_regions.lyr) | `region_stored_by_partial_in_local`, `region_stored_by_partial_later`, `region_stored_by_partial_callback`, and `region_stored_by_partial_noted` for a local with a written type |
| `keeps_kept` in [function_regions.lyr](../../lyren/elaborate/function_regions.lyr), for a function that owes a loan | `region_stored_by_partial_annotated` |
| `meet_stores`, with the call before the store | `function_stored_by_given_writer` |
| `check_written` in [updates.lyr](../../lyren/elaborate/updates.lyr) | `loan_written_behind_mut`, `option_keeps_box_of_arena` |
| `synth_linear` in [duties.lyr](../../lyren/elaborate/duties.lyr), for a box | `ticket_of_box` |
| `bind_payload` in [guards.lyr](../../lyren/elaborate/guards.lyr), for a wildcard | `linear_part_by_wildcard` |
| `check_raised` in [raises.lyr](../../lyren/elaborate/raises.lyr) | `unnamed_failure_leaves_arena` |
| `scope_within` in [effects.lyr](../../lyren/elaborate/effects.lyr), for a task | `task_left_by_attempt` |
| `names_any` in [submissions.lyr](../../lyren/elaborate/submissions.lyr), for a loan | `submitted_loan`, `submitted_letter_loan`, `submitted_letter_task` |
| `serves_inside` in [submissions.lyr](../../lyren/elaborate/submissions.lyr) | `submitted_box_of_arena`, `submitted_letter_of_arena` |
| `called_with_all` in [submissions.lyr](../../lyren/elaborate/submissions.lyr) | `submission_in_record` |
| `calls_each` in [handed_submissions.lyr](../../lyren/elaborate/handed_submissions.lyr) | `submission_as_value` |
| `submit_call` in [submissions.lyr](../../lyren/elaborate/submissions.lyr) | `submission_under_arena`, `submission_that_recurs` |
| `submit_again` in [submissions.lyr](../../lyren/elaborate/submissions.lyr) | `submission_recurs_with_arena` |
| `unify_arrows` in [function_regions.lyr](../../lyren/elaborate/function_regions.lyr) | `letter_lends_dropped` and the others with `letter_lends` |
| `check_served_text` in [scoped_texts.lyr](../../lyren/elaborate/scoped_texts.lyr) | `text_with_hole_named` and the others with `text_with_hole`, and those with `raised_unnamed`, `raised_in`, `of_record_name`, `mut_hidden` or `word_hidden` |
| `raise_inputs` in [payloads.lyr](../../lyren/elaborate/payloads.lyr) | `letter_holds_dropped` and the others with `letter_holds` |
| `runs_caught` in [caught_loans.lyr](../../lyren/elaborate/caught_loans.lyr) | `error_text_of_function`, `error_text_of_future`, `error_text_of_made_function` |
| `raise_rows` in [payloads.lyr](../../lyren/elaborate/payloads.lyr), for one of several failures | `text_beside_number_escapes`, `text_beside_number_moved` |
| `check_unnamed` in [payloads.lyr](../../lyren/elaborate/payloads.lyr), for `fail` as a value | `failure_by_value` |
| `raise_answered` in [scoped.lyr](../../lyren/elaborate/scoped.lyr), where no type tells what the failure holds | `lost_request_rethrown_by_value`, `lost_request_rethrown_by_local`, `lost_request_rethrown_applied` |
| `end_waiting` in [lent_requests.lyr](../../lyren/elaborate/lent_requests.lyr), for a request that takes an input | `lost_request_by_itself`, `lost_request_by_group`, `lost_request_by_ring`, `lost_request_chosen_input` |
| `end_waiting`, where nothing tells which input the request takes | `lost_request_by_new_name` |
| `still_requests` in [requests.lyr](../../lyren/elaborate/requests.lyr), for a call without its last inputs | `lost_request_partly_given`, `lost_request_partly_given_by_group`, `lost_request_partly_requested` |
| `stands_as` in [requests.lyr](../../lyren/elaborate/requests.lyr), for such a call below a handler that answers | `lost_request_answered_partly` |
| `raise_arrow` in [payloads.lyr](../../lyren/elaborate/payloads.lyr) | `returned_function_raises_local`, `given_function_raises_local`, `given_reader_raises_local` |
| `copyable` in [copying.lyr](../../lyren/elaborate/copying.lyr), for a text literal | `literal_copied_then_owned`, `literal_matched_then_owned` |
| `end_calls` in [calls.lyr](../../lyren/elaborate/calls.lyr), for a function that holds a literal | `literal_held_then_owned` |
| `lent_literal_type` in [places.lyr](../../lyren/elaborate/places.lyr) | `view_of_literal` |
| `refuse_brief` in [lasting.lyr](../../lyren/elaborate/lasting.lyr), for an owner without a name | `loan_past_expression`, `loan_past_arm`, `loan_past_turn` and `loan_past_body` |
| `keeps_kept` in [function_regions.lyr](../../lyren/elaborate/function_regions.lyr) | `partial_arms`, `partial_two`, `partial_field` |
| `hand_notes` in [loanless.lyr](../../lyren/elaborate/loanless.lyr), for a type that is copied, kept or sent | `copied_box`, `state_any_loan`, `own_entry_owner` and the others with these names |
| `tell_copied` in [bare_functions.lyr](../../lyren/elaborate/bare_functions.lyr), for a function that a note asks to copy | `read_function_escapes`, `copied_function_replaced`. Another rule stops `copied_function_escapes` and `copied_function_input` as well |
| `note_captured` in [bare_functions.lyr](../../lyren/elaborate/bare_functions.lyr) | `copied_function_digits`, `copied_function_part`, `copied_function_numeral` |
| `refuses_asked` in [limits.lyr](../../lyren/elaborate/limits.lyr) | `copied_function_made`. Another rule stops `copied_function_later` as well |
| `ask_callback` in [loanless.lyr](../../lyren/elaborate/loanless.lyr) | `callback_kept_function`, `callback_kept_function_value` |
| `refuse_returned_loan` in [returned_loans.lyr](../../lyren/elaborate/returned_loans.lyr). `ask_callback` still refuses these as `unsupported region` | `callback_returns_range`, `callback_keeps_older`, `callback_result_letters` |
| `refuse_kept_input` in [returned_loans.lyr](../../lyren/elaborate/returned_loans.lyr). Without it these are unsupported | `callback_keeps_in_place`, `callback_pushes_around`, `callback_fills_around`, `callback_spawns_reader` |
| `stored_value` in [returned_loans.lyr](../../lyren/elaborate/returned_loans.lyr), for a vec that the callback makes. Without it these are unsupported | `callback_gives_own_vec`, `callback_gives_pushed_vec`, `callback_gives_own_element`, `callback_gives_own_refs`, `callback_keeps_own_vec` |
| `letter_sent` in [sent.lyr](../../lyren/elaborate/sent.lyr), for a parameter whose note nobody sees | `own_entry_local`, `own_entry_polymorphic` |
| `keep_numbers` in [open_numbers.lyr](../../lyren/elaborate/open_numbers.lyr) | `number_leaves_function` and the others with `number_leaves` |
| `close_indices` in [index_terms.lyr](../../lyren/elaborate/index_terms.lyr), for the number of an arm in a loop | `hidden_number_next_round`, `own_length_next_round` |
| `parameter_step` in [evidence.lyr](../../lyren/elaborate/evidence.lyr), for a number without a name | `hidden_number_note`, `number_of_a_call`, `opened_number_of_another_pair` |
| `dependent_field` in [own_lengths.lyr](../../lyren/elaborate/own_lengths.lyr), for a field that gives a length | `own_length_write`, `own_length_write_loan`, `own_length_exchange` |
| `name_field` in [own_lengths.lyr](../../lyren/elaborate/own_lengths.lyr), for a `mut` name | `own_length_write_pattern` |
| `unify_products` in [open_numbers.lyr](../../lyren/elaborate/open_numbers.lyr) | `pair_opened_by_generic` |
| `drops_agree` in [cleanup_effects.lyr](../../lyren/elaborate/cleanup_effects.lyr) | `destructor_closure_forwarded_callback`, `destructor_closure_wrapped_callback` |
| `finish_closure_cleanup` in [cleanup_effects.lyr](../../lyren/elaborate/cleanup_effects.lyr), for a call without all inputs, see `held_callee` | `destructor_closure_partial_callback` |
| `may_write` in [lent_owners.lyr](../../lyren/elaborate/lent_owners.lyr) | `unnamed_owner_behind_write`, `unnamed_owner_lent_behind_write`, `unnamed_owner_piped_write`, `unnamed_owner_behind_writing_call` |

A new refusal needs a program that meets it. Take the refusal out once. If no test
fails, the attack is missing.
