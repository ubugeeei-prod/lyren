# Target descriptor

Status: normative for Wire v1.0. This file defines the single target
descriptor carried by every Wire v1 module, the closed v1 target profiles,
their address spaces, calling conventions, target features, object formats,
linkage and relocation models, exception and unwinding models, garbage
collector models, debug models, runtime feature dispatch, component and
board identities, and the V7xx diagnostics that protect them. It refines the
target fields of [MASTER-LEDGER.md](../MASTER-LEDGER.md) section 9.1 and the
target table of section 11. It does not change Wire v0.

ADR-064 makes the complete Lyren 0.15 target set part of Wire v1. Every
profile in the closed table of section 3 is therefore a v1 supported
profile. No profile is a future profile, and no required feature is deferred
to a later wire version.

## 1. Position of the descriptor

A Wire v1 module contains exactly one target descriptor. The descriptor
follows the module feature declaration and precedes the memory profile in the
canonical declaration order of
[wire-format.md](../02-ir-v1/wire-format.md). A missing descriptor is rejected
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
[abi-and-calling-convention.md](abi-and-calling-convention.md). It is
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

## 6. Target features

Target features are a closed per-architecture set. They are distinct from the
module feature flags of section 6.2. A target feature outside the recognized
set for the triple is rejected with V703. A module that uses a type or
instruction requiring a target feature that is not declared, or whose lowering
requires a target feature that is not declared, is rejected with V711. A
recognized feature that the v1 backend does not implement is accepted in the
descriptor only when no v1 type or instruction requires it; a use that
requires it is rejected with V706. A target feature is not a promise that the
backend selects a specific instruction; it permits the backend to select an
instruction with that requirement and forbids selection when the feature is
absent.

The descriptor feature set must contain every baseline feature in the table
of section 3. A missing baseline feature is rejected with V712. Baseline
features may be listed together with optional features. Listing a feature has
no effect on module feature flags. The feature set is sorted in ascending
ASCII order by the canonical writer; the reader accepts any order and rejects
duplicates with V703.

### 6.1 Recognized target features

x86-64 features:

| Feature | Baseline | v1 use |
| --- | --- | --- |
| `sse2` | required | Baseline scalar `f32`/`f64` arithmetic, comparisons, conversions, 64-bit integer operations, and 128-bit vector operations. |
| `sse3` | optional | May be selected for 128-bit vector loads and horizontal operations. |
| `ssse3` | optional | May be selected for 128-bit vector shuffles and byte operations. |
| `sse4.1` | optional | May be selected for 128-bit vector blends, rounding, and inserts. |
| `sse4.2` | optional | May be selected for 128-bit vector comparisons and string operations. |
| `avx` | optional | Enables 256-bit vector operations and the FMA3 encoding of `fma` together with `fma`. |
| `avx2` | optional | Enables 256-bit integer vector operations, gathers, and shuffles. |
| `avx512f` | optional | Enables 512-bit vector operations, mask registers, and vector reductions. |
| `avx512bw` | optional | Enables 512-bit byte and word vector operations and mask operations. |
| `avx512dq` | optional | Enables 512-bit doubleword and quadword vector operations and conversions. |
| `avx512vl` | optional | Enables 128-bit and 256-bit operations with AVX-512 mask registers. |
| `bmi1` | optional | May be selected for bit-manipulation sequences and `cttz`. |
| `bmi2` | optional | May be selected for bit-manipulation sequences. |
| `popcnt` | optional | May be selected for `ctpop`. |
| `lzcnt` | optional | May be selected for `ctlz`. |
| `fma` | optional | Enables the hardware FMA3 encoding together with `avx`. |
| `cx16` | optional | Required for 128-bit atomic operations. |

AArch64 features:

| Feature | Baseline | v1 use |
| --- | --- | --- |
| `neon` | required | Baseline scalar `f32`/`f64` arithmetic, comparisons, conversions, 64-bit integer operations, and 128-bit vector operations. |
| `sve` | optional | Enables scalable vector operations and predicates. |
| `sve2` | optional | Enables scalable vector integer and crypto-adjacent operations. |
| `crc` | optional | May be selected for CRC operations. |
| `crypto` | optional | May be selected for cryptographic operations. |
| `fp16` | optional | Required for `f16` arithmetic and comparisons; `f16` conversions use a helper when absent. |
| `dotprod` | optional | May be selected for dot-product vector operations. |
| `lse` | optional | May be selected for atomics; load-linked/store-conditional is used when absent. |
| `pauth` | optional | Enables pointer authentication of return addresses and frame pointers. |

