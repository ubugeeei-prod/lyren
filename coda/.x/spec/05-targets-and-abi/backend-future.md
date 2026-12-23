# Mach-O, PE/COFF, and board backends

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
of [target-descriptor.md](target-descriptor.md) section 6.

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
runtime block in [backend-elf64.md](backend-elf64.md) section 6, with the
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
[abi-and-calling-convention.md](abi-and-calling-convention.md) section 4.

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
features follow the feature rules of [target-descriptor.md](target-descriptor.md).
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

## 6. PE/COFF file format

### 6.1 COFF object

A COFF object starts with the 20-byte COFF file header:

| Offset | Field | Type | Value |
| ---: | --- | --- | --- |
| 0 | `Machine` | u16 | `IMAGE_FILE_MACHINE_AMD64` (`0x8664`) or `IMAGE_FILE_MACHINE_ARM64` (`0xaa64`) |
| 2 | `NumberOfSections` | u16 | section count |
| 4 | `TimeDateStamp` | u32 | 0 |
| 8 | `PointerToSymbolTable` | u32 | file offset |
| 12 | `NumberOfSymbols` | u32 | symbol count |
| 16 | `SizeOfOptionalHeader` | u16 | 0 for an object |
| 18 | `Characteristics` | u16 | 0 for an object |

Each section header is 40 bytes:

| Offset | Field | Type |
| ---: | --- | --- |
| 0 | `Name` | 8 bytes, zero-padded, or `/decimal` offset into the string table |
| 8 | `VirtualSize` | u32 |
| 12 | `VirtualAddress` | u32 |
| 16 | `SizeOfRawData` | u32 |
| 20 | `PointerToRawData` | u32 |
| 24 | `PointerToRelocations` | u32 |
| 28 | `PointerToLinenumbers` | u32 |
| 32 | `NumberOfRelocations` | u16 |
| 34 | `NumberOfLinenumbers` | u16 |
| 36 | `Characteristics` | u32 |

The object sections are:

| Section | Contents | Characteristics |
| --- | --- | --- |
| `.text` | machine code | `IMAGE_SCN_CNT_CODE\|IMAGE_SCN_MEM_EXECUTE\|IMAGE_SCN_MEM_READ` (`0x60000020`) |
| `.rdata` | read-only constants and Coda `constant` globals | `IMAGE_SCN_CNT_INITIALIZED_DATA\|IMAGE_SCN_MEM_READ` (`0x40000040`) |
| `.codaabi` | 42-byte ABI version record | `IMAGE_SCN_CNT_INITIALIZED_DATA\|IMAGE_SCN_MEM_READ` (`0x40000040`) |
| `.data` | initialized mutable globals | `IMAGE_SCN_CNT_INITIALIZED_DATA\|IMAGE_SCN_MEM_READ\|IMAGE_SCN_MEM_WRITE` (`0xc0000040`) |
| `.bss` | zero-initialized globals | `IMAGE_SCN_CNT_UNINITIALIZED_DATA\|IMAGE_SCN_MEM_READ\|IMAGE_SCN_MEM_WRITE` (`0xc0000080`) |
| `.pdata` | `RUNTIME_FUNCTION` entries | `IMAGE_SCN_CNT_INITIALIZED_DATA\|IMAGE_SCN_MEM_READ` (`0x40000040`) |
| `.xdata` | unwind information | `IMAGE_SCN_CNT_INITIALIZED_DATA\|IMAGE_SCN_MEM_READ` (`0x40000040`) |

The section alignment is 16 bytes. The `.text` characteristics include
`IMAGE_SCN_ALIGN_16BYTES` (`0x00500000`); each data section includes the
matching alignment. The object has no `.CRT$X*`, `.drectve`, `.sxdata`,
`.gehcont`, or `.gfids` section. A module with `coda.v1.tls` adds `.tls`; a
module with `coda.v1.debug` adds `.debug$S` and `.debug$T`; a module with
`coda.v1.gc` adds `.coda_gc`; a module with `coda.v1.exceptions` uses the
`.pdata` and `.xdata` sections for its SEH handlers and Coda exception
metadata; a module with `coda.v1.dynamic` adds the import and export
directories and the IAT to the image. A module without exceptions has no
exception handler and no Coda unwinding; its `.pdata` and `.xdata` sections
exist only to satisfy the Windows platform unwind contract.

### 6.2 COFF symbols

A COFF symbol table entry is 18 bytes:

| Offset | Field | Type |
| ---: | --- | --- |
| 0 | `Name` | 8 bytes: zero-padded name or a union with a u32 string-table offset and a u32 zero |
| 8 | `Value` | u32 |
| 12 | `SectionNumber` | i16: 1-based section, 0 undefined, -1 absolute, -2 debug |
| 14 | `Type` | u16 |
| 16 | `StorageClass` | u8 |
| 17 | `NumberOfAuxSymbols` | u8 |

The storage classes are `IMAGE_SYM_CLASS_EXTERNAL` (2),
`IMAGE_SYM_CLASS_STATIC` (3), `IMAGE_SYM_CLASS_SECTION` (104),
`IMAGE_SYM_CLASS_FILE` (103), and `IMAGE_SYM_CLASS_FUNCTION` (101). A
function symbol uses `Type = 0x20` (`IMAGE_SYM_DTYPE_FUNCTION` shifted by
4); a data symbol uses `Type = 0`. The writer emits a file symbol, one
section symbol per section with one section auxiliary record, and the
function and global symbols. The symbol order is: file symbol, section
symbols, local symbols, external defined symbols, undefined symbols. The
string table follows the symbol table and starts with a zero u32 length
field.

