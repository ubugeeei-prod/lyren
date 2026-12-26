# Coda execution and validation

[Wire v1](../../graph/README.md) · [Scenarios](../tests/semantics.jsonl)
[Extension contracts](extensions.md) · [Pending scenarios](../tests/extensions.md)

This contract is independent of a source language. The
[form](../../graph/README.md) of a module says which ones are valid. The rules
for [owned memory](#memory) are requirements for a later version. No reader
accepts them yet.

## Execution

Validate the entire module first, including blocks and functions that
nothing reaches. Every rule below then gives one result or one trap.

A word has 32 or 64 bits and no sign. A frame consists of a function, a
block, the next instruction and the values defined so far. An export is
invoked with one word for each input of its first block. Each transition is
one of the following steps.

* A constant, an operation or a conversion defines its result as the table
  of instructions says and advances. Division and remainder by zero trap.
* A call takes the values of its operands, advances the caller and suspends
  it, then starts the callee in its first block. The results of the callee
  become values of the caller in their order. A call of an [import](../../graph/imports.md)
  runs foreign code in its place.
* A `ref` defines a [reference](../../graph/references.md) to its function. A call or a tail
  call through a reference is one of that function.
* A return takes its operands and leaves the frame. The outermost return
  finishes the run with them.
* A tail call takes its operands, leaves the frame and starts the callee in
  its place. It uses no room that the frame did not already have.
* A jump takes all operands of its edge before it defines any input of the
  target, also on an edge that leads back to its own block. A switch
  compares its word with each case, then takes exactly one edge.
* An action does what the [next section](#actions) says and advances.
* A trap ends the run.

A block that runs again defines its values again. Dominance ensures that no
operand refers to a value of an earlier pass that this pass has not
defined. Every instruction on the way runs, even when nothing uses its result.

### Actions

A run has a memory, an input, an output, a budget and room for frames. Only
actions read or change them. All their operands and results are words of 32
bits, but for the word of `load64` and `store64`, which has 64.

A module says how many pages of 65,536 bytes its memory has, 65,536 at most. When
an export is invoked, every byte is 0 but for those that the [start
data](../../graph/data.md) of the module names. They have the values from there,
as often as an export is invoked. An address is read without a sign and
needs no alignment. `load8` gives the byte there, and `load16`, `load32` and `load64`
give the word of the two, four or eight bytes from there on, the lowest one first. Above
fewer than four bytes the word has zeros. `store8` writes the low byte of its second
operand, `store16` the two low ones, and `store32` and `store64` write all in the same
order. An access traps if one of its bytes lies outside of the memory. The bytes do not go
on at 0 behind the largest address. A store that traps has written nothing.

`copy` takes the address of a target, that of a source and a count. Afterwards the target
has the bytes that the source had before, also where the two overlap. `fill` takes an
address, a word and a count, and writes the low byte of the word that many times. Both trap
if a byte that they would read or write lies outside of the memory, before they change
any. With a count of 0 they change nothing, and an address can be the first one behind the
memory. One further on traps.

`read` takes the next byte of the input and gives it. At the end of the input it
gives -1, as often as it is asked. `write` adds the low byte of its operand to
the output. What a run has written stays there if it traps later.

`send` takes the number of a stream, an address and a count, and gives the stream the
bytes that lie there. It traps like an access if one of them lies outside of the memory,
and with a count of 0 the address can be the first one behind it. What `write` has added
before comes first, also if the stream is another one. The system may take fewer bytes or
none. The result says how many it took, or it is below 0 for an error. Which streams there
are is up to the target.

`stop` ends the run with a status, which is the low byte of its operand. That is neither a
result nor a trap, and the output stays. Nothing behind it runs.

`check` traps if its operand is 0, and otherwise does nothing.

Whoever starts a run gives it a budget of units. `spend` takes the units that it
names. If fewer are left it takes none, and the run ends *exhausted*, which is
neither a result nor a trap. The budget belongs to the program, while the
[fuel](#fuel) of an interpreter is a limit from outside.

A module says how many bytes of room its frames have together. `enter` takes the
bytes that it names, and traps if fewer are left. `leave` gives as many back,
modulo 2^32, and `room` says how many are left. No call and no return changes
the room. A producer whose language limits nested calls puts `enter` and `leave`
where it needs them. They count what that language takes for a frame, not what
the machine code needs. So a call finds no room at the same place in every
form of a program.

### Imports

A run finds the code of all imports of its module before it starts. If one is missing there
is no run, and so no output. A call of an import is an action. It first traps if a range
among its inputs leaves the memory, by the rule of `copy` for a count of 0. The length of a
range and its end are exact numbers, which do not wrap. Foreign code can read and write what
its [reach](../../graph/imports.md#what-a-module-promises) allows, and trap or never come
back. An interpreter without that code gives no answer.

### Fuel

A run may never end. A bounded interpreter charges one unit before each
transition, so an instruction costs one unit and so does the ending of a
block. To start an export costs nothing. A run that stops for lack of fuel or
room is inconclusive. That is no answer to whether it would end. A module that
the verifier refuses has no run at all.

### Traps and order

The transitions of a run have one total order, that of the instructions
along the path taken. A trap comes after everything before it and prevents
everything after it. An instruction that can neither trap nor call and is no
action may move to any place where its operands exist. A trap keeps its place
among the calls, because a call may diverge or have an effect, and among the
other traps. No run records why or where it trapped yet, and [whether a program
may ever tell](../../optimizations/order.md#questions) is an open question,
so no pass relies on the answer. A pass may not add a trap to a path or
remove one that can happen.

Actions keep their order among each other, among the calls and among the traps.
A pass may drop one only if no run can tell. So the results stay the same, and
so do the output, the end of a run and the units that it has spent by then.
Only the [joined charges](#charges) below give up a part of this.

No instruction is undefined for some input. A form that would let a pass
assume something is not part of any version: an operation that promises not
to overflow, a value that poisons its users, a pointer that promises not to
alias or an ending that promises not to be reached. A pass gets such
knowledge from the module itself or from a fact that the verifier checks
again. Without either, the check stays in the program.

A guess is an ordinary branch. The path for the wrong guess is the original
code, so the program means the same if the guess is always wrong.

### Charges

`spend`, `enter` and `leave` are charges. A pass may join two of one kind in a
block, if the sum is at most 2147483647.

- `spend a` and a later `spend b` become `spend a+b` at the place of the first.
  Between them stands no call, nothing that can trap, and no action other than
  `leave` and `room`. The run ends exhausted for the same budgets as before and
  with the same output. It can end before it has paid a, so an exhausted run may
  have spent fewer units. A run with any other end has spent the same.
- `enter a` and a later `enter b` become `enter a+b` at the place of the first.
  Between them stands no call, nothing that can trap, and no action. The run
  traps if less room than a+b is left, as before. Nobody can tell which of the
  two found too little.
- `leave a` and a later `leave b` become `leave a+b` at the place of either one.
  Between them stands no call, no `enter` and no `room`. A trap may stand there,
  since nothing reads the room after the end of a run.

A load or a store may stand between two charges too if a fact or a check in
front of it shows that it cannot trap.

The numbers in a charge belong to the program. An inlined body keeps the `enter`
and the `leave` of its function, which these rules can join with those of the
caller. No pass takes less room for a call than the producer has asked for, and
none changes the room that the module states. Otherwise a program could nest
more calls after a pass, and its result would depend on the optimizer.

## Memory

See [owned state edges and verifier obligations](ownership.md) for F2.

The memory of a module is one row of bytes that every function can reach. A
later version knows who owns which bytes. This section lists what it requires.

State consists of frames, live allocation generations with initialized
byte ranges and access authority, thread events and an external trace.
Memory instructions carry address space, width, alignment, access kind,
required permission and a checked incoming state token. Each step consumes
one state and supplies its successor. Alternative edges transfer the
same state exclusively. Splitting for concurrent access requires certified
disjointness or a shared synchronization protocol. Joining cannot mint
permissions. A token orders effects within a path. Interthread visibility
comes from the named memory profile in the module contract.

Allocation creates a fresh origin even at a reused address. A load checks
liveness, bounds by subtraction, alignment, permission, initialization
and decoding before yielding a value. A store checks writable authority
and encodability before updating exactly its footprint. Free consumes
the matching owner. Failed guards trap before mutation. Unproved raw
preconditions require an explicit checked guard or a declared external
assumption. No implicit poison. Generic clients must specify target byte
order, scalar layouts, synchronization, trap policy and imported effects.
Reject unknown required semantics before optimization.

## Pass obligations

Preserve entry ABI, returns, externally observable memory, traps, calls,
volatile and device events, and divergence. In a nondeterministic profile
each target trace must be admitted by the source and required progress
must survive. Match internal origins up to a lifetime-preserving injection.
Validate every replacement against the module revision, input facts,
target features and memory profile. Recheck structure after rewriting.

For constant folding evaluate the exact operator in its declared width.
Dead instructions require absence of effects, failure and divergence.
Eliminating a load requires the same live origin, interval, decoding,
state and non-observable access, with no intervening invalidation.
Block fusion must preserve parallel edge moves. A register allocation
witness maps each live SSA value to a register or initialized spill at
every boundary. Check simultaneous moves, clobbers, stack alignment and
callee saves. Instruction selection must simulate each transition or a
finite sequence with a decreasing stutter measure. Reject unsupported
target semantics. An optional rejected rewrite retains the last checked
body. A required failed validation blocks publication.

A proof record names the input and output, rule, side conditions,
simulation relation and checker revision. Recompute obligations from
both bodies. Never trust optimizer assertions or count passing samples
as a proof. Keep evidence outside emitted programs. That a module is valid
says nothing about the code that a lowering makes of it.
