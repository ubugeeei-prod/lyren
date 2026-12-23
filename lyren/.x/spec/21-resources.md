# Effects, resources and concurrency

[20 · Standard library operation index](20-std-crosswalk.md) · [Contents](README.md) · [22 · Memory model 1](22-memory.md)

[Specification](README.md) · Book chapters 5–9, 15.2–15.5 · R001–R025, R043–R061, R069–R095

See the [memory model](22-memory.md) for atomic operations and the
[layout contract](24-layout.md) for validity and compact sums.

## Effects and handlers

A slash on a function result describes operations that invocation can request. `path -> result string io_error / fs.read, alloc, fail oom` separates returned I/O failures from effectful reading, possible allocation and allocator failure. Preserve latent effects through higher-order calls. An explicitly pure function fits a wider allowed effect set. An ambient allowance does not force the function to perform the operation.

Sequence combines the effects of reachable computations. A match includes all reachable alternatives even though only one runs. Resolve unhandled operations at invocation, including operations in closures. The nearest handler handles a request or delegates to an outer implementation. Default resumption re-enters the same handler. The implementation can receive the remaining computation, decline to resume it where permitted, or consume it once. Do not duplicate a captured frame by default. Retry constructs another computation.

```text
let checked =
  | path -> (
    let _ = with attempt;
    validate (parse (read path))
  )
```

