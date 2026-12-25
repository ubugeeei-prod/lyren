# Programs of sums that copy

The [value programs](values.md) of what the generator's guide says about
[sums](../../../lyren/generate/sums.md), and what the checker and the evaluator say
of them. No program but variant_listed and variant_broad requests a slot.

| Program | Shows | Observed |
| --- | --- | --- |
| variant_nested | Sums in a tuple, an option and another sum. | `value (two (circle 3, dot), one (within (some 4)))` |
| variant_array | An array of them, each printed by its own tag. | `value [circle 2, dot, rect (5, 6)]` |
| variant_held | A record holds one, and an arm looks into two at once. | `value (item (name "first", at rect (3, 4)), 0, 30, true)` |
| variant_failure | A failure carries one through two calls to an attempt, whose arms open it. | `value (100, 200, 410, 6, err (refused 7))` |
| variant_fails | `main` fails with one. | `fail refused 7` |
| variant_guard | Guards, a numeral in a payload and a name for the whole value. | `value [10, 24, 1005, 30, 43, 1006, 1001]` |
| variant_generic | Sums with one and two type parameters. | `value (4, 1, 20, 403, just 5, both (6, 7))` |
| variant_loan | A function value holds one. | `value 8` |
| variant_twice | Two calls take the same one. | `value 12` |
| variant_listed | A list holds them in the words of its slots and in a block. | `heap+N` four times, then `value 1030` |
| variant_broad | A sum of 16 words stays in a slot. | `heap+N heap-N`, then `value 7` |
| variant_cell | `cell (circle 3)`. | unsupported expression at `circle` |

The checker accepts them but variant_array and variant_twice, since a sum does not copy
there yet: the first is unsupported at its literal and the second at the second use. So
the values of these two follow from the rules. The runs of the others give the same
values, and `failed` with the same value for variant_fails. variant_cell gives 1 there.
