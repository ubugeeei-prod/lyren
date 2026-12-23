# Modules, declarations, and symbols

Status: normative Wire v1 module reference. This file is part of `02-ir-v1`.
The authoritative list of names, types, effects, trap codes, targets, limits,
and verifier error codes is [MASTER-LEDGER.md](../MASTER-LEDGER.md). The text
and binary grammar is in [wire-format.md](wire-format.md), the type system and
layout are in [type-system.md](type-system.md), and SSA, dominance, and CFG
rules are in [cfg-and-ssa.md](cfg-and-ssa.md).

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
[instructions-scalar.md](instructions-scalar.md),
[instructions-control.md](instructions-control.md),
[instructions-aggregate.md](instructions-aggregate.md), and
[instructions-pointer.md](instructions-pointer.md).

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
[wire-format.md](wire-format.md). A section in the wrong order is rejected with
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
[sessions-and-caching.md](../06-sessions-and-ops/sessions-and-caching.md).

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
[target-descriptor.md](../05-targets-and-abi/target-descriptor.md).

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
[abi-and-calling-convention.md](../05-targets-and-abi/abi-and-calling-convention.md).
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

## 7. Globals

### 7.1 Form and fields

A global is written:

```
global @counter : i32 = const i32 0 align 4 linkage internal visibility default constant
```

The fields are:

- `name`: a module symbol;
- `type`: a `global_type` of [type-system.md](type-system.md) section 1;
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
[type-system.md](type-system.md) section 10 and
[effects-and-concurrency.md](../03-memory-and-effects/effects-and-concurrency.md).
A function's state token parameters and results follow the order of
[type-system.md](type-system.md) section 10.5: the global `state` token first,
then the region tokens in declared order; the region tokens first in the
results, then the global `state` token. A state token is linear and may not be
stored in memory, placed in an aggregate, or passed through a global. A state
token may not be duplicated or dropped except by a terminator that consumes it.
The full linearity rules are in
[state-tokens-and-linearity.md](../03-memory-and-effects/state-tokens-and-linearity.md).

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
[effects-and-concurrency.md](../03-memory-and-effects/effects-and-concurrency.md)
and [31-cost.md](../../../../lyren/.x/spec/31-cost.md).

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

## 11. Module-level validation

### 11.1 Module, header, and encoding (V1xx)

| Code | Name | Module-level condition |
| --- | --- | --- |
| V100 | `invalid_magic` | wrong magic bytes |
| V101 | `unsupported_major_version` | major version not 1 |
| V102 | `unsupported_minor_version` | minor version newer than supported |
| V103 | `malformed_header` | a header field is malformed |
| V104 | `invalid_section_order` | sections are not in the fixed order |
| V105 | `duplicate_section` | the same section appears twice |
| V106 | `missing_required_section` | a required section is absent |
| V107 | `truncated_input` | input ends before a declared length |
| V108 | `trailing_bytes` | bytes remain after the module |
| V109 | `invalid_utf8` | a string is not valid UTF-8 |
| V110 | `invalid_string_length` | a string length is inconsistent |
| V111 | `invalid_integer_encoding` | a binary integer is not canonical |
| V112 | `invalid_float_encoding` | a float bit pattern is malformed |
| V113 | `invalid_module_name` | the module name is not a valid identifier |
| V114 | `invalid_flag` | an unknown or inconsistent header or section flag |
| V115 | `invalid_target_descriptor` | the target descriptor is missing or malformed |
| V116 | `invalid_feature` | an unknown, unsupported, duplicate, or missing required feature name |
| V117 | `input_too_large` | the encoded or decoded input exceeds a limit |
| V118 | `too_many_sections` | the section count exceeds the limit |
| V119 | `invalid_section_length` | a section length is inconsistent |

### 11.2 Names and symbols (V2xx)