In an object, the symbol `Value` is the offset within the symbol's section.
In an image, the symbol `Value` is the relative virtual address. For an
undefined symbol, `Value` is zero. The `SectionNumber` field is one-based
for a defined section symbol, zero for undefined, and negative one for an
absolute symbol.

COFF x86_64 and COFF AArch64 use the symbol name unchanged; there is no
leading underscore. `coda_entry` is the symbol `coda_entry`. A C symbol
`ly_change` is `ly_change`. A local Coda symbol uses
`Lcoda.<module>.<name>`. A symbol name longer than 8 bytes is stored in
the string table and the `Name` field holds `/decimal`. A symbol name that
collides after decoration is rejected with V717.

Only globals carry Coda linkage and visibility; a function is module-internal
unless it is exported, and an exported function is external with default
visibility. The `Linkage` mapping for globals is: `private` and `internal` use
`IMAGE_SYM_CLASS_STATIC`; `external` uses `IMAGE_SYM_CLASS_EXTERNAL`;
`weak` uses `IMAGE_SYM_CLASS_EXTERNAL` with a weak external auxiliary
record; `linkonce` uses an `IMAGE_COMDAT_SELECT_ANY` section with the
`IMAGE_SCN_LNK_COMDAT` flag. The visibility `default` is supported;
`hidden` and `protected` are not COFF concepts and are rejected with V709
unless the binding layer lowers them to a private or internal symbol.

### 6.3 COFF relocations

A COFF relocation entry is 10 bytes:

| Offset | Field | Type |
| ---: | --- | --- |
| 0 | `VirtualAddress` | u32 |
| 4 | `SymbolTableIndex` | u32 |
| 8 | `Type` | u16 |

The x86_64 COFF writer emits the following relocation types:

| Number | Name | Use |
| ---: | --- | --- |
| 0 | `IMAGE_REL_AMD64_ABSOLUTE` | padding; no operation |
| 1 | `IMAGE_REL_AMD64_ADDR64` | 64-bit absolute address |
| 2 | `IMAGE_REL_AMD64_ADDR32` | 32-bit absolute address |
| 3 | `IMAGE_REL_AMD64_ADDR32NB` | 32-bit image-relative address |
| 4 | `IMAGE_REL_AMD64_REL32` | 32-bit PC-relative reference |
| 5 | `IMAGE_REL_AMD64_REL32_1` | PC-relative reference with one trailing byte |
| 6 | `IMAGE_REL_AMD64_REL32_2` | PC-relative reference with two trailing bytes |
| 7 | `IMAGE_REL_AMD64_REL32_3` | PC-relative reference with three trailing bytes |
| 8 | `IMAGE_REL_AMD64_REL32_4` | PC-relative reference with four trailing bytes |
| 9 | `IMAGE_REL_AMD64_REL32_5` | PC-relative reference with five trailing bytes |
| 10 | `IMAGE_REL_AMD64_SECTION` | section index |
| 11 | `IMAGE_REL_AMD64_SECREL` | section-relative offset |

The x86_64 writer does not emit `IMAGE_REL_AMD64_TOKEN` (13),
`IMAGE_REL_AMD64_SREL32` (14), `IMAGE_REL_AMD64_PAIR` (15), or
`IMAGE_REL_AMD64_SSPAN32` (16). A direct call uses
`IMAGE_REL_AMD64_REL32`; a RIP-relative data reference uses
`IMAGE_REL_AMD64_REL32`; an instruction with a trailing immediate uses
the matching `REL32_n` type. A 64-bit absolute address uses `ADDR64`; a
32-bit image-relative address uses `ADDR32NB`.

The AArch64 COFF writer emits the following relocation types:

| Number | Name | Use |
| ---: | --- | --- |
| 0 | `IMAGE_REL_ARM64_ABSOLUTE` | padding; no operation |
| 1 | `IMAGE_REL_ARM64_ADDR32` | 32-bit absolute address |
| 2 | `IMAGE_REL_ARM64_ADDR32NB` | 32-bit image-relative address |
| 3 | `IMAGE_REL_ARM64_BRANCH26` | `BL` or `B` branch |
| 4 | `IMAGE_REL_ARM64_PAGEBASE_REL21` | `ADRP` page-relative high bits |
| 5 | `IMAGE_REL_ARM64_REL21` | 21-bit PC-relative address |
| 6 | `IMAGE_REL_ARM64_PAGEOFFSET_12A` | low 12 bits for `ADD` |
| 7 | `IMAGE_REL_ARM64_PAGEOFFSET_12L` | low 12 bits for load or store |
| 8 | `IMAGE_REL_ARM64_SECREL` | section-relative offset |
| 9 | `IMAGE_REL_ARM64_SECREL_LOW12A` | low 12 bits of a section-relative offset for `ADD` |
| 10 | `IMAGE_REL_ARM64_SECREL_HIGH12A` | high 12 bits of a section-relative offset for `ADD` |
| 11 | `IMAGE_REL_ARM64_SECREL_LOW12L` | low 12 bits of a section-relative offset for a load or store |
| 12 | `IMAGE_REL_ARM64_TOKEN` | metadata token |
| 13 | `IMAGE_REL_ARM64_SECTION` | section index |
| 14 | `IMAGE_REL_ARM64_ADDR64` | 64-bit absolute address |
| 15 | `IMAGE_REL_ARM64_BRANCH19` | conditional branch |
| 16 | `IMAGE_REL_ARM64_BRANCH14` | test branch |
| 17 | `IMAGE_REL_ARM64_REL32` | 32-bit PC-relative reference |

