# Pointer instructions

Status: normative Wire v1 instruction reference. This file is part of
`02-ir-v1`. The authoritative list of mnemonics, types, effects, trap codes,
and verifier error codes is [MASTER-LEDGER.md](../MASTER-LEDGER.md). The grammar
is in [wire-format.md](wire-format.md), the type system is in
[type-system.md](type-system.md), and the memory model is in
[memory-model.md](../03-memory-and-effects/memory-model.md).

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
[instructions-memory.md](../03-memory-and-effects/instructions-memory.md); this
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
[effects-and-concurrency.md](../03-memory-and-effects/effects-and-concurrency.md).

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

## 3. Pointer instructions

Every instruction in this section has no state effect and consumes no state
token. The module must declare `coda.v1.memory` for pointer types in data
address spaces and pointer arithmetic on them, and `coda.v1.fnptr` for function
references, `addr_of @function`, `bitcast` between `fn` and pointer, and
indirect calls. The common verifier rules are V501 (`wrong_operand_count`),
V502 (`wrong_operand_type`), V503 (`invalid_result_type`), and V306
(`invalid_address_space`). A missing feature is rejected with V116.

Local SSA value names are function-wide unique across all blocks. A block
parameter or instruction result that reuses a name defined in another block is
a duplicate value definition rejected with V408 (`duplicate_value_definition`).
The entry block's parameters mirror the function parameters and denote the same
values. The examples in this file use one block per function and name every
result distinctly.

### 3.1 `addr_of`

Syntax:

```
%r = addr_of @symbol
%r = addr_of T @symbol
```

Types: if `@symbol` is a global, the result is `ptr<3>`, the address space of
module globals. If `@symbol` is a defined function or an import, the result is
`fn<signature>`, using the function's calling convention, effects, parameter
types, and result types. The optional explicit type `T` must equal the derived
type.

Effects: none. Traps: none.

Semantics: for a global, produces a pointer to the static allocation of the
global, with the global's static origin. The pointer is valid for the lifetime
of the module and is never null. For a function, produces a function reference:
a code pointer of the function's `fn` type, with the function's origin. The
reference is consumed by `call_indirect` or `tailcall_indirect`, or converted
with `bitcast` to `ptr<4>` when the target descriptor declares the function
address space mapping. The result is not a data pointer unless the target
descriptor declares a mapping between the function address space and the data
address space.

Verifier rules: V203 if the symbol is unresolved; V213 if the symbol is a type
alias, sync declaration, memory profile, or another symbol kind that cannot be
addressed; V306 if address space 3 is not declared for the global; V519 if a
function reference is malformed or unsupported; V116 if a function reference is
used without `coda.v1.fnptr`; V501, V502, and V503 for operand and result form.
Valid:

```
%p = addr_of @counter          // @counter is global @counter : i32, result ptr<3>
%f = addr_of @add              // @add is fn @add(i32, i32) -> (i32), result fn<...>
```

Invalid:

```
%p = addr_of @missing          // V203: unresolved symbol
%p = addr_of @point            // V213: @point is a type alias
%p = addr_of ptr<9> @counter   // V306: address space 9 is not declared
```

### 3.2 `ptr_add`

Syntax:

```
%r = ptr_add ptr<AS> %p, %off
```

Types: `%p` has type `ptr<AS>`; `%off` has type `i64`; the result has type
`ptr<AS>`. The offset is a signed byte count. Effects: none. Traps: T2
(`overflow`) and T4 (`bounds`).

Semantics: computes the address of `%p` plus the signed 64-bit offset, checked
in the pointer width of `AS`. If the exact result is outside the unsigned range
of the pointer width, the instruction traps T2. The result must also lie within
the live allocation of `%p`'s origin, including the one-past address; if it does
not, the instruction traps T4. The result retains the origin of `%p` and has the
new offset. If `%p` is null or has no live origin, the result is not within a
live allocation and the instruction traps T4. The instruction does not
dereference the pointer and does not check the alignment of the access that may
follow; alignment is checked by `load`, `store`, and the other access
instructions. A negative offset may move the pointer toward the start of the
allocation but not before it.

Verifier rules: V501, V502, V503; V306 if `AS` is not declared; V607 if the
target does not allow pointer arithmetic in `AS`; V613 if the verifier can prove
that the base pointer has no live origin; V617 if the target forbids the
operation in this address space; V624 if the function's effect set does not contain `trap`. Valid:

