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

```lyren
let detach :=
  | (stream : file_stream) -> stream.buffer
```

This transfers buffer to the caller. Destruction of the remaining stream
closes file once. It never constructs a reference to the incomplete stream.
Moving file out would leave the destructor unable to close it.

## Declaring a destructor

A module-level `let drop : file -> () / log := | f -> ...` with one
owned nominal input defines cleanup for that head in its defining module.
Resolve by head identity, once per type, independently of import order.
Reject duplicates, foreign heads, copying types, bare type variables,
borrowed receivers, additional inputs and non-unit results. A generic
head must cover all its instances uniformly. Local names do not register
cleanup. A custom destructor cannot make an otherwise copying type move.

Check the body under the ordinary cleanup restrictions, including all
transitive calls. No escaping failure, divergence or suspension. Charge
allowed effects on every exit that runs cleanup. Consume the cleanup
duty before entering the body, then destroy remaining live fields once.
Do not recursively schedule the same receiver's destructor. A backend
without this support must stop at the declaration.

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

## Field projection functions

Check [a named path](02-language.md#projections-and-pipelines) and its
fresh clause by the same place judgment. For example, given a noncopyable
name and a copyable flag,

```lyren
let person := (name : box u8, active : bool)

let take : person -> box u8 :=
  .name

let view : ref person -> ref (box u8) :=
  | p -> p.name

let edit : mut person -> mut (box u8) :=
  .name
```

1. Determine the input from the application or signature. Walk the path
   once, retaining each field identity, substituted type, initialization
   fact and source origin. Do not materialize intermediate products.
   Intersect permissions at every step. Visibility, dependent siblings,
   pinned storage and [destructor requirements](#the-checked-interface)
   apply to the complete path. An unresolved input stays postponed until
   the [inference boundary](42-inference.md).
2. In a value context read a copyable field or move an owned field. A
   shared or exclusive loan never permits moving a noncopyable field out.
   When the result type is fixed, first try the stored value itself.
   A stored reference keeps its own origin and bounds. Returning it
   differs from borrowing the slot containing it.
3. A required shared or exclusive reference to the field requests an
   ordinary loan of its addressable place. Check access and outlives
   constraints before accepting. An exclusive input may yield a shared
   reborrow. The converse fails. A reference into a consumed parameter's
   local storage cannot escape. Never introduce a temporary to extend
   storage, duplicate an owner or search for a conversion to rescue a
   rejected result.
4. With no result demand after ordinary constraint solving, an owned
   input yields the field value. Through a borrow read a copyable field
   by value, otherwise yield a shared reborrow. Require a known copy
   decision for this choice. For an abstract capability with both
   outcomes possible require a result type, never decide per instantiation.
   Exclusive output requires an exclusive demand. Check the chosen mode
   once, without retrying a failed move as a loan or vice versa.
5. Propagate a returned loan through the function signature. Maintain the
   input loan until the last use of the result. An opaque call can claim
   only the disjointness exposed by its checked interface. Inlining must
   not make a previously conflicting pair of calls legal.

Direct selection `p.name` can move just that field and leave `p.active`
live. Calling `take p` transfers the whole noncopyable p. Inside take,
move name to the result and clean up the remaining fields exactly once.
The caller cannot use p again. This holds even for `p |> take`. Passing
p to view borrows it instead. A successful return retains the loan,
while a failure without a surviving reference releases it after cleanup.

In `users |> from |> filter .active |> map .name`, the
[iterator contracts](19-services.md) supply the callback domains.
For owned people the predicate reads the flag under a shared loan.
End that loan before dropping a rejected person or transferring an
accepted one to map. A shared traversal yields borrowed people instead.
The predicate can read through the shared references and map can return
a shared view of each name within its source lifetime. A loan valid only
for one step cannot be collected past that step. Never clone a name,
extend a loan or change traversal mode to satisfy a sink. Fusion preserves
pull order, early stop, remaining drops and all observable effects.
The projection itself requires no heap storage or dynamic dispatch.

See [equivalent clauses](../tests/ownership/projections/receivers.lyr),
[place and call boundaries](../tests/ownership/projections/places.lyr),
and [inferred results](../tests/ownership/projections/defaults.lyr).

### Patterns through a loan

A match or a clause may look at a value through a loan. Its subject has the
type `ref {r} t` or `mut {r} t`, and its patterns are those of `t`:

```lyren
let list := (
  | nil
  | cons (u32, list)
)

let sum : ref list -> u32 :=
  | nil          -> 0
  | cons (x, xs) -> x + sum xs
```

1. A name, alone or with a type, binds the loan itself, and `_` binds
   nothing. Every other pattern looks through the loan and moves nothing out
   of the value. It looks through a loan that is stored there in the same way.
2. A name below such a pattern binds its component as a projection without a
   result demand reads a field. A copyable component is read by value, and any
   other becomes a shared reborrow. So `x` is a `u32` and `xs` a
   `ref {r} list` here. Under an exclusive loan a written type, as in
   `cons (x, (xs : mut list))`, asks for an exclusive reborrow.
3. The names of one pattern stand for disjoint places, so several exclusive
   reborrows may live at once. While one lives, the loan that it came from
   and the owner are out of use, and so nobody replaces the alternative.
4. A [guard](06-guards.md) reads all of them through shared loans. The
   patterns have to cover `t`.
5. What a shared loan shows does not change while it lives. So a component
   below it is a [strict subterm](08-recursion.md#inductive-computation),
   and sum ends. For exclusive loans check [stability](08-recursion.md#stable-projections).

The cases stand with [everyday programs](../tests/evaluation/programs/loans.lyr) and
[what a pattern lends](../tests/ownership/borrows/shown.lyr), also of a
[record](../tests/ownership/borrows/opened.lyr).

### Numbers behind a loan

An operator on numbers only reads its operands. So an operand may be a shared loan
of a number, and the operator takes the number that it shows:

```lyren
let compare : ref u32 -> ref u32 -> bool :=
  | x y -> x < y
```

1. This holds for the operators of [arithmetic](14-data.md#arithmetic), order and bits, an
   equality of two numbers in a guard, `div`, `mod`, `quot` and `rem`, the checked,
   overflowing and saturating forms, and a hole of a text.
2. The two operands still have one type. A `ref u32` and a `u64` are a type error, as
   a `u32` and a `u64` are.
3. The name of a type reads the number too, so `u32 n` copies it out of `n : ref u32`.
   A guard proves that it fits another type, since such a number does not change
   while the loan lives.
4. No other use reads through the loan. An input or a result of type `u32` takes no
   `ref u32`, since no conversion is implicit.
5. The read ends with the operation, and the result keeps no loan.

The [cases](../tests/inference/operators/loans.lyr) use each of these.

## Initially empty places

`let slot : u32 := mut mem.uninit` reserves a typed local with all
initialization bits clear. Require an independently known layout.
This is the sole initializer context for mem.uninit. It provides no
value to return, pass, capture or store. No unsafe effect is needed.
Use the regular moved-out state for every projection. A first write
initializes without dropping old bytes. A replacement observes ordinary
drop rules. Read or lend only initialized projections. A whole-place
access requires all required parts on every incoming path. On early
exit clean up exactly the parts live on that path. An empty place has
no destructor. Use slots or spare for variable-length construction.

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

### Loans of results, callbacks and failures

The steps above settle these cases. Each follows from a published type or
from an edge of the control flow, never from the body of a callee.

- **Results.** The declared type of a function tells which loans its result
  may hold, before a call solves its parameters. No body can look into a
  value of a type parameter. A result of type `a` therefore holds only loans
  that came in as an `a`, itself or from a function input that gives one.
  A result of type `ref {r} t` holds only loans of the region r. A loan type
  without a region in the result may hold every loan that came in, so name
  the region to keep the others free. For `first : a -> b -> a`, the result
  of `first (view x) (view y)` keeps the loan of x alone.
- **Functions as values.** Where a function meets a type that names regions, as in
  a field, an element, an arm or an argument, some choice of its own regions has to
  give that type. One that lends its second argument is no value of
  `ref {a} t -> ref {b} t -> ref {a} t`.
- **Partial applications.** The function value retains each argument it was
  given. What its calls give follows the declared type like any other
  result, also through a name bound to the function value. With
  `later : ref t -> ref {r} t -> ref {r} t` and `let q := later y`, y stays
  borrowed while q is used, and the result of `q x` holds no loan of y.
- **Functions and futures.** A clause value retains the loans that its body
  takes of the places around it for as long as it is used, and a future until
  it ends or is dropped. What a call of the one or an await of the other gives
  holds only the loans of the body's value. For
  `after : u32 -> ref {r} t -> ref {r} t` and `let f := | () -> after (size x) y;`
  x and y stay borrowed while f is used, and the result of `f ()` holds no loan
  of x. The value holds all that it retains at once, and it may be called again,
  so a name that its body uses has to keep its loans through the whole body.
  With `let v := view x;` neither `| () -> size v + edit x` nor
  `future (size v + shut x)` is accepted. `join` gives the result of each future with its own loans, and `race`
  gives one that may hold the loans of either result. A task of a
  [scope](29-concurrency.md#scope-arbitration) keeps the loans of its future
  until it has run, which is at the end of the scope if nothing awaits it.
- **Stores.** A callee that changes `state` may put a loan into storage that
  another argument lends: into a cell behind any loan, or into what a `mut`
  input lends. The loan then lasts as long as that storage. The declared types
  tell which loans go there, as they do for a result: what came in as the same
  type parameter or with the same named region. After `cell.set c (view x)` c
  keeps the loan of x, since `cell.set` takes a `ref (cell a)` and an `a`. A
  loan type without a region has one of its own in each input. So a function of
  the type `ref {r} (cell (ref t)) -> ref t -> () / state r` stores no loan of
  its second argument, and a body that does is rejected. A place of the
  function goes into no storage that a caller lends.
- **Environments.** A call that may write a captured place needs the
  [environment](28-computation.md#functions) of the function alone. If its
  result keeps an exclusive loan of that place, the environment stays lent as
  long as the result is used. With `let f := edit x`, the results of `f 1` and
  `f 2` are never usable at once. What holds such a function holds it alone too:
  another name, the argument of a call, another function and a future until it ends
  or is dropped. After `let a := future (f 1);` a second `future (f 2)` waits until
  nobody uses a again. A function that only reads has as many users as one likes.
- **Callbacks.** A loan type without a region in the input of a function
  input, as `f : ref t -> b`, has a region that ends with each call of f.
  The type b cannot name that region, so it may not stand for a type that
  holds such a loan. Write `f : ref {r} t -> b` for a callback that passes
  on a loan of the region r.
- **Parts of a value.** The components of a product, the fields of a record
  and what `ok` and `err` carry keep their loans apart. A pattern, a
  selection or `x?` that takes one part out takes the loans of that part
  alone. After `match (view x, view y) with | (v, w) -> …` v holds no loan
  of y. The elements of an array are one part, since an index may select any
  of them, so `[view x, view y][0]` holds both loans. In the result of a call each part holds what its own type leaves
  room for. A use of the whole value uses the loans of each part, and a read
  of `p.left` is a use of p.
- **Temporaries.** A value that may be copied and has no name, as `n + 1` in
  `same (n + 1)` or the numeral in `same 1`, is a shared-loan temporary of the body or
  the attempt scope that computes it. A name may keep a loan of it until that
  body or scope ends. Neither the value of the body nor a failure that leaves
  it may, since no storage is extended for a loan. The initializer of a
  top-level value is such a body too. The value itself and a
  [text literal](14-data.md#text-representations) live as long as the
  program.
- **Captures.** A function value [owns a place](28-computation.md) that its
  body consumes. What the body lends of that place before is then its own, so
  the value may leave the scope of the place. If the body only reads a part
  that may be copied, as in `| () -> v.count` or `| () -> v[0]`, the value
  lends v in the scope of v and leaves it with a copy of the part. An index
  that is no numeral may select any element, so it reads all of v. A copy is a
  new place, so a value whose calls give a loan of the part may not leave.
- **Parts that a pattern leaves.** `_` leaves a part in the subject of a
  match, which drops it after the arm. The drop of a pending future uses its
  loans, so they last through the arm. A mere loan has no later use. The drop
  of a function that owns a pending future drops that future too, whether its
  body consumes it, as in `| () -> pending.await`, or it was the argument of a
  call that waits for more.
- **Guards.** A guard is on the path to each later arm, so a loan that it ends
  stays ended there. The body of an arm is on no path to another arm.
- **Failures.** Each call that may fail, and each `x?` whose `x` may hold an
  error, has an edge to the end of the attempt scope that handles the
  failure, or out of the function. The edge carries the moves and the ended
  loans of that point, and it drops what was bound or computed since the
  scope began. An arm that always fails has no edge to the code after its
  match, so it neither moves a place nor ends a loan there.
  After `with attempt (shut x; fail e)` x is gone. The same holds for the
  right operand of `∧` and `∨`, which one of two paths runs.
- **Raised values.** What `fail` or `x?` raises keeps its loans whatever its
  type is, also as a text, a function, a future or a record. The edge drops
  every owner and every temporary on its way, so the raised value holds no
  loan of one. What a call or an await raises holds the loans that a result of
  the type of the payload would hold. So for `stop : ref t -> u32 / fail (ref t)`
  a function that owns x may write `with attempt (stop x)`, and `stop x` alone
  is rejected there. A failure that leaves a task ends its
  [scope](29-concurrency.md#scope-arbitration), whatever attempt inside it
  stands around.

[Paths](../tests/ownership/borrows/paths.lyr),
[results](../tests/ownership/borrows/results.lyr),
[functions and futures](../tests/ownership/borrows/given.lyr),
[what a body holds](../tests/ownership/borrows/held.lyr),
[tasks](../tests/ownership/borrows/tasks.lyr),
[parts](../tests/ownership/borrows/parts.lyr),
[elements](../tests/ownership/borrows/elements.lyr),
[parts of results](../tests/ownership/borrows/passed.lyr),
[stores](../tests/ownership/borrows/stores.lyr),
[bodies](../tests/ownership/borrows/bodies.lyr),
[raised values](../tests/effects/failure/payloads.lyr),
[those of a callee](../tests/effects/failure/raised.lyr) and
[captures](../tests/effects/failure/captures.lyr) show each case.

### Evidence across mutation

A proof about an [immutable observation](10-elaboration.md#runtime-indices)
keeps its meaning for the lifetime of its context. A separate judgment
connects a place at a program point to the value a legal load would return.
Track that connection only while justified. A mutable place cannot occur
as a live index in a type.

```lyren
let select :=
  | (xs : ref (array u8 4)) (flag : bool) -> (
    let i := mut (nat 2);
    let _ := match flag with
      | true  -> (i := 0; ())
      | false -> (i := 3; ());
    let now : nat := i;
    xs[now]
  )
```

Both predecessors establish the required bound. Neither constant is the
value of every incoming edge. The load needs no bounds guard. Replacing
one constant by an unconstrained natural adds `fail bounds`. Reading a
copy saved before the match still gives two.

**Evidence at a point.** For a demanded predicate P, record that a load
of place p satisfies P, together with the observations on which that
derivation depends. This is a static judgment. It performs no load.
For example, a bound on an index into a slice depends on the index and
initialized extent. Writing an initialized element leaves that extent
alone but can invalidate a predicate about the element. A static array
extent follows from its type. A right to read still requires live,
initialized storage and a compatible loan.

1. Identify storage by allocation and incarnation. Track projected fields,
   discriminants, ranges, metadata and any relevant invariant separately.
   Use the loan analysis above for possible aliases. Preserve a dependency
   across a write only with prior evidence of disjointness or a checked
   preservation rule. Unknown overlap counts as overlap. Never justify a
   split using the result of the very write being checked.
2. Bind each successful load once to a fresh rigid observation. Instantiate
   available predicates on that value. A known stored value can supply a
   checked equation for an ordinary stable load. Use congruence or checked
   transport to reuse evidence. Keep conversion unchanged. Two independent
   effectful reads remain independent, even with identical syntax.
3. Process effects in evaluation order, including address evaluation,
   right sides and old-value drops. Remove affected connections at each
   possible modification. A successful store establishes facts about the
   evaluated new value. For simultaneous assignment use the saved right
   sides. A failing right side establishes no destination store. Its own
   effects reach the failure edge. Apply the same rule to cleanup.
4. Moving a value carries its value predicates. Moving out ends the
   source connection. Reinitialization, restoring bytes or reuse of an
   address never restores an old loan or provenance. Reestablish a bound
   from a saved value or a checked relation, for example an unchanged
   index below an old length and a certified nondecreasing new length.
   Independently check [dependent field invariants](#field-updates).
5. Reservation, issuance and expiry of a reborrow alone change access.
   They perform no store. A child write affects the parent projection
   immediately. Ending the child never undoes that write. At a call use
   published access and effect contracts including callbacks, interior
   mutation and reachable raw aliases. Without a narrower guarantee
   invalidate every dependency the call can modify, even on failure.
   Apply postconditions only on the exits they cover. Inlining cannot
   strengthen source acceptance.

**Control flow.** Compute possible writers by union. Require a derivation
on every reachable incoming edge for a predicate on a joined value.
Substitute each edge's actual argument for the join parameter and check
the same goal separately. Combine the witnesses by elimination of the
branch in erased code. A local hypothesis may discharge its edge but
cannot escape in the result. Exclude an edge only by checked impossibility.
No selection by source order, optimization or profile is permitted.

Use a finite set of goals from uses, contracts and declared invariants at
the typed graph's program points. Propagate store equations and projections
with shared value names at joins. Check loop candidates by induction with
an independent entry proof and preservation on every back edge, including
retry. Start with entry-supported candidates and remove unsupported ones
to a fixed point. Include zero iterations where possible. Never unfold a
loop to guess a bound. Recheck final witnesses with their surviving
premises. A cycle without a base or a timed-out search supplies no proof.

**Interference.** A shared handle to mutable contents supplies no stability
by itself. Each atomic or volatile load has its own observation. End a
guard's protected connections when exclusion ends, even on release and
immediate reacquisition. At suspension account for child execution,
external writers allowed by outstanding capabilities, and cleanup on
cancellation. Preserve private fields with no possible interfering writer.
Pinning controls location and sendability controls migration. Neither
establishes content stability. A cancelled edge gets no ready postcondition.

**Use.** Missing mandatory evidence is an error. For an ordinary
[checked operation](30-execution.md), use its existing refutation and
typed failure rules. Losing a connection alone proves no violation.
Emit no version counters, locks, compensating rereads or equality tests.
Eliminate a guard only for the exact evaluated operands covered by the
witness. Keep operand effects and all independent access checks. Invalidate
cached derivations when any contributing edge, alias, contract, cleanup
or suspension dependency changes. Require agreement with a clean check.

[Conformance cases](../tests/README.md#finding-work) use MEM.FACT for
stores, projections, joins and the inferred bounds effect.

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
   reclaiming storage beneath a safe reference. Require [evidence for guaranteed reclamation](31-cost.md#proving-reclamation)
   of cycles. No tracing collector or implicit counting is
   required.

The [destruction suite](../../../tests/compiler/destruction/README.md) replays
the [scenario ledger](../tests/destruction.jsonl). Its
[listing](../../../tests/compiler/destruction/rows.txt) marks the rows without
a program as pending, most `nll_` and `storage_` rows among them.

## Field updates

Given a writable point declared with independent fields x then y, both
statements below are legal. Either statement can also stand alone.

```lyren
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
reasons, not diagnostic strings. The [finite model](../tests/drop_model.lyr)
checks the core two-field permission rule. It does not check the compiler.

Run `lyr exec lyren/.x/tests/drop_model.lyr` from the repository root. The
S0 model writes 1 if all sixteen combinations agree with the oracle and
0 on the first mismatch. Check both the exit status and the output.