The AArch64 writer does not emit `IMAGE_REL_ARM64_TOKEN` (12). The table
spelling for number 0 is `IMAGE_REL_ARM64_ABSOLUTE`; the writer emits no
relocation with that number. The backend uses `ADDR64` for a 64-bit
absolute address, `BRANCH26` for a call or jump, `PAGEBASE_REL21` and
`PAGEOFFSET_12A` or `PAGEOFFSET_12L` for an address, and `REL32` for a
32-bit PC-relative reference.

### 6.4 PE image

A PE image starts with a 64-byte DOS header. The `e_magic` field at offset
0 is `0x5a4d`; the `e_lfanew` field at offset 0x3c is `0x80`. The DOS stub
between offset 0x40 and offset 0x80 is zero-filled. At offset 0x80 the
image has the four-byte signature `PE\0\0`, followed by the 20-byte COFF
file header, the 240-byte PE32+ optional header, and the section headers.

The COFF file header of an image has `Machine` equal to `0x8664` or
`0xaa64`, `NumberOfSections` equal to the number of sections,
`TimeDateStamp` zero, `PointerToSymbolTable` zero, `NumberOfSymbols`
zero, `SizeOfOptionalHeader` 240, and `Characteristics` equal to
`IMAGE_FILE_EXECUTABLE_IMAGE|IMAGE_FILE_LARGE_ADDRESS_AWARE` (`0x0022`).

The PE32+ optional header has magic `0x20b`, the linker version, the size
of code, the size of initialized data, the size of uninitialized data,
the address of the entry point, the base of code, the image base, the
section alignment, the file alignment, the operating-system and subsystem
versions, the size of the image, the size of the headers, the checksum,
the subsystem, the DLL characteristics, the stack and heap reserve and
commit sizes, the loader flags, and the number of data directories. The
image base is `0x140000000` on x86_64 and `0x180000000` on AArch64. The
section alignment is `0x1000`; the file alignment is `0x200`. The
subsystem is 3 (`IMAGE_SUBSYSTEM_WINDOWS_CUI`). The DLL characteristics
set `IMAGE_DLLCHARACTERISTICS_NX_COMPAT` (`0x0100`) and
`IMAGE_DLLCHARACTERISTICS_HIGH_ENTROPY_VA` (`0x0020`). The static model
clears `IMAGE_DLLCHARACTERISTICS_DYNAMIC_BASE` (`0x0040`) and emits no base
relocation table; the image must load at its preferred base. The dynamic
model sets `IMAGE_DLLCHARACTERISTICS_DYNAMIC_BASE` when it emits a base
relocation table and can load at a relocated base.

The image sections are:

| Section | Contents | Characteristics |
| --- | --- | --- |
| `.text` | machine code and the entry stub | code, execute, read |
| `.rdata` | constants, import table, and read-only data | initialized, read |
| `.codaabi` | 42-byte ABI version record | initialized, read |
| `.data` | initialized mutable globals | initialized, read, write |
| `.bss` | zero-initialized globals and runtime space | uninitialized, read, write |
| `.pdata` | `RUNTIME_FUNCTION` entries | initialized, read |
| `.xdata` | unwind information | initialized, read |

A Coda linker or binding reads the `.codaabi` section of every input object
and rejects a mismatch in the internal ABI version, wire version, target
descriptor digest, or ABI extension flags with V718. The `.codaabiext`
section carries the ABI extension records; a missing, malformed, or mismatched
extension is rejected with V735. The linker does not silently merge objects
with different feature sets; an unguarded cross-feature link is rejected with
V732.

The static image has no `.reloc` section. The dynamic image emits `.reloc` and
sets `IMAGE_DLLCHARACTERISTICS_DYNAMIC_BASE` when its relocation model is
`dynamic` and it can be relocated. The data directories used are the import
directory (index 1), the exception directory (index 3), the IAT (index 12),
the export directory (index 0) for a dynamic export, the debug directory
(index 6) for CodeView debug, the TLS directory (index 9) for TLS, and the
base relocation directory (index 5) for a dynamic image. The resource
directory, certificate directory, architecture directory, global pointer
directory, load config directory, bound import directory, delay import
directory, CLR runtime directory, and the reserved directory (index 15) are
zero unless a later v1 rule requires them. A module with `coda.v1.gc` emits
`.coda_gc`; a module with `coda.v1.debug` emits CodeView `.debug$S` and
`.debug$T` and an `IMAGE_DEBUG_DIRECTORY` entry; a module with
`coda.v1.feature_dispatch` records its variants in the feature-dispatch ABI
extension.

The entry stub is the `AddressOfEntryPoint`. It calls `coda_entry` with
the physical signature `() -> i32` and then calls the imported
`ExitProcess` with the returned status. The PE image imports
`ExitProcess` from `KERNEL32.dll`; the import is a platform entry stub
import, not a Coda import. A module that declares its own `ExitProcess`
import uses that import. The entry stub is not a Coda symbol and is not
exported. A PE image that is linked with the C runtime may instead use a
generated `mainCRTStartup` wrapper that calls `coda_entry` and returns;
the self-contained image uses the `ExitProcess` wrapper.

