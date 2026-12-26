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

### Joining latent effects

With no expected type, solve reachable alternatives together, including
array elements. For result arrows with identical inputs, modes, binders
and capture obligations, take the least union of latent rows and recurse
on results. Preserve row variables and solve inclusion constraints.
Require equality at arrow inputs and through mutable or invariant
positions. Never union callbacks in a negative position. Recurse through
matching immutable products, fixed arrays and covariant option payloads.
Keep nominal records invariant absent checked variance evidence. This
introduces no structural subtyping. If no unique representable join
exists, request a type. A written expectation checks each arm separately.

Selecting a function runs only the selector's effects. Calling it charges
the joined row. Reordering disjoint arms preserves typing. Do not reorder
runtime tests or overload candidates. A pure caller cannot invoke the
result merely because the first arm was pure.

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
declaration, and so is `let x : u32 / io`, since a value requests nothing. A function
of another language has the body [`foreign`](35-abi.md#foreign-functions).

The host knows its operations by their names. A unit that declares one of them
must give it the type and the row that it has. So no declaration hides what a
call does: reading a file has `fs.read`, and a type that says `log` instead is
an effect error at the declaration. Each effect of the host admits itself alone:

| Effect | What a call asks for |
| --- | --- |
| `io` | An argument of the program, or bytes of a standard stream |
| `fs.read`, `fs.write` | What a file or a directory holds and what stands at a path, or that it changes |
| `process` | Another program, which may do anything that the system lets it do |
| `clock` | The time |
| `random` | Bytes that nobody can guess |
| `net` | A connection to another program, or a port where one can call |
| `async` | A turn for the other tasks of the scope, with `give_turn`, or until a time, with `pass_time`. The scheduler answers both, see [chapter 29](29-concurrency.md). Beside `process`, that the other tasks run while a program does, and beside `fs.read`, that they run while the system reads a file, and beside `net`, that they run while a connection waits for the other end |

The [program entry](30-execution.md#program-entry)
says which requests may reach the host.

### Operations of a program

An operation that the host does not know belongs to the program. Its row names the
operation itself, with the parameters that tell two of its requests apart:

```lyren
let ask : () -> u32 / ask

let get : () -> s / get s

let put : s -> () / put s

let stop : x -> a / stop x
```

What stands in the row is an *entry*, also `io` or another effect of the host. `get u32`
and `get string` are two entries, and
each call chooses the parameters that the entry leaves out. The module of the
operation belongs to its identity. Every call adds its entry to the row of its caller,
and a row of a function may name an entry like any other effect.

The arguments of a call and the type that is expected of it tell the parameters. If they
leave one open, it is that of the only entry of the operation in the row around the
call: under a handler of `get u32` the call in `get () + 1` gives a `u32`. That row is
the one of the innermost function. If a call solves a letter of it, the rows of the
functions around it count, too. Without such an entry, or with several, the parameter
is unknown, which is an error.

The declaration promises its callers how a call ends:

| Declaration | A call | A clause that answers it |
| --- | --- | --- |
| *plain*, `ask : () -> u32 / ask` | Comes back once, at once | Goes on with the rest on every path |
| *never*, `stop : x -> a / stop x` | Does not come back | Has no rest, and gives the result of the handler |
| *async*, `yield : a -> () / yield a, async` | May wait or not come back | Uses the rest at most once |

An operation never comes back if nobody can make its answer: the answer is `never`, or
a letter that stands neither in the inputs nor in the entry. Whoever calls an operation
relies on this promise, so a value that must not get lost may live across a plain call
and not across the other two.

Reject a declaration whose row does not name it, since a caller could not tell what it
requests. Reject every other entry beside it but `async`. An operation that can fail
answers with a `result`, and its caller propagates the failure with `?`.

What a handler does not answer stays in the row. An entry that is still in the row of
`main` is an error there, since no handler is left and the host does not know it.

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

### Handlers by clauses

A handler is a function whose last input is a computation, `() -> a / (ask, e)`, and
`with h (body)` is the application `h (| () -> body)`. So every function that takes
such an input is one. `let _ := with h;` gives it the rest of the block.

A clause takes a computation apart by what it does next. A *request pattern* in the last
column is the call of an operation with one more name for the *rest* of the
computation. Any other pattern there matches the final value:

```lyren
let give : u32 -> (() -> a / (ask, e)) -> a / e :=
  | n -> (
    | (ask () k) -> k n
    | x          -> x
  )

let keep : s -> (() -> a / (get s, put s, e)) -> (a, s) / e :=
  | s (get () k) -> k s s
  | _ (put t k)  -> k t ()
  | s x          -> (x, s)

let caught : (() -> a / (stop x, e)) -> result a x / e :=
  | (stop cause _) -> err cause
  | x              -> ok x

let main : () -> u32 :=
  | () -> with (give 21) (ask () + ask ())
```

`main` is 42. The order of two handlers decides what survives. With the state outside,
`with (keep 0) (with caught (stop (put 1)))` is `(err (), 1)`. With the state inside,
`with caught (with (keep 0) (stop (put 1)))` is `err ()`.

1. A request pattern stands in the last column of a clause, never in an arm of `match`
   and never inside another pattern. There it is an error, because the subject of a
   match has already run.
2. The rest is the same handler, resumed. It takes the other inputs of the handler and
   then the answer, so `k t ()` and `() |> k t` go on with the state `t`. An input
   that never changes stays outside, as `n` of `give`. An input may own something. A
   clause takes it then, and what the clause gives `k` belongs to the rest. If the
   computation leaves the handler, its inputs are destroyed after what the computation
   held, from the last to the first.
3. The nearest handler with a clause for a request answers it. Other requests go outward
   and come back through it. A clause runs outside its own handler, so a request in it
   goes outward too, also one that this handler answers.
4. The clauses cover all final values, and all inputs of each operation that they name.
5. The rest runs at most once, since it owns what the computation holds. A second use of
   `k` is a use after a move.
6. A clause for a plain operation keeps the promise of its declaration: each path uses
   `k`. It may neither drop the rest nor leave before `k` through a failure or another
   operation that never comes back. Handle those within the clause, or keep them in the
   state.
7. A clause for an operation that never comes back writes `_` for the rest. What the
   computation still holds is destroyed first, while its handlers still stand, and
   then the clause runs.
8. A letter in a row holds none of the entries beside it. Reject a handler around a
   callback whose letter may hold an entry that the handler answers: the request would
   meet a handler that its caller cannot see. Name the entry in the row of the
   callback.
9. `k` gives the final value of the handler, and what a clause does with it runs after
   the rest and outside the handler. So the requests are answered in their order, and
   the work behind them runs in the opposite one, the newest first. It runs if the rest
   gives a value, also one from a clause of this handler for an operation that never
   comes back. If the rest leaves the handler, the work never runs. What it holds is
   then destroyed, the newest first, so a value that must be consumed cannot wait in
   it. An owner of the clause that the work does not name is destroyed before the rest
   goes on.
10. A clause names an operation of any effect, also one that the host knows. The host
    knows it by its name, so the clause answers the request of every module that
    declares it. A handler takes an entry out of the row if it has a clause for each
    operation of that entry. An operation of the program has an entry for itself. An
    effect of the host has several, and the row does not tell which of them the
    computation calls. So `io` goes only with a clause for each operation of `io`, and
    else it stays. What no clause names goes on to the next handler and in the end to
    the host.
11. A loan in a request belongs to the computation, which may end its owner once it goes
    on. So a clause uses what a request lends before it calls `k`, and nothing of it is
    in the work after `k`. An operation that never comes back leaves the scopes of the
    computation before its clause runs, so what it takes lends none of their locals. An
    answer lends nothing that may end before the final value of the handler, unless a
    type says so: the type parameter `a` shows no loan.

A test gives a program its input by rule 10. This handler answers the time, which is
the only operation of `clock`, so nothing is left for the host:

```lyren
let take_time : () -> (u32, u32) / clock

let ticking : u32 -> (() -> a / (clock, e)) -> a / e :=
  | n (take_time () k) -> k (n + 1) (n, 0)
  | _ x                -> x

let main : () -> (u32, u32) :=
  | () -> with (ticking 5) (
    let (first, _)  := take_time ();
    let (second, _) := take_time ();
    (first, second)
  )
```

`main` is `(5, 6)`. The scheduler answers `give_turn` and `pass_time`, so no clause names
them. A
[foreign function](35-abi.md#foreign-functions) asks nobody, so no handler answers it.

A sum that counts the requests shows rule 9. Here `main` is `3 + 1 + 1`, and with
`k n * 10 + n` in the place of `k n + 1` it is `(3 * 10 + 2) * 10 + 1`:

```lyren
let ask : u32 -> u32 / ask

let give : (() -> u32 / (ask, e)) -> u32 / e :=
  | (ask n k) -> k n + 1
  | x         -> x

let main : () -> u32 := | () -> with give (ask 1 + ask 2)
```

The row of `with h (body)` is what evaluating `h` requests, what the body requests and
`h` does not answer, and what the clauses of `h` request.

### Handlers of the library

The [library](../../std/next/handlers.md) has three operations with a parameter each and
their handlers. `state.run s` starts with the state `s` and gives the value of the
computation with the last state. `reader.give r` answers `ask ()` with `r`, and
`reader.within f` answers with `f` of the answer around it. `writer.collect` gives the
value with a list of all that the computation tells, the first one first. For values
`s`, `t` and `r`, a function `f` that ends and an expression `x` without these requests:

```text
run s (x)                      = (x, s)
run s (get ())                 = (s, s)
(put s; get ())                = (put s; s)
(put s; put t)                 = put t
put (get ())                   = ()
f (get ()) (get ())            = (let s := get (); f s s)
update f                       = put (f (get ()))

give r (x)                     = x
give r (ask ())                = r
f (ask ()) (ask ())            = (let r := ask (); f r r)
within f (ask ())              = f (ask ())
(within f (x); ask ())         = (x; ask ())

collect (x)                    = (x, nil)
collect (tell v; tell w; x)    = (x, (v, w))
```

`collect` allocates the list and names that in its row. `tell` promises an answer, so a
list that finds no storage fails once the computation has ended, by rule 6.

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
cleanup is live. Migration would require send evidence for each reachable state,
so a task [keeps its worker](29-concurrency.md#workers) once it has begun.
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
