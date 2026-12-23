# Aggregate instructions

Status: normative Wire v1 instruction reference. This file is part of
`02-ir-v1`. The authoritative list of mnemonics, types, effects, trap codes,
and verifier error codes is [MASTER-LEDGER.md](../MASTER-LEDGER.md). The grammar
is in [wire-format.md](wire-format.md), the type system and layout are in
[type-system.md](type-system.md), and SSA and CFG rules are in
[cfg-and-ssa.md](cfg-and-ssa.md).

## 1. Scope

This file defines every Wire v1 aggregate instruction:

- struct: `struct_make`, `struct_extract`, `struct_insert`;
- array: `array_make`, `array_extract`, `array_insert`;
- enum: `enum_make`, `enum_tag`, `enum_payload`, including niche enums;
- tuple: `tuple_make`, `tuple_extract`, `tuple_insert`;
- built-in sums: `poll<T>` and `channel_result<T>` through the enum instructions;
- views and collections: `slice<T>`, `mut slice<T>`, `span`, `mut span`,
  `owned_span`, `vec<T>`, and `view_read`;
- selection over an aggregate type: `select`.

The scalar form of `select` is defined in
[instructions-scalar.md](instructions-scalar.md); the instruction is the same
instruction, and this file adds the aggregate type rules. Memory operations on
an aggregate are not aggregate instructions; they use `load` and `store` with
the aggregate type and are defined in
[instructions-memory.md](../03-memory-and-effects/instructions-memory.md).

## 2. Common rules

### 2.1 Aggregate types

The closed aggregate constructors are:

| Constructor | Syntax | Meaning |
| --- | --- | --- |
| struct | `struct { @field1: T1, @field2: T2 }` | product with named fields |
| enum | `enum { @variant1: T1, @variant2: T2 }` | sum with named variants |
| niche enum | `enum niche { @variant1: T1, @variant2: T2 }` | sum with a niche-encoded payload-free variant |
| array | `array N T` | fixed-length array of `N` elements |
| tuple | `tuple<T1, T2>` | positional product |
| built-in sum | `poll<T>`, `channel_result<T>` | fixed two-variant sums |

A struct field name and an enum variant name are identifiers matching
`[a-z][a-z_0-9]{0,95}`. Field names are unique within their struct; a duplicate
is rejected with V214 (`duplicate_field`). Variant names are unique within their
enum; a duplicate is rejected with V215 (`duplicate_variant`). The same name may
appear in two different aggregates. Field and variant names are not module
symbols and do not collide with `@name` declarations.

A struct may have zero fields. It has size 0, alignment 1, and is equivalent to
`unit` for layout. A zero-field struct is a first-class value with exactly one
value; it is constructed with `struct_make` and no field operands.

An enum must have at least one variant; an enum with zero variants is rejected
with V304 (`invalid_enum_type`). A variant payload may be `unit`; such a
variant is payload-free and `enum_make` for it has no payload operand.

An array length `N` is an unsigned 32-bit integer. `N` may be 0; a zero-length
array has size 0 and alignment 1. A negative, non-integer, or out-of-range
length is rejected with V302 (`invalid_array_length`). The maximum length is
4,294,967,295.

A struct, enum, array, or tuple may contain another aggregate, a view, a
handle, a vector, a mask, or a pointer. It may not contain `state`, `cert`, a
region token, a linear handle, `exception`, or `never`. A linear field is
rejected with V310 (`invalid_linear_type_placement`) and the linear placement
rule V629 (`linear_type_in_memory_or_aggregate`). An `exception` field is
rejected with V639 (`invalid_exception`). A `never` field is rejected with V312
(`invalid_unit_never_use`). A `unit` field is not a first-class value type and
is rejected with V313 (`invalid_aggregate_field_type`); the only unit position
accepted by this specification is a payload-free enum variant, whose payload
operand is absent.

Recursive aggregate definitions are rejected. A struct or enum cannot contain
itself directly; such a cycle requires a type alias cycle and is rejected with
V219 (`recursive_type_cycle`). Recursion through a pointer is allowed because
`ptr<AS>` is opaque and does not name a pointee type. A pointer to an aggregate
is written `ptr<AS>` and the aggregate is reached by `addr_of` or by a memory
load of the pointer.

