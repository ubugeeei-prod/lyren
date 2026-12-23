# Memory instruction reference

Status: normative for Wire v1. This file is the complete reference for
the memory and effect instructions of Coda Wire v1. It uses the names,
types, effects, trap codes, and verifier error codes fixed by
`../MASTER-LEDGER.md`. The memory facts and check order are defined in
`memory-model.md`. The state token and linearity rules are defined in
`state-tokens-and-linearity.md`. The effect, atomic, volatile, MMIO,
trace, sync, memory-profile, and resource rules are defined in
`effects-and-concurrency.md`. The canonical text grammar and binary
encoding are in `../02-ir-v1/wire-format.md`.

## 1. Conventions

### 1.1 Form

Every instruction has the form:

```
%r1, %r2 = mnemonic <type-or-attribute-operands> <value-operands>
```

A dash in a result column means no result. A result list in parentheses
is a multi-result instruction. The results are ordered. The state result,
when present, is the last result. The state operand, when present, is the
last value operand. The optional `volatile` and `mmio` attributes are
written after the state operand. The canonical spelling of these
attributes and of the operand order is fixed by the wire format.

The instructions in this file are:

`alloc`, `free`, `load`, `store`, `copy`, `fill`, `atomic_load`,
`atomic_store`, `atomic_rmw`, `cmpxchg`, `fence`, `trace`, `cert_disjoint`,
`state_split`, `state_split_sync`, `state_merge`, `alloc_try`, `gc_alloc`,
`gc_root`, `gc_unroot`, `gc_barrier`, `gc_collect`, `gc_safepoint`,
`region_create`, `region_split`, `region_merge`, `region_join`, `tls_get`,
and `tls_set`.

### 1.2 Common operands

- A `state` operand is a linear SSA value of type `state`. An instruction
  with a state effect consumes exactly one state operand and produces
  exactly one state result, except `state_split`, `state_split_sync`, and
  `state_merge` as described in their entries.
- A pointer operand is a value of type `ptr<AS>`. The address space `AS`
  must be declared by the target descriptor.
- A GC reference operand is a value of type `gc<AS>`. The address space
  `AS` must be declared. A GC reference is accepted where a pointer is
  expected by `load`, `store`, `copy`, and `fill`.
- A region operand is a linear value of type `region<@r>` for a declared
  region `@r`. It is accepted as the state operand of a memory or effect
  instruction when the accessed origin belongs to the region.
- A thread-local symbol is a module-level `@name` declared by a
  `thread_local` declaration. It is not an SSA value.
- A type operand is written before the value operands. It must be a
  memory-storable type for `load` and `store`. Memory-storable types are
  `i1`, `bool`, `i8`, `i16`, `i32`, `i64`, `i128`, `f16`, `f32`, `f64`,
  `ptr<AS>`, `fn<...>`, and any `struct`, `enum`, or `array` whose fields
  or elements are memory-storable. `unit`, `never`, `state`, `cert`, the
  linear handle types, and `multi` are not memory-storable. An empty struct
  is memory-storable with
  size 0 and alignment 1.
- An `align` literal is a positive power-of-two integer. It is at least
  the natural alignment of the accessed type for typed accesses and at
  least 1 for byte operations. It does not exceed the target's maximum
  alignment.
- A `kind` literal is `heap`, `arena`, or `stack`.
- An `ordering` literal is `relaxed`, `acquire`, `release`, `acq_rel`, or
  `seq_cst`.
- An `overlap` literal is `true` or `false`.
- An atomic `operation` literal is `add`, `sub`, `and`, `or`, `xor`,
  `xchg`, `min`, `max`, `umin`, or `umax`.
- A `trace` event identifier is an unsigned 32-bit integer literal.
- A sync symbol is a module-level `@name` declared by a `sync`
  declaration. It is not an SSA value.
- The `volatile` and `mmio` attributes are optional flags on `load` and
  `store`. They are not value operands.

### 1.3 Common rules

- Every instruction with a state effect consumes its state operand and
  produces its state result. The state operand is not available after the
  instruction. The state result must be used exactly once on every
  continuing path.
- A trap occurs before any mutation caused by the trapping instruction.
  The earlier observable events are preserved. The runtime reports the
  first failing check in the order given by the instruction entry and by
  `memory-model.md`.
