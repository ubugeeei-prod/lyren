# Mach-O, PE/COFF, and board backends · 2

[← 23-backends](23-backends.md) · [Contents](README.md) · [23-backends-03 →](23-backends-03.md)

[Coda Wire alpha](contracts.md#extension-proposal) · “Wire v1” here denotes this proposal · Part 2 of 3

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
ABI defined in [`19-abi.md`](19-abi.md)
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
[`19-abi.md`](19-abi.md) section 4.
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
[`19-abi.md`](19-abi.md) section 5.4
defines the Windows x86_64 and Windows ARM64 register, aggregate, stack, and
unwind rules because the closed target table assigns `win64` to both
Windows triples. This file repeats the target-specific object-format and
unwind details.

## 7. Board backend: Thumb-2 and AAPCS32

The board backend emits `thumbv7m-unknown-none-eabi` with `coda.v1.board`.
The target descriptor carries the board block of
[`18-targets.md`](18-targets.md) section 2.3. The backend emits
an ELF32 object, an ELF32 executable, a raw flash image, or both, as selected
by `board.output`. Lyren names this target `thumbv7m-none-eabi`. That is a
Lyren key and not a Coda triple. [Chapter 26](26-lyren-04.md) maps it.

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
executes the Coda handler body. It leaves ranges that the source declares
[`noinit`](https://github.com/ubugeeei-prod/lyren/blob/a12ed0e2/lyren/.x/spec/36-freestanding.md) untouched. The generated epilogue calls `coda_entry`,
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
[`19-abi.md`](19-abi.md) section 5.5.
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

`coda_flash_header` belongs to this proposal. The freestanding chapter of Lyren
does not mention such a header.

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
