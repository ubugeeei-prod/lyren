# Type system, layout, and type validation

Status: normative Wire v1 type specification. This file is part of
`02-ir-v1`. The authoritative type names, primitive widths, effect tokens,
trap codes, target set, limits, and verifier error codes are in
[MASTER-LEDGER.md](../MASTER-LEDGER.md). The text and binary grammar is in
[wire-format.md](wire-format.md); CFG and SSA rules are in
[cfg-and-ssa.md](cfg-and-ssa.md); memory and state rules are in
`03-memory-and-effects`.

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
[instructions-scalar.md](instructions-scalar.md) accept `f128` wherever they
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
conversion instructions of [instructions-scalar.md](instructions-scalar.md)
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
[instructions-scalar.md](instructions-scalar.md) and the vector memory
instructions of [instructions-pointer.md](instructions-pointer.md) are the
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
are in `03-memory-and-effects/memory-model.md`.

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

## 4. Linear types, state tokens, and linear handles

### 4.1 Intuition

`state` is a token that orders memory effects on a path. `cert` is a token that
proves two memory ranges are disjoint. `region<@r>` is a state token restricted
to the origins of region `@r`. `future<R, T>`, `task<R, T>`, `thread<R, T>`,
`cont<A, B>`, `handler<H>`, and `handler_scope` are linear handles for the
concurrency, continuation, and handler features. Every linear type is defined
once and must be used exactly once on every path that continues. A linear
value is not a memory value and cannot be stored, copied into an aggregate, or
placed in a global. A linear value is an SSA value, so the verifier can follow
it through block parameters, branches, calls, and returns.

### 4.2 Formal rules

The linear types are `state`, `cert`, `region<@r>`, `future<R, T>`,
`task<R, T>`, `thread<R, T>`, `cont<A, B>`, `handler<H>`, and `handler_scope`.
A linear value may be a function parameter, a function result, a block
parameter, an instruction result, or an instruction operand. A linear value
may not be stored in memory, placed in an aggregate, or passed through a
global. A linear type in a struct field, an enum payload, an array element, a
tuple element, a global, a constant expression, or a memory access type is
rejected with V310 and V629. A linear type in a function signature is allowed,
subject to the token-position rule of section 10.5 and the linearity rules of
section 11.

A `state` or `region<@r>` value is consumed by every effectful instruction that
uses that state token and by the terminators `return`, `trap`, `unreachable`,
`diverge`, `fail`, `throw`, and `resume_unwind` when they carry the token. A
state token may not be duplicated or dropped. A `cert` value is consumed by
`state_split` and by no other instruction. A `cert` may be passed through block
parameters and edges so that it reaches its consuming split. A state token may
be passed to every successor edge of a `br` or `switch`; the verifier treats
the edge uses as mutually exclusive, so the token is used once on each path.
The full linearity rules are in
`03-memory-and-effects/state-tokens-and-linearity.md`.

A function's state token parameters and results are fixed by its effect row.
The row contributes a global `state` token when its token image contains a
state effect that is not represented by an explicit `state<@r>` item, and it
contributes one `region<@r>` token for each explicit `state<@r>` item. The
parameters are the global `state` token, when present, followed by the region
tokens in the module declaration order of their regions. The results are the
region tokens in the same order followed by the global `state` token, when
present. A function with only region state effects has region tokens as its
state tokens and no global `state` token. A violation is rejected with V316 or
V641. A state token operand or result that is not typed `state` or
`region<@r>` is rejected with V602. A state token used twice on one path is
rejected with V604; a state token that is not used on a path is rejected with
V605; a state linearity violation is rejected with V603.

### 4.3 Examples

A valid stateful function signature:

```
fn @bump(%s: state, %x: i32) -> (i32, state)
    cc coda effects { read, write, trap } inline normal
```

The state parameter is first and the state result is last. The `read`, `write`,
and `trap` effects cover the body. A valid pure function signature:

```
fn @add(%a: i32, %b: i32) -> (i32)
    cc coda effects { } inline normal
```

A valid state-pure function signature that may trap:

```
fn @divide(%a: i32, %b: i32) -> (i32)
    cc coda effects { trap } inline normal
```

Invalid signatures:

```
fn @bad1(%s: state, %x: i32) -> (i32) cc coda effects { read } inline normal
    // V316: a state effect requires a state result
fn @bad2(%x: i32, %s: state) -> (i32, state) cc coda effects { read } inline normal
    // V316: the state parameter must be first
fn @bad3(%x: i32) -> (i32) cc coda effects { read } inline normal
    // V316: a state effect requires a state parameter and a state result
fn @bad4(%s: state, %x: i32) -> (i32, state) cc coda effects { } inline normal
    // V316: a state parameter or result without a state effect
fn @bad5(%x: i32) -> (unit) cc coda effects { } inline normal
    // V314: unit is not a valid function result type
```

A linear value used twice:

```
^entry(%s: state, %x: i32):
  %a = load i32, %p, align 4, state %s
  %b = load i32, %q, align 4, state %s    // V604: %s is used twice
```

A linear value that is not consumed on a path:

```
^entry(%s: state, %x: i32):
  %r = add i32 %x, 1
  return %r, %s                        // valid: state is the last result
^other(%s_other: state, %x_other: i32):
  %r_other = add i32 %x_other, 1
  return %r_other                      // V419 or V605: state result missing
```

### 4.4 Region tokens and linear handles

A `region<@r>` token is a state token restricted to the origins granted to
region `@r`. It is created by `region_create`, split by `region_split`, merged
by `region_merge`, and returned to the global state by `region_join`. A memory
instruction may use a `region<@r>` token as its state operand when the pointer
origin is within the region's grants; an access outside the region is rejected
with V612 or V641. A region token is thread-local and cannot be captured by a
future, passed to a thread, or stored in memory.

`future<R, T>`, `task<R, T>`, and `thread<R, T>` are consumed by their
respective operations: `future_poll` consumes and returns the future,
`future_take`, `future_cancel`, `future_drop`, and `future_submit` consume it;
`task_await`, `task_cancel`, and `task_drop` consume the task; `thread_join`,
`thread_await`, `thread_race`, and `thread_detach` consume the thread handle.
A future handle is polled or submitted by its owner and is not passed to a
thread; a future that must run on another thread is submitted and becomes a
task. `cont<A, B>` is consumed exactly once by `resume` or `abort`.
`handler<H>` is consumed by `handler_install`. `handler_scope` is consumed by
`handler_remove` or implicitly by a state-consuming terminator of the current
function, which removes every live handler scope and runs its cleanup before
control transfers. A live handle that reaches a terminator without being
consumed is rejected with V603 or V605. A `cont` cannot cross a thread boundary
and is rejected with V636. A `handler_scope` is per thread and is not captured
by a future or passed to a thread.

The source ownership, borrowing, and drop obligations are frontend concerns;
Coda verifies the runtime state, authority, trap order, and these linear use
rules (ADR-035). A linear handle is not an object-ownership token and does not
make `state` or `cert` an ownership token.

## 5. `unit` and `never`

### 5.1 Intuition

`unit` is the type with exactly one value and no payload. It is used as the
payload type of a payload-free enum variant. It is not a first-class value type
in v1: a function does not return `unit`, and a struct does not have a `unit`
field. An empty product is written as a zero-field struct. `never` is the
uninhabited type. It has no values, is not a first-class value type, and cannot
be a function parameter, a function result, an aggregate field, an array
element, or a global type. Divergence is expressed by the `diverge` effect and
the `diverge` terminator, not by a `never` result.

### 5.2 Formal rules

`unit` has size 0 and alignment 1. It is the only accepted payload type for a
payload-free enum variant. A struct field, array element, function parameter,
function result, block parameter, instruction result, instruction operand, or
global type that is `unit` is rejected with V313, V314, or V312. A `const`
instruction cannot produce `unit`. A `select` type cannot be `unit`. A `bitcast`
cannot involve `unit`.

`never` has size 0 and alignment 1 and no values. A struct field, array element,
enum payload, function parameter, function result, block parameter, instruction
result, instruction operand, or global type that is `never` is rejected with
V312, V313, or V314. A `const` cannot produce `never`. A `select` type cannot be
`never`. A `bitcast` cannot involve `never`.

A zero-field struct is a first-class value with exactly one value. It has size
0 and alignment 1, and it is constructed by `struct_make` with no field
operands. It is not the same type as `unit`: the zero-field struct is a valid
function result, a valid block parameter, and a valid field of another struct;
`unit` is not.

