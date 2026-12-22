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
