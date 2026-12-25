# Verifiers with a solver

What made a verifier accept a false claim, by mechanism, and what each means for the
[prover](../../../lyren/prove/README.md) and the refinements. Read on 25 December 2026:

- `FStarLang/FStar`, the 48 issues with the label `kind/unsoundness`: the beginning of
  each text and the first comment.
- `dafny-lang/dafny`, the 308 issues that four searches (soundness, unsound, "prove
  false", "assert false") and the label for wrongly verified programs give: all titles,
  and the beginning of 65 texts.
- `verus-lang/verus`, the 148 issues with the label `soundness`: all titles, and the
  beginning of 26 texts.
- `creusot-rs/creusot`, the 45 with `soundness`, and `ucsd-progsys/liquidhaskell`, the
  23 with `unsoundness`: all titles, and the beginning of 11 and 7 texts.
- Viper and Prusti: the titles of the issues with the labels `unsoundness` and
  `critical` in `silicon`, `carbon`, `silver` and `prusti-dev`, and the beginning of 13
  texts.
- `model-checking/kani`, the 149 with `[F] Soundness`: titles only. Most of them are
  about the memory model of Rust.

- Why3 (`gitlab.inria.fr/why3/why3`), the 71 issues that five searches (unsound,
  soundness, inconsistent, "proves false", incorrect) give, and Frama-C
  (`git.frama-c.com/pub/frama-c`), the 156 that four of them give: all titles, and the
  beginning of 21 and 24 texts. For about ten of the older ones of Frama-C that is only
  a header.

Not read: the code of any of these tools, their tests, and most discussions.

The names are files of [numbers](../numbers), [types](../types) and
[effects](../effects). A name with `_twin` or another ending stands for its neighbors,
too. A name before `#` is the repository of the number behind it.

## What is known at a place

| Mechanism | There | Here |
| --- | --- | --- |
| The description of an operation or a function is used where its precondition does not hold | silicon#376, silicon#1039, creusot#1204, dafny#6784 | Was a hole. A conversion that only the right operand of a guard proved described its operation behind the guard, too. Refused since `operands_fit` in `goals.lyr`: `fits_in_operand_*`, `fits_in_guard_indexes`, `fits_in_named_guard` |
| A fact from a body that stops early, or never runs, stays | dafny#408, dafny#6060 | Was a hole. Such a body is a block of facts: `lost_in_*`, `length_popped_in_attempt` |
| Two things about which nothing is known count as one | verus#1743, verus#3010, verus#3136 | Was a hole. Unknown parts of a pair were one number: `pattern_of_*` |
| Only one side of an or is kept, or a part of an and is left out | silicon#47, kani#5004, frama-c#2793 | `refinement_middle_part`, `guard_middle_part`. Both sides of an or are cases: `cases_*`, `index_after_or`, `refinement_first_half`, `refinement_second_half` |
| A variable that a loop or a loan changes keeps its old facts | verus#231, verus#340, dafny#6430 | A place that was lent alone gives another value at each use: `guard_before_*`, `index_changed_by_loan`, `place_written_*`. There are no loops yet. A loop has to forget every place that its body may write, also through a loan |
| A specification proves itself by a call to its own function, or a lemma by itself | dafny#6343, dafny#6783, silver#525, creusot#1204, frama-c#2694 | A claim is paid at each call, also by a recursive one: `claim_paid_by_recursion`. A claim names no function |

## Numbers

| Mechanism | There | Here |
| --- | --- | --- |
| Division, remainder or a shift of a negative number rounds another way in the solver | prusti#1505, frama-c#2792, frama-c#2835 | The prover knows a quotient only for a natural dividend: `quotient_rounds_down`, `remainder_of_negative`. A shift of a signed number is `unsupported` as an index |
| A remainder by one, or a quotient by zero, is simplified to a wrong value | why3#442, why3#544 | `remainder_by_one`, `divide_unchecked` |
| The least signed number has no opposite, and its quotient by -1 wraps | verus#2603, verus#3166, creusot#2368, why3#956 | Refused: `least_quotient_is_negative`, `least_by_minus_one`, `negated_minimum` |
| A shift by the width or more, or by a negative count | verus#427, creusot#2408, FStar#5038 | Needs a proof, else it fails: `shift_by_the_width`, `shift_of_narrow_by_wide_count`, `shift_by_negative_count` |
| Machine numbers are whole ones in the solver | verus#45, FStar#1803 | A result is the exact one only with a proof: `index_guard_wraps`, `claim_sum_wraps`, `refinement_wraps` |
| Numbers with a point have an order and equality like others | verus#3180, verus#3194, why3#905, why3#965, frama-c#2844 | The prover reads integers alone: `nan_misses_both_orders`, `nan_is_not_itself`, `float_absorbs_one`, `order_misses_nan` |

## Types with a condition

| Mechanism | There | Here |
| --- | --- | --- |
| A type without a value is taken to have one | dafny#851, dafny#1182, dafny#5521, dafny#6532, FStar#4930 | A default value is checked against its type: `default_of_empty_type`, `default_breaks_refinement`. |
| A default value or a zero is not checked against the condition | dafny#6788, dafny#6836 | The same files |
| A pattern gives a part a narrower type without a proof | dafny#495 | Unsupported: `pattern_narrows_name`, `pattern_narrows_payload`. A `let` asks for the proof: `let_narrows_name` |
| An update or a conversion of a container drops the condition | dafny#1479, dafny#1676, dafny#921 | Refused: `refined_*`, `refinement_array_lent`, `refinement_option_given` |

## Ends and names

| Mechanism | There | Here |
| --- | --- | --- |
| A function calls itself through a value that holds it | liquidhaskell#159, dafny#1379, dafny#2178, verus#3179 | Refused by the positivity of sums and records: `ends_by_sum`, `ends_by_record`, `ends_by_new_type`, `ends_by_option`, `ends_by_loan`, `ends_by_two_sums`. A place that holds a function is unsupported |
| A partial call, or a call at another type, is no recursion | liquidhaskell#1529, verus#3498 | Refused: `ends_by_partial_call`, `ends_by_callback`, `ends_at_larger_type` |
| A constant uses itself | dafny#2506, verus#3179 | Refused: `constant_of_itself`, `value_in_circle` |
| Two binders of one name become one variable | why3#79, why3#694 | Names are resolved before the prover reads them: `let_narrows_name`, `claim_name_taken`, `claim_paid_for_swapped_names` |
| A name of the program gets the specification of a library, or the checked and the compiled program mean different things by one name | verus#3172, verus#3212, verus#3371, FStar#588 | The prover asks what a name was resolved to: `remainder_of_own_function`, `remainder_of_input`, `remainder_of_local`, `quotient_of_own_function`, `decided_by_own_function`, `length_of_own_record`, `length_of_local_record` |
| Text of the program reaches the solver | FStar#4481, dafny#4204 | Tono takes words of numbers and no text |

## Axioms

| Mechanism | There | Here |
| --- | --- | --- |
| An axiom of the prelude lacks a guard | dafny#134, dafny#135, dafny#2375, dafny#6531, dafny#6534 to #6537, verus#990 | The prover takes no axioms about a library. What it knows of an operation stands in `terms.lyr`, and this is where the last hole was. The replays of Tono check a proof and not what it starts from |
| The specification of a library function is wrong | verus#2603, creusot#2382, creusot#2390 | The prover knows the operators and lengths alone. Once a library function says what it returns, the body has to prove it |
| A cache or an option hides that a check did not run | silver#548, dafny#143, verus#3449, FStar#1538, why3#119, why3#378, frama-c#2843 | `lyren build --next` keeps programs, and an unchanged unit starts no check. The [key](../../../lyren/build/next.md) has the whole source and the five tools that decide about it. This was read and not attacked. For the dependent checker see [Agda](agda.md#other-features) |
