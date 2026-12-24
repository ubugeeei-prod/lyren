# Mach-O, PE/COFF, and board backends · 3

[← 23-backends-02](23-backends-02.md) · [Contents](README.md) · [24-sessions →](24-sessions.md)

[Extension proposal](contracts.md#extension-proposal) · “Wire v1” here denotes the proposed format · Part 3 of 3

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
[`18-targets.md`](18-targets.md) before emission.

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
