# Tasks in tuples in WASI commands

[Commands of WASI](command.md#timers)

An [unused future](../../tests/compiler/wasm/command/interlude.lyr)
stays cold and contributes no delay. A command can take
[tasks out of a tuple](../../tests/compiler/wasm/command/packed.lyr)
and await them in sequence or
[inside a competing child](../../tests/compiler/wasm/command/indirect.lyr).
Follow each single-use alias of a tuple literal to a plain destructuring
binding in the same block. Evaluate ordinary fields from left to right
at construction, even those bound to `_`. A saved task keeps its original
captures and starts at the await. In the
[timer example](../../tests/compiler/wasm/command/packed_group.lyr) the host
waits for 1, 2, 7 and 4 nanoseconds before the race starts. Its next wait
is 3, when the deadline beats the join of 5 and 6.

[Each owned field](future_bindings.lyr) gets a drop entry as soon as its
value is ready. If a later field fails, only the initialized prefix drops,
in reverse order. Moving the whole tuple transfers those entries together.
At unpacking, the named owners move to their bindings. A field bound to
[`_`](../../tests/compiler/wasm/command/nested_capture.lyr) stays live until
the end of the scope and drops after the named fields. The
[failure cases](../../tests/compiler/wasm/command/owned_group.lyr) check the
[release order](../../tests/compiler/wasm/command/tuples.mjs) at each step.

A [named helper](../../tests/compiler/wasm/command/wrapped_group.lyr) with
one unguarded clause can return its arguments alongside computed fields.
Pass arguments by value. Each task must appear exactly once in the returned
tuple. An owner can move into one field or stay behind. A scalar, a text
view (`str`) or unit can appear several times or stay behind. In the
[repeated label](../../tests/compiler/wasm/command/repeated_label.lyr)
example the caller reads one view before a race and the other after it.
The title runs once and the two unit fields cost one wait.

Save the arguments in call order before binding the parameters. Extra fields
can be numbers, plain text literals or unit. Before moving the owners,
the helper can [call functions](../../tests/compiler/wasm/command/logged_group.lyr)
on literals and copied scalars. Read the
[saved delay](../../tests/compiler/wasm/command/dependent_group.lyr) each
time the parameter occurs. Its argument runs only once. The helper can
[add, subtract or multiply](../../tests/compiler/wasm/command/computed_group.lyr)
these values in a call. Operands can themselves call named functions
returning scalars. Evaluate each call once in source order. In the
example the two inner waits take 4 and 2 nanoseconds, then the outer
wait takes 16. The join stays cold throughout all three waits.

The helper can [bind a scalar](../../tests/compiler/wasm/command/sequenced_group.lyr)
before the tuple or inside an operand. Each block runs in order, including
calls whose result goes to `_`. The left operand's local `n` is 5. The
right operand still waits for the original 2, then returns 3. The outer
wait takes 8. Evaluate the result fields from left to right while the
parameters are still in scope. In `advance`, the first field waits for 4
and the last waits for 5 even though the caller discards it.
[Check the inputs](future_inputs.lyr) before lowering any of the helper's
steps in the caller.

A field can [make an owned string](../../tests/compiler/wasm/command/fresh_group.lyr)
by calling a function or taking the last local of a block. A failure in the
call leaves the field uninitialized. If the next field fails, the partial
tuple drops the string. On success the caller can read it after a race.
In [two dials](../../tests/compiler/wasm/command/wrapped_dials.lyr), a nested
block moves `label` to `message` before either lookup starts. The timeout
child can use that string even after the other child has retried a dial.

A helper may also [bind strings](../../tests/compiler/wasm/command/local_group.lyr)
before it builds the tuple. Here the argument `message` moves to `first`,
then to `saved`, then into the first field. Each move disarms the previous
owner. The helper passes `local` to `length` by reference. On return, drop
the remaining locals before the arguments, both in reverse order.
The caller allocates another string and checks the
contents of `saved` after a wait. Keeping either 10,000-byte string across
all 7,001 iterations would exhaust the command heap.

[Text interpolation](../../tests/compiler/wasm/command/interpolated_group.lyr)
evaluates holes once, left to right, borrowing text operands. After waits of
2, 3 and 4 nanoseconds the race starts. Either winner leaves `wait 3/4` intact.
Scan all [holes](../../tests/compiler/wasm/command/interpolated_dials.lyr) for
[saved tasks](../../tests/compiler/wasm/command/saved_holes.lyr) and socket waits.

In the [TCP example](../../tests/compiler/wasm/command/reserved.lyr)
`prepare` logs the label and converts 3 ticks to a delay of 30 nanoseconds.
Its second field calls `announce` to log and return the delay. The caller
waits for the full delay before either DNS lookup, even if the host wakes
the timer early.

The helper may also [lend text](../../tests/compiler/wasm/command/borrowed_group.lyr)
to `log`, `print`, `println` or a function taking `ref string`. Both an
implicit loan and an explicit `ref` keep the message live. The middle field
calls `say` even though the caller ignores its result. The last field then
takes the message. No later field may use it.
The [drop test](../../tests/compiler/wasm/command/wrapped_owners.lyr)
checks failure in the last argument, in a nested reader and after the
return. Only the reader's own signature allows the loan.

On success, drop the [owners left behind](../../tests/compiler/wasm/command/kept_owner.lyr)
in reverse acquisition order before the caller resumes. In this example,
tokens 3 and 1 close before `back`. Token 2 travels with the task and closes
in the caller. Failure before the tuple closes tokens 3, 2, 1 in that order.
If the last field fails, token 2 already belongs to the partial tuple.
It closes first, followed by tokens 3 and 1.

A helper can [return a child inside a pair](../../tests/compiler/wasm/command/lifted.lyr).
The child stays cold until the join starts, then resumes after each of its delays.
When the helper also creates a sibling with its own capture, the compiler
[asks for rounds](../../tests/compiler/coda/next/timer_refusals.txt) at the await
so the helper's effects are preserved.
