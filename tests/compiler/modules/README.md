# Written modules

Suite 67 builds the parse filter, the checker and the [writer](../../../lyren/modules/)
of S0 modules and gives them each case of [cases.txt](cases.txt). A case is a line with
a name and what comes of it, then the source up to the next such line:

| Behind the name | What the suite checks |
| --- | --- |
| A number | The public function `answer` of the written module gives it. |
| `unsupported type: wide` | The writer refuses the module with these words, and the source goes on with `wide` at the place that it names. |

All written modules are closed modules of one S0 program, which C0 compiles.
[driver.lyr](driver.lyr) prints what each `answer` gives. A second run for each letter
calls a function of the case `border` with a number, a part or a length that its type does
not have, and has to end with exit 1. The calls with the last value of each type come
before it, and a run with these alone has to end well. The checker has to accept every
source, also those that the writer refuses.

Each of these changes to the writer made the suite fail:

| Change | Case |
| --- | --- |
| Cut a signed result without half of the span | `sign_stays` |
| Order signed numbers as unsigned ones | `sign_stays` |
| Look for a hidden name among the locals alone | `hidden_declaration` |
| Look for it among the declarations alone | `hidden_name` |
| Take `size` for a free name | `public_name_reserved` |
| Keep names that look like those of the writer | `number_behind_name` |
| Leave the last numeral of a `u1` in place of `_` | `last_numeral` |
| Give the name of the second truth value nothing | `named_truth` |
| Write a product of one part | `product_of_one` |
| Accept every effect | `log_requested` |
| Divide signed numbers | `signed_division` |
| Leave out the clauses of `new t with` | `several_clauses` |
| Leave out the check of any one kind of input | a run with a letter |
| Check a signed number as an unsigned one | the last run |
| Count no buffer that a function writes to | `buffers_at_border` |
| Turn `≤` into `>` | `order_of_operands` |
| Give a test of a payload the answer true | `options_at_any_depth`, `guard_on_constructor` |
| Test only the first part of a tuple | `clauses_by_two_inputs` |
| Let every constructor pass the test of one | `payload_of_two_words` |
| Leave a guard on a constructor out | `guard_on_constructor` |
| Read the payload of `ok` for that of `err` | `result_of_two_types` |
| Call the greatest sum or product too great | `checked_words` |
