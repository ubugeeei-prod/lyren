# Standard operation families

[Contents](README.md) · [Cases](../tests/operations.jsonl)

Extend [library profile 1](19-services.md) under env.std. These are
signature schemas, independent of parser spelling. The final data argument
is the pipeline input. A bare input moves, ref borrows, mut borrows
exclusively. A returned view retains its source loan. N is a checked
natural extent. E and F denote input effects. An unparameterized index
uses the target index type. Add the actual effects
of mutation, cleanup, callbacks and providers at their execution sites.
Sinks, comparators and protocols are ordinary values. No receiver search.

## Traversal

| Path | Inputs | Result |
| --- | --- | --- |
| iter.take | n, iter[A,E] | iter[A,E] with at most n items |
| iter.zip | iter[B,F], iter[A,E] | iter[(A,B), E union F] |
| iter.zip_exact | length equality, exact[B,N,F], exact[A,N,E] | exact[(A,B),N,E union F] |
| iter.enumerate | iter[A,E] | iter[(nat,A),E] with index storage accounted |
| iter.fold | initial B, (B,A) to B / F, iter[A,E] | B / E union F |
| iter.any | ref A to bool / F, iter[A,E] | bool / E union F |
| iter.find | ref A to bool / F, iter[A,E] | option A / E union F |
| iter.count | iter[A,E] | nat / E and required exact arithmetic |
| iter.reverse | double_ended[A,E] | double_ended[A,E] |
| iter.chain | iter[A,F], iter[A,E] | iter[A,E union F] |

Advance the pipeline input first. For zip retain one left item over right
skips. If right ends, release the unmatched item. Stop pulling at the first
observed end and release both residual states. Chain exhausts the pipeline
input first. Take zero polls neither source nor callback. Find and any stop
at the first success. Fold is left associative in emission order.
An exact iterator certifies remaining emissions on normal exhaustion.
It need not be total or effect-free. Skip preserves length, emit decrements
it, done requires zero. Map preserves this evidence. Filter generally loses
it. Never replace count with a length if doing so skips required effects,
failure, divergence or cleanup. Fusion preserves pull order and short circuit.

### One traversal protocol

