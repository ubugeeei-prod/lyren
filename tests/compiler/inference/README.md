# Inference scenario replay

The `inference_producer_` rows describe [separate compilation](../../../lyren/.x/spec/42-inference.md#producer-owned-public-inference).
They remain pending until a runner can build and import distinct packages
with independently pinned settings. Compare clean, cached and specialized
runs. A single-body checker verdict cannot establish interface stability.

Suite 49 checks the [inference scenarios](../../../lyren/.x/tests/inference.jsonl)
of [deterministic inference and exported overloads](../../../lyren/.x/spec/42-inference.md)
as a user would. [replay.lyr](replay.lyr) builds the parse filter, the
[group filter](../../../lyren/elaborate/README.md#recursive-groups), the
Lyren checker's two filters and a comparator made of the parser, the
shared row reading of [rows.lyr](../guards/rows.lyr), the
[observation reader](../guards/observations/observations.lyr) and
[check.lyr](check.lyr).

Suites 45 and 49 require one verdict line per fixture. Rows cannot reuse
a verdict. Each non-accepting part must give a canonical decimal byte
offset from the start of its fixture through EOF. Check that bound before
adding the fixture position in the combined input. A dependent diagnostic
can include a message after the offset. The [shared controls](../native/listed.lyr)
exercise the actual comparators with malformed offsets and duplicate lines.

For every [scenario program](../../../lyren/.x/tests/inference/) and
[adjacent program](cases/), the suite writes its tree image with request
`I` of the parse filter and runs the group filter on it with request
`G`. As in the corpus, only a unit whose groups the filter accepts goes
on to the checker, with request `C`. The line keeps both verdicts:

```text
inference_result accepted; rejected ambiguous@90
```

## Two pipelines

The Lyren checker splits at the first input when its heads
tell the candidates apart. Two unguarded, explicitly typed clauses may
also [split at the second input](../../../lyren/elaborate/declarations.md)
when the first heads agree. For an independent reading of a partial
application the replay also uses the CLI filter of the
[dependent checker](../../../lyren/compiler/dependent/) instead, built as
the [level replay](../levels/README.md) builds it, with request `D`. It
prints `D` when it accepts. Otherwise it prints one diagnostic and the
line reads `rejected` before it, or `limit` for E39:

```text
inference_partial rejected E42@273 at input 1. Candidates are ∀ (y : u32) -> u32 | ∀ (b : bool) -> u32.
```

[replay.lyr](replay.lyr) names the programs of each pipeline, and each line
shows its own verdicts, so the results of the two checkers are never
merged. Rows inference_partial and inference_arrow and cases
full_application and arrow_mismatch take the dependent pipeline. Through
the Lyren checker case several_inputs records the same ambiguity
at `combine` as inference_partial. Cases dependent_alias and
opaque_result put the rules of rows inference_alias and inference_result
to the dependent checker too, so two independent checkers agree on them.

The comparator reads those lines, the scenario rows, the readings, the
adjacent [cases.jsonl](cases.jsonl) and the programs, and its output must
match [rows.txt](rows.txt). It never chooses a program or an answer by
id. The listing keeps every verdict without its offset, names the source
at the offset, as in `rejected type at 256`, and keeps a diagnostic's
message after a colon, so rows.txt pins where each judgment fell and
which candidates the dependent checker offered.

An accepted row shows the checker's selection through types: in
inference_head the two candidates have different results, and only the
meters candidate's fits the caller's annotation. The cases that
[replay.lyr](replay.lyr) lists as running go on to the
[reference evaluator](../../../lyren/interpret/) with request `R` once
the checker accepts them, and its observation follows the verdict. This
replay keeps the [answers](../../../lyren/elaborate/requests.md) of the
checker back, so the evaluator does not know its selection here: the
argument's value selects the one candidate whose input may take it, which is
the checker's choice wherever only one may. Case dispatch runs the seconds
candidate, where running the first clause would give the meters
candidate's 1, and case chosen_call the candidate a written type chose:

```text
dispatch accepted; accepted entries 0 body - drops describe value 2
```

An expectation's `run` key names the first word of the run, which must
match. Each running fixture gives each candidate a value of its own, so
the value in rows.txt shows which one ran, as chapter 42 asks a fully
resolved call to agree across check and direct execution. Case wide_run
does so for a u64 candidate: `big` carries the width that its signature
writes, so the run gives the u64 candidate's 2.

[Suite 70](../../soundness/README.md) compares the native runs of chosen_call,
dispatch, fallback_run, group_call, numeral_choice, split_run and wide_run with
the evaluator.
[INF.APP.250–251](../../../lyren/.x/tests/inference/application/boundaries.lyr)
also check both nominal choices through a callback and reject their bare
representation.

## Readings

A scenario row states its expectation in words, such as
`meters candidate` or `reject range`, and the comparator never parses
them. [readings.jsonl](readings.jsonl) states the verdict those words
call for in the checker's fragment, as in the
[judgment replay](../judgments/README.md#readings). Each reading cites
the row's `scenario` and `expect` word for word under `scenario` and
`says`, and the replay fails when a row changes under its reading. A row
without a reading is listed as pending, and a program without a reading
fails.

| Row | Reading |
| --- | --- |
| inference_head | Accepted: the meters input selects the meters candidate. |
| inference_alias | A coverage error at the `word` clause: a transparent alias of u32 has u32's head, so the two clauses form one group, and chapter 04 rejects the shadowed clause. |
| inference_range | Rejected as `ambiguous` at `256`: chapter 42 says an untyped numeral cannot split u8 from u64 by range and asks for the ambiguity even for 256, which only u64 holds. |
| inference_annotated | A type error: `u8 256` chooses u8, and the range check of that candidate rejects the numeral. |
| inference_guard | A coverage error at the guard: chapter 42 checks the u8 group apart, and its one clause has a guard, which never establishes coverage. |
| inference_result | Rejected as `ambiguous`: chapter 42 forbids a bare result type to supply an input. |
| inference_partial | Dependent E42, "missing input or expected function domain for selection": `combine 1` stops before the input that splits the set, and nothing supplies its domain. |
| inference_arrow | Accepted by the dependent checker: the expected `bool -> u32` supplies the domain of the second input, so the bool group is the unique match. |
| inference_export | Rejected for `scope` at the `meters` head: `describe` is public, so each candidate's input type is part of its interface, and chapter 42 rejects a public set with a private discriminating head. The group filter decides it, see [binding scopes](../../../lyren/elaborate/README.md#binding-scopes). |

A recovered tree, a missing feature and an exhausted limit never pass as
a rejection.

## Adjacent cases

| Case | Next to | Shows |
| --- | --- | --- |
| [seconds](cases/seconds.lyr) | inference_head | A seconds input selects the other candidate. |
| [annotated_result](cases/annotated_result.lyr) | inference_head | A bool annotation on the meters call is a type error at the call, not another selection. |
| [candidate_effects](cases/candidate_effects.lyr) | inference_head | A pure signature admits the pure candidate although the other one logs. |
| [logged_candidate](cases/logged_candidate.lyr) | inference_head | Selecting the logging candidate adds its log, which a pure signature rejects. |
| [same_head](cases/same_head.lyr) | inference_alias | Two meters clauses: the second is unreachable, a coverage error. |
| [nominal_alias](cases/nominal_alias.lyr) | inference_alias | An alias of meters keeps its identity, so it splits nothing either. |
| [scalar_alias](cases/scalar_alias.lyr) | inference_alias | An alias of u32 is u32 as an input's type, and `word 21` makes a u32. |
| [alias_split](cases/alias_split.lyr) | inference_alias | Aliases of bool and u32 split as the scalars do, and `word 3` selects the u32 candidate. |
| [alias_range](cases/alias_range.lyr) | inference_annotated | `byte 256` for an alias of u8 is the type error of `u8 256`. |
| [numeral](cases/numeral.lyr) | inference_range | A bare 256 between u8 and u32 is ambiguous, although only u32 holds it. |
| [numeral_ambiguity](cases/numeral_ambiguity.lyr) | inference_range | So is a bare 7, which both hold: genuinely ambiguous, where `u8 7` would choose. |
| [wide_choice](cases/wide_choice.lyr) | inference_range | A typed `big : u64` selects the u64 candidate, which holds 256. |
| [wide_unmatched](cases/wide_unmatched.lyr) | inference_range | A u64 argument selects neither a u8 nor a u32 candidate: a type error, never a widening. |
| [wide_bound](cases/wide_bound.lyr) | inference_range | `18446744073709551615` is the largest u64. |
| [wide_numeral](cases/wide_numeral.lyr) | inference_range | `4294967296`, one past the largest u32, is a u64. |
| [wide_beyond](cases/wide_beyond.lyr) | inference_range | No u64 holds `18446744073709551616`: a type error. |
| [wide_run](cases/wide_run.lyr) | inference_range | Runs: the checker selects the u64 candidate, and the evaluator runs it, value 2, never giving the u8 candidate's 1. |
| [wide_constructor](cases/wide_constructor.lyr) | inference_annotated | `u64 256` chooses the u64 candidate explicitly, as `u8 256` chooses the u8 one, and a u64 holds 256. |
| [wide_argument](cases/wide_argument.lyr) | inference_range | `u16 3` selects neither a u8 nor a u32 candidate: a type error, never a widening. |
| [odd_argument](cases/odd_argument.lyr) | inference_range | The call `u24 3` names a fixed width 24 scalar, which selects neither a u8 nor a u32 candidate: a type error, never a widening. |
| [signed_numeral](cases/signed_numeral.lyr) | inference_range | `-1` is a numeral, so it cannot split u8 from i8 by range: ambiguous, although only i8 holds it. |
| [signed_choice](cases/signed_choice.lyr) | inference_annotated | `i8 (-1)` chooses the i8 candidate explicitly. |
| [wide_alias](cases/wide_alias.lyr) | inference_alias | `let wide := u128` is a transparent alias, so `wide 3` is a u128. |
| [odd_alias](cases/odd_alias.lyr) | inference_alias | `let odd := u24` is a transparent alias of a fixed width 24 scalar. |
| [in_range](cases/in_range.lyr) | inference_annotated | `u8 255` fits the candidate it chooses. |
| [single_numeric](cases/single_numeric.lyr) | inference_result | A bare numeral selects the one numeric input. |
| [numeral_choice](cases/numeral_choice.lyr) | inference_result | Runs: that input's u8 makes `pick 7` need no `u8 7`, and the evaluator runs the u8 candidate, `value 2`, where the bool one gives 1. |
| [unknown_argument](cases/unknown_argument.lyr) | inference_result | An input whose type is unknown selects nothing. |
| [set_argument](cases/set_argument.lyr) | inference_result | Neither does a set passed to a set: it has no head, and no input type is known to choose one of its candidates. Ambiguous, never a type error. |
| [bare](cases/bare.lyr) | inference_partial | Naming a set without an input or an expected domain is ambiguous. |
| [several_inputs](cases/several_inputs.lyr) | inference_partial | The shared first head leaves both candidates. No expected arrow supplies a second domain. |
| [first_split](cases/first_split.lyr) | inference_partial | Candidates of two inputs whose first inputs, u8 and bool, differ split there: `combine true 5` selects the bool candidate. |
| [first_split_partial](cases/first_split_partial.lyr) | inference_partial | `combine true` alone selects it, so it is a `u32 -> u32`. |
| [first_split_second](cases/first_split_second.lyr) | inference_partial | The selected candidate's second input is a u32, so `false` there is a type error. |
| [first_split_range](cases/first_split_range.lyr) | inference_partial | A numeral at the first input selects the one numeric candidate, and 256 is out of the u8 range. |
| [first_split_arrow](cases/first_split_arrow.lyr) | inference_arrow | An expected `bool -> u32 -> u32` chooses the bool candidate before any application. |
| [repeated_first](cases/repeated_first.lyr) | inference_partial | Only one clause takes a second input. The unequal arities remain unsupported. |
| [same_sum](cases/same_sum.lyr) | inference_partial | Two applications of `parcel` share a head. Their payload types differ, so a later input cannot select a clause either. |
| [split_run](cases/split_run.lyr) | inference_partial | Runs: `combine true 5` selects the bool candidate in the evaluator too, `value 5`, where the u8 candidate gives 1. |
| [written_arrow](cases/written_arrow.lyr) | inference_arrow | A written `meters -> u32` supplies the input that splits the set, so its domain chooses the meters candidate. |
| [expected_domain](cases/expected_domain.lyr) | inference_arrow | So does an input that expects `meters -> u32` when the set is passed to it. |
| [chosen_by_result](cases/chosen_by_result.lyr) | inference_arrow | And a result annotation `(seconds -> bool)`, which chooses the seconds candidate. |
| [chosen_result](cases/chosen_result.lyr) | inference_arrow | `meters -> bool` chooses the meters candidate by its domain, whose u32 result is then a type error. |
| [chosen_group](cases/chosen_group.lyr) | inference_arrow | `u8 -> u32` chooses the u8 candidate, the group of a guarded clause and its fallback, checked as one function. |
| [chosen_group_result](cases/chosen_group_result.lyr) | inference_arrow | `u8 -> bool` chooses the same group by its domain, whose u32 result is then a type error. |
| [chosen_effects](cases/chosen_effects.lyr) | inference_arrow | A pure `meters -> u32` chooses a meters candidate that logs: an effect error. |
| [unmatched_domain](cases/unmatched_domain.lyr) | inference_arrow | No candidate takes the bool of `bool -> u32`, so none is left: a type error, never another candidate. |
| [unchosen_value](cases/unchosen_value.lyr) | inference_arrow | The candidates are functions and a written u32 is none: a type error. |
| [unmatched_argument](cases/unmatched_argument.lyr) | inference_arrow | Passing the set to an input of type `bool -> u32` is a type error at the set too. |
| [unknown_expected](cases/unknown_expected.lyr) | inference_arrow | The written `option (meters -> u32)` meets the result of `some` before its argument is checked, so `describe` is checked against `meters -> u32`, which chooses the meters candidate: accepted, as in full Lyren. |
| [chosen_call](cases/chosen_call.lyr) | inference_arrow | Runs: the checker accepts a call of the chosen candidate, and the meters handle selects it in the evaluator too, `value 1`. |
| [dispatch](cases/dispatch.lyr) | inference_head | Runs: the checker accepts `describe (seconds 5)`, and the evaluator runs the seconds candidate, `value 2`, rather than give the meters candidate's 1. |
| [dependent_alias](cases/dependent_alias.lyr) | inference_alias | Dependent: the same u32 and `word` clauses overlap, E40, as the Lyren checker's coverage error says. |
| [opaque_result](cases/opaque_result.lyr) | inference_result | Dependent: an input of opaque type matches neither candidate, E43, although the bool result fits one: a result type does not choose. |
| [unknown_result](cases/unknown_result.lyr) | inference_result | A signature that differs only in effects is an effect error, although the comparison stopped before it solved the unknown result. |
| [mismatched_result](cases/mismatched_result.lyr) | inference_result | A result of another type stays a type error. |
| [generic_value](cases/generic_value.lyr) | inference_result | `let v := none` used at option u32 and option bool: each use instantiates the payload independently. |
| [typed_value](cases/typed_value.lyr) | inference_result | With `: option u32` written, v holds no unknown and both uses copy it. |
| [unused_generic](cases/unused_generic.lyr) | inference_result | The same binding alone checks: only a use needs an instantiation. |
| [generic_result](cases/generic_result.lyr) | inference_result | `let f := \| (x : u32) -> none` used at option u32 and option bool: f's result keeps an unknown, so the first use is unsupported `generic`, never a type error at the second. |
| [generic_failure](cases/generic_failure.lyr) | inference_result | A function that fails with `none`, captured as option u8 and as option u32: its failure keeps an unknown, so the first use is unsupported `effects`, never a type error at the second. |
| [recursive_failure](cases/recursive_failure.lyr) | inference_result | A recursive call gives `a` the type `str`, so its failure is a `str` and no `a`: an effect error under the row `fail a`. |
| [effect_bounds](cases/effect_bounds.lyr) | inference_result | One argument lets an effect variable log and a later input names it, so two types fit the partial application: unsupported `effects`, never a rejection. |
| [effect_payload](cases/effect_payload.lyr) | inference_result | One argument lets an effect variable fail with a string and the next one fails with a u32: unsupported `effects`, never accepted. |
| [stage_part](cases/stage_part.lyr) | inference_result | A call gives one product, so its part `n : comptime u32` has no argument that is known at build time: the group filter finds an unsupported `binder`. |
| [stage_value](cases/stage_value.lyr) | inference_result | The type of a function does not say that its input is known at build time, so its bare name is an unsupported `expression`. |
| [typed_result](cases/typed_result.lyr) | inference_result | With `: option u32` written, f holds no unknown and both uses check. |
| [cell_result](cases/cell_result.lyr) | inference_result | A function whose result is a cell holds no cell itself, so a top-level value of its type needs no `sync`. |
| [wide_result](cases/wide_result.lyr) | inference_result | The unknown result behind fifty inputs, more than the depth limit, is found by a loop: unsupported `generic`, never `limit depth`. |
| [type_parameter](cases/type_parameter.lyr) | inference_result | The unbound `a` of `same : a -> a` is an implicit type parameter by chapter 10: accepted, never a scope error. |
| [parameter_apply](cases/parameter_apply.lyr) | inference_result | Runs INF.APP.017. The last argument of `apply pick (u32 7)` fixes the input of `pick` to `u32`. The second clause returns `7`. |
| [prefix_trailing](cases/prefix_trailing.lyr) | parameter_apply | The middle argument supplies the input before a final bool. |
| [prefix_result](cases/prefix_result.lyr) | parameter_apply | The selected clause returns a function that takes another argument. |
| [prefix_curried](cases/prefix_curried.lyr) | parameter_apply | The body of apply takes the second argument in a returned clause. |
| [prefix_argument](cases/prefix_argument.lyr) | parameter_apply | The second argument of run constrains its first argument. |
| [prefix_returned](cases/prefix_returned.lyr) | parameter_apply | The complete call of id_fn returns the function being applied. |
| [prefix_head](cases/prefix_head.lyr) | parameter_apply | Parentheses around the head leave the outer argument in scope. |
| [prefix_local](cases/prefix_local.lyr) | parameter_apply | A local alias of apply still takes the input after the group. |
| [passed_numeral](cases/passed_numeral.lyr) | parameter_apply | `apply pick 256` says no more of the input of `pick` than `pick 256` does: ambiguous. |
| [clause_numeral](cases/clause_numeral.lyr) | parameter_apply | Neither does a clause around `pick`: ambiguous. |
| [told_numeral](cases/told_numeral.lyr) | parameter_apply | `u8 3` tells the type of the 7 behind it, so the u8 clause of `pick` returns a bool. |
| [told_clause](cases/told_clause.lyr) | parameter_apply | `n + u8 1` tells the type of `n` and selects the u8 clause of `pick`. |
| [last_letter](cases/last_letter.lyr) | inference_result | `z`, the last letter, is a parameter too. |
| [long_type_name](cases/long_type_name.lyr) | inference_result | `item` is no shorthand: a scope error. |
| [upper_letter](cases/upper_letter.lyr) | inference_result | Nor is `T`, outside `a` to `z`: a scope error. |
| [value_letter](cases/value_letter.lyr) | inference_result | An unbound `a` as a value is a scope error: only a signature introduces a parameter. |
| [declared_letter](cases/declared_letter.lyr) | inference_result | A declared `a` resolves first and introduces no parameter: accepted. |
| [nat_input](cases/nat_input.lyr) | inference_result | `nat`, which INF.APP.014 writes too, types an input. |
| [int_input](cases/int_input.lyr) | nat_input | So does `int`, the exact integers of chapter 15. |
| [level_input](cases/level_input.lyr) | inference_result | `level`, which a universe parameter has as its type, is outside this prelude: unsupported `type`, never a scope error. So is `usage`. |
| [uint_input](cases/uint_input.lyr) | level_input | `uint 8`, which chapter 14 calls `u8` for short, is that type. |
| [rational_input](cases/rational_input.lyr) | level_input | `rational`, the default type of a decimal in chapter 14, types an input as `int` does. |
| [declared_nat](cases/declared_nat.lyr) | inference_result | A unit that declares `nat` itself gives it that meaning: accepted. |
| [type_argument](cases/type_argument.lyr) | inference_result | A scalar passed as a type needs a universe value. |
| [grouped_type](cases/grouped_type.lyr) | inference_result | Parentheses preserve the type argument. |
| [record_argument](cases/record_argument.lyr) | inference_result | A named record can also stand for a type. |
| [value_argument](cases/value_argument.lyr) | inference_result | An ordinary value cannot stand for a type. |
| [dependent_type](cases/dependent_type.lyr) | inference_result | The first input names a type in the second input. |
| [scalar_head](cases/scalar_head.lyr) | inference_result | A renamed scalar cannot bind a constructor letter. |
| [scalar_input](cases/scalar_input.lyr) | inference_result | The same imported letter names a scalar on its own. |
| [most_candidates](cases/most_candidates.lyr) | inference_head | A set holds 32 candidates, and the last one is selected. |
| [many_candidates](cases/many_candidates.lyr) | inference_head | A 33rd candidate ends the check with `limit candidates`. |
| [full_application](cases/full_application.lyr) | inference_partial | Dependent: with the second input supplied, `combine 1 true` selects the bool group. |
| [arrow_mismatch](cases/arrow_mismatch.lyr) | inference_arrow | Dependent: `bool -> bool` still selects the bool group by its domain, and the u32 result then fails it, E38. |
| [public_heads](cases/public_heads.lyr) | inference_export | With meters public too, every name in the set's interface is public, and both filters accept it. |
| [private_helper](cases/private_helper.lyr) | inference_export | Runs: a public function calls a private helper in its body, and the evaluator finds `main` behind its scope, `value 7`. |
| [private_result](cases/private_result.lyr) | inference_export | A result annotation naming the private meters is a scope error too. |
| [written_signature](cases/written_signature.lyr) | inference_export | So is a written type `meters -> u32`. |
| [public_alias](cases/public_alias.lyr) | inference_export | A public alias of the private meters would expose meters: a scope error. |
| [public_record](cases/public_record.lyr) | public_record_type | A public function may build a record through a private helper. The filter once took its body for a type, as it applies the name of one, and rejected the helper. |
| [public_record_type](cases/public_record_type.lyr) | public_record | The written type names a private record: a scope error. |
| [sealed_nominal](cases/sealed_nominal.lyr) | inference_export | A public nominal type over a private one may seal it, which nothing reads yet: unsupported, never a rejection. |
| [inferred_result](cases/inferred_result.lyr) | inference_export | A public clause without a result annotation has an inferred interface, which the checker reads: accepted. |
| [private_inferred](cases/private_inferred.lyr) | inferred_result | An inferred result that is the private meters is a scope error at the name of the binding. |
| [unread_type](cases/unread_type.lyr) | inferred_result | An inferred type that names a private refinement: unsupported, since no chapter says what such a type shows. |
| [package_scope](cases/package_scope.lyr) | inference_export | `{package}` names an audience beyond one module, and its interface shows only `u32`: accepted. |
| [self_scope](cases/self_scope.lyr) | inference_export | `{self}` is the scope of a binding without one. |
| [scope_word](cases/scope_word.lyr) | inference_export | A declaration named `pub` leaves `{pub}` the public scope. |
| [type_binder](cases/type_binder.lyr) | inference_export | The binder `n` in a written type shadows the private `n`. The interface exposes only `u32` and is accepted. |
| [two_owners](cases/two_owners.lyr) | inference_import | Two declarations named `describe` each own a set: the group filter rejects the second for `scope`, never one set of both. |
| [two_imports](cases/two_imports.lyr) | inference_import | `describe` from two unrelated owners stops at the first import as unsupported `import`, since the unit has no module `env.metric`. |
| [lone_guard](cases/lone_guard.lyr) | inference_guard | A function of one guarded clause covers no input: a coverage error at the guard. |
| [always_guard](cases/always_guard.lyr) | inference_guard | So is `when true`: a guard that always holds still covers nothing. |
| [guard_fallback](cases/guard_fallback.lyr) | inference_guard | An unguarded u8 clause after the guarded one completes the u8 group, so the set is accepted. |
| [guard_unreachable](cases/guard_unreachable.lyr) | inference_guard | After an unguarded u8 clause, a guarded u8 clause could never be selected: a coverage error. |
| [both_guarded](cases/both_guarded.lyr) | inference_guard | Two guarded u8 clauses form one group that nothing completes: a coverage error at the last guard. |
| [guard_type](cases/guard_type.lyr) | inference_guard | A guard is a Boolean, checked before coverage: `when x` for a u8 `x` is a type error. |
| [guard_effect](cases/guard_effect.lyr) | inference_guard | A guard is pure: one that calls a logging function is an effect error. |
| [guarded_body](cases/guarded_body.lyr) | inference_guard | The body after a guard checks against the clause's `u32` annotation, so `true` is a type error. |
| [group_function](cases/group_function.lyr) | inference_guard | Clauses of one head are one ordinary function, so it is a value of its own and takes `pick 5`. |
| [group_result](cases/group_result.lyr) | inference_guard | Being one function, a group whose clauses return bool and a numeral is a type error. |
| [group_effects](cases/group_effects.lyr) | inference_guard | A fallback that logs after a pure guarded clause joins its log into the group's effects, since a call may run either clause. |
| [group_pure_call](cases/group_pure_call.lyr) | inference_guard | So a pure caller of that group is an effect error at its signature. |
| [group_logged_call](cases/group_logged_call.lyr) | inference_guard | A caller whose signature admits log accepts it. |
| [group_first_logs](cases/group_first_logs.lyr) | inference_guard | The join keeps the log of a guarded first clause before a pure fallback: a pure caller is still an effect error. |
| [group_pure_signature](cases/group_pure_signature.lyr) | inference_guard | A pure written type on the group itself does not fit the joined log. |
| [group_inner_effects](cases/group_inner_effects.lyr) | inference_guard | Functions in the clauses' results whose effects differ are not joined here: unsupported, never accepted. |
| [group_apart](cases/group_apart.lyr) | inference_guard | A bool clause between the u8 clauses leaves them one group, completed by the last. |
| [group_call](cases/group_call.lyr) | inference_guard | Runs: the checker accepts `pick 5`, and the evaluator runs the group as one function: the guard runs once, `entries 1`, and holds, `value 1`. |
| [fallback_run](cases/fallback_run.lyr) | inference_guard | Runs: the group whose fallback logs, its guard false, runs the guard once, `entries 1`, and then the fallback, `value 2`. |
| [long_group](cases/long_group.lyr) | inference_guard | The candidate limit counts clauses: one group of 32, 31 of them guarded, checks. |
| [longer_group](cases/longer_group.lyr) | inference_guard | A 33rd clause ends the check with `limit candidates`, although the clauses form one group. |
| [hole_render](cases/hole_render.lyr) | holes | Chapter 14 infers a hole's expression like any other, and 1 is a `u32`, which renders in decimal as R220's sum does: accepted. |
| [hole_scope](cases/hole_scope.lyr) | holes | An unknown name in a hole is a scope error. |
| [hole_later](cases/hole_later.lyr) | holes | Every hole is checked, so the second one's unknown name rejects the literal. |
| [hole_type](cases/hole_type.lyr) | holes | `f true` in a hole is a type error at `true`. |
| [hole_nested](cases/hole_nested.lyr) | holes | A string in a hole has holes of its own, checked in turn. |
| [hole_escape](cases/hole_escape.lyr) | holes | The escape `\q` before the hole is a literal error first. |
| [hole_twice](cases/hole_twice.lyr) | holes | A hole reads its places through shared loans, so `h` in two holes is no use after a move. A handle has no rendering in this fragment: unsupported, not an ownership error. |
| [hole_deep](cases/hole_deep.lyr) | holes | Holes nested 15 deep, as deep as the parser reads them, are checked to the innermost one, whose unknown name is a scope error. |
| [hole_ambiguous](cases/hole_ambiguous.lyr) | holes | A hole expects no type, so `pick 1` between u8 and u32 candidates is ambiguous there as anywhere else. |
| [hole_chosen](cases/hole_chosen.lyr) | holes | `pick true` in a hole chooses the bool candidate, whose `u32` result renders: accepted. |

The hole cases sit next to chapter 14's rule that a hole holds an
expression with ordinary inference rather than next to a row of
inference.jsonl, which has none for string holes.

The arrow row uses the dependent checker. The Lyren checker
exercises partial and bare choices by the second domain in
[TYP.CLAUSE.258 and 261](../../../lyren/.x/tests/types/clauses/overloads.lyr). Row inference_import needs a program of two
[modules](../../../lyren/elaborate/modules.md), which the checker
links. Until then cases two_owners and two_imports show two owners of one
name in one module and an import without its module. Rows inference_cache and
inference_hole need edit sessions and previews. The inference_producer_ rows
need separate packages, as the note at the top says.

## Controls

Each of these changes made the replay fail.

- Accepting a clause whose input repeats an earlier head: case same_head
  is accepted, `verdict: differs from the status`.
- Letting the last numeric candidate take a numeral that two candidates
  take: row inference_result is accepted, `verdict: differs from the
  status`. That checker also lets `pick 1` in case hole_ambiguous choose
  the u32 candidate, so the case ends `unsupported expression`.
- Reading every exit 1 of the dependent checker as acceptance: row
  inference_partial, `verdict: differs from the status`.
- The evaluator before it stopped at a set: case dispatch ran to
  `value 1`, `verdict: names another rule`. Running a set's first
  candidate once more gives `value 1` too, and the listing differs from
  rows.txt.
- Letting a private name stand in a public interface: row
  inference_export is accepted, `verdict: differs from the status`.
- The evaluator before it skipped a binding scope: case private_helper
  finds no `main`, `verdict: names another rule`.
- Reading an integer scalar name as an unknown name: case odd_argument
  is rejected for `scope`, `verdict: names another rule`.
- No constructor for the integer scalars: row inference_annotated stops
  as unsupported at `u8`, `verdict: differs from the status`.
- Reading an unbound one-letter type name as an unknown name: case
  type_parameter is rejected for `scope`, and reading any name of one
  byte as a parameter: case upper_letter is unsupported. Both `verdict:
  differs from the status`.
- Without generalization of a bare `none`, generic_value is unsupported
  at its first use, `verdict: differs from the status`.
- Not looking into a function's result for an unknown: case
  generic_result is rejected for `type`, `verdict: differs from the
  status`.
- Looking into a function's result for a cell too: case cell_result is
  unsupported `sync`, `verdict: differs from the status`.
- Never letting an expected function type choose: case written_arrow is
  unsupported, `verdict: differs from the status`.
- Leaving every clause of several inputs unsupported: case first_split
  is unsupported, `verdict: differs from the status`. Choosing by the
  first argument alone would accept several_inputs despite its missing
  second domain.
- Leaving a set unsupported wherever a type chooses none of its
  candidates: case unmatched_domain is unsupported, `verdict: differs
  from the status`. Case unknown_expected once showed the other half,
  an unknown that blocks the choice, until the written type reached the
  argument of `some`.
- Choosing a set's first candidate whatever the domain: case
  written_arrow is rejected for `type`, `verdict: differs from the
  status`.
- Letting a guarded clause cover its input: row inference_guard is
  accepted, `verdict: differs from the status`.
- Never closing a group, even with an unguarded clause: case
  guard_fallback is rejected for `coverage`, `verdict: differs from the
  status`.
- Joining a group without comparing its arrows: case group_result is
  accepted, `verdict: differs from the status`.
- Comparing a group's arrows without widening its effects: case
  group_effects stays unsupported `effects`, `verdict: differs from the
  status`. Widening to the last clause's effects alone drops the log of a
  guarded first clause: case group_first_logs is accepted. Accepting
  arrows whose shapes agree without comparing them again: case
  group_inner_effects is accepted. Both `verdict: differs from the
  status`.
- Keeping clauses of one head a set: case group_function is rejected as
  `ambiguous` at `pick`, `verdict: differs from the status`.
- Skipping the check of a clause guard: case guard_type is rejected for
  `coverage` instead of `type`, `verdict: names another rule`.
- Comparing an argument that is itself a set with the candidates' heads:
  case set_argument is rejected for `type`, `verdict: names another
  rule`.
- Skipping the expressions of holes: case hole_scope is unsupported,
  `verdict: differs from the status`.
- Letting a hole consume its places: case hole_twice is rejected for
  `ownership`, `verdict: differs from the status`.
- Stopping holes short of the parser's nesting, as a depth limit of 15
  does: case hole_deep ends with `limit depth`, `verdict: differs from
  the status`. Its unknown name is the 16th level of the check.

## Run one program

Run the [packed filters](../../../lyren/elaborate/README.md#run-the-filters-by-hand)
on one program.

```bash
t=$(dirname "$(cat .work/boot-path)")/workspace-tools
printf I | cat - lyren/.x/tests/inference/inference_result.lyr | "$t/lsp_parse" > image
printf G | cat - image | "$t/next_groups"
printf C | cat - image | "$t/lsp_check" > checked
printf C | cat - checked image | "$t/lsp_settle"
```

On darwin-01 a replica of the suite's harness, whose `build` links
Mach-O objects with the system linker, ran the whole suite in 14 to 20 s
of wall time, including eight compilations, 89 programs and four runs.
Building the dependent checker's unit takes the largest share.