- The verifier rejects the module when it can prove that a check fails.
  A check that is not provably failing is preserved at run time unless a
  later pass proves it cannot fail. The verifier does not reject a
  defined runtime trap merely because it can be reached.
- The function's declared effect set must be a superset of every
  instruction's state effects and control effects and every call effect
  in its body. An uncovered effect, including a missing required effect token, is V624.
- An instruction with a non-empty Traps field contributes the `trap`
  control effect to its containing function's effect set, in addition to
  its state effects. The "function declares" lists in the entries name
  the state effects; the `trap` token is required in addition whenever
  the entry's Traps field is non-empty. A `call` or `tailcall` contributes
  the callee's control effects; a `call_indirect` or `tailcall_indirect`
  also contributes `trap` for its own T13 and T8 checks.
- The module's memory profile must allow every effect used by the module.
  A missing required effect token is V624; a non-volatile, non-MMIO effect token that the memory or target profile does not allow is V625; a volatile or MMIO attribute that the profile, address space, or type does not allow is V618. The profile and the effect rules
  are in `effects-and-concurrency.md`.
- A `state`, `cert`, or linear handle value never appears in memory, in an
  a global, or in a constant expression. A violation is V310 or V629.
- The verifier checks the state type, the linear use, the operand count,
  and the operand types for every instruction. The common codes are V600,
  V601, V602, V603, V604, V605, V501, and V502. The instruction entries
  list the additional codes.

## 2. Allocation and lifetime

### 2.1 `alloc`

```
%p, %s1 = alloc ptr<AS>, <size>, align <align>, kind <kind>, state %s0
```

Operands: result pointer type `ptr<AS>`, `i64` size, `align` literal,
`kind` literal, `state`. Results: `(ptr<AS>, state)`. Effects: `alloc`.
Traps: T2, T4, T6, T18.

Verifier checks:

- the result pointer type is `ptr<AS>` and `AS` is declared; otherwise
  V503, V306, or V607;
- the size is an `i64` constant or value greater than 0; otherwise V616;
- the alignment is a power of two and does not exceed the target maximum;
  otherwise V308;
- the kind is one of `heap`, `arena`, `stack`; otherwise V504;
- the target supports the kind in the address space; otherwise V607 or
  V706;
- the state operand is present and typed `state`; otherwise V600 or V602;
- the function declares `alloc`; otherwise V624;
- the module's memory profile allows allocation in the address space;
  otherwise V625 when the profile does not allow the `alloc` effect, or V607
  when the address space does not support the allocation kind (the stage 7
  V625 check precedes the stage 8 V607 check);
- a resource contract that bounds allocation calls or bytes is checked by
  the resource checker; an unmet static bound is V815.

Runtime semantics:

1. The instruction checks the size for overflow and for a positive
   value. A failure traps with T2. The requested range must fit the
   address space; a failure traps with T4.
2. The instruction checks the kind and address space permission. A
   failure traps with T6. A resource budget exhaustion traps with T18.
3. The instruction creates a fresh origin with a fresh generation. The
   origin has the address space, size, alignment, kind, and initial
   authority. The initial authority is `read`, `write`, `atomic`, and
   `volatile` for `heap`, `arena`, and `stack`, with an initial grant over
   the full range `[0, size)` for each atom. The initialized byte set is
   empty. The provenance map is empty. The returned pointer is the owner
   with offset 0, extent equal to the size, and the initial authority.
4. The allocation counts against any resource contract. An attempted
   allocation counts even when it fails. The `max_alloc_calls` and
   `max_alloc_bytes` fields are defined in `effects-and-concurrency.md`.
5. The state result records the new origin and the updated arena context
   when the kind is `arena`.

The allocation does not initialize any byte. A load from the allocation
before a store traps with T7. A `free` of the owner releases the origin.
A `stack` allocation is released by the return of the allocating function.
An `arena` allocation is released by `free` or by an arena reset.

Core `alloc` is terminal on failure: a size or offset overflow traps with
T2 and resource exhaustion traps with T18, and the instruction never
returns a failure value. A frontend that must recover an allocation failure
uses `alloc_try` (section 2.3) or lowers the allocation to an imported
external allocator whose contract returns a pointer and a status. The
`fail oom` path of a source program is a frontend result value or a `fail`
control effect, not a Coda trap. The `coda.v1.fail` feature provides
`alloc_try` and the `fail`/`try` control.