```
%p2 = ptr_add ptr<2> %p, %off
%p3 = ptr_add ptr<3> %g, %neg
```

Invalid:

```
%p2 = ptr_add ptr<2> %p, %x     // V502: %x is i32, not i64
%p2 = ptr_add ptr<9> %p, %off   // V306: address space 9 is not declared
```

A function containing `ptr_add` must declare `trap`, because the instruction
can trap T2 or T4.

### 3.3 `ptr_sub`

Syntax:

```
%r = ptr_sub ptr<AS> %p, %off
```

Types: `%p` has type `ptr<AS>`; `%off` has type `i64`; the result has type
`ptr<AS>`. The offset is a signed byte count subtracted from the address.
Effects: none. Traps: T2 (`overflow`) and T4 (`bounds`).

Semantics: computes the address of `%p` minus the signed 64-bit offset, checked
in the pointer width of `AS`. An arithmetic overflow traps T2; a result outside
the live allocation of `%p`'s origin, including the one-past address, traps T4.
The result retains the origin. The rules for a null base, a dead origin, a
negative offset, alignment, and dereference are the same as for `ptr_add`.

Verifier rules: V501, V502, V503; V306; V607; V613; V617; V624 for the required `trap` effect. Valid:

```
%p2 = ptr_sub ptr<2> %p, %off
```

Invalid:

```
%p2 = ptr_sub ptr<2> %p, %off   // V502 if %off is i32
```

### 3.4 `ptr_diff`

Syntax:

```
%r = ptr_diff ptr<AS> %a, %b
```

Types: `%a` and `%b` have type `ptr<AS>`; the result has type `i64`. Effects:
none. Traps: T8 (`invalid_pointer`).

Semantics: computes `address(%a) - address(%b)` as a signed 64-bit byte
difference. Both pointers must have a live origin and the same origin: the same
allocation (including the same generation), the same global, or the same
function. If either pointer has no live origin, is null, or has a different
origin, the instruction traps T8. Because both pointers are within one live
allocation and allocation sizes are `i64`, the difference is representable in
`i64`; no overflow trap is defined for this instruction. The result is a signed
difference: it is positive when `%a` is after `%b` in the allocation. The
instruction does not require the pointers to be aligned and does not dereference
them.

Verifier rules: V501, V502, V503; V306; V607; V613 if the verifier can prove
that an operand has no live origin; V624 for the required `trap` effect. Valid:

```
%d = ptr_diff ptr<2> %p1, %p2
```

Invalid:

```
%d = ptr_diff ptr<2> %p1, %p2   // V502 if %p2 is ptr<3>
```

A function containing `ptr_diff` must declare `trap`, because the instruction
can trap T8.

### 3.5 `ptrtoint`

Syntax:

```
%r = ptrtoint ptr<AS> T %p
```

Types: `%p` has type `ptr<AS>`; `T` is an integer type whose width equals the
pointer width declared for `AS`; the result has type `T`. Effects: none. Traps:
none.

Semantics: produces the address of `%p` as an unsigned bit pattern of width
equal to the pointer width. The null pointer produces zero. The conversion does
not trap. In verifier state, the result records the address and the origin for
a possible `inttoptr` round trip; the integer value does not carry runtime
permission or an origin tag. The conversion is not a `bitcast`: a `bitcast`
between an integer and a pointer is not a legal pair, and the width must match
the address space's pointer width rather than the size of an arbitrary type.

Verifier rules: V506 (`invalid_conversion`) if `T` is not an integer or its
width does not equal the pointer width of `AS`; V508 if the integer width is
outside the extended integer set `W`; V306 if `AS` is not declared; V607 if the target does not
allow the conversion in `AS`; V617 if the target forbids the conversion; V116 if
the module uses a pointer type without `coda.v1.memory`. Valid:

```
%i = ptrtoint ptr<2> i64 %p
```

Invalid:

```
%i = ptrtoint ptr<2> i32 %p    // V506: pointer width is 64, integer width is 32
%i = ptrtoint ptr<2> f64 %p    // V506: destination is not an integer
```

### 3.6 `inttoptr`

Syntax:

```
%r = inttoptr T ptr<AS> %i
```

Types: `%i` has type `T`, an integer type whose width equals the pointer width
declared for `AS`; the result has type `ptr<AS>`. Effects: none. Traps: none at
the conversion.

