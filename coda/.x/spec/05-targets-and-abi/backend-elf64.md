# ELF64 backend: x86_64 and AArch64

Status: normative for Wire v1.0. This file defines the ELF64 object and
executable backend for `x86_64-unknown-linux-gnu`,
`aarch64-unknown-linux-gnu`, `x86_64-unknown-none`, and
`aarch64-unknown-none`. It refines the target profiles of
[target-descriptor.md](target-descriptor.md), the physical signatures of
[abi-and-calling-convention.md](abi-and-calling-convention.md), and the
checked-memory obligations of
[memory-model.md](../03-memory-and-effects/memory-model.md). It does not
change Wire v0, the B0 native path, or the current Coda Wasm emitter.

## 1. Scope and output kinds

The backend has four output kinds.

1. **ET_EXEC static process image.** The backend emits a complete
   little-endian ELF64 executable. It contains no interpreter, dynamic
   loader, relocation table, PLT, GOT, TLS segment, exception table, GC
   metadata, debug section, constructor table, destructor table, libc, CRT,
   or host linker input unless the corresponding v1 feature is declared. The
   image is produced entirely by the backend's own static linker.
2. **ET_REL relocatable object.** The backend emits a little-endian ELF64
   object with sections, symbols, and RELA relocations. The object has no
   program headers and no entry point. The backend's static linker or a
   compatible system linker resolves it.
3. **ET_EXEC or ET_DYN dynamic image.** The backend emits a dynamic executable
   or position-independent image with the dynamic symbol table, dynamic
   relocations, PLT, GOT, interpreter, `DT_NEEDED` entries, and the ABI note
   required by the selected relocation model. The image is produced by the
   backend's own dynamic linker or by a compatible system linker.
4. **ET_DYN shared object.** The backend emits a position-independent shared
   object with dynamic symbols, dynamic relocations, and the ABI note. It has
   no entry point.

The v1 relocation models are `static`, `pic`, `pie`, and `dynamic`. A
descriptor with a relocation model not allowed for its profile is rejected
with V715. A descriptor with `code_model large` is rejected with V716. The
static model emits no position-independent code, no GOT-relative sequence, and
no dynamic relocation. The `pic`, `pie`, and `dynamic` models emit the
position-independent sequences, GOT and PLT data, dynamic symbols, dynamic
relocations, and loader data required by the model. A reference to a symbol
that the static link cannot resolve is a link error; a reference to a dynamic
symbol is resolved by the loader at load time.

The target features are the closed sets of
[target-descriptor.md](target-descriptor.md) section 6. The x86_64 baseline
is `sse2`; the AArch64 baseline is `neon`. A module that uses an instruction
requiring a feature that the descriptor does not declare is rejected with
V711. A feature that is declared but not implemented by this backend is
accepted only when no v1 instruction requires it; a use that requires it is
rejected with V706.

The backend never adds an allocator, trace sink, libc call, or external
runtime call. A module that uses `alloc` with kind `heap` or `arena` must
declare a conforming allocator import with the `alloc` effect. A module that
uses `trace` must declare a conforming trace import with the `trace` effect.
A module that does not declare the import is rejected with V706. The
generated checked-memory sequences, trap sink, and entry stub are private
code in the image; they are not calls into a language runtime.

The backend emits a TLS segment, TLS symbols, and TLS relocations when
`coda.v1.tls` is declared and address space 6 is declared. The hosted profiles
`x86_64-unknown-linux-gnu` and `aarch64-unknown-linux-gnu` use the target TLS
model: the thread pointer register, the TLS block layout, the initialization
sequence, and the general-dynamic, initial-exec, local-exec, or local-dynamic
TLS relocations required by the module. A module that uses address space 6
without `coda.v1.tls` is rejected with V116 or V707. A freestanding profile
does not declare address space 6 and rejects a TLS use with V707.

The backend emits `.eh_frame`, `.gcc_except_table`, and the Coda personality
references when `coda.v1.exceptions` is declared and the unwind model is
`itanium`. It emits `.coda.gc` when `coda.v1.gc` is declared. It emits
`.coda.abi.ext` when an ABI extension record is present. It emits the DWARF
debug sections when `coda.v1.debug` is declared and the debug option is
enabled. A feature that is declared but not used emits no corresponding
section.

## 2. ELF64 header and program headers

All integers are little-endian. The ELF identification bytes are
`7f 45 4c 46` followed by `ELFCLASS64` (2), `ELFDATA2LSB` (1),
`EV_CURRENT` (1), `ELFOSABI_SYSV` (0), and eight zero bytes of ABI version
and padding. The header is 64 bytes.

| Field | ET_EXEC/ET_DYN value | ET_REL value |
| --- | --- | --- |
| `e_type` | `ET_EXEC` (2) or `ET_DYN` (3) | `ET_REL` (1) |
| `e_machine` | `EM_X86_64` (62) or `EM_AARCH64` (183) | same |
| `e_version` | 1 | 1 |
| `e_entry` | virtual address of the entry stub | 0 |
| `e_phoff` | 64 | 0 |
| `e_shoff` | 0, or offset of the section header table when debug or ABI extension sections are present | offset of the section header table, aligned to 8 |
| `e_flags` | 0 | 0 |
| `e_ehsize` | 64 | 64 |
| `e_phentsize` | 56 | 0 |
| `e_phnum` | 3 for a static image, or the number required by the dynamic, TLS, exception, and ABI note segments | 0 |
| `e_shentsize` | 0, or 64 when a section header table is present | 64 |
| `e_shnum` | 0, or the section count when a section header table is present | the section count |
| `e_shstrndx` | 0, or the `.shstrtab` index when a section header table is present | index of `.shstrtab` |

An ET_EXEC image without debug or ABI extension sections has no section header
table. This matches the existing B0 Linux x86-64 image, which also sets
`e_shoff`, `e_shnum`, and `e_shstrndx` to zero. An image that carries
non-allocatable debug or ABI extension sections has a section header table for
those sections; the loadable image is unchanged. Symbol and section metadata
for an executable may also be carried in the optional LYRA artifact sections
of [versioning-and-security.md](../06-sessions-and-ops/versioning-and-security.md);
the executable itself remains the loadable image.

The static ET_EXEC program header table contains three entries of 56 bytes: an
`RX` load segment, an `RW` load segment, and `PT_GNU_STACK`. A dynamic image
adds `PT_INTERP` and `PT_DYNAMIC`; a module with TLS adds `PT_TLS`; a module
with exceptions adds `PT_GNU_EH_FRAME`; every loadable image with the ABI
record adds a `PT_NOTE` note named `Coda ABI`. The additional entries use the
following fixed order: the `PT_NOTE` Coda ABI note, `PT_INTERP`, `PT_DYNAMIC`,
`PT_TLS`, `PT_GNU_EH_FRAME`, the load segments, and `PT_GNU_STACK`. The
static image retains its three entries when none of the additional features is
declared.

| Entry | `p_type` | `p_flags` | `p_offset` | `p_vaddr` | `p_filesz` | `p_memsz` | `p_align` |
| ---: | --- | --- | ---: | ---: | ---: | ---: | ---: |
| 0 | `PT_LOAD` (1) | `PF_R\|PF_X` (5) | 0 | `0x400000` | RX file length | RX file length | 4096 |
| 1 | `PT_LOAD` (1) | `PF_R\|PF_W` (6) | aligned RX file end | `0x1000000` | runtime block plus `.data` and checked-memory state file bytes | RW memory length | 4096 |
| 2 | `PT_GNU_STACK` (`0x6474e551`) | `PF_R\|PF_W` (6) | 0 | 0 | 0 | 0 | 4096 |

`PT_GNU_STACK` is writable and non-executable. The image has no `PT_PHDR`,
`PT_GNU_RELRO`, `PT_GNU_PROPERTY`, or `PT_ARM_EXIDX`. It has `PT_INTERP` and
`PT_DYNAMIC` only in the dynamic model, `PT_TLS` only when TLS is declared,
`PT_GNU_EH_FRAME` only when exceptions are declared, and `PT_NOTE` for the
Coda ABI record in every loadable image that carries the record. `p_paddr`
equals `p_vaddr`. Every loadable segment satisfies `p_vaddr mod 4096 =
p_offset mod 4096`. The first segment maps the file from offset zero, so the
ELF header and the program headers are part of the RX mapping.

The B0 Linux prototype's RW segment has `p_filesz` zero and `p_memsz`
1,081,344 because its storage is zero-filled. A Coda image has an
initialized 64-byte runtime block at `0x1000000` and therefore has
`p_filesz` of at least 64 bytes; its `.data` file bytes follow the runtime
block at `0x1000040`. The RW `p_offset` is the aligned end of the RX file
bytes, and `p_filesz` is the runtime block plus the `.data` and
checked-memory state bytes. The
state block, records, provenance, and bitmap are initialized static data and
are part of `p_filesz`. The `.bss` and stacks are part of `p_memsz` and are
zero-filled.

The default image base is `0x400000` and the default RW base is `0x1000000`,
the same bases as the B0 Linux x86-64 prototype. The first 0x120 bytes of
the static image are reserved for the ELF header, the three program headers,
and alignment padding. The entry stub begins at `0x400120` in the static
default image. A dynamic image reserves the space for its additional program
headers, interpreter path, dynamic section, and ABI note before the entry
stub and records the final entry in the header and the LYRA metadata. The B0 prototype
uses the same `0x400120` entry address. The B0 prototype's RW reservation of
1 MiB plus two 4,096-word stacks is the minimum RW reservation for a module
whose checked-memory state fits in the 1 MiB data area: 1,081,344 bytes. A
Coda image whose state region, `.data`, `.bss`, runtime block, and stacks
exceed that reservation grows the RW `p_memsz`; the stacks remain at the top
of the RW segment and the entry stub uses link-time constants. The minimum
image therefore has the same segment bases, stack sizes, and entry address
as the B0 prototype.

The backend emits an executable only when the module exports
`coda_entry` with the physical signature `() -> i32` and an external
convention. The entry stub calls `coda_entry`, receives the `i32` status,
and exits with that status. On Linux it uses `exit_group`; on
`*-unknown-none` it executes the target halt sequence after placing the
status in the runtime block. A missing or wrong entry is rejected with
V705 before emission. The stub itself is not a Coda symbol and is not
exported.

## 3. Sections of a relocatable object

An ET_REL object has the core sections in the following order. Every core
section is present, including an empty section; this makes the object
deterministic and removes conditional section indices. Feature-dependent
sections follow the core sections in the fixed order given after the table.