An `arena` allocation consumes capacity from the arena context recorded in
the state. Coda has no core instruction to create, select, or reset an
arena context. The external runtime establishes the context under an
`external` contract, and an arena reset is an external runtime call with
the `external` effect and an explicit cleanup path. The contract declares
which arena context is reset and that the runtime invalidates its origins.

A `stack` allocation lives until the allocating function returns. A
frontend that needs a lexical lifetime shorter than the function must
outline the scope as its own function or lower the allocation to `heap` or
`arena` with an explicit `free` at the scope end. Coda has no instruction
that ends a stack origin at a lexical scope boundary.

Core `alloc` requires a positive size. A frontend that must allocate a
zero-sized value lowers it to a static origin or to a dummy non-zero
allocation.

Example:

```
%p, %s1 = alloc ptr<2>, 64, align 16, kind heap, state %s0
```

A 64-byte heap allocation with 16-byte alignment. The returned pointer is
the owner and has `read`, `write`, `atomic`, and `volatile` authority.

Negative example:

```
%p, %s1 = alloc ptr<2>, 0, align 4, kind heap, state %s0
```

The size is zero. The verifier reports V616.

### 2.2 `free`

```
%s1 = free %p, state %s0
```

Operands: pointer, `state`. Results: `state`. Effects: `free`. Traps: T8,
T10, T11, T6.

Verifier checks:

- the pointer type is `ptr<AS>` with a declared address space; otherwise
  V502 or V607;
- the state operand is present and typed `state`; otherwise V600 or V602;
- the pointer may have a live origin; otherwise V613;
- the origin may already be freed; otherwise V614;
- the pointer may not be the owner of a freeable origin; otherwise V615;
- the origin may lack a `write` grant covering the full extent; otherwise
  V612;
- the function declares `free`; otherwise V624;
- the memory profile allows `free`; otherwise V625.

Runtime semantics:

1. The pointer is checked for null (T11), a live origin (T8), and a
   matching generation (T8).
2. The origin is checked for the `freed` status (T10).
3. The origin kind is checked. `heap` and `arena` are freeable. `stack`,
   `global`, `constant`, `function`, `thread_local`, and `external` are
   not freeable with this instruction (T11). A `thread_local` origin is
   released by thread exit. An `external` origin is released by its
   contract.
4. The pointer is checked for the owner capability: offset 0, full extent,
   and the owner recorded by `alloc` (T11).
5. The origin is checked for a `write` grant covering the full extent
   (T6).
6. The origin becomes `freed`. Its authority is revoked. Its initialized
   bytes and provenance are discarded. The state result records the
   freed origin.

A second free of the same origin is T10. A free of an interior pointer, a
different origin, a stack origin, a global, a function, a constant, or an
external origin is T11. A free of null is T11.
`free` has no separate permission atom. The grant set uses only `read`,
`write`, `atomic`, `volatile`, `mmio`, and `execute`; the owner capability
is recorded by the allocation, not as a grant.

Example:

```
%s1 = free %p, state %s0
```

Negative example:

```
%q = ptr_add %p, 1
%s1 = free %q, state %s0
```

`%q` is an interior pointer and not the owner. The verifier reports V615
and the runtime reports T11.

### 2.3 `alloc_try`

```
%p, %ok, %s1 = alloc_try ptr<AS>, <size>, align <align>, kind <kind>, state %s0
```

Operands: result pointer type `ptr<AS>`, `i64` size, `align` literal,
`kind` literal, `state`. Results: `(ptr<AS>, i1, state)`. Effects: `alloc`.
Traps: T2, T4, T6.

`alloc_try` is the recoverable allocation instruction. It has the same
operands and the same checks as `alloc` except that resource exhaustion
does not trap. On success it returns a fresh owner pointer, `1`, and the
new state. On resource exhaustion it returns a null pointer, `0`, and the
state; no origin is created. A size or address-space error still traps with
T2 or T4, and a missing permission still traps with T6. An attempted
allocation counts against `max_alloc_calls` and `max_alloc_bytes` even when
it fails. `alloc_try` requires `coda.v1.fail`. A frontend that raises
`fail oom` checks `%ok` and executes `fail` on failure.

## 3. Typed access

### 3.1 `load`

