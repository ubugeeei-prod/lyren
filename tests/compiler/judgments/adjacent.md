# Adjacent cases of the judgment replay

The programs beside the scenarios of the [replay](README.md).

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
| [hex_exponent](cases/hex_exponent.lyr) | judgments_max | `0x1.8p+1` is 3, so an octet holds it. The run gives `3`. |
| [hex_power](cases/hex_power.lyr) | judgments_max | `0x1p7` is 128. The run gives `128`. |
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
| [decimal_point](cases/decimal_point.lyr) | judgments_max | `2.0` is 2, so an octet holds it. The run gives `2`. |
| [decimal_exponent](cases/decimal_exponent.lyr) | judgments_max | `1e2` is 100, so an octet holds it. The run gives `100`. |
| [decimal_exponent_fraction](cases/decimal_exponent_fraction.lyr) | judgments_max | `1.5e1` is 15, so an octet holds it. The run gives `15`. |
| [decimal_exponent_range](cases/decimal_exponent_range.lyr) | judgments_range | `3e2` is 300, which no octet holds. |
| [decimal_exponent_small](cases/decimal_exponent_small.lyr) | judgments_range | `1e-1` is one tenth, which no integer type holds. |
| [decimal_negative](cases/decimal_negative.lyr) | judgments_max | `-128.0` is the least `i8`. The run gives `-128`. |
| [decimal_negative_unsigned](cases/decimal_negative_unsigned.lyr) | judgments_range | `-1.0` is negative, which no octet holds. |
| [decimal_zero_exponent](cases/decimal_zero_exponent.lyr) | judgments_max | Zero stays zero under a huge exponent. The run gives `0`. |
| [decimal_exponent_huge](cases/decimal_exponent_huge.lyr) | judgments_range | A nonzero value with a huge exponent is out of range. |
| [negative](cases/negative.lyr) | judgments_range | No octet holds `-1`: a type error, never wrapped to 255. |
| [signed_range](cases/signed_range.lyr) | judgments_range | No `i8` holds 128, although it holds -128. |
| [negative_untyped](cases/negative_untyped.lyr) | judgments_range | Without an expected type `-1` is unsupported, where full Lyren keeps the exact integer. |
| [minus_apart](cases/minus_apart.lyr) | judgments_range | A space between the minus and the number changes nothing: `- 128` is an `i8` like `-128`. |
| [negated](cases/negated.lyr) | judgments_range | `-one` negates a value, which is an operation and no numeral: unsupported. |
| [untyped_beyond](cases/untyped_beyond.lyr) | judgments_range | Without an expected type 4294967296 is unsupported, where full Lyren keeps the exact integer: the run never starts, so nothing truncates it. |
| [untyped_half](cases/untyped_half.lyr) | judgments_range | Without an expected type 1.5 is a `rational`, which keeps the exact fraction: nothing rounds it. |
| [plus](cases/plus.lyr) | judgments_bad_add | `u8 1 + u8 2` checks as an octet, and the run gives 3. |
| [plus_truth](cases/plus_truth.lyr) | judgments_bad_add | `u8 1 + true` is a type error at `true`: a truth value cannot be added on either side. |
| [plus_widths](cases/plus_widths.lyr) | judgments_bad_add | `u8 1 + u32 2` is a type error at `u32`: both operands have one type. |
| [plus_numerals](cases/plus_numerals.lyr) | judgments_bad_add | `4294967295 + 1` keeps its carry and gives 4294967296. |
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
| [minus_numerals](cases/minus_numerals.lyr) | plus_numerals | `1 - 2` gives the exact difference −1. |
| [divided](cases/divided.lyr) | difference | `/` is not for integers, as law R127 of [chapter 16](../../../lyren/.x/spec/16-division.md#failure-and-evidence) says: an operator error at it. |
| [remainder_sign](cases/remainder_sign.lyr) | divided | So is `%`, also when only the right operand has a type. |
| [divided_numerals](cases/divided_numerals.lyr) | divided | `1 / 2` is the exact fraction, a `rational`. |
| [division_numerals](cases/division_numerals.lyr) | minus_numerals | Two numerals, as for a difference. Both are of `int`, and `div` rounds 7 / 2 to 3. |
| [division_float](cases/division_float.lyr) | division_numerals | [Chapter 16](../../../lyren/.x/spec/16-division.md#arithmetic) divides integers, so a floating dividend is unsupported. |
| [division_dynamic](cases/division_dynamic.lyr) | difference | A divisor that may be zero infers the failure effect of the check that [chapter 30](../../../lyren/.x/spec/30-execution.md#operation-preconditions) asks for. |
| [division_pure](cases/division_pure.lyr) | division_dynamic | A signature without `fail` refuses that division. |
| [division_signature](cases/division_signature.lyr) | division_dynamic | An input that takes its type from the signature may be any value too. |
| [division_piped](cases/division_piped.lyr) | division_dynamic | `y \|> div x` divides x by y, and the checker reads the input first, as it runs first. |
| [division_branch](cases/division_branch.lyr) | division_pure | An unguarded arm for 0 proves the divisor of the later arms nonzero, so the division needs no check. |
| [division_zero](cases/division_zero.lyr) | division_branch | The arm for 0 refutes that divisor. [Chapter 30](../../../lyren/.x/spec/30-execution.md#operation-preconditions) rejects such a division even under a handler: a type error at the divisor. |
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
| [division_guard](cases/division_guard.lyr) | division_dynamic | The guard proves the divisor nonzero, so the division needs no check: 3. |
| [division_otherwise](cases/division_otherwise.lyr) | division_guard | A clause runs only after the guard before it failed, so that guard speaks of its input. The checker reads each of two such clauses alone, so the divisor stays open. |
| [division_overload](cases/division_overload.lyr) | division_otherwise | An unguarded clause ends that, and the guard on a `u8` never spoke of the `u32`: 3. |
| [division_both](cases/division_both.lyr) | division_guard | So does the left operand of `∧`. |
| [division_known](cases/division_known.lyr) | division_dynamic | A name whose declaration is a zero numeral is a known zero, unlike an input. |
| [division_constant](cases/division_constant.lyr) | division_known | `other` is 3 through `three`, although an input has that name, and `word 3` is `u32 3`: the run gives 3. |
| [division_value](cases/division_value.lyr) | difference | `div` as a function value is unsupported. |
| [division_partial](cases/division_partial.lyr) | division_value | So is a division of one operand. |
| [less_chain](cases/less_chain.lyr) | less | A comparison chain compares its middle operand with both others: true. It is never read as `(1 < 2) < 3`, which has no type. |
| [unequal](cases/unequal.lyr) | less_equal | `!=` is an operator error like `==`. |
| [unsolved_kept](cases/unsolved_kept.lyr) | unsolved_late | A later call solves the type of a name that was given away, so that use copied, and the name is still there. |
| [unsolved_late](cases/unsolved_late.lyr) | unsolved_kept | The owner of the loan that the copied name may keep moved before its last use: unsupported, since the type of the clause value's result does not tell. |
| [unsolved_free](cases/unsolved_free.lyr) | unsolved_late | The first use of such a name comes after the owner moved and gives it a type without a loan, so it uses none. |
| [unsolved_lent](cases/unsolved_lent.lyr) | unsolved_twice | A borrowed name of an unsolved type is given away. That may move it or copy it, so a later use of the loan is unsupported. |
| [decided_captured](cases/decided_captured.lyr) | decided_lent | A clause value keeps the loans that a decision in it takes, so moving their owner before its call is an ownership error. |
| [decided_lent](cases/decided_lent.lyr) | decided_moves | A decision may lend a name exclusively. That ends a shared loan of it and moves nothing. |
| [marked_owner](cases/marked_owner.lyr) | marked_temporary | The error may keep a loan of a local around the scope, which outlives the failure of `?`. |
| [marked_temporary](cases/marked_temporary.lyr) | marked_owner | The error may keep a loan of a temporary that the call dropped, so `?` would raise it past the expression that ends the temporary: unsupported, since the checker does not follow such an owner into a failure. |
| [parts_hidden](cases/parts_hidden.lyr) | given_function | The payload of a declared sum does not tell which of its parts holds which loan, so moving either owner before the last use of one part is unsupported. |
| [given_function](cases/given_function.lyr) | parts_hidden | A function that a call gives may retain any loan that the called one retained: unsupported, since the type of a function does not tell. |
| [decided](cases/decided.lyr) | less_equal | `decide_bool (u8 2 = 2)` is a truth value and runs to `true`. |
| [decided_wide](cases/decided_wide.lyr) | decided | An equality at `u128` runs to `true`. |
| [decided_mark](cases/decided_mark.lyr) | decided | -1 and 18446744073709551615 at `i128` share their low 64 bits: the run gives `false`. |
| [decided_numerals](cases/decided_numerals.lyr) | decided | `3 = 3` is true at every type that its operands may have. They take the default. |
| [decided_moves](cases/decided_moves.lyr) | decided | Moving `h` into `close` is an ownership error. A proposition may borrow an owner but cannot consume it. |
| [decided_effect](cases/decided_effect.lyr) | decided | An operand that logs is unsupported outside a guard. In a guard it is an effect error, see PRF.REL.030. |
| [decided_cell](cases/decided_cell.lyr) | decided | So is one that writes a cell from outside, since the decision is a computation of its own. |
| [decided_order](cases/decided_order.lyr) | decided | An order of two integers is a decidable proposition too, and runs to `true`. |
| [decided_order_text](cases/decided_order_text.lyr) | decided_order | An order of texts compares their bytes: the run gives `false`. |
| [decided_order_float](cases/decided_order_float.lyr) | decided_order | An order of two floats is unsupported: no chapter reads it as a proposition. |
| [decided_text](cases/decided_text.lyr) | decided | An equality of texts compares their bytes: the run gives `false`. |
| [decided_witness](cases/decided_witness.lyr) | decided | `decide`, whose value holds a witness, is unsupported behind a `let`. Only the match right at it reads one. |
| [path_value](cases/path_value.lyr) | decided | An equality bound as a value is a type: unsupported. |
| [path_mixed](cases/path_mixed.lyr) | path_value | After a truth value an equality on the right of `∧` is a type error. |
| [path_matched](cases/path_matched.lyr) | decided | A match of an equality with `true` and `false` takes it for a truth value: a type error. |
| [path_result](cases/path_result.lyr) | path_matched | So is an equality as the result of a function to `bool`. |
| [decided_joined](cases/decided_joined.lyr) | decided | `decide_bool` of a disjunction and a negation of equalities runs to `true`. |
| [decided_mixed](cases/decided_mixed.lyr) | decided_joined | An order of integers beside an equality is a proposition, too: `true`. |
| [float_order_beside](cases/float_order_beside.lyr) | decided_mixed | An order of floating numbers beside one is unsupported: no chapter calls it a proposition. |
| [decided_truths](cases/decided_truths.lyr) | decided | A conjunction of truth values is unsupported, since orders are truth values and chapter 10 states propositions with them. |
| [unsolved_guard](cases/unsolved_guard.lyr) | unsolved_twice | A guard copies a payload of `none`, whose type nothing solved yet. It has to copy then, and a number does. |
| [unsolved_twice](cases/unsolved_twice.lyr) | decided | The first use solves the type of the payload, which copies, so the second one is fine. |
| [applied_parameter](cases/applied_parameter.lyr) | argument | A value of a type parameter is no function, so `x 1` is a type error at the argument. Before: the checker ended without a verdict. |
| [less_truths](cases/less_truths.lyr) | less | No chapter orders truth values, so `false < true` is unsupported. |
| [both_unknown](cases/both_unknown.lyr) | both | `fail "stop"` on the left leaves the reading of `∧` open: unsupported. |
| [shift_dynamic](cases/shift_dynamic.lyr) | difference | A count that nothing bounds needs the check of [chapter 30](../../../lyren/.x/spec/30-execution.md#operation-preconditions), and the pure signature does not name its failure: an effect error at the count. |
| [shift_near](cases/shift_near.lyr) | shift_dynamic | Below `n ≤ 32` the count can be 32, so it needs the check. |
| [shift_never](cases/shift_never.lyr) | shift_near | The guard lets no count below the width through: a type error at the count. |
| [proof_many](cases/proof_many.lyr) | shift_near | 480 indices that nothing proves take more steps than the prover has. The later ones keep their checks at run time, and the program still has a verdict. |
| [shift_signed](cases/shift_signed.lyr) | difference | The checker accepts `i8 (-8) >> 1`. The fixture defines `half` but has no `main` to run. |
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
| [operator_untyped](cases/operator_untyped.lyr) | minus_numerals | `(_ + _)` without a signature or an operand leaves its numeric type open for a call with bare numerals. |
| [operator_equality](cases/operator_equality.lyr) | less_equal | `(_ = _) m 3` in a guard: equality keeps its own judgment, so it is no condition there. |
| [operator_bits](cases/operator_bits.lyr) | bits_truth | `(_ & _) true` is unsupported like `true & false`. |
| [operator_divided](cases/operator_divided.lyr) | divided | `(_ / _) n` of an octet is an operator error like `n / 2`. |
| [operator_connective](cases/operator_connective.lyr) | both | `(_ ∧ _)` keeps its second input delayed, by [chapter 02](../../../lyren/.x/spec/02-language.md#operators-as-functions), which `bool -> bool -> bool` does not say: unsupported. |
| [operator_braces](cases/operator_braces.lyr) | plus_numeral | Only parentheses name an operator, so `{_ + _}` is a group in braces and unsupported. |
| [operator_effects](cases/operator_effects.lyr) | operator_untyped | The call `(_ / _) u8 log` divides and is no type with effects, as `u8 / log` is. |
| [convert_dynamic](cases/convert_dynamic.lyr) | difference | A narrowing that nothing proves needs the check of [chapter 30](../../../lyren/.x/spec/30-execution.md#operation-preconditions), and the pure signature does not name its failure: an effect error at the number. |
| [convert_sign](cases/convert_sign.lyr) | convert_dynamic | A wider unsigned type holds no negative number, so the conversion is undecided. |
| [convert_modulus](cases/convert_modulus.lyr) | convert_dynamic | `mod x 256` leaves a number of a `u8`, and `mod x 257` may leave 256. |
| [convert_remainder](cases/convert_remainder.lyr) | convert_modulus | `rem` has the sign of `x`, so a numeral that it divides by does not keep the result at 0 or more, as `mod` does. |
| [convert_own_mod](cases/convert_own_mod.lyr) | convert_modulus | A `mod` of the unit proves nothing. |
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
| [convert_scope](cases/convert_scope.lyr) | convert_mark | So does a scope, of its body: 3. |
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
| [shared_declared](cases/shared_declared.lyr) | shared_sum | The uses of the declaration `let three := 3` give it their width, as those of a local would: its one use is an octet and the run returns 3. |
| [shared_left](cases/shared_left.lyr) | shared_sum | The earlier octet use of `x` cannot make `x + y` wrap when another use of `y` asked for a `u16`. |
| [shared_right](cases/shared_right.lyr) | shared_left | Reversing the operands cannot select the wider sum either. |
| [shared_bare](cases/shared_bare.lyr) | shared_sum | After two widths for `n`, the sum `n + 1` has no independent width. |
| [shared_early](cases/shared_early.lyr) | shared_bare | The same limit applies when the sum comes before the second width. |
| [later_effects](cases/later_effects.lyr) | judgments_sort | A first branch that is pure and a later one that logs join to a function that may log: the run logs `noisy` once and returns 3. |
| [later_joined](cases/later_joined.lyr) | judgments_sort | A first branch that logs fixes a function that may log, and a pure one fits there: the run logs `noisy` once and returns 3. |
| [scaled_words](cases/scaled_words.lyr) | judgments_max | Decimal scaling keeps the low bit of 2^53 + 1. The binary powers are 2^32 and the magnitude of the least i64. A fraction beside them keeps its format. |
| [pattern_first](cases/pattern_first.lyr) | judgments_guard | `0` matches the arm of 0 and the run returns 7, as the generated code does. |
| [pattern_rest](cases/pattern_rest.lyr) | judgments_guard | 5 matches no numeral, so the final `_` runs: 9. |
| [pattern_hex](cases/pattern_hex.lyr) | judgments_guard | `0xff` names 255, however the subject spells it: 1. |
| [pattern_signed](cases/pattern_signed.lyr) | judgments_guard | The minus belongs to the numeral, so `5` and `(-5)` are two patterns: 2. |
| [pattern_wide](cases/pattern_wide.lyr) | judgments_guard | 4294967296 and 0 agree in their low 32 bits and still differ at `u64`: 2. |
| [pattern_payload](cases/pattern_payload.lyr) | judgments_guard | A numeral under `some` matches the payload: 2. |
| [pattern_guard](cases/pattern_guard.lyr) | judgments_guard | The guard of the first `0` fails, so the second `0` runs: 2. |
| [pattern_all](cases/pattern_all.lyr) | judgments_guard | 0 and 1 are every value of a `u1`, so the match is exhaustive without a name: 3. |
| [pattern_i128](cases/pattern_i128.lyr) | judgments_guard | -1 and 18446744073709551615 share their low 64 bits and still differ: 2. |
| [pattern_exponent](cases/pattern_exponent.lyr) | judgments_guard | `1e2` is 100, a pattern of a `u8`. The run gives `1`. |
| [pattern_range](cases/pattern_range.lyr) | judgments_guard | No octet is 256: a type error at the pattern, never truncated to 0. |
| [pattern_negative](cases/pattern_negative.lyr) | judgments_guard | No `u32` is `-1`: a type error at the pattern. |
| [pattern_truth](cases/pattern_truth.lyr) | judgments_guard | A truth value is no number: a type error at `0`. |
| [pattern_uncovered](cases/pattern_uncovered.lyr) | judgments_guard | 0 and 1 leave out every other `u32`: a coverage error at the match. |
| [pattern_guarded](cases/pattern_guarded.lyr) | judgments_guard | A guarded `some 0` covers nothing, so `some 1` and `none` leave 0 out. |
| [pattern_payload_rest](cases/pattern_payload_rest.lyr) | judgments_guard | `some 3` leaves out every other payload. |
| [pattern_repeated](cases/pattern_repeated.lyr) | judgments_guard | 16 and `1.6e1` are one integer value. Reject the second arm. |
| [pattern_after](cases/pattern_after.lyr) | judgments_guard | The name takes every number. Reject the arm for 0. |
| [pattern_loan](cases/pattern_loan.lyr) | judgments_guard | A numeral looks through a `ref` loan at the number: 0 selects the first arm. |
| [pattern_floating](cases/pattern_floating.lyr) | judgments_guard | [Floating numerals](../../../lyren/.x/spec/53-coverage.md#floating-numerals) take either zero, so 0 selects the first arm. |
| [pattern_fin](cases/pattern_fin.lyr) | judgments_guard | Zero selects the first arm under the [finite literal rule](../../../lyren/.x/spec/53-coverage.md#structural-cases). |
| [left](cases/left.lyr) | judgments_select | On `true` the run logs only `left`, so the selection follows the flag. |
| [untaken](cases/untaken.lyr) | judgments_select | On `false` a left branch that would raise a failure never runs: the run returns 2. |
| [taken](cases/taken.lyr) | judgments_select | On `true` the same branch runs and the run ends with `failed "left"` at `fail`. |
| [sum_unreached](cases/sum_unreached.lyr) | judgments_sort | Reject the second `red` even with `green` in between. |
| [sum_loan](cases/sum_loan.lyr) | judgments_sort | A constructor looks through a loan, so the owner is there for the second call: the run gives 8. |
| [result_loan](cases/result_loan.lyr) | judgments_sort | The mark `r?` on a loan of a result is unsupported, as the match that it stands for. |
| [sum_pair_name](cases/sum_pair_name.lyr) | judgments_select | One name binds a whole pair payload, and a second match takes the pair apart. |
| [sum_name_twice](cases/sum_name_twice.lyr) | judgments_sort | One name bound twice in a pattern is unsupported. |
| [result_unreached](cases/result_unreached.lyr) | judgments_sort | The payload of `err _` is `never`. Accept it on either side of `ok v`. Only `ok` can run. |
| [failure_written](cases/failure_written.lyr) | judgments_select | A body fails with a `u8` under a row of `fail string`: an effect error at the body, not at the start of the file. |
| [failure_arms](cases/failure_arms.lyr) | judgments_select | Two arms give futures that fail with a `string` and with a `u8`: their failure sets join, and `attempt` catches the joined failure. |
| [sum_effects](cases/sum_effects.lyr) | judgments_sort | A sum of pure functions where one of logging functions belongs is unsupported at the argument, not at the start of the file: no chapter says how a sum varies with its parameter. |
| [effect_renamed](cases/effect_renamed.lyr) | judgments_select | An import calls the function `read` `scan`. The text of an effect decides, so `/ fs.scan` is not `fs.read`: unsupported. |
| [sum_copy](cases/sum_copy.lyr) | judgments_sort | A sum that owns nothing copies, so a second use finds it in place: the run gives 2. |
| [sum_failed](cases/sum_failed.lyr) | judgments_select | The second part of a pair fails, so the run drops the first and ends with the failure. |
| [sum_numeral_twice](cases/sum_numeral_twice.lyr) | judgments_sort | Reject `leaf 0x10` after `leaf 16`. The payloads name the same value. |
| [sum_unfinished](cases/sum_unfinished.lyr) | judgments_sort | A payload names a function that builds the same sum before it has all its constructors: unsupported. |
| [sum_answers](cases/sum_answers.lyr) | sum_unfinished | Functions in two sums give an option of the other sum. A place for a function needs no layout of what it gives: accepted. |
| [sum_answers_apart](cases/sum_answers_apart.lyr) | sum_answers | One of the functions gives the sum itself: accepted. |
| [sum_answers_applied](cases/sum_answers_applied.lyr) | sum_answers | That sum has a type argument, so the answer makes an instance: accepted. |
| [sum_input](cases/sum_input.lyr) | sum_unfinished | A function in a payload takes the sum itself. The group filter rejects the type, and this checker alone leaves its construction unsupported. |
| [sum_input_curried](cases/sum_input_curried.lyr) | sum_input | So does a second input. |
| [sum_input_wrapped](cases/sum_input_wrapped.lyr) | sum_input | So does an option of the sum as the input. |
| [sum_input_mutual](cases/sum_input_mutual.lyr) | sum_input | So does an input that is reached through an answer of another sum. |
| [sum_input_apart](cases/sum_input_apart.lyr) | sum_input_mutual | The same pair whose function takes a number: accepted. |
| [sum_input_boxed](cases/sum_input_boxed.lyr) | sum_input | A box around the function does not hide its input, also beside a function that only gives the sum: unsupported. |
| [sum_input_vec](cases/sum_input_vec.lyr) | sum_input_boxed | Neither does a vec around a function whose second input is the sum. |
| [sum_answer_boxed](cases/sum_answer_boxed.lyr) | sum_input_boxed | The function in the box gives the sum: accepted. |
| [sum_input_record](cases/sum_input_record.lyr) | sum_input | Neither does a record that the unit declares: unsupported. |
| [sum_input_argument](cases/sum_input_argument.lyr) | sum_input | The sum is the argument of another one that takes its parameter: unsupported. |
| [sum_answer_argument](cases/sum_answer_argument.lyr) | sum_input_argument | The other sum only gives that parameter and takes a number: accepted. |
| [sum_answer_pairs](cases/sum_answer_pairs.lyr) | sum_answer_argument | The other sum has two parameters, takes neither and holds itself: accepted. |
| [sum_input_itself](cases/sum_input_itself.lyr) | sum_input_argument | The sum is an argument of itself, and a later payload takes the parameter: unsupported. |
| [sum_record_cycle](cases/sum_record_cycle.lyr) | sum_input_record | A field of the record holds the sum in line, so the sum is a handle: a storage error at the constructor in a pure function. |
| [sum_then_move](cases/sum_then_move.lyr) | judgments_sort | An ownership error ends the check before the next sum has its type. A match before it covers its own sum, whose constructors the tree tells. |
| [sum_then_scope](cases/sum_then_scope.lyr) | judgments_sort | So does an unknown name, which is the scope error of the unit. The match before it was a coverage error. |
| [sum_then_payload](cases/sum_then_payload.lyr) | judgments_sort | So does a payload that is not read here, while the constructor before it has a payload and no type yet. |
| [nested_cell_field](cases/nested_cell_field.lyr) | judgments_sort | The second field hides a cell inside an option. The first field merely names a type parameter. |
| [drop_alone](cases/drop_alone.lyr) | judgments_max | `drop` as an argument: its type would ask what a letter may drop, so it is unsupported. |
| [drop_typed](cases/drop_typed.lyr) | drop_alone | No chapter gives `drop` a type argument in braces, so it is unsupported. |
| [linear_alone](cases/linear_alone.lyr) | drop_alone | `linear` as an argument: its type would let a letter stand for a value with a duty, so it is unsupported. |
| [linear_part](cases/linear_part.lyr) | linear_alone | A pair with a linear part carries its duty, so leaving it unused at the end of the scope is an ownership error. |
| [linear_captured](cases/linear_captured.lyr) | linear_alone | A clause value that captures a linear value may run once, more often or never: unsupported. |
| [linear_awaited](cases/linear_awaited.lyr) | linear_alone | An await while a linear value waits. A cancellation there may not consume it, so it is unsupported. |
| [linear_lent](cases/linear_lent.lyr) | linear_alone | No chapter says whether `ref t` takes a loan of a `linear t`, so it is unsupported and no type error. |
| [product_position](cases/product_position.lyr) | sum_pair_name | `p.0` is a component of a pair in full Lyren: unsupported, never a type error. A pattern takes the pair apart. |
| [packed_position](cases/packed_position.lyr) | product_position | A loan of `t.q.1` still needs positional selection. |
| [packed_product](cases/packed_product.lyr) | packed_position | Lending the whole product `t.q` needs an alignment the checker does not know. |
| [layout_budget](cases/layout_budget.lyr) | judgments_max | The offset of a field after 8^4 bytes takes more steps than a layout query has: unsupported, and never the number of a walk that was cut short. |
| [layout_queries](cases/layout_queries.lyr) | layout_budget | 128 queries of a nested record take more steps than those of a unit have together: `limit steps`, where the checker used to run out of native fuel and print nothing. |
| [layout_forms](cases/layout_forms.lyr) | layout_queries | Three alignments of a record of 4^6 C records take more steps than a unit has: `limit steps`, where the checker used to run out of native fuel and print nothing. |
| [layout_extent](cases/layout_extent.lyr) | layout_budget | Four fields of 2^30 bytes each: unsupported, and never a size that wrapped to 0. |
| [layout_payload](cases/layout_payload.lyr) | layout_budget | The third alternative of a sum has a pair, whose parts no chapter orders: unsupported, and never the size of the alternatives before it. |
| [layout_names](cases/layout_names.lyr) | layout_payload | A sum of 257 names, one more than a byte tells apart: unsupported, since the alignment of a wider tag is open. |
| [layout_owner](cases/layout_owner.lyr) | layout_payload | A sum that holds a box, whose size no chapter gives: unsupported. |
| [layout_cycle](cases/layout_cycle.lyr) | layout_payload | A sum that holds itself in line: unsupported, and the walk ends. |
| [layout_applied](cases/layout_applied.lyr) | layout_payload | A sum with a type parameter at `u32`: unsupported, and never the size of its declaration. |
| [layout_room](cases/layout_room.lyr) | layout_extent | A `u8` beside a payload with the alignment 2^31 makes a sum of 2^32 bytes: unsupported, and never a size that wrapped to 0. |
| [layout_half](cases/layout_half.lyr) | layout_extent | The same at 2^30 makes 2^31 bytes, twice the largest size that the walk gives: unsupported. |
| [arms_deep](cases/arms_deep.lyr) | judgments_sort | Eight arms split a tree of three levels, and an arm meets a case 7,371 times: accepted, with the program of [pattern_steps](../placement/values/pattern_steps.lyr). |
| [arms_budget](cases/arms_budget.lyr) | arms_deep | Seven arms split a deeper tree, and an arm would meet a case more often than the steps pay for: `limit steps`, where the checker used to run out of native fuel and print nothing. |
| [many_types](cases/many_types.lyr) | arms_deep | 120 calls of a generic function make more than 4,096 types: accepted, where they used to end with `limit types`. |
| [many_fields](cases/many_fields.lyr) | many_types | 64 uses of the fields of a record with parameters make 501 types: accepted, where each used to make those of all eight fields anew and the case ended with `limit types`. |
| [parameter_piped](cases/parameter_piped.lyr) | applied_parameter | `x \|> x` for an `x : a` is unsupported, as every stage whose type is no function known before the input. |
| [callback_told](cases/callback_told.lyr) | parameter_piped | `stepped (\| sum n -> sum + n) (log "start"; u8 1) (log "last"; u8 41)` checks its last argument first, which tells the type of `n`, and still runs it last: the run logs `start`, then `last`. |
| [callback_untold](cases/callback_untold.lyr) | callback_told | No argument tells what the `n` of `\| n -> 1` is: unsupported at `n`. |
| [clause_headless](cases/clause_headless.lyr) | callback_untold | Clauses at `u32` and at `u8` are an overload set, so `_` in a third one has the type of neither: unsupported at `_`. |
| [self_local](cases/self_local.lyr) | clause_headless | The local `use` states a polymorphic type for `x`, which the checker does not read, so `x x` is no proven error: unsupported at `x`. |
| [self_input](cases/self_input.lyr) | self_local | The input `use` states such a type for `x` too: unsupported at `x`. |
| [self_partial](cases/self_partial.lyr) | self_input | The function that `(use 1)` gives takes `x` whole: unsupported at `x`. |
| [callback_product](cases/callback_product.lyr) | callback_told | The pair before `n` in `apart (\| (x, y) n -> x + y + n) (1, 2) (u8 39)` names no letter, so the search goes on to `n`: the run gives 42. |
| [unknown_callee](cases/unknown_callee.lyr) | applied_parameter | `g 3` for a `g` out of `none` is unsupported and no type error, since its type is still unknown. |
| [record_constructors](cases/record_constructors.lyr) | judgments_sort | Two arms that give the constructors of two records differ in type, however alike their fields are. |
| [record_rest](cases/record_rest.lyr) | judgments_guard | The rest pattern `..id` leaves the field `id` out even though it uses the same name. |
| [record_constructor](cases/record_constructor.lyr) | judgments_guard | The constructor pattern `mk x` does not label a field `mk`. |
| [record_reversed](cases/record_reversed.lyr) | judgments_guard | Assigning `id` after `level` reverses their declaration order. |
| [effect_clause](cases/effect_clause.lyr) | applied_parameter | A constructor clause with `{e : effect}` alone is unsupported, since a set splits at an explicit input. |
| [region_mark](cases/region_mark.lyr) | result_loan | The mark `x?` on a loan that names its region `r` is unsupported, as on any loan. |
| [open_owner](cases/open_owner.lyr) | exclusive_open | A type of its own that holds a list does not open by value. |
| [exclusive_open](cases/exclusive_open.lyr) | sum_loan | The constructor of a type of its own looks through a `mut` loan too: the run reads 5 and, after a write, 7. |
| [array_slice](cases/array_slice.lyr) | argument | An array at a `ref (slice u8)` input lends its elements, by chapter 10: the run reads the first one. |
| [array_slice_loan](cases/array_slice_loan.lyr) | array_slice | So does an exclusive loan of an array at a `mut (slice u8)` input: the write is in the array, (4, 7). |
| [array_slice_set](cases/array_slice_set.lyr) | array_slice | A loan selects the candidate that takes a loan first, and no candidate gets the view yet: unsupported at the argument. |
| [array_word](cases/array_word.lyr) | array_slice | Nothing proves that a `u32` index lies below the length, and the pure result does not name the failure of a check: an effect error at the index. |
| [template_index](cases/template_index.lyr) | array_word | A computed piece index leaves a fixed-text length claim outside the checker’s fragment. |
| [array_sum](cases/array_sum.lyr) | array_word | The sum `1 + 1` is exactly 2. The read returns the third octet, 30. |
| [array_fin](cases/array_fin.lyr) | array_word | A `fin 5` may be 4, which is no index of four elements: an effect error too. |
| [array_write](cases/array_write.lyr) | array_slice_loan | An exclusive loan of an element is accepted, and the write through it is in the array: 3. |
| [array_owner](cases/array_owner.lyr) | sum_copy | An array of handles owns them, so it moves and drops each of them once: the run gives 2. |
| [array_twice](cases/array_twice.lyr) | sum_copy | An array copies if its elements do, so a write to one copy does not show in the next use: the run gives 10. |
| [array_packed](cases/array_packed.lyr) | array_word | A packed array of u32 may start at any byte. Reject a loan of an element even when the index reads another field of the record. |
| [array_in_c](cases/array_in_c.lyr) | layout_forms | Whether a record under `layout c` may hold an array is open: unsupported at the type. |
| [index_lent](cases/index_lent.lyr) | array_word | As in `convert_lent`, a call that takes `n` as `mut` may change it after the guard, so `xs[n]` needs a check. |
| [index_lent_before](cases/index_lent_before.lyr) | index_lent | So is `xs[n]` after a guard that follows the loan: a pointer that `set` kept may still write. |
| [index_rerun](cases/index_rerun.lyr) | index_lent | A clause value may run again, and its first run lends `n` after `xs[n]`. What the guard around it proves has to hold for every run, so that loan is unsupported. |
| [index_captured](cases/index_captured.lyr) | index_rerun | Without the loan the guard holds for both runs: 3 + 3. |
| [index_past](cases/index_past.lyr) | array_word | `n < 4` lets 3 through, which is no index of three elements. A type needs two bits for 2 and for 3, so the proof compares values. |
| [index_mask_past](cases/index_mask_past.lyr) | index_past | So does the mask of `n & 3`. |
| [index_negative](cases/index_negative.lyr) | index_past | An `i32` below 4 may be below zero. |
| [index_next](cases/index_next.lyr) | index_past | Below `n < 4` the index `n + 1` can be 4, so the [prover](../../../lyren/prove/README.md) leaves it open: an effect error at the index. |
| [index_wrapped](cases/index_wrapped.lyr) | index_next | A sum of two `u32` can wrap, so `n + k < 4` says nothing about `n`. |
| [index_renamed](cases/index_renamed.lyr) | index_next | A guard on one `n` says nothing about another local of that name. |
| [index_beyond](cases/index_beyond.lyr) | index_next | The arm runs only for an index from 4 on, which the prover refutes: a type error at the index. |
| [index_in_doubt](cases/index_in_doubt.lyr) | index_beyond | The product in the guard can wrap, so no values show that the arm ever runs. It needs a check and is no type error. |
| [division_near](cases/division_near.lyr) | division_guard | Below `y < 9` the divisor can be 0, so it needs a check. |
| [convert_past](cases/convert_past.lyr) | convert_dynamic | Below `x < 250` the sum `x + 7` can be 256, which no `u8` holds. |
| [convert_never](cases/convert_never.lyr) | convert_past | The guard lets only numbers through that no `u8` holds: a type error at the number. |
| [octet_hole](cases/octet_hole.lyr) | array_twice | No chapter says what a hole in a `bytes` literal holds: unsupported at the hole. |
| [octet_plain](cases/octet_plain.lyr) | octet_hole | Nothing compares `i` with the length, and the pure result does not name the failure of a check: an effect error at the index. |
| [octet_first](cases/octet_first.lyr) | octet_plain | Even the first octet needs a guard, since `bytes` may be empty. |
| [octet_end](cases/octet_end.lyr) | octet_plain | `i ≤ slice.len b` lets the length itself through. |
| [octet_wrapped](cases/octet_wrapped.lyr) | octet_end | `i + 1` wraps to 0 for the largest `i`, so the guard says nothing about `i`. |
| [octet_other](cases/octet_other.lyr) | octet_end | The length of `c` proves nothing about `b`. |
| [octet_backwards](cases/octet_backwards.lyr) | octet_end | Both bounds lie in the slice, but `i` may be above `j`, and the pure result names no failure: an effect error at `i`. |
| [octet_later](cases/octet_later.lyr) | octet_other | What a future compares holds inside it alone. |
| [octet_written](cases/octet_written.lyr) | octet_end | `i < slice.len b` holds for an exclusive slice, too, as long as nothing writes to the loan. |
| [octet_lent](cases/octet_lent.lyr) | octet_written | Another function had the loan since the guard and may have replaced the slice, so its length proves nothing: an effect error at the index. |
| [vec_below](cases/vec_below.lyr) | taken | An index of -2 ** 64 ends the read with `bounds`. Before: its lowest 64 bits, which are zero, read the first element. |
| [repeated_nonassoc](cases/repeated_nonassoc.lyr) | judgments_bad_add | `1 ⊗ 2 ⊗ 3` for a group marked `nonassoc`: an operator error at the second sign, also with a scope in front of the group. |
| [scoped_associativity](cases/scoped_associativity.lyr) | repeated_nonassoc | `let {self} nonassoc := left` gives the word another meaning, so the sign may repeat: accepted, and the run gives 1. |
| [bound_associativity](cases/bound_associativity.lyr) | scoped_associativity | A top-level pattern does the same, but the reader of operators does not follow patterns: unsupported, and no error of the operators. |
| [scoped_group](cases/scoped_group.lyr) | scoped_associativity | `let {self} sum := top` names another group, so no group is above itself: accepted, and the run gives 1. |
| [made_precedence](cases/made_precedence.lyr) | scoped_group | `precedence` is a constructor here, so its value is no group and there is no cycle: unsupported as well. |
| [listed_group](cases/listed_group.lyr) | made_precedence | An inner list of an import binds the name of the group, so the unit declares no operator: unsupported as well. |
| [imported_associativity](cases/imported_associativity.lyr) | scoped_associativity | The import may supply a descriptor from another module. The header spells its name with a combining mark. |
| [wrapped_associativity](cases/wrapped_associativity.lyr) | scoped_associativity | Parentheses put the descriptor outside the plain alias grammar, even when the header spells its name another way. |
| [grouped_direction](cases/grouped_direction.lyr) | wrapped_associativity | `let {self} left := (right)` may still name a descriptor, so the header does not reject `left`. |
| [called_direction](cases/called_direction.lyr) | grouped_direction | So may the result of a call. |
| [generic_constructor](cases/generic_constructor.lyr) | scoped_associativity | `home` names a constructor of a sum with a parameter. The pass keeps the alias, whose type is not checked yet. |
| [captured_told](cases/captured_told.lyr) | sum_failed | An attempt around two options gives `(option bool \| option u16)`. The 2 shows which one it is, so the run gives `err (inr (some 2))`. |
| [captured_alike](cases/captured_alike.lyr) | captured_told | `none` shows neither. The run is unsupported and does not take the first one. |
| [target_name](cases/target_name.lyr) | kind_delayed | `env.target.name` has no value outside the [arms for targets](../../../lyren/elaborate/bindings.md#arms-for-targets): unsupported. |
| [array_declared_arg](cases/array_declared_arg.lyr) | array_slice | A declared call nested inside an input call in an array length (`f (id 2)`) stays `unsupported type`. |
| [array_declared_sibling](cases/array_declared_sibling.lyr) | array_declared_arg | A declared call beside an input call in an array length (`f 2 + id 2`) stays `unsupported type`. |

The cases of `nat` and `int` have [a page of their own](integers.md), and so do
those of [atomic cells](atomics.md) and of
[parameters of a higher kind and polymorphic inputs](kinds.md).

The programs over fixed-width vectors have [a page of their own](lanes.md), and so do
those over [refinements](refined.md).
