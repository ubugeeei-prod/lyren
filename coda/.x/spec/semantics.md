# Coda execution and validation

[Wire v0](../../README.md) · [Wire v1](../../graph/README.md) ·
[Cases](../tests/semantics.jsonl)

This contract is independent of a source language. The scalar fragment
defines Wire v0, and version 1 adds a graph of blocks. The rules for memory
are requirements for a later version. No reader accepts them yet.

## Scalar execution

Validate the entire module first. Invoke an export at its declared arity.
Values are elements of the integers modulo 2^32. Signed wire literals
map to residues. Compare return bits without host signed overflow.
A frame consists of function, next instruction index and an ordered
vector initially containing arguments. A stack also records suspended
caller frames. Each transition takes exactly one of the following steps.

* Constant appends its residue. Add, sub and mul append the corresponding
  residue on the two indexed operands. Advance the instruction index.
* Call snapshots argument values in operand order, advances and suspends
  the caller, then pushes a fresh callee frame. There is no implicit
  continuation value in the module.
* At end of block select the return index. Pop and append to the waiting
  caller, or finish with the selected value at the outermost return.

Every listed instruction runs, even when its result is unused. A recursive
cycle can diverge. A fuel stop, host stack exhaustion or engine limit is
inconclusive for mathematical divergence. A bounded interpreter charges
one unit before each transition, including return. Entry setup costs zero.
A verifier rejection precedes execution and has no trace.

## Version 1

The [form of Wire v1](../../graph/README.md) says which modules are valid.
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
  become values of the caller in their order.
* A return takes its operands and leaves the frame. The outermost return
  finishes the run with them.
* A tail call takes its operands, leaves the frame and starts the callee in
  its place. It uses no room that the frame did not already have.
* A jump takes all operands of its edge before it defines any input of the
  target, also on an edge that leads back to its own block. A switch
  compares its word with each case, then takes exactly one edge.
* A trap ends the run.

A block that runs again defines its values again. Dominance ensures that no
operand refers to a value of an earlier pass that this pass has not
defined. A bounded interpreter charges one unit before each transition, so
an instruction costs one unit and so does the ending of a block. A run that
stops for lack of fuel or room is inconclusive.

### Traps and order

The transitions of a run have one total order, that of the instructions
along the path taken. A trap comes after everything before it and prevents
everything after it. An instruction that can neither trap nor call may move
to any place where its operands exist. A trap keeps its place among the
calls, because a call may diverge or have an effect, and among the other
traps. No run records why or where it trapped yet, and [whether a program
may ever tell](../../optimizations/order.md#questions) is an open question,
so no pass relies on the answer. A pass may not add a trap to a path or
remove one that can happen. The same will hold for each memory access and
each effect that a later version adds.

No instruction is undefined for some input. A form that would let a pass
assume something is not part of any version: an operation that promises not
to overflow, a value that poisons its users, a pointer that promises not to
alias or an ending that promises not to be reached. A pass gets such
knowledge from the module itself or from a fact that the verifier checks
again. Without either, the check stays in the program.

A guess is an ordinary branch. The path for the wrong guess is the original
code, so the program means the same if the guess is always wrong.

## Memory

This section lists requirements for a later version.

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
as a proof. Keep evidence outside emitted programs. Wire v0 verification
alone establishes none of the future lowering claims.
