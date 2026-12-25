# Programs of futures and tasks

The [value programs](values.md) of what the generator's guide says about
[futures, tasks and joins](../../../lyren/generate/lowering.md), and what the checker
and the evaluator say of them.

| Program | Shows | Observed |
| --- | --- | --- |
| future_applied | Futures that hold a function value, one of which gives it. | `value 35` |
| future_widths | A future that holds a `u8`, both words of a `u64`, a text and an option. | `log made`, `log k=44`, then `value 5000000001` |
| future_provider | The box of a future comes from the provider around the await, here the heap. | `r+2 heap+1 heap-1 r-2`, then `value 3` |
| future_failure | A failed request inside a future drops the caller's box. | `r+5 heap+6 r!7 heap-6 r-5`, then `value 7` |
| future_tail | 100,000 awaits that end their bodies. | `value 100000` |
| future_module | A declaration named `future`. | `value 4` |
| future_wide | A function returns a future that holds two words. | `value 3` |
| future_float | Futures that hold an `f64` and an `f32`, whose zero keeps its sign. | logs `kept`, then `value 0x1.999999999999ap-4` |
| future_spread | A function returns one that holds nine words. | `log 140`, then `value 5000000000` |
| future_choice | A match whose arms give two futures. | unsupported expression at the second |
| future_owner | A future that names an owned tree. | unsupported expression at `t` |
| future_join | `join` of two futures. | `value 7` |
| future_open | A numeral whose type only the await tells. | unsupported expression at `(future 255).await` |
| future_options | The same in the options of an array, whose elements are a `fin`. | unsupported expression at `(future [some 1, some 2]).await` |
| task_order | Tasks that an await runs, and one that the end of the scope does. | `log start`, `log forked`, `log a`, `log b`, `log body`, `log c`, then `value 34` |
| task_held | Tasks that hold a number and a text, one with a scope of its own, and an inner scope that awaits a task of the outer one. | `value (71, ("k", 5))` |
| task_failed | A task that fails, so the next one never starts. | `log body`, `log a`, `log b`, then `value err 7` |
| task_arm | An await in an arm. | unsupported expression at `a.await` |
| task_owned | A task that gives a list. | unsupported expression at `future` |
| task_outlives | A task as the value of its scope. | rejected region at `with` |
| task_alone | A fork without a scope. | unsupported handler at `fork` |
| join_order | Joins of two futures, of a join, of one future and of none. | `log made`, `log a`, `log b`, then `value ((6, ("k", true)), (1, (2, ())), (3,), ())` |
| join_tasks | A join of two tasks and a future. | `log a` to `log e`, then `value ((2, 1, 4), 3)` |
| join_failed | A child that fails, so the next one never starts. | `log a`, `log b`, then `value err 7` |
| race_first | The first child of a race wins, and a task that loses still runs in its scope. | `log a`, `log d`, `log e`, `log c`, then `value (1, 4)` |
| race_numeral | A numeral whose type another child tells. | unsupported expression at `race` |
| join_arm | Two arms that give joins. | unsupported expression at the first `join` |
| join_returned | A function that gives a join. | unsupported expression at `join` |
| join_owned | A child that gives a list. | unsupported expression at `join` |

The checker accepts every future program but future_failure, whose handler it
leaves unsupported. The evaluator gives the same values and logs. It gives 6, 1
and 7 for future_choice, owner and join, reaches limit 7 at future_tail and
leaves future_open unsupported.

It accepts task_order, task_held, task_failed, join_order, join_tasks, join_failed and
race_first, whose runs give the same values and logs, and also task_arm, task_owned,
race_numeral, join_arm, join_returned and join_owned, whose verdicts are the
generator's own. It rejects task_outlives at the same offset and leaves task_alone
unsupported.