Wasm32 features:

| Feature | Baseline | v1 use |
| --- | --- | --- |
| `simd128` | optional | Required for 128-bit vector operations and masks. |
| `bulk-memory` | optional | Enables `memory.copy` and `memory.fill` for `copy` and `fill`. |
| `sign-ext` | optional | Enables sign-extension operators for `sext`. |
| `mutable-globals` | optional | Required when a non-constant Coda global is imported or exported, and when the trap sink writes a mutable global. |
| `multi-value` | optional | Required for a `wasm`-convention function whose physical result list has more than one scalar result. |
| `reference-types` | optional | Enables funcref table operations beyond the v1 baseline table. |
| `threads` | optional | Required for every atomic instruction, shared linear memory, and thread-local access. |
| `tail-call` | optional | Enables `return_call` and `return_call_indirect` for eligible tail calls. |
| `exception-handling` | optional | Required for exception tags, throws, catches, and landing pads on Wasm. |

Board (Thumb-2 / ARMv7-M) features:

| Feature | Baseline | v1 use |
| --- | --- | --- |
| `thumb2` | required | Baseline Thumb-2 instruction set, integer operations, and control flow. |
| `vfp` | optional | Enables VFP floating-point registers and instructions for `f32` and `f64`. |
| `dsp` | optional | Enables DSP saturating and parallel arithmetic. |
| `hwdiv` | optional | Enables hardware integer divide. |

`memory64`, `relaxed-simd`, and the Wasm GC proposal are not recognized
target features in v1. A descriptor that lists one is rejected with V703.
`f16` is a Coda type, not a target feature: x86-64, Wasm32, and the board
lower it in software, AArch64 requires `fp16` for arithmetic and comparisons
on it, and `f16` conversions use a generated private helper when `fp16` is
absent. `fma` is a Coda instruction: x86-64 uses the hardware FMA3 encoding
when `fma` and `avx` are declared and a generated private helper otherwise,
AArch64 has a baseline fused multiply-add, Wasm32 uses an exact software
sequence, and the board uses a software sequence unless `vfp` provides the
required operations. `f128` and arbitrary-width integers use exact software
sequences on every v1 target; `fin` range checks use the representation of the
underlying width. Vector and mask types require the architecture's vector
feature or lower to a software sequence; a vector type whose required feature
is absent is rejected with V711 when the type's semantics require that
feature, or is lowered to a software sequence when the type permits it.

The backend must not emit an instruction that requires a feature absent from
the descriptor. The instruction selector's pattern table records the required
feature set of every pattern, and the register-allocation and emission records
carry the same feature set. A feature requirement survives inlining, cloning,
and specialization. A function-level feature variant is described in section
6.3. A runtime feature check may license an instruction only in a variant
whose declared feature set contains the required feature; a check does not
license an instruction in a variant that does not declare it.

### 6.2 Module feature flags

The module feature flags are the complete v1 set of MASTER-LEDGER section 15:
`coda.v1.core`, `coda.v1.memory`, `coda.v1.atomics`, `coda.v1.sync`,
`coda.v1.cert`, `coda.v1.fnptr`, `coda.v1.simd`, `coda.v1.wideint`,
`coda.v1.f128`, `coda.v1.fin`, `coda.v1.threads`, `coda.v1.tls`,
`coda.v1.channels`, `coda.v1.async`, `coda.v1.handlers`,
`coda.v1.effect_rows`, `coda.v1.gc`, `coda.v1.dynamic`, `coda.v1.niche`,
`coda.v1.fastmath`, `coda.v1.debug`, `coda.v1.board`, `coda.v1.component`,
`coda.v1.mutable_views`, `coda.v1.feature_dispatch`, `coda.v1.fail`,
`coda.v1.state_regions`, `coda.v1.arena`, `coda.v1.collections`, and
`coda.v1.exceptions`. A module feature outside this set is rejected with
V116. A duplicate module feature is rejected with V116. The canonical writer
emits them in ascending ASCII order; the reader accepts any order.