```
%v, %s1 = load T, %p, align <align>, state %s0
%v, %s1 = load T, %p, align <align>, state %s0, volatile
%v, %s1 = load T, %p, align <align>, state %s0, mmio
%v, %s1 = load T, %p, align <align>, state %s0, volatile, mmio
```

Operands: type `T`, pointer, `align` literal, `state`, optional `volatile`
and `mmio` attributes. Results: `(T, state)`. Effects: `read`, plus
`volatile` if the attribute is set, plus `mmio` if the attribute is set.
Traps: T4, T5, T6, T7, T8, T9, T12, T13, T16.

Verifier checks:

- `T` is memory-storable; otherwise V609;
- the pointer type is `ptr<AS>` with a declared address space; otherwise
  V502 or V607;
- the alignment is a power of two and at least the natural alignment of
  `T`; otherwise V608;
- the state operand is present and typed `state`; otherwise V600 or V602;
- the pointer may have no live origin; otherwise V613;
- the access may be out of bounds; otherwise V611;
- the access may lack `read` authority; otherwise V612;
- the access may read an uninitialized value byte; otherwise V610;
- the volatile attribute is used only when the profile and target allow
  it; otherwise V618;
- the mmio attribute is used only in address space 7 with a device contract and `allow_mmio`; otherwise V618, or V607 when the address space itself is not allowed (the stage 8 V607 check precedes V618);
- the function declares `read` and, when present, `volatile` and `mmio`;
  otherwise V624;
- the memory profile allows the effect; otherwise V625.

Runtime semantics and check order:

1. The pointer is not null (T9) and has a live origin with a matching
   generation (T8). The address space is declared and legal for the
   access (T6).
2. The range `[offset, offset + width)` is checked by subtraction:
   `offset <= size` and then `width <= size - offset`. A failure traps
   with T4. A one-past pointer is legal only for a zero-width access.
3. The effective address is a multiple of the declared alignment (T5).
4. The pointer and origin hold `read` authority (T6). A volatile access
   also requires `volatile` authority; an MMIO access also requires
   `mmio` authority and address space 7.
5. Every value byte is initialized (T7). Padding bytes are not required.
6. The bytes decode to a valid value. An invalid enum tag traps with T12;
   another invalid representation traps with T13; an invalid pointer
   provenance traps with T8. A device access fault traps with T16.

A zero-width load of a zero-sized type performs no memory access and
requires a live origin. It returns the unique value of the type and does
not check initialization. A zero-width load at a one-past pointer is
legal when the pointer has a live origin.

Example:

```
%v, %s1 = load i32, %p, align 4, state %s0
```

Negative example:

```
%v, %s1 = load i32, %p, align 1, state %s0
```

The alignment is below the natural alignment of `i32`. The verifier
reports V608.

### 3.2 `store`

```
%s1 = store T, %v, %p, align <align>, state %s0
%s1 = store T, %v, %p, align <align>, state %s0, volatile
%s1 = store T, %v, %p, align <align>, state %s0, mmio
%s1 = store T, %v, %p, align <align>, state %s0, volatile, mmio
```

Operands: type `T`, value, pointer, `align` literal, `state`, optional
`volatile` and `mmio` attributes. Results: `state`. Effects: `write`, plus
`volatile` if set, plus `mmio` if set. Traps: T4, T5, T6, T8, T9, T13,
T16.

Verifier checks:

- `T` is memory-storable; otherwise V609;
- the value has type `T`; otherwise V502;
- the pointer type is `ptr<AS>` with a declared address space; otherwise
  V502 or V607;
- the alignment is a power of two and at least the natural alignment of
  `T`; otherwise V608;
- the state operand is present and typed `state`; otherwise V600 or V602;
- the pointer may have no live origin; otherwise V613;
- the access may be out of bounds; otherwise V611;
- the access may lack `write` authority; otherwise V612;
- the value may be unencodable; otherwise V505 or V609;
- the volatile or mmio attribute is allowed; otherwise V618;
- the function declares `write` and, when present, `volatile` and `mmio`;
  otherwise V624;
- the memory profile allows the effect; otherwise V625.

Runtime semantics and check order:

1. The pointer is not null (T9) and has a live origin with a matching
   generation (T8). The address space is declared and legal (T6).
