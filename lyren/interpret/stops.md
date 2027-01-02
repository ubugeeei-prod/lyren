# Stops for a debugger

[`lyr dap`](../cli/dap.md) runs a unit with request `B`. Words of four bytes follow the
letter, the low one first: how many points the run passes before it may stop, how deep
in calls it stops at any point, the number of marks and the place of each. The image and
what else `P` takes come next. [stops.lyr](stops.lyr) says what a point is. Deeper in
calls only a point with a mark stops the run. It then writes its trace and its bindings
at once and unwinds. The observer prints what the program wrote so far, a NUL and the
rows that [stopped.lyr](stopped.lyr) describes. If the run ended before it stopped, it
prints what `P` does.

For each nonempty record or array, the observer appends a key to the local row.
The key names the record in this trace's value table. The adapter keeps it private
and gives the client a reference valid for this stop. To expand it, the adapter
sends the observer `V`, the key as a little-endian word and the saved trace starting
with `B`. The observer follows the checked value's field list or element storage
and prints one local row per child. Nested values can supply keys in turn.

The observer alone answers request `W`, a tree without a trace, with the start and the
end of each point, one a line. Any point of a run is among them.

The table of a stop hangs from a word that every run has, so no other request takes a
step or a value for it. With `B` each round of a
[countdown](calls.md#counting-down-in-one-frame) runs on its own, so that each can stop.

## What other runs pay

A run without a debugger reads that word once for each call, body and element of a
sequence. On x86-64 Linux with Coda that is 0.0 to 0.6 % more instructions, which
cachegrind counted for the programs of the [execution
suite](../../tests/compiler/execution/README.md) that end at a limit: 0.2 % for
`call_budget`, whose steps are all calls. A small program takes about 450 more in all.

`enter_frame` has to stay light enough for [Coda to write it into
`call_chosen`](../../coda/graph/embed.md), as its only call there. Two more instructions
in it undid that once and cost `call_budget` 1.6 %. So `enter_scope_call` asks for a
debugger together with the scopes of tasks, and [watch.lyr](watch.lyr) has the rest.
