# Coda execution and validation

[Wire v0](../../README.md) · [Cases](../tests/semantics.jsonl)

This contract is independent of a source language. The scalar fragment
defines current Wire v0. The graph and memory rules are requirements for
the next internal representation. They grant no new v0 encodings.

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

## Graph extension

Use typed block parameters and explicit terminal edges. Check all blocks,
including dead ones. Require one entry with no incoming edges, one
terminator per block, fresh SSA definitions and exact edge arity and
types. Ordinary uses require strict prior definition in the same block
or dominance from another block. Cross-block uses in entry-unreachable
regions require explicit parameter passing. Snapshot all edge operands
before assigning any successor parameters, including loop back edges.
A conditional consumes a Boolean. Only the selected edge runs. Calls,
returns, checked traps and divergent runs remain distinguishable.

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