Type aliases are transparent and are expanded before field, variant, element,
and equality checks. Two aggregate types are equal when their expanded forms are
structurally equal: the same constructor, the same field or variant names in
the same declaration order, the same field or variant types, the same niche
flag, and the same array length and element type. Tuple equality is positional.
The only nominal type arguments are region symbols and operation items; the
aggregate constructors themselves are structural.

### 2.2 Field, variant, and index rules

- A struct field is addressed by name with `@field`. A name that is not a field
  of the named struct is rejected with V516
  (`invalid_aggregate_field_or_index`).
- An enum variant is addressed by name with `@variant`. A name that is not a
  variant of the named enum is rejected with V517 (`invalid_enum_variant`).
- A variant index is the zero-based position of the variant in declaration
  order. `enum_tag` returns that index as an `i32`. The index is not written in
  the instruction syntax; it is a property of the type and the variant name.
- An array index is an integer literal, not an SSA value. `array_extract` and
  `array_insert` require `0 <= index < N`; an index outside that range, a
  negative index, or a non-literal index is rejected with V516. Dynamic indexing
  is performed through a pointer: obtain the address of the array in memory and
  use `ptr_add` with a scaled offset, then `load` or `store`. Wire v1 has no
  dynamic aggregate index instruction.
- Field values of `struct_make` are listed in declaration order. Array elements
  of `array_make` are listed in index order. A mismatch in count is rejected
  with V501; a mismatch in a value type is rejected with V502.
- The result type of `struct_extract` is the field type. The result type of
  `array_extract` is the element type. The result type of `enum_payload` is the
  variant payload type. A result type that does not follow these rules is
  rejected with V503 (`invalid_result_type`).

Local SSA value names are function-wide unique across all blocks. A block
parameter or instruction result that reuses a name defined in another block is
a duplicate value definition rejected with V408 (`duplicate_value_definition`).
The entry block's parameters mirror the function parameters and denote the same
values. The multi-block example in this file names each successor parameter
distinctly.

### 2.3 Layout summary

The layout algorithm is normative in [type-system.md](type-system.md). The
aggregate instructions rely on the following rules.

Struct layout: fields are placed in declaration order. Each field starts at the
next multiple of its alignment. The struct alignment is the maximum field
alignment; a zero-field struct has alignment 1. The total size is rounded up to
the struct alignment. Field offsets and total size must not overflow the target
address space; an overflow is rejected with V309 (`layout_overflow`).

Enum layout: an enum is a tag followed by a payload union. The tag is an
unsigned integer of the smallest width from `{i8, i16, i32, i64, i128}` that can
represent every variant index; the tag is placed first and has alignment equal
to its width. The payload union has the size and alignment of the largest
variant; each variant payload starts at the same offset. The enum alignment is
the maximum of the tag alignment and the payload union alignment. The total size
is rounded up to the enum alignment. The default enum layout always has a tag
and places it first. A niche enum of [type-system.md](type-system.md) section
7.5 omits the tag and uses the payload layout; its payload-free variant is the
least invalid representation of the payload type. A representation that is
neither a valid payload value nor the niche value is an invalid enum value.

Array layout: the array alignment is the element alignment. The stride is the
element size rounded up to the element alignment. The array size is
`N * stride`, checked for overflow (V309). A zero-length array has size 0 and
alignment 1.

Padding bytes in a struct, enum, or array are unspecified but are not poison.
They are not observable through language-level equality, and a load of an
aggregate must not expose padding as a typed field. A store of an aggregate
must write the defined fields and must not require the padding bytes to have a
particular value. The verifier and the optimizer must not treat padding as an
initialized value or as a trap condition.

### 2.4 Effects and traps

Every instruction in this file has no state effect and consumes no state token.
`struct_make`, `struct_extract`, `struct_insert`, `array_make`,
`array_extract`, `array_insert`, `enum_make`, `enum_tag`, and `select` are pure
and total: their trap column is empty and they require no `trap` effect.
`enum_payload` can trap with T12 (`invalid_enum`) when the current tag is not
the requested variant; a function containing `enum_payload` must declare
`trap`. A trap occurs before any mutation caused by the instruction; aggregate
instructions perform no memory mutation.

