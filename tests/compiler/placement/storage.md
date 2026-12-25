# Programs of storage

The [value programs](values.md) of what the generator's guide says about
[storage](../../../lyren/generate/arrays.md#storage), and what the checker and the
evaluator say of them.

| Program | Shows | Observed |
| --- | --- | --- |
| stack_reads | Elements of one and two words, written and read through the local, a slice and a loan, beside a literal. | `value (8589934593, 200, 44, 8)` |
| stack_again | 3,000 calls that each make an array and drop it. | `value 4513500` |
| stack_failure | A division by zero between two writes, so the failure drops the array. | `value (ok 20, err zero_divisor)` |
| stack_moved | `let other := buf`. | unsupported expression at `buf` |
| stack_passed | `f buf` for an input that owns its array. | unsupported expression at `buf` |
| stack_taken | A clause that moves the array out of the function that made it. | unsupported expression at the clause |
| stack_place | `f (stack.array u8 4)`, which no `let` binds. | unsupported expression at `stack.array` |
| stack_bool | `stack.array bool 4`. | unsupported expression at `stack.array` |
| stack_length | 16 elements for an `array u8 15`. | rejected type at `stack.array` |

The checker accepts the first six. The evaluator gives the same value for stack_reads and
stack_failure and reaches its limit of values in stack_again, whose value comes from the
rules. It leaves the first two moves unsupported as well and runs the one in stack_taken,
where it gives 4. The checker gives the same verdicts as the generator for stack_place and
stack_length, and says unsupported type for stack_bool.

An element that nothing wrote is 0. The [program tests](../program/README.md) hold that
case in a block that serves again.