### 5.3 Examples

Valid use of `unit` as an enum payload:

```
type @maybe_i32 = enum { @none: unit, @some: i32 }
%e1 = enum_make @maybe_i32 @none
%e2 = enum_make @maybe_i32 @some, %v
```

Valid zero-field struct:

```
type @empty = struct { }
%e = struct_make @empty
```

Invalid uses:

```
type @bad1 = struct { @u: unit }       // V313
type @bad2 = struct { @n: never }      // V312 or V313
fn @bad3(%x: unit) -> (i32) cc coda effects { } inline normal
    // V314: unit parameter
fn @bad4(%x: i32) -> (never) cc coda effects { diverge } inline normal
    // V314: never result
%x = const unit 0                      // V312: unit is not a first-class value
%y = select never %c, %a, %b           // V510 or V312: never is not a select type
```

## 6. Function types and multiple results

### 6.1 Intuition

A function type is a signature: row binders, calling convention, effect row,
ordered parameter types, and ordered result types. A function declaration adds
a name, an inline kind, optional `requires` and `unwind` attributes, an
optional resource contract, and a body. A function reference is a value of
function type. Multiple results are a signature-level list, not a first-class
aggregate. A call produces one SSA value per result. The internal name `multi`
denotes a result list and is not a type.

### 6.2 Formal rules

A function type is written as

```
fn<[<row-binder> {, <row-binder>},] cc <cc>, effects <row>,
   (<parameter types>) -> (<result types>)>
```

The calling convention is one of the seven closed names. The effect position is
a row of section 10. The parameter list and the result list are ordered. The
parameter list may be empty and the result list may be empty. The state and
region token parameters, when present, precede the ordinary parameters; the
state and region token results, when present, follow the ordinary results. The
exact token order is fixed by section 10.5. A function type that violates the
token convention is rejected with V316 or V641. A function type with a
parameter or result that is `unit`, `never`, or `multi` is rejected with V314.
A malformed function type is rejected with V305. An unknown calling convention
is rejected with V315.

Two function types are equal exactly when their row binders are
alpha-equivalent, their calling conventions are equal, their effect rows are
equal, and their parameter and result types are equal element by element. The
parameter and result labels in a function declaration are not part of the
function type. A function reference produced by `addr_of @function` has the
function's type. A function reference may be passed to `call_indirect` or
`tailcall_indirect`. A `bitcast` between a function reference and a pointer is
legal only when the target descriptor declares the function address space
mapping; the `coda.v1.fnptr` feature is required.

Multiple results are a result list. A function with result list `(i32, i32)`
returns two values. A call to it produces two SSA values in result order. A
function with result list `(i32, state)` has state as its last result. A call to
it consumes a state argument and produces a state result. A function with an
empty result list has no result values; a `return` terminator in that function
has no arguments. `multi` may appear only as the name of a result list. A
`multi` type in a struct field, an enum payload, an array element, a global
type, a function parameter, or an instruction operand is rejected with V311.

### 6.3 Examples

Valid function types:

```
type @pure_fn = fn<cc coda, effects { }, (i32) -> (i32)>
type @state_fn = fn<cc coda, effects { read, trap }, (state, ptr<2>) -> (i32, state)>
type @multi_fn = fn<cc coda, effects { }, (i32, i32) -> (i32, i32)>
type @indirect_fn = fn<cc c, effects { external, trap }, (state, i32) -> (i32, state)>
```

The following are invalid:

```
type @bad1 = fn<cc coda, effects { }, (unit) -> (i32)>          // V314
type @bad2 = fn<cc coda, effects { }, (i32) -> (never)>          // V314
type @bad3 = fn<cc coda, effects { }, (multi) -> (i32)>          // V311
type @bad4 = fn<cc fastcall, effects { }, (i32) -> (i32)>        // V315
type @bad5 = fn<cc coda, effects { read }, (i32) -> (i32)>       // V316
type @bad6 = fn<cc coda, effects { read }, (state, i32) -> (i32)> // V316
type @bad7 = fn<cc coda, effects { }, (state, i32) -> (i32, state)> // V316
```

A multiple-result call:

```
%q, %r = call @divmod(%a, %b)
```

A multiple-result function declaration:

```
fn @divmod(%a: i32, %b: i32) -> (i32, i32)
    cc coda effects { trap } inline normal
```

A call to a stateful function:

```
%r, %s2 = call @load_add(%s, %x)
```

The state argument is first and the state result is last. The call's result
list matches the callee's result list.

### 6.4 Effect rows and polymorphism

The effect position of a function type is a row. A closed row is a set of
built-in tokens, parameterized operation items, and declared operation items;
a row with a tail variable is effect-polymorphic. A row variable is bound by a
function declaration's row-binder list or by a function type's binder list.
The binder may carry an allowance `e <= { ... }`, which is an upper bound on
the row substituted for `e`. A free row variable in a value position that is
not bound by an enclosing function declaration or function type is rejected
with V630. Section 10 defines the row grammar, composition, subtyping, row
subtraction, token images, and coverage. A function type is covariant in its
effect row and invariant in its parameter and result types. An allowance is a
closed row of explicit items and has no tail variable.

A function declaration may bind row variables:

```
fn @call_pure<e <= { read, write }>(
    %f: fn<cc coda, effects { | e }, (i32) -> (i32)>, %x: i32) -> (i32)
    cc coda effects { read, write, trap }
```

The call site instantiates `e` with a row that satisfies the allowance; an
instantiation with an item outside the allowance is rejected with V632. The
closed row of a function type without `coda.v1.effect_rows` is a subset of the
twenty built-in effect tokens. A module that uses a row variable, an allowance,
a declared operation, or a parameterized operation item requires
`coda.v1.effect_rows`.

## 7. Aggregate types

### 7.1 Intuition

A struct is a product with named fields. An enum is a sum with named variants
and a tag; a niche enum is an enum that uses an invalid representation of a
payload type for a payload-free variant. A tuple is a product with positional
elements. An array is a fixed-length sequence. Aggregate field and variant
names are identifiers and are local to their aggregate. A zero-field struct is
the empty product. An enum must have at least one variant. An array length may
be zero. Recursive aggregate definitions are rejected; recursion through a
pointer is allowed because `ptr<AS>` is opaque.

### 7.2 Formal rules

A struct type is written `struct { }` for the zero-field case, or as a
comma-separated list of field records `@field: T` between braces. A field name
is an identifier matching `[a-z][a-z_0-9]{0,95}`. Field names are unique within the
struct; a duplicate is rejected with V214. A struct may have zero fields; a
zero-field struct has size 0 and alignment 1 and is equivalent to `unit` for
layout. A struct may have at most 4096 fields; a larger count is rejected with
V810. A struct with a malformed field is rejected with V303.

An enum type is written as a comma-separated list of variant records
`@variant: T` between braces. Variant names are unique
within the enum; a duplicate is rejected with V215. An enum must have at least
one variant; an enum with zero variants is rejected with V304. An enum may have
at most 4096 variants; a larger count is rejected with V811. A variant payload
may be `unit`; such a variant is payload-free. A variant payload that is
`state`, `cert`, `never`, or `multi` is rejected with V310, V312, or V311. A
variant payload that is a valid first-class type is accepted.

An array type is written `array N T`. The length `N` is an unsigned 32-bit
integer. `N` may be 0; a zero-length array has size 0 and alignment 1. A
negative, non-integer, or out-of-range length is rejected with V302. The element
type must be a valid first-class type; a `state`, `cert`, `never`, `unit`, or
`multi` element is rejected with V310, V312, V313, or V311. An array length is
at most 4,294,967,295.

A struct, enum, array, or tuple may contain another aggregate, a view, a
handle, a vector, a mask, or a pointer. It may not contain `state`, `cert`, a
region token, a linear handle, `exception`, or `never`. A linear field is
rejected with V310 and V629; an `exception` field is rejected with V639. A
`never` field is rejected with V312. A `unit` field is rejected with V313; the
only `unit` position accepted is a payload-free enum variant. A field type
that is not first-class is rejected with V313. Recursive aggregate definitions
are rejected; a direct or indirect cycle that does not pass through a pointer
is rejected with V219. Recursion through a pointer is allowed because the
pointer type does not name the pointee type.

