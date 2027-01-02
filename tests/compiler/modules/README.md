# Written modules

Suite 67 builds the parse filter, the checker and the [writer](../../../lyren/modules/)
of S0 modules and gives them each case. A case is a line with a name and what comes of
it, then the source up to the next such line. The cases stand in five files:
[values](cases/values.txt), [matches](cases/matches.txt), [imports](cases/imports.txt),
[failures](cases/failures.txt) and [refusals](cases/refusals.txt), what the writer does
not write.

| Behind the name | What the suite checks |
| --- | --- |
| A number | The public function `answer` of the written module gives it. |
| `unsupported type: wide` | The writer refuses the module with these words, and the source goes on with `wide` at the place that it names. |

The [case reader](reader/reader.lyr) checks each `=== name outcome` header
and keeps the exact source bytes through the last newline. Answer values and
diagnostic offsets are decimal `u32` numbers with no leading zeros. A refusal
must be one complete line. Its offset counts from the start of the input to the
writer, including any shared modules. The first colon and space in the expected
outcome separate the verdict from the source fragment.

A separate 1,026-declaration source checks that marking later declarations private
leaves the first private name and its use intact. The writer must rename both
because S0 reserves `get`.

C0 compiles one S0 program containing the written modules from the case files.
A source that starts with an import, as `let env.case.shared_shapes`, follows the
preceding modules whose names begin with `shared`. The checker reads them once more
and the case uses the ones in the program.
[driver.lyr](driver.lyr) prints what each `answer` gives. A second run for each letter
passes an invalid value or asks for an out-of-range access.
Each run has to end with exit 1. The calls with the last value of each type come
before it, and a run with these alone has to end well. The checker has to accept every
source, also those that the writer refuses.

The S0 driver allocates a `border.quartet`, writes through `mut quartet` and
reads through `ref quartet`. Inputs `i` and `j` pass three and five bytes to
`second`. Both must trap. The writer refuses a copy of the array at
`read_copy` and refuses an alias for an array of wider elements at `words`.

The border case checks that a borrowed slice with no fixed length goes
straight to `ref_count`. The driver also checks the length required by
`fixed_count`. Input `s` gives `tagged_count` a valid slice and an invalid
byte, so the later argument still has to pass its own check.

The driver writes 255 at the last index and checks the byte and the whole
little-endian word. Inputs `t` and `u` read and write one past the end,
`v` reads from an empty slice and `w` reads a word with only three bytes
left. Input `x` writes 256 at a valid index. Each must stop with exit 1
and no output. The writer refuses `bounds_without_buffer` and `mixed_bounds`
at the exported declaration.

Only `word_at` should give a single `get4` in the written module.
`repeated_at` reads the second byte twice and `mixed_at` takes its high
byte from another buffer. The three high bytes are 255, 200 and 0. The
driver checks all three words and the replay counts the word loads.
In `narrow_at` the index has type `u8`. Starting at 255 must read bytes
255, 0, 1 and 2 without trapping.

Only `write_four` and `write_value` should give a `put4`. The driver
checks the four bytes at an odd offset, the returned word, a repeated
destination and an index of type `u8` that wraps at 255. Input `y` attempts
a four-byte write one byte past the last valid starting position and
must stop before the call returns. Input `A` checks one byte beyond a
valid word before writing. The writer must preserve that extra check.
The upper two scales in `write_value` are products of named constants.
The proof of a nonzero divisor and the store must agree on both values.

The same border module passes a bounds failure through direct calls.
The driver sets byte 0 to 1 through `mark`. Then `indirect` reads byte 1
and the recursive `terminator` finds the zero at 2. Inputs `B`, `C` and
`D` ask for a bad indirect index, a missing terminator and an out-of-range
write through `mark`. Each must exit 1 without output. The writer refuses
`handled_bounds` at the handler, where a trap would lose the recovery arm.

`read_view` passes a writable buffer to `byte_at` through its whole shared
view. The last byte must reflect the previous write. Input `E` reads through
an empty view and must exit 1 without output. `count_view` checks the prelude
`len` on empty and nonempty inputs. The refusal cases keep the source offsets
of a shifted start, a shorter end, another buffer’s length and a local `len`.

The [public record update cases](cases/imports.txt) write three modules in
separate runs. `shared_updates` exports a read-only function and two updates,
one on full words and one on a record with a byte. `shared_relay` imports
the byte update under a new name. Starting at `(1, 2)`, it increments the
byte and adds the new byte to the second field, giving `(2, 4)`.
`public_loan` imports only the relay. Two more additions leave the copy at
4 and the updated value at 8, so its answer is 48.

The S0 driver calls both conventions directly, checks the wrap at 255 and
passes 256 on input `m`. [The replay](replay.lyr) also adds one stale call
at a time to the accepted program. C0 must report a type error (`E11`) for
both directions of disagreement about the
[update label](../../../lyren/modules/README.md#public-record-updates).

Each of these changes to the writer made the suite fail:

| Change | Case |
| --- | --- |
| Cut a signed result without half of the span | `sign_stays` |
| Order signed numbers as unsigned ones | `sign_stays` |
| Look for a hidden name among the locals alone | `hidden_declaration` |
| Look for it among the declarations alone | `hidden_name` |
| Take `size` for a free name | `public_name_reserved` |
| Keep names that look like those of the writer | `number_behind_name`, `public_name_numbered` |
| Leave the last numeral of a `u1` in place of `_` | `last_numeral` |
| Give the name of the second truth value nothing | `named_truth` |
| Write a product of one part | `product_of_one` |
| Leave the name of a record to the type around it | `record_of_a_written_type` |
| Lose the value after a field write in an arm | `returned_write` |
| Drop a changed record when binding a match | `bound_write`, `bound_unit_write` |
| Count just the records in the result of a bound match | `bound_result_too_wide` |
| Accept every effect | `log_requested` |
| Round both quotients toward zero or skip narrow wrapping | `signed_division` |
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
| Keep the same failure order for both selectors in the written call | `picked_width`, `propagated_width` |
| Treat a pure single `attempt` inside a failing function as selective | `pure_attempt_in_failing` |
| Leave the trailing value undiscarded in a unit block | `discarded_attempt` |
| Bypass record updates or match joins in a failing block | `failing_record_updates` |
| Use the bounds of a full unsigned word for a smaller or signed one | `bounded_words` |
| Choose the saturation endpoint from the wrapped result | `shared_levels`, `clipped_sample` |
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