An aggregate instruction is a value operation. It does not read memory, does
not write memory, and does not inspect padding. A value of aggregate type is a
first-class SSA value; it may be passed to a block parameter, selected with
`select`, stored with `store`, loaded with `load`, and returned. A linear type
may not appear in an aggregate, so no aggregate instruction can move, split, or
duplicate a `state`, `cert`, `region<@r>`, or linear handle token.

## 3. Struct instructions

### 3.1 `struct_make`

Syntax:

```
%r = struct_make T %v1, %v2
```

`T` is a struct type. The value operands are the field values in declaration
order. The count of value operands equals the field count of `T`; a zero-field
struct has no value operands. The result type is `T`.

Effects: none. Traps: none.

Semantics: constructs a value of `T` with each field set to the corresponding
operand. The instruction is total and deterministic. No field is read from
memory and no padding is produced as an observable value.

Verifier rules: V501 if the operand count differs from the field count; V502 if
an operand type differs from the corresponding field type; V503 if the result
type is not `T`; V303 if the struct type is malformed; V313 if a field type is
not first-class; V310, V312, and V629 for a linear or `never` field; V214 for a
duplicate field name. Valid:

```
%s = struct_make struct { @x: i32, @y: i32 } %a, %b
%empty = struct_make struct { }
```

Invalid:

```
%s = struct_make struct { @x: i32, @y: i32 } %a        // V501: one field value is missing
%s = struct_make struct { @x: i32, @y: i32 } %a, %c    // V502: %c is not i32
%s = struct_make struct { @x: i32 } %a, %b             // V501: too many field values
```

### 3.2 `struct_extract`

Syntax:

```
%r = struct_extract T %v, @field
```

`T` is a struct type, `%v` has type `T`, and `@field` is a field name of `T`.
The result type is the field type.

Effects: none. Traps: none.

Semantics: reads the named field from the struct value. Because `%v` is an SSA
value, no memory is read and no other field is inspected. The instruction is
total. The result is a value copy of the field; a subsequent `struct_insert` on
`%v` does not change the extracted value.

Verifier rules: V516 if `@field` is not a field of `T`; V502 if `%v` is not `T`;
V503 if the result type is not the field type; V303 if the struct type is
malformed. Valid:

```
%x = struct_extract struct { @x: i32, @y: i32 } %s, @x
```

Invalid:

```
%x = struct_extract struct { @x: i32, @y: i32 } %s, @z   // V516: no such field
%x = struct_extract struct { @x: i32 } %s, @x             // V503 if %x is declared i64
```

### 3.3 `struct_insert`

Syntax:

```
%r = struct_insert T %v, @field, %new
```

`T` is a struct type, `%v` has type `T`, `@field` is a field name of `T`, and
`%new` has the field type. The result type is `T`.

Effects: none. Traps: none.

Semantics: produces a value of `T` equal to `%v` except that `@field` is
replaced by `%new`. All other fields keep their values. The instruction is
total. No memory is read or written.

Verifier rules: V516 if `@field` is not a field of `T`; V502 if `%v` is not `T`
or `%new` does not have the field type; V503 if the result type is not `T`;
V303 for a malformed struct type. Valid:

```
%s2 = struct_insert struct { @x: i32, @y: i32 } %s, @y, %b
```

Invalid:

```
%s2 = struct_insert struct { @x: i32, @y: i32 } %s, @z, %b   // V516: no such field
%s2 = struct_insert struct { @x: i32, @y: i32 } %s, @y, %c   // V502: %c is not i32
```

## 4. Array instructions

### 4.1 `array_make`

Syntax:

```
%r = array_make array N E %e0, %e1, %e2, %e3
```

`array N E` is an array type with element type `E`. The value operands are the
`N` elements in index order. For `N = 0`, the instruction has no value operands.
Each operand has type `E`. The result type is `array N E`.

Effects: none. Traps: none.

Semantics: constructs an array value whose element `i` is the `i`-th operand.
The instruction is total and deterministic.

Verifier rules: V501 if the operand count is not `N`; V502 if an operand type is
not `E`; V503 if the result type is not `array N E`; V302 for an invalid array
length; V313 if `E` is not first-class. Valid:

```
%a = array_make array 4 i32 %v0, %v1, %v2, %v3
%z = array_make array 0 i32
```

