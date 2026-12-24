# Resource contracts and cost queries

[30 · Checked execution and the built-in interpreter](30-execution.md) · [Contents](README.md) · [32 · Implementation and compatibility](32-toolchain.md)

A resource contract is an ordinary checked family over inputs, target,
execution phase and exit. Bind it using the [interface metadata](18-interfaces.md)
for a subject. Use natural bounds, explicit infinity or unknown. Unknown
is lack of evidence. It cannot discharge any finite guarantee. Keep
allocation calls, requested bytes, resident bytes, frame size, peak stack,
work and suspensions separate. A row specifies what a computation may
request. A bound limits quantities. Neither implies the other.

## Composition

Carry a summary for construction, invocation, each suspension, completion
and cleanup. Include hidden calls, retained values, implicit glue and
every reachable exit. Count attempted allocations, including failed ones,
separately from successful reservations. Count arena reservations even
when the general heap is absent. Use exact natural arithmetic for analysis.
Never wrap a budget or treat an exhausted analysis as success.

* For sequential paths add work and call counts. For live memory track
  entry-relative high water H and signed net change D. Compose A then B
  as D = Da + Db and H = max(Ha, Da + Hb). Account for ownership passed
  out. A move does not release storage. Count the same physical region
  once, tracking its internal usage separately.
* At a choice include the condition and take componentwise upper bounds
  over feasible paths. Keep path correlations when needed for a proof.
  At a parallel join add overlapping live requirements unless disjoint
  lifetimes are proved. Include scheduler storage and cancellation cleanup.
* For bounded iteration use a checked invariant and induction on the
  remaining count. A decrease alone proves no numeric stack bound.
  Recursion needs a recurrence or certified stack reuse. Include live
  caller frames, target saves, outgoing arguments, alignment, interrupt
  nesting and helper code. A suspended frame belongs to its storage
  provider. Charge the active poll stack separately.
* Abstract calls use the published worst case. At substitution check all
  bounds, invocation counts, exit and alias assumptions. For unbounded
  dispatch or missing foreign summaries propagate unknown. Count failed
  retries and the last cleanup. No deadline implies a hard CPU bound.

For a four-element traversal with callback cost at most two requests,
eight bounds callback requests. Proving zero additionally requires checking
the traversal, captured state and result sink. A caller retaining 32 bytes
while a child uses 48 needs 80. Releasing the 32 first lowers the peak to
48. Never use an average for a hard limit.

## Resource boundaries