| Index | Name | Type | Flags | Alignment | Entry size | Link | Info |
| ---: | --- | --- | --- | ---: | ---: | --- | --- |
| 0 | empty | `SHT_NULL` (0) | 0 | 0 | 0 | 0 | 0 |
| 1 | `.text` | `SHT_PROGBITS` (1) | `SHF_ALLOC\|SHF_EXECINSTR` (6) | 16 | 0 | 0 | 0 |
| 2 | `.rodata` | `SHT_PROGBITS` (1) | `SHF_ALLOC` (2) | 16 | 0 | 0 | 0 |
| 3 | `.data` | `SHT_PROGBITS` (1) | `SHF_ALLOC\|SHF_WRITE` (3) | 16 | 0 | 0 | 0 |
| 4 | `.bss` | `SHT_NOBITS` (8) | `SHF_ALLOC\|SHF_WRITE` (3) | 16 | 0 | 0 | 0 |
| 5 | `.symtab` | `SHT_SYMTAB` (2) | 0 | 8 | 24 | `.strtab` | first non-local symbol |
| 6 | `.strtab` | `SHT_STRTAB` (3) | 0 | 1 | 0 | 0 | 0 |
| 7 | `.shstrtab` | `SHT_STRTAB` (3) | 0 | 1 | 0 | 0 | 0 |
| 8 | `.rela.text` | `SHT_RELA` (4) | `SHF_INFO_LINK` (64) | 8 | 24 | `.symtab` | `.text` |
| 9 | `.rela.rodata` | `SHT_RELA` (4) | `SHF_INFO_LINK` (64) | 8 | 24 | `.symtab` | `.rodata` |
| 10 | `.rela.data` | `SHT_RELA` (4) | `SHF_INFO_LINK` (64) | 8 | 24 | `.symtab` | `.data` |
| 11 | `.coda.abi` | `SHT_PROGBITS` (1) | 0 | 1 | 0 | 0 | 0 |
| 12 | `.note.GNU-stack` | `SHT_PROGBITS` (1) | 0 | 1 | 0 | 0 | 0 |

The `.note.GNU-stack` section has size zero and flags zero, so the linked
stack is non-executable. The backend does not emit `.init_array`,
`.fini_array`, `.ctors`, `.dtors`, `.init`, `.fini`, `.preinit_array`,
`.comment`, `.note.gnu.build-id`, `.zdebug_*`, `.group`, `.llvm_addrsig`,
`.ARM.attributes`, or a `.data.rel.ro` section unless a later v1 rule
requires it. Feature-dependent sections follow the core sections in this
order: `.eh_frame`, `.gcc_except_table` (exceptions); `.tdata`, `.tbss`,
`.rela.tdata`, `.rela.tbss` (TLS); `.coda.gc` (GC); `.coda.abi.ext` (ABI
extension records); `.coda.debug` and the DWARF `.debug_*` sections (debug);
and, for a dynamic model, `.dynsym`, `.dynstr`, `.hash` or `.gnu.hash`,
`.dynamic`, `.rela.dyn`, `.rela.plt`, `.plt`, `.got`, `.got.plt`, and `.interp`.
A section that the module's feature set does not require is not emitted.

The `.coda.abi` section contains the 42-byte ABI version record of
`abi-and-calling-convention.md` section 2.1: the ASCII magic `CABI`, the
record format version, the internal ABI version, the wire version, the
SHA-256 of the canonical target descriptor identity sequence, and the
16-bit ABI extension flags. It is not allocated and is not part of the loaded
image. The linker reads it from every input object and rejects a mismatch
before resolving symbols. The `.coda.abi.ext` section carries the extension
records of `abi-and-calling-convention.md` section 2.2; the linker checks
their types, lengths, and digests with V735.

In an ET_REL object, the runtime block, state block, records, provenance,
and bitmap are emitted in `.data` and `.bss`; the fixed layout of section 6
is produced by the linker. The object does not fix the runtime block at
`0x1000000`; the relocation entries in `.rela.data` name the symbols that
the linker resolves.

The AArch64 writer adds local mapping symbols to `.text` as required by the
AArch64 ELF ABI: a `$x` symbol at offset zero and a `$d` symbol at each
transition from instruction bytes to literal data. The backend uses no
literal pools, so the only mapping symbol is `$x` at offset zero. The
x86_64 writer emits no mapping symbols. Mapping symbols are local
`STT_NOTYPE` symbols and do not occupy public names.

Section data is aligned to the section alignment. Section header table
entries are 64 bytes. The section header table is placed after the last
section data and is aligned to 8. Section offsets are assigned in section
index order with the alignment of each section; the file has no padding
between the end of one section and the alignment padding of the next.

## 4. Symbol table

Each `.symtab` entry is 24 bytes:

| Offset | Field | Type |
| ---: | --- | --- |
| 0 | `st_name` | u32 offset into `.strtab` |
| 4 | `st_info` | u8: `(bind << 4) \| type` |
| 5 | `st_other` | u8: visibility in the low two bits |
| 6 | `st_shndx` | u16 section index |
| 8 | `st_value` | u64 section offset in ET_REL, virtual address in ET_EXEC |
| 16 | `st_size` | u64 size in bytes |

The symbol table order is fixed:

1. Symbol zero is the null symbol.
2. Symbol one is an `STT_FILE` symbol whose name is the module name.
3. Local symbols follow in declaration order. This includes local
   functions, local globals, section symbols, mapping symbols, and the
   generated trap or entry symbols that are local to the object.
4. Global and weak symbols follow in declaration order. This includes
   exported functions, exported globals, external definitions, and
   undefined imports.

Only globals carry Coda linkage and visibility; a function is module-internal
unless it is exported, and an exported function is external with default
visibility. The `st_info` mapping is:

| Coda linkage or kind | ELF binding | ELF type | Visibility |
| --- | --- | --- | --- |
| function definition | `STB_LOCAL` for a module-internal function (including `cc coda`); `STB_GLOBAL` for an exported function | `STT_FUNC` | `STV_DEFAULT` for an exported function, `STV_HIDDEN` for a module-internal function |
| global definition | `STB_LOCAL` for `private` or `internal`; `STB_GLOBAL` for `external`; `STB_WEAK` for `weak` or `linkonce` | `STT_OBJECT` | `STV_HIDDEN` for `private`, `STV_INTERNAL` for `internal`, `STV_PROTECTED` for `protected`, `STV_DEFAULT` for `default` |
| import | `STB_GLOBAL` | `STT_NOTYPE` for a data symbol, `STT_FUNC` for a function | `STV_DEFAULT` |
| section symbol | `STB_LOCAL` | `STT_SECTION` | `STV_DEFAULT` |
| file symbol | `STB_LOCAL` | `STT_FILE` | `STV_DEFAULT` |
| mapping symbol | `STB_LOCAL` | `STT_NOTYPE` | `STV_DEFAULT` |

`SHN_UNDEF` (0) is used for imports and dynamic imports. `SHN_ABS` (`0xfff1`)
is used for absolute constants. `SHN_COMMON` (`0xfff2`) is not used; a common
symbol is rejected with V709. `STT_TLS` is used only when `coda.v1.tls` and
address space 6 are declared; otherwise a TLS symbol is rejected with V709 or
V717. `STT_GNU_IFUNC` is rejected with V709 or V717. A dynamic symbol has a
`STB_GLOBAL`, `STB_WEAK`, or `STB_LOCAL` binding and a version when the
profile supports symbol versioning. A symbol whose name is not representable
in the target's C identifier rules, or whose decoration collides with another
symbol, is rejected with V717.

ELF64 uses the symbol name unchanged. There is no leading underscore on
Linux x86_64 or Linux AArch64. An external C symbol `ly_change` is the ELF
symbol `ly_change`. A Coda function with `cc coda` is internal and has no
public symbol; its symbol is local and its name is the Coda identifier
unless that name collides with a public symbol, in which case the writer
uses a local name with the prefix `.Lcoda.`. The entry symbol is the public
symbol `coda_entry` with `STB_GLOBAL`, `STT_FUNC`, and `STV_DEFAULT`.
The reserved runtime symbol `__coda_runtime` is not a Coda symbol; a module
symbol with that name is rejected with V717. The reserved trap record is at
offset zero of that runtime symbol.

For a function, `st_size` is the number of bytes from the function entry to
the byte after its last instruction, including the prologue, epilogue, and
any private trap sequence. For a global, `st_size` is the Coda type size in
bytes. For an import, `st_value` and `st_size` are zero. For a section
symbol, `st_value` is zero and `st_size` is the section size.

The `.strtab` starts with a zero byte. Every name is stored once; equal
names share one offset. The `.shstrtab` starts with a zero byte and contains
the section names. Section names are stored in section index order.

## 5. Relocations

Every relocation section is `SHT_RELA` with 24-byte entries:

| Offset | Field | Type |
| ---: | --- | --- |
| 0 | `r_offset` | u64 offset within the target section |
| 8 | `r_info` | u64: `(symbol_index << 32) \| type` |
| 16 | `r_addend` | i64 addend |

The relocation sections are `.rela.text`, `.rela.rodata`, and `.rela.data`.
`.bss` has no file bytes and no relocation section. Relocation entries are
ordered by ascending `r_offset`; entries at the same offset are ordered by
ascending symbol index and then by ascending type. The linker applies
relocations in this order.

### 5.1 x86_64 relocations

The x86_64 writer emits the following relocation types.

| Number | Name | Value | Emitted use |
| ---: | --- | --- | --- |
| 0 | `R_X86_64_NONE` | 0 | No operation; used only as a padding entry |
| 1 | `R_X86_64_64` | `S + A` | Absolute 64-bit address in `.rodata` or `.data`, including function pointers and `addr_of` of a global |
| 2 | `R_X86_64_PC32` | `S + A - P` | RIP-relative data reference, local branch, and PC-relative address of a local symbol |
| 4 | `R_X86_64_PLT32` | `L + A - P` | Direct call or jump to an external, weak, or linkonce symbol; `L` is the resolved symbol in a static link and the PLT entry in a dynamic link |
| 10 | `R_X86_64_32` | `S + A` | Absolute 32-bit address in the small code model |
| 11 | `R_X86_64_32S` | `S + A` | Sign-extended absolute 32-bit address in the small code model |
| 24 | `R_X86_64_PC64` | `S + A - P` | 64-bit PC-relative address in a table |
| 9 | `R_X86_64_GOTPCREL` | `G + GOT + A - P` | Dynamic or interposable symbol reference through the GOT |
| 42 | `R_X86_64_REX_GOTPCRELX` | `G + GOT + A - P` | Relaxable GOT reference for a dynamic symbol |
| 6 | `R_X86_64_GLOB_DAT` | `S` | Dynamic symbol address in the GOT |
| 7 | `R_X86_64_JUMP_SLOT` | `S` | PLT lazy-binding slot |
| 8 | `R_X86_64_RELATIVE` | `B + A` | Base-relative dynamic relocation |
| 37 | `R_X86_64_IRELATIVE` | `B + A` | Indirect relative dynamic relocation |
| 19 | `R_X86_64_TLSGD` | TLS general-dynamic model | TLS general-dynamic relocation |
| 20 | `R_X86_64_TLSLD` | TLS local-dynamic model | TLS local-dynamic relocation |
| 22 | `R_X86_64_DTPOFF64` | TLS dynamic offset | TLS dynamic offset |
| 23 | `R_X86_64_TPOFF64` | TLS thread offset | TLS thread offset |

