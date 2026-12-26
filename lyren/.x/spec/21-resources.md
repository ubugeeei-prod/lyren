# Effects, resources and concurrency

[20 · Standard library operation index](20-std-crosswalk.md) · [Contents](README.md) · [22 · Memory model 1](22-memory.md)

[Specification](README.md) · Book chapters 5–9, 15.2–15.5 · R001–R025, R043–R061, R069–R095

See the [memory model](22-memory.md) for atomic operations and the
[layout contract](24-layout.md) for validity and compact sums.

## Effects and handlers

A slash on a function result describes operations that invocation can request. `path -> result string io_error / fs.read, alloc, fail oom` separates returned I/O failures from effectful reading, possible allocation and allocator failure. Preserve latent effects through higher-order calls. An explicitly pure function fits a wider allowed effect set. An ambient allowance does not force the function to perform the operation.

Sequence combines the effects of reachable computations. A match includes all reachable alternatives even though only one runs. Resolve unhandled operations at invocation, including operations in closures. The nearest handler handles a request or delegates to an outer implementation. Default resumption re-enters the same handler. The implementation can receive the remaining computation, decline to resume it where permitted, or consume it once. Do not duplicate a captured frame by default. Retry constructs another computation.

Ordinary arguments are strict. A `lazy (a / e)` parameter delays evaluation and carries the latent effect. `force` consumes that computation. Share its result by binding it. Repeated execution uses an ordinary function. Only explicit memoization reuses a keyed result. An unused lazy argument must be safe to abandon. For Boolean conjunction, false can ignore the delayed right side. For disjunction, true can ignore it. The evaluation behavior follows from the parameter and clauses, without a special short-circuit evaluation mode imposed on all overloads.

An update to region r has effect `state r`. Hide it at a function boundary only if the state cannot be observed or escape. A caller's borrowed storage is observable. A total local-state calculation may participate in conversion only through a justified pure interpretation. Neither hidden allocation costs nor possible divergence disappear with local state.

### Typed failure composition

```lyren
let combine :=
  | (read : unit -> result u8 u16 / io)
    (parse : u8 -> result u8 u32) -> (
      let bytes := read ()?;
      parse bytes?
    )

let check :=
  | (x : result u8 u16) (y : result u8 u32) ->
    with attempt (let _ := x?; y?)
```

Calling combine with both arguments returns a byte and can request
`io, fail u16, fail u32`. Calling check returns
`result u8 (u16 | u32)`. If both inputs are errors, the first request
wins. The second argument has already been evaluated by the caller.

A `result a e` is ordinary data with alternatives `ok` carrying a and
`err` carrying e. A pattern names an alternative together with its
payload, as `ok v` does. Alone, `ok` and `err` are names like any other,
so such a pattern binds the value. A computation returning a result may
independently have effects. Binding, passing and returning the value leave it intact.
`fail e` in a row is one instance of a non-resuming operation indexed by
the payload type e. In a term, `fail value` requests that instance with
the evaluated payload. Its absent success permits any required result
type. It cannot inhabit a pure proof or install an unchecked assumption.

**Propagation.** Check one postfix question mark as the following match
with fresh binders and the standard resolved operations. Local names cannot redirect the expansion.

```lyren
match input with
  | ok value  -> value
  | err cause -> fail cause
```

1. Evaluate the operand once. Keep its effects and select exactly one
   arm. Move the chosen payload according to its usage. On failure
   abandon the protected continuation up to the nearest matching handler.
   Skip subsequent work there and execute required cleanup. A failure
   handler cannot resume that continuation. A retry starts fresh work.
2. The operator applies to the preceding application. `read path?`
   propagates the result of the call and `read (path?)` propagates the
   argument first. `job.await?` propagates after awaiting. Each mark in
   `x??` removes one result layer. A surrounding pipe sees the success.
   Reject non-results including options. Choose the error explicitly
   with a match. Never insert a conversion, handler or propagation mark.
