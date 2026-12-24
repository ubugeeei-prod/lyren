# Mach-O, PE/COFF, and board backends

[← 22-elf64-03](22-elf64-03.md) · [Contents](README.md) · [23-backends-02 →](23-backends-02.md)

[Extension proposal](contracts.md#extension-proposal) · “Wire v1” here denotes the proposed format · Part 1 of 3

This chapter continues in the following files.

- [23 · 6. PE/COFF file format](23-backends-02.md)
- [23 · 11. Examples](23-backends-03.md)

Status: normative for Wire v1.0. This file defines the Mach-O backend for
`x86_64-apple-darwin` and `aarch64-apple-darwin`, the PE/COFF backend for
`x86_64-pc-windows-msvc` and `aarch64-pc-windows-msvc`, and the board backend
for `thumbv7m-unknown-none-eabi`. ADR-064 makes these targets v1 targets;
the four Mach-O and PE/COFF triples and the board triple are v1 supported and
are emitted by the v1 backends. They do not change Wire v0.

## 1. Scope and profile status

The v1 targets are:

| Triple | Object format | Architecture | Default C ABI | Entry symbol |
| --- | --- | --- | --- | --- |
| `x86_64-apple-darwin` | `macho64` | x86_64 | `sysv64` | `coda_entry` |
| `aarch64-apple-darwin` | `macho64` | AArch64 | `aapcs64` | `coda_entry` |
| `x86_64-pc-windows-msvc` | `coff64` | x86_64 | `win64` | `coda_entry` |
| `aarch64-pc-windows-msvc` | `coff64` | AArch64 | `win64` | `coda_entry` |
| `thumbv7m-unknown-none-eabi` | `elf32` | Thumb-2 | `aapcs32` | `coda_entry` |

The Mach-O and PE/COFF targets are little-endian, 64-bit pointer targets,
with stack alignment 16 and maximum Coda alignment 64 on x86-64 and 16 on
AArch64. They are hosted targets: `freestanding false`. They have address
spaces 0 through 7. They support the relocation models `static`, `pic`,
`pie`, and `dynamic` on Mach-O and `static`, `pic`, and `dynamic` on PE/COFF.
The board target is little-endian, 32-bit, freestanding, stack alignment 8,
maximum Coda alignment 8, and relocation model `static`. The default C ABI is
`sysv64` on Darwin x86_64, `aapcs64` on Darwin AArch64, `win64` on both
Windows targets, and `aapcs32` on the board. The `coda`, `c`, and platform
explicit conventions are supported. The target features are the closed sets
of [`18-targets.md`](18-targets.md) section 6.

The entry symbol is `coda_entry` with the physical signature `() -> i32`
and an external convention. A process image supplies a generated platform
wrapper that calls `coda_entry` and terminates with its status. The
platform wrapper is not a Coda symbol and is not exported under a Coda
name.

The v1 backends emit all five targets. A v1 module that requests one of the
four Mach-O and PE/COFF triples or the board triple passes verification and
is emitted by its v1 backend. The backends keep the V7xx rules of this file.

## 2. Mach-O file format

### 2.1 Header

A Mach-O file starts with the 32-byte `mach_header_64`:

| Offset | Field | Type | Value |
| ---: | --- | --- | --- |
| 0 | `magic` | u32 | `MH_MAGIC_64` (`0xfeedfacf`) |
| 4 | `cputype` | u32 | `CPU_TYPE_X86_64` (`0x01000007`) or `CPU_TYPE_ARM64` (`0x0100000c`) |
| 8 | `cpusubtype` | u32 | `CPU_SUBTYPE_X86_64_ALL` (3) or `CPU_SUBTYPE_ARM64_ALL` (0) |
| 12 | `filetype` | u32 | `MH_OBJECT` (1) or `MH_EXECUTE` (2) |
| 16 | `ncmds` | u32 | number of load commands |
| 20 | `sizeofcmds` | u32 | total byte size of the load commands |
| 24 | `flags` | u32 | object: 0; executable: `MH_NOUNDEFS\|MH_TWOLEVEL\|MH_PIE\|MH_NO_HEAP_EXECUTION` |
| 28 | `reserved` | u32 | 0 |

The file is little-endian. The magic bytes are `cf fa ed fe`. The
`cpusubtype` is masked with `CPU_SUBTYPE_MASK` (`0xff000000`) only when a
capability bit is present; the v1 writer emits no capability bits.

### 2.2 Load commands

Every load command starts with a `cmd` u32 and a `cmdsize` u32. The
`cmdsize` is a multiple of 8 for every command except a fixed-size command
whose size is already a multiple of 8. The object writer emits the
following commands in this order:

1. `LC_SEGMENT_64` (`0x19`) with one segment and the object's sections.
2. `LC_SYMTAB` (`0x02`) with the symbol table and string table offsets.
3. `LC_DYSYMTAB` (`0x0b`) with the local, external, and undefined symbol
   counts and the corresponding table offsets.
4. `LC_BUILD_VERSION` (`0x32`) with platform `macos` (1), minimum OS
   version 13.0.0, SDK version 13.0.0, and a tool list of one entry
   naming the Coda backend.

The executable writer emits the following commands in this order:

1. `LC_SEGMENT_64` for `__PAGEZERO`.
2. `LC_SEGMENT_64` for `__TEXT`.
3. `LC_SEGMENT_64` for `__DATA_CONST`.
4. `LC_SEGMENT_64` for `__DATA`.
5. `LC_SEGMENT_64` for `__LINKEDIT`.
6. `LC_DYLD_INFO_ONLY` (`0x80000022`) with the rebase, bind, weak bind, lazy
   bind, and export offsets required by the dynamic model; a static image has
   zero offsets.
7. `LC_SYMTAB`.
8. `LC_DYSYMTAB`.
9. `LC_LOAD_DYLINKER` (`0x0e`) naming `/usr/lib/dyld`.
10. `LC_LOAD_DYLIB` (`0x0c`) naming `/usr/lib/libSystem.B.dylib` with the
    pinned current version and compatibility version.
11. `LC_MAIN` (`0x80000028`) with the entry file offset and a stack size
    of zero, so the platform default stack applies.
12. `LC_BUILD_VERSION`.
13. `LC_UUID` (`0x1b`) with a deterministic 16-byte UUID.
14. `LC_FUNCTION_STARTS` (`0x26`) with the ULEB128 delta encoding of the
    function start addresses.
15. `LC_DATA_IN_CODE` (`0x29`) with the data-in-code entries.
16. `LC_CODE_SIGNATURE` (`0x1d`) when the image is signed.

The executable writer does not emit `LC_SEGMENT_SPLIT_INFO`,
`LC_DYLIB_CODE_SIGN_DRS`, `LC_ENCRYPTION_INFO`, `LC_VERSION_MIN_MACOSX`,
`LC_SOURCE_VERSION`, `LC_LOAD_WEAK_DYLIB`, `LC_REEXPORT_DYLIB`, or an
`LC_LOAD_DYLIB` for a library other than libSystem and the module's declared
dynamic libraries. The backend does not link a language runtime. A module
that needs another dynamic library declares a dynamic import and a
`LC_LOAD_DYLIB` entry for that library; the backend's own executable writer
accepts libSystem and the module's declared dynamic libraries. A static image
has no `LC_DYLD_INFO_ONLY` bind data and no dynamic library entry.

The `LC_SYMTAB` command has four u32 fields: `symoff`, `nsyms`, `stroff`,
and `strsize`. The `LC_DYSYMTAB` command has eighteen u32 fields:
`ilocalsym`, `nlocalsym`, `iextdefsym`, `nextdefsym`, `iundefsym`,
`nundefsym`, `tocoff`, `ntoc`, `modtaboff`, `nmodtab`, `extrefsymoff`,
`nextrefsyms`, `indirectsymoff`, `nindirectsyms`, `extreloff`, `nextrel`,
`locreloff`, and `nlocrel`. The writer sets `ilocalsym` to zero,
`nlocalsym` to the local symbol count, `iextdefsym` to the first external
defined symbol, `nextdefsym` to the external defined count, `iundefsym` to
the first undefined symbol, and `nundefsym` to the undefined count. The
table-of-contents, module-table, external-reference, indirect-symbol,
external-relocation, and local-relocation fields are zero. The symbol
table and string table follow the load commands and precede the section
data or follow the section data according to the object layout; the
writer places them after the section data and records their offsets.

### 2.3 Sections

The object writer has one segment with the following sections. Section
names are at most 16 bytes; segment names are at most 16 bytes.

| Segment | Section | Type flags | Alignment | Use |
| --- | --- | --- | ---: | --- |
| `__TEXT` | `__text` | `S_ATTR_PURE_INSTRUCTIONS\|S_ATTR_SOME_INSTRUCTIONS` (`0x80000400`) | 16 | machine code |
| `__TEXT` | `__const` | `S_REGULAR` (0) | 16 | read-only constants and Coda `constant` globals |
| `__TEXT` | `__coda_abi` | `S_REGULAR` (0) | 1 | 42-byte ABI version record |
| `__DATA` | `__data` | `S_REGULAR` (0) | 16 | initialized mutable globals |
| `__DATA` | `__bss` | `S_ZEROFILL` (1) | 16 | zero-initialized globals and reserved runtime space |

The object has no `__TEXT,__cstring`, `__TEXT,__literal4`,
`__TEXT,__literal8`, `__TEXT,__literal16`, `__DATA,__mod_init_func`,
`__DATA,__mod_term_func`, `__DATA,__common`, or `__DATA,__const` section
unless a later v1 rule requires it. A dynamic model may add
`__TEXT,__stubs`, `__TEXT,__stub_helper`, `__DATA,__got`,
`__DATA,__la_symbol_ptr`, and `__DATA,__nl_symbol_ptr`; a module with
exceptions may add `__TEXT,__unwind_info` and `__TEXT,__eh_frame`; a module
with TLS may add `__DATA,__thread_vars`, `__DATA,__thread_data`, and
`__DATA,__thread_bss`; a module with GC may add `__DATA,__coda_gc`; a module
with debug may add a `__DWARF` segment; a module with feature dispatch may add
`__DATA,__coda_dispatch`. The backend does not use literal pools; a
floating-point constant is materialized in code or placed in
`__TEXT,__const`.

The section header is 80 bytes:

| Offset | Field | Type |
| ---: | --- | --- |
| 0 | `sectname` | 16 bytes, zero-padded |
| 16 | `segname` | 16 bytes, zero-padded |
| 32 | `addr` | u64 |
| 40 | `size` | u64 |
| 48 | `offset` | u32 |
| 52 | `align` | u32, log2 of the alignment |
| 56 | `reloff` | u32 |
| 60 | `nreloc` | u32 |
| 64 | `flags` | u32 |
| 68 | `reserved1` | u32 |
| 72 | `reserved2` | u32 |
| 76 | `reserved3` | u32 |

In an object, `addr` is zero and `offset` is the file offset of the
section data. The `__bss` section has `offset` zero and `size` equal to
the zero-fill size. The `__TEXT` segment has `initprot` 5 (`VM_PROT_READ |
VM_PROT_EXECUTE`); the `__DATA` segment has `initprot` 3
(`VM_PROT_READ | VM_PROT_WRITE`). The object's single segment has
`initprot` 7 and `maxprot` 7 because it is not yet mapped.

The executable writer uses the sections `__TEXT,__text`,
`__TEXT,__const`, `__TEXT,__coda_abi`, `__DATA_CONST,__const`, `__DATA,__data`,
`__DATA,__bss`, and `__LINKEDIT` data. The `__DATA_CONST` segment has
`initprot` 3 and is made read-only after relocations by the platform linker;
the backend does not emit a `__DATA_CONST` section with a write permission.
The executable adds the dynamic stub and GOT sections, the `__TEXT,__unwind_info`
and `__TEXT,__eh_frame` sections for exceptions, the TLS sections for TLS, the
`__DATA,__coda_gc` section for GC, the `__DWARF` segment for debug, and the
`__DATA,__coda_dispatch` section for feature dispatch when the corresponding
feature is declared. A module without exceptions has no unwind section and the
platform unwinder uses the frame-pointer and stack rules of the ABI.

### 2.4 Symbols

A Mach-O `nlist_64` entry is 16 bytes:

| Offset | Field | Type |
| ---: | --- | --- |
| 0 | `n_strx` | u32 offset into the string table |
| 4 | `n_type` | u8 |
| 5 | `n_sect` | u8 section index, 1-based; 0 for undefined |
| 6 | `n_desc` | u16 |
| 8 | `n_value` | u64 |

The `n_type` bits are `N_STAB` (`0xe0`), `N_PEXT` (`0x10`), `N_TYPE`
(`0x0e`), and `N_EXT` (`0x01`). The v1 writer uses `N_UNDF` (`0x0`),
`N_ABS` (`0x2`), and `N_SECT` (`0xe`). It does not use `N_INDR` or
`N_PBUD`. A defined function or global uses `N_SECT`; an absolute
constant uses `N_ABS`; an undefined import uses `N_UNDF`. An external
symbol sets `N_EXT`; a local symbol clears it. A private external symbol
sets `N_PEXT` and clears `N_EXT`.

The symbol order is: local symbols in declaration order, then external
defined symbols in declaration order, then undefined symbols in
declaration order. The `LC_DYSYMTAB` local and external counts and offsets
match this order. The string table starts with a zero byte. Equal names
share one offset.

In an object, `n_value` is the offset within the symbol's section. In an
executable, `n_value` is the symbol's virtual address. For an undefined
symbol, `n_value` is zero. For an absolute symbol, `n_value` is the
absolute value.

Mach-O uses a leading underscore for C symbols. A Coda external symbol
`ly_change` is the Mach-O symbol `_ly_change`; `coda_entry` is
`_coda_entry`. A local Coda symbol uses the name `Lcoda.<module>.<name>`
and is not exported. A section symbol has `n_strx` zero and `n_sect` equal
to the section index. The backend does not emit a global symbol named
`__mh_execute_header`; the platform linker may add it. The backend does
not emit a symbol for the entry stub; the `LC_MAIN` entry offset points to
the stub.

The `n_desc` field uses `N_WEAK_DEF` (`0x0080`) for a weak or linkonce
definition and `N_WEAK_REF` (`0x0040`) for a weak undefined reference. Only
globals carry Coda linkage and visibility; a function is module-internal
unless it is exported, and an exported function is external with default
visibility. The v1 Mach-O writer supports the global linkages `private`,
`internal`, `external`, `weak`, and `linkonce`; `weak` and `linkonce` map to
a weak definition. A visibility of `default`, `hidden`, or `protected` is
supported; `hidden` sets `N_PEXT`. A symbol name that is longer than the string table limit,
or a decoration that collides with another symbol, is rejected with V717.

### 2.5 Relocations

Each Mach-O relocation entry is 8 bytes:

| Offset | Field | Type |
| ---: | --- | --- |
| 0 | `r_address` | i32 |
| 4 | `r_info` | u32 |

The `r_info` fields are `r_symbolnum` (bits 0 through 23), `r_pcrel` (bit
24), `r_length` (bits 25 through 26), `r_extern` (bit 27), and `r_type`
(bits 28 through 31). A scattered relocation has the high bit of
`r_address` set; the v1 writer does not emit scattered relocations. The
`r_length` values are 0 for one byte, 1 for two bytes, 2 for four bytes,
and 3 for eight bytes. `r_extern` is 1 when `r_symbolnum` is a symbol
table index and 0 when it is a section ordinal. Relocations are stored in
the section header's `reloff` and `nreloc` fields and are sorted by
ascending `r_address`.

The x86_64 Mach-O writer emits the following relocation types:

| Number | Name | Use |
| ---: | --- | --- |
| 0 | `X86_64_RELOC_UNSIGNED` | 64-bit absolute address in data |
| 1 | `X86_64_RELOC_SIGNED` | 32-bit PC-relative reference with no trailing immediate |
| 2 | `X86_64_RELOC_BRANCH` | 32-bit PC-relative call or jump |
| 6 | `X86_64_RELOC_SIGNED_1` | PC-relative reference with one trailing byte |
| 7 | `X86_64_RELOC_SIGNED_2` | PC-relative reference with two trailing bytes |
| 8 | `X86_64_RELOC_SIGNED_4` | PC-relative reference with four trailing bytes |

The static model emits no `X86_64_RELOC_GOT_LOAD` (3),
`X86_64_RELOC_GOT` (4), `X86_64_RELOC_SUBTRACTOR` (5), or
`X86_64_RELOC_TLV` (9). The `pic`, `pie`, and `dynamic` models emit the GOT
relocations, and a module with `coda.v1.tls` emits `X86_64_RELOC_TLV`; the
backend never emits `X86_64_RELOC_SUBTRACTOR` (5) unless a later v1 rule
requires it. A direct call uses `X86_64_RELOC_BRANCH` with
`r_pcrel = 1` and `r_length = 2`. A RIP-relative data reference uses
`X86_64_RELOC_SIGNED` with `r_pcrel = 1` and `r_length = 2`. A 64-bit
absolute address uses `X86_64_RELOC_UNSIGNED` with `r_pcrel = 0` and
`r_length = 3`. A local reference uses `r_extern = 0` and the section
ordinal; an external reference uses `r_extern = 1` and the symbol index.

The AArch64 Mach-O writer emits the following relocation types:

| Number | Name | Use |
| ---: | --- | --- |
| 0 | `ARM64_RELOC_UNSIGNED` | 64-bit absolute address in data |
| 2 | `ARM64_RELOC_BRANCH26` | `BL` or `B` branch |
| 3 | `ARM64_RELOC_PAGE21` | `ADRP` page-relative high bits |
| 4 | `ARM64_RELOC_PAGEOFF12` | low 12 bits for `ADD`, `LDR`, or `STR` |

The static model emits no `ARM64_RELOC_SUBTRACTOR` (1),
`ARM64_RELOC_GOT_LOAD_PAGE21` (5), `ARM64_RELOC_GOT_LOAD_PAGEOFF12` (6),
`ARM64_RELOC_POINTER_TO_GOT` (7), `ARM64_RELOC_TLVP_LOAD_PAGE21` (8),
`ARM64_RELOC_TLVP_LOAD_PAGEOFF12` (9), `ARM64_RELOC_ADDEND` (10), or
`ARM64_RELOC_AUTHENTICATED_POINTER` (11). The `pic`, `pie`, and `dynamic`
models emit the GOT relocations; a module with `coda.v1.tls` emits the TLVP
relocations; a module with `pauth` may emit the authenticated pointer
relocation. A direct call
uses `ARM64_RELOC_BRANCH26` with `r_pcrel = 1` and `r_length = 2`. An
`ADRP` uses `ARM64_RELOC_PAGE21` with `r_pcrel = 1` and `r_length = 2`.
The low-page relocation uses `ARM64_RELOC_PAGEOFF12` with `r_pcrel = 0`
and `r_length = 2`. A 64-bit absolute address uses
`ARM64_RELOC_UNSIGNED` with `r_pcrel = 0` and `r_length = 3`.

The relocation addend is the value already in the section bytes. For an
x86_64 PC-relative reference, the linker computes the target displacement
from the addend and the `SIGNED_1`, `SIGNED_2`, or `SIGNED_4` trailing
byte count. For an AArch64 page-relative reference, the addend is the
page offset encoded in the instruction pair. The backend does not write
an explicit addend field; Mach-O has none.

## 3. Mach-O executable layout

The executable uses the standard Darwin segment layout. Addresses are
virtual addresses.

| Segment | `vmaddr` | `vmsize` | `initprot` | Contents |
| --- | ---: | ---: | ---: | --- |
| `__PAGEZERO` | 0 | `0x100000000` | 0 | no access |
| `__TEXT` | `0x100000000` | page-aligned | 5 | Mach-O header, load commands, `__text`, `__const` |
| `__DATA_CONST` | after `__TEXT` | page-aligned | 3 | read-only-after-relocation constants |
| `__DATA` | after `__DATA_CONST` | page-aligned | 3 | mutable data, `__bss`, stacks |
| `__LINKEDIT` | after `__DATA` | page-aligned | 1 | symbol table, string table, function starts, data-in-code, code signature |

The x86_64 page size is 4,096 bytes; the AArch64 page size is 16,384
bytes. The segment alignment and the `vmaddr` values are multiples of the
page size. The `__TEXT` segment starts at `0x100000000`. The `LC_MAIN`
`entryoff` is the file offset of the generated `_main` wrapper from the
start of `__TEXT`; the wrapper calls `_coda_entry` and returns its status.
The `LC_LOAD_DYLINKER` command names `/usr/lib/dyld`; the `LC_LOAD_DYLIB`
command names `/usr/lib/libSystem.B.dylib`. The system linker creates the
final load commands from the object and the library inputs; the backend's
own linker creates them when it emits an executable.

The executable's `_main` wrapper has the C `main` signature expected by
libSystem. The backend supports `main(int argc, char **argv)` and
`main(void)`. The wrapper calls `coda_entry` with the physical signature
`() -> i32` and returns the status as the C `main` result. The wrapper
does not allocate, does not install a signal handler, and does not call
`exit`; libSystem performs the process exit after the wrapper returns. A
module that needs `argc` or `argv` uses an explicit import or a binding
that exposes the platform values; the core `coda_entry` protocol has no
arguments.

The executable's `__DATA` segment contains the Coda runtime block and the
Coda stack. The runtime block has the same field layout as the ELF64
runtime block in [`22-elf64.md`](22-elf64.md) section 6, with the
following differences:

1. `stack_limit` and `stack_top` are 64-bit values.
2. The trap sink uses `ud2` on x86_64 and `brk #0` on AArch64, and the
   host observes the trap through the signal and the runtime block.
3. The `heap_allocator` and `trace_sink` fields are zero unless the module
   declares an allocator or trace import.

The Coda stack is 16 KiB by default, with a 16 KiB trap stack. The stack
pointer is 16-byte aligned. The x86_64 red zone is not used. The AArch64
`SP` is 16-byte aligned at all times.

The standard Darwin profile is hosted. A dynamic Mach-O executable uses
dyld and libSystem and records their load commands. A static Mach-O image
has no dynamic loader and no libSystem dependency; it is still a hosted image
for a custom loader or a kernel that maps it directly. A freestanding Mach-O
image for a custom loader is not a v1 profile; the board and `*-unknown-none`
profiles provide freestanding targets.

### 3.1 Code signing

Apple silicon requires a code signature for a user executable. The
backend emits an ad-hoc code signature when the `sign` option is set. The
`LC_CODE_SIGNATURE` load command points to a `CS_SuperBlob` in
`__LINKEDIT`. The superblob has magic `0xfade0cc0`; the `CodeDirectory`
has magic `0xfade0c02`. The superblob contains a `CodeDirectory` with SHA-256 page
hashes, the identifier `coda.<module>`, the team identifier zero, the
flags `CS_ADHOC` (`0x2`), the page size 4,096, and no CMS signature. The
code limit is the size of the image up to the end of the `__LINKEDIT`
data before the signature. The signature covers the Mach-O header and
load commands with the `LC_CODE_SIGNATURE` data offset and size set to
zero, then the code pages. The backend does not create a developer
signature, a notarization ticket, or a provisioning profile. A developer
signature is a separate signing step with the platform's signing tool.

The deterministic `LC_UUID` is the first 16 bytes of the SHA-256 digest of
the unsigned image, with the version nibble set to 4 and the variant
nibble set to 8. The `LC_FUNCTION_STARTS` and `LC_DATA_IN_CODE` contents
are deterministic functions of the function layout and the data-in-code
entries.

### 3.2 Dynamic linking, unwinding, GC, and debug

The Mach-O backend supports the relocation models `static`, `pic`, `pie`, and
`dynamic`. A dynamic image emits the `__TEXT,__stubs`,
`__TEXT,__stub_helper`, `__DATA,__got`, `__DATA,__la_symbol_ptr`, and
`__DATA,__nl_symbol_ptr` sections required by its dynamic symbols, sets the
`LC_DYLD_INFO_ONLY` bind and rebind offsets, and records the two-level
namespace library ordinal and symbol version. A static image emits no stubs,
GOT, lazy pointers, or bind information. A module with `coda.v1.tls` emits the
`__DATA,__thread_vars`, `__DATA,__thread_data`, and `__DATA,__thread_bss`
sections and the TLV relocations. A module with `coda.v1.exceptions` emits
`__TEXT,__unwind_info` and `__TEXT,__eh_frame` and the Coda personality
reference; the unwind model is `itanium`. A module with `coda.v1.gc` emits
`__DATA,__coda_gc` with the root maps, stack maps, and safepoints; the GC
model is `tracing`. A module with `coda.v1.debug` emits a non-loaded
`__DWARF` segment and `__coda_debug`; the debug model is `dwarf`. A module
with `coda.v1.feature_dispatch` emits `__DATA,__coda_dispatch` and records the
variant feature sets in the feature-dispatch ABI extension. The backend emits
the `__TEXT,__coda_abi` section and the `__TEXT,__coda_abi_ext` section with
the 42-byte record and the ABI extension records.

## 4. Mach-O calling convention and stack rules

The Darwin x86_64 profile uses `sysv64`. The Darwin AArch64 profile uses
`aapcs64`. The internal `coda` convention is defined in
[`19-abi.md`](19-abi.md) section 4.

### 4.1 Darwin x86_64

The integer argument registers are `RDI`, `RSI`, `RDX`, `RCX`, `R8`, and
`R9`; the floating-point argument registers are `XMM0` through `XMM7`. The
integer result registers are `RAX` and `RDX`; the floating-point result
registers are `XMM0` and `XMM1`. The callee-saved registers are `RBX`,
`RBP`, `R12`, `R13`, `R14`, `R15`, and `RSP`. The stack is 16-byte
aligned before a call and is 8 modulo 16 at entry. The 128-byte red zone
exists in the platform ABI but is not used by v1 code. The hidden result
pointer for a result larger than 16 bytes is the first integer argument,
`RDI`. An aggregate of at most 16 bytes is classified into one or two
eightbytes and passed in the integer and SSE register sequences; an
aggregate larger than 16 bytes is passed in memory by address. The
Darwin x86_64 ABI uses the System V classification with the platform's
register and stack rules.

### 4.2 Darwin AArch64

The integer argument registers are `X0` through `X7`; the floating-point
argument registers are `V0` through `V7`. The result registers are `X0`
and `X1`, and `V0` through `V3` for a homogeneous floating-point
aggregate. The callee-saved registers are `X19` through `X28`, `X29`,
`X30`, `SP`, and the low 64 bits of `V8` through `V15`. `X18` is reserved
by the platform. `SP` is 16-byte aligned at all times. There is no red
zone. An HFA of one through four members of the same `f32` or `f64` type
is passed in `V0` through `V3`; a non-HFA aggregate of at most 16 bytes is
passed in the general registers `X0` and `X1`; `V0` and `V1` are used only
for an HFA. A larger aggregate is passed by pointer. The hidden result
pointer is `X8`.

The AArch64 profile supports the `pauth` feature. When `pauth` is
declared, the backend may sign and authenticate the link register and
frame pointer with the platform's pointer authentication instructions. It
must not use pointer authentication when the feature is absent. The
`crypto`, `sve`, `sve2`, `dotprod`, `crc`, `lse`, `neon`, and `fp16`
features follow the feature rules of [`18-targets.md`](18-targets.md).
The `f16` arithmetic requires `fp16`; `fma` is baseline; `i128` atomics
are baseline.

### 4.3 Symbol decoration and calling convention selection

Mach-O uses a leading underscore for C symbols. The entry `coda_entry`
becomes `_coda_entry`. A function with `cc coda` has no public symbol. An
external function with `cc c` resolves to `sysv64` on x86_64 and
`aapcs64` on AArch64. The explicit `sysv64` and `aapcs64` spellings are
accepted only on their matching architecture. `win64` and `wasm` are
rejected with V704. A function reference with `cc coda` may not appear in
an external signature.

## 5. Mach-O linking

The backend has two link modes.

1. **Object output.** The backend emits an MH_OBJECT with sections,
   symbols, and relocations. The platform linker `ld` links the object
   with libSystem and the SDK. The link command names the architecture,
   the platform version, the SDK root, and `-lSystem`. The object contains
   no libSystem calls unless the module declares an import. The object
   does not contain the Coda entry stub; the platform linker creates the
   final executable from the `_coda_entry` symbol and the `_main` wrapper.
2. **Executable output.** The backend's own linker accepts MH_OBJECT
   inputs, resolves symbols, applies relocations, lays out the segments,
   and emits an MH_EXECUTE. It adds the `LC_MAIN` wrapper, the dyld and
   libSystem load commands, the build version, the UUID, the function
   starts, the data-in-code entries, and the optional code signature. It
   does not add an allocator, trace sink, language runtime, or CRT.

The linker sorts input objects by the SHA-256 digest of their bytes in
ascending order, then by input index. Symbol resolution uses the Mach-O
two-level namespace: a strong definition is unique; a weak definition is
overridden by a strong definition; the first weak definition in the
sorted input order is selected when no strong definition exists. An
undefined symbol must be resolved by an input object in a static link or by a
dynamic import in a dynamic link. The static executable writer creates no
GOT, lazy symbol pointer, stub, bind entry, or dynamic relocation. The dynamic
executable writer creates the stubs, lazy symbol pointers, GOT entries, and
bind information required by the dynamic symbols and records the two-level
namespace library ordinal and version. The executable writer rejects an
unresolved static import with V706 and an unresolved dynamic import with V733
or a load-time error; it does not silently drop either. A relocation outside
the set of section 2.5 is rejected with V706.

The linker reads the `__TEXT,__coda_abi` section of every input object and
rejects a mismatch in the internal ABI version, wire version, target
descriptor digest, or ABI extension flags as a link error or with V718. The
linker reads `__TEXT,__coda_abi_ext` and rejects a missing, malformed, or
mismatched extension with V735. The linker does not silently merge objects
with different feature sets; an unguarded cross-feature link is rejected with
V732.

The linker removes unreachable local functions and data, starting from
`_coda_entry`, the public symbols, the dynamic exports, and the `_main`
wrapper, together with every address-taken function, every function reference
reachable from kept code or a kept global initializer, every table entry,
every GC root and stack-map reference, every exception landing pad and type
table, every feature dispatch entry, and every external registration root. It
does not drop a function reachable only through a function pointer, a function
reference, a table entry, a GC root, an exception landing pad, a feature
dispatch entry, or an external registration. It does not merge two functions or data objects with
identical bytes. The addresses of public symbols are observable through
function pointers and through the symbol table. The linker preserves the
section-relative order of the selected objects and places the objects in the
sorted input order.

The executable's `__TEXT` starts at `0x100000000`; `__DATA_CONST`,
`__DATA`, and `__LINKEDIT` follow in that order. The `LC_MAIN` entry is
the `_main` wrapper. The `__LINKEDIT` contains the symbol table, string
table, function starts, data-in-code, and code signature. The image is
signed after the layout is final. The backend writes the image to a
private temporary file and renames it after the signature and all
relocations are complete.
