# Programs of sums and records with type parameters

The [value programs](values.md) of what the generator's guide says about the
[type parameters of a sum](../../../lyren/generate/sums.md#type-parameters) and
[those of a record](../../../lyren/generate/sums.md#records-with-type-parameters), and
what the checker and the evaluator say of them.

| Program | Shows | Observed |
| --- | --- | --- |
| applied_either | One sum at four pairs of types in one unit, and a generic function that swaps them. | `value (left 9, right (left true), 5000000001, left "no", right "no")` |
| applied_assoc | A list of keys and values of two words, searched by key. | `heap+N` three times, then `value (7, 5000000000)` |
| applied_lent | Patterns look at two such lists through a loan. | Nothing goes before the end, then `value (2, 5000000007, 1)` |
| applied_lists | One list of bools, of texts, of bytes and of lists. | `heap+N` nine times, then `value (2, 1, 3)` |
| applied_tree | A tree whose tips carry a byte and a `u64`. | `heap+N` five times, `heap-N` for each tip, then `value 5000000013` |
| applied_held | An option, a result, a record, an array and a function value hold one. | `value (8, 100, 200, 9, 6)` |
| applied_owned | A box in one alternative: an arm gives it back, or drops it at its end. | Each of the three boxes once, `heap-5 heap-9 heap-4`, then `value 3` |
| applied_beside | An arm takes the first box of a list and the rest, inside another sum. | `heap-N heap-6 heap-5 heap-4`, then `value (2, 3)` |
| applied_wrap | A field swaps the parameters, and a parameter stands in no field. | `value (1, 7, 4, 5)` |
| applied_mark | A sum holds a mark of itself, which has no room for one. | `value (2, 7, 1)` |
| applied_three | Three parameters. | `value (one true, two (7, "b"), 3, 2, 5000000000)` |
| applied_argument | `left true` for an `either u32 bool`. | rejected type at `true` |
| applied_other | A call gives an `either bool u32` for one. | rejected type at the call |
| applied_cover | No arm for `left`. | rejected coverage at the arms |
| applied_later | Only the second argument tells `b`. | unsupported instance at the argument |
| applied_guessed | Only a later use tells `b`. | unsupported expression at that use |
| generic_chain | Twelve generic functions, each typed within the one that calls it, at two types. | `value (30, 30)` |
| template_entry | One record at four pairs of types, which a generic function takes apart. | `value (entry (key true, value 4), 5000000001, "one")` |
| template_nested | A record of records, and initializers of fields that no value gives. | `value (2, 3, both (left 1, right 2), 10, 2)` |
| template_functions | A field holds a function of the parameter, which a loan calls. | `value (false, true, "long")` |
| template_owned | Fields own boxes: a pattern takes one and drops the other. | `heap+4 heap+5 heap-5 heap+6 heap-6 heap-4`, then `value 7` |
| template_tree | A list whose nodes hold a record of the rest. | `heap+N` twice, then `value 7` |
| template_argument | `true` for the `u32` of a `duo u32 bool`. | rejected type at `true` |
| template_other | A pattern with the name of another record. | rejected type at the pattern |

The checker rejects applied_argument, applied_other, applied_cover, template_argument
and template_other at the same offsets. It accepts the others but applied_guessed, which
it rejects for ownership at the second `v`: the written type makes that value an
`either bool string`, and a string moves. The evaluator gives the same values for all
that pass, 5 for applied_later and 1 for applied_guessed. The events come from the rules
of [lowering](../../../lyren/generate/lowering.md): a node whose fields an arm took
prints nothing when it goes.
