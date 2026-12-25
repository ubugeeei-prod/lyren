# Translation validation · 2

[← 15-validation](15-validation.md) · [Contents](README.md) · [16-passes →](16-passes.md)

[Coda Wire alpha](contracts.md#extension-proposal) · “Wire v1” here denotes this proposal · Part 2 of 2

## 7. Resource, ABI, and debug metadata

### 7.1 Resource metadata

The proof record carries the source and target resource contracts and the
cost quantities. The validator checks that every declared bound
(`max_alloc_calls`, `max_alloc_bytes`, `max_stack_bytes`, `max_work`,
`max_ops`, `max_live_heap`, `max_suspensions`) holds for the target. The
resource checker verifies the declared bounds after lowering and after register
allocation. A required resource contract that is not met blocks publication. A
pass may strengthen a bound, never weaken a required one. The validator checks
the parallel composition rule: joined, awaited, and raced child quantities add
to the parent; detached children are bounded by their own contract; `par`
sums; latency is the maximum; stack is per thread. Physical bounds are
validated again after final lowering and linking against the actual target,
including frame spills, thunks, and image accounting. A resource contract is
not a type; it is a function attribute checked by the resource checker.

The cost record names the quantity, unit, status, value, assumptions, target,
optimization profile, and provenance. A measurement is separate from an
estimate and requires a workload, an artifact identity, and hardware. A
guarantee is never replaced with an estimate. A stale or recovery-only
estimate cannot justify code elimination. An unknown quantity cannot
discharge a finite guarantee.

### 7.2 ABI metadata

The proof record carries the entry signature, the calling convention, the
parameter and result order, and the state parameter and result positions. The
state parameter is first and the state result is last for a function with
state effects. The validator checks that the target preserves the entry ABI,
the exported symbol names, the calling convention, the layout of externally
visible types, and the alignment. A pass may not change an exported signature
without a verified compatible wrapper. The internal `coda` convention and the
external `c` convention are separate; a pass may not change one into the
other without an explicit conversion. A tail call must match the caller
signature, and an indirect tail call must check the function reference.

The proof record also carries the v1 feature ABI: the exception object layout,
the personality routine, the landing pad table, the frame unwinding, the
thread entry and thread handle transfer, the future and task poll ABI, the
handler and continuation capture convention, the channel handle ABI, the GC
reference representation and root maps, the dynamic symbol resolution ABI, and
the feature-dispatch checked entry. The validator checks that the target
preserves these conventions and that the state, region, certificate, and
linear handle values are erased from the physical signature. A pass may not
change a feature ABI without a verified compatible wrapper.

### 7.3 Debug metadata

Source maps travel in artifact sections of kind 6 and debug metadata in kind
10, not in the core wire format. The proof record names the span identity of the
input and the output. The validator checks that the spans of the output are
consistent with the source spans: a transformed instruction either maps to
the span of the source instruction or to a span that the pass records as a
new span with a source location. A pass may not drop a span that a debugger
or a source map needs. Layout optimization updates spans consistently. Debug
metadata never affects the executable semantics and is never an input to a
semantic decision. A pass may not read a debug fact as proof of a semantic
property.

A core debug record is part of the module and is preserved by the pass when
the artifact carries it. The validator checks that the record's encoding is
unchanged and that it does not alter execution semantics. A pass may update a
record only with the source-location correspondence; a record that would alter
execution semantics is rejected with V644.

### 7.4 Target, profile, and features

The proof record names the target descriptor identity, the memory profile, and
the feature set. A pass is valid only for the recorded target and profile. A
pass that uses a target-specific operation must record the operation and the
target feature that requires it. A module that uses a feature the target does
not declare is rejected. A pass may not introduce a feature that the module
does not declare. A target descriptor is part of the module identity and of
every cache key.

## 8. Examples

### 8.1 Positive: validated folding

A function has `%a = const i32 2`, `%b = const i32 3`, and
`%c = add %a, %b`. The pass replaces `%c` with `const i32 5`. The proof record
names the input instruction, the output constant, the rule
`fold.const.int.v1`, the side conditions, the relation
`R-value-equivalence-v1`, the checker revision, and the resource bound. The
validator recomputes `add(2, 3) = 5` in width 32, checks that `add` is total,
checks that the result type is `i32`, and checks that every use of `%c` sees
the same value. The verdict is `accepted` and the rewrite is published.

### 8.2 Negative: folding a trapping operation

A function has `%b = const i32 0` and `%c = sdiv %a, %b`. The pass proposes
to fold the instruction. The validator checks O-FOLD-3: the operator is not
total, and the original trap T1 is not preserved in the target. The record is
rejected with the failing side condition. Because the pass is optional, the
original `sdiv` is retained and the pipeline continues. The module remains
verified.

### 8.3 Negative: DCE removing a trapping instruction

A function has an unused `%x = udiv %a, %b`. The pass removes it because the
result is unused. The validator checks O-DCE-1: the instruction can trap with
T1, so it is not trap-free. The removal is rejected. The `udiv` is retained.
The verifier would accept the module either way; the trap behavior would
change, so the rewrite is invalid.

### 8.4 Negative: load elimination across a store

A function loads from a pointer, then stores to an overlapping range, then
loads again. The pass replaces the second load with the first value. The
validator checks O-LOAD-3: an intervening store can alter the bytes. The
rewrite is rejected. A pass that claims the store is disjoint must supply a
certificate or a proved side condition; the record without one is rejected.

### 8.5 Negative: inline duplicating a trap

A pass inlines a call that appears in a loop and duplicates the callee body
at two call sites, each of which can trap. The validator checks O-INL-6: a
call with a trap is not duplicated. The rewrite is rejected unless the pass
proves that the duplicated trap is unreachable at one of the sites. The
rejection is recorded with the failing obligation.

### 8.6 Negative: register allocation clobber

A register allocation witness maps two live values to the same register
without a simultaneous move that preserves both. The validator checks
O-REG-2: a register is clobbered before its last use. The witness is rejected.
The pass must retry with a different allocation or retain the last checked
body. A required register-allocation pass that cannot produce a valid witness
blocks publication.

### 8.7 Negative: instruction selection trap mismatch

Instruction selection replaces a checked access with a target load that does
not preserve the T4 bounds trap. The validator checks O-ISEL-2: an input that
trapped now reads a byte outside. The rewrite is rejected. A sequence that traps
for the same inputs at the same place among the events is valid even if it
reports another code (ADR-071).

### 8.8 Negative: reachability removing a reachable block

A pass removes a block that is the target of a conditional branch from a
reachable block. The validator checks O-REACH-1 and O-REACH-2: the block is
reachable and a remaining edge targets it. The rewrite is rejected. The block
is retained.

### 8.9 Positive: block fusion with parallel moves

A predecessor has a single successor and the successor has a single
predecessor. The edge binding is a swap of two block parameters. The pass
fuses the blocks using a parallel move that snapshots both operands before
assigning either. The validator checks O-FUSE-2: the simultaneous assignment
is preserved. The rewrite is accepted. A fusion that assigns sequentially and
loses one operand is rejected by the same obligation.

### 8.10 Parallel composition bound

A rewrite moves a computation from a sequential call into a child task. The
source bound is the sequential sum of the parent and the callee; the target
bound is the parallel sum of the parent and the child, with latency the
maximum and stack per thread. The validator checks O-FEAT-11: the work,
operation, allocation, suspension, copy, and live-heap quantities add, and the
target does not weaken the parent's contract. A rewrite that omits the child's
quantities from the parent's joined bound is rejected.

### 8.11 Rejected cleanup duplication

An `inline` pass inlines a callee that runs cleanup on both its normal and its
failure path. The rewrite duplicates the cleanup call on the merged path. The
validator checks O-FEAT-10 and O-INL-9: cleanup must run exactly once on every
path. The rewrite is rejected, and the original call is retained.

### 8.12 Rejected GC barrier removal

A pass removes a `gc_barrier` because the barrier result is unused. The
validator checks O-FEAT-7: a store of a GC reference into a GC origin precedes
the barrier in the same block with no intervening safepoint, and the barrier
contract requires the barrier. The rewrite is rejected.

### 8.13 Rejected continuation duplication

A pass specializes a handler clause and duplicates a `resume` on two paths.
The validator checks O-FEAT-5: the continuation is one-shot and must be
consumed exactly once on every path. The rewrite is rejected. A specialization
that consumes the continuation exactly once on each path and preserves the
handler row is accepted.

### 8.14 Data race and uncaught outcomes

A rewrite removes a channel transfer that supplied a happens-before edge
between two writes. The validator checks O-FEAT-3: the target introduces a
data race that the source did not admit. The rewrite is rejected. A rewrite
that preserves the transfer and the uncaught failure or exception outcome is
accepted; the target's observation must match the source's
`UncaughtFailure(tag, value)`, `UncaughtException(tag, value)`, or
`InvalidExecution(data_race)` as the case requires.

### 8.15 Feature test folding

A pass folds `feature_test @f` to a constant. The validator checks O-FEAT-8:
the target descriptor fixes the feature for the whole program and the folded
constant equals the target-fixed value. If the target admits multiple feature
variants, the test and its guarded call remain; a fold that assumes the host
feature is rejected.