The import directory contains one `IMAGE_IMPORT_DESCRIPTOR` per imported
DLL. Each descriptor has `OriginalFirstThunk`, `TimeDateStamp`,
`ForwarderChain`, `Name`, and `FirstThunk`. The original thunk table and
the IAT contain 64-bit thunks with the high bit clear for an ordinal or a
RVA to a hint/name entry. The hint/name entry is a 16-bit hint followed by
a zero-terminated ASCII name, aligned to an even boundary. The import
directory is terminated by a zero descriptor. The IAT is writable during
load and read-only afterward; the `.rdata` section contains the import
descriptors and hint/name entries, and the IAT is in `.rdata` with the
`IMAGE_SCN_MEM_READ` permission.

The exception directory contains a `.pdata` array of 12-byte
`RUNTIME_FUNCTION` records:

| Offset | Field | Type |
| ---: | --- | --- |
| 0 | `BeginAddress` | u32 RVA |
| 4 | `EndAddress` | u32 RVA |
| 8 | `UnwindInfoAddress` | u32 RVA or packed unwind data |

The records are sorted by ascending `BeginAddress`. A leaf function may
have no `.pdata` entry. A non-leaf function has one `.pdata` entry and one
`.xdata` entry. On x86_64 the `.xdata` entry is an `UNWIND_INFO` header
with version 1, flags 0, the prologue size, the count of unwind codes, the
frame register and offset, and the unwind codes. The writer uses
`UWOP_PUSH_NONVOL` for a saved callee-saved register, `UWOP_ALLOC_SMALL`
or `UWOP_ALLOC_LARGE` for a stack allocation, `UWOP_SET_FPREG` for a frame
pointer, `UWOP_SAVE_NONVOL` or `UWOP_SAVE_NONVOL_FAR` for a saved
register, and `UWOP_SPILL_NONVOL` for a spill. The codes are in reverse
prologue order. The writer emits a chained unwind entry only when a function
has a Coda exception handler; a module with `coda.v1.exceptions` emits the
scope table and handler, and a module without exceptions emits no handler.

On AArch64 the `.xdata` entry uses the Windows ARM64 unwind format. A
function with a simple prologue uses the packed unwind form: the
`UnwindInfoAddress` low bits select the packed format, and the packed word
encodes the function length, the frame size, the saved register count,
and the frame pointer and link register flags. A function with a complex
prologue uses the unpacked form: a header with version, flags, prologue
size, code count, frame register, and frame offset, followed by the
unwind codes for the prologue. The writer emits the packed form when the
prologue fits the packed encoding and the unpacked form otherwise. The
`RUNTIME_FUNCTION` records and the unwind codes are deterministic.

### 6.5 Windows calling conventions

The `win64` convention on `x86_64-pc-windows-msvc` is the Microsoft x64
ABI defined in [abi-and-calling-convention.md](abi-and-calling-convention.md)
section 5.4. The integer argument registers are `RCX`, `RDX`, `R8`, and
`R9`; the floating-point argument registers are `XMM0` through `XMM3`. The
integer result register is `RAX`; the floating-point result register is
`XMM0`. The callee-saved registers are `RBX`, `RBP`, `RDI`, `RSI`, `RSP`,
`R12` through `R15`, and `XMM6` through `XMM15`. The caller reserves 32
bytes of shadow space immediately above the return address. The stack is
16-byte aligned before a call and is 8 modulo 16 at entry. There is no red
zone. An aggregate of size 1, 2, 4, or 8 bytes is passed as an integer in
the next integer register; a larger aggregate is passed by pointer in the
next integer register. A result of size 1, 2, 4, or 8 bytes is returned
in `RAX`; a larger result uses the hidden result pointer in `RCX`. A
scalar `f32` or `f64` result is returned in `XMM0`.

The `win64` convention on `aarch64-pc-windows-msvc` uses the Windows
ARM64 ABI. The integer argument registers are `X0` through `X7`; the
floating-point argument registers are `V0` through `V7`. The result
registers are `X0` and `X1`, and `V0` through `V3` for a homogeneous
floating-point aggregate. The callee-saved registers are `X19` through
`X28`, `X29`, `X30`, `SP`, and the low 64 bits of `V8` through `V15`.
`X18` is reserved. `SP` is 16-byte aligned at all times. There is no
shadow space and no red zone. An aggregate of size 1, 2, 4, or 8 bytes is
passed as an integer in the next integer register; a larger aggregate is
passed by pointer. A homogeneous floating-point aggregate of one through
four members of the same `f32` or `f64` type is passed in `V0` through
`V3` and returned in `V0` through `V3`. A result larger than 8 bytes uses
the hidden result pointer in `X8`. The Windows ARM64 ABI has no varargs in
the Coda profile; a module with `coda.v1.exceptions` uses the Windows ARM64
SEH scope table and handler of `abi-and-calling-convention.md` section 13.

The internal `coda` convention uses the register assignment of
[abi-and-calling-convention.md](abi-and-calling-convention.md) section 4.
On Windows x64, the internal convention reserves the same integer and
float lanes as the platform convention but does not use the shadow space
for an internal call. On Windows ARM64, the internal convention uses
`X0` through `X7` and `V0` through `V7` and does not use the platform's
`X18` or `X8` for scalar lanes. The hidden result pointer for the
internal convention is the first integer argument lane.

