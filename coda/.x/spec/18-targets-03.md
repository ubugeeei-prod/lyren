# Target descriptor · 3

[← 18-targets-02](18-targets-02.md) · [Contents](README.md) · [19-abi →](19-abi.md)

[Extension proposal](contracts.md#extension-proposal) · “Wire v1” here denotes the proposed format · Part 3 of 3

## 10. Identity, cache key, and artifact digest

The canonical target descriptor digest is the SHA-256 of the complete v1
target identity sequence. The sequence is the UTF-8 text below, with one LF
after every line. The sequence extends the earlier minimal v1 six-line
sequence; the complete sequence is normative for v1.

```text
<triple>\n
<default-c-abi>\n
<endian>\n
<decimal-pointer-width>\n
<feature-list>\n
<internal-abi-version>\n
<object-format>\n
<reloc-model>\n
<code-model>\n
<stack-alignment>\n
<max-alignment>\n
<freestanding>\n
<dynamic-linking>\n
<dynamic-loader>\n
<symbol-versioning>\n
<unwind-model>\n
<gc-model>\n
<debug-model>\n
<feature-dispatch>\n
<wasm-profile-or-none>\n
<component-world-or-none>\n
<component-world-version-or-none>\n
<component-world-digest-or-none>\n
<component-canonical-abi-or-none>\n
<board-flash-base-or-none>\n
<board-flash-size-or-none>\n
<board-ram-base-or-none>\n
<board-ram-size-or-none>\n
<board-stack-top-or-none>\n
<board-vector-table-or-none>\n
<board-startup-or-none>\n
<board-interrupts-or-none>\n
<board-output-or-none>\n
```

The feature list is the declared target feature set sorted in ascending ASCII
order and joined with commas. The internal ABI version is the decimal value 1
in Wire v1. Booleans are `true` or `false`. Numeric values are decimal. The
component and board lines are `none` when the corresponding block is absent.
The sequence contains no whitespace other than the LF separators and no
embedded commas in a feature name. The sequence ends with LF after the last
line. The target descriptor, its digest, the memory profile, the module
feature set, the module declaration identity, the wire version, the internal
ABI version, the ABI extension flags and `CABX` extension record digests, the
function identity and signature including effect rows and the resource
contract, the feature variant set, the dispatch table, the body identity, the
resolved call indices, the options, the debug options, the GC, unwind,
dynamic, component, and board metadata identities, the binding record
digests, and the ordered input observations are all part of the cache key. A
cache hit must produce byte-identical output
to a cold build. A different target descriptor produces a different module
identity and a different cache key. The digest binds source maps, debug
sections, unwind tables, GC metadata, dynamic symbol tables, and board
identity to the target; a map or metadata for another target is rejected.

The ABI version record of
[`19-abi.md`](19-abi.md) section 2.1
carries the internal ABI version, the wire version, the target descriptor
digest, and the ABI extension flags. The ABI extension records carry the
dynamic symbol table, unwind table, GC maps, debug sections, component
identity, board identity, and feature dispatch metadata. Each extension record
has its own digest and is part of the artifact identity. A component target
records the component identity tuple in checked interface kind 1 and artifact
kind 5. A board target records the board block and the raw flash header in
artifact kind 5. A debug option records the debug model and the debug section
digests in artifact kind 5 and kind 10.

## 11. Examples

### 11.1 Valid x86-64 Linux dynamic descriptor

```text
target {
  triple "x86_64-unknown-linux-gnu"
  endian little
  pointer_width 64
  features { "avx", "avx2", "cx16", "fma", "sse2" }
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
  reloc_model dynamic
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
```

This descriptor enables AVX, AVX2, FMA, and `cx16`. It permits dynamic
imports and exports, ELF symbol versioning, Itanium unwinding, tracing GC
metadata, DWARF debug sections, and per-function feature variants. It declares
thread-local address space 6 and device address space 7.

### 11.2 Valid AArch64 freestanding descriptor

```text
target {
  triple "aarch64-unknown-none"
  endian little
  pointer_width 64
  features { "fp16", "neon" }
  address_spaces {
    address_space 0 generic 64 little,
    address_space 1 stack 64 little,
    address_space 2 heap 64 little,
    address_space 3 global 64 little,
    address_space 4 function 64 little,
    address_space 5 constant 64 little,
    address_space 7 device 64 little
  }
  calling_conventions { coda, c, aapcs64 }
  stack_alignment 16
  max_alignment 16
  object_format elf64
  reloc_model static
  code_model small
  freestanding true
  dynamic_linking none
  dynamic_loader none
  symbol_versioning none
  unwind_model board
  gc_model manual
  debug_model dwarf
  feature_dispatch function
}
```

This descriptor has no address space 6 and no import permission. It enables
`f16` arithmetic through `fp16`. It uses board-provided unwinding tables and a
module-provided GC collector. A module with an import, an `alloc heap`, or a
`trace` instruction is rejected with V710 or V706.

### 11.3 Valid Wasm32 component descriptor

```text
target {
  triple "wasm32-component"
  endian little
  pointer_width 32
  features { "exception-handling", "multi-value", "simd128", "threads" }
  address_spaces {
    address_space 0 generic 32 little,
    address_space 1 stack 32 little,
    address_space 2 heap 32 little,
    address_space 3 global 32 little,
    address_space 4 function 32 little,
    address_space 5 constant 32 little,
    address_space 6 thread_local 32 little
  }
  calling_conventions { coda, c, wasm }
  stack_alignment 16
  max_alignment 16
  object_format wasm
  reloc_model dynamic
  code_model small
  freestanding false
  dynamic_linking both
  dynamic_loader component
  symbol_versioning component
  unwind_model wasm_eh
  gc_model tracing
  debug_model wasm_name
  feature_dispatch function
  wasm_profile component
  component {
    world "lyren:example/process@1.0.0"
    world_version "1.0.0"
    world_digest "sha256:0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef"
    canonical_abi "0.2.0"
  }
}
```

This descriptor verifies and is emitted by the v1 component backend. The
component identity tuple is recorded in the descriptor, checked interface
kind 1, artifact kind 5, and the cache key.

### 11.4 Valid board descriptor

```text
target {
  triple "thumbv7m-unknown-none-eabi"
  endian little
  pointer_width 32
  features { "thumb2", "vfp" }
  address_spaces {
    address_space 0 generic 32 little,
    address_space 1 stack 32 little,
    address_space 2 heap 32 little,
    address_space 3 global 32 little,
    address_space 4 function 32 little,
    address_space 5 constant 32 little,
    address_space 7 device 32 little
  }
  calling_conventions { coda, c, aapcs32 }
  stack_alignment 8
  max_alignment 8
  object_format elf32
  reloc_model static
  code_model small
  freestanding true
  dynamic_linking none
  dynamic_loader none
  symbol_versioning none
  unwind_model board
  gc_model manual
  debug_model dwarf
  feature_dispatch function
  board {
    flash_base 0x08000000
    flash_size 0x00100000
    ram_base 0x20000000
    ram_size 0x00020000
    stack_top 0x20020000
    vector_table 0x08000000
    startup coda_startup
    interrupts 16
    output raw_flash
  }
}
```

This descriptor emits a raw flash image with the vector table at flash base,
the startup at the reset vector, 16 external interrupt vectors, and the board
memory map.

### 11.5 Invalid descriptors

The following descriptors are each rejected as stated.

- `triple "x86_64-unknown-unknown"` on an otherwise valid x86-64 descriptor:
  V700.
- `triple "x86_64-apple-darwin"` with a valid Darwin descriptor: accepted as a
  v1 target, not rejected.
- `endian big` on `x86_64-unknown-linux-gnu`: V701.
- `pointer_width 32` on `x86_64-unknown-linux-gnu`: V702.
- `features { "avx", "fma", "cx16" }` on x86-64 with `sse2` absent: V712.
- `features { "sse2", "sse4" }` on x86-64: V703 for `sse4`.
- `calling_conventions { coda, c, win64 }` on `x86_64-unknown-linux-gnu`:
  V704.
- `calling_conventions { coda, c }` on `x86_64-unknown-linux-gnu`: V704 for
  the missing `sysv64` profile member.
- `stack_alignment 8` on `x86_64-unknown-linux-gnu`: V708.
- `stack_alignment 16` on `thumbv7m-unknown-none-eabi`: V708.
- `max_alignment 128` on `x86_64-unknown-linux-gnu`: V712.
- `object_format wasm` on `x86_64-unknown-linux-gnu`: V714.
- `object_format elf64` on `wasm32-wasi`: V714.
- `object_format none` on any v1 triple: V714.
- `reloc_model pic` on `thumbv7m-unknown-none-eabi`: V715.
- `reloc_model static` with `dynamic_linking both`: V722.
- `code_model large`: V716.
- `freestanding true` on `x86_64-unknown-linux-gnu`: V712.
- `freestanding false` on `x86_64-unknown-none`: V712.
- `dynamic_loader pe` on `x86_64-unknown-linux-gnu`: V722.
- `symbol_versioning elf` on `x86_64-pc-windows-msvc`: V739.
- `unwind_model seh` on `x86_64-unknown-linux-gnu`: V726.
- `gc_model tracing` on `thumbv7m-unknown-none-eabi`: V723.
- `debug_model codeview` on `x86_64-unknown-linux-gnu`: V736.
- `feature_dispatch module` on a module with two feature variants: V725.
- `wasm_profile core32` on `wasm32-wasi`: V713.
- `wasm_profile wasi_preview1` on `x86_64-unknown-linux-gnu`: V712.
- `wasm_profile none` on `x86_64-unknown-linux-gnu`: accepted; the canonical
  writer omits the field.
- A descriptor for `wasm32-unknown-unknown` with `wasm_profile` absent: V712.
- `wasm_profile none` on `wasm32-unknown-unknown`: V713.
- A component target without a component block: V738.
- A component block on a non-component target: V712.
- A component block whose `world_digest` is not the canonical world digest:
  V738.
- A board target without a board block: V737.
- A board block on a non-board target: V712.
- A board block whose `stack_top` is outside RAM: V737.
- A board block whose `vector_table` is outside flash: V737.
- A board module whose `startup` symbol is not a defined function with
  `cc aapcs32`, Coda signature `(state) -> (state)`, and effects
  `{ external, trap }`: V737 or V734.
- `address_space 6 thread_local 64 little` on a freestanding or board target:
  V707.
- `address_space 7 device 64 little` on `wasm32-unknown-unknown`: V707.
- `address_space 8 device 64 little` on any v1 target: V707.
- `address_space 0 stack 64 little`: V707.
- `address_space 0 generic 64 little` missing: V115 or V707.
- Two records for address space 2: V707.
- `address_space 1 stack 32 little` on a 64-bit target: V707.
- A `load` of `i32` in `ptr<4>`: V607.
- A `load` of `i32` in `ptr<7>` without `mmio` or `volatile`: V607 when the
  memory profile does not allow address space 7, otherwise V618.
- A `load` of `i32` in `ptr<7>` with a `single_thread` memory profile: V607.
- An AArch64 module that uses `f16` arithmetic without `fp16`: V711.
- A module that uses `atomic_rmw` on `i128` without `cx16` on x86-64: V711 or
  V706.
- A Core32 module that can trap and lacks `mutable-globals`: V711.
- A Wasm module that imports or exports a mutable global and lacks
  `mutable-globals`: V711.
- A Wasm module that uses `throw` and lacks `exception-handling`: V711.
- A Wasm module that uses a tail call and lacks `tail-call`: V706.
- A freestanding module with an `import`: V710.
- A freestanding module with `alloc` kind `heap`: V706.
- A freestanding module with `trace`: V706.
- A `wasm32-unknown-unknown` module with a function returning two scalar
  results and no `multi-value`: V705.
- A `wasm32-unknown-unknown` module with an atomic instruction and no
  `threads`: V711 or V706.
- A `wasm32-wasi` module importing `fd_read` with a wrong signature: V705.
- A `wasm32-wasi` module importing a name outside the accepted Preview 1
  list: V706.
- A module with an export `@main` that uses `cc coda`: V705.
- A module with `export @coda_entry` whose function has signature
  `(i64) -> (i32)` under `cc c`: V705.

## 12. Diagnostics

The target diagnostics are V115, V116, V306, V308, V319, and V700 through
V739. The concurrency specification defines V720 through V727:
V720 `unsupported_thread_model`, V721 `invalid_dynamic_linkage`,
V722 `unsupported_dynamic_linking`, V723 `unsupported_gc`,
V724 `unsupported_exceptions`, V725 `unsupported_feature_dispatch`,
V726 `invalid_unwind_abi`, and V727 `invalid_thread_abi`. This file does not
redefine those codes. It defines the target-specific codes V728 through V739.
The verifier reports the first applicable code at the field, token, or
instruction that establishes the condition.

| Code | Name | Condition | Report point |
| --- | --- | --- | --- |
| V115 | `invalid_target_descriptor` | The target descriptor is missing or malformed. | Descriptor field, or module close when absent. |
| V116 | `invalid_feature` | A module feature is unknown, duplicated, or missing when required. | Feature name or module close. |
| V306 | `invalid_address_space` | A pointer type or instruction names an address space the descriptor does not declare. | Address-space identifier. |
| V308 | `invalid_alignment` | An alignment literal is not a power of two or exceeds `max_alignment`. | Alignment literal. |
| V319 | `invalid_target_layout_override` | The descriptor overrides the layout of a standard type illegally. | Descriptor field. |
| V700 | `unknown_target_triple` | The triple is not in the closed v1 table. | Triple. |
| V701 | `unsupported_endianness` | The endianness is not the profile endianness or the target does not support it. | Endian field. |
| V702 | `invalid_pointer_width` | The pointer width is not 32 or 64, or does not match the target. | Pointer-width field. |
| V703 | `unknown_target_feature` | A target feature is not in the recognized set for the architecture, or is duplicated. | Feature name. |
| V704 | `unsupported_calling_convention` | A calling convention is not in the profile's set. | Calling-convention name. |
| V705 | `abi_mismatch` | A function, import, export, or entry signature does not match the target ABI, or an import or export uses `coda`. | Function or import signature. |
| V706 | `unsupported_target_operation` | An operation or lowering is not supported by the target or the v1 backend, including a required unimplemented feature, a missing allocator, a missing trace sink, a Wasm tail call without `tail-call`, an unsupported atomic width, or an unsupported component operation. | Instruction or lowering site. |
| V707 | `invalid_address_space_mapping` | An address-space mapping is malformed, duplicated, missing 0, has the wrong name, width, or endianness, uses 8 through 255, or performs an unsupported cast. | Mapping or cast. |
| V708 | `invalid_stack_alignment` | `stack_alignment` is not the profile value or is not a power of two. | Stack-alignment field. |
| V709 | `invalid_linkage_for_target` | A linkage or visibility is not supported by the object format. | Linkage or visibility token. |
| V710 | `freestanding_violation` | A freestanding module has an import, uses an ambient service, or otherwise violates the freestanding contract. | Import, allocation, or module close. |
| V711 | `target_feature_mismatch` | A module uses a type or instruction, or a lowering step, that requires a target feature the descriptor does not declare. | Instruction, type, or lowering site. |
| V712 | `invalid_target_descriptor_field` | A descriptor field is absent, duplicated, out of order, has an invalid value, lacks a baseline feature, or has an inconsistent optional block presence. | Field. |
| V713 | `unsupported_wasm_profile` | The Wasm profile is unknown or does not match the triple. | Profile field. |
| V714 | `unsupported_object_format` | The object format does not match the profile or is not a v1 object format. | Object-format field. |
| V715 | `invalid_relocation_model` | The relocation model is not allowed for the profile. | Relocation-model field. |
| V716 | `invalid_code_model` | `code_model` is not `small`. | Code-model field. |
| V717 | `invalid_symbol_decoration` | Symbol decoration violates the target ABI or produces a collision. | Symbol. |
| V718 | `invalid_target_abi` | The target ABI profile is inconsistent with the target, or an internal ABI version, wire version, target descriptor digest, or ABI extension flags differ from the consumer. | ABI profile, signature, or ABI version record. |
| V719 | `target_layout_mismatch` | A layout does not match the target descriptor, for example a type whose alignment or size exceeds the target address space. | Type or global. |
| V728 | `gc_boundary_violation` | A GC reference, root, barrier, stack map, or safepoint is invalid or crosses a boundary illegally. | GC operation or boundary. |
| V729 | `unwind_boundary_violation` | An exception crosses a `nounwind` boundary or an unwind table or landing pad is invalid. | Call, landing pad, or unwind table. |
| V730 | `component_abi_violation` | A WIT world, Canonical ABI operation, borrow scope, handle, or component export is invalid. | Component boundary. |
| V731 | `debug_metadata_violation` | A debug section changes the loadable image or is inconsistent with the debug model. | Debug section. |
| V732 | `feature_mix_violation` | A link mixes feature variants without a guard or dispatch edge. | Link input or call. |
| V733 | `dynamic_symbol_violation` | A dynamic symbol, import, export, interposition, or version is invalid. | Dynamic symbol. |
| V734 | `board_vector_violation` | A vector table, startup, or interrupt handler is invalid. | Vector table or handler. |
| V735 | `abi_extension_mismatch` | An ABI extension record is missing, malformed, or differs from the consumer. | ABI extension record. |
| V736 | `invalid_debug_model` | The debug model is not the profile value or a debug section is inconsistent with it. | Descriptor field or debug section. |
| V737 | `invalid_board_profile` | The board block is missing, malformed, or inconsistent with the board memory map. | Board field. |
| V738 | `invalid_component_identity` | The component block is missing, malformed, or inconsistent with the WIT world. | Component field. |
| V739 | `invalid_symbol_versioning` | The symbol versioning model is not the profile value or a dynamic symbol version is invalid. | Descriptor field or symbol. |

The verifier reports V700 for a triple outside the closed table. Every triple
inside the table is v1 supported; a module that requests any of them passes
descriptor verification and is lowered by its backend. A module that requests
`wasm32-component` is emitted by the v1 component backend. A module that
requests `x86_64-apple-darwin`, `aarch64-apple-darwin`,
`x86_64-pc-windows-msvc`, `aarch64-pc-windows-msvc`, or
`thumbv7m-unknown-none-eabi` is emitted by its v1 backend. A module that
declares `core32`, `wasi_preview1`, or `component` for a native triple is
rejected with V712. A module that omits `wasm_profile` for a Wasm triple is
rejected with V712. A module that supplies `none` for a Wasm triple, or a
profile that does not match the triple, is rejected with V713. A module that
uses an unsupported component operation, such as an async component proposal
or memory64, is rejected with V706 or V730.

## 13. Per-target differences

The following differences are observable in a v1 module and are checked by the
verifier and the backend.

| Property | x86-64 ELF64 hosted | AArch64 ELF64 hosted | x86-64 ELF64 freestanding | AArch64 ELF64 freestanding | Wasm32 Core | Wasm32 WASI | Wasm32 Component | Darwin x86-64 | Darwin AArch64 | Windows x86-64 | Windows AArch64 | Board Thumbv7m |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Pointer width | 64 | 64 | 64 | 64 | 32 | 32 | 32 | 64 | 64 | 64 | 64 | 32 |
| Object format | ELF64 | ELF64 | ELF64 | ELF64 | Wasm | Wasm | Wasm | Mach-O | Mach-O | COFF/PE | COFF/PE | ELF32/raw flash |
| Default C ABI | `sysv64` | `aapcs64` | `sysv64` | `aapcs64` | `wasm` | `wasm` | `wasm` | `sysv64` | `aapcs64` | `win64` | `win64` | `aapcs32` |
| Baseline feature | `sse2` | `neon` | `sse2` | `neon` | none | none | none | `sse2` | `neon` | `sse2` | `neon` | `thumb2` |
| Address space 6 | declared | declared | not declared | not declared | declared | declared | declared | declared | declared | declared | declared | not declared |
| Address space 7 | declared | declared | declared | declared | not declared | not declared | not declared | declared | declared | declared | declared | declared |
| Dynamic linking | `both` | `both` | `none` | `none` | `both` | `both` | `both` | `both` | `both` | `both` | `both` | `none` |
| Unwind model | `itanium` | `itanium` | `board` | `board` | `wasm_eh` | `wasm_eh` | `wasm_eh` | `itanium` | `itanium` | `seh` | `seh` | `board` |
| GC model | `tracing` | `tracing` | `manual` | `manual` | `tracing` | `tracing` | `tracing` | `tracing` | `tracing` | `tracing` | `tracing` | `manual` |
| Debug model | `dwarf` | `dwarf` | `dwarf` | `dwarf` | `wasm_name` | `wasm_name` | `wasm_name` | `dwarf` | `dwarf` | `codeview` | `codeview` | `dwarf` |
| Feature dispatch | `function` | `function` | `function` | `function` | `function` | `function` | `function` | `function` | `function` | `function` | `function` | `function` |
| Imports | allowed | allowed | rejected V710 | rejected V710 | explicit host imports | explicit Preview 1 imports | WIT world | allowed | allowed | allowed | allowed | rejected V710 |
| TLS | address space 6 | address space 6 | rejected V707 | rejected V707 | linear-memory TLS | linear-memory TLS | linear-memory TLS | address space 6 | address space 6 | address space 6 | address space 6 | rejected V707 |
| `f16` arithmetic | software | requires `fp16` | software | requires `fp16` | software | software | software | software | requires `fp16` | software | requires `fp16` | software |
| `fma` | hardware with `fma` and `avx`, else helper | baseline | hardware with `fma` and `avx`, else helper | baseline | software | software | software | hardware with `fma` and `avx`, else helper | baseline | hardware with `fma` and `avx`, else helper | baseline | software |
| `i128` atomics | requires `cx16` | baseline | requires `cx16` | baseline | rejected V706 | rejected V706 | rejected V706 | requires `cx16` | baseline | requires `cx16` | baseline | software or rejected V706 |
| Atomics | baseline | baseline | baseline | baseline | requires `threads` | requires `threads` | requires `threads` | baseline | baseline | baseline | baseline | baseline |
| Tail calls | native jump | native branch | native jump | native branch | requires `tail-call` | requires `tail-call` | requires `tail-call` | native jump | native branch | native jump | native branch | native branch |
| Entry | `coda_entry` ELF stub | `coda_entry` ELF stub | `coda_entry` ELF stub | `coda_entry` ELF stub | `coda_entry` export | `_start` wrapper | WIT world | `_main` wrapper | `_main` wrapper | PE entry stub | PE entry stub | startup/vector |
| Allocator | explicit import | explicit import | absent | absent | explicit import | no allocator in the Preview 1 import set | declared allocator or V706 | explicit import | explicit import | explicit import | explicit import | absent |
| MMIO | address space 7 | address space 7 | address space 7 | address space 7 | absent | absent | absent | address space 7 | address space 7 | address space 7 | address space 7 | address space 7 |

An allocator is not part of the target profile on any v1 target. A module that
uses `alloc` with kind `heap` or `arena` must import a conforming allocator
function with an external convention and the `alloc` effect. A module that
does not has its allocation rejected with V706. A `trace` instruction requires
an explicit trace sink import with the `trace` effect; a module without one is
rejected with V706. The backend never adds an implicit allocator, trace sink,
libc call, or runtime call. The GC collector and the unwinder are not ambient
services either: a module that uses exceptions or GC metadata provides or
imports its unwinder and collector under the binding rules of
[`19-abi.md`](19-abi.md).

## 14. Limits and invariants

The descriptor is bounded by the hard limits of MASTER-LEDGER section 12: at
most 256 address spaces (identifiers 0 through 255), at most 1,024 target
features, at most 96 bytes per identifier, and at most 16,777,216 bytes of
constant or string data in the module. The target feature list, address-space
list, and calling-convention list contain no duplicates. The feature count and
address-space count exceeding a limit are rejected with V815. A feature name
longer than the string limit is rejected with V816. The descriptor itself
contains no arbitrary user string other than the triple, feature names,
address-space names, the component world fields, and the board startup name;
the triple is one of the closed strings, feature names are from the closed
per-architecture sets, and address-space names are identifiers.

The following invariants hold for every accepted module and every emitted
artifact:

1. The descriptor is one of the closed v1 profiles, and every field equals
   the profile value or a value the profile allows. No profile is future, and
   no required feature is deferred to a later wire version.
2. Address space 0 is present, every address space used is declared, and every
   declared address space has the target pointer width and endianness.
3. Every target feature used by a type or instruction is declared; every
   baseline feature is declared; every module feature used is declared.
4. Every import and export uses an external convention; every entry uses the
   entry protocol; no `coda` symbol is public.
5. Every object format, linkage, visibility, relocation model, and code model
   is supported by the target and by the v1 backend. Dynamic linking uses the
   profile's loader, symbol versioning, and relocation model.
6. Every freestanding module obeys the freestanding contract; every Wasm
   module obeys its profile; every component module carries a pinned world and
   Canonical ABI revision; every board module carries a board block and emits
   the vector table, startup, and interrupt vectors.
7. The descriptor digest, module digest, memory profile, feature set, ABI
   extension flags, feature variants, debug options, and binding record
   digests are recorded in the module identity, every cache key, every source
   map, every debug section, every unwind table, every GC metadata record, and
   every target debug map.
8. The internal ABI version is 1, is included in the target identity sequence,
   and is recorded in every ET_REL object, ET_EXEC image, ET_DYN image, ELF32
   object, raw flash header, Wasm module, component, Mach-O object or
   executable, and PE/COFF object or executable as the ABI version record. An
   ELF64 ET_EXEC records the record in its `.coda.abi` section or its Coda ABI
   note; a dynamic image records it in the note and the dynamic section. A
   component target also records its WIT world digest, world version, and
   Canonical ABI revision in the checked interface, artifact kind 5, and cache
   key. A board target records its board block and raw flash header in artifact
   kind 5.
9. The ABI extension records are versioned, digested, and checked with V735;
   an extension record that is missing or differs from the consumer is
   rejected. The core 42-byte ABI version record is mandatory in every object
   and executable.
10. A feature variant, dispatch table, and feature check are valid for the
    descriptor's `feature_dispatch` value; a link that mixes feature variants
    without a guard is rejected with V732.
11. Exception and unwinding metadata, GC root maps and barriers, dynamic
    symbol tables, and debug sections do not change the source program's
    observable values, traps, effects, or execution order. Stripping debug
    sections leaves the loadable image unchanged.