Semantics: the result's address is the bit pattern of `%i`. If `%i` is zero,
the result is the null pointer. If the verifier can prove that `%i` is derived
from `ptrtoint` of a pointer with a live origin and that no intervening
operation destroyed the provenance, the result has that origin. Otherwise the
result has no live origin. A memory access through a pointer with no live
origin traps T8; a memory access through the null pointer traps T9. The
conversion itself never traps, because it does not dereference the pointer.
An integer alone does not create an origin, and the target must establish any
platform or foreign mapping through an explicit assumption or a declared
mapping.

Verifier rules: V506 if `T` is not an integer or its width does not equal the
pointer width of `AS`; V508 if the integer width is outside the extended integer set `W`; V306;
V607; V617; V116 if `coda.v1.memory` is absent; V613 for a provably origin-less access
that follows. Valid:

```
%p = inttoptr i64 ptr<2> %i
```

Invalid:

```
%p = inttoptr i32 ptr<2> %i    // V506: pointer width is 64, integer width is 32
%p = inttoptr i64 ptr<2> %f    // V506: source is not an integer
```

### 3.7 `addrspacecast`

Syntax:

```
%r = addrspacecast ptr<AS1> ptr<AS2> %p
```

Types: `%p` has type `ptr<AS1>`; the result has type `ptr<AS2>`. Both `AS1`
and `AS2` must be declared by the target descriptor, and the target must allow
the cast from `AS1` to `AS2`. Effects: none. Traps: T8 (`invalid_pointer`).

Semantics: converts a pointer from `AS1` to `AS2` according to the mapping
declared by the target descriptor. The target descriptor states whether the
mapping is origin-preserving. If the mapping is origin-preserving, the result
has the same origin and the target's converted address. If the mapping is not
origin-preserving, the result's origin is the target's declared result and a
later access that cannot use it traps T8. If the target cannot map the value at
run time, the cast traps T8. The cast does not change the pointer's validity
requirements: an access through the result checks the live origin, bounds,
alignment, and permission of `AS2`. A cast from a function address space to a
data address space is legal only when the target descriptor declares that
mapping; otherwise it is rejected with V617 or V707.

Verifier rules: V501, V502, V503; V306 if either address space is not declared;
V607; V617 (`invalid_pointer_conversion`) if the target does not allow the
cast; V707 (`invalid_address_space_mapping`) if the mapping is malformed or
unsupported; V706 for an unsupported target operation; V624 for the required `trap` effect. Valid:

```
%g = addrspacecast ptr<0> ptr<3> %p
```

Invalid:

```
%g = addrspacecast ptr<1> ptr<9> %p   // V306: address space 9 is not declared
%g = addrspacecast ptr<0> ptr<3> %p   // V617 or V707 if the target does not declare the mapping
```

A function containing `addrspacecast` must declare `trap`, because the cast can
trap T8.

### 3.8 `bitcast`

Syntax:

```
%r = bitcast T_src T_dst %v
```

For pointers, the legal pairs are:

- `ptr<AS>` to `ptr<AS>` in the same address space (identity bitcast);
- `fn<...>` to `ptr<AS>` and `ptr<AS>` to `fn<...>` when the target uses a
  function address space and the target descriptor declares the mapping.

The source and destination must have the same size. A pointer bitcast across
address spaces is rejected with V506 (`invalid_conversion`); use
`addrspacecast`. A bitcast between an integer and a pointer is rejected with
V506; use `ptrtoint` or `inttoptr`. A bitcast involving `state`, `cert`, `never`,
or `unit` is rejected with V506, and the linear placement rules add V310 for
`state` and `cert`.

Effects: none. Traps: none.

Semantics: a `ptr<AS>` to `ptr<AS>` bitcast is the identity and preserves the
origin, the address, and the address space. A `fn` to `ptr<AS>` bitcast produces
the code address in the function address space and preserves the function
origin. A `ptr<AS>` to `fn` bitcast produces a function reference of the
destination `fn` type; the target descriptor must declare that `AS` is the
function address space, and a later indirect call through a pointer that is not
a valid code pointer traps T8. The bitcast itself does not dereference and does
not trap.