| Code | Name | Module-level condition |
| --- | --- | --- |
| V200 | `invalid_identifier` | an identifier does not match the lexical rule |
| V201 | `name_too_long` | an identifier exceeds 96 bytes |
| V202 | `duplicate_symbol` | two module symbols have the same name |
| V203 | `unresolved_symbol` | a symbol reference has no declaration |
| V204 | `duplicate_type` | a type alias name is duplicated |
| V205 | `duplicate_function` | a function name is duplicated |
| V206 | `duplicate_global` | a global name is duplicated |
| V207 | `duplicate_import` | an import name is duplicated |
| V208 | `duplicate_export` | an export name is duplicated |
| V209 | `invalid_linkage` | a linkage is not in the closed set or is invalid for its declaration |
| V210 | `invalid_visibility` | a visibility is not in the closed set |
| V211 | `invalid_export_signature` | an export target is not a defined function or global |
| V212 | `invalid_import_signature` | an import signature is malformed |
| V213 | `symbol_kind_mismatch` | a symbol is used with the wrong kind |
| V214 | `duplicate_field` | a struct field name is duplicated |
| V215 | `duplicate_variant` | an enum variant name is duplicated |
| V216 | `invalid_sync_declaration` | a sync declaration is malformed |
| V217 | `duplicate_sync` | a sync name is duplicated |
| V218 | `invalid_type_reference` | a type alias refers to an unknown type |
| V219 | `recursive_type_cycle` | a type alias dependency graph has a cycle |

### 11.3 Types and layout (V3xx)

| Code | Name | Module-level condition |
| --- | --- | --- |
| V300 | `unknown_type` | a type constructor or alias is unknown |
| V301 | `invalid_type_constructor` | a type expression is malformed |
| V302 | `invalid_array_length` | an array length is negative, too large, or not an integer |
| V303 | `invalid_struct_type` | struct fields are malformed |
| V304 | `invalid_enum_type` | an enum has no variants or a malformed variant |
| V305 | `invalid_function_type` | a function type is malformed |
| V306 | `invalid_address_space` | an address space is not declared |
| V307 | `invalid_pointer_type` | a pointer type is malformed |
| V308 | `invalid_alignment` | an alignment is not a power of two or exceeds the target limit |
| V309 | `layout_overflow` | a layout size or offset overflows the target address space |
| V310 | `invalid_linear_type_placement` | a linear type appears in an aggregate, global, memory, or constant value |
| V311 | `invalid_multi_type` | a `multi` result type is used outside a signature |
| V312 | `invalid_unit_never_use` | `unit` or `never` is used where a value is required |
| V313 | `invalid_aggregate_field_type` | an aggregate field type is not first-class, including `exception` in a field |
| V314 | `invalid_function_parameter_or_result` | a parameter or result type is invalid |
| V315 | `invalid_calling_convention` | a calling convention is not in the closed set |
| V316 | `invalid_effect_set` | an effect row contains an unknown or inconsistent token or an inconsistent state-token signature |
| V317 | `invalid_memory_ordering` | a memory ordering is not in the closed set |
| V318 | `invalid_trap_code` | a trap code is not in T0 through T38 |
| V319 | `invalid_target_layout_override` | a target descriptor overrides layout illegally |

### 11.4 Effect, handle, and feature declarations (V6xx)

| Code | Name | Module-level condition |
| --- | --- | --- |
| V630 | `invalid_effect_row` | a row, row variable, allowance, or declared operation is malformed |
| V631 | `effect_row_mismatch` | a declared row does not cover an instruction, call, handler, or fail/throw contribution |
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

### 11.5 Target and ABI (V7xx)

