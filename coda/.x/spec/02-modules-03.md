# Modules, declarations, and symbols · 3

[← 02-modules-02](02-modules-02.md) · [Contents](README.md) · [03-types →](03-types.md)

[Extension proposal](contracts.md#extension-proposal) · “Wire v1” here denotes the proposed format · Part 3 of 3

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
[`18-targets.md`](18-targets.md) and are not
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
