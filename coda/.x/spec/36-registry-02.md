# Coda Wire alpha registry · 2

[← 36-registry](36-registry.md) · [Contents](README.md) · [36-registry-03 →](36-registry-03.md)

[Coda Wire alpha](contracts.md#extension-proposal) · “Wire v1” here denotes this proposal · Part 2 of 4

## 5. Instruction set

The following is the complete v1 instruction set. Opcodes 0 through 101 are
the core instructions of sections 5.1 through 5.8; opcodes 102 through 226
are the v1 feature instructions of sections 5.9 through 5.16; opcodes 227
through 229 are the terminators `fail`, `throw`, and `resume_unwind`. The
"Results" column lists SSA result types; a dash means no result. A result
list in parentheses is a multi-result instruction. "State" in the operands
column means the instruction consumes a state token and produces a new state
token in its results. Every instruction has the following general form:

```
%r1, %r2 = mnemonic <type-or-attribute-operands> <value-operands>
```

### 5.1 Constants, addresses, and values

| Mnemonic | Operands | Results | Effects | Traps | Notes |
| --- | --- | --- | --- | --- | --- |
| `const` | type, literal | T | none | none | integer, float, or `null` pointer |
| `addr_of` | `@symbol` | `ptr<AS>` or `fn<...>` | none | none | symbol must be a global or function |
| `select` | `i1`, T, T | T | none | none | T is a first-class non-linear type |
| `bitcast` | T, value | T2 | none | none | same size; legal source/destination pairs in 5.5 |

### 5.2 Integer arithmetic and bit operations

All integer instructions operate on `i1`, `i8`, `i16`, `i32`, `i64`, or
`i128`, with both operands of the same type unless stated otherwise.

| Mnemonic | Operands | Results | Effects | Traps | Semantics |
| --- | --- | --- | --- | --- | --- |
| `add` | T, T | T | none | none | wrapping modulo 2^width |
| `sub` | T, T | T | none | none | wrapping modulo 2^width |
| `mul` | T, T | T | none | none | wrapping modulo 2^width |
| `udiv` | T, T | T | none | T1 | unsigned division; divisor 0 traps |
| `sdiv` | T, T | T | none | T1 | signed division toward zero; divisor 0 traps; INT_MIN / -1 is INT_MIN |
| `urem` | T, T | T | none | T1 | unsigned remainder; divisor 0 traps |
| `srem` | T, T | T | none | T1 | signed remainder; divisor 0 traps; INT_MIN / -1 leaves 0 |
| `shl` | T, T | T | none | none | left shift; count modulo width; result wraps |
| `lshr` | T, T | T | none | none | logical right shift; count modulo width |
| `ashr` | T, T | T | none | none | arithmetic right shift; count modulo width |
| `rotl` | T, T | T | none | none | rotate left; count modulo width |
| `rotr` | T, T | T | none | none | rotate right; count modulo width |
| `and` | T, T | T | none | none | bitwise AND |
| `or` | T, T | T | none | none | bitwise OR |
| `xor` | T, T | T | none | none | bitwise XOR |
| `not` | T | T | none | none | bitwise complement |
| `ctlz` | T | T | none | none | count leading zeros; zero input returns width |
| `cttz` | T | T | none | none | count trailing zeros; zero input returns width |
| `ctpop` | T | T | none | none | population count |
| `bitreverse` | T | T | none | none | reverse all bits |
| `bswap` | T | T | none | none | byte swap; T must have width 8, 16, 32, 64, or 128 |
| `umin` | T, T | T | none | none | unsigned minimum |
| `umax` | T, T | T | none | none | unsigned maximum |
| `smin` | T, T | T | none | none | signed minimum |
| `smax` | T, T | T | none | none | signed maximum |
| `uadd_with_overflow` | T, T | `(T, i1)` | none | none | unsigned wrapping result and overflow flag |
| `sadd_with_overflow` | T, T | `(T, i1)` | none | none | signed wrapping result and overflow flag |
| `usub_with_overflow` | T, T | `(T, i1)` | none | none | unsigned wrapping result and overflow flag |
| `ssub_with_overflow` | T, T | `(T, i1)` | none | none | signed wrapping result and overflow flag |
| `umul_with_overflow` | T, T | `(T, i1)` | none | none | unsigned wrapping result and overflow flag |
| `smul_with_overflow` | T, T | `(T, i1)` | none | none | signed wrapping result and overflow flag |
| `icmp` | predicate, T, T | `i1` | none | none | predicates in 5.4 |
| `select` | `i1`, T, T | T | none | none | listed in 5.1 |

### 5.3 Floating-point arithmetic and conversion

All floating-point instructions operate on `f16`, `f32`, or `f64`, with
both operands of the same type unless stated otherwise. All operations
use IEEE 754 semantics with round-to-nearest-even. An arithmetic NaN
result is the positive quiet NaN with only the high fraction bit set
(ADR-076). `fneg`, `fabs`, and `copysign` change the sign bit only.

| Mnemonic | Operands | Results | Effects | Traps | Semantics |
| --- | --- | --- | --- | --- | --- |
| `fadd` | T, T | T | none | none | IEEE addition |
| `fsub` | T, T | T | none | none | IEEE subtraction |
| `fmul` | T, T | T | none | none | IEEE multiplication |
| `fdiv` | T, T | T | none | none | IEEE division |
| `frem` | T, T | T | none | none | IEEE remainder |
| `fneg` | T | T | none | none | sign-bit negation |
| `fabs` | T | T | none | none | absolute value |
| `copysign` | T, T | T | none | none | magnitude of first, sign of second |
| `fma` | T, T, T | T | none | none | fused multiply-add |
| `fsqrt` | T | T | none | none | IEEE square root |
| `fceil` | T | T | none | none | IEEE ceiling |
| `ffloor` | T | T | none | none | IEEE floor |
| `ftrunc` | T | T | none | none | IEEE truncation toward zero |
| `froundeven` | T | T | none | none | IEEE round to nearest-even |
| `fcmp` | predicate, T, T | `i1` | none | none | predicates in 5.4 |
| `fptrunc` | T2, T1 | T1 | none | none | T2 is a wider float; T1 is narrower |
| `fpext` | T1, T2 | T2 | none | none | T1 is a narrower float; T2 is wider |
| `fptoui` | T, integer | integer | none | T13 | out-of-range or NaN traps |
| `fptosi` | T, integer | integer | none | T13 | out-of-range or NaN traps |
| `uitofp` | integer, T | T | none | none | exact conversion or round-to-nearest-even |
| `sitofp` | integer, T | T | none | none | exact conversion or round-to-nearest-even |

### 5.4 Comparison predicates

`icmp` predicates:

`eq`, `ne`, `ult`, `ule`, `ugt`, `uge`, `slt`, `sle`, `sgt`, `sge`.

For `i1` and other integers, all ten predicates are legal. For pointer
comparison, only `eq` and `ne` are legal. A pointer ordering comparison
is rejected with V507.

`fcmp` predicates:

`oeq`, `one`, `olt`, `ole`, `ogt`, `oge`, `ord`, `uno`, `ueq`, `une`,
`ult`, `ule`, `ugt`, `uge`.

The `o` predicates are false for NaN; the `u` predicates are true for
NaN; `ord` is true when neither operand is NaN; `uno` is true when
either operand is NaN.

### 5.5 Conversions

| Mnemonic | Operands | Results | Conditions | Traps |
| --- | --- | --- | --- | --- |
| `trunc` | larger integer, smaller integer | smaller integer | source wider than destination | none |
| `zext` | smaller integer, larger integer | larger integer | destination wider | none |
| `sext` | smaller integer, larger integer | larger integer | destination wider | none |
| `fptrunc` | wider float, narrower float | narrower float | source wider | none |
| `fpext` | narrower float, wider float | wider float | destination wider | none |
| `fptoui` | float, integer | integer | float to unsigned integer | T13 |
| `fptosi` | float, integer | integer | float to signed integer | T13 |
| `uitofp` | integer, float | float | unsigned integer to float | none |
| `sitofp` | integer, float | float | signed integer to float | none |
| `bitcast` | T, T2 | T2 | same size; legal pairs below | none |
| `ptrtoint` | `ptr<AS>`, integer | integer | pointer width equals integer width | none |
| `inttoptr` | integer, `ptr<AS>` | `ptr<AS>` | pointer width equals integer width | none |
| `addrspacecast` | `ptr<AS1>`, `ptr<AS2>` | `ptr<AS2>` | both address spaces declared; target allows the cast | T8 |
| `ptr_add` | `ptr<AS>`, `i64` | `ptr<AS>` | offset is signed bytes | T2, T4 |
| `ptr_sub` | `ptr<AS>`, `i64` | `ptr<AS>` | offset is signed bytes | T2, T4 |
| `ptr_diff` | `ptr<AS>`, `ptr<AS>` | `i64` | both pointers have the same live origin | T8 |

`bitcast` legal pairs:

- integer of width N to integer of width N (identity bitcast);
- `f16` to `i16` and back;
- `f32` to `i32` and back;
- `f64` to `i64` and back;
- `ptr<AS>` to `ptr<AS>` (identity);
- `fn<...>` to `ptr<AS>` and back when the target uses a function
  address space; the target descriptor must declare the mapping.

A `bitcast` that changes size, a pointer bitcast across address spaces,
or a bitcast involving `state`, `cert`, `never`, or `unit` is rejected.

### 5.6 Aggregate operations

| Mnemonic | Operands | Results | Effects | Traps | Semantics |
| --- | --- | --- | --- | --- | --- |
| `struct_make` | type, fields | struct type | none | none | construct a struct value |
| `struct_extract` | type, value, field | field type | none | none | read a field |
| `struct_insert` | type, value, field, field value | struct type | none | none | replace a field |
| `array_make` | array type, elements | array type | none | none | construct an array value |
| `array_extract` | array type, value, integer literal | element type | none | none | constant index; index must be < N |
| `array_insert` | array type, value, integer literal, element | array type | none | none | constant index; index must be < N |
| `enum_make` | enum type, variant, payload | enum type | none | none | construct an enum value |
| `enum_tag` | enum type, value | `i32` | none | none | zero-based variant index |
| `enum_payload` | enum type, value, variant | payload type | none | T12 | traps if the current tag is not the requested variant |

`array_make` and `array_insert` take exactly `N` elements for an array
of length `N`. `array_extract` and `array_insert` use an integer literal
index, not a dynamic SSA value. Dynamic indexing is performed through a
pointer obtained by `ptr_add` on the array's memory address.

### 5.7 Memory operations

Every memory operation in this section consumes exactly one `state`
operand and produces exactly one `state` result, except `cert_disjoint`,
`state_split`, `state_split_sync`, and `state_merge` as noted.

| Mnemonic | Operands | Results | Effects | Traps | Semantics |
| --- | --- | --- | --- | --- | --- |
| `alloc` | result pointer type, `i64` size, align literal, kind, state | `(ptr<AS>, state)` | `alloc` | T2, T4, T6, T18 | allocate a fresh origin; size > 0; align power of two; kind in 5.7.1 |
| `free` | pointer, state | state | `free` | T8, T10, T11, T6 | destroy the matching allocation; `free(null)` is T11, and invalid or double free traps |
| `load` | type, pointer, align literal, state, optional `volatile`/`mmio` | `(T, state)` | `read` plus `volatile`/`mmio` if set | T4, T5, T6, T7, T8, T9, T12, T13, T16 | checked load; uninitialized/out-of-bounds/alignment/permission and invalid-representation traps |
| `store` | type, value, pointer, align literal, state, optional `volatile`/`mmio` | state | `write` plus `volatile`/`mmio` if set | T4, T5, T6, T8, T9, T13, T16 | checked store; value must be encodable |
| `copy` | dest pointer, source pointer, `i64` length, align literal, overlap literal, state | state | `read`, `write` | T4, T5, T6, T7, T8, T9, T21 | copy bytes; overlap false traps on overlap |
| `fill` | dest pointer, `i8` byte, `i64` length, align literal, state | state | `write` | T4, T5, T6, T8, T9 | fill bytes |
| `atomic_load` | type, pointer, ordering, align literal, state | `(T, state)` | `atomic`, `read` | T4, T5, T6, T8, T9, T14 | atomic load; T is i8/i16/i32/i64/i128 or ptr |
| `atomic_store` | type, value, pointer, ordering, align literal, state | state | `atomic`, `write` | T4, T5, T6, T8, T9, T14 | atomic store; same T set |
| `atomic_rmw` | operation, type, value, pointer, ordering, align literal, state | `(T, state)` | `atomic`, `read`, `write` | T4, T5, T6, T8, T9, T14 | atomic read-modify-write; operations in 5.7.2 |
| `cmpxchg` | type, expected, replacement, pointer, success ordering, failure ordering, align literal, state | `(T, i1, state)` | `atomic`, `read`, `write` | T4, T5, T6, T8, T9, T14 | compare-and-swap; returns old value and success flag |
| `fence` | ordering, state | state | `atomic`, `sync` | none | memory fence |
| `trace` | event id literal, state | state | `trace` | none | emit an external trace event |
| `cert_disjoint` | pointer a, `i64` length a, pointer b, `i64` length b | `cert` | none | none | produce a disjointness certificate; verifier checks it |
| `state_split` | state, cert | `(state, state)` | `sync` | none | split state after a verified disjointness certificate; partition `write`, `atomic`, `volatile`, and `mmio` grants by the certified ranges and duplicate `read` grants; no runtime trap |
| `state_split_sync` | state, sync symbol | `(state, state)` | `sync` | T15 | split state under a declared synchronization protocol; both results inherit the input grants; T15 is only a violation of the protocol the interpreter models |
| `state_merge` | state a, state b | state | `sync` | T15 | merge two states; union the grants of a matching split or sync; a control-flow join intersects; identical grants merge idempotently; non-identical overlapping grants are V606/T15 |

#### 5.7.1 Allocation kinds

`alloc` kind is one of:

- `heap`: an explicit heap allocation; `free` is required.
- `arena`: an allocation from a caller-provided arena; `free` is
  required to release the arena-owned object. The arena context is
  created, selected, and reset by an external runtime contract, not by a
  core opcode.
- `stack`: an allocation with automatic lifetime ending at function
  return; `free` on a stack allocation is rejected. A lexical-scope stack
  value is lowered by function outlining or by an explicit `free` of a
  heap or arena allocation.

The target descriptor may restrict which address spaces support which
allocation kinds. An allocation in an address space that does not support
the kind is rejected with V607 or V706.

#### 5.7.2 Atomic read-modify-write operations

`atomic_rmw` operations are:

`add`, `sub`, `and`, `or`, `xor`, `xchg`, `min`, `max`, `umin`, `umax`.

`add`, `sub`, `and`, `or`, `xor`, `min`, `max`, `umin`, `umax` operate
on `i8`, `i16`, `i32`, `i64`, and `i128`. `xchg` operates on those
integer types and on `ptr<AS>`. `min`, `max`, `umin`, `umax` have the
signed or unsigned interpretation named by the operation. All atomic
operations require an address aligned to the access size.

#### 5.7.3 Memory model summary

Authority is a set of grants. A grant is a triple
`(origin, [lo, hi), atom)`, where the atom is `read`, `write`, `atomic`,
`volatile`, `mmio`, or `execute`. The state token carries the current
grant set. The initial authority covers the whole origin range:

| Origin kind | Initial authority |
| --- | --- |
| `heap`, `arena`, `stack` | `read`, `write`, `atomic`, `volatile` |
| mutable `global` | `read`, `write`, `atomic`, `volatile` |
| `constant` global and constant data | `read` |
| function code | `execute` |
| `thread_local` | `read`, `write`, `atomic`, `volatile` |
| external mapping | the authority declared by the external contract |
| device mapping | `mmio`, the access direction, and `volatile` when the device contract declares volatile access |

The memory profile's `allow_atomics` and `allow_volatile` flags still
control whether the `atomic` and `volatile` effects are permitted; the
initial grant does not replace the profile check.

`state_split` partitions the `write`, `atomic`, `volatile`, and `mmio`
grants of the input state according to the two certified ranges. For each
such grant, the first result receives the part that intersects the first
certified range and the second result receives the remainder; the parts
are disjoint and their union is the original grant. `read` grants may be
duplicated. `state_split_sync` keeps the input grants in both results
under the declared protocol. `state_merge` of the two results of a
matching split or sync produces the union of the grant sets; identical
grants merge idempotently, and overlapping grants that are not the same
grant are rejected with V606 and trap with T15 if reached at run time. A
control-flow join intersects the grant sets of the incoming edges.
Neither a merge nor a join can mint authority.

`state_split` has no runtime trap: its certificate is a static proof with
no runtime representation. `state_split_sync` traps with T15 only when
the reference interpreter observes a violation of the protocol it models;
a run that depends on an unmodeled protocol is
`Inconclusive(unsupported_model)`. `cert_disjoint` is a runtime
disjointness certificate over live origins and ranges, not a source proof
term.

`free` requires a `write` grant over the full extent and the owner
capability; there is no `free` permission atom. `free(null)` is T11.

### 5.8 Control instructions

Terminators are listed in section 6. Non-terminator control instructions
are:

| Mnemonic | Operands | Results | Effects | Traps | Semantics |
| --- | --- | --- | --- | --- | --- |
| `call` | callee symbol, arguments | callee results | callee effects | callee traps | direct call |
| `call_indirect` | function reference, arguments | callee results | callee effects | callee traps, T13, T8 | indirect call; signature must match |

`call` and `call_indirect` are ordinary instructions. They may return
multiple values. A call to a function with state effects consumes one
state argument and produces one state result, in the positions fixed by
the signature.

### 5.9 Wide, `f128`, and range instructions

The integer, bit, comparison, overflow-result, and conversion instructions
of sections 5.2 through 5.5 accept `int<N>` and `uint<N>` for every width
from 1 through 65,535. `int<N>` and `uint<N>` fix the signedness of the
signed predicates and signed division forms. `f128` is accepted by every
floating-point instruction and conversion that accepts `f16`, `f32`, or
`f64`. `fin<N>` and `range<T, L, H>` are accepted by the integer
arithmetic, comparison, and conversion instructions with checked range
semantics: an out-of-range result traps T2, a range conversion traps T13,
and an invalid range representation on load or store traps T13. A
floating-point arithmetic, comparison, or conversion instruction may carry
the optional `fast { nnan, ninf, nsz, arcp, contract, reassoc, afn }`
attribute when `coda.v1.fastmath` is declared. Two instructions are new:

| Opcode | Mnemonic | Operands and results | Effects | Traps |
| ---: | --- | --- | --- | --- |
| 193 | `range_from_int` | range type, base value -> range value | none | T13 |
| 194 | `range_to_int` | range type, range value -> base value | none | none |

### 5.10 Vector and mask instructions

The vector and mask types of section 3.1 are operated on only by the
instructions below and the vector memory instructions. A lane index is a
static lane index where the instruction takes one; a dynamic lane index is
not part of v1. A floating-point vector instruction may carry the fast-math
attribute. The lane count is 1 through 65,535 and the total vector bit
width is at most 65,536.

| Opcode | Mnemonic | Operands and results | Effects | Traps |
| ---: | --- | --- | --- | --- |
| 156 | `v_splat` | vector type, lane value -> vector | none | none |
| 157 | `v_load` | vector type, pointer, state -> vector, state | `read` | T4, T5, T7, T8, T9 |
| 158 | `v_store` | vector type, vector, pointer, state -> state | `write` | T4, T5, T6, T8, T9 |
| 159 | `v_load_unaligned` | as `v_load`, alignment 1 | `read` | T4, T7, T8, T9 |
| 160 | `v_store_unaligned` | as `v_store`, alignment 1 | `write` | T4, T6, T8, T9 |
| 161 | `v_load_masked` | vector type, mask, pointer, state -> vector, state | `read` | T4, T5, T7, T8, T9 |
| 162 | `v_store_tail` | vector type, vector, pointer, count, state -> state | `write` | T4, T5, T6, T8, T9 |
| 163 | `v_mask_from_count` | lane count, count -> mask | none | T4 |
| 164-173 | `v_eq`, `v_ne`, `v_lt`, `v_le`, `v_gt`, `v_ge`, `v_ult`, `v_ule`, `v_ugt`, `v_uge` | vector type, vector, vector -> mask | none | none |
| 174 | `v_select` | vector type, mask, vector, vector -> vector | none | none |
| 175 | `v_count_true` | mask -> `i64` | none | none |
| 176-177 | `v_any`, `v_all` | mask -> `i1` | none | none |
| 178-183 | `v_add`, `v_sub`, `v_mul`, `v_and`, `v_or`, `v_xor` | vector type, vector, vector -> vector | none | none |
| 184 | `v_shuffle` | vector type, vector, vector, static indices -> vector | none | none |
| 185 | `v_reduce` | reduction operation, lane type, vector -> lane | none | none |
| 186 | `v_cast` | conversion kind, source and destination vector types, vector -> vector | none | T13 |
| 187-188 | `v_lane_extract`, `v_lane_insert` | vector type, vector, static index, optional lane -> lane or vector | none | none |
| 189-192 | `mask_and`, `mask_or`, `mask_xor`, `mask_not` | mask, mask (or mask) -> mask | none | none |

The reduction operations are `add`, `mul`, `and`, `or`, `xor`, `min`, and
`max`. A reduction folds lanes in increasing index order with one rounding
after each step and does not reassociate or fuse unless the instruction
carries the fast-math attribute. The vector conversion kinds are the kinds of
section 5.5. `v_cast` that narrows and can trap traps T13 before producing
any result.

### 5.11 View, collection, and tuple instructions

The view and collection types of section 3.1 are first-class. `slice<T>`,
`span`, and `owned_span` are read-only unless the type is `mut`. The pure
view instructions have no state operand and no effect; the owned-buffer
operations consume and produce the state.

| Opcode | Mnemonic | Operands and results | Effects | Traps |
| ---: | --- | --- | --- | --- |
| 195 | `slice_make` | slice type, `ptr<0>`, `i64` -> slice | none | T4 |
| 196 | `slice_len` | slice -> `i64` | none | none |
| 197 | `slice_addr` | slice -> `ptr<0>` | none | none |
| 198 | `slice_sub` | slice type, slice, start, length -> slice | none | T4 |
| 199 | `slice_load` | element type, slice, index, state -> element, state | `read` | T4, T5, T7, T8, T9, T13 |
| 200 | `slice_store` | element type, mutable slice, index, value, state -> state | `write` | T4, T5, T6, T8, T9 |
| 201 | `span_make` | span type, `ptr<0>`, `i64` -> span | none | T4 |
| 202 | `span_len` | span -> `i64` | none | none |
| 203 | `span_addr` | span -> `ptr<0>` | none | none |
| 204 | `span_sub` | span type, span, offset, length -> span | none | T4 |
| 205 | `span_load` | element type, span, byte offset, state -> element, state | `read` | T4, T5, T7, T8, T9, T13 |
| 206 | `span_store` | element type, mutable span, byte offset, value, state -> state | `write` | T4, T5, T6, T8, T9 |
| 207 | `vec_new` | vec type, capacity, state -> vec, state | `alloc` | T18 |
| 208 | `vec_release` | vec type, vec, state -> state | `free` | T11, T18 |
| 209 | `vec_len` | vec -> `i64` | none | none |
| 210 | `vec_capacity` | vec -> `i64` | none | none |
| 211 | `vec_data` | vec -> `ptr<2>` | none | none |
| 212 | `vec_reserve` | vec type, vec, new capacity, state -> vec, state | `alloc` | T18 |
| 213 | `vec_push` | vec type, vec, element, state -> vec, state | `alloc` | T18 |
| 214 | `vec_pop` | vec type, vec, state -> element, state | none | T4 |
| 215 | `vec_clear` | vec type, vec, state -> state | none | none |
| 216 | `vec_truncate` | vec type, vec, new length, state -> state | none | T4 |
| 217 | `vec_slice` | vec type, vec, start, length -> slice | none | T4 |
| 218 | `vec_slice_mut` | vec type, vec, start, length -> mutable slice | none | T4 |
| 219 | `owned_span_release` | owned span, state -> state | `free` | T11, T18 |
| 220 | `owned_span_len` | owned span -> `i64` | none | none |
| 221 | `owned_span_addr` | owned span -> `ptr<0>` | none | none |
| 222 | `owned_span_slice` | owned span -> mutable span | none | none |
| 223 | `tuple_make` | tuple type, elements -> tuple | none | none |
| 224 | `tuple_extract` | tuple type, tuple, index -> element | none | none |
| 225 | `tuple_insert` | tuple type, tuple, index, element -> tuple | none | none |
| 226 | `view_read` | read-only view type, mutable view -> view | none | none |

### 5.12 Thread, channel, blocking, and TLS instructions

The state token is per thread. A thread's state is created by
`state_split`/`state_split_sync` and passed to `thread_spawn`; a join, await,
or race merges the child state. Address space 6 is thread-local.

| Opcode | Mnemonic | Operands and results | Effects | Traps |
| ---: | --- | --- | --- | --- |
| 102 | `thread_spawn` | entry function, child state, state -> thread handle, state | `sync`, `alloc` | T18, T24 |
| 103 | `thread_join` | thread handle, state -> result, state | `sync`, `blocking`, child row | T15, T24, child traps |
| 104 | `thread_await` | thread handle, state -> result, state | `sync`, `blocking`, `async`, child row | T15, T24, child traps |
| 105 | `thread_race` | two thread handles, state -> result, state | `sync`, `blocking`, both child rows | T15, T24, both child traps |
| 106 | `thread_detach` | thread handle, state -> state | `sync` | T24 |
| 107 | `thread_yield` | state -> state | `sync` | none |
| 108 | `blocking_point` | state -> state | `blocking` | none |
| 109 | `channel_new` | capacity, state -> channel, state | `alloc`, `sync` | T18, T25 |
| 110 | `channel_send` | channel, value, state -> state | `sync`, `blocking` | T25 |
| 111 | `channel_try_send` | channel, value, state -> flag, state | `sync` | T25 |
| 112 | `channel_recv` | channel, state -> channel result, state | `sync`, `blocking` | T25 |
| 113 | `channel_try_recv` | channel, state -> channel result, state | `sync` | T25 |
| 114 | `channel_close` | channel, state -> state | `sync` | T25 |
| 154 | `tls_get` | thread-local symbol, state -> `ptr<6>`, state | `read` | T8, T6 |
| 155 | `tls_set` | thread-local symbol, value, state -> state | `write` | T8, T6, T13 |

A send happens-before the corresponding receive. A blocking send, receive,
join, await, race, or `blocking_point` contributes `blocking`; a `no_block`
allowance rejects a blocking call. A channel element type must be
first-class and non-linear.

### 5.13 Async, future, task, and cancellation instructions

`future<R, T>` is a one-owner linear handle; `future_poll` consumes and
returns it and passes the state through the body. `suspend` is the
suspension point; no linear value other than the state may be live across
it. Cancellation commits at a suspension point or `cancel_checkpoint` and
runs cleanup in reverse acquisition order.

| Opcode | Mnemonic | Operands and results | Effects | Traps |
| ---: | --- | --- | --- | --- |
| 115 | `future_new` | body function, captured non-linear arguments, state -> future, state | `alloc`, `async` | T18, T26 |
| 116 | `future_poll` | future, waker, state -> poll, future, state | `async`, body row | body traps, T26 |
| 117 | `future_take` | future, state -> result, state | `async` | T26 |
| 118 | `future_waker` | future, state -> waker, state | `async` | none |
| 119 | `wake` | waker, state -> state | `async` | none |
| 120 | `future_cancel` | future, state -> flag, state | `async` | T26 |
| 121 | `future_drop` | future, state -> state | `async` | T26 |
| 122 | `future_submit` | future, state -> task, state | `async`, `sync`, `alloc` | T18, T26 |
| 123 | `task_await` | task, state -> result, state | `async`, `blocking`, task row | task traps, T26 |
| 124 | `task_cancel` | task, state -> flag, state | `async` | T26 |
| 125 | `task_drop` | task, state -> state | `async` | T26 |
| 126 | `suspend` | state -> state | `async` | none |
| 127 | `cancel_checkpoint` | state -> state | `async` | none |

### 5.14 Handler, failure, and exception instructions

`handler<H>` is a linear handler value for a closed row `H`.
`handler_install` consumes it and returns a linear `handler_scope`;
`handler_remove` consumes the scope and runs cleanup. `perform` invokes the
nearest handler with the operation arguments and a one-shot
`cont<A, B>`. `fail<T>` is a recoverable control operation; `try`
discharges it. `throw` and `try_exc` are the exception mechanism.
`resume_unwind` resumes an unwind from a landing pad.

| Opcode | Mnemonic | Operands and results | Effects | Traps |
| ---: | --- | --- | --- | --- |
| 128 | `handler_new` | handler implementation -> handler | none | none |
| 129 | `handler_install` | handler, state -> handler scope, state | `handler` | none |
| 130 | `handler_remove` | handler scope, state -> state | `handler` | cleanup control effects |
| 131 | `perform` | operation, arguments, state -> results, state | `handler`, operation item | T28 |
| 132 | `resume` | continuation, value, state -> results, state | `handler` | T27 |
| 133 | `abort` | continuation, value, state -> results, state | `handler` | T27 |
| 134 | `try` | callee, arguments, failure handler, state -> results, state | residual callee row, handler row | residual callee traps, handler traps |
| 135 | `try_exc` | callee, arguments, exception handler, state -> results, state | residual callee row, handler row | residual callee traps, handler traps, T29 |
| 136 | `exception_tag` | exception -> `i32` | none | T29 |
| 137 | `exception_payload` | type, exception -> payload | none | T29 |
| 138 | `landingpad` | state -> exception, state | none | none |
| 227 | `fail` (terminator) | type, value, optional state | `fail` | none |
| 228 | `throw` (terminator) | exception tag, value, optional state | `throw` | none |
| 229 | `resume_unwind` (terminator) | exception, optional state | `throw` | none |

A `perform` with no installed handler and no matching residual row traps
T28. A continuation used after its handler is removed traps T27. A clause
must consume its continuation exactly once (V634). `landingpad` is only the
entry of a handler function or a function-level `unwind ^pad` block. A
function-level pad runs cleanup and ends with `resume_unwind` or a normal
return. An exception object is owned by the unwinding runtime for the
dynamic extent of the catching handler; an uncaught exception and an
uncaught failure are distinct termination outcomes, not T-codes.

### 5.15 Recoverable allocation, GC, and state region instructions

`alloc` remains terminal on exhaustion (T18); `alloc_try` returns a success
flag and does not trap T18. GC references are non-linear and are rooted and
barriered explicitly. A region token is a linear state token restricted to
the region's origins.

| Opcode | Mnemonic | Operands and results | Effects | Traps |
| ---: | --- | --- | --- | --- |
| 143 | `alloc_try` | result pointer type, size, align, kind, state -> pointer, flag, state | `alloc` | T2, T4, T6 |
| 144 | `gc_alloc` | gc type, size, align, state -> gc reference, state | `alloc`, `gc` | T2, T4, T6, T18 |
| 145 | `gc_root` | stack slot, state -> state | `gc` | T8, T6 |
| 146 | `gc_unroot` | stack slot, state -> state | `gc` | T8, T6 |
| 147 | `gc_barrier` | GC object, GC reference, state -> state | `gc` | T30 |
| 148 | `gc_collect` | state -> state | `gc` | none |
| 149 | `gc_safepoint` | state -> state | `gc` | none |
| 150 | `region_create` | region, pointer, length, state -> region token, state | `region` | T4, T8 |
| 151 | `region_split` | region token, certificate -> two region tokens | `region`, `sync` | none |
| 152 | `region_merge` | two region tokens -> region token | `region`, `sync` | T15 |
| 153 | `region_join` | region token, state -> state | `region` | T15 |

`gc_barrier` is required after a GC-reference store into a GC origin in the
same block with no intervening safepoint. A collection requires all threads
to reach a safepoint or be stopped. A collected origin traps T8 on use. A
region access outside the region is V612 or V641. A local region effect is
discharged when its token is created and joined within one function.

### 5.16 Dynamic linking, feature dispatch, and core debug

`dynamic_load`, `dynamic_resolve`, and `dynamic_unload` have the `dynamic`
and `external` effects and trap T32. A resolved symbol is an external
origin declared by the loader contract. `feature_test` is pure and returns
`i1`. Core debug records have no effect, no instruction, and no trap; they
are declared in section 9 and checked with V644.

| Opcode | Mnemonic | Operands and results | Effects | Traps |
| ---: | --- | --- | --- | --- |
| 139 | `dynamic_load` | library, state -> module handle, state | `dynamic`, `external` | T32 |
| 140 | `dynamic_resolve` | module handle, symbol, state -> pointer, state | `dynamic`, `external` | T32 |
| 141 | `dynamic_unload` | module handle, state -> state | `dynamic`, `external` | T32 |
| 142 | `feature_test` | feature -> `i1` | none | none |

## 6. Terminators

Every basic block ends with exactly one terminator. The following is the
complete terminator set:

| Terminator | Syntax | Effects | Traps | Semantics |
| --- | --- | --- | --- | --- |
| `br` | `br %cond, ^then(args), ^else(args)` | none | none | conditional branch; `%cond` is `i1`; only the selected edge executes |
| `jmp` | `jmp ^target(args)` | none | none | unconditional branch |
| `switch` | `switch iN %v, default ^d(args), case C1 ^a(args), ...` | none | none | switch on an integer; cases are unique constants; default is required |
| `return` | `return args` | none | none | return values matching the function signature |
| `trap` | `trap T<code>, state %s` or `trap T<code>` | `trap` | T<code> | unconditional trap; consumes state if present |
| `unreachable` | `unreachable, state %s` or `unreachable` | `trap` | T0 | always traps with T0; consumes state if present |
| `diverge` | `diverge, state %s` or `diverge` | `diverge` | none | never returns; consumes state if present |
| `tailcall` | `tailcall @callee(args)` | callee effects | callee traps | tail call; no state or results after the terminator |
| `tailcall_indirect` | `tailcall_indirect %fn(args)` | callee effects | callee traps, T8, T13 | indirect tail call; signature must match |
| `fail` | `fail T, %value, state %s` or `fail T, %value` | `fail` | none | raise a recoverable failure of type `T`; consumes state if present |
| `throw` | `throw @tag, %value, state %s` or `throw @tag, %value` | `throw` | none | raise an exception of the declared tag; consumes state if present |
| `resume_unwind` | `resume_unwind %e, state %s` or `resume_unwind %e` | `throw` | none | resume an unwind from a landing pad; consumes state if present |

Branch and switch edge arguments are matched by position against the
successor's block parameters. All edge operands are evaluated
simultaneously before any successor block parameter is assigned. A
branch that carries a state token passes it to every successor edge
exclusively; the verifier treats the two edge uses as mutually exclusive
uses of one linear state. The state is not duplicated at run time.

## 7. Trap codes

Trap codes are a closed set. The verifier checks the code is listed. A trap is
one observable outcome, and its code is a diagnostic: the reference interpreter
reports it, a target may, and no program can depend on it (ADR-071). A
trap occurs before any mutation caused by the trapping instruction.

| Code | Name | Meaning |
| --- | --- | --- |
| T0 | `unreachable` | executed an unreachable terminator |
| T1 | `div_zero` | integer division or remainder by zero |
| T2 | `overflow` | result outside a range type, pointer arithmetic overflow, allocation size overflow |
| T3 | `shift_range` | shift amount on a range type is at least the width of its base type |
| T4 | `bounds` | access outside the live allocation or out of bounds |
| T5 | `alignment` | access alignment is less than required |
| T6 | `permission` | access lacks the required permission |
| T7 | `uninitialized` | access reads an uninitialized byte |
| T8 | `invalid_pointer` | pointer has no live origin or is invalid for the access |
| T9 | `null_deref` | null pointer dereference |
| T10 | `double_free` | free of an already-freed allocation |
| T11 | `invalid_free` | free of null or of a pointer that is not an allocation owner |
| T12 | `invalid_enum` | enum payload extraction with the wrong tag |
| T13 | `invalid_conversion` | out-of-range or NaN numeric conversion; unencodable value |
| T14 | `atomic_violation` | invalid atomic ordering, type, or operation at run time |
| T15 | `sync_violation` | violation of a modeled synchronization protocol, or a merge of overlapping grants that are not the same grant |
| T16 | `mmio_fault` | MMIO or volatile access fault |
| T17 | `external_failure` | external call reported failure |
| T18 | `resource_exhausted` | allocation, arena, or resource budget exhausted |
| T19 | `stack_overflow` | native stack limit exceeded |
| T20 | `fuel_exhausted` | bounded execution fuel exhausted |
| T21 | `overlap` | copy with `overlap false` observed overlapping ranges |
| T22 | `invalid_operation` | operation not valid for the target or value |
| T23 | `invalid_state` | invalid state token use at run time, not a `state_split` certificate mismatch |
| T24 | `thread_error` | invalid thread handle or thread operation |
| T25 | `channel_error` | invalid channel operation, including a send on a closed channel |
| T26 | `future_error` | invalid future or task operation, including take or await on a non-ready handle |
| T27 | `continuation_error` | invalid continuation operation, including use after handler removal |
| T28 | `unhandled_operation` | a `perform` has no installed handler |
| T29 | `exception_error` | invalid exception handle or malformed exception operation |
| T30 | `invalid_gc_operation` | invalid GC operation, including a barrier on a non-GC origin |
| T31 | `invalid_region` | invalid region token or region authority use |
| T32 | `dynamic_link_error` | dynamic symbol resolution, load, unload, or relocation failure |
| T33 | `feature_unavailable` | a required target feature is absent at run time |
| T34 | `suspension_limit` | the declared `max_suspensions` bound is exceeded |
| T35 | `operation_limit` | the declared `max_ops` bound is exceeded |
| T36 | `board_fault` | board vector table, startup, interrupt, or memory-map access is invalid |
| T37 | `component_abi_violation` | Canonical ABI lift, lower, borrow, handle, or component boundary is invalid |
| T38 | `range_violation` | `fin`, `f128`, or wide-integer conversion is out of range |

Trap codes are distinct from verifier error codes. A verifier rejection
has no execution trace and is reported before execution.
