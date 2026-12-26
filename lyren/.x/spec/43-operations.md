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

```lyren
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
requires [checked associativity](02-language.md#laws-and-optimization)
and the appropriate identity for empty
partitions. Permutation also needs commutativity. These laws must include
overflow, rounding and effects. Keep the specified sequential fold for
ordinary IEEE addition. Report surviving buffers, calls, checks, task
costs and scalar tails in [inspection](45-inspection.md).

See the [traversal fixtures](../tests/operations/traversal/) and
[model boundaries](../tests/models.md#traversal-models). These are
full-language obligations. The [word library](../../std/iter/)
implements a stage-specific subset.

## Functions

These functions fit others together. None of them inspects a value.
[Chapter 2](02-language.md#curried-calls-and-product-adapters) says what curry
captures and in which order uncurry applies.

| Path | Inputs | Result |
| --- | --- | --- |
| function.same | A | A |
| function.constant | A, B | A |
| function.compose | B to C / F, A to B / E, A | C / E union F |
| function.flip | A to B to C / F, B, A | C / F |
| function.curry | (A, B) to C / F, A, B | C / F |
| function.uncurry | A to B to C / F, (A, B) | C / F |
| function.on | A to B / E, B to B to C / F, A, A | C / E union F |
| function.tap | ref A to unit / F, A | A / F |

Compose runs its second function first. On takes the part of its first value
before that of the second one. Tap lends its value to the callback and then
gives the same one.

```text
same x           = x
constant x y     = x
compose g f x    = g (f x)
flip f x y       = f y x
curry f x y      = f (x, y)
uncurry f (x, y) = f x y
on part f x y    = f (part x) (part y)
tap look x       = (look x; x)

compose same f = f
compose f same = f
compose (compose h g) f = compose h (compose g f)
compose (constant x) f = constant x
compose f (constant x) = constant (f x)
flip (flip f) = f
curry (uncurry f) = f
uncurry (curry f) = f
on same f = f
on (compose q p) f = on p (on q f)
tap (constant ()) = same
```

The two laws of constant drop a call of f or move it, and the last law of on
changes the order of the calls. These three hold for pure functions that end.
The others hold with effects too. The
[laws](../../../tests/next/function_laws.lyr) of the
[module](../../std/next/README.md#functions) run in the reference evaluator.

## Optional values

An option holds one value or none. A callback runs at most once, and an
input that the result does not hold is dropped.

| Path | Inputs | Result |
| --- | --- | --- |
| option.fold | B, A to B / F, option A | B / F |
| option.map | A to B / F, option A | option B / F |
| option.and_then | A to option B / F, option A | option B / F |
| option.flatten | option (option A) | option A |
| option.filter | ref A to bool / F, option A | option A / F |
| option.or_value | A, option A | A |
| option.or_else | unit to option A / F, option A | option A / F |

Fold takes one answer for each constructor, in their order. Or_else runs its
callback only for none. Filter lends the value to its callback and gives the
same one. With the [functions](#functions) above:

```text
map f      = fold none (compose some f)
and_then f = fold none f
flatten    = fold none same
or_value x = fold x same

fold none some = same
map same = same
map (compose g f) = compose (map g) (map f)
compose (and_then f) some = f
and_then some = same
and_then (compose (and_then g) f) = compose (and_then g) (and_then f)
compose (or_else f) nothing = f
compose (or_else f) some = some
or_else nothing = same
or_else (compose (or_else g) f) = compose (or_else g) (or_else f)
filter (constant true) = same
filter (constant false) = constant none
```

Here `nothing ()` is none. Both sides of a law run the same callbacks in the
same order, so it holds with their effects too. The
[laws](../../../tests/next/option_laws.lyr) of the [module](../../std/next/README.md#optional-values)
run in the reference evaluator.

## Results

A result holds the value of a step or the cause of its failure. A callback
runs at most once, and an input that the answer does not hold is dropped. X
and Y denote types of causes.

| Path | Inputs | Result |
| --- | --- | --- |
| result.fold | A to B / F, X to B / F, result A X | B / F |
| result.map | A to B / F, result A X | result B X / F |
| result.map_err | X to Y / F, result A X | result A Y / F |
| result.and_then | A to result B X / F, result A X | result B X / F |
| result.or_else | X to result A Y / F, result A X | result A Y / F |
| result.flatten | result (result A X) X | result A X |
| result.or_value | A, result A X | A |
| result.swap | result A X | result X A |
| result.to_option | result A X | option A |
| result.from_option | X, option A | result A X |
| result.transpose | option (result A X) | result (option A) X |

Fold takes one answer for each constructor, in their order. Or_else runs its
callback only for err. Transpose gives `ok none` for none, since a step that
did not run did not fail.

```text
map f         = fold (compose ok f) err
map_err f     = fold ok (compose err f)
and_then f    = fold f err
or_else f     = fold ok f
flatten       = fold same err
or_value x    = fold same (constant x)
swap          = fold err ok
to_option     = fold some (constant none)
from_option e = option.fold (err e) ok
transpose     = option.fold (ok none) (map some)