| Code | Name | Module-level condition |
| --- | --- | --- |
| V700 | `unknown_target_triple` | a target triple is not in the closed v1 set |
| V701 | `unsupported_endianness` | an endianness is not supported by the target |
| V702 | `invalid_pointer_width` | a pointer width is not 32 or 64 or does not match the target |
| V703 | `unknown_target_feature` | a feature is not in the target's recognized set |
| V704 | `unsupported_calling_convention` | a calling convention is not supported by the target |
| V705 | `abi_mismatch` | a function or import ABI does not match the target profile |
| V706 | `unsupported_target_operation` | an operation is not supported by the target |
| V707 | `invalid_address_space_mapping` | an address space mapping is malformed or unsupported |
| V708 | `invalid_stack_alignment` | a stack alignment is not valid for the target |
| V709 | `invalid_linkage_for_target` | a linkage or visibility is not supported by the object format |
| V710 | `freestanding_violation` | a module violates the freestanding target contract |
| V711 | `target_feature_mismatch` | a module uses a feature not declared by the target |
| V712 | `invalid_target_descriptor_field` | a target descriptor field is invalid |
| V713 | `unsupported_wasm_profile` | a Wasm profile is not supported |
| V714 | `unsupported_object_format` | an object format is not supported by the target |
| V715 | `invalid_relocation_model` | a relocation model is not supported in v1 |
| V716 | `invalid_code_model` | a code model is not supported in v1 |
| V717 | `invalid_symbol_decoration` | a symbol decoration violates the target ABI |
| V718 | `invalid_target_abi` | an internal ABI version, wire version, or target descriptor digest differs from the consumer, an ABI version record is malformed, or an explicit convention is not supported by the target |
| V719 | `target_layout_mismatch` | a layout does not match the target descriptor |
| V720 | `unsupported_thread_model` | the target or environment cannot support the declared thread model |
| V721 | `invalid_dynamic_linkage` | a dynamic import, export, relocation, or loader declaration is invalid |
| V722 | `unsupported_dynamic_linking` | the target cannot support dynamic linking |
| V723 | `unsupported_gc` | the target cannot support GC references |
| V724 | `unsupported_exceptions` | the target cannot support exception unwinding |
| V725 | `unsupported_feature_dispatch` | the target cannot support runtime feature detection |
| V726 | `invalid_unwind_abi` | the unwinding ABI or exception table is inconsistent with the target |
| V727 | `invalid_thread_abi` | the thread entry or thread ABI is inconsistent with the target |

Additional target-descriptor codes beyond V727, including the component and
board profile codes, are defined in
[target-descriptor.md](../05-targets-and-abi/target-descriptor.md) and are not
redefined here.

### 11.6 Limits and resources (V8xx)

| Code | Name | Module-level condition |
| --- | --- | --- |
| V800 | `too_many_types` | the type count exceeds the limit |
| V801 | `too_many_functions` | the function count exceeds the limit |
| V802 | `too_many_globals` | the global count exceeds the limit |
| V803 | `too_many_imports` | the import count exceeds the limit |
| V804 | `too_many_exports` | the export count exceeds the limit |
| V805 | `too_many_blocks` | the block count in a function exceeds the limit |
| V806 | `too_many_instructions` | the instruction count in a function or module exceeds the limit |
| V807 | `too_many_block_parameters` | the block parameter count exceeds the limit |
| V808 | `too_many_function_parameters` | the function parameter count exceeds the limit |
| V809 | `too_many_function_results` | the function result count exceeds the limit |
| V810 | `too_many_fields` | the struct field count exceeds the limit |
| V811 | `too_many_variants` | the enum variant count exceeds the limit |
| V812 | `too_many_nesting_levels` | the type or aggregate nesting depth exceeds the limit |
| V813 | `value_or_offset_overflow` | a value, offset, or count overflows its representation |
| V814 | `unsupported_extension` | a feature or extension is not implemented by the reader |
| V815 | `resource_limit_exceeded` | a static resource limit or declared budget is exceeded |
| V816 | `string_or_constant_too_long` | a string or constant data value exceeds the 16,777,216-byte limit |
| V817 | `instruction_limit_exceeded` | an instruction-specific limit is exceeded |
| V818 | `unsupported_instruction` | an instruction is not supported by the selected profile |
| V819 | `module_limit_exceeded` | a module-level limit is exceeded |

