# Turns of tasks in native code

A task that calls [`give_turn`](../elaborate/host.md) pauses, in the order that the
[evaluator](../interpret/ownership.md#turns-of-tasks) has too. A unit without
`give_turn` has none of what follows, and neither has a function that never pauses.

## Functions that pause

S0 cannot leave a function in its middle. So a function that calls `give_turn`, itself
or through others, may give the status 3 and a frame instead of its value. The frame is
a block of the machine with the variables that the function has bound, the frame of its
callee and the number of the point.

For each point the generator lowers the function once more and keeps what follows the
point. That gives another S0 function, which loads the variables and goes on. The head
of [pauses.lyr](pauses.lyr) shows one, and [resumes.lyr](resumes.lyr) writes them.
`resume` finds the function by the number in the frame. A call that ends a body gives
the frame of its callee on, so a loop of tail calls pauses in constant space.

A long function without a pause goes on in [parts](parts.lyr). One that may pause does
not, since its points name its own variables, so it meets the limit on frame words.

Which functions pause is known once all of them have their types: `settle_pauses`
spreads it from the callees to the callers.

## Tasks that pause

Where a task or the body of a scope may pause, the order of the tasks is known only at
run time. So the tasks of all scopes of that function lie in the machine, and
[tasks.lyr](tasks.lyr) writes the queue that runs them. A `fork` makes a frame that
starts the task. While a task runs, it has the provider that it selected and the handler
around the scope. Unlike any other task, it may take an owner.

If a task fails, each frame that is left goes on with a failure that no `attempt`
catches, in the order of the forks. So it drops what it holds as after any other
failure.

## What is unsupported

A pause is an unsupported `expression`

- while the function has a local provider or a handler of its own open, since their
  records nest in the machine,
- in the code of a handler,
- in a child of `join` or `race` that is no task,
- in a task that has a scope of its own with a pause.

An await in an arm, an `attempt` or a handler of a task that no earlier await took is
unsupported too, also where a queue without pauses would have run the task by then.
