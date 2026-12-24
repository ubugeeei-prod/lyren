# Lowering pipeline · 3

[← 20-lowering-02](20-lowering-02.md) · [Contents](README.md) · [20-lowering-04 →](20-lowering-04.md)

[Extension proposal](contracts.md#extension-proposal) · “Wire v1” here denotes the proposed format · Part 3 of 4

## 10. Stage 7: relocation and symbol resolution

**Input.** Machine code with fixups, the symbol table, the section layout, the
object format, the target descriptor, the relocation model, and the code
model.

**Output.** A resolved object or image. The output contains the final section
offsets, the symbol table, the relocation records for a relocatable object,
the resolved relocations for an executable image, and the entry point.

**Preconditions.** The machine code is generated. Every symbol is defined,
imported, or declared as a dynamic import. The object format is supported. The
relocation model is one of the models allowed for the target. The code model
is `small`. The target's relocation rules, dynamic symbol rules, TLS rules,
unwind tables, GC metadata, and debug sections are known.

**Postconditions.** Every fixup is resolved or recorded as a relocation. Every
relocation is one of the target's v1 relocation types. Every relocation is
within its range and alignment. Every symbol has a final value. A static
model emits no dynamic relocation, dynamic loader, PLT, GOT, or interpreter.
A `pic`, `pie`, or `dynamic` model emits the target's dynamic symbol table,
relocation sections, PLT, GOT, stub, IAT, or module import as required, and
records the dynamic symbol versions. A dynamic symbol has a final binding
kind and version. The entry point is the entry stub, the platform wrapper,
the board startup, or the component WIT entry. The object passes the target's
reader checks. The relocation record is deterministic and sorted.

**Failure policy.** An unresolved symbol is rejected with V203. A relocation
whose value does not fit is a link error reported as V813; the image is not
published with a truncated value. An unsupported relocation type is rejected
with V706. A dynamic request that the target or feature set does not support
is rejected with V722. An object format that does not match the profile is
rejected with V714. A component target is emitted by the component backend;
an unsupported component operation is rejected with V706 or V730. An
unresolved dynamic symbol is a load-time error or V733.

### 10.1 ELF64 relocations

The v1 ELF64 backend emits only the following relocation types. A relocation
type outside this set is rejected with V706.

x86-64:

| Number | Type | Meaning | Range and overflow check |
| ---: | --- | --- | --- |
| 0 | `R_X86_64_NONE` | No operation; used only as a padding entry. | None. |
| 1 | `R_X86_64_64` | 64-bit absolute address. | Any 64-bit value. |
| 2 | `R_X86_64_PC32` | 32-bit PC-relative address. | `-2^31` through `2^31 - 1`; overflow is V813. |
| 4 | `R_X86_64_PLT32` | 32-bit PC-relative call or jump to an external, weak, or linkonce symbol. A static link resolves the symbol without a PLT; a dynamic link uses the PLT entry. | `-2^31` through `2^31 - 1`; overflow is V813. |
| 10 | `R_X86_64_32` | 32-bit zero-extended absolute address in the small code model. | `0` through `2^32 - 1`; overflow is V813. |
| 11 | `R_X86_64_32S` | 32-bit sign-extended absolute address in the small code model. | `-2^31` through `2^31 - 1`; overflow is V813. |
| 24 | `R_X86_64_PC64` | 64-bit PC-relative address in a table. | Any 64-bit value. |

AArch64:

| Number | Type | Meaning | Range and overflow check |
| ---: | --- | --- | --- |
| 0 | `R_AARCH64_NONE` | No operation; used only as a padding entry. | None. |
| 257 | `R_AARCH64_ABS64` | 64-bit absolute address. | Any 64-bit value. |
| 258 | `R_AARCH64_ABS32` | 32-bit absolute address. | `0` through `2^32 - 1`; overflow is V813. |
| 259 | `R_AARCH64_ABS16` | 16-bit absolute address in a table. | `0` through `2^16 - 1`; overflow is V813. |
| 260 | `R_AARCH64_PREL64` | 64-bit PC-relative address. | Any 64-bit value. |
| 261 | `R_AARCH64_PREL32` | 32-bit PC-relative address. | `-2^31` through `2^31 - 1`; overflow is V813. |
| 262 | `R_AARCH64_PREL16` | 16-bit PC-relative address. | `-2^15` through `2^15 - 1`; overflow is V813. |
| 263 | `R_AARCH64_MOVW_UABS_G0` | Bits 0 through 15 of an absolute address, checked. | Low 16-bit chunk. |
| 264 | `R_AARCH64_MOVW_UABS_G0_NC` | Bits 0 through 15 of an absolute address, unchecked. | Low 16-bit chunk. |
| 265 | `R_AARCH64_MOVW_UABS_G1` | Bits 16 through 31, checked. | Second 16-bit chunk. |
| 266 | `R_AARCH64_MOVW_UABS_G1_NC` | Bits 16 through 31, unchecked. | Second 16-bit chunk. |
| 267 | `R_AARCH64_MOVW_UABS_G2` | Bits 32 through 47, checked. | Third 16-bit chunk. |
| 268 | `R_AARCH64_MOVW_UABS_G2_NC` | Bits 32 through 47, unchecked. | Third 16-bit chunk. |
| 269 | `R_AARCH64_MOVW_UABS_G3` | Bits 48 through 63. | High 16-bit chunk. |
| 270 | `R_AARCH64_MOVW_SABS_G0` | Signed low 16-bit chunk of an absolute address. | Signed low 16-bit chunk. |
| 271 | `R_AARCH64_MOVW_SABS_G1` | Signed second 16-bit chunk. | Signed second 16-bit chunk. |
| 272 | `R_AARCH64_MOVW_SABS_G2` | Signed third 16-bit chunk. | Signed third 16-bit chunk. |
| 274 | `R_AARCH64_ADR_PREL_LO21` | `ADR` to a local symbol. | `-2^20` through `2^20 - 1`; overflow is V813. |
| 275 | `R_AARCH64_ADR_PREL_PG_HI21` | Page-relative high 21 bits for `ADRP`. | Signed 21-bit page displacement; overflow is V813. |
| 276 | `R_AARCH64_ADR_PREL_PG_HI21_NC` | Page-relative high 21 bits without the overflow check. | Page displacement. |
| 277 | `R_AARCH64_ADD_ABS_LO12_NC` | Low 12 bits of an absolute address. | Low 12 bits. |
| 278 | `R_AARCH64_LDST8_ABS_LO12_NC` | Low 12 bits of a byte access address. | Low 12 bits. |
| 279 | `R_AARCH64_TSTBR14` | Branch offset for `TBZ` or `TBNZ`. | Signed 14-bit word displacement; overflow is V813. |
| 280 | `R_AARCH64_CONDBR19` | Branch offset for `B.cond`. | Signed 19-bit word displacement; overflow is V813. |
| 282 | `R_AARCH64_JUMP26` | Branch offset for `B`. | Signed 26-bit word displacement; overflow is V813. |
| 283 | `R_AARCH64_CALL26` | Call offset for `BL`. | Signed 26-bit word displacement; overflow is V813. |
| 284 | `R_AARCH64_LDST16_ABS_LO12_NC` | Low 12 bits of a halfword access address. | Low 12 bits. |
| 285 | `R_AARCH64_LDST32_ABS_LO12_NC` | Low 12 bits of a word access address. | Low 12 bits. |
| 286 | `R_AARCH64_LDST64_ABS_LO12_NC` | Low 12 bits of a doubleword access address. | Low 12 bits. |
| 299 | `R_AARCH64_LDST128_ABS_LO12_NC` | Low 12 bits of a 128-bit access address. | Low 12 bits; the access must be 16-byte aligned. |

The `pic`, `pie`, and `dynamic` models additionally emit the target's dynamic
relocation types: `R_X86_64_GOTPCREL`, `R_X86_64_GOTPCRELX`,
`R_X86_64_REX_GOTPCRELX`, `R_X86_64_GLOB_DAT`, `R_X86_64_JUMP_SLOT`,
`R_X86_64_RELATIVE`, `R_X86_64_IRELATIVE`, and the TLS relocations
`R_X86_64_TLSGD`, `R_X86_64_TLSLD`, `R_X86_64_DTPOFF32`, `R_X86_64_DTPOFF64`,
`R_X86_64_TPOFF32`, and `R_X86_64_TPOFF64` on x86-64;
`R_AARCH64_ADR_GOT_PAGE`, `R_AARCH64_LD64_GOT_LO12_NC`,
`R_AARCH64_TLSGD_*`, `R_AARCH64_TLSLD_*`, `R_AARCH64_TLSIE_*`,
`R_AARCH64_TLSLE_*`, `R_AARCH64_TLSDESC_*`, `R_AARCH64_GLOB_DAT`,
`R_AARCH64_JUMP_SLOT`, `R_AARCH64_RELATIVE`, and `R_AARCH64_IRELATIVE` on
AArch64. A dynamic relocation is emitted only when `coda.v1.dynamic` is
declared and the descriptor's relocation model and loader support it. A
thread-local relocation is emitted only when `coda.v1.tls` is declared and
address space 6 is declared. The static model accepts no dynamic or TLS
relocation. The backend also accepts `R_X86_64_8`, `R_X86_64_PC8`,
`R_X86_64_16`, `R_X86_64_PC16`, and `R_AARCH64_LD_PREL_LO19` in an input
object and resolves them; the Coda writer emits no 8-bit or 16-bit address
relocation and no literal-pool relocation. A relocation outside the accepted
set is rejected with V706. A shared object, position-independent executable,
or dynamic image requires the matching relocation model and `coda.v1.dynamic`;
an unsupported request is rejected with V715 or V722.

### 10.2 Wasm indices

A Wasm module has no relocations. The emitter resolves every function index,
table index, global index, memory index, type index, element index, and data
segment offset before the module is written. A function reference is a table
index; a call is a function index; a global access is a global index. The
resolver checks that every index is in range and that every signature matches.
An out-of-range index is a compiler error; it must not be encoded. A Wasm
module that uses a mutable imported or exported global requires
`mutable-globals`; an atomic instruction requires `threads`; a function with
more than one scalar result requires `multi-value`; a vector instruction
requires `simd128`; a tail call requires `tail-call`; an exception operation
requires `exception-handling`. A dynamic Wasm module records its symbol table
in the `coda.dynamic` custom section and resolves imports and exports through
the host or component linker. A Wasm exception module records its landing
pads and types in the `coda.eh` custom section. A Wasm GC module records its
root maps and stack maps in the `coda.gc` custom section. A Wasm debug module
records the `name` and `coda.debug` custom sections. A component records its
identity in the component ABI extension record.

### 10.3 Sections and symbols

An ET_REL object has the core sections in the following order: the null
section, `.text`, `.rodata`, `.data`, `.bss`, `.symtab`, `.strtab`,
`.shstrtab`, `.rela.text`, `.rela.rodata`, `.rela.data`, `.coda.abi`, and
`.note.GNU-stack`. Every core section is present, including an empty section.
The `.coda.abi` section carries the 42-byte ABI version record of
`abi-and-calling-convention.md` section 2.1. The core relocation sections are
`.rela.text`, `.rela.rodata`, and `.rela.data`; `.bss` has no file bytes and
no relocation section. A module with the corresponding feature additionally
emits the target sections: `.eh_frame` and `.gcc_except_table` for exceptions,
`.coda.gc` for GC metadata, `.coda.abi.ext` for ABI extension records,
`.coda.debug` and the DWARF `.debug_*` sections for debug, `.tdata`, `.tbss`,
`.rela.tdata`, and `.rela.tbss` for TLS, and, for a dynamic model, `.dynsym`,
`.dynstr`, `.hash` or `.gnu.hash`, `.dynamic`, `.rela.dyn`, `.rela.plt`,
`.plt`, `.got`, `.got.plt`, `.interp`, and the dynamic sections required by
the model. A section that the target or feature set does not require is not
emitted. The backend does not emit `.init_array`, `.fini_array`, `.ctors`,
`.dtors`, `.init`, `.fini`, `.preinit_array`, `.comment`, `.note.gnu.build-id`,
`.zdebug_*`, `.group`, `.llvm_addrsig`, `.ARM.attributes`, or a `.data.rel.ro`
section unless a later v1 rule requires it. The AArch64 writer adds the
local mapping symbol `$x` at offset zero of `.text`; the x86-64 writer adds no
mapping symbol. The `.note.GNU-stack` section has size zero and flags zero, so
the linked stack is non-executable.

An ET_EXEC image has a loadable image and may have a section header table when
it carries non-allocatable debug or ABI extension sections; the default image
without debug has no section header table. A static ET_EXEC has an `RX` load
segment for text and read-only data, an `RW` load segment for data and BSS,
and a non-executable `PT_GNU_STACK`. A dynamic ET_EXEC or ET_DYN image
additionally has `PT_INTERP`, `PT_DYNAMIC`, and the load segments required by
the dynamic model. A module with exceptions has `PT_GNU_EH_FRAME` and the
allocatable `.eh_frame` and `.gcc_except_table` sections; a module with TLS
has `PT_TLS`; a module with debug has non-allocatable `.debug_*` sections; a
module with GC has the allocatable `.coda.gc` section. The Coda ABI note
`PT_NOTE` is present in every loadable image that carries the 42-byte ABI
version record. The symbol and section metadata for an executable may also be
carried in the optional LYRA artifact sections; the executable itself remains
the loadable image. The entry stub begins at `0x400120` in the default image.

The symbol table order is fixed: the null symbol, the file symbol, the local
symbols in declaration order (including local functions, local globals,
section symbols, mapping symbols, and generated trap or entry symbols), then
the global and weak symbols in declaration order (including exported
functions, exported globals, external definitions, and undefined imports). A
Coda function with `cc coda` has a local symbol; its name is the Coda
identifier unless it collides with a public symbol, in which case the writer
uses a local name with the prefix `.Lcoda.`. The entry symbol is the public
symbol `coda_entry` with `STB_GLOBAL`, `STT_FUNC`, and `STV_DEFAULT`. An
undefined symbol is an import or a dynamic import. `STT_TLS` is emitted only
when `coda.v1.tls` and address space 6 are declared; otherwise it is rejected
with V709 or V717. `SHN_COMMON` and `STT_GNU_IFUNC` are rejected with V709 or
V717. A dynamic symbol has a `STB_GLOBAL`, `STB_WEAK`, or `STB_LOCAL` binding
and a version when the profile supports symbol versioning. A duplicate symbol,
a decoration collision, or a symbol that violates the object format is
rejected with V717 or V709.

The section layout is deterministic. Section offsets are assigned in section
index order with each section's alignment; padding bytes are zero. The
relocation records are sorted by section, offset, symbol index, and type. No
timestamp, build path, host name, or random value is written. The output is
byte-identical for the same inputs.

### 10.4 Other target relocations

The ELF32 board writer emits the ARM Thumb-2 relocation types for the
`.text`, `.rodata`, `.data`, `.ARM.exidx`, and `.ARM.extab` sections. A direct
call or branch uses the Thumb branch relocation for the selected instruction;
a literal address uses the ARM absolute or PC-relative relocation; a
read-only constant uses the section-relative relocation; a function pointer in
data uses the 32-bit absolute relocation. The board profile has no dynamic
relocation and no TLS relocation. The board raw flash image has no
relocations; every address is resolved before the image is written.

The Mach-O writer emits the x86-64 and ARM64 relocation types of
`backend-future.md` section 2.5, including the GOT and TLVP relocations for a
dynamic model and TLS, the branch relocations for calls and tail calls, and
the page-relative relocations for data. The PE/COFF writer emits the x86-64
and ARM64 relocation types of `backend-future.md` section 6.3, including the
image-relative and section-relative relocations, the import and IAT
relocations for a dynamic model, and the base relocation entries for a
relocatable image. The Wasm writer emits no relocations; it resolves every
function, table, global, memory, type, element, and data-segment index before
emission and records dynamic symbols in `coda.dynamic`.

A relocation whose target section, symbol, addend, or range is invalid is
rejected with V706 or V813. A dynamic relocation whose symbol version or
binding kind is invalid is rejected with V733. An exception or GC relocation
that points outside its metadata section is rejected with V729 or V728.

## 11. Stage 8: emission

**Input.** The resolved object or image, the target descriptor, the source map
artifact, the proof records, the options, and the artifact container request.

**Output.** The target bytes; the code artifact (kind 5); the proof records
(kind 3); the source map (kind 6) when present; the Wire v1 module (kind 4)
when the container is requested; the checked interface (kind 1); the GC,
unwind, debug, component, board, and dynamic metadata (kinds 8 through 13)
when present; the ABI extension records (kind 14) when present; and the
dependency observations (kind 7) when the container is requested.

**Preconditions.** Every required stage validated. Every resource contract is
met. Every ABI, relocation, and symbol check passed. The source map is
consistent with the module and the target. The target is supported. The output
size is within the artifact limits.

**Postconditions.** The emitted bytes are canonical. The ELF64 header,
program headers, sections, symbols, and relocations are valid. The Wasm module
passes the Wasm validator; a component passes the component validator; a
Mach-O, PE/COFF, ELF32, or raw flash image passes its target validator. The
output contains only reachable code and data. The output contains no proof
term, no certificate, no compiler state, and no package index. The source map
is a separate kind 6 artifact. The proof records are separate kind 3
artifacts. Core debug sections are emitted only when the debug option is
enabled; they are non-allocatable and do not change the loadable image. The
output carries the 42-byte ABI version record and the ABI extension records
required by the module. The emission is atomic: a failure writes no output
byte. The output is byte-identical to a cold build.

**Failure policy.** A failed emission writes no bytes. A failed target
validation does not replace Coda verification; both must pass. A failed source
map decode does not affect the module or the executable; the map is optional.
A container that fails a digest or framing check is rejected.

### 11.1 ELF64 emission

The executable is `ET_EXEC` for the static and dynamic models or `ET_DYN` for
the PIE model. The header records the target machine, the entry point, the
program header count, and the flags. A default image without debug has
`e_shoff`, `e_shnum`, and `e_shstrndx` zero; an image with non-allocatable
debug or ABI extension sections has a section header table for those sections.
The static program header table has an `RX` load segment, an `RW` load
segment, and a non-executable `PT_GNU_STACK`; a dynamic image additionally has
`PT_INTERP`, `PT_DYNAMIC`, and the load segments required by the model; a
module with exceptions has `PT_GNU_EH_FRAME`; a module with TLS has `PT_TLS`.
The entry point is the entry stub of section 9.3, at `0x400120` in the default
image. A static executable has no interpreter, dynamic section, dynamic symbol
table, relocation table, PLT, GOT, TLS segment, or `DT_NEEDED` entry. A
dynamic executable has the dynamic sections, dynamic symbols, dynamic
relocations, PLT, GOT, interpreter, and `DT_NEEDED` entries required by its
relocation model. The relocatable object is `ET_REL`, has no program headers,
and has the sections of section 10.3 for its feature set. The backend checks
the header fields, the segment permissions, the section offsets, the symbol
table, the relocation ranges, the dynamic symbol versions, the unwind tables,
the GC metadata, and the debug sections before publication. Symbol and section
metadata for an executable may also be carried in the optional LYRA artifact
sections; the executable remains the loadable image.

### 11.2 Wasm emission

The Wasm module uses the type, import, function, table, memory, global, export,
element, code, and data sections in the canonical order. The function types
match the physical signatures. The imports are the declared imports. The
memory is memory 0 with the declared limits. The globals include the stack
pointer and the module globals. The exports include `coda_entry` and the
declared exports. The element section initializes the function table. The code
section contains the function bodies. The data section contains the
initialized globals and constant data. The module is validated by the Wasm
validator before publication. A component module is emitted by the v1
component backend with its core module, canonical lift and lower operations,
WIT imports and exports, and component identity. The backend emits one
`coda.abi` custom section after the last core section carrying the 42-byte ABI
version record. A module with exceptions emits the tag section and the
`coda.eh` custom section; a module with GC emits the `coda.gc` custom
section; a module with debug emits the `name` and `coda.debug` custom
sections; a module with dynamic linking emits the `coda.dynamic` custom
section. The source map remains a separate kind 6 artifact and is not embedded
in the module.

### 11.3 Mach-O, PE/COFF, ELF32, and raw flash emission

The Mach-O backend emits an `MH_OBJECT`, `MH_EXECUTE`, or `MH_DYLIB` with the
sections, symbols, relocations, load commands, dynamic stub and GOT data,
unwind tables, GC metadata, debug sections, and ABI records of
[`23-backends.md`](23-backends.md). The PE/COFF backend emits a COFF
object, PE image, or PE DLL with the sections, symbols, relocations, import
and export directories, SEH tables, GC metadata, CodeView debug sections, and
ABI records of [`23-backends.md`](23-backends.md). The ELF32 board backend
emits an ELF32 object or executable with the vector table, startup, interrupt
vectors, unwind tables, GC metadata, debug sections, and ABI records of
[`23-backends.md`](23-backends.md). The board raw flash output emits the
vector table at offset zero, the flash header with the ABI record and board
identity, the code and read-only data, and the initialized data image. Each
backend validates its output against its target reader before publication.

### 11.4 Artifact mapping

The Coda artifact uses the LYRA 1.0 container of
`lyren/.x/spec/34-artifacts.md`. Kind 1 carries the checked interface:
target descriptor digest, internal ABI version, ABI extension flags and
record digests, binding records, exports, signatures, effect rows, feature
set, memory profile, and summary records. Kind 2 carries transparent
definitions. Kind 3 carries the proof records and evidence. Kind 4 carries the
Wire v1 binary module. Kind 5 carries the target object, Wasm module, or raw
flash image. Kind 6 carries the source map. Kind 7 carries the dependency
observations. Kind 8 carries GC metadata. Kind 9 carries unwind metadata.
Kind 10 carries debug metadata. Kind 11 carries component metadata. Kind 12
carries board metadata. Kind 13 carries dynamic metadata. Kind 14 carries the
`CABX` ABI extension records. The container does not replace the Wire v1
reader. The proof records and the source map are not part of the executable.
The code artifact digest, the Wire module digest, the target digest, the ABI
extension digests, the GC, unwind, and dynamic metadata digests, and the
debug section digests bind the artifact to one module.

## 12. Debug and source-map artifacts

Wire v1 defines the Coda source map codec 1 (`CSM1`) as a kind 6 artifact.
The source map maps Wire v1 byte ranges to source file ranges. It is produced
from the front end and the binding; the lowering pipeline consumes it and
preserves it unchanged because the Wire v1 module is immutable. The source map
is optional, untrusted, and has no effect on verification, optimization, or
execution. It binds the target descriptor digest and the Wire v1 binary module
digest. A map for another target or another module is rejected. The map's
records are ordered by function, block, instruction, wire offset, and source
offset; a duplicate record is rejected; every wire range lies inside the
module; every file id exists; every source range lies inside the source file
when the file bytes are available.

The lowering pipeline does not embed the source map in the executable. When
the debug option is enabled and the module declares `coda.v1.debug`, the
pipeline emits the target's debug sections of
[`19-abi.md`](19-abi.md) section 17:
DWARF version 5 for ELF64, ELF32, Mach-O, and the board; CodeView for PE/COFF;
the `name` and `coda.debug` custom sections for Wasm and component; and the
non-loaded `.debug_*` sections of the ELF32 board output. Debug sections are
non-allocatable and are not loaded. The pipeline's wire-to-code correspondence
is part of the translation-validation proof record: for each function, block,
instruction, call site, and trap site, the record gives the code section,
offset, length, and the corresponding Wire offset and length. The record is
evidence in kind 3; it is not a debug artifact and is not published in the
executable. The debug sections may reference the kind 3 wire-to-code record
and the kind 6 `CSM1` source map. A debugger that needs source positions
composes the kind 3 wire-to-code record with the kind 6 `CSM1` source map. A
debug section that changes the loadable image is rejected with V731. A
consumer that needs a standard machine-code debug format uses the target's
`debug_model` section; it must not embed that format in an executable unless
the debug option requests it.

The source map is preserved across every IR transform pass. A pass that
changes spans updates the map or records the new span; it does not drop a
span that a debugger or source map needs. A pass that changes the Wire module
produces a new module digest and invalidates the old map. A pass that changes
only proof terms with the same checked domain and codec leaves the layout
identity and the source map valid. The source map is not used to authorize
execution; its ranges are claims.

## 13. Cost model and budgets

The cost model is the deterministic static model of `pass-interface.md`
section 5. The quantities are `code_bytes`, `data_bytes`, `stack_bytes`,
`heap_bytes`, `work_units`, `estimated_cycles`, `suspensions`, and
`copy_bytes`. Each quantity has a status: `exact`, `proved_upper_bound`,
`estimate`, `measurement`, or `unknown`. A guarantee is never replaced by an
estimate. A measurement requires a workload, an artifact identity, and
hardware; a measurement is not a stage input and is not part of a budget
decision.

The lowering stages use the cost model as follows. Legalization records the
cost of each candidate expansion and selects the deterministic minimum. The
instruction selector records the cost of each candidate pattern and selects
the minimum. The register allocator records the spill and reload cost and
prefers the lower cost. The stack-frame stage records the frame size and the
stack alignment. The relocation and emission stages record the final
`code_bytes`, `data_bytes`, and relocation count. The cost record names the
quantity, the unit, the status, the value, the assumptions, the target, the
optimization profile, and the provenance. The record is stored in the
artifact and is not part of the emitted program. A cost claim that a later
stage invalidates is invalidated with the body, target, feature, layout, or
link change that caused it.

The optimization profile selects the objective. A speed profile prioritizes
estimated critical path and throughput, then deployed bytes. A size profile
prioritizes final deployed byte savings, including helpers and padding, then
estimated cycles. A tie is broken by the stable candidate identity, never by
elapsed compilation time, worker order, host address, or hash order. The
pipeline does not use wall-clock time to choose a layout or a pattern. A time
limit may abort a run; it must not silently select a different optimization.

The budgets are deterministic bounds on the work a stage may perform. The
defaults for the closed passes are those of `pass-interface.md` section 6:
`instruction-selection` uses `max_pattern_matches 1000000` and
`max_expansion_ratio 8`; `register-allocation` uses
`max_registers_per_class 256`, `max_spill_slots 65536`, and `max_iterations 32`;
`layout-optimization` uses `max_candidate_layouts 1024` and
`max_solver_steps 100000`. The lowering stages use the following defaults:

| Stage | Budget fields and defaults |
| --- | --- |
| `legalize` | `max_expansions_per_function 1000000`, `max_expansion_ratio 8`, `max_guard_blocks_per_function 65536`, `max_temporaries_per_function 65536`. |
| `lower-calling-conventions` | `max_argument_moves_per_call 4096`, `max_stack_argument_bytes 65536`, `max_parallel_move_cycle 64`. |
| `build-stack-frame` | `max_frame_bytes` equal to the function's `max_stack_bytes` when present and 1048576 otherwise; `max_probe_pages 65536`; `max_slots_per_function 65536`. |
| `materialize-calls` | `max_calls_per_function 1000000`, `max_parallel_move_cycle 64`. |
| `resolve-relocations` | `max_relocations_per_module 1000000`, `max_symbols_per_module 65536`. |
| `emit` | The artifact limits of 268435456 bytes per section and 1073741824 bytes per file. |

A stage stops when it reaches a budget and reports `budget_exhausted` with the
field that was reached. A required stage that exhausts a budget blocks
publication. An optional candidate that exhausts a budget is rejected and the
last checked candidate is retained. A budget may be lowered by a pipeline
profile and may not be raised above the target's hard limit. The budget is an
input to the stage and to the cache key.

The resource contracts of MASTER-LEDGER section 12.2 are checked after
legalization, after register allocation, and after frame construction. A
required `max_alloc_calls`, `max_alloc_bytes`, `max_stack_bytes`, `max_work`,
or `max_suspensions` that is not met blocks publication. The cost model's
`work_units` is not the reference interpreter's fuel; the two quantities are
separate. A resource contract is a function attribute, not a type. A pass may
strengthen a bound, never weaken a required one.

## 14. Translation validation and proof records

Every stage produces a proof record. The record names the input, the output,
the rule, the side conditions, the simulation relation, the target descriptor,
the target feature set, the memory profile, the checker revision, and the
validator revision. The validator recomputes the obligations from both bodies;
it does not trust an optimizer assertion, a pragma, a profile hint, or a
passing sample. A proof record without a validation record blocks publication
for a required stage. A rejected optional rewrite retains the last checked
body. A required failed validation blocks publication.

The stage-specific obligations are the pass obligations of `semantics.md` and
`translation-validation.md`: entry ABI, returns, externally observable memory,
traps, calls, volatile and device events, divergence, origins, resource
contracts, debug spans, and the simulation relation. The lowering pipeline
adds the following obligations:

1. **Legalization.** Every input value, trap, effect, and origin is preserved
   by the LIR form. Every undischarged check is an explicit guard. No target
   feature is used without a declaration.
2. **Calling conventions.** The physical signature is the Coda signature
   without the state and certificate lanes. Every argument and result is in
   its convention's location, including vector, wide, view, collection,
   handler, cont<A,B>, thread, channel<T>, GC, and exception values. The entry,
   status, owned-span, callback, GC, unwind, dynamic, and feature-dispatch
   protocols are satisfied.
3. **Instruction selection.** The simulation relation of section 6.1 holds.
   The stutter measure decreases. The trap map is exact. The feature
   requirement set is a subset of the target feature set.
4. **Register allocation.** The witness of section 7.3 satisfies O-REG-1
   through O-REG-7. The spill and reload traffic preserves values and origins.
5. **Stack frame.** The frame layout is complete and disjoint. The stack
   alignment, callee-saved saves, stack probes, and stack limit check hold.
   The resource bound is met.
6. **Call sequences.** The argument moves, hidden result pointers, stack
   argument copies, parallel moves, indirect-call checks, tail-call jumps,
   dynamic call sequences, exception landing pads, GC safepoints, feature
   dispatch entries, and entry stubs satisfy the ABI.
7. **Relocation.** Every fixup is resolved or recorded. Every relocation is in
   range. A static model emits no dynamic relocation, PLT, GOT, or interpreter.
   A dynamic model emits the target's dynamic sections, symbols, versions,
   relocations, and loader data.
8. **Emission.** The output is canonical, valid, reachable-only, and free of
   proof terms, certificates, compiler state, and package indexes. The source
   map is a separate kind 6 artifact. Debug sections are non-allocatable and
   do not change the loadable image. The 42-byte ABI version record and the ABI
   extension records are present.
9. **Exceptions.** Every throw, catch, landing pad, cleanup, and resume uses
   the target's unwind model; every `nounwind` boundary is checked; no trap
   runs cleanup.
10. **Garbage collection.** Every live GC reference at every safepoint is in
    the stack map; every GC store executes its barrier; every root and handle
    is recorded; the GC metadata is consistent with the target.
11. **Dynamic linking.** Every dynamic import, export, relocation, version,
    and loader entry is consistent with the target; an unresolved symbol is
    not silently zero.
12. **Feature dispatch.** Every variant is a subset of the descriptor feature
    set; every dispatch table has a matching entry or traps with T33; every
    cross-feature link is guarded or rejected with V732.
13. **Debug.** Every debug section is non-allocatable and does not change the
    loadable image; every debug record is consistent with the source map and
    the wire-to-code record.

A published artifact records the baseline module identity, the target
descriptor digest, the internal ABI version, the memory profile, the module
feature set, the target feature set, the ABI extension flags, the feature
variants, the dispatch tables, the pass results, the proof-record hashes, the
checker revision, the validator revision, the source map digest when present,
and the debug section digests when present. A failed update preserves the
published module, the counters, the cache, and the model.