The hard limits are: encoded or decoded module size 67,108,864 bytes; types per
module 65,536; functions per module 65,536; globals per module 65,536; sync
declarations per module 65,536; imports per module 65,536; exports per module
65,536; effect, region, exception, thread-local, dynamic import, dynamic
export, and dispatch declarations per module 65,536 each; blocks per function
65,536; instructions per function 1,000,000;
instructions per module 16,777,216; block parameters per block 1,024; function
parameters 1,024; function results 1,024; struct fields per struct 4,096; enum
variants per enum 4,096; type nesting depth 64; identifier bytes 96; string or
constant data bytes 16,777,216; address spaces 256; target features 1,024;
sections per container 4,096; array length 4,294,967,295; vector lanes per
vector or mask 65,535; vector total bits 65,536; arbitrary-width integer width
65,535 bits; effect row items per row 1,024; effect row variables 64; effect
declaration parameters 1,024; dispatch variants per dispatch 1,024; debug
records per module 16,777,216. A module that exceeds
a hard limit is rejected with the corresponding V8xx code. The address-space
count and target-feature count limits are V815. V819 (`module_limit_exceeded`)
is reserved for a module-wide limit that has no more specific V8xx code; v1
does not emit V819 for any limit in this table. An implementation may
impose a lower limit for a local resource, but it must reject with a V8xx code
and must not silently truncate or reinterpret the input.

## 12. Worked examples

### 12.1 A complete module

```
module @counter_module {
  features { "coda.v1.core", "coda.v1.memory", "coda.v1.fnptr" }

  target {
    triple "x86_64-unknown-linux-gnu"
    endian little
    pointer_width 64
    features { "sse2" }
    address_spaces {
      address_space 0 generic 64 little,
      address_space 1 stack 64 little,
      address_space 2 heap 64 little,
      address_space 3 global 64 little,
      address_space 4 function 64 little,
      address_space 5 constant 64 little,
      address_space 6 thread_local 64 little,
      address_space 7 device 64 little
    }
    calling_conventions { coda, c, sysv64 }
    stack_alignment 16
    max_alignment 64
    object_format elf64
    reloc_model static
    code_model small
    freestanding false
    dynamic_linking both
    dynamic_loader elf
    symbol_versioning elf
    unwind_model itanium
    gc_model tracing
    debug_model dwarf
    feature_dispatch function
  }

  memory_profile @single_thread {
    model single_thread
    allow_atomics false
    allow_mmio false
    allow_volatile false
    thread_scope thread
  }

  type @pair = struct { @first: i32, @second: i32 }

  global @counter : i32 = const i32 0 align 4 linkage internal visibility default

  import @ext_log : fn<cc c, effects { external, trap }, (i32) -> (i32)>

  fn @bump(%s: state, %delta: i32) -> (i32, state) cc c effects { read, write, trap } inline normal {
    ^entry(%s: state, %delta: i32):
      %p = addr_of @counter
      %v, %s2 = load i32, %p, align 4, state %s
      %v2 = add i32 %v, %delta
      %s3 = store i32, %v2, %p, align 4, state %s2
      return %v2, %s3
  }

  fn @log(%x: i32) -> (i32) cc c effects { external, trap } inline normal {
    ^entry(%x: i32):
      %r = call @ext_log(%x)
      return %r
  }

  export @bump
  export @log
}
```

The module declares `coda.v1.core`, `coda.v1.memory`, and `coda.v1.fnptr`. The
`coda.v1.fnptr` feature is required because the import declaration uses a `fn`
type. The target declares
address spaces 0, 1, 2, 3, 4, 5, and 7. `@counter` is a global in address space 3 with a
constant initializer of type `i32`. `@bump` has state effects, so its state
parameter is first and its state result is last; the state token is not part of
the physical ABI. `@log` calls the import `@ext_log` and declares the `external`
effect that covers the call. Both exported functions use the external C
convention. `@bump` and `@log` are exported under their own names; the export
names are unique.

### 12.2 Negative module examples

```
global @f : i32 = const i32 0
fn @f() -> () cc coda effects { } inline normal { ^entry(): return }
```

