# Construction in place

[24 · Validity, layout and optimization 1](24-layout.md) · [Contents](README.md) · [26 · Partial moves and destruction](26-destruction.md)

**Accepted next-dialect design.** Use [first-class handlers](28-computation.md#handler-values)
to select the allocation provider. A scope can protect one expression or
the remaining block. Both forms forward the final destination.

```lyren
let tree :=
  | a -> (
    | leaf a
    | node (tree a, tree a)
  )

let sample :=
  | -> node (leaf 1, leaf 2)

let a := with (alloc r) (leaf 42)
let b := (
  let _ := with (alloc r);
  sample ()
)
```

## Scope and evaluation

Evaluate `alloc r` once to make a handler. Install it before evaluating
the body once. No heap thunk or intermediate payload is required.
Restore the previous provider on every exit. For example, given two
slots and a provider that permits repeated use, the following constructs
two leaves in `r` with the previous provider restored between calls.

```lyren
let local  := alloc r
let first  := with local (leaf 1)
let second := with local (leaf 2)
```

Nested calls inherit the nearest provider unless
they explicitly select another. Creating a future does not run its body
or extend a borrowed provider's lifetime.

The handler supplies storage for requests issued during evaluation.
It neither allocates a wrapper for the result nor relocates earlier
allocations. In particular these expressions differ.

```lyren
let x := leaf 42
let y := with (alloc r) (x)
```

The first binding constructs once under the previous provider. The second
moves the handle if permitted. Its origin and lifetime remain unchanged.
An ordinary strict call such as store r (leaf 42) evaluates the leaf
before store takes control. Moving a whole tree into a new region requires
an explicit traversal or another checked transfer contract.

## Finite representation and costs

Compute size dependencies after substitution and alias expansion. Follow
inline fields through products, options, sums and nonempty arrays. Stop at
an existing handle, reference or function signature. The size of a callable
does not depend on the size of its answer. Compute its captured environment
separately, checking actual stored fields, escape, loans and effects.
An unsized capture cannot be hidden behind a signature.

Only a cycle of remaining inline edges requires implicit handles. In each
such strongly connected component, represent every participating recursive
sum by a unique owning handle to a tagged payload. Internal child fields
then store handles. Reject residual infinite layout. If all paths back
cross an existing indirection, the sum stays inline. Thus for
`let step := (| more (u32 -> step) | done u32)`, constructing `done 4`
requests no slot. Storing an already constructed function adds no request
either. Constructing its environment or invoking it has its own costs.
Check strict positivity on the original type, including arrow inputs,
before this analysis. See [function edges](../tests/types/layout/functions.lyr).
No implicit reference counting, tracing, deep copying or user-written box
is required. This layout does not imply positivity or termination.

For the tree above with u32 payloads, each materialized leaf or node
requests one payload slot. Evaluate child handles once left to right
before requesting the parent. Move the handles into its final fields.
An arena backed by an existing buffer makes three suballocations for
sample and zero system heap allocations. A node given two existing
children requests only its own slot. Do not count a move as allocation.
A nullary constructor with no stored payload can use an immediate tag.
An explicit box around a handle is a distinct storage request.

An arena can discharge the heap requirement but still consumes capacity.
A full arena reports `fail oom`. Never retry using the heap. Under no_alloc
reject a reachable dynamic slot request even in a fixed arena. Track node
storage, call frames and destruction depth separately. Recursive destruction
is not a constant-stack guarantee. A [hard stack bound](31-cost.md#stack-capacity) requires evidence.

## Storage in contracts

A constructor with a payload of a recursive sum requests `alloc, fail oom`, as
`box x` does. An inferred contract shows both. A written one must name them, or the
constructor is an error there, since nothing at `cons (x, xs)` looks like a request.

```lyren
let list := (
  | nil
  | cons (u32, list)
)

let one : u32 -> list / alloc, fail oom :=
  | x -> cons (x, nil)
```

`with attempt` takes the failure and `with (alloc r)` chooses who serves the request.
Neither takes `alloc` out of the row, since an arena is storage too. A guard has no
row, so it constructs no such value.

## Destination passing

An initialization destination is exclusive, aligned, sufficiently large,
live and initially uninitialized. A direct initializer acquires it before
running the initializer body. Thread it through returns, selected match
arms, aggregate fields and array elements. Produce the value there once.
The destination for a recursive handle is distinct from the slot for its
payload. Forwarding a handle slot does not reserve a second node.

At every optimization level, a promised direct initializer such as
box.init must not materialize a second whole aggregate, heap thunk or
implicit staging allocation. Small scalar and handle temporaries are
permitted. Reject incompatible aliasing, escaping destinations and
unsupported placement contracts instead of silently using a temporary.
Ordinary assignment of an existing value remains a move or copy.

Publish only after all required fields are live. On failure, cancellation
or early exit, destroy initialized fields and owned temporaries exactly
once in reverse acquisition order. Never run the whole destructor on a
partial value. Return storage according to the provider contract. A bump
arena need not rewind. If the parent request fails after both children
were built, clean up the right child then the left. A reservation failure
before a direct initializer starts must skip its body.

## Regions and checking

Infer outlives constraints for all reachable storage, including children
from other providers. A longer-lived parent does not prolong a child.
The end of an allocator binding is not necessarily the end of its backing
region. Forbid access after region reset, escape from a local region,
and moving pinned payloads. Keep provider requirements in exported
interfaces. Runtime allocation never becomes kernel reduction.

[Cases](../tests/placement.jsonl) use disjoint preallocated arenas r and s,
one slot per node and sufficient capacity unless specified. For event
rows use observable counting providers. A plus denotes a successful slot
request, a bang a failed one and a minus logical payload cleanup before
exit. Label leaves by value and parents by N. Exclude final teardown on
success. Compare traces and inspect generated code at zero and release
optimization, including through separate compilation. Scenario rows state
the required semantic observation. [Suite 41](../../../tests/compiler/placement/)
replays the earlier stage spelling. Its `alloc.in r e` corresponds to
`with (alloc r) (e)`. The target has no special lazy call to `alloc.in`.
The suite also replays the [handler cases](../tests/placement/handlers.jsonl),
which use the new syntax.
