# Computations and retained state

[27 · Checked transport of owned values](27-transport.md) · [Contents](README.md) · [29 · Structured concurrency profile 1](29-concurrency.md)

## Functions

A function value pairs code with a product of the places it retains.
The product is a semantic description. It need not exist in memory.
Ordinary binding, lambda clauses, partial application, handlers and
suspended computations use the same [usage judgment](10-elaboration.md).
Binding a computed value shares its result. Reading that binding does
not rerun its initializer. An explicit zero-input clause delays its body.

Compute captures on resolved free place paths. Split disjoint fields
where the [destruction contract](26-destruction.md) permits. Merge prefixes
and potentially overlapping dynamic indices to their nearest legal common
place. Reject incompatible simultaneous loans. Evaluate the callee then
supplied strict arguments once in source order, including labelled ones.
Carry delayed inputs without forcing. Partial application retains the
supplied values. Reject partial application across ambiguous overloads
until the first distinguishing type is known.

Choose shared access for reads, exclusive access for in-place writes
and ownership for consumption. When a borrowed capture would escape,
copy only an independently copyable value with identical observation
and unobservable place identity. Otherwise require explicit ownership
transfer through an owned binding or parameter. Never infer cloning,
heap promotion or reference counting. Check all exit paths, including
abandonment before invocation. Build and release fields using normal
product rules in first source-use order and reverse acquisition order.

Infer the weakest invocation permission that suffices.

| Body requirement | Caller must supply |
| --- | --- |
| Read retained places | Shared environment |
| Update and restore retained places | Exclusive environment for each call |
| Consume a retained owner without restoring it | Environment by value at most once |

Owning a capture does not by itself imply one-shot use. Mutable access
does not imply unbounded repetition. A linear obligation requires exactly
one discharge on every path, including zero-call paths. Bound invocation
counts across branches and loops. A suspended call retains its receiver
loan until completion or cleanup. Derive send and sync from all retained
fields and the invocation protocol.

A partial application consumes the owners that it holds, so it runs at most
once. A result, sum, product or array that a function gives away counts by its
parts, and a value of a type parameter by what an application puts there.