Verifier rules: V506 for a pair that is not listed, for a size change, for a
cross-address-space pointer pair, or for a bitcast involving a linear or
non-first-class type; V501, V502, and V503 for the instruction form; V519 for a
malformed function reference; V519 or V617 when the target does not declare the
function address space mapping; V116 if `coda.v1.fnptr` is absent. Valid:

```
%p = bitcast ptr<2> ptr<2> %q
%f = bitcast fn<cc coda, effects { }, (i32) -> (i32)> ptr<4> %ref
%ref = bitcast ptr<4> fn<cc coda, effects { }, (i32) -> (i32)> %code
```

Invalid:

```
%p = bitcast ptr<1> ptr<2> %q    // V506: use addrspacecast
%p = bitcast i64 ptr<2> %i       // V506: use inttoptr
%p = bitcast f32 i64 %v          // V506: size change
```

### 3.9 GC references and pointer conversions

`gc<AS>` is a non-linear GC reference in address space `AS`; in v1 `AS` must be
the heap address space 2. A GC reference is a first-class, memory-storable
value and may be a global, an aggregate field, a channel element, an exception
payload, or a thread-local value. It is a root when it is a global, a
`gc_root` slot, a live SSA value at a safepoint, a channel buffer, an exception
object, or a thread-local instance. A GC reference may be null; the null GC
reference is all-zero and is not a root.

`gc<AS>` is not a pointer type. `ptrtoint` and `inttoptr` require a `ptr<AS>`
operand or result; a GC reference is rejected with V506 or V617.
`addrspacecast` requires pointer types; a GC reference is rejected with V506.
A `bitcast` between `gc<AS>` and an integer, a pointer, or a different GC
address space is rejected with V506; only the identity `gc<AS>` to `gc<AS>`
bitcast is accepted. The restrictions permit a moving collector: a GC
reference cannot be observed as an integer address and cannot be forged from
one. A `free` of a GC origin is rejected with V615 and traps T11. A GC
reference load or store uses the ordinary `load`/`store` with type `gc<AS>`; a
store into a GC origin requires `gc_barrier` after it in the same block with no
intervening safepoint (V640). The GC instructions `gc_alloc`, `gc_root`,
`gc_unroot`, `gc_barrier`, `gc_collect`, and `gc_safepoint` are defined in
[instructions-memory.md](../03-memory-and-effects/instructions-memory.md).

### 3.10 Vector memory instructions

The vector and mask types are defined in [type-system.md](type-system.md)
section 2.7. A vector memory instruction has a vector type `vector<T, N>`, a
pointer operand `%p` in a declared address space, and a `state` token; it has
the `read` or `write` effect and consumes and produces the state. The accessed
range is `N * size(T)` bytes at `%p`; every byte of the range must be
initialized for a load and within a live allocation for both. The natural
alignment of `vector<T, N>` is `align(T)` capped at the target maximum
alignment.

**`v_load`** — `%r, %s1 = v_load vector<T, N>, %p, state %s0`. Reads `N` lanes
in increasing lane order from `%p`; the result has type `vector<T, N>`. Traps
T4 (bounds), T5 (alignment), T7 (uninitialized), T8 (invalid origin), and T9
(null). Effects: `read`. The module feature `coda.v1.simd` is required.

**`v_store`** — `%s1 = v_store vector<T, N>, %v, %p, state %s0`. Writes `N`
lanes in increasing lane order. Traps T4, T5, T6 (permission), T8, and T9.
Effects: `write`.

**`v_load_unaligned`** and **`v_store_unaligned`** — the same syntax and
semantics with alignment 1; they do not trap T5 for a misaligned address. The
other traps are unchanged.

**`v_load_masked`** — `%r, %s1 = v_load_masked vector<T, N>, %mask, %p, state
%s0`. Only lanes whose mask bit is 1 are read; inactive lanes of the result are
zero; an inactive lane does not access memory and does not require alignment.
The instruction traps T4, T5 (when at least one lane is active and `%p` is not
aligned), T7, T8, and T9. The `mask<N>` operand has the same lane count as the
result vector.

**`v_store_tail`** — `%s1 = v_store_tail vector<T, N>, %v, %p, %count, state
%s0`. Writes the first `%count` lanes and does not access the remaining lanes;
`%count` has type `i64` and must be in `[0, N]`, otherwise T4. Traps T4, T5
(when `%count` is positive), T6, T8, and T9. Effects: `write`.