3. Keep the request unless impossible by the existing reachability
   rules. The standard empty type `never` has no constructors. Propagating
   `result a never` needs no failure instance. A private type with no
   visible constructors is not thereby empty. Do not consult an opaque
   producer's implementation to narrow its contract.
4. Respect [panic-free execution](30-execution.md#panic-free-safe-code).
   A closed boundary must allow or handle every remaining instance. A
   statically refuted operation stays invalid under a handler.

**Identity.** Compose requests by [row union](28-computation.md#effects).
Use checked type conversion, including transparent aliases. Distinct
nominal declarations remain distinct even with the same layout. A path,
coercion, common spelling or shared diagnostic code never merges domains.
An explicit `fail (a | b)` is one instance. It cannot discharge either
`fail a` or `fail b`. Preserve duplicates and branch order inside a
payload sum. Repeated requests of the same type contribute one possible
effect and retain every actual occurrence, ownership transfer and cost.

**Capture.** Use the ordinary [handler scope](28-computation.md#handler-values).
The standard handler family supports these two applications. Resolve it
by binding identity. The words attempt, ok, err and never introduce no
keywords. A handler receives only requests executed while installed.

| Protected expression with success type t | Result | Removed instances |
| --- | --- | --- |
| `with attempt (body)` | `result t e` | All statically determined failures, combined as e below |
| `with (attempt a) (body)` | `result t a` | Exactly `fail a` |

For a selector, a missing instance is legal. On normal completion return
`ok` of the entire body value, including any returned result. On the
first selected request return `err` of its payload, injected as necessary.
An unmatched request leaves this scope for its enclosing handler. The
sequence form `let _ := with attempt;` protects the remaining sequence
only. Function creation and future construction retain their latent rows.
An outer failure, cancellation, scoped escape or unrelated effect is never
implicitly converted into an error value.

**Making a sum.** Compute the least failure set of the protected body
before weakening to an ambient allowance. Determine the mapping once at
the handling site. A wider expected result cannot choose different tags.

* Zero distinct domains give `never`. One gives the domain itself.
* For two or more distinct domains, use their canonical row order and
  construct an ordinary right-associated binary sum. For a, b, c in
  that order, the injections are `inl x`, `inr (inl y)` and
  `inr (inr z)`. Each domain is an indivisible leaf, even when itself
  a sum. Never reassociate a leaf or remove a duplicate inside it.
* Order domains by structural comparison of normalized interface keys.
  Compare head identity first, then parameters left to right. Compare
  natural indices numerically, so `u8`, `u16`, `u32` occur in that order.
  Use fully qualified defining identities for named heads and fixed core
  constructor names for structural heads. Compare names by NFC UTF-8
  bytes, indices by binder position, sequences lexicographically with
  the shorter equal prefix first. Preserve component order and labels.
  Exclude local names, addresses, import aliases, hashes and discovery
  order. Publish the ordered injection map with the checked instance.
  A client uses that map across opacity boundaries.
* Compare prelude heads first, then declared heads, then structural
  heads. Within the prelude compare canonical family names before
  parameters. Within declared heads compare defining module paths by
  component (empty first), then declaration name and defining package
  identity as a tie breaker. Order structural heads arrow, product, sum,
  then remaining core heads by canonical name. Transparent aliases retain
  the original key. Bars group to the right.
* Reapplying `?` to the captured result requests one failure with that
  sum payload. To keep separate effects, propagate directly or capture
  only one domain. To translate errors, match on the payload and construct
  the desired value explicitly. A conversion that can fail contributes
  its own effects outside the original handler.

**Polymorphism.** Retain constraints while evidence is incomplete. A
single abstract e or repeated occurrences of e give one domain. Do not
unify independent variables to reduce the set. Require that equality,
ordering and injection choices used for a materialized sum are stable
under all admitted substitutions. A specialized impossible branch may
be erased without renumbering or changing an already checked interface.
Two arbitrary e and f may later
coincide. Reject an unresolved capture at the checking boundary. Keep
the row polymorphic until a concrete call, map into a chosen public sum
explicitly, or use a selector with a provable residual row.

An open tail may pass through all-failure capture only when it excludes
all additional failures. For selective capture require a determined
partition into the selected instance, if present, and a residual row
excluding it. Preserve unrelated open effects and their exclusions.
Never infer an exclusion from lack of uses in an unknown callback.
Do not change the selected overload or close a tail to satisfy capture.

**Boundaries and costs.** Check the failure edge at the request point.
Transfer the cause exactly once, including through injections, handlers
and returned results. Check every skipped owner. An outstanding linear
duty cannot disappear through an ignored error or disabled diagnostics.
Reject loans that would escape cleanup. Apply the existing [commit and
cleanup rules](29-concurrency.md#commitment) before delivering an outcome.
Capture does not reorder sibling failures, turn parent cancellation into
a retryable error or allocate an unbounded diagnostic history.

Check visibility of every exported domain and residual constraint.
Translate private failures at the defining boundary. A sum's branch map
is observable when returned as data. Changing it requires compatibility
review even if the machine layout is unchanged. Export a named domain
with explicit mapping when branch identity must survive internal changes.
Record handler identity, domain keys, row exclusions and injection maps
as dependencies of inference, previews and lowering.

A known local request may branch directly to cleanup and its handler.
Forward a payload into its destination when legal. Require no hidden
heap, stack unwinding runtime, type reflection or dynamic handler lookup
for a statically resolved local transfer. Apply [layout](24-layout.md)
and [cost](31-cost.md) rules to observable results and dynamic dispatch.
Elide a capture followed by propagation only after proving identical
destination, payload, cleanup, effects and evaluation order. Multiple
separate domains combined into one sum usually preclude that rewrite.

[EFF.FAIL cases](../tests/README.md#finding-work) cover parsing, inferred
rows, selective capture, returned values, ownership and public boundaries.

## Usage and lifetime

[Inferred usage contracts](10-elaboration.md#usage-inference-and-polymorphism)
distinguish consuming moves, retained borrows and mandatory cleanup.
Check higher-order forwarding and callback invocation separately.

| Operation | Obligation |
| --- | --- |
| Consume an owned value | Invalidate its old place unless it is copyable. Borrowed reads do not count as consuming uses. |
| Use twice on one path | Require a value that [copies](#copying) or explicit independent duplication. Two exclusive arms can each consume the same owner once. |
| Leave scope | Automatically destroy ordinary live owners. Require explicit discharge of linear obligations on every exit. |
| `drop x` | Consume x and run its synchronous destructor now. No subsequent use of x. |
| `linear x` | Require one consuming action on each path, including forwarding to a new owner. |
| `no_drop x` | Suppress automatic destruction of the payload without extending lifetimes or granting copy. Never hide an outstanding linear duty. |
| `no_drop.into_inner slot` | Consume the wrapper and recover its owner exactly once. Use an optional slot and replace with none for repeated attempts. |
| Fallible or asynchronous close | Expose the result or perform it in an explicit resource scope. Ordinary destruction cannot silently ignore mandatory close results. |

Register delayed cleanup with `let _ := with defer ...;`. Execute nested cleanups in reverse acquisition order on success, failure and early exit. A transaction closes before its connection. Register the whole await expression when cleanup must suspend. Do not destroy an uninitialized slot or destroy a moved payload twice. A partial move cannot remove fields required by a custom destructor. See [inferred requirements and public move permissions](26-destruction.md).

`ref a` borrows for sharing. `mut a` in a parameter requests exclusive access. See [explicit mut](#exclusive-arguments-and-explicit-mut) for creation and reborrowing. Infer automatic borrowing at argument positions according to the required type. A short exclusive reborrow suspends conflicting access to the parent without consuming it. A reserved exclusive borrow can permit temporary reads that end before activation. This also applies beyond the first argument.

An exclusive loan needs a mutable place: one that `mut e` made, a part of one, or
what another exclusive loan reaches. What a plain `let`, a declaration, an owned input
or a name of a pattern binds never changes, so no exclusive loan of it starts. Lend it
shared, or bind `mut e` first. Without this rule a second use that
[copies](#copying) could see a write to the first one.

Apply [non-lexical borrow checking](26-destruction.md#borrow-checking) and
[storage obligations](26-destruction.md#storage-obligations) together.
Write permission on a place does not eliminate the need for exclusivity.
An inferred state effect records an operation, never grants permission.

Infer regions from use and outlives constraints. Release a borrow at last use. State input-to-result relationships explicitly as `ref {r} a` when the public signature leaves multiple possibilities. Returning one of two references requires a usable common region. Never return a reference to a dead local. A function that lends only `nodes` does not prevent another function from updating separate `errors` when their published access sets establish disjointness. Treat unknown overlap conservatively. Erase region parameters after checking.

Capture only used places. Read-only access can capture a shared borrow. Mutation requires exclusive permission and sequential use. Moving a captured value out makes the closure one-shot, and [chapter 28](28-computation.md#functions) says which inputs take it. Verify the actual invocation bound: a known singleton can accept a one-shot function, a repeated traversal cannot, and an empty traversal still requires legal disposal. A closure, future or suspended continuation must not retain borrows past their regions.

### Exclusive arguments and explicit mut

Determine the capability of a place before loan conflict checking.
`mut p` reborrows a writable place, including a bare name, a field, an
element or a range. A conflict is an error and never selects a copy.
For a value or an immutable binding, `mut e` initializes fresh storage by
ordinary copy or move. It grants no write access through a shared loan.
To force an independent number, bind `let n := p.x` then `let q := mut n`.
A shared projection cannot supply an exclusive loan. A fresh place lives only in its storage scope. Parentheses do not copy.

Propagate an expected exclusive loan inward identically at a call, a
typed binding and a return. With `id : a -> a`, `bump (id x)` can choose
a = mut u32 and lend writable x. A fixed u32 result, a numeral or
`x + 0` cannot supply that loan. Never invent a writable temporary.
The [temporary rule](26-destruction.md) permits shared loans.

A block forwards the expectation to its final expression. Each reachable
match arm must supply a compatible live place. Evaluate only the chosen
arm and write its original location. Until last use exclude conflicts
with every possible origin unless path evidence excludes that origin.
Reject an escaping arm-local place. Without a loan expectation the
ordinary value and move rules still apply.

### Copying

One rule says whether a value may be used again after a consuming use: *a value
copies if everything that it holds copies*. Its structure decides, so no declaration
asks for it.

| Value | On a second use |
| --- | --- |
| Number, `bool`, `()`, raw pointer, `str`, `bytes`, shared loan | Copies |
| Product, record, sum, `option`, `result`, fixed array | Copies if each of its components, payloads or elements does |
| Function | Copies if each [capture](28-computation.md#functions) does |
| Value of a type declared with `new` | Moves, whatever it holds |
| Value of a recursive sum | Moves, since it owns the storage of its parts |
| Exclusive loan, `box`, `vector`, `string`, `cell`, future, linear value | Moves |
| Value of a type parameter | Copies where the type that a use puts there does |

```lyren
let color := (
  | red
  | blue
)

let point := (
  x : u32,
  y : u32,
)

let user_id := new u64
```

A `color`, a `point` and a `result point color` copy. A `user_id` moves. `new` hides
the structure, so it is the one way to make an owner of something that copies, such
as the number of an open file. To use such a value twice, lend it, or take it apart
where its constructor is visible.

- A sum is recursive if a payload leads back to it, directly or through other
  declarations. In such a group each payload position whose type leads back into the
  group holds a [handle](25-placement.md#finite-representation-and-costs), whichever
  member declares it.
- A function that uses a value of a type parameter twice needs a type that copies, in
  one arm or in all. Nobody writes that. It follows from the body and from the functions
  that the body uses, in groups of functions too, and each use of the name keeps to it,
  as `twice (box 3)` and `map twice boxes` do not. Such a use is an error at its place,
  and not in the function. An operation that a
  [handler](28-computation.md#handlers-by-clauses) answers takes the types of its uses in
  the same way.
- An interface records whether an exported type copies, and which type parameters of
  a function have to. A payload that owns something, added to a type that copied,
  changes the interface, and the comparison of two versions reports it.
- A copy is no event of the program, because nobody can change either value. A second
  use asks for no second storage. Bytes are written only where a value gets a new
  place, and the [cost](31-cost.md) of that counts its size.

## Placement and costs

There is no required tracing GC or implicit reference counting. Arrays, inline values, stack buffers, arena storage, ownership pointers and explicitly shared pointers express different storage and lifetime contracts. Recursive source declarations need no user-written box at each edge. Preserve finite representation, expose possible allocation and prohibit unrequested whole-structure copies. See [construction in place](25-placement.md) for scoped allocation, recursive handles and failure order.

- `stack.array u8 4096` uses bounded local storage. Each element starts as the [canonical default](07-defaults.md#generic-default) of its type, so a read before any write gives that value, here 0. The type therefore needs a default whose construction is pure. A compiler may leave out a store that no read observes. Storage that starts empty has the type `slots` of [the services](19-services.md), not `array`. A pointer into it cannot escape. An arena borrows or owns its backing region. Escape is bounded by that region.
- `box x` owns one allocation. `box.init` initializes the final destination directly. Select the allocator in an enclosing [`with (alloc r)` scope](25-placement.md) or by explicit argument. Propagate it through nested allocations. No silent alternative when the selected fixed arena is full. Expose `fail oom`.
- Pinning preserves the referent's address. Moving a permitted handle does not move its pinned value. Local pins cannot escape. An unpinned self-referential machine cannot be advanced. Values satisfying `unpin` need no additional pin obligation.
- `no_std` excludes dependencies on standard services. `no_heap` allows suballocation in a fixed arena. `no_alloc` disallows even that dynamic suballocation. Ordinary fixed stack storage remains available. Check transitive operations. These are build or capability conditions, not new declaration attributes.

Effects describe possibilities. Resource bounds describe quantities. For an operation count, add sequential costs, take the maximum over mutually exclusive branches and sum work that both parallel branches perform. For net change d and peak increment p, sequential composition yields `(d1 + d2, max(p1, d1 + p2))`. Allocating and releasing eight bytes twice costs sixteen cumulative bytes and eight peak live bytes. Distinguish stack, live storage, cumulative bytes and allocation count. Reject a hard limit that cannot be justified after lowering. Budgets for compile-time search count steps, not elapsed time.

## Places, bits and raw memory

[Addresses and access authority](23-provenance.md) defines the shared derivation rule for raw pointers, foreign loans and device mappings.

A place can support reading, writing, moving or borrowing independently. A bit field need not be addressable. Indexing a noncopyable element for inspection must not move it out of a live collection. Use `mem.replace` to return the old owner while leaving a valid replacement. `mem.swap` requires nonoverlap. A proof that two indices differ can justify two mutable element references if both bounds are established.

The type `array a n` records shape. Capacity and initialized length are distinct. A slice borrows a contiguous initialized range. Subranges stay within that range and lifetime. Splitting at a checked boundary yields disjoint parts. Reallocation invalidates views. Use [checked indexing](30-execution.md#indexing) with evidence such as `fin n` or a typed bounds failure. A byte view does not justify a typed view without size, alignment and validity evidence.

A raw pointer carries an address-space requirement. Typed offsets scale by element size. Access needs live provenance, sufficient bounds, appropriate alignment, initialization, valid representation and permission. Reusing an address does not revive the previous allocation. Device and host pointers are not interchangeable. Use `/ unsafe` at an unchecked boundary and `let _ := with unsafe;` to delimit justified operations. The boundary does not validate an invalid value, manufacture proof evidence or turn an invalid access into a defined one.

`mem.uninit` supplies storage, not a readable value. A normal read requires initialization along all incoming paths. Track the initialized prefix or fields during construction and clean up only those that became live. Zero initialization and bit reinterpretation need explicit validity conditions. `size_of` and `align_of` observe target representations. Respect padding, specified byte order, packed alignment and explicit layout. Preserve volatile accesses even when their results are unused. Reject an assembly contract that declares a wider result than the instruction defines. See [#70](https://github.com/ubugeeei-prod/lyren/issues/70) and [#75](https://github.com/ubugeeei-prod/lyren/issues/75).

## Sharing and asynchronous work

| Form | Constraint |
| --- | --- |
| `cell a` | A place with one owner that a shared loan can change. `cell e` makes one. `cell.get c` copies the contents, which must be copyable. `cell.set c v` drops the old contents, and `cell.replace c v` gives them back. All three have the effect `state r` for the region `r` of the cell. Never sync. |
| `rc a` | Explicit local strong counting. Neither send nor sync. A weak reference does not keep the payload alive. Upgrade can fail. |
| `ref_cell a` | Check conflicting access dynamically. Transfer requires send a. Never infer sync from interior mutability. |
| `mutex a` | Exclusive guard controls access. Transfer and sharing require send a. Finish the whole update before releasing the guard. |
| `arc a` | Atomic sharing requires send and sync for a. It does not add synchronization to arbitrary mutation. |
| `ref a`, `mut a` | Sending shared access requires sync a. Sending exclusive access requires send a. Both also require a sufficient lifetime. |

Combine these constraints through products and captures. `arc (mutex u64)` can cross threads. A task of `fork` may run on another [worker](29-concurrency.md#workers), so it must not capture an rc. Release synchronous guards before suspension. Channels transfer ownership and must expose closure. A bounded channel can exert backpressure. Atomic orders are operation-specific: release is invalid for a pure load. Volatile access supplies no inter-thread ordering.

`future` retains a computation. `fork` submits work. Postfix `.await` can suspend and carries the async effect. Creating two futures and awaiting them sequentially does not promise overlap. Scoped tasks cannot escape their parent. An unstarted future still owns its captures. Check cancellation paths, sendability and pinning at actual suspension points.

See [scope arbitration](29-concurrency.md#scope-arbitration) for result ownership.

Values cross at `fork`. What the body of the future moves or copies becomes the
task's own and needs send. What it borrows is shared access or exclusive access
of the table above. The result crosses back and needs send. A future that nobody
forks stays with its maker, so `join` and `race` of such futures ask for neither.
A function and a future retain what their bodies name, and their types show only
the effects. One without `state` in its row crosses, since nobody looks into a
cell without that effect. One with it crosses only where the places behind the
effect are known to cross. A function with `async` in its row may hand to a task
what its letters and type parameters stand for, so that has to cross too. So may one
that gives such a function, alone or in an option, or hands it to a callback. An
unknown constructor counts with its argument, as `f u32` may stand for `cell u32`. The
[cases](../tests/effects/tasks/sharing.lyr) show both sides.

`join` combines pending work. Capturing each child's failure with `attempt` before joining preserves ordered outcomes. Letting failure escape can cancel siblings. `race` cancels the losers and completes required cleanup before exposing the winner. Preserve sequential versus parallel failure structure, including failed rollback. Do not retry parent cancellation.

`retry 3` counts the first attempt. A timeout outside retry shares one deadline. A timeout inside starts per attempt and is retryable only when the failure policy selects it. Recreate consumed resources inside each attempt. A stream can suspend with retained state and must release it on early abandonment. An infinite definition still needs a separate productivity argument for finite observations. [Structured concurrency](29-concurrency.md) settles recovery, simultaneous events and bounded failure histories.

### Counted owners and synchronization

Use the defining modules under `env.std` and their [general names](18-interfaces.md#one-operation-one-name).
All state effects below refer to the object's region r. Include the
selected provider and payload cleanup effects at the sites that run them.

* `rc.new a` and `arc.new a` move a into a strong owner with
  `alloc, fail oom`. For either family, clone borrows a handle and returns
  another of the same kind. Downgrade borrows a strong handle and returns
  its weak counterpart. Upgrade borrows a weak handle and returns an
  optional strong one. All three change count state and may fail with
  out_of_range before count overflow, leaving counts unchanged. Once the
  last strong owner is gone, upgrade gives none. Never resurrect a payload.
  An arc upgrade races the final release as one atomic decision. Destroy
  the payload once and retain the control storage until the last weak
  duty ends. A payload view borrows a live strong owner for sharing.
  Weak handles inherit the family's transfer limits.
* `mutex.new a` and `rw_lock.new a` take ownership without a mandatory
  allocation. A reader-writer lock requires send for transfer and both
  send and sync for sharing. A shared guard admits shared reads only.
  One writer excludes every reader and writer. Mutex lock and rw_lock
  read_lock or write_lock borrow the lock. The waiting variants request
  `async, state r`. Their try_ counterparts use state r alone and
  report busy rather than wait. Reject statically evident reentry.
  Otherwise report reentrant before parking, including read-to-write
  upgrades. No automatic promotion. A wait ends before a guard exists.
* Acquisition returns `result (guard a) (lock_error a)`, using
  `read_guard a` for shared access. Errors are busy on try operations,
  reentrant or poisoned with an exclusive recovery handle. Never issue
  recovery under a shared lock. A poisoned reader must retry for exclusive
  recovery internally after releasing shared access and rechecking poison.
  Guards and recovery handles are affine, local to the task, never send
  and cannot cross suspension. Read borrows the guard's payload. Write
  requires a mutable exclusive guard and returns the previous value.
  No payload loan outlives the guard. Release once on every exit.
  `repair check handle` consumes the exclusive handle after edits, runs
  the declared total invariant check on the payload and returns a Boolean.
  Only success clears poison before unlock. Follow [recovery](29-concurrency.md#recovery).
* `channel.new n` returns a sender and one receiver with bounded capacity
  n and `alloc, fail oom`. Zero requires a rendezvous. No implicit
  unbounded queue. Sender cloning is explicit. Endpoints move between
  tasks only for send payloads and transferable storage. `send x tx`
  and `recv rx` borrow endpoints exclusively with `async, state r`.
  Send waits for room and returns `result () (a, send_error)`. Receive
  waits for a value or final sender closure, drains in commit order and
  returns `option a`. Try variants omit async and distinguish full or
  empty from closed. Receiver closure returns an uncommitted item with
  closed. Before commitment cancellation cleans the pending owner's
  value once. After commitment only the receiving side owns it.
  Wake waiters at closure. A failed try never publishes. A send publishes
  to the corresponding receive, not to unrelated payload accesses.

Apply these checks to captures, projections and derived implementations
after substitution. Raw pointers derive neither send nor sync. Sharing a reference requires
sync for its referent, even when the reference itself is exclusive.
An exclusive loan never copies. Disjoint fields can be lent separately.
An overlapping parent stays suspended until its child loan ends.
A counter protects its own updates only. Guard handles derive neither
send nor sync. Mark an exclusive guard dirty before granting access
that may mutate the protected value. Bind its invariant at construction
so a recovery caller cannot substitute a weaker check. A scoped task may borrow only until its mandatory join.
No cancellation path can detach a task with live loans.
