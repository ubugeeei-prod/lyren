# Other native targets

[Contents](README.md) · [Native machine code](machine.md) ·
[Instructions](instructions.md)

Status: proposed. This page says what other processors and object formats need besides
the [first part](machine.md). None of it is a condition for the main backend, except
that [M3](overview.md) wants floats and atomics on arm64 too.

The [path of main][machine] has the registers, frames, words, flat memory, streams,
charges and native emission for `aarch64_macos`, `aarch64_linux`, `riscv64_linux`,
`loongarch64_linux`, `ppc64le_linux`, and `s390x_linux` (big-endian). It is not
repeated here.

## 1. arm64

### 1.1 Registers and features

| Subject | Rule |
| --- | --- |
| Words | As in main |
| Floats and `v128` inside of Coda | Inputs in `v0` to `v7`, results in `v0` `v1`, all others in the shared words (16-byte aligned slots for `v128`) |
| Floats across a call | The low 64 bits of `v8` to `v15` survive it. A function that uses them restores them |
| Alignment | `sp` is always a multiple of 16. There is no red zone |

The feature `neon` is the baseline and `lse` permits the short atomics below. `sve`,
`sve2`, `crc`, `crypto`, `fp16`, `dotprod` and `pauth` are known names without a use
now.

### 1.2 Instructions