The [library operations](19-services.md#required-operation-contracts) share
one advance operation under `env.std.iter`. Use ordinary applications,
[projection functions](26-destruction.md#field-projection-functions) and
effects. No loop syntax, method search or implicit choice of executor.
For example, with an owned input and a copyable flag,

```lr
let env.std.iter.(from, filter, map, take, collect)

let names :=
  users
    |> from
    |> filter .active
    |> map .name
    |> take 8
    |> collect
```

Construct stages left to right without pulling. The sink requests at
most eight names. The predicate may inspect more than eight users. Do
not pull a ninth user after eight matches. Keep the source, callbacks
and allocator live only as required by their loans and cleanup duties.

Use these library types in signatures. Each carries the latent pull
effects of its implementation, written E in the schemas above. The
unqualified examples below use pure pulls. Setup, pulling and closing
have distinct effect and cost summaries.

| Type under env.std.iter | Guaranteed observation |
| --- | --- |
| `iter A` | An emitted A may survive another pull, subject to A's own lifetime |
| `lending A` | The shared view of A is valid only during this step |
| `exact A n` | An ordinary iterator with n emissions left on normal exhaustion |
| `splittable A n` | An exact iterator with a checked independent prefix partition |

These are presentations of checked operations and evidence. Use explicit
dictionary projection when forgetting a capability. No structural
subtyping, ambient registration or test of the representation at runtime.
Check a generic body at the capabilities it declares. A concrete argument
cannot secretly provide an extra operation inside that body.

#### Implementing a source

`derive advance` packages an owned state S and a function from S to
`step S A` with its latent effects. Use the existing `done`, `skip s`
and `emit (a, s)` constructors. The input of `from` supplies the initial
state. Derive map, filter, take and folds from advance alone when their
usage and cleanup obligations hold. For a reusable buffer, `derive_lending`
takes a producer checked with a fresh step lifetime for each advance.
Its success continuation receives the view and exclusive permission to
resume **after** that lifetime ends. An implementation must keep the
backing state stable during the loan. Do not move a referenced buffer
into the successor. The continuation can be inlined.

More generally the item is a family A indexed by the fresh step lifetime.
A constant family gives ordinary iteration, including references into
independently borrowed storage. A mutable view requires an exclusive loan
and an independent proof of disjointness for any simultaneous views.
An issued step packages the item and suspended successor together.
The successor cannot be advanced, moved out or destroyed through another
path while a dependent view is live. Discarding a step releases the item
before closing its successor. Closing consumes the remaining state once.
No extra allocation, reference count or dynamic loan flag is required.

#### Retaining an item

Check the callback for **every** fresh step lifetime. Retain dependencies
through tuples, closures, futures, handlers, dictionaries and sink state.
A returned value may outlive the step only if the checker proves that
its type, captures and cleanup have no such dependency.

- Map returning a detached value restores ordinary iteration. Mapping
  identity over a loan keeps the loan. Copying a field can detach it.
  Never synthesize a clone. Filter borrows for the predicate and forwards
  the original item on success. Rejection discharges it before the next pull.
- Take and enumerate retain the input restriction. Zip ties a pair to
  both steps and holds the left loan over right skips or suspension.
  Reject an overlapping pull. Chain checks both sources against the same
  output contract.
- Fold must return an accumulator independent of the current step. A
  short-circuit predicate may inspect a loan. Find cannot return a
  reference to a cursor it closes. Collect, buffering, sending and
  returning a residual cursor require the same escape check. References
  into an external slice may survive if that slice's loan does.
- A disjoint mutable slice iterator may yield independently retained
  references. A sliding mutable window with overlap must lend each window
  only until its next advance. Equal element types do not imply equal
  retention rights.

#### Suspension and cancellation

An advance with the async effect can suspend in the current computation.
Use `future` to defer the terminal and postfix `.await` to drive it.
A map callback returning a future produces a future **as data**. Await
in the callback to sequence the work. Neither the source nor a collection
of futures becomes awaitable by derivation.

At most one advance per cursor is outstanding. Pending preserves the
same suspended operation, registered wake and remaining extent. Repoll
that operation without replaying its prefix. Skip completes an advance.
It cannot stand for pending. A step loan crossing suspension obeys
[frame and migration checks](28-computation.md). A consumer may await
while holding a view only when the lender remains stable and inaccessible
for conflicting uses. No background prefetch.

On cancellation stop demand, cancel and join outstanding work, unwind
consumers before their lenders and finish mandatory close. Never free a
buffer while a worker or callback can observe it. Unpolled work releases
captures only. Apply [scope arbitration](29-concurrency.md#scope-arbitration)
to simultaneous failures. A caught error item counts as an emission.
An escaping failure ends traversal without claiming normal exhaustion.

#### Remaining emissions

Track bounds over mathematical naturals. For exact inputs of n and m
remaining emissions the following rules apply on normal exhaustion.

| Stage | Remaining evidence |
| --- | --- |
| map, enumerate, reverse with reverse evidence | n |
| take k | min(n, k) |
| zip | min(n, m) |
| zip_exact | n after checking n equals m |
| chain | n + m |
| filter | between zero and n, exact zero for n zero |

A checked cardinality proof can refine the interval. A size hint cannot.
Neither an upper bound nor a finite exact count proves termination,
absence of skips or permission to duplicate a callback. Use an upper
bound on actual calls for [one-shot captures](21-resources.md). In
particular `filter f |> take 1` can invoke f many times. Revalidate extent
after every transition. Checked conversion to a target index and checked
byte size precede allocation. A reserved slot becomes initialized only
after a successful write. On failure destroy just the initialized
prefix and release all remaining duties. A proved count can remove a
growth check, never a required pull, allocation failure or destructor.

#### Partition, parallel execution and SIMD

`split_at k` consumes `splittable A n` with checked evidence that k is
at most n. Return two splittable traversals of k and n minus k in that
order. Either may be empty. The provider proves coverage without gaps
or duplication, independent state and cleanup, and disjoint writable
storage. Concatenating their emissions must reproduce the remaining
input. A shared immutable backing allocation may be borrowed by both.
Splitting must not run user callbacks. Exact length, reverse traversal
and contiguity alone grant no split. Filter generally loses the split
by output index. Split the input first if output ranks are unknown.

Parallel work is explicit through [scoped tasks](29-concurrency.md) on
the partitions. Check transfer, shared access, exclusive loans, callback
usage and budgets per task. Preserve partition order for ordered output
regardless of completion order. Track initialized prefixes separately
until joining. On failure join all users before reclaiming any shared
backing store. Do not silently introduce a scheduler or a heap in a
freestanding build. A compiler transformation must preserve every
observable pull, failure, cancellation, cleanup and effect. No speculative
poll across a short circuit unless the extra work is unobservable and safe.

For a contiguous partition of length p and supported positive lane width
w, issue at most floor(p / w) full blocks and handle p modulo w remaining
items locally. Prove range, alignment or legal unaligned access, aliasing
and target support per block. A masked tail requires inactive lanes
to perform no observable access, arithmetic fault or callback. Otherwise
use a scalar tail. No load may cross into a neighboring partition.
For length eight split at three with width four, the left side has three
scalar items and the right has one full block and one scalar item.

Fusion, vectorization and parallel scheduling are separate choices.
Preserve lane order and first-failure behavior. Regrouping a reduction
requires checked associativity and the appropriate identity for empty
partitions. Permutation also needs commutativity. These laws must include
overflow, rounding and effects. Keep the specified sequential fold for
ordinary IEEE addition. Report surviving buffers, calls, checks, task
costs and scalar tails in [inspection](45-inspection.md).

See the [traversal fixtures](../tests/operations/traversal/) and
[model boundaries](../tests/README.md#traversal-models). These are
full-language obligations. The [word library](../../std/traversal/)
implements a stage-specific subset.

## Storage, text and services

[Bracket indexing](30-execution.md#indexing) may request `fail bounds`.
For optional lookup use `slice.get`. For a statically bounded borrow
use `slice.at`. Neither library operation adds that failure effect.

| Path | Inputs | Result or requirement |
| --- | --- | --- |
| slice.get | index, ref slice[A] | option (ref A) |
| slice.at | fin N, ref slice[A,N] | ref A |
| slice.split_at | fin (N+1), mut slice[A,N] | disjoint mutable prefix and suffix |
| vector.try_push | A, mut vector[A] | result unit A, fixed capacity, no growth |
| vector.pop | mut vector[A] | option A |
| deque.pop_front | mut deque[A] | option A |
| map.get | ref K, ref map[K,V] | option (ref V) |
| map.insert | K, V, mut map[K,V] | result (option V) (K,V,capacity_error) |
| set.contains | ref K, ref set[K] | bool |
| text.from_utf8 | ref slice[u8] | result (ref str) utf8_error |
| text.slice | index, index, ref str | result (ref str) boundary_error |
| text.chars | ref str | iterator of Unicode scalars |
| text.graphemes | ref str | iterator of borrowed clusters under the pinned Unicode profile |
| mem.reserve | layout, mut provider[R] | result owned_block[R] alloc_error / provider effects |
| mem.release | owned_block[R], mut provider[R] | unit / provider effects |
| io.flush | mut writer | result unit io_error / writer effects |
| net.accept | mut listener | result stream net_error / selected provider |
| sync.send | A, mut sender[A] | result unit (A,send_error) / channel effects |
| simd.load | ref slice[A,N] | lanes[A,N] with target evidence |
| simd.store | lanes[A,N], mut slice[A,N] | unit with target evidence |
| math.sum | additive identity and operation, iter[A,E] | A / E and operation effects |
| proof.decide | decision evidence for P | decision P |

Insert retains the resident key on replacement and returns the previous
value. Release the redundant input key. On capacity failure return both
inputs, leaving the container unchanged. Require lawful equality and
equal-key hash consistency for hashed collections. No implicit IEEE NaN
key policy. A fixed-capacity small vector never spills unless its chosen
provider contract permits growth. No implicit entropy or allocator.
UTF-8 conversion reports the first invalid sequence start. Text slices
use half-open byte ranges. A subview cannot outlive storage. A failed
send transfers nothing. Release needs the original allocation identity,
even for providers of the same type. A fallible asynchronous close stays
in the explicit resource protocol. Math sum starts at the given identity
and folds left. Reordering needs a checked law and effect independence.
Decision evidence must produce one of the two checked alternatives.

## Publishing an operation

For every [inventory member](20-std-crosswalk.md), expand the canonical
path, strip inventory markers and record the origin, member, design status,
required or derived role, complete binder telescope, result, usage, effect
rows by phase, laws, safety and target predicates. Resolve aliases by
origin identity. A target-only operation needs a positive target witness.
Reject ambiguous paths and derived dependency cycles without a primitive
base. Require valid and invalid client fixtures and a no_std capability
check. A missing signature remains unavailable. A family schema does not
publish all members of the Rust inventory. The individual declarations
remain a library implementation and conformance task.