Aggregate types are transparent and structural. Two struct types are equal
exactly when they have the same field names, in the same order, with the same
field types. Two enum types are equal exactly when they have the same niche
flag, the same variant names, in the same order, with the same payload types.
Two array types are equal exactly when they have the same length and the same
element type. Two tuple types are equal exactly when they have the same arity
and the same element types in order. The nominal symbols that can appear in a
type are the region symbol in `region<@r>` and the operation items in a
`handler<H>` row; aggregate types themselves have no nominal identity.

### 7.3 Examples

Valid aggregates:

```
type @pair = struct { @first: i32, @second: i32 }
type @empty = struct { }
type @maybe = enum { @none: unit, @some: i32 }
type @colors = enum { @red: unit, @green: unit, @blue: unit }
type @bytes = array 4 i8
type @matrix = array 3 (array 3 f32)
type @node = struct { @value: i32, @next: ptr<2> }
```

`@node` is not a recursive aggregate definition in the type system because the
recursion passes through `ptr<2>`; the pointer does not name its pointee. The
following are invalid:

```
type @bad1 = struct { @x: i32, @x: i8 }        // V214: duplicate field
type @bad2 = enum { }                          // V304: no variants
type @bad3 = array -1 i32                      // V302: negative length
type @bad4 = array 4294967296 i32              // V302: length exceeds u32
type @bad5 = struct { @s: state }              // V310
type @bad6 = struct { @c: cert }               // V310
type @bad7 = struct { @u: unit }               // V313
type @bad8 = struct { @n: never }              // V312 or V313
type @bad9 = enum { @x: i32, @x: i8 }          // V215: duplicate variant
type @bad10 = array 2 state                    // V310
```

A recursive alias cycle:

```
type @a = @b
type @b = @a
```

This is rejected with V219. A forward reference that is not a cycle is allowed:

```
type @a = @b
type @b = i32
```

After expansion, `@a` and `@b` are both `i32`.

### 7.4 Tuple types

A tuple type is written `tuple<T1, T2, ...>`. The element types are ordered and
positional; an empty tuple `tuple<>` is the empty product with size 0 and
alignment 1. A tuple may have at most 4096 elements; a larger count is rejected
with V810. Each element type must be first-class; a linear, `exception`,
`unit`, `never`, or `multi` element is rejected with V310, V639, V313, V312, or
V311. The layout is the struct layout of section 9 with fields in positional
order; the alignment is the maximum element alignment and the size is rounded
to that alignment. Tuple types are structural: `tuple<T1, T2>` equals
`tuple<U1, U2>` exactly when `T1` equals `U1` and `T2` equals `U2`. A tuple is
first-class, memory-storable, and `const_type` when every element type is
`const_type`. The `tuple_make`, `tuple_extract`, and `tuple_insert`
instructions are defined in
[instructions-aggregate.md](instructions-aggregate.md). The module feature
`coda.v1.collections` is required for a tuple type.

### 7.5 Niche enum types

With `coda.v1.niche`, an enum may be written `enum niche { ... }`. A niche enum
must have exactly one payload-free variant and at least one payload-carrying
variant; all payload-carrying variants must have the same payload type `T`,
and `T` must have at least one invalid representation. In v1 the types with a
defined invalid representation are `fin<N>`, `range<T, L, H>`, and
`int<N>`/`uint<N>` whose width is not a multiple of 8. A niche enum whose
payload type has no invalid representation, whose payload-carrying variants
differ in type, or that has zero or more than one payload-free variant is
rejected with V304.

The layout of a niche enum is the layout of `T`; the tag is omitted. The
payload-carrying variants are encoded by the valid values of `T`; the
payload-free variant is encoded by the least invalid representation of `T`
(the smallest out-of-range value for `fin`/`range`, and the smallest bit
pattern with a nonzero unused high bit for `int<N>`/`uint<N>`). A
representation that is neither a valid `T` value nor the niche value is an
invalid enum value and traps T12 on `enum_tag` or `enum_payload`. The niche
flag is part of the enum type and of its structural equality. A niche enum is
first-class, memory-storable, and `const_type` when `T` is `const_type`. The
module feature `coda.v1.niche` is required. A niche enum with a payload type
other than the three forms above is rejected with V304; a pointer or GC
reference niche is not part of this v1 rule.

### 7.6 Built-in sums

`poll<T>` and `channel_result<T>` are built-in sums with the fixed variants of
section 2.9. They are accepted by `enum_make`, `enum_tag`, and `enum_payload`
with their fixed variant names and are laid out with the enum layout of
section 9. They are distinct from user enums and have no niche form. The
module feature requirements are those of section 2.9.

## 8. Type aliases and structural equality

### 8.1 Intuition

A type alias is a name for another type. It is transparent: using the alias and
using the expanded type are the same. Aggregate types are structural and the
only nominal type arguments are region symbols and operation items, so two
distinct aliases with the same expanded form are interchangeable. Aliases may
refer to later aliases. The alias dependency graph must be acyclic.

### 8.2 Formal rules

A type alias is written `type @name = T`. The alias name is a module symbol and
is unique in the module symbol namespace. A duplicate alias name is rejected
with V204; a collision with another module symbol is rejected with V202. The
alias is expanded before equality, layout, field, variant, and element checks.
The alias dependency graph is checked for cycles; a cycle is rejected with
V219. An alias that refers to an unknown type is rejected with V218 or V300. A
forward reference to a later alias is allowed. An alias may refer to any type
expression of this specification, including a primitive type, a pointer, a
vector or mask, a linear type, `exception`, `unit`, `never`, a function type,
an aggregate type, a view or collection, a handle, a built-in sum, or another
alias. An alias cannot refer to a type that is not defined in the module or is
not a primitive type.

Structural equality is defined on expanded types:

- `i1` equals `i1`; `bool` equals `i1`; no other primitive type is equal to
  another primitive type.
- `int<N>` equals `int<M>` exactly when `N` equals `M`; `uint<N>` equals
  `uint<M>` exactly when `N` equals `M`; `int<N>` does not equal `uint<N>` and
  neither equals the closed `iN` of the same width.
- `f128` equals `f128` only.
- `fin<N>` equals `fin<M>` exactly when `N` equals `M`; `range<T, L, H>`
  equals `range<U, P, Q>` exactly when `T` equals `U`, `L` equals `P`, and `H`
  equals `Q`.
- `ptr<AS1>` equals `ptr<AS2>` exactly when `AS1` equals `AS2`.
- `vector<T, N>` equals `vector<U, M>` exactly when `T` equals `U` and `N`
  equals `M`; `mask<N>` equals `mask<M>` exactly when `N` equals `M`.
- `slice<T>` equals `slice<U>` exactly when `T` equals `U`; `mut slice<T>`
  equals `mut slice<U>` exactly when `T` equals `U`; `slice<T>` does not equal
  `mut slice<T>`. `span` and `mut span` equal themselves only and are distinct
  from each other. `owned_span` equals itself only. `vec<T>` equals `vec<U>`
  exactly when `T` equals `U`.
- `state`, `cert`, `handler_scope`, `waker`, `module_handle`, and `exception`
  equal themselves only. `region<@r>` equals `region<@s>` exactly when `@r`
  and `@s` are the same region symbol. `gc<AS1>` equals `gc<AS2>` exactly when
  `AS1` equals `AS2`. `channel<T>` equals `channel<U>` exactly when `T` equals
  `U`; `poll<T>` equals `poll<U>` exactly when `T` equals `U`;
  `channel_result<T>` equals `channel_result<U>` exactly when `T` equals `U`.
- `future<R1, T1>` equals `future<R2, T2>` exactly when `R1` equals `R2` and
  `T1` equals `T2`; `task<R1, T1>` equals `task<R2, T2>` and
  `thread<R1, T1>` equals `thread<R2, T2>` under the same rule.
  `cont<A1, B1>` equals `cont<A2, B2>` exactly when `A1` equals `A2` and `B1`
  equals `B2`. `handler<H1>` equals `handler<H2>` exactly when the closed rows
  `H1` and `H2` have the same items.
- `fn<cc1, E1, P1, R1>` equals `fn<cc2, E2, P2, R2>` exactly when the row
  binders are alpha-equivalent, `cc1` equals `cc2`, `E1` equals `E2` up to
  alpha-renaming of bound row variables, `P1` equals `P2` element by element,
  and `R1` equals `R2` element by element.
- A struct type equals another struct type exactly when the field counts are
  equal, the field names at every position are equal, and the field types at
  every position are equal, in declaration order.
- An enum type equals another enum type exactly when the variant counts are
  equal, the variant names at every position are equal, and the payload types
  at every position are equal, in declaration order, and the niche flags are
  equal.