**`v_mask_from_count`** — `%m = v_mask_from_count N, %count`. Returns
`mask<N>` with lanes `0` through `%count - 1` set and the remaining lanes
clear. `%count` has type `i64` and must be in `[0, N]`, otherwise T4. The
instruction has the `trap` effect and no state operand.

### 3.11 View memory instructions

The view types are defined in [type-system.md](type-system.md) section 2.8.
`slice_load` and `slice_store` index a typed slice by element; `span_load` and
`span_store` index a byte span by byte offset. The index is an `i64`; a
negative index, an index beyond the length, or a range that would overflow the
length traps T4. The accessed type must be a `memory_type`; a linear or
`exception` type is rejected with V310 or V639. The access requires natural
alignment of the accessed type and an initialized byte range for a load.

**`slice_load`** — `%r, %s1 = slice_load T, %s, %index, state %s0`. `%s` has
type `slice<T>` or `mut slice<T>`; the result has type `T`. The byte address is
`slice_addr(%s) + %index * size(T)`. Traps T4 (bounds), T5 (alignment), T7
(uninitialized), T8 (origin), T9 (null), and T13 (invalid representation of
`T`). Effects: `read`.

**`slice_store`** — `%s1 = slice_store T, %s, %index, %v, state %s0`. `%s`
must have type `mut slice<T>`; a read-only `slice<T>` is rejected with V612.
Traps T4, T5, T6, T8, T9. Effects: `write`.

**`span_load`** — `%r, %s1 = span_load T, %s, %index, state %s0`. `%s` has
type `span` or `mut span`; `%index` is a byte offset; the access is
`[%index, %index + size(T))` and must lie within the span length. The value is
decoded in target byte order. Traps T4, T5, T7, T8, T9, and T13. Effects:
`read`.

**`span_store`** — `%s1 = span_store T, %s, %index, %v, state %s0`. `%s` must
have type `mut span`; a read-only `span` is rejected with V612. Traps T4, T5,
T6, T8, T9. Effects: `write`.

The view memory instructions do not release the underlying buffer and do not
change the view's length or address. A use after the underlying owner is
released traps T8 or T11; the verifier does not track source borrow lifetimes.

## 4. Trap codes

The pointer instructions raise the following trap codes. The complete table is
in [instructions-control.md](instructions-control.md).

| Code | Name | Pointer source |
| --- | --- | --- |
| T2 | `overflow` | `ptr_add`, `ptr_sub` when the address arithmetic overflows the pointer width |
| T4 | `bounds` | `ptr_add`, `ptr_sub` when the result is outside the live allocation or the base has no live origin; `load`, `store`, `copy`, `fill`, `atomic_*`, `alloc` for an out-of-bounds access |
| T5 | `alignment` | `load`, `store`, `v_load`, `v_store`, `v_load_masked`, `v_store_tail`, `slice_load`, `slice_store`, `span_load`, `span_store` when the access is misaligned |
| T6 | `permission` | `load`, `store`, `copy`, `fill`, `atomic_*`, `alloc`, `free` when the access lacks permission |
| T7 | `uninitialized` | `load`, `v_load`, `v_load_masked`, `slice_load`, `span_load` when a value byte is uninitialized |
| T8 | `invalid_pointer` | `ptr_diff` when the origins differ or an operand has no live origin; `addrspacecast` when the target cannot map the value; `load`, `store`, `copy`, `fill`, `atomic_*`, `free`, `call_indirect`, `tailcall_indirect` when the pointer has no live origin or is invalid |
| T9 | `null_deref` | `load`, `store`, `copy`, `fill`, `atomic_*` when the pointer is null |
| T11 | `invalid_free` | `free` when the pointer is not an allocation owner, including null |
| T13 | `invalid_conversion` | a load or store observes an invalid representation of a range, arbitrary-width integer, niche enum, or other invalid value |
| T16 | `mmio_fault` | `load`, `store`, `copy`, `fill` with a volatile or MMIO attribute on a device address space |
| T18 | `resource_exhausted` | `alloc` when an allocation or arena budget is exhausted |
| T30 | `invalid_gc_operation` | a GC reference conversion, root, barrier, or collection operation is invalid |
| T31 | `invalid_region` | a region token or region authority use is invalid |
| T32 | `dynamic_link_error` | a dynamic symbol resolution, load, unload, or relocation fails |
| T34 | `suspension_limit` | the declared `max_suspensions` bound is exceeded |
| T35 | `operation_limit` | the declared `max_ops` bound is exceeded |

