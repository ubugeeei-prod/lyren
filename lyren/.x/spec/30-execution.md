# Checked execution and the built-in interpreter

[29 · Structured concurrency profile 1](29-concurrency.md) · [Contents](README.md) · [31 · Resource contracts and cost queries](31-cost.md)

## Panic-free safe code

The full language has no implicit panic exit. A safe operation must
return normally, expose a typed alternative or declared failure, or
establish that the failing case is impossible. Reject any reachable
path that turns ordinary failure into panic, abort, trap or an unchecked
assumption. Apply the rule to callees, callbacks, handlers, destructors,
generated glue and specializations. A name or type signature alone is
insufficient. No new keyword or user-selectable safety switch is involved.

* Do not provide partial `unwrap`, `expect` or unchecked payload extraction.
  Renaming, importing, wrapping or inlining such an operation cannot make
  it safe. This also covers partial projections and implicit indexing.
  Use an exhaustive match, a fallback value, [typed propagation](21-resources.md#effects-and-handlers)
  or checked evidence for the exact observed value. A fresh mutable read
  needs fresh evidence. A solver timeout never establishes impossibility.
* Bounds, arithmetic, casts, allocation and capacity must follow their
  checked contracts. When runtime failure is possible, check before the
  access and expose typed failure. Without that channel require proof
  or reject. Preserve [partial cleanup](26-destruction.md#exit-paths).
  A destructor cannot panic to discharge an obligation. Require a stack
  bound or a safe capacity protocol that can report failure before growth.
* A program entry must handle remaining failures or map them to a declared
  host result such as a process status. Reject implicit abort handlers.
  A foreign boundary must cover memory safety and terminal behavior in
  its external contract. An ABI that forbids unwinding alone does not
  establish absence of aborts. Check the linked closure under the selected
  target assumptions. No source guarantee covers an external hardware
  fault, a violated trust assumption or termination of every computation.
* Keep [platform fault policy](36-freestanding.md) and pinned bootstrap
  behavior separate. The existing native `execution_release` probe observes
  a stage trap. It grants no permission to lower a safe failed check to
  that trap. See the [target observations](../tests/execution.jsonl).

## No implicit permission for undefined behavior

A well-typed safe program under its declared environment assumptions
has no undefined executions. This is a language requirement with
[outstanding proof obligations](12-kernel.md). Nondeterministic schedules
and unspecified choices have bounded sets of permitted observations.
An invalid operation never gives an optimizer arbitrary behavior.

Resolve each obligation before shipping code.

1. Reject a known violation. Otherwise discharge the obligation with
   checked evidence or retain a mandatory check before the operation.
2. Follow the panic-free rule above. A platform fault outside the
   admitted safe contract follows the declared terminal policy. Never
   unwind across an ABI or promise cleanup after a terminal fault.
3. If the check cannot be made soundly in the selected profile, require
   static evidence or reject. A sampled race detector, a pointer address
   comparison or a passed interpreter test cannot prove race freedom,
   liveness or provenance. Check-and-use must remain valid as one protocol.
   Reject a potential race in safe code unless synchronization or exclusion
   is established. Do not run the race and try to trap afterwards.
4. Unsafe permits local operations with a declared contract. Discharge
   the obligations or expose them to an unsafe caller. A safe wrapper must
   establish them for every admitted input. Isolate irreducible assumptions
   about foreign code, assembly, hardware and the execution environment in
   a target-specific trust manifest. Strict verification rejects unapproved
   assumptions. Violating an external assumption voids that boundary's
   guarantee. Native execution cannot promise to intercept arbitrary
   foreign corruption. Never export unchecked facts as kernel proofs.

No debug-only safety semantics. Retain required guards in release.
Use [defined arithmetic](15-numeric.md) and [division](16-division.md).
A failed bounds check, invalid discriminant, misaligned typed access,
uninitialized read, stale loan, invalid shift under its operation contract
or failed checked cast requires rejection or a declared failure in safe
code. No poison value may become observable. Prove safety of intermediate
IR operations, including widened and speculative loads. Check stack capacity
before growth or require a bound. Do not turn a checked failure into an
unreachable assumption. A deliberately unchecked external contract must
be visible in the audit even if no call instruction survives optimization.

## Integrated mode

Reserve `lr test --interpret` as an internal driver mode. It uses the
same package graph, target, editions, test selection and checked bodies
as ordinary tests. No plugin, external interpreter or target runtime.
[Miri](https://github.com/rust-lang/miri) motivates the execution checks.
This design does not imply current CLI availability.

Execute typed control flow after resolving overloads and making drops and
suspensions explicit, before erasing validity evidence or optimizing.
Interpret the target data model even on a different host. Replay optimized
bodies only against supported source observations and a common input trace.
Keep all shadow state in the development tool.

* Track storage by origin and generation, bounds, target alignment, live
  range, byte initialization, pointer fragments, permissions, grants and
  suspended loans. Reusing an address creates a fresh identity. A byte
  copy preserves initialization and provenance fragments. Reading a typed
  value requires a coherent representation, the active variant and valid
  fields. Do not read padding to compare values.
* Validate move, partial initialization, drop, pin, linear discharge,
  suspension, one-shot invocation and callback revocation at their events.
  Separate invalid operations from leaks. Report reachable retained owners
  and unreachable allocations separately. Leaking a required discharge
  violates its contract even if the allocation remains reachable.
* Maintain byte-range conflict histories, happens-before clocks and
  atomic modification and reads-from witnesses. Test candidate weak-memory
  executions against [memory rules](22-memory.md). Interleaving sequentially
  consistent instructions alone is insufficient. Bound events, schedules,
  reads-from choices and storage independently. Unsupported exploration
  or an exhausted bound is inconclusive for exhaustive claims.
* Model external calls, clocks, entropy, interrupts and devices through
  explicitly selected contracts. No host passthrough. Reject a mismatched
  target or replay manifest. Missing models are unsupported, never success.

Record input identity, checked body revisions, target, models, allocation
choices, schedule, wake events, reads-from and comparison failures, including
spurious failures. A seed alone cannot identify a replay. Stop at the first
violating event of a trace. Return a semantic category, event identity,
origin and relevant predecessor events independent of diagnostic rendering.
Distinguish expected program failure, invalid execution, unsupported model,
exhausted exploration and completed scope. A clean trace certifies that
trace alone. Never treat interpreter metadata as an executable dependency.
