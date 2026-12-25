# Programs of wide integers

The [value programs](values.md) of `u128` and `i128`, and what the checker and
the evaluator say of them.

| Program | Shows | Observed |
| --- | --- | --- |
| quad_unsigned | `+`, `-`, `*`, bits, shifts, orders and the bounded forms of `u128` on edges and random pairs. | the lines that Python's integers give |
| quad_signed | The same of `i128`, without a shift to the right. | the lines that Python's integers give |
| quad_match | Patterns that share three words, guards beside them, and orders that each word decides. | 12 logs, then `value (true, true, false)` |
| quad_hex | Hex numerals of four words as an operand, a mask and a pattern. | `1`, `2`, `81909218222853615`, then `value 170141183460469231731687303715884105727` |
| quad_hex_over | A hex numeral of 129 bits. | rejected type at the numeral |
| quad_flow | Four words through inputs, a tail call, a record, an option, a field and a function value. | three logs, then `value (none, some 79228162514264337593543950327)` |
| quad_failed | A result carries a `u128` or an `i128`, which a failure takes out of a call. | `value (5, -170141183460469231731687303715884105727, ok 340282366920938463463374607431768211455)` |
| quad_refused | An attempt around a call that gives a `u128`, once refused. | `none_left!3`, `heap+3 heap-3` twice, then `value 340282366920938463426481119284349108225` |
| quad_most | Three inputs and eleven sums of four words in one function. | `value 24` |
| quad_past | One sum more. | limit 6 at the first `a` |
| quad_over | `u128 340282366920938463463374607431768211456`. | rejected type at the numeral |
| quad_under | `i128 (-170141183460469231731687303715884105729)`. | rejected type at the numeral |
| quad_negative | `u128 (-1)`. | rejected type at the numeral |
| quad_joined | `i128 1 + u128 2`. | rejected type at `u128` |
| quad_count | `u128 1 << 128`. | rejected type at `128` |
| quad_right | `i128 1 >> 1`: no chapter says what enters a signed number on the left. | unsupported expression at `i128` |
| quad_divided | The four divisions of `u128` and `i128` by inputs: digits that the highest words overestimate, every mix of signs, the least number by -1 and random pairs. | the lines that Python's integers give |
| quad_proved | Divisors that a numeral, an arm for zero or a guard keeps from zero in functions without an effect, and an attempt around another one. | seven logs, then `value (true, false)` |
| quad_zero | A divisor of zero after a log. | `log before`, then `fail zero_divisor` |

The numbers in the `.out` files of quad_unsigned, quad_signed, quad_divided and
quad_proved come from Python, whose integers have any size. The programs hold the pairs as numerals,
so nothing computes them on the way.

The checker accepts every program here that passes but quad_failed, which it
leaves unsupported for an expression, and quad_refused, for its effects. It
accepts quad_past, whose limit is the generator's own, and rejects quad_over,
quad_hex_over, quad_under, quad_negative, quad_joined and quad_count as the
generator does, or at the parenthesis before the sign. It leaves quad_right
unsupported at the same offset. The evaluator gives the same values and logs for
all that pass and 25 for quad_past.