- `array N T` equals `array M U` exactly when `N` equals `M` and `T` equals
  `U`.
- `tuple<T1, ..., Tn>` equals `tuple<U1, ..., Um>` exactly when `n` equals `m`
  and `Ti` equals `Ui` at every position.

Two types that are equal are interchangeable in every position that accepts
one of them. Type equality does not permit a change of storage representation,
ownership, destruction obligation, or lifetime. A type alias never creates a
new nominal type.

### 8.3 Examples

Equal types:

```
type @a = i32
type @b = i32
type @c = bool
type @d = i1
type @s1 = struct { @x: i32, @y: i8 }
type @s2 = struct { @x: i32, @y: i8 }
type @e1 = enum { @none: unit, @some: i32 }
type @e2 = enum { @none: unit, @some: i32 }
```

`@a` and `@b` are equal. `@c` and `@d` are equal. `@s1` and `@s2` are equal.
`@e1` and `@e2` are equal. The following are not equal:

```
type @s3 = struct { @y: i8, @x: i32 }   // different field order
type @s4 = struct { @x: i32 }           // different field count
type @p1 = ptr<0>
type @p2 = ptr<2>                       // different address space
type @a1 = array 2 i32
type @a2 = array 3 i32                  // different length
type @f1 = fn<cc coda, effects { }, (i32) -> (i32)>
type @f2 = fn<cc coda, effects { trap }, (i32) -> (i32)>  // different effect set
```

A duplicate alias name:

```
type @x = i32
type @x = i64        // V204 or V202
```

A cycle:

```
type @a = @b
type @b = @c
type @c = @a         // V219
```

## 9. Size, alignment, and layout

### 9.1 Intuition

Every first-class type has a size and an alignment. Layout places fields in
declaration order, aligns each field to its natural alignment, and rounds the
total size to the aggregate alignment. An enum has a tag followed by a payload
union. An array has a stride equal to its element size rounded up to the
element alignment. Padding bytes are unspecified, are not poison, and are not
observable through language-level equality. All size and offset arithmetic is
checked. A layout that overflows the target address space is rejected.

### 9.2 Formal rules

The layout of a type is computed for a fixed target descriptor. The target
descriptor supplies the pointer width of each address space, the maximum
alignment, and the address space size. Layout arithmetic uses checked unsigned
64-bit arithmetic. An overflow or a size that exceeds the target address space
is rejected with V309. An alignment that is not a power of two or that exceeds
the target maximum alignment is rejected with V308. A target descriptor field
that attempts to override the layout algorithm is rejected with V319.

**Struct layout.** Fields are placed in declaration order. The current offset
starts at 0. For each field `f` of type `T`, the field offset is the current
offset rounded up to `align(T)`. The field occupies `size(T)` bytes. The
current offset becomes the field offset plus `size(T)`. The struct alignment is
the maximum of the field alignments; a zero-field struct has alignment 1. The
struct size is the current offset rounded up to the struct alignment. Field
offsets and the total size are checked for overflow. A struct with a field
whose type is not first-class is rejected with V313. A struct with a field of
type `state` or `cert` is rejected with V310 and V629.

**Enum layout.** An enum has a tag and a payload union. The tag is an unsigned
integer of the smallest width from `i8`, `i16`, `i32`, `i64`, and `i128` that
can represent every variant index. A variant index is zero-based and follows
declaration order. The tag is placed at offset 0 and has alignment equal to its
width. The payload union has the maximum payload size and the maximum payload
alignment over all variants; each variant payload starts at the same offset.
The payload offset is
the tag size rounded up to the payload union alignment. The enum alignment is
the maximum of the tag alignment and the payload union alignment. The enum size
is the payload offset plus the payload union size, rounded up to the enum
alignment. If every variant payload is `unit`, the payload union has size 0 and
alignment 1. The default enum layout always has a tag and places it first. A
niche enum of section 7.5 omits the tag and uses the payload layout of its
payload type; a representation that is neither a valid payload value nor the
niche value is an invalid enum value. A tag value outside the declared variant
range is an invalid enum value; a load that observes it traps with T12, and
`enum_payload` with the wrong tag traps with T12.

**Array layout.** The array alignment is the element alignment. The array stride
is the element size rounded up to the element alignment. The array size is
`N * stride`, checked for overflow. A zero-length array has size 0 and
alignment 1. An array whose element type is `unit`, `never`, `state`, `cert`,
or `multi` is rejected with V312, V310, or V311.

**Padding.** Padding bytes are the bytes between a field and the next field, or
between the end of the last field and the aggregate size, or between the enum
tag and the payload. Padding bytes are unspecified. They are not poison and are
not observable through language-level equality. A load of an aggregate does not
expose padding as a typed field. A store of an aggregate writes the defined
fields and does not require the padding bytes to have a particular value. The
verifier and the optimizer must not read padding as a tag or treat padding as an
initialized value. A constant expression does not encode padding.

**Alignment.** The natural alignment of a primitive type is its size for the
integer and float types, the pointer width for a pointer type, and the default
pointer width for a function reference, capped at the target maximum alignment
and at least 1. A struct's natural alignment is the maximum of its field
alignments. An enum's natural alignment is the maximum of its tag alignment and
its payload union alignment. An array's natural alignment is its element
alignment, except that a zero-length array has alignment 1. The natural
alignment of a vector is the lane alignment capped at the target maximum
alignment; a mask has alignment 1. A view, collection, handle, or built-in sum
has the alignment of its canonical record or enum layout. An explicit alignment
on a global, allocation, or memory access must be a power of two and must not
exceed the target maximum alignment; an invalid alignment is rejected with V308
or V608. A memory access alignment that is smaller than the natural alignment
of the accessed type is rejected with V608.

**Type nesting depth.** The nesting depth of a type expression is defined as
follows. A primitive type, `ptr<AS>`, `state`, `cert`, `region<@r>`,
`handler_scope`, `waker`, `module_handle`, `exception`, `unit`, or `never` has
depth 1. A `fn` type has depth 1 plus the maximum depth of its parameter and
result types. A struct has depth 1 plus the maximum depth of its field types. An
enum has depth 1 plus the maximum depth of its payload types. An array has
depth 1 plus the depth of its element type. A tuple has depth 1 plus the
maximum depth of its element types. A `vector<T, N>`, `slice<T>`,
`mut slice<T>`, `vec<T>`, `channel<T>`, `poll<T>`, `channel_result<T>`, or
`range<T, L, H>` has depth 1 plus the depth of its type argument. A
`future<R, T>`, `task<R, T>`, or `thread<R, T>` has depth 1 plus the depth of
`T`; a `handler<H>` has depth 1; a `cont<A, B>` has depth 1 plus the maximum
depth of `A` and `B`. A row does not contribute to the depth. A type alias
reference is expanded before the depth is computed. A depth greater than 64 is
rejected with V812.

### 9.3 Examples

Struct layouts:

| Type | Field offsets | Alignment | Size | Padding |
| --- | --- | ---: | ---: | --- |
| `struct { @a: i8, @b: i32 }` | `a` at 0, `b` at 4 | 4 | 8 | bytes 1 through 3 |
| `struct { @a: i32, @b: i8 }` | `a` at 0, `b` at 4 | 4 | 8 | bytes 5 through 7 |
| `struct { @x: i8, @y: i64 }` | `x` at 0, `y` at 8 | 8 | 16 | bytes 1 through 7 |
| `struct { @a: i8, @b: i8, @c: i8 }` | `a` at 0, `b` at 1, `c` at 2 | 1 | 3 | none |
| `struct { @p: ptr<0> }` on a 64-bit target | `p` at 0 | 8 | 8 | none |
| `struct { }` | none | 1 | 0 | none |

Enum layouts:

| Type | Variants | Tag | Payload offset | Alignment | Size |
| --- | ---: | --- | ---: | ---: | ---: |
| `enum { @none: unit, @some: i32 }` | 2 | `i8` at 0 | 4 | 4 | 8 |
| `enum { @a: i8, @b: i16 }` | 2 | `i8` at 0 | 2 | 2 | 4 |
| `enum { @a: unit, @b: unit }` | 2 | `i8` at 0 | 1 | 1 | 1 |