| Feature flag | Required when the module uses |
| --- | --- |
| `coda.v1.core` | always; every module requires this feature |
| `coda.v1.memory` | `ptr<AS>`, any pointer instruction, `state`, any state effect, any memory instruction, any global, `trace`, or `cert_disjoint` |
| `coda.v1.atomics` | `atomic_load`, `atomic_store`, `atomic_rmw`, `cmpxchg`, or `fence` |
| `coda.v1.sync` | any `sync` declaration, `state_split`, `state_split_sync`, or `state_merge` |
| `coda.v1.cert` | `cert`, `cert_disjoint`, or `state_split` |
| `coda.v1.fnptr` | `fn` type, function reference, `addr_of` of a function, `call_indirect`, or `tailcall_indirect` |
| `coda.v1.simd` | any vector or mask type, or any vector instruction |
| `coda.v1.wideint` | `int<N>` or `uint<N>` outside the closed 8/16/32/64/128 set, or any wide-integer instruction |
| `coda.v1.f128` | `f128` type or any `f128` operation |
| `coda.v1.fin` | `fin<N>` type or any `fin` operation |
| `coda.v1.threads` | thread creation, join, await, race, detach, thread<R,T>, or blocking |
| `coda.v1.tls` | a `ptr<6>` type, a thread-local access, a `thread_local` declaration, `tls_get`, or `tls_set` |
| `coda.v1.channels` | any channel<T> type or channel<T> instruction |
| `coda.v1.async` | async/coroutine intrinsics, suspend, resume, poll, wake, or cancel |
| `coda.v1.handlers` | handler or cont<A,B> type or instruction |
| `coda.v1.effect_rows` | general effect rows or effect polymorphism |
| `coda.v1.gc` | GC reference type, root, write barrier, safepoint, or collection |
| `coda.v1.dynamic` | dynamic import, dynamic export, loader, or dynamic relocation |
| `coda.v1.niche` | niche layout or niche attribute |
| `coda.v1.fastmath` | fast-math attribute |
| `coda.v1.debug` | core debug information |
| `coda.v1.board` | board, Thumb, or AAPCS32 target profile |
| `coda.v1.component` | Wasm Component, WIT world, or Canonical ABI |
| `coda.v1.mutable_views` | mutable borrowed slice or span |
| `coda.v1.feature_dispatch` | runtime target feature dispatch or per-function feature variant |
| `coda.v1.fail` | fail, try, or catch instruction |
| `coda.v1.state_regions` | per-region state token or region effect row |
| `coda.v1.arena` | arena create/reset or stack save/restore |
| `coda.v1.collections` | first-class slice, vec, or tuple form |
| `coda.v1.exceptions` | exception type, throw, catch, landing pad, or unwinding |

A module that uses a construct in this table without the corresponding flag
is rejected with V116. `state_split` requires `coda.v1.sync`,
`coda.v1.cert`, and `coda.v1.memory`; `state_split_sync` and `state_merge`
require `coda.v1.sync` and `coda.v1.memory`; `cert_disjoint` requires
`coda.v1.cert` and `coda.v1.memory`. A module may declare a flag it does not
use; the flag remains part of the module identity. A module feature flag is
not a target feature: `coda.v1.atomics` does not enable an atomic instruction
that the target cannot implement, `coda.v1.fnptr` does not enable an indirect
call on a target without the required table or address-space mapping, and
`coda.v1.gc` does not enable a GC operation on a target whose `gc_model` is
`manual` unless the module provides the collector and barrier functions.

### 6.3 Runtime target feature dispatch

`coda.v1.feature_dispatch` makes runtime target feature dispatch part of v1.
The descriptor field `feature_dispatch` selects `none`, `module`, or
`function`.

- `none`: every function uses the descriptor feature set. A function may not
  declare a feature variant. A runtime feature check is not emitted.
- `module`: a module has one feature variant. The descriptor feature set is
  the variant's feature set. A dispatcher module or host selects the module
  variant; a single module does not mix variants.
- `function`: a module may declare per-function feature variants. Each
  function variant has a feature set that is a subset of the descriptor
  feature set, a body, and a dispatch priority. The descriptor feature set is
  the union of all variants and contains the baseline features. A function may
  have one or more variants; a function with one variant is a normal function.
  A variant's feature set is part of the function identity and of the cache
  key.

