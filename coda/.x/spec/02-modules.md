# Modules, declarations, and symbols

[← 01-profile-03](01-profile-03.md) · [Contents](README.md) · [02-modules-02 →](02-modules-02.md)

[Extension proposal](contracts.md#extension-proposal) · “Wire v1” here denotes the proposed format · Part 1 of 3

This chapter continues in the following files.

- [02 · 7. Globals](02-modules-02.md)
- [02 · 11. Module-level validation](02-modules-03.md)

Status: normative Wire v1 module reference. This file is part of [IR](02-modules.md).
The authoritative list of names, types, effects, trap codes, targets, limits,
and verifier error codes is [`36-registry.md`](36-registry.md). The text
and binary grammar is in [`17-wire.md`](17-wire.md), the type system and
layout are in [`03-types.md`](03-types.md), and SSA, dominance, and CFG
rules are in [`04-values.md`](04-values.md).

## 1. Scope

This file defines the Wire v1 module and every module-level declaration:

- the module header, name, and feature set;
- the target descriptor and its address-space records;
- the memory profile;
- type aliases;
- sync declarations;
- effect declarations;
- region declarations;
- exception declarations;
- thread-local declarations;
- globals and constant expressions;
- imports and exports;
- dynamic import and dynamic export declarations;
- dispatch declarations and per-function feature variants;
- core debug records;
- function declarations, signatures, and bodies;
- linkage and visibility;
- symbol resolution and name uniqueness;
- the executable entry symbol;
- module-level validation with the V1xx, V2xx, V3xx, V7xx, and V8xx codes.

Instruction-level rules are in
[`05-scalar.md`](05-scalar.md),
[`07-control.md`](07-control.md),
[`06-aggregates.md`](06-aggregates.md), and
[`08-pointers.md`](08-pointers.md).

## 2. Module structure

### 2.1 Top-level form

A Wire v1 module has exactly one module header, exactly one target descriptor,
and exactly one memory profile. It may contain zero or more type aliases, sync
declarations, globals, imports, functions, and exports. The text form is:

```
module @name {
  features { "coda.v1.core", "coda.v1.memory" }
  target { <target fields> }
  memory_profile @profile { <profile fields> }
  type @alias = <type>
  sync @name { <sync fields> }
  global @name : <type> = <constant-expression> <attributes>
  import @name : <function type>
  fn @name(<params>) -> (<results>) cc <cc> effects { <effects> } inline <inline> { <body> }
  export @name
  export @name as @alias
  effect @name { <effect fields> }
  region @name
  exception @name : <type>
  thread_local @name : <type> = <constant-expression>
  dynamic_import @name : <function type> from "<library>" [ as "<symbol>" ]
  dynamic_export @name [ as "<symbol>" ]
  dispatch @name : <function type> { <variants> }
  debug @function [ ^block ] [ %value ] "<file>" <line> <column>
}
```

The module name `@name` is an identifier. It is not a module symbol and does not
collide with the declarations inside the module; it identifies the module and is
part of the module identity. A module name that is not a valid identifier is
rejected with V113 (`invalid_module_name`).

The declaration order in the text form is: `features`, `target`,
`memory_profile`, type aliases, sync declarations, globals, imports, functions,
exports, effect declarations, region declarations, exception declarations,
thread-local declarations, dynamic import declarations, dynamic export
declarations, dispatch declarations, and debug declarations. The binary
container uses a fixed section order that corresponds to
this logical order; the section order is defined in
[`17-wire.md`](17-wire.md). A section in the wrong order is rejected with
V104 (`invalid_section_order`); a section that appears twice is rejected with
V105 (`duplicate_section`); a required section that is absent is rejected with
V106 (`missing_required_section`). The required sections are the module header,
the feature set, the target descriptor, and the memory profile. The other
sections may be empty.

A module may contain zero functions. A module published as an executable must
export the entry symbol fixed by its target profile, as described in section 8.4.

### 2.2 Features

The module declares a `features` set from the closed feature set:

| Feature | Required when the module uses |
| --- | --- |
| `coda.v1.core` | always; every module requires this feature |
| `coda.v1.memory` | `ptr<AS>`, any pointer instruction, `state`, any state effect, any memory instruction, any global, `trace`, or `cert_disjoint` |
| `coda.v1.atomics` | `atomic_load`, `atomic_store`, `atomic_rmw`, `cmpxchg`, or `fence` |
| `coda.v1.sync` | any `sync` declaration, `state_split`, `state_split_sync`, or `state_merge` |
| `coda.v1.cert` | `cert`, `cert_disjoint`, or `state_split` |
| `coda.v1.fnptr` | `fn` type, function reference, `addr_of` of a function, `call_indirect`, or `tailcall_indirect` |
| `coda.v1.simd` | any `vector<T, N>` or `mask<N>` type or any vector or mask instruction |
| `coda.v1.wideint` | `int<N>` or `uint<N>` outside the closed `8`/`16`/`32`/`64`/`128` set or any instruction on such a type |
| `coda.v1.f128` | `f128` or any `f128` operation |
| `coda.v1.fin` | `fin<N>`, `range<T, L, H>`, `range_from_int`, or `range_to_int` |
| `coda.v1.threads` | a thread instruction, a `thread<R, T>` handle, or the `blocking` effect |
| `coda.v1.tls` | a `ptr<6>` type, a thread-local access, a `thread_local` declaration, `tls_get`, or `tls_set` |
| `coda.v1.channels` | a `channel<T>` type or channel instruction |
| `coda.v1.async` | a `future<R, T>` or `task<R, T>` type, an async instruction, or the `async` effect |
| `coda.v1.handlers` | a `handler<H>` or `cont<A, B>` type, a handler instruction, or the `handler` effect |
| `coda.v1.effect_rows` | a row with a row variable or allowance, a declared effect operation, or a parameterized operation item |
| `coda.v1.gc` | a `gc<AS>` type, a GC instruction, or the `gc` effect |
| `coda.v1.dynamic` | a dynamic import or export, a dynamic instruction, or the `dynamic` effect |
| `coda.v1.niche` | an `enum niche` type |
| `coda.v1.fastmath` | a fast-math attribute |
| `coda.v1.debug` | a core debug record |
| `coda.v1.board` | a board, Thumb, or AAPCS32 target profile |
| `coda.v1.component` | a Wasm Component, WIT world, or Canonical ABI profile |
| `coda.v1.mutable_views` | `mut slice<T>` or `mut span` |
| `coda.v1.feature_dispatch` | `feature_test`, a `requires` attribute, a dispatch table, or a per-function feature variant |
| `coda.v1.fail` | `fail`, `try`, `alloc_try`, a failure handler, or the `fail` effect |
| `coda.v1.state_regions` | a region declaration, a `region<@r>` type, a region instruction, or the `region` effect |
| `coda.v1.arena` | an `alloc` with kind `arena` or a stack/arena scope lowering |
| `coda.v1.collections` | a `slice<T>`, `mut slice<T>`, `span`, `mut span`, `owned_span`, `vec<T>`, or `tuple<...>` type or instruction |
| `coda.v1.exceptions` | an exception declaration or type, a throw/catch/landing-pad instruction, or the `throw` effect |

The `coda.v1.core` feature is required by every module, including a module that
contains only scalar arithmetic. `state_split` requires `coda.v1.sync`,
`coda.v1.cert`, and `coda.v1.memory`; `state_split_sync` and `state_merge`
require `coda.v1.sync` and `coda.v1.memory`; `cert_disjoint` requires
`coda.v1.cert` and `coda.v1.memory`. The feature set is closed under the
implications `coda.v1.atomics` implies `coda.v1.memory`, `coda.v1.sync` implies
`coda.v1.memory`, `coda.v1.cert` implies `coda.v1.memory`, `coda.v1.threads`,
`coda.v1.tls`, `coda.v1.gc`, `coda.v1.dynamic`, `coda.v1.state_regions`,
`coda.v1.arena`, and `coda.v1.collections` imply `coda.v1.memory`,
`coda.v1.mutable_views` implies `coda.v1.collections`, and
`coda.v1.state_regions` implies `coda.v1.effect_rows`. A module whose target
triple is `thumbv7m-unknown-none-eabi` must declare `coda.v1.board`; a module
whose target is `wasm32-component` must declare `coda.v1.component`. A module
that
uses a construct belonging to a feature without declaring that feature is
rejected with V116 (`invalid_feature`); the feature set is inconsistent with
the module body. A module that declares a feature that implies a missing
feature is rejected with V116. A feature name repeated in the feature set is
rejected with V116. A declared feature that the reader does not understand is
rejected with V116; a declared feature that requires a newer minor version is
rejected with V102 (`unsupported_minor_version`). A feature name outside the
closed set is rejected with V116. There is no silent downgrade and no silent
acceptance of an unknown required feature. The feature set is part of the module
identity and of every cache key.

### 2.3 Module identity

The module identity consists of the module name, the target descriptor, the
memory profile, the feature set, the type, sync, effect, region, exception,
thread-local, dynamic import, dynamic export, dispatch, and debug declaration
tables, the function identities and signatures (including row binders, effect
rows, allowances, `requires`, `unwind`, and resource contracts), and the export
table. Two modules with different target descriptors, memory profiles, feature
sets, or declaration tables are different modules even when their functions
have identical bodies. The target descriptor and memory profile are part of
every cache key. A cache key also includes the wire version, the query kind and
schema, the function identity and signature, the body identity, the resolved
call indices, the effect rows and allowances, the feature variants and dispatch
tables, the options, and the ordered input observations. The full cache rules
are in
[`24-sessions.md`](24-sessions.md).

## 3. Target descriptor

### 3.1 Fields

A module has exactly one target descriptor with the following fields:

| Field | Type | Meaning |
| --- | --- | --- |
| `triple` | string | target triple from the closed set in section 3.3 |
| `endian` | `little` or `big` | target byte order |
| `pointer_width` | `32` or `64` | default pointer width |
| `features` | set of strings | recognized target features |
| `address_spaces` | list of address-space records | declared address spaces |
| `calling_conventions` | set of names | supported calling conventions |
| `stack_alignment` | `u32` | required stack alignment in bytes |
| `max_alignment` | `u32` | maximum supported alignment |
| `object_format` | name | `elf64`, `elf32`, `macho64`, `coff64`, `wasm`, or `none` |
| `reloc_model` | name | `static`, `pic`, `pie`, or `dynamic`, according to the target profile |
| `code_model` | name | `small` or `large`; v1 supports `small` |
| `freestanding` | `bool` | no libc, CRT, runtime, or host OS assumption |
| `dynamic_linking` | name | `none`, `imports`, `exports`, or `both` |
| `dynamic_loader` | name | `none`, `elf`, `macho`, `pe`, `wasm`, or `component` |
| `symbol_versioning` | name | `none`, `elf`, `macho`, `pe`, `wasm`, or `component` |
| `unwind_model` | name | `itanium`, `seh`, `wasm_eh`, or `board` |
| `gc_model` | name | `manual`, `tracing`, or `generational` |
| `debug_model` | name | `dwarf`, `codeview`, or `wasm_name` |
| `feature_dispatch` | name | `none`, `module`, or `function` |
| `wasm_profile` | optional name | `core32`, `wasi_preview1`, or `component` |
| `component` | optional block | WIT world, world version, world digest, and Canonical ABI revision |
| `board` | optional block | flash/RAM map, stack top, vector table, startup symbol, interrupt count, and output form |

Every target descriptor field is required except `wasm_profile`, which is
optional for a non-Wasm target and required for a Wasm target, and the
`component` and `board` blocks, which are required only for their profiles.
The v1 target profiles fix the required values: `endian` and `pointer_width`
must match the profile, `address_spaces` and `calling_conventions` must equal
the profile's sets, `stack_alignment` and `max_alignment` are fixed per profile
(16/64 for x86-64, 16/16 for AArch64 and Wasm, 8/8 for the board),
`object_format` is `elf64`, `elf32`, `macho64`, `coff64`, or `wasm`,
`reloc_model` is allowed by the profile, `code_model` is `small`,
`freestanding` is `true` only for `x86_64-unknown-none`,
`aarch64-unknown-none`, and `thumbv7m-unknown-none-eabi`, and the dynamic,
unwind, GC, debug, and feature-dispatch fields match the profile. The full
profile table is in
[`18-targets.md`](18-targets.md).

A missing or malformed target descriptor is rejected with V115
(`invalid_target_descriptor`). A field that is present but has an invalid value
is rejected with V712 (`invalid_target_descriptor_field`). A triple outside the
closed set is rejected with V700 (`unknown_target_triple`). An unsupported
endianness is rejected with V701 (`unsupported_endianness`). A pointer width
other than 32 or 64, or one that does not match the target, is rejected with
V702 (`invalid_pointer_width`). A target feature outside the target's recognized
set is rejected with V703 (`unknown_target_feature`). A calling convention not
supported by the target is rejected with V704
(`unsupported_calling_convention`). An ABI mismatch is rejected with V705
(`abi_mismatch`). An operation not supported by the target is rejected with V706
(`unsupported_target_operation`). A malformed or unsupported address-space
mapping is rejected with V707 (`invalid_address_space_mapping`). An invalid
stack alignment is rejected with V708 (`invalid_stack_alignment`). A linkage or
visibility not supported by the object format is rejected with V709
(`invalid_linkage_for_target`). A violation of the freestanding contract is
rejected with V710 (`freestanding_violation`). A module that uses a target
feature not declared by the target is rejected with V711
(`target_feature_mismatch`). An unsupported Wasm profile is rejected with V713
(`unsupported_wasm_profile`). An unsupported object format is rejected with V714
(`unsupported_object_format`). A relocation model other than `static` is
rejected with V715 (`invalid_relocation_model`). A code model other than
`small` is rejected with V716 (`invalid_code_model`). A symbol decoration that
violates the target ABI is rejected with V717 (`invalid_symbol_decoration`).
An internal ABI version, wire version, or target descriptor digest that differs
from the consumer, an ABI version record that is malformed, or an explicit
convention that the target cannot provide is rejected with V718
(`invalid_target_abi`). A layout that does not match the target descriptor is
rejected with V719 (`target_layout_mismatch`).

### 3.2 Address spaces

An address-space record contains `id`, `name`, `pointer_width`, and `endian`.
The target descriptor must declare address space 0. Every address space used by
a type or a memory instruction must be declared. Address space 0 is always
declared; the standard address spaces 1 through 7 are declared when the target
supports them, and address spaces 8 through 255 are reserved in v1. An
address-space identifier used by a type or instruction that is not declared is
rejected with V306 (`invalid_address_space`). An access whose address space is
not allowed for the operation is rejected with V607
(`invalid_address_space_access`). An address-space record with an invalid
pointer width or endianness is rejected with V707. A target descriptor that
overrides the layout of a standard type illegally is rejected with V319
(`invalid_target_layout_override`).

The target descriptor defines the pointer width, endianness, and legal
operations for each declared address space. The pointer width of an address
space is the width used by `ptrtoint` and `inttoptr` for that address space. A
pointer in an address space with a 32-bit pointer width is converted to a
32-bit integer; a pointer in an address space with a 64-bit pointer width is
converted to a 64-bit integer. A mismatch is rejected with V506 or V617.

### 3.3 Target set and features

The v1 target set is closed. The supported triples are:

| Triple | Object format | Endian | Pointer width | Default C ABI | Required baseline feature | Status |
| --- | --- | --- | ---: | --- | --- | --- |
| `x86_64-unknown-linux-gnu` | ELF64 | little | 64 | `sysv64` | `sse2` | v1 supported |
| `aarch64-unknown-linux-gnu` | ELF64 | little | 64 | `aapcs64` | `neon` | v1 supported |
| `x86_64-unknown-none` | ELF64 | little | 64 | `sysv64` | `sse2` | v1 supported, freestanding |
| `aarch64-unknown-none` | ELF64 | little | 64 | `aapcs64` | `neon` | v1 supported, freestanding |
| `wasm32-unknown-unknown` | Wasm | little | 32 | `wasm` | none | v1 supported, Core32 |
| `wasm32-wasi` | Wasm | little | 32 | `wasm` | none | v1 supported, WASI Preview 1 |
| `wasm32-component` | Wasm | little | 32 | `wasm` | none | v1 supported, Component |
| `x86_64-apple-darwin` | Mach-O | little | 64 | `sysv64` | `sse2` | v1 supported |
| `aarch64-apple-darwin` | Mach-O | little | 64 | `aapcs64` | `neon` | v1 supported |
| `x86_64-pc-windows-msvc` | COFF | little | 64 | `win64` | `sse2` | v1 supported |
| `aarch64-pc-windows-msvc` | COFF | little | 64 | `win64` | `neon` | v1 supported |
| `thumbv7m-unknown-none-eabi` | ELF32 | little | 32 | `aapcs32` | `thumb2` | v1 supported, freestanding |

The required baseline feature is `sse2` for every x86_64 triple, `neon` for
every aarch64 triple, `thumb2` for the board triple, and none for every wasm32
triple. A target descriptor that omits the required baseline feature is
rejected with V712. A triple outside this table is rejected with V700. Every
triple in the table is v1 supported; there is no future triple. The recognized
target features are:

- x86_64: `sse2`, `sse3`, `ssse3`, `sse4.1`, `sse4.2`, `avx`, `avx2`,
  `avx512f`, `avx512bw`, `avx512dq`, `avx512vl`, `bmi1`, `bmi2`, `popcnt`,
  `lzcnt`, `fma`, `cx16`;
- aarch64: `neon`, `sve`, `sve2`, `crc`, `crypto`, `fp16`, `dotprod`, `lse`,
  `pauth`;
- wasm32: `simd128`, `bulk-memory`, `sign-ext`, `mutable-globals`, `multi-value`,
  `reference-types`, `threads`, `tail-call`, `exception-handling`;
- board: `thumb2`, `vfp`, `dsp`, `hwdiv`.

A target feature that is recognized but not implemented by the v1 backend is
accepted in the descriptor only if no v1 instruction or type requires it. A v1
instruction or type that requires an unimplemented feature is rejected with V706
or V711. A module that uses a feature not declared by its target descriptor is
rejected with V711. The target feature set is not the same as the module feature
set; the module feature set is described in section 2.2.

### 3.4 Calling conventions

The closed calling-convention set is `coda`, `c`, `sysv64`, `aapcs64`, `win64`,
`aapcs32`, and `wasm`. The target descriptor declares the subset it supports. A function or
function type may use only a supported convention. The internal `coda`
convention is defined in
[`19-abi.md`](19-abi.md).
The external `c` convention follows the target's platform ABI. The explicit
`sysv64`, `aapcs64`, and `win64` conventions are used only on matching targets.
A convention outside the closed set is rejected with V315
(`invalid_calling_convention`); a convention not supported by the target is
rejected with V704.

## 4. Memory profile

### 4.1 Form and model

A module contains exactly one memory profile:

```
memory_profile @single_thread {
  model single_thread
  allow_atomics false
  allow_mmio false
  allow_volatile false
  thread_scope thread
}
```

The closed model set is:

| Model | Meaning |
| --- | --- |
| `single_thread` | no interthread visibility; atomics, sync split/merge, and MMIO are rejected |
| `release_acquire` | explicit acquire/release orderings; atomics allowed; no `seq_cst` requirement |
| `sequentially_consistent` | all atomics and fences are sequentially consistent |
| `device` | device/MMIO ordering; volatile and MMIO allowed |

`allow_atomics`, `allow_mmio`, and `allow_volatile` are booleans. `thread_scope` is `thread`, `process`, or `device`. An instruction whose non-volatile, non-MMIO effect is not allowed by the module's memory or target profile is rejected with V625 (`effect_not_allowed_by_profile`). A volatile or MMIO access that the memory profile, address space, or type does not allow is rejected with V618 (`invalid_volatile_mmio`).

### 4.2 Model rules

- `single_thread` requires `allow_atomics` false, `allow_mmio` false,
  `allow_volatile` false, and `thread_scope` `thread`. Any instruction with an
  `atomic`, `sync`, `volatile`, or `mmio` effect is rejected. A profile that
  contradicts these requirements is rejected with V628
  (`invalid_effect_combination`).
- `release_acquire` requires `allow_atomics` true when the module uses an atomic
  instruction. It permits the orderings of the atomic table and does not
  require `seq_cst`. It may set `allow_volatile` or `allow_mmio` true only when
  the corresponding effects are declared and the target supports them. Its
  `thread_scope` is `thread` or `process`.
- `sequentially_consistent` requires `allow_atomics` true when the module uses
  an atomic instruction. Every atomic operation and fence is sequentially
  consistent; a declared weaker ordering is strengthened to `seq_cst` by the
  profile. The verifier still checks that the declared ordering is legal for the
  instruction. Its `thread_scope` is `thread` or `process`.
- `device` requires `allow_mmio` true and `allow_volatile` true for device
  access, and `thread_scope` `device`. It permits volatile and MMIO accesses
  subject to the device contract. It permits atomic operations subject to the
  target's atomic support and the `allow_atomics` flag. A device access without
  the `mmio` attribute is rejected.

The memory profile is part of the module identity and of every cache key. A
memory profile whose model is outside the closed set, whose flags are not
booleans, whose thread scope is outside `thread`, `process`, `device`, or whose
flags contradict its model is rejected with V115, V712, or V628. A module with
no memory profile is rejected with V106.

### 4.3 Thread scope

The `thread_scope` of the memory profile is the maximum scope of the module's
synchronization. A sync declaration with a scope greater than the memory
profile's scope is rejected with V623 (`invalid_sync_protocol`). The ordering of
scopes is `thread < process < device`. A module with `thread_scope thread` may
declare only `thread`-scope sync declarations; a module with `thread_scope
process` may declare `thread`-scope and `process`-scope sync declarations; a
module with `thread_scope device` may declare all three scopes. The memory
profile's scope does not grant permissions or prove synchronization; it records
the assumed visibility domain.

## 5. Type aliases

A type alias is written:

```
type @name = <type>
```

A type alias is transparent. It is expanded before equality, layout, field,
variant, element, and parameter checks. Two types are equal when their expanded
forms are structurally equal. The only nominal type arguments are region
symbols and operation items; aggregate and scalar types have no nominal
identity. Distinct aliases with the same expanded type are interchangeable.

A type alias may refer to another alias in the same module. The alias dependency
graph must be acyclic; a cycle is rejected with V219 (`recursive_type_cycle`). A
forward reference is allowed and is resolved before checking. An alias that
refers to a type that is not defined in the module and is not a primitive type
is rejected with V218 (`invalid_type_reference`); a type constructor or alias
that is unknown is rejected with V300 (`unknown_type`). A duplicate type alias
name is rejected with V204 (`duplicate_type`). A malformed type expression is
rejected with V301 (`invalid_type_constructor`).

A type alias may alias any type expression except `multi`; `multi` is a
signature result list and is not a type. An alias to `state`, `cert`, `unit`, or
`never` is allowed, and the use-site rules apply to the expanded type: a `state`
or `cert` alias may be used only in a linear position, and a `unit` or `never`
alias may be used only where a value is not required. A type alias may be used
in a function signature, a global type, an aggregate field, an array element, a
local instruction type operand, and another type alias. A type alias name is a
module symbol and shares the module symbol namespace of section 10.

## 6. Sync, effect, region, exception, and thread-local declarations

A sync declaration is:

```
sync @mutex {
  kind mutex
  ordering acq_rel
  scope process
}
```

The closed `kind` set is `mutex`, `rwlock`, `semaphore`, `atomic`, and
`external`. The closed `ordering` set is the memory-ordering set of section 8.2
of the master ledger: `relaxed`, `acquire`, `release`, `acq_rel`, and `seq_cst`.
The closed `scope` set is `thread`, `process`, and `device`. A sync declaration
with a missing or malformed field, an unknown kind, an unknown ordering, or an
unknown scope is rejected with V216 (`invalid_sync_declaration`). A duplicate
sync name is rejected with V217 (`duplicate_sync`). A sync declaration whose
scope exceeds the memory profile's scope, or whose kind or ordering is not
supported by the target, is rejected with V623 (`invalid_sync_protocol`). A sync
declaration of kind `atomic` must be compatible with the target's atomic support
and the profile's `allow_atomics`; otherwise it is rejected with V623 or V706
(`unsupported_target_operation`). A sync declaration of kind `external` must be
compatible with the target's external boundary; otherwise it is rejected with
V623 or V706. A sync declaration is a module symbol.

A sync declaration is an external synchronization assumption. The verifier
checks its syntax, kind, ordering, and scope, and records it in the module
contract. The verifier does not prove that the implementation of the named
protocol is correct. A `state_split_sync` using the sync symbol inherits that
assumption. The assumption is part of the translation-validation record. A sync declaration is permitted only when the module declares the `coda.v1.sync` feature and the memory profile is not `single_thread`. A module that lacks the feature is rejected with V116 (`invalid_feature`); a module whose memory profile is `single_thread` is rejected with V625 (`effect_not_allowed_by_profile`).

### 6.1 Effect declarations

An effect operation is declared as:

```
effect @clock.now {
  kind state
  token external
  type_params { }
  params { }
  result i64
}
```

The fields are `kind` (`state` or `control`), `token` (a non-empty list of
built-in tokens of the matching kind), an optional `type_params` list, `params`
(an ordered list of named value parameters), and `result` (one type or `unit`).
The operation name is a qualified operation name (`@clock.now`), whose dot
segments are identifiers. The operation identity is nominal and is a module
symbol; it is not exportable.
A duplicate name is rejected with V202. The token list is the operation's token
image. The parameter and result types must be first-class non-linear; a linear
or `exception` type is rejected with V310 or V639. A malformed declaration is
rejected with V630. The declaration requires `coda.v1.effect_rows`. An
operation item `@clock.now` or `@op<T...>` in a function row refers to the
declared operation; a type-argument count that differs from `type_params` is
rejected with V630.

### 6.2 Region declarations

A region is declared as `region @r`. The name is a module symbol and is not
exportable. A duplicate name is rejected with V202. The region is referenced by
the type `region<@r>` and the effect item `state<@r>`. The declaration requires
`coda.v1.state_regions`; the effect item additionally requires
`coda.v1.effect_rows`. A region declaration is thread-local; it has no initial
value and no linkage or visibility.

### 6.3 Exception declarations

An exception tag is declared as `exception @name : T`. The name is a module
symbol and is not exportable. The payload type `T` must be first-class
non-linear; a linear or `unit` payload is rejected with V310 or V313. A
duplicate name is rejected with V202. The declaration requires
`coda.v1.exceptions`. The `throw` terminator names the exception symbol and
supplies a payload of type `T`; `try_exc` catches the exception as an
`exception` handle and `exception_payload T, %e` extracts the payload.

### 6.4 Thread-local declarations

A thread-local declaration is:

```
thread_local @counter : i64 = const i64 0
```

It declares a module symbol with an initializer, an optional alignment, and
linkage and visibility fields like a global. The type must be a `global_type`
and must be `const_type`; the initializer must be a constant expression of the
declared type. A duplicate name is rejected with V202. A thread-local
declaration creates one origin per thread at thread start, in address space 6,
and is initialized per thread. It may be exported with external or weak
linkage. The declaration requires `coda.v1.tls`, and the target descriptor must
declare address space 6. A thread-local declaration is not a global and does
not use the global table; it has its own section and export kind 2.
