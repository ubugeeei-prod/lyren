# Computations and retained state

[27 · Checked transport of owned values](27-transport.md) · [Contents](README.md) · [29 · Structured concurrency profile 1](29-concurrency.md)

## Functions

A function value pairs code with a semantic product of retained places (not necessarily materialized in memory). Ordinary bindings, lambda clauses, partial applications, handlers and suspended computations share the same [usage judgment](10-elaboration.md). Binding shares a computed result without rerunning its initializer; an explicit zero-input clause delays its body.

Compute captures on resolved free place paths: split disjoint fields where [destruction](26-destruction.md) allows, merge prefixes and potentially overlapping dynamic indices to their nearest legal common place, and reject incompatible simultaneous loans. Evaluate callee then strict arguments (including labelled ones) once in source order; keep delayed inputs unforced. Partial applications retain supplied values and are rejected across ambiguous overloads until the first distinguishing type is known.

Capture reads by shared loan, in-place writes by exclusive loan and consumption by ownership. When a borrowed capture would escape, copy only independently copyable values with identical observation and unobservable place identity; otherwise require explicit ownership transfer (never infer cloning, heap promotion or reference counting). Check all exits including abandonment before call; construct/drop captures in first source-use / reverse acquisition order.

Infer the weakest invocation permission:

| Body requirement | Caller must supply |
| --- | --- |
| Read retained places | Shared environment |
| Update and restore retained places | Exclusive environment per call |
| Consume a retained owner without restoring | Environment by value at most once |

A by-value call owns its environment and drops remaining captures after arguments in reverse acquisition order. Owning a capture does not itself force one-shot use, nor does mutable access imply unbounded calls. Linear duties require exactly one discharge per path (including zero-call paths). Bound call counts across branches/loops; suspended calls retain receiver loans until completion/cleanup; derive `send`/`sync` from captures and invocation protocol. Partial applications consume held owners and run at most once (holding fresh values even when an input only borrows); returned sums/products/arrays count by parts, and type parameters by instantiation.

Repeated calls of an owning partial application could be a future extension. Each call would lend the retained owner to an input that borrows it. For now, write out the function and lend the owner in its body.

