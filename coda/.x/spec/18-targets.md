# Target descriptor

[← 17-wire-04](17-wire-04.md) · [Contents](README.md) · [18-targets-02 →](18-targets-02.md)

[Extension proposal](contracts.md#extension-proposal) · “Wire v1” here denotes the proposed format · Part 1 of 3

This chapter continues in the following files.

- [18 · 6. Target features](18-targets-02.md)
- [18 · 10. Identity, cache key, and artifact digest](18-targets-03.md)

Status: normative for Wire v1.0. This file defines the single target
descriptor carried by every Wire v1 module, the closed v1 target profiles,
their address spaces, calling conventions, target features, object formats,
linkage and relocation models, exception and unwinding models, garbage
collector models, debug models, runtime feature dispatch, component and
board identities, and the V7xx diagnostics that protect them. It refines the
target fields of [`36-registry.md`](36-registry.md) section 9.1 and the
target table of section 11. It does not change Wire v0.

ADR-064 makes the complete Lyren 0.15 target set part of Wire v1. Every
profile in the closed table of section 3 is therefore a v1 supported
profile. No profile is a future profile, and no required feature is deferred
to a later wire version.

## 1. Position of the descriptor

A Wire v1 module contains exactly one target descriptor. The descriptor
follows the module feature declaration and precedes the memory profile in the
canonical declaration order of
[`17-wire.md`](17-wire.md). A missing descriptor is rejected
with V115. A descriptor field that is absent, duplicated, out of order, or
malformed is rejected with V712 or the field-specific V7xx code listed in
section 12. A module with a target triple outside the closed table is rejected
with V700.

The descriptor is part of the module value. Two modules that differ only in
the descriptor are different modules. The descriptor, its digest, and the
module feature set are part of every cache key and every artifact identity.
No pass, optimizer, or backend may change the descriptor. A backend that needs
a different descriptor emits a new module with a new identity.

The descriptor is declarative. It states what the target provides; it does not
grant an operation that the verifier does not allow. Every type, instruction,
attribute, address space, calling convention, linkage, feature, exception
operation, garbage collector operation, debug section, and dynamic symbol used
by the module must be consistent with the descriptor and with the memory
profile. An operation that the target does not support is rejected before
lowering; it is never silently replaced by a different operation.

## 2. Descriptor record and field validation

The canonical text form has the fixed field order below. The field names and
values are normative. The punctuation follows the block grammar of
`wire-format.md`. The `wasm_profile`, `component`, and `board` fields are
optional and are present only for the profiles that define them. A non-Wasm
target omits `wasm_profile` (binary presence flag 0) or supplies `none`; the
canonical writer omits the field for a non-Wasm target and never writes
`none`. A descriptor that supplies `core32`, `wasi_preview1`, or `component`
for a non-Wasm target is rejected with V712. A Wasm target that omits
`wasm_profile` is rejected with V712, and a Wasm target that supplies `none`
is rejected with V713. A `component` block on a non-component target is
rejected with V712; a component target that omits it is rejected with V738. A
`board` block on a non-board target is rejected with V712; a board target that
omits it is rejected with V737.

```text
target {
  triple "x86_64-unknown-linux-gnu"
  endian little
  pointer_width 64
  features { "avx2", "sse2" }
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

The example above uses the canonical spelling of `sse2`; the feature set is
written in ascending ASCII order by the canonical writer. The complete
descriptor for a target carries every field. The optional blocks of a
component or board target follow the fields shown above in the order given in
section 2.2 and section 2.3.

### 2.1 Required fields

| Field | Type | Required value in v1 | Diagnostic |
| --- | --- | --- | --- |
| `triple` | string | One triple of the closed table in section 3. | V700 for an unknown triple. |
| `endian` | `little` or `big` | Equal to the profile endianness. | V701. |
| `pointer_width` | `32` or `64` | Equal to the profile pointer width. | V702. |
| `features` | set of strings | A subset of the recognized target features for the architecture; contains every required baseline feature. | V703 for an unknown feature; V712 for a missing baseline; V711 when a construct requires an undeclared feature. |
| `address_spaces` | list of records | Exactly the address-space set of the profile, including address space 0. | V115 or V707. |
| `calling_conventions` | set of names | Exactly the calling-convention set of the profile. | V704 for a missing or unsupported convention; V315 for a name outside the closed set. |
| `stack_alignment` | u32 | 16 for the ELF64, Mach-O, PE/COFF, Wasm, and component profiles; 8 for the board profile. | V708. |
| `max_alignment` | u32 | 64 for the x86-64 ELF64, Mach-O, and PE/COFF profiles; 16 for the AArch64 ELF64, Mach-O, and PE/COFF profiles and for every Wasm and component profile; 8 for the board profile. | V712; an alignment literal above it is V308. |
| `object_format` | name | `elf64`, `elf32`, `wasm`, `macho64`, or `coff64`, equal to the profile. | V714. |
| `reloc_model` | name | One of the relocation models allowed for the profile in section 7. | V715. |
| `code_model` | name | `small`. | V716. |
| `freestanding` | bool | Equal to the profile value. | V712. |
| `dynamic_linking` | name | `none`, `imports`, `exports`, or `both`, allowed by the profile. | V722. |
| `dynamic_loader` | name | `none` when `dynamic_linking` is `none`; otherwise the profile's loader (`elf`, `macho`, `pe`, `wasm`, or `component`). | V722. |
| `symbol_versioning` | name | `none`, `elf`, `macho`, `pe`, `wasm`, or `component`, equal to the profile. | V739. |
| `unwind_model` | name | `itanium`, `seh`, `wasm_eh`, or `board`, equal to the profile. | V726. |
| `gc_model` | name | `manual`, `tracing`, or `generational`, equal to the profile. | V723. |
| `debug_model` | name | `dwarf`, `codeview`, or `wasm_name`, equal to the profile. | V736. |
| `feature_dispatch` | name | `none`, `module`, or `function`; every v1 target supports all three. | V725. |
| `wasm_profile` | optional name | `core32`, `wasi_preview1`, or `component` for a Wasm triple; absent or `none` for a non-Wasm triple. | V712 or V713. |

`symbol_versioning` is always the profile value of section 3.2, including when
`dynamic_linking` selects `none`. A hosted profile keeps `elf`, `macho`,
`pe`, `wasm`, or `component`; only a profile whose profile value is `none`
(the freestanding ELF64 profiles and the board profile) accepts `none`.

The reader validates the descriptor before it validates instructions that
depend on target features, calling conventions, address spaces, layout,
unwinding, garbage collection, debug sections, dynamic symbols, or feature
variants. A descriptor error stops verification; no later diagnostic is
reported for the same module. The canonical writer emits target features in
ascending ASCII order, address-space records in ascending identifier order,
and calling conventions in the closed order `coda`, `c`, `sysv64`, `aapcs64`,
`win64`, `aapcs32`, `wasm`. The reader accepts any order for the three sets
and lists, then checks uniqueness and the required members. For a non-Wasm
target, the reader accepts the absence of `wasm_profile` and the explicit
spelling `wasm_profile none` as the same descriptor value; both produce the
same target identity digest and the same cache key. For a Wasm target, the
canonical writer emits the profile name and never emits `none`.

The internal ABI version of the `coda` convention is 1 in Wire v1. It is a
fixed property of the closed v1 target profiles and is included in the target
identity sequence of section 10 and in every cache key. It is not a separate
descriptor field in v1; a future ABI version requires a new wire version or a
new convention or feature and a descriptor field addition with its binary and
text encodings. The internal ABI version 1 is the complete v1 contract and
covers scalar lanes, aggregate temporaries, hidden result buffers, stack
arguments, callee-saved state, stack alignment, tail-call eligibility,
exception and unwinding metadata, garbage collector roots and barriers,
dynamic symbol resolution, vector and wide-value classification, and feature
variants.

Every required field is present. There are no default values. A backend may
not fill an absent field from the host. The host architecture, host operating
system, host endianness, host pointer width, host feature set, host loader,
host unwinder, host garbage collector, host debugger, and host board memory
map are never inputs to verification.

### 2.2 Component block

A `wasm32-component` descriptor contains exactly one component block. The
block is required for the component profile and is rejected on every other
profile with V712. The block fields are required and are validated with V738.

```text
component {
  world "lyren:example/process@1.0.0"
  world_version "1.0.0"
  world_digest "sha256:0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef"
  canonical_abi "0.2.0"
}
```

| Field | Type | Meaning |
| --- | --- | --- |
| `world` | string | The WIT world identifier. |
| `world_version` | string | The pinned WIT world version. |
| `world_digest` | string | The lowercase hexadecimal SHA-256 digest of the canonical WIT world text. |
| `canonical_abi` | string | The pinned Canonical ABI revision. |

The component identity is the tuple of the target descriptor digest, the WIT
world content digest, the WIT world version, and the Canonical ABI revision.
The descriptor contains the tuple, so the descriptor digest binds it. The
tuple is also recorded in checked interface kind 1, artifact kind 5, and every
cache key for the component target. An unpinned world, a missing world, a
world whose digest does not match the canonical world text, or a world that
does not match the module's exports is rejected with V738 or V730. The
component backend is part of v1 emission; a component target is not rejected
with V706 merely because it is a component.

### 2.3 Board block

A `thumbv7m-unknown-none-eabi` descriptor contains exactly one board block.
The block is required for the board profile and is rejected on every other
profile with V712. The block fields are required and are validated with V737.

```text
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
```

| Field | Type | Meaning |
| --- | --- | --- |
| `flash_base` | u32 | First flash address. Must be aligned to 16 bytes. |
| `flash_size` | u32 | Flash size in bytes. Must be a nonzero multiple of 16. |
| `ram_base` | u32 | First RAM address. Must be aligned to 8 bytes. |
| `ram_size` | u32 | RAM size in bytes. Must be a nonzero multiple of 8. |
| `stack_top` | u32 | Initial stack pointer, 8-byte aligned, inside `[ram_base, ram_base + ram_size]`. |
| `vector_table` | u32 | Vector-table address, inside the flash range and 16-byte aligned. |
| `startup` | identifier | Reset handler symbol. Must name a defined function with `cc aapcs32`; its Coda signature is `(state) -> (state)` with effects `{ external, trap }`, and its physical ABI signature is `() -> ()` because the state token is erased by calling-convention lowering. |
| `interrupts` | u32 | Number of external interrupt vectors, at most 240. |
| `output` | name | `elf`, `raw_flash`, or `both`. |

The board block is part of the descriptor and of the target identity. A board
module with a missing block, a stack top outside RAM, a vector table outside
flash, an invalid interrupt count, or a startup symbol that does not match
the startup contract is rejected with V737 or V734. The board backend emits
the vector table, the startup sequence, the interrupt vectors, the memory
map, and either an ELF32 image, a raw flash image, or both, as selected by
`output`.

## 3. Closed v1 target profiles

The v1 target set is closed. A triple outside the table is rejected with V700.
Every triple in the table is v1 supported. There is no future status, no V714
future-triple rejection, and no profile whose object format, symbol
decoration, relocation, or entry rules are defined only outside v1.

### 3.1 Profile table

| Triple | Status | Object format | Endian | Pointer width | Default C ABI | Calling conventions | Address spaces | Stack alignment | Max alignment | Freestanding | Wasm profile | Required baseline feature |
| --- | --- | --- | --- | ---: | --- | --- | --- | ---: | ---: | --- | --- | --- |
| `x86_64-unknown-linux-gnu` | v1 supported | `elf64` | little | 64 | `sysv64` | `coda`, `c`, `sysv64` | 0, 1, 2, 3, 4, 5, 6, 7 | 16 | 64 | false | absent | `sse2` |
| `aarch64-unknown-linux-gnu` | v1 supported | `elf64` | little | 64 | `aapcs64` | `coda`, `c`, `aapcs64` | 0, 1, 2, 3, 4, 5, 6, 7 | 16 | 16 | false | absent | `neon` |
| `x86_64-unknown-none` | v1 supported | `elf64` | little | 64 | `sysv64` | `coda`, `c`, `sysv64` | 0, 1, 2, 3, 4, 5, 7 | 16 | 64 | true | absent | `sse2` |
| `aarch64-unknown-none` | v1 supported | `elf64` | little | 64 | `aapcs64` | `coda`, `c`, `aapcs64` | 0, 1, 2, 3, 4, 5, 7 | 16 | 16 | true | absent | `neon` |
| `wasm32-unknown-unknown` | v1 supported | `wasm` | little | 32 | `wasm` | `coda`, `c`, `wasm` | 0, 1, 2, 3, 4, 5, 6 | 16 | 16 | false | `core32` | none |
| `wasm32-wasi` | v1 supported | `wasm` | little | 32 | `wasm` | `coda`, `c`, `wasm` | 0, 1, 2, 3, 4, 5, 6 | 16 | 16 | false | `wasi_preview1` | none |
| `wasm32-component` | v1 supported | `wasm` | little | 32 | `wasm` | `coda`, `c`, `wasm` | 0, 1, 2, 3, 4, 5, 6 | 16 | 16 | false | `component` | none |
| `x86_64-apple-darwin` | v1 supported | `macho64` | little | 64 | `sysv64` | `coda`, `c`, `sysv64` | 0, 1, 2, 3, 4, 5, 6, 7 | 16 | 64 | false | absent | `sse2` |
| `aarch64-apple-darwin` | v1 supported | `macho64` | little | 64 | `aapcs64` | `coda`, `c`, `aapcs64` | 0, 1, 2, 3, 4, 5, 6, 7 | 16 | 16 | false | absent | `neon` |
| `x86_64-pc-windows-msvc` | v1 supported | `coff64` | little | 64 | `win64` | `coda`, `c`, `win64` | 0, 1, 2, 3, 4, 5, 6, 7 | 16 | 64 | false | absent | `sse2` |
| `aarch64-pc-windows-msvc` | v1 supported | `coff64` | little | 64 | `win64` | `coda`, `c`, `win64` | 0, 1, 2, 3, 4, 5, 6, 7 | 16 | 16 | false | absent | `neon` |
| `thumbv7m-unknown-none-eabi` | v1 supported | `elf32` | little | 32 | `aapcs32` | `coda`, `c`, `aapcs32` | 0, 1, 2, 3, 4, 5, 7 | 8 | 8 | true | absent | `thumb2` |

The endianness is little for every v1 target. Big-endian is not in the closed
set, so a descriptor with `endian big` is rejected with V701. The pointer width
is 32 on the Wasm, component, and board triples and 64 on every other native
triple. A mismatch is rejected with V702.

### 3.2 Target ABI profile table

| Triple | Relocation models | Dynamic linking | Loader | Symbol versioning | Unwind model | GC model | Debug model | Feature dispatch |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `x86_64-unknown-linux-gnu` | `static`, `pic`, `pie`, `dynamic` | `both` | `elf` | `elf` | `itanium` | `tracing` | `dwarf` | `function` |
| `aarch64-unknown-linux-gnu` | `static`, `pic`, `pie`, `dynamic` | `both` | `elf` | `elf` | `itanium` | `tracing` | `dwarf` | `function` |
| `x86_64-unknown-none` | `static`, `pic` | `none` | `none` | `none` | `board` | `manual` | `dwarf` | `function` |
| `aarch64-unknown-none` | `static`, `pic` | `none` | `none` | `none` | `board` | `manual` | `dwarf` | `function` |
| `wasm32-unknown-unknown` | `static`, `dynamic` | `both` | `wasm` | `wasm` | `wasm_eh` | `tracing` | `wasm_name` | `function` |
| `wasm32-wasi` | `static`, `dynamic` | `both` | `wasm` | `wasm` | `wasm_eh` | `tracing` | `wasm_name` | `function` |
| `wasm32-component` | `static`, `dynamic` | `both` | `component` | `component` | `wasm_eh` | `tracing` | `wasm_name` | `function` |
| `x86_64-apple-darwin` | `static`, `pic`, `pie`, `dynamic` | `both` | `macho` | `macho` | `itanium` | `tracing` | `dwarf` | `function` |
| `aarch64-apple-darwin` | `static`, `pic`, `pie`, `dynamic` | `both` | `macho` | `macho` | `itanium` | `tracing` | `dwarf` | `function` |
| `x86_64-pc-windows-msvc` | `static`, `pic`, `dynamic` | `both` | `pe` | `pe` | `seh` | `tracing` | `codeview` | `function` |
| `aarch64-pc-windows-msvc` | `static`, `pic`, `dynamic` | `both` | `pe` | `pe` | `seh` | `tracing` | `codeview` | `function` |
| `thumbv7m-unknown-none-eabi` | `static` | `none` | `none` | `none` | `board` | `manual` | `dwarf` | `function` |

The `feature_dispatch` column gives the maximum dispatch form the profile
supports. A descriptor may select `none`, `module`, or `function`. The
`dynamic_linking` column gives the maximum dynamic import and export form the
profile supports. A descriptor may select `none`, `imports`, `exports`, or
`both`. The `reloc_model` field selects one of the listed relocation models.
A descriptor that selects a value not listed for its triple is rejected with
V715, V722, V726, V723, V736, V725, or V739 as appropriate.

The default C ABI is `sysv64` on x86-64 Linux and Darwin, `aapcs64` on AArch64
Linux and Darwin, `win64` on Windows, `wasm` on Wasm and component, and
`aapcs32` on the board. The `c` convention resolves to that default. The
explicit spelling and the resolved `c` spelling are equivalent for ABI
checking; they remain distinct tokens in the module value, and the canonical
writer preserves the spelling that the module uses.

## 4. Address spaces

An address-space record is `address_space <id> <name> <pointer_width>
<endian>`. The descriptor must declare address space 0. Every address space
used by a pointer type, a memory instruction, an allocation, a global, a cast,
a thread-local access, a garbage collector root, or a dynamic symbol must be
declared. An undeclared identifier is rejected with V306. A malformed mapping,
a duplicate identifier, a missing identifier 0, a wrong name for a standard
identifier, a pointer width or endianness different from the descriptor, or a
use of identifiers 8 through 255 in a v1 module is rejected with V707.

The standard address spaces are:

| Identifier | Name | Meaning | Present on |
| ---: | --- | --- | --- |
| 0 | `generic` | default address space | every target |
| 1 | `stack` | stack-allocated storage | every target |
| 2 | `heap` | heap-allocated storage and GC objects | every target |
| 3 | `global` | module globals | every target |
| 4 | `function` | function code or table index | every target |
| 5 | `constant` | constant data | every target |
| 6 | `thread_local` | thread-local storage | hosted ELF64, Mach-O, PE/COFF, and Wasm profiles; not freestanding or board |
| 7 | `device` | device or MMIO space | ELF64, Mach-O, PE/COFF, and board profiles; not Wasm |

Identifiers 8 through 255 are reserved for target-defined spaces. No v1
target profile defines one; a v1 descriptor that declares one is rejected with
V707. A target profile added after v1 may define them, and that profile must
update this file before a module can use them.

The pointer width and endianness of every declared address space must equal
the descriptor pointer width and endianness. v1 does not define a mixed-width
address space. A descriptor that declares a 32-bit address space on a 64-bit
target, or a 64-bit address space on a 32-bit target, is rejected with V707.

The address-space rules for operations are:

- `alloc` with kind `stack` requires a `ptr<1>` result. `alloc` with kind
  `heap` or `arena` requires a `ptr<2>` result. An allocation in any other
  address space is rejected with V607.
- `free` operates on a pointer in the address space of its allocation.
- `load`, `store`, `copy`, `fill`, `atomic_load`, `atomic_store`,
  `atomic_rmw`, and `cmpxchg` may use address spaces 0, 1, 2, 3, 5, 6, and 7.
  An access in address space 4 is rejected with V607.
- Address space 6 is available only on a profile whose `thread_local` mapping
  is declared. On hosted ELF64, Mach-O, and PE/COFF, address space 6 maps to the
  target TLS segment and the target TLS relocation model. On Wasm, address
  space 6 maps to a thread-local base in linear memory 0; the base is held in
  the thread-local state and the `threads` target feature is required for
  concurrent access. A freestanding or board module that declares or uses
  address space 6 is rejected with V707. Declaring address space 6 in the
  target descriptor does not by itself require `coda.v1.tls`; a `ptr<6>`
  type, a thread-local access, a `thread_local` declaration, `tls_get`, or
  `tls_set` requires it. A module that uses such a construct without
  declaring `coda.v1.tls` is rejected with V116.
- Address space 7 requires the module memory profile to be `device` with
  `allow_mmio true`, and the access must carry the `mmio` or `volatile`
  attribute. An access in a profile that does not satisfy these
  requirements is rejected with V607. An access in address space 7 whose
  profile satisfies them but which lacks the `mmio` and `volatile`
  attribute is rejected with V618. The board profile maps address space 7 to
  the device memory map of the board; the board block supplies the flash and
  RAM map, and the device map is supplied by the memory profile and the
  binding record.
- A global resides in address space 3 unless the target profile declares
  another address space for it. v1 globals use address space 3.
- `addr_of @function` produces a `fn` value or a `ptr<4>` value. `load` and
  `store` do not operate on address space 4.
- `ptrtoint` and `inttoptr` require the pointer width of the address space to
  equal the integer width. On the 64-bit targets the integer is `i64`; on the
  32-bit targets it is `i32`. A mismatch is rejected with V506 or V617.
- `addrspacecast` between `generic` and `stack`, `heap`, `global`,
  `constant`, or `thread_local` is allowed when both are declared. A cast
  between `device` and any other address space is rejected with V707. A cast
  between `function` and any data address space is rejected with V707. A cast
  involving `function` and `fn` is expressed with `bitcast`, not with
  `addrspacecast`.
- A garbage collector reference resides in address space 2. A GC root may
  point to a stack slot in address space 1, a global in address space 3, a
  thread-local root in address space 6, or a heap object in address space 2.
  A GC reference in address space 0, 4, 5, or 7 is rejected with V728.

`addr_of @function` and `bitcast` between `fn` and `ptr<4>` are legal only
when the target descriptor declares address space 4. Every v1 target does.
The target descriptor declares the function address-space mapping: on native
targets `ptr<4>` is a code address; on Wasm targets `ptr<4>` is a table index
for the declared function signature; on the board target `ptr<4>` is a code
address in flash or RAM. A function reference with a signature that has no
table entry is rejected with V519 or V706.

## 5. Calling conventions

The closed convention set is `coda`, `c`, `sysv64`, `aapcs64`, `win64`,
`aapcs32`, and `wasm`. The descriptor lists the subset its target supports. A
function or function type may use only a listed convention. A name outside
the closed set is rejected with V315; a listed name that the target does not
support is rejected with V704.

`c` resolves to the platform C ABI named in the table in section 3. On
x86-64 Linux, x86-64 freestanding, and x86-64 Darwin, `c` is `sysv64`. On
AArch64 Linux, AArch64 freestanding, and AArch64 Darwin, `c` is `aapcs64`.
On the Windows triples `c` is `win64`. On every Wasm triple `c` is `wasm`.
On the board triple `c` is `aapcs32`.

`coda` is the internal convention of
[`19-abi.md`](19-abi.md). It is
supported on every target, but it is not a stable external ABI. An import or
an export must use an external convention: `c`, or the target's explicit
`sysv64`, `aapcs64`, `win64`, `aapcs32`, or `wasm` convention. An import or
export that uses `coda` is rejected with V705. A function with `cc coda` may
be called only from the same module, and it is not given a public symbol. The
entry symbol `coda_entry` uses an external convention; its protocol is
defined in section 9.

The explicit conventions are restricted to matching targets. `sysv64` is
supported only on x86-64 targets, `aapcs64` only on AArch64 targets, `win64`
only on Windows targets, `aapcs32` only on the board target, and `wasm` only
on Wasm and component targets. A module on `x86_64-unknown-linux-gnu` that
declares `win64` is rejected with V704. A module on a Wasm target that
declares any of `sysv64`, `aapcs64`, `win64`, or `aapcs32` is rejected with
V704.

The target's calling conventions are independent of its memory profile and
its feature set. A convention does not add an effect, a permission, or a
stack alignment guarantee beyond the rules in the ABI document. A function
with state effects has the state token lanes in its Coda signature; those
lanes are not part of the physical ABI and are erased by calling-convention
lowering. The physical ABI rules for every convention are defined in
`abi-and-calling-convention.md`.