2. The range is checked by subtraction (T4).
3. The effective address is aligned to the declared alignment (T5).
4. The pointer and origin hold `write` authority (T6). A volatile access
   also requires `volatile` authority; an MMIO access also requires
   `mmio` authority and address space 7.
5. The value is encodable in `T` (T13). A pointer value must have a
   complete provenance descriptor. A value with an invalid enum tag is
   unencodable (T13). An unencodable value traps before any mutation.
6. The store writes exactly its footprint, marks every written byte
   initialized, and records the provenance of every pointer cell it
   writes. Padding bytes of an aggregate are written with unspecified
   values and are marked initialized. A typed store of a non-pointer
   value clears the provenance of its footprint.

A zero-width store of a zero-sized type performs no memory access and
requires a live origin. It does not initialize any byte.

Example:

```
%s1 = store i32, %v, %p, align 4, state %s0
```

Negative example:

```
%bad = const i1 2
%s1 = store i1, %bad, %p, align 1, state %s0
```

The constant 2 is not a valid `i1` value. The verifier reports V505 and
the runtime reports T13 before the store.

### 3.3 `copy`

```
%s1 = copy %dst, %src, <length>, align <align>, overlap <overlap>, state %s0
```

Operands: destination pointer, source pointer, `i64` length, `align`
literal, `overlap` literal, `state`. Results: `state`. Effects: `read`,
`write`. Traps: T4, T5, T6, T7, T8, T9, T21.

Verifier checks:

- both pointers have declared address spaces; otherwise V607;
- the length has type `i64`; otherwise V502;
- the alignment is a power of two and at least 1; otherwise V608;
- the overlap literal is `true` or `false`; otherwise V504;
- the state operand is present and typed `state`; otherwise V600 or V602;
- either pointer may have no live origin; otherwise V613;
- either range may be out of bounds; otherwise V611;
- the source may lack `read` authority or the destination may lack
  `write` authority; otherwise V612;
- the source may contain an uninitialized byte; otherwise V610;
- the function declares `read` and `write`; otherwise V624;
- the memory profile allows the effects; otherwise V625.

Runtime semantics and check order:

1. Both pointers are not null (T9) and have live origins with matching
   generations (T8). Both address spaces are declared and legal (T6).
2. Both ranges are checked by subtraction (T4).
3. Both pointers satisfy the declared alignment (T5).
4. The source holds `read` authority and the destination holds `write`
   authority (T6).
5. Every copied source byte is initialized (T7).
6. If the overlap literal is false and the ranges overlap, trap with T21
   before any mutation. If the overlap literal is true, the source bytes
   are snapshotted before the destination is written, so overlapping
   ranges behave as a move with a temporary snapshot.
7. The destination bytes become initialized. The source provenance
   fragments are copied. A copy that covers a complete pointer cell
   preserves its descriptor. A copy that splits, misaligns, or partially
   overwrites a pointer cell leaves the destination cell fragmented; a
   later pointer load traps with T8. A copy of a non-pointer range clears
   the destination provenance.

A zero-length copy performs no byte access. It still requires both
pointers to have live origins and to be in bounds. It does not require
initialization. It does not trigger T21.
A byte `copy` of an aggregate requires every copied source byte to be
initialized, including padding. A frontend that needs to copy an aggregate
whose padding may be uninitialized must initialize the padding, copy field
by field, or use a checked representation operation that establishes the
padding.

Example:

```
%s1 = copy %dst, %src, 32, align 8, overlap false, state %s0
```

Negative example:

```
%s1 = copy %dst, %src, 32, align 8, overlap false, state %s0
```

If the two 32-byte ranges overlap, the runtime traps with T21 before any
mutation. The verifier may accept the instruction because the overlap is a
defined runtime condition.

### 3.4 `fill`

```
%s1 = fill %dst, <byte>, <length>, align <align>, state %s0
```

Operands: destination pointer, `i8` byte, `i64` length, `align` literal,
`state`. Results: `state`. Effects: `write`. Traps: T4, T5, T6, T8, T9.

Verifier checks:

- the byte has type `i8`; otherwise V502;
- the length has type `i64`; otherwise V502;
- the alignment is a power of two and at least 1; otherwise V608;
- the state operand is present and typed `state`; otherwise V600 or V602;
- the pointer may have no live origin; otherwise V613;
- the range may be out of bounds; otherwise V611;
- the destination may lack `write` authority; otherwise V612;
- the function declares `write`; otherwise V624;
- the memory profile allows the effect; otherwise V625.

