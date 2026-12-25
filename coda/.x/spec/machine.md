# Native machine code

[Contents](README.md) · [Other native targets](machine-2.md) ·
[Instructions](instructions.md) · [Memory](memory.md) · [Wasm](wasm.md)

Status: proposed. This page says how a verified module becomes a program or an object
for `x64_linux` (Linux on x86-64). With its [second part](machine-2.md) it replaces
chapters 18, 19, 22, 23 and the native parts of chapter 20.

Main already has a shared [machine path][machine] (`coda/machine`) and seven Wire v1
[targets][targets] across `coda/arch/` and `coda/system/`, including [`x64_linux`][x86]
and `aarch64_macos`. Its choice of registers, witness and moves are shared. This page
adds what `x64_linux` needs for Coda Wire alpha (F0–F5). "Main" in a table marks a rule
that already exists on main.

## 1. Rules for all native targets

1. Only a verified module is lowered. The target, its features and the options are
   inputs beside the module. The host is never asked for one of them.
2. The same inputs give the same bytes. No time, path, host name or order of work
   changes the output.
3. Each instruction becomes a finite sequence with the same result, the same trap and
   the same order of effects. It touches no memory except that of the instruction and
   the frame.
4. A trap comes before any effect of its instruction. Traps with nothing observable
   between them may share one exit ([ADR-071](decisions.md#adr-071)).
5. `state` and `own` have no code, no register and no place in a signature.
6. The verifier has proved every access to owned memory
   ([ADR-074](decisions.md#adr-074)). The code has no check for them, no table of
   objects and no bitmap. Flat memory keeps its comparison with the size, unless the
   lowering [shows itself](optimization.md#55-lowering-to-a-target) that it holds.
7. The lowerer adds no allocator, no libc and no call that the module does not show. Its
   own routines are private code in the image.
8. A failure publishes nothing. Output goes to a temporary file that gets its name at
   the end.

### 1.1 Steps

| Step | Result | Check |
| --- | --- | --- |
| Verify | The module, or a refusal | [Verifier](verification.md) |
| Select | Instructions with their fixed registers and flags | Each sequence is compared with the interpreter |
| Choose spots | A register or slot for each value | The [witness][witness] of main, W1 to W5 |
| Build frames | Size, saved registers, offsets | No overlap, alignment, all saved registers restored |
| Resolve | Distances between functions, relocations for the rest | Each value fits its field |
| Write | Object or image | A format checker of the target |

The witness of main covers registers that a call changes. For x86-64 it also has to
empty every register that [section 4](#4-instructions) names as fixed or changed.

### 1.2 Targets

Target names follow Lyren's `<processor>_<system>` convention ([chapter 35][l35t]),
matching [`coda/targets`][targets].

| Target | Format | Byte order | C convention | Largest alignment | Needed feature | State |
| --- | --- | --- | --- | ---: | --- | --- |
| `x64_linux` | ELF64 | little | `sysv64` | 64 | `sse2` | Main (Wire v1); first condition for alpha ([ADR-077](decisions.md#adr-077)) |
| `aarch64_macos` | Mach-O | little | `aapcs64` | 16 | `neon` | Main (Wire v1); alpha in [second part](machine-2.md) |
| `aarch64_linux` | ELF64 | little | `aapcs64` | 16 | `neon` | Main (Wire v1 programs); alpha in [second part](machine-2.md) |
| `riscv64_linux` | ELF64 | little | `lp64d` | 16 | `rv64gc` | Main (Wire v1 programs); alpha in [second part](machine-2.md) |
| `loongarch64_linux` | ELF64 | little | `lp64d` | 16 | `lp64d` | Main (Wire v1 programs); alpha in [second part](machine-2.md) |
| `ppc64le_linux` | ELF64 | little | `elfv2` | 16 | `altivec` | Main (Wire v1 programs); alpha in [second part](machine-2.md) |
| `s390x_linux` | ELF64 | big | `s390x` | 16 | `z13` | Main (Wire v1 programs); alpha in [second part](machine-2.md) |
| `x64_macos` | Mach-O | little | `sysv64` | 64 | `sse2` | [Later step](machine-2.md) |
| `x64_windows`, `aarch64_windows` | COFF | little | `win64` | 64, 16 | `sse2`, `neon` | [Later step](machine-2.md) |

All have 64-bit pointers and a stack aligned to 16 bytes (8 bytes on `s390x_linux` per
ABI). All are little-endian except `s390x_linux`, which is big-endian; Wire v1 flat
memory keeps little-endian byte order on every target. Wasm has
[its own page](wasm.md). [Boards](later.md#35-boards-board) and
[targets without an operating system](later.md#36-targets-without-an-operating-system)
come later. Any other name is refused.

### 1.3 Features of the processor

The lowerer uses an instruction only if the target names its feature. A feature that is
not on the list is refused. A choice at run time
is the form [`feature`](vectors.md#4-processor-features), with names such as `x86_64.avx2`.

| x86-64 | What it permits |
| --- | --- |
| `sse2` | Baseline: all of section 4 without another mark |
| `fma`, with `avx` | `vfmadd` for `fma` and `fmuladd` |
| `sse4.1` | Rounding instructions for library code |
| `bmi2` | Shifts without `cl` |
| `popcnt`, `lzcnt`, `bmi1` | Counting bits, once a [form](instructions.md#12-open-points) exists |
| `cx16` | Nothing now. No access has 16 bytes |
| `sse3`, `ssse3`, `sse4.2`, `avx`, `avx2`, `avx512f`, `avx512bw`, `avx512dq`, `avx512vl` | [Vectors](vectors.md#5-lowering). `avx` also for `fma` |

## 2. Registers and calls inside of Coda

This convention is private. Only functions of one build use it, and an import or export
never does. Its version is 1 and changes with any rule of this section.

| Registers | Use | From |
| --- | --- | --- |
| `rax` `rcx` `rdx` `rsi` `rdi` `r8` `r9` `r10` | Values. A call may change them all | Main |
| `rbx` `rbp` `r12` `r13` | Values that live across a call. A function restores those that it uses | Main |
| `r14` `r15` | Reserved for `room` (`R`) and `budget` (`U`) on main; free for callee-saved values if unused in a module | Main |
| `r11` | Belongs to the lowerer inside of one operation or move | Main |
| `rsp` | Stack pointer | Main |
| `xmm0` to `xmm15` | Floats and `v128` vectors. A call may change them all, so one that lives across a call has a slot | |
| Flags | Never live across a call | |

There is no frame pointer in plain functions; functions with a `slot`, dynamic stack
limit, or >8 passed values use a thread-local entry frame on the stack (never global
mutable scratch/passing addresses when `thread` or library exports are present).

| Part of a call | Place |
| --- | --- |
| Inputs that are words, `ptr` or `fn` | On main: all 8 volatile registers (`rax` `rcx` `rdx` `r8` `r9` `r10` `rsi` `rdi`); alpha keeps up to 8 GPRs |
| Inputs that are floats or `v128` | `xmm0` to `xmm7`, counted on their own |
| Results | Up to 8 GPRs (as on main; `rax` first), and `xmm0` `xmm1` for floats/`v128` |
| Outcomes | The number of the outcome in `rax`, as a first result. Then the results of that outcome in the remaining result registers. All outcomes use the same places |
| All further inputs and results | [Shared words][calls] in the thread's entry frame, as on aarch64 |

- An `i32` in a register has zeros above it. Each instruction with a 32-bit result does
  that by itself. An `f32` uses the low 32 bits, and nothing reads the others.
- The shared words are filled right before a call, tail call or return and emptied first
  behind it. So a `tail` never needs a deeper stack
  ([ADR-072](decisions.md#adr-072)). There are no stack arguments, no buffer for results
  and no copies of records inside of Coda.
- `call_ref` needs no check for null and none for the signature.
- `tail` to an import is refused by the verifier (matching `ref` of an import), avoiding
  ABI mismatches with syscalls, `choose`, narrow-integer return extension, and `FPCR`.

Main describes how to order [moves that happen at once][moves]. On x86-64 `r11` or
`xchg` breaks a circle.

## 3. Frames and stack

From high to low addresses a frame has these parts.

| Part | Size and alignment |
| --- | --- |
| Return address | 8, pushed by the call |
| Saved registers that the function uses | 8 each |
| Objects of `slot` | Their size at their alignment. Size 0 takes nothing |
| Slots of values | 8 for each scalar word, float or pointer; 16 (16-byte aligned) for each `v128` |
| Arguments of foreign calls on the stack, and the 32 bytes that `win64` wants | The largest need of all calls, aligned to 16 |
| Padding | So that `rsp` is a multiple of 16 |

| Rule | |
| --- | --- |
| Alignment | At an entry `rsp` mod 16 is 8. So `rsp` goes down by a multiple of 16 plus 8, and is a multiple of 16 at each call |
| No frame | A function without a call, a `slot` and a slot has none. It changes only registers that a call may change |
| Objects above 16 | An object with alignment A > 16 takes A − 16 bytes more, and its address is rounded up |
| Red zone | Not used. Nothing below `rsp` keeps a value |
| Way out | Each `return`, `tail` and `tail_ref` restores the registers and `rsp`. A trap does not |
| Slots | Written before they are read. A slot keeps all bits, also those of a NaN |
| Large frames | More than 4,096 bytes: the code touches each page in order, from the top, before it uses the frame |
| Largest frame | 1,048,576 bytes, else the module is refused |

The stack has to hold what the module admits. [Memory](memory.md#10-stack-capacity) says
how the lowerer computes the reserve from the charges and the frames. A function of a
module without such charges compares first, as on arm64, before it touches its frame:

```text
lea  r11, [rsp - size]
cmp  r11, [limit]          ; lowest place, in the frame of the entry
jb   out_of_stack
sub  rsp, size
```

Only a function with a call needs this. A program of Lyren must not end there, so its
build fails if a cycle of calls has neither a charge nor a bound.

## 4. Instructions

`d` is the result and `a b` are the operands in their spots. `M` is the register with
the start of flat memory, `U` that of the units, `R` that of the room. `trap` is the
shared exit of [section 5.4](#54-start-and-end-of-a-program). Any other sequence with
the same result is allowed.

Most x86-64 operations overwrite their first operand. So a result wishes for the spot of
that operand, else a move goes in front. One operand may be a slot.

### 4.1 Words

| Form | x86-64 | Registers |
| --- | --- | --- |
| `const` | `mov r32, n`. Negative `i64`: `mov r64, simm32` if it fits, else `movabs` | |
| `add` `sub` `and` `or` `xor` | The same name. `lea d, [a + b]` or `[a + n]` adds without overwriting | |
| `mul` | `imul d, b` or `imul d, a, n` | |
| `div_u` `rem_u` | `test b, b`, `jz trap`, `xor edx, edx`, `div b` | a in `rax`. `rdx` changes. b in neither. Quotient `rax`, remainder `rdx` |
| `div_s` `rem_s` | `test b, b`, `jz trap`, `cmp b, -1`, `je L`, then `cdq` or `cqo`, `idiv b`. At L: `neg eax` (`i32`) or `neg rax` (`i64`) for the quotient, `xor edx, edx` for the remainder | The same |
| `shl` `shr_u` `shr_s` | `shl` `shr` `sar` by `cl`, or by a literal modulo the width | b in `rcx`, d elsewhere |
| `eq` `ne` `lt_u` `lt_s` | `cmp a, b`, then `sete` `setne` `setb` `setl` and `movzx` | |
| `wrap`, `extend_u` | `mov r32, r32`. Nothing if it is an `extend_u` that keeps its register | |
| `extend_s` | `movsxd` | |

- A literal divisor other than 0 needs no test for 0, and one other than −1 no branch
  around `idiv`. The processor would fault for the minimum divided by −1.
- A comparison whose only use is the `switch` or `check` right behind it stays in the
  flags. Between `cmp` and the jump stand only `mov` and `lea`, so a 0 is written there
  with `mov` and not with `xor`.
- A literal operand has 32 bits and is extended with its sign. A larger one goes through
  `r11`.

### 4.2 Floats

The table shows `f64`. For `f32` read `ss` for `sd`, and `movd` for `movq`.

| Form | x86-64 |
| --- | --- |
| `const` | `movabs r11, bits`, `movq d, r11`, or a load from `.rodata`. Zero is `xorps d, d` |
| `fadd` `fsub` `fmul` `fdiv` `fsqrt` | `addsd` `subsd` `mulsd` `divsd` `sqrtsd` |
| `fma` | `vfmadd` with the features `fma` and `avx`, else a private routine with the exact result |
| `fmuladd` | `vfmadd` if the target has it, else `mulsd` and `addsd` (build records the choice) |
| `feq` | `ucomisd a, b`, `sete`, `setnp r11b`, `and`, `movzx` |
| `flt` | `ucomisd b, a`, `seta`, `movzx` |
| `fle` | `ucomisd b, a`, `setae`, `movzx` |
| `bits` `from_bits` | `movq`, all bits stay |
| `from_s` | `cvtsi2sd d, a` with 32 or 64 bits |
| `from_u` of an `i32` | `cvtsi2sd d, r64`, since the word has zeros above |
| `from_u` of an `i64` | The same if the top bit is 0. Else convert `(a >> 1) \| (a & 1)` and add the result to itself |
| `widen` `narrow` | `cvtss2sd`, `cvtsd2ss`, followed by the NaN rule |
| `to_s` `to_u` | The comparisons below, then `cvttsd2si` |

`ucomisd` reports "below", "equal" and "parity" together if an operand is a NaN. The
order of the operands in the table makes each comparison with a NaN give 0.

**One NaN.** The processor keeps the payload of an operand and makes a negative NaN of
its own. So `ucomisd d, d` and `jnp` follow an operation (including `widen` and
`narrow`), and a NaN is replaced by `0x7fc00000` or `0x7ff8000000000000`
([ADR-076](decisions.md#adr-076)). This is left out only if the result feeds solely
other scalar arithmetic or a comparison. It is required before `bits`, a store, a
return, a call, and any `v128` bit-observing form (`splat`, `set_lane`, `vbits`,
bitwise ops, `shuffle`, `store128`). Moves, slots and `from_bits` keep all bits.

**Conversion to words.** The code traps unless both comparisons hold. A NaN fails them.

| Result | From `f64` | From `f32` | Conversion |
| --- | --- | --- | --- |
| `i32`, `to_s` | a > −2147483649, a < 2^31 | a ≥ −2^31, a < 2^31 | 32 bits |
| `i64`, `to_s` | a ≥ −2^63, a < 2^63 | The same | 64 bits |
| `i32`, `to_u` | a > −1, a < 2^32 | The same | 64 bits, low half |
| `i64`, `to_u` | a > −1, a < 2^64 | The same | 64 bits below 2^63. Else subtract 2^63, convert and flip the top bit |

Compare with the bound as the second operand of `ucomisd` for a lower bound and with a
as the second operand for an upper one. Then `jbe` leads to the trap for `>` and `<`,
and `jb` for `≥`, also for a NaN.

Rounding stays to nearest even. The lowerer never switches on the modes that turn small
numbers into zero.

### 4.3 Flat memory, streams and charges

On main, static `x64_linux` programs place flat memory at a fixed address with 4 GiB of
unmapped guard pages behind it (trapping via SIGSEGV on a 64 KiB altstack) and use
64 KiB stream buffers (`coda/arch/x64/README.md`). Where explicit bounds checks are
used (e.g., relocatable `ET_REL` objects or >255-page shared layouts):

| Form | x86-64 |
| --- | --- |
| `load8` `load16` `load32` `load64` `load128` | `mov r11d, size - w`, `cmp a, r11d`, `ja trap`, then load from `[M + a]` (`movzx` for `i8`/`i16`, `mov`/`movdqu` for `i32`/`i64`/`v128`) |
| `store8` `store16` `store32` `store64` `store128` | The same check (`mov r11d, size - w; cmp a, r11d; ja trap`), then store to `[M + a]` |
| `copy` `fill` | 64-bit unsigned sum `a + n` compared against 64-bit `size` (`movabs r11, size` if `size >= 2^31`), `ja trap`. Then as `copy_at` and `fill_at` |
| Atomic forms | The check of a load, `test a, width − 1`, `jnz trap`, then [section 4.5](#45-atomic-and-volatile-access) |
| Import | Exact unsigned checks of each `flat` range, `M` plus the address for each of them, flush the output buffer, then the call of [section 5.2](#52-conventions-at-a-c-boundary) or `syscall` |
| `read` `write` | A call of a private routine with a stream buffer (64 KiB on `x64_linux`, 16 KiB on `aarch64`) |
| `check` | `test a, a`, `jz trap`, or the jump of the comparison in front |
| `spend` | `sub U, n` with 64 bits, `jb exhausted` |
| `enter` `leave` | `sub R, n` and `jb trap`, `add R, n`, with 32 bits |
| `room` | `mov d, R` |

A literal address is compared when the code is written. `size` is a literal (`1 <= pages
<= 65536`), so `size - w` fits in unsigned 32-bit `r11d` for all widths `w >= 1` up to
4 GiB without needing a second scratch register. For `copy`/`fill`, 64-bit unsigned
addition prevents wrap-around at `2^32`.

### 4.4 Owned memory

| Form | x86-64 | Registers |
| --- | --- | --- |
| `slot` | `lea d, [rsp + k]` | |
| `free` | Nothing for a `slot`, also if the `own` came through a block. For `alloc` a call of the import that releases | As a foreign call |
| `offset` | `add`, or part of the address of the access behind it | |
| `address`, `split`, `merge` | A move at most | |
| `load_at` | `movzx` for `i8` `i16`, `mov`, `movss` `movsd` | |
| `store_at` | `mov` of the low bits, `movss` `movsd` | |
| `copy_at` | Bytes from the end (`std`/`rep movsb`/`cld` or backward loop) if `to − from`, without a sign, is less than n. Else `rep movsb` | `rdi` = `to`, `rsi` = `from`, `rcx` = `n` (all three change) |
| `fill_at` | `rep stosb` | `rdi` = `p`, `rax` = `a`, `rcx` = `n` (`rdi`, `rcx` change) |
| `alloc` | A call of the import that allocates. A null address leads to the second edge | As a foreign call |

x86-64 permits every alignment for these accesses. `copy_at` and `fill_at` with n = 0
touch nothing.

### 4.5 Atomic and volatile access

The forms with `_at` have the same code without the checks of flat memory. An aligned
access of up to 8 bytes is one access. Every load is an acquire and every
store a release, so only `seq_cst` costs something.

| Form | x86-64 | Registers |
| --- | --- | --- |
| `atomic_load`, `atomic_load_at`, all orders | `mov` or `movzx` | |
| `atomic_store` `relaxed` `release` | `mov` | |
| `atomic_store` `seq_cst` | `xchg` | a changes |
| `atomic_rmw` `xchg` | `xchg` | a becomes the old word |
| `add`, `sub` | `lock xadd`, for `sub` with −a | The same |
| `and` `or` `xor` `min_u` `max_u` `min_s` `max_s` | A loop: load, compute, `lock cmpxchg`, again if it fails. One instruction such as `lock and` if nothing uses the old word | Old word in `rax`, new one in `r11` |
| `atomic_cas` | `lock cmpxchg [p], b`, `sete`, `movzx` | Expected and old word in `rax`; `p` and `b` not in `rax` |
| `fence` `seq_cst` | `mfence` | |
| Other `fence`, `share`, `unshare` | No code. The lowerer moves no access over a `fence` | |
| `volatile_load` `volatile_store` | One `mov` of exactly this width, never folded into another instruction | |

A narrow old word gets zeros above it.

| Form | Linux on x86-64 |
| --- | --- |
| `thread` | A private routine: `mmap` (9) for the stack plus `mprotect` (10) `PROT_NONE` on its bottom guard page (and a per-thread `sigaltstack` if SIGSEGV trapping is active), then `clone` (56) with `0x50f00`. The new thread initializes its own thread-local entry frame (`entry_frame`, `[limit]`, `passed`, `aside`), `M`, and `R`, calls `f`, unmaps its stack (`munmap` 11), and exits (`exit` 60) without touching stack memory in between |
| `wait` | `futex` (202) with `FUTEX_WAIT_PRIVATE` (128) and a `struct timespec` built on the stack from `i64` nanoseconds (or `NULL` when `t < 0`). −11 gives 1, −110 gives 2, all else 0 |
| `wake` | `futex` with `FUTEX_WAKE_PRIVATE` (129) and `n` clamped to `INT32_MAX` (`2^31 - 1`) |
| `read` `write` | A lock around the stream buffer in every library image and every module with `thread` |

Only a program has `thread`. In an object for a C linker it is refused, because the C
library would not know the thread. There C starts it and calls an export.

### 4.6 Calls and endings

| Form | x86-64 |
| --- | --- |
| `call` | Moves, then `call` with a distance of 32 bits |
| `ref` | `lea d, [rip + f]` |
| `call_ref` | `call r` |
| `return`, `return_as` | Moves, frame down, `ret`. `return_as` also puts its number into `rax` |
| `invoke`, `invoke_ref` | As `call` and `call_ref`. Then a `switch` on `rax`, and on each edge the moves from the places of the results |
| `invoke` of an import with `choose` | The foreign call, `test` of its result, one branch. No number is made |
| `tail`, `tail_ref` | Moves, frame down, then `jmp f` or `jmp target` (for `tail_ref`, hold the target outside `r11` or break register cycles with `xchg` so `Moves` never clobbers the jump target) |
| `jump` | Moves, then `jmp` if the block does not follow. A block that jumps to itself stays an endless loop |
| `switch` | `cmp` and `je` for each case, a tree of comparisons, or a table in `.rodata` behind one comparison with its size |
| `trap` | `jmp trap` |

A shift, division, `cmpxchg` or string instruction takes its fixed registers from other
values. The choice of spots has to know them for each instruction.

### 4.7 Encoding

| Case | Rule of the processor |
| --- | --- |
| `rsp` or `r12` as base of an address | Needs the SIB byte |
| `rbp` or `r13` as base | Needs a displacement, if only of 0 |
| Low byte of `rsp` `rbp` `rsi` `rdi` | Needs a REX prefix, else it means another register |
| Result of 8 or 16 bits | Keeps the bits above. One of 32 bits clears them |
| Jumps | Distance of 8 or 32 bits, counted from the end of the instruction |

## 5. Linux on x86-64

### 5.1 Outputs

| Output | Contents |
| --- | --- |
| Static program, `ET_EXEC` | A complete image without loader, libc and linker of the host |
| Object, `ET_REL` | Sections, symbols and relocations for a C linker |

Images at a free address and shared libraries belong to [dynamic linking](later.md).
Code and data lie within 2 GiB of each other (code model `small`).

### 5.2 Conventions at a C boundary

An export has one of two forms.

- **Entry of main.** `uint32_t name(const uint64_t *inputs, uint64_t *results)` for a
  module without imports. It [answers][calls] 0, 1 after a trap and 2 without room. It
  exists for arm64, and x86-64 takes it over.
- **Declared signature.** The [export](host.md#32-exports-with-a-signature) names a
  symbol and its types. An import works in the other direction. The address of the
  memory is a constant of the image, so an export needs no argument for it.

`c` means the platform's convention, here `sysv64`. The [processor ABI][psabi] decides.
Its rules for the types that [Lyren permits][l35]:

| Subject | `sysv64` |
| --- | --- |
| Integers, pointers, function pointers | `rdi` `rsi` `rdx` `rcx` `r8` `r9`, then the stack |
| `f32` `f64` | `xmm0` to `xmm7`, then the stack |
| Record of up to 16 bytes | One or two parts of 8 bytes. A part with only floats goes to `xmm`, any other to an integer register. If the registers do not suffice for the whole record, all of it goes to the stack |
| Larger record | A copy on the stack at its alignment, at least 8. No pointer is passed |
| Result of up to 16 bytes | Integer parts in `rax` `rdx`, float parts in `xmm0` `xmm1` |
| Larger result | The caller passes the address of a buffer in `rdi`. The callee returns it in `rax` |
| Stack arguments | In order, 8 bytes each or more for a record. The caller removes them |
| Kept by the callee | `rbx` `rbp` `r12` to `r15` `rsp` |
| Stack | `rsp` is a multiple of 16 before the call |
| Direction flag, `mxcsr` | The flag is clear at calls and returns. The control bits of `mxcsr` are kept |

A narrow integer uses the low bits of its place, and the bits above mean nothing. The
receiver extends it. A Boolean is a byte, and Coda compares it with 0 and 1 before it is
used.

| Permitted | Refused in a foreign signature |
| --- | --- |
| Integers of 8, 16, 32 and 64 bits, `f32`, `f64`, thin pointers, pointers to functions with a foreign convention, nonempty records of these | Integers of other widths, binary16, binary128, sums, arrays by value, empty records, unions, bit fields, packed records, variable argument lists, the internal convention |

No signature gets an added length, proof, environment or allocator. `state` and `own`
are left out of it. Such things cross as several parameters:

| Value | Parameters in this order | Rule |
| --- | --- | --- |
| Slice | Address, number of elements | Lent until the return. Null only with length 0. Read-only unless declared otherwise |
| Bytes | Address, number of bytes | The same |
| Owned bytes | Address, length, context, `void release(void *context, void *address, size_t length)` | Belong to the receiver after success. It releases them exactly once, with the original address and length |
| Callback | Function, context | The context is the first argument of each call. Without a registration it ends with the call. Before a registered context is freed, running calls have ended |
| Result that can fail | `int32_t` status, last parameter is the address for the value | 0 is success. After a failure the value is untouched |

The producer writes the checks for these rules, and the declaration of the boundary
fixes address, length, owner, right to write and release
([ADR-062](decisions.md#adr-062)). A C header that differs from it is refused. A trap is
no status, and nothing unwinds over a boundary.

### 5.3 Objects

| Field of the ELF header | Program | Object |
| --- | --- | --- |
| First bytes | `7f 45 4c 46 02 01 01 00`, then eight zeros | The same |
| `e_type`, `e_machine`, `e_version` | 2, 62, 1 | 1, 62, 1 |
| `e_entry` | Address of the start code | 0 |
| `e_phoff`, `e_phentsize`, `e_phnum` | 64, 56, 3 | 0, 0, 0 |
| `e_shoff` | 0 | Behind the last section, aligned to 8 |
| `e_shentsize`, `e_shnum`, `e_shstrndx` | 0, 0, 0 | 64, 13, 7 |
| `e_flags`, `e_ehsize` | 0, 64 | 0, 64 |

An object always has these sections in this order, also if one is empty.

| Index | Name | Type | Flags | Align | Entry | Link, info |
| ---: | --- | ---: | ---: | ---: | ---: | --- |
| 0 | | 0 | 0 | 0 | 0 | |
| 1 | `.text` | 1 | 6 | 16 | 0 | |
| 2 | `.rodata` | 1 | 2 | 16 | 0 | |
| 3 | `.data` | 1 | 3 | 16 | 0 | |
| 4 | `.bss` | 8 | 3 | 16 | 0 | |
| 5 | `.symtab` | 2 | 0 | 8 | 24 | 6, first symbol that is not local |
| 6 | `.strtab` | 3 | 0 | 1 | 0 | |
| 7 | `.shstrtab` | 3 | 0 | 1 | 0 | |
| 8 | `.rela.text` | 4 | 64 | 8 | 24 | 5, 1 |
| 9 | `.rela.rodata` | 4 | 64 | 8 | 24 | 5, 2 |
| 10 | `.rela.data` | 4 | 64 | 8 | 24 | 5, 3 |
| 11 | `.coda.abi` | 1 | 0 | 1 | 0 | |
| 12 | `.note.GNU-stack` | 1 | 0 | 1 | 0 | Empty, so the stack is not executable |

`.rodata` has tables of a `switch`, constants, and compact `data` ranges. The flat
memory of an object lives in `.bss` (never serialized whole into `.data`, which would
bloat `.o` files up to 4 GiB and violate the 64 MiB limit and `small` code model). When
`data` is non-empty, an `.init_array` constructor (or atomic once-init on export entry)
copies the `data` ranges from `.rodata` into `.bss`. Flat memory in `ET_REL` under
`small` code model stays below 2 GiB (larger allocations use `mmap` or `medium` model).
Padding is zero. String tables start with a zero byte and store each name once.

A symbol has 24 bytes: name (4), binding · 16 + type (1), visibility (1), section (2),
value (8), size (8). They stand in this order.

| Symbol | Binding | Type | Visibility | Section and value |
| --- | --- | --- | --- | --- |
| Empty symbol | 0 | 0 | 0 | 0 |
| File | local 0 | `STT_FILE` 4 | default 0 | `0xfff1`, 0 |
| Sections, private functions | local 0 | 3, `STT_FUNC` 2 | default 0, hidden 2 | Offset in the section |
| Exports | global 1 | 2 | default 0 | Offset in the section |
| Imports | global 1 | 2 | default 0 | 0, 0, size 0 |

- A name is written as it is, without an underscore. A private name that equals a public
  one gets the prefix `.Lcoda.`. Two equal public names are refused.
- The size of a function reaches from its first to behind its last instruction.

A relocation has 24 bytes: offset (8), symbol · 2^32 + type (8), addend (8). They are
sorted by offset, then symbol, then type. S is the address of the symbol, A the addend,
P the place.

| Type | Number | Value | Range | Use |
| --- | ---: | --- | --- | --- |
| `R_X86_64_64` | 1 | S + A | All | Address of a function or object in data |
| `R_X86_64_PC32` | 2 | S + A − P | Signed 32 bits | `[rip + x]` in another section |
| `R_X86_64_PLT32` | 4 | S + A − P in a static link | Signed 32 bits | Call or jump to an import |
| `R_X86_64_32` | 10 | S + A | 0 to 2^32 − 1 | Short absolute address |
| `R_X86_64_32S` | 11 | S + A | Signed 32 bits | The same with a sign |
| `R_X86_64_PC64` | 24 | S + A − P | All | Distance in a table |

A distance counts from the end of the instruction, so A is −4 if the field is its last
part. Calls inside `.text` have no relocation, because all distances are known. The
linker also reads types 0, 12, 13, 14 and 15 (none, 16 bits, 16 bits relative, 8 bits, 8
bits relative). It refuses every other type.

### 5.4 Start and end of a program

A program is a module with the single export `main` without inputs, as in
[main][programs]. It can return its [status](host.md#5-programs). The kernel starts it
with `argc` at `[rsp]` and `argv` behind it. The start code keeps the place of the
arguments for its services, sets the stack, clears the buffers, copies the
[start data](host.md#12-data) from `.rodata` to flat memory and calls `main`. It uses
system calls and no library.

| Call | `rax` | Use |
| --- | ---: | --- |
| `read`, `write` | 0, 1 | Streams 0 and 1, messages on 2 |
| `rt_sigaction` | 13 | Ignore `SIGPIPE`, so that a closed pipe is a failure of the output |
| `exit_group` | 231 | End. `ud2` stands behind it |

Arguments go to `rdi` `rsi` `rdx` `r10` `r8` `r9`. The kernel changes `rax` `rcx` `r11`.
A result from −4095 to −1 is an error.

The [status and the message][programs] are those of main: 0 or the status of `main`
after a return, 1 after a trap, a failure of a stream or an empty budget, 2 for a full
stack. The output so far is written first in each case. No trap code reaches the status.

### 5.5 Layout of a program

Following main (`coda/system/linux/object.lyr`), the downward-growing stack lives at the
bottom of its own writable `PT_LOAD` segment with unmapped guard pages directly below it
(so stack overflow hits an unmapped guard page rather than corrupting `.bss`/`.data`),
followed by buffers, `.data`/`.bss`, and flat memory (with unmapped guard pages behind
flat memory when using fault-based bounds checks).

| Entry | `p_type` | `p_flags` | Offset | Address | In the file | In memory | Align |
| ---: | --- | ---: | --- | --- | --- | --- | ---: |
| 0 | 1 | 5 | 0 | `0x400000` | Headers, `.text`, `.rodata` | The same | 4,096 |
| 1 | 1 | 6 | Next page | `0x10000000` (unmapped guard below) | Empty | Stack, stream buffers, altstack | 4,096 |
| 2 | 1 | 6 | Next page | Behind segment 1 (+ guard gap) | `.data` (if any) | `.data`, `.bss`, flat memory | 4,096 |
| 3 | `0x6474e551` | 6 | 0 | 0 | 0 | 0 | 4,096 |

`p_paddr` equals the address. Offset and address of a segment are equal modulo 4,096.

- If code and constants reach the stack segment base, later segments shift up to the
  next page.
- The stack has the size that the charges ask for (step M2), or 8 MiB as in main if the
  module has none. 32 KiB of it stay free for the way out.
- All memory behind `.data` in segments 1 and 2 is zero without bytes in the file.

### 5.6 Linking

A module without imports needs no linker. For other objects the lowerer links itself, or
gives an `ET_REL` to the linker of the system.

| Subject | Rule |
| --- | --- |
| Order of inputs | By the SHA-256 of their bytes, then by their position. The order of the command line has no effect |
| Definitions | One strong one for each name. Without one the first weak one in this order |
| Undefined symbol | An error, never 0. No library is searched unless it is an input |
| Kind | A declaration and its definition agree in type, size and alignment |
| Kept | What the start code, exports, references and relocations of kept parts reach |
| Equal bytes | Two functions or data objects are never merged, since C code can compare their addresses |
| Value does not fit | An error on `x64_linux` (no added jump pads there); `riscv64_linux` uses `islands.lyr` or `R_RISCV_CALL_PLT` (`auipc+jalr`) beyond ±1 MiB |
| Refused | Another target, features that the target of the link lacks, a different `CABI` record, unknown relocations or sections, `SHN_COMMON`, `STT_GNU_IFUNC` |

### 5.7 Identity of an object

`.coda.abi` has a record of 42 bytes ([ADR-057](decisions.md#adr-057)). A linker refuses
another record. The static program has none.

| Bytes | Contents |
| --- | --- |
| 0 to 3 | `CABI` |
| 4, 5 | Version of the record 1, version of the internal convention 1 |
| 6, 7 | Version of the format, 1 and 0 |
| 8 to 39 | SHA-256 of the identity of the target |
| 40, 41 | Flags for [later features](later.md), 0 now, lowest byte first (little-endian on every target) |

The identity is this list, one item a line, each line with a line feed: target name, C
convention, byte order (`little` or `big`), pointer width, features in ASCII order with
commas, version of the internal convention, object format, relocation model, code model,
stack alignment, largest alignment, freestanding, dynamic linking, loader, symbol
versions, unwinding, collector, debug format, feature dispatch, Wasm profile, four items
for a component, nine for a board. Numbers are decimal and Booleans `true` or `false`.
An item without a value is `none`. (Reconciling this extended list with Lyren
[chapter 34](../../../lyren/.x/spec/34-artifacts.md#container-10)'s 5-field container
descriptor is an open point.)

The old text put a further record, `CABX`, beside this one for each extension. A later
feature that needs one defines it together with its flag.

## 6. Limits and refusals

| Limit | Value |
| --- | ---: |
| Values in slots, entries in lists, work for a module | [Main][spots] |
| Image | 64 MiB |
| One frame | 1 MiB |
| Stack arguments of one call | 64 KiB |
| Objects of `slot` in one frame | 65,536 |
| Moves in one circle | 64 |
| Sections of an object that the linker reads | 4,096 |
| Symbols, relocations of an object | 65,536, 1,000,000 |

A tool may do less. It then names what it cannot do and never cuts anything off.

| Refused because of | Old code |
| --- | --- |
| Unknown target, unknown feature | V700, V703 |
| A convention that the target lacks | V704 |
| A foreign signature that the convention cannot carry | V705 |
| A form without a lowering, a needed import that is missing | V706 |
| An instruction needs a feature that the target does not name | V711 |
| Two equal symbols | V717 |
| Another internal convention or target in an object | V718 |
| A relocation out of range | V813 |
| A limit | V815 |

## 7. Open points

| Question | State |
| --- | --- |
| Registers for `entry_frame` and `M` in `ET_REL` | Main already reserves `r14` (`room`) and `r15` (`budget`) on `x64_linux` and uses a fixed flat-memory base; relocatable `ET_REL` objects need a register assignment for `M` and thread-local `entry_frame` (`rbp`/`rbx`) without starving callee-saved values |
| Scratch register for floats | Section 4.2 needs one for bounds and circles. Suggested: `xmm15` |
| Private routines | On aarch64 those for streams keep all registers of values. On x86-64 a system call changes `rcx` and `r11`, so they have to save more |
| `CABI` vs `34-artifacts.md` | Section 5.7 hashes 33 fields while `34-artifacts.md` defines a 5-field container target descriptor; reconcile before freezing ABI v1 |
| Fault of a device | `volatile_load` and `volatile_store` may trap. On Linux that arrives as a signal, and no handler exists yet |
| Allocator | Which import `alloc` and `free` call, and its signature, is not written anywhere |
| The entry of main and floats | `uint64_t` words can carry their bits, but nothing says so |

[machine]: ../../machine/README.md
[targets]: ../../targets/README.md
[x86]: ../../arch/x64/README.md
[witness]: ../../machine/README.md#witness
[calls]: ../../arch/aarch64/README.md#calls-and-frames
[moves]: ../../machine/README.md#moves
[memory]: ../../arch/aarch64/README.md#memory-and-streams
[programs]: ../../targets/README.md#programs
[spots]: ../../machine/README.md#print-the-spots
[psabi]: https://gitlab.com/x86-psABIs/x86-64-ABI
[l35]: ../../../lyren/.x/spec/35-abi.md#native
[l35t]: ../../../lyren/.x/spec/35-abi.md#names-of-targets