A function-level dispatch table is an ordered list of variant entries. Each
entry contains the variant's feature predicate, the variant body, and the
priority. The runtime selects the first entry whose predicate is satisfied by
the target's runtime feature mask. The target supplies the runtime feature
mask through the target runtime block or an imported immutable global; the
mask is a bit vector over the recognized target feature set. On x86-64 the
backend may compute the mask from `CPUID` and `XGETBV`; on AArch64 from the
`ID_AA64*` system registers; on Wasm and component from an immutable imported
global or a host-provided feature descriptor; on the board from the board
block or a compile-time constant. The feature mask is target state; it is not
part of the source program's observable values.

A feature check is an explicit operation that tests the runtime feature mask.
It is legal only in a function that has more than one feature variant, and
its result may guard only a call to a variant whose feature set is a subset of
the checked features. A feature check that tests an undeclared feature is
rejected with V711. A variant that requires a feature absent from the
descriptor is rejected with V711. A dispatch table with no matching variant
traps with T33. The dispatch table and feature checks are preserved by
inlining, cloning, and specialization; a specialized copy carries the union
of the caller's and callee's feature requirements and its own dispatch entry.

The linker may mix modules with different feature sets only when every
cross-module call to a function whose feature set is not a subset of the
caller's feature set is guarded by a feature check or dispatched through a
dispatch table, and the linker records the feature union and every dispatch
edge. An unguarded cross-feature call is rejected with V732. A linker must
not silently merge two modules with different feature sets into one function
body. A module with `feature_dispatch none` may not be merged with a module
whose feature set differs. The target descriptor, feature variants, dispatch
tables, feature mask ABI, and feature checks are part of the module identity
and of every cache key.

## 7. Object format, linkage, relocation, and code model

The object format is fixed by the target profile: `elf64` for the x86-64 and
AArch64 ELF profiles, `elf32` for the board profile, `wasm` for the Wasm and
component profiles, `macho64` for the Darwin profiles, and `coff64` for the
Windows profiles. A descriptor whose object format differs from its profile
is rejected with V714.

Only globals carry linkage and visibility. A function has neither field: it
is module-internal unless it is exported, and an exported function is external
with default visibility. An import is external. A dynamic import or export is
an external declaration with dynamic symbol metadata; a dynamic symbol is
still a function or global declaration.

### 7.1 Relocation models

| Model | Meaning | Allowed profiles |
| --- | --- | --- |
| `static` | Every relocation is resolved at emission or static link time. No dynamic loader, dynamic symbol table, PLT, or GOT is required. | every v1 profile |
| `pic` | Position-independent code. References to interposable symbols use GOT and PLT; the image can be loaded at an arbitrary base or linked into a shared object or DLL. | ELF64 hosted, Mach-O, PE/COFF |
| `pie` | Position-independent executable. The loader relocates the image base and resolves dynamic imports; the image is an executable with a dynamic loader. | ELF64 hosted, Mach-O |
| `dynamic` | Dynamic executable or module at a fixed or load-chosen base. The loader resolves dynamic imports and exports; PLT, GOT, and dynamic sections are present. | ELF64 hosted, Mach-O, PE/COFF, Wasm, component |

A descriptor with a relocation model outside the profile's allowed set is
rejected with V715. The static model is the default for freestanding and board
profiles. The dynamic model requires `coda.v1.dynamic` and a non-`none`
`dynamic_linking` value. A `static` descriptor with `dynamic_linking` other
than `none` is rejected with V722. A `pie` or `dynamic` descriptor with
`dynamic_linking none` is rejected with V722. A `pic` descriptor may have
`dynamic_linking none` when the profile has no loader; otherwise it uses the
profile's dynamic symbol rules.

The small code model requires all code and static data to be reachable within
the target's small-model address range. A reference that cannot be represented
is rejected with V813. The code model is `small` for every v1 profile. A
descriptor with `code_model large` is rejected with V716.

### 7.2 Linkage, visibility, and symbol versioning

The linkage values are `private`, `internal`, `external`, `weak`, and
`linkonce`. The visibility values are `default`, `hidden`, and `protected`.
A linkage or visibility outside the set is rejected with V209 or V210.