Invalid:

```
%a = array_make array 4 i32 %v0, %v1, %v2        // V501: one element is missing
%a = array_make array 4 i32 %v0, %v1, %v2, %c    // V502: %c is not i32
%a = array_make array 2 f32 %v0, %v1             // V502 if %v0 is i32
```

### 4.2 `array_extract`

Syntax:

```
%r = array_extract array N E %v, <index>
```

`%v` has type `array N E`. `<index>` is an integer literal with
`0 <= index < N`. The result type is `E`.

Effects: none. Traps: none.

Semantics: reads the element at the constant index. The instruction is total.
A constant index that is out of range is a verification error, not a runtime
trap; there is no dynamic index check because the index is not a value.

Verifier rules: V516 if the index is not a literal, is negative, or is not less
than `N`; V502 if `%v` is not `array N E`; V503 if the result type is not `E`;
V302 for an invalid array length. Valid:

```
%e = array_extract array 4 i32 %a, 2
```

Invalid:

```
%e = array_extract array 4 i32 %a, 4     // V516: index is not less than N
%e = array_extract array 4 i32 %a, -1    // V516: negative index
%e = array_extract array 4 i32 %a, %i    // V516: index must be a literal
```

### 4.3 `array_insert`

Syntax:

```
%r = array_insert array N E %v, <index>, %elem
```

`%v` has type `array N E`, `<index>` is an integer literal with
`0 <= index < N`, and `%elem` has type `E`. The result type is `array N E`.

Effects: none. Traps: none.

Semantics: produces an array equal to `%v` except that element `index` is
replaced by `%elem`. All other elements keep their values. The instruction is
total.

Verifier rules: V516 for an out-of-range or non-literal index; V502 if `%v` is
not `array N E` or `%elem` is not `E`; V503 if the result type is not
`array N E`; V302 for an invalid array length. Valid:

```
%a2 = array_insert array 4 i32 %a, 1, %v
```

Invalid:

```
%a2 = array_insert array 4 i32 %a, 4, %v    // V516: index is not less than N
%a2 = array_insert array 4 i32 %a, 1, %c    // V502: %c is not i32
```

## 5. Enum instructions

### 5.1 `enum_make`

Syntax:

```
%r = enum_make T @variant
%r = enum_make T @variant, %payload
```

`T` is an enum type and `@variant` is a variant of `T`. If the variant payload
is `unit`, the payload operand is absent and the first form is used. Otherwise
the second form is used and `%payload` has the variant payload type. The result
type is `T`.

Effects: none. Traps: none.

Semantics: constructs a value of `T` whose tag is the variant's zero-based
declaration index and whose payload is the operand. For a payload-free variant,
the payload storage is not initialized and is not read. The instruction is
total and deterministic.

Verifier rules: V517 if `@variant` is not a variant of `T`; V501 if the payload
operand is present for a payload-free variant or absent for a payload-carrying
variant; V502 if the payload type differs from the variant payload type; V503
if the result type is not `T`; V304 for a malformed enum type. Valid:

```
%e1 = enum_make enum { @none: unit, @some: i32 } @some, %v
%e2 = enum_make enum { @none: unit, @some: i32 } @none
```

Invalid:

```
%e = enum_make enum { @none: unit, @some: i32 } @missing, %v   // V517: no such variant
%e = enum_make enum { @none: unit, @some: i32 } @some           // V501: payload is missing
%e = enum_make enum { @none: unit, @some: i32 } @none, %v       // V501: payload-free variant
%e = enum_make enum { @none: unit, @some: i32 } @some, %c       // V502: %c is not i32
```

### 5.2 `enum_tag`

Syntax:

```
%r = enum_tag T %v
```

`T` is an enum type and `%v` has type `T`. The result type is `i32`.

Effects: none. Traps: none.

Semantics: returns the zero-based declaration index of the active variant. For
a default enum the tag is present and the read is total; for a niche enum the
read decodes the payload representation and traps T12 on an invalid
representation. The result is in `[0, number_of_variants - 1]`.

Verifier rules: V502 if `%v` is not `T`; V503 if the result type is not `i32`;
V304 for a malformed enum type. Valid:

```
%t = enum_tag enum { @none: unit, @some: i32 } %e
```

