# Judgment scenario replay

Suite 45 checks the [judgment scenarios](../../../lyren/.x/tests/judgments.jsonl)
of [formal judgments and evidence](../../../lyren/.x/spec/41-semantics.md)
as a user would, with the [next-dialect checker](../../../lyren/elaborate/)
and the [reference evaluator](../../../lyren/interpret/).
[replay.lyr](replay.lyr) builds the parse filter, the checker's two filters, the
evaluator's two filters and a comparator made of the parser, the shared row
reading of [rows.lyr](../guards/rows.lyr) and [check.lyr](check.lyr). Each
unit goes through `bind_input.lyr`, which drops comments and
needless blanks.

For every [scenario program](../../../lyren/.x/tests/judgments/) and
[adjacent program](cases/), the suite writes its tree image with request
`I` of the parse filter and checks it with request `C`. The evaluator
runs every program that the checker accepts with request `L`, which also
lists the log entries in the order they ran:

```text
judgments_select accepted entries 0 body - drops - logs right value 2
```

The comparator's output must match [rows.txt](rows.txt). It never
chooses a program or an answer by id. It names the source at a
rejection's offset, as in `rejected type at true`, so rows.txt pins where
each judgment failed, and it keeps each run whole.

## Readings

A scenario row states its expectation in words, such as `none` or
`select right without stepping left`, and the comparator never parses
them. [readings.jsonl](readings.jsonl) states the verdict those words
call for in the checker's fragment. Each reading cites the row's
`scenario` and `expect` word for word under `scenario` and `says`, and
the replay fails when a row changes under its reading. A row without a
reading is listed as pending, and a program without a reading fails.

| Row | Program | Reading |
| --- | --- | --- |
| judgments_max | `let largest : u8 := 255`, returned by `main` | Accepted, and the run returns 255: the numeral checks as an octet. |
| judgments_range | `let beyond : u8 := 256` | A type error: no octet holds 256. |
| judgments_bad_add | `let sum := true + 2` | A type error at `true`: addition takes two octets, and a truth value is none. |
| judgments_guard | A match on a `u8` input with `true` and `false` arms | A type error at `true`: Lyren chooses with a match on a truth value, and an octet is none. |
| judgments_sort | A match on `true` with a `u8` arm and a `bool` arm | A type error at the second arm, whose sort differs. |
| judgments_wrap | `u8 255 + u8 1`, returned by `main` | Accepted, and the run returns 0: an octet addition wraps modulo 256. |
| judgments_select | A match on `false` whose arms log `left` and `right` | Accepted, and the run logs only `right`: the left branch never runs. |

A rejection must name the `type` rule. A recovered tree, a missing
feature and an exhausted limit never pass as a rejection.

The value of a run is pinned by rows.txt, so `judgments_wrap` fails if
the evaluator ever returns 256. Rows `judgments_path`,
`judgments_cycle`, `judgments_ledger` and `judgments_dependency` concern
conversion and the [kernel ledger](../../../lyren/.x/spec/12-kernel.md),
which this checker does not keep.

An accepted program must run to completion, unless its case expects
`"run": "unsupported"`. Then the evaluator must report the run
unsupported, and a run that completes fails as well, so the case
changes once the evaluator can run it.

## Adjacent cases