The `.pdata` and `.xdata` sections of the PE image are platform stack-unwind
metadata. They let the Windows loader, debugger, and foreign runtime walk a
stack that contains Coda frames. A module with `coda.v1.exceptions` uses the
same sections for its SEH scope tables and Coda exception handlers; a module
without exceptions has no Coda handler. Coda traps are terminal and never
run cleanup; a Coda exception unwinds through the SEH tables and runs its
landing-pad cleanup. The `win64` profile of
[abi-and-calling-convention.md](abi-and-calling-convention.md) section 5.4
defines the Windows x86_64 and Windows ARM64 register, aggregate, stack, and
unwind rules because the closed target table assigns `win64` to both
Windows triples. This file repeats the target-specific object-format and
unwind details.

## 7. Board backend: Thumb-2 and AAPCS32

The board backend emits `thumbv7m-unknown-none-eabi` with `coda.v1.board`.
The target descriptor carries the board block of
[target-descriptor.md](target-descriptor.md) section 2.3. The backend emits
an ELF32 object, an ELF32 executable, a raw flash image, or both, as selected
by `board.output`.

### 7.1 Memory map and startup

The board block fixes `flash_base`, `flash_size`, `ram_base`, `ram_size`,
`stack_top`, `vector_table`, `startup`, `interrupts`, and `output`. The
backend does not infer any of these values from the host. The vector table is
at `vector_table` and contains `interrupts + 16` four-byte entries. Entry 0
is `stack_top`; entry 1 is the address of the startup function; entries 2
through 15 are the ARMv7-M system exception vectors; entries 16 through
`interrupts + 15` are the external interrupt vectors. A vector table entry
that is not supplied by a handler points to the default handler, which traps
with T36.

The reset handler is the Coda function named by `board.startup`. Its Coda
signature is `(state) -> (state)` with effects `{ external, trap }`; its
physical ABI signature is `() -> ()` because calling-convention lowering
erases the state token. The backend emits a generated reset prologue at the
function entry that sets `SP` to `stack_top`, copies the initialized data
image from flash to RAM at `ram_base`, and zeroes the BSS region, then
executes the Coda handler body. The generated epilogue calls `coda_entry`,
stores the returned status in the board status word, and enters the board
halt sequence. The prologue and epilogue are not Coda symbols;
`board.startup` is. An interrupt
handler is an exported function `coda_irq_<n>` with `cc aapcs32`, signature
`() -> ()`, and effects `{ external, trap }`. The handler must not unwind
through the interrupt boundary, suspend, cancel, or allocate from an ambient
heap. A missing handler uses the default handler. The backend validates the
vector table, startup, interrupt count, stack top, and flash and RAM ranges
with V737 or V734 before emission.

### 7.2 AAPCS32 rules

The board uses `aapcs32` as defined in
[abi-and-calling-convention.md](abi-and-calling-convention.md) section 5.5.
Integer arguments use `R0` through `R3`; 64-bit arguments use an even register
pair; a larger argument or aggregate is passed by pointer in the next core
register; the stack is 8-byte aligned at every public interface and every
call. Without `vfp`, floating-point arguments use the core registers; with
`vfp`, `f32` uses `S0` through `S15`, `f64` uses `D0` through `D7`, and
homogeneous floating-point aggregates use the VFP registers. Results use
`R0`, `R0:R1`, `S0`/`D0` with `vfp`, or a hidden result pointer in `R0` for a
result larger than 4 bytes. The callee-saved registers are `R4` through
`R11`, `SP`, and `D8` through `D15` with `vfp`; `R13` is `SP`, `R14` is `LR`,
and `R15` is `PC`. The backend uses a frame pointer for functions with dynamic
frames. The board has no red zone, no thread-local storage, no dynamic
linker, no heap allocator assumed by the ABI, and no ambient runtime.

The board supports `coda.v1.exceptions` with the `board` unwind model and
`coda.v1.gc` with the `manual` GC model. The exception tables are
`.ARM.exidx` and `.ARM.extab` with the AAPCS32 personality entry points. The
GC metadata is emitted in `.coda.gc`. The debug model is `dwarf`; the debug
sections are non-loaded. A board module with `coda.v1.feature_dispatch`
records its variants in the feature-dispatch ABI extension and reads the
runtime feature mask from the board block, an immutable global, or a
compile-time constant.

### 7.3 ELF32 and raw flash output

The ELF32 object has the ELF32 header, sections, symbols, and RELA
relocations for the code, read-only data, initialized data, BSS, ABI record,
ABI extension records, unwind tables, GC metadata, and debug sections. The
ELF32 executable uses the board memory map and the reset handler. The raw
flash image starts with the vector table at offset zero, followed by a
64-byte `coda_flash_header` aligned to 16 bytes, followed by the code and
read-only data, followed by the initialized data image. The flash header
contains the magic `CODAFLSH`, version 1, the 42-byte ABI version record, the
entry address, the initialized data load address and size, the BSS start and
size, the board identity, and the ABI extension table. The raw flash image has no ELF header, no
program headers, and no relocations. The ELF32 output carries the same code,
data, vector table, and ABI record in an ELF32 container.

The board backend is freestanding. A board module has no imports, no address
space 6, no heap or arena allocation, no trace instruction, and no dynamic
loader. The board runtime provides any external function that the module
does not define; the module itself has no imports. The board startup and
vector table are generated by the backend, not by a Coda symbol.