Invalid:

```
%t = enum_tag enum { @none: unit, @some: i32 } %e   // V503 if %t is declared i64
```

### 5.3 `enum_payload`

Syntax:

```
%r = enum_payload T %v, @variant
```

`T` is an enum type, `%v` has type `T`, and `@variant` is a variant of `T` with
a non-unit payload type. The result type is the variant payload type.

Effects: none. Traps: T12 (`invalid_enum`).

Semantics: checks the active tag of `%v`. If the tag equals the declaration
index of `@variant`, the payload is returned. Otherwise the instruction traps
T12 before producing a result. The instruction does not perform a memory access
and does not mutate anything. A payload-free variant is not a valid target
because its payload type is `unit`, which is not a first-class value; requesting
it is rejected with V312. A tag value outside the declared variant range is an
invalid enum value; a `load` that observes such a tag traps T12, and
`enum_payload` with a tag that is not the requested variant traps T12.

Verifier rules: V517 if `@variant` is not a variant of `T`; V312 if the variant
is payload-free; V502 if `%v` is not `T`; V503 if the result type is not the
variant payload type; V304 for a malformed enum type; V624 if the function's effect set does not contain `trap`. Valid:

```
%v = enum_payload enum { @none: unit, @some: i32 } %e, @some
```

Invalid:

```
%v = enum_payload enum { @none: unit, @some: i32 } %e, @none    // V312: payload-free variant
%v = enum_payload enum { @none: unit, @some: i32 } %e, @missing // V517: no such variant
```

A function that extracts a payload from a value whose tag is not statically
known must declare `trap`. The verifier does not prove that the tag equals the
requested variant; the T12 check remains in the semantics. An optimizer may
remove the check only with a translation-validation record that proves the tag
for every reachable execution.

## 6. Aggregate `select`

Syntax:

```
%r = select T %cond, %a, %b
```

`%cond` has type `i1`; `%a` and `%b` have type `T`; the result has type `T`. `T`
may be a struct, an enum, or an array, in addition to the scalar types accepted
by [instructions-scalar.md](instructions-scalar.md). `T` may not be `state`,
`cert`, `unit`, or `never`; `unit` and `never` are not first-class value types,
and `state` and `cert` are linear.

Effects: none. Traps: none.

Semantics: if `%cond` is `1`, the result is the value of `%a`; if `%cond` is
`0`, the result is the value of `%b`. Both operands are SSA values that are
already defined. The instruction does not read memory, does not inspect a
field, does not read an inactive enum payload, and does not skip the execution
of the unselected operand. For an aggregate, the result is a value copy of the
selected aggregate. A `load` of an aggregate that feeds the unselected operand
has already executed, with its effects and traps. This is the no-speculation
rule: a pass may not replace an aggregate `select` with a load of a field of
the selected arm, and may not sink a load into an arm.

Verifier rules: V501 if the operand count is not three; V502 if `%cond` is not
`i1` or an operand type is not `T`; V510 (`invalid_select_type`) if `T` is not a
first-class non-linear type; V503 if the result type is not `T`. Valid:

```
%c = icmp eq i32 %tag, %zero
%s = select struct { @x: i32, @y: i32 } %c, %s1, %s2
%e = select enum { @none: unit, @some: i32 } %c, %e1, %e2
%a = select array 4 i32 %c, %a1, %a2
```

Invalid:

```
%s = select struct { @x: state } %c, %s1, %s2   // V510 and V310: linear field
%u = select unit %c, %u1, %u2                  // V510: unit is not first-class
```

## 7. Tuple instructions

A tuple type `tuple<T1, ..., Tn>` has positional elements and the struct layout
of [type-system.md](type-system.md) section 7.4. Tuple instructions are pure
and total; they do not read memory and do not inspect padding.

**`tuple_make`** — `%r = tuple_make T %v1, ..., %vn`. `T` is a tuple type; the
operand count equals the tuple arity; each operand has the corresponding
element type; the result type is `T`. A zero-element tuple has no operands.
Verifier rules: V501 for a wrong operand count; V502 for an element type
mismatch; V503 for a wrong result type; V303 for a malformed tuple type.