For `enum { @none: unit, @some: i32 }`, the tag is one byte, the payload union
has size 4 and alignment 4, the payload offset is 4, the enum alignment is 4,
and the enum size is 8. Bytes 1 through 3 are padding. For `enum { @a: i8, @b:
i16 }`, the tag is one byte, the payload union has size 2 and alignment 2, the
payload offset is 2, the enum alignment is 2, and the enum size is 4. Byte 1 is
padding. For `enum { @a: unit, @b: unit }`, the tag is one byte, the payload
union has size 0 and alignment 1, and the enum size is 1.

The tag width is the smallest width from `i8`, `i16`, `i32`, `i64`, and `i128`
that can represent every variant index. An enum with at most 256 variants uses
an `i8` tag. An enum with 257 through 4096 variants uses an `i16` tag. The
4096-variant limit makes `i32`, `i64`, and `i128` tags unreachable in v1; the
layout rule still names them because it is defined over the closed integer width
set.

Array layouts:

| Type | Element size | Element alignment | Stride | Array alignment | Size |
| --- | ---: | ---: | ---: | ---: | ---: |
| `array 4 i32` | 4 | 4 | 4 | 4 | 16 |
| `array 3 struct { @a: i8, @b: i32 }` | 8 | 4 | 8 | 4 | 24 |
| `array 2 struct { @a: i8 }` | 1 | 1 | 1 | 1 | 2 |
| `array 0 i32` | 4 | 4 | 4 | 1 | 0 |

A zero-length array has size 0 and alignment 1. An array of a zero-size element
type has size 0 and alignment 1 because the element alignment is 1.

Overflow examples:

```
type @big = array 4294967295 i64
```

On a 32-bit target, the size `4294967295 * 8` exceeds the 32-bit address
space; the layout is rejected with V309. On a 64-bit target, the same array
fits. A nested array can overflow on a 64-bit target:

```
type @huge = array 4294967295 (array 4294967295 i64)
```

The size is `4294967295 * 4294967295 * 8`, which exceeds the 64-bit address
space; the layout is rejected with V309.

Alignment examples:

```
global @g : i32 = const i32 0 align 3 linkage internal visibility default
```

The alignment 3 is not a power of two; the global is rejected with V308. An
alignment of 32 on a target whose maximum alignment is 16 is rejected with V308.
An alignment of 4 for an `i32` global is the natural alignment and is accepted.

### 9.4 Extended scalar layouts

`f128` has size 16 and alignment 16 capped at the target maximum alignment.
`int<N>` and `uint<N>` have size `ceil(N / 8)` and alignment equal to the
largest power of two that divides the size, capped at the target maximum
alignment and at least 1. The unused high bits of the last byte are not part of
the value and must be zero in memory; a load that observes a nonzero unused bit
traps T13. `fin<N>` has the layout of `uint<w>` for the base width `w` of
section 2.6. `range<T, L, H>` has the layout of `T`. The value validity of a
range type is the range `[L, H]`; a load that observes an out-of-range value
traps T13. The natural alignment of a primitive is capped at the target maximum
alignment, so `i128` and `f128` on a target with maximum alignment 8 have
alignment 8 and size 16.

### 9.5 Vector and mask layouts

A `vector<T, N>` has size `N * size(T)` and alignment `align(T)` capped at the
target maximum alignment. There is no padding between lanes. A `mask<N>` has
size `ceil(N / 8)` and alignment 1. A vector or mask with a total bit width
above `65536` is rejected with V815. The lane count and the total bit width are
checked before layout; an overflow in `N * size(T)` is rejected with V309. The
unused high bits of a mask are zero in memory; a load that observes a nonzero
unused bit traps T13. A vector or mask is passed and returned by value in the
internal `coda` convention; an external convention accepts it only with a
binding `simd` record and a target vector ABI, otherwise V705.

### 9.6 View, collection, and tuple layouts

A `slice<T>`, `mut slice<T>`, `span`, or `mut span` has size `2P` and alignment
`align(ptr<0>)`, where `P` is the pointer width of address space 0. Its two
words are the address at offset 0 and the pointer-width unsigned length at
offset `P`. An `owned_span` or `vec<T>` has size `4P` and alignment
`align(ptr<0>)`; its four words are the address, the length, the capacity or
context, and the release context. The `owned_span` release word has the
function-reference type of section 2.8. A tuple has the struct layout of
section 9.2 with its elements in positional order; `tuple<>` has size 0 and
alignment 1. A view or collection is passed as its canonical aggregate in the
internal convention; an external convention accepts it only with a binding
record that fixes the five-point contract of section 2.8, otherwise V705.

### 9.7 Handle and built-in-sum layouts

`gc<AS>`, `channel<T>`, `waker`, and `module_handle` have the size and alignment
of `ptr<AS>` for `gc<AS>` and of `ptr<0>` for the other three; they are
first-class and memory-storable. `exception`, the linear state tokens, and the
linear handles have no memory representation and no size or alignment; they
may appear only in `value` positions and are erased or represented by the ABI
as opaque handles. `poll<T>` and `channel_result<T>` have the enum layout of
section 9.2 with the fixed variants `@pending: unit`, `@ready: T` and
`@closed: unit`, `@value: T`; the tag is `i8` at offset 0 and the payload
follows at its natural alignment. They are first-class and memory-storable when
`T` is memory-storable.

### 9.8 Niche enum layout

A niche enum of section 7.5 has the layout of its payload type `T` and no tag.
The payload-carrying variants are the valid values of `T`; the payload-free
variant is the least invalid representation of `T`. The enum alignment is
`align(T)` and the size is `size(T)`. A representation that is neither a valid
`T` value nor the niche value is an invalid enum value and traps T12. The
niche value is not observable as a valid `T` value; a load of the enum checks
the representation against the enum's value set.

### 9.9 ABI classification and the five-point view record

In the internal `coda` convention, a primitive scalar of size at most 16 bytes
is scalar-class; a larger integer, `f128`, vector, mask, aggregate, view,
collection, or built-in sum is aggregate-class and is passed through a
caller-owned temporary unless the target ABI splits it into registers. A
pointer, `gc<AS>`, `channel<T>`, `waker`, and `module_handle` are pointer- or
handle-class. A linear handle, `state`, `cert`, and `region<@r>` are erased
from the physical signature. `exception` is an opaque handle in the internal
convention. The external ABI classification and the register assignment are
defined in
[abi-and-calling-convention.md](../05-targets-and-abi/abi-and-calling-convention.md).

The five-point view record of section 2.8 is the canonical external contract:
address, length, owner, writeability, and release function. A binding record
that crosses a view or collection boundary must fix all five points and the
element type; a mismatch or an omitted point is rejected with V705 or V721.
`vec` is an owned four-word aggregate; `owned_span` carries its release
function; `slice` and `span` are borrowed and have no release function. A
read-only view cannot be passed to a binding that declares write access; a
writable view may be passed to a read-only binding only through `view_read`.
The source ownership and borrowing obligations remain in the frontend; the
type system records the writeability and release contract and the verifier
checks the runtime bounds, alignment, initialization, permission, and origin.

## 10. Function signatures and effects

### 10.1 Intuition

A function's effect row says what the function can do. The row is a set of
built-in state and control tokens, parameterized operation items, and declared
operation items, with an optional tail variable. State effects describe memory,
external, concurrency, GC, region, handler, and dynamic behavior; control
effects describe trapping, divergence, recoverable failure, and exceptions. A
function with a state effect carries the state token or region tokens required
by its row. An instruction with a non-empty Traps column contributes the `trap`
control effect to the containing function. A row variable makes the function
effect-polymorphic; an allowance bounds its instantiation.

### 10.2 Effect token set and terminology

The closed effect token set has twenty tokens. The state effects are `read`,
`write`, `alloc`, `free`, `external`, `sync`, `atomic`, `volatile`, `mmio`,
`trace`, `blocking`, `async`, `gc`, `region`, `dynamic`, and `handler`. The
control effects are `trap`, `diverge`, `fail`, and `throw`. An unknown effect
token is rejected with V316. The token image of a row is the union of the
token images of its explicit items and, for a tail variable, the token image of
its allowance; an unconstrained tail variable has an unknown token image.

A function is **state-pure** when its effect row has no state effect in its
token image. It may contain `trap`, `diverge`, `fail`, and `throw`. A function
is **total** when its effect row contains none of `trap`, `diverge`, `fail`,
and `throw`. A function is **pure** when its effect row is empty. A state-pure
function has no state token; a pure function has no effects and no state
token. A total function has no control effects. The terms describe the
declared row, not a proof of termination or trap-freedom.

### 10.3 Row grammar, variables, allowances, and operation items

