# Agda

What made Agda accept a false claim, by mechanism, and what each means for the
[dependent checker](../../../lyren/compiler/dependent/README.md). Read on 25 December
2026 in `agda/agda`:

- The 106 issues with the label `false`, open and closed: the beginning of each text,
  and of the first comments for some.
- The closed ones with the labels `termination` and `bug`, those with `positivity` and
  those with `erasure`, 245 more: all titles, and the beginning of 20 texts.

- Of the 1,961 files in `test/Fail`: the names, and the beginning of 80 that name no
  issue and are about paths, erasure, positivity, levels or matching.

Not read: the other regression tests, the code of the checker, and the closed issues
about coverage, modules and rewriting that do not have one of these labels.

The names are files of [kernel](../kernel) and [types](../types). A name with `_twin`
or another ending stands for its neighbors, too. "Absent" says that Lyren lacks the
feature, and what has to hold once it comes.

Many of these mistakes lie in the unifier of matching clauses, in termination and in
Glue. The dependent dialect has none of the three: a program uses a sum by its
induction, never calls itself, and has no univalence.

## Paths and boxes

| Mechanism | There | Here |
| --- | --- | --- |
| A term on a face reduces before a substitution to something else than after it | #9032 | A place keeps `i ∧ ¬i`, which is no end: `middle_of_a_path`, `diagonal_of_a_square` |
| Ends or sides are checked where a term is checked, not where its type is inferred or generated | #8587, #8683, #8689 | A path by its points needs a type, and its ends are compared there: `ends_of_an_argument`, `ends_of_a_method`, `path_over_other_line`. No program can write a box. If one can some day, its sides have to be compared in the kernel and not in the elaborator alone |
| Glue: its universe, its conversion on a face, a map without a left inverse, its transport | #5661, #5838, #8974, #9031 | Absent, so no path joins two types that differ: `path_between_types`. Two glued values have to be compared on the face as well, and Glue lies in the larger universe of both parts |
| A clause for all other cases also takes boxes, or skips the ends of a path | #2956, #7033 | Absent. An induction names a method for each path, and its ends are compared: `joined_ends_told_apart`, `truth_out_of_a_truncation`, `two_loops_one` |

## Sums

| Mechanism | There | Here |
| --- | --- | --- |
| The end of a path in a sum names the sum through a parameter that takes types | #6336 | Refused: `own_family_in_an_end`, `own_family_in_an_implicit_end` |
| Two constructors are told apart, or a value from its own part, though a path or an irrelevant input joins them | #1497, #4484, #4995, #8694, #8695 | No rule says that constructors differ. Whoever wants it gives a type to each, and the paths have to agree: `next_is_itself`, `joined_ends_told_apart`. Clauses that match need this rule, and then it must not hold for a sum with paths anywhere on the way |
| The sum stands to the left of an arrow, behind a name, a parameter, an index or another sum | #121, #464, #1592, #1599, #2480, #2963, #3049, #3404, #4447, #4966, #7668, #8564, #8565, #8696, #690, #1594 | Refused: `negative_sum`, `sum_twice_negative`, `sum_in_computed_type`, `sum_in_opaque_type`, `sum_in_input_by_alias`, `sum_in_parameter`, `sum_nested_in_itself`, `sum_in_a_circle`, `family_in_its_own_index`, `group_negative`, `own_identity_in_a_path` |
| A parameter counts as unused, so two types that differ are one | #8688, #1596 | A parameter stays part of the type: `unused_parameter_ill_typed`, `unused_parameter_is_free` |

## Universes

| Mechanism | There | Here |
| --- | --- | --- |
| A sum or a level lies too low | #1441, #3327, #4401, #4461, #4926, #5706 | Refused: `small_sum_holds_a_type`, `universe_in_itself`, `parameter_above_its_sum`, `group_payload_above`, `level_hidden_in_a_value` |

## Erasure

| Mechanism | There | Here |
| --- | --- | --- |
| An erased input is used through a name, a projection, an instance or a solved hole | #543, #551, #2170, #2301, #2595, #2640, #2819, #4390, #7193, #8557, #8686, #8834, #4986, #5341 | The usage is part of a function type and takes part in conversion: `erased_input_by_alias`, `erased_input_as_argument` |
| An erased path moves a value | #4784, #5448 | Refused: `erased_path_moves`, `proof_uses_an_erased_input` |
| A sum has erased parts | #4638, #5079, #5920, #6413 | A constructor can take them in braces, and each method takes them erased: `erased_part_of_a_sum`, `path_end_of_an_erased_part`, `path_end_of_a_constructor` |
| An erased value is an end of a path | own | It was accepted here, since `refl` uses no end and nobody counted the reader of one. Now the reader uses it: `path_end_*`, `erased_proof_in_an_implicit_input` |
| A function with an erased input is moved to one that reads it | `TranspErasedPi`, `Erasure-subtyping` | Another type: `moved_function_reads_erased`, `reader_as_erased_function`. An erased input can still [choose a path](../../../lyren/compiler/dependent/cubical.md#the-erased-program), but no number: `erased_input_chooses_a_path` |
| Two values that differ in an erased part are one | own | They stay apart: `erased_input_is_irrelevant`, `erased_part_is_irrelevant` |

## Ends of functions

| Mechanism | There | Here |
| --- | --- | --- |
| A call is taken to be smaller by an index, a dot pattern, an irrelevant part, a tuple or a path between types | #1023, #4606, #5910, #6059, #6654, #7271, #7346, #7568, #7751, #8572, #8699 | No definition may use itself, also not through others: `two_proofs_in_a_circle`. The next dialect has its own check: `ends_*` in types |
| Sizes and guarded recursion | #1015, #1201, #1209, #1946, #2820, #2941, #2985, #3026, #4483, #5891, #6002, #7178, #8829 | Absent. A size must not have an element below all others, and a type of infinite values must not be compared by its beginning |
| A function reduces before it is complete or checked | #1986, #8700, #8703, #8704 | A definition enters the kernel as a whole, after those that it uses |

## Other features

| Mechanism | There | Here |
| --- | --- | --- |
| Rewrite rules and promises about injectivity | #160, #2250, #4371, #5238, #6616, #6643 | Absent. The kernel must not take an equation that no proof shows |
| Modules, `with` and telescopes mix up the inputs of a definition | #2862, #2897, #4163, #7892, #8443, #8687, #8698 | An [import](../../../lyren/compiler/dependent/modules.md) gives names and takes no inputs, and a clause has no `with` |
| A mode that promises safety forgets an option or a cached file | #2473, #2487, #2788, #2790, #3315, #3983, #5029, #7658, #8341, #8697 | An accepted module is known by all bytes in front of it and by the two programs that checked it, see [checked once](../../../lyren/compiler/dependent/modules.md#checked-once). The next run leaves out the proofs of such a module, so whatever a checker infers from a body could change. 37 small programs, each as one file and as two modules, got the same answers, but for one that uses a private name twice. That was done by hand, and no case here repeats it |
| A primitive has another value than its equations say | #1371, #2169, #3749, #4735, #4999, #8453, #8930 | Words and products have attacks for wrapping and carries: `word_wraps_to_zero`, `double_word_wraps_to_zero`, `product_loses_its_carry` |
