# Partial moves and destruction

[25 · Construction in place](25-placement.md) · [Contents](README.md) · [27 · Checked transport of owned values](27-transport.md)

**Next dialect.** Infer the fields required by custom destruction inside
the defining module. Outside it, allow only explicitly published partial
moves. Ordinary aggregates without a custom destructor retain structural
field moves subject to visibility, loans and linear obligations.

## A file and its buffer

Consider a file_stream with two owned fields. Its destructor closes file and
the compiler separately drops buffer if still live. The following
examples assume a visible, noncopyable buffer and a move permission for it.

```lr
let detach :=
  | (stream : file_stream) -> stream.buffer
```

This transfers buffer to the caller. Destruction of the remaining stream
closes file once. It never constructs a reference to the incomplete stream.
Moving file out would leave the destructor unable to close it.

## The checked interface

1. Compute the set of projections that must be live at custom destructor
   entry. Include reads, borrows, writes requiring an old value, moves,
   deferred work, all possible branches and transitive callee requirements.
   Iterate mutually dependent summaries to a fixed point. Widen an
   unknown access to its containing place. Passing the whole receiver to
   an opaque helper requires the whole receiver. A destructor that can
   observe the receiver as a complete value also requires all fields.
2. Before taking a field, check its path against every enclosing custom
   destructor. Reject overlap in either prefix direction or any unresolved
   overlap. A sibling is independent only if its storage and invariants
   are disjoint. Also reject a move that invalidates a surviving dependent
   field, pin, loan, discriminant or representation invariant. Check the
   selected variant before moving a payload. Copy reads leave it live.
3. At an export boundary record an explicit set of movable projections,
   checked against the inferred requirements. For custom destruction an
   omitted set grants no external partial moves. A grant for a field
   permits taking that complete field. Deeper moves must independently
   satisfy every enclosing boundary. Never expose private field names
   through a public summary. Clients conservatively retain all ungranted
   fields. Publish the required public complement and an opaque obligation
   for hidden state. A grant does not change ordinary visibility.
4. Check this promise when compiling the provider, including under generic
   substitutions. A new use of a granted field in Drop fails there even
   if no current client moves it. Changes within the promise do not
   invalidate clients solely for inference. Include the normalized public
   contract in interface identity and track inlined code separately.
   Neither specialization nor LTO grants additional client rights.

The contract is part of the module interface. No runtime permission table
or new keyword is required. Use the [interface contract](18-interfaces.md) for public grants.

## Initialization and loans

For each owned projection distinguish definitely live, definitely absent
and path-dependent. Reads and moves require definite liveness. A whole
use requires every required component. Reinitialization of an absent
field restores its liveness only after the initializer succeeds. Check
write permission and the resulting aggregate invariants. At a join,
retain live facts common to all predecessors and conditional cleanup
for the rest. A loop must hold at its back edge as well as its entry.

Shared loans can overlap. A reserved exclusive loan allows temporary
shared readers only until activation. Reject overlapping moves, writes
and competing exclusive reservations. Activation requires all conflicting
readers to have ended. During a reborrow suspend the parent's conflicting
permissions. Last use includes deferred cleanup and suspended continuations.
For indexed places require checked disjointness or use an explicit split
that checks bounds at runtime. Distinct syntax alone proves nothing.

## Borrow checking

