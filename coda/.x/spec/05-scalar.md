# Scalar, bit, comparison, and conversion instructions

[← 04-values-04](04-values-04.md) · [Contents](README.md) · [05-scalar-02 →](05-scalar-02.md)

[Coda Wire alpha](contracts.md#extension-proposal) · “Wire v1” here denotes this proposal · Part 1 of 2

This chapter continues in the following files.

- [05 · 7. Floating-point arithmetic](05-scalar-02.md)

Status: normative Wire v1 instruction reference. This file is part of
[IR](02-modules.md). The authoritative list of mnemonics, types, effects, trap codes,
and verifier error codes is [`36-registry.md`](36-registry.md). The text
and binary grammar is in [`17-wire.md`](17-wire.md), the type system and
layout are in [`03-types.md`](03-types.md), and SSA, dominance, and CFG
rules are in [`04-values.md`](04-values.md). Memory instructions are in
[`10-access.md`](10-access.md).

## 1. Scope

This file defines every Wire v1 instruction that produces a scalar value,
operates on bits, compares values, converts between scalar types, or selects
between scalar values. It defines `const` and the scalar result of `addr_of`.
The full pointer and provenance rules for `addr_of` are repeated in
[`08-pointers.md`](08-pointers.md); both descriptions state the
same rule. Aggregate construction and extraction are in
[`06-aggregates.md`](06-aggregates.md). Calls, terminators, and
the complete trap-code table are in
[`07-control.md`](07-control.md).

The instruction set is closed. An opcode that is not listed in the master
ledger and not defined in these files is rejected with V500. Wire v1 has no
`undef`, `poison`, `freeze`, `nsw`, `nuw`, or `inbounds`. A floating-point
arithmetic, comparison, or conversion instruction may carry the explicit
fast-math attribute of `coda.v1.fastmath`; an absent attribute is strict IEEE
754. An operation that cannot be defined for every input is either total by
definition (wrapping arithmetic), returns a checked result (the
`*_with_overflow` instructions), or traps with a listed T-code. No scalar
instruction reads memory, writes memory, consumes a `state` token, or produces
a `state` token.

## 2. Common rules

### 2.1 Types

Define the closed integer set

`I = {i1, i8, i16, i32, i64, i128}`

and the extended integer set

`W = I ∪ {int<N>, uint<N> | 1 <= N <= 65535}`.

Define the closed floating-point set

`F = {f16, f32, f64, f128}`.

The closed width of an integer type in `I` is its bit width: 1, 8, 16, 32, 64,
or 128. `int<N>` and `uint<N>` have width `N` in 1 through 65535; a width
outside that range is rejected with V508 (`invalid_arithmetic_width`). The
closed width of a floating-point type is 16, 32, 64, or 128. `bool` is an alias
of `i1`; the two spellings denote the same type. `fin<N>` and `range<T, L, H>`
are range types over an integer base type; their arithmetic is checked as
specified in section 4.7.

A first-class value type in v1 is one of `i1`, `i8`, `i16`, `i32`, `i64`,
`i128`, `int<N>`, `uint<N>`, `f16`, `f32`, `f64`, `f128`, `fin<N>`,
`range<T, L, H>`, `vector<T, N>`, `mask<N>`, `ptr<AS>`, `fn<...>`, a struct,
an enum, a niche enum, an array, a tuple, `slice<T>`, `mut slice<T>`, `span`,
`mut span`, `owned_span`, `vec<T>`, `gc<AS>`, `channel<T>`, `waker`,
`module_handle`, `poll<T>`, or `channel_result<T>`. `unit`, `never`, `state`,
`cert`, `region<@r>`, the linear handles, and `exception` are not first-class
value types. `multi` is a signature result list, not a type. A position that
requires a first-class non-linear type rejects the linear types, `exception`,
`unit`, `never`, and `multi`.

Unless stated otherwise, both operands of a binary scalar instruction have the
same type and the result has that type. A mismatch is rejected with V502
(`wrong_operand_type`). A result whose type does not follow the instruction's
rule is rejected with V503 (`invalid_result_type`).

### 2.2 Literals

An integer literal is decimal or hexadecimal with an optional leading `-`. For
a declared integer type of width `w`:

- a non-negative literal denotes a value in `[0, 2^w - 1]`;
- a negative literal `-m` denotes `2^w - m`, and `m` must satisfy
  `1 <= m <= 2^(w-1)`;
- `i1` accepts only the tokens `0` and `1`;
- a literal outside the accepted range is rejected with V505
  (`invalid_constant`).

A floating-point literal is either an exact hexadecimal bit pattern, written
`0x` followed by 4 hexadecimal digits for `f16`, 8 for `f32`, 16 for `f64`, or
32 for `f128`,
or a finite decimal or exponent literal that is rounded to nearest-even. The
decimal form does not denote infinity or NaN; infinities and specific NaN
payloads are written in hexadecimal. NaNs are never canonicalized. The
canonical writer emits the hexadecimal bit pattern for every floating-point
constant.

A pointer constant is `null` of a declared `ptr<AS>` type. A non-null pointer
constant is rejected with V505. A module obtains a non-null pointer with
`addr_of` on a module symbol or by computation at run time.

A `gc<AS>` constant is `null`; a non-null GC constant is rejected with V505. A
`const` of `int<N>`/`uint<N>` uses the bit-pattern rule above with width `N`.
A `const` of `fin<N>` or `range<T, L, H>` is accepted only when the literal lies
in the range; an out-of-range literal is rejected with V505.

A literal that does not match the declared type, a hexadecimal bit pattern with
the wrong number of digits, or a decimal value that does not round to a
representable value is rejected with V505 (`invalid_constant`) or V112
(`invalid_float_encoding`) for the binary encoding.

Local SSA value names are function-wide unique across all blocks. A block
parameter or instruction result that reuses a name defined in another block is
a duplicate value definition rejected with V408 (`duplicate_value_definition`).
The entry block's parameters mirror the function parameters and denote the same
values. The examples in this file use one block per function and name every
result distinctly.

### 2.3 Effects, traps, and state

Every instruction in this file has no state effect. The enclosing function's
effect set must contain `trap` if the instruction's trap column is non-empty.
The control effect `trap` means "can trap"; it is not a state effect and it
does not introduce a state token. A function with a trapping scalar instruction
and no state effects is state-pure: it has no `state` parameter and no `state`
result, and its declared effects contain `trap`.

A trap occurs before any mutation caused by the trapping instruction. A scalar
instruction performs no memory mutation, so this rule is observable only in
that the trap precedes the delivery of the instruction's result. The instruction
either produces its result or raises the listed trap code; it never produces a
partial or unspecified value.

The trap codes used by this file are:

| Code | Name | Produced by |
| --- | --- | --- |
| T1 | `div_zero` | `udiv`, `sdiv`, `urem`, `srem` |
| T2 | `overflow` | integer instructions on a range type |
| T3 | `shift_range` | `shl`, `lshr`, `ashr` on a range type |
| T13 | `invalid_conversion` | `fptoui`, `fptosi` |

Range arithmetic and range conversions also trap T2 or T13 as specified in
section 4.7. A load or store that observes an out-of-range range value or a
nonzero unused bit of an arbitrary-width integer traps T13.

The complete trap table is in [`07-control.md`](07-control.md).

### 2.4 Verifier diagnostic conventions

The verifier emits one code per rejected module. The code that applies to a
malformed instruction is chosen by the following precedence:

1. V500 (`unknown_opcode`) if the mnemonic is not in the closed set.
2. V501 (`wrong_operand_count`) if the number of type or value operands is
   wrong.
3. V502 (`wrong_operand_type`) if a value operand type is wrong.
4. V504 (`invalid_instruction_attribute`) or V507
   (`invalid_comparison_predicate`) if an attribute or predicate is wrong.
5. V508 (`invalid_arithmetic_width`) if an integer or float width is outside
   the closed set.
6. V506 (`invalid_conversion`) if a conversion pair is not allowed.
7. V503 (`invalid_result_type`) if the result type does not match.

A verifier rejection has no execution trace and is reported before execution.
A runtime trap is distinct from a verifier rejection; a module that verifies
can still trap.

## 3. Constants, addresses, and selection

### 3.1 `const`

Syntax:

```
%r = const T literal
```

Types: `T` is one of `i1`, `i8`, `i16`, `i32`, `i64`, `i128`, `int<N>`,
`uint<N>`, `f16`, `f32`, `f64`, `f128`, `fin<N>`, `range<T, L, H>`, `ptr<AS>`,
or `gc<AS>` for a declared address space `AS`. The result type is `T`. `fn`,
struct, enum, array, tuple, vector, mask, views, collections, channels,
`unit`, `never`, the linear types, `exception`, and `multi` are not valid
`const` types.

Effects: none. Traps: none.

Semantics: produces the constant value of type `T`. An integer constant is the
two's-complement bit pattern of the literal in width `w`. A floating-point
constant is the IEEE 754 bit pattern written by the literal. A pointer constant
is the null pointer of `ptr<AS>`; it has no live origin. The instruction is
total and deterministic.

Verifier rules: V505 if the literal does not fit the type, is not a valid
constant form for the type, or is a non-null pointer; V501 if the literal is
absent; V503 if the result type is not a valid `const` type; V508 if the width
is outside the closed set; V306 if `AS` is not declared; V312 if `unit` or
`never` is used where a value is required; V310 if `state` or `cert` is placed
in a value position.

Valid examples:

```
%z = const i32 0
%m = const i32 -1
%u = const i32 4294967295
%b = const i1 1
%h = const f32 0x3f800000
%q = const f64 0x7ff8000000000000
%n = const ptr<2> null
```

Invalid examples:

```
%x = const i32 4294967296      // V505: literal exceeds 2^32 - 1
%x = const i8 256              // V505: literal exceeds 2^8 - 1
%x = const i1 2                // V505: i1 accepts only 0 and 1
%x = const ptr<2> @counter     // V505: non-null pointer constant
%x = const f32 0x3f80          // V505: f32 needs 8 hexadecimal digits
%x = const unit 0              // V312: unit is not a first-class value
%x = const state 0             // V310: state is linear
```

### 3.2 `addr_of`

Syntax:

```
%r = addr_of @symbol
%r = addr_of T @symbol
```

The second form is an optional explicit result type. If present, `T` must equal
the type derived from the symbol.

Types: if `@symbol` is a global, the result is `ptr<3>`, the address space of
module globals. If `@symbol` is a defined function or an import, the result is
`fn<signature>`, using the function's calling convention, effects, parameter
types, and result types.

Effects: none. Traps: none.

Semantics: for a global, produces a pointer to the static allocation of the
global. The pointer has the static origin of that global and is valid for the
lifetime of the module; it is never null. For a function, produces a function
reference: a code pointer of the function's `fn` type. The reference is consumed
by `call_indirect` or `tailcall_indirect`, or converted with `bitcast` to a
pointer in the target's function address space when the target descriptor
declares that mapping.

Verifier rules: V203 if the symbol is unresolved; V213 if the symbol is a type
alias, sync declaration, memory profile, or another symbol kind that cannot be
addressed; V306 if address space 3 is not declared for the global; V519 if a
function reference is malformed or unsupported; V116 if the module uses function
references without the `coda.v1.fnptr` feature; V501, V502, and V503 for operand
and result form.

Valid examples:

```
%p = addr_of @counter          // @counter: global @counter : i32, result ptr<3>
%f = addr_of @add              // @add: fn @add(i32, i32) -> (i32), result fn<...>
```

Invalid examples:

```
%p = addr_of @missing          // V203: unresolved symbol
%p = addr_of @point            // V213: @point is a type alias, not a global or function
%p = addr_of ptr<9> @counter   // V306: address space 9 is not declared
```

The pointer and provenance rules are stated in full in
[`08-pointers.md`](08-pointers.md).

### 3.3 `select`

Syntax:

```
%r = select T %cond, %a, %b
```

Types: `%cond` has type `i1`; `%a` and `%b` have type `T`; the result has type
`T`. `T` must be a first-class non-linear type of type-system section 1. `T`
may be an integer, a range, a float, a vector, a mask, a pointer, a function
reference, a struct, an enum, a niche enum, an array, a tuple, a view, a
collection, a GC reference, a channel, a waker, a module handle, or a built-in
sum. `T` may not be a linear type, `exception`, `unit`, or `never`.

Effects: none. Traps: none.

Semantics: if `%cond` is `1`, the result is the value of `%a`; if `%cond` is
`0`, the result is the value of `%b`. Both value operands are SSA values that
are already defined before the instruction executes. `select` does not evaluate
a computation lazily and does not skip the execution of the unselected operand.
In particular, a load whose result feeds the unselected operand has already
executed, with its effects and traps. This is the no-speculation rule of Wire
v1. For an aggregate `T`, the result is a value copy of the selected aggregate;
no memory is read and no field is inspected.

Verifier rules: V501 if the operand count is not three; V502 if `%cond` is not
`i1` or `%a` or `%b` does not have type `T`; V510 (`invalid_select_type`) if `T`
is not a first-class non-linear type; V503 if the result type is not `T`.

Valid examples:

```
%c = icmp ult i32 %a, %b
%m = select i32 %c, %a, %b
%p = select ptr<2> %c, %p1, %p2
```

Invalid examples:

```
%s = select state %c, %s1, %s2   // V510: state is linear
%u = select unit %c, %u1, %u2    // V510: unit is not first-class
%x = select i32 %a, %b, %c       // V502: condition is not i1
```

## 4. Integer arithmetic and bit operations

All integer instructions in this section operate on `W` with both operands of
the same type. They have no effects and no state operands. The result type is
the operand type. The following rules apply to every instruction in the
section: V501 for a wrong operand count, V502 for a wrong operand type, V503
for a wrong result type, and V508 for a width outside `W`. The `u` forms
require `uint<N>` or a closed `iN`; the `s` forms require `int<N>` or a closed
`iN`. The `eq`/`ne` predicates accept every integer type; the `ult`/`ule`/
`ugt`/`uge` predicates require `uint<N>` or a closed `iN`; the `slt`/`sle`/
`sgt`/`sge` predicates require `int<N>` or a closed `iN`. A predicate that does
not match the signedness of the operand type is rejected with V507. The
`*_with_overflow` instructions accept `int<N>` and `uint<N>`; the overflow flag
uses the signedness of the type. `ctlz`, `cttz`, `ctpop`, `bitreverse`, and
`bswap` accept `int<N>`/`uint<N>`; `bswap` requires `N` to be a multiple of 8.
The range types of section 4.7 use the same mnemonics with checked semantics.

### 4.1 Wrapping arithmetic

**`add`** — `%r = add T %a, %b`. Semantics: `r = (a + b) mod 2^w`, where `a` and
`b` are the unsigned values of the operand bit patterns. For `i1`, `r` is the
exclusive-or of the bits. No trap. Valid: `%s = add i32 %a, %b`. Invalid:
`%s = add i16 %a, %b` where `%a` is `i32` (V502); `%s = add i4 %a, %b` (V508).

**`sub`** — `%r = sub T %a, %b`. Semantics: `r = (a - b) mod 2^w`. No trap.
Valid: `%d = sub i64 %a, %b`. Invalid: `%d = sub i32 %a` (V501).

**`mul`** — `%r = mul T %a, %b`. Semantics: `r = (a * b) mod 2^w`. No trap.
Valid: `%p = mul i128 %a, %b`. Invalid: `%p = mul f32 %a, %b` (V502).

### 4.2 Division and remainder

**`udiv`** — `%r = udiv T %a, %b`. Semantics: unsigned floor division `a / b`
on the unsigned values of the bit patterns. Traps T1 if `b` is zero. No other
trap. Valid: `%q = udiv i32 %a, %b`. A module with this instruction must
declare `trap` in the function's effects. Invalid: `%q = udiv i32 %a, i64 %b`
(V502).

**`sdiv`** — `%r = sdiv T %a, %b`. Semantics: signed division truncating toward
zero on the two's-complement values. Traps T1 if `b` is zero. No other trap: for
`a = INT_MIN` and `b = -1`, where `INT_MIN = -2^(w-1)`, the result is `INT_MIN`.
Valid: `%q = sdiv i32 %a, %b`. Invalid: `%q = sdiv i32 %a, %b` with the function
effects missing `trap` (V624).

**`urem`** — `%r = urem T %a, %b`. Semantics: unsigned remainder
`a - udiv(a, b) * b`. Traps T1 if `b` is zero. Valid:
`%q = urem i16 %a, %b`. Invalid: `%q = urem ptr<2> %a, %b` (V502).

**`srem`** — `%r = srem T %a, %b`. Semantics: signed remainder with the sign of
the dividend; the magnitude is less than the magnitude of the divisor. Traps T1 if
`b` is zero. No other trap: for `a = INT_MIN` and `b = -1` the result is zero.
Valid: `%q = srem i64 %a, %b`. Invalid: `%q = srem i32 %a, %b` with missing `trap`
effect (V624).

**Lowering from Lyren.** `sdiv` and `srem` correspond to `quot` and `rem`, which
truncate. The [division rules](https://github.com/ubugeeei-prod/lyren/blob/a12ed0e2/lyren/.x/spec/16-division.md#arithmetic)
of Lyren also have `div` and `mod`, which take the floor. All four give the
minimum and remainder zero for `INT_MIN / -1`, and so do these instructions
(ADR-070). A lowering corrects the floor itself. In Lyren a zero divisor is
`fail zero_divisor`, so the lowering compares the divisor first and takes a
failure edge. T1 is never the meaning of a Lyren program.

### 4.3 Shifts and rotates

**`shl`** — `%r = shl T %a, %b`. Semantics: shift `a` left by the unsigned value
of `b` modulo `w`; the result is the low `w` bits. No trap.
Valid: `%s = shl i32 %a, %b`. Invalid: `%s = shl i32 %a, i64 %b`
(V509: shift operand types differ).

**`lshr`** — `%r = lshr T %a, %b`. Semantics: logical right shift; vacated high
bits are zero. The count is the unsigned value of `b` modulo `w`. No trap. Valid:
`%s = lshr i32 %a, %b`. Invalid: `%s = lshr f32 %a, %b` (V502).

**`ashr`** — `%r = ashr T %a, %b`. Semantics: arithmetic right shift; vacated
high bits are copies of the sign bit. The count is the unsigned value of `b`
modulo `w`. No trap. Valid: `%s = ashr i32 %a, %b`. Invalid:
`%s = ashr f32 %a, %b` (V502).

**Lowering from Lyren.** A fixed-width shift by the width or more is
`fail invalid_shift` in Lyren. The lowering compares the count first and takes
a failure edge, unless checked evidence bounds the count. The instruction stands
on the other edge and needs no check of its own (ADR-070).

**`rotl`** — `%r = rotl T %a, %b`. Semantics: rotate the `w`-bit pattern left by
`(unsigned(b) mod w)`. The shift count is reduced modulo the width, so no trap
occurs. For `w = 1`, the result is `a`. Valid: `%s = rotl i8 %a, %b`. Invalid:
`%s = rotl i32 %a, i16 %b` (V509).

**`rotr`** — `%r = rotr T %a, %b`. Semantics: rotate the `w`-bit pattern right
by `(unsigned(b) mod w)`. No trap. Valid: `%s = rotr i64 %a, %b`. Invalid:
`%s = rotr i32 %a, %b` with `%b` of type `f32` (V509).

### 4.4 Bitwise operations

**`and`** — `%r = and T %a, %b`. Semantics: bitwise AND of the `w`-bit patterns.
No trap. Valid: `%s = and i32 %a, %b`. Invalid: `%s = and i32 %a` (V501).

**`or`** — `%r = or T %a, %b`. Semantics: bitwise OR. No trap. Valid:
`%s = or i8 %a, %b`. Invalid: `%s = or i8 %a, %b, %c` (V501).

**`xor`** — `%r = xor T %a, %b`. Semantics: bitwise exclusive-or. No trap.
Valid: `%s = xor i16 %a, %b`. Invalid: `%s = xor i16 %a, %b` where `%a` is
`i32` (V502).

**`not`** — `%r = not T %a`. Semantics: bitwise complement of the `w`-bit
pattern. No trap. Valid: `%s = not i64 %a`. Invalid: `%s = not i64 %a, %b`
(V501).

### 4.5 Bit counting, reversal, and byte swap

**`ctlz`** — `%r = ctlz T %a`. Semantics: the number of leading zero bits in
the `w`-bit representation; if `a` is zero, the result is `w`. The result type
is `T`, and `w` is representable in `T` for every width in `W`. No trap. Valid:
`%n = ctlz i32 %a`. Invalid: `%n = ctlz f32 %a` (V502).

**`cttz`** — `%r = cttz T %a`. Semantics: the number of trailing zero bits; if
`a` is zero, the result is `w`. No trap. Valid: `%n = cttz i64 %a`. Invalid:
`%n = cttz i64 %a, %b` (V501).

**`ctpop`** — `%r = ctpop T %a`. Semantics: the number of set bits in the
`w`-bit pattern; the result lies in `[0, w]`. No trap. Valid:
`%n = ctpop i128 %a`. Invalid: `%n = ctpop i128 %a` with result type `i64`
(V503).

**`bitreverse`** — `%r = bitreverse T %a`. Semantics: reverse the order of the
`w` bits. No trap. Valid: `%n = bitreverse i16 %a`. Invalid:
`%n = bitreverse f16 %a` (V502).

**`bswap`** — `%r = bswap T %a`. Semantics: reverse the order of the bytes of
the `w`-bit pattern, independent of target byte order. `T` must have width 8,
16, 32, 64, or 128. For `i8`, the result is `a`. No trap. Valid:
`%n = bswap i32 %a`. Invalid: `%n = bswap i1 %a` (V508: width 1 is not a byte
width); `%n = bswap f32 %a` (V502).

### 4.6 Integer minimum and maximum

**`umin`** — `%r = umin T %a, %b`. Semantics: the smaller of the unsigned
values. No trap. Valid: `%m = umin i32 %a, %b`. Invalid: `%m = umin i32 %a`
(V501).

**`umax`** — `%r = umax T %a, %b`. Semantics: the larger of the unsigned
values. No trap. Valid: `%m = umax i32 %a, %b`. Invalid: `%m = umax i32 %a, %b`
where `%b` is `f32` (V502).

**`smin`** — `%r = smin T %a, %b`. Semantics: the smaller of the
two's-complement signed values. No trap. Valid: `%m = smin i8 %a, %b`. Invalid:
`%m = smin i8 %a, %b` with result type `i16` (V503).

**`smax`** — `%r = smax T %a, %b`. Semantics: the larger of the signed values.
No trap. Valid: `%m = smax i64 %a, %b`. Invalid: `%m = smax i64 %a` (V501).

### 4.7 Range arithmetic, comparisons, and conversions

`fin<N>` and `range<T, L, H>` are range types over an integer base type. The
integer mnemonics `add`, `sub`, `mul`, `udiv`, `sdiv`, `urem`, `srem`, `shl`,
`lshr`, `ashr`, `and`, `or`, `xor`, `not`, `umin`, `umax`, `smin`, `smax`, and
`icmp` accept a range type as `T`. The operands and result have the range type.
The operation computes on the base value and then checks that the result is in the
range; an out-of-range result traps T2 before producing a result. Division by zero
traps T1. The exact quotient of `INT_MIN / -1` is outside every range of its base
type, so it traps T2. A shift amount at least the base width traps T3. `umin`,
`umax`, `smin`, `smax`, and `icmp` are total because their result is an operand or
a truth value; `not` traps T2 when the complemented value leaves the range.
`eq`/`ne` accept every range type; the unsigned and signed ordering predicates
require the base type's signedness as in section 4.

`range_from_int T_range, %v` converts a base-type value to `T_range` and traps
T13 when the value is outside the range. `range_to_int T_range, %v` returns the
base value and is total. `ctlz`, `cttz`, `ctpop`, `bitreverse`, `bswap`, and
the overflow-result instructions are not defined on range types; a use on a
range type is rejected with V502. A `bitcast` between a range type and its base
type is rejected with V506. A `const` literal of a range type must lie in the
range (V505). A load or store of a range type checks the base representation
against the range and traps T13 on an out-of-range value. The module feature
`coda.v1.fin` is required for the range types and the two range instructions.

## 5. Arithmetic with overflow results

Each instruction in this section returns a pair `(T, i1)`: a wrapping result and
an overflow flag. The syntax is

```
%r, %o = uadd_with_overflow T %a, %b
```

The two results are defined by the instruction, not by a first-class aggregate.
A call or another instruction cannot consume the pair as one value. The
operands are both `T`, the first result is `T`, and the second result is `i1`.
No state effect, no state token, and no trap. The flag is `1` when the exact
mathematical result is not representable in `T` under the named interpretation,
and `0` otherwise. The result is always the wrapping bit pattern of the exact
result. The function must not declare `trap` for these instructions.

- `uadd_with_overflow`: `r = (a + b) mod 2^w`; `o = 1` iff `a + b >= 2^w` in
  unsigned arithmetic.
- `sadd_with_overflow`: `r = (a + b) mod 2^w`; `o = 1` iff the signed
  mathematical sum lies outside `[-2^(w-1), 2^(w-1) - 1]`.
- `usub_with_overflow`: `r = (a - b) mod 2^w`; `o = 1` iff `a < b` in unsigned
  arithmetic.
- `ssub_with_overflow`: `r = (a - b) mod 2^w`; `o = 1` iff the signed
  mathematical difference lies outside `[-2^(w-1), 2^(w-1) - 1]`.
- `umul_with_overflow`: `r = (a * b) mod 2^w`; `o = 1` iff the unsigned product
  is at least `2^w`.
- `smul_with_overflow`: `r = (a * b) mod 2^w`; `o = 1` iff the signed
  mathematical product lies outside `[-2^(w-1), 2^(w-1) - 1]`.

The formulas apply at every width in `W`, including `i1`. For `i1`, `sadd` sets
`o = 1` exactly when both bits are `1` (the sum is `-2`); `ssub` sets `o = 1`
when the first bit is `0` and the second is `1` (the difference is `1`);
`smul` sets `o = 1` exactly when both bits are `1` (the product is `1`, outside
`[-1, 0]`).

Verifier rules: V501 for a wrong operand count; V502 for an operand type that
is not `T`; V503 if the result list is not exactly `(T, i1)`; V508 if the width
is outside `W`. Valid: `%r, %o = uadd_with_overflow i32 %a, %b`. Invalid:
`%r = uadd_with_overflow i32 %a, %b` (V503: missing overflow result);
`%r, %o = uadd_with_overflow i32 %a, %b` with `%o` bound to `i32` (V503);
`%r, %o = sadd_with_overflow f32 %a, %b` (V502).

## 6. Integer comparison

**`icmp`** — `%r = icmp pred T %a, %b`.

`pred` is one of the ten predicates

`eq`, `ne`, `ult`, `ule`, `ugt`, `uge`, `slt`, `sle`, `sgt`, `sge`.

Types: `T` is either an integer type in `W` or a pointer type `ptr<AS>`. Both
operands have type `T`; the result is `i1`. Effects: none. Traps: none.

Semantics for integers: `eq` and `ne` compare the `w`-bit patterns for equality.
The `u` predicates compare the unsigned values of the patterns. The `s`
predicates compare the two's-complement signed values. For `i1`, the unsigned
order is `0 < 1` and the signed order is `-1 < 0`, so `ult` and `slt` differ on
the bit pair `(1, 0)`: `ult` is false and `slt` is true. For every other width,
the same interpretation applies.

Semantics for pointers: only `eq` and `ne` are legal. `eq` is true when the two
pointers have the same address space and denote the same address; the null
pointer equals the null pointer. `ne` is the negation. Pointer comparison does
not require a live origin, does not trap, and grants no dereferenceability or
permission. A pointer ordering predicate is rejected with V507
(`invalid_comparison_predicate`), and a pointer type is never ordered.

Verifier rules: V501 for a wrong operand count; V502 if the operand types differ
or are neither integer nor pointer; V503 if the result is not `i1`; V507 if the
predicate is not in the closed set or is not legal for the operand type; V508
for an integer width outside `W`. Valid: `%c = icmp ult i32 %a, %b`. Invalid:
`%c = icmp ult ptr<0> %p, %q` (V507: pointer ordering); `%c = icmp slt f32 %a,
%b` (V507: float operand); `%c = icmp eq i32 %a` (V501).