ELF64 and ELF32 support every linkage and visibility. Mach-O supports every
linkage and visibility; `weak` and `linkonce` map to a weak definition, and
`hidden` sets `N_PEXT`. PE/COFF supports `private`, `internal`, `external`,
`weak`, and `linkonce` for objects; visibility `default` is supported, and
`hidden` or `protected` is rejected with V709 unless the binding lowers it to
a private or internal symbol. Wasm supports `private`, `internal`, and
`external`; `weak` and `linkonce` are rejected with V709; the only supported
visibility is `default`, and `hidden` or `protected` is rejected with V709. An
`external` linkage global must be exported on Wasm; a non-exported `external`
global is rejected with V709. A Wasm module has no symbol table beyond its
imports and exports; the export declaration is the public boundary.

In a dynamic model, a symbol with `default` visibility is interposable unless
the module marks it `hidden` or `protected`, the object format's two-level
namespace or protected-symbol rule prevents interposition, or the module is
linked with `-Bsymbolic`-equivalent semantics recorded in the link record. A
`hidden` or `internal` symbol is not interposable and is not exported. A
`protected` symbol is exported but is not interposable within the defining
object. A `weak` or `linkonce` symbol may be overridden by a strong definition
and participates in interposition. A dynamic import is resolved by the loader
according to the target's lookup order; an unresolved dynamic import is a
load-time error or a trap with T32.

Symbol versioning is fixed by `symbol_versioning`:

- `elf`: ELF64 uses `.gnu.version`, `.gnu.version_d`, and `.gnu.version_r` as
  required by the dynamic symbol table. A versioned import names the required
  version; a versioned export names the defined version. A missing or
  incompatible version is a load-time error.
- `macho`: Mach-O uses the two-level namespace and the library's versioned
  install name; there is no ELF-style per-symbol version table. A dynamic
  import names the library and symbol; a library version mismatch is a
  load-time error.
- `pe`: PE/COFF uses the import library name and the exported symbol name.
  The library version is recorded in the import descriptor and the binding
  record. A symbol version mismatch is a load-time error.
- `wasm`: Wasm uses the import module and field name and the export name. A
  dynamic symbol version is recorded in the `coda.dynamic` custom section; a
  host loader resolves the version. A missing version is a load-time error.
- `component`: the component world version and the Canonical ABI revision are
  the version identity; a world or ABI mismatch is rejected with V738 or V730.
- `none`: no dynamic symbol versioning is available; a dynamic symbol request
  is rejected with V722.

A linkage or visibility that the object format does not support is rejected
with V709. A symbol decoration that collides or violates the target ABI is
rejected with V717. A dynamic symbol that violates the profile's dynamic
rules is rejected with V733.

### 7.3 Per-format rules

**ELF64.** The ELF64 writer emits a relocatable ELF64 object, a static
executable, a position-independent executable, or a shared object as selected
by the relocation model. The dynamic model emits `.dynsym`, `.dynstr`,
`.hash` or `.gnu.hash`, `.dynamic`, `.rela.dyn`, `.rela.plt`, `.plt`, `.got`,
and `.got.plt` as required; the static model emits none of those. The ELF64
ET_EXEC image may have a section header table when it carries debug or ABI
extension sections; the loadable segments are unchanged by the presence of
non-alloc sections. The ELF64 dynamic loader is named by `PT_INTERP`; the
loader path is fixed by the profile (`/lib64/ld-linux-x86-64.so.2` on x86-64
Linux and `/lib/ld-linux-aarch64.so.1` on AArch64 Linux). A dynamic image has
`PT_DYNAMIC`, `DT_NEEDED` entries for its dynamic dependencies, and a
`DT_CODA_ABI`-equivalent note or section carrying the ABI version record. The
ELF64 backend is defined in [backend-elf64.md](backend-elf64.md).

**ELF32 board.** The ELF32 writer emits a relocatable ELF32 object or an ELF32
executable for the `thumbv7m-unknown-none-eabi` profile. The board profile has
no dynamic model. The raw flash output is a flat image with the vector table
at offset zero, the board flash header, the code and read-only data, and the
initialized data image; it carries the ABI version record in the flash header.
The board backend is defined in [backend-future.md](backend-future.md).

**Mach-O.** The Mach-O writer emits an `MH_OBJECT`, an `MH_EXECUTE`, or an
`MH_DYLIB` as selected by the relocation model. The dynamic model emits
`__TEXT,__stubs`, `__DATA,__got`, `__DATA,__la_symbol_ptr`, and
`__DATA,__nl_symbol_ptr` as required; the static model emits none. The
Mach-O executable has `LC_DYLD_INFO_ONLY`, `LC_LOAD_DYLINKER`, and
`LC_LOAD_DYLIB` for libSystem when it is dynamic. The Mach-O backend is
defined in [backend-future.md](backend-future.md).

