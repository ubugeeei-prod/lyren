# Aggregate instructions

[← 05-scalar-02](05-scalar-02.md) · [Contents](README.md) · [06-aggregates-02 →](06-aggregates-02.md)

[Coda Wire alpha](contracts.md#extension-proposal) · “Wire v1” here denotes this proposal · Part 1 of 2

This chapter continues in the following files.

- [06 · 9. View and collection instructions](06-aggregates-02.md)

Status: normative Wire v1 instruction reference. This file is part of
[IR](02-modules.md). The authoritative list of mnemonics, types, effects, trap codes,
and verifier error codes is [`36-registry.md`](36-registry.md). The grammar
is in [`17-wire.md`](17-wire.md), the type system and layout are in
[`03-types.md`](03-types.md), and SSA and CFG rules are in
[`04-values.md`](04-values.md).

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
[`05-scalar.md`](05-scalar.md); the instruction is the same
instruction, and this file adds the aggregate type rules. Memory operations on
an aggregate are not aggregate instructions; they use `load` and `store` with
the aggregate type and are defined in
[`10-access.md`](10-access.md).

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

The layout algorithm is normative in [`03-types.md`](03-types.md). The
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
and places it first. A niche enum of [`03-types.md`](03-types.md) section
7.5 omits the tag and uses the payload layout; its payload-free variant is the
least invalid representation of the payload type. A representation that is
neither a valid payload value nor the niche value is an invalid enum value.

The [layout rules](https://github.com/ubugeeei-prod/lyren/blob/a12ed0e2/lyren/.x/spec/24-layout.md) of Lyren make `fin 0` empty
and give `fin 1` zero payload bytes. An adapter has to respect both when it
chooses a type here.

Construction in place: no instruction builds an aggregate directly in memory.
A lowering of [destination passing](https://github.com/ubugeeei-prod/lyren/blob/a12ed0e2/lyren/.x/spec/25-placement.md#destination-passing)
passes a pointer to the storage of the caller and stores each field.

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
by [`05-scalar.md`](05-scalar.md). `T` may not be `state`,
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
of [`03-types.md`](03-types.md) section 7.4. Tuple instructions are pure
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
niche enum of [`03-types.md`](03-types.md) section 7.5 and the built-in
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