The `static` model emits none of the GOT, PLT, dynamic, or TLS relocations.
The `pic`, `pie`, and `dynamic` models emit the GOT and PLT relocations and
the dynamic relocations required by the dynamic symbol table; a module with
`coda.v1.tls` emits the TLS relocations of its selected TLS model. The backend
never emits `R_X86_64_32PLT`, `R_X86_64_PLTOFF64`, `R_X86_64_COPY`,
`R_X86_64_SIZE32`, or `R_X86_64_SIZE64` unless a later v1 rule requires it.
The linker accepts `R_X86_64_8` (14), `R_X86_64_PC8` (15), `R_X86_64_16` (12),
and `R_X86_64_PC16` (13) in an input object and resolves them, but the Coda
writer emits no 8-bit or 16-bit address relocation because Coda has no
8-bit or 16-bit address-sized value. A relocation outside the accepted set
is rejected with V706.

Range checks are performed by the linker. `R_X86_64_PC32` and
`R_X86_64_PLT32` require the signed 32-bit range. `R_X86_64_32` requires
the unsigned 32-bit range. `R_X86_64_32S` requires the signed 32-bit
range. `R_X86_64_PC64` and `R_X86_64_64` accept the full 64-bit range. A
relocation whose value does not fit is a link error; the image is not
published with a truncated value.

The code model is small and the image size limit is 64 MiB, so a
PC-relative reference inside the image is always in range. An external
symbol that is linked at an address more than 2 GiB away from the
reference cannot be reached with `R_X86_64_PC32` or `R_X86_64_PLT32`; the
linker rejects the link and does not create a veneer. A module that needs
such a symbol must be linked at a compatible address or split into a
different image.

### 5.2 AArch64 relocations

The AArch64 writer emits the following relocation types.

| Number | Name | Value | Emitted use |
| ---: | --- | --- | --- |
| 0 | `R_AARCH64_NONE` | 0 | No operation; used only as a padding entry |
| 257 | `R_AARCH64_ABS64` | `S + A` | Absolute 64-bit address in `.rodata` or `.data` |
| 258 | `R_AARCH64_ABS32` | `S + A` | Absolute 32-bit address in a table |
| 259 | `R_AARCH64_ABS16` | `S + A` | Absolute 16-bit address in a table |
| 260 | `R_AARCH64_PREL64` | `S + A - P` | 64-bit PC-relative address |
| 261 | `R_AARCH64_PREL32` | `S + A - P` | 32-bit PC-relative address |
| 262 | `R_AARCH64_PREL16` | `S + A - P` | 16-bit PC-relative address |
| 263 | `R_AARCH64_MOVW_UABS_G0` | bits 0..15 of `S + A` | Checked low 16-bit chunk of an absolute address |
| 264 | `R_AARCH64_MOVW_UABS_G0_NC` | bits 0..15 of `S + A` | Unchecked low 16-bit chunk |
| 265 | `R_AARCH64_MOVW_UABS_G1` | bits 16..31 of `S + A` | Checked second 16-bit chunk |
| 266 | `R_AARCH64_MOVW_UABS_G1_NC` | bits 16..31 of `S + A` | Unchecked second 16-bit chunk |
| 267 | `R_AARCH64_MOVW_UABS_G2` | bits 32..47 of `S + A` | Checked third 16-bit chunk |
| 268 | `R_AARCH64_MOVW_UABS_G2_NC` | bits 32..47 of `S + A` | Unchecked third 16-bit chunk |
| 269 | `R_AARCH64_MOVW_UABS_G3` | bits 48..63 of `S + A` | High 16-bit chunk |
| 270 | `R_AARCH64_MOVW_SABS_G0` | signed low 16-bit chunk | Signed absolute address materialization |
| 271 | `R_AARCH64_MOVW_SABS_G1` | signed second chunk | Signed absolute address materialization |
| 272 | `R_AARCH64_MOVW_SABS_G2` | signed third chunk | Signed absolute address materialization |
| 274 | `R_AARCH64_ADR_PREL_LO21` | `S + A - P` | `ADR` to a local symbol within +/-1 MiB |
| 275 | `R_AARCH64_ADR_PREL_PG_HI21` | page-relative high 21 bits | `ADRP` for a local or external symbol |
| 276 | `R_AARCH64_ADR_PREL_PG_HI21_NC` | page-relative high 21 bits without overflow check | `ADRP` when the page offset is checked separately |
| 277 | `R_AARCH64_ADD_ABS_LO12_NC` | low 12 bits of `S + A` | `ADD` low-page offset |
| 278 | `R_AARCH64_LDST8_ABS_LO12_NC` | low 12 bits | Byte load or store immediate |
| 279 | `R_AARCH64_TSTBR14` | branch offset, 14-bit range | `TBZ` or `TBNZ` |
| 280 | `R_AARCH64_CONDBR19` | branch offset, 19-bit range | `B.cond` |
| 282 | `R_AARCH64_JUMP26` | branch offset, 26-bit range | `B` |
| 283 | `R_AARCH64_CALL26` | branch offset, 26-bit range | `BL` |
| 284 | `R_AARCH64_LDST16_ABS_LO12_NC` | low 12 bits | Halfword load or store immediate |
| 285 | `R_AARCH64_LDST32_ABS_LO12_NC` | low 12 bits | Word load or store immediate |
| 286 | `R_AARCH64_LDST64_ABS_LO12_NC` | low 12 bits | Doubleword load or store immediate |
| 299 | `R_AARCH64_LDST128_ABS_LO12_NC` | low 12 bits | 128-bit load or store immediate |

The name of number 299 is `R_AARCH64_LDST128_ABS_LO12_NC`. The table
spelling above contains the full name in the linker's accepted set. The
writer emits number 299 only for a 128-bit atomic or an i128 memory access
that uses a 128-bit load or store immediate.

The `static` model emits none of the GOT, PLT, dynamic, or TLS relocations.
The `pic`, `pie`, and `dynamic` models emit `R_AARCH64_ADR_GOT_PAGE`,
`R_AARCH64_LD64_GOT_LO12_NC`, `R_AARCH64_GLOB_DAT`, `R_AARCH64_JUMP_SLOT`,
`R_AARCH64_RELATIVE`, and `R_AARCH64_IRELATIVE` as required by the dynamic
symbol table; a module with `coda.v1.tls` emits `R_AARCH64_TLSGD_*`,
`R_AARCH64_TLSLD_*`, `R_AARCH64_TLSIE_*`, `R_AARCH64_TLSLE_*`, and
`R_AARCH64_TLSDESC_*` for its selected TLS model. The backend never emits
`R_AARCH64_LD64_GOTPAGE_LO15`, `R_AARCH64_MOVW_PREL_*`, or `R_AARCH64_COPY`
unless a later v1 rule requires it. The linker accepts
`R_AARCH64_LD_PREL_LO19` (273) in an input object and resolves it, but the
Coda writer uses no literal pools and emits no `LDR` literal relocation.
A relocation outside the accepted set is rejected with V706.

AArch64 address materialization uses `MOVZ` and `MOVK` with the
`MOVW_UABS_G0`, `G1`, `G2`, and `G3` relocations for a full 64-bit
absolute address, or `ADRP` and `ADD` with the `ADR_PREL_PG_HI21` and
`ADD_ABS_LO12_NC` relocations for a page-relative address. A local address
within +/-1 MiB may use `ADR` with `ADR_PREL_LO21`. A load or store to a
symbol uses `ADRP` plus the matching `LDST*_ABS_LO12_NC` relocation. A
direct call uses `BL` with `CALL26`; a direct jump uses `B` with `JUMP26`;
a conditional branch uses `B.cond` with `CONDBR19`; a test branch uses
`TBZ` or `TBNZ` with `TSTBR14`.

The AArch64 branch range is +/-128 MiB and the ADRP range is +/-4 GiB. The
image size limit of 64 MiB keeps every in-image branch in range. An
external symbol outside the range is a link error; the linker creates no
veneer. AArch64 `R_AARCH64_LDST128_ABS_LO12_NC` requires the load or store
to be 16-byte aligned; the checked-memory lowering emits the T5 check
before the access.

### 5.3 Relocation use by Coda instruction

The following table fixes the relocation selected for each Coda construct.

| Coda construct | x86_64 | AArch64 |
| --- | --- | --- |
| direct call to a local function | `R_X86_64_PC32` | `R_AARCH64_CALL26` |
| direct call to an external, weak, or linkonce function | `R_X86_64_PLT32` | `R_AARCH64_CALL26` |
| direct tail call to a local function | `R_X86_64_PC32` with a `jmp` | `R_AARCH64_JUMP26` with `B` |
| direct tail call to an external, weak, or linkonce function | `R_X86_64_PLT32` with a `jmp` | `R_AARCH64_JUMP26` with `B` |
| `addr_of` a function stored in a data object | `R_X86_64_64` | `R_AARCH64_ABS64` |
| `addr_of` a global in code | `R_X86_64_PC32` or `R_X86_64_32S` | `R_AARCH64_ADR_PREL_PG_HI21` plus `R_AARCH64_ADD_ABS_LO12_NC` |
| `addr_of` a global stored in a data object | `R_X86_64_64` | `R_AARCH64_ABS64` |
| load or store of a global in code | `R_X86_64_PC32` | `R_AARCH64_ADR_PREL_PG_HI21` plus the matching `R_AARCH64_LDST*_ABS_LO12_NC` |
| function pointer in a table | `R_X86_64_64` | `R_AARCH64_ABS64` |