The function and the global share the module symbol namespace; the second
declaration of `@f` is rejected with V202 (or V205/V206 for the specific kind).

```
type @a = @b
type @b = @a
```

The alias dependency graph has a cycle; the module is rejected with V219.

A target descriptor whose `triple` field is `riscv64-unknown-linux-gnu` is
rejected with V700; the triple is outside the closed v1 set.

```
features { "coda.v1.core", "coda.v1.teleport" }
```

`coda.v1.teleport` is not in the closed feature set; the module is rejected
with V116. A module that uses a memory instruction with only `coda.v1.core` is
rejected with V116.

```
fn @f(%x: i32, %s: state) -> (state) cc coda effects { read } inline normal {
  ^entry(%x: i32, %s: state):
    return %s
}
```

The state parameter is not first; the module is rejected with V314. A function
with a state effect and a result list `(state, i32)` is also rejected with V314
because the state result is not last.

```
fn @f(%s: state) -> (i32) cc coda effects { read } inline normal {
  ^entry(%s: state):
    %z = const i32 0
    return %z
}
```

The function has a state effect but no state result; the module is rejected with V316.

```
global @g : state = const state 0
```

A `state` value may not be stored in a global; the module is rejected with V310
and V629. A global of type `unit` is rejected with V312; a global of type
`multi` is rejected with V311.

```
global @g : i32 = add i32 1 2
```

`add` is not a constant expression; the module is rejected with V518. A global
initializer of type `i32` with a `struct_make` is rejected with V518.

```
sync @m { kind mutex ordering acq_rel scope process }
```

In a `single_thread` memory profile, the `sync` effect is not allowed and the declaration is rejected with V625 (`effect_not_allowed_by_profile`). In a `thread_scope thread` profile, a `process`-scope sync is rejected with V623.

```
export @ext_log
```

`@ext_log` is an import, not a defined function or global; the export is
rejected with V211. A duplicate export name is rejected with V208.

```
import @bad : fn<cc c, effects { atomic }, (i32) -> (i32)>
```

In a `single_thread` memory profile with `allow_atomics false`, the import's `atomic` effect is not allowed by the profile; the module is rejected with V625 (`effect_not_allowed_by_profile`). An
import with a malformed signature is rejected with V212.

```
fn @f(%s: state) -> (state) cc coda effects { } inline normal {
  ^entry(%s: state):
    return %s
}
```

A function with a `state` parameter or result but no state effect is rejected with V316 (`invalid_effect_set`). A function with a state effect and no state parameter is rejected with V316.

### 12.3 Entry point examples

A native module published as an executable exports `coda_entry` with the
external C convention and the physical signature `() -> (i32)`:

```
fn @coda_entry() -> (i32) cc c effects { } inline normal {
  ^entry():
    %zero = const i32 0
    return %zero
}
export @coda_entry
```

A Wasm module uses the Wasm convention for the same entry:

```
fn @coda_entry() -> (i32) cc wasm effects { } inline normal {
  ^entry():
    %zero = const i32 0
    return %zero
}
export @coda_entry
```

A stateful entry has the Coda signature `(state) -> (i32, state)`:

```
fn @coda_entry(%s: state) -> (i32, state) cc c effects { read } inline normal {
  ^entry(%s: state):
    %zero = const i32 0
    return %zero, %s
}
export @coda_entry
```

The returned `i32` is the exit status. The state token is not part of the
physical ABI; calling-convention lowering erases it. On `wasi_preview1` the
backend generates the `_start` wrapper that calls `coda_entry`; `_start` is not
exported by the Coda module. A module that is published as an object or a
library may export other symbols and does not require `coda_entry`. A module
published as an executable that does not export `coda_entry`, or that exports
it with a different physical signature or with `cc coda`, is rejected with
V705. The `freestanding` flag of the target descriptor is `true` for the
freestanding profiles; a freestanding module that depends on libc, CRT, or a
host operating system is rejected with V710.
