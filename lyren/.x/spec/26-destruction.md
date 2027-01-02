# Partial moves and destruction

[25 · Construction in place](25-placement.md) · [Contents](README.md) · [27 · Checked transport of owned values](27-transport.md)

**Lyren.** Custom destructor field requirements are inferred inside the defining module; external partial moves require explicit published grants. Ordinary aggregates without custom destructors allow structural field moves subject to visibility, loans and linear obligations. For example, if a `file_stream` custom destructor closes `file` while `buffer` is visible, noncopyable and move-granted, `let detach := | (stream : file_stream) -> stream.buffer` moves `buffer` out and closes `file` once on drop without constructing a reference to an incomplete stream (moving `file` out is rejected).

## Declaring a destructor

A module-level `let drop : file -> () / log := | f -> ...` taking one owned nominal input defines cleanup for that head in its defining module, resolved by head identity once per type regardless of import order. Reject duplicates, foreign heads, copying types, bare type variables, borrowed receivers, extra inputs and non-unit results. Generic heads must cover all instances uniformly. Local bindings do not register cleanup, and a custom destructor never makes a copying type move.

Check the body and transitive calls under cleanup restrictions: no escaping failure, divergence or suspension. Charge allowed effects at every exit running cleanup. Consume the cleanup duty on entry, then drop remaining live fields once without recursively scheduling the receiver's destructor. Backends lacking this support must stop at the declaration.

## The checked interface

1. Compute the projections required live at custom destructor entry—including reads, borrows, writes needing an old value, moves, deferred work, all branches and transitive callee needs—iterating mutually dependent summaries to a fixed point. Widen unknown accesses to their containing place; passing the whole receiver to an opaque helper or observing it whole requires all fields.
2. Check every field move against all enclosing custom destructors, rejecting overlap in either prefix direction or unresolved overlap (siblings are independent only with disjoint storage and invariants). Also reject moves that break surviving dependent fields, pins, loans, discriminants or representation invariants; check the active variant before moving a payload. Copy reads leave places live.
3. Export boundaries record an explicit set of movable projections checked against inferred requirements (omitted = no external partial moves for custom destructors). Granting a field allows moving that complete field; deeper moves must satisfy every enclosing boundary. Never leak private field names in public summaries: publish the required public complement plus an opaque obligation for hidden state. Grants do not alter visibility.
4. Check grants while compiling the provider (including generic substitutions): a new `drop` use of a granted field fails there even without clients. Internal changes within the promise do not invalidate clients for inference. Include the normalized public contract in interface identity, track inlined code separately, and never let specialization or LTO grant extra client rights.

This contract lives in the [module interface](18-interfaces.md) with no runtime table or new keyword.

## Field projection functions

