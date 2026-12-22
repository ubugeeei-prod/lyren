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
