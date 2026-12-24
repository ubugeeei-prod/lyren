# Effects and concurrency · 3

[← 12-effects-02](12-effects-02.md) · [Contents](README.md) · [12-effects-04 →](12-effects-04.md)

[Extension proposal](contracts.md#extension-proposal) · “Wire v1” here denotes the proposed format · Part 3 of 5

## 12. Examples

### 12.1 Effect declaration and coverage

```
fn @reader(%s0: state, %p: ptr<2>) -> (i32, state) cc coda effects { read, trap } {
  ^entry(%s0: state, %p: ptr<2>):
    %v, %s1 = load i32, %p, align 4, state %s0
    return %v, %s1
}
```

The function declares `read` and `trap`, which cover the load. If the
function declared `effects { }`, the load would leave the `read` and
`trap` effects uncovered and the verifier would report V624.

```
fn @writer(%s0: state, %p: ptr<2>, %v: i32) -> (state) cc coda effects { read, write, trap } {
  ^entry(%s0: state, %p: ptr<2>, %v: i32):
    %s1 = store i32, %v, %p, align 4, state %s0
    return %s1
}
```

The declared `read` is allowed even though the body does not read, and
the declared `trap` covers the store's trapping checks. A declared effect
may be wider than the body. The reverse is not allowed: a body effect
must be covered by the declaration.

### 12.2 State-pure, total, and pure

```
fn @pure_add(%a: i32, %b: i32) -> (i32) cc coda effects { } {
  ^entry(%a: i32, %b: i32):
    %r = add i32 %a, %b
    return %r
}
```

The function is pure: its effect set is empty. It is state-pure and total.

```
fn @may_trap(%a: i32, %b: i32) -> (i32) cc coda effects { trap } {
  ^entry(%a: i32, %b: i32):
    %r = udiv i32 %a, %b
    return %r
}
```

The function is state-pure but not total. It has no state parameter and no
state result. It may trap on division by zero.

### 12.3 Atomic load, store, and fence

```
fn @atomics(%s0: state, %p: ptr<2>) -> (i32, state) cc coda effects { atomic, read, write, sync, trap } {
  ^entry(%s0: state, %p: ptr<2>):
    %v, %s1 = atomic_load i32, %p, acquire, align 4, state %s0
    %s2 = atomic_store i32, %v, %p, release, align 4, state %s1
    %s3 = fence seq_cst, state %s2
    return %v, %s3
}
```

The function declares `atomic`, `read`, `write`, `sync`, and `trap`. The
`fence` requires `sync`; omitting it would make the verifier report V624.

### 12.4 Invalid atomic ordering

```
%v, %s1 = atomic_load i32, %p, release, align 4, state %s0
```

`release` is not allowed for `atomic_load`. The verifier reports V619.

### 12.5 Invalid atomic type and operation

```
%v, %s1 = atomic_load f32, %p, relaxed, align 4, state %s0
```

`f32` is not an atomic type. The verifier reports V620.

```
%old, %s1 = atomic_rmw min, ptr<2>, %q, %p, relaxed, align 8, state %s0
```

`min` is not allowed for a pointer type. The verifier reports V621.

### 12.6 Invalid compare-and-swap ordering pair

```
%old, %ok, %s1 = cmpxchg i32, %e, %r, %p, relaxed, acquire, align 4, state %s0
```

The failure ordering `acquire` is stronger than the success ordering
`relaxed`. The verifier reports V619.

### 12.7 Atomics under a single-thread profile

```
memory_profile @single_thread {
  model single_thread
  allow_atomics false
  allow_mmio false
  allow_volatile false
  thread_scope thread
}
```

A module with an `atomic_load` under this profile is rejected with V625. The
profile has no interthread visibility.

### 12.8 Volatile and MMIO

```
fn @device(%s0: state, %p: ptr<7>) -> (i32, state) cc coda effects { read, volatile, mmio, trap } {
  ^entry(%s0: state, %p: ptr<7>):
    %v, %s1 = load i32, %p, align 4, state %s0, volatile, mmio
    return %v, %s1
}
```

The access requires address space 7, the `mmio` authority, a device
contract, the `allow_mmio` flag, and the `allow_volatile` flag. An access
in address space 7 that lacks the `mmio` and `volatile` attribute is
rejected with V618 when the profile allows address space 7; a profile that
does not allow address space 7 is rejected with V607, which is the first
failure in stage 8.

### 12.9 Trace

```
fn @emit(%s0: state) -> (state) cc coda effects { trace } {
  ^entry(%s0: state):
    %s1 = trace 7, state %s0
    return %s1
}
```

The trace event is observable and is not removed. The event identifier is
an unsigned 32-bit literal.

### 12.10 Sync declaration and trust boundary

```
sync @mutex {
  kind mutex
  ordering acq_rel
  scope process
}

fn @shared(%s0: state, %p: ptr<2>) -> (i32, state) cc coda effects { read, write, sync, trap } {
  ^entry(%s0: state, %p: ptr<2>):
    %sa, %sb = state_split_sync %s0, @mutex
    %x, %s1 = load i32, %p, align 4, state %sa
    %s2 = store i32, %x, %p, align 4, state %sb
    %sm = state_merge %s1, %s2
    return %x, %sm
}
```

The verifier checks the declaration, the scope, the ordering, and the
profile. It does not prove the mutex implementation. The assumption is
recorded in the module contract and the translation-validation record. A
violation of the protocol that the reference interpreter models traps with
T15; a run that depends on an unmodeled protocol is
`Inconclusive(unsupported_model)`.

### 12.11 Invalid sync scope

```
memory_profile @st {
  model single_thread
  allow_atomics false
  allow_mmio false
  allow_volatile false
  thread_scope thread
}

sync @mutex {
  kind mutex
  ordering acq_rel
  scope process
}
```

The sync scope `process` exceeds the profile's `thread_scope` `thread`.
The verifier reports V623. The profile also rejects the `sync` effect.

### 12.12 Resource contract

```
fn @bounded(%s0: state, %p: ptr<2>) -> (state) cc coda effects { alloc, free, trap }
  resource {
    max_alloc_calls 0
    max_alloc_bytes 4096
    max_stack_bytes 128
    max_work 1000
    max_suspensions 0
  } {
  ^entry(%s0: state, %p: ptr<2>):
    %q, %s1 = alloc ptr<2>, 16, align 8, kind heap, state %s0
    %s2 = free %q, state %s1
    return %s2
}
```

The function declares `max_alloc_calls 0` but executes one `alloc`. The
resource checker reports the unmet bound with V815, and the runtime would
trap with T18 if the check were reached. The function must either remove
the allocation or raise the bound. A malformed resource field is V627.

### 12.13 Concurrent split and merge

```
fn @concurrent(%s0: state, %a: ptr<2>, %b: ptr<2>, %v: i32, %w: i32) -> (state) cc coda effects { read, write, sync, trap } {
  ^entry(%s0: state, %a: ptr<2>, %b: ptr<2>, %v: i32, %w: i32):
    %c = cert_disjoint %a, 16, %b, 16
    %sa, %sb = state_split %s0, %c
    %s1 = store i32, %v, %a, align 4, state %sa
    %s2 = store i32, %w, %b, align 4, state %sb
    %sm = state_merge %s1, %s2
    return %sm
}
```

The certificate proves the two 16-byte ranges disjoint. The two stores
write the certified ranges. The merge unions the disjoint grants from the
matching split. The merge is valid because both states have the same
liveness for the origins.

### 12.14 Ownership boundary

```
fn @owner(%s0: state) -> (state) cc coda effects { alloc, write, free, trap } {
  ^entry(%s0: state):
    %p, %s1 = alloc ptr<2>, 16, align 8, kind heap, state %s0
    %s2 = free %p, state %s1
    return %s2
}
```

Coda verifies that the allocation is fresh, the store or other access has
authority, and the free consumes the owner. Coda does not verify a
source-level move or borrow proof. The frontend must ensure that the
owner is freed exactly once if its contract requires it. A leaked owner
is reported by the reference interpreter; it is not an invalid operation.

## 13. Pass obligations

A pass must preserve the entry ABI, returns, externally observable
memory, traps, calls, volatile and device events, atomic events, trace
events, synchronization, divergence, thread creation and completion,
channel transfers, thread-local accesses, blocking events, suspension and
resumption, wake and cancellation, handler installation and removal,
operation performance, continuation resumption and abort, recoverable
failure, state region boundaries, GC roots, write barriers, collection
safepoints, exception throws, landing pads, unwinding, dynamic symbol
resolution, and feature tests. In a nondeterministic profile,
each target trace must be admitted by the source and required progress
must survive. Internal origins are matched up to a lifetime-preserving
injection. Every replacement is validated against the module revision,
input facts, target features, and memory profile. Structure is rechecked
after rewriting.

The pass obligations of `../semantics.md` apply. A dead instruction may be
removed only when it has no effect, no failure, and no divergence. A load
may be removed only when the same live origin, the same interval, the same
decoding, the same state, and a non-observable access are proven, with no
intervening invalidation, write, call, volatile access, atomic event,
trace event, or synchronization. Block fusion must preserve the
simultaneous edge moves and the exclusive state transfer. A register
allocation witness maps each live SSA value to a register or an
initialized spill at every boundary. Instruction selection must simulate
each transition or a finite sequence with a decreasing stutter measure.
Unsupported target semantics are rejected. An optional rejected rewrite
retains the last checked body; a required failed validation blocks
publication.

A pass must preserve cleanup exactly once on every normal, failure,
exception, cancellation, and trap path. A pass must preserve the
cancellation commit order and the boundary that cleanup is not cancelled.
A pass must preserve the state region partition, the GC root set, the
write barriers, and the collection safepoints. A pass must preserve the
exception landing pads, the unwind tables, and the rule that unwinding
does not cross an unprepared external frame. A pass must preserve the
thread model, the happens-before edges, and the per-thread state token.
A pass must preserve the effect row and its allowance; it may strengthen
a resource bound but may not weaken one, and it may not legalize a
disallowed effect. A pass may fold `feature_test` to a constant only when
the target descriptor fixes the feature for the whole program; otherwise
the test and its guarded call remain.

A proof record names the input, the output, the rule, the side conditions,
the simulation relation, and the checker revision. Obligations are
recomputed from both bodies. Optimizer assertions and passing samples are
not proofs. Evidence is kept outside the emitted program. Wire v0
verification alone establishes none of the v1 lowering claims. The
translation-validation record includes the sync assumptions, the memory
profile, the thread model, the effect rows and allowances, the handler
stack contract, the state region partition, the GC root and barrier
contract, the exception tables and unwinding ABI, the dynamic loader
assumptions, the resource bounds, the target descriptor, and the checker
revision. The record is kept with the artifact, not inside the executable
program.

## 14. General effect rows and effect polymorphism

This section defines the complete v1 effect system. The core token set of
section 2 remains the closed set of runtime effect tokens. With
`coda.v1.effect_rows`, a function or function type may declare a general
effect row instead of a bare token set. A module that uses only built-in
tokens and no row variable or declared operation does not need the feature.

### 14.1 Row syntax and meaning

An effect row is written:

```
row ::= { } | { item ("," item)* ("|" tail)? }
tail ::= variable | tail "∪" tail
item ::= token | operation-item
operation-item ::= fail < type > | throw < type >
                 | state < @region-name >
                 | @operation-name ( < type (, type)* > )?
```

A row is a finite set of items plus an optional tail. Duplicate items are
idempotent. The canonical writer sorts items by their canonical name and
flattens tails. A row variable is bound by a function signature or by a
`handler<H>` type. A row variable may carry an allowance:

```
fn @name<e <= { read, write }>(...) -> (...) cc coda effects { read | e }
```

An allowance is an upper bound on the row variable: every instantiation R
of `e` must satisfy `R <= allowance`. An unconstrained variable ranges over
all rows. The empty row `{}` is the pure row. A function with a row
variable is effect-polymorphic; the variable is universally quantified at
the function type.

The built-in parameterized operation items are:

- `fail<T>`: a recoverable failure carrying a value of type `T`. Its token
  image is `fail`.
- `throw<T>`: an exception carrying a value of type `T`. Its token image
  is `throw`.
- `state<@r>`: a state region effect for the declared region `@r`. Its
  token image is `region`.

A module-level operation declaration is:

```
effect @fs.read {
  kind state
  token external
  params { @path: ptr<0> }
  result unit
}
```

`kind` is `state` or `control`. `token` is a non-empty list of built-in
tokens from section 2; it is the token image of the operation. `params` is
the ordered parameter list; `result` is one type or `unit`. The operation
identity is nominal and is a module symbol. An operation item `@fs.read`
in a row means the computation may perform that operation. A module that
declares or uses a user operation requires `coda.v1.effect_rows`.

A row's **token image** is the union of the token images of its explicit
items. The token image of a tail variable is the union of the token images
of its allowance's items; an unconstrained variable has an unknown token
image, so the function must declare an allowance that covers the tokens it
may perform. The verifier uses the token image for the memory profile
check and for the state and control effect coverage. It uses the item row
for handler matching, failure and exception typing, and effect
polymorphism.

### 14.2 Composition, subtyping, and allowance

Effect rows combine by union. Sequential composition `;`, choice
(`match`, branch, or switch), and parallel composition all union the rows
of their parts. The union of `{ A | e }` and `{ B | f }` is
`{ A ∪ B | e ∪ f }`; the canonical form flattens the tail. A row variable
may be instantiated with any row that satisfies its allowance and whose
items are built-in tokens or operations declared in the module.

Effect subtyping is:

- for closed rows, `R1 <= R2` when every item of `R1` is an item of `R2`;
- for rows with variables, `R1 <= R2` when there is a substitution for the
  variables of `R1` and `R2` that makes the explicit items of `R1` a
  subset of the items of `R2` and satisfies every allowance constraint;
- function types are covariant in the effect row: `fn<cc, R1, P -> Q>` is
  a subtype of `fn<cc, R2, P -> Q>` when `R1 <= R2`. Parameter and result
  types remain invariant.

The subtype rule is what lets a pure function be used where an
effect-polymorphic `e` is expected: the call site instantiates `e` with
`{}`. A function that passes a callee's row through its own tail must
declare an allowance that covers the tail. A call to a callee whose row
contains a variable instantiates the variable with the caller's row or a
fresh variable; the caller's declared row must cover the instantiated row.

An **allowance** expresses a source obligation such as `no_alloc`,
`no_block`, `no_async`, `no_fail`, `no_throw`, `no_gc`, or `no_dynamic`.
For example, `e <= { read, write }` excludes `alloc`, `blocking`, `async`,
`fail`, `throw`, `gc`, `region`, `dynamic`, and `handler`. A function with
that allowance may not call a function whose instantiated row contains an
excluded token. A function that is required to be total has an allowance
that excludes `trap`, `diverge`, `fail`, and `throw`.

### 14.3 Coverage and row subtraction

The verifier checks that the function's declared row covers the union of
the rows contributed by its instructions and calls. An instruction
contributes its own row as fixed by its opcode and attributes. A call
contributes the callee's row after instantiation. A `try` or `try_exc`
contributes the residual row of the callee after discharging the handled
control effect, plus the handler's row. A handler installation contributes
the residual ambient row after subtracting the handled items, plus the
handler clause row.

Row subtraction is defined only for explicit items. If `R` is
`{ A | T }` and `H` is a set of explicit items contained in `A`, then
`R \ H` is `{ A \ H | T }`. An operation hidden in a tail variable cannot
be subtracted by a handler. A handler installation therefore requires
every handled operation to be an explicit item of the ambient row; the
frontend instantiates an effect-polymorphic function before installing a
handler for an operation that would otherwise be in the tail. A handler
whose `H` contains an item that is not in the ambient row is rejected with
V633.

A function that handles all of its own `fail<T>` or `throw<T>`
contributions does not declare the corresponding control effect in its
residual row. A function that lets a failure or exception escape declares
it. A function whose row has a variable may declare the variable with an
allowance that excludes the handled items; the residual row keeps the
variable.

### 14.4 Relation to runtime tokens

The adapter maps a source effect row to a Coda row. The Coda row's token
image must be a superset of the runtime effects that the lowered body can
perform. The adapter records the source row and the Coda row in the
lowering record. Coda checks the Coda row, not the source row. A source
effect that has no direct Coda token is represented by an operation item
whose token image is the runtime token that the lowered operation uses;
for example, a file read operation may declare token `external`. The
adapter must not add `trace` for a source operation that does not emit a
trace event.

An effect row does not replace the memory profile. The token image of the
residual row must be allowed by the profile. A handled operation's token
image is not performed when the handler handles it without performing it;
the verifier computes the residual token image after handler discharge
and checks that image against the profile and the handler clauses.

### 14.5 Verifier codes and examples

The effect-row codes are V630 (malformed row, variable, allowance, or
operation declaration), V631 (coverage mismatch), and V632 (allowance
violation). A function type with a free row variable in a value position
is rejected with V630 unless the variable is bound by the type. A handler
whose handled row contains a tail variable is rejected with V633.

```
effect @clock.now {
  kind state
  token external
  params { }
  result i64
}

fn @stamp(%s: state) -> (i64, state) cc coda effects { external, @clock.now } {
  ^entry(%s: state):
    %t, %s1 = perform @clock.now(), state %s
    return %t, %s1
}
```

The function declares the operation item and its token image `external`.
The handler that handles `@clock.now` discharges the item and contributes
its own row.

```
fn @call_pure<e <= { read, write }>(
    %f: fn<cc coda, effects { | e }, (i32) -> (i32)>, %x: i32) -> (i32) cc coda effects { read, write, trap }
```

The function is effect-polymorphic over `e` with an allowance that excludes
`alloc`, `blocking`, `async`, `fail`, `throw`, `gc`, `region`, `dynamic`,
and `handler`. A caller that instantiates `e` with `{ alloc }` is rejected
with V632.
