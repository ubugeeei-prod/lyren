# Pass interface · 2

[← 16-passes](16-passes.md) · [Contents](README.md) · [17-wire →](17-wire.md)

[Extension proposal](contracts.md#extension-proposal) · “Wire v1” here denotes the proposed format · Part 2 of 2

## 10. Examples

### 10.1 Accepted folding with a proof record

A function contains `%c = add %a, %b` where `%a = const i32 2` and
`%b = const i32 3`. The `fold-constants` pass computes the exact result `5`
in the declared width 32 and replaces the instruction with `const i32 5`.
The proof record names the input instruction, the output constant, the rule
`fold.const.int.v1`, the side condition that both operands are constants and
the instruction is total, the relation `R-value-equivalence-v1`, and the
checker revision. The validator recomputes the operator on both bodies and
confirms that every use of `%c` sees the same value and that no trap or effect
changed. The pass reports `accepted`, `folded_count 1`, and the budget used.

### 10.2 Rejected optional folding

A function contains `%c = sdiv %a, %b` with `%b = const i32 0`. The operator
is not total for the constant operand, and the rule's side condition that the
divisor is nonzero fails. The pass rejects the rewrite, retains the original
`sdiv`, and reports `rejected` with the failing side condition. Because the
pass is optional, the module remains verified and the pipeline continues. The
verifier still accepts the module: the division by zero is a run-time T1,
not a verifier error.

### 10.3 Rejected required instruction selection

A function uses an operation that the target descriptor does not support.
The `instruction-selection` pass cannot produce a target sequence that
simulates the transition, and the validator reports that the target semantics
are unsupported. Because `instruction-selection` is required in the default
profile, publication is blocked and the pipeline stops with the pass, the
rule, and the failed obligation. No code artifact is published.

### 10.4 Cache reuse after an unrelated edit

A one-function edit changes the body of a function that no caller observes.
The cache key of an unchanged function is the same because its body identity,
target, features, options, budget, and resolved call indices are unchanged.
The unchanged function's cached result is reused byte-identically. The edited
function is recompiled and revalidated. The pipeline's dependency
observations record the edited body and the unchanged query identity. A cold
build produces the same bytes as the warm build.

### 10.5 Accepted parallel composition

A function executes two child tasks and awaits both. The cost model sums the
two children's `work_units`, `operations`, `copy_bytes`, `suspensions`,
allocation calls, allocation bytes, and live-heap high-water, and takes the
maximum latency. The stack is per thread. The resource checker checks the
summed quantities against the parent's contract. A pass that removes one
child's work because its result is unused is rejected: the child's effects,
cleanup, or synchronization are observable.

### 10.6 Rejected cleanup removal

A `dce` candidate is a cleanup call with no used result. The pass proposes to
remove it because the result is unused. The validator checks that the call has
a state or control effect and that it is a cleanup path; the removal is
rejected. The cleanup remains, and the exactly-once obligation is preserved.
The same rule applies to a cancellation checkpoint, a GC barrier, a GC
safepoint, a handler scope removal, a region join, and an exception landing
pad.

### 10.7 Rejected GC barrier removal

A pass proposes to remove a `gc_barrier` because the barrier result is not
used. The validator checks that a store of a GC reference into a GC origin
precedes the barrier in the same block with no intervening safepoint; the
removal would leave the barrier contract incomplete. The rewrite is rejected
with the failing obligation. The root and barrier contract is preserved.

### 10.8 Accepted handler specialization

An `inline` pass specializes a handler implementation at a call site. The
validator checks that the handler scope is installed and removed exactly once,
that the continuation is consumed exactly once by `resume` or `abort`, and
that the handler stack and effect row are preserved. The rewrite is accepted
only when the handler row is explicit in the caller's ambient row. A
specialization that duplicates a continuation or drops a handler scope is
rejected.

### 10.9 Feature test folding

A pass folds `feature_test @f` to a constant only when the target descriptor
fixes the feature for the whole program. When the target admits multiple
feature variants, the test and its guarded call remain. The validator checks
that the folded constant equals the target-fixed value and that the guarded
call is not removed when the feature is not fixed. A fold that assumes the
host feature is rejected.
