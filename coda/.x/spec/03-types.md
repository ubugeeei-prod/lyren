# Type system, layout, and type validation

[← 02-modules-03](02-modules-03.md) · [Contents](README.md) · [03-types-02 →](03-types-02.md)

[Coda Wire alpha](contracts.md#extension-proposal) · “Wire v1” here denotes this proposal · Part 1 of 4

This chapter continues in the following files.

- [03 · 4. Linear types, state tokens, and linear handles](03-types-02.md)
- [03 · 9. Size, alignment, and layout](03-types-03.md)
- [03 · 11. Linear type placement rules](03-types-04.md)

Status: normative Wire v1 type specification. This file is part of
[IR](02-modules.md). The authoritative type names, primitive widths, effect tokens,
trap codes, target set, limits, and verifier error codes are in
[`36-registry.md`](36-registry.md). The text and binary grammar is in
[`17-wire.md`](17-wire.md); CFG and SSA rules are in
[`04-values.md`](04-values.md); memory and state rules are in
[memory and effects](09-memory.md).

Wire v1 has a closed type set. The set contains scalar types, pointers,
vectors and masks, arbitrary-width integers, `f128`, `fin` and range types,
views and collections, aggregates, linear state tokens and handles, GC
references, channels, exceptions, and the built-in sums. The nominal symbols
that appear as type arguments are the module-declared effect operations,
regions, and exceptions. A type expression that uses a constructor outside
this specification is rejected with V300 or V301. Type aliases are
transparent. Two types are equal when their expanded forms are structurally
equal; function types and handler rows are equal up to renaming of bound row
variables. Layout is deterministic for a fixed target descriptor. Padding is
unspecified but is not poison and is not observable through language-level
equality.

Some examples in this file show a fragment of a function body. A fragment is
valid when it can be placed in a function whose parameter list, result list,
effect set, and calling convention match the fragment. A fragment that uses a
value not defined in the fragment assumes that value is a function parameter of
the enclosing function. A complete example states the enclosing function.

## 1. Type categories

A type expression denotes exactly one of the following expanded forms:

- a primitive type: `i1`, `i8`, `i16`, `i32`, `i64`, `i128`, `int<N>`,
  `uint<N>`, `f16`, `f32`, `f64`, `f128`, `fin<N>`, or `range<T, L, H>`;
- a pointer type: `ptr<AS>`;
- a vector or mask type: `vector<T, N>` or `mask<N>`;
- a linear state token type: `state` or `region<@r>`;
- a linear handle type: `future<R, T>`, `task<R, T>`, `thread<R, T>`,
  `cont<A, B>`, `handler<H>`, or `handler_scope`;
- a linear verifier token type: `cert`;
- a non-linear opaque exception handle: `exception`;
- a zero-payload marker type: `unit` or `never`;
- a function type: `fn<...>`;
- an aggregate type: a struct, an enum, a niche enum, an array, or a tuple;
- a view or collection type: `slice<T>`, `mut slice<T>`, `span`, `mut span`,
  `owned_span`, or `vec<T>`;
- a handle or reference type: `gc<AS>`, `channel<T>`, `waker`, or
  `module_handle`;
- a built-in sum type: `poll<T>` or `channel_result<T>`;
- a type alias reference, which is expanded before the form is used.

The following predicates are used throughout this specification.

| Predicate | Types accepted | Use |
| --- | --- | --- |
| `first_class(T)` | primitive types other than `unit` and `never`, `ptr<AS>`, `vector<T, N>`, `mask<N>`, `fn<...>`, valid struct, valid enum, valid niche enum, valid array, valid tuple, `slice<T>`, `mut slice<T>`, `span`, `mut span`, `owned_span`, `vec<T>`, `gc<AS>`, `channel<T>`, `waker`, `module_handle`, `poll<T>`, and `channel_result<T>` | SSA values, block parameters, instruction results, function parameters and results, aggregate fields, memory accesses |
| `value(T)` | `first_class(T)`, `state_token(T)`, `linear(T)`, `exception` | SSA values and signature positions |
| `signature(T)` | `value(T)` | function parameter and result types |
| `aggregate_field(T)` | `first_class(T)`; an enum payload may also be `unit` | struct fields, array elements, enum payloads, tuple elements |
| `global_type(T)` | `first_class(T)` except `slice<T>`, `mut slice<T>`, `span`, `mut span`, `owned_span`, and `vec<T>` | global declarations |
| `memory_type(T)` | `first_class(T)` | `load` and `store` type operands |
| `const_type(T)` | primitive types, `ptr<AS>`, `fn<...>`, `gc<AS>`, valid struct, valid enum, valid niche enum, valid array, valid tuple, `vector<T, N>`, `mask<N>`, `poll<T>`, and `channel_result<T>` whose component types are `const_type` | constant expressions and global initializers |
| `linear(T)` | `state`, `cert`, `region<@r>`, `future<R, T>`, `task<R, T>`, `thread<R, T>`, `cont<A, B>`, `handler<H>`, `handler_scope` | linearity and placement rules |
| `state_token(T)` | `state`, `region<@r>` | state token positions and state-consuming instructions |
| `lane(T)` | `i8`, `i16`, `i32`, `i64`, `i128`, `int<N>`, `uint<N>`, `f16`, `f32`, `f64`, `f128` | vector lane types |

`unit` and `never` are not first-class value types. `multi` is not a type at
all; it is the internal name of a signature result list. A position that
requires `first_class(T)` rejects `state`, `cert`, `region<@r>`, the linear
handles, `exception`, `unit`, `never`, and `multi`. A position that requires
`value(T)` rejects `unit`, `never`, and `multi`. A function parameter or
result that is `unit`, `never`, or `multi` is rejected with V314. A `unit` or
`never` in another value position is rejected with V312. A `multi` used outside
a signature result list is rejected with V311. A linear type in a memory,
aggregate, global, or constant position is rejected with V310 and V629. An
`exception` in a memory, aggregate, global, or constant position is rejected
with V639.

## 2. Primitive types

### 2.1 Intuition

A primitive type is a fixed-width machine value. The integer types are
two's-complement bit patterns of a fixed width. `i1` is a one-bit value that is
written as `bool` when the program means a truth value; `bool` is only an
alias. The floating-point types are IEEE 754 binary16, binary32, and binary64.
A pointer is an opaque value that carries an address space; it does not carry
the pointee type. `state` and `cert` are linear tokens that order effects and
prove disjointness; they have no memory representation. `unit` marks a
payload-free enum variant. `never` is an uninhabited marker. A function type
is a code pointer with a signature.

### 2.2 Formal rules

The scalar, token, and handle table is:

| Type | Meaning | Size (bytes) | Alignment (bytes) | Valid values | Memory-storable |
| --- | --- | ---: | ---: | --- | --- |
| `i1` / `bool` | one-bit integer; `bool` is an alias | 1 | 1 | 0 or 1 | yes |
| `i8` | eight-bit two's-complement integer | 1 | 1 | all eight-bit patterns | yes |
| `i16` | sixteen-bit two's-complement integer | 2 | 2 | all sixteen-bit patterns | yes |
| `i32` | thirty-two-bit two's-complement integer | 4 | 4 | all thirty-two-bit patterns | yes |
| `i64` | sixty-four-bit two's-complement integer | 8 | 8 | all sixty-four-bit patterns | yes |
| `i128` | one-hundred-twenty-eight-bit two's-complement integer | 16 | 16 | all 128-bit patterns | yes |
| `int<N>` | signed `N`-bit two's-complement integer for `1 <= N <= 65535` | `ceil(N / 8)` | `min(target maximum alignment, largest power of two dividing size)` | all `N`-bit patterns | yes |
| `uint<N>` | unsigned `N`-bit integer for `1 <= N <= 65535` | `ceil(N / 8)` | `min(target maximum alignment, largest power of two dividing size)` | all `N`-bit patterns | yes |
| `f16` | IEEE 754 binary16 | 2 | 2 | all bit patterns | yes |
| `f32` | IEEE 754 binary32 | 4 | 4 | all bit patterns | yes |
| `f64` | IEEE 754 binary64 | 8 | 8 | all bit patterns | yes |
| `f128` | IEEE 754 binary128 | 16 | 16 capped at the target maximum alignment | all 128-bit patterns | yes |
| `fin<N>` | unsigned range type with values in `[0, N)` | layout of `uint<w>` where `w` is the smallest integer width that represents `N - 1` | layout of `uint<w>` | values in `[0, N)` | yes |
| `range<T, L, H>` | integer range type with values in `[L, H]` | layout of `T` | layout of `T` | values in `[L, H]` | yes |
| `ptr<AS>` | opaque pointer in address space `AS` | pointer width of `AS` | pointer width of `AS` | valid pointer or null | yes |
| `state` | linear memory and effect state token | no memory representation | no memory representation | one linear token | no |
| `cert` | linear verifier certificate token | no memory representation | no memory representation | one linear token | no |
| `region<@r>` | linear region state token | no memory representation | no memory representation | one linear token | no |
| `future<R, T>` | linear one-owner future handle | no memory representation | no memory representation | one linear handle | no |
| `task<R, T>` | linear submitted task handle | no memory representation | no memory representation | one linear handle | no |
| `thread<R, T>` | linear thread handle | no memory representation | no memory representation | one linear handle | no |
| `cont<A, B>` | linear one-shot continuation | no memory representation | no memory representation | one linear handle | no |
| `handler<H>` | linear handler value | no memory representation | no memory representation | one linear handle | no |
| `handler_scope` | linear installed handler scope | no memory representation | no memory representation | one linear handle | no |
| `exception` | opaque non-linear exception handle | no memory representation | no memory representation | one live handle | no |
| `unit` | single value with no payload | 0 | 1 | the single unit value | no |
| `never` | uninhabited type | 0 | 1 | no values | no |
| `fn<...>` | function reference | default pointer width | default pointer width | code pointer | yes |

The closed integer types `i1`, `i8`, `i16`, `i32`, `i64`, and `i128` retain
their closed widths. `int<N>` and `uint<N>` extend the integer set to every
width `N` in `1` through `65535`; a width outside that range is rejected with
V508. `int<N>` and `uint<N>` are distinct from each other and from the closed
`iN` spelling of the same width. `i1` accepts only the values 0 and 1; any
other bit pattern is not a valid `i1` value. `bool` and `i1` are the same type.
The floating-point types use IEEE 754 semantics with round-to-nearest-even.
NaN payloads are preserved and a NaN is not canonicalized unless a fast-math
attribute is present; the `coda.v1.fastmath` feature adds the explicit
fast-math attribute of section 10.8. `f16`, `f32`, `f64`, and `f128` have sizes
2, 4, 8, and 16 and natural alignments 2, 4, 8, and 16, each capped at the
target maximum alignment.

A pointer type `ptr<AS>` requires an address space identifier in 0 through 255.
The identifier must be declared by the target descriptor; an undeclared
address space is rejected with V306. A pointer type with a malformed address
space is rejected with V307. The pointer size and alignment are the pointer
width of the address space. Address space 0 is always declared. The target
descriptor's default pointer width is the width of address space 0. The
standard address spaces are 0 `generic`, 1 `stack`, 2 `heap`, 3 `global`, 4
`function`, 5 `constant`, 6 `thread_local`, and 7 `device`; identifiers 8
through 255 are reserved in v1. The v1 target profiles declare only
identifiers 0 through 7, and a v1 descriptor that declares an identifier in 8
through 255 is rejected with V707. Address space 6 is available on hosted
ELF64, Mach-O, PE/COFF, and Wasm profiles and absent on freestanding and board
profiles; a module that declares or uses address space 6 without the profile
support or `coda.v1.tls` is rejected with V707 or V116.

A function type has the form

```
fn<[<row-binder> {, <row-binder>},] cc <cc>, effects <row>,
   (<parameter types>) -> (<result types>)>
```

The calling convention is one of `coda`, `c`, `sysv64`, `aapcs64`, `win64`,
`aapcs32`, and `wasm`. The effect position is a row, not a set; section 10
defines the row grammar, row variables, allowances, subtyping, subtraction,
and token images. The parameter and result lists are ordered. The state and
region token parameters, when present, precede the ordinary parameters; the
state and region token results, when present, follow the ordinary results.
Section 10.5 fixes the exact token order. A function type is structural: two
function types are equal exactly when their row binders are alpha-equivalent,
their calling conventions are equal, their effect rows are equal, and their
parameter and result types are equal element by element. Parameter and result
labels are not part of the type. Function types are covariant in the effect
row for the subtyping relation of section 10.4; parameters and results remain
invariant.

`unit` and `never` have size 0 and alignment 1. They are not memory-storable.
`state`, `cert`, `region<@r>`, and the linear handles have no memory
representation; they cannot be loaded or stored, cannot be fields of an
aggregate, and cannot be global types. `exception` is a non-linear opaque
handle with no memory representation; it may be an SSA value, a block
parameter, a function parameter, or a function result, but it is not
memory-storable and is rejected with V639 in a memory, aggregate, global, or
constant position. A function parameter or result that is `unit`, `never`, or
`multi` is rejected with V314. A `unit` or `never` used as an SSA operand or
result is rejected with V312. `never` in an aggregate field or element is
rejected with V312 or V313. A linear type in an aggregate field, element,
global, or memory value is rejected with V310; the verifier also reports V629
for the same placement violation.

### 2.3 Examples

Valid primitive declarations and values:

```
type @byte = i8
type @flag = bool
type @word = i32
type @wide = i128
type @half = f16
type @single = f32
type @double = f64
```

`@flag` and `i1` are equal types. `@byte` is a transparent alias for `i8`.
The following are invalid:

```
type @bad_width = i24          // V300 or V301: width is not in the closed set
type @bad_ptr = ptr<300>       // V307: address space is outside 0 through 255
type @bad_ptr2 = ptr<9>        // V306: address space 9 is not declared
type @bad_fn = fn<cc fastcall, effects { }, () -> ()>  // V315: unknown convention
type @bad_state = struct { @s: state }  // V310: state in an aggregate
type @bad_unit = struct { @u: unit }    // V313: unit is not a first-class field
type @bad_never = struct { @n: never }  // V312 or V313: never in an aggregate
```

A `const` of a primitive type uses a literal of that type. The canonical text
writer emits the unsigned decimal bit pattern for an integer and the
hexadecimal bit pattern for a float. The verifier rejects a literal that does
not fit the type with V505.

### 2.4 `f128`

`f128` is IEEE 754 binary128 with round-to-nearest-even. It has size 16 and
natural alignment 16, capped at the target maximum alignment. Every 128-bit
pattern is a value. A `const f128` literal is a hexadecimal bit pattern of
exactly 32 hexadecimal digits, or a finite decimal or exponent literal rounded
to nearest-even; infinities and NaN payloads are written in hexadecimal and
are never canonicalized. The scalar floating-point instructions of
[`05-scalar.md`](05-scalar.md) accept `f128` wherever they
accept `f16`, `f32`, or `f64`; `fptrunc` and `fpext` convert between `f128`
and the narrower formats; `fptoui`, `fptosi`, `uitofp`, and `sitofp` convert
between `f128` and integer types, trapping T13 only for an out-of-range or
non-finite `fptoui` or `fptosi` conversion. `f128` is first-class,
memory-storable, and `const_type`. The module feature `coda.v1.f128` is
required. An `f128` value may cross an external ABI boundary only when the
target descriptor declares the `f128` ABI capability and the binding record
provides the codec; otherwise the import or export is rejected with V705.

### 2.5 Arbitrary-width integers

`int<N>` is a signed two's-complement integer of `N` bits and `uint<N>` is an
unsigned integer of `N` bits. `N` is an unsigned 16-bit width in `1` through
`65535`; `N = 0` or `N > 65535` is rejected with V508. `int<N>` and `uint<N>`
are distinct types; neither equals the closed `iN` spelling of the same
width, and `int<N>` does not equal `uint<N>`. The closed `iN` types retain
both signed and unsigned operations. For `int<N>` and `uint<N>`, the
signedness of the type fixes the legal signed predicates and signed division
forms, and the value range is `[-2^(N-1), 2^(N-1)-1]` for `int<N>` and
`[0, 2^N-1]` for `uint<N>`. All `N`-bit patterns are values of the type under
the two's-complement interpretation.

An integer literal is accepted when it denotes an `N`-bit pattern under the
rule of section 2.2; the canonical writer emits the unsigned decimal bit
pattern. A negative literal `-m` denotes `2^N - m` with `1 <= m <= 2^(N-1)`.
The size is `ceil(N / 8)` bytes. The natural alignment is the largest power
of two that divides the size, capped at the target maximum alignment and at
least 1. In memory the value occupies the low `N` bits in target byte order;
the unused high bits of the last byte are zero on store and must be zero on
load, otherwise the load traps T13. A `const` of an arbitrary-width integer is
total and deterministic. The arithmetic, bit, comparison, overflow-result, and
conversion instructions of [`05-scalar.md`](05-scalar.md)
apply to `int<N>` and `uint<N>` with the signedness restrictions of that file.
`trunc`, `zext`, `sext`, and `bitcast` accept arbitrary-width integer pairs;
`bitcast` requires equal size and permits the identity reinterpretation of
`int<N>`, `uint<N>`, and the closed integer of the same size. A `const` of an
arbitrary-width integer is `const_type`; `fin` and `range` values may use it
as their base type. The module feature `coda.v1.wideint` is required for
`int<N>` or `uint<N>` with `N` outside
the closed `8`, `16`, `32`, `64`, and `128` set and for every instruction
whose operand or result type is such an arbitrary width.

### 2.6 `fin` and range types

`fin<N>` is an unsigned range type with values in `[0, N)`. `N` is an unsigned
64-bit bound in `1` through `2^64 - 1`; `N = 0` is rejected with V505. The base
width `w` is the smallest integer width in `1` through `64` that represents
`N - 1`; the layout, alignment, and ABI class of `fin<N>` are those of
`uint<w>`. `range<T, L, H>` is a range type over an integer base type `T`
(closed or arbitrary width) with values in `[L, H]`, where `L` and `H` are
literals of `T` and `L <= H`; its layout, alignment, and ABI class are those
of `T`. A range type is first-class, memory-storable, and `const_type`; a
`const` literal must lie in the range or is rejected with V505. In memory the
representation is the base type; a load or store that observes a value outside
the range traps T13 before producing or writing a value.

Range arithmetic is checked. `add`, `sub`, `mul`, `udiv`, `sdiv`, `urem`,
`srem`, `shl`, `lshr`, `ashr`, and the bitwise operations produce a value of
the same range type; if the exact result is outside the range the instruction
traps T2, and division by zero and signed division overflow trap T1 or T2 as
for the base type. `umin`, `umax`, `smin`, `smax`, and `icmp` are total and
compare the base values. `range_from_int T_range, %v` converts a value of the
base type to the range type and traps T13 when the value is outside the range.
`range_to_int T_range, %v` returns the base value and is total. A `bitcast`
between a range type and its base type is rejected with V506; use the two
range instructions. `ctlz`, `cttz`, `ctpop`, `bitreverse`, `bswap`, and the
overflow-result instructions are defined on integer types, not on range
types; convert to the base type first. The module feature `coda.v1.fin` is
required for `fin<N>`, `range<T, L, H>`, and the two range instructions.

### 2.7 Vector and mask types

`vector<T, N>` is a vector of `N` lanes of the lane type `T`, and `mask<N>` is
an `N`-lane truth mask. `N` is an unsigned 16-bit lane count in `1` through
`65535`; the total bit width `N * width(T)` of a vector and the bit width `N`
of a mask must not exceed `65536`. A lane type is an integer type other than
`i1` or a floating-point type in `{f16, f32, f64, f128}`; a vector with an
`i1` lane is rejected with V301 and a mask must be written `mask<N>`. A vector
or mask is first-class, memory-storable, and `const_type`; it may be a
function parameter or result, a block parameter, an instruction result, an
aggregate field, and a global.

The layout of `vector<T, N>` is `N * size(T)` bytes with no padding between
lanes and alignment `align(T)` capped at the target maximum alignment. The
layout of `mask<N>` is `ceil(N / 8)` bytes with alignment 1; lane `i` is bit
`i mod 8` of byte `i / 8`, lane 0 is the least significant bit, and the unused
high bits of the last byte are zero on store and must be zero on load,
otherwise the load traps T13. The vector and mask instructions of
[`05-scalar.md`](05-scalar.md) and the vector memory
instructions of [`08-pointers.md`](08-pointers.md) are the
only operations on these types. Floating-point vector operations use strict
IEEE 754 semantics with round-to-nearest-even in every lane and preserve NaN
payloads; a reduction folds lanes in increasing lane index order with one
rounding after each step and does not reassociate or fuse unless an explicit
fast-math attribute is present. The module feature `coda.v1.simd` is required.
A vector or mask may cross an external ABI boundary only when the target
descriptor declares a matching vector ABI and a binding declares the `simd`
protocol; otherwise the import or export is rejected with V705. A vector or
mask operation whose required target feature is not declared by the target
descriptor is rejected with V711 unless it is inside a function whose
`requires` set contains that feature.

### 2.8 View and collection types

`slice<T>` is a read-only borrowed contiguous view of `T`, `mut slice<T>` is a
writable borrowed view of `T`, `span` is a read-only borrowed byte view, `mut
span` is a writable borrowed byte view, `owned_span` is an owned byte buffer
with a release function, and `vec<T>` is an owned growable buffer of `T`. The
writeability is part of the type: `slice<T>` and `mut slice<T>` are distinct,
as are `span` and `mut span`. A writable view converts to a read-only view
only with the `view_read` instruction; a read-only view cannot be converted to
a writable view. The element type `T` of `slice<T>` and `vec<T>` must be
first-class and non-linear.

Every view type carries the five-point contract of the external ABI: address,
length, owner, writeability, and release function. The canonical record is:

| Type | Address | Length | Owner | Writeability | Release |
| --- | --- | --- | --- | --- | --- |
| `slice<T>` | `ptr<0>` | pointer-width unsigned count | borrowed from the enclosing owner | read-only | none |
| `mut slice<T>` | `ptr<0>` | pointer-width unsigned count | borrowed from the enclosing owner | writable | none |
| `span` | `ptr<0>` | pointer-width unsigned byte count | borrowed from the enclosing owner | read-only | none |
| `mut span` | `ptr<0>` | pointer-width unsigned byte count | borrowed from the enclosing owner | writable | none |
| `owned_span` | `ptr<0>` | pointer-width unsigned byte count | the value itself | writable | the stored release function |
| `vec<T>` | `ptr<2>` | pointer-width unsigned element count | the value itself | writable | `vec_release` |

The layout of `slice<T>`, `mut slice<T>`, `span`, and `mut span` is two
pointer-width words: address at offset 0 and length at offset `P`, where `P`
is the pointer width of address space 0; the size is `2P` and the alignment is
the alignment of `ptr<0>`. The layout of `owned_span` and `vec<T>` is four
pointer-width words: address, length, capacity or context, and the release
context; the size is `4P` and the alignment is the alignment of `ptr<0>`. The
`owned_span` release field has the type `fn<cc coda, effects { free, trap },
(ptr<0>, ptr<0>) -> ()>` and is called with the context and the address. The
length is a non-negative integer; a negative length in a value is rejected by
the operation that produces it or traps T4 at the access.

Views and owned buffers are first-class and memory-storable; they are not
global types and are not `const_type`. The frontend owns the source borrowing
and ownership obligations; Coda enforces the runtime bounds, alignment,
initialization, permission, origin, and release traps. A use of an address,
length, or view after its owner has been released or its region has ended is
rejected by the memory rules with T8, T11, or T13 as appropriate. The module
feature `coda.v1.collections` is required for `slice<T>`, `mut slice<T>`,
`span`, `mut span`, `owned_span`, `vec<T>`, and their instructions;
`coda.v1.mutable_views` is required for `mut slice<T>` and `mut span` and
implies `coda.v1.collections`. A view or collection crosses an external ABI
boundary only with a binding record that fixes the five-point contract;
otherwise the import or export is rejected with V705.

### 2.9 Handles, concurrency types, and built-in sums

`region<@r>` is a linear region state token for the declared region `@r`.
`future<R, T>`, `task<R, T>`, and `thread<R, T>` are linear one-owner handles
whose row argument `R` is the body or entry row and whose type argument `T` is
the result type. `cont<A, B>` is a linear one-shot continuation expecting `A`
and returning `B`. `handler<H>` is a linear handler value for the closed row
`H` of explicit operation items; `H` has no tail variable. `handler_scope` is
the linear installed-handler scope. These types have no memory representation,
are not first-class, and follow the linear placement and use rules of section
11. `R` is a row expression; a free row variable in `R` must be bound by an
enclosing function declaration or function type or the type is rejected with
V630. `T` must be first-class and non-linear; a body with no results uses a
zero-field struct. `cont<A, B>` requires first-class non-linear `A` and `B`.
`handler<H>` requires `H` to be a closed row; a tail variable in `H` is
rejected with V633.

`gc<AS>` is a non-linear GC reference in address space `AS`; in v1 `AS` must
be the heap address space 2, and another address space is rejected with V640.
`channel<T>` is a non-linear channel handle whose element type `T` is
first-class and non-linear; a linear element is rejected with V637. `waker` is
a non-linear wake handle, `module_handle` is a non-linear dynamic-loader
handle, and `exception` is the non-linear opaque exception handle of section
2.2. `gc<AS>`, `channel<T>`, `waker`, and `module_handle` are first-class and
memory-storable; `exception` is a `value` but is not memory-storable.
`gc<AS>` cannot be converted to or from an integer or a pointer: `ptrtoint`,
`inttoptr`, `addrspacecast`, and a non-identity `bitcast` are rejected with
V617 or V506. A GC reference is a root when it is a global, a `gc_root` slot,
a live SSA value at a safepoint, a channel buffer, an exception object, or a
thread-local instance.

`poll<T>` is the built-in sum with variants `@pending: unit` and `@ready: T`;
`channel_result<T>` is the built-in sum with variants `@closed: unit` and
`@value: T`. Both require first-class non-linear `T`. They are first-class,
memory-storable, and `const_type` when `T` is `const_type`; they use the enum
layout and the enum instructions with the fixed variant names, and their
canonical spelling is the built-in name rather than the expanded enum.
`poll<T>` and `channel_result<T>` are distinct from every user enum even when
the variant names and payloads match. The built-in sums have no user-defined
tag type; `enum_tag` returns 0 for the payload-free variant and 1 for the
payload variant, and `enum_payload` accepts `@ready` for `poll<T>` and
`@value` for `channel_result<T>`.

### 2.10 Fast-math attribute

With `coda.v1.fastmath`, a floating-point arithmetic, comparison, or
conversion instruction may carry an optional fast-math attribute `fast {
flags }`. The flags are `nnan`, `ninf`, `nsz`, `arcp`, `contract`, `reassoc`,
and `afn`; they are a set and the canonical writer emits them in that order.
The attribute permits the named relaxation for that instruction: no NaN, no
infinity, preserve the sign of zero, allow reciprocal, allow fused
multiply-add contraction, allow reassociation, and allow approximate
functions. An absent attribute means strict IEEE 754 semantics with no
reassociation and no implicit fusion. The attribute is an instruction
attribute, not part of a type; the module feature `coda.v1.fastmath` is
required when any instruction carries it. A fast-math attribute on an integer
instruction or on an instruction that is not a floating-point arithmetic,
comparison, or conversion is rejected with V504.

The [`fast` profile](https://github.com/ubugeeei-prod/lyren/blob/a12ed0e2/lyren/.x/spec/15-numeric.md#floating-semantics)
of Lyren permits only the contraction of a single-use multiply into the add that
consumes it. A lowering from Lyren may therefore emit `contract` and no other
flag, unless the source opts in explicitly.

## 3. Address spaces and pointer types

### 3.1 Intuition

An address space is a target-defined region with its own pointer width and byte
order. The generic address space is the default. A pointer is an opaque value:
`ptr<2>` does not say what is stored at the address. A pointer in address space
0 can refer to another address space only through an explicit
`addrspacecast` that the target descriptor declares. A pointer value is either
a valid pointer with a live origin or null; a non-null pointer constant is not
available in the text form.

### 3.2 Formal rules

Address space identifiers are unsigned integers in 0 through 255. Every address
space used by a module must be declared by the target descriptor. Address space
0 is always declared. The target descriptor's address-space record contains an
identifier, a name, a pointer width, and an endian. The pointer width is 32 or
64; the endian is `little` or `big`. The pointer width of address space 0 must
equal the target descriptor's default pointer width; the endian of address
space 0 must equal the target descriptor's endian. A mismatch is rejected with
V701, V702, or V707. The address space count is at most 256; a larger count is
rejected with V815.

A `ptr<AS>` type has size equal to the pointer width of `AS` and alignment
equal to the pointer width of `AS`. On a 64-bit address space a pointer is 8
bytes with alignment 8; on a 32-bit address space a pointer is 4 bytes with
alignment 4. A pointer type is memory-storable. A pointer value may be null.
A null pointer has no live origin. A pointer arithmetic operation preserves the
base pointer's origin; `ptr_diff` requires both operands to have the same live
origin. `addrspacecast` preserves the origin only when the target descriptor
declares the mapping. `ptrtoint` and `inttoptr` are checked conversions; an
integer alone does not manufacture a live origin. The detailed provenance rules
are in `09-memory.md`.

The address space of a pointer affects the legal memory operations. A load,
store, copy, fill, atomic operation, allocation, or free in an address space
that the target does not allow is rejected with V607 or V706. The target
descriptor's address-space mapping is part of the module identity and of every
cache key.

### 3.3 Examples

Valid pointer types:

```
type @generic_ptr = ptr<0>
type @heap_ptr = ptr<2>
type @global_ptr = ptr<3>
type @code_ptr = ptr<4>
```

A 64-bit target lays out `ptr<0>` and `ptr<2>` as 8 bytes with alignment 8. A
32-bit target lays them out as 4 bytes with alignment 4. A global's address is
produced by `addr_of @global` and has type `ptr<3>`. A function reference is
produced by `addr_of @function` and has the function's `fn<...>` type.

Invalid pointer types and uses:

```
type @p = ptr<9>              // V306: address space 9 is not declared
type @q = ptr<0>              // valid on a target that declares address space 0
%x = load ptr<9>, %p, align 8, state %s  // V306 or V607: undeclared address space
%g = addrspacecast ptr<0> ptr<9> %p   // V306: target address space is undeclared
%i = ptrtoint ptr<2> i32 %p           // V506 if the pointer width is 64
```