## 8. Target descriptors for the v1 Mach-O, PE/COFF, and board profiles

The v1 target descriptors are fixed by the complete v1 target set. The
following table is the descriptor content that the v1 backends accept. The
v1 reader accepts these triples and validates the rest of the descriptor.

| Field | Darwin x86_64 | Darwin AArch64 | Windows x86_64 | Windows AArch64 | Board |
| --- | --- | --- | --- | --- | --- |
| `triple` | `x86_64-apple-darwin` | `aarch64-apple-darwin` | `x86_64-pc-windows-msvc` | `aarch64-pc-windows-msvc` | `thumbv7m-unknown-none-eabi` |
| `endian` | little | little | little | little | little |
| `pointer_width` | 64 | 64 | 64 | 64 | 32 |
| `features` | x86_64 set | AArch64 set | x86_64 set | AArch64 set | Thumb-2 set |
| `address_spaces` | 0 through 7 | 0 through 7 | 0 through 7 | 0 through 7 | 0, 1, 2, 3, 4, 5, 7 |
| `calling_conventions` | `coda`, `c`, `sysv64` | `coda`, `c`, `aapcs64` | `coda`, `c`, `win64` | `coda`, `c`, `win64` | `coda`, `c`, `aapcs32` |
| `stack_alignment` | 16 | 16 | 16 | 16 | 8 |
| `max_alignment` | 64 | 16 | 64 | 16 | 8 |
| `object_format` | `macho64` | `macho64` | `coff64` | `coff64` | `elf32` |
| `reloc_model` | `static`, `pic`, `pie`, `dynamic` | `static`, `pic`, `pie`, `dynamic` | `static`, `pic`, `dynamic` | `static`, `pic`, `dynamic` | `static` |
| `code_model` | `small` | `small` | `small` | `small` | `small` |
| `freestanding` | false | false | false | false | true |
| `dynamic_linking` | `both` | `both` | `both` | `both` | `none` |
| `unwind_model` | `itanium` | `itanium` | `seh` | `seh` | `board` |
| `gc_model` | `tracing` | `tracing` | `tracing` | `tracing` | `manual` |
| `debug_model` | `dwarf` | `dwarf` | `codeview` | `codeview` | `dwarf` |
| `feature_dispatch` | `function` | `function` | `function` | `function` | `function` |
| `wasm_profile` | absent | absent | absent | absent | absent |

The x86_64 feature set is `sse2`, `sse3`, `ssse3`, `sse4.1`, `sse4.2`,
`avx`, `avx2`, `avx512f`, `avx512bw`, `avx512dq`, `avx512vl`, `bmi1`,
`bmi2`, `popcnt`, `lzcnt`, `fma`, and `cx16`. The AArch64 feature set is
`neon`, `sve`, `sve2`, `crc`, `crypto`, `fp16`, `dotprod`, `lse`, and
`pauth`. The Thumb-2 feature set is `thumb2`, `vfp`, `dsp`, and `hwdiv`. The
baseline features are `sse2` on x86-64, `neon` on AArch64, and `thumb2` on
the board. A descriptor that does not declare the baseline is rejected with
V712. A descriptor with a feature outside the architecture set is rejected
with V703.

The feature requirements for the Coda operations are the same as the v1
requirements:

1. `f16` arithmetic uses a software helper on x86_64 and requires `fp16`
   on AArch64.
2. `fma` requires `fma` and `avx` on x86_64 and is baseline on AArch64.
3. `i128` atomics require `cx16` on x86_64 and are baseline on AArch64.
4. Atomics are baseline on both architectures.
5. Tail calls use a native jump or branch on both architectures.
6. `i128` arithmetic uses two 64-bit lanes; division and remainder use a
   private helper.

## 9. V7xx diagnostics and limits

The v1 Mach-O, PE/COFF, and board backends keep the following V7xx
conditions.

| Condition | Code |
| --- | --- |
| The triple is not in the closed table. | V700 |
| The endianness is not little. | V701 |
| The pointer width is not 64 on Mach-O or PE/COFF, or not 32 on the board. | V702 |
| A target feature is unknown or not in the architecture set. | V703 |
| A calling convention is not supported by the target. | V704 |
| A function, import, export, or entry signature is not representable, an import or export uses `coda`, or the entry signature is wrong. | V705 |
| An operation is not supported, including an unsupported atomic width, a missing allocator, a missing trace sink, or an unsupported component operation. | V706 |
| An address space is not declared or a cast is unsupported. | V707 |
| `stack_alignment` is not 16 on Mach-O or PE/COFF, or not 8 on the board. | V708 |
| A linkage or visibility is not supported by the object format. | V709 |
| A freestanding module has an import or an ambient service. | V710 |
| A construct requires an undeclared target feature. | V711 |
| A target descriptor field is invalid. | V712 |
| A Wasm profile is used on a native target. | V713 |
| The object format does not match the profile. | V714 |
| The relocation model is not allowed for the target. | V715 |
| The code model is not `small`. | V716 |
| A symbol decoration violates the target ABI or collides. | V717 |
| The target ABI profile is inconsistent with the target, or an input object's internal ABI version, wire version, target descriptor digest, or ABI extension flags differ from the consumer. | V718 |
| A layout does not match the target descriptor. | V719 |
| A dynamic import, export, loader, or relocation is not supported. | V722 |
| The unwinding model is not the profile value or an unwind operation is inconsistent with it. | V726 |
| The GC model is not the profile value or a GC operation is inconsistent with it. | V723 |
| The debug model is not the profile value or a debug section is inconsistent with it. | V736 |
| A feature variant, dispatch table, or feature check is invalid. | V725 |
| A board block is missing, malformed, or inconsistent with the board memory map. | V737 |
| A component block is missing, malformed, or inconsistent with the WIT world. | V738 |
| A GC reference, root, barrier, stack map, or safepoint crosses a boundary illegally. | V728 |
| An exception crosses a `nounwind` boundary or an unwind table or landing pad is invalid. | V729 |
| A debug section changes the loadable image or is inconsistent with the debug model. | V731 |
| A link mixes feature variants without a guard or dispatch edge. | V732 |
| A dynamic symbol, import, export, interposition, or version is invalid. | V733 |
| A vector table, startup, or interrupt handler is invalid. | V734 |
| An ABI extension record is missing, malformed, or differs from the consumer. | V735 |