| Form | arm64 |
| --- | --- |
| `const` of a float | `movz` and `movk`, then `fmov`, or a load from constants |
| `fadd` `fsub` `fmul` `fdiv` `fsqrt` | The same names |
| `fma` `fmuladd` | `fmadd` |
| `feq` `flt` `fle` | `fcmp a, b`, then `cset` with `eq`, `mi`, `ls` |
| `bits` `from_bits` | `fmov` |
| `from_s` `from_u`, `widen` `narrow` | `scvtf` `ucvtf`, `fcvt` |
| `to_s` `to_u` | Bounds checks with `fcmp` (using NaN-safe condition codes: `b.le`/`b.lt` for `fcmp a, lo`, `b.ge`/`b.hs` for `fcmp a, hi` so NaN's `C=1,V=1` traps), then `fcvtzs` / `fcvtzu` (handles `i64` directly) |
| One NaN | Either inline NaN canonicalization (as on x86-64/Wasm, avoiding `msr fpcr` serialization across C calls) or `FPCR.DN` (bit 25) saved/set/restored at every export entry, new thread, and foreign call; see [open points](#6-open-points) |
| `ref`, `call_ref`, `tail_ref` | `adrp` and `add`, or `adr`. `blr`. `br` through `x16` or `x17` |
| `load_at` `store_at` | `ldrb` `ldrh` `ldr`, `strb` `strh` `str` |
| `copy_at` `fill_at` | Loops. A copy starts at the end if `to − from`, without a sign, is less than n |
| `atomic_load` | `relaxed` `ldr`, others `ldar`, in the width of `W` |
| `atomic_store` | `relaxed` `str`, others `stlr` |
| `atomic_rmw` with `lse` | `swp`, `ldadd` (`sub` with −a), `ldclr` for `and` with the inverse of a, `ldset`, `ldeor`, `ldumin` `ldumax` `ldsmin` `ldsmax` |
| `atomic_cas` with `lse` | `cas` and a comparison with the old word |
| Both without `lse` | A loop of `ldxr` and `stxr` |
| Orders of these | An acquire adds `a` or uses `ldaxr`, a release adds `l` or uses `stlxr`. `acq_rel` and `seq_cst` do both |
| `fence` | `acquire` is `dmb ishld`, all others are `dmb ish` |
| Volatile access | One access of exactly this width |

### 1.3 C convention `aapcs64`

| Subject | Rule |
| --- | --- |
| Integers, pointers | `x0` to `x7`, then the stack |
| `f32` `f64` | `v0` to `v7`, then the stack |
| Record of one to four floats of one type | One `v` register for each |
| Other record of up to 16 bytes | Whole in integer registers, or whole on the stack |
| Larger record | A pointer to a copy. Coda does not write into such a copy, and does not read it again after its own call |
| Results | `x0` `x1`, or `v0` to `v3` for a record of floats. A larger one goes to the address in `x8` |
| Kept by the callee | `x19` to `x29`, `sp`, low halves of `v8` to `v15`. `x30` has the return address |
| `x18` | Belongs to the platform and is never used |

macOS packs arguments on the stack at their own size and alignment. Linux gives each at
least 8 bytes.

## 2. Linux on arm64

Sections, symbols, layout and rules for linking are those of
[x86-64](machine.md#53-objects). The differences are these.

| Subject | Value |
| --- | --- |
| `e_machine` | 183 |
| Further symbol | `$x`, local, type 0, at 0 in `.text`. It marks code |
| System calls | `svc #0`, number in `x8`, arguments from `x0` on, result in `x0` |
| `read`, `write`, `rt_sigaction`, `exit_group` | 63, 64, 134, 94. `brk #0` stands behind the last one |

| Relocation `R_AARCH64_...` | Number | Value | Range |
| --- | --- | --- | --- |
| `ABS64` `ABS32` `ABS16` | 257 258 259 | S + A | All, 32, 16 bits without a sign |
| `PREL64` `PREL32` `PREL16` | 260 261 262 | S + A − P | All, 32, 16 bits with a sign |
| `MOVW_UABS_G0` `G1` `G2` `G3` | 263 265 267 269 | Bits 0, 16, 32, 48 and the 15 above | Bits above are 0 |
| `MOVW_UABS_G0_NC` `G1_NC` `G2_NC` | 264 266 268 | The same | Not checked |
| `MOVW_SABS_G0` `G1` `G2` | 270 271 272 | The same with a sign | Signed |
| `ADR_PREL_LO21` | 274 | S + A − P for `adr` | ±1 MiB |
| `ADR_PREL_PG_HI21`, `..._NC` | 275 276 | Distance in pages for `adrp` | ±4 GiB, 276 not checked |
| `ADD_ABS_LO12_NC` | 277 | Low 12 bits for `add` | |
| `LDST8` `LDST16` `LDST32` `LDST64` `LDST128`, each with `_ABS_LO12_NC` | 278 284 285 286 299 | Low 12 bits for a load or store, a multiple of its width | |
| `TSTBR14` `CONDBR19` | 279 280 | Distance for `tbz` `tbnz`, `b.cond` | ±32 KiB, ±1 MiB |
| `JUMP26` `CALL26` | 282 283 | Distance for `b`, `bl` | ±128 MiB |

An import is called with `CALL26` and left to with `JUMP26`. An address in code is
`ADR_PREL_PG_HI21` with `ADD_ABS_LO12_NC` or the `LDST` of its width, and in data it is
`ABS64`. The linker also reads types 0 and 273 (`LD_PREL_LO19`). The lowerer writes
neither, since it puts no constants between instructions.

For the other Linux ELF64 targets on main:
- `riscv64_linux` and `loongarch64_linux`: F0/F1 `ET_REL` objects linking with `lp64d`
  C code must emit double-float ELF `e_flags` (`EF_RISCV_FLOAT_ABI_DOUBLE = 0x4` and
  `EF_LOONGARCH_OBJABI_V1 | EF_LOONGARCH_ABI_DOUBLE_FLOAT = 0x43`); `riscv64` external
  calls use `R_RISCV_CALL_PLT` (`auipc+jalr`).
- `ppc64le_linux`: `["linux", n]` syscalls must negate `r3` when `CR0.SO` is set to
  match the `-4095..-1` error convention of `host.md`.
- `s390x_linux`: `clone` swaps `stack` and `flags` (args 1 and 2) and `mmap` (#90) takes
  a pointer to an argument struct; see `types.md` §9 for big-endian byte-order rules.
- All targets must keep `entry_frame` (`[limit]`, `passed`, `aside`) thread-local on
  the stack rather than at process-global addresses when `thread` or libraries are used.

## 3. macOS

Main writes an [object][object] with code, exports and calls of the system. The system's
linker makes the program. These rules extend that object.

| Subject | x86-64 | arm64 |
| --- | --- | --- |
| `cputype`, `cpusubtype` | `0x01000007`, 3 | `0x0100000c`, 0 |
| C convention | [`sysv64`](machine.md#52-conventions-at-a-c-boundary) | `aapcs64` |
| Page | 4,096 | 16,384 |

| Section | Flags | Contents |
| --- | --- | --- |
| `__TEXT,__text` | `0x80000400` | Code |
| `__TEXT,__const` | 0 | Constants, tables of a `switch` |
| `__TEXT,__coda_abi` | 0 | [Identity](machine.md#57-identity-of-an-object) |
| `__DATA,__data` | 0 | Data with a start value |
| `__DATA,__bss` | 1 | Zeros, file offset 0 |

All are aligned to 16 except the third one (on main, `coda/system/macos/object.lyr`
aligns `__TEXT,__text` to 4), and `align` in the file is the logarithm.
Every symbol has an underscore in front. Its type is `0x0e` for a private one, `0x0f`
for an export and `0x01` for an import. The order is private, exports, imports, and
`LC_DYSYMTAB` counts each group. Threads on `aarch64_macos` use `libSystem`
(`pthread_create` / `__ulock_wait` / `__ulock_wake`).

A relocation has 8 bytes: the place (4), then symbol (24 bits), relative (1), logarithm
of the width (2), extern (1), type (4). The addend stands in the code (for nonzero
addends on arm64 `PAGE21`/`PAGEOFF12`, prepend `ARM64_RELOC_ADDEND` type 10). The last
place comes first, as in main.

| Processor | Type | Number | Relative, width | Use |
| --- | --- | ---: | --- | --- |
| x86-64 | `UNSIGNED` | 0 | 0, 3 | Address in data |
| | `SIGNED` | 1 | 1, 2 | `[rip + x]` |
| | `BRANCH` | 2 | 1, 2 | Call or jump |
| | `SIGNED_1` `SIGNED_2` `SIGNED_4` | 6 7 8 | 1, 2 | `[rip + x]` with 1, 2 or 4 bytes behind it |
| aarch64 | `UNSIGNED` | 0 | 0, 3 | Address in data |
| | `BRANCH26` | 2 | 1, 2 | `b`, `bl` |
| | `PAGE21` | 3 | 1, 2 | `adrp` |
| | `PAGEOFF12` | 4 | 0, 2 | `add`, load, store |
| | `ADDEND` | 10 | 0, 2 | Nonzero addend immediately preceding `PAGE21`/`PAGEOFF12` |

A writer of whole programs without the system's linker is optional. It needs

- the segments `__PAGEZERO` (4 GiB from 0 without access), `__TEXT` from `0x100000000`
  (protection 5), `__DATA_CONST` and `__DATA` (3) and `__LINKEDIT` (1), each a multiple
  of the page,
- after them the commands `LC_DYLD_CHAINED_FIXUPS` / `LC_DYLD_EXPORTS_TRIE` (or legacy
  `LC_DYLD_INFO_ONLY` `0x80000022`), `LC_SYMTAB` 2, `LC_DYSYMTAB` 11,
  `LC_LOAD_DYLINKER` 14 with `/usr/lib/dyld`, `LC_LOAD_DYLIB` 12 with
  `/usr/lib/libSystem.B.dylib`, `LC_MAIN` `0x80000028`, `LC_BUILD_VERSION` 50 for macOS
  13, `LC_UUID` 27, `LC_FUNCTION_STARTS` 38, `LC_DATA_IN_CODE` 41 and
  `LC_CODE_SIGNATURE` 29,
- a UUID from the first 16 bytes of the SHA-256 of the unsigned image, with 4 as its
  version and 8 as its variant, and
- on aarch64 an ad-hoc signature (all Code Signature superblob and CodeDirectory header
  fields are **big-endian**): super blob `0xfade0cc0` with one code directory
  `0xfade0c02`, flag 2, SHA-256 of each 4,096 bytes, name `coda.` and that of the
  program.

## 4. Windows

### 4.1 C convention `win64`

| Subject | x86-64 |
| --- | --- |
| Arguments | The first four by position: `rcx` `rdx` `r8` `r9`, or `xmm0` to `xmm3` for a float at that place. Then the stack |
| Room for them | The caller leaves 32 bytes free right above the return address, for each call |
| Record of 1, 2, 4 or 8 bytes | As an integer, also if it has floats |
| Other record | A pointer to a copy |
| Result | `rax`, or `xmm0` for a float. A record of another size than 1, 2, 4 or 8 goes to the address in `rcx`, which comes back in `rax` |
| Kept by the callee | `rbx` `rbp` `rdi` `rsi` `rsp` `r12` to `r15`, `xmm6` to `xmm15` |
| Stack | As in `sysv64`, without a red zone |

On arm64 `win64` is [`aapcs64`](#13-c-convention-aapcs64). Calls inside of Coda have no
room of 32 bytes. An entry from C has to keep `rdi`, `rsi` and the `xmm` registers.

### 4.2 Objects

| Part | Contents |
| --- | --- |
| File header, 20 bytes | Machine `0x8664` or `0xaa64` (2), sections (2), time 0 (4), place of the symbols (4), their number (4), 0 (2), 0 (2) |
| Section, 40 bytes | Name (8), memory size and address 0 (4, 4), size and place in the file (4, 4), place of relocations (4), 0 (4), their number (2), 0 (2), flags (4) |
| Symbol, 18 bytes | Name (8), value (4), section, 0 for an import (2), type `0x20` for a function (2), class (1), further records (1) |
| Relocation, 10 bytes | Place (4), symbol (4), type (2) |

| Section | Flags without the alignment |
| --- | --- |
| `.text` | `0x60000020` |
| `.rdata`, `.codaabi` | `0x40000040` |
| `.data` | `0xc0000040` |
| `.bss` | `0xc0000080` |

An alignment of 16 adds `0x00500000`. Symbols stand in the order file (class 103),
sections (3, with one further record), private (3), exports (2), imports (2), and have
no underscore. A symbol with more than 8 letters has four zero bytes and its place in
the string table. A section with such a name has `/` and the place in decimal digits.
The string table follows the symbols and starts with its size in 4 bytes.

| `IMAGE_REL_AMD64_...` | Number | Use |
| --- | --- | --- |
| `ADDR64` `ADDR32` `ADDR32NB` | 1 2 3 | Address, short address, distance from the start of the image |
| `REL32`, `REL32_1` to `REL32_5` | 4, 5 to 9 | Call, jump, `[rip + x]`, with 0 to 5 bytes behind it |
| `SECTION` `SECREL` | 10 11 | Section, distance in it |

| `IMAGE_REL_ARM64_...` | Number | Use |
| --- | --- | --- |
| `ADDR32` `ADDR32NB` `ADDR64` | 1 2 14 | As above |
| `BRANCH26` `BRANCH19` `BRANCH14` | 3 15 16 | `b` `bl`, `b.cond`, `tbz` |
| `PAGEBASE_REL21` `REL21` | 4 5 | `adrp`, `adr` |
| `PAGEOFFSET_12A` `PAGEOFFSET_12L` | 6 7 | Low bits for `add`, for a load or store |
| `SECREL` `SECREL_LOW12A` `SECREL_HIGH12A` `SECREL_LOW12L` `SECTION` | 8 9 10 11 13 | Distance in a section |
| `REL32` | 17 | 32-bit distance |

A section has at most 65,534 relocations (`0xFFFF` is the COFF extended-relocation
overflow sentinel). Functions that move the stack also need `.pdata` and `.xdata`, or
Windows cannot walk the stack. Their form belongs to [unwinding](later.md).

### 4.3 Programs

The system's linker can make the program. A writer without it produces this image.

| Part | Value |
| --- | --- |
| DOS header | `0x5a4d` at 0, `0x80` at `0x3c`, zeros up to `0x80` |
| At `0x80` | `PE\0\0`, the file header with 240 for the size of what follows and flags `0x0022` (with `.reloc`) or `0x0023` (`RELOCS_STRIPPED` without `.reloc`), then the optional header |
| Optional header | `0x20b`, subsystem 3, 16 directories |
| Base | `0x140000000` on x86-64, `0x180000000` on arm64 |
| Alignment | 4,096 in memory, 512 in the file |
| `DllCharacteristics` | `0x0100` (`NX_COMPAT`) without `.reloc`, or `0x0160` (`NX_COMPAT \| DYNAMIC_BASE \| HIGH_ENTROPY_VA`) with `.reloc` |
| Directories in use | 1 imports, 3 unwinding, 12 import addresses |
| Imports | `ExitProcess` of `KERNEL32.dll`, for the start code only |
| Sections | At most 96 |

The start code calls `main` and then `ExitProcess` with the status.

## 5. Order of work

Each step is done when a sum, an object in data, a call of an import and a pointer to a
function link and run, in both directions with C.

1. Floats and atomics for `aarch64_macos` (M3).
2. F0/F1/F3 ELF64 objects and imports for `aarch64_linux`, then `riscv64_linux`,
   `loongarch64_linux`, `ppc64le_linux`, and `s390x_linux` (Wire v1 programs already
   run on all five).
3. Mach-O for `x64_macos`, then programs without the system's linker.
4. COFF for `x64_windows`, then `aarch64_windows`, then PE images.

## 6. Open points

| Question | State |
| --- | --- |
| `FPCR.DN` vs inline NaN canonicalization on aarch64 | C expects `FPCR.DN = 0` and `msr fpcr` serializes the pipeline on Apple Silicon. Decide before M3 between inline NaN canonicalization (matching x86-64/Wasm) and save/set/restore of `FPCR.DN` around exports, threads, and foreign calls |
| Page size of Linux on aarch64/loongarch64/ppc64le | Main already aligns segments to `65536` on `aarch64_linux`, `loongarch64_linux`, and `ppc64le_linux`; keep `65536` for F0/F1 images |
| Windows on aarch64 without `.reloc` | The system refuses an image that cannot move. So a static image is no choice there |
| macOS without `dyld` | The old text had such images. No released system starts them for a user, so they are left out |

[machine]: ../../machine/README.md
[object]: ../../arch/aarch64/README.md#object-file