[Panic-free safe code](30-execution.md#panic-free-safe-code) forbids
partial extraction and implicit aborts. A plain let binds the whole result. Postfix `?` takes the success payload or requests failure. Combine distinct failure types as distinguishable alternatives, deduplicating equal types. `attempt` turns the enclosed failure into result data without hiding unrelated effects. Scoped escape, failure, abandonment and cancellation all count as exits for ownership.

Ordinary arguments are strict. A `lazy (a / e)` parameter delays evaluation and carries the latent effect. `force` consumes that computation. Share its result by binding it. Repeated execution uses an ordinary function. Only explicit memoization reuses a keyed result. An unused lazy argument must be safe to abandon. For Boolean conjunction, false can ignore the delayed right side. For disjunction, true can ignore it. The evaluation behavior follows from the parameter and clauses, without a special short-circuit evaluation mode imposed on all overloads.

An update to region r has effect `state r`. Hide it at a function boundary only if the state cannot be observed or escape. A caller's borrowed storage is observable. A total local-state calculation may participate in conversion only through a justified pure interpretation. Neither hidden allocation costs nor possible divergence disappear with local state.

## Usage and lifetime

[Inferred usage contracts](10-elaboration.md#usage-inference-and-polymorphism)
distinguish consuming moves, retained borrows and mandatory cleanup.
Check higher-order forwarding and callback invocation separately.

| Operation | Obligation |
| --- | --- |
| Consume an owned value | Invalidate its old place unless it is copyable. Borrowed reads do not count as consuming uses. |
| Use twice on one path | Require copy or explicit independent duplication. Two exclusive arms can each consume the same owner once. |
| Leave scope | Automatically destroy ordinary live owners. Require explicit discharge of linear obligations on every exit. |
| `drop x` | Consume x and run its synchronous destructor now. No subsequent use of x. |
| `linear x` | Require one consuming action on each path, including forwarding to a new owner. |
| `no_drop x` | Suppress automatic destruction of the payload without extending lifetimes or granting copy. Never hide an outstanding linear duty. |
| `no_drop.into_inner slot` | Consume the wrapper and recover its owner exactly once. Use an optional slot and replace with none for repeated attempts. |
| Fallible or asynchronous close | Expose the result or perform it in an explicit resource scope. Ordinary destruction cannot silently ignore mandatory close results. |

Register delayed cleanup with `let _ = with defer ...;`. Execute nested cleanups in reverse acquisition order on success, failure and early exit. A transaction closes before its connection. Register the whole await expression when cleanup must suspend. Do not destroy an uninitialized slot or destroy a moved payload twice. A partial move cannot remove fields required by a custom destructor. See [inferred requirements and public move permissions](26-destruction.md).

`ref a` borrows for sharing. `mut a` in a parameter requests exclusive access. `mut e` in a value creates a mutable place. Infer automatic borrowing at argument positions according to the required type. A short exclusive reborrow suspends conflicting access to the parent without consuming it. A reserved exclusive borrow can permit temporary reads that end before activation. This also applies beyond the first argument.

Apply [non-lexical borrow checking](26-destruction.md#borrow-checking) and
[storage obligations](26-destruction.md#storage-obligations) together.
Write permission on a place does not eliminate the need for exclusivity.
An inferred state effect records an operation, never grants permission.

Infer regions from use and outlives constraints. Release a borrow at last use. State input-to-result relationships explicitly as `ref {r} a` when the public signature leaves multiple possibilities. Returning one of two references requires a usable common region. Never return a reference to a dead local. A function that lends only `nodes` does not prevent another function from updating separate `errors` when their published access sets establish disjointness. Treat unknown overlap conservatively. Erase region parameters after checking.

Capture only used places. Read-only access can capture a shared borrow. Mutation requires exclusive permission and sequential use. Moving a captured value out makes the closure one-shot. Verify the actual invocation bound: a known singleton can accept a one-shot function, a repeated traversal cannot, and an empty traversal still requires legal disposal. A closure, future or suspended continuation must not retain borrows past their regions.

## Placement and costs

There is no required tracing GC or implicit reference counting. Arrays, inline values, stack buffers, arena storage, ownership pointers and explicitly shared pointers express different storage and lifetime contracts. Recursive source declarations need no user-written box at each edge. Preserve finite representation, expose possible allocation and prohibit unrequested whole-structure copies. See [construction in place](25-placement.md) for scoped allocation, recursive handles and failure order.

- `stack.array u8 4096` uses bounded local storage. A pointer into it cannot escape. An arena borrows or owns its backing region. Escape is bounded by that region.
- `box x` owns one allocation. `box.init` initializes the final destination directly. Select the allocator in an enclosing [`with (alloc r)` scope](25-placement.md) or by explicit argument. Propagate it through nested allocations. No silent alternative when the selected fixed arena is full. Expose `fail oom`.
- Pinning preserves the referent's address. Moving a permitted handle does not move its pinned value. Local pins cannot escape. An unpinned self-referential machine cannot be advanced. Values satisfying `unpin` need no additional pin obligation.
- `no_std` excludes dependencies on standard services. `no_heap` allows suballocation in a fixed arena. `no_alloc` disallows even that dynamic suballocation. Ordinary fixed stack storage remains available. Check transitive operations. These are build or capability conditions, not new declaration attributes.

Effects describe possibilities. Resource bounds describe quantities. For an operation count, add sequential costs, take the maximum over mutually exclusive branches and sum work that both parallel branches perform. For net change d and peak increment p, sequential composition yields `(d1 + d2, max(p1, d1 + p2))`. Allocating and releasing eight bytes twice costs sixteen cumulative bytes and eight peak live bytes. Distinguish stack, live storage, cumulative bytes and allocation count. Reject a hard limit that cannot be justified after lowering. Budgets for compile-time search count steps, not elapsed time.

## Places, bits and raw memory

[Addresses and access authority](23-provenance.md) defines the shared derivation rule for raw pointers, foreign loans and device mappings.

A place can support reading, writing, moving or borrowing independently. A bit field need not be addressable. Indexing a noncopyable element for inspection must not move it out of a live collection. Use `mem.replace` to return the old owner while leaving a valid replacement. `mem.swap` requires nonoverlap. A proof that two indices differ can justify two mutable element references if both bounds are established.

The type `array a n` records shape. Capacity and initialized length are distinct. A slice borrows a contiguous initialized range. Subranges stay within that range and lifetime. Splitting at a checked boundary yields disjoint parts. Reallocation invalidates views. Use [checked indexing](30-execution.md#indexing) with evidence such as `fin n` or a typed bounds failure. A byte view does not justify a typed view without size, alignment and validity evidence.

A raw pointer carries an address-space requirement. Typed offsets scale by element size. Access needs live provenance, sufficient bounds, appropriate alignment, initialization, valid representation and permission. Reusing an address does not revive the previous allocation. Device and host pointers are not interchangeable. Use `/ unsafe` at an unchecked boundary and `let _ = with unsafe;` to delimit justified operations. The boundary does not validate an invalid value, manufacture proof evidence or turn an invalid access into a defined one.

`mem.uninit` supplies storage, not a readable value. A normal read requires initialization along all incoming paths. Track the initialized prefix or fields during construction and clean up only those that became live. Zero initialization and bit reinterpretation need explicit validity conditions. `size_of` and `align_of` observe target representations. Respect padding, specified byte order, packed alignment and explicit layout. Preserve volatile accesses even when their results are unused. Reject an assembly contract that declares a wider result than the instruction defines. See [#70](https://github.com/ubugeeei-prod/lyren/issues/70) and [#75](https://github.com/ubugeeei-prod/lyren/issues/75).

## Sharing and asynchronous work

| Form | Constraint |
| --- | --- |
| `rc a` | Explicit local strong counting. Neither send nor sync. A weak reference does not keep the payload alive. Upgrade can fail. |
| `ref_cell a` | Check conflicting access dynamically. Transfer requires send a. Never infer sync from interior mutability. |
| `mutex a` | Exclusive guard controls access. Transfer and sharing require send a. Finish the whole update before releasing the guard. |
| `arc a` | Atomic sharing requires send and sync for a. It does not add synchronization to arbitrary mutation. |
| `ref a`, `mut a` | Sending shared access requires sync a. Sending exclusive access requires send a. Both also require a sufficient lifetime. |

Combine these constraints through products and captures. `arc (mutex u64)` can cross threads. An executor that can migrate work must reject an rc capture. Release synchronous guards before suspension. Channels transfer ownership and must expose closure. A bounded channel can exert backpressure. Atomic orders are operation-specific: release is invalid for a pure load. Volatile access supplies no inter-thread ordering.

`future` retains a computation. `fork` submits work. Postfix `.await` can suspend and carries the async effect. Creating two futures and awaiting them sequentially does not promise overlap. Scoped tasks cannot escape their parent. An unstarted future still owns its captures. Check cancellation paths, sendability and pinning at actual suspension points.

`join` combines pending work. Capturing each child's failure with `attempt` before joining preserves ordered outcomes. Letting failure escape can cancel siblings. `race` cancels the losers and completes required cleanup before exposing the winner. Preserve sequential versus parallel failure structure, including failed rollback. Do not retry parent cancellation.

`retry 3` counts the first attempt. A timeout outside retry shares one deadline. A timeout inside starts per attempt and is retryable only when the failure policy selects it. Recreate consumed resources inside each attempt. A stream can suspend with retained state and must release it on early abandonment. An infinite definition still needs a separate productivity argument for finite observations. Recovery, simultaneous events and bounded failure histories remain open [#73](https://github.com/ubugeeei-prod/lyren/issues/73).