The limits for the v1 backends are:

| Limit | Mach-O | PE/COFF | Board |
| --- | ---: | ---: | ---: |
| Section or segment name bytes | 16 | 8 inline; longer names use the string table | 8 inline; longer names use the string table |
| Sections per object | 65,535 | 65,535 | 65,535 |
| Sections per image | 65,535 | 96 | 96 |
| Symbols per object | 16,777,216 | 16,777,216 | 262,144 |
| Relocations per section | 16,777,216 | 65,535 | 16,777,216 |
| Output image size | 67,108,864 bytes | 67,108,864 bytes | 67,108,864 bytes |
| Page size | 4,096 on x86_64; 16,384 on AArch64 | 4,096 | 4,096 |
| Section alignment | page size | 4,096 | 16 |
| File alignment | 4,096 | 512 | 16 |
| Stack alignment | 16 | 16 | 8 |
| Maximum Coda alignment | 64 on x86_64; 16 on AArch64 | 64 on x86_64; 16 on AArch64 | 8 |

A limit violation is rejected with V815. A relocation overflow, a duplicate
strong symbol, an unresolved symbol, or a section overlap is a link
failure and does not publish an image. The backend must not truncate a
section name, a symbol name, a relocation count, or an image offset.

## 10. Implementation order

The v1 backends are implemented in the following order. Each stage has an
acceptance gate before the next stage starts.

1. **Mach-O x86_64 object writer.** Emit the Mach-O header, the single
   `LC_SEGMENT_64`, the four sections, the symbol table, the string
   table, the `LC_SYMTAB` and `LC_DYSYMTAB` commands, and the
   `LC_BUILD_VERSION` command. Link the object with the system `ld` and
   run a scalar program. Check the object with `otool -l`, `otool -tV`,
   and `nm`. Accept when a scalar add, a global, an external call, and a
   function pointer link and run.
2. **Mach-O AArch64 object writer.** Add the AArch64 section alignment,
   the `BRANCH26`, `PAGE21`, and `PAGEOFF12` relocations, and the mapping
   symbols. Link and run on Apple silicon. Accept when the same scalar,
   global, external call, and function-pointer cases link and run.
3. **Mach-O executable linker.** Add the segment layout, `LC_MAIN`, the
   dyld and libSystem commands, the build version, the deterministic
   UUID, the function starts, the data-in-code entries, and the code
   signature hook. Accept when the self-contained linker produces an
   executable that runs the same cases and matches the system linker's
   observable behavior.
4. **COFF x86_64 object writer.** Emit the COFF header, the core sections
   and the feature-dependent sections, the symbol table, the string table,
   and the `ADDR64`, `ADDR32`,
   `ADDR32NB`, `REL32`, and `SECREL` relocations. Link with the MSVC
   linker or `lld-link` and run a scalar program. Accept when the object
   links and runs with the platform linker.
5. **COFF AArch64 object writer.** Add the AArch64 sections, the
   `BRANCH26`, `PAGEBASE_REL21`, `PAGEOFFSET_12A`, `PAGEOFFSET_12L`, and
   `SECREL` relocations. Link and run on Windows ARM64.
6. **PE x86_64 image.** Add the DOS header, the PE signature, the PE32+
   optional header, the section table, the import table, the exception
   directory, the `.pdata` and `.xdata` sections, the entry stub, and the
   `ExitProcess` import. Accept when the image runs without a CRT and
   exits with the Coda status.
7. **PE AArch64 image.** Add the Windows ARM64 unwind records and the
   AArch64 import thunks. Accept when the image runs without a CRT and
   exits with the Coda status.
8. **Board ELF32 and raw flash.** Emit the vector table, startup, interrupt
   vectors, board memory map, ELF32 object and executable, and raw flash
   header. Accept when the startup initializes memory, calls `coda_entry`,
   and halts with the status on the board memory map.
9. **Dynamic, exception, GC, and debug.** Add the dynamic symbols, dynamic
   relocations, PLT, GOT, stubs, IAT, unwind tables, SEH or Itanium or board
   unwind metadata, GC metadata, debug sections, ABI extension records, and
   feature dispatch metadata for every backend. Accept when each feature
   passes its target validator and the feature-off image is byte-identical
   to the baseline image.