An `R_X86_64_PC32` reference to a symbol in `.rodata` or `.data` is
resolved to `S + A - P`; the addend is the displacement from the relocation
site to the start of the referenced object. The backend uses the
relocation's addend, not an in-place addend, for every x86_64 and AArch64
RELA entry.

## 6. Executable layout

The static image is laid out as follows. Addresses are virtual addresses.
The linker chooses the exact padding after the RX file bytes and after each
section, but the order and alignment are fixed. A dynamic image inserts the
interpreter path, the dynamic section, the dynamic symbol and string tables,
the dynamic relocations, the PLT and GOT, and the ABI note in the read-only
part of the image before `.text` or in the read-only segment as recorded in
the program headers. A module with exceptions places the `.eh_frame` and
`.gcc_except_table` data in the read-only segment; a module with TLS places
the `.tdata` image and `.tbss` in the TLS segment; a module with GC places the
GC metadata in the read-only or data segment as required; a module with debug
places the non-allocatable `.debug_*` sections after the loadable image.

| Address or order | Contents |
| --- | --- |
| `0x400000` | ELF header (64 bytes) |
| `0x400040` | program headers (168 bytes for the static image; more when dynamic, TLS, exception, or ABI note segments are present) |
| `0x4000e8` | alignment padding to the entry point |
| `0x400120` | `.text` begins with the entry stub in the static default image; functions follow, aligned to 16 |
| after `.text` | `.rodata`, aligned to 16 |
| `0x1000000` | runtime block (64 bytes, initialized static data) |
| `0x1000040` | `.data`, aligned to 16 |
| after `.data` | checked-memory state: state block, records, provenance, bitmap; aligned to 16 |
| after the checked-memory state | `.bss`, aligned to 16 |
| after `.bss` | zero-filled reserved space |
| top of the RW segment minus 32 KiB | stack 1 (trap and entry stack), 16 KiB |
| top of the RW segment | stack 0 (Coda stack), 16 KiB |

The runtime block is initialized static data and has the reserved symbol
`__coda_runtime`. It contains the following fields.
The checked-memory state described by
[lowering-pipeline.md](lowering-pipeline.md) may add fields after these
fields; the first eight fields are fixed so that the entry stub, the trap
sink, and the stack check can address them without a relocation.

| Offset | Field | Size | Meaning |
| ---: | --- | ---: | --- |
| 0 | `trap_code` | 4 | Most recent T-code; zero before a trap |
| 4 | `flags` | 4 | Reserved; zero |
| 8 | `stack_limit` | 8 | Lowest permitted value of the Coda stack pointer |
| 16 | `stack_top` | 8 | Initial Coda stack pointer, 16-byte aligned |
| 24 | `trap_stack_top` | 8 | Initial trap stack pointer, 16-byte aligned |
| 32 | `state_block` | 8 | Address of the checked-memory state block |
| 40 | `heap_allocator` | 8 | Address of the resolved allocator import, or zero |
| 48 | `trace_sink` | 8 | Address of the resolved trace import, or zero |
| 56 | `abi_version` | 8 | Internal ABI version, 1 in Wire v1 |
| 64 | `abi_flags` | 8 | ABI extension flags of the 42-byte ABI version record |
| 72 | `feature_mask` | 8 | Runtime target feature mask for feature dispatch |
| 80 | `gc_root` | 8 | Address of the GC root table, or zero |
| 88 | `unwind_root` | 8 | Address of the unwind metadata root, or zero |
| 96 | `dynamic_root` | 8 | Address of the dynamic symbol root, or zero |

The entry stub is the first code in `.text`. The stub is generated, not
a Coda function. On x86_64 it performs the following sequence:

```text
mov rsp, imm64(stack_top)      ; stack 0 top, 16-byte aligned
and rsp, -16
mov qword ptr [rip+runtime+16], rsp
lea rax, [rip+stack_limit]
mov qword ptr [rip+runtime+8], rax
call coda_entry                ; physical () -> i32
mov edi, eax
mov eax, 231                   ; exit_group on Linux
syscall
ud2
```

The Linux `exit_group` sequence is replaced on `x86_64-unknown-none` by
the board halt sequence: the status is stored at runtime offset 4, and the
stub executes `ud2`. The board runtime observes the status in the runtime
block. On AArch64 the stub sets `SP` to the 16-byte-aligned `stack_top`,
stores the stack limit, calls `coda_entry` with `BL`, receives the status
in `W0`, and on Linux performs
`MOV X8, #94` followed by `SVC #0` for `exit_group`; on
`aarch64-unknown-none` it stores the status and executes `BRK #0`.

The trap sink is a private function in `.text`. A trap site places the
T-code in `EDI` on x86_64 or `W0` on AArch64 and jumps to the sink. The
sink stores the code at runtime offset 0 and:

1. on Linux x86_64 executes `exit_group(128 + code)`; on Linux AArch64
   executes `exit_group` with the same status;
2. on `*-unknown-none` executes `ud2` on x86_64 or `brk #0` on AArch64
   after storing the code.

The Linux trap status is `128 + code`, so T0 through T38 produce exit
statuses 128 through 158. Earlier writes remain observable because the
sink does not flush or close anything. A trap is terminal and is not a
return value. A permitted recoverable failure must use the status protocol
of [abi-and-calling-convention.md](abi-and-calling-convention.md) section
10, not a trap.

For an ET_REL object, the trap sink is a local function in `.text`. A trap
site places the T-code in the code register and jumps to the sink. The sink
stores the code at offset zero of the reserved runtime block symbol
`__coda_runtime` and executes `ud2` on x86_64 or `brk #0` on AArch64. The
object references `__coda_runtime` with a data relocation; the static linker
defines the runtime block at the address fixed by the executable layout. The
object does not call an external trap function. The host observes the trap
through the signal and the runtime block. An unresolved `__coda_runtime` is a
link error.

The Coda stack is 16 KiB by default. The entry stub sets `stack_top` to the
top of stack 0 and `stack_limit` to `stack_top - 16384 + 256`. A function
that allocates a dynamic stack object or that has an unbounded call graph
checks the new stack pointer against `stack_limit` before writing below
the current frame; a failed check traps with T19. The 256-byte margin is
reserved for the trap path, which switches to stack 1. The default stack
size is part of the target profile; a board that supplies its own stack
calls `coda_entry` directly and writes the board's stack limit into the
runtime block before the call. A freestanding board that does so must
provide the runtime block at the address fixed by the image.

The minimum RW memory size is `0x108000` bytes for a module whose
checked-memory state fits in the 1 MiB data area: 1 MiB of data and reserved
space plus two 16 KiB stacks. The B0 Linux prototype uses the same 1 MiB
plus two 4,096-word stacks and the same `0x1000000` base. A Coda image with a
larger checked-memory state, `.data`, or `.bss` grows the RW segment and
moves both stacks upward; the linker fixes the new addresses in the entry
stub. The RW segment never overlaps the RX segment, and the stacks never
overlap `.data`, `.bss`, or the checked-memory state.

## 7. Freestanding profile

`x86_64-unknown-none` and `aarch64-unknown-none` set `freestanding true`.
The module has no imports, no address space 6, no heap or arena allocation,
no trace instruction, and no ambient allocator. The backend emits the same
ELF64 image shape as the hosted profile, with the following differences:

1. There is no `exit_group` syscall. The entry stub stores the returned
   status and executes the target halt sequence. The trap sink stores the
   T-code and executes the target halt sequence.
2. The runtime block's `heap_allocator` and `trace_sink` fields are zero.
   The verifier rejects `alloc` with kind `heap` or `arena` and rejects
   `trace` before emission.
3. The image has no dynamic loader, no interpreter, and no import table.
   The board loader maps the two `PT_LOAD` segments at their fixed virtual
   addresses and transfers control to `e_entry`. The board must provide
   the initial stack through the image's stack 0 or by calling
   `coda_entry` directly with a board stack.
4. The unwind model is `board`. The module may declare `coda.v1.exceptions`
   and emit `.eh_frame` and `.gcc_except_table` data for a board-provided
   unwinder; the module provides or imports the personality entry points and
   does not assume a libc unwinder. A module without the feature emits no
   exception tables.
5. The GC model is `manual`. The module may declare `coda.v1.gc` and emit
   `.coda.gc` metadata; the module provides or imports the collector and
   barrier functions and does not assume an ambient collector.
6. The debug model is `dwarf`. The module may declare `coda.v1.debug` and
   emit non-allocatable debug sections; the loadable image is unchanged when
   the debug sections are stripped.
7. The feature dispatch model is `function`. The module may declare
   `coda.v1.feature_dispatch`; the runtime feature mask comes from the
   runtime block, an immutable global, or a compile-time constant.

The board loader must honor the `PT_GNU_STACK` flags, the segment
permissions, and the stack bounds. The backend does not infer a board's
memory map from the development host. A board that cannot map the fixed
`0x400000` and `0x1000000` addresses must use the `pic` relocation model or
the board profile `thumbv7m-unknown-none-eabi`, whose board block supplies
the flash and RAM addresses. The `x86_64-unknown-none` and
`aarch64-unknown-none` profiles use the fixed image bases; a board that needs
different bases uses the board profile.

The `c` convention remains available for exports to a board runtime. The
entry is `coda_entry` with `() -> i32`. A freestanding module may export
callbacks, status functions, slices, spans, and owned spans under the
external rules of [abi-and-calling-convention.md](abi-and-calling-convention.md).
It may not export a `coda` function. The board runtime provides any
external function that the module calls; because the module has no
imports, every called external function must be defined in the module or
supplied by a linked board object.

## 8. Calling convention and stack rules

The physical convention is selected by the function's `cc`. The internal
`coda` convention is defined in
[abi-and-calling-convention.md](abi-and-calling-convention.md) section 4.
The external `c` convention resolves to `sysv64` on x86_64 and `aapcs64` on
AArch64. The explicit `sysv64` and `aapcs64` spellings are accepted only on
their matching targets. `win64` and `wasm` are rejected with V704.

### 8.1 Register assignment