`ptr_add`, `ptr_sub`, `ptr_diff`, and `addrspacecast` do not dereference the
pointer and do not raise T9; a null base is reported as T4 for `ptr_add` and
`ptr_sub`, and as T8 for `ptr_diff`. `ptrtoint`, `inttoptr`, and `bitcast` do not
trap.

## 5. Verifier rule index

| Code | Name | Pointer use |
| --- | --- | --- |
| V203 | `unresolved_symbol` | `addr_of` refers to no declaration |
| V213 | `symbol_kind_mismatch` | `addr_of` refers to a symbol that is not a global or function |
| V306 | `invalid_address_space` | an address space is not declared |
| V312 | `invalid_unit_never_use` | `unit` or `never` appears in a pointer bitcast |
| V501 | `wrong_operand_count` | an instruction has the wrong operand count |
| V502 | `wrong_operand_type` | an operand type does not match the instruction |
| V503 | `invalid_result_type` | a result type is not valid for the instruction |
| V505 | `invalid_constant` | a non-null pointer constant |
| V506 | `invalid_conversion` | a conversion or bitcast pair is not allowed |
| V508 | `invalid_arithmetic_width` | an integer width is outside the extended integer set |
| V519 | `invalid_function_reference` | a function reference is malformed or unsupported |
| V607 | `invalid_address_space_access` | an access address space is not allowed |
| V613 | `invalid_origin` | a pointer may have no live origin |
| V617 | `invalid_pointer_conversion` | a pointer conversion is not allowed by the target |
| V116 | `invalid_feature` | a required feature is not declared |
| V310 | `invalid_linear_type_placement` | a linear type appears in a pointer or view value |
| V612 | `invalid_permission` | a store through a read-only view, or an access that lacks permission |
| V615 | `invalid_free` | a free of a GC origin or another non-freeable origin |
| V629 | `linear_type_in_memory_or_aggregate` | a linear type is placed in a pointer or view value |
| V630 | `invalid_effect_row` | a row, variable, allowance, or operation is malformed |
| V631 | `effect_row_mismatch` | the declared row does not cover the pointer instruction |
| V632 | `invalid_allowance` | an instantiation violates an allowance |
| V633 | `invalid_handler` | a handler type or instruction is malformed |
| V634 | `invalid_continuation` | a continuation type, one-shot use, or escape is invalid |
| V635 | `invalid_fail` | a fail, try, alloc_try, or failure handler is malformed |
| V636 | `invalid_thread` | a thread instruction, handle, or ownership transfer is invalid |
| V637 | `invalid_channel` | a channel type or operation is invalid |
| V638 | `invalid_future` | a future or task instruction, handle, suspension, or capture is invalid |
| V639 | `invalid_exception` | an exception declaration, throw, catch, landing pad, or placement is invalid |
| V640 | `invalid_gc` | a GC reference, root, barrier, or collection is invalid |
| V641 | `invalid_region` | a region declaration, token, effect, or authority is invalid |
| V642 | `invalid_dynamic` | a dynamic import, export, loader operation, or symbol is invalid |
| V643 | `invalid_feature_dispatch` | a feature_test, requires attribute, feature variant, or dispatch table is invalid |
| V644 | `invalid_debug_record` | a core debug record is malformed or would alter execution semantics |
| V624 | `effect_signature_mismatch` | the function effect set does not cover the instruction's required `trap` effect |
| V625 | `effect_not_allowed_by_profile` | a non-volatile, non-MMIO effect token (such as `atomic`, `sync`, or `trace`) is not allowed by the memory or target profile |
| V706 | `unsupported_target_operation` | an operation is not supported by the target |
| V707 | `invalid_address_space_mapping` | an address space mapping is malformed or unsupported |
| V720 | `unsupported_thread_model` | the target cannot support the declared thread model |
| V721 | `invalid_dynamic_linkage` | a dynamic import, export, relocation, or loader declaration is invalid |
| V722 | `unsupported_dynamic_linking` | the target cannot support dynamic linking |
| V723 | `unsupported_gc` | the target cannot support GC references |
| V724 | `unsupported_exceptions` | the target cannot support exception unwinding |
| V725 | `unsupported_feature_dispatch` | the target cannot support runtime feature detection |
| V726 | `invalid_unwind_abi` | the unwinding ABI or exception table is inconsistent |
| V727 | `invalid_thread_abi` | the thread entry or thread ABI is inconsistent |

