# Written modules

Suite 67 builds the parse filter, the checker and the [writer](../../../lyren/modules/)
of S0 modules and gives them each case. A case is a line with a name and what comes of
it, then the source up to the next such line. The cases stand in four files:
[values](cases/values.txt), [matches](cases/matches.txt), [imports](cases/imports.txt)
and [refusals](cases/refusals.txt), what the writer does not write.

| Behind the name | What the suite checks |
| --- | --- |
| A number | The public function `answer` of the written module gives it. |
| `unsupported type: wide` | The writer refuses the module with these words, and the source goes on with `wide` at the place that it names. |

All written modules are closed modules of one S0 program, which C0 compiles. A source
that begins with an import, as `let env.case.shared_shapes`, stands behind the modules so
far whose names begin with `shared`. So the checker reads them once more, and the text of
the case uses the ones of the program.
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
| Note no module as one that the text imports | `modules_named_alike` |
| Let two modules end alike | `modules_named_alike` |
| Leave the name of a module to a declaration too | `public_name_of_a_module` |
| Pass over every import with a scope | `names_passed_on` |
| Take what another module passes on for a loss | `module_without_declarations` |
| Look for a header without passing a comment | `modules_named_alike` |
| Keep every private sum a sum | `sum_in_a_loop` |
| Take a sum that holds itself for a small one | `sum_that_holds_itself` |
| Give each constructor of a product the number 0 | `sums_in_sums` |
| Take the payload of the first constructor for each | `sums_in_sums` |
| Allow one word or one level more, or one word less | `inputs_too_wide`, `locals_in_a_row`, `inputs_of_62_words` |