| Target | Integer argument lanes | Float argument lanes | Vector argument lanes | Integer result lanes | Float result lanes | Callee-saved |
| --- | --- | --- | --- | --- | --- | --- |
| x86_64 `coda` | `RDI`, `RSI`, `RDX`, `RCX`, `R8`, `R9`, `R10`, `R11` | `XMM0` through `XMM7` | `XMM0` through `XMM7` | `RAX`, `RDX` | `XMM0`, `XMM1` | `RBX`, `RBP`, `R12` through `R15`, `RSP` |
| x86_64 `sysv64` | `RDI`, `RSI`, `RDX`, `RCX`, `R8`, `R9` | `XMM0` through `XMM7` | `XMM0` through `XMM7` | `RAX`, `RDX` | `XMM0`, `XMM1` | `RBX`, `RBP`, `R12` through `R15`, `RSP` |
| AArch64 `coda` | `X0` through `X7` | `V0` through `V7` | `V0` through `V7` | `X0`, `X1` | `V0`, `V1` | `X19` through `X29`, `SP`, `V8` through `V15` |
| AArch64 `aapcs64` | `X0` through `X7` | `V0` through `V7` | `V0` through `V7` | `X0`, `X1`, or `V0` through `V3` for an HFA | `V0` through `V3` for an HFA | `X19` through `X29`, `SP`, `V8` through `V15` |

An `i1` external parameter is a byte with value 0 or 1; the callee checks
the value before constructing the Coda `i1`. An `i8` or `i16` parameter is
passed in the low bits of its integer lane; the callee narrows it and
checks that it is in the declared signed range. A value outside the range
is rejected by the binding contract. An `i1`, `i8`, or `i16` result is
returned in the low bits of its lane; the caller narrows it.

The `coda` convention passes an aggregate as a pointer to a caller-owned
temporary. An aggregate result, or a result list with more than two
results, uses a hidden result buffer as the first integer argument lane.
The hidden result buffer is aligned to the maximum result alignment. The
callee writes every result in declaration order at the next multiple of
its alignment and rounds the total size up to the maximum result
alignment. The `sysv64` and `aapcs64` conventions use the platform
classification of section 5 of [abi-and-calling-convention.md](abi-and-calling-convention.md).

`state` and `cert` lanes are erased before register assignment. `unit`
occupies no lane. `never` is not a physical value. `i128` occupies two
consecutive 64-bit integer lanes on both targets. `f16` occupies the low
16 bits of one float lane; the x86_64 writer uses `XMM0` through `XMM7`
and the AArch64 writer uses `V0` through `V7`. The x86_64 writer implements
`f16` arithmetic with software helpers because the baseline has no `f16`
instruction; the AArch64 writer requires the `fp16` feature and otherwise
rejects the operation with V711 or V706.

A vector value occupies consecutive 128-bit vector lanes; the x86_64 writer
uses `XMM0` through `XMM7` and the AArch64 writer uses `V0` through `V7`. A
256-bit vector uses two lanes, and a 512-bit vector uses four lanes; the
backend may coalesce the lanes into a wider register inside the function. A
mask of at most 64 bits occupies one integer lane. An arbitrary-width integer
up to 128 bits uses two integer lanes; a wider value uses an aggregate
temporary. `f128` uses two 64-bit float lanes. `fin<N>` uses the
representation of its underlying width. A slice or span uses two integer
lanes; an owned span uses four integer lanes; a `vec` uses a four-word
aggregate temporary; a handler uses a two-word aggregate temporary; a
cont<A,B>, thread<R,T>, or channel<T> uses one integer lane; a `gc<AS>`
uses one integer lane. The ABI extension flags of the 42-byte ABI version
record identify which of these extensions are present.

### 8.2 Stack alignment and frames

The stack alignment is 16 bytes on both targets. On x86_64 the call
instruction pushes an 8-byte return address, so a callee enters with
`RSP mod 16 = 8`; the prologue subtracts a 16-byte-rounded frame size and
every call site has `RSP mod 16 = 0`. On AArch64 `SP` is 16-byte aligned at
all times; a callee enters with `SP mod 16 = 0` and every call site has
`SP mod 16 = 0`. The red zone is not used on x86_64. The Win64 shadow space
is not allocated by this backend.

The frame layout from high address to low address is:

1. incoming stack arguments, starting at the call's stack argument area;
2. the saved return address (x86_64) or the saved link register `X30`
   (AArch64, when the callee calls another function);
3. the saved frame pointer;
4. saved callee-saved registers that the function uses;
5. local slots for aggregate temporaries, enum temporaries, array
   temporaries, vector temporaries, view and collection temporaries, handler
   temporaries, and statically sized stack allocations, each aligned to its
   type;
6. the dynamic stack allocation area, 16-byte aligned;
7. spill slots, 8-byte aligned, with 16-byte alignment for an `i128` spill;
8. outgoing stack arguments for the next call, 16-byte aligned;
9. the GC stack-map and exception-frame slots required by the target;
10. alignment padding that rounds the frame size to 16 bytes.

The v1 backend uses a frame pointer on both native targets. On x86_64 the
frame pointer is `RBP`; on AArch64 it is `X29`. The frame pointer is not a
general-purpose allocation register. The prologue saves the previous frame
pointer, sets the new frame pointer to the top of the frame, and subtracts
the frame size. The epilogue restores the stack pointer from the frame
pointer and restores the previous frame pointer. A function that does not
need a frame pointer still reserves `RBP` or `X29` for the fixed v1 frame
layout; the allocator may not use it for a live value.

The stack argument area is 16-byte aligned at the call boundary. Each
stack argument starts at the next multiple of `max(8, alignment)` bytes.
A scalar argument uses one 8-byte slot; `i128` uses two consecutive 8-byte
slots and requires 16-byte alignment; `f16`, `f32`, and `f64` use one
8-byte slot with the value in the low bits; a pointer or function reference
uses one 8-byte slot; a vector uses the number of 8-byte slots needed by its
lanes and requires its vector alignment; a view class value uses the sequence
of slots of `abi-and-calling-convention.md` section 4.1. The caller places
the arguments in increasing address order matching the Coda parameter order
and removes the area after the call. The callee does not remove the stack
argument area.

An aggregate passed by pointer is a pointer-sized value in the frame; the
pointee temporary is allocated in the caller's frame or in the caller's
stack allocation and is aligned to the aggregate's alignment. A function
that saves a callee-saved register restores it before every return,
including the return from a tail call and the trap path.

The stack limit is checked by the prologue of a function that has a
dynamic stack allocation, an unbounded call graph, or a resource contract
with `max_stack_bytes`. The check compares the new stack pointer with
`runtime.stack_limit`. A failed check traps with T19 before the frame is
written. A frame larger than 4,096 bytes emits a stack probe that touches
each page in order before any access to the frame; a probe does not change
the observable event order and does not trap with a code other than T19.
A leaf function with a fixed frame smaller than 256 bytes may rely on the
default stack limit only when the verifier has proved that the call graph
is bounded; otherwise it emits the check.

### 8.3 Calls and tail calls

A direct `call` to a function with `cc coda` uses the internal register
assignment and has no public symbol. A direct `call` to an external
function uses `R_X86_64_PLT32` or `R_AARCH64_CALL26` and the external
register assignment. A `call_indirect` uses the function reference's code
address. A null function reference traps with T8 before the callee runs.
A function reference with the wrong signature is rejected by the verifier
with V515; the backend does not emit a runtime signature check for a
native indirect call because the verifier has checked the reference type
and the target has no table type check.

A native `tailcall` or `tailcall_indirect` restores the caller's frame and
jumps to the callee, so the callee returns directly to the caller's
caller. The tail call uses the same stack argument layout as the caller's
signature. An eligible tail call is emitted as a true tail call. A tail call
that carries an aggregate argument with a caller-owned temporary, a hidden
result buffer in the caller's frame, a vector or view temporary, or a pending
owned-span, `vec`, handler, cont<A,B>, GC-root, or other cleanup is not
tail-position eligible: the backend emits a normal call followed by a return
with the same result list and records that the terminator was lowered. The
backend does not silently emit a non-tail call for an eligible tail call. A
callee signature that cannot be represented in the caller's convention is
rejected with V514 or V706. The verifier checks that the tail call matches the
caller signature with V514. A dynamic tail call to an interposable symbol uses
the PLT or GOT sequence of the dynamic model. A tail call that would cross a
`nounwind` boundary or a pending exception landing pad is not emitted as a
tail call; it is lowered to a call followed by a return or rejected with
V729. A tail call to a feature variant is dispatched through the variant's
dispatch entry; the feature check is performed before the frame is torn down.

### 8.4 Checked-memory representation

The lowering pipeline fixes the check order and the trap code. This
section fixes the ELF64 runtime representation used by the guards. The
representation is private code and state; it is not part of the physical
ABI and does not change the thin pointer. The pointer word is the target
address. A pointer SSA value also carries a provenance token, a pair of
`origin` and `generation` values. The token is a runtime shadow value, not
the verifier's static proof facts. It is not stored in the pointer word and
is not passed in an external or internal signature. A callee re-derives the
token from the checked-memory state at entry. The verifier's static origin
facts remain in the translation-validation record.

The runtime block field `state_block` points to the `coda_mem_state`
structure in the RW segment:

| Offset | Field | Size | Meaning |
| ---: | --- | ---: | --- |
| 0 | `record_count` | 4 | Number of live and freed records |
| 4 | `record_capacity` | 4 | Capacity of the record array |
| 8 | `provenance_count` | 4 | Number of provenance entries |
| 12 | `provenance_capacity` | 4 | Capacity of the provenance array |
| 16 | `next_generation` | 4 | Next generation value |
| 20 | `next_origin` | 4 | Next origin identifier |
| 24 | `bitmap_capacity` | 8 | Bytes in the initialization bitmap region |
| 32 | `bitmap_used` | 8 | Bytes used by the bitmap region |
| 40 | `records` | 8 | Address of the record array |
| 48 | `provenance` | 8 | Address of the provenance array |
| 56 | `bitmap` | 8 | Address of the initialization bitmap |
| 64 | `stack_base` | 8 | Lowest Coda stack address |
| 72 | `stack_top` | 8 | Initial Coda stack address |
| 80 | `heap_base` | 8 | First address managed by the allocator import |
| 88 | `heap_end` | 8 | Current end of the allocator-managed region |
| 96 | `reserved` | 8 | Zero |
| 104 | `reserved2` | 8 | Zero |

An allocation record is 64 bytes:

| Offset | Field | Size | Meaning |
| ---: | --- | ---: | --- |
| 0 | `base` | 8 | Base address of the allocation |
| 8 | `size` | 8 | Size in bytes |
| 16 | `generation` | 4 | Generation assigned to this origin |
| 20 | `origin` | 4 | Origin identifier |
| 24 | `kind` | 1 | 0 none, 1 stack, 2 heap, 3 arena, 4 global, 5 constant, 6 external |
| 25 | `permissions` | 1 | bit 0 read, bit 1 write, bit 2 atomic, bit 3 volatile, bit 4 MMIO, bit 5 execute |
| 26 | `state` | 1 | 0 free, 1 live |
| 27 | `flags` | 1 | bit 0 bitmap valid, bit 1 global, bit 2 zero-initialized |
| 28 | `init_bitmap` | 8 | Address of the first bitmap byte, or zero |
| 36 | `owner` | 8 | Base address of the owning allocation |
| 44 | `next` | 8 | Next record in allocation order, or zero |
| 52 | `reserved` | 8 | Zero |
| 60 | `reserved2` | 4 | Zero |

A provenance entry is 24 bytes:

| Offset | Field | Size | Meaning |
| ---: | --- | ---: | --- |
| 0 | `address` | 8 | Address of the pointer cell |
| 8 | `size` | 1 | Pointer cell size in bytes |
| 9 | `flags` | 1 | bit 0 valid |
| 10 | `reserved` | 2 | Zero |
| 12 | `origin` | 4 | Origin identifier |
| 16 | `generation` | 4 | Generation |
| 20 | `reserved2` | 4 | Zero |

The initialization bitmap has one bit per allocation byte. Bit `i` of an
allocation is at byte `i / 8`, bit `i % 8` of the allocation's
`init_bitmap`. A store, `copy`, or `fill` sets the bits of its written
footprint. `alloc` leaves the bits clear. A global record sets the bits of
its whole size because the global initializer and the loader's zero fill
initialize the object. `free` discards the bitmap. The bitmap region is
allocated from the state region and is not a Coda allocation.

The pointer token is `(origin, generation)`. The null token is `(0, 0)`.
A valid token has a nonzero origin. A pointer SSA value carries its token
in a shadow register or a shadow spill slot. The token is not part of the
physical pointer and is not stored in the pointer word. When a pointer is
stored to a pointer-typed memory cell, the store writes the pointer word
and adds or updates a provenance entry for each pointer cell in the
footprint. When a pointer is loaded from a pointer-typed cell, the load
looks up the provenance entry for the cell and reconstructs the token. A
load from a cell with no provenance entry yields a pointer with no token;
a dereference of that pointer performs the address lookup below.

The state block, its record array, its provenance array, and its bitmap
are emitted as initialized static data. The loader maps the initialized
bytes before the entry stub runs. The global records are link-time
records with their permissions and initialization bits already set. The
stack and heap fields are link-time constants. The entry stub does not
call an initialization function and does not call an external runtime.

A pointer with a token is resolved by scanning the record list for a live
record with the same `origin` and `generation`. A pointer without a token
is resolved by scanning the record list for a live record whose
`[base, base + size)` range contains the address; if more than one live
record contains the address, the record with the greatest generation is
selected. A token that matches no live record traps with T8. A pointer
without a token whose address is in no live record traps with T8, except
that an address of zero with no live record traps with T9. The null check
traps with T9 when the token is the null token. A valid pointer at address
zero with a live record has a nonzero token and is not null.

Records are appended in allocation order and linked through `next`. The
generation and origin counters are monotonically increasing 32-bit values;
a wrap is a resource failure with T18. The record capacity is the number of
global records plus the maximum live allocation count declared by the
resource contracts; when no contract bounds it, the backend uses 4,096.
The provenance capacity is the number of pointer cells in globals plus
4,096. The bitmap capacity is the total byte size of globals plus 512 KiB.
The state region is sized to these capacities and placed in the RW segment;
if it does not fit the 1 MiB data area, the RW segment grows. If a new
allocation, bitmap, or provenance entry exceeds its capacity, the operation
traps with T18 before any mutation. A module with a larger declared resource
contract receives a larger state region.

The origin and generation of a stack allocation are fresh for each
invocation. The frame slot address may be reused by a later call, but the
later allocation has a new generation, so a stale token from the earlier
allocation fails the token check with T8. A heap or arena allocation gets
a fresh origin and generation even when the allocator returns a reused
address. A global has one static origin and generation for the whole
execution. An external pointer received from a `c` call, an `inttoptr`, or
a pointer without a token is resolved by address; the binding contract
requires the foreign caller to provide a valid live pointer. The runtime
cannot detect a stale foreign pointer that aliases a new live allocation;
the binding records that assumption.

### 8.5 Guard sequences

The backend emits the guards of
[lowering-pipeline.md](lowering-pipeline.md) section 4.2 in the fixed
order. A guard that the verifier proved is not emitted. The following
table gives the ELF64 sequence for each check. A failed guard jumps to the
trap sink with the listed code before any mutation. The guard chain reads
the state block and the record but does not write memory.

| Order | Check | Sequence | Trap |
| ---: | --- | --- | ---: |
| 1 | null | Compare the pointer token with `(0, 0)`. If it is the null token, trap. If the pointer has no token and the address is zero with no live record, trap. | T9 |
| 2 | live origin | If the pointer has a token, scan the records for a live record with the token's origin and generation. If the pointer has no token, scan for a live record containing the address and adopt its token. A failed scan traps. | T8 |
| 3 | bounds | Compute `offset = address - base` with unsigned subtraction. Trap if `offset > size`. Trap if `width > size - offset`. | T4 |
| 4 | alignment | Compute `address & (alignment - 1)`. Trap if nonzero. | T5 |
| 5 | permission | Compute `record.permissions & required`. Trap if not equal to `required`. | T6 |
| 6 | initialization | For every byte of the footprint, test the initialization bit. Trap on the first clear bit. | T7 |
| 7 | decoding | For an enum, compare the tag and trap with T12 on a mismatch. For a pointer cell, check the provenance entry and trap with T8 when it is absent. For another invalid representation, trap with T13. | T12, T13, T8 |
| 8 | overlap | For `copy` with `overlap false`, compare the two ranges and trap if they overlap. | T21 |
| 9 | device | For a volatile or MMIO access, check the device mapping and trap on a fault. | T16 |
| 10 | atomic | Check the atomic type, ordering, operation, and alignment. | T14 |

The initialization check reads the bitmap, not the data bytes. A store
checks the write permission and the value encoding before it writes the
footprint. After a successful store, it sets the written bits and updates
the provenance entries for pointer cells. A `copy` checks both ranges and
the overlap before it copies; after the copy it sets the destination bits
and copies the provenance entries for pointer cells. A `fill` clears the
provenance entries for its footprint and sets its bits. A `free` checks
the null, origin, double-free, owner, and permission conditions in the
order of the memory model, then marks the record free and discards its
initialization bits and provenance entries.

The guard chain is emitted as a sequence of compare and branch
instructions in `.text`. A trap guard branches to a shared trap block
with the T-code in a register. The trap block stores the code at
`runtime.trap_code` and exits with `128 + code` on Linux or executes
`ud2` on `*-unknown-none`. The guard chain does not call a runtime
function. The record scan is a loop over the `next` list; the loop is
bounded by `record_count`, and a malformed list is a compiler error.

## 9. Instruction selection and register allocation rules

The instruction selector must simulate every Coda instruction with a
finite sequence whose observable traps, calls, memory accesses, and
divergence match the source. The target rules below are normative for the
selected sequences. The register allocator must produce a witness that
maps every live SSA value to a register or an initialized spill at every
boundary, as required by [lowering-pipeline.md](lowering-pipeline.md).

### 9.1 Integer operations

`add`, `sub`, and `mul` wrap modulo the declared width. The selector uses
the low-width operation and does not check overflow. `udiv`, `urem`,
`sdiv`, and `srem` check the divisor and the signed overflow case before
the divide. x86_64 uses `div` for unsigned and `idiv` for signed; AArch64
uses `udiv` and `sdiv` plus `msub` for the remainder. The x86_64 signed
overflow case is `INT_MIN / -1`; the check traps with T2 before the
`idiv`. A divisor of zero traps with T1 before any divide.

`shl`, `lshr`, and `ashr` check that the count is less than the width and
trap with T3; x86_64 masks the count by the operand width and AArch64
masks by the register width, so the explicit check is required. `rotl`
and `rotr` use the target rotate instruction and reduce the count modulo
the width, matching the Coda semantics. `and`, `or`, `xor`, and `not` use
the target bitwise instructions.

`ctlz`, `cttz`, `ctpop`, and `bitreverse` use the target instruction when
the required feature is present. x86_64 uses `lzcnt` with `lzcnt`, `tzcnt`
with `bmi1`, `popcnt` with `popcnt`, and `bswap` for byte reversal; without
the feature it uses the baseline sequence and the zero-input case is
handled to return the width. AArch64 uses `clz`, `rbit` plus `clz` for
`cttz`, `cnt` for `ctpop`, and `rev` for `bswap`. `bswap` supports widths
8, 16, 32, 64, and 128; the 128-bit form is two 64-bit swaps.

`umin`, `umax`, `smin`, and `smax` use the target conditional select or
the `umin`, `umax`, `smin`, and `smax` instructions. The `*_with_overflow`
operations return the wrapping result and an `i1` flag. x86_64 uses the
carry or overflow flag with `setcc`; AArch64 uses `adds`/`adcs` or
`subs`/`sbcs` and `cset`. The `i1` result is zero-extended to its lane.
`icmp` uses the target compare and `setcc` or `cset`; pointer comparison
allows only `eq` and `ne`.

`i128` operations use two 64-bit integer lanes. x86_64 uses `add`/`adc`,
`sub`/`sbb`, `mul`/`imul`, and `umulh`-style sequences; AArch64 uses
`adds`/`adcs`, `subs`/`sbcs`, `mul`, and `umulh`. `i128` division and
remainder use a generated private helper because neither target has a
128-bit divide instruction. The helper follows the Coda trap order: check
the divisor, check the signed overflow case, and trap with T1 or T2 before
any mutation.

Arbitrary-width integers up to 128 bits use the same two-lane sequences as
`i128`; wider integers use the exact software sequences of the legalizer.
Division and remainder follow the same trap order, and a conversion or a
`fin` range check traps with T38 when the value is outside the declared
range. A vector lane operation uses SSE, AVX, or AVX-512 on x86-64 and NEON or
SVE on AArch64 when the required feature is declared; otherwise it uses the
documented exact software sequence. A mask operation uses the integer mask
representation; a 512-bit mask uses the AVX-512 mask registers when the
feature is declared and an integer sequence otherwise. Vector shuffles,
reductions, and unaligned loads preserve the lane order and the declared
alignment mode. A vector operation that requires an absent feature is
rejected with V711 or V706.

### 9.2 Floating-point operations