**PE/COFF.** The COFF writer emits a COFF object, a PE image, or a PE DLL as
selected by the relocation model. The dynamic model emits the import
directory, the IAT, and the export directory as required; the static model
emits none. The PE image has `IMAGE_DLLCHARACTERISTICS_DYNAMIC_BASE` set only
when the relocation model is `dynamic` and a base relocation table is emitted.
The PE/COFF backend is defined in [backend-future.md](backend-future.md).

**Wasm.** The Wasm writer emits a core module or a component as selected by
`wasm_profile`. A core module has no relocations; every function index, table
index, global index, type index, memory index, and data-segment offset is
resolved before emission. Dynamic linking is module linking: imports and
exports are resolved by the host or component linker, and a `coda.dynamic`
custom section records symbol names, kinds, signatures, versions, and required
features when `coda.v1.dynamic` is declared. The component profile emits a
component with a core module, canonical lift and lower operations, WIT
imports and exports, and the component identity. The Wasm backend is defined
in [backend-wasm.md](backend-wasm.md).

A `global` with `constant` is read-only after initialization. In Wasm, a
mutable global that is imported or exported requires the `mutable-globals`
feature; a module that lacks it is rejected with V706 or V711. An ELF64,
ELF32, Mach-O, or PE/COFF global that is `constant` is placed in a read-only
section; a write through a pointer to a read-only global is rejected by the
verifier with V612 when the origin is known, and traps with T6 at run time
otherwise.

## 8. Freestanding, Wasm, component, and board profiles

### 8.1 Freestanding targets

`freestanding true` means the module has no libc, no CRT, no language runtime,
no host operating system service, and no dynamic loader. The v1 freestanding
profiles are `x86_64-unknown-none`, `aarch64-unknown-none`, and
`thumbv7m-unknown-none-eabi`. The verifier enforces the following syntactic
contract:

1. A freestanding module has no `import` declarations. The v1 freestanding
   target profiles declare an empty import set. An import is rejected with
   V710.
2. A freestanding module may not use address space 6. It is not declared by the
   freestanding profile and is rejected with V707.
3. A freestanding module may not use `alloc` with kind `heap` or `arena`,
   because the profile provides no allocator. The allocation is rejected with
   V706. `alloc` with kind `stack` is allowed.
4. A freestanding module may not use `trace` unless the target profile
   declares a trace sink. The v1 freestanding profiles declare none; the
   instruction is rejected with V706.
5. A freestanding module may not rely on an ambient stack limit, an ambient
   allocator, or an ambient entry stub. The entry symbol and its protocol are
   defined in section 9. A stack overflow is the target's trap T19; the
   verifier records the resource contract but does not prove the absence of
   overflow.
6. A freestanding module may export functions and globals with `c` or the
   target's explicit convention. It may not export a `coda` function except
   through the entry symbol rule of section 9.
7. A freestanding module may use `coda.v1.exceptions` with the `board`
   unwinding model. The board or the image supplies the unwinding tables and
   the unwinder entry points; the module does not assume a libc unwinder. A
   freestanding module that declares `coda.v1.exceptions` but provides no
   unwinding table or no personality entry is rejected with V729.
8. A freestanding module may use `coda.v1.gc` with the `manual` GC model. The
   module provides the collector and barrier functions; no ambient collector
   is assumed. A GC operation that requires an ambient collector is rejected
   with V728.
9. A freestanding module may use `coda.v1.debug`; the debug sections are
   non-alloc and are not loaded. A freestanding image that carries debug
   sections must keep the loadable image unchanged when the debug sections are
   stripped.
10. A freestanding module may use `coda.v1.feature_dispatch`; the runtime
    feature mask is supplied by the board block, an immutable global, or a
    compile-time constant. A feature check that has no source for the mask is
    rejected with V725.

An explicit C boundary does not authorize linking libc into a freestanding
distribution. A module that declares `freestanding true` and uses an import is
rejected with V710 even if the import's effect set is `external`. The
freestanding flag is part of the descriptor and of the module identity.

### 8.2 Wasm profiles

