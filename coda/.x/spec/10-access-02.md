# Memory instruction reference · 2

[← 10-access](10-access.md) · [Contents](README.md) · [10-access-03 →](10-access-03.md)

[Extension proposal](contracts.md#extension-proposal) · “Wire v1” here denotes the proposed format · Part 2 of 3

## 4. Atomic access

The atomic instructions require the `atomic` authority and the `atomic`
effect. The atomic type set is `i8`, `i16`, `i32`, `i64`, `i128`, and
`ptr<AS>` for `atomic_load`, `atomic_store`, and `cmpxchg`. For
`atomic_rmw`, `add`, `sub`, `and`, `or`, `xor`, `min`, `max`, `umin`, and
`umax` operate on `i8`, `i16`, `i32`, `i64`, and `i128`; `xchg` operates
on those integer types and on `ptr<AS>`. An atomic access must be aligned
to the access size and to the target atomic alignment. The allowed
orderings are fixed by the table in section 4.5. An invalid ordering is
V619, an invalid type is V620, and an invalid operation is V621.

### 4.1 `atomic_load`

```
%v, %s1 = atomic_load T, %p, <ordering>, align <align>, state %s0
```

Operands: type `T`, pointer, ordering, `align` literal, `state`. Results:
`(T, state)`. Effects: `atomic`, `read`. Traps: T4, T5, T6, T8, T9, T14.

Verifier checks:

- `T` is an atomic type; otherwise V620;
- the ordering is allowed for `atomic_load`; otherwise V619;
- the alignment is a power of two and at least the natural alignment of
  `T` and the target atomic alignment; otherwise V608 or V620;
- the state operand is present and typed `state`; otherwise V600 or V602;
- the pointer may have no live origin; otherwise V613;
- the access may be out of bounds; otherwise V611;
- the access may lack `read` or `atomic` authority; otherwise V612;
- the function declares `atomic` and `read`; otherwise V624;
- the memory profile allows atomics; otherwise V625.

Runtime semantics: the load performs an atomic read of `T` at the
pointer. The check order is the `load` check order with the atomic
authority and alignment checks. The returned value is the value observed
by the atomic read. The effect is `atomic` and `read` even when the
result is unused. A relaxed atomic load is still an atomic event. The
verifier and the optimizer do not remove an atomic load whose result is
unused. A failed atomic check traps with T14. A null pointer traps with
T9; a dead origin traps with T8; an out-of-bounds access traps with T4;
a misaligned access traps with T5; a missing authority traps with T6.

Example:

```
%v, %s1 = atomic_load i32, %p, acquire, align 4, state %s0
```

### 4.2 `atomic_store`

```
%s1 = atomic_store T, %v, %p, <ordering>, align <align>, state %s0
```

Operands: type `T`, value, pointer, ordering, `align` literal, `state`.
Results: `state`. Effects: `atomic`, `write`. Traps: T4, T5, T6, T8, T9,
T14.

Verifier checks:

- `T` is an atomic type; otherwise V620;
- the ordering is allowed for `atomic_store`; otherwise V619;
- the alignment is at least the natural alignment and the target atomic
  alignment; otherwise V608 or V620;
- the value has type `T`; otherwise V502;
- the state operand is present and typed `state`; otherwise V600 or V602;
- the pointer may have no live origin; otherwise V613;
- the access may be out of bounds; otherwise V611;
- the access may lack `write` or `atomic` authority; otherwise V612;
- the value may be unencodable; otherwise V505 or V609;
- the function declares `atomic` and `write`; otherwise V624;
- the memory profile allows atomics; otherwise V625.

Runtime semantics: the store performs an atomic write of `T`. The check
order is the `store` check order with the atomic authority and alignment
checks. The effect is `atomic` and `write` even when the stored value is
the same as the current value. The optimizer does not remove an atomic
store. A failed atomic check traps with T14.

Example:

```
%s1 = atomic_store i32, %v, %p, release, align 4, state %s0
```

### 4.3 `atomic_rmw`

```
%old, %s1 = atomic_rmw <operation>, T, %v, %p, <ordering>, align <align>, state %s0
```

Operands: operation, type `T`, value, pointer, ordering, `align` literal,
`state`. Results: `(T, state)`. Effects: `atomic`, `read`, `write`.
Traps: T4, T5, T6, T8, T9, T14.

Verifier checks:

- the operation is one of `add`, `sub`, `and`, `or`, `xor`, `xchg`, `min`,
  `max`, `umin`, or `umax`; otherwise V621;
- the operation is legal for `T`; otherwise V621;
- `T` is an atomic type; otherwise V620;
- the ordering is allowed for `atomic_rmw`; otherwise V619;
- the alignment is at least the natural alignment and the target atomic
  alignment; otherwise V608 or V620;
- the value has type `T`; otherwise V502;
- the state operand is present and typed `state`; otherwise V600 or V602;
- the pointer may have no live origin; otherwise V613;
- the access may be out of bounds; otherwise V611;
- the access may lack `read`, `write`, or `atomic` authority; otherwise
  V612;
- the function declares `atomic`, `read`, and `write`; otherwise V624;
- the memory profile allows atomics; otherwise V625.

Runtime semantics: the instruction atomically reads the current value,
applies the operation, writes the result, and returns the previous value.
The arithmetic wraps at the width of `T`. `min`, `max`, `umin`, and `umax`
use the signed or unsigned interpretation named by the operation. `xchg`
returns the previous value and stores the replacement. A pointer `xchg`
preserves the provenance of the stored pointer and returns the previous
pointer with its provenance. A failed atomic check traps with T14.

Example:

```
%old, %s1 = atomic_rmw add, i64, %one, %p, acq_rel, align 8, state %s0
```

### 4.4 `cmpxchg`

```
%old, %ok, %s1 = cmpxchg T, %expected, %replacement, %p, <success>, <failure>, align <align>, state %s0
```

Operands: type `T`, expected value, replacement value, pointer, success
ordering, failure ordering, `align` literal, `state`. Results: `(T, i1,
state)`. Effects: `atomic`, `read`, `write`. Traps: T4, T5, T6, T8, T9,
T14.

Verifier checks:

- `T` is an atomic type; otherwise V620;
- the success ordering is allowed for `cmpxchg` success; otherwise V619;
- the failure ordering is allowed for `cmpxchg` failure and is not
  stronger than the success ordering; otherwise V619;
- the alignment is at least the natural alignment and the target atomic
  alignment; otherwise V608 or V620;
- the expected and replacement values have type `T`; otherwise V502;
- the state operand is present and typed `state`; otherwise V600 or V602;
- the pointer may have no live origin; otherwise V613;
- the access may be out of bounds; otherwise V611;
- the access may lack `read`, `write`, or `atomic` authority; otherwise
  V612;
- the function declares `atomic`, `read`, and `write`; otherwise V624;
- the memory profile allows atomics; otherwise V625.

Runtime semantics: the instruction reads the current value and compares
it with the expected value using the storage representation of `T`. If
the values are equal, the replacement is stored atomically and the
success flag is 1. If the values are not equal, no store occurs and the
success flag is 0. The instruction returns the old value and the success
flag. Success is one read-modify-write operation; failure is a read only.
The instruction's effect is `atomic`, `read`, and `write` even on failure.
The instruction does not provide ABA protection. A failed atomic check
traps with T14. A comparison failure is not a trap.

Valid success and failure pairs are:

| Success | Valid failure |
| --- | --- |
| `relaxed` | `relaxed` |
| `acquire` | `relaxed`, `acquire` |
| `release` | `relaxed` |
| `acq_rel` | `relaxed`, `acquire` |
| `seq_cst` | `relaxed`, `acquire`, `seq_cst` |

Example:

```
%old, %ok, %s1 = cmpxchg i32, %expected, %desired, %p, seq_cst, acquire, align 4, state %s0
```

### 4.5 `fence`

```
%s1 = fence <ordering>, state %s0
```

Operands: ordering, `state`. Results: `state`. Effects: `atomic`, `sync`.
Traps: none.

Verifier checks:

- the ordering is `acquire`, `release`, `acq_rel`, or `seq_cst`; otherwise
  V619;
- the state operand is present and typed `state`; otherwise V600 or V602;
- the function declares `atomic` and `sync`; otherwise V624;
- the memory profile allows atomics and synchronization; otherwise V625.

Runtime semantics: the fence orders memory operations according to the
declared ordering and the memory profile. An `acquire` fence pairs with a
release operation; a `release` fence pairs with an acquire operation; an
`acq_rel` fence has both roles; a `seq_cst` fence participates in the
single total order of the sequentially consistent profile. A fence has no
memory operand. A fence is an observable atomic event and is not removed
even when no result is used.

Example:

```
%s1 = fence seq_cst, state %s0
```

### 4.6 Atomic ordering table

| Instruction | Allowed orderings |
| --- | --- |
| `atomic_load` | `relaxed`, `acquire`, `seq_cst` |
| `atomic_store` | `relaxed`, `release`, `seq_cst` |
| `atomic_rmw` | `relaxed`, `acquire`, `release`, `acq_rel`, `seq_cst` |
| `cmpxchg` success | `relaxed`, `acquire`, `release`, `acq_rel`, `seq_cst` |
| `cmpxchg` failure | `relaxed`, `acquire`, `seq_cst` |
| `fence` | `acquire`, `release`, `acq_rel`, `seq_cst` |

The memory profile may strengthen an ordering. The `sequentially_consistent`
profile makes every atomic operation and fence sequentially consistent.
The `single_thread` profile rejects every atomic instruction. The
`release_acquire` profile permits the table's orderings. The `device`
profile permits the table's orderings subject to the device contract.

## 5. Trace

### 5.1 `trace`

```
%s1 = trace <event-id>, state %s0
```

Operands: unsigned 32-bit event identifier, `state`. Results: `state`.
Effects: `trace`. Traps: none.

Verifier checks:

- the event identifier is an unsigned 32-bit integer literal; otherwise
  V626;
- the state operand is present and typed `state`; otherwise V600 or V602;
- the function declares `trace`; otherwise V624;
- the target and memory profile support external trace; otherwise V626 or
  V706.

Runtime semantics: the instruction appends the event identifier to the
external trace. The trace event is ordered by the state token relative to
the other effects on the path. The event is observable and is not removed
by dead-code elimination. The event has no memory operand and no memory
mutation. A target that cannot emit a trace rejects the module with V626
or V706 rather than dropping the event. The external trace is part of the
state and is preserved by translation validation.

Example:

```
%s1 = trace 17, state %s0
```

Negative example:

```
%s1 = trace 4294967296, state %s0
```

The identifier does not fit an unsigned 32-bit integer. The verifier
reports V626.

## 6. Disjointness and state transfer

### 6.1 `cert_disjoint`

```
%c = cert_disjoint %a, %len_a, %b, %len_b
```

Operands: pointer `a`, `i64` length `a`, pointer `b`, `i64` length `b`.
Results: `cert`. Effects: none. Traps: none.

Verifier checks:

- both pointers have declared address spaces; otherwise V607;
- both lengths have type `i64`; otherwise V502;
- both lengths are non-negative; otherwise V622;
- both pointers may have no live origin; otherwise V613;
- either range may be out of bounds; otherwise V611;
- the two ranges may overlap; otherwise V622;
- the certificate records both origins, generations, address spaces,
  offsets, and lengths; otherwise V622.
- the result is consumed by a `state_split` in the same block, with no
  state-consuming or state-producing instruction between them; otherwise
  V606.

Runtime semantics: the instruction has no runtime effect. It produces a
proof token. The certificate is consumed by exactly one `state_split` in
the same block as the `cert_disjoint`; no state-consuming or
state-producing instruction may occur between them, and the certificate
may not be passed through a block parameter or an edge. A certificate
that is not consumed on a continuing path is V603 or V605; a certificate
used twice is V604; a certificate used by another instruction is V606; a
certificate placed in memory or an aggregate is V629.

Example:

```
%c = cert_disjoint %a, 16, %b, 16
```

The two 16-byte ranges are disjoint. The verifier accepts the
certificate. If the ranges overlap, the verifier reports V622.

### 6.2 `state_split`

```
%sa, %sb = state_split %s, %c
```

Operands: `state`, `cert`. Results: `(state, state)`. Effects: `sync`.
Traps: none.

Verifier checks:

- the state operand is present and typed `state`; otherwise V600 or V602;
- the certificate is the unique current certificate and was produced by
  `cert_disjoint`; otherwise V606 or V622;
- both results are used exactly once on every continuing path; otherwise
  V603, V604, or V605;
- every concurrent write, atomic, volatile, and MMIO access under the two
  results is confined to the certified ranges or is otherwise proven
  disjoint, and every `free` or invalidation under a result covers only an
  origin whose full range lies within that result's certified range;
  otherwise V622 or V612;
- the function declares `sync`; otherwise V624;
- the memory profile allows synchronization; otherwise V625.

Runtime semantics: the input state is split into two states. The two
states partition the input authority grant set. For each `write`,
`atomic`, `volatile`, and `mmio` grant, the first result receives the part
that intersects the first certified range and the second result receives
the remainder; the two parts are disjoint and their union is the original
grant. `read` grants may be duplicated to both results. The certificate
proves the disjointness of the two designated ranges and has no runtime
representation. The two states are treated as concurrent by the
reference interpreter and by the verifier. The split has no runtime trap.
A program that uses the two results sequentially is still verified
conservatively as concurrent.

Example:

```
%sa, %sb = state_split %s, %c
```

### 6.3 `state_split_sync`

```
%sa, %sb = state_split_sync %s, @protocol
```

Operands: `state`, sync symbol. Results: `(state, state)`. Effects:
`sync`. Traps: T15.

Verifier checks:

- the state operand is present and typed `state`; otherwise V600 or V602;
- the sync symbol is declared; otherwise V203 or V623;
- the declaration has a legal kind, ordering, and scope; otherwise V216 or
  V623;
- the declaration's scope does not exceed the module's `thread_scope`;
  otherwise V623;
- both results are used exactly once on every continuing path; otherwise
  V603, V604, or V605;
- the function declares `sync`; otherwise V624;
- the memory profile allows synchronization and the declared ordering;
  otherwise V625.

Runtime semantics: the instruction performs the declared
synchronization and splits the state into two states. The two states
inherit the input authority grant set. The protocol is the justification
for concurrent access to overlapping ranges. The verifier does not prove
the protocol implementation. The declaration is an external assumption
and is recorded in the module contract and the translation-validation
record. The reference interpreter models a minimal synchronization
protocol for each declaration kind, such as matching acquire and release
pairs for a mutex-like declaration. A violation of that modeled protocol
traps with T15; a run that depends on a protocol the interpreter does not
model is `Inconclusive(unsupported_model)`. A target that cannot
implement the protocol's checks rejects the module with V706 or V623.

Example:

```
%sa, %sb = state_split_sync %s, @mutex
```

### 6.4 `state_merge`

```
%sm = state_merge %sa, %sb
```

Operands: `state` `a`, `state` `b`. Results: `state`. Effects: `sync`.
Traps: T15.

Verifier checks:

- both state operands are present and typed `state`; otherwise V600 or
  V602;
- the two operands are the two results of a matching `state_split` or
  `state_split_sync`, or are linearly derived from those results and are not
  used elsewhere;
  otherwise V606;
- the operands are not the same state value; otherwise V604;
- the operands have compatible liveness; otherwise V606;
- the operands must not contain overlapping grants that are not the same
  grant; otherwise V606;
- the result is used exactly once on every continuing path; otherwise
  V603, V604, or V605;
- the function declares `sync`; otherwise V624;
- the memory profile allows synchronization; otherwise V625.

A linearly derived operand is one carried from a split result through a
chain of block parameters and branch or switch edge arguments with no
state-consuming instruction in between.

Runtime semantics: the two states are merged. The result authority grant
set is the union of the two input grant sets. For a matching certificate
split the non-`read` grants are disjoint; for a matching sync split the
inputs carry identical grants, which merge idempotently. Overlapping
grants that are not the same grant are rejected with V606 and trap with
T15 if reached at run time. An origin present in only one input is not
carried into the result; the merge is valid only when that origin is not
live. The result initialized bytes are the union
of the two input initialized sets. The result provenance fragments are
the union of the two input fragments for disjoint pointer cells; a
conflicting pair is rejected. The result trace prefix set is the union of
the two input trace prefix sets. The merge cannot mint authority. A
protocol or merge violation traps with T15.

Example:

```
%sm = state_merge %sa, %sb
```

### 6.5 Garbage collection

#### `gc_alloc`

```
%g, %s1 = gc_alloc gc<AS>, <size>, align <align>, state %s0
```

Operands: result type `gc<AS>`, `i64` size, `align` literal, `state`.
Results: `(gc<AS>, state)`. Effects: `alloc`, `gc`. Traps: T2, T4, T6,
T18.

The instruction creates a GC-managed origin with the kind `gc`, the
initial authority `read`, `write`, `atomic`, and `volatile`, an empty
initialized set, and no owner capability. The returned reference is a
shared GC reference. The origin is reclaimed by the collector when it is
unreachable. The `coda.v1.gc` feature is required.

#### `gc_root` and `gc_unroot`

```
%s1 = gc_root %slot, state %s0
%s1 = gc_unroot %slot, state %s0
```

Operands: pointer `%slot` to a stack slot, `state`. Results: `state`.
Effects: `gc`. Traps: T8, T6.

The instruction marks or unmarks a stack slot as a GC root. The slot must
be a live stack origin of the current thread. A root is scanned by the
collector. The `coda.v1.gc` feature is required.

#### `gc_barrier`

```
%s1 = gc_barrier %object, %new, state %s0
```

Operands: GC reference `%object`, GC reference `%new`, `state`. Results:
`state`. Effects: `gc`. Traps: T30.

The instruction records that `%new` is reachable from `%object`. It is
required after every store of a GC reference into a GC origin in the same
block with no intervening safepoint. A barrier on a non-GC origin traps
with T30. The `coda.v1.gc` feature is required.

#### `gc_safepoint` and `gc_collect`

```
%s1 = gc_safepoint, state %s0
%s1 = gc_collect, state %s0
```

Operands: `state`. Results: `state`. Effects: `gc`. Traps: none.

`gc_safepoint` is a cooperative safepoint at which the collector may run.
`gc_collect` requests a collection at the next safepoint. The collector
marks from the roots and reclaims unreachable GC origins; it does not
reclaim a stack, heap, arena, global, or external origin. A thread that is
blocked is treated as at a safepoint by the reference interpreter. The
`coda.v1.gc` feature is required.

### 6.6 State regions

#### `region_create`

```
%r, %s1 = region_create @r, %ptr, %len, state %s0
```

Operands: region symbol `@r`, pointer `%ptr`, `i64` length `%len`, `state`.
Results: `(region<@r>, state)`. Effects: `region`. Traps: T4, T8.

The instruction partitions the global state. The region token receives the
grants that intersect the range `[%ptr, %ptr + %len)`; the global state
retains the rest. The range must be within a live origin. The region
symbol must be declared. The `coda.v1.state_regions` feature is required.

#### `region_split`

```
%ra, %rb = region_split %r, %cert
```

Operands: region token `%r`, certificate `%cert`. Results:
`(region<@r>, region<@r>)`. Effects: `region`, `sync`. Traps: none.

The instruction partitions a region token by the certified ranges with the
same rules as `state_split`. The certificate must be produced by
`cert_disjoint` in the same block. The `coda.v1.state_regions` feature is
required.

#### `region_merge`

```
%rm = region_merge %ra, %rb
```

Operands: region tokens `%ra` and `%rb` of the same region. Results:
`region<@r>`. Effects: `region`, `sync`. Traps: T15.

The instruction merges two region tokens from a matching split or
synchronization split with the same rules as `state_merge`. Overlapping
non-identical grants are V606 and trap with T15. The
`coda.v1.state_regions` feature is required.

#### `region_join`

```
%s1 = region_join %r, state %s0
```

Operands: region token `%r`, `state`. Results: `state`. Effects: `region`.
Traps: T15.

The instruction returns the region's grants to the global state. The
region token is consumed. The `coda.v1.state_regions` feature is required.

### 6.7 Thread-local storage

#### `tls_get`

```
%p, %s1 = tls_get @name, state %s0
```

Operands: thread-local symbol `@name`, `state`. Results: `(ptr<6>, state)`.
Effects: `read`. Traps: T8, T6.

The instruction returns a pointer to the current thread's instance of the
declared thread-local object. The instance must be live in the current
thread. The target must declare address space 6 and the `coda.v1.tls`
feature is required.

#### `tls_set`

```
%s1 = tls_set @name, %value, state %s0
```

Operands: thread-local symbol `@name`, value of the declared type, `state`.
Results: `state`. Effects: `write`. Traps: T8, T6, T13.

The instruction stores `%value` into the current thread's instance of the
declared thread-local object. The value must be encodable in the declared
type. The `coda.v1.tls` feature is required.
