# OCaml, Scala and three smaller lists

What broke the types of OCaml and Scala, with what TypeScript, PureScript and Swift add,
and what each means for Lyren. Read on 25 December 2026:

| Tracker | Read |
| --- | --- |
| `ocaml/ocaml` | The 244 issues and pull requests that say unsound or soundness: titles |
| `scala/scala3` | The 62 with the label `itype:soundness`: the beginning of each text. 194 more that say unsound: titles |
| `scala/bug` | 182 that say unsound or soundness: titles |
| `microsoft/TypeScript` | 56 that say unsound: titles, and the beginning of 4 texts |
| `swiftlang/swift` | 45 that name a hole in soundness: titles, and the beginning of 7 texts |
| `purescript/purescript` | 6 that say unsound: titles, and the beginning of 3 texts |

The beginning was also read of each issue that has a number below. Not read: the
discussions, the repairs, the tests of these compilers, and the tracker of Kotlin.

The names are files of [types](../types), [effects](../effects),
[ownership](../ownership) and [code](../code). "Absent" says that Lyren lacks the
feature, and what has to hold once it comes.

## Direction of a parameter

| Mechanism | There | Here |
| --- | --- | --- |
| The direction through two families is composed wrongly | ocaml/ocaml#15142, ocaml/ocaml#9857 | Refused: `variance_composed` |
| A named type hides that its content can be written | scala/scala3#13997 | Refused: `variance_of_new`, `variance_of_option`, `variance_cell_of_functions` |
| A private member is not looked at | scala/scala3#7567, scala/scala3#18588 | Absent. A field has no scope of its own |
| A comparison is remembered, and serves for other parameters | microsoft/TypeScript#65752 | Refused: `compared_before` |
| A field for any type is written through its place with one type | ocaml/ocaml#14987 | Absent. A field cannot be polymorphic and be written |

## Matches

| Mechanism | There | Here |
| --- | --- | --- |
| A guard or a lazy value changes what the match has already read | ocaml/ocaml#7241, ocaml/ocaml#5992 | Refused: `guard_clears_value`, `guard_clears_cell`. A guard is pure and moves nothing |
| Alternatives teach the arm the type of only one of them | scala/scala3#22805, scala/bug#13090 | Absent. A sum has no constructor for one type only |
| A match on types takes `f a = f b` for `a = b` | scala/scala3#27113, scala/scala3#13080, scala/scala3#5658 | Refused: `type_function_injective`, `type_function_constant`, `constructor_invented` |
| A pattern with one label opens the value instead of the record | scala/scala3#23131, scala/scala3#22900, scala/scala3#27884 | Refused: `one_field_pattern`, `one_field_as_value`, `one_tuple_as_value` |
| A constructor that a module keeps for itself is left out of the coverage | purescript/purescript#3869 | Refused: `module_constructor_not_imported` |

## Names, letters and generalisation

| Mechanism | There | Here |
| --- | --- | --- |
| Two types of one name count as one type | scala/bug#13205 | Refused: `module_types_of_one_name`, `module_constructors_swapped`, `module_records_of_one_name`, `module_type_of_caller` |
| A letter stands for any type, though a cell already holds it | ocaml/ocaml#7414, ocaml/ocaml#8550 | Refused: `local_cell_letter`, `local_partial_letter`, `local_call_letter` |
| A value is used as evidence before it exists | ocaml/ocaml#7215, scala/scala3#5854, scala/scala3#11572 | Refused: `value_in_circle`. No value carries an equality of types |
| Evidence for a later stage or for erased code is used now | scala/scala3#9353, scala/scala3#4060 | Refused for erased inputs: `usage_erased_matched`, `usage_erased_kept`. If types become evidence, an erased one has to be proved, not assumed |
| An exception carries a type that its handler guesses | scala/scala3#22051 | Refused: `module_failures_of_one_name`, `entry_answered_by_other_type` |

## Generated code

| Mechanism | There | Here |
| --- | --- | --- |
| The compiler decides that a letter is a float, or none, for one arm, and uses it for all | ocaml/ocaml#13783, ocaml/ocaml#14898 | `instances_of_one_shape`. Each instance is compiled for its own types |
| A call at another type becomes a jump to the same code | scala/bug#5455 | Polymorphic recursion has no native code |

## Lifetimes

| Mechanism | There | Here |
| --- | --- | --- |
| A value that depends on a local one is assigned to a variable outside of the loop | swiftlang/swift#94174, swiftlang/swift#92519 | See [rust.md](rust.md), whose attacks on loans cover it |