The `wasm_profile` field selects one of three profiles on a Wasm triple, and
is absent or `none` on a non-Wasm triple. The triple and the profile must
agree: `wasm32-unknown-unknown` uses `core32`, `wasm32-wasi` uses
`wasi_preview1`, and `wasm32-component` uses `component`. A different profile
on a Wasm triple, or `none` on a Wasm triple, is rejected with V713. A Wasm
profile name on a non-Wasm triple is rejected with V712.

`core32` uses linear memory 0, 32-bit memory offsets, `i32` for integers up
to 32 bits, `i64` for 64-bit integers, `f32` and `f64` for floating point,
and function references through tables. It has no WASI imports. Every import
is a host function declared by the module with `cc wasm` and an explicit
effect set. No host service is inferred from the target. The module exports
`coda_entry` as defined in section 9. The backend may also export `memory`
when the module uses linear memory. Dynamic linking is module linking through
imports and exports; the `coda.dynamic` custom section records the dynamic
symbols when `coda.v1.dynamic` is declared. Exception handling uses the
`exception-handling` target feature and Wasm tags; the module records its
landing pads and exception tables in the `coda.eh` custom section. GC uses
linear memory 0, a shadow stack, and the `coda.gc` custom section; the
`gc_model` is `tracing`. Debug uses the `name` custom section and the
`coda.debug` custom section; `debug_model` is `wasm_name`. TLS uses address
space 6 mapped to a thread-local base in linear memory 0 and requires
`threads`.

`wasi_preview1` uses explicit `wasi_snapshot_preview1` imports and no
component types. The module's import symbol is the Preview 1 function name;
the backend writes the import under `wasi_snapshot_preview1.<name>`. The
accepted Preview 1 import names are `args_get`, `args_sizes_get`,
`environ_get`, `environ_sizes_get`, `clock_res_get`, `clock_time_get`,
`fd_advise`, `fd_allocate`, `fd_close`, `fd_datasync`, `fd_fdstat_get`,
`fd_fdstat_set_flags`, `fd_fdstat_set_rights`, `fd_filestat_get`,
`fd_filestat_set_size`, `fd_filestat_set_times`, `fd_pread`, `fd_prestat_get`,
`fd_prestat_dir_name`, `fd_pwrite`, `fd_read`, `fd_readdir`, `fd_renumber`,
`fd_seek`, `fd_sync`, `fd_tell`, `fd_write`, `path_create_directory`,
`path_filestat_get`, `path_filestat_set_times`, `path_link`, `path_open`,
`path_readlink`, `path_remove_directory`, `path_rename`, `path_symlink`,
`path_unlink_file`, `poll_oneoff`, `proc_exit`, `proc_raise`, `sched_yield`,
`random_get`, `sock_accept`, `sock_recv`, `sock_send`, and `sock_shutdown`.
A module that imports another name is rejected with V706. The module's import
signature must match the pinned Preview 1 signature for that name; a mismatch
is rejected with V705. The backend emits a `_start` wrapper that calls
`coda_entry` and exports `memory`; `_start` is generated, not a Coda symbol.
The backend may also generate the private trap sink and checked-memory
sequences described in `backend-wasm.md`. The accepted Preview 1 import set
contains no allocator, so a `wasi_preview1` module uses only `alloc` with kind
`stack`; `alloc` with kind `heap` or `arena` is rejected with V706.

`component` uses a pinned WIT world, Wasm32, UTF-8, and the Canonical ABI. The
world and the ABI revision are descriptor fields in the component block of
section 2.2. The module's exported functions map to WIT functions by name; the
Canonical ABI performs lifting and lowering at the boundary. A component
module does not use the raw `coda_entry` protocol. The v1 backend emits
component modules. The component backend generates `coda_realloc` and
`coda_post_return` as private core functions, uses the declared allocator
import for allocation, validates strings, lists, records, variants, tuples,
flags, and handles, enforces the borrow scope, and consumes `own` handles
exactly once. Async component proposals and memory64 are outside v1. The
component identity is the tuple of the target descriptor digest, the WIT
world content digest, the WIT world version, and the Canonical ABI revision.
The tuple is recorded in the descriptor, checked interface kind 1, artifact
kind 5, and every cache key for the component target.

### 8.3 Board profile