The permission is no part of a written type. `t -> u` tells the shape alone, as
[usage belongs to the binder](04-typed-clauses.md#usage-annotations).
Infer it for a function value from its body and for an input from the body that
receives it. An input that each path calls at most once, or passes once to such
an input, accepts a function that runs at most once. Reject that function where
a path may call the input again. Without a body to look at, as for the input of
a callback or the field of a record, the function may be called again. Write
`(f @ 1 : t -> u)` to demand exactly one call. An interface records what was
inferred for its inputs and results, so a caller never reads the body.

Use direct application for known code and inline storage for a known
environment. A statically known finite choice can use a tagged sum.
An abstract escaping closure with one hidden concrete representation
can use an opaque result. Heterogeneous open storage requires explicit
existential packaging with invocation and destruction operations, a
lifetime and supplied storage. A plain code pointer requires no runtime
environment and a matching ABI. No universal two-word or heap-backed
function representation. Report residual indirect calls and copies.

## Effects

A row is a finite set of operation identities with checked parameters
and an optional tail variable. Canonicalize by defining origin, operation
and normalized parameter identity. Keep distinct regions and failure types
distinct. Defer comparisons blocked on parameters. Do not solve a type
variable just to collapse two effects. Exclude the explicit prefix from
its tail. Duplicating a label in a union is idempotent. Executing the
operation twice still counts twice for usage and [cost](31-cost.md).

Infer least effects by union along sequencing and reachable alternatives.
A call adds callee evaluation, strict argument evaluation and invocation
effects. Carry invocation effects on the arrow until saturation, including
through a higher-order argument. Include implicit drops, handlers and
possible failures. A pure arrow can satisfy a wider allowance. No reverse
weakening. This inclusion rule creates no record or nominal subtyping.

Unify equal prefixes modulo ordering, then solve each distinct open tail
with the opposite residual prefix and one fresh shared tail. Propagate
exclusions and reject occurs cycles. A closed side cannot absorb extra
labels. For inclusion and unions retain lower and upper constraints until
solved. Generalize independent tails and their constraints only at eligible
pure bindings. Require an annotation at an escaping boundary if no unique
representable principal contract exists. Never silently close an unknown
callback row to pure. Separate row parameters erase after checking.

See [typed failure composition](21-resources.md#typed-failure-composition)
for non-resuming requests, selective removal and capture into data.

### Rows

The effects of a function type follow a slash, with a comma between two of them.
Neither their order nor a repeated one has a meaning. Brackets group a row, which a
function type among the components of a product or the fields of a record needs, since
the comma ends the component there. `()` is the empty row.

A declaration of the kind `effect` names a row. Its name stands for the entries of
that row wherever an effect may stand, also in another row:

```lyren
let web : effect := (io, fail u16)

let retry : (string -> string / (web, e)) -> string -> string / web, log, e
```

Such a name is no value and no type. Reject a row that holds itself, also through
others, and an unbound letter in the declaration, since no function binds it.

### Operations

An operation is a function that has a type and no value. A `let` may end after
its type if that is a function type whose last result has a row:

```lyren
let read_file : string -> result string io_error / fs.read

let write_file : string -> string -> result () io_error / fs.write
```

Call an operation, pass it and name it like any other function. Its row says
what a call requests, and the nearest handler or the host answers the call.
Any other type needs a value behind it: `let f : u32 -> u32` is an incomplete
declaration, and so is `let x : u32 / io`, since a value requests nothing.

The host knows its operations by their names. A unit that declares one of them
must give it the type and the row that it has. So no declaration hides what a
call does: reading a file has `fs.read`, and a type that says `log` instead is
an effect error at the declaration. The [program entry](30-execution.md#program-entry)
says which requests may reach the host.

## Handler values

A handler is an ordinary value. Constructing, binding or passing one does
not install it. Its type retains the handled instances, input and result
types, residual effects, capture lifetimes and usage requirements. Reuse
requires reusable captures and a reusable handler. Each invocation still
has its own one-shot continuation. Reject a handler that outlives a loan
in its environment, even if it has never been installed.

```lyren
let local := alloc r
let one   := with local (leaf 42)
let two   := (
  let _ := with local;
  leaf 42
)
```

In prefix position, `with` takes a handler name or grouped expression,
then a parenthesized body. In a sequence, `let _ := with h;` protects the
remaining sequence. Select the form by the body or semicolon after the
handler, independent of indentation and types. Group a computed handler
as in `with (alloc r) (leaf 42)`. Keep the infix uses after a match
subject and after a nominal representation distinct.

Evaluate the handler expression once in the surrounding environment.
On failure, skip the body. Otherwise install the handler, run the body
under it, and restore the surrounding environment on every exit. Nesting
composes scopes from outside to inside. The nearest matching handler
receives each request. Installing a handler does not relocate earlier
results or implicitly make ordinary function arguments lazy. See
[allocation and destination passing](25-placement.md).

A complete handler removes exactly the instances it handles from the
protected computation. Charge effects of the handler clauses themselves
in the surrounding scope. Delegation reintroduces the operation. A resumed
continuation runs under the handler with its remaining row. Solve recursive
effect dependencies to the least supported fixed point. Reject unbounded
parameter growth without a checked invariant. One-shot resumption and
[cleanup](29-concurrency.md) apply even when the resulting row is empty.
Handling an allocation request does not prove absence of allocation.

For a nonallocating map adapter, constructing an iterator from evaluated
inputs only retains the source and callback. Polling has the union of
source and callback effects. The empty path invokes no callback. Consuming
a future similarly exposes its pending operations. Construction, invocation
and disposal have separate summaries. Only a total, verified pure
interpretation can participate in definitional equality.

## Suspension

Check [evidence across mutation](26-destruction.md#evidence-across-mutation)
on pending, ready and cancellation edges.

Represent a future as a one-owner state machine. Each state is the product
of places live across its suspension, including pending child state, cleanup
responsibilities and any live handler environment. The frame is their
[sum](24-layout.md) with initial, finishing and terminal states. Construction
evaluates strict inputs and captures them. No body runs before first poll.
Postfix .await drives a child within its parent. Only explicit submission
creates independently scheduled work. No implicit stack or task allocation.

Poll requires exclusive access. It produces pending or transfers a ready
result once. Reject reentrant polls, polls after consumption and use after
cancellation. Install a wake registration before the final readiness check
or use a proved equivalent handshake. A wake racing with polling records
an outstanding notification. Coalesce repeated wakes without losing the
last one. Revoke registrations and wait for in-flight callbacks before
reusing storage. Waking a completed task cannot resurrect it.

Move freely before establishing an interior loan. Pin the final destination
before a suspension retaining an address into the frame. Preserve its address
through cleanup. Reuse a slot only after its loan, pin and destruction
obligations end on every incoming path. A temporary retained only for
cleanup is live. Migration requires send evidence for each reachable state.
Reject an infinite by-value recursive frame unless explicit bounded storage
or a verified iterative transformation breaks the cycle.

On cancellation follow the [commit order](29-concurrency.md). Drop exactly
the initialized live fields. Mandatory asynchronous close transitions to
finishing and must be driven to completion by the owning scope. Synchronous
drop cannot abandon it. Unpolled destruction releases only captures.
Inline a child, fuse polls or erase a suspension only when wake, effect,
fairness, cancellation and destruction observations remain valid.

### Awaitable values

On a value, `x.await` drives exactly one asynchronous computation.
Evaluate x once. A future already provides the required computation.
For another type use the standard `awaitable` protocol's checked
`into_future` operation once. Require a unique associated output type,
latent row and concrete future representation. The conversion consumes
its input and must produce an actual future directly. Never recursively
search for conversions. An output that is itself a future still requires
a second await.

Use a parameter's declared evidence or the canonical implementation
registered by the nominal owner under [dictionary coherence](18-interfaces.md).
An ordinary import, a same-named function or a field cannot install an
adapter. To select a different policy explicitly construct a future or
a nominal wrapper. Module paths remain module paths. A value field
spelled await can be bound through a labeled pattern. An attached value
`.await` always denotes the operation.

Include receiver evaluation, conversion, polling, suspension and cleanup
in their respective effects and cost summaries. Check the converted
future's captures, loans, usage, pinning and migration at the same points
as a directly constructed future. No implicit allocation, task submission,
boxing or additional scheduling boundary. A known adapter may inline
only while preserving the checked observations.

A product or collection of futures has no derived awaitable instance.
Choose an explicit [scope policy](29-concurrency.md#scope-arbitration).
Even a singleton product needs that choice. A result is data until
propagated. In `x.await?.field`, only the success payload is projected.
