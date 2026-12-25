# Idris and the small cubical checkers

What made Idris accept a false claim, what went wrong in five smaller checkers, and what
each means for Lyren. Read on 25 December 2026:

| Tracker | Read |
| --- | --- |
| `idris-lang/Idris2` | The 34 issues with the label `safety: proof of false` and the 21 with a label for totality: the beginning of each text. The 18 that name `believe_me`: titles |
| `idris-lang/Idris-dev` | The 4 with a label for an inconsistency and the 27 for totality: the beginning of each text |
| `mortberg/cubicaltt`, `RedPRL/redtt`, `RedPRL/cooltt`, `cedille/cedille` | All 558 titles, and the beginning of 41 texts |
| `JetBrains/Arend` | The 49 issues with the label `bug` and 4 found by a word: titles, and the beginning of 9 texts |

Not read: the code of these checkers, their tests, and the other issues of Arend.

The names are files of [kernel](../kernel), [types](../types) and [numbers](../numbers).
"Absent" says that Lyren lacks the feature, and what has to hold once it comes.

## Clauses that match

Almost half of the false proofs in Idris 2 come from here. The dependent dialect has no
clauses, only inductions. The next dialect matches, but a type cannot name a value
there. So an arm is left out only if its type has no values.

| Mechanism | There | Here |
| --- | --- | --- |
| A missing case is not seen, since several columns or a part of a payload fail together | Idris2 #899, #1782, #1998, #2318, #2690, Idris-dev #2610, #2884, #3792, #3942 | Refused: `cover_nested_pair`, `cover_three_columns`, `cover_guarded_payload`, `cover_let` |
| A type that is not known yet counts as one without values | Idris2 #1083, #3457, #3481 | Refused: `cover_payload_letter`, `cover_payload_function`. A sum is declared as a whole, so nobody can add an alternative |
| A case is called impossible though it is only stuck | Idris2 #1800, #2648, #3276, Idris-dev #3269, #3614, #3663, #4282 | Absent. No clause says that a case is impossible. If one comes, a comparison that does not compute must keep the case |
| A clause matches on a type, a function or an erased value | Idris2 #633, #1326, #3010, #3357, Idris-dev #3687 | Absent, and it has to stay so. A type of types has no induction |
| The number of inputs depends on the clause | Idris2 #2822 | Absent, all arms have the same inputs |

## Functions that do not end

| Mechanism | There | Here |
| --- | --- | --- |
| A function goes on with what an unknown function answers | Idris2 #1859 | Refused: `ends_by_answer`, `ends_by_callback` |
| A call hides in a record, an interface, a lazy value or a projection | Idris2 #806, #1460, #2372, #2448, #3030, Idris-dev #3746, #4192 | Refused: `ends_by_record`, `ends_by_new_type`, `ends_by_partial_call`, `ends_hidden_in_lambda` |
| A sum stands to the left of an arrow, behind an equality, a parameter or a lazy type | Idris2 #1771, #1988, #2548, Idris-dev #1833 | Refused: `own_identity_in_a_path`, `sum_in_parameter`, `sum_in_computed_type` |
| What is taken from a value counts as smaller, though a type that takes all types gave it back | Idris2 #3391, #3907, Arend #353 | Refused by the universe: `small_sum_holds_a_type`, `universe_in_itself`. There is no universe that holds a function over itself |

## Holes, literals and floats

| Mechanism | There | Here |
| --- | --- | --- |
| A definition without a body, or an open hole, counts as a proof | Idris2 #1031, #2250, #2253, #3532 | A declaration needs a value: E31, and `unsupported tree` in the next dialect. An open implicit input is E36 |
| An error of the elaborator is dropped, and the term stays | Idris2 #536, #2354, #3771 | The kernel derives each type again |
| A sum is declared in a type that is no universe | Idris-dev #4327 | Refused: `sum_in_a_false_type` |
| A literal outside of its type | Idris2 #3266 | Refused: `default_breaks_refinement`, `refinement_literal` |
| Two zeros are equal, and a function tells them apart | Idris2 #601 | An order teaches nothing about results of a division: `zeros_differ_below_one`. The equality of floats is `unsupported`. If it comes, no fact may follow from it |

## Paths

| Mechanism | There | Here |
| --- | --- | --- |
| A path constructor may be used without its inputs | cubicaltt #27 | Refused: `path_with_a_false_input` |
| The ends of a path constructor are computed wrongly in an induction, above all where the sum occurs in its own path | redtt #234, #254, #309, cubicaltt #35, #47, #102 | `recursive_path_ends`, `group_joined_ends`, `path_for_some_inputs`, `path_by_a_computed_type` |
| A binder catches a dimension, or two dimensions become one in the wrong order | redtt #184, #367, cooltt #288 | `place_caught_by_a_binder`, `diagonal_of_a_square` |
| V, Glue and composed types keep too little of their faces | redtt #249, #419, cubicaltt #52 | Absent. A transport along composed types stays as it is |
| An assumed equation between two values makes all terms equal | redtt #49, #139 | Absent. A program cannot write a side or a box |
| An induction over a path proves that all loops are constant | Arend #295 | Refused: `two_loops_one` |

## Erasure

| Mechanism | There | Here |
| --- | --- | --- |
| An erased input is used in a branch, through a module or by an application | Cedille #13, #72, #152 | Refused: `erased_input_by_alias`, `erased_input_as_argument` |