fold ok err = same
map same = same
map (compose g f) = compose (map g) (map f)
compose (map g) (map_err f) = compose (map_err f) (map g)
compose (and_then f) ok = f
and_then ok = same
and_then (compose (and_then g) f) = compose (and_then g) (and_then f)
compose swap swap = same
compose swap (map_err f) = compose (map f) swap
compose swap (or_else f) = compose (and_then (compose swap f)) swap
compose to_option (from_option e) = same
compose (from_option e) to_option = map_err (constant e)
compose (fold (option.map ok) (compose some err)) transpose = same
```

The three laws of swap carry those of map and and_then over to map_err and
or_else. The last line has the way back from transpose. These laws hold with
the effects of the callbacks, as those of an option do. The
[laws](../../../tests/next/result_laws.lyr) of the
[module](../../std/next/README.md#results) run in the reference evaluator.

## Integers

T is one of u8, u16, u32, u64, i8, i16, i32 and i64, and each has a module of its
name under env.std.num, with the [bits and texts](15-numeric.md#one-module-for-each-type)
as well. U is the type of the same width without a sign. An
operation gives the exact number or a cause. None wraps, fails or allocates.

| Path | Inputs | Result | Types |
| --- | --- | --- | --- |
| num.overflow | | too_large or too_small | |
| num.T.lowest, highest | | T | all |
| num.T.least, greatest | T, T | T | all |
| num.T.clamp | T, T, T | T | all |
| num.T.distance | T, T | U | all |
| num.T.power | u32, T | result T overflow | all |
| num.T.gcd | T, T | T | without a sign |
| num.T.lcm | T, T | result T overflow | without a sign |
| num.T.root | T | T | without a sign |
| num.T.digits | T | u32 | without a sign |
| num.T.size | T | U | with a sign |

Clamp gives the number between its first two inputs that is nearest to the third,
and those two come in either order. Power takes the exponent first. An overflow is
too_small only where the exact result is below the least number of T. The laws are
equations between exact numbers, and one with a result holds where that is ok:

```text
least highest = same
greatest lowest = same
clamp a b x = greatest (least a b) (least (greatest a b) x)
clamp a b = clamp b a
least x y + distance x y = greatest x y
size x = distance x 0

power 0 x = 1
power (n + 1) x = power n x * x

gcd x 0 = x
gcd x y divides x and y, and every n that divides both divides gcd x y
gcd x y * lcm x y = x * y

root x * root x ≤ x < (root x + 1) * (root x + 1)
digits x ≤ n + 1 if and only if x < power (n + 1) 10
```

The [laws](../../../tests/next/num/unsigned_laws.lyr) of the
[modules](../../std/next/README.md#numbers) run on every pair of a u8 and,
[with a sign](../../../tests/next/num/signed_laws.lyr), of an i8.

## Storage, text and services

[Bracket indexing](30-execution.md#indexing) may request `fail bounds`.
For optional lookup use `slice.get`. For a statically bounded borrow
use `slice.at`. Neither library operation adds that failure effect.
The prelude has [operations on a `str`](14-data.md#operations-of-the-prelude)
beside them.

| Path | Inputs | Result or requirement |
| --- | --- | --- |
| sized.len | ref T with a sized dictionary | index, in constant time |
| slice.len | ref slice[A] | index, the len of a slice |
| slice.get | index, ref slice[A] | option (ref A) |
| slice.at | fin N, ref slice[A,N] | ref A |
| slice.split_at | fin (N+1), mut slice[A,N] | disjoint mutable prefix and suffix |
| [vector operations](#collection-storage) | fixed or growable owner | see storage contracts |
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
| sync.send | A, mut sender[A] | result unit (A,send_error) / async, state r |
| simd.load | ref slice[A,N] | lanes[A,N] at [element alignment](35-abi.md#portable-lane-access) |
| simd.store | lanes[A,N], mut slice[A,N] | unit at [element alignment](35-abi.md#portable-lane-access) |
| math.sum | additive identity and operation, iter[A,E] | A / E and operation effects |
| proof.decide | decision evidence for P | decision P |

Insert retains the resident key on replacement and returns the previous
value. Release the redundant input key. On capacity failure return both
inputs, leaving the container unchanged. Require lawful equality and
equal-key hash consistency for hashed collections. No implicit IEEE NaN
key policy. A fixed-capacity small vector never spills unless its chosen
provider contract permits growth. No implicit entropy or allocator.
See [text operations](14-data.md#text-operations) for boundary evidence,
error priority, normalization, comparison and borrowed traversal. A failed
send transfers nothing. Release needs the original allocation identity,
even for providers of the same type. A fallible asynchronous close stays
in the explicit resource protocol. Math sum starts at the given identity
and folds left. Reordering needs a checked law and effect independence.
Decision evidence must produce one of the two checked alternatives.

## Collection storage

A vector owns a prefix of live values and the right to use the remaining
slots. Capacity measures slots. Length counts live, published values.
An exclusive writer can temporarily own a second, unpublished prefix.
Storage policy changes where slots come from. It leaves element ownership,
iteration order and the meaning of insertion alone.

```lyren
let env.std.vector.(fixed, try_push, push, reserve, spare, put, finish)