10. **Conformance and differential.** Compare the Mach-O, PE, board, ELF64,
    and Wasm outputs for the same Coda module under the target-specific ABI.
    Test the C ABI in both directions with two u32 arguments, a byte tag and
    a four-byte count, and a padded record. Test the stack alignment,
    callee-saved state, unwind metadata, GC metadata, dynamic symbols, and
    trap protocol. Test every V7xx condition with a negative case.

## 11. Examples

### 11.1 Mach-O x86_64 object

```text
fn @add(%a: i32, %b: i32) -> (i32) cc c effects { } inline normal {
  ^entry(%a: i32, %b: i32):
    %r = add i32 %a, %b
    return %r
}
```

The object has a `__TEXT,__text` section containing `8d 04 37 c3` at
offset zero. The symbol table has `_add`, `N_SECT`, `N_EXT`, section 1,
and value 0. The function has no relocation. The `LC_SEGMENT_64` names
the segment and the five sections; the `LC_SYMTAB` points to the symbol
table and the string table. The `__TEXT,__coda_abi` section holds the
42-byte ABI version record. A call to `_add` from another object uses
`X86_64_RELOC_BRANCH` with `r_symbolnum` equal to the `_add` symbol index,
`r_pcrel` 1, `r_length` 2, and `r_extern` 1.

### 11.2 Mach-O AArch64 object

The same function is `0b 01 00 0b c0 03 5f d6` in `__TEXT,__text`. A
reference to a global in `__DATA,__data` uses `ARM64_RELOC_PAGE21` on the
`ADRP` and `ARM64_RELOC_PAGEOFF12` on the `ADD` or `LDR`. A direct call
uses `ARM64_RELOC_BRANCH26`. A 64-bit pointer in `__DATA,__data` uses
`ARM64_RELOC_UNSIGNED`.

### 11.3 Mach-O executable

The executable has `__PAGEZERO` at 0, `__TEXT` at `0x100000000`,
`__DATA_CONST`, `__DATA`, and `__LINKEDIT`. The `LC_MAIN` entry offset
points to the generated `_main` wrapper. The wrapper calls
`_coda_entry` and returns its `i32` status. The `LC_LOAD_DYLINKER` names
`/usr/lib/dyld`; the `LC_LOAD_DYLIB` names
`/usr/lib/libSystem.B.dylib`. The image is signed with an ad-hoc code
signature when the `sign` option is set.

### 11.4 COFF x86_64 object

The `add` function is in `.text` with the same four bytes. The symbol
table has a file symbol, a `.text` section symbol, and the external
symbol `add`. The `.codaabi` section holds the 42-byte ABI version record.
A call from another object uses `IMAGE_REL_AMD64_REL32`
with the `add` symbol index. A 64-bit pointer in `.data` uses
`IMAGE_REL_AMD64_ADDR64`. A reference to a read-only constant uses
`IMAGE_REL_AMD64_ADDR32NB`.

### 11.5 PE image

The PE image has the DOS header, the PE signature at `0x80`, the COFF
header, the PE32+ optional header, and the section table. The
`AddressOfEntryPoint` points to the entry stub. The stub calls
`coda_entry` and then `ExitProcess` through the IAT. The import directory
names `KERNEL32.dll` and `ExitProcess`. The `.pdata` array has one
`RUNTIME_FUNCTION` for each non-leaf function; the `.xdata` section has
the corresponding `UNWIND_INFO` on x86_64 or the packed or unpacked
ARM64 unwind data. The image has no `.reloc` section and clears
`DYNAMIC_BASE`; it loads at `0x140000000` on x86_64 or `0x180000000` on
AArch64.

### 11.6 Windows ARM64 call

A Coda function with `cc c` and signature `(i32, i32) -> i32` on
`aarch64-pc-windows-msvc` receives its arguments in `W0` and `W1` and
returns in `W0`. A function with an aggregate of size 16 is passed by
pointer in the next integer register; an aggregate of size 8 is passed
as an integer in the next integer register. A result larger than 8 bytes
uses the hidden result pointer in `X8`. The callee saves the callee-saved
registers it uses, keeps `SP` 16-byte aligned, and returns through `X30`.
The `.pdata` and `.xdata` entries describe the prologue for the platform
unwinder.

### 11.7 Descriptor acceptance in v1

A v1 module with `triple "x86_64-apple-darwin"` and an otherwise valid
descriptor is accepted and emitted by the v1 Mach-O backend. A v1 module with
`triple "x86_64-pc-windows-msvc"` is accepted and emitted by the v1 PE/COFF
backend. A v1 module with `triple "thumbv7m-unknown-none-eabi"` is accepted
and emitted by the v1 board backend. The complete descriptor, including the
relocation model, dynamic linking, unwinding, GC, debug, feature dispatch,
and component or board block, is validated by
[target-descriptor.md](target-descriptor.md) before emission.

### 11.8 Board raw flash image

A board module for `thumbv7m-unknown-none-eabi` with `board.output raw_flash`
emits the vector table at `0x08000000`, the reset vector pointing to
`coda_startup`, the 64-byte `coda_flash_header` with the 42-byte ABI version
record, the code and read-only data, and the initialized data image. The
startup sets `SP` to `0x20020000`, copies the data image to `0x20000000`,
zeroes BSS, calls `coda_entry`, and halts with the returned status. An
external interrupt handler `coda_irq_0` is exported with `cc aapcs32` and its
address is written to vector entry 16. The image has no ELF header, no
program headers, no dynamic loader, and no relocation table.
