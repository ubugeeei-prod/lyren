# GHC

What made GHC accept an ill-typed program or compile a good one wrongly, and what each
means for Lyren. Read on 25 December 2026:

| Source | Read |
| --- | --- |
| The commit log of `ghc/ghc`, 70,208 commits | The 40 that say unsound or soundness: whole. Of 155 titles about wrong code, 18 whole. Of 96 that name Core Lint, the beginning of 17 and the other titles. The 16 that say a program was wrongly accepted: titles, and the beginning of 5 |
| Its tests | The 61 programs of `linear/should_fail`, and the beginning of 20 programs of other directories, most of them for a number below |

Not read: the tracker. It answers a program with a page against robots, so an issue is
known here by its commit and its test. Of the other tests only the number was counted,
among them `typecheck/should_fail`, `indexed-types`, `polykinds` and `pmcheck`.

The names are files of [types](../types), [effects](../effects),
[ownership](../ownership), [code](../code) and [numbers](../numbers). "Absent" says that
Lyren lacks the feature, and what has to hold once it comes.

## A named type and its content

Most programs that turn any type into any other one come from here. GHC lets a class or
a coercion move between a `newtype` and its content, also below other types, and roles
say where that is safe. Lyren has no coercion: a value is wrapped and opened by hand.

| Mechanism | There | Here |
| --- | --- | --- |
| Code derived for the content is used for the name, though a type function tells them apart | ghc/ghc#7148, ghc/ghc#11347 | Refused: `new_through_constructor`, `new_in_function`, `new_with_letter` |
| A coercion below a type gives one between its inputs | ghc/ghc#10285 | Absent. If one comes, a named type must not be opened that way |
| A family is coerced before its instance is known | ghc/ghc#10534 | Absent. A type function computes, or the comparison is refused |
| Deriving by a type of another representation | ghc/ghc#19079 | Absent |

## Refinements and hidden types

| Mechanism | There | Here |
| --- | --- | --- |
| Two abstract types count as different, and later they are one | ghc/ghc#12680 | Refused: `module_type_of_caller`, `sum_mixes_letters`, `claim_size_of_caller`. A public signature cannot name a private type: `module_private_type` |
| What an arm learned about a type leaves the arm | commit 6a58aa0cb | Refused: `refined_by_callback`, `refined_by_iteration`, `refined_input_of_callback`, `refined_cell_lent`, `refined_place_assigned`, `refined_in_option` |
| A type that a constructor hides leaves its match | Läufer 1994 | Refused: `sum_hides_letter` |

## Polymorphic inputs

| Mechanism | There | Here |
| --- | --- | --- |
| An input of type `forall a. t` gets a function for one type only | Peyton Jones 2007 | Refused: `polymorphic_input_fails`, `polymorphic_input_in_option`, `polymorphic_inputs_picked` |
| The direction turns around to the left of an arrow | GHC proposal 287 | Refused: `polymorphic_input_flipped`, `polymorphic_input_through_letter` |
| Two fields have one name, and an update changes one of them | ghc/ghc#19287 | Refused: `field_declared_twice` |

The attacks on such inputs with a row of effects found a wrong accept here: a handler
hid a request behind an input that takes a function itself. See
`handler_input_hides_request`, the files beside it with the same beginning, and
[handlers.md](../../../lyren/elaborate/handlers.md).

## Inputs that are used once

| Mechanism | There | Here |
| --- | --- | --- |
| A guard looks at an input, and the arm uses it again | ghc/ghc#19120, ghc/ghc#18439 | Refused: `usage_guard`, `usage_right_of_and` |
| The use of a function is forgotten when its type is guessed | ghc/ghc#25185 | Refused: `usage_through_callback`. Our own beside it: `usage_in_one_arm` |
| A pattern hides that a part is not used | ghc/ghc#18806 | Absent. There are no pattern synonyms |

## Instances

GHC finds a dictionary by its type, so two that differ, or one that stands for itself, are
unsound. Lyren finds none: a record of functions is passed by name.

| Mechanism | There | Here |
| --- | --- | --- |
| A dictionary is built from itself | ghc/ghc#17267, ghc/ghc#20666, ghc/ghc#22891, ghc/ghc#22912 | Rejected for termination. A search must not use what it is looking for |
| Two instances overlap, and the choice depends on the module | ghc/ghc#5095, ghc/ghc#9242, ghc/ghc#25883 | Absent |
| Two types have one fingerprint | ghc/ghc#10376, ghc/ghc#19288 | Absent. No program compares types |

## Matches

| Mechanism | There | Here |
| --- | --- | --- |
| A pattern counts as one that always matches | ghc/ghc#14228 | Refused: `cover_nested_pair`, `cover_let`. A part of a tuple is asked like any other value |
| A default arm knows too much after equal arms were joined | ghc/ghc#10538 | `arms_of_computed_number` |
| The subject is computed, and its arms are no longer in order | ghc/ghc#13170 | `arms_of_computed_number`, `arms_of_wrapped_number` |
| Two matches become one, though they look at different values | commit 58e45ee86 | `matches_merged` |
| A literal and a constructor are compared as if they were apart | ghc/ghc#16289, ghc/ghc#15713 | Absent. A literal is a number or a text, never a call of a function |

## Order, sharing and what is not needed

| Mechanism | There | Here |
| --- | --- | --- |
| `f` and `\| x -> f x` count as equal, though one of them works before its input comes | ghc/ghc#5625, ghc/ghc#21261 | `partial_call_shares`, `partial_call_unused` |
| A call counts as strict, and an exception comes in place of another one | ghc/ghc#13380, ghc/ghc#17676, ghc/ghc#21717 | A failure stands in the type and the order is fixed: `pipe_in_order`, `nested_calls_in_order`, `operand_skipped` |
| A value that nobody needs is replaced, and somebody reads it | ghc/ghc#25924, ghc/ghc#26416, ghc/ghc#27071 | `unused_let_kept`. An erased input cannot be read: `usage_erased_matched`, `usage_erased_kept` |

## Numbers in the generated code

| Mechanism | There | Here |
| --- | --- | --- |
| The compiler folds with the integers of its own machine | ghc/ghc#24893, ghc/ghc#24700, ghc/ghc#9416 | Compared: constants against inputs, evaluator against native code, each width |
| A shift by more than the width, or by less than nothing | ghc/ghc#20637, ghc/ghc#10571 | `shift_by_the_width`, `shift_by_negative_count` |
| A match on floats | ghc/ghc#21115 | Unsupported. The equality of floats too: `float_equality` |
| A number outside of its type is a type | ghc/ghc#8306 | Refused: a literal has to fit |