Runtime semantics and check order:

1. The pointer is not null (T9) and has a live origin with a matching
   generation (T8). The address space is declared and legal (T6).
2. The range is checked by subtraction (T4).
3. The pointer satisfies the declared alignment (T5).
4. The destination holds `write` authority (T6).
5. The destination bytes become initialized, their value becomes the fill
   byte, and their provenance is cleared. A pointer cell that is filled
   is fragmented; a later pointer load traps with T8.

A zero-length fill performs no byte access and still requires a live
origin and an in-bounds pointer.

Example:

```
%s1 = fill %dst, 0, 16, align 1, state %s0
```

Negative example:

```
%s1 = fill %dst, 0, 16, align 1, state %s0
```

If `%dst` has only 8 live bytes, the runtime traps with T4. The verifier
reports V611 when it can prove the range.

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

## 7. Complete examples

### 7.1 Copy, fill, and load

```
fn @buffer(%s0: state) -> (i32, state) cc coda effects { alloc, write, read, free, trap } {
  ^entry(%s0: state):
    %p, %s1 = alloc ptr<2>, 16, align 4, kind heap, state %s0
    %s2 = fill %p, 0, 16, align 1, state %s1
    %q = ptr_add %p, 4
    %v, %s3 = load i32, %q, align 4, state %s2
    %s4 = free %p, state %s3
    return %v, %s4
}
```

The fill initializes 16 bytes. The load reads four initialized bytes. The
free releases the owner.

### 7.2 Atomic read-modify-write

```
fn @counter(%s0: state) -> (i64, state) cc coda effects { atomic, read, write, free, trap } {
  ^entry(%s0: state):
    %p, %s1 = alloc ptr<2>, 8, align 8, kind heap, state %s0
    %zero = const i64 0
    %one = const i64 1
    %s2 = atomic_store i64, %zero, %p, release, align 8, state %s1
    %old, %s3 = atomic_rmw add, i64, %one, %p, acq_rel, align 8, state %s2
    %s4 = free %p, state %s3
    return %old, %s4
}
```

The atomic store and atomic read-modify-write are observable events. The
old value is returned.

### 7.3 Compare-and-swap loop

```
^retry(%s: state):
  %old, %ok, %s1 = cmpxchg i32, %expected, %desired, %p, acq_rel, acquire, align 4, state %s
  br %ok, ^done(%old, %s1), ^retry(%s1)
```

The success ordering is `acq_rel` and the failure ordering is `acquire`.
The failure path is a read only. The loop is a defined retry; it gives no
hard latency bound.

### 7.4 Volatile and MMIO access

```
%s1 = load i32, %reg, align 4, state %s0, volatile
%s2 = store i32, %v, %reg, align 4, state %s1, volatile, mmio
```

The volatile load is not eliminated or reordered. The MMIO store requires
address space 7, the `mmio` authority, the device contract, and the
profile's `allow_mmio`. A device register is not lowered to a RAM atomic.

### 7.5 Sync split and merge

```
sync @gate {
  kind semaphore
  ordering acq_rel
  scope process
}

fn @parallel(%s0: state, %cell: ptr<2>) -> (i32, state) cc coda effects { read, write, sync, trap } {
  ^entry(%s0: state, %cell: ptr<2>):
    %sa, %sb = state_split_sync %s0, @gate
    %x, %s1 = load i32, %cell, align 4, state %sa
    %s2 = store i32, %x, %cell, align 4, state %sb
    %sm = state_merge %s1, %s2
    return %x, %sm
}
```

The declared gate is an external assumption. The verifier checks the
declaration and the profile; it does not prove the gate implementation.

### 7.6 Negative certificate and merge

```
%c = cert_disjoint %a, 16, %b, 16
%sa, %sb = state_split %s, %c
%sm = state_merge %sa, %sa
```

The merge uses `%sa` twice. The verifier reports V604. A merge of two
unrelated states reports V606. A merge of a split whose origin is live in
one state and freed in the other reports V606 and traps with T15 at run
time.

## 8. Verifier code summary