The row grammar is:

```
row        = "{" [ item { "," item } [ "|" tail ] ] "}" ;
tail       = ident { "∪" ident } ;
item       = token | "fail" "<" type ">" | "throw" "<" type ">"
           | "state" "<" symbol-ref ">"
           | operation-name [ "<" type { "," type } ">" ] ;
allowance  = "{" [ item { "," item } ] "}" ;
row-binder = ident [ "<=" allowance ] ;
```

A row is a finite set of items plus an optional tail. An `operation-name` is a
qualified operation name: the `@`-prefixed name of an effect operation
declaration, with dot-separated identifier segments. Duplicate items are
idempotent. The canonical writer flattens tails and orders the items as
section 8 of [wire-format.md](wire-format.md) specifies. A row variable is
bound by a function declaration's row-binder list or by a function type's
binder list. A row variable may carry an allowance `e <= { ... }`; the
allowance is a closed row of explicit items with no tail and is an upper bound
on every row substituted for `e`. An unconstrained variable ranges over all
rows. A row variable that is not bound by an enclosing function declaration or
function type is rejected with V630. A malformed row, allowance, or operation
declaration is rejected with V630.

The built-in parameterized operation items are `fail<T>`, `throw<T>`, and
`state<@r>` with token images `fail`, `throw`, and `region`. A module may
declare an operation:

```
effect @name {
  kind state | control
  token <built-in-token> ("," <built-in-token>)*
  [ type_params { <ident> ("," <ident>)* } ]
  params { @field: T, ... }
  result T | unit
}
```

`kind` is `state` or `control`; `token` is a non-empty list of built-in tokens
of the matching kind; `type_params`, when present, are the type variables bound
in the parameter and result types and supplied by an operation item `@op<T...>`;
`params` is the ordered value-parameter list; `result` is one first-class type
or `unit`. The operation name is a qualified operation name: `@` followed by an
identifier and zero or more `.` identifier segments; each segment obeys the
identifier rule. The operation identity is nominal and is a module symbol. An
operation item `@op` in a row means the computation may perform that operation;
the item's token image is the declared token list. A user operation item with
the wrong number or kind of type arguments is rejected with V630. A module that
declares or uses a user operation, a row variable, an allowance, or a
parameterized operation item requires `coda.v1.effect_rows`.

### 10.4 Composition, subtyping, allowance, and subtraction

Effect rows combine by union. Sequential composition, choice, and parallel
composition union the rows of their parts. The union of `{ A | e }` and
`{ B | f }` is `{ A ∪ B | e ∪ f }`; the canonical form flattens the tail. A row
variable may be instantiated with any row that satisfies its allowance and
whose items are built-in tokens or operations declared in the module. An
instantiation that violates an allowance is rejected with V632.

Effect subtyping is:

- for closed rows, `R1 <= R2` when every item of `R1` is an item of `R2`;
- for rows with variables, `R1 <= R2` when there is a substitution for the
  variables of `R1` and `R2` that makes the explicit items of `R1` a subset of
  the items of `R2` and satisfies every allowance constraint;
- function types are covariant in the effect row: `fn<cc, R1, P -> Q>` is a
  subtype of `fn<cc, R2, P -> Q>` when `R1 <= R2`; parameter and result types
  remain invariant.

The subtype rule lets a pure function be used where an effect-polymorphic `e`
is expected: the call site instantiates `e` with `{}`. A function that passes a
callee's row through its own tail must declare an allowance that covers the
tail. A call to a callee whose row contains a variable instantiates the
variable with the caller's row or a fresh variable; the caller's declared row
must cover the instantiated row.

An allowance expresses a source obligation such as `no_alloc`, `no_block`,
`no_async`, `no_fail`, `no_throw`, `no_gc`, or `no_dynamic`. For example,
`e <= { read, write }` excludes `alloc`, `blocking`, `async`, `fail`, `throw`,
`gc`, `region`, `dynamic`, and `handler`. A function with that allowance may
not call a function whose instantiated row contains an excluded token. A
function that is required to be total has an allowance that excludes `trap`,
`diverge`, `fail`, and `throw`.

Row subtraction is defined only for explicit items. If `R` is `{ A | T }` and
`H` is a set of explicit items contained in `A`, then `R \ H` is `{ A \ H | T }`.
An operation hidden in a tail variable cannot be subtracted by a handler. A
handler installation therefore requires every handled operation to be an
explicit item of the ambient row; the frontend instantiates an
effect-polymorphic function before installing a handler for an operation that
would otherwise be in the tail. A handler whose `H` contains an item that is
not in the ambient row is rejected with V633. A handler whose `H` contains a
tail variable is rejected with V633.

### 10.5 State and region token positions

A function's state token parameters and results are fixed by the row's token
image and explicit region items:

- a global `state` token is present when the token image contains a state
  effect that is not represented by an explicit `state<@r>` item;
- one `region<@r>` token is present for each explicit `state<@r>` item;
- the parameters are the global `state` token, when present, followed by the
  region tokens in the module declaration order of their regions;
- the results are the region tokens in that order followed by the global
  `state` token, when present;
- a function with only region state effects has region tokens as its state
  tokens and no global `state` token.

A function type that violates this rule is rejected with V316 or V641. A
`state` token operand or result that is not typed `state` or `region<@r>` is
rejected with V602. A `cert` parameter or result is linear and is checked by
the linearity rules. A function parameter or result that is `unit`, `never`, or
`multi` is rejected with V314. A function parameter or result that is
`exception` is allowed; `exception` is non-linear and is not memory-storable.

### 10.6 Coverage, token image, and handler discharge

The verifier checks that the function's declared row covers the union of the
rows contributed by its instructions and calls. An instruction contributes its
own row as fixed by its opcode and attributes. A call contributes the callee's
row after instantiation. A `try` or `try_exc` contributes the residual row of
the callee after discharging the handled control effect, plus the handler's
row. A handler installation contributes the residual ambient row after
subtracting the handled items, plus the handler clause row. The residual row
is `(ambient \ H) ∪ R_handler`.

The verifier checks the row in two ways. The **item row** is checked against
the body's items, calls, handlers, and allowances; a row that does not cover
the body's items is rejected with V631. The **token image** is checked against
the memory and target profile and against the body's state and control
effects; a token that the profile does not allow is rejected with V625, and a
missing effect token or an inconsistent token set is rejected with V624 or
V628. An unconstrained tail variable has an unknown token image; the verifier
accepts it only when the body does not perform an effect that depends on the
unknown image, otherwise it rejects with V630 or V632.

A `try` or `try_exc` discharges the callee's `fail<T>` or `throw<T>` item and
contributes the handler's row. A handler that rethrows contributes `throw`. A
function that handles all of its own `fail<T>` or `throw<T>` contributions does
not declare the corresponding control effect in its residual row; a function
that lets a failure or exception escape declares it. A function whose row has
a variable may declare the variable with an allowance that excludes the
handled items; the residual row keeps the variable.

An instruction with a non-empty Traps column contributes `trap` even when the
instruction also has state effects. For example, a function containing `load`
declares `read` and `trap`. A function containing `store` declares `write` and
`trap`. A function containing `udiv` declares `trap`. A function containing
only `add` and `return` may declare the empty row. A function containing
`diverge` declares `diverge`. A function containing a call to a function with
row `{ read, trap }` declares `read` and `trap`. A declared row may contain
effects that the body does not use; the relation is a superset, not an
equality.

### 10.7 Function attributes `requires` and `unwind`

A function declaration may carry `requires { "feature", ... }`, a set of
target feature names from the target descriptor's recognized feature set. The
attribute requires `coda.v1.feature_dispatch` and the target descriptor's
`feature_dispatch` field to be `function`. A required feature that is not in
the target descriptor is rejected with V711. Calling a function whose required
feature is absent at run time traps T33 at the checked entry unless the target
provides the feature for the whole program. The feature requirement is part of
the function identity and its ABI; the function type does not include it. A
function with `requires` cannot be inlined into a caller that lacks the feature
unless the caller guards the call; the pass preserves the guard. A malformed
`requires` attribute is rejected with V643.

A function with the `throw` effect may declare `unwind ^pad`, where `^pad` is
a block label of the function. The pad block is entered only by unwinding, is
not a normal edge target, starts with `landingpad`, runs cleanup, and ends with
`resume_unwind` or a normal return. A pad that is not a block of the function,
does not start with `landingpad`, or is reachable by a normal edge is rejected
with V639. The attribute requires `coda.v1.exceptions`.