**`tuple_extract`** — `%r = tuple_extract T %v, <index>`. `%v` has type `T`;
`<index>` is an integer literal in `[0, n)`; the result type is the element
type at that index. An out-of-range or non-literal index is rejected with
V516. Pure and total.

**`tuple_insert`** — `%r = tuple_insert T %v, <index>, %new`. `%v` has type
`T`, `<index>` is in `[0, n)`, and `%new` has the element type at that index;
the result type is `T`. An out-of-range index is rejected with V516. Pure and
total.

## 8. Niche enums and built-in sums

The enum instructions `enum_make`, `enum_tag`, and `enum_payload` accept a
niche enum of [type-system.md](type-system.md) section 7.5 and the built-in
sums `poll<T>` and `channel_result<T>` of section 2.9. The variant names of
`poll<T>` are `@pending` (payload-free) and `@ready` (payload `T`); the variant
names of `channel_result<T>` are `@closed` (payload-free) and `@value` (payload
`T`). `enum_make` for a payload-free variant has no payload operand;
`enum_payload` for a payload-free variant is rejected with V312.

For a niche enum, `enum_make` of the payload-free variant writes the least
invalid representation of the payload type and `enum_make` of a
payload-carrying variant writes the valid payload value. `enum_tag` decodes the
representation and traps T12 on an invalid representation; `enum_payload`
checks both the tag and the payload type and traps T12 on a mismatch. The
module feature `coda.v1.niche` is required for a niche enum; a built-in sum
requires the feature of its type (section 2.9). A malformed niche enum is
rejected with V304; a wrong variant name with V517; a wrong payload with V502
or V503; a missing `trap` effect for `enum_tag` on a niche enum or for
`enum_payload` is V624.

## 9. View and collection instructions

The view and collection types are defined in [type-system.md](type-system.md)
section 2.8. The pure view instructions are `slice_make`, `slice_len`,
`slice_addr`, `slice_sub`, `span_make`, `span_len`, `span_addr`, `span_sub`,
`vec_len`, `vec_capacity`, `vec_data`, `vec_slice`, `vec_slice_mut`,
`owned_span_len`, `owned_span_addr`, `owned_span_slice`, and `view_read`. The
stateful and releasing instructions are `vec_new`, `vec_release`, `vec_reserve`,
`vec_push`, `vec_pop`, `vec_clear`, `vec_truncate`, and `owned_span_release`.
The element loads and stores `slice_load`, `slice_store`, `span_load`, and
`span_store` are defined in [instructions-pointer.md](instructions-pointer.md).

**Construction and length.** `slice_make T_slice, %ptr, %len` produces
`T_slice`, which is `slice<T>` or `mut slice<T>`; `%ptr` has type `ptr<0>` and
`%len` has type `i64`. `span_make T_span, %ptr, %len` produces `span` or
`mut span`. A negative length is rejected by the producing operation or traps
T4. `slice_len`, `span_len`, `vec_len`, `vec_capacity`, and `owned_span_len`
return an `i64` non-negative length or capacity. `slice_addr`, `span_addr`,
`vec_data`, and `owned_span_addr` return the address as `ptr<0>` or `ptr<2>`
for `vec_data`. `slice_sub` and `span_sub` produce a view of the same
writeability for the subrange and trap T4 when the range is outside the source
length. `vec_slice` produces `slice<T>` and `vec_slice_mut` produces
`mut slice<T>`; both trap T4 on an out-of-range range. `owned_span_slice`
produces `mut span` for the whole buffer.

**Writeability and conversion.** `view_read T_dst %v` converts `mut slice<T>`
to `slice<T>` or `mut span` to `span`. The source must be writable and the
destination must be the corresponding read-only view; a mismatched or reversed
conversion is rejected with V502 or V506. The instruction is pure and total. A
store through a read-only view is rejected with V612; the store instructions
are in [instructions-pointer.md](instructions-pointer.md).

