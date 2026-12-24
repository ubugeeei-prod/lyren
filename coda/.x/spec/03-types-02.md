# Type system, layout, and type validation · 2

[← 03-types](03-types.md) · [Contents](README.md) · [03-types-03 →](03-types-03.md)

[Extension proposal](contracts.md#extension-proposal) · “Wire v1” here denotes the proposed format · Part 2 of 4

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
`11-state.md`.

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
[`06-aggregates.md`](06-aggregates.md). The module feature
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
