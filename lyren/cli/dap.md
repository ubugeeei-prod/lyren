# Debugging a program

`lyr dap` serves the [Debug Adapter Protocol](https://microsoft.github.io/debug-adapter-protocol/)
over stdin and stdout for one program of the full dialect. An editor starts it, sets
breakpoints on lines, steps through the program and reads its call stack and locals.
The program runs in the [reference evaluator](../interpret/README.md), as with
`lyr run --interpret`, and never as native code.

`lyr dap` runs what it is asked to launch. `lyr lsp` never runs a program, so the two
are separate commands.

## Connect an editor

`lyr editor setup` [registers the debugger](../editors/README.md#debugging) in Neovim,
Helix, Emacs, VS Code and the editors made from it. Any other client needs the command
`lyr dap` and a launch request with the path to a Lyren source file in `program`.
An ELF or 64-bit little-endian Mach-O header makes the adapter refuse
the launch before choosing a dialect. No breakpoint is verified and
there is no stack to inspect after [that refusal](../../tests/tooling/debugger/native.txt).

These have stopped at a breakpoint, stepped, shown the locals and run to the end on
Linux: Neovim 0.13 with nvim-dap 0.10, Helix 25.07.1, Emacs 29.3 with dape 0.28 and
VS Code 1.151. The [recorded sessions](../../tests/tooling/debugger/README.md) speak the
protocol to `lyr dap` directly.

| Argument of `launch` | Meaning |
| --- | --- |
| `program` | The file with `main`. A relative path starts in the working directory of `lyr dap`. |
| `host` | A [record of the host](../interpret/record.md), as after `--host`. Without one an operation of the host ends the program with N35. |
| `stopOnEntry` | `true` stops before the first step of `main`. |
| `noDebug` | `true` runs the program without a stop. |

## What it answers

| Request | Answer |
| --- | --- |
| `initialize` | The capabilities. Lines and columns count from 1 unless the client says otherwise. `pathFormat` must be `path`. |
| `launch` | Checks the program and sends `initialized`. A finding goes to the client as output, and its first line is the message of the refusal. |
| `setBreakpoints` | For each line whether it has a step, and in which column. Before `launch` there is no such line. A `hitCondition` takes [a number](#hit-counts). A `condition` takes a [boolean expression](#conditions). |
| `configurationDone` | Starts the program. |
| `continue`, `next`, `stepIn`, `stepOut` | Goes on, and a `stopped` event says where it ends unless the program does. |
| `threads`, `stackTrace`, `scopes`, `variables` | One thread, its calls from the innermost out, and one scope of locals for each call. |
| `terminate`, `disconnect` | Ends the program, and the session as well. |
| `evaluate` | The value of the local that `expression` names, in the call of `frameId` or else the innermost one. Anything else is refused. |
| `pause`, `setExceptionBreakpoints` | Accepted without effect. A program stands still or has ended whenever a request arrives. |

Any other request is refused by name. At the end the client gets the output, the exit
status and `terminated`. Main's value, a failure and a limit read as in
[`lyr run --interpret`](../interpret/README.md#reports-for-lyr), with the same status.

## Inspect a value

A local in a `variables` response and the result of `evaluate` give the same
`variablesReference` for the same value. For a nonempty record, array or vec,
pass that number to `variables` to see its fields or its elements, numbered from
zero. A child may have children of its own. A zero reference means there is
nothing to expand, as for an empty array.

The adapter keeps the [trace of the stop](../interpret/stops.md) and asks the
observer for one layer at a time. Expanding a value neither runs the program
again nor gives the client a way to change it. A child reference stays valid
until the program resumes. The [children session](../../tests/tooling/debugger/children.txt)
shows a nested record at two stops.

## Steps

A step is the body of a clause or an arm, an element of a sequence or the body of a
`future`. A stop comes before it runs.

- A breakpoint stops at each step that begins on its line, so a line with two elements
  stops twice. A line on which none begins is not verified.
- A call in last position [takes over the frame](../interpret/calls.md#calls-in-last-position)
  of its caller. `next` and `stepIn` then both stop in the callee, and the caller is no
  longer in the stack.
- `let _ := with defer (e);` is a step where it stands, and `e` is one after the rest
  of the sequence.
- `stepIn` enters the standard library and shows its source.
- Values at build time exist before the program starts, and a top-level value has no
  step.

A name that a later one hides is not among the locals. A function, a future, a task or
a pointer shows as unavailable with that reason, and so does a place that gave its value
away. A value longer than 4,096 bytes ends in `...`.

## Hit counts

A `hitCondition` of `3` passes the first two hits of a breakpoint and stops at the third
and every later one. Anything but a number from 1 on leaves the breakpoint unverified.
Each step of a line counts its own hits, and `setBreakpoints` starts the counts of its
file over. A step that ends on a breakpoint counts as a hit as well. Each passed hit
runs the program again from its start, so a high count makes `continue` slow.

## Conditions

On line 18 of [steps.lyr](../../tests/tooling/debugger/steps.lyr), `n = 2` passes
the call with `n` equal to 3 and stops in the next call. A condition can be a boolean
local, `true`, `false`, an equality (`=`) or a comparison (`<`). Compare booleans for
equality and unsigned decimal integers for equality or order. Either operand may be
a local in the innermost frame or a literal. Calls and field access are outside this
subset.

The adapter checks the condition as a guard in a copy of the source at each step on
the line. A bad guard leaves the line unverified. The running program keeps its own
source and the adapter reads the recorded locals at each hit. If it cannot read a
scalar it reports that on stderr and passes the hit. With both conditions set, every
visit counts and the boolean guard is tested once the hit count reaches its target.
A step can still end on a line whose condition is false.

## How a stop works

A unit and its [record](../interpret/record.md) determine a run completely, so `lyr dap`
keeps no process waiting. It asks the evaluator for a run that passes a number of steps
and stops at the next one that qualifies, and then reports what the program wrote since
the last stop. [stops.md](../interpret/stops.md) has the requests,
[stops.lyr](../interpret/stops.lyr) defines the steps,
[watch.lyr](../interpret/watch.lyr) stops the run and
[stopped.lyr](../interpret/stopped.lyr) prints its frames.

Each message has a process of its own, since the driver frees no memory before it ends.
[dap_state.lyr](dap_state.lyr) keeps the unit, the breakpoints and the last stop in
files in memory. [dap_messages.lyr](dap_messages.lyr) reads and writes messages,
[dap_unit.lyr](dap_unit.lyr) loads the program and finds its lines,
[dap_run.lyr](dap_run.lyr) runs it and [dap.lyr](dap.lyr) answers the requests.
The filter [json_rows](../build/json_rows.lyr) reads the JSON of a request.
It sends the driver a JSON Pointer and the corresponding value for each
leaf. The [Full writer](../std/encoding/quoted/json_output.lyr) escapes
a tilde as `~0` and a slash as `~1` in a member name. Array indices use
decimal digits. For example, the first item of a member named `a/b` has
the path `/a~1b/0`.

## Limits

- A program in S0 is refused.
- The [limits of the evaluator](../interpret/README.md#limits-and-cost) hold: 2,000,000
  steps and 120 levels. A debugged run takes no
  [countdown](../interpret/calls.md#counting-down-in-one-frame) at once, so a program
  close to the limit on steps can reach it, or reach it in another place.
- A message has at most 65,535 bytes. A header without a length ends the session with
  status 1.
- Paths compare as they are written after `.` and `..` are gone. A symbolic link to a
  file is another file.

## Not yet

- Log points on breakpoints.
- `evaluate` of anything but the name of a local.
- `stepBack`. The runs already repeat exactly, so it needs an earlier step to stop at.
- Native stops. A [native origins list](../coda/origins.md#beside-a-program)
  can lack final byte ranges, as it does after linking on macOS. Even an
  exact match for the program digest leaves the source snapshot unverified.
  Adding a comment can move every span while preserving the executable.
  [Source correspondence](../.x/spec/45-inspection.md#source-correspondence)
  requires both checks before mapping an instruction to a line.