**Full-language contract.** Keep the [existing syntax](21-resources.md#usage-and-lifetime).
For overlapping ordinary storage, permit any number of shared loans or
one active exclusive loan. Two independently usable exclusive loans are
forbidden even when neither callee writes. A shared loan also excludes an
active exclusive loan. Ownership alone never overrides a live conflict.
Check every access through its authorizing path, including implicit calls.
Interior mutation requires its own checked protocol. It cannot issue two
overlapping exclusive references.

| Operation through an independent path | Shared loan | Exclusive reservation | Active exclusive loan |
| --- | --- | --- | --- |
| Read or borrow shared | Allow | Allow until activation | Reject |
| Reserve an eligible exclusive call input | Check again at activation | Reject | Reject |
| Activate or immediately borrow exclusively | Reject | Reject another loan | Reject |
| Write, move out, destroy or release | Reject | Reject | Reject |

The table assumes overlap and otherwise valid operations. A reborrow
derives a child from the authorizing loan. Suspend conflicting parent
rights throughout the child use, including uses through aliases. Restore
only still-valid rights after the child ends. Independent sibling fields
may be borrowed exclusively together. A whole object overlaps every
field. Unknown indices overlap unless a checked split or valid proof
establishes disjoint ranges. Preserve dependent and representation
invariants even for physically disjoint bytes.

### Location-sensitive loans and non-lexical regions

Use the [rustc MIR pipeline](https://rustc-dev-guide.rust-lang.org/borrow-check.html)
for moves and constraint generation. Use the location-sensitive
[Polonius loan rules](https://rust-lang.github.io/polonius/rules/loans.html)
as the semantic baseline for loan flow. An origin here is a set of
possible loans at a program point, distinct from the allocation origin
in the [pointer contract](23-provenance.md). Use Lyren's typed control-flow
graph before optimization. No external solver or runtime loan table is
required.

1. Lower each body to ordered operations on places. Identify storage roots,
   field, variant, dereference and index projections, loan issuance, uses,
   moves, writes, storage death and implicit drops. Include failure,
   deferred work, suspension, resumption and cancellation successors.
2. Build move paths. Propagate possible initialization and possible
   absence forward to a fixed point. Require definite initialization
   for reads. An assignment restores only the initialized subtree.
   Keep conditional cleanup obligations separate from loan liveness.
3. Compute use and drop liveness backwards, including all values retained
   by closures, handlers and pending cleanup. Keep signature regions
   universal. Generate fresh local origins and point-specific subset
   constraints from assignments, calls and reborrows, respecting variance.
   Track distinct entry and operation points so issuance, access and
   invalidation remain ordered. An outlives bound allowing a reference
   from a to be used at b carries its possible loans from a into b.
4. At each point seed the issued loans, close the local subset edges
   transitively and propagate membership along those edges. Carry a subset
   relation to a successor only when both endpoints remain live there.
   Carry a loan in an origin to a successor only if that origin stays live
   and the loan was not killed. Keep universal placeholders live and
   validate their flows against declared or implied bounds. Reject
   escaping locals and unproved universal relations. Iterate to the least
   fixed point, taking unions at joins and revisiting loop back edges.
5. A loan is live at a point when a live origin there contains it.
   Check invalidations against incoming live loans before stopping
   propagation. Killing a fact cannot excuse the conflicting operation.
   Overwriting a reference variable alone cannot kill a loan held by
   another live origin. Check each access against initialization,
   authority, the conflict table and cleanup obligations.
6. A returned loan on a lookup hit can flow into the return origin only
   on that path. On a miss with no retained loan, allow insertion and a
   fresh borrow, including on a retry loop. Reject the write when an alias
   survives on that edge. A function returning a reference derived from
   either input may retain both at a join. Use published access summaries,
   never a guess from the current callee body, to split a receiver.
7. A fast conservative pass may prove acceptance. Resolve possible
   conflicts with point-sensitive facts before reporting a loan error.
   Sparse or incremental solvers must agree with full recomputation.
   Check every exit. Early loan expiry cannot move observable destruction.
   Keep [raw access validity](18-interfaces.md#raw-access-model) separate.

### Reservation and activation

Follow [two-phase borrowing](https://rustc-dev-guide.rust-lang.org/borrow-check/two-phase-borrows.html)
for eligible compiler-inserted exclusive borrows and reborrows passed
directly to a single call. Lyren uses positional application, so eligibility
is independent of argument position. Require one activation use dominated
by the reservation. Explicit loans, stored references and escaping partial
applications take effect immediately.

Reserve while evaluating the argument. Check all live overlapping loans
again immediately before entering the call. Activate only on success.
Discard unactivated reservations on failure. Use the inferred lifetime
after activation, including any loan carried by the result. A call returning
a reference does not automatically end its input loan.

For a writable stream, `reserve stream (size stream)` permits a temporary
reader that ends before entry. `append stream stream` with exclusive and
shared inputs fails at activation. `swap stream stream` with two exclusive
inputs already fails at the second reservation. See the [loan matrix](../../../tests/compiler/destruction/README.md#loan-matrix)
and [region inference reference](https://rustc-dev-guide.rust-lang.org/borrow-check/region-inference.html).

## Storage obligations

Track the right to release storage separately from the live payload.
This is a static obligation unless a provider requires runtime tracking.

1. A successful reservation establishes an origin, layout, provider and
   release policy. No payload is live yet. Register each initialized
   projection after success. On failure use the construction cleanup
   below. A failed reservation creates no release duty.
2. A move transfers the relevant obligation once. No copy of an address
   transfers it. Moving a handle need not move the payload. Reject a
   relocation of pinned storage or invalidation of a live loan, including
   vector growth that may relocate and arena reset. End every affected
   safe loan before invalidating storage. Stale raw pointers stay invalid
   even when a later allocation reuses the numeric address.
3. On ordinary cleanup destroy live payloads before returning storage
   through the matching provider with its required layout. Reject duplicate
   release and mismatched providers. Stack slots end with their storage
   scope. A bump provider can reclaim in bulk after outstanding payload
   duties are discharged and dependent loans have ended. The last strong
   owner of an explicitly counted value destroys its payload. Outstanding
   weak handles can postpone control storage reclamation.
4. Preserve explicit [manual destruction and linear duties](21-resources.md#usage-and-lifetime).
   Suppressing automatic destruction cannot justify reading dead bytes or
   reclaiming storage beneath a safe reference. Do not assume eventual
   reclamation of cycles. No tracing collector or implicit counting is
   required.

The [scenario ledger](../tests/destruction.jsonl) distinguishes pending
`nll_` and `storage_` observations from executable stage evidence.

## Field updates

Given a writable point declared with independent fields x then y, both
statements below are legal. Either statement can also stand alone.

```lr
p.y := 42;
p.x := p.y + 1;
```

A field projection selects a place. [Product order](02-language.md#labels-spread-and-assignment)
governs construction and matching. It does not impose a write order on
existing storage. Check access and write authority along the path, including
nested projections. A shared reference alone grants no direct write.
A live borrow of x may survive a write to y when their storage and
invariants are disjoint. A live shared borrow of p or y blocks that write.

Evaluate the replacement once before overwriting the field. If evaluation
fails, the assignment has performed no store or implicit drop. Effects of
the right side still stand. On replacement, drop the old live field once
under its normal cleanup rules. An absent field has no old value to drop.
Do not run the enclosing destructor, repeat initializers, copy sibling
owners or invalidate loans to independent fields. To keep the old value
use [mem.replace](21-resources.md).

Require the resulting value to satisfy its invariants. For a length n
and a live field of type `array u8 n`, changing n alone to an incompatible
length fails. Construct and assign a valid whole replacement when the
fields must change together. Check the same conditions across module
boundaries and after optimization.

[Target observations](../tests/defaults/products.jsonl) distinguish these
writes from constructing a new product.

## Exit paths

Construction failure follows [partial initialization](25-placement.md).
Before publication there is no complete-object destructor. Once published,
retain its cleanup obligation through partial moves, even if it requires
no fields. A whole move transfers that obligation. Explicit whole-value
drop requires a whole value. Automatic residual cleanup uses a restricted
receiver with only the checked projections. Never fabricate a full
reference, inspect a hole or pass incomplete storage across a whole-value ABI.

On normal exit, failure, early escape, cancellation or supported unwinding,
run applicable cleanups once in reverse acquisition order. At an owner's
cleanup run its custom destructor first, then remaining live fields in
reverse declaration order, recursively. A field consumed during custom
destruction is no longer live. A moved field belongs to its new owner.
Reinitializing a field never registers a second whole-object destructor.
An unhandled linear duty rejects the program. Ordinary destruction cannot
fail or suspend. Explicit resource scopes handle those cases separately.

Remove statically known drop tests. For a path-dependent cleanup, specialize
control flow or retain only the necessary state. No fixed runtime mask
belongs to the value layout. Check externally observable order at every
optimization level. Never promise free conditional cleanup.

[Scenarios](../tests/destruction.jsonl) start from the file example unless
specified. Each is independent. Check semantic observations and rejection
reasons, not diagnostic strings. The [finite model](../tests/drop_model.lr)
checks the core two-field permission rule. It does not check the compiler.

Run `lr exec lyren/.x/tests/drop_model.lr` from the repository root. The
S0 model writes 1 if all sixteen combinations agree with the oracle and
0 on the first mismatch. Check both the exit status and the output.