`f32` and `f64` use the target floating-point instructions with IEEE 754
round-to-nearest-even. The backend does not set flush-to-zero or
denormals-are-zero. `fadd`, `fsub`, `fmul`, `fdiv`, `fsqrt`, `fceil`,
`ffloor`, `ftrunc`, `froundeven`, `fneg`, `fabs`, and `copysign` use the
matching target operations. `frem` uses a generated private helper that
implements IEEE remainder; neither target has a single-instruction
remainder. `fma` uses `vfmadd` or `vfnmadd` on x86_64 only when the `fma`
and `avx` features are declared; otherwise it uses a generated private
helper. AArch64 uses `fmadd` as a baseline instruction. `f16` uses the
`fp16` feature on AArch64; x86_64 uses a generated private helper.

`fcmp` uses the target unordered and ordered comparison instructions and
the `o` and `u` predicates of the ledger. The backend must not canonicalize
a NaN. A `bitcast` between a float and an integer of the same width uses
the target move or reinterpret instruction and preserves every bit.
`fptrunc` and `fpext` use the target conversion instructions.
`fptoui` and `fptosi` check that the operand is not NaN and that the
rounded value is in the destination range; a failed check traps with T13
before the conversion. `uitofp` and `sitofp` use the target conversion.
`f16` conversions use the private helper when the target lacks `fp16`.

NaN results of arithmetic operations are not canonicalized. The backend
does not choose a canonical NaN payload. A target arithmetic NaN is an
allowed result of a Coda arithmetic NaN operation; `fneg`, `fabs`,
`copysign`, and `bitcast` preserve the input bits. The translation
validation record for the ELF64 backend records this NaN refinement.

`f128` uses an exact software sequence over the two 64-bit float lanes; it
does not use the target's `long double` ABI unless the binding declares a
compatible external type. A conversion from `f128` to `f32`, `f64`, an
integer, or a `fin` value follows the IEEE rounding and range rules and traps
with T13 for an out-of-range or NaN numeric conversion or an unencodable
load, store, or call-boundary value, and T38 for a `fin`, checked `f128`, or
wide-integer range violation. A vector floating-point operation preserves
the NaN rules of the scalar type of its lanes.

### 9.3 Memory, atomics, and state

`state` and `cert` have no code. `state_split`, `state_merge`, and
`cert_disjoint` emit no instructions. `state_split_sync` and `fence` emit
the target barrier required by the memory profile: `mfence`, `lfence`, or
`sfence` on x86_64 and `dmb ish`, `dmb ishld`, or `dmb ishst` on AArch64.
A `single_thread` module has no atomic or sync effect and the verifier
rejects those instructions before emission.

A GC store of a GC reference uses the target's write-barrier sequence before
the store completes. A GC safepoint reads the GC state, records the stack map,
and calls or checks the collector according to the `gc_model`; a GC
allocation, barrier, pin, or handle operation uses the `coda_gc_*` entry
points of `abi-and-calling-convention.md` section 14. The GC metadata is
emitted in `.coda.gc` and its extension record. A dynamic call uses the PLT
and GOT sequence of the selected relocation model; a dynamic symbol's
version and binding kind are recorded in the dynamic symbol table. A
thread-local access uses the target TLS segment and TLS relocation of the
selected TLS model; an access without `coda.v1.tls` is rejected with V116 or
V707.

An atomic instruction uses the target atomic sequence and requires the
alignment and type rules of the memory model. On x86_64 a naturally
aligned 8-, 16-, 32-, or 64-bit atomic load or store is a plain load or
store; an RMW uses `lock` with `xadd`, `xchg`, `cmpxchg`, `and`, `or`,
`xor`, or the `*_lock` compare-exchange sequence. An `i128` atomic
requires the `cx16` feature and uses `cmpxchg16b`; without `cx16` the
module is rejected with V711 or V706. On AArch64 an atomic load uses
`ldxr` or the LSE `ldadd` sequence with the `lse` feature; an atomic store
uses `stxr` or `stlr`; an RMW uses `ldxr`/`stxr` or the LSE operations.
The backend must preserve the acquire, release, and sequentially consistent
ordering named by the instruction; it must not weaken an ordering.

`load` and `store` are checked operations. The backend emits the checks
in the order of
[memory-model.md](../03-memory-and-effects/memory-model.md) section 4.3
for every check that the verifier did not prove. A proven check is not
emitted. A check that fails jumps to the trap sink with the T-code. The
checked-memory state, allocation records, and provenance representation
are fixed by [lowering-pipeline.md](lowering-pipeline.md); this backend
supplies the target storage and the target instruction sequences. A
volatile access is not reordered, merged, or removed; an MMIO access uses
address space 7 and the `device` memory profile.

`alloc` with kind `stack` subtracts the requested size from the Coda stack
pointer, checks the stack limit, and returns the new pointer. It traps
with T19 on a failed limit check, T4 on an address-space failure, T6 on a
missing permission, and T18 on an exhausted resource. `alloc` with kind
`heap` or `arena` calls the module's declared allocator import with the
physical signature of that import; the backend does not define an
allocator. `free` for a heap or arena allocation calls the matching
declared release import; a `free` of a stack allocation is rejected by
the verifier. The effect set of the containing function must include the
instruction's effects and, for a call, the callee's effects.

`trace` calls the module's declared trace import with the event id and the
physical signature of that import. The backend does not define a trace
sink. A `trace` instruction in a module with no trace import is rejected
with V706.

### 9.4 Control flow and traps

`br`, `jmp`, `switch`, `return`, `trap`, `unreachable`, and `diverge` use
the target's compare, branch, jump, and return instructions. Edge
arguments are evaluated before any successor block parameter is assigned.
The selector uses a parallel move sequence or a temporary for every edge
that would otherwise clobber a live value. A `switch` with unique cases
uses a compare chain or a jump table; the jump table is placed in
`.rodata` and addressed with the target's PC-relative relocation. A
`switch` case value outside the declared integer width is rejected by the
verifier.

`trap Tn` and `unreachable` use the trap sink. A `diverge` terminator emits
an infinite branch loop and never returns. A `call` or `call_indirect` to
a function with the `diverge` effect is not followed by a return
instruction; the target control flow makes the call non-returning.

An exception `throw`, `catch`, `landingpad`, `cleanup`, or `resume` uses the
Itanium unwind tables and personality of `abi-and-calling-convention.md`
section 13. The backend emits `.eh_frame` call-frame information and
`.gcc_except_table` language-specific data for every function with a landing
pad or cleanup. A `nounwind` function has no LSDA and a crossing exception
traps with T29. A feature check reads the runtime feature mask and branches to
the matching dispatch entry; a dispatch table with no matching entry traps
with T33. A GC safepoint records the stack map and calls or checks the
collector; a missing barrier or root traps with T30. A dynamic call uses the
PLT or GOT entry and records the dynamic symbol version; an unresolved symbol
traps with T32.

The target register allocator may use all caller-saved registers that the
convention does not reserve. x86_64 reserves `RSP` and the frame pointer
`RBP`; `R10` and `R11` are available between calls but are argument lanes
at a call boundary. AArch64 reserves `SP`, the frame pointer `X29`, `X30`
when it holds the link register, `X16` and `X17` as the scratch registers
for veneers and helper sequences, and `X18` as the platform register.
`X8` is reserved for the external `aapcs64` indirect result pointer and is
not an internal scalar argument lane. The allocator must not assign a live
value across a call to a caller-saved register unless the value is spilled
or the call is known not to clobber it.

## 10. Linking

The backend's static and dynamic linkers accept ET_REL objects whose target
descriptor matches the module's target descriptor. A mismatch in endianness,
pointer width, architecture, ABI, object format, relocation model, code model,
feature set, ABI extension flags, or feature variants is a link error. The
linker reads the `.coda.abi` section of every input object and rejects a
mismatch in the internal ABI version, wire version, target descriptor digest,
or ABI extension flags with V718 before resolving symbols. The linker reads
the `.coda.abi.ext` section and rejects a missing, malformed, or mismatched
extension with V735. The linker does not silently merge objects with different
feature sets; a cross-feature call must be guarded by a feature check or
dispatched through a dispatch table, and an unguarded link is rejected with
V732. The linker accepts the relocation set of section 5 and rejects any other
relocation with V706. It accepts the section set of section 3 and rejects a
foreign section that it cannot place without changing the target contract.

The linker sorts input objects by the SHA-256 digest of their bytes in
ascending byte order, then by input index for equal digests. This makes the
link result independent of the command-line order. The module's own object
is included in the same sort. The entry object must define `coda_entry`.

Symbol resolution uses the following rules:

1. A strong definition is unique. Two strong definitions of the same name
   are a link error.
2. A weak or linkonce definition is overridden by a strong definition. If
   there is no strong definition, the first weak definition in the sorted
   input order is selected. Multiple weak definitions are allowed.
3. An undefined symbol must be resolved by a definition in the inputs or
   by a definition supplied by the executable's runtime block, trap sink, or
   entry stub. The reserved symbol `__coda_runtime` is supplied by the
   executable's runtime block. The entry object must define `coda_entry`;
   the linker creates the entry stub. An unresolved symbol is a link error.
   There are no implicit library definitions. In a dynamic model an undefined
   symbol may be a dynamic import resolved by the loader; its version and
   binding kind are recorded in the dynamic symbol table.
4. A symbol whose type, size, or alignment disagrees between the
   declaration and the definition is a link error. A function symbol is
   `STT_FUNC`; a global symbol is `STT_OBJECT`.
5. The static linker creates no PLT, GOT, copy relocation, dynamic relocation,
   TLS block, init array, fini array, or exception table unless the
   corresponding feature is declared. The dynamic linker creates the PLT, GOT,
   dynamic relocations, dynamic symbol table, TLS segment, and loader data
   required by the selected relocation model. A relocation that the target or
   feature set does not support is rejected with V706 or V722.

Reachability starts from `coda_entry`, every exported symbol, every dynamic
export, every symbol with external linkage, every address-taken function,
every function reference reachable from kept code or a kept global
initializer, every table entry, every GC root and stack-map reference, every
exception landing pad and type table, every feature dispatch entry, and every
external registration root. A local function or data object that is not
reachable is not placed in the executable. The linker must not drop a function
that is reachable only through a function pointer, a function reference, a
table entry, a GC root, an exception landing pad, a feature dispatch entry, or
an external registration. The linker must not merge two functions or data
objects with identical bytes: their addresses may be observable through
`addr_of`, function pointers, or equality. The linker must not reorder public
symbols in a way that changes their relative addresses from the input object's
section order without recording the new layout; the v1 rule is to preserve
the section-relative order of the selected objects and to place the objects in
the sorted input order.

