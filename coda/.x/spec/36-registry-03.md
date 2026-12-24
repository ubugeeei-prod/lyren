# Extension registry · 3

[← 36-registry-02](36-registry-02.md) · [Contents](README.md) · [36-registry-04 →](36-registry-04.md)

[Extension proposal](contracts.md#extension-proposal) · “Wire v1” here denotes the proposed format · Part 3 of 4

## 8. Calling conventions and memory orderings

### 8.1 Calling conventions

| Name | Meaning |
| --- | --- |
| `coda` | internal Coda convention; target-specific register/stack assignment; not a stable external ABI |
| `c` | platform C ABI for the target |
| `sysv64` | System V AMD64 ABI |
| `aapcs64` | AArch64 AAPCS64 ABI |
| `win64` | Windows x64 ABI |
| `aapcs32` | ARM AAPCS32 ABI for the board profile |
| `wasm` | WebAssembly calling convention |

A target descriptor must declare exactly the calling-convention set of
the selected target profile. It must declare exactly the profile's
address-space set and every required baseline feature. It may add
optional recognized features. A function or
function type may use only a supported convention. The internal `coda`
convention is defined in `19-abi.md`.
Its internal ABI version is 1. The version identifies the physical
contract of the `coda` convention and is independent of the compiler
revision, the wire version, the target descriptor version, and the
library version.
The external `c` convention follows the target's platform ABI. The
explicit `sysv64`, `aapcs64`, `win64`, and `aapcs32` conventions are used
only on matching targets. The closed convention set has seven names:
`coda`, `c`, `sysv64`, `aapcs64`, `win64`, `aapcs32`, and `wasm`.

### 8.2 Memory orderings

The memory orderings are a closed set:

`relaxed`, `acquire`, `release`, `acq_rel`, `seq_cst`.

Allowed uses:

| Instruction | Allowed orderings |
| --- | --- |
| `atomic_load` | `relaxed`, `acquire`, `seq_cst` |
| `atomic_store` | `relaxed`, `release`, `seq_cst` |
| `atomic_rmw` | `relaxed`, `acquire`, `release`, `acq_rel`, `seq_cst` |
| `cmpxchg` success | `relaxed`, `acquire`, `release`, `acq_rel`, `seq_cst` |
| `cmpxchg` failure | `relaxed`, `acquire`, `seq_cst` |
| `fence` | `acquire`, `release`, `acq_rel`, `seq_cst` |

An invalid ordering is rejected with V619.

### 8.3 ABI version record and ABI extension records

Every emitted ET_REL object, ET_EXEC image, ET_DYN image, ELF32 object, raw
flash image, Wasm module, component, Mach-O object or executable, and PE/COFF
object or executable carries the internal ABI version and the target
descriptor digest in the canonical 42-byte `CABI` record. The record is
mandatory on every target. Its bytes are:

| Bytes | Field |
| --- | --- |
| 0..4 | ASCII `CABI` |
| 4 | Record format version, 1 |
| 5 | Internal ABI version, 1 in Wire v1 |
| 6 | Wire major version, 1 |
| 7 | Wire minor version, 0 |
| 8..40 | SHA-256 of the canonical target descriptor identity sequence |
| 40..42 | ABI extension flags, unsigned 16-bit little-endian |

The ABI extension flags are bits 0 through 15: `dynamic`, `unwind`, `gc`,
`debug`, `component`, `board`, `feature_dispatch`, `exceptions`, `tls`,
`mutable_views`, `simd`, `wideint`, `f128`, `fin`, `handlers`, and
`collections`. A flag is set only when the corresponding metadata is present
and the corresponding module feature is declared. A flag without its metadata
or metadata without its flag is rejected with V735.

An object that sets an extension flag carries one or more `CABX` extension
records. The header is magic `CABX`, format version 1, extension type, zero
flags, zero reserved byte, a 32-bit payload length, a SHA-256 digest of the
payload, and the payload. The extension types are 1 `dynamic`, 2 `unwind`,
3 `gc`, 4 `debug`, 5 `component`, 6 `board`, and 7 `feature_dispatch`. The
records are ordered by ascending type and then by payload digest, and they
are part of artifact identity and every dependent cache key. A linker,
loader, or host that reads the record rejects a different internal ABI
version, wire version, or target descriptor digest with V718.

## 9. Module-level declarations

A Wire v1 module contains exactly one target descriptor and exactly one
memory profile. It may contain type aliases, sync declarations, globals,
imports, functions, exports, effect declarations, region declarations,
exception declarations, thread-local declarations, dynamic imports, dynamic
exports, dispatch declarations, and core debug records.

### 9.1 Target descriptor

The target descriptor contains:

| Field | Type | Meaning |
| --- | --- | --- |
| `triple` | string | target triple from section 11 |
| `endian` | `little` or `big` | target byte order |
| `pointer_width` | `32` or `64` | default pointer width |
| `features` | set of strings | recognized target features; must contain every required baseline feature |
| `address_spaces` | list of address-space records | exactly the address-space set of the target profile |
| `calling_conventions` | set of names | exactly the calling-convention set of the target profile |
| `stack_alignment` | u32 | required stack alignment in bytes |
| `max_alignment` | u32 | maximum supported alignment |
| `object_format` | name | `elf64`, `elf32`, `macho64`, `coff64`, or `wasm` |
| `reloc_model` | name | `static`, `pic`, `pie`, or `dynamic`, as allowed by the profile |
| `code_model` | name | `small` or `large`; v1 supports `small` |
| `freestanding` | bool | no libc, CRT, runtime, or host OS assumption |
| `dynamic_linking` | name | `none`, `imports`, `exports`, or `both` |
| `dynamic_loader` | name | `none`, `elf`, `macho`, `pe`, `wasm`, or `component` |
| `symbol_versioning` | name | `none`, `elf`, `macho`, `pe`, `wasm`, or `component` |
| `unwind_model` | name | `itanium`, `seh`, `wasm_eh`, or `board` |
| `gc_model` | name | `manual`, `tracing`, or `generational` |
| `debug_model` | name | `dwarf`, `codeview`, or `wasm_name` |
| `feature_dispatch` | name | `none`, `module`, or `function` |
| `wasm_profile` | optional name | `core32`, `wasi_preview1`, or `component` |
| `component` | optional block | WIT `world`, `world_version`, `world_digest`, and `canonical_abi` |
| `board` | optional block | `flash_base`, `flash_size`, `ram_base`, `ram_size`, `stack_top`, `vector_table`, `startup`, `interrupts`, and `output` |

An address-space record contains `id`, `name`, `pointer_width`, and
`endian`. The target descriptor must declare address space 0. An address
space identifier used by a type or memory instruction must be declared.
The target descriptor is part of the module identity and of every cache
key.

The canonical target identity sequence is the UTF-8 text, with one LF after
every line, of the triple, default C ABI, endianness, decimal pointer width,
sorted feature list, internal ABI version, object format, relocation model,
code model, stack alignment, maximum alignment, freestanding flag, dynamic
linking, dynamic loader, symbol versioning, unwind model, GC model, debug
model, feature dispatch, Wasm profile or `none`, the five component fields or
`none`, and the nine board fields or `none`. In Wire v1 the internal ABI
version is 1. The target descriptor digest is the SHA-256 of this sequence.
For a component target, the component identity tuple adds the WIT world
content digest, the WIT world version, and the Canonical ABI revision. The
complete sequence is in `18-targets.md` section 10.

### 9.2 Memory profile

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
| `release_acquire` | explicit acquire/release orderings; atomics allowed; no seq_cst requirement |
| `sequentially_consistent` | all atomics and fences are sequentially consistent |
| `device` | device/MMIO ordering; volatile and MMIO allowed |

`allow_atomics`, `allow_mmio`, and `allow_volatile` are booleans.
`thread_scope` is `thread`, `process`, or `device`. An instruction whose non-volatile, non-MMIO effect is not allowed by the module's memory or target profile is rejected with V625. A volatile or MMIO access that the memory profile,
address space, or access type does not allow is rejected with V618.
A module that uses threads executes on a set of threads. The state token is
per thread; a spawned child state comes from `state_split` or
`state_split_sync`, and a join, await, or race merges the child state. The
handler stack is per thread and is part of the state.

### 9.3 Sync declarations

A sync declaration is:

```
sync @mutex {
  kind mutex
  ordering acq_rel
  scope process
}
```

Closed `kind` set: `mutex`, `rwlock`, `semaphore`, `atomic`, `external`.
Closed `ordering` set: the memory orderings in section 8.2.
Closed `scope` set: `thread`, `process`, `device`.

A sync declaration is an external synchronization assumption. The
verifier checks its syntax, kind, ordering, and scope, and records it in
the module contract. The verifier does not prove that the implementation
of the named protocol is correct. A `state_split_sync` using the sync
symbol inherits that assumption. The assumption is part of the
translation-validation record.

### 9.4 Globals

```
global @counter : i32 = const i32 0 align 4 linkage internal visibility default constant
```

Fields:

- `name`: module symbol.
- `type`: a first-class non-linear type. `state`, `cert`, `never`, and
  `multi` are rejected.
- `initializer`: a constant expression of the declared type. The closed
  constant-expression set is: `const`, `null`, `addr_of @symbol`,
  `struct_make`, `array_make`, `enum_make`, and `bitcast` of constant
  expressions. `state` and `cert` cannot appear in a constant expression.
- `align`: power-of-two byte alignment. If omitted, the natural alignment
  of the type is used.
- `linkage`: `private`, `internal`, `external`, `weak`, or `linkonce`.
- `visibility`: `default`, `hidden`, or `protected`.
- `constant`: optional flag; if present, the global is read-only after
  initialization.

A global has a static allocation origin. Its address is produced by
`addr_of @global`.

### 9.5 Imports and exports

- `import @name : fn<...>` declares an external function with a complete
  signature and effect set. The import name is a module symbol.
- `export @name` exports a defined function or global under its own name.
- `export @name as @alias` exports it under `@alias`.
- Exported names must be unique.
- An import must have a signature whose effects are supported by the
  target and memory profile. An import whose effect the memory or target
  profile does not allow is rejected with V625, or with V618 for `volatile`
  or `mmio`. The stage 7 V625 check precedes the stage 8 V618 check.
- The module may export zero or more symbols. A module that is used as a
  process entry point must export the entry symbol named by the target
  profile.
- A `dynamic_import @name : <function type> from "<library>" [as "<symbol>"]
  [version "<version>"]` declares a dynamically loaded external function. A
  `dynamic_export @name [as "<symbol>"] [version "<version>"]` declares a
  dynamic export of a defined function. A dynamic export cannot target an
  import. Both require `coda.v1.dynamic`.
- A `dispatch @name : <function type> { variant @fn priority <u32> ... }`
  selects the first variant whose required feature set is satisfied by the
  runtime feature mask. The dispatch type must match every variant function
  type; every variant must carry a `requires` attribute; a dispatch with no
  matching variant traps T33. A dispatch requires
  `coda.v1.feature_dispatch`.
- Exports support kind 0 global, 1 function, 2 thread-local, and 3 dispatch.
  Effect, region, exception, and dynamic import declarations are not
  exportable.

### 9.6 Functions

```
fn @main(%arg0: i32) -> (i32) cc coda effects { } inline normal {
  ^entry(%arg0: i32):
    %0 = const i32 42
    return %0
}
```

Function fields:

- `name`: module symbol.
- `row_binders`: optional ordered list of row variables, each with an optional
  closed allowance. A row variable is bound for the function type and body.
- `params`: ordered list of types; the entry block's parameters must match
  them in count, order, and type.
- `results`: ordered list of types. If the function has state effects,
  the last result is `state`; if it has no state effects, no `state`
  result is allowed.
- `cc`: calling convention.
- `effects`: effect row from section 4. It may contain built-in tokens,
  parameterized operation items, declared operation items, and a tail
  variable bound by `row_binders`.
- `inline`: `normal`, `always`, or `never`; default `normal`.
- `requires`: optional set of target feature names. It requires
  `coda.v1.feature_dispatch` and a target descriptor `feature_dispatch` of
  `function`; the features must be a subset of the target descriptor features.
- `unwind`: optional `^pad` block. It requires `coda.v1.exceptions`; the pad
  block starts with `landingpad` and ends with `resume_unwind` or a normal
  return.
- `resource`: optional resource contract with the fields in section 12.
- Functions have no linkage or visibility field. Every function is
  module-internal unless it is exported. An exported function is
  external with default visibility. Every import is external. Only
  globals carry the linkage and visibility fields of section 9.4.
- `body`: one or more basic blocks. The first block is the entry block.
  The entry block has no predecessors. Every block ends with exactly one
  terminator.

### 9.7 Effect, region, exception, thread-local, and debug declarations

- `effect @name { kind state|control; token <built-in-token>, ...; [type_params
  { ... }]; params { @field: T, ... }; result T|unit }` declares a named
  operation. `kind` is `state` or `control`; `token` is a non-empty list of
  built-in tokens and is the operation's token image. The operation identity
  is nominal and is a module symbol. `type_params` binds the type arguments of
  a declared `@op<T...>` item. The declaration requires
  `coda.v1.effect_rows`.
- `region @r` declares a state region. `state<@r>` is an effect item with
  token image `region`; `region<@r>` is a linear state token. The declaration
  requires `coda.v1.state_regions`.
- `exception @name : T` declares an exception tag with payload type `T`. It
  requires `coda.v1.exceptions`.
- `thread_local @name : T = <constant-expression> [align u32] linkage
  visibility` declares one thread-local origin per thread in address space 6.
  It requires `coda.v1.tls`.
- `debug @function [^block] [%value] "<file>" <line> <column> ["name"]`
  records a core debug location. It has no effect, instruction, or trap and
  is checked with V644. It requires `coda.v1.debug`.
- Effect, region, exception, thread-local, dynamic import, and dispatch
  declarations are module symbols with their own name spaces. Duplicate
  names are V202; a reference to an undeclared symbol is V203. The declaration
  tables and their contents are part of module identity and every cache key.

## 10. Verifier error codes

The v1 verifier uses the V-code namespace. The v0 verifier keeps P1-P9.
A code not listed here is reserved and must not be emitted. A reader
that encounters an unknown code in a diagnostic is outside the
normative behavior of this specification.

### 10.1 Module, header, and encoding (V1xx)

| Code | Name | Condition |
| --- | --- | --- |
| V100 | `invalid_magic` | wrong magic bytes |
| V101 | `unsupported_major_version` | major version not 1 |
| V102 | `unsupported_minor_version` | minor version newer than supported |
| V103 | `malformed_header` | header field is malformed |
| V104 | `invalid_section_order` | sections are not in the fixed order |
| V105 | `duplicate_section` | the same section appears twice |
| V106 | `missing_required_section` | a required section is absent |
| V107 | `truncated_input` | input ends before a declared length |
| V108 | `trailing_bytes` | bytes remain after the module |
| V109 | `invalid_utf8` | a string is not valid UTF-8 |
| V110 | `invalid_string_length` | a string length is inconsistent |
| V111 | `invalid_integer_encoding` | a binary integer is not canonical |
| V112 | `invalid_float_encoding` | a float bit pattern is malformed |
| V113 | `invalid_module_name` | module name is not a valid identifier |
| V114 | `invalid_flag` | unknown or inconsistent header/section flag |
| V115 | `invalid_target_descriptor` | target descriptor is missing or malformed |
| V116 | `invalid_feature` | unknown or unsupported feature name |
| V117 | `input_too_large` | encoded or decoded input exceeds a limit |
| V118 | `too_many_sections` | section count exceeds the limit |
| V119 | `invalid_section_length` | a section length is inconsistent |

### 10.2 Names and symbols (V2xx)

| Code | Name | Condition |
| --- | --- | --- |
| V200 | `invalid_identifier` | identifier does not match the lexical rule |
| V201 | `name_too_long` | identifier exceeds 96 bytes |
| V202 | `duplicate_symbol` | two module symbols have the same name |
| V203 | `unresolved_symbol` | symbol reference has no declaration |
| V204 | `duplicate_type` | type alias name is duplicated |
| V205 | `duplicate_function` | function name is duplicated |
| V206 | `duplicate_global` | global name is duplicated |
| V207 | `duplicate_import` | import name is duplicated |
| V208 | `duplicate_export` | export name is duplicated |
| V209 | `invalid_linkage` | linkage is not in the closed set |
| V210 | `invalid_visibility` | visibility is not in the closed set |
| V211 | `invalid_export_signature` | export target is not a function or global |
| V212 | `invalid_import_signature` | import signature is malformed |
| V213 | `symbol_kind_mismatch` | symbol used with the wrong kind |
| V214 | `duplicate_field` | struct field name is duplicated |
| V215 | `duplicate_variant` | enum variant name is duplicated |
| V216 | `invalid_sync_declaration` | sync declaration is malformed |
| V217 | `duplicate_sync` | sync name is duplicated |
| V218 | `invalid_type_reference` | type alias refers to an unknown type |
| V219 | `recursive_type_cycle` | type alias dependency graph has a cycle |

### 10.3 Types and layout (V3xx)

| Code | Name | Condition |
| --- | --- | --- |
| V300 | `unknown_type` | type constructor or alias is unknown |
| V301 | `invalid_type_constructor` | type expression is malformed |
| V302 | `invalid_array_length` | array length is negative, too large, or not an integer |
| V303 | `invalid_struct_type` | struct fields are malformed |
| V304 | `invalid_enum_type` | enum has no variants or a malformed variant |
| V305 | `invalid_function_type` | function type is malformed |
| V306 | `invalid_address_space` | address space is not declared |
| V307 | `invalid_pointer_type` | pointer type is malformed |
| V308 | `invalid_alignment` | alignment is not a power of two or exceeds the target limit |
| V309 | `layout_overflow` | layout size or offset overflows the target address space |
| V310 | `invalid_linear_type_placement` | state/cert appears in an aggregate, global, or memory value |
| V311 | `invalid_multi_type` | multi-result type used outside a signature |
| V312 | `invalid_unit_never_use` | unit/never used where a value is required |
| V313 | `invalid_aggregate_field_type` | aggregate field type is not a first-class type |
| V314 | `invalid_function_parameter_or_result` | parameter/result type is invalid |
| V315 | `invalid_calling_convention` | calling convention is not in the closed set |
| V316 | `invalid_effect_set` | effect set contains an unknown or inconsistent token |
| V317 | `invalid_memory_ordering` | memory ordering is not in the closed set |
| V318 | `invalid_trap_code` | trap code is not in T0 through T38, including the target-specific codes of the selected target |
| V319 | `invalid_target_layout_override` | target descriptor overrides layout illegally |

### 10.4 CFG, SSA, and dominance (V4xx)

| Code | Name | Condition |
| --- | --- | --- |
| V400 | `missing_entry_block` | function has no blocks |
| V401 | `multiple_entry_blocks` | function has more than one entry |
| V402 | `entry_has_predecessors` | an edge targets the entry block |
| V403 | `block_missing_terminator` | block has no terminator |
| V404 | `block_multiple_terminators` | block has more than one terminator |
| V405 | `duplicate_block_label` | block label is duplicated |
| V406 | `undefined_block_label` | branch target is not a block |
| V407 | `undefined_value` | operand refers to no definition |
| V408 | `duplicate_value_definition` | local value is defined twice |
| V409 | `use_before_definition` | use does not follow its definition |
| V410 | `dominance_violation` | use is not dominated by its definition |
| V411 | `unreachable_cross_block_use` | cross-block use in an entry-unreachable region lacks a block parameter |
| V412 | `edge_arity_mismatch` | edge argument count differs from successor parameters |
| V413 | `edge_type_mismatch` | edge argument type differs from successor parameter type |
| V414 | `block_parameter_type_mismatch` | entry block parameters differ from function parameters |
| V415 | `invalid_branch_condition` | branch condition is not `i1` |
| V416 | `invalid_switch_type` | switch value is not an integer |
| V417 | `duplicate_switch_case` | switch case value is duplicated |
| V418 | `missing_switch_default` | switch has no default |
| V419 | `return_signature_mismatch` | return values differ from function results |

### 10.5 Instructions and operands (V5xx)

| Code | Name | Condition |
| --- | --- | --- |
| V500 | `unknown_opcode` | opcode is not in the v1 instruction set |
| V501 | `wrong_operand_count` | instruction has the wrong operand count |
| V502 | `wrong_operand_type` | operand type does not match the instruction |
| V503 | `invalid_result_type` | result type is not valid for the instruction |
| V504 | `invalid_instruction_attribute` | attribute is unknown or invalid |
| V505 | `invalid_constant` | constant does not fit its type or is malformed |
| V506 | `invalid_conversion` | conversion pair is not allowed |
| V507 | `invalid_comparison_predicate` | predicate is invalid for the operand type |
| V508 | `invalid_arithmetic_width` | integer/float width is not in the closed set or an `int<N>`/`uint<N>` width is outside 1 through 65,535 |
| V509 | `invalid_shift_amount` | shift/rotate operand type is invalid |
| V510 | `invalid_select_type` | select type is not first-class non-linear |
| V511 | `invalid_call_target` | call target is not a function or import |
| V512 | `invalid_call_arity` | call argument count differs from signature |
| V513 | `invalid_call_signature` | call argument/result types differ from signature |
| V514 | `invalid_tailcall` | tailcall does not match the caller signature |
| V515 | `invalid_indirect_call` | function reference type does not match the call |
| V516 | `invalid_aggregate_field_or_index` | field, variant, or array index is invalid |
| V517 | `invalid_enum_variant` | enum variant does not exist |
| V518 | `invalid_global_initializer` | global initializer is not a constant expression of the type |
| V519 | `invalid_function_reference` | function reference is malformed or unsupported |

### 10.6 Memory, state, and effects (V6xx)

| Code | Name | Condition |
| --- | --- | --- |
| V600 | `missing_state_operand` | effectful instruction lacks a state operand |
| V601 | `unexpected_state_operand` | instruction has a state operand where none is allowed |
| V602 | `state_type_mismatch` | state operand/result type is not `state` |
| V603 | `state_linearity_violation` | state is not used exactly once on a path |
| V604 | `state_used_twice` | state is used twice on one path |
| V605 | `state_missing_on_path` | a path reaches a return or terminator without consuming state |
| V606 | `invalid_state_split_merge` | split/merge operands or results are malformed, including an overlapping non-identical grant at a merge and a certificate use outside the same-block split |
| V607 | `invalid_address_space_access` | access address space is not declared or not allowed |
| V608 | `invalid_access_alignment` | access alignment is invalid or too small |
| V609 | `invalid_access_type` | load/store type is not memory-storable |
| V610 | `uninitialized_access` | access may read uninitialized bytes |
| V611 | `out_of_bounds_access` | access may be outside the live allocation |
| V612 | `invalid_permission` | access may lack the required permission |
| V613 | `invalid_origin` | pointer may have no live origin |
| V614 | `double_free` | free may target an already-freed allocation |
| V615 | `invalid_free` | free target is not an allocation owner |
| V616 | `allocation_size_overflow` | allocation size or offset overflows |
| V617 | `invalid_pointer_conversion` | pointer conversion is not allowed by the target |
| V618 | `invalid_volatile_mmio` | volatile/MMIO attribute is invalid or not allowed by the memory profile, address space, or type |
| V619 | `invalid_atomic_ordering` | atomic ordering is invalid for the instruction |
| V620 | `invalid_atomic_type` | atomic type or width is not allowed |
| V621 | `invalid_atomic_operation` | atomic operation is not allowed for the type |
| V622 | `invalid_disjointness_certificate` | certificate is malformed or does not prove disjointness |
| V623 | `invalid_sync_protocol` | sync symbol or scope is invalid |
| V624 | `effect_signature_mismatch` | function effects do not cover an instruction/call |
| V625 | `effect_not_allowed_by_profile` | a non-volatile, non-MMIO effect token (such as `atomic`, `sync`, or `trace`) is not allowed by the memory or target profile |
| V626 | `invalid_external_trace` | trace event or external effect is malformed |
| V627 | `invalid_resource_attribute` | resource contract is malformed; a nonzero `max_suspensions` is valid and is checked by the resource checker |
| V628 | `invalid_effect_combination` | effect combination is inconsistent |
| V629 | `linear_type_in_memory_or_aggregate` | state/cert is placed in memory or an aggregate |
| V630 | `invalid_effect_row` | effect row, row variable, allowance, or declared operation is malformed |
| V631 | `effect_row_mismatch` | declared row does not cover an instruction, call, handler, or fail/throw contribution |
| V632 | `invalid_allowance` | instantiation violates a row-variable allowance |
| V633 | `invalid_handler` | handler type, install, remove, perform, resume, or abort is malformed |
| V634 | `invalid_continuation` | continuation type, one-shot use, or escape is invalid |
| V635 | `invalid_fail` | fail, try, alloc_try, or failure handler is malformed |
| V636 | `invalid_thread` | thread instruction, handle, entry signature, or ownership transfer is invalid |
| V637 | `invalid_channel` | channel type or channel operation is invalid |
| V638 | `invalid_future` | future or task instruction, handle, suspension, or linear capture is invalid |
| V639 | `invalid_exception` | exception declaration, throw, catch, landing pad, or unwind is invalid |
| V640 | `invalid_gc` | GC reference, root, barrier, or collection is invalid |
| V641 | `invalid_region` | region declaration, token, effect, or authority is invalid |
| V642 | `invalid_dynamic` | dynamic import, export, loader operation, or symbol is invalid |
| V643 | `invalid_feature_dispatch` | feature_test, requires attribute, feature variant, or dispatch table is invalid |
| V644 | `invalid_debug_record` | core debug record is malformed or would alter execution semantics |
| V645 | `invalid_simd_type` | vector/mask type, lane count, lane width, lane operation, shuffle or permute index, reduction order, unaligned attribute, or required target feature is invalid |
| V646 | `invalid_wide_integer` | `int<N>`/`uint<N>` width, layout, arithmetic, shift, conversion, or overflow form is invalid |
| V647 | `invalid_f128` | `f128` type, literal, operation, conversion, or target support is invalid |
| V648 | `invalid_fin_range` | `fin<N>`/range bound, layout, operation, or conversion is invalid |
| V649 | `invalid_collection_or_view` | slice, span, vec, tuple, or mutable-view layout, element type, length, ownership, or writeability is invalid |
| V650 | `invalid_niche_layout` | niche layout or attribute is invalid or inconsistent with the target |
| V651 | `invalid_fastmath` | fast-math attribute is invalid, attached to a non-float operation, or not allowed by the feature set |

### 10.7 Target and ABI (V7xx)

| Code | Name | Condition |
| --- | --- | --- |
| V700 | `unknown_target_triple` | target triple is not in the closed v1 set |
| V701 | `unsupported_endianness` | endianness is not supported by the target |
| V702 | `invalid_pointer_width` | pointer width is not 32 or 64 or does not match the target |
| V703 | `unknown_target_feature` | feature is not in the target's recognized set |
| V704 | `unsupported_calling_convention` | calling convention is not supported by the target |
| V705 | `abi_mismatch` | function, import, export, or entry ABI does not match the target; a binding record is incomplete, or its writeability, layout, or generated header disagrees with the binding contract |
| V706 | `unsupported_target_operation` | operation is not supported by the target |
| V707 | `invalid_address_space_mapping` | address space mapping is malformed or unsupported |
| V708 | `invalid_stack_alignment` | stack alignment is not valid for the target |
| V709 | `invalid_linkage_for_target` | linkage/visibility is not supported by the object format |
| V710 | `freestanding_violation` | module violates the freestanding target contract |
| V711 | `target_feature_mismatch` | module uses a feature not declared by the target |
| V712 | `invalid_target_descriptor_field` | target descriptor field is invalid |
| V713 | `unsupported_wasm_profile` | Wasm profile is not supported |
| V714 | `unsupported_object_format` | object format is not supported by the target |
| V715 | `invalid_relocation_model` | relocation model is not supported in v1 |
| V716 | `invalid_code_model` | code model is not supported in v1 |
| V717 | `invalid_symbol_decoration` | symbol decoration violates the target ABI |
| V718 | `invalid_target_abi` | target ABI or ABI version record is inconsistent with the target: an explicit convention the target cannot provide, or a different internal ABI version, wire version, or target descriptor digest |
| V719 | `target_layout_mismatch` | layout does not match the target descriptor |
| V720 | `unsupported_thread_model` | the target or environment cannot support the declared thread model |
| V721 | `invalid_dynamic_linkage` | a dynamic import, export, relocation, or loader declaration is invalid |
| V722 | `unsupported_dynamic_linking` | the target cannot support dynamic linking |
| V723 | `unsupported_gc` | the target cannot support GC references |
| V724 | `unsupported_exceptions` | the target cannot support exception unwinding |
| V725 | `unsupported_feature_dispatch` | the target cannot support runtime feature detection |
| V726 | `invalid_unwind_abi` | the unwinding ABI or exception table is inconsistent with the target |
| V727 | `invalid_thread_abi` | the thread entry or thread ABI is inconsistent with the target |
| V728 | `gc_boundary_violation` | a GC reference, root, barrier, stack map, or safepoint is invalid at a boundary |
| V729 | `unwind_boundary_violation` | an exception crosses a `nounwind` boundary or unwind metadata is invalid |
| V730 | `component_abi_violation` | a WIT world, Canonical ABI, borrow scope, handle, or component export is invalid |
| V731 | `debug_metadata_violation` | debug metadata changes the loadable image or is inconsistent |
| V732 | `feature_mix_violation` | a link mixes feature variants without a guard or dispatch edge |
| V733 | `dynamic_symbol_violation` | a dynamic symbol, import, export, interposition, or version is invalid |
| V734 | `board_vector_violation` | a vector table, startup, or interrupt handler is invalid |
| V735 | `abi_extension_mismatch` | an ABI extension record or flag is missing, malformed, or mismatched |
| V736 | `invalid_debug_model` | the debug model or section is inconsistent |
| V737 | `invalid_board_profile` | the board block is missing, malformed, or inconsistent |
| V738 | `invalid_component_identity` | the component block or WIT world is invalid |
| V739 | `invalid_symbol_versioning` | the symbol versioning model or version is invalid |

### 10.8 Limits and resources (V8xx)

| Code | Name | Condition |
| --- | --- | --- |
| V800 | `too_many_types` | type count exceeds the limit |
| V801 | `too_many_functions` | function count exceeds the limit |
| V802 | `too_many_globals` | global count exceeds the limit |
| V803 | `too_many_imports` | import count exceeds the limit |
| V804 | `too_many_exports` | export count exceeds the limit |
| V805 | `too_many_blocks` | block count in a function exceeds the limit |
| V806 | `too_many_instructions` | instruction count in a function or module exceeds the limit |
| V807 | `too_many_block_parameters` | block parameter count exceeds the limit |
| V808 | `too_many_function_parameters` | function parameter count exceeds the limit |
| V809 | `too_many_function_results` | function result count exceeds the limit |
| V810 | `too_many_fields` | struct field count exceeds the limit |
| V811 | `too_many_variants` | enum variant count exceeds the limit |
| V812 | `too_many_nesting_levels` | type or aggregate nesting depth exceeds the limit |
| V813 | `value_or_offset_overflow` | a value, offset, or count overflows its representation |
| V814 | `unsupported_extension` | a feature or extension is not implemented by the reader |
| V815 | `resource_limit_exceeded` | a static resource limit or declared budget is exceeded |
| V816 | `string_or_constant_too_long` | a string or constant data value exceeds the 16,777,216-byte limit |
| V817 | `instruction_limit_exceeded` | an instruction-specific limit is exceeded |
| V818 | `unsupported_instruction` | an instruction is not supported by the selected profile |
| V819 | `module_limit_exceeded` | a module-level limit is exceeded |
