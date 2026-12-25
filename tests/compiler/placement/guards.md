# Programs with guards

The [value programs](values.md) that ask how a generated program runs the
[guards](../../../lyren/generate/guards.md) of match arms. The ones named equal_ are in
the list of all value programs.

| Program | Shows | Observed |
| --- | --- | --- |
| guard_heads | Guards below two constructors, on texts, wide numbers and names of two depths. | `value ((11, 1, 2, 3, 11), (4, 5, 7, 8, 9, 10))` |
| guard_options | A guard that reads two options of a tuple, and guards on a result in an option in a sum. | `value ((1, 2, 3, 4, 5), (5, 1, 2, 5, 3, 4))` |
| guard_lent | Guards on a text and an index, behind a loan of a sum whose number is neither. | `value (5, 1, 2, 3, 4, 5)` |
| guard_texts | Sixty texts in the patterns of one match. | `value (1, 17, 60, 0)` |
| guard_order | Guards after arms that match: numerals of one and two words, a match in a guard, and 100,000 turns. | `value ((1, 2, 3, 3, 4, 4, 5, 6), (1, 2, 3, 4, 6, 7), 7)` |
| guard_loops | Guards and a decision that call functions which call themselves. | `value ((2, 1), (1, 4, 7, 9, 8), (true, false))` |
| guard_groups | Guards that call functions which call each other, from outside and from within. | `value ((10, 11, 12, 11), (true, false, true, false), (3, 5))` |
| guard_group_logs | A guard reaches a log through such functions. | unsupported expression at the guard |
| guard_own_logs | A guard calls the function that it stands in, which logs. | unsupported expression at the guard |

The checker rejects the last two for `effect` and accepts the others. The evaluator
gives the same values, but for guard_order it reaches its limit on events in the 100,000
turns.