Check [named paths](02-language.md#projections-and-pipelines) and their fresh clauses by the same place judgment:

```lyren
let env.core.(
  bool.(bool),
  mem.(box, mut, ref),
  num.(u8),
)

let person := (
  name   : box u8,
  active : bool,
)

let take : person -> box u8 := .name

let view : ref person -> ref (box u8) :=
  | p -> p.name

let edit : mut person -> mut (box u8) := .name
```

1. Resolve the input from application or signature and walk the path once, keeping field identity, substituted type, initialization state and origin without materializing intermediate products. Intersect permissions at each step; visibility, dependent siblings, pins and [destructor requirements](#the-checked-interface) apply to the full path. Unresolved inputs wait until the [inference boundary](42-inference.md).
2. Value contexts read copyable fields or move owned ones; shared/exclusive loans never move noncopyable fields out. With a fixed result type, try the stored value first (a stored reference keeps its own origin/bounds, distinct from borrowing its slot).
3. A required `ref`/`mut` requests an ordinary loan of the addressable place after access and outlives checks. Exclusive inputs can yield shared reborrows, not vice versa. References into consumed parameter locals cannot escape. Never synthesize temporaries to extend storage, clone owners or search for rescue conversions.
4. With no result demand after constraint solving, owned inputs yield the field value; borrowed inputs yield copyable fields by value and others as shared reborrows. Copyability must be known (require an explicit result type for abstract capabilities rather than deciding per instantiation). Exclusive output requires exclusive demand. Check the chosen mode once without retrying move as loan or vice versa.
5. Propagate returned loans through signatures and hold input loans until last result use. Opaque calls expose only published disjointness; inlining cannot legalize conflicting calls.

Direct `p.name` moves only `name` leaving `p.active` live, whereas `take p` (and `p |> take`) transfers all of `p`, returning `name` and dropping remaining fields once. `view p` borrows `p`, keeping the loan on success and releasing it after cleanup on failure without a surviving reference.

In `users |> from |> filter .active |> map .name`, [iterator contracts](19-services.md) set callback domains: owned traversals borrow `active` briefly before dropping/forwarding each `person`, while shared traversals yield borrowed people whose `name` views stay within source lifetime. Step-scoped loans cannot be collected past the step; never clone, extend loans or switch traversal modes to fit a sink. Fusion preserves pull order, early stop, remaining drops and effects, with no heap or dynamic dispatch. See [equivalent clauses](../tests/ownership/projections/receivers.lyr), [place and call boundaries](../tests/ownership/projections/places.lyr) and [inferred results](../tests/ownership/projections/defaults.lyr).

### Patterns through a loan

A match or clause may inspect `ref {r} t` or `mut {r} t` using patterns of `t`:

```lyren
let env.core.(mem.(ref), num.(u32))

let list := (
  | nil
  | cons (u32, list)
)

let sum : ref list -> u32 :=
  | nil          -> 0
  | cons (x, xs) -> x + sum xs
```

1. A bare/typed name binds the loan itself and `_` binds nothing; all other patterns look through the loan (including stored loans) without moving out.
2. Sub-pattern names bind like an undemanded field projection: copyable components bind by value (`x : u32`; a `str` is a copy that keeps the loans of its text and not the one it was read through, see [read copies](../tests/ownership/text/read_copies.lyr)), others as shared reborrows (`xs : ref {r} list`). Under `mut`, a written type like `cons (x, (xs : mut list))` requests an exclusive reborrow.
3. Names in one pattern denote disjoint places, allowing simultaneous exclusive reborrows while suspending the parent loan and owner (preventing variant replacement).
4. [Guards](06-guards.md) read bindings through shared loans; patterns must cover `t`.
5. Components under a shared loan are immutable during the loan and thus [strict subterms](08-recursion.md#inductive-computation) (`sum` terminates); exclusive loans require [stability](08-recursion.md#stable-projections).

See [everyday programs](../tests/evaluation/programs/loans.lyr), [what a pattern lends](../tests/ownership/borrows/shown.lyr), [records](../tests/ownership/borrows/opened.lyr) and [fields](../tests/ownership/borrows/lent_fields.lyr).

### Values behind a loan

These built-ins read a value or its shared loan once per demanded operand, lasting only through last use in the operation, with no loan in the result, no move and no allocation. Ordinary calls and user overloads still match declared inputs (no implicit `ref t` -> `t` conversion):

- `bool` for `¬`, `∧`, `∨`, strict `^^` and [guards](06-guards.md); `∧` on `false` and `∨` on `true` skip the right operand (including its loans, suspensions and effects; guard operands must still be pure).
- Guard/`decide_bool` equality compares values (never addresses) in ordinary domains: `char` by scalar, [text](14-data.md#text-representations) by exact bytes (including owner vs view), granting no new arithmetic or Path rules.
- Ordinary [interpolation](14-data.md#literal-ownership) reads numbers, Booleans (`true`/`false`), `char` (UTF-8 scalar) and text (exact bytes, unquoted) into an owned result; template holes follow declared types.

See [shown cases](../tests/inference/operators/shown.lyr) ([#3650](https://github.com/lyren-lang/lyren/issues/3650)).

### Numbers behind a loan

[Arithmetic](14-data.md#arithmetic), bit operations, order, `div`, `mod`, `quot`, `rem` and checked/overflowing/saturating forms read numbers behind a loan while keeping operand widths (`ref u32` + `u64` is rejected). Conversions like `u32 n` also read `n : ref u32` (so `compare : ref u32 -> ref u32 -> bool` can write `x < y`, and returning `u32` uses `u32 x`). Guards can establish narrower bounds while the loan stays stable. See [numeric loan cases](../tests/inference/operators/loans.lyr).

## Initially empty places

`let slot : u32 := mut mem.uninit` reserves a typed local (requiring an independently known layout) with all initialization bits clear, without `unsafe`. This is the sole initializer context for `mem.uninit` (not returnable, passable, capturable or storable). Projections follow normal moved-out rules: first writes initialize without dropping; replacements drop old values; reads/loans require initialization; whole-place uses require all parts on every incoming path; early exits drop only live parts; an empty place has no destructor. Use `slots` or `spare` for variable-length construction.

## Initialization and loans

Each owned projection is definitely live, definitely absent, or path-dependent. Reads/moves need definite liveness; whole uses need all required parts. Reinitializing an absent field restores liveness after the initializer succeeds (checking write authority and aggregate invariants). Joins keep common liveness and conditional cleanup for the rest; loops must hold at entry and back edge.

Shared loans overlap; reserved exclusive loans permit temporary shared reads until activation, rejecting overlapping moves, writes and competing exclusive reservations. Activation requires all conflicting readers to have ended. Reborrows suspend conflicting parent permissions; last use includes deferred cleanup and suspended continuations. Indexed places need checked disjointness or runtime-checked splits (distinct syntax proves nothing).

## Borrow checking

**Full-language contract.** Keeping [existing syntax](21-resources.md#usage-and-lifetime), overlapping ordinary storage allows any number of shared loans or one active exclusive loan (two exclusive loans conflict even without writes; shared conflicts with active exclusive). Ownership never overrides live conflicts; check every access through its authorizing path (including implicit calls). Interior mutability uses its own checked protocol and never yields overlapping exclusive references.

| Operation via independent path | Shared loan | Exclusive reservation | Active exclusive loan |
| --- | --- | --- | --- |
| Read or borrow shared | Allow | Allow until activation | Reject |
| Reserve eligible exclusive call input | Recheck at activation | Reject | Reject |
| Activate or immediate exclusive borrow | Reject | Reject another loan | Reject |
| Write, move out, destroy or release | Reject | Reject | Reject |

Reborrows derive children that suspend conflicting parent rights (including aliases) until child expiry, then restore still-valid rights. Independent sibling fields allow simultaneous exclusive loans; whole objects overlap all fields; unknown indices overlap absent a checked split or proof; dependent and representation invariants hold even across physically disjoint bytes.

### Location-sensitive loans and non-lexical regions

Moves and constraints follow the [rustc MIR pipeline](https://rustc-dev-guide.rust-lang.org/borrow-check.html); loan flow follows [Polonius loan rules](https://rust-lang.github.io/polonius/rules/loans.html) on Lyren's typed CFG before optimization (here an *origin* is a set of loans at a point, distinct from allocation origin in [pointer provenance](23-provenance.md); no external solver or runtime table is required):

1. Lower bodies to ordered place operations (storage roots, projections, loan issuance, uses, moves, writes, storage death, implicit drops) with failure, defer, suspension, resumption and cancellation edges.
2. Build move paths and propagate possible initialization/absence forward to a fixed point. Reads need definite initialization; assignments restore only the written subtree; keep conditional cleanup separate from loan liveness.
3. Compute use and drop liveness backward (including closures, handlers, pending cleanup). Keep signature regions universal; emit fresh local origins and point-specific variance-respecting subset constraints at distinct entry/operation points so outlives flows carry loans from `a` into `b`.
4. Seed issued loans, close local subset edges transitively and propagate loans to successors while origins remain live and loans are unkilled (carrying subset edges only while both endpoints stay live). Validate universal placeholders against declared/implied bounds; reject escaping locals and unproved universal flows; iterate to least fixed point (unions at joins, revisiting loop back edges).
5. A loan is live when contained in any live origin there. Check invalidations against incoming live loans before killing; overwriting a reference variable never kills loans held by other live origins. Validate each access against initialization, authority, the conflict table and cleanup.
6. On lookup hit/miss, a returned loan enters the return origin only on the hit edge, allowing insertion and a fresh borrow on a miss (including retry loops) unless an alias survives. Functions returning references from either input retain both at joins. Split receivers only via published access summaries, never callee bodies.
7. Fast conservative passes may accept, but resolve conflicts point-sensitively before reporting errors; sparse/incremental solvers must match full recomputation. Check all exits; early loan expiry never shifts observable destruction; keep [raw access validity](18-interfaces.md#raw-access-model) separate.

### Loans of results, callbacks and failures

Each rule follows solely from published types and CFG edges, never callee bodies:

- **Results**: A result of type parameter `a` holds only loans arriving as `a` (directly or via a function input returning `a`); `ref {r} t` holds only loans of `r`; unnamed-region result loans may hold any incoming loan. Thus for `first : a -> b -> a`, `first (view x) (view y)` keeps only `x`'s loan.
- **Functions as values**: Meeting a region-named function type (field, element, arm, argument) requires some instantiation of its regions to match (a function returning its second input cannot inhabit `ref {a} t -> ref {b} t -> ref {a} t`).
- **Partial applications**: Retain each supplied argument while the function value is used; calls return loans per declared type (for `later : ref t -> ref {r} t -> ref {r} t` and `let q := later y`, `y` stays lent while `q` is used, and `q x` holds no loan of `y`). An unnamed owner that a supplied argument lends has no other home, so it moves into the function value: `let f := add (box 40);` is accepted for `add : ref (box u32) -> u32 -> u32`, and `f` may leave the block. As a function that owns something, `f` runs at most once, moves instead of copying, and ends its owner behind the call that completes it, or with itself if none does. An owner with a name stays at its place and is only lent ([partial owners](../tests/ownership/borrows/partial_owners.lyr)).
- **Functions and futures**: Closures retain body loans while used; futures until completion or drop. Call/await results hold only the body result's loans (e.g., `let f := | () -> after (size x) y;` borrows `x` and `y` while `f` is used, while `f ()` drops `x`'s loan). Reusable closures/futures keep all captured loans throughout the body (`let v := view x;` rejects `| () -> size v + edit x` and `future (size v + shut x)`). `join` keeps each future's loans separate; `race` may hold either; [scoped tasks](29-concurrency.md#scope-arbitration) hold future loans until completion (scope end if unawaited).
- **Stores**: A `state`-changing callee may store loans into a borrowed `cell` or `mut` argument matching by type parameter or named region (`cell.set c (view x)` stores `x`'s loan in `c`; an unnamed-region input has its own fresh region, so `ref {r} (cell (ref t)) -> ref t -> () / state r` rejects storing the second argument). A function among the inputs may store, give back or raise what the callee hands it, and what it retains, by its own type (`run : (a -> b -> () / e) -> a -> b -> () / e` may store the loans of `a` in a cell that arrives as `b`). Local places never escape into caller storage.
- **Environments**: Calling a closure that mutates captures requires exclusive [environment](28-computation.md#functions) access, held while any returned exclusive loan lives (`let f := edit x` prevents simultaneous `f 1` and `f 2`, and `let a := future (f 1)` blocks `future (f 2)` while `a` is used). Read-only closures share freely.
- **Callbacks**: An unnamed-region loan in a callback input (`f : ref t -> b`) ends per call and cannot appear in `b`; write `f : ref {r} t -> b` to forward loans of `r`.
- **Parts of a value**: Product components, record fields and `ok`/`err` payloads keep separate loans (extracted individually by patterns, projections or `?`); array elements merge loans (`[view x, view y][0]` holds both). Whole uses use all part loans; reading `p.left` uses `p`.
- **Temporaries**: Unnamed copyable values (`n + 1`, `1`) are shared-loan temporaries scoped to the enclosing body or `attempt` scope (never escaping via return or failure). Top-level initializers follow the same rule; top-level values and [text literals](14-data.md#text-representations) live for the whole program.
- **Owners without a name**: Unnamed owners (`open 1` in `size (open 1)`) end with the borrowing call, unless the result type may hold a loan of it (`view (open 1)`, constructors like `held (some (open 1))`), in which case it lives to the end of the innermost enclosing expression (`let` initializer, write RHS, sequence step, guard, RHS of `∧`/`∨`, body/arm tail, and the body of a `future`, which makes the owner at its first poll and ends it with its result, a failure or its cancellation; match subjects and loop initial states last through all arms/turns). Longer-lived loans (later-used `let v := view (open 1);`, body/arm result, `next` state) are errors—name the owner. Multiple unnamed owners drop in reverse order and on failure ([unnamed cases](../tests/ownership/borrows/unnamed.lyr)). A call that started first ends what moved into it: its locals, then its own inputs, each in reverse order. Then its caller ends the unnamed owners that the call only borrowed, as it would end one with a name. So `see (open 1) (open 2)` for `see : file -> ref file -> ()` ends `1` and then `2` ([order](../tests/ownership/borrows/unnamed_order.lyr)). If a later argument fails, the call never starts, and its caller ends all arguments so far in reverse order.
- **Captures**: A closure [owns places](28-computation.md) its body consumes (so prior loans of them belong to the closure and may escape). Reading only a copyable part (`| () -> v.count`, `| () -> v[0]`; non-numeral index reads all of `v`) lends `v` within `v`'s scope and copies the part when escaping (forbidding returning a loan of that copy).
- **Parts left by patterns**: `_` leaves the part in the match subject to drop after the arm; dropping a pending future (or a closure owning one, via `pending.await` or partial application) uses its loans through the arm, while a bare loan has no later use.
- **Guards and failures**: Guards lie on the path to later arms (so ended loans stay ended there); arm bodies do not. Fallible calls and `x?` have an edge to the enclosing `attempt` end or function exit carrying moves, ended loans and drops since scope start; always-failing arms have no edge past their `match` (after `with attempt (shut x; fail e)`, `x` is moved; likewise the conditional RHS of `∧`/`∨`).
- **Raised values**: `fail`/`x?` payloads retain their loans regardless of type and cannot borrow owners/temporaries dropped along the failure edge. Callee/await failures retain loans matching a result of the payload type (`stop : ref t -> u32 / fail (ref t)` allows `with attempt (stop x)` on owned `x`, rejecting bare `stop x`). Task-escaping failures end the [scope](29-concurrency.md#scope-arbitration).

See [paths](../tests/ownership/borrows/paths.lyr), [results](../tests/ownership/borrows/results.lyr), [given](../tests/ownership/borrows/given.lyr), [held](../tests/ownership/borrows/held.lyr), [tasks](../tests/ownership/borrows/tasks.lyr), [parts](../tests/ownership/borrows/parts.lyr), [elements](../tests/ownership/borrows/elements.lyr), [passed](../tests/ownership/borrows/passed.lyr), [stores](../tests/ownership/borrows/stores.lyr), [bodies](../tests/ownership/borrows/bodies.lyr), [payloads](../tests/effects/failure/payloads.lyr), [raised](../tests/effects/failure/raised.lyr) and [captures](../tests/effects/failure/captures.lyr).

### Shared loans in local storage

A local `mut` place, `cell` or `vec` can hold shared loans of any
referent type. Only the reference needs to copy. Track each stored
value's loans through its parts as above. A read of a stored reference
takes its [original place](23-provenance.md#loans-carried-by-values)
and the loans reaching the read. A borrow of the storage itself still
depends on that storage. For example, growing a vector can invalidate
a view of its slots without invalidating an earlier copy of a reference
to a separate owner.

- Check each write against incoming loans. On an edge that definitely
  replaces a known slot, give the slot the new value's loans after
  accounting for any use of the old value. This includes assignment
  and `cell.set`. A copy taken earlier or the value returned by
  `cell.replace` keeps the old loans independently.
- A successful `vec.push` adds the element's loans to those of the
  existing elements. A use of the whole vector or a read of an element
  uses the union of their loans. A failed push that leaves the vector
  unchanged adds none.
- A call that may store by signature adds each matching input's loans
  to each possible destination. Keep the old possibilities too unless
  the published contract guarantees replacement on that exit. Include
  writes that can precede failure. Apply the same rule through aliases
  and join possible contents at branches and loop heads.

A later use through any alias or an extracted value keeps the corresponding
loans live. Reject moves, conflicting writes and storage death while they
are live, including escape through a return or caller storage. A definite
replacement can end the old loan only if no other live use remains. These
are static requirements. They add no runtime loan table or per-write scan.

See [local writes and escapes](../tests/ownership/borrows/fixed_loans.lyr)
and [stores through signatures](../tests/ownership/borrows/stores.lyr).

### Loans across delayed calls

A partial application can move a fresh owner into a borrowing input's
capture. Supplying an existing loan, even one returned by `view (box 40)`,
keeps only that loan. It cannot extend the origin. If the completed call
can lend a captured owner in its result, the owner survives through the
enclosing expression of that call under the same rule as a direct call.
Otherwise it ends after the callee, or with the uncalled function.
See [retained inputs](../tests/ownership/borrows/unnamed_kept.lyr).

Treat the body of a lazy argument like the body of a future. Only running
the body can create its locals. An unforced argument never creates them.
Suspension keeps live owners through cancellation cleanup. Neither a
successful result nor a failure can lend a body-local owner beyond that
body. Strict captures keep their own lifetimes.
See the [delayed cases](../tests/ownership/borrows/tasks.lyr).

### Evidence across mutation

Proofs about [immutable observations](10-elaboration.md#runtime-indices) persist for their context; a separate static judgment links a place at a program point to the value a legal load would return (mutable places never appear as live type indices).

```lyren
let env.core.(
  array.(array),
  bool.(bool, false, true),
  mem.(mut, ref),
  num.(nat, u8),
)

let select :=
  | (xs : ref (array u8 4)) (flag : bool) -> (
    let i := mut (nat 2);
    let _ := match flag with
      | true  -> (
        i := 0;
        ()
      )
      | false -> (
        i := 3;
        ()
      );
    let now : nat := i;
    xs[now]
  )
```

Both arms prove the bound, so `xs[now]` needs no `fail bounds` (an unconstrained branch adds `fail bounds`; a pre-match copy still equals `2`).

**Evidence at a point.** Record statically (performing no load) that loading `p` satisfies `P`, with its dependencies (e.g., index + slice initialized extent; element writes preserve extent but may invalidate element predicates; array extent comes from its type; reads still need live initialized storage and a compatible loan):

1. Identify storage by allocation and incarnation; track fields, discriminants, ranges, metadata and invariants separately using loan aliasing. Preserve dependencies across writes only with prior disjointness or checked preservation (unknown overlap = overlap; never justify a split from the write being checked).
2. Bind each load to a fresh rigid observation, instantiate predicates and reuse known-store equations via congruence or checked transport (conversion unchanged; distinct effectful reads stay independent).
3. Process effects in evaluation order (addresses, RHS, old-value drops), invalidating affected connections on any possible write. Stores establish facts on the evaluated RHS; simultaneous assignments use saved RHS values; failing RHSs establish no store while their effects reach the failure edge (likewise cleanup).
4. Moves carry value predicates and end source connections; reinitialization, byte restores or address reuse never revive old loans/provenance. Reestablish bounds from saved values or checked relations (e.g., monotone length); check [dependent field invariants](#field-updates) independently.
5. Reborrow reservation/issuance/expiry perform no stores, while child writes immediately update the parent (ending the child never undoes them). Calls use published contracts (including callbacks, interior mutation and raw aliases), invalidating any potentially modified dependency even on failure; postconditions apply only on covered exits; inlining cannot strengthen acceptance.

**Control flow & interference.** Union possible writers; joined predicates require a derivation on every reachable incoming edge (substituting edge arguments and combining erased witnesses; exclude edges only by checked impossibility, never source order or optimization). Solve finite goal sets at CFG points; prove loop invariants by induction (independent entry + every back edge including retry, starting from entry candidates to fixed point, including zero iterations; no loop unfolding; timed-out searches give no proof). Shared mutable handles grant no stability; each atomic/volatile load is a fresh observation; release ends guard-protected connections (even on immediate reacquisition); suspensions account for child tasks, external writers and cancellation cleanup (preserving non-interfered private fields; pinning/sendability do not imply stability; cancelled edges get no ready postcondition).

**Use.** Missing mandatory evidence is an error; [checked operations](30-execution.md) fall back to typed failure (lost connection != violation). Emit no version counters, locks, rereads or equality checks; eliminate guards only for exact covered operands while keeping effects and other checks. Invalidate cached derivations on any edge/alias/contract/cleanup/suspension change, matching a clean check. See `MEM.FACT` in [conformance cases](../tests/README.md#finding-work).

### Reservation and activation

Compiler-inserted exclusive borrows/reborrows passed directly to a single call use [two-phase borrowing](https://rustc-dev-guide.rust-lang.org/borrow-check/two-phase-borrows.html) at any argument position, requiring one activation dominated by the reservation (explicit loans, stored references and escaping partial applications activate immediately). Reserve during argument evaluation, recheck overlapping loans immediately before call entry, activate on success (keeping inferred lifetime including returned loans), and discard on failure. Thus `reserve stream (size stream)` succeeds, `append stream stream` (exclusive + shared) fails at activation, and `swap stream stream` (two exclusive) fails at the second reservation. A call that cannot write reads: if no row of its type has an effect beside `fail` and `diverge`, and its result holds no loan, its `mut` input counts as a shared borrow of a place that a call around it reserved. So `set m (size m)` is accepted for `size : mut t -> u32` as for `size : ref t -> u32`, and is an error once `size` has `/ state` ([nested calls](../tests/ownership/borrows/reserved.lyr)). See the [loan matrix](../../../tests/compiler/destruction/README.md#loan-matrix) and [region inference](https://rustc-dev-guide.rust-lang.org/borrow-check/region-inference.html).

## Storage obligations

Track storage release separately from payload liveness (static unless a provider needs runtime tracking):

1. Reservation establishes origin, layout, provider and release policy with no live payload; failed reservations create no duty; initialized projections register on success.
2. Moves transfer obligations once (address copies never do; moving handles need not move payloads). Reject relocating pinned storage or invalidating live loans (including `vec` growth and arena reset); stale raw pointers stay invalid after address reuse.
3. Ordinary cleanup drops live payloads before returning storage to the matching provider with required layout (reject double release and mismatched providers). Stack slots end with scope; bump providers bulk-reclaim after payload duties and dependent loans end; last strong owner drops payload while weak handles may keep control storage.
4. Preserve [manual destruction and linear duties](21-resources.md#usage-and-lifetime). Suppressing drop never allows reading dead bytes or freeing under safe loans. Cycles need [reclamation evidence](31-cost.md#proving-reclamation); no tracing GC or implicit counting is required.

The [destruction suite](../../../tests/compiler/destruction/README.md) replays [destruction.jsonl](../tests/destruction.jsonl) ([rows.txt](../../../tests/compiler/destruction/rows.txt) marks rows without programs as pending, including most `nll_` and `storage_` rows).

## Field updates

Given a writable `point` with independent fields `x`, `y`, `p.y := 42; p.x := p.y + 1;` (or either alone) is legal: [product order](02-language.md#labels-spread-and-assignment) governs construction/matching, not writes. Check path write authority (`ref` grants none); a live borrow of `x` survives writing `y` when storage and invariants are disjoint, while borrowing `p` or `y` blocks it. Evaluate RHS once before storing (an RHS that fails or is cancelled leaves storage untouched while keeping RHS effects); replace drops only a live old field without running the enclosing destructor, repeating initializers, copying siblings or invalidating disjoint loans (use [mem.replace](21-resources.md) to keep the old value). Resulting invariants must hold (e.g., changing length `n` alone invalidates a live `array u8 n` field; assign a valid whole replacement instead), checked across modules and after optimization. See [products.jsonl](../tests/defaults/products.jsonl).

## Exit paths

Construction failure follows [partial initialization](25-placement.md) (no whole-object destructor before publication). Once published, retain the cleanup duty across partial moves even if no fields are required; whole moves transfer it; explicit whole `drop` needs a whole value. Residual cleanup uses a restricted receiver with only checked projections, never fabricating a full reference, reading holes or passing incomplete storage across a whole-value ABI.

On normal exit, failure, early escape, cancellation or supported unwinding, run cleanups once in reverse acquisition order: custom destructor first, then remaining live fields in reverse declaration order recursively (fields consumed by `drop` or moved out are not live; reinitializing a field never registers a second destructor). Unhandled linear duties reject the program; ordinary drop cannot fail or suspend (use explicit resource scopes).

For an array, destroy the remaining initialized elements exactly once in
reverse initialization order. For example, leaving an intact array built
from owners 6 and 7 closes 7 before 6. A backend unable to emit this
cleanup must report unsupported generation before producing an executable.
The source remains well typed. A successful run with omitted drops is
never an implementation of that program.

Eliminate statically known drop tests; specialize control flow or retain minimal state for path-dependent cleanup with no fixed runtime drop mask in value layout, preserving observable order across optimization levels (never promise free conditional cleanup).

[Scenarios](../tests/destruction.jsonl) start from the file example unless specified and check semantic observations/rejection reasons, not diagnostic text. The [finite model](../tests/drop_model.lyr) verifies the core two-field permission rule independently of the compiler: run `lyr exec lyren/.x/tests/drop_model.lyr` from repo root (S0 prints `1` if all 16 combinations match the oracle, `0` on first mismatch; check exit status and output).