The executable layout is the layout of section 6. The linker places the
entry stub first in `.text`, then the selected `.text` input sections in
sorted object order, then `.rodata`, then the RW segment. The `.data` section
starts after the runtime block at `0x1000040`. The `.bss` section follows
`.data`. The stacks are at the top of the RW segment. A dynamic image places
the interpreter, dynamic section, dynamic symbol and string tables, dynamic
relocations, PLT, and GOT in the read-only part of the image and records their
addresses in the program headers and the dynamic section. A module with TLS
places the TLS segment at the address recorded in `PT_TLS`; a module with
exceptions places the `.eh_frame` and `.gcc_except_table` data in the
read-only segment and records `PT_GNU_EH_FRAME`; a module with GC places the
GC metadata in the segment recorded by the GC extension; a module with debug
places the non-allocatable debug sections after the loadable image. The linker
resolves every relocation to a final virtual address, checks every range, and
writes the final bytes. It emits relocation sections only for a relocatable
object; an executable has no relocation table unless the dynamic model
requires dynamic relocations in the dynamic segment. The executable records
the 42-byte ABI version record in the Coda ABI note and the ABI extension
records in the Coda ABI extension note or section.

The linker reports a link failure without publishing a partial image. A
failed link leaves the destination unchanged. A successful link writes
the complete image atomically through a temporary file and a rename; the
caller checks the process status before using the output.

## 11. V7xx diagnostics and limits

The backend and the verifier share the V7xx namespace of
[target-descriptor.md](target-descriptor.md). The following conditions are
reported by the ELF64 backend or by the verifier before emission.

| Condition | Code |
| --- | --- |
| The target triple is not in the closed table. | V700 |
| The endianness is not little. | V701 |
| The pointer width is not 64 for an ELF64 native target. | V702 |
| A target feature is unknown or not in the architecture set. | V703 |
| A calling convention is not supported by the target. | V704 |
| A function, import, export, or entry signature is not representable in its convention, an import or export uses `coda`, or `coda_entry` has the wrong physical signature. | V705 |
| An operation is not supported by the target or the v1 backend, including a required unimplemented feature, an unsupported atomic width, a missing allocator, a missing trace sink, or a Wasm-only operation. | V706 |
| An address space is not declared, an address-space cast is unsupported, or a Wasm-only address space is used on ELF64. | V707 |
| `stack_alignment` is not 16 or not a power of two. | V708 |
| A linkage or visibility is not supported by the object format. | V709 |
| A freestanding module has an import, a heap or arena allocation, a trace instruction, or an ambient service. | V710 |
| A construct requires a target feature the descriptor does not declare. | V711 |
| A target descriptor field is absent, duplicated, out of order, or invalid. | V712 |
| A Wasm profile is used on a native target. | V713 |
| The object format is not `elf64` for the native target. | V714 |
| The relocation model is not allowed for the target. | V715 |
| `code_model` is not `small`. | V716 |
| A symbol decoration violates the target ABI or collides. | V717 |
| The target ABI profile is inconsistent with the target, or an input object's internal ABI version, wire version, target descriptor digest, or ABI extension flags differ from the link target. | V718 |
| A type layout does not match the target descriptor or exceeds the address space. | V719 |
| A dynamic import, export, loader, or relocation is not supported by the target or feature set. | V722 |
| The unwinding model is not the profile value or an unwind operation is inconsistent with it. | V726 |
| The GC model is not the profile value or a GC operation is inconsistent with it. | V723 |
| The debug model is not the profile value or a debug section is inconsistent with it. | V736 |
| A feature variant, dispatch table, or feature check is invalid. | V725 |
| A GC reference, root, barrier, stack map, or safepoint crosses a boundary illegally. | V728 |
| An exception crosses a `nounwind` boundary or an unwind table or landing pad is invalid. | V729 |
| A debug section changes the loadable image or is inconsistent with the debug model. | V731 |
| A link mixes feature variants without a guard or dispatch edge. | V732 |
| A dynamic symbol, import, export, interposition, or version is invalid. | V733 |
| An ABI extension record is missing, malformed, or differs from the consumer. | V735 |

The hard limits of the ledger apply in addition to the following
backend limits:

| Limit | Value |
| --- | ---: |
| Encoded or decoded module size | 67,108,864 bytes |
| Sections per object | 4,096 |
| Symbols per object, including local and section symbols | 262,144 |
| Relocations per object | 16,777,216 |
| Output image size | 67,108,864 bytes |
| Function parameters | 1,024 |
| Function results | 1,024 |
| Type nesting depth | 64 |
| Coda stack per image, default | 16,384 bytes |
| Trap stack per image | 16,384 bytes |
| Default checked-memory record capacity | 4,096 |
| Default provenance capacity | 4,096 |
| Default initialization bitmap | 524,288 bytes |
| `max_alignment` | 64 bytes on x86-64; 16 bytes on AArch64 |
| `stack_alignment` | 16 bytes |

A limit violation is rejected with the corresponding V8xx code or with
V815 for a backend resource limit. A backend may impose a lower limit for
a local resource, but it must reject with a V8xx code and must not
truncate or reinterpret the input. A relocation overflow, a duplicate
strong symbol, an unresolved symbol, or a section overlap is a link
failure and does not publish an image.

## 12. Examples

### 12.1 Scalar function

```text
fn @add(%a: i32, %b: i32) -> (i32) cc c effects { } inline normal {
  ^entry(%a: i32, %b: i32):
    %r = add i32 %a, %b
    return %r
}
```

The physical signature is `(i32, i32) -> i32`. On x86_64 the function is
the bytes `8d 04 37 c3` (`lea eax, [rdi+rsi]` followed by `ret`). On
AArch64 it is `0b 01 00 0b c0 03 5f d6` (`add w0, w0, w1` followed by
`ret`). The symbol is `add`, `STT_FUNC`, `STB_GLOBAL`, `STV_DEFAULT`. The
function has no state token, no trap, and no relocation.

### 12.2 Checked load

```text
fn @load_i32(%s: state, %p: ptr<0>) -> (i32, state)
  cc c effects { read, trap } inline normal {
  ^entry(%s: state, %p: ptr<0>):
    %v, %s1 = load i32, %p, align 4, %s
    return %v, %s1
}
```

The physical signature is `(ptr<0>) -> i32`. The state lanes are erased.
The function declares `read` and `trap`: the `load` instruction has a
non-empty Traps column, so it contributes `trap` in addition to `read`.
The backend emits the null, origin, bounds, alignment, permission,
initialization, and decoding checks that the verifier did not prove. A
failed check jumps to the trap sink with the matching T-code. On x86_64
the proven fast path is a 32-bit load from the pointer; on AArch64 it is
an `ldr w0, [x0]` after the checks.

### 12.3 Global and relocation

```text
global @counter : i32 = const i32 0 align 4 linkage external visibility default
```

The object places `counter` in `.bss`, with `STT_OBJECT`, `STB_GLOBAL`,
`STV_DEFAULT`, size 4, and alignment 4. A code reference to
`addr_of @counter` emits `R_X86_64_PC32` on x86_64 and
`R_AARCH64_ADR_PREL_PG_HI21` plus `R_AARCH64_ADD_ABS_LO12_NC` on AArch64.
A `global @table : array 2 ptr<0> = array_make ptr<0>, addr_of @counter, addr_of @counter`
places two 64-bit addresses in `.data`; each address emits `R_X86_64_64` or
`R_AARCH64_ABS64`.

### 12.4 External call and import

```text
import @emit : fn<cc c, effects { external, trap }, (i32) -> (i32)>
```

The physical import is `(i32) -> i32`. A direct call emits
`R_X86_64_PLT32` with symbol `emit` on x86_64 and `R_AARCH64_CALL26` with
symbol `emit` on AArch64. The symbol table entry for `emit` is
`STB_GLOBAL`, `STT_FUNC`, `SHN_UNDEF`, with zero value and size. The static
linker must resolve `emit` from an input object. The function containing
the call declares `external` and `trap` in addition to its own effects.

### 12.5 Stack allocation

```text
fn @local_buf(%s: state) -> (ptr<1>, state)
  cc c effects { alloc, trap } inline normal {
  ^entry(%s: state):
    %n = const i64 32
    %p, %s1 = alloc ptr<1>, %n, align 16, stack, %s
    return %p, %s1
}
```

The physical signature is `() -> ptr<1>`. The function declares `alloc`
and `trap`; the `alloc` instruction has a non-empty Traps column. The
backend subtracts 32 bytes from the Coda stack pointer, aligns it to 16
bytes, checks the stack limit, and returns the new pointer. A failed
limit check traps with T19. A failed address-space or permission check
traps with T4 or T6. The allocation is automatically released when the
function returns; a `free` of a stack allocation is rejected by the
verifier.

### 12.6 Static image

For the `add` example with `coda_entry` calling `add` and returning zero,
the ET_EXEC image has the following layout:

| Address | Bytes or content |
| --- | --- |
| `0x400000` | ELF header with `e_entry = 0x400120`, `e_phoff = 64`, `e_phnum = 3` |
| `0x400040` | RX `PT_LOAD`, RW `PT_LOAD`, `PT_GNU_STACK` |
| `0x4000e8` | 56 zero bytes |
| `0x400120` | entry stub |
| `0x400140` | `coda_entry` and `add` in `.text` |
| `0x1000000` | runtime block |
| `0x1000040` | `.data` and `.bss` (zero length in this example) |
| top of the RW segment | stack 1 and stack 0 |

The image has no section header table, no symbol table, no relocation
section, no interpreter, no dynamic loader, and no library. The entry
stub sets the stack, calls `coda_entry`, and exits with the returned
status. The runtime block field at offset 56 records internal ABI version 1.

### 12.7 Tail call

A native `tailcall @add(%a, %b)` in a function with the same signature
restores the caller's frame and jumps to `add` with `R_X86_64_PC32` or
`R_AARCH64_JUMP26`. The callee returns directly to the caller's caller.
The backend does not emit a call followed by a return for an eligible tail
call. A tail call with an aggregate temporary, a hidden result buffer in the
caller's frame, or a pending owned-span release is lowered to a normal call
followed by a return. A Wasm target emits the same terminator as
`return_call` when `tail-call` is declared and rejects it with V706 when the
feature is absent; this ELF64 backend accepts an eligible terminator.
