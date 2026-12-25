# Scalar, bit, comparison, and conversion instructions · 2

[← 05-scalar](05-scalar.md) · [Contents](README.md) · [06-aggregates →](06-aggregates.md)

[Coda Wire alpha](contracts.md#extension-proposal) · “Wire v1” here denotes this proposal · Part 2 of 2

## 7. Floating-point arithmetic

All instructions in this section operate on `F` with both operands of the same
type unless stated otherwise. They use IEEE 754 semantics with
round-to-nearest-even. An arithmetic result that is NaN is the positive quiet NaN
with only the high fraction bit set, whatever the operands were (ADR-076).
`fneg`, `fabs`, and `copysign` change the sign bit and nothing else, also on a
NaN. A floating-point arithmetic instruction may carry the
optional `fast { flags }` attribute of type-system section 2.10; the flags are `nnan`,
`ninf`, `nsz`, `arcp`, `contract`, `reassoc`, and `afn`, and the attribute
requires `coda.v1.fastmath`. Every instruction has no effects, no state
operands, and no trap; division by
zero produces the IEEE result (`inf`, `-inf`, or NaN) rather than a trap. The
result type is the operand type. Common verifier rules: V501, V502, V503, V508.

**`fadd`** — `%r = fadd T %a, %b`. IEEE addition. Valid:
`%r = fadd f32 %a, %b`. Invalid: `%r = fadd i32 %a, %b` (V502).

**`fsub`** — `%r = fsub T %a, %b`. IEEE subtraction. Valid:
`%r = fsub f64 %a, %b`. Invalid: `%r = fsub f64 %a` (V501).

**`fmul`** — `%r = fmul T %a, %b`. IEEE multiplication. Valid:
`%r = fmul f16 %a, %b`. Invalid: `%r = fmul f16 %a, %b, %c` (V501).

**`fdiv`** — `%r = fdiv T %a, %b`. IEEE division. Division by zero yields
`+inf` or `-inf` when the numerator is a nonzero finite value, and NaN when the
numerator is zero or NaN. No trap. Valid: `%r = fdiv f32 %a, %b`. Invalid:
`%r = fdiv f32 %a, %b` with result type `f64` (V503).

**`frem`** — `%r = frem T %a, %b`. IEEE remainder: `r = a - n * b`, where `n`
is the integer nearest to the exact quotient `a / b` with ties to even. The
result is NaN when `b` is zero, when `a` is infinite, or when either operand is
NaN. If `a` is finite and `b` is infinite, the result is `a`. No trap. Valid:
`%r = frem f64 %a, %b`. Invalid: `%r = frem i32 %a, %b` (V502).

**`fneg`** — `%r = fneg T %a`. Flips the sign bit; the payload bits are
unchanged and NaN sign bits are flipped. No trap. Valid:
`%r = fneg f32 %a`. Invalid: `%r = fneg f32 %a, %b` (V501).

**`fabs`** — `%r = fabs T %a`. Clears the sign bit; the payload bits are
unchanged. No trap. Valid: `%r = fabs f64 %a`. Invalid:
`%r = fabs i64 %a` (V502).

**`copysign`** — `%r = copysign T %a, %b`. Result has the magnitude bits of `%a`
and the sign bit of `%b`. No trap. Valid: `%r = copysign f32 %a, %b`. Invalid:
`%r = copysign f32 %a` (V501).

**`fma`** — `%r = fma T %a, %b, %c`. Fused multiply-add: computes `a * b + c` with
a single rounding to `T`. A NaN result is the canonical one. No trap. Valid:
`%r = fma f64 %a, %b, %c`. Invalid: `%r = fma f64 %a, %b` (V501).

**`fsqrt`** — `%r = fsqrt T %a`. IEEE square root. `fsqrt(-0.0)` is `-0.0`;
`fsqrt` of a negative nonzero value is NaN; `fsqrt(+inf)` is `+inf`. No trap.
Valid: `%r = fsqrt f32 %a`. Invalid: `%r = fsqrt f32 %a, %b` (V501).

**`fceil`** — `%r = fceil T %a`. Smallest integral floating-point value greater
than or equal to `%a`. Infinities are returned unchanged, a NaN becomes the
canonical one, and `-0.0` is preserved. No trap. Valid: `%r = fceil f64 %a`. Invalid:
`%r = fceil i64 %a` (V502).

**`ffloor`** — `%r = ffloor T %a`. Largest integral floating-point value less
than or equal to `%a`. Infinities are returned unchanged, a NaN becomes the
canonical one, and `-0.0` is preserved. No trap. Valid: `%r = ffloor f32 %a`. Invalid:
`%r = ffloor f32 %a, %b` (V501).

**`ftrunc`** — `%r = ftrunc T %a`. Integral part toward zero. Infinities are
returned unchanged, a NaN becomes the canonical one, and `-0.0` is preserved. No
trap. Valid: `%r = ftrunc f64 %a`. Invalid: `%r = ftrunc f64 %a` with result type
`f32` (V503).

**`froundeven`** — `%r = froundeven T %a`. Nearest integral value, with ties
rounded to even. Infinities are returned unchanged, a NaN becomes the canonical
one, and `-0.0` is preserved. No trap. Valid: `%r = froundeven f32 %a`. Invalid:
`%r = froundeven f32 %a, %b` (V501).

**Lowering from Lyren.** Arithmetic here rounds to nearest, ties to even, and
returns the positive quiet NaN. Both agree with strict mode in the
[numeric profile](https://github.com/ubugeeei-prod/lyren/blob/a12ed0e2/lyren/.x/spec/15-numeric.md#floating-semantics)
of Lyren, so an operation lowers to one instruction. Lyren also offers
explicit rounding modes such as nearest with ties away, and `decimal p s`. A
lowering states each of these with instructions or a library call.

## 8. Floating-point comparison

**`fcmp`** — `%r = fcmp pred T %a, %b`.

`pred` is one of the fourteen predicates

`oeq`, `one`, `olt`, `ole`, `ogt`, `oge`, `ord`, `uno`, `ueq`, `une`, `ult`,
`ule`, `ugt`, `uge`.

Types: `T` is in `F`; both operands have type `T`; the result is `i1`. Effects:
none. Traps: none.

Semantics: the `o` predicates are false when either operand is NaN. The `u`
predicates are true when either operand is NaN. `ord` is true exactly when
neither operand is NaN. `uno` is true exactly when either operand is NaN. For
non-NaN operands, `oeq` and `ueq` agree, `one` and `une` agree, and the ordered
and unordered magnitude predicates agree with the IEEE comparison. For a NaN
operand, `oeq`, `one`, `olt`, `ole`, `ogt`, and `oge` are false, `ord` is
false, and `uno`, `ueq`, `une`, `ult`, `ule`, `ugt`, and `uge` are true. A
signaling NaN is a value; this instruction does not canonicalize it and does
not trap.

Verifier rules: V501, V502, V503, V507, V508. Valid:
`%c = fcmp olt f32 %a, %b`. Invalid: `%c = fcmp olt i32 %a, %b` (V507: float
predicate with integer operands); `%c = fcmp lt f32 %a, %b` (V507: predicate
not in the closed set); `%c = fcmp oeq f32 %a` (V501).

## 9. Conversions

Every conversion in this section has no effects and no state operands. The
source and destination types are written after the mnemonic in that order. The
result type is the destination type. V501 applies to a wrong operand count,
V502 to a source operand of the wrong type, V503 to a wrong result type, and
V508 to a width outside `W` or `F`. A conversion pair that is not allowed is
rejected with V506 (`invalid_conversion`).

**`trunc`** — `%r = trunc T_src T_dst %v`. Both types are in `W`, and
`width(T_src) > width(T_dst)`. The result is the low `width(T_dst)` bits of the
source bit pattern. No trap. Valid: `%r = trunc i64 i32 %v`. Invalid:
`%r = trunc i32 i64 %v` (V506: destination is not narrower);
`%r = trunc i64 i32 %v` with `%v` of type `f64` (V502).

**`zext`** — `%r = zext T_src T_dst %v`. Both types are in `W`, and
`width(T_dst) > width(T_src)`. The result is the unsigned value of the source
represented in the destination width, with high bits zero. No trap. Valid:
`%r = zext i8 i32 %v`. Invalid: `%r = zext i32 i8 %v` (V506: destination is not
wider).

**`sext`** — `%r = sext T_src T_dst %v`. Both types are in `W`, and
`width(T_dst) > width(T_src)`. The result is the signed value of the source
represented in the destination width, with high bits copied from the source sign
bit. No trap. Valid: `%r = sext i16 i64 %v`. Invalid: `%r = sext f32 f64 %v`
(V506: not an integer pair).

**`fptrunc`** — `%r = fptrunc T_src T_dst %v`. Both types are in `F`, and
`width(T_src) > width(T_dst)`. The result is the source value rounded to the
destination format with round-to-nearest-even. Overflow produces infinity and
underflow produces a subnormal or zero according to IEEE 754. No trap. Valid:
`%r = fptrunc f64 f32 %v`. Invalid: `%r = fptrunc f32 f64 %v` (V506).

**`fpext`** — `%r = fpext T_src T_dst %v`. Both types are in `F`, and
`width(T_dst) > width(T_src)`. Every value of the narrower format is exactly
representable in the wider format; the conversion is exact. No trap. Valid:
`%r = fpext f16 f64 %v`. Invalid: `%r = fpext f64 f32 %v` (V506).

**`fptoui`** — `%r = fptoui T_src T_dst %v`. `T_src` is in `F` and `T_dst` is in
`W`. The instruction truncates the source toward zero to an integer and checks
that the truncated value lies in `[0, 2^w - 1]`. It traps T13
(`invalid_conversion`) if the source is NaN, if the source is an infinity, or if
the truncated value is outside that range. No other trap. Valid:
`%r = fptoui f32 i32 %v`. Invalid: `%r = fptoui i32 i32 %v` (V506: source is not
a float). A function containing this instruction must declare `trap`.

**`fptosi`** — `%r = fptosi T_src T_dst %v`. `T_src` is in `F` and `T_dst` is in
`W`. The instruction truncates the source toward zero and checks that the
truncated value lies in `[-2^(w-1), 2^(w-1) - 1]`. It traps T13 if the source is
NaN, if the source is an infinity, or if the truncated value is outside that
range. Valid: `%r = fptosi f64 i64 %v`. Invalid: `%r = fptosi f64 f64 %v`
(V506). A function containing this instruction must declare `trap`.

**`uitofp`** — `%r = uitofp T_src T_dst %v`. `T_src` is in `W` and `T_dst` is in
`F`. The unsigned value of the source is converted to the destination float;
the result is exact when representable and otherwise rounded to nearest-even.
No trap. Valid: `%r = uitofp i64 f64 %v`. Invalid: `%r = uitofp f64 i64 %v`
(V506: source is not an integer).

**`sitofp`** — `%r = sitofp T_src T_dst %v`. `T_src` is in `W` and `T_dst` is in
`F`. The two's-complement signed value of the source is converted to the
destination float; the result is exact when representable and otherwise rounded
to nearest-even. No trap. Valid: `%r = sitofp i32 f32 %v`. Invalid:
`%r = sitofp i32 i32 %v` (V506).

**`bitcast`** — `%r = bitcast T_src T_dst %v`. `T_src` and `T_dst` have the same
size in bytes. The result has the bit pattern of the source reinterpreted in the
destination type. No value conversion, no memory access, no state, no trap. The
legal pairs are exactly:

- an integer of width `N` to an integer of width `N`, including `int<N>`,
  `uint<N>`, and the closed `iN` of the same width (identity bitcast);
- `f16` to `i16` and `i16` to `f16`;
- `f32` to `i32` and `i32` to `f32`;
- `f64` to `i64` and `i64` to `f64`;
- `f128` to `i128` and `i128` to `f128`;
- `f128` to `int<128>` and `uint<128>` and the reverse pairs;
- `ptr<AS>` to `ptr<AS>` (identity bitcast in the same address space);
- `fn<...>` to `ptr<AS>` and `ptr<AS>` to `fn<...>` when the target uses a
  function address space and the target descriptor declares the mapping.

A bitcast that changes size is rejected with V506. A pointer bitcast across
address spaces is rejected with V506; use `addrspacecast`. A bitcast involving
`state`, `cert`, `never`, or `unit` is rejected with V506, and the linear
placement rules add V310 for `state` and `cert`. A `fn` to `fn` bitcast is not
a listed pair; a function reference already has its `fn` type, and a signature
change requires an explicit conversion, not a bitcast. When the target does not
declare the function address space mapping, the `fn` to pointer pair is rejected
with V519 (`invalid_function_reference`) or V617
(`invalid_pointer_conversion`). Valid: `%r = bitcast f32 i32 %v`;
`%r = bitcast fn<cc coda, effects { }, (i32) -> (i32)> ptr<4> %f`. Invalid:
`%r = bitcast f32 i64 %v` (V506: size change); `%r = bitcast ptr<1> ptr<2> %p`
(V506: use `addrspacecast`); `%r = bitcast state i64 %s` (V506 and V310).

## 10. Vector and mask instructions

The vector and mask types are defined in [`03-types.md`](03-types.md)
section 2.7. A vector is `vector<T, N>` with a lane type `T` and `N` lanes; a
mask is `mask<N>` with `N` truth lanes. The lane count is 1 through 65535 and
the total vector bit width is at most 65536. All vector instructions are pure
value instructions except the vector memory instructions of
[`08-pointers.md`](08-pointers.md). The module feature
`coda.v1.simd` is required; a vector instruction whose required target feature
is absent from the target descriptor is rejected with V711 unless the containing
function carries `requires` for that feature.

**Lane and mask values.** A lane of `vector<T, N>` has type `T`; lane `i` is
the `i`-th element in increasing index order. A mask lane is `i1`; lane 0 is
the least significant bit of byte 0. The canonical mask representation has the
unused high bits of the last byte zero; a value with a nonzero unused bit is
rejected by the producing instruction or traps T13 at a load.

**`v_splat`** — `%r = v_splat vector<T, N> %x`. The result is a vector with
every lane equal to `%x`. `%x` has type `T`. Pure and total.

**`v_eq`, `v_ne`, `v_lt`, `v_le`, `v_gt`, `v_ge`, `v_ult`, `v_ule`, `v_ugt`,
`v_uge`** — `%m = v_pred vector<T, N> %a, %b`. Both operands have the same
vector type; the result is `mask<N>`. For integer lanes, `v_lt`/`v_le`/`v_gt`/
`v_ge` use the lane type's signedness (`int<N>` and closed `iN` signed,
`uint<N>` unsigned), and the `v_u*` forms are always unsigned. For float lanes,
`v_eq` is ordered equality (`oeq`), `v_ne` is unordered inequality (`une`), and
`v_lt`/`v_le`/`v_gt`/`v_ge` are ordered comparisons (`olt`/`ole`/`ogt`/`oge`);
the `v_u*` forms are the unordered comparisons (`ult`/`ule`/`ugt`/`uge`). Lane
`i` of the result is the truth value of the comparison of lane `i` of `%a` and
lane `i` of `%b`. Pure and total; NaN lanes follow the stated predicate and
are not canonicalized.

**`v_select`** — `%r = v_select vector<T, N> %mask, %a, %b`. `%mask` has type
`mask<N>`; `%a` and `%b` have type `vector<T, N>`; the result has type
`vector<T, N>`. Lane `i` is lane `i` of `%a` when mask lane `i` is 1 and lane
`i` of `%b` otherwise. Both vector operands are already evaluated; the
instruction does not skip an unselected lane and does not read memory. Pure and
total.

**`v_count_true`** — `%r = v_count_true mask<N> %m`. The result is `i64`, the
number of set mask lanes in `[0, N]`. Pure and total.

**`v_any`** — `%r = v_any mask<N> %m`. The result is `i1`, 1 when at least one
mask lane is set. Pure and total. For `N = 0` the result is 0; `N = 0` is not a
valid mask in v1.

**`v_all`** — `%r = v_all mask<N> %m`. The result is `i1`, 1 when every mask
lane is set. Pure and total.

**`v_add`, `v_sub`, `v_mul`** — `%r = v_op vector<T, N> %a, %b`. Integer lanes
wrap modulo the lane width; floating-point lanes use IEEE 754
round-to-nearest-even per lane. The lane order is fixed and the operation is
not reassociated. Pure and total. A floating-point vector instruction may carry
the optional fast-math attribute of type-system section 2.10.

**`v_and`, `v_or`, `v_xor`** — `%r = v_op vector<T, N> %a, %b`. Integer lanes
only; bitwise operation on the lane bit patterns. A floating-point lane is
rejected with V502. Pure and total.

**`mask_and`, `mask_or`, `mask_xor`, `mask_not`** — `%r = mask_op mask<N>
%a, %b` or `%r = mask_not mask<N> %a`. Bitwise operation on the mask bits;
`mask_not` complements the N mask bits and clears the unused high bits. Pure
and total.

**`v_shuffle`** — `%r = v_shuffle vector<T, N> %a, %b, <i0>, ..., <iN-1>`.
Each index is a static lane index in `[0, 2N)`; an index below `N` selects the
corresponding lane of `%a` and an index at least `N` selects lane `index - N`
of `%b`. The result has `N` lanes in the listed order. An out-of-range index is
rejected with V516. Pure and total.

**`v_reduce`** — `%r = v_reduce <op> T_lane %v`. `%v` has type
`vector<T_lane, N>`; the result has type `T_lane`. The operation is one of
`add`, `mul`, `and`, `or`, `xor`, `min`, `max`. The fold is
`lane[0] op lane[1] op ... op lane[N-1]` in increasing lane index order, left
associative, with one rounding after each floating-point step; it does not
reassociate or fuse. Integer `add`/`mul` wrap modulo the lane width; `and`,
`or`, and `xor` require integer lanes; `min`/`max` use the lane type's
signedness for integer lanes and are rejected for float lanes. Pure and total.

**`v_cast`** — `%r = v_cast <kind> T_src T_dst %v`. `%v` has type
`vector<T_src, N>`; the result has type `vector<T_dst, N>`. The conversion kind
is one of `trunc`, `zext`, `sext`, `fptrunc`, `fpext`, `fptoui`, `fptosi`,
`uitofp`, `sitofp`, `bitcast`, and must be legal for the lane pair under
section 9. The conversion is applied lane by lane. A lane conversion that
traps T13 traps the whole instruction before producing a result; a `v_cast`
with a trapping kind requires `trap` in the function row. Pure except for the
listed trap.

**`v_lane_extract`** — `%r = v_lane_extract vector<T, N> %v, <index>`. The
result has type `T`. The index is a static lane index in `[0, N)`. Pure and
total.

**`v_lane_insert`** — `%r = v_lane_insert vector<T, N> %v, <index>, %x`. `%x`
has type `T`; the result has type `vector<T, N>`. The index is a static lane
index in `[0, N)`. Pure and total.

**Fast-math on vector instructions.** A floating-point vector instruction may
carry the optional `fast { flags }` attribute; the attribute is encoded and
checked as in type-system section 2.10. An integer or mask instruction that carries the
attribute is rejected with V504.

**Vector memory instructions.** `v_load`, `v_store`, `v_load_unaligned`,
`v_store_unaligned`, `v_load_masked`, `v_store_tail`, and `v_mask_from_count`
are defined in [`08-pointers.md`](08-pointers.md). They are
the only vector instructions that consume or produce a `state` token and the
only ones that can trap T4, T5, T7, T8, or T9.

**Verifier rules.** V501 for a wrong operand count; V502 for a lane or vector
operand type mismatch; V503 for a wrong result type; V504 for an invalid
fast-math attribute; V507 for a predicate that is illegal for the lane type;
V508 for a lane width outside the lane set; V510 for a select type that is not
first-class; V516 for an out-of-range lane or shuffle index; V116 for a missing
`coda.v1.simd` feature; V711 for a missing required target feature; V624 for a
missing `trap` effect when a `v_cast` kind can trap.

## 11. Verifier rule index

The following V-codes are referenced by this file. The full verifier table is in
[`36-registry.md`](36-registry.md) and
[`14-verifier.md`](14-verifier.md).

| Code | Name | Scalar use |
| --- | --- | --- |
| V300 | `unknown_type` | a type name in a scalar instruction is unknown |
| V306 | `invalid_address_space` | `ptr<AS>` in `const`, `addr_of`, or `select` uses an undeclared address space |
| V310 | `invalid_linear_type_placement` | a linear type appears in a scalar value position |
| V312 | `invalid_unit_never_use` | `unit` or `never` is used where a value is required |
| V500 | `unknown_opcode` | the mnemonic is not in the closed set |
| V501 | `wrong_operand_count` | the number of type or value operands is wrong |
| V502 | `wrong_operand_type` | an operand type does not match the instruction |
| V503 | `invalid_result_type` | the result type does not match the instruction |
| V504 | `invalid_instruction_attribute` | an attribute is unknown or invalid |
| V505 | `invalid_constant` | the literal is malformed or does not fit its type |
| V506 | `invalid_conversion` | the conversion pair is not allowed |
| V507 | `invalid_comparison_predicate` | the predicate is invalid for the operand type |
| V508 | `invalid_arithmetic_width` | the width is outside the closed or extended integer set |
| V509 | `invalid_shift_amount` | a shift or rotate operand type is invalid |
| V510 | `invalid_select_type` | the select type is not first-class non-linear |
| V519 | `invalid_function_reference` | a function reference is malformed or unsupported |
| V116 | `invalid_feature` | a required feature is not declared |
| V624 | `effect_signature_mismatch` | the function effect set does not cover the instruction's required `trap` effect |
| V625 | `effect_not_allowed_by_profile` | a non-volatile, non-MMIO effect token (such as `atomic`, `sync`, or `trace`) is not allowed by the memory or target profile |
| V630 | `invalid_effect_row` | a row, variable, allowance, or operation is malformed |
| V631 | `effect_row_mismatch` | the declared row does not cover the instruction |
| V632 | `invalid_allowance` | an instantiation violates an allowance |
| V711 | `target_feature_mismatch` | a vector or range instruction requires an undeclared target feature |
| V639 | `invalid_exception` | an exception type is used in a scalar value position |

## 12. Worked examples

### 11.1 A pure scalar function

```
fn @mix(%a: i32, %b: i32) -> (i32) cc coda effects { } inline normal {
  ^entry(%a: i32, %b: i32):
    %c = icmp ult i32 %a, %b
    %m = select i32 %c, %a, %b
    %d = sub i32 %a, %m
    %q = xor i32 %d, %b
    %r = rotl i32 %q, %b
    %t = bitreverse i32 %r
    %u = zext i32 i64 %t
    %v = trunc i64 i32 %u
    return %v
}
```

The function has no effects, no state token, and no trap: every instruction is
total. `rotl` reduces its shift count modulo the width and does not trap;
`bitreverse`, `zext`, and `trunc` are total. The final `trunc` has source type
`i64` and destination type `i32`, and its operand `%u` has type `i64`. An
invalid variant is `%u = trunc i64 i32 %t` with `%t` of type `i32`, which is
rejected with V502.

### 11.2 A trapping scalar function

```
fn @checked_div(%a: i32, %b: i32) -> (i32) cc coda effects { trap } inline normal {
  ^entry(%a: i32, %b: i32):
    %q = sdiv i32 %a, %b
    return %q
}
```

The declared effect set contains `trap`, which is required because `sdiv` can
trap with T1. Removing `trap` from the effects is rejected with V624.
`%q = sdiv i32 %a, %b` with `%b = 0` traps T1 before producing a result;
`%a = -2147483648` and `%b = -1` gives -2147483648.

### 11.3 Checked addition

```
fn @add_checked(%a: i32, %b: i32) -> (i32, i1) cc coda effects { } inline normal {
  ^entry(%a: i32, %b: i32):
    %r, %o = sadd_with_overflow i32 %a, %b
    return %r, %o
}
```

The function is pure and total. The overflow flag is `1` exactly when the
signed sum is outside `[-2147483648, 2147483647]`.

### 11.4 Conversion traps

```
fn @to_int(%x: f64) -> (i32) cc coda effects { trap } inline normal {
  ^entry(%x: f64):
    %i = fptosi f64 i32 %x
    return %i
}
```

`%i = fptosi f64 i32 %x` traps T13 when `%x` is NaN, infinite, or outside the
range of `i32` after truncation toward zero. A negative example that fails
verification is `%i = fptosi f64 i32 %x` with the function effects missing `trap` (V624).

### 11.5 Invalid predicate

```
%c = icmp ult ptr<0> %p, %q
```

This is rejected with V507: pointer ordering is not legal. The legal pointer
forms are `%c = icmp eq ptr<0> %p, %q` and `%c = icmp ne ptr<0> %p, %q`.

### 11.6 Float constant and comparison

```
fn @is_nan(%x: f32) -> (i1) cc coda effects { } inline normal {
  ^entry(%x: f32):
    %n = const f32 0x7fc00000
    %c = fcmp uno f32 %x, %n
    return %c
}
```

`%n` is a quiet NaN bit pattern. `%c` is `1` exactly when `%x` or `%n` is NaN;
because `%n` is NaN, the result is `1` for every input, and the function does
not trap. A decimal `const f32 NaN` is rejected with V505; use the hexadecimal
bit pattern.
