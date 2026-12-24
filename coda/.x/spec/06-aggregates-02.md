# Aggregate instructions · 2

[← 06-aggregates](06-aggregates.md) · [Contents](README.md) · [07-control →](07-control.md)

[Extension proposal](contracts.md#extension-proposal) · “Wire v1” here denotes the proposed format · Part 2 of 2

## 9. View and collection instructions

The view and collection types are defined in [`03-types.md`](03-types.md)
section 2.8. The pure view instructions are `slice_make`, `slice_len`,
`slice_addr`, `slice_sub`, `span_make`, `span_len`, `span_addr`, `span_sub`,
`vec_len`, `vec_capacity`, `vec_data`, `vec_slice`, `vec_slice_mut`,
`owned_span_len`, `owned_span_addr`, `owned_span_slice`, and `view_read`. The
stateful and releasing instructions are `vec_new`, `vec_release`, `vec_reserve`,
`vec_push`, `vec_pop`, `vec_clear`, `vec_truncate`, and `owned_span_release`.
The element loads and stores `slice_load`, `slice_store`, `span_load`, and
`span_store` are defined in [`08-pointers.md`](08-pointers.md).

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
are in [`08-pointers.md`](08-pointers.md).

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