| Case | Next to | Shows |
| --- | --- | --- |
| [zero](cases/zero.lyr) | judgments_max | The smallest octet checks and runs. |
| [word](cases/word.lyr) | judgments_max | 4294967295 checks as a `u32` and runs. |
| [grouped](cases/grouped.lyr) | judgments_max | `(255)` checks as an octet and runs: parentheses leave the numeral as it is. |
| [untyped_word](cases/untyped_word.lyr) | judgments_max | Without an expected type 4294967295 is still a `u32` and runs. |
| [returned](cases/returned.lyr) | judgments_max | `\| () : u8 -> 255` checks its body as an octet, since the result annotation types the body first, and runs to 255. |
| [long_word](cases/long_word.lyr) | judgments_max | 18446744073709551615, the largest `u64`, checks and runs whole. |
| [hex](cases/hex.lyr) | judgments_max | `0xfF` checks as an octet and runs to 255. |
| [hex_long](cases/hex_long.lyr) | judgments_max | `0xffffffffffffffff` is the largest `u64` and runs whole. |
| [hex_untyped](cases/hex_untyped.lyr) | judgments_max | Without an expected type `0x100` is a `u32` and runs to 256. |
| [hex_exponent](cases/hex_exponent.lyr) | judgments_max | `0x1.8p+1` is 3, so an octet holds it. The run is unsupported, since the evaluator reads no point or exponent. |
| [hex_power](cases/hex_power.lyr) | judgments_max | `0x1p7` is 128. The run is unsupported and never reads the `p` as a digit. |
| [longer_word](cases/longer_word.lyr) | judgments_max | A `u128` holds 18446744073709551616, which runs whole in three words, never truncated to 0. |
| [signed_argument](cases/signed_argument.lyr) | judgments_max | An `i8` input takes `(-128)`, and the run returns -128, the least `i8`, with its sign. |
| [argument](cases/argument.lyr) | judgments_range | An octet input rejects the argument 256 at the numeral. |
| [beyond](cases/beyond.lyr) | judgments_range | No `u32` holds 4294967296: rejected, never truncated. |
| [grouped_range](cases/grouped_range.lyr) | judgments_range | No octet holds `(256)` either. |
| [grouped_choice](cases/grouped_choice.lyr) | judgments_range | `(256)` is still a numeral, so it selects neither the `u8` nor the `u32` candidate: ambiguous. |
| [half](cases/half.lyr) | judgments_range | No integer type holds 1.5, and nothing rounds it. |
| [returned_range](cases/returned_range.lyr) | judgments_range | No octet holds 256 as the body of `\| () : u8 -> 256`: rejected at the numeral. |
| [hex_range](cases/hex_range.lyr) | judgments_range | No octet holds `0x100`, 256. |
| [hex_fraction](cases/hex_fraction.lyr) | judgments_range | No integer type holds `0x1.8`, one and a half. |
| [decimal_point](cases/decimal_point.lyr) | judgments_max | `2.0` is 2, so an octet holds it. The run is unsupported, since the evaluator reads no decimal point. |
| [decimal_exponent](cases/decimal_exponent.lyr) | judgments_max | `1e2` is 100, so an octet holds it. The run is unsupported, since the evaluator reads no decimal exponent. |
| [decimal_exponent_fraction](cases/decimal_exponent_fraction.lyr) | judgments_max | `1.5e1` is 15, so an octet holds it. The run is unsupported, since the evaluator reads no decimal point or exponent. |
| [decimal_exponent_range](cases/decimal_exponent_range.lyr) | judgments_range | `3e2` is 300, which no octet holds. |
| [decimal_exponent_small](cases/decimal_exponent_small.lyr) | judgments_range | `1e-1` is one tenth, which no integer type holds. |
| [decimal_negative](cases/decimal_negative.lyr) | judgments_max | `-128.0` is the least `i8`. The run is unsupported, since the evaluator reads no decimal point. |
| [decimal_negative_unsigned](cases/decimal_negative_unsigned.lyr) | judgments_range | `-1.0` is negative, which no octet holds. |
| [decimal_zero_exponent](cases/decimal_zero_exponent.lyr) | judgments_max | Zero stays zero under a huge exponent. The run is unsupported, since the evaluator reads no decimal exponent. |
| [decimal_exponent_huge](cases/decimal_exponent_huge.lyr) | judgments_range | A nonzero value with a huge exponent is out of range. |
| [negative](cases/negative.lyr) | judgments_range | No octet holds `-1`: a type error, never wrapped to 255. |
| [signed_range](cases/signed_range.lyr) | judgments_range | No `i8` holds 128, although it holds -128. |
| [negative_untyped](cases/negative_untyped.lyr) | judgments_range | Without an expected type `-1` is unsupported, where full Lyren keeps the exact integer. |
| [minus_apart](cases/minus_apart.lyr) | judgments_range | In `- 128` the minus stands a space apart, so it is an operator: unsupported, where `-128` is an `i8`. |
| [negated](cases/negated.lyr) | judgments_range | `-one` negates a value, which is an operation and no numeral: unsupported. |
| [untyped_beyond](cases/untyped_beyond.lyr) | judgments_range | Without an expected type 4294967296 is unsupported, where full Lyren keeps the exact integer: the run never starts, so nothing truncates it. |
| [untyped_half](cases/untyped_half.lyr) | judgments_range | Without an expected type 1.5 is unsupported, where full Lyren keeps the exact fraction: nothing rounds it. |
| [plus](cases/plus.lyr) | judgments_bad_add | `u8 1 + u8 2` checks as an octet, and the run gives 3. |
| [plus_truth](cases/plus_truth.lyr) | judgments_bad_add | `u8 1 + true` is a type error at `true`: a truth value cannot be added on either side. |
| [plus_widths](cases/plus_widths.lyr) | judgments_bad_add | `u8 1 + u32 2` is a type error at `u32`: both operands have one type. |
| [plus_numerals](cases/plus_numerals.lyr) | judgments_bad_add | `4294967295 + 1` is unsupported: full Lyren keeps the exact sum, so it never wraps as a `u32` here. |
| [plus_numeral_first](cases/plus_numeral_first.lyr) | judgments_bad_add | In `1 + u8 255` the numeral takes the type of the right operand, and the octet sum wraps to 0. |
| [difference](cases/difference.lyr) | judgments_bad_add | `u8 2 - u8 1` runs to 1. |
| [holed](cases/holed.lyr) | judgments_bad_add | The expression in a hole of a string is checked like any other: `"sum=${true + 2}"` is a type error at `true`. |
| [plus_effects](cases/plus_effects.lyr) | judgments_bad_add | The effects of an operand join the addition: a top-level `u8` that adds a logging call is an effect error at the call. |
| [plus_numeral](cases/plus_numeral.lyr) | judgments_wrap | `let wrapped : u8 := u8 255 + 1` checks, the numeral as an octet, and the run wraps to 0. |
| [plus_range](cases/plus_range.lyr) | judgments_wrap | `u8 255 + 256` is a type error at the numeral: no octet holds 256. |
| [plus_word](cases/plus_word.lyr) | judgments_wrap | A `u32` input adds a numeral as a `u32`: the run of 4294967295 + 1 wraps to 0. |
| [less](cases/less.lyr) | judgments_bad_add | `u8 2 < u8 1` is a truth value and runs to `false`. |
| [less_truth](cases/less_truth.lyr) | less | An octet is not compared with a truth value: a type error at `true`. |
| [less_equal](cases/less_equal.lyr) | less | `==` belongs to the first dialect, so `u8 2 == u8 2` is an operator error at it. |
| [minus_truth](cases/minus_truth.lyr) | judgments_bad_add | No arithmetic takes a truth value: a type error at `true`. |
| [minus_truth_right](cases/minus_truth_right.lyr) | minus_truth | So on the right of a numeral. |
| [minus_truth_grouped](cases/minus_truth_grouped.lyr) | minus_truth_right | An operator finds fault with its operand past the parentheses, in `2 - (true)` at `true`. |
| [both](cases/both.lyr) | judgments_select | `false ∧ (log "right"; true)` gives `false` and logs nothing. |
| [both_number](cases/both_number.lyr) | both | After a truth value the right operand of `∧` must be one too. |
| [both_grouped](cases/both_grouped.lyr) | both_number | Past the parentheses too: `true ∧ (u8 1)` is a type error at `u8`. |
| [not_number](cases/not_number.lyr) | both | `¬` takes no octet. |
| [minus_numerals](cases/minus_numerals.lyr) | plus_numerals | `1 - 2` is unsupported like `4294967295 + 1`: the exact difference is no `u32`. |
| [divided](cases/divided.lyr) | difference | `/` is not for integers, as law R127 of [chapter 16](../../../lyren/.x/spec/16-division.md#failure-and-evidence) says: an operator error at it. |
| [remainder_sign](cases/remainder_sign.lyr) | divided | So is `%`, also when only the right operand has a type. |
| [divided_numerals](cases/divided_numerals.lyr) | divided | `1 / 2` may be an exact fraction, which this fragment lacks. |
| [division_numerals](cases/division_numerals.lyr) | minus_numerals | Two numerals, as for a difference. |
| [division_float](cases/division_float.lyr) | division_numerals | [Chapter 16](../../../lyren/.x/spec/16-division.md#arithmetic) divides integers, so a floating dividend is unsupported. |
| [division_dynamic](cases/division_dynamic.lyr) | difference | A divisor that may be zero infers the failure effect of the check that [chapter 30](../../../lyren/.x/spec/30-execution.md#operation-preconditions) asks for. |
| [division_pure](cases/division_pure.lyr) | division_dynamic | A signature without `fail` refuses that division. |
| [division_signature](cases/division_signature.lyr) | division_dynamic | An input that takes its type from the signature may be any value too. |
| [division_piped](cases/division_piped.lyr) | division_dynamic | `y \|> div x` divides x by y, and the checker reads the input first, as it runs first. |
| [division_branch](cases/division_branch.lyr) | division_pure | An unguarded arm for 0 proves the divisor of the later arms nonzero, so the division needs no check. |
| [division_zero](cases/division_zero.lyr) | division_branch | The arm for 0 refutes that divisor. [Chapter 30](../../../lyren/.x/spec/30-execution.md#operation-preconditions) rejects such a division even under a handler, which the checker does not do yet. |
| [division_one](cases/division_one.lyr) | division_branch | An arm for another number leaves zero possible. |
| [division_later](cases/division_later.lyr) | division_branch | So does a guarded arm for 0. |
| [division_enclosed](cases/division_enclosed.lyr) | division_branch | The comparison around the match may speak of `y`, but the arm for 0 still proves it nonzero: 3. |
| [division_nested](cases/division_nested.lyr) | division_branch | A match on a nonzero name gives nonzero names, and that name stays nonzero after it: 9. |
| [division_outlived](cases/division_outlived.lyr) | division_nested | Evidence does not outlive its branch, so after the match the division needs `fail`. |
| [division_lent](cases/division_lent.lyr) | division_branch | As in `convert_lent`, a call that takes `y` as `mut` may write zero to it. |
| [division_lent_left](cases/division_lent_left.lyr) | division_lent | So may a call in the left operand, which runs before the divisor is read. |
| [division_copied](cases/division_copied.lyr) | division_lent | The arm's name is a copy, which the loan of `y` does not reach: 3. |
| [division_rerun](cases/division_rerun.lyr) | division_lent | A clause value may run again, and its first run lends `n` after `div 7 n`. The arm for 0 around it has to hold for every run, so that loan is unsupported. |
| [division_captured](cases/division_captured.lyr) | division_rerun | Without the loan the arm holds for both runs: 3. |
| [division_renamed](cases/division_renamed.lyr) | division_rerun | An arm in the clause value names what `n` holds at that run, of which nothing is known. |
| [division_guard](cases/division_guard.lyr) | division_dynamic | A guard may prove the divisor nonzero, and guards are not read as evidence yet. |
| [division_otherwise](cases/division_otherwise.lyr) | division_guard | A clause runs only after the guard before it failed, so that guard speaks of its input. |
| [division_overload](cases/division_overload.lyr) | division_otherwise | An unguarded clause ends that, and the guard on a `u8` never spoke of the `u32`: 3. |
| [division_both](cases/division_both.lyr) | division_guard | So may the left operand of `∧`. |
| [division_known](cases/division_known.lyr) | division_dynamic | A name whose declaration is a zero numeral is a known zero, unlike an input. |
| [division_constant](cases/division_constant.lyr) | division_known | `other` is 3 through `three`, although an input has that name, and `word 3` is `u32 3`: the run gives 3. |
| [division_value](cases/division_value.lyr) | difference | `div` as a function value is unsupported. |
| [division_partial](cases/division_partial.lyr) | division_value | So is a division of one operand. |
| [less_chain](cases/less_chain.lyr) | less | A comparison chain is unsupported, never read as `(1 < 2) < 3`. |
| [unequal](cases/unequal.lyr) | less_equal | `!=` is an operator error like `==`. |
| [unsolved_kept](cases/unsolved_kept.lyr) | unsolved_late | A later call solves the type of a name that was given away, so that use copied, and the name is still there. |
| [unsolved_late](cases/unsolved_late.lyr) | unsolved_kept | The owner of the loan that the copied name may keep moved before its last use: unsupported, since the type of the clause value's result does not tell. |
| [unsolved_free](cases/unsolved_free.lyr) | unsolved_late | The first use of such a name comes after the owner moved and gives it a type without a loan, so it uses none. |
| [unsolved_lent](cases/unsolved_lent.lyr) | unsolved_twice | A borrowed name of an unsolved type is given away. That may move it or copy it, so a later use of the loan is unsupported. |
| [decided_captured](cases/decided_captured.lyr) | decided_lent | A clause value keeps the loans that a decision in it takes, so moving their owner before its call is an ownership error. |
| [decided_lent](cases/decided_lent.lyr) | decided_moves | A decision may lend a name exclusively. That ends a shared loan of it and moves nothing. |
| [marked_owner](cases/marked_owner.lyr) | marked_temporary | The error may keep a loan of a local around the scope, which outlives the failure of `?`. |
| [marked_temporary](cases/marked_temporary.lyr) | marked_owner | The error may keep a loan of a temporary that the call dropped, so `?` would raise it: unsupported, since no chapter says how long a temporary lives. |
| [parts_hidden](cases/parts_hidden.lyr) | given_function | The payload of a declared sum does not tell which of its parts holds which loan, so moving either owner before the last use of one part is unsupported. |
| [given_function](cases/given_function.lyr) | parts_hidden | A function that a call gives may retain any loan that the called one retained: unsupported, since the type of a function does not tell. |
| [decided](cases/decided.lyr) | less_equal | `decide_bool (u8 2 = 2)` is a truth value and runs to `true`. |
| [decided_wide](cases/decided_wide.lyr) | decided | An equality at `u128` runs to `true`. |
| [decided_mark](cases/decided_mark.lyr) | decided | -1 and 18446744073709551615 at `i128` share their low 64 bits: the run gives `false`. |
| [decided_numerals](cases/decided_numerals.lyr) | decided | `3 = 3` is true at every type that its operands may have. They take the default. |
| [decided_moves](cases/decided_moves.lyr) | decided | An operand that consumes `h` is unsupported: a proposition that names an owner does not consume it. |
| [decided_effect](cases/decided_effect.lyr) | decided | An operand that logs is unsupported outside a guard. In a guard it is an effect error, see PRF.REL.030. |
| [decided_cell](cases/decided_cell.lyr) | decided | So is one that writes a cell from outside, since the decision is a computation of its own. |
| [decided_order](cases/decided_order.lyr) | decided | A comparison as the proposition is unsupported. |
| [decided_text](cases/decided_text.lyr) | decided | So is an equality of texts. |
| [decided_witness](cases/decided_witness.lyr) | decided | `decide`, whose value holds a witness, is unsupported, never an unknown name. |
| [path_value](cases/path_value.lyr) | decided | An equality bound as a value is a type: unsupported. |
| [path_mixed](cases/path_mixed.lyr) | path_value | After a truth value an equality on the right of `∧` is a type error. |
| [decided_joined](cases/decided_joined.lyr) | decided | `decide_bool` of a disjunction and a negation of equalities runs to `true`. |
| [decided_truths](cases/decided_truths.lyr) | decided | A conjunction of truth values is unsupported, since orders are truth values and chapter 10 states propositions with them. |
| [unsolved_guard](cases/unsolved_guard.lyr) | unsolved_twice | A guard copies a payload of `none`, whose type nothing solved yet: unsupported, never an ownership error. |
| [unsolved_twice](cases/unsolved_twice.lyr) | decided | The first use solves the type of the payload, which copies, so the second one is fine. |
| [applied_parameter](cases/applied_parameter.lyr) | argument | A value of a type parameter is no function, so `x 1` is a type error at the argument. Before: the checker ended without a verdict. |
| [exact_difference](cases/exact_difference.lyr) | plus_numerals | `x - y` of two `nat` is unsupported: no chapter gives it a value below zero. |
| [exact_bits](cases/exact_bits.lyr) | plus_numerals | `x & 1` of an `int`, which has no width, is unsupported. |
| [exact_checked](cases/exact_checked.lyr) | plus_numerals | `checked.add` of a `nat`, which has no end to pass, is unsupported. |
| [exact_fraction](cases/exact_fraction.lyr) | plus_numerals | `1.5 < 2` compares rational numbers, which this fragment lacks. |
| [exact_successor](cases/exact_successor.lyr) | plus_numerals | `succ n` belongs to `nat`: unsupported, never an unknown name. |
| [exact_width](cases/exact_width.lyr) | plus_numerals | `int 8` names a fixed width, which is not read yet. |
| [exact_widened](cases/exact_widened.lyr) | exact_difference | A `nat` holds every octet, so `nat x` converts it: 255 + 1 is 256. |
| [less_truths](cases/less_truths.lyr) | less | No chapter orders truth values, so `false < true` is unsupported. |
| [both_unknown](cases/both_unknown.lyr) | both | `fail "stop"` on the left leaves the reading of `∧` open: unsupported. |
| [shift_dynamic](cases/shift_dynamic.lyr) | difference | A count that is no numeral needs the check of [chapter 30](../../../lyren/.x/spec/30-execution.md#operation-preconditions), whose failure this fragment cannot name. |
| [shift_signed](cases/shift_signed.lyr) | difference | No chapter says whether `>>` copies the sign bit of a signed number. |
| [shift_signed_width](cases/shift_signed_width.lyr) | shift_signed | A count of the whole width is a type error on a signed number too. |
| [shift_fraction](cases/shift_fraction.lyr) | shift_signed_width | No integer count is 1.5. |
| [shift_numerals](cases/shift_numerals.lyr) | minus_numerals | The type of `1` comes from what surrounds the shift, which this fragment does not solve. |
| [bits_numerals](cases/bits_numerals.lyr) | minus_numerals | Two numerals, as for a difference. |
| [bits_truth](cases/bits_truth.lyr) | less_truths | No chapter gives a strict operator on truth values. |
| [flip_truth](cases/flip_truth.lyr) | bits_truth | Nor does one give `~`: `¬true` is the other truth value. |
| [bits_sum](cases/bits_sum.lyr) | bits_truth | A bar after a name that nothing binds may join constructors, which [chapter 05](../../../lyren/.x/spec/05-bars.md) gives the tree of an or, so the name is not out of scope. |
| [bits_float](cases/bits_float.lyr) | bits_truth | Nor on floating numbers, so `f64 3 & 1` is unsupported. |
| [bounded_float](cases/bounded_float.lyr) | bits_float | `checked.add` at `f64` is unsupported, since [chapter 15](../../../lyren/.x/spec/15-numeric.md#floating-semantics) asks it for reports of its own. Before: the checker accepted it, and the evaluator ended without an answer. |
| [divided_truth](cases/divided_truth.lyr) | minus_truth | No quotient takes a truth value: a type error at `true`. |
| [relation_sum](cases/relation_sum.lyr) | bits_sum | `(equal \| different)` may be a sum as well: `equal` is a member of `ieee` and `bits` and no name of its own, so nothing binds it. |
| [operator_numeral](cases/operator_numeral.lyr) | minus_numerals | `(_ - _) 7` saves a numeral whose type only the next input could give. |
| [operator_untyped](cases/operator_untyped.lyr) | minus_numerals | `(_ + _)` without a signature or an operand leaves its numeric type open. |
| [operator_equality](cases/operator_equality.lyr) | less_equal | `(_ = _) m 3` in a guard: equality keeps its own judgment, so it is no condition there. |
| [operator_bits](cases/operator_bits.lyr) | bits_truth | `(_ & _) true` is unsupported like `true & false`. |
| [operator_divided](cases/operator_divided.lyr) | divided | `(_ / _) n` of an octet is an operator error like `n / 2`. |
| [operator_connective](cases/operator_connective.lyr) | both | `(_ ∧ _)` keeps its second input delayed, by [chapter 02](../../../lyren/.x/spec/02-language.md#operators-as-functions), which `bool -> bool -> bool` does not say: unsupported. |
| [operator_braces](cases/operator_braces.lyr) | plus_numeral | Only parentheses name an operator, so `{_ + _}` is a group in braces and unsupported. |
| [operator_effects](cases/operator_effects.lyr) | operator_untyped | The call `(_ / _) u8 log` divides and is no type with effects, as `u8 / log` is. |
| [convert_dynamic](cases/convert_dynamic.lyr) | difference | A narrowing that nothing proves needs the check of [chapter 30](../../../lyren/.x/spec/30-execution.md#operation-preconditions), whose failure this fragment cannot name. |
| [convert_sign](cases/convert_sign.lyr) | convert_dynamic | A wider unsigned type holds no negative number, so the conversion is undecided. |
| [convert_shadow](cases/convert_shadow.lyr) | convert_dynamic | A guard proves nothing about a newer binding of the same name. |
| [convert_either](cases/convert_either.lyr) | convert_dynamic | A disjunction bounds neither side. |
| [convert_lent](cases/convert_lent.lyr) | convert_dynamic | A call that takes `n` as `mut` may change it, and [chapter 30](../../../lyren/.x/spec/30-execution.md#operation-preconditions) lets a proof about one read authorize no other. |
| [convert_lent_before](cases/convert_lent_before.lyr) | convert_lent | The guard comes after the loan. A pointer that `set` kept may still write between the guard and the conversion. |
| [convert_copied](cases/convert_copied.lyr) | convert_lent | The arm's name is a copy, which the loan of `n` does not reach: 7. |
| [convert_rerun](cases/convert_rerun.lyr) | convert_lent | A clause value may run again, and its first run lends `n` after `u8 n`. What the guard around it proves has to hold for every run, so that loan is unsupported. Before: the checker accepted it. |
| [convert_captured](cases/convert_captured.lyr) | convert_rerun | Without the loan the guard holds for both runs: 7. |
| [convert_widened](cases/convert_widened.lyr) | convert_rerun | A `u32` holds every `u8`, so the clause value relies on no guard and the loan is fine: 3. |
| [convert_selected](cases/convert_selected.lyr) | convert_shadow | A guard on a name that a module selects proves nothing about a local spelled like it. |
| [convert_mark](cases/convert_mark.lyr) | convert_copied | The mark gives the `u8` of the result, which a `u32` holds. Before: a type error at the operand, which was checked against `u32`. |
| [convert_scope](cases/convert_scope.lyr) | convert_mark | So does a scope, of its body. The evaluator runs no unsafe scope. |
| [truth](cases/truth.lyr) | judgments_guard | A truth value chooses between two octets. |
| [chosen](cases/chosen.lyr) | judgments_guard | Under `: u8` both branches check as octets, so bare `1` and `2` choose as `u8 1` and `u8 2` do: the run returns 1. |
| [chosen_value](cases/chosen_value.lyr) | judgments_guard | The written type of `let chosen : u8 := match ...` reaches both branches the same way. |
| [chosen_argument](cases/chosen_argument.lyr) | judgments_guard | So does the octet input of `keep (match false with ...)`: the run returns 2. |
| [chosen_range](cases/chosen_range.lyr) | judgments_range | Under `: u8` a branch of 256 is rejected at the numeral, not at the match. |
| [chosen_payload](cases/chosen_payload.lyr) | judgments_guard | Under `: u8` the arm that binds an option's payload returns it, and the arm of `none` checks 0 as an octet: the run returns 7. |
| [chosen_payload_word](cases/chosen_payload_word.lyr) | judgments_sort | A `u32` payload under `: u8` is a type error at the arm that returns it. |
| [later_octet](cases/later_octet.lyr) | judgments_sort | After a branch of `u8 1` the numeral 2 checks as an octet, so the branches share their sort and the run returns 2. |
| [later_range](cases/later_range.lyr) | judgments_sort | After a branch of `u8 1`, 256 fits no branch: rejected at the numeral. |
| [shared_sum](cases/shared_sum.lyr) | plus_numeral | [Chapter 10](../../../lyren/.x/spec/10-elaboration.md) generalizes `let n := 5;`, so `n + 1` is an octet beside `u16 n`. The uses share one type here: unsupported and no type error. |
| [shared_range](cases/shared_range.lyr) | shared_sum | So is the 300 of `n + 300`, which meets the octet of another use. |
| [shared_elements](cases/shared_elements.lyr) | shared_sum | The elements of an array of numerals share their type too. |
| [shared_declared](cases/shared_declared.lyr) | shared_sum | So do the uses of the declaration `let three := 3`. |
| [later_effects](cases/later_effects.lyr) | judgments_sort | A first branch of a pure function fixes that sort, so a branch that logs is a type error. Accepting it would let `main` log under a pure type. |
| [later_joined](cases/later_joined.lyr) | judgments_sort | A first branch that logs fixes a function that may log, and a pure one fits there: the run logs `noisy` once and returns 3. |
| [pattern_first](cases/pattern_first.lyr) | judgments_guard | `0` matches the arm of 0 and the run returns 7, as the generated code does. |
| [pattern_rest](cases/pattern_rest.lyr) | judgments_guard | 5 matches no numeral, so the final `_` runs: 9. |
| [pattern_hex](cases/pattern_hex.lyr) | judgments_guard | `0xff` names 255, however the subject spells it: 1. |
| [pattern_signed](cases/pattern_signed.lyr) | judgments_guard | The minus belongs to the numeral, so `5` and `(-5)` are two patterns: 2. |
| [pattern_wide](cases/pattern_wide.lyr) | judgments_guard | 4294967296 and 0 agree in their low 32 bits and still differ at `u64`: 2. |
| [pattern_payload](cases/pattern_payload.lyr) | judgments_guard | A numeral under `some` matches the payload: 2. |
| [pattern_guard](cases/pattern_guard.lyr) | judgments_guard | The guard of the first `0` fails, so the second `0` runs: 2. |
| [pattern_all](cases/pattern_all.lyr) | judgments_guard | 0 and 1 are every value of a `u1`, so the match is exhaustive without a name: 3. |
| [pattern_i128](cases/pattern_i128.lyr) | judgments_guard | -1 and 18446744073709551615 share their low 64 bits and still differ: 2. |
| [pattern_exponent](cases/pattern_exponent.lyr) | judgments_guard | `1e2` is 100, a pattern of a `u8`. The run is unsupported, since the evaluator reads no exponent, and never skips the arm. |
| [pattern_range](cases/pattern_range.lyr) | judgments_guard | No octet is 256: a type error at the pattern, never truncated to 0. |
| [pattern_negative](cases/pattern_negative.lyr) | judgments_guard | No `u32` is `-1`: a type error at the pattern. |
| [pattern_truth](cases/pattern_truth.lyr) | judgments_guard | A truth value is no number: a type error at `0`. |
| [pattern_uncovered](cases/pattern_uncovered.lyr) | judgments_guard | 0 and 1 leave out every other `u32`: a coverage error at the match. |
| [pattern_guarded](cases/pattern_guarded.lyr) | judgments_guard | A guarded `some 0` covers nothing, so `some 1` and `none` leave 0 out. |
| [pattern_payload_rest](cases/pattern_payload_rest.lyr) | judgments_guard | `some 3` leaves out every other payload. |
| [pattern_repeated](cases/pattern_repeated.lyr) | judgments_guard | 16 and `1.6e1` are one value, so the second arm never runs. No chapter says whether that is an error. |
| [pattern_after](cases/pattern_after.lyr) | judgments_guard | The name takes every value, so the arm of 0 after it never runs: open in the same way. |
| [pattern_loan](cases/pattern_loan.lyr) | judgments_guard | No chapter says how a numeral matches through a `ref` loan. |
| [pattern_floating](cases/pattern_floating.lyr) | judgments_guard | No chapter says what a numeral matches at a floating type, to which it rounds. |
| [pattern_fin](cases/pattern_fin.lyr) | judgments_guard | No chapter speaks of patterns of a `fin`. |
| [left](cases/left.lyr) | judgments_select | On `true` the run logs only `left`, so the selection follows the flag. |
| [untaken](cases/untaken.lyr) | judgments_select | On `false` a left branch that would raise a failure never runs: the run returns 2. |
| [taken](cases/taken.lyr) | judgments_select | On `true` the same branch runs and the run ends with `failed "left"` at `fail`. |
| [sum_unreached](cases/sum_unreached.lyr) | judgments_sort | An arm on a sum that earlier arms cover is unsupported: no chapter says whether it is an error. |
| [sum_loan](cases/sum_loan.lyr) | judgments_sort | A constructor pattern against a loan of a sum is unsupported, as for an option. |
| [result_loan](cases/result_loan.lyr) | judgments_sort | The mark `r?` on a loan of a result is unsupported, as the match that it stands for. |
| [sum_pair_name](cases/sum_pair_name.lyr) | judgments_select | One name binds a whole pair payload, and a second match takes the pair apart. |
| [sum_name_twice](cases/sum_name_twice.lyr) | judgments_sort | One name bound twice in a pattern is unsupported. |
| [result_unreached](cases/result_unreached.lyr) | judgments_sort | `err _` is the first arm on a `result u32 never`, and no value reaches it: unsupported, as it is after `ok v`. |
| [failure_written](cases/failure_written.lyr) | judgments_select | A body fails with a `u8` under a row of `fail string`: unsupported at the body, not at the start of the file. |
| [failure_arms](cases/failure_arms.lyr) | judgments_select | Two arms give futures that fail with a `string` and with a `u8`: unsupported at the second, since arms do not join their types. |
| [sum_effects](cases/sum_effects.lyr) | judgments_sort | A sum of pure functions where one of logging functions belongs is unsupported at the argument, not at the start of the file: no chapter says how a sum varies with its parameter. |
| [effect_renamed](cases/effect_renamed.lyr) | judgments_select | An import calls the function `read` `scan`. The text of an effect decides, so `/ fs.scan` is not `fs.read`: unsupported. |
| [sum_copy](cases/sum_copy.lyr) | judgments_sort | A second use of a sum that owns nothing is unsupported: whether it copies is open. |
| [sum_failed](cases/sum_failed.lyr) | judgments_select | The second part of a pair fails, so the run drops the first and ends with the failure. |
| [sum_numeral_twice](cases/sum_numeral_twice.lyr) | judgments_sort | `leaf 0x10` after `leaf 16` names the same value, so no value reaches it: unsupported. |
| [sum_unfinished](cases/sum_unfinished.lyr) | judgments_sort | A payload names a function that builds the same sum before it has all its constructors: unsupported. |
| [sum_then_move](cases/sum_then_move.lyr) | judgments_sort | An ownership error ends the check before the next sum has its type. A match before it covers its own sum, whose constructors the tree tells. |
| [sum_then_scope](cases/sum_then_scope.lyr) | judgments_sort | So does an unknown name, which is the scope error of the unit. The match before it was a coverage error. |
| [sum_then_payload](cases/sum_then_payload.lyr) | judgments_sort | So does a payload that is not read here, while the constructor before it has a payload and no type yet. |
| [layout_budget](cases/layout_budget.lyr) | judgments_max | The offset of a field after 8^4 bytes takes more steps than a layout query has: unsupported, and never the number of a walk that was cut short. |
| [layout_queries](cases/layout_queries.lyr) | layout_budget | 64 queries of a nested record take more steps than those of a unit have together: `limit steps`, where the checker used to run out of native fuel and print nothing. |
| [layout_forms](cases/layout_forms.lyr) | layout_queries | Two alignments of a record of 4^6 C records take more steps than a unit has: `limit steps`, where the checker used to run out of native fuel and print nothing. |
| [layout_extent](cases/layout_extent.lyr) | layout_budget | Four fields of 2^30 bytes each: unsupported, and never a size that wrapped to 0. |
| [parameter_piped](cases/parameter_piped.lyr) | applied_parameter | `x \|> x` for an `x : a` is unsupported, as every stage whose type is no function known before the input. |
| [unknown_callee](cases/unknown_callee.lyr) | applied_parameter | `g 3` for a `g` out of `none` is unsupported and no type error, since its type is still unknown. |
| [record_constructors](cases/record_constructors.lyr) | judgments_sort | Two arms that give the constructors of two records differ in type, however alike their fields are. |
| [effect_clause](cases/effect_clause.lyr) | applied_parameter | A constructor clause with `{e : effect}` alone is unsupported, since a set splits at an explicit input. |
| [fewer_arrows](cases/fewer_arrows.lyr) | effect_clause | A signature with fewer arrows than the first clause has inputs states no effect of that clause, so its `diverge` does not cover the recursive use. |
| [region_mark](cases/region_mark.lyr) | result_loan | The mark `x?` on a loan that names its region `r` is unsupported, as on any loan. |
| [array_slice](cases/array_slice.lyr) | argument | An array at a `ref (slice u8)` input is unsupported at the argument: chapter 10 lends its elements by a view that this fragment lacks. |
| [array_slice_loan](cases/array_slice_loan.lyr) | array_slice | So is an exclusive loan of an array at a `mut (slice u8)` input. |
| [array_slice_set](cases/array_slice_set.lyr) | array_slice | A loan selects the candidate that takes a loan first, and the view is missing after that. |
| [array_word](cases/array_word.lyr) | array_slice | Nothing proves that a `u32` index lies below the length, and no check at run time exists, so `xs[i]` is unsupported. |
| [array_sum](cases/array_sum.lyr) | array_word | No type fixes the sum `1 + 1`, which full Lyren computes exactly, so this index is unsupported and no type error. |
| [array_fin](cases/array_fin.lyr) | array_word | A `fin 5` may be 4, which is no index of four elements: unsupported. |
| [array_write](cases/array_write.lyr) | array_slice_loan | An exclusive loan of an element is unsupported. |
| [array_owner](cases/array_owner.lyr) | sum_copy | An array of handles is unsupported: how it gives one up and in which order it drops them is open. |
| [array_twice](cases/array_twice.lyr) | sum_copy | A second use of an array by value is unsupported: whether it copies is open. |
| [array_packed](cases/array_packed.lyr) | array_word | An element of an array in a packed record is lent only when its alignment is known, and that of an array is not: unsupported, also where the index reads another field of the record. |
| [array_in_c](cases/array_in_c.lyr) | layout_forms | Whether a record under `layout c` may hold an array is open: unsupported at the type. |
| [index_lent](cases/index_lent.lyr) | array_word | As in `convert_lent`, a call that takes `n` as `mut` may change it after the guard, so `xs[n]` is unsupported. |
| [index_lent_before](cases/index_lent_before.lyr) | index_lent | So is `xs[n]` after a guard that follows the loan: a pointer that `set` kept may still write. |
| [index_rerun](cases/index_rerun.lyr) | index_lent | A clause value may run again, and its first run lends `n` after `xs[n]`. What the guard around it proves has to hold for every run, so that loan is unsupported. |
| [index_captured](cases/index_captured.lyr) | index_rerun | Without the loan the guard holds for both runs: 3 + 3. |
| [index_past](cases/index_past.lyr) | array_word | `n < 4` lets 3 through, which is no index of three elements. A type needs two bits for 2 and for 3, so the proof compares values. |
| [index_mask_past](cases/index_mask_past.lyr) | index_past | So does the mask of `n & 3`. |
| [index_negative](cases/index_negative.lyr) | index_past | An `i32` below 4 may be below zero. |
| [octet_slice](cases/octet_slice.lyr) | array_slice | Whether `bytes` is the type `slice u8` is open, so `bytes` at a `ref (slice u8)` input is unsupported at the argument. |
| [octet_set](cases/octet_set.lyr) | octet_slice | So is a set with a clause for `bytes` and one for `slice u8`, which would be one head if they were one type. |
| [octet_twice](cases/octet_twice.lyr) | array_twice | Whether `bytes` copies is open: a second use by value is unsupported. |
| [octet_hole](cases/octet_hole.lyr) | octet_twice | No chapter says what a hole in a `bytes` literal holds: unsupported at the hole. |

## Types of `target`

[spelled.lyr](spelled.lyr) checks 44 units with request `T` of the settling
filter, which spells the type of the declaration `target` after `accepted`.
The conformance runner compares that text with the `inferred` type of a
case. Of these units 22 give the whole type, as in
`accepted : (u8 -> bool) -> u8 -> bool`. Another 17 are accepted and show no
type: an effect, a region, a type parameter, an unknown type, an overload
set, a layout, a bound, a width or format without a word, a type as a value,
a prelude word that the unit declares itself, or no `target`. The last five
are refused and give the line of request `C`.

## Numeral matrix

Before the rows, the suite checks 37 spellings of numerals at `u8`, at
`u32` and without a written type, each in four forms: a value, as in
`let n : u8 := 0255`, the value in parentheses, the body of a clause
whose result annotation gives the type, as in `let n := | () : u8 ->
0255`, and the right operand of an addition whose left operand gives
it, as in `let n := u8 0 + 0255`. These are 444 programs. A model in
[numerals.lyr](numerals.lyr), written from the literal rules of
[chapter 14](../../../lyren/.x/spec/14-data.md) and not from the
checker, compares digit strings and never computes a value. An integer
fits when its digits without leading zeros are fewer than those of the
type's largest value, or as many and not greater at the first
difference. A numeral with a point is an integer when every digit after
the point is zero. Without a written type the largest value is the `u32`
one, and a numeral beyond it is unsupported, since full Lyren keeps its
exact value. Without a written type the addition is `let n := 0 + 0255`,
whose left operand is a numeral too, so it is unsupported at that `0`
whatever the spelling. The checker must print `accepted`,
`rejected type@6` at the colon of a value's type, `rejected type` at the
numeral in a clause's body or an addition, or `unsupported expression`
at the numeral's first digit. Counting by hand, the model accepts 14
spellings at `u8` and 28 at `u32` and without a type, in every form but
the untyped addition, so 252 of the 444 programs:

```text
444 numerals, 252 of them accepted, agree with the model
```

Then each of the ten integer types, `u8` to `u128` and `i8` to `i128`,
checks four numerals, each as a value and as a clause's body: its
largest value, one more, its least value, `-0` for an unsigned type, and
one less. The first and the third are accepted and the others are type
errors. The numerals are powers of two written out in numerals.lyr, so
they repeat no comparison of the checker's. The same edges follow in hex,
as `0xff`, `0x100`, `-0x0` and `-0x1` at `u8`. Then 22 hex forms at `u8`
alternate between a value that it holds and one that it does not, with
leading zeros, digits of either case, points and exponents, up to one
that no word holds:

```text
160 programs at the integer types' edges, 44 in hex forms, agree
```

Each program runs in a child of the suite, as in the
[destruction replay](../destruction/README.md). Each of these mutations
of the checker made the matrix stop the suite on its own:

- Comparing the value after multiplying it, `bound < ((value * 10) +
  digit)`, as an earlier checker that computed values could, which wraps:
  `let n : u32 := 4294967296` was accepted.
- Taking a numeral with more digits than the limit in `within_limit`, or
  letting a later digit decide after the first that differs.
- Giving a negative numeral the limit of a positive one, so `-128` is no
  `i8`, or letting an unsigned type hold one: the edges stop the suite.
- In `hex_fits`, dropping the test for a one bit below the point, letting
  an exponent wrap, letting any value of full width be a signed type's
  least one, or counting leading zeros as bits: the edges or the hex forms
  stop the suite.
- In `numeral_size`, taking a fraction for an integer or ignoring the
  sign of an exponent: the matrix or the decimal cases stop the suite.
- Typing every numeral without an expected type as `u32`:
  `let n := 4294967296` was accepted.
- Testing only a bare numeral in `check_value`: `let n : u8 := (0)` was
  rejected.
- Unifying a clause's result annotation after its body, as the checker
  did before: `| () : u8 -> 0` was rejected.
- Synthesizing the right operand of an addition and unifying its type
  with the left one's instead of checking it against that type:
  `let n := u8 0 + 0` was rejected.

## Cyclic tree images

After the rows, the suite writes the image of a case, links one node of
it back into itself and checks it. A tree image is input like any other,
so the checker must end each with a verdict instead of trapping. In case
chosen the first arm links back to the match, so that the arm's body is
the match itself, which ends at the depth limit. In a second image of
chosen the last arm links back to the first, and arms reach no verdict
of their own, so each arm must start past the one before it and the
ring ends as an unsupported tree at the first arm met again. Before,
that ring ran out of native fuel without a verdict. In case left the
argument of the first call, `"left"` of `log "left"`, becomes its own
next argument, which ends at the type error of the first argument too
many, and the elements of the first sequence form a ring, which ends at
a limit, here `limit types` once each `log` has made its type. In case
holed the one hole of the string becomes its own next hole, which ends
at the type error at `true` in it. In case rendered the last of three
holes that all render links back to the first, which reaches no verdict
of its own: each hole must end past the parts before it, so the walk
ends as an unsupported tree when it meets the first hole again.

```text
an arm linked back to its match ends with limit depth
a ring of a match's arms ends as an unsupported tree
a ring of a call's arguments ends with a type error
a ring of a sequence's elements ends with a limit
a ring of a string's holes ends with a type error
a ring of rendered holes ends as an unsupported tree
```

Before the order check, the checker walked every hole of a literal before
it gave its verdict, so this ring ran until `limit types@0`, and a ring
of the one hole of `"count=${count ()}"` ran out of native fuel with no
verdict at all.

## Numeral images

An image also gives each number the size of its value, which a load does
not check. The suite gives the numeral pattern of two images a size of one
bit. In case pattern_image it is `1e1000000000`, whose value took as many
products to read, and in case pattern_image_small `1e-1000000000`, which
led to a digit far before the first. Both trapped without a verdict and now
end as an unsupported tree, as every pattern whose spelling cannot have the
size it claims by its exponent does. In a third image 40 numerals each claim
the same 50,000 bytes. A numeral of 64 bytes or more takes a step for each,
so the match ends with `limit steps` instead of running out of native fuel.

```text
a numeral with a false size ends as an unsupported tree
numerals that share one long span end with limit steps
```

## Dense units

A guard is evidence for every conversion in its body. The suite writes a
unit with two matches inside each other, whose guards compare `n` with 32
numerals each. Only the last comparison proves that a `u8` holds `n`, and the
body under both converts `n` 3,000 times. When each conversion read the
guards around it again, 3,000 conversions under one guard of 40 comparisons
ran out of native fuel without a verdict. The checker keeps 64 comparisons,
so with one more before the last the unit is unsupported.

```text
3000 conversions under 64 comparisons are accepted
a comparison past the first 64 is no evidence
```

Numerals of one literal share an open type until a use fixes it. When each
numeral led to the next one, a literal of 900 ran out of native fuel without
a verdict. Now all of them lead to the first, and the suite writes one of
2,001.

```text
a literal of 2001 open numerals is accepted
```

A constant that names another one, as `let other := three`, is the same
number as a divisor. The checker follows at most eight of them, since each
takes a search. The suite writes chains of 8 and of 119 constants. The first
is accepted. The second one is unsupported, where the walk once ran out of
native frames without a verdict.

```text
a divisor eight constants from its numeral is accepted
a divisor 119 constants from its numeral is unsupported
```

## Text verdicts

Then the suite checks three cases next to
[quotation and interpolation](../../../lyren/.x/spec/14-data.md#quotation-and-interpolation)
without linking anything:

```text
a truth value in a hole is unsupported
a str with holes is unsupported
an escape after a hole is a literal error
```

In case flag_hole, `"ready=${true}"` checks its hole, but how a truth
value renders is not specified for this fragment. In case borrowed_hole
the literal's one hole renders, yet a `str` borrows text that exists,
and holes make new text each time the literal runs. In case late_escape
`\q` follows a hole that renders, and the checker still rejects it at
its backslash, where it once stopped at the first hole.

Two more cases read record fields in holes:

```text
a hole reads the fields of a record in place
a handle field in a hole has no rendering
```

In case field_hole, `"${r.id}: ${r.limit} columns"` reads a `string`
and a `u8` through a `ref` loan of the record. A hole reads its places
through shared loans, fields included, so the record stays where it is.
In case owner_hole the field is a handle, which the hole reads in place
too, and a handle has no rendering in this fragment.

The last two cases end a clause body under `: u8 / log` with a sequence:

```text
a sequence ends in the type expected of it
a numeral beyond that type is a type error there
```

In case sequence_end the last element, `255`, checks against the
clause's result after `log "noted"`, so it is an octet. The checker once
synthesized the last element as a `u32` and rejected the clause for
`type` at its body. In case sequence_wide `256` is no octet, a type
error at the numeral itself, byte 130.

Two more check a call's result against the type expected of it:

```text
a call meets the type expected of it before its arguments
a payload beyond that type is a type error there
```

In case payload_end, `some 88` is the field `limit : option u8` of a
record built in a clause body. The result `option a` of `some` meets
`option u8` before 88 is checked, so 88 is an octet, where the checker
once typed it `u32` and rejected the construction. In case payload_wide
`some 256` under `: option u8` is a type error at the numeral, byte 112.
In case typed_values the written types of top-level values reach the
end of `(1; 255)` and the argument of `some 3` the same way, which the
checker once synthesized first and rejected.

The last cases bind locals in a sequence:

```text
a local is in scope from the element after its binding
a typed local checks its value first
an initializer does not see its own local
the uses of a local type its numeral
a loan past its local is rejected, and mut is unsupported
a ring of bindings ends at the limit of bindings
```

In case local_text, `let line := "hello ${name}";` and `let count : u8 := 3;`
are in scope in the holes of the last element, which the checker once reported
as an unsupported expression at the first `let`. In case local_wide `256` is no
octet, a type error at the numeral, byte 157, and in case local_itself the `x`
of `let x := x;` is an unknown name at byte 130. In case local_numeral
`let n := 3;` leaves the numeral's type to the octet that the clause returns. In
case local_loan, `same k` would return a loan of `k`, which is dropped at the
end of the sequence, an ownership error at byte 280. In case local_mut
`let z := mut 4;` asks for a mutable place, which is unsupported. Linking the
elements of local_text into a ring binds the same two locals again on each turn,
so the check ends at the limit of 512 bindings.

Before the walks of a call's arguments, a sequence's elements and a string's
holes ended at the first verdict, the checker kept walking each ring after its
first verdict until the native fuel ran out, and the suite stopped with
`judgments-check exit 1`. A ring of elements that make no types, as `(1; 2)`,
still runs out of fuel before the step limit, since each step of that walk costs
about 3 µs on darwin-01 and 400,000 steps take longer than the fuel lasts.

The scopes of temporary arenas follow, whose accepted and rejected forms
are MEM.ALLOC.025 to MEM.ALLOC.033 of the
[conformance suite](../../../lyren/.x/tests/ownership/allocation/storage.lyr):

```text
a value of unknown region out of an arena's scope is unsupported
```

In case region_call the scope gives the box that `make` returns, in case
region_callback one that a callback returns whose effects no type tells, in
case region_inner a box of the scope around it, in case region_text a text,
and in case region_provider the provider itself comes from a call. No type
says which region holds the storage. In case region_discard the box is
dropped where its arena ends, and no chapter orders the two. All six are
unsupported, never a rejection.

Nine more cases, from region_write to region_record, leave by a write or by
the result of a call, as MEM.ALLOC.034 to MEM.ALLOC.055 of the
[escapes](../../../lyren/.x/tests/ownership/allocation/escapes.lyr) do. In
these a type hides the region: that of a helper that may store the box, of
a sum or a record, of a box that a function made or of a future. In
region_store the cell keeps a provider, and region_later has a function
below its use, whose own arena must not hide the one in question.

region_made, region_computed, region_consumed and region_replaced are
correct programs that the checker cannot tell from wrong ones. In the last
two the box leaves the older cell before the arena ends, as the cell moves
or another box takes its place.

## Controls

Each of these changes made the comparator fail.

- An evaluator that reads hex digits in base ten: `hex replay FAIL run:
  did not complete`. One that takes any letter for a digit: `hex_power
  replay FAIL run: differs from the case`.
- Letting the evaluator drop what passes two words: rows.txt differs at
  `longer_word`.
- Reading `judgments_range` as accepted: `verdict: differs from the
  status`.
- Citing `some truth` for `judgments_max`: `reading: cites another row`.
- Dropping the reading of `judgments_select`, whose program stays:
  `fixture: has no reading`.
- Synthesizing a match in checking position, as the checker did before,
  so its arms start from a fresh unknown: `chosen replay FAIL verdict:
  differs from the status`.
- Leaving a top-level value's match out of the forms its written type
  checks: `chosen_value replay FAIL verdict: differs from the status`.
- Letting a truth value be added, so `true + 2` falls to an unsupported
  operand: `judgments_bad_add replay FAIL verdict: differs from the
  status`.
- Not checking the right operand against the left one's type:
  `plus_truth replay FAIL verdict: differs from the status`.
- Typing a numeral on the left as a `u32`, as a lone numeral is:
  `plus_numerals replay FAIL verdict: differs from the status`.
- An evaluator that does not reduce an octet sum modulo 256: rows.txt
  differs at `judgments_wrap accepted entries 0 body - drops - value 256`.
- Adding `"run": "unsupported"` to case zero, whose run completes: `zero
  replay FAIL run: differs from the case`. Before the evaluator added,
  case plus, then expecting an unsupported run, read
  `plus replay FAIL run: did not complete` without it.

Checking such a match without taking a level of depth stops the suite
after the rows at the first cyclic image: the checker traps,
`judgments-check exit 1`, as it did when every match was synthesized.

## Run one program

Run the [packed filters](../../../lyren/elaborate/README.md#run-the-filters-by-hand)
on one program.

```bash
t=$(dirname "$(cat .work/boot-path)")/workspace-tools
printf I | cat - lyren/.x/tests/judgments/judgments_select.lyr | "$t/lsp_parse" > image
printf C | cat - image | "$t/lsp_check" > checked
printf C | cat - checked image | "$t/lsp_settle"
printf E | cat - checked image | "$t/lsp_settle" > solved
printf L | cat - image solved | "$t/next_run" | "$t/next_observe"
```

On darwin-01 a replica of the suite's harness, whose `build` links
Mach-O objects with the system linker, ran the whole suite in about
15 s of wall time and 4.6 s of user time, including four compilations,
46 fixtures, the 432 programs of the numeral matrix, the five cyclic
images, the three text cases, the two field and two sequence cases and
the three payload cases.