The board profile is `thumbv7m-unknown-none-eabi` with `coda.v1.board`. The
descriptor carries the board block of section 2.3. The backend emits the
vector table, the startup sequence, the interrupt vectors, the memory map, and
either an ELF32 image, a raw flash image, or both.

The vector table is at `board.vector_table` and contains `interrupts + 16`
four-byte entries. Entry 0 is the initial stack pointer `board.stack_top`;
entry 1 is the reset vector, the address of `board.startup`; entries 2 through
15 are the ARMv7-M system exception vectors (NMI, HardFault, MemManage,
BusFault, UsageFault, and the reserved vectors); entries 16 through
`interrupts + 15` are the external interrupt vectors. The reset handler is
the Coda function named by `board.startup`. Its Coda signature is
`(state) -> (state)` with effects `{ external, trap }`; its physical ABI
signature is `() -> ()` because calling-convention lowering erases the state
token. The backend emits a generated reset prologue at the function entry
that sets `SP` to `board.stack_top`, copies the initialized data image from
flash to RAM at `board.ram_base`, and zeroes the BSS region, then executes
the Coda handler body. The generated epilogue calls `coda_entry`, stores the
returned status in the board status word, and enters the board halt sequence.
The prologue and epilogue are not Coda symbols; `board.startup` is.
An interrupt handler is an exported function named `coda_irq_<n>` with
`cc aapcs32`, signature `() -> ()`, and effects `{ external, trap }`. The
vector table entry `n + 16` points to `coda_irq_<n>`. A missing handler uses
the default handler, which traps with T36. The vector table, startup, and
interrupt handlers are validated with V734.

The raw flash image starts with the vector table at offset zero, followed by a
64-byte flash header aligned to 16 bytes, followed by the code and read-only
data, followed by the initialized data image. The flash header contains the
magic `CODAFLSH`, version 1, the 42-byte ABI version record, the entry
address, the initialized data load address, the initialized data size, the BSS
start and size, and the board identity. The flash header is non-executable
data. The raw flash image has no ELF header, no program headers, and no
relocations. The ELF32 output uses the same code, data, vector table, and
ABI record in an ELF32 container. The board profile has no dynamic linking,
no thread-local storage, no trace sink, no heap allocator, and no ambient
runtime. The board may provide unwinding tables and a GC collector through
defined symbols in the module or the board runtime; the module does not
assume a libc.

## 9. Entry symbol and executable profile

A module that is published as an executable declares exactly one entry
symbol. The entry symbol is `coda_entry`. It is an exported function with an
external convention: `c` on native targets, `wasm` on Wasm targets, and
`aapcs32` on the board. Its physical ABI signature is `() -> (i32)`. Its Coda
signature is either `() -> (i32)` with no state effects, or
`(state) -> (i32, state)` with at least one state effect. The state token is
not part of the physical ABI; it is erased by calling-convention lowering. A
different physical signature, a missing export, or an entry that uses `coda`
is rejected with V705.

The target runtime calls the entry. The initial state token is a compile-time
token; it is not passed physically. The entry returns an `i32` exit status.
On ELF64, Mach-O, and PE/COFF the backend emits a generated entry stub or
platform wrapper that sets up the initial stack, calls the entry, and exits
with the returned status. On `core32` the backend exports `coda_entry` with
the Wasm signature `() -> i32`. On `wasi_preview1` the generated `_start`
wrapper calls `coda_entry` and returns from `_start`; a nonzero status is
passed to `proc_exit` when the module imports `proc_exit`, and otherwise the
wrapper traps. On `component` the entry is defined by the WIT world, and
`coda_entry` is not used. On the board the generated reset sequence around
the Coda startup handler calls `coda_entry` after initializing memory and
stack; the status is stored in the board status word and the reset handler
halts. A module published as an object or a
library does not require `coda_entry`.

A module may export additional functions with external conventions. Each such
export is a public symbol with the target's symbol decoration. A module may
not export a function with `cc coda` under any name, including `coda_entry`;
the entry symbol itself uses an external convention. An import may not use
`coda`. A dynamic executable resolves its dynamic imports before it calls
`coda_entry`; an unresolved dynamic import prevents the process from starting
and is reported as a load-time error, not as a return status.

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
[abi-and-calling-convention.md](abi-and-calling-convention.md) section 2.1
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
[abi-and-calling-convention.md](abi-and-calling-convention.md).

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
