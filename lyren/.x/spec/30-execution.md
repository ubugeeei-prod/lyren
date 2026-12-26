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

## Program entry

A program starts at `main : () -> t / e` of its root module. What `main` still
requests goes to the host, so the row `e` may name only what a host can answer:

| In the row | What the host does |
| --- | --- |
| `io`, `fs.read`, `fs.write`, `process`, `clock` and `random`, the effects of its [operations](28-computation.md#operations) | It performs the operation and answers with a value. An error is an answer too. |
| `log` | It writes each entry on a line of the output. |
| `fail`, `fail t` | It names the failure on the error stream and leaves with status 1. |
| `alloc`, `state`, `async`, `sync`, `diverge` | Nothing to answer: the program has its heap, its cells and its tasks for itself, and it may run without an end. |

Any other request has nobody behind it, so it is an error at `main`. That holds for
`unsafe` too: the host cannot say why an unchecked access is right, so the program
has to, with a [boundary](21-resources.md#effects-and-handlers) around it.

A program ends with a status, which is a number from 0 to 255. If the result of
`main` is this type, it says the status:

```lyren
let exit := (
  | success
  | failure u8
)
```

`success` is 0 and `failure n` is `n`, and the program prints nothing of its own. A
`main` with any other result is a computation whose value the host shows, as
`value 42`, before it leaves with 0.

## Operation preconditions

In full Lyren, an operation can declare a decidable precondition, a
check that is safe on every admitted operand and a specific failure
effect. Resolve the operation and operand types [before proof search](42-inference.md).
Apply this rule uniformly at every use, including generic bodies.

| Operation | Condition on the evaluated operands | Failure if unresolved |
| --- | --- | --- |
| Array, slice or vector range `xs[a..b]` | 0 <= a <= b <= current initialized length | `fail bounds` |
| Array or slice place `xs[i]` | Nonnegative index below current initialized length | `fail bounds` |
| [Integer division and remainder](16-division.md), exact rational division | Divisor is nonzero | `fail zero_divisor` |
| Fixed-width shift | Count is nonnegative and strictly below the bit width | `fail invalid_shift` |
| Explicit range-restricted integer conversion | Source value fits the destination range | `fail out_of_range` |

`bounds`, `zero_divisor`, `invalid_shift` and `out_of_range`, and `oom` of
[storage](21-resources.md#placement-and-costs), are five nominal types of one value each.
The value copies and says no more than its type. So `result u32 zero_divisor`
is the type of `with attempt (div a b)`, a row may name several of them, and no
handler of one catches another. They are names of the prelude and no keywords, so a
declaration may hide one.

For a range evaluate base, start and end once in order. Check against the
current length before starting the result loan. Empty ranges at the end
are valid. Proved checks disappear. Text follows [its own boundary rules](14-data.md#views-and-evidence).

1. Bind operands once in source order. Generate the condition on those
   values. Use checked [local evidence and deterministic search](13-solver.md#automatic-search),
   including valid branch refinements and loop invariants. A proof about
   one read does not authorize a different read. Track [place evidence](26-destruction.md#evidence-across-mutation)
   through every effect. Preserve every operand effect.
2. A checked proof discharges this obligation. Introduce neither a guard
   nor its failure effect. A checked refutation under
   [consistent source facts](13-solver.md#contradictory-facts) rejects the
   operation even under a handler. Check intrinsically invalid constants in
   every arm. Never infer refutation from failed search. Reject invalid
   submitted evidence.
3. If undecided, insert the declared check before the operation and infer
   its failure effect. The success edge supplies evidence for this use.
   The failure edge requests the declared failure before any invalid
   operation. A handler such as `attempt` may discharge the effect.
   Reject a residual effect outside the permitted row. A pure signature
   cannot silently widen. An unhandled failure at comptime yields no value.
4. A deterministic logical search limit may leave a goal undecided.
   Cancellation, infrastructure failure or wall-clock timeout cannot
   select a different interface. Commit effects under the
   [producer's profile](42-inference.md#producer-owned-public-inference).
   Later optimization may remove redundant checks or fold a failing branch
   while preserving prior effects and cleanup. It cannot introduce a
   source error, alter the published row or retry overload selection.

Only operations with the declared safe fallback qualify. Explicit proof
parameters, loan validity, exclusive access and lifetime obligations
remain static. Preserve the contracts of wrapping arithmetic, IEEE
division and operations that already return failure as data, including
`slice.get`. Never discharge a memory obligation with an index test.

### Prelude failure values

Use the ordinary singleton constructor `oom ()` for the value of oom,
and likewise `bounds ()`, `invalid_shift ()`, `out_of_range ()` and
`zero_divisor ()`. Thus `fail (oom ())` requests `fail oom`.
A bare type name never changes into a payload by context. Shadowing
uses ordinary lexical lookup. These unit constructors carry no data.

### Indexing

```lyren
let byte_at :=
  | {n @ 0 : nat} (xs : ref (array u8 n)) (i : fin n) : u8 ->
    xs[i]

let lookup :=
  | (xs : ref (array u8 4)) (i : u32) : u8 / fail bounds ->
    xs[i]
```

For `byte_at`, the index carries the bound. For `lookup`, 3 succeeds and
4 requests failure. Removing the failure allowance while retaining the
unconstrained index rejects the second declaration. With no result
annotation infer the effect. A dynamic check requires the current length
to be available at runtime. Reject a check that would read erased data
unless another retained source supplies the length.

Indexing selects a [place](21-resources.md#places-bits-and-raw-memory).
Apply the same bounds rule to reads, borrows and writes. Check before
forming an invalid address, issuing the element loan, dropping the old
element or storing. Preserve initialization, representable offset and
[access authority](24-layout.md). A failed write leaves the destination
untouched by that assignment. Keep the string indexing rules separate.

A slice knows its length at runtime, and `slice.len` gives it. What the program
compares with that length proves an index, so nothing is checked again:

```lyren
let count : u8 -> bytes -> u32 -> u32 -> u32 :=
  | wanted text i n when i < slice.len text ∧ decide_bool (text[i] = wanted) ->
    count wanted text (i + 1) (n + 1)
  | wanted text i n when i < slice.len text -> count wanted text (i + 1) n
  | _ _ _ n -> n
```

A range `xs[a..b]` needs `a ≤ b` and `b ≤ slice.len xs`. It copies no element, and its
length is `b - a`. The length of another slice proves nothing, nor does that of an
exclusive slice which was replaced in between. A machine sum wraps, so
`i + 1 < slice.len xs` proves `xs[i + 1]` and says nothing about `xs[i]`.

See [acceptance cases](../tests/execution.jsonl) and the
[decision model](../../../tests/compiler/execution/README.md#operation-preconditions).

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

Reserve `lyr test --interpret` as an internal driver mode. It uses the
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
  Separate invalid operations from [retention](31-cost.md#retention-and-discharge). Report reachable retained owners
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
