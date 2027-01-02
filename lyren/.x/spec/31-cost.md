# Resource contracts and cost queries

[30 · Checked execution and the built-in interpreter](30-execution.md) · [Contents](README.md) · [32 · Implementation and compatibility](32-toolchain.md)

A resource contract is an ordinary checked family over inputs, target,
execution phase and exit. Bind it using the [interface metadata](18-interfaces.md)
for a subject. Use natural bounds, explicit infinity or unknown. Unknown
is lack of evidence. It cannot discharge any finite guarantee. Keep
allocation calls, requested bytes, resident bytes, frame size, peak stack,
work and suspensions separate. A row specifies what a computation may
request. A bound limits quantities. Neither implies the other.

## Writing a contract

A contract has the field `cost` in the [metadata of its subject](18-interfaces.md#interface-contracts).
It is a pure, total function of the inputs of the subject and gives a product of bounds:

```lyren
let map_contract := (
  subject := map,
  cost    :=
    | f xs -> (
      requests := vec.len xs * (cost f xs[_]).requests,
      live     := vec.len xs * mem.size_of u32,
    ),
)
```

| Quantity | Counts |
| --- | --- |
| `requests` | Attempted requests to a provider, also refused ones and those of an arena |
| `reserved` | Bytes of these requests together |
| `live` | The high water of reserved bytes, relative to the entry |
| `retained` | Reserved bytes that are left behind at the exit, with those that the result owns |
| `frame` | Bytes of the frame of the subject alone |
| `stack` | The [peak of the stack](#stack-capacity), with everything that it calls |
| `work` | Steps in units of Coda |
| `stops` | Points at which it may suspend |

* A bound is a `nat`, `infinite` or `unknown`. A number is a `nat`. A quantity that the
  product leaves out is `unknown`, so a contract promises only what it writes. `infinite`
  says that there is no bound, and both fail to prove a finite one.
* The inputs have the names of the clause and may stand only where a type could name
  them, so a bound can use `vec.len xs` and not the contents behind a loan that may
  change. The bound holds for every input at which the function gives a number.
* The product holds for every exit. `on_ok`, `on_err` and `on_cancel` are optional fields
  with a product of their own, which replaces the quantities that it names at that exit.
  `on_err (| oom _ -> (retained := 0,))` is for one failure.
* `cost f x` is the product of a callback for the input `x`. `cost f xs[_]` is the
  largest one over all elements. A caller puts in the contract of the function that it
  passes, or `unknown` if that has none.
* The phases of a [computation](28-computation.md) are three subjects. `cost` bounds the
  call, `cost_held` what an unstarted or suspended future holds, and `cost_drop` its
  disposal. A subject without a future needs only the first.
* `no_alloc` and the other [rungs](36-freestanding.md#capability-ladder) are properties of a
  target and hold for everything that it reaches. A declaration says the same of itself with
  `requests := 0`, which also rules out its callbacks unless they have a contract with 0.

The checker proves the bound from the body, for all inputs, before the client sees it. A
bound that holds but that it cannot prove is an error that names the quantity, the path
and what is missing. The order of support is `requests` with a constant and no callback,
then bounds over the inputs, callbacks, the other quantities of storage, and at last those
that need the [final image](#validation-and-display). Until a quantity has support, a
contract that names it is `unsupported` and never accepted. See the
[cases](../tests/ownership/resources/contracts.lyr).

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

#### Depth and effects

Check each recursive component on the typed program, including implicit
calls, indirect targets and reentry through handlers. At each entry seek
a bound on **simultaneously retained** transfers along any one path.
That is n in the recurrence, independent of the total number of calls.
The two children of `fib n` run in sequence. Only the deeper path counts
for depth, and any result kept for the second call counts in its live K.

* Use a checked ceiling on a [decreasing distance](08-recursion.md#recursion-on-numbers),
  a structural height or another verified recurrence. A decrease by at
  least one on every edge bounds transfers by the initial distance. With
  `{h @ 0 : n < 32}`, at most 31 decrements reach zero. A `u8` gives
  255 without a proof argument. Descent through an input tree alone
  supplies no uniform height.
* In a mutual group count **all** retained edges between decreases. If
  f calls g at n and g calls f at n − 1, stopping at f 0, entry at f n
  allows 2n transfers when both edges retain frames. A path that bypasses
  the decrease needs its own argument. A certified tail transfer, including
  a mutual one, adds zero. Prove that no pending work or borrowed storage
  requires the old frame and that the convention guarantees reuse (R044).
* Apply the [logical schedule](#logical-stack-charges) to the bound. If the resulting peak
  fits the published allowance at entry, include it in the caller's peak,
  erase the proof and omit the dynamic check. A finite integer domain
  alone need not suffice. A `u64` countdown can retain 2^64 − 1 frames
  and exceed the allowance.

At each remaining growth point infer `fail stack_full`. Compute the
[least row](28-computation.md#effects) through all callers and handlers.
An explicit closed row that omits the residual failure rejects the
definition. Name the growth site and the missing bound. The selector
`with attempt stack_full` catches exactly this instance, returning
`err (stack_full ())` on refusal. Neither `diverge` nor `fail oom`
covers it. After publication, eliminating a check for a known input
requires evidence that it succeeds in the remaining room. It leaves the
[published row](42-inference.md#producer-owned-public-inference) intact.

Use the same judgment for work retained after invoking a
[continuation](28-computation.md#handlers-by-clauses) and for a
[runtime-sized place](10-elaboration.md#runtime-indices) assigned to the
stack. Count all live captures until completion or abandonment. A bounded
destination supplied by the caller needs no second reservation. Explicit
provider storage follows its [allocation contract](25-placement.md).
An unknown size authorizes neither placement nor a hidden heap fallback.

For a plain operation with work waiting after `k`, reserve room for
that work before committing to the request, or prove a fit. Refusal
at this point occurs on the requesting side. Once the clause has the
continuation it must still resume it exactly once. Any fallible growth
inside the clause before resumption must be handled there on a path
that reaches `k`.

#### Logical stack charges

Profile 1 has a single schedule for checking source, including libraries
compiled separately. Hosted targets and Wasm start each independent stack
with 8,388,608 logical bytes. Keep 65,536 bytes of that capacity in reserve,
leaving **8,323,072** for growth. This is an allowance, with no obligation
to commit that many bytes at startup. Acyclic fixed storage and machine
overheads belong in [physical validation](#physical-validation).

* Charge each retained recursive transfer and each retained continuation
  64 bytes plus its live places. Count the same transfer only once. A
  certified replacement retains nothing. Charge a runtime-sized stack
  place at reservation, even outside a cycle, for its rounded size alone.
* Use the typed program after erasure and before optional optimization.
  Count each distinct live root in the retained state once, including
  evaluated operands needed on return and places needed only for loans
  or cleanup. Exclude transferred inputs, dead roots, static data and
  storage already charged or supplied elsewhere. A live field retains
  its containing place. A handle counts without its backing.
* Round **each root** up to a multiple of eight. Before rounding, use
  scalar widths in whole bytes rounded up, one byte for a Boolean, zero
  for unit and eight per address, index word or owning handle. Count the
  address and length of a slice. Sum fields in an inline product, multiply
  by the count in an array and add one tag to the largest payload of a
  sum. The tag takes the fewest whole bytes that distinguish the variants.
  Ignore padding, niches, register assignment and physical field order.
  Unfold transparent wrappers. For a sealed or variable representation
  require its published logical size function in the same units. A missing
  size gives no bound and cannot be guessed from the host ABI.

For example, a `u16` countdown retaining seven `u64` values in one product
needs at most 65,535 × 120 = 7,864,200 bytes. Eight take 65,535 × 128 =
8,388,480, which exceeds the allowance. With no live payload exactly
130,048 transfers of 64 bytes fit. See the
[profile cases](../tests/ownership/resources/depth.lyr) and
[#10014](https://github.com/lyren-lang/lyren/issues/10014).

Fix the schedule, charge sites and default entry requirements in the
interface. Record actual capacity in the artifact identity and replay.
A board descriptor or explicit room selection may supply a different
capacity. Recheck elided charges and the reserve there. Reject the image
if a required fit cannot be established. Extra room affects dynamic
refusals without narrowing a published row. A missing or incompatible
schedule blocks execution. Never infer capacity from available host memory.

Use this [capacity protocol](30-execution.md#panic-free-safe-code).

1. Decide before growth, including before touching a new frame. Every
   growing cycle without a static bound must incur a positive charge.
   Reentry on the same stack inherits the remaining capacity, including
   across a module or callback boundary.
2. For remaining room B, charge Q and reserve R, admit exactly when
   R ≤ B and Q ≤ B − R. Check that the reserve fits before subtracting.
   Use overflow-safe arithmetic for sizes and alignment too. R covers
   reporting and all outstanding cleanup under the same interrupt assumptions.
   Before acquiring a duty prove it can be discharged even on refusal,
   without depending on a second fallible growth request.
3. On success charge Q while the state lives. Release it once on each
   exit. On refusal charge nothing and request `fail (stack_full ())`.
   Create no callee frame or callee-owned obligation. Effects of already
   evaluated arguments stand. Clean them up at the actual transfer point.

Without a bound or sufficient reserve reject the operation. A dynamic
check cannot establish a promise to complete within a fixed budget.
Preserve the first refusal and earlier effects across interpretation,
inlining, specialization, separate compilation and native execution.
Combine checks only when all those observations agree.

For a schedule with Q = 16 and R = 8 held in common for sequential
cleanup, 56 bytes admit three transfers and refuse a fourth. With 55
bytes the third fails. Returning from the second restores its 16 bytes
for a sibling. The [depth cases](../tests/ownership/resources/depth.lyr)
use this example and the bounds above.

#### Physical validation

For a charged call in [Coda](../../../coda/.x/spec/memory.md#10-stack-capacity),
compare `room` before `enter` and balance it with `leave`. A failing `enter`
traps and cannot implement a source failure. Keep the published schedule
under the [charge rules](../../../coda/.x/spec/semantics.md#charges).
Prove the image can hold every admitted path, including uncharged stretches,
spills, foreign calls, interrupts and the way out. If the target cannot
provide that space, reject the image. A physical stack stop reported as
inconclusive by a stage cannot satisfy this obligation.

[`--stack KIB`](../../build/commands.md#native-programs) additionally requires
the proven physical peak including the exit reserve to fit KIB × 1024 bytes.
An excess or unknown bound fails the build. This option neither changes
the logical capacity nor adds a failure to the row. Never shrink the
schedule to make an image fit. In particular, increasing `--stack`
alone cannot enlarge a recursive computation's allowance. Select
[`--frame-room`](../../coda/recursion.md#choosing-the-room) explicitly
to change that allowance. When both are supplied, check the chosen
room against the physical bound without adjusting either value.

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