A function declaration's calling convention must be supported by the target;
an unsupported convention is rejected with V704. An unknown convention name is
rejected with V315. A function type's calling convention and row are part of
its structural equality.

### 10.8 Fast-math attribute

The fast-math attribute of section 2.10 is an instruction attribute on
floating-point arithmetic, comparison, and conversion instructions. It is not
part of the effect row or the function type. A function containing a
fast-math instruction must declare `coda.v1.fastmath`; the verifier checks the
attribute with V504 and the feature with V116. An absent attribute means strict
IEEE 754 semantics.

### 10.9 Examples

A state-pure function with a trapping instruction:

```
fn @safe_div(%a: i32, %b: i32) -> (i32)
    cc coda effects { trap } inline normal {
  ^entry(%a: i32, %b: i32):
    %r = sdiv i32 %a, %b
    return %r
}
```

The function declares `trap` because `sdiv` has trap T1 and T2. It has no state
token. A function with a load:

```
fn @read_word(%s: state, %p: ptr<2>) -> (i32, state)
    cc coda effects { read, trap } inline normal
```

The `read` effect and the `trap` effect are both declared. The state parameter
is first and the state result is last. A function with a region effect:

```
fn @touch(%r: region<@r>, %p: ptr<2>) -> (region<@r>)
    cc coda effects { state<@r> } inline normal
```

The function has a `region<@r>` token and no global `state` token. A function
with both a global state effect and a region effect has the global `state`
first, then the region tokens; its results have the region tokens first and the
global `state` last. An effect-polymorphic function:

```
fn @call_pure<e <= { read, write }>(
    %f: fn<cc coda, effects { | e }, (i32) -> (i32)>, %x: i32) -> (i32)
    cc coda effects { read, write, trap }
```

An instantiation of `e` with `{ alloc }` is rejected with V632. A function
with a `requires` attribute:

```
fn @avx2_kernel(%p: ptr<2>) -> (i32)
    cc coda effects { read, trap } requires { "avx2" } inline normal
```

The function is a checked entry; a call on a target without `avx2` traps T33.
A function with an unwind pad:

```
fn @with_pad(%s: state) -> (state)
    cc coda effects { throw } unwind ^pad inline normal {
  ^entry(%s: state):
    %r = call @may_throw(%s)
    return %s
  ^pad(%s_pad: state):
    %e2, %s2 = landingpad, state %s_pad
    resume_unwind %e2, state %s2
}
```

The pad block is entered only by unwinding and starts with `landingpad`.

Invalid signatures and effect rows:

```
fn @bad3(%s: state) -> (state, i32) cc coda effects { read } inline normal
    // V316: state result is not last
fn @bad4(%s: state, %x: i32) -> (i32) cc coda effects { read } inline normal
    // V316: state result is missing
fn @bad5(%x: i32) -> (i32) cc coda effects { read } inline normal
    // V316: state parameter and result are missing
fn @bad6(%s: state) -> (state) cc coda effects { } inline normal
    // V316: state token without a state effect
fn @bad7(%x: i32) -> (i32) cc coda effects { read } inline normal
    // V316: state effect without a state token
fn @bad8(%x: i32) -> (i32) cc coda effects { | e } inline normal
    // V630: unbound row variable e
```

## 11. Linear type placement rules

### 11.1 Intuition

A linear value is a capability that must be accounted for on every path. The
type system decides where a linear type may appear; the CFG and linearity rules
decide that it is used exactly once. `state` and `region<@r>` order effects;
`cert` proves disjointness; the linear handles account for futures, tasks,
threads, continuations, handlers, and handler scopes. None may be hidden in
memory or in an aggregate, because a load or a copy could duplicate it.

### 11.2 Formal rules

The linear types are `state`, `cert`, `region<@r>`, `future<R, T>`,
`task<R, T>`, `thread<R, T>`, `cont<A, B>`, `handler<H>`, and `handler_scope`.
A linear value may appear as:

- a function parameter;
- a function result;
- a block parameter;
- an instruction result;
- an instruction operand;
- an edge argument;
- a call argument;
- a return argument;
- a `trap`, `unreachable`, `diverge`, `fail`, `throw`, or `resume_unwind`
  operand.

A linear value may not appear as a struct field, an enum payload, an array
element, a tuple element, a global type, a memory access type, a constant
expression, or a `select` type. A linear type in one of those positions is
rejected with V310. The verifier also reports V629 for a linear type placed in
memory or an aggregate. A linear type in a function parameter or result is
allowed; the state token positions are fixed by section 10.5.

A linear value is defined once and must be used exactly once on every execution
path that continues. A definition alone is not a use. A value passed to two
successor edges of a `br` or `switch` is used once per path because the edges
are mutually exclusive. A value passed to a call, a return, a trap, an
unreachable, or a diverge is consumed. A value that is used twice on one path is
rejected with V604. A value that is not used on a path is rejected with V605. A
linearity violation is rejected with V603. A `cert` value is consumed by
`state_split` and by no other instruction; a `cert` used by another instruction
is rejected with V603 or V606. A `state_split` consumes one state and one cert
and produces two states. A `state_merge` consumes two states and produces one
state. A `state_split_sync` consumes one state and produces two states.

### 11.4 Handle consumption and placement

`future<R, T>` is consumed by `future_poll`, `future_take`, `future_cancel`,
`future_drop`, and `future_submit`; `future_poll` consumes and returns the
handle. `task<R, T>` is consumed by `task_await`, `task_cancel`, and
`task_drop`. `thread<R, T>` is consumed by `thread_join`, `thread_await`,
`thread_race`, and `thread_detach`. `cont<A, B>` is consumed exactly once by
`resume` or `abort`. `handler<H>` is consumed by `handler_install`.
`handler_scope` is consumed by `handler_remove` or implicitly by a
state-consuming terminator of the current function. A handle that is not
consumed on a path is rejected with V603 or V605; a handle used twice is
rejected with V604. A handle that is moved to a child thread is consumed by the
thread instruction; a `cont` or `handler_scope` cannot cross a thread boundary
and is rejected with V636. A future handle is not passed to a thread; it is
submitted and becomes a task. A region token is thread-local and cannot be
captured by a future, passed to a thread, or stored in memory.

`exception` is non-linear but its lifetime is the dynamic extent of the
catching handler. It may be a function parameter, a function result, a block
parameter, an instruction operand, or an instruction result, but it is not a
field, an array element, a tuple element, a global, a memory value, or a
constant. An `exception` in one of those positions is rejected with V639. A use
of an exception handle after its handler has returned or resumed the unwind is
rejected with V639 or traps T29.

A view type records writeability. `slice<T>` and `span` are read-only;
`mut slice<T>` and `mut span` are writable. A store through a read-only view is
rejected with V612. The `view_read` instruction converts a writable view to a
read-only view; the reverse conversion does not exist. A `vec<T>` and
`owned_span` are owned; `vec_release` and `owned_span_release` release the
buffer and are checked for the `free` effect and T11. A use of a released
buffer is rejected by the memory rules with T8 or T11. The source ownership and
borrowing obligations are frontend concerns; Coda checks the runtime operation
and the writeability recorded in the type.

### 11.3 Examples

A valid stateful loop passes the state to every edge:

```
^entry(%s: state, %x: i32):
  jmp ^loop(%s, %x)

^loop(%s_loop: state, %x_loop: i32):
  %c = icmp ult i32 %x_loop, 10
  br %c, ^body(%s_loop, %x_loop), ^done(%s_loop)

^body(%s_body: state, %x_body: i32):
  %x2 = add i32 %x_body, 1
  jmp ^loop(%s_body, %x2)

^done(%s_done: state):
  return %s_done
```

The state `%s_loop` is passed to both edges of the branch. At run time exactly one
edge executes. The state is not duplicated. The back edge passes the state to
the loop header parameter. The loop is valid.

An invalid use that duplicates the state:

```
^entry(%s: state):
  %a = load i32, %p, align 4, state %s
  %b = load i32 %q align 4 state %s    // V604: %s is used twice
```

An invalid use that stores the state in an aggregate:

```
type @bad = struct { @s: state }       // V310 and V629
```

An invalid use that stores the state in memory:

```
%s2 = store state, %s, %p, align 1, state %s1  // V609: state is not memory-storable
```

A valid certificate use:

```
%len = const i64 16
%c = cert_disjoint %a, %len, %b, %len
%sa, %sb = state_split %s, %c
```

