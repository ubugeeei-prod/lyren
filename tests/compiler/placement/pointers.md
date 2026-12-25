# Programs of pointers

The [value programs](values.md) of what the generator's guide says about
[pointers](../../../lyren/generate/lowering.md), and what the checker and the evaluator
say of them.

| Program | Shows | Observed |
| --- | --- | --- |
| pointer_shared | Pointers that read, from a function, in a function value and in a future. | `value (7, 4, 0x1p-1, 3)` |
| pointer_place | Writes from a call, an arm and a function value, and copies from before them. | `log 2`, `log 3`, then `value (6, 1, 11)` |
| pointer_input | A function writes its own input, and a second local hides a written one. | `value (false, 4)` |
| pointer_request | A written local as the input of an operation, which copies it. | `value 40` |
| pointer_failure | A write before a failure stays. | `value (3, ok 2, err 30)` |
| pointer_wide | A write to a `u64`. | unsupported expression at `x` |
| pointer_held | A pointer in a tuple. | unsupported expression at `ptr.from_ref x` |
| pointer_unnamed | A pointer to a value without a name. | unsupported expression at `(u32 3)` |

The checker accepts all of them. The evaluator gives the same values and logs, and
`value 4294967298` and `value 6` for pointer_wide and pointer_held. The run of
pointer_unnamed ends there as invalid, since the place ended before the access.
