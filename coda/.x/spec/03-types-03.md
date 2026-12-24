# Type system, layout, and type validation · 3

[← 03-types-02](03-types-02.md) · [Contents](README.md) · [03-types-04 →](03-types-04.md)

[Extension proposal](contracts.md#extension-proposal) · “Wire v1” here denotes the proposed format · Part 3 of 4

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
[`19-abi.md`](19-abi.md).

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
section 8 of [`17-wire.md`](17-wire.md) specifies. A row variable is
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
