# Small kernels and second checkers

HOL Light, HOL4, Metamath Zero, `nanoda`, `lean4lean` and Isabelle: checkers with a few
thousand lines, or ones that read what another program has written. Read on 25 December
2026: the 15 issues of HOL4 about soundness, 5 of `mm0`, 18 of `nanoda_lib`, 4 of
`lean4lean`, 3 of the kernel arena and 3 of `set.mm`, of each the beginning, and the log
of HOL Light for the word "sound". Of the paper about Isabelle only the title was at
hand, and the abstract of [a later one](https://arxiv.org/abs/2101.03807). No list was
found for Candle and Nuprl, and none for the verifiers of Metamath. Of the tests of the
[kernel arena](https://github.com/leanprover/lean-kernel-arena) all names were read, and
of twelve the description.

The programs stand in the [area kernel](../kernel).

## Terms and definitions

| Mechanism | There | Here |
| --- | --- | --- |
| Binders are compared by name, or in one direction only | HOL Light, 1 September 2003 | A binder is a record, and both sides get one fresh input: `binders_of_one_name`, `binders_of_two_names` |
| A substitution catches a variable, or stops too early because a part did not change | HOL Light, 19 July 2003 | Each binder below a substitution gets a new record: `input_caught_by_a_binder`, `input_below_a_binder` |
| A definition hides a type variable that its type does not show | HOL Light, 28 March 1996 | A level that only the value names is unknown (E32): `level_hidden_in_a_value` |
| Overloaded constants and types define each other in a circle | Kunčar and Popescu, [A Consistent Foundation for Isabelle/HOL](https://doi.org/10.1007/s10817-018-9454-8) | A definition can come behind its use, but a circle leaves a name unknown (E32): `two_proofs_in_a_circle`, `sum_in_a_circle`, `definition_before_its_use`. An overload is two arms of one definition |
| A name is looked up again and means something else by now | HOL4 #1870, #2025, #2026, #2027, #2079 | A name leads to its record when the text is read. Nothing takes a name from a term later, and no definition can be replaced (E33): `definition_twice` |
| An instance of a constant is taken for the constant | HOL4 #2029, #2030, #2042 | The parameters of a constant are inputs of a call and are compared: `opaque_call_drops_a_type` |
| What is known of an open term is used in a scope that gives its variables other types | arena, `open-term-cache-context`, `pi-closure-context`, `binder-local-reuse` | A call is kept with the scope that it was checked in, and a scope is a record of its own: `term_known_in_another_scope`, `term_in_an_inner_scope` |
| A sum is mentioned on the left of an arrow, or as the parameter of another sum | arena, `nested-negative`, `positivity-whnf`, `vanishing-occurrence` | An alternative is computed first, and what is left may mention the sum in no such place (E58): `sum_kept_by_a_function`, `sum_dropped_by_a_function`, `sum_in_parameter` |
| What is known of a type outlives the store that numbers it | arena, `unit-eta-cache-inductive` | The rounds of the kernel go on when records make room, so an older number never counts |
| Division by zero in fast arithmetic | HOL4 #1838, #1839 | Absent: the numbers of the kernel have sums, products and orders, and no quotient |
| One variable twice on the left of an equation | HOL4 #1840 | Absent in proofs. In the next dialect the last of two equal names counts, in the evaluator and in native code |
| Built from the host language, a theorem needs no proof | HOL4 #1841, #2024, #2041 | Absent: there is no metalanguage with the type of a theorem |
| Axioms that contradict each other | `set.mm` #4077, `mm0` #216 | Absent: nothing can be assumed without an input for it |

## Reading what another program wrote

This is where second checkers fail most, and what a checker of an
[export](lean.md#files-and-replay) of Lyren has to avoid.

| Mechanism | There |
| --- | --- |
| Data that the checker could derive is read, and one place does not compare it: the rules of a recursor, the number of fields, the type of `Quot.ind` | `nanoda` #60, #64, #73, #76, #81, #83, `lean4lean` #73 |
| A helper name of the checker is also a name of the input | `nanoda` #74, #97 |
| A statement comes in another order or place, and its check looks there no more | `nanoda` #64, #73 |
| Two declarations in one record, of which one is seen | `nanoda` #96 |
| A level that nobody declares, or one that is equal and not the same | `nanoda` #79, #95 |
| A sum that the first checker refuses for its form | `nanoda` #100, #101; here `sum_nested_in_itself` |
| A filter in front of the checker drops what it does not know, and all that needs it | arena, `nested-negative` |
| Fast arithmetic trusts a name | `nanoda` #68; here `numeral_at_a_type_named_nat` |
| A projection is not asked for its type | `nanoda` #8, #47 |
| An input without a name in the statement, which the proof names otherwise | `mm0` #211, #214 |
| An index by one too small in a mask | `mm0` #207 |
| A law about the checker leaves out its limits | `lean4lean` #18, #50, #52 |

Three rules follow. Export terms and statements alone and nothing that can be derived.
Give each name one meaning for the whole file, by its number. Fail at each line and each
key that is not known, and end with the list of statements that were checked.