State a guarantee at an observable boundary. For example, after cancellation
and its cleanup, which payloads may still be live, which storage may still
be reserved, and how much stack can getting there consume? Use the same
[interface contracts](18-interfaces.md#interface-contracts) for all exits.
No new binder, effect or allocator is required.

### Retention and discharge

For each exit distinguish the identities of incoming resources, newly
acquired resources and permitted transfers. Identify the receiving owner
by a result, argument, provider or declared longer-lived service. Apply
the following checks after the cleanup for that exit.

1. Track a required action by its original identity through moves, captured
   environments, tasks and partial initialization. One path may discharge
   it once or transfer it once to a recipient whose contract accepts the
   duty. An action due here cannot be forwarded. A raw address, a reachable
   object or an extra reference count proves no discharge. Never cancel a
   missing release against an unrelated allocation of equal size.
2. Distinguish payload lifetime, control storage, and provider reservations.
   State a zero-retention requirement as a zero bound on outstanding units
   of the selected class in the selected scope after permitted transfers.
   Count units even for zero-sized payloads. Count all associated physical
   bytes in the enclosing budget, including transferred or stranded bytes.
   A zero payload count need not imply a zero byte count.
3. For diagnostics, start at live external owners, including delayed cleanup
   and scheduler roots. Follow strong ownership edges to classify live
   payloads. Report reachable retention and stranded payloads separately.
   A weak handle can retain control storage but cannot reach a payload.
   Report due actions independently of reachability. A reachable cache
   exceeds a zero-retention contract unless explicitly allowed or drained.
4. Without a reclamation requirement an ordinary counted cycle may remain
   allocated. Keep charging it. Never assume that leaving lexical scope
   destroys it. A cycle concealing a required action still fails the duty
   check. With a hard bound, unknown retention cannot count as zero. At
   a loop header account for retained resources from earlier iterations.
   Bounding each iteration's new allocations does not bound their sum.

Consider two counted nodes A and B. A owns B. With a strong edge B to A,
removing the last external owner leaves both payloads live. With a weak
edge B to A, releasing the last external owner of A destroys both payloads
when no other roots remain. An external weak handle to A keeps its control
storage. With an external owner of B instead, B and its weak handle survive.
This distinction applies even if the allocator co-locates payload and
control bytes in one reservation.

### Proving reclamation

At a boundary a sufficient certificate for a finite counted subgraph
shows that external strong owners have gone, remaining strong edges
strictly decrease a well-founded rank, and finalization terminates without
reviving or exporting owners. Then some node has no incoming strong edge.
Apply the [last-owner rule](26-destruction.md#storage-obligations) and
repeat on the smaller graph. Include destructor captures, outstanding
callbacks and pending tasks in the argument. For concurrent owners require
a checked quiescence or equivalent synchronization argument.

Check this condition at the promised exit. A temporary strong cycle is
legal when a verified cut runs before loss of the last means to perform
it, including on failure and cancellation. A cut scheduled inside the
unreachable cycle's own finalizer is circular evidence. A different proof
may use a region as the sole owner, with non-owning links forming an
arbitrary graph. End loans, complete payload duties in a valid order and
then reclaim the region. Region reset alone cannot discharge payloads.

Use published summaries at opaque boundaries. Losing proof on one edge
blocks the guarantee for that edge. A boundary guarantee says nothing
about reaching the boundary without a separate progress argument.
Erase checked rank and discharge witnesses. No implicit graph walk,
collector, counter, weak conversion or deferred background work is allowed.

### Stack capacity

Summarize each call site in bytes relative to its entry stack pointer.
Let L be the largest local excursion outside nested calls, K the live
depth at a transfer, and S the callee peak relative to that transfer.
The peak is the maximum of L and every K + S. Include each ABI charge once
on its specified side of the transfer. Sequential children share a maximum
only after their stacks return. Include exceptional continuations, partial
drops, cancellation and recursive destruction even in otherwise iterative
code. Compare the peak with usable capacity inclusively.

For n recursive transfers with constant K, local peak L, leaf peak F and
a subsequent cleanup call of peak C at the same retained depth, use

    S(0)     = F
    S(n + 1) = max(L, K + S(n), K + C)

Thus three transfers keeping eight bytes each, L = 16, F = 12 and C = 64
require 88 bytes. The cleanup occurs after the child returns. A limit of
87 fails. If cleanup instead runs while the child is active, charge it at
the actual nested point. Include permitted simultaneous interrupt frames
on that stack. Check an independent interrupt stack against its own limit.

For mutual recursion solve the inequalities across the whole recursive
component. A finite uniform bound needs a bounded path, verified reuse,
or another proof covering every feasible cycle. Tail position alone gives
no credit. Require evidence in the final image that saves, cleanup, ABI
adaptation and retained borrows permit the claimed reuse. A zero-growth
cycle still charges its largest local peak. Constant stack says nothing
about termination, work or heap use.

A [capacity protocol](30-execution.md#panic-free-safe-code) must decide
before growth, including before touching a new frame. Reserve enough
capacity to report failure and complete already owed cleanup under the
same interrupt assumptions. If remaining capacity equals the checked
requirement, admit the request. Use subtraction after checking the reserve
fits, or equivalent overflow-safe arithmetic. A failed request creates
no callee frame or callee-owned obligation. Effects of already evaluated
arguments stand. Clean them up according to the actual transfer point.
Never use a second fallible growth request as the only failure path.
Without a proved bound or sufficient protocol reject the call. A dynamic
check cannot establish a promise to complete within a fixed budget.

[Reference observations](../tests/models.md#resource-models) distinguish
counted retention and discharge, peak composition and exact capacity.

## Validation and display

Turn hard requirements into proof obligations at specialization. Validate
physical bounds again after final lowering and linking against the actual
target, including frame spills, thunks and [image accounting](36-freestanding.md).
Reject an unmet or unknown bound. No implicit fallback allocation. Keep
semantic no_alloc separate from observed zero allocator calls after
optimization. Lowering may improve a physical bound but cannot legalize
a disallowed source effect. Publish only checked guarantees. Preserve or
strengthen them under substitution and incremental rebuild.

The existing `^?` query and editor hover share one versioned response.
Return the inferred type and effects first. A cost projection names the
phase, target, optimization profile, assumptions, quantity, unit, status,
value and provenance. Status is exact, proved upper bound, estimate,
measurement or unknown. Never replace a guarantee with an estimate.
Measurements require a workload, artifact identity and hardware. Distinguish
a specialized instance from a generic definition and inclusive retained
code from marginal image size. Explain residual dispatch, selected niches,
frame fields, checks removed or retained and the corresponding proof or
blocking obligation. Redact private witnesses across sealed interfaces.

For a sequence retaining 32 bytes across a temporary 48-byte reservation,
a possible semantic preview is

```text
phase           invocation
live bytes      <= 80  proved upper bound
peak stack      unknown  final frame layout pending
cycles          unknown  no measurement
```

Answer from the current snapshot. Never silently trigger a full link or
benchmark on hover. Mark missing backend data unknown. Invalidate results
on affected body, target, feature, evidence, layout, optimization summary
or link changes. Stale or recovery-only estimates cannot justify code
elimination. Keep [optimization evidence](24-layout.md) in build sidecars.
