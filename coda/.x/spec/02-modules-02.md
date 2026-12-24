# Modules, declarations, and symbols · 2

[← 02-modules](02-modules.md) · [Contents](README.md) · [02-modules-03 →](02-modules-03.md)

[Extension proposal](contracts.md#extension-proposal) · “Wire v1” here denotes the proposed format · Part 2 of 3

## 7. Globals

### 7.1 Form and fields

A global is written:

```
global @counter : i32 = const i32 0 align 4 linkage internal visibility default constant
```

The fields are:

- `name`: a module symbol;
- `type`: a `global_type` of [`03-types.md`](03-types.md) section 1;
  `state`, `cert`, linear handles, `exception`, `never`, `unit`, `multi`, views,
  owned buffers, and collections are rejected (V310, V639, V312, V311, V629,
  V518);
- `initializer`: a constant expression of the declared type (section 7.2);
- `align`: a power-of-two byte alignment; if absent, the natural alignment of
  the type is used;
- `linkage`: `private`, `internal`, `external`, `weak`, or `linkonce`;
- `visibility`: `default`, `hidden`, or `protected`;
- `constant`: an optional flag; if present, the global is read-only after
  initialization.

A global has a static allocation origin. Its address is produced by
`addr_of @global`. The global's address space is address space 3 (`global`).
A global with an invalid alignment is rejected with V308 (`invalid_alignment`); an
alignment larger than the target's `max_alignment` is rejected with V308. A
global whose type or initializer is invalid is rejected with V518
(`invalid_global_initializer`). A global with a duplicate name is rejected with
V206 (`duplicate_global`) or V202 (`duplicate_symbol`). A global with an
invalid linkage is rejected with V209 (`invalid_linkage`); an invalid visibility
is rejected with V210 (`invalid_visibility`).

A constant global is read-only after initialization. A store to a constant
global is rejected with V612 (`invalid_permission`) when the verifier can prove
the target; otherwise the store traps T6 (`permission`) at run time. A global
initializer may refer to the global itself through `addr_of`, which produces a
pointer and does not create a value cycle. A global initializer may not load a
value from another global; loading is not a constant expression.

### 7.2 Constant expressions

The closed constant-expression set is:

- `const T literal` — an integer, floating-point, or null pointer constant of
  type `T`;
- `null T` — the null pointer of the pointer type `T`;
- `addr_of @symbol` — a pointer to a global or a function reference;
- `struct_make T ce1, ce2` — a struct value whose field initializers are
  constant expressions; the number of initializers equals the field count;
- `array_make T ce1, ce2` — an array value whose element initializers are
  constant expressions; the number of initializers equals the array length;
- `enum_make T @variant` or `enum_make T @variant, ce` — an enum value with a
  payload-free variant or a constant payload;
- `tuple_make T ce1, ce2` — a tuple value whose element initializers are
  constant expressions;
- `vector_make T ce1, ce2` — a vector value whose lane initializers are
  constant expressions;
- `mask_make T ce1, ce2` — a mask value whose lane initializers are `i1`
  constant expressions;
- `bitcast T_src T_dst ce` — a bitcast of a constant expression, with the legal
  pairs of section 5.5 of the master ledger.

The set is closed. `select`, arithmetic, comparisons, conversions other than
`bitcast`, loads, calls, `ptr_add`, `ptr_sub`, `ptr_diff`, `ptrtoint`,
`inttoptr`, `addrspacecast`, `enum_tag`, and `enum_payload` are not constant
expressions. A global initializer that uses an operation outside the set is
rejected with V518 (`invalid_global_initializer`). A constant expression of the
wrong type is rejected with V518 or V505 (`invalid_constant`). A constant
expression may not contain `state`, `cert`, a linear handle, `exception`, or
`never`; a linear type is rejected with V310 or V518, an `exception` with V639,
and a `never` with V312. A constant expression whose type is not a `const_type`
is rejected with V518. All constant expressions in the set are total: they do not trap, do
not read memory, and do not call code.

A constant expression may reference another global or a function through
`addr_of`; the symbol must be declared in the module, and forward references are
allowed. A `struct_make` or `array_make` constant expression expands to the
corresponding value and requires the same operand count and types as the
instruction form. An `enum_make` constant expression for a payload-free variant
has no payload operand. A `bitcast` constant expression must use a legal pair and
must preserve the constant value's size. The verifier checks the constant
expression after type-alias expansion and after target layout is known.

### 7.3 Linkage and visibility

Only globals carry linkage and visibility. A function has neither field; see
section 9.5. A global has the linkage set `private`, `internal`, `external`,
`weak`, and `linkonce`:

- `private`: visible only within the module; the symbol cannot be exported or
  referenced by another module;
- `internal`: visible within the linked unit; the symbol is not exported;
- `external`: visible outside the module and eligible for export;
- `weak`: an external symbol that a strong definition may override;
- `linkonce`: an external symbol whose definition may be discarded when unused.

The visibility set is `default`, `hidden`, and `protected`:

- `default`: the symbol has the normal external visibility;
- `hidden`: the symbol is not visible outside the linked component but may be
  used inside it;
- `protected`: the symbol is visible outside the component but cannot be
  interposed by another definition.

An export of a global requires external or weak linkage. Exporting a global
with `private`, `internal`, or `linkonce` linkage is rejected with V209
(`invalid_linkage`) or V211 (`invalid_export_signature`). A global visibility
other than `default` requires external or weak linkage. A linkage or visibility
that the object format does not support is rejected with V709
(`invalid_linkage_for_target`). The target's symbol decoration rules are checked
with V717 (`invalid_symbol_decoration`).

## 8. Imports and exports

### 8.1 Imports

An import is written:

```
import @name : fn<cc c, effects { external }, (i32) -> (i32)>
```

An import declares an external function with a complete signature and effect
set. The import name is a module symbol. The signature must be a valid function
type with a supported calling convention, a well-formed effect row, and valid
parameter and result types. A malformed import signature is rejected with V212
(`invalid_import_signature`); a duplicate import name is rejected with V207
(`duplicate_import`). An import with an effect that the target or the memory
profile does not support is rejected with V624 (`effect_signature_mismatch`) or
V706 (`unsupported_target_operation`). An import may be called, addressed with
`addr_of`, and used as a function reference. An import declaration uses a `fn`
type and therefore requires the `coda.v1.fnptr` feature; a module that declares
an import without that feature is rejected with V116 (`invalid_feature`). An
import may not use `cc coda`;
an import with `cc coda` is rejected with V705 (`abi_mismatch`). An import may not have a `cert` parameter or result; a
`cert` is consumed by `state_split` and never crosses a function boundary. An
import has no body and may not
be exported; exporting an import is rejected with V211
(`invalid_export_signature`). An import may not declare a global; v1 imports are
functions only. An import whose effect row contains `external` may raise T17
(`external_failure`) when the external call reports a failure; the import must
declare `trap` in that case, and the caller must declare `trap` to cover the
call. An import that declares `external` without `trap` is a non-failing
external call.

An import whose signature uses a vector, mask, arbitrary-width integer, `f128`,
`fin`/range, view, collection, GC reference, channel, waker, module handle,
`exception`, or linear handle is rejected with V705 unless the binding record
declares the corresponding ABI protocol (the `simd` protocol, a value codec, the
five-point view contract, or an opaque handle protocol). The internal `coda`
convention supports these types; an external convention requires the binding
record.

### 8.2 Exports

An export is written:

```
export @name
export @name as @alias
```

An export exports a defined function, global, thread-local declaration, or
dispatch declaration under its own name or under an alias. The target must be
one of those four kinds; an export of a type alias, sync declaration, effect
declaration, region declaration, exception declaration, memory profile, import,
or other symbol kind is rejected with V211 (`invalid_export_signature`).
Exported names must be unique;
a duplicate export name is rejected with V208 (`duplicate_export`). An alias
must be a valid identifier. Export names are written with `@name` and form the
export namespace; they are checked for uniqueness against other export names.
An export name may equal a module symbol name; the export namespace is separate
from the module symbol namespace. An exported function may not use `cc coda`;
an export with `cc coda` is rejected with V705 (`abi_mismatch`). An exported function may not have a `cert` parameter or
result; a `cert` is consumed by `state_split` and never crosses a function
boundary.

An exported function whose signature uses a vector, mask, arbitrary-width
integer, `f128`, `fin`/range, view, collection, GC reference, channel, waker,
module handle, `exception`, or linear handle is rejected with V705 unless the
binding record declares the corresponding ABI protocol.

The module may export zero or more symbols. A module published as an executable
must export the entry symbol fixed by its target profile. An exported
function's calling convention and signature must match the target profile when
the export is used as an external ABI boundary; an incompatible export is
rejected with V705 (`abi_mismatch`) or V718 (`invalid_target_abi`). An export
of a global with private or internal linkage is rejected as described in
section 7.3. A function has no linkage or visibility field; exporting a
function makes it external with default visibility, and a non-exported function
is module-internal.

### 8.3 Dynamic import, dynamic export, and dispatch declarations

A dynamic import is written:

```
dynamic_import @name : fn<cc c, effects { external }, (i32) -> (i32)>
    from "libexample.so" as "example_symbol" version "1"
```

It declares a module symbol resolved by the dynamic loader at run time. The
type must be a function type with an external calling convention; a `cc coda`
import is rejected with V705. The library, symbol, and version are strings; the
symbol defaults to the declaration name and the version may be empty. A
duplicate name is rejected with V202. The declaration requires
`coda.v1.dynamic`; because its type is a function type, it also requires
`coda.v1.fnptr`. It is not exportable. The resolved address has an external
origin declared by the loader contract and is produced by `dynamic_resolve`.

A dynamic export is written:

```
dynamic_export @name as "exported_name" version "1"
```

It exports a defined function, global, thread-local, or dispatch under a
dynamic symbol name. The target must be defined; an import cannot be
dynamically exported. A duplicate dynamic export name is rejected with V208.
The declaration requires `coda.v1.dynamic`. A dynamic export is not a module
symbol and does not enter the module symbol namespace; it is recorded in the
dynamic export table and in the module identity.

A dispatch declaration is written:

```
dispatch @kernel : fn<cc coda, effects { read, trap }, (ptr<2>) -> (i32)> {
  variant @kernel_avx2 priority 0
  variant @kernel_portable priority 1
}
```

The dispatch name is a module symbol and may be exported. The type must be a
function type; every variant must reference a defined function with that same
type and a `requires` attribute. The variant priorities are unique; the first
variant whose required feature set is satisfied by the runtime feature mask is
selected. A dispatch with no matching variant traps T33. The dispatch
declaration requires `coda.v1.feature_dispatch` and a target descriptor
`feature_dispatch` of `function`; because its type is a function type, it also
requires `coda.v1.fnptr`. A malformed dispatch is rejected with V643.
The dispatch is callable like a function; its type is the declared type and its
feature set is the union of the variant feature sets.

### 8.4 Entry point

The target profile fixes the executable entry symbol and its required signature.
For the v1 executable profiles the entry symbol is `coda_entry`. A module
published as an executable declares exactly one entry symbol. `coda_entry` is
an exported function with an external convention: `c` on native targets and
`wasm` on Wasm targets. Its physical ABI signature is `() -> (i32)`. Its Coda
signature is either `() -> (i32)` with no state effects, or
`(state) -> (i32, state)` with at least one state effect. The state token is not
part of the physical ABI; it is erased by calling-convention lowering. The
target runtime calls the entry, and the returned `i32` is the exit status. On
ELF64 the backend emits an entry stub that sets up the initial stack, calls the
function, and exits with the returned status. On `core32` the backend exports
`coda_entry` with the Wasm signature `() -> i32`. On `wasi_preview1` the
generated `_start` wrapper calls `coda_entry`; `_start` is generated, not a
Coda symbol. On `component` the entry is defined by the WIT world, and
`coda_entry` is not used.

A module used as an executable must export `coda_entry` with the required
physical signature and external convention. A module published as an object or
a library does not require `coda_entry` and may export other symbols. A
different physical signature, a missing export, or an entry that uses `coda` is
rejected with V705 (`abi_mismatch`). A module may not export a function with
`cc coda` under any name, including `coda_entry`; an export with `cc coda` is
rejected with V705 (`abi_mismatch`). An import may not use `cc coda`; an import
with `cc coda` is rejected with V705. An unsupported
calling convention is rejected with V704
(`unsupported_calling_convention`). A freestanding module must not assume libc,
CRT, a runtime, or a host operating system; a module that declares `freestanding
true` and uses a construct that requires a hosted runtime is rejected with
V710 (`freestanding_violation`).

## 9. Functions

### 9.1 Signature

A function is written:

```
fn @main(%arg0: i32) -> (i32) cc coda effects { } inline normal {
  ^entry(%arg0: i32):
    %0 = const i32 42
    return %0
}
```

The function named `@main` in this example is a library function, not the
executable entry symbol; the executable entry symbol is `coda_entry` (section
8.4). The fields are:

- `name`: a module symbol;
- `row-binders`: an optional list of effect-row variables with allowances;
- `params`: an ordered list of types;
- `results`: an ordered list of types;
- `cc`: a calling convention;
- `effects`: an effect row;
- `requires`: an optional set of target feature names;
- `unwind`: an optional `^pad` block label;
- `inline`: `normal`, `always`, or `never`; the default is `normal`;
- `resource`: an optional resource contract;
- `body`: one or more basic blocks; the first block is the entry block.

A function's state token parameters and results are fixed by its effect row:
the global `state` token, when present, is the first parameter, and the region
tokens follow in the module declaration order of their regions; the region
tokens are the first results in that order, and the global `state` token, when
present, is the last result. A function with only region state effects has
region tokens as its state tokens and no global `state` token. A `state` or
`region<@r>` parameter in any other position, a second token of the same kind,
or a token without the corresponding effect is rejected with V314 or V316. A
function with a state effect but no state token, or a state token without the
corresponding effect, is rejected with V316 or V641.

The entry block's parameters must match the function parameters in count, order,
and type; a mismatch is rejected with V414
(`block_parameter_type_mismatch`). The function's parameter and result lists are
ordered; multiple results are a signature-level list, not a first-class
aggregate. `multi` may appear only as a signature result list; a `multi` type in
a struct, enum, array, global, or function parameter is rejected with V311
(`invalid_multi_type`). A parameter or result type that is not valid is rejected
with V314. A function type that is malformed is rejected with V305
(`invalid_function_type`).

The calling convention must be in the closed set (V315) and supported by the
target (V704). The effect row must be well formed (V630). A function's declared
row must cover every item and token contributed by every instruction and call
in its body; a missing token is rejected with V624 and a missing row item with
V631 (`effect_row_mismatch`). A function with an empty row has no state token
and is pure. A state-pure function may declare `trap`, `diverge`, `fail`, or
`throw`. The `requires` attribute requires `coda.v1.feature_dispatch` and a
target `feature_dispatch` of `function`; a required feature absent from the
target descriptor is rejected with V711. The `unwind ^pad` attribute requires
`coda.v1.exceptions` and names a block that starts with `landingpad`; a
malformed attribute is rejected with V639. The `inline` attribute is `normal`,
`always`, or `never`; an unknown value is rejected with V504.

A function definition has a body. A function declaration without a body is an
import, as described in section 8.1. A function may be referenced before its
definition; symbol resolution is module-wide. A duplicate function name is
rejected with V205 (`duplicate_function`) or V202 (`duplicate_symbol`).

### 9.2 Body and blocks

The body is one or more basic blocks. The first block is the entry block. The
entry block has no predecessors; an edge that targets the entry block is
rejected with V402. Every block ends with exactly one terminator; a block with
no terminator is rejected with V403, and a block with more than one is rejected
with V404. Block labels are unique within a function; a duplicate label is
rejected with V405. A branch target that is not a block is rejected with V406.

Local SSA values are defined once; a duplicate value definition is rejected with
V408 (`duplicate_value_definition`). An operand that refers to no definition is
rejected with V407 (`undefined_value`). A use must follow its definition in the
same block or be dominated by its definition in another block; a use that does
not follow its definition is rejected with V409, and a use that is not dominated
is rejected with V410 (`dominance_violation`). A cross-block use in an
entry-unreachable region requires an explicit block parameter; a use that lacks
one is rejected with V411 (`unreachable_cross_block_use`). Edge arity and types
must match the successor block parameters (V412, V413). The entry block's
parameters must match the function parameters (V414). The function has one entry
block; a function with no blocks is rejected with V400, and a function with more
than one entry is rejected with V401.

### 9.3 Effects and state

The effect tokens are the sixteen state effects `read`, `write`, `alloc`,
`free`, `external`, `sync`, `atomic`, `volatile`, `mmio`, `trace`, `blocking`,
`async`, `gc`, `region`, `dynamic`, and `handler`, and the four control effects
`trap`, `diverge`, `fail`, and `throw`. A function's effect position is a row of
tokens, operation items, and an optional tail variable; the row algebra,
allowances, subtyping, subtraction, and token images are in
[`03-types.md`](03-types.md) section 10 and
[`12-effects.md`](12-effects.md).
A function's state token parameters and results follow the order of
[`03-types.md`](03-types.md) section 10.5: the global `state` token first,
then the region tokens in declared order; the region tokens first in the
results, then the global `state` token. A state token is linear and may not be
stored in memory, placed in an aggregate, or passed through a global. A state
token may not be duplicated or dropped except by a terminator that consumes it.
The full linearity rules are in
[`11-state.md`](11-state.md).

A function's declared row must cover the items and token image of every
instruction and every call in its body. A trapping instruction contributes
`trap`; a diverging terminator contributes `diverge`; a call contributes the
callee's row after instantiation; a handler installation contributes the
residual ambient row plus the handler clause row. A function may declare an
effect that its body does not use; the relation is a superset. A function that
declares a state effect must have the corresponding state token; a function
that has a state token must declare the corresponding effect.

### 9.4 Resource contract

A function may carry a resource contract:

```
resource {
  max_alloc_calls 0
  max_alloc_bytes 4096
  max_stack_bytes 128
  max_work 1000
  max_suspensions 0
  max_ops 1000
  max_live_heap 4096
}
```

The fields are optional unsigned 64-bit values. An absent field means unbounded.
A nonzero `max_suspensions` is valid and bounds `suspend` executions; exceeding
it traps T34. Exceeding `max_ops` traps T35; exceeding `max_live_heap` traps
T18. The old zero-suspension rule is superseded by ADR-064.
The resource checker verifies the declared bounds after lowering and after
register allocation. A required resource contract that is not met blocks
publication. A resource contract is not a type; it is a function attribute
checked by the resource checker. A malformed resource attribute is rejected with
V627 (`invalid_resource_attribute`). A declared budget that is exceeded is
rejected with V815 (`resource_limit_exceeded`). The full resource rules are in
[`12-effects.md`](12-effects.md)
and [`31-cost.md`](../../../lyren/.x/spec/31-cost.md).

### 9.5 Function visibility

A function has no linkage or visibility field. Every function is
module-internal unless it is exported. An exported function is external with
default visibility. Every import is external. Only globals carry the linkage
and visibility fields of section 7.3. A function with a duplicate name is
rejected with V205 or V202. A function with a name that is not a valid
identifier is rejected with V200; a name longer than 96 bytes is rejected with
V201.

## 10. Symbol resolution and name uniqueness

### 10.1 Module symbols

Module-level symbols are written `@name`. The module symbol namespace contains
functions, globals, type aliases, sync declarations, memory profiles, and
imports, effect declarations, region declarations, exception declarations,
thread-local declarations, dynamic import declarations, and dispatch
declarations. Two module symbols with the same name are rejected with V202
(`duplicate_symbol`). A duplicate of the same kind is reported with the specific
code: V204 (`duplicate_type`), V205 (`duplicate_function`), V206
(`duplicate_global`), V207 (`duplicate_import`), or V217 (`duplicate_sync`).
The new declaration kinds report a duplicate with V202. The
memory profile is a module symbol; a module has exactly one memory profile, and
its name is unique. The module name is not a module symbol.

Export names are written with `@name` and form the export namespace. Export
names are unique among exports (V208). An export name may equal a module symbol
name; the two namespaces are separate. A symbol used with the wrong kind is
rejected with V213 (`symbol_kind_mismatch`): a `call` to a global, an `addr_of`
of a type alias, an `export` of a type alias, or a `type` reference to a
function are examples. An unresolved symbol reference is rejected with V203
(`unresolved_symbol`). A dynamic export declaration is not a module symbol; it
forms the dynamic export namespace, whose names are unique (V208). An effect,
region, or exception declaration is not exportable; exporting one is rejected
with V211. A thread-local declaration is exportable with export kind 2 and a
dispatch declaration is exportable with export kind 3; a thread-local export
requires external or weak linkage. A function feature variant is a function
with a `requires` attribute; its feature set is part of the function identity.

### 10.2 Identifier rules

Every identifier matches `[a-z][a-z_0-9]{0,95}`. The maximum encoded identifier
length is 96 bytes. Identifiers are case-sensitive and are compared by exact
UTF-8 byte sequence. Uppercase letters are not valid in v1 identifiers. An
effect operation name is a qualified operation name: `@` followed by an
identifier and zero or more `.` identifier segments; each segment obeys this
rule. A function, global, type, sync, import, region, exception, thread-local,
or dispatch symbol uses a single identifier. An
identifier that does not match the lexical rule is rejected with V200
(`invalid_identifier`); an identifier longer than 96 bytes is rejected with V201
(`name_too_long`). A string that is not valid UTF-8 is rejected with V109
(`invalid_utf8`); a string length that is inconsistent is rejected with V110
(`invalid_string_length`). A string or constant data value that exceeds the 16,777,216-byte limit is rejected with V816 (`string_or_constant_too_long`).

### 10.3 Local names

Local SSA values are written `%name`; block labels are written `^name`. A local
value label is a valid identifier or a canonical decimal numeral; the examples
in this specification use alphabetic labels. Local names are function-local and
do not collide with module symbols. Local SSA
value names are function-wide unique across all blocks: a block parameter or
instruction result that reuses a name defined in another block is a duplicate
value definition rejected with V408 (`duplicate_value_definition`). The entry
block's parameters mirror the function parameters and denote the same values;
every other block parameter and every instruction result has a distinct name.
Block labels are unique within a function; a duplicate label is rejected with
V405. Value names and block labels are separate namespaces: a value `%x` and a
block label `^x` may coexist. A block parameter is a local value and is subject
to the same uniqueness and dominance rules as an instruction result.

### 10.4 Field and variant names

Struct field names and enum variant names are identifiers unique within their
aggregate. A duplicate field name is rejected with V214 (`duplicate_field`); a
duplicate variant name is rejected with V215 (`duplicate_variant`). Field and
variant names are per-aggregate; the same name may appear in two different
aggregates. They are not module symbols and do not collide with `@name`
declarations.

### 10.5 Forward references

Symbol resolution is module-wide. A function may call a function defined later
in the module; a type alias may refer to a type alias defined later; a global
initializer may take the address of a global or function defined later; an
import may be used before its declaration. A forward reference is resolved
before checking. A forward reference that is never resolved is rejected with V203
(`unresolved_symbol`). A type-alias cycle is rejected with V219
(`recursive_type_cycle`). A global initializer that refers to the global itself
through `addr_of` is allowed; a value cycle through a constant expression is not
expressible because loads and calls are not constant expressions.