**Owned buffer operations.** `vec_new vec<T>, <capacity>, state %s0` allocates a
buffer with the given capacity and returns `(vec<T>, state)`; it has the `alloc`
effect and traps T18. `vec_release vec<T>, %v, state %s0` releases the buffer,
consumes the state, and returns the state; it has the `free` effect and traps
T11 or T18. `vec_reserve vec<T>, %v, %new_capacity, state %s0` grows the buffer
and returns `(vec<T>, state)`; it has `alloc` and traps T18. `vec_push vec<T>,
%v, %elem, state %s0` appends an element and returns `(vec<T>, state)`; it has
`alloc` and traps T18. `vec_pop vec<T>, %v, state %s0` removes and returns the
last element and the state; it traps T4 when the length is zero. `vec_clear`
removes all elements and returns the state; `vec_truncate` sets a shorter length
and traps T4 when the new length exceeds the current length. The owned buffer
operations require `coda.v1.collections`; `mut slice<T>` and `mut span` require
`coda.v1.mutable_views`. The frontend owns the source ownership and borrowing
obligations; Coda checks the runtime bounds, allocation, free, and writeability
traps.

**Verifier rules.** V501 for a wrong operand count; V502 for a wrong operand
type; V503 for a wrong result type; V506 for an invalid view conversion; V510
for a select type that is not first-class; V516 for an invalid tuple or view
index; V612 for a store through a read-only view; V624 for a missing `trap`
effect; V629 for a linear type in a view or collection; V639 for an exception
in a view or collection; V116 for a missing feature.

## 10. Verifier rule index

| Code | Name | Aggregate use |
| --- | --- | --- |
| V214 | `duplicate_field` | a struct field name is duplicated |
| V215 | `duplicate_variant` | an enum variant name is duplicated |
| V219 | `recursive_type_cycle` | a type alias cycle makes an aggregate recursive |
| V302 | `invalid_array_length` | an array length is negative, too large, or not an integer |
| V303 | `invalid_struct_type` | struct fields are malformed |
| V304 | `invalid_enum_type` | an enum has no variants or a malformed variant |
| V309 | `layout_overflow` | an aggregate size or offset overflows |
| V310 | `invalid_linear_type_placement` | `state` or `cert` appears in an aggregate |
| V312 | `invalid_unit_never_use` | `unit` or `never` is used where a value is required |
| V313 | `invalid_aggregate_field_type` | an aggregate field type is not first-class |
| V501 | `wrong_operand_count` | an instruction has the wrong operand count |
| V502 | `wrong_operand_type` | an operand type does not match the instruction |
| V503 | `invalid_result_type` | a result type is not valid for the instruction |
| V510 | `invalid_select_type` | a select type is not first-class non-linear |
| V516 | `invalid_aggregate_field_or_index` | a field, variant, or array index is invalid |
| V517 | `invalid_enum_variant` | an enum variant does not exist |
| V624 | `effect_signature_mismatch` | the function effect set does not cover the instruction's required `trap` effect |
| V625 | `effect_not_allowed_by_profile` | a non-volatile, non-MMIO effect token (such as `atomic`, `sync`, or `trace`) is not allowed by the memory or target profile |
| V629 | `linear_type_in_memory_or_aggregate` | `state` or `cert` is placed in an aggregate |
| V630 | `invalid_effect_row` | a row, variable, allowance, or operation is malformed |
| V631 | `effect_row_mismatch` | the declared row does not cover the instruction |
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
| V612 | `invalid_permission` | a store through a read-only view, or an access that lacks permission |
| V116 | `invalid_feature` | a required feature is not declared |
| V711 | `target_feature_mismatch` | a vector or range instruction requires an undeclared target feature |
| V720 | `unsupported_thread_model` | the target cannot support the declared thread model |
| V721 | `invalid_dynamic_linkage` | a dynamic import, export, relocation, or loader declaration is invalid |
| V722 | `unsupported_dynamic_linking` | the target cannot support dynamic linking |
| V723 | `unsupported_gc` | the target cannot support GC references |
| V724 | `unsupported_exceptions` | the target cannot support exception unwinding |
| V725 | `unsupported_feature_dispatch` | the target cannot support runtime feature detection |
| V726 | `invalid_unwind_abi` | the unwinding ABI or exception table is inconsistent |
| V727 | `invalid_thread_abi` | the thread entry or thread ABI is inconsistent |

## 11. Worked examples

### 8.1 Struct construction and update