let bounded :=
  | () -> (
    let xs := mut (fixed u8 4 ());
    xs |> try_push 7
  )

let append_pair :=
  | (xs : mut (vector u8)) (a b : u8) -> (
    let _    := (reserve 2 xs)?;
    let tail := mut (spare xs);
    put a tail;
    put b tail;
    finish tail
  )
```

The first example returns the insertion result. The second changes the
caller's vector. There is one fallible reserve before either write.
The two successful writes follow from the same lower bound on free space.
No unchecked operation, length assignment or user proof is needed.

### One interface, explicit storage

Use ordinary imports. The following operations live under `env.std.vector`.
The non-growing subset is available under `env.core.vector` and the
provider extension under `env.alloc.vector` even without standard services.
These paths share operation identities. C ranges over owners with checked
vector evidence for element A. G additionally supports growth. A fixed
owner cannot acquire growth from an ambient allocation handler.

| Operation | Inputs | Output |
| --- | --- | --- |
| fixed | A, static extent N, unit | empty inline owner of N slots |
| empty_in | provider R, unit | empty growable vector in R |
| len, capacity | ref C | index |
| view | ref C | shared slice of the published prefix |
| try_push | A, mut C | result unit A |
| pop | mut C | option A |
| reserve | additional index, mut G | result unit alloc_error |
| push | A, mut G | result unit (A, alloc_error) |
| spare | mut C | exclusive tail guard |
| write | A, mut guard | result unit A |
| put | A, mut guard with a free slot | unit |
| finish | owned guard | unit |

Fixed construction checks inline layout and initializes no A. Empty
dynamic construction fixes the provider and starts at capacity zero
without requesting storage. Infer A from uses. An unresolved A needs
context. Moving an owner transfers its provider obligation. Changing
the surrounding [handler](25-placement.md) never redirects growth or
release. A provider borrow must cover the last release, including after
moves across tasks. Sharing and transfer require the corresponding
element **and** provider evidence.

`try_push x xs` checks room, writes once and increments length, or
returns x intact. It never requests storage. `push x xs` reserves one
additional slot then inserts, returning x with the cause on failure.
Both evaluate arguments once in ordinary call order. The pipeline
evaluates its input first. Propagation with `?` transfers the entire
error payload. Neither form clones x. Pop moves the last item out or
returns absence, retaining capacity. Removal never triggers shrinking.

### Reserve and relocation

For a growable contiguous vector let n be length, c capacity, k additional
slots and s the aligned array stride. Validate alignment, element layout
and target object limits first. Let M be the largest representable index
whose array layout is permitted, including byte and pointer-offset limits.
For zero stride M is the index limit. Maintain 0 <= n <= c <= M.

1. Reject k greater than M minus n with capacity overflow before calling
   a provider. If k fits in c minus n, succeed without touching storage.
2. For zero stride set capacity to M on growth. Keep distinct logical
   slots, moves, loans and destructor counts. Empty and zero-byte views
   require a live aligned origin under [provenance](23-provenance.md).
3. Otherwise the default vector requests exactly s times
   `max(n + k, min(M, 2 * c))` bytes at the element alignment. Compute
   doubling with saturation at M. The requested slot count becomes the
   visible capacity even if the provider rounds up. No implicit retry,
   provider change or hidden fallback to a smaller request.
4. Perform one logical growth transaction. A provider may renew the block
   or supply a replacement. On refusal retain the old origin, capacity,
   length, values and release duty. Provider effects already performed
   remain observable. A provider that destroys the old block on refusal
   cannot implement renewal directly.
5. Preflight relocation and release before committing. Transfer each live
   value once, in order, with no user callback, cancellation point, read
   of unused slots or destructor on a moved source. Publish the new block
   and retire the old duty once. Renewal consumes the old token itself.
   Replacement releases through the original instance and layout. A bulk
   arena can defer physical reclamation under its own contract.

Successful growth of a backing block renews authority even at the same
address. A no-op reserve preserves it. Require exclusive access even for
a no-op. A live slice, iterator loan or tail excludes structural mutation.
Reject potential relocation of pinned values before attempting growth.
Proven in-place append may preserve pinned elements with independent
access to unused slots. Pinning the handle alone supplies no such proof.
Apply [storage obligations](26-destruction.md#storage-obligations) to
inline moves, spills, arena reset, removal and rehash as well.

### Initialization and rollback

`spare xs` freezes n and c and borrows the owner exclusively. Its counter
w starts at zero. Only slots in [n, n + w) belong to the guard. Never
form a safe slice of the uninitialized remainder. On success write the
next slot, register it and advance w as one non-suspending step. At
w = c minus n, `write` returns the input unchanged and keeps the guard
usable. `put` requires static evidence of room at that step.
A successful reserve establishes at least k free slots. Each successful
insertion or private write spends one. Finish retains the residual bound,
rollback restores the bound at guard creation, and joins take the minimum
across incoming paths. Discarding a result proves no success. Lose the
fact on an unknown mutation and reject an unproved put. Use write when
room depends on runtime data.

Finish consumes the guard, publishes n + w and transfers cleanup to the
owner. An unfinished guard destroys exactly w values in reverse order
before releasing the loan on ordinary exit, propagation or cancellation.
The original length and any earlier successful reservation survive.
Require valid cleanup on every exit. Linear duties need a checked
consuming action. Reject suspension unless the loan, storage stability
and cancellation cleanup all survive it. No safe operation can publish
a hole. A raw producer needs separately checked initialization evidence.

### Sinks and costs

- `collect` selects the default provider at construction under the active
  allocation handler. `collect_in r` selects r explicitly. For a checked
  exact extent reserve that count once before the first pull. Zero still
  runs the source protocol. For unknown extent grow on each emission
  that needs space. Hints authorize no speculative request. Preserve
  this order under fusion, including observable failure before a pull.
- On a failed insertion discharge the uninserted value first, then
  close the residual source and clean up the private builder. A failed
  initial reservation closes the untouched source. Default collect
  reports capacity overflow or refusal through its declared oom channel.
  Use explicit reserve for the precise cause. A retaining sink requires
  independently owned or sufficiently long-lived items.
- `fill_into` remains bounded and leaves the residual source available.
  A full destination causes no pull. `collect_as` uses the selected
  sink's contract. A ring preserves logical order across wrap and
  relocation. A spill requires an explicit growable policy. Hashed
  insertion checks for an existing key before capacity failure, even
  when full. Finish fallible hashing, equality and placement planning
  before moving entries. Preserve resident entries on refusal.
- Charge actual mutation, provider and cleanup effects. A proved fit
  removes the request path before checking allocation restrictions.
  A dynamic request in a fixed arena still counts as allocation.
  Specializing a known provider needs no vtable, per-element tag,
  allocation for evidence or runtime loan flag. Retain stateful provider
  data when needed. A statically known write count can erase w. Dynamic
  rollback may require a live counter. Cost reports distinguish bounds
  checks, requests, bytes, transferred elements and cleanup. No rewrite
  may erase observable provider calls or change failure order.

[Storage cases](../tests/operations/storage/) cover the bounded models
and source contracts. The [model protocol](../tests/models.md#storage-models)
defines the observations independently of diagnostic wording.

## Orders and monoids

An order `o` answers `less`, `equal` or `greater`, and a monoid has `combine` and a value
`empty ()`. The [modules](../../std/next/README.md#orders) run these laws:

```text
reversed (reversed o) = o
then r (then p o) = then (then r p) o
combine (empty ()) x = x
combine x (empty ()) = x
combine (combine x y) z = combine x (combine y z)
```

## Publishing an operation

For every [inventory member](20-std-crosswalk.md), expand the canonical
path, strip inventory markers and record the origin, member, design status,
required or derived role, complete binder telescope, result, usage, effect
rows by phase, laws, safety and target predicates. Resolve aliases by
origin identity. A target-only operation needs a positive target witness.
Reject ambiguous paths and derived dependency cycles without a primitive
base. Require valid and invalid client fixtures and a no_std capability
check. A missing signature remains unavailable. A family schema does not publish all
members of the Rust inventory. The single declarations remain a task of the library.
