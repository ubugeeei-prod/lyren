# Languages with effects

What let an effect escape its type or its handler in six languages, and what each means
for Lyren. Read on 25 December 2026:

| Tracker | Read |
| --- | --- |
| `koka-lang/koka` | Of all 494 issues the titles that have one of a list of words, and the beginning of 25 texts |
| `effekt-lang/effekt` | Of 187 bugs the same, and the beginning of 17 texts |
| `links-lang/links` | Of 219 bugs the same, and the beginning of 21 texts |
| `unisonweb/unison` | 109 about abilities, types and unsoundness: titles, and the beginning of 11 texts |
| `flix/flix` | 32 that say unsound or sound: titles, and the beginning of 11 texts |
| `matijapretnar/eff`, `frank-lang/frank` | All 41 and 4: titles |

Not read: the discussions, the repairs and the tests of these compilers.

The names are files of [effects](../effects), [types](../types),
[ownership](../ownership) and [numbers](../numbers). "Absent" says that Lyren lacks the
feature, and what has to hold once it comes.

## Rows

| Mechanism | There | Here |
| --- | --- | --- |
| A handler takes a request that belongs to the caller, since a letter stands for it | unisonweb/unison#852, koka-lang/koka#509, koka-lang/koka#511 | Refused: `letters_hide_a_request`, `handler_input_hides_request`. The second was accepted before this page |
| The effect stands at another arrow than the one that has it | unisonweb/unison#745 | Refused: `effect_of_first_arrow`, `effect_of_second_arrow` |
| A letter for the effect is lost when a function gets a type by hand | koka-lang/koka#836 | Refused: `letters_miss_an_effect`, `local_effect_hidden` |
| The parameters of any type count as covariant, or a row as a record | unisonweb/unison#512, links-lang/links#840 | Refused: `variance_input_of_cell`, `variance_composed` |

## Functions that outlive their handler

| Mechanism | There | Here |
| --- | --- | --- |
| A variable outside of the handler keeps a function that asks it | effekt-lang/effekt#537, effekt-lang/effekt#919, effekt-lang/effekt#512 | Refused: `function_outlives_handler` |
| The answer of the handler is such a function | effekt-lang/effekt#362 | Refused: `function_leaves_handler` |
| The rest of a computation leaves, and its type does not say what it does | koka-lang/koka#649, flix/flix#12941 | Refused: `after_rest_in_function`, `handler_input_of_rest` |
| A request carries a function, which runs where other handlers stand | effekt-lang/effekt#1176, unisonweb/unison#1457 | Unsupported: `request_holds_request`. If it comes, the row of the function has to stand in the type of the request |

## Rests and owners

| Mechanism | There | Here |
| --- | --- | --- |
| The rest runs two times and owns something | links-lang/links#544 | Refused: `rest_ends_box_twice`. A rest runs once |
| The clause and the body use one owner | links-lang/links#1161 | Refused: `rest_ends_box_again` |
| Compiled code shares a frame or a variable between two runs of a rest | effekt-lang/effekt#861, effekt-lang/effekt#971, effekt-lang/effekt#1153, effekt-lang/effekt#1510 | Absent, as long as a rest runs once |
| A request that never comes back leaves an owner without its end | koka-lang/koka#360 | Refused for a value that must be consumed: `exit_loses_ticket`. A box is freed on the way out: `exit_before_move` |
| One value is lent and given away in one call | koka-lang/koka#976 | Refused: `lent_and_given` |

## Types

| Mechanism | There | Here |
| --- | --- | --- |
| A type contains itself, since nobody looks | koka-lang/koka#614 | Refused: `result_contains_itself` |
| A record with one field is stored as its content, also when it holds itself | koka-lang/koka#937 | Refused: `one_field_holds_itself` |
| A function runs forever through a sum that stands to the left of an arrow | koka-lang/koka#149, koka-lang/koka#263, links-lang/links#726 | Refused: `ends_by_new_type`, `ends_by_input_of_input` |
| Two types of one name are one type in a signature | links-lang/links#455, links-lang/links#456 | Refused: `type_declared_twice`, `module_types_of_one_name` |
| A letter leaves the function that names it | links-lang/links#678, links-lang/links#699 | Refused: `polymorphic_input_escapes`, `polymorphic_input_through_letter` |
| A quantifier moves over an arrow, and work moves with it | links-lang/links#340, links-lang/links#339 | Refused: `polymorphic_input_flipped` |
| A value that did something is used for any type | links-lang/links#871 | Refused: `local_call_letter` |

## Generated code

| Mechanism | There | Here |
| --- | --- | --- |
| A request that is passed on loses inputs when there are more than two | koka-lang/koka#282 | `request_forwarded` |
| The right side of an `or` runs though the left one decides | koka-lang/koka#129 | `operand_skipped` |
| A product and a literal of the same value are not equal | koka-lang/koka#807 | `equality_of_wide_numbers` |