```
fn @point(%a: i32, %b: i32) -> (struct { @x: i32, @y: i32 }) cc coda effects { } inline normal {
  ^entry(%a: i32, %b: i32):
    %p = struct_make struct { @x: i32, @y: i32 } %a, %b
    %x = struct_extract struct { @x: i32, @y: i32 } %p, @x
    %p2 = struct_insert struct { @x: i32, @y: i32 } %p, @y, %x
    return %p2
}
```

The function is pure and total. `%p2` has the original `@x` value and the new
`@y` value `%x`. The extracted `%x` is a copy; updating `%p` does not change it.

### 8.2 Array construction and extraction

```
fn @sum4(%v0: i32, %v1: i32, %v2: i32, %v3: i32) -> (i32) cc coda effects { } inline normal {
  ^entry(%v0: i32, %v1: i32, %v2: i32, %v3: i32):
    %a = array_make array 4 i32 %v0, %v1, %v2, %v3
    %e0 = array_extract array 4 i32 %a, 0
    %e1 = array_extract array 4 i32 %a, 1
    %e2 = array_extract array 4 i32 %a, 2
    %e3 = array_extract array 4 i32 %a, 3
    %s0 = add i32 %e0, %e1
    %s1 = add i32 %e2, %e3
    %s = add i32 %s0, %s1
    return %s
}
```

The indices are literals in `[0, 4)`. An index of `4` is rejected with V516 and
is not a runtime trap.

### 8.3 Enum construction, tag, and payload

```
fn @unwrap(%e: enum { @none: unit, @some: i32 }) -> (i32) cc coda effects { trap } inline normal {
  ^entry(%e: enum { @none: unit, @some: i32 }):
    %v = enum_payload enum { @none: unit, @some: i32 } %e, @some
    return %v
}
```

The function declares `trap` because `enum_payload` can trap T12 when the tag is
`@none`. A caller that first checks `enum_tag` can avoid the trap on the checked
path:

```
fn @checked_unwrap(%e0: enum { @none: unit, @some: i32 }) -> (i32) cc coda effects { trap } inline normal {
  ^entry(%e0: enum { @none: unit, @some: i32 }):
    %t = enum_tag enum { @none: unit, @some: i32 } %e0
    %z = const i32 1
    %c = icmp eq i32 %t, %z
    br %c, ^some(%e0), ^none(%e0)

  ^some(%e1: enum { @none: unit, @some: i32 }):
    %v = enum_payload enum { @none: unit, @some: i32 } %e1, @some
    return %v

  ^none(%e2: enum { @none: unit, @some: i32 }):
    %d = const i32 0
    return %d
}
```

The `enum_tag` result is `1` for `@some` and `0` for `@none` in declaration
order. The `enum_payload` still carries its T12 check; the verifier does not
remove it, and the branch only guarantees the tag on the `^some` path.

### 8.4 Aggregate select and no-speculation

```
fn @pick(%c: i1, %s1: struct { @x: i32 }, %s2: struct { @x: i32 })
    -> (struct { @x: i32 }) cc coda effects { } inline normal {
  ^entry(%c: i1, %s1: struct { @x: i32 }, %s2: struct { @x: i32 }):
    %s = select struct { @x: i32 } %c, %s1, %s2
    return %s
}
```

The function is pure and total. If `%s1` and `%s2` came from loads, both loads
have already executed before the `select`; the unselected load is not skipped.
A rewrite that moves a field load into the selected arm is not valid.

### 8.5 Negative aggregate examples

```
struct { @x: i32, @x: i32 }                     // V214: duplicate field
enum { @a: i32, @a: i32 }                       // V215: duplicate variant
enum { }                                        // V304: an enum needs at least one variant
array -1 i32                                    // V302: negative array length
array 4294967296 i32                            // V302: length exceeds u32
struct { @x: state }                            // V310 and V629: linear field
struct { @x: never }                            // V312: never field
array 2 unit                                    // V313: unit is not a first-class element
type @t = struct { @next: @t }                  // V219: recursive alias cycle
struct { @p: ptr<0> }                           // valid: recursion through a pointer is opaque
```

A recursive struct is expressed through a pointer:

```
type @node = struct { @value: i32, @next: ptr<2> }
```

`ptr<2>` is opaque and does not name the pointee type, so the alias `@node` does
not create a layout cycle. A direct `@next: @node` field would create an alias
cycle and is rejected with V219.