Invocation permission is not part of a written type (`t -> u` gives shape only; [usage belongs to binders](04-typed-clauses.md#usage-annotations)). Infer it for function values from their bodies and for parameters from caller bodies: a parameter called (or passed to a one-shot parameter) at most once per path accepts one-shot functions; without a body (callback inputs, record fields), functions must be reusable. Write `(f @ 1 : t -> u)` to require exactly one call. Interfaces record inferred input/result permissions so callers never inspect bodies.

Lower known code to direct calls and known environments inline; finite static choices may use tagged sums; single hidden escaping closures may use opaque results; heterogeneous open storage requires an explicit [package](56-dynamic-dispatch.md#functions), as in `box (dyn (a -> b))`, whose type says what it may hold. A function value that holds one of its own kind without a package has no finite size and is a layout error. Plain code pointers require empty environments and matching ABI. No universal two-word or heap-backed closure representation; report residual indirect calls and copies.

## Effects

A row is a finite set of canonical operation identities (defining origin, operation, normalized parameters) plus an optional tail variable. Keep distinct regions and failure types distinct; defer parameter-blocked comparisons; never solve a type variable merely to collapse two effects. Tails exclude their explicit prefix. Duplicate union labels are idempotent, while repeated execution still counts for usage and [cost](31-cost.md).

Infer least effects by union over sequences and reachable branches. Calls add callee, strict argument and invocation effects (carrying invocation effects on arrows until saturation, including higher-order arguments), plus implicit drops, handlers and failures. Pure arrows fit wider allowances (no reverse weakening; creates no record/nominal subtyping). Exceeding an effect allowance when types otherwise match reports an effect error (arguments, clause bodies, annotated `let`, match arms, array elements); differing input/result types or required row equality (e.g., arrow inputs in a [join](#joining-latent-effects) or mutable/invariant positions) reports a type error.

Unify equal prefixes modulo order, then solve distinct open tails with opposite residual prefixes plus one fresh shared tail; propagate exclusions and reject occurs cycles. Closed rows cannot absorb extra labels. Retain lower/upper constraints for inclusion/union until solved; generalize independent tails only at eligible pure bindings; require annotations at escaping boundaries lacking a unique principal contract. Never silently close unknown callback rows to pure. Row parameters erase after checking. See [typed failure composition](21-resources.md#typed-failure-composition) for non-resuming requests and capture.

### Rows

Effects follow `/`, comma-separated, order- and duplicate-insensitive; `()` is the empty row. Parentheses group rows inside products/records where commas separate components. An `effect` declaration names a row alias usable in any row (not a value or type; reject self-cycles and unbound letters):

```lyren
let env.core.(
  effect.(effect, fail, log),
  num.(u16),
  text.(string),
)

let web : effect := (io, fail u16)

let retry : (string -> string / (web, e)) -> string -> string / web, log, e
```

`¬async` in a row adds no effect. It keeps `async` out of every letter of that row, in each place where the signature names the letter. A function that reads, calls and then writes says so that its callback must not wait, and still leaves its other effects to the caller:

```lyren
let env.core.task.(async)

let get : () -> s / get s

let put : s -> () / put s

let update : (s -> s / (¬async, e)) -> () / get s, put s, e :=
  | change -> put (change (get ()))
```

Reject an argument that waits, a letter of the caller that may hold `async`, and `¬async` in a row without a letter. A call through such a letter may stand where nothing may wait, as [under a guard](21-resources.md). Only `async` can be kept out this way. For an entry that a function answers, [rule 8](#handlers-by-clauses) needs no mark.

An entry of the program in the row of such a callback is allowed. Whether its request waits depends on the clause that answers it, so the handler is where the promise is checked. Where nothing may wait, under a guard, while a value with a [linear duty](21-resources.md#usage-and-lifetime) is open or in a call through a letter beside `¬async`, a request asks for an answer that comes at once. The [interface](18-interfaces.md#interface-contracts) of a function records which of its entries it asks for in this way, and callers pass that on with the entry. Reject a handler with a clause that may wait around a computation that asks so. An operation whose declaration names `async` always may wait. The host answers any other operation at once. A handler with inputs is done with one request before it takes the next, so around a computation that runs tasks a waiting clause of any of its operations counts. With `more : () -> u32 / more`, `update (| old -> old + more ())` is accepted under a handler that answers at once. Under one whose clause calls `give_turn ()` before `k` it is an effect error at the handler, and a call of `more` outside of `update` still gets its answer there. See the [cases](../tests/effects/rows/steady.lyr).

[Reading large rows](54-refactoring.md#reading-large-effect-rows) shows how to combine a named row, an inferred clause and a public allowance. Preserve an effect's origin through expansion and handling so a diagnostic can identify the missing entry at the call.

Two function types convert iff their inputs, results and row entries match up to conversion (failures match when payloads convert): `refl` proves `(a -> b / (log, io)) = (a -> b / (io, log))`, not `(a -> b) = (a -> b / log)` (failing `refl` does not prove negation; `((a, b) -> c) = (a -> b -> c)` needs [`ua`](12-kernel.md#glued-types)).

Dependent-checker row rules:
- **Universe**: max of input, result and failure payload universes (`u32 -> u32 / fail (type 0)` is in `type 1`).
- **Calls**: the [kernel](../../compiler/dependent/rows.md) rejects effectful calls as terms (no definitional equality).
- **Inclusion**: effect weakening applies in programs, not in the kernel (`a -> b` does not inhabit `a -> b / log` there).

### Joining latent effects

Without an expected type, solve reachable alternatives (including array elements) together. For arrows with identical inputs, modes, binders and capture obligations, take the least union of latent rows and recurse on results while preserving row variables and inclusion constraints. Require row equality at arrow inputs (never union negative-position callbacks) and mutable/invariant positions. Recurse through immutable products, fixed arrays and covariant `option` payloads; keep nominal records invariant without checked variance evidence; request a type if no unique representable join exists. Written expectations check each arm separately. Selecting a function runs only the selector's effects; calling it charges the joined row. Reordering disjoint arms preserves typing without reordering runtime tests or overloads; a pure caller cannot call the result merely because the first arm was pure.

### Operations

An operation is a `let` declaration ending after a function type whose final result carries a row (other types require a body; `let f : u32 -> u32` and `let x : u32 / io` are incomplete; foreign functions use [`foreign`](35-abi.md#foreign-functions)):

```lyren
let env.core.(result.(result), text.(string))
let env.std.(fs, host.(io_error))

let read_file : string -> result string io_error / fs.read

let write_file : string -> string -> result () io_error / fs.write
```

Operations are called, passed and named like functions; the nearest handler or host answers them. Host operations are identified by name and must be declared with their exact type and row (mismatched rows like `log` for file reading fail at declaration). Each host effect admits only itself:

| Effect | Host capability |
| --- | --- |
| `io` | Program arguments, standard stream bytes or [the terminal behind a stream](19-services.md#terminals-behind-the-streams) |
| `fs.read`, `fs.write` | Reading/inspecting or mutating files, directories and paths |
| `process` | Running another program, reading the environment or [awaiting signals](19-services.md#awaited-signals) |
| `clock` | Current time |
| `random` | Unpredictable bytes |
| `net` | Network connections or listening ports |
| `async` | Yielding (`give_turn`) or sleeping (`pass_time`) via the [scheduler](29-concurrency.md); beside `process`/`fs.read`/`net`, lets other tasks run while waiting |

See [program entry](30-execution.md#program-entry) for which requests may reach the host.

### Operations of a program

Non-host operations belong to the program, naming themselves (qualified by defining module) in their row with distinguishing parameters:

```lyren
let env.core.num.(u32)

let ask : () -> u32 / ask

let get : () -> s / get s

let put : s -> () / put s

let stop : x -> a / stop x
```

Each row item (including host effects) is an *entry*; `get u32` and `get string` are distinct entries. Calls add their entry to the caller's row. Unconstrained entry parameters are inferred from arguments, expected type, or the unique matching entry in the innermost enclosing function row (plus outer rows if solving a row letter); zero or multiple matches are errors.

| Declaration kind | Call behavior | Answering clause |
| --- | --- | --- |
| *plain* (`ask : () -> u32 / ask`) | Returns once. Waits only if its clause does | Resumes rest on every path |
| *never* (`stop : x -> a / stop x`) | Never returns | Has no rest (`_`); produces handler result |
| *async* (`yield : a -> () / yield a, async`) | May wait or not return | Uses rest at most once |

An operation is *never* when its return type is `never` or a type variable absent from inputs and entry. Values that must not be dropped may cross *plain* calls, not *never* or *async*. Reject declarations whose row omits themselves or includes any extra entry besides `async` (fallible ops return `result` for `?`). Unhandled program entries remaining in `main` are errors.

## Handler values

A handler is an ordinary value; constructing, binding or passing it does not install it. Its type retains handled instances, input/result types, residual effects, capture lifetimes and usage. Reuse needs reusable captures and handler; each invocation has a one-shot continuation. Reject handlers outliving captured loans even if never installed.

```lyren full
let env.core.mem.(alloc)

let local := alloc r

let one   := with local
  leaf 42

let two :=
  let _ := with local
  leaf 42
```

Prefix `with h` takes an indented block ([chapter 3](03-syntax.md)) or a parenthesized body (`with (alloc r) (leaf 42)`); before a block `h` is a name or call, before a parenthesized body `h` is a name or parenthesized. In a sequence, `let _ := with h` protects the remaining sequence. Syntax (not types) selects the form, keeping infix `match ... with` and representation `with` distinct.

Evaluate `h` once in the surrounding environment (skipping the body on failure), install it, run the body, and restore the enclosing environment on every exit. Nesting composes outside-in; the nearest matching handler handles each request. Installing a handler never relocates earlier results or makes ordinary arguments lazy (see [placement](25-placement.md)).

A complete handler removes its handled instances, charges clause effects in the surrounding scope (delegation reintroduces the op), and runs resumed continuations under the handler. Solve recursive effect dependencies to least fixed point; reject unbounded parameter growth without a checked invariant. One-shot resumption and [cleanup](29-concurrency.md) apply even when the residual row is empty; handling `alloc` does not prove absence of allocation. Nonallocating iterators/futures keep separate construction, poll/invocation and disposal summaries (empty paths never call callbacks). Only total verified pure interpretations enter definitional equality.

### Handlers by clauses

A handler is a function whose last input is a thunk `() -> a / (ask, e)`, so `with h (body)` is `h (| () -> body)` and `let _ := with h` passes the rest of the sequence. A *request pattern* in the last column matches an operation call plus one name for the *rest* (`k`); other patterns match the final value:

```lyren
let env.core.(num.(u32), result.(err, ok, result))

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
  | () -> with give 21
    ask () + ask ()
```

Here `main` is `42`. Nesting order matters: `with keep 0 (with caught (stop (put 1)))` yields `(err (), 1)`, whereas `with caught (with keep 0 (stop (put 1)))` yields `err ()`.

1. Request patterns appear only in a clause's last column, never in `match` arms or nested inside another pattern.
2. `k` resumes the same handler, taking updated handler inputs then the answer (`k t ()` or `() |> k t`); constant outer inputs stay outside (like `n` in `give`). Owned handler inputs move into the clause and pass to `k`, dropping last-to-first after body locals if the computation leaves the handler.
3. The nearest matching handler answers; other requests pass through. Clauses run outside their own handler, so requests inside a clause go outward.
4. Clauses must cover all final values and all inputs of each handled operation.
5. `k` owns the computation's state and runs at most once (a second use is use-after-move).
6. Plain-op clauses must resume `k` on every path (never dropping `k` or exiting early via failure/never-op without handling it inside).
7. Never-op clauses write `_` for the rest; computation locals drop first while inner handlers still stand, then the clause runs.
8. A row variable excludes explicit sibling entries, `async` among them; reject handling a callback whose row variable could contain an entry answered by the handler (name the entry explicitly in the callback's row).
9. `k` returns the handler's final value; post-`k` work runs after the rest outside the handler in LIFO order (newest request first) whenever the rest returns a value (including via this handler's never-op clause). If the rest exits outward, post-`k` work is skipped and its captures drop newest-first (so linear values cannot wait past `k`); unused clause owners drop before resuming `k`.
10. Clauses may handle any effect including host ops (matching by host name across modules). An entry leaves the row only when all its operations have clauses (`io` needs clauses for all `io` ops; `clock` has only `take_time`). Unhandled ops pass outward to outer handlers and the host.
11. Cancellation of a clause leaves the inputs of its handler as they were before the request ([cancelled clauses](#cancelled-clauses)).
12. Request loans belong to the computation and must finish before calling `k` (never held past `k`). Never-op inputs cannot borrow computation locals (which drop before the clause runs). Answers cannot lend locals that die before the handler's result unless typed to do so.

Example of rule 10 (`main` evaluates to `(5, 6)`):

```lyren full
let env.core.num.(u32)

let take_time : () -> (u32, u32) / clock

let ticking : u32 -> (() -> a / (clock, e)) -> a / e :=
  | n (take_time () k) -> k (n + 1) (n, 0)
  | _ x                -> x

let main : () -> (u32, u32) :=
  | () -> with ticking 5
    let (first, _) := take_time ()
    let (second, _) := take_time ()
    (first, second)
```

The scheduler answers `give_turn` and `pass_time` (no clause names them); [foreign functions](35-abi.md#foreign-functions) make no requests and cannot be handled.

Example of rule 9 (`main` is `3 + 1 + 1`; replacing `k n + 1` with `k n * 10 + n` gives `(3 * 10 + 2) * 10 + 1`):

```lyren
let env.core.num.(u32)

let ask : u32 -> u32 / ask

let give : (() -> u32 / (ask, e)) -> u32 / e :=
  | (ask n k) -> k n + 1
  | x         -> x

let main : () -> u32 :=
  | () -> with give
    ask 1 + ask 2
```

The row of `with h (body)` is the union of `h`'s evaluation effects, `body`'s unhandled effects and `h`'s clause effects.

### Cancelled clauses

A clause that waits can be cancelled before it calls `k`. The handler goes on with its last committed inputs, so the next request finds a state that some clause has published. What the clause has done to the world stays done.

An owner among these inputs can come back only while it is whole. It is whole where it stands, bound to another name, inside a value that the clause builds, or in a call that waits before it takes the owner apart. Cleanup then hands it back in place of destroying it. An owner that the clause has taken apart, destroyed, given to another task or stored elsewhere is gone. So reject a clause that may wait between such a use and `k`, as an ownership error at the wait that names the use. Waiting first and using the owner up afterwards is always possible:

```lyren
let env.core.(
  mem.(box),
  num.(u32),
  option.(none, option, some),
  task.(async),
)

let give_turn : () -> () / async

let ask : u32 -> u32 / ask

let spend : option (box u32) -> u32 :=
  | some (box n) -> n
  | none         -> 0

let keep :
  option (box u32) -> (() -> a / (ask, e)) -> (a, option (box u32)) / async, e :=
  | s (ask n k) -> (
    give_turn ();
    let m := spend s;
    k none (n + m)
  )
  | s x -> (x, s)
```

With the first two steps exchanged, the clause would have nothing to give back. The rule holds for each owner by itself, so the others keep coming back. No destructor is put off and no handler ends early, since either would change what a program without cancellation does. See the [cases](../tests/effects/handlers/cancelled_owners.lyr).

### Handlers of the library

The [handler library](../../std/handlers.md) provides `state.run s`, `reader.give r`, `reader.within f` and `writer.collect`. For values `s`, `t`, `r`, terminating `f`, and `x` free of these ops:

```text
run s (x)                   = (x, s)          give r (x)                  = x
run s (get ())              = (s, s)          give r (ask ())             = r
(put s; get ())             = (put s; s)      f (ask ()) (ask ())         = (let r := ask (); f r r)
(put s; put t)              = put t           within f (ask ())           = f (ask ())
put (get ())                = ()              (within f (x); ask ())      = (x; ask ())
f (get ()) (get ())         = (let s := get (); f s s)
update f                    = put (f (get ()))
collect (x)                 = (x, nil)        collect (tell v; tell w; x) = (x, (v, w))
```

`collect` lists allocation in its row; since `tell` is plain (rule 6), out-of-memory failure is reported once the computation ends.

## Suspension

In a type annotation, `future t` promises a result of type `t` and an
empty latent effect row. Awaiting the value still requires `async`. A
function receiving or returning this type must preserve the loans of
its captures. See [INF.PIPE.016–020 and INF.PIPE.122–125](../tests/inference/pipelines/effects.lyr).

Check [evidence across mutation](26-destruction.md#evidence-across-mutation) on pending, ready and cancellation edges.

A future is a single-owner state machine whose frame is the [sum](24-layout.md) of initial, suspended (live places, pending child state, cleanup duties, handler environments), finishing and terminal states. Construction evaluates and captures strict inputs without running the body; `.await` polls a child inline (only explicit submission spawns). No implicit stack or task allocation.

`poll` takes exclusive access, returning pending or transferring a ready result once; reject reentrant, post-consumption or post-cancellation polls. Register wakes before the final readiness check (or proved equivalent); coalesce racing wakes without losing the last; revoke registrations and wait for in-flight callbacks before reusing storage; waking a completed task never resurrects it.

Frames move freely until an interior loan is formed, then pin before suspending and keep their address through cleanup; reuse slots only after loans, pins and drops end on all incoming paths (cleanup-only temporaries remain live). Once started, a task [keeps its worker](29-concurrency.md#workers) (migration would require `send` across every reachable state).

On cancellation follow [commit order](29-concurrency.md), dropping initialized live fields; mandatory async close enters finishing and must be driven to completion by the owning scope (synchronous drop cannot abandon it; unpolled drop releases only captures). Child inlining, poll fusion or suspension erasure must preserve wake, effect, fairness, cancellation and drop observations.

### Recursive suspension

Check the whole [recursive group](08-recursion.md) on the typed program before optional optimization, tracing inline edges from suspended states to by-value child states (through helpers and captures) like [inline fields](25-placement.md#finite-representation-and-costs). Suspension sums receive no implicit owning handle; report cycles at the retaining `await` or call.

```lyren
let env.core.(
  effect.(diverge),
  num.(u32),
  task.(async, future),
)

let down : u32 -> u32 / async, diverge :=
  | 0 -> 0
  | n -> 1 + (future (down (n - 1))).await

let skip : u32 -> u32 / async, diverge :=
  | 0 -> 0
  | n -> (future (skip (n - 1))).await
```

`down` retains a pending addition per frame and is rejected (a decreasing argument or `down 5` supplies no storage). `skip` reuses one frame across self/mutual transitions by preparing new inputs once and proving before overwriting that no loan, pin, handler, wake or cleanup needs the old frame (tail position alone is insufficient; checked non-tail transforms preserving suspension observations are allowed; optional inlining cannot decide validity).

Follow the retained state through a local name, a returned value, a closure
and each input of `join`, `race` or `spawn`. Naming the future in `down` and
then awaiting it retains the same edge. Moving it to a scope changes the
owner of the state. The scope must still exhibit finite storage for it.
Trace only states that can coexist. Constructing a future and dropping it
unpolled needs room for the captures, without an active recursive call.

Alternatively, store continuations in explicit finite-layout slots, charging slots to their provider and active polling stack [separately](31-cost.md#composition) (same for [task storage](29-concurrency.md#scope-requirements)):

- Proved fit in reserved slots adds no allocation effect.
- Bounded stores without that proof require typed refusal before installing the next state, reserving space to report refusal and run cleanup (exact fit including reserve succeeds).
- Growing stores contribute their actual requests (typically [`alloc, fail oom`](25-placement.md#storage-in-contracts)); no row alone supplies storage or changes layout.

### Boxed futures

Use the ordinary owning indirection at a recursive edge
([#10069](https://github.com/lyren-lang/lyren/issues/10069)).

```lyren
let env.core.(
  effect.(diverge, fail),
  failure.(oom),
  mem.(alloc, box),
  num.(u32),
  task.(async, future),
)

let depth : u32 -> u32 / async, diverge, alloc, fail oom :=
  | 0 -> 0
  | n -> (
    let later := box (future (depth (n - 1)));
    1 + later.await
  )
```

The box holds one complete child frame. The parent retains a handle and
its own pending addition. Compute the child's layout with the same cut
at the next box. An inline cycle elsewhere is still an error. Apply the
[ordinary box request](25-placement.md#backing-storage) once, after capture
and before the first poll. On refusal drop the evaluated captures once
without entering the child.

For a box of a future the canonical [awaitable](#awaitable-values) consumes
the box and polls its contents in place. It retains the handle through
quiescence and cleanup, then releases it once, also on failure or
cancellation. The output and latent row are those of the inner future.
The same representation is a valid child of `join`, `race` or `spawn`.
There is no implicit unboxing into the parent's frame, second allocation
or recursive search through boxes. A box alone covers no extra
[task registrations](29-concurrency.md#task-slots).

With a fresh two-slot arena, sufficient backing and room to poll and
clean up, `depth 2` returns 2. At 3 the third request fails before
`depth 0` runs. Neither addition runs. Release does not promise a refund
of an arena's quota. See the [retention cases](../tests/effects/tasks/retention.lyr).

In [process](../../std/process.lyr) box the recursive input to
`join` in both `linked` and `lanes` when their lengths are dynamic.
Keep the concurrent pipeline and the requested degree of overlap. A
fixed pool that serializes peers waiting for one another can deadlock.
This requires `alloc, fail oom` also on `spread` and its lane builder.
The current unboxed definitions need migration before enforcing the
cycle check on named futures.

### Awaitable values

`x.await` evaluates `x` once and drives one async computation: a `future` directly, or another type via a single `awaitable.into_future` call with a unique output type, latent row and concrete future representation (consuming `x` without recursive conversion search; a future-of-future needs a second `.await`). Resolve adapters from declared parameter evidence or the nominal owner's canonical [coherent dictionary](18-interfaces.md) (never from ordinary imports, same-named functions or fields; wrap nominally or build a future explicitly for alternate policies). Module paths stay module paths; a field named `await` binds via labelled patterns while value `.await` always awaits.

Account for receiver evaluation, conversion, polling, suspension and cleanup in effects and costs, checking captures, loans, usage, pinning and migration identically to direct futures with no implicit allocation, submission, boxing or scheduling boundary. Products and collections of futures have no derived `awaitable` instance (even singletons require an explicit [scope policy](29-concurrency.md#scope-arbitration)). Results remain data until propagated (`x.await?.field` projects only the success payload).
