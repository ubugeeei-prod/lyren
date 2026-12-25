# Rocq

What made Rocq accept a proof of `False`, by mechanism, and what each means here. Read
on 25 December 2026: `dev/doc/critical-bugs.md` at that day, all 114 entries, and all
169 issues and pull requests with the label `kind: inconsistency`. Of the pull requests
only the summary was read. A bare number belongs to `rocq-prover/rocq`.

Programs of the [area kernel](../kernel) stand in that directory, and those marked with
N in [numbers](../numbers). "Absent" says that Lyren lacks the feature, and what has to
hold once it comes.

## Inductive types

| Mechanism | There | Here |
| --- | --- | --- |
| A sum on the left of an arrow, also behind a definition | the oldest rule | Refused (E58), behind an alias, a parameter, a group and an opaque type: `sum_in_input_by_alias`, `sum_in_result_by_alias`, `sum_in_opaque_type`, `sum_in_parameter`, `sum_twice_negative`, `sum_in_computed_type`, `group_negative` |
| Parameters that a constructor changes | #11039, #21701, #21797, #22382, #22510, #22645 | A parameter is the same in each occurrence, so nothing is inferred: `parameter_not_uniform`, `group_swaps_parameters` |
| A sum in a universe below what it holds | #9294, #11039, "two parameters in the same universe level" | The universe is written, and the kernel compares it with each input: `small_sum_holds_a_type`, `parameter_above_its_sum`, `two_parameters_one_level`, `index_above_its_family` |
| Elimination of a sum in `Prop` or `Set` into `Type` | #3211, #15838, #21694, #22933 | Absent: there is no impredicative universe. With one, an elimination from it needs a rule of its own |
| Definitions inside the type of a constructor | #22378, #22383, #22385, #22387, #22391, #22675 | Absent: an input of a constructor has a type and no value |
| Records as sums with primitive projections | #4588, #4876, #7909, #9684, #22761, #22941 | Pairs alone have projections, by rules of their own, and a pair is not recursive: `projection_of_other_place`, `pair_swapped` |
| More than 256 constructors share their numbers | #4157, #22760, #22811 | Apart in the kernel and the evaluator: `constructor_number_wraps`, also in N. Native code stops at 256 declarations (`limit 1`). The attack in N asks it as soon as it takes more |

## Universes

| Mechanism | There | Here |
| --- | --- | --- |
| Two steps up taken for one | #11421 | A level is a maximum of names with a number each: `level_plus_two` |
| A constraint that is dropped or never collected | #3243, #4294, #7695, #9294, #10269, #11039, #21702, #21736 | There are no constraints. Two levels convert if they are equal for every value of their names |
| A polymorphic definition catches a global level | #8341, #8563 | Absent: a level is an input of a definition, and there are no global ones |
| Substitution of levels left out, or done twice | #7615, #10251, #22380, #22391, #21741 | A level input is replaced like every other input, by the same function |
| Cumulative sums and their variance | #6772, #15916, #22376, #22383, #22675 | Absent: universes are not cumulative, and `type 0` is no element of `type 2`. With variance, each place where a level occurs has to count, below matches and in inputs that nothing uses |
| Template polymorphism | #9294, #11039, #11044, #11128 | Absent |
| Sort polymorphism and marks of relevance | #10904, #11043, #18625, #18629, #19328, #21690, #21750, #22924 | Absent: no universe has irrelevant proofs, and only the proof of an order over numbers converts to any other of the same order. Such a mark has to be derived again by the kernel and never read |
| A flag that switches universes off | #14317, #16646, #20550, #22287 | Absent: no flag and no option weakens a check |

## Recursion

The kernel has no fixpoint and no cofixpoint. A recursion is a call of `elim` with a
method for each constructor, so there is no guard condition. 21 entries of the list are
bugs of one: #20413, #20455, #20555, #21053, #21682, #21683, #21701, #21797, #21839,
#22021, #22024, #22382, #22386, #22389, #22759 and others. If recursion by clauses
comes, the elaborator should turn it into `elim`, so that the kernel stays without a
guard. The termination check of the [next dialect](../../../lyren/elaborate/README.md)
guards no proof.

## Conversion

| Mechanism | There | Here |
| --- | --- | --- |
| A second machine for conversion that disagrees | #6677, #7333, #7723, #9925, #11321, #13439, #13998, #16645, #16831, #16957, #21736, #22652, #22760 | Absent: no virtual machine and no native code decides a conversion. The numerals of the kernel do, see below. `function_types_swapped` is #16645 |
| The wrong context below a binder | #10904, #22378, #22772, #22827 | A variable is a record and not a number, so there is nothing to lift: `dropped_argument`, `two_functions_one` |
| A cache that outlives what it speaks of | #16829, #16957, #23023 | An entry has the number of its round. `equal_after_equal` asks for an equation after others that hold |
| Rewrite rules | #22827 | Absent |
| Two names become one | #14243, #22364, #22399 | Names are compared by their letters. The generator calls each value by a number and writes names into comments alone |
| Two constants become one, as `+0.0` and `-0.0` | #22938, #22939 | N: `zero_keeps_its_sign` |

## Numbers

| Mechanism | There | Here |
| --- | --- | --- |
| A carry that gets lost | #11321, #11323 | `product_loses_its_carry`, `word_wraps_to_zero`, `double_word_wraps_to_zero`, and 3,000 drawn equations and orders against exact arithmetic |
| An operation at the edge of its type | #10031, #10046, #19402, #22462 | N: `least_by_minus_one`, `least_modulo_minus_one`, `negated_minimum`, `index_guard_shifted`. `>>` on signed numbers is unsupported until its meaning at each shift is written down |
| The law of an operation is wrong | #12483, #16096, #22462 | No law is assumed. The prover has rules for integers and none for floats: N, `order_misses_nan`, `nan_takes_no_arm` |
| Primitive arrays | #15070, #16829, #22716, #22772, #22921, #22935, #22940 | Absent in the kernel. An array there would need one length for every reader |

## Modules, sections and files

| Mechanism | There | Here |
| --- | --- | --- |
| Functors, inlining and names with two parts | 16 entries: #7609, #7615, #15838, #18503, #21051, #21685, #22409, #22483, #22510 and others | Absent: a module has no parameters and no signature. The checker reads the modules as one text |
| Sections and what they discharge | #8082, #10268, #14317, #19861, #21694, #22761 | Absent |
| A checked file says more than was checked | #7909, #12439, #18403, #18406, #22352, #22456, #22877 | `.work/proofs` keeps whole units and compares all bytes. Its name has the SHA-256 of the checker, and no two checkers share a name for one unit unless these agree. What it keeps is [trusted](../../../lyren/compiler/dependent/trusted.md) |
| An accepted theorem is read without its proof | #14896 of Lean is a cousin | The type has to be the same with and without the proof. It was so for 267 names of the examples and the library |
| The list of assumptions leaves one out | #12155, #14317, #16646, #22618 | Absent: no text can assume a statement without an input for it |
| Axioms that contradict the rules | #21053, #22024, `Reals` with an impredicative `Set` | Absent, see above. Uniqueness of paths would contradict the plan for univalence, and `loop_is_constant` is refused |

## Order of work

What Rocq repaired most often is what Lyren does not have: the guard, functors, the
second machines and variance. Whoever plans one of them should start with the entries
above. The part of the kernel that is most like the rest of this list is
[transport and composition](../../../lyren/compiler/dependent/paths.md), since it moves
terms from one scope into another.