| Instruction | Additional verifier codes |
| --- | --- |
| `alloc` | V503, V504, V600, V602, V607, V608, V616, V624, V625, V706, V815 |
| `free` | V502, V600, V602, V607, V612, V613, V614, V615, V624, V625 |
| `load` | V502, V600, V602, V607, V608, V609, V610, V611, V612, V613, V618, V624, V625 |
| `store` | V502, V505, V600, V602, V607, V608, V609, V611, V612, V613, V618, V624, V625 |
| `copy` | V502, V504, V600, V602, V607, V608, V610, V611, V612, V613, V624, V625 |
| `fill` | V502, V600, V602, V607, V608, V611, V612, V613, V624, V625 |
| `atomic_load` | V502, V600, V602, V607, V608, V612, V613, V619, V620, V624, V625 |
| `atomic_store` | V502, V505, V600, V602, V607, V608, V612, V613, V619, V620, V624, V625 |
| `atomic_rmw` | V502, V600, V602, V607, V608, V612, V613, V619, V620, V621, V624, V625 |
| `cmpxchg` | V502, V600, V602, V607, V608, V612, V613, V619, V620, V624, V625 |
| `fence` | V600, V602, V619, V624, V625 |
| `trace` | V600, V602, V624, V625, V626, V706 |
| `cert_disjoint` | V502, V607, V611, V613, V622 |
| `state_split` | V600, V602, V603, V604, V605, V606, V612, V622, V624, V625 |
| `state_split_sync` | V203, V216, V600, V602, V603, V604, V605, V623, V624, V625 |
| `state_merge` | V600, V602, V603, V604, V605, V606, V624, V625 |
| `alloc_try` | V503, V504, V600, V602, V607, V608, V616, V624, V625, V706, V815 |
| `gc_alloc` | V503, V504, V600, V602, V607, V608, V616, V624, V625, V640, V706, V723, V815 |
| `gc_root`, `gc_unroot` | V502, V600, V602, V607, V613, V624, V625, V640, V706, V723 |
| `gc_barrier` | V502, V600, V602, V607, V613, V624, V625, V640, V706, V723 |
| `gc_collect`, `gc_safepoint` | V600, V602, V624, V625, V640, V706, V723 |
| `region_create` | V502, V600, V602, V607, V611, V613, V624, V625, V641, V706 |
| `region_split` | V600, V602, V603, V604, V605, V606, V612, V622, V624, V625, V641 |
| `region_merge` | V600, V602, V603, V604, V605, V606, V624, V625, V641 |
| `region_join` | V600, V602, V603, V604, V605, V606, V624, V625, V641 |
| `tls_get` | V502, V600, V602, V607, V613, V624, V625, V636, V706, V720 |
| `tls_set` | V502, V505, V600, V602, V607, V613, V624, V625, V636, V706, V720 |

The common codes V501, V502, V503, V504, V505, V600, V601, V602, V603,
V604, V605, V606, V624, V625, V629, and V310 also apply where the
instruction entry states them. The verifier reports the first unproved
condition. A runtime trap is reported with its trap code and is distinct
from a verifier rejection.

## 9. Pass obligations

A pass must preserve every memory effect, trap, and observable event. A
load may be removed only when the same live origin, the same interval,
the same decoding, the same state, and a non-observable access are proven,
with no intervening invalidation, write, call, volatile access, atomic
event, trace event, or synchronization. A store may be removed only when
it has no observable effect and no effect on the state. A copy or fill may
be removed only when its effect on initialization, provenance, and
authority is preserved. A free may be removed only when the ownership and
resource obligations are preserved. An allocation may be removed only when
its origin, resource accounting, and observable traps are preserved. An
atomic instruction, fence, volatile access, MMIO access, trace event, and
external call is observable and must be preserved. A state split or merge
must preserve the certificate or protocol assumption and the authority
grant partition or union. The proof record names the input, the output, the rule, the
side conditions, the simulation relation, and the checker revision. The
evidence is kept outside the emitted program. An optional rejected rewrite
retains the last checked body; a required failed validation blocks
publication.

A GC root, write barrier, safepoint, or collection is observable and must
be preserved. A region create, split, merge, or join must preserve the
authority partition and the region identity. A TLS get or set must preserve
the thread identity and the thread-local lifetime. An `alloc_try` may be
removed only when its origin, its success flag, its resource accounting,
and its traps are preserved.
