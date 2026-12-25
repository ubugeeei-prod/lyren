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
| future_owner | A future that takes an owned tree. | `value 1` |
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
| turn_arms | Tasks that pause in the arms of a match. | `log a`, `log c`, `log b`, `log a`, `log b`, `log x`, then `value (12, 7, 10)` |
| turn_words | Frames and results of several words, and pauses between two functions that call each other. | `value ((20000000000, "t", 5000000000), 8, 4, 98)` |
| turn_scopes | A scope in the body of another one, both of which pause. | `log in`, `log b1`, `log b2`, `log six`, `log end`, then `value 10` |
| turn_owners | A failure that ends two tasks at a pause within two attempts, and a run whose attempts catch failures after a pause. | `value (9, 11)`, and no live array |
| turn_provider | Each task keeps the provider that it installed over a pause. | `low+1 heap+5 log a low-1 heap+6 heap-6 heap-5`, then `value 3` |
| turn_refused | A request that fails after a pause ends the other task at its own. | `low+1 heap+5 log a low!7 low-1 heap-5`, then `fail oom` |
| turn_operand | A pause while an operand waits. | `log a`, `log b`, `log c`, then `value (5, 2)` |
| turn_table | Tasks that read a constant table between pauses. | `value 97152` |
| turn_times | Tasks and children that wait for times. | `log d`, `log b`, `log c`, `log fast`, `log body`, `log a`, then `value 670`, and no live block |
| turn_arena | A pause while a local provider is open. | unsupported expression at `give_turn` |
| turn_race | Children of a race that pause. The second one is done first. | `log b`, `log c`, `log a`, `log b`, then `value 2` |
| turn_join | Children of a join that pause, with results of several words, in a task and in the body. | `log x`, `log w1`, `log body`, `log w2`, then `value (((15000000000, "t", 5000000000), 4), 1, 9)` |
| turn_joins_failed | A failure of a child, then of a task, that ends the paused children of a join. | `value (9, 8)`, and no live array |
| turn_child_provider | Each child keeps the provider that it installed over a pause. | `low+1 heap+5 log a low-1 heap+6 heap-6 heap-5`, then `value 3` |
| turn_race_tasks | A race of tasks that pause. | unsupported expression at `race` |
| turn_join_nested | A child of a join that is a join itself and pauses. | unsupported expression at `join` |
| turn_nested | A task with a scope whose task pauses. | unsupported expression at `fork` |
| join_order | Joins of two futures, of a join, of one future and of none. | `log made`, `log a`, `log b`, then `value ((6, ("k", true)), (1, (2, ())), (3,), ())` |
| join_tasks | A join of two tasks and a future. | `log a` to `log e`, then `value ((2, 1, 4), 3)` |
| join_failed | A child that fails, so the next one never starts. | `log a`, `log b`, then `value err 7` |
| race_first | The first child of a race wins, and a task that loses still runs in its scope. | `log a`, `log d`, `log e`, `log c`, then `value (1, 4)` |
| race_numeral | A numeral whose type another child tells. | unsupported expression at `race` |
| join_arm | Two arms that give joins. | unsupported expression at the first `join` |
| join_returned | A function that gives a join. | unsupported expression at `join` |
| join_owned | A child that gives a list. | unsupported expression at `join` |

The checker accepts every future program. The evaluator gives the same values and
logs. It gives 6 for future_choice, reaches limit 7 at
future_tail and leaves future_open unsupported.

It accepts task_order, task_held, task_failed, join_order, join_tasks, join_failed and
race_first, whose runs give the same values and logs, and also task_arm, task_owned,
race_numeral, join_arm, join_returned and join_owned, whose verdicts are the
generator's own. It rejects task_outlives at the same offset and leaves task_alone
unsupported.

It accepts every turn program. It gives the same values and logs for turn_arms,
turn_words, turn_scopes, turn_table, turn_times, turn_race, turn_join and turn_joins_failed, and 6
for turn_join_nested. An attempt, a provider and an operand around a pause are
unsupported there, and so are turn_arena, turn_race_tasks and turn_nested.
