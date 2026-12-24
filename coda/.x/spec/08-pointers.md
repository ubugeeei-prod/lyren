# Pointer instructions

[← 07-control-03](07-control-03.md) · [Contents](README.md) · [08-pointers-02 →](08-pointers-02.md)

[Extension proposal](contracts.md#extension-proposal) · “Wire v1” here denotes the proposed format · Part 1 of 3

This chapter continues in the following files.

- [08 · 3. Pointer instructions](08-pointers-02.md)
- [08 · 6. Worked examples](08-pointers-03.md)

Status: normative Wire v1 instruction reference. This file is part of
[IR](02-modules.md). The authoritative list of mnemonics, types, effects, trap codes,
and verifier error codes is [`36-registry.md`](36-registry.md). The grammar
is in [`17-wire.md`](17-wire.md), the type system is in
[`03-types.md`](03-types.md), and the memory model is in
[`09-memory.md`](09-memory.md).

## 1. Scope

This file defines every Wire v1 instruction that forms, adjusts, converts, or
compares pointers:

- `addr_of`: form a pointer to a global or a function reference;
- `ptr_add`, `ptr_sub`: adjust a pointer by a signed byte offset;
- `ptr_diff`: compute the signed byte difference of two pointers;
- `ptrtoint`, `inttoptr`: convert between a pointer and an integer;
- `addrspacecast`: convert a pointer between address spaces;
- `bitcast`: identity pointer bitcast and function-reference bitcast.

It also defines the vector and view memory instructions (`v_load`, `v_store`,
`v_load_unaligned`, `v_store_unaligned`, `v_load_masked`, `v_store_tail`,
`v_mask_from_count`, `slice_load`, `slice_store`, `span_load`, and
`span_store`), the GC reference type and its pointer-conversion restrictions,
and the runtime traps of these operations.

It also defines the pointer type, the address-space identifiers, the null
pointer, and the provenance and origin rules that these instructions rely on.
Memory access instructions (`load`, `store`, `copy`, `fill`, `atomic_load`,
`atomic_store`, `atomic_rmw`, `cmpxchg`, `alloc`, `free`) are defined in
[`10-access.md`](10-access.md); this
file states which pointer trap codes those instructions can raise and how they
depend on pointer provenance.

## 2. Pointer types and address spaces

### 2.1 Address spaces

`AS` is an unsigned integer in `0..255`. The standard address-space identifiers
are:

| AS | Name | Meaning |
| ---: | --- | --- |
| 0 | `generic` | default address space |
| 1 | `stack` | stack-allocated storage |
| 2 | `heap` | heap-allocated storage |
| 3 | `global` | module globals |
| 4 | `function` | function code |
| 5 | `constant` | constant data |
| 6 | `thread_local` | thread-local storage |
| 7 | `device` | device or MMIO space |
| 8 through 255 | target-defined | declared by the target descriptor |

Every address space used by a module must be declared by its target descriptor.
Address space 0 is always declared. The target descriptor declares, for each
address space, its identifier, name, pointer width, and endianness. The target
descriptor also defines the legal operations for each address space. Using an
undeclared address space in a type or instruction is rejected with V306
(`invalid_address_space`); an access that the target does not allow in the
address space is rejected with V607 (`invalid_address_space_access`) or V706
(`unsupported_target_operation`).

Address space 0 is the generic address space. A pointer in address space 0 may
refer to storage in another address space only through an explicit
`addrspacecast` whose mapping the target descriptor declares. Address space 4 is
the function address space used by function references and by `bitcast` between
`fn<...>` and `ptr<4>`. Address space 7 is the device or MMIO space; an access
through a device pointer requires the `device` memory profile and the `mmio`
attribute, as described in
[`12-effects.md`](12-effects.md).

### 2.2 Pointer type

`ptr<AS>` is an opaque pointer in address space `AS`. The type does not name a
pointee type; `ptr<0>` is not parameterized by the type of the storage it
addresses. This is ADR-021. A pointer's size is the pointer width declared for
`AS` by the target descriptor (32 or 64 bits for the standard address spaces),
and its alignment is the target pointer alignment for `AS`. A pointer may be
stored in memory, passed as an argument, returned, placed in an aggregate, and
selected with `select`.

The valid values of `ptr<AS>` are a valid pointer in `AS` and the null pointer
of `AS`. A pointer value is valid for an access only when it has a live origin,
is within the live allocation, is aligned as required by the access, and has the
required permission. These conditions are checked by the memory access
instruction, not by the pointer type.

Two pointer types are equal only when they have the same address space. A
`ptr<0>` and a `ptr<3>` are different types; a conversion between them requires
`addrspacecast`. A `ptr<AS>` and an integer are different types; a conversion
requires `ptrtoint` or `inttoptr`.

### 2.3 Null pointer

The null pointer is written `const ptr<AS> null`. It is the only pointer
constant. A non-null pointer constant is rejected with V505
(`invalid_constant`). Null is a valid value of `ptr<AS>`; it may be compared
with `icmp eq` and `icmp ne`, passed as an argument, returned, stored, and
selected. Null has no live origin.

The observable rules for null are:

- a memory access through null traps T9 (`null_deref`); T9 is distinct from T8;
- `ptr_add` and `ptr_sub` with a null base trap T4 (`bounds`), because the result
  is not within a live allocation;
- `ptr_diff` with a null operand traps T8 (`invalid_pointer`), because the
  operand has no live origin;
- `free` of null traps T11 (`invalid_free`), because null is not an allocation
  owner;
- `ptrtoint` of null produces the integer zero;
- `inttoptr` of zero produces the null pointer;
- `icmp eq` of two null pointers is true, and `icmp eq` of null and a non-null
  pointer is false;
- a null pointer may be carried through a branch, a select, and a block
  parameter without a trap.

### 2.4 Provenance and origins

Every pointer value has an abstract origin. The origin is one of:

- a static global origin, created for a module global and valid for the
  lifetime of the module;
- an allocation origin, created by `alloc`, with a generation that is fresh
  even when the address is reused;
- a function origin, created for a function reference;
- no origin, for the null pointer and for a pointer produced by `inttoptr` that
  the verifier cannot relate to a live origin.

Origins are verifier state (ADR-020). The runtime state also tracks live
allocation generations, initialized byte ranges, and access authority. The
concrete representation of a pointer is target-defined; the target descriptor
declares the pointer width and any origin encoding. The observable requirement
is that a pointer with a dead origin, a pointer with no origin, and a pointer
outside its live allocation cannot successfully access memory.

The provenance rules are:

- `addr_of @global` creates a pointer with the global's static origin.
- `addr_of @function` creates a function reference with the function's origin.
- `ptr_add` and `ptr_sub` retain the base pointer's origin and change the
  offset. The result is checked against the live allocation of that origin.
- `ptr_diff` requires both operands to have the same live origin. The result is
  the signed byte difference; it carries no origin.
- `ptrtoint` produces an integer that records the address and, in verifier
  state, the origin for a possible round trip. The integer value itself carries
  no runtime permission.
- `inttoptr` recovers the origin when the verifier can prove that the integer is
  the result of `ptrtoint` on a pointer with a live origin and that no operation
  between the two conversions destroyed the provenance. Otherwise the result has
  no live origin. The verifier may reject a provably origin-less access with
  V613 (`invalid_origin`); an unchecked access through an origin-less pointer
  traps T8.
- `addrspacecast` preserves the origin exactly when the target descriptor
  declares the cast as origin-preserving. Otherwise the result's origin is the
  target's declared conversion result, and an access that cannot use it traps
  T8.
- `free` invalidates the allocation origin. The generation is not reused; an
  address reuse creates a fresh generation. A stale pointer keeps its old
  origin and cannot access the new allocation.
- A pointer may be one past the end of its live allocation. The one-past pointer
  is valid for `ptr_diff` and for forming a zero-length range, but a
  positive-width access through it traps T4. A pointer that is narrowed to a
  subobject keeps the enclosing origin and the subobject's bounds; a pointer may
  not be widened back beyond the live allocation.
- An integer alone does not create an origin. A pointer obtained from a foreign
  call, a device mapping, or a platform mapping must be described by an
  explicit external assumption or a declared mapping; the verifier treats an
  unproved pointer as having no origin and requires a checked guard or rejects
  the access.