## 6. Worked examples

### 6.1 Address of a global and pointer arithmetic

```
fn @bump(%s: state, %off: i64) -> (i32, state) cc coda effects { read, trap } inline normal {
  ^entry(%s: state, %off: i64):
    %base = addr_of @counter
    %p = ptr_add ptr<3> %base, %off
    %v, %s2 = load i32, %p, align 4, state %s
    return %v, %s2
}
```

`@counter` is a global in address space 3. `%base` has type `ptr<3>`. `ptr_add`
checks that `%base + %off` is within the global's static allocation and within
the pointer width; a negative or oversized offset traps T2 or T4. The load then
checks alignment, liveness, bounds, initialization, and permission; a null or
origin-less pointer is impossible here because `%base` is the global's address.
The function declares `trap` because both `ptr_add` and `load` can trap.

### 6.2 Difference of two pointers

```
fn @span(%s: state, %p: ptr<2>, %n: i64) -> (i64, state) cc coda effects { read, trap } inline normal {
  ^entry(%s: state, %p: ptr<2>, %n: i64):
    %end = ptr_add ptr<2> %p, %n
    %d = ptr_diff ptr<2> %end, %p
    return %d, %s
}
```

If `%p` is an allocation pointer and `%end` is within the same allocation,
`%d` is `%n`. If `%end` has a different origin, for example because it was
produced from another allocation, `ptr_diff` traps T8. The one-past pointer is
a valid operand: `ptr_diff` accepts it and returns the allocation's byte length.

### 6.3 Pointer and integer round trip

```
fn @round_trip(%s: state, %p: ptr<2>) -> (i32, state) cc coda effects { read, trap } inline normal {
  ^entry(%s: state, %p: ptr<2>):
    %i = ptrtoint ptr<2> i64 %p
    %q = inttoptr i64 ptr<2> %i
    %v, %s2 = load i32, %q, align 4, state %s
    return %v, %s2
}
```

`ptrtoint` and `inttoptr` have matching widths. The verifier can prove that `%q`
is the round trip of `%p`; if `%p` has a live origin, `%q` has the same origin
and the load can succeed. If the verifier cannot prove the round trip, `%q` has
no live origin and the load traps T8. An access that is provably origin-less is
rejected with V613.

### 6.4 Address-space cast

```
fn @to_global(%s: state, %p: ptr<0>) -> (i32, state) cc coda effects { read, trap } inline normal {
  ^entry(%s: state, %p: ptr<0>):
    %g = addrspacecast ptr<0> ptr<3> %p
    %v, %s2 = load i32, %g, align 4, state %s
    return %v, %s2
}
```

The target descriptor must declare address space 3 and the mapping from generic
address space 0 to global address space 3. If the target cannot map the value,
the cast traps T8. If the mapping is not origin-preserving, the load may trap
T8; the verifier records the mapping as part of the target contract.

### 6.5 Function reference bitcast

```
fn @get_ref() -> (ptr<4>) cc coda effects { } inline normal {
  ^entry():
    %f = addr_of @add
    %p = bitcast fn<cc coda, effects { }, (i32, i32) -> (i32)> ptr<4> %f
    return %p
}
```

The target must use address space 4 for function code and declare the `fn` to
pointer mapping. A `ptr<4>` to `fn` bitcast produces a function reference; an
indirect call through it checks the code origin and signature and traps T8 or
T13 on failure. A direct `bitcast ptr<1> ptr<2>` is rejected with V506; use
`addrspacecast` when the target declares the mapping.

### 6.6 Null pointer

```
fn @is_null(%p: ptr<2>) -> (i1) cc coda effects { } inline normal {
  ^entry(%p: ptr<2>):
    %z = const ptr<2> null
    %c = icmp eq ptr<2> %p, %z
    return %c
}
```

The comparison is pure and total. A subsequent `load i32, %p, align 4, state %s`
traps T9 when `%p` is null. A `ptr_add` with the null pointer traps T4, a
`ptr_diff` with the null pointer traps T8, and `free` of the null pointer traps
T11. These codes are distinct and are preserved by the verifier and the
reference interpreter.