The certificate `%c` is consumed by `state_split`. The state `%s` is consumed by
`state_split` and two states are produced.

An invalid certificate use:

```
%len = const i64 16
%c = cert_disjoint %a, %len, %b, %len
%r = add i32 %x, 1
%s2 = state_split %s, %c
%c2 = add i64 %c, 1                  // V603: cert is used by an instruction other than state_split
```

## 12. Type validation error codes

The V3xx namespace covers types and layout. The complete table is in
[MASTER-LEDGER.md](../MASTER-LEDGER.md). The following table lists every V3xx
code, its condition, and an example.

| Code | Name | Condition | Example |
| --- | --- | --- | --- |
| V300 | `unknown_type` | type constructor or alias is unknown | `type @x = @missing` |
| V301 | `invalid_type_constructor` | type expression is malformed, including a malformed `int`/`uint`/`fin`/`range`/`vector`/`mask`/view/collection/handle/sum constructor | `ptr<i32>`, `vector<i1, 4>`, `int<0>` |
| V302 | `invalid_array_length` | array length is negative, too large, or not an integer | `array -1 i32` |
| V303 | `invalid_struct_type` | struct fields are malformed | `struct { @x }` |
| V304 | `invalid_enum_type` | enum has no variants, a malformed variant, or a malformed niche form | `enum { }`, `enum niche { @none: unit, @some: i32 }` |
| V305 | `invalid_function_type` | function type is malformed | `fn<cc coda, (i32)>` |
| V306 | `invalid_address_space` | address space is not declared | `ptr<9>` when 9 is undeclared |
| V307 | `invalid_pointer_type` | pointer type is malformed | `ptr<300>` |
| V308 | `invalid_alignment` | alignment is not a power of two or exceeds the target limit | `align 3` or `align 32` with maximum 16 |
| V309 | `layout_overflow` | layout size or offset overflows the target address space | `array 4294967295 i64` on a 32-bit target |
| V310 | `invalid_linear_type_placement` | a linear type appears in an aggregate, global, memory, or constant position | `struct { @s: state }`, `struct { @f: future<R, i32> }` |
| V311 | `invalid_multi_type` | `multi` is used outside a signature result list | `struct { @m: multi }` |
| V312 | `invalid_unit_never_use` | `unit` or `never` is used where a value is required | `const unit 0` |
| V313 | `invalid_aggregate_field_type` | aggregate field type is not first-class | `struct { @u: unit }`, `struct { @e: exception }` |
| V314 | `invalid_function_parameter_or_result` | parameter or result type is invalid | `fn @f(%x: unit) -> (i32)` |
| V315 | `invalid_calling_convention` | calling convention is not in the closed set | `cc fastcall` |
| V316 | `invalid_effect_set` | effect row contains an unknown or inconsistent token or has an inconsistent state-token signature | `effects { read }` with no state parameter |
| V317 | `invalid_memory_ordering` | memory ordering is not in the closed set | `ordering monotonic` |
| V318 | `invalid_trap_code` | trap code is not in T0 through T38 | `trap T99` |
| V319 | `invalid_target_layout_override` | target descriptor overrides layout illegally | a target descriptor that changes struct field order |

V310 is the type-system placement error for a linear type in a forbidden
position. V629 is the verifier's corresponding linear-in-memory-or-aggregate
error. V316 covers both an unknown effect token and an inconsistent effect set,
including a state effect without a state token and a state token without a
state effect. V315 and V317 are shared with the instruction and target
chapters. V318 is shared with the terminator rules and accepts T0 through T38.
V319 is a target-descriptor error; the fixed layout algorithm in section 9
cannot be overridden by a target descriptor.

The type-system also references the following V-codes from the effect,
handle, and feature namespaces. The complete tables are in the master ledger
and `04-verification/static-verifier.md`.

| Code | Name | Type-system condition |
| --- | --- | --- |
| V502 | `wrong_operand_type` | an operand does not have the type required by the instruction, including a range or vector lane mismatch |
| V503 | `invalid_result_type` | a result type does not follow the instruction, including a vector, view, or built-in-sum result |
| V505 | `invalid_constant` | a literal is outside the value range of `int<N>`, `uint<N>`, `f128`, `fin<N>`, or `range<T, L, H>` |
| V506 | `invalid_conversion` | a conversion pair is not allowed, including a range/base conversion, a GC conversion, or a vector lane conversion |
| V508 | `invalid_arithmetic_width` | an integer or float width is outside the closed set or outside the `int`/`uint` width limit |
| V510 | `invalid_select_type` | the select type is not a first-class non-linear type |
| V518 | `invalid_global_initializer` | a constant expression is not a `const_type` or does not match the declared type |
| V519 | `invalid_function_reference` | a function reference or indirect call is malformed or unsupported |
| V602 | `state_type_mismatch` | a state token operand or result is not `state` or `region<@r>` |
| V624 | `effect_signature_mismatch` | the declared row does not cover an instruction or call token |
| V625 | `effect_not_allowed_by_profile` | a token image is not allowed by the memory or target profile |
| V628 | `invalid_effect_combination` | the effect row or memory profile combination is inconsistent |
| V629 | `linear_type_in_memory_or_aggregate` | a linear type is placed in memory or an aggregate |
| V630 | `invalid_effect_row` | a row, row variable, allowance, or declared operation is malformed |
| V631 | `effect_row_mismatch` | the declared row does not cover an instruction, call, handler, or fail/throw contribution |
| V632 | `invalid_allowance` | an instantiation violates a row-variable allowance |
| V633 | `invalid_handler` | a handler type, installation, removal, perform, resume, or abort is malformed |
| V634 | `invalid_continuation` | a continuation type, one-shot use, or escape is invalid |
| V635 | `invalid_fail` | a fail, try, alloc_try, or failure handler is malformed |
| V636 | `invalid_thread` | a thread instruction, handle, entry signature, or ownership transfer is invalid |
| V637 | `invalid_channel` | a channel type or channel operation is invalid |
| V638 | `invalid_future` | a future or task instruction, handle, suspension, or linear capture is invalid |
| V639 | `invalid_exception` | an exception declaration, throw, catch, landing pad, unwind, or exception placement is invalid |
| V640 | `invalid_gc` | a GC reference, root, barrier, or collection is invalid |
| V641 | `invalid_region` | a region declaration, token, effect, or authority is invalid |
| V642 | `invalid_dynamic` | a dynamic import, export, loader operation, or symbol is invalid |
| V643 | `invalid_feature_dispatch` | a feature_test, requires attribute, feature variant, or dispatch table is invalid |
| V644 | `invalid_debug_record` | a core debug record is malformed or would alter execution semantics |
| V720 | `unsupported_thread_model` | the target or environment cannot support the declared thread model |
| V721 | `invalid_dynamic_linkage` | a dynamic import, export, relocation, or loader declaration is invalid |
| V722 | `unsupported_dynamic_linking` | the target cannot support dynamic linking |
| V723 | `unsupported_gc` | the target cannot support GC references |
| V724 | `unsupported_exceptions` | the target cannot support exception unwinding |
| V725 | `unsupported_feature_dispatch` | the target cannot support runtime feature detection |
| V726 | `invalid_unwind_abi` | the unwinding ABI or exception table is inconsistent with the target |
| V727 | `invalid_thread_abi` | the thread entry or thread ABI is inconsistent with the target |

## 13. Cross-references

- The text and binary grammar is in [wire-format.md](wire-format.md).
- CFG, SSA, dominance, and edge rules are in
  [cfg-and-ssa.md](cfg-and-ssa.md).
- The scalar, control, aggregate, and pointer instruction references are in
  `instructions-scalar.md`, `instructions-control.md`,
  `instructions-aggregate.md`, and `instructions-pointer.md`.
- The memory model, state token rules, and memory instructions are in
  `03-memory-and-effects/memory-model.md`,
  `03-memory-and-effects/state-tokens-and-linearity.md`, and
  `03-memory-and-effects/instructions-memory.md`.
- Effect rows, threads, async, handlers, fail, regions, GC, exceptions, and
  dynamic linking are defined in
  `03-memory-and-effects/effects-and-concurrency.md`.
- The target descriptor and calling conventions are in
  `05-targets-and-abi/target-descriptor.md` and
  `05-targets-and-abi/abi-and-calling-convention.md`.
- The verifier rule index and the operational semantics are in
  `04-verification/static-verifier.md` and
  `04-verification/operational-semantics.md`.
