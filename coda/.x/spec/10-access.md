# Memory instruction reference

[← 09-memory-03](09-memory-03.md) · [Contents](README.md) · [10-access-02 →](10-access-02.md)

[Extension proposal](contracts.md#extension-proposal) · “Wire v1” here denotes the proposed format · Part 1 of 3

This chapter continues in the following files.

- [10 · 4. Atomic access](10-access-02.md)
- [10 · 7. Complete examples](10-access-03.md)

Status: normative for Wire v1. This file is the complete reference for
the memory and effect instructions of Coda Wire v1. It uses the names,
types, effects, trap codes, and verifier error codes fixed by
`../36-registry.md`. The memory facts and check order are defined in
`memory-model.md`. The state token and linearity rules are defined in
`state-tokens-and-linearity.md`. The effect, atomic, volatile, MMIO,
trace, sync, memory-profile, and resource rules are defined in
`effects-and-concurrency.md`. The canonical text grammar and binary
encoding are in `../17-wire.md`.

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
