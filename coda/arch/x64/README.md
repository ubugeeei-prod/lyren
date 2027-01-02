# x86-64

Lowers a [Coda module](../../graph/README.md) with `main` to a static [Linux](../../system/README.md#linux) or [Windows](#windows) executable, using [shared machine](../../machine/README.md) register allocation and witnessing. [Bootstrap](#the-tools-of-a-boot) builds `lyr` filters this way:

```sh
for tool in lift:lift graph:optimize targets:x64_linux; do
  lyr build "//coda/$tool" --profile release
done
P=.work/release/coda
"$P+lift/lift" < tool.b0 > tool.cw
{ echo all; cat tool.cw; } | "$P+graph/optimize" | "$P+targets/x64_linux" > tool
chmod +x tool
```

Large tools require [multiple requests](../../graph/README.md#size-of-a-request) to `optimize`. Output, I/O, and [exit behavior](../../system/README.md#how-a-program-ends) match the interpreter. Beyond filters, `lift` accepts [processes](../../lift/README.md#processes) that only write streams and exit with a status, refusing other syscalls.

## The tools of a boot

On Linux, `./x boot` builds compilers, checkers, formatters, and other filters via Coda ([pack.lyr](../../../.x/pack.lyr)) in three stages (since `optimize` on itself dominates work):
1. `filter` builds slow `lift` and `x64_linux`.
2. Those build unoptimized `lift`, `optimize`, and `x64_linux` (using 1/3 the instructions of slow `optimize`).
3. Those build all three with all passes, installed under `coda`.

Filters share the [queue](../../../lyren/bootstrap/b0/native/README.md#coda-in-a-boot) with stage 3 (earlier ones use stage 2). Refused filters fall back to `filter` with a message; syscall-using programs like `lyr` use their own linker. Modules pass from [lift](../../lift/README.md#wire-v2) in [Wire v2](../../graph/wire.md) (also on macOS); stages 1–2 rely on literal [table addresses](../../graph/wire.md#places-in-a-boot) for speed.

To isolate Coda bugs, rebuild all tools with `filter` and compare ([comparison tests](../../../lyren/build/tests/README.md)):

```sh
LYREN_BOOT_DIRECT=1 ./x boot
```

| Lowerer answer | Meaning |
| --- | --- |
| `P...`, `G...` | Module [refusal](../../graph/README.md#refusals) |
| `W...` | [Witness](../../machine/README.md#witness) rejected register assignment |
| `unsupported exports` | Export other than `main`, or `main` has inputs/results |
| `unsupported size` | Code exceeds space limit, or function passes > 488 values |

## Programs of lyr build

`lyr build FILE` uses this pipeline for full-dialect units (including [generated programs](../../../lyren/generate/program.md#through-coda)) when a profile sets `optimize := true` and backend `native` or `x64_linux ()` (e.g., `--profile release`):

```sh
lyr build //tono:solver --profile release
```

[optimize.lyr](../../../lyren/build/optimize.lyr) runs `lift` → `optimize` → `x64_linux`, falling back to `lower` on refusal with a notice (e.g., when a 1,100-element list exceeds the lifter's [stack depth](../../lift/README.md#answers)):

```text
   Plain  //app:main  lift unsupported record 1273
   Built  /home/user/demo/.work/release/app/main  221763 bytes
```

With `lyr --ai`: `{"plain":"lift unsupported record 1273"}`. Unlike `lower` (which writes byte-by-byte), Coda buffers stdout until input read, exit, or buffer full—omit `optimize` when another process streams incremental progress.

## Registers

| Registers | Use |
| --- | --- |
| `rax`, `rcx`, `rdx`, `r8`, `r9`, `r10`, `rsi`, `rdi` | Values, call inputs/results in this order (caller-saved) |
| `rbx`, `rbp`, `r12`, `r13` | Values live across calls (callee-saved) |
| `xmm0`–`xmm13` | [Floats and vectors](#floats-and-vectors), call inputs/results in this order (caller-saved) |
| `r11`, `xmm14`, `xmm15` | Per-operation scratch |
| `r14`, `r15` | Remaining `room` and `units` (`r15` is an extra callee-saved register when units are unused, as in `lyr build`) |

Operands may live in slots or immediates (word literals need no register; float and vector literals sit [behind functions](#large-literals)). Destructive ops move operand 1 into the destination if needed. Variable shifts require `cl`; division and `mul_high_u` require `rax`/`rdx` ([spot selection](../../machine/README.md#how-a-spot-is-chosen) allocates `rax`/`rdx`, and `rcx` for shifts, last in functions using them).
A value that lives past a product does not wish for them, since a store and a load of its own
would stand in the chain of what it computes, and it takes the register of a thinner value, which
moves to a slot, before it takes one of them. See
[product_pressed](../../../tests/compiler/coda/graph/modules/product_pressed.coda) and, for a
result that takes the register of a call, whose lowering in turns has to equal the whole one,
[product_inherit](../../../tests/compiler/coda/graph/modules/product_inherit.coda).

- **Fixed-reg tracking & products:** [products.lyr](products.lyr) tracks liveness in `rax`/`rcx`/`rdx` across blocks to avoid dead saves, fuses 64-bit `mul`/`mul_high_u` on equal operands or equal literals into one `mul` even when literal instructions stand between them, writes both halves at the lower one if `rdx` has no other use before the upper one, where only instructions stand that compute or access the memory, and restores a wrapping `i32` sum in `rax`/`rdx` via 32-bit `lea` if both inputs survive in other registers ([across_product](../../../tests/compiler/coda/graph/modules/bounded.coda), [folded_literal](../../../tests/compiler/coda/graph/modules/folded_literal.coda)).
- **Leading zeros**. [The matcher](../../machine/bit_counts.lyr) follows
  the six shifts and ORs that fill a word below its highest set bit.
  Counting the ones in the complement takes one `bsr`, a zero selection
  and an XOR with 63. On zero, select 127 before the XOR to return 64.
  This works without LZCNT. [The tests](../../../tests/compiler/coda/graph/modules/leading.coda)
  also return an intermediate value to keep the arithmetic live.
- **Trailing zeros**. [The shared matcher](../../machine/bit_counts.lyr)
  recognizes the population count of `(~x) & (x - 1)`. The count and the mask
  stand in one block. `~x` and `x - 1` can also stand in a block before, where
  `share` leaves an `x - 1` that something else reads. Then it stays. Both
  operations must read the same word. [The scan](products.lyr) uses
  `bsf` and selects 32 or 64 for zero with `cmove`. A spilled result
  occupies the scratch register itself, so it uses a short branch instead.
  If a switch in front of the block sends a zero somewhere else, the scan is all.
  [nonzero.lyr](nonzero.lyr) asks the blocks that dominate this one, also through
  comparisons, masks and products
  ([zero_scans](../../../tests/compiler/coda/graph/modules/zero_scans.coda)).
  Neither path requires BMI1. Other population counts keep their arithmetic.
  [The tests](../../../tests/compiler/coda/graph/modules/trailing.coda)
  keep the two mask operands live, share the mask itself and vary the word.
  [Others](../../../tests/compiler/coda/graph/modules/trailing_across.coda) take the
  operands from other blocks, from inputs of a block and from another word.
  keep the two mask operands live, share the mask itself and vary the word.
- **Byte swaps.** [byte_swaps.lyr](../../machine/byte_swaps.lyr) follows an `or` back
  through masks, shifts and rotations and notes which byte of one word each byte of the
  result is. If they are all there in reverse, one `bswap` takes the place of the `or`, and
  what only it needed is not computed. A later match treats the result of that `bswap`
  as a new word. Its mark is outside the range of rotation counts.
  This works for both 32 and 64 bits, including
  `(x & 0xff) << 24 | (x & 0xff00) << 8 | (x >> 8) & 0xff00 | x >> 24`
  ([#9927](https://github.com/lyren-lang/lyren/issues/9927)). See
  [byteswap](../../../tests/compiler/coda/graph/modules/byteswap.coda).
- **Counts and masks:** each count of a shift asks for `rcx`, and gets it if no shift with another count stands before its last use ([counts.lyr](../../machine/counts.lyr)). So does what the count is made of, over shifts, masks and sums. A shift left by up to 3 is a `lea` and asks for nothing. A `wrap` reads `x & m` like `x`, if `m` keeps the lower half ([scales.lyr](scales.lyr), [many_counts](../../../tests/compiler/coda/graph/modules/many_counts.coda)).
- **Variable shifts:** the count goes to `rcx`, the value stays in the register of the result, so `shl r, cl` needs no copy through `r11`. A value that lives on in `rcx` waits in `r11` for the shift ([products.lyr](products.lyr)), or in its slot when the result is in `r11` itself. Consecutive variable shifts in a block share one `rcx` park/unpark in [fused.lyr](fused.lyr), reuse `rcx` when adjacent shifts share the same count, and can shift a trailing `rcx -> rcx` operand directly in `r11` before unparking. A count that stands in the register of the result goes to `rcx` first, and a result in `rcx` still goes through `r11` ([shift_counts](../../../tests/compiler/coda/graph/modules/shift_counts.coda)). In a function with such a shift other values get `rcx` last ([counts.lyr](../../machine/counts.lyr)). Its only count stays there, and with two each comes in by one move and nothing has to wait ([run_counts](../../../tests/compiler/coda/graph/modules/run_counts.coda)).
- **Division, zero-extension & flags:** [quotients.lyr](quotients.lyr) turns literal word division into 64-bit magic multiplication + remainder. `i32` values are zero-extended in registers and slots: [zeros.lyr](zeros.lyr) elides `extend_u`, `shr_u ≥ 32` elides `wrap`, a constant mask with a zero upper half also elides `wrap` when the result stays in the same register, and 8/16/32-bit `and` masks become zero-extending moves. [forms.lyr](forms.lyr) omits `test` before zero checks/switches/divisions after `add`/`sub`/`and`/`or`/`xor`/`inc`/`dec` (shifts by 0, `mul`, `lea`, `movzx` do not set `ZF`), and [moves.lyr](moves.lyr) carries that note across plain register moves that keep the tracked register when the comparison only asks equality or inequality; a cleared wrap keeps it on the same register for the i32 result. A `sub` of a literal that stays in its register waits for the jump of its block if the target only asks whether the new number is 0 and nobody reads it before ([latest.lyr](latest.lyr), [count_downs](../../../tests/compiler/coda/graph/modules/count_downs.coda)). So a loop that counts down ends with `dec` and `jne`.
- **32-bit moves & memory-operand fusion:** [values.lyr](values.lyr)/[moves.lyr](moves.lyr) use 32-bit loads for `i32` (saving REX on low regs; [marks.lyr](../../graph/marks.lyr) stores the `i32` tag in the vector lane-mask bits; cycle-breaking temps and slot stores copy all 8 bytes). [fused.lyr](fused.lyr) folds a single-use load into `add`/`sub`(RHS)/`and`/`or`/`xor` across up to 3 independent word ops/literals (fused `mul` counts as 2; division/remainder/actions stop search) while preserving [actions.lyr](actions.lyr) distance, bounds, and fault behavior. A word that the instruction in front stored into its slot is taken from that register ([values.lyr](values.lyr)), and `imul` by a literal reads its factor from a slot.
- **Loads in tests.** [folds.lyr](folds.lyr) uses a 32- or 64-bit load as
  the memory operand of a comparison that feeds a switch. A switch with
  one key and a default can also compare the key directly with a byte,
  two bytes or four bytes in memory. The key must fit in the loaded bits
  because `ld8` and `ld16` fill the upper bits with zeros. The load keeps
  its original bounds check. No edge may carry the loaded value and only
  literals that need no register may intervene.
  [switch_loads](../../../tests/compiler/coda/graph/modules/switch_loads.coda)
  covers the last byte, the last pair of bytes and keys just too large.

### Registers that a function leaves alone

A caller [may keep values](../../machine/README.md#what-a-call-leaves-alone) in `r8` to `r10`,
`rsi`, `rdi` and `xmm0` to `xmm13` over a direct call if the callee leaves them alone.
[touched.lyr](touched.lyr) and [leaving.lyr](leaving.lyr) find that out while the callee gets
its code:

- The [encoder](encoder.lyr) marks each register that an instruction names, whether that reads or
  writes it. So a set can be too small, never too large. A new form of an instruction has to go
  through `on_two`, `on_place` or `extended`, or mark its registers itself. In the form of
  [vex.lyr](vex.lyr) the third register counts as well, since a shift by a number has its
  result there.
- Each `call` and each indirect jump marks everything. Only `branches.call_told` does not, and
  its writer says which function it calls. `lower.lyr` does so for direct calls and tail calls.
- A block that ends in a trap marks nothing. Nobody goes on behind it, so a report of an error
  costs the caller no register.
- `rax`, `rcx` and `rdx` never stay, because [products.lyr](products.lyr) forgets at a call what
  they have. Neither does a wide register of a function with [pairs](#avx2), whose `vzeroupper`
  in front of a call clears the upper halves.

In the benchmark of [G14](../../optimizations/machine.md), `wide_gpr_across_leaf`,
`mixed_float_int_call` and `short_probe` had 16, 14 and 3 accesses to their frames around small
helpers as long as a caller only knew which functions have no wide value. Now they have none.

## Floats and vectors

[Floats](../../graph/floats.md) and [vectors](../../graph/vectors.md) live in `xmm` registers or [slots](../../machine/README.md#where-values-live) (2 words per vector; `f32` upper bits unspecified; baseline SSE2). Values live across calls spill to slots; unaligned vector slots load into a register before use.

- **MXCSR, NaNs & conversions:** Startup runs `ldmxcsr` (round-to-nearest, keep subnormals, unmask nothing; Linux restores it on exit). [C functions](../../system/README.md#functions-of-c) use C runtime MXCSR, take first 8 floats in `xmm0`–`xmm7` (rest on stack), and return in `xmm0`. Where [NaN bits are observable](../../graph/vectors.md#one-nan), self-comparison canonicalizes NaNs (float repair lives [behind the function](behind.lyr) off the fast path). `cmpsd` avoids `ucomisd`'s NaN-equal quirk; float-to-int checks range before trapping (`cvttsd2si` returns `INT_MIN` on overflow); unsigned 64-bit int-to-float halves high-bit values with sticky rounding bit and doubles.
- **Selecting against zero.** For an all-zero literal or a splat of a known
  zero, `vselect m, v, 0` becomes `andps m, v` and `vselect m, 0, w` becomes
  `andnps m, w`. The latter complements the mask. Both identities hold bit
  by bit, including for masks with partial lanes. A joined AVX2 operation
  needs zero in the same arm of both halves.
  [The fixture](../../../tests/compiler/coda/graph/modules/clear_choices.coda)
  uses mask 5 and value 7. With 11 in the other half it gives 5 and 15
  for the first pair, 2 and 3 for the second. With zeros throughout it
  gives 5 twice, then 2 twice. The final three digits test the high word
  of a splat, the last lane of a literal and a zero literal.
- **Unsigned byte minima and maxima.** When `vselect` immediately follows
  `vlt_u.i8 x, y` and is the only reader of the mask,
  [wide_folds.lyr](wide_folds.lyr) can use `pminub` for the arms `x, y`
  or `pmaxub` for `y, x`. Both inputs stay live until the selection. The
  [fixture](../../../tests/compiler/coda/graph/modules/byte_choices.coda)
  also reads a mask again and chooses an unrelated value. With AVX2, two
  adjacent comparisons followed by two adjacent selections can use a
  single `vpminub` or `vpmaxub` when both pairs are joined. Check the arms
  and the last use of each mask separately. The
  [upper half](../../../tests/compiler/coda/graph/modules/paired_choices.coda)
  can choose a different input or use its mask again. When a block
  [receives raw NaNs](../../../tests/compiler/coda/graph/modules/carried_choices.coda),
  the comparison already needs the bits of both arms in canonical form.
- **Variable vector shifts.** [vectors.lyr](vectors.lyr) masks the count to the
  lane width and uses `movd` to clear the rest of `xmm15`. Adjacent shifts with
  the same instruction, shape and count can share that register. Pair stores
  and delayed NaN repairs also use it, so functions with either reload the
  count. Byte and signed 64-bit right shifts still use memory for the count.
  In [runtime_counts](../../../tests/compiler/coda/graph/modules/runtime_counts.coda)
  with inputs 68 and 37, four shifts by 4 give `6789`. Changing the count to
  37 reads the high word of the first pair (`96 >> 5`), then narrowing the
  lanes gives `128 >> 5`. Suites 87 and 88 expect `678934` ([#9783](https://github.com/lyren-lang/lyren/issues/9783)).
- **Multi-instruction SSE2 vector ops:**

| Operation | Lowering |
| --- | --- |
| `vmul` (`i8`, `i32`) | Odd/even lane products recombined |
| `vmul` (`i64`) | Three `pmuludq`: both lower halves, and each lower half with the other upper one, 32 bits further up ([long_lanes.lyr](long_lanes.lyr)) |
| `vlt_s`, `vlt_u` (`i64`) | The upper bit of `(y & ~x) \| ((x - y) & ~(x ^ y))`, with `x & ~y` in front for signs, spread over the lane. AVX2 has `vpcmpgtq`, without signs after both sign bits are flipped |
| `vshr_s` (`i64`) | `vshr_u` with sign bit flipped before and after |
| `i8` shifts | 16-bit shifts on separated low/high bytes |
| `vlt_u` (`i8`) | Compare `pmaxub(x, y)` with `x` and invert. If the result replaces `x`, compare `pminub(x, y)` with `y` instead. |
| `vlt_u` (`i16`, `i32`) | Saturating `psubusw` or `pcmpgtd` with flipped sign bits |
| `veq` (`i64`) | Compare both 32-bit halves |
| `vselect` | `w xor ((v xor w) and m)` |
| 4-byte `shuffle` | 1–3 of `shufps`/`pshufd`/`unpcklps` ([shuffles.lyr](shuffles.lyr)) |
| Contiguous 16-byte `shuffle` | `vpalignr` (AVX), else two byte shifts + `por` |
| `shuffle` of 2-byte lanes of one vector, also with both bytes of each lane exchanged, if each half takes lanes of one half | `psllw` + `psrlw` + `orps` for the bytes, then up to one each of `pshufd`, `pshuflw` and `pshufhw`. So a byte reversal in lanes of 16 bits takes 3 instructions and a copy, in lanes of 32 or 64 bits 5, and of the whole vector 6 |
| Lower or upper halves of two vectors in turns, by bytes or 2-byte lanes | `punpcklbw`, `punpckhbw`, `punpcklwd` or `punpckhwd` |
| Every second byte of two vectors | `packuswb` behind `psrlw` of each by 8, for the first ones behind `psllw`, too |
| Other `shuffle` | Both inputs to the memory, then eight bytes each by `movq` and `movhps` or two each by `pinsrw` into the result (no SSSE3 `pshufb`). Two bytes that are apart meet in r11 first. The result never goes back through the memory |

A load of a word or a vector that parts of it have just been stored to waits until all of these
have left the store buffer, which takes a dozen cycles. So nothing above puts a result
together in the memory, except for one byte that `vset_lane` changes. For the same reason
a literal of 64 bits that no instruction holds goes to its slot in one store from r11
([values.lyr](values.lyr)). Only an atomic access and a place without a free register still get
both halves.

### Comparing in both orders

For `x <. y`, [switches.lyr](switches.lyr) can keep the flags of
`ucomiss y, x` or `ucomisd y, x` for a following `y <. x`. On the way
where the first test failed, ZF is clear only for the reverse order.
Equal values (including the two zeros) and unordered pairs both set ZF.

Both switches must use the flags directly. The second test must start
the next block and compare the same two values in reverse. Require a
single way into each block and exclude a header whose test a jump could
copy. Record the place before any moves on the way to the second test.
Even a move of zero can use `xor` and change ZF. The
[fixture](../../../tests/compiler/coda/graph/modules/float_order.coda)
includes such a move, a second entrance and a loop.

### Words that are the bits of a float

An integer word used only via `from_bits`/`bits` [lives in a float register](../../machine/README.md#words-that-are-bits-of-floats): 64/32-bit accesses become `movsd`/`movss` (`f32` stores write 4 bytes), `bits`/`from_bits` become float moves or no-ops, and pending NaN repairs run before `bits`. [lower.lyr](lower.lyr) records register classes before [distances.lyr](distances.lyr) reuses type tables; [needs.lyr](../../machine/needs.lyr) computes cross-block liveness so [carried.lyr](../../machine/carried.lyr) can keep cross-call float-bit words in integer callee-saves instead of spilling (while [marks.lyr](../../graph/marks.lyr) still separates `i32`/`i64`).

[fused.lyr](fused.lyr) can use the memory operand of a scalar add, subtract,
multiply or divide for an `ld32` or `ld64` immediately followed by `fbits`.
The word and the float each have one use. Up to three other scalar adds,
subtracts, multiplies or divides may precede the reader if they do not use
the float and the address stays available. These operations preserve their
order and cannot trap or change memory. Only addition and multiplication
can take the load on the left. In that case the allocator favours the other
operand's register for the result. Prepare that operand before computing the
address so a literal cannot overwrite the address in the scratch register.
The access keeps its width and bounds check. The result takes the usual
path through [floats.lyr](floats.lyr) for NaN repair and spills.

### Updates in place

[updates.lyr](updates.lyr) turns a `ld32` or `ld64`, an `add`, `sub`, `and`, `or` or `xor` of
the word, and the store of the result to the same place into one instruction such as
`add dword [rsi + 8], 1`. All of this has to hold:

- The sum is the only reader of the word, and the store is the only one of the sum. Only
  a switch right behind the store may also ask whether the sum is zero, which the flags
  of the instruction say. No register gets either of them.
- Both accesses have the same width, the same [distance](#distances) and the same address, as one
  value or as equal literals.
- Before and after the sum there are at most three instructions each, which only compute
  words from others. These are emitted first. A load, a store or anything that can trap
  between the two accesses ends the search.
- The other operand is a short literal or has a register. No value between the sum and the
  store may get that register, since the sum can be the last reader of the operand.
  A variable shift among them takes `rcx`, so it has to put the operand aside there, too.
- A `sub` has the word on the left, which is where the processor writes the result.

The store touches the bytes that the load has read, so it cannot trap on its own, and the
one bounds check or fault is that of the load. The sequence was never atomic, and it has no
`lock` now either.

The words that are emitted first go past [products.lyr](products.lyr) one by one, like any
other instruction, so a shift knows what lives in `rcx` at its place. For one from behind
the sum that place is now in front of the sum, which still reads its operand and the
address. [update_counts](../../../tests/compiler/coda/graph/modules/update_counts.coda) has
an address, a word from between the two accesses and an operand in `rcx`.

### Parts of words

[extracts.lyr](extracts.lyr) reads one, two or four bytes instead of a word of 32 or 64 bits if
only these have a reader. It follows the only reader of each value through `shr_u` by a
literal, `wrap`, `extend_u` and an `and` with a mask of ones, and takes the last result that
is a whole number of such bytes: `shr_u (ld32 p) 24` becomes `movzx r, byte [p + 3]`.

A word that is partly outside of the memory has to trap, so the address is a literal or the
part has the last byte of the word. No proof from [distances](#distances) or
[wide guards](../../machine/within.lyr) replaces that. They say that a sum does not begin again at 0,
or that the pages behind the memory catch the access, and neither means that the whole word
is inside. A sum with [`gs`](segments.lyr) begins again at 0 behind 2^32, where the last byte
of a word could be at an address that exists, so it always reads the whole word. This is the
form of most elements of a `vec` in a module with a memory of up to 4 GiB.

A `testb` of the last byte could keep the trap for any other part, and a `lea` in 32 bits the
place of a sum with `gs`. Neither saves an instruction over a load with a `movzx` or a shift
behind it, and the first one reads the memory twice, so such a word stays whole. A module
with threads keeps all of its words whole.

### Large literals

PC-relative loads read float and non-immediate 64-bit word literals from a deduplicated pool [behind the function](behind.lyr) (up to 64 entries; excess fall back to `r11`; zero uses register zeroing). This works at any address including linked binaries and previously saved 2 instructions / 15 bytes per float literal. `feq` literals load into a register first because `cmpsd`/`cmpss` appends an immediate byte after the displacement.

Vector literals stand there too, in front of the numbers and at multiples of 16, as an
SSE2 instruction demands of an operand in memory. [Wire v2](../../graph/wire.md) repeats a
literal in front of each use, also in a loop. To make one in a register took `mov`, `movd`
and `pshufd` on every turn. Now `pcmpeqb xmm0, [rip + x]` reads it where it is needed:

- An operand of a vector operation gets no spot if it is such a literal (`reads_vectors` in
  [forms.lyr](forms.lyr)). This holds for the first 128 in a function. Any more get a
  register.
- A literal that also goes to an edge, a call or the memory has a register, and one `movups`
  fills it ([literals.lyr](literals.lyr)). These can take rows until there are 128, so each
  operand without a register finds one of the 256. Later ones are made from two words.
- Zeros and ones come into a register with one `xorps` or `pcmpeqd` and take no row for it.
- `cmpps` and `cmppd` load the literal first, since they end in a byte like `cmpss`.
- A function with [AVX2](#avx2) keeps the register, where one operand can fill both halves of
  a `ymm`.

The literals stay in the loop instead of moving to registers in front of it. A short string
leaves after one turn and would pay for all of them.

### SHA-256

A function that needs [`x64.sha`](../../graph/features.md#steps-of-sha-256) keeps to the old form, as `sha256rnds2` and the two others have no other one. [hashing.lyr](hashing.lyr) writes them. `sha256rnds2` reads `xmm0`, so what lives there goes to `xmm14` meanwhile. Such a processor has `pshufb`, which then does each shuffle of single bytes of one vector, as for a message in the order of the network.

### AVX2

Functions requiring [`x86_64.avx2`](../../graph/features.md) emit AVX; others stay SSE2. Modules using `feature` probe once at [startup](cpu.lyr) (`cpuid` leaf 7 + `xgetbv` OS YMM support) and cache the flag (`linked` does too; C libraries return 0). The same start asks for `x64.sha` (leaf 7 bit 29 of `ebx`, and SSSE3 and SSE4.1 of leaf 1).

- **Integer splats.** `vpbroadcastb`, `vpbroadcastw`, `vpbroadcastd` and
  `vpbroadcastq` repeat one lane across an `xmm` or both halves of a
  `ymm`. They can read a slot or a number [after the function](behind.lyr)
  directly. A word in a general register first moves to an `xmm`.
  The [lane fill test](../../../tests/compiler/coda/graph/modules/lane_fill.coda)
  checks the first and last bytes for all four widths. It also checks
  that floating-point splats still copy the lower half to the upper one.
- **3-operand VEX ([vex.lyr](vex.lyr)):** Eliminates most operand copies and relaxes memory alignment.
- **Byte masks:** [wide_folds.lyr](wide_folds.lyr) uses one `vpmovmskb`
  when two consecutive `vbits.i8` read the low and high halves of one
  register and the only use is `low | (high << 16)` in either OR order.
  [Byte signs](../../../tests/compiler/coda/graph/modules/byte_signs.coda)
  also checks overlapping masks, reversed halves and separate uses on an edge.
- **Unsigned comparisons:** `vlt_u` for 8-, 16- and 32-bit lanes uses `vpmaxub`, `vpmaxuw` or `vpmaxud`. The result differs from the first input exactly where that input is smaller. [Unsigned lanes](../../../tests/compiler/coda/graph/modules/unsigned_lanes.coda) checks both operand orders for bytes and the 16-bit mask on the same inputs.
- **256-bit `ymm` pairs ([joins.lyr](joins.lyr), [pairs.lyr](../../machine/pairs.lyr)):** Adjacent vector ops (as from Lyren `simd f32 8`) fuse into one `ymm` op and one register-allocation pair, starting from two loads (even non-adjacent) through all ops except `i8`/`i64` `vmul`, `i64` `vlt_u`, and byte `shuffle`. Operands from literals, `splat`, or loads fill both halves natively; other halves assemble inline only when paired inputs equal or exceed assemblies (except `vsqrt`/`vdiv`). Values crossing edges, calls, or references stay split (e.g., 8-lane loop sums stay 2 `xmm`s). Loads and stores 16 bytes apart are one access, also with the address of the upper half or up to four other word operations between them ([pairs_beside](../../../tests/compiler/coda/graph/modules/pairs_beside.coda)); adjacent 16-byte stores of adjacent loads or of one broadcast/literal also pair directly into 256-bit copies and fills. A loaded pair that only one bitwise operation reads is its operand in the memory ([wide_folds.lyr](wide_folds.lyr)); spilled pairs use adjacent slots written by one 256-bit store (split stores hurt store-forwarding and slowed the plane engine 11–15%).
- **Repeated inputs:** When the lower input to a paired binary operation owns
  an `xmm` register on its own, [wides.lyr](wides.lyr) can insert the other
  input above it without disturbing the low lanes. A later use in the same
  block can read the assembled register if both value numbers still match.
  [Changing the upper input](../../../tests/compiler/coda/graph/modules/changing_halves.coda)
  requires a fresh insert, as do calls and block boundaries. Functions with
  delayed NaN repairs keep using temporary registers.
- **Shifts by a number:** The assembler writes a literal for each use, so each of two shifts has its own count, and the second count stands between them. Literals may, and two with the same bits are one count. The pair is then one `vpsrld ymm, ymm, imm8` (or `vpslld`, `vpsrlq`, `vpsraw` and so on) that leaves its operand in place. Counts that differ stay two shifts. A shift by a number of one `xmm` has the same form.
- **Exit transition:** Functions with pairs emit `vzeroupper` before calls and returns to avoid SSE2 transition stalls.

| Scene, one step | SSE2 | AVX2 |
| --- | ---: | ---: |
| [Plane](../../../lyren/examples/realworld/physics/README.md#speed-as-a-native-program), 820 boxes in a pyramid | 0.190 ms | 0.169 ms |
| Plane, 5,050 boxes in a pyramid | 1.598 ms | 1.512 ms |
| Plane, 5,000 bodies in a pile | 1.463 ms | 1.414 ms |

Per-body scattered loads (4 loads + 8 shuffles, only half pairing) and 2–3 address instructions per array element cap the AVX2 gain.

## References

[References](../../graph/references.md#on-a-processor) use PC-relative `lea`. Direct calls go through the holding register or slot unless argument moves overwrite it or `tail_ref` epilogue restores/destroys it; in those cases [references.lyr](references.lyr) stashes the address in a fixed [layout](layout.lyr) slot shared with `floats`.

## Atomic forms

Plain `mov` gives `acquire` loads and `release` stores; `lock` instructions and `xchg` provide total order ([atomics.lyr](atomics.lyr)):
- `seq_cst` store uses `xchg`; subtraction negates and uses `lock xadd`; value-returning `and`/`or`/`xor` loop on `lock cmpxchg`.
- `min` and `max` take the same loop, also if nobody reads the old word. The input goes to the work register, `cmp` compares `rax` with its lowest bytes, and `cmovcc` takes the old word.
- `cmpxchg` stashes live `rax` (and `rdx` if `r11` holds the address) in fixed [layout](layout.lyr) slots.
- Only `seq_cst` fences emit `mfence`; lowerer never reorders accesses across fences. `test` checks alignment first; out-of-bounds words fault like [any access](#memory).

## Memory

Program segments sit at [fixed addresses](layout.lyr) with unmapped guards below the stack and for 4 GiB + 16 MiB after memory start. Normal accesses emit no bounds or stack checks: out-of-bounds faults run a [Linux signal handler](linux.lyr) on an alternate stack that traps (stack overflow faults only occur without [`room`](../../system/README.md#linux)). Literal addresses are checked at lowering (addresses `≥ 2^31` load via a register).

A register that was just stored to a slot, or read from one, stands for that slot in the next
instruction. It still does so behind a move that takes some low bits of it to another
register, and behind the last store of some moves, as the result of a call has it. So a word
of 64 bits that lives in a slot is taken apart without a read of the slot
([kept_slots](../../../tests/compiler/coda/graph/modules/kept_slots.coda)). Any other
instruction in between ends this, also if it leaves the register alone.

A comparison of a slot with a register reads the slot as the second operand and turns the
condition around. Only a sum that takes the carry keeps the order
([slot_compare](../../../tests/compiler/coda/graph/modules/slot_compare.coda)).

### Constant offsets

[compute.lyr](compute.lyr) lowers in-place `±1` to `inc`/`dec` (saves immediate byte; preserves carry, so carry-testing arithmetic keeps `add`/`sub`; out-of-place sums use `lea`).

### Scaled sums

`add x (mul y 4)` is one `lea` when the product stands in the same block.
Only a single-use address with a bound can fold a shared scale, and only
before the next call. Otherwise, when a bounds check still needs the product,
keeping its input alive for a separate `lea` can cost a copy or a spill.
The [kept_counting case](../../../tests/compiler/coda/graph/modules/kept_counting.coda)
keeps five products over a call while the fuel counter occupies r15.
The factor can be 2, 4 or 8, also as a shift. [scales.lyr](scales.lyr) finds these sums. If the
other operand is a literal that an instruction holds, it is the displacement of that `lea`.
A sum that only the next `add` of a literal reads can go into one `lea` with it
([offset_add](../../../tests/compiler/coda/graph/modules/offset_add.coda)).
For two plain i32 additions the displacements add modulo 2³². An i64 addition
sign-extends the displacement, so two that fit separately need not fit together.
The second addition consumes the first before any further addition can use its
register. A shift by 1, 2 or 3 into another register is one `lea` as well. An
array of words has one for each element with a computed index. This took 6 % to 8 % off
the time of the [engine for the plane](../../../lyren/examples/realworld/physics/README.md).

For an address that only accesses read, [distances.lyr](distances.lyr) checks that
neither scaling the index nor adding the base can wrap an i32. A limit on
the result alone would allow a large index that wrapped back into memory.
After allocation, [deferred.lyr](deferred.lyr) looks ahead in the block up to the last
access. If the inputs stay in their registers that long, each access takes
the base, index and scale directly
([shared_scale](../../../tests/compiler/coda/graph/modules/shared_scale.coda)). A fixed table needs only the scaled
index and displacement. The access keeps its original fault and fuel point.

When a product crosses a call, the index may already have a register
that survives the call. If every reader uses the product as an address
in the same block and the index lives at least as long, the allocator
pins that register and gives the product no spot. The witness checks
the index at every access. The scale must fit at every use. In
[kept_index](../../../tests/compiler/coda/graph/modules/kept_index.coda),
the jumps in `both` make block layout overwrite the allocation traits
before emission. The address table and final spot survive that reuse.
The first load in `later` wraps to byte 16 and writes A before the next
check traps. That check can justify only the second load.

When a sum takes its second input from the carry flag, [scales.lyr](scales.lyr)
withdraws the address candidate. The sum must consume the flag before a
[load or store](../../../tests/compiler/coda/graph/modules/deferred_index.coda)
can use its result.
The [bounded cases](../../../tests/compiler/coda/graph/modules/bounded.coda)
exercise both forms, wrapping arithmetic and the last bytes of memory.

Mostly there is no such proof. The base of an array comes out of the memory, and nothing in a
module says where the array ends. Then the access has `gs:[base + index * 4]` with the prefixes
`65 67` on Linux, see [segments.lyr](segments.lyr). The processor adds 32 bits as the module
does, and GS has the place of the memory. So the address is the one of the sum for each
input, and outside of the memory the access traps as before. Two accesses can do without the
`lea`, and three keep it, since the longer form costs two bytes each. Windows, workers,
wide modules and programs with functions of C compute the sum. The
[segments cases](../../../tests/compiler/coda/graph/modules/segments.coda) have sums that
begin again at 0, and others that leave the memory.

In the same pass, [rotations.lyr](../../machine/rotations.lyr) folds single-use same-block/same-width `or (shl x a) (shr_u x b)` where `(a + b) mod width == 0` into `ror` (by `b`; count 1 drops immediate byte).

### Comparison sums

[scales.lyr](scales.lyr) fuses adjacent single-use `add x (lt_u y z)` or `add x (eq y 0)` (`y <u 1`) into `cmp` + `adc x, 0` when `y` is in a register/slot and `x` is non-literal (zeroing would clobber carry).

### Sums of long numbers

A word of a long number is `x + y + carry`, and its two comparisons give the next carry. If
a carry is 0 or 1, [chains.lyr](chains.lyr) makes one `adc` of these seven operations. That
follows from the comparisons, from literals and from the other groups, also around a loop
whose first carry is a bit. Any other carry, such as the input of an export, can give a
next one of 2, so its groups stay as they are.

The carry stands in a register between two groups. Where only moves stand there, as the
loads and stores of the words, and nobody else reads it, the flag is enough and the function
is written again without that register. So four words of
[long_adds.coda](../../../tests/compiler/coda/graph/modules/long_adds.coda) take 27
instructions in place of 55, with one `bt` in front and one `setb` behind.

### Distances

Accesses fold literal offsets `D` into addressing (`load8 (add p D)`) via [distances.lyr](distances.lyr) when `p + D < 2^32` (preventing `i32` wraparound):
- Proven by a dominating `check`/`switch` (`p < L` with `L + D ≤ 2^32`), a prior access at `p` (so `p < mem_size`, covering subsequent record fields), a [last-address guard](../../machine/spans.lyr), or value bounds (byte `≤ 255`, halfword `≤ 65,535`, unsigned div/rem, masks, right shifts, non-wrapping sums/products, or [uppers.lyr](../../machine/uppers.lyr) loop-aware bounds; see [rounds.coda](../../../tests/compiler/coda/graph/modules/rounds.coda)).
- A sum of a base and an index folds as `[base + index + D]` under the same proof for both. A base from the memory has no bound, unless the producer masks it: [masked_base.coda](../../../tests/compiler/coda/graph/modules/masked_base.coda) has one loop with `base & 0x7fffffff`, and two whose sums wrap and keep the `lea`.
- [zeros.lyr](zeros.lyr) allows wide-sum operands to already be 32-bit words. Dead sums are omitted; if a sum's only extra user is an eliminated [access-covered check](#checks-that-an-access-makes), distances re-run without it.

### Checks that an access makes

[covers.lyr](covers.lyr) elides `check (s < L)` when an access at `s + D` of width `W` within the next 12 instructions (4 literals count as 1) has `L + D + W > mem_size`, guaranteeing a trap via guard-page fault (4 GiB + 16 MiB on Linux; 4 GiB + 128 KiB on [Windows](#windows) with `D ≤ 65,535`). Intervening stores are allowed (modules with threads are excluded); calls, charges, I/O, and atomics block elision. [lift](../../lift/README.md) places full-dialect heap memory at the end so size checks match this pattern.

## Wide accesses and ranges

Unaligned 2- and 8-byte accesses fault atomically even if only the last byte is out of bounds; non-immediate 64-bit stores go through a register to avoid split half-writes.

[ranges.lyr](ranges.lyr) implements `copy` and `fill` (preserving all registers, taking operands from `send`'s three slots) with upfront 64-bit end checks so out-of-bounds traps modify zero bytes:
- `copy` handles overlapping forward destinations backward. Runs `≥ 32` bytes move 32 bytes/iter via two 128-bit scratch registers (aligning stores to 16 bytes from the second store); short tails/ranges (`8..31` bytes as 4 overlapping words from both ends; `< 8` in 1–2 pieces) avoid branchy loops (2.4 ns vs 7.2 ns on random 8–31-byte copies).
- `copy` uses `rep movsb` only for `≥ 1,024` bytes unless target lies `< 64` bytes before source (where byte-at-a-time fallback took 2,061 ns vs 101 ns for 8,192 bytes). `fill` always uses string instructions.

## Units

Programs get 312,500,000 units per memory page (minimum 16 pages). [debts.lyr](debts.lyr) defers `spend` payments until calls, tail calls, I/O, or edges to blocks with different debt (unreferenced functions may return with known debt).

After subtracting a payment, `jl` branches to the handler on exhaustion. Its
target can also be a jump in the padding before the function or a previous
`jl` for another payment. Both preserve the flags. When a target falls out of
short range, its last user becomes the next target. After four such changes,
the next miss needs a direct branch. At most six jumps reach the handler. A payment that
succeeds still falls through a single branch.

Trapping ops with debt route through post-function stubs (up to 64 cached, loading debt into `r11d` and sharing short jumps; overflow stubs sit inline behind checks) so exhaustion takes precedence over traps; faulting accesses look up debt in a post-code address table.

In the finished table each word pairs a 16-bit debt with the distance back from
the preceding address, highest address first. A zero distance introduces a full
address, so the first row, gaps over 65,535 bytes and the final address zero
need no earlier address to decode them. A lowerer that stops between functions
still saves full addresses. Only the last turn packs the table.

In [`near_limit`](../../../tests/compiler/coda/graph/modules/owing.coda) the
first load has spent the last unit and the second has spent one more. A fault
at the first traps. A fault at the second must report exhaustion even though
the following load has no debt left in its row.

## Stream bytes

[streams.lyr](streams.lyr) provides shared routines for `send` and `stop` that flush buffered output first. `send` passes operands via [three fixed slots](layout.lyr), preserves all registers except the result, and bounds-checks the memory range before the syscall.

## Streaks

Where a block transfers multiple stream bytes with only pure compute between them, [streaks.lyr](streaks.lyr)/[bursts.lyr](bursts.lyr) emit a fast path paying all units and checking buffer space/bytes once, falling back to byte-by-byte code on miss to preserve exact trap/EOF positions. Packed 4-byte (`a + 256b + 65536c + 16777216d`) and 2-byte reads/writes fuse into single word/halfword buffer accesses (16 bytes input→memory drops from 184 to 44 instructions).

## Room

[rooms.lyr](rooms.lyr) defers updating `r14` for `enter`/`leave` until calls, `room` reads, or returns (assuming balanced functions, as in C0; otherwise updated eagerly). Leaf functions never touch `r14`; `enter` checks bounds only if a higher bound wasn't already checked on the path, merging subtraction when a call or `room` follows.

[framing.lyr](../../machine/framing.lyr) can delay the frame until a block needs it. A path that returns
before that point skips the pushes, the pops and the slots. If every way out needs registers
that a call keeps, the entry pushes the first ones, up to the last one of the way out that
needs the fewest. The other pushes and the slots follow where a block needs more, and a
way out pops what is there. So the short way of `probe` in
[early_saves.coda](../../../tests/compiler/coda/graph/modules/early_saves.coda) has one push
and one pop in place of five each and two changes of `rsp`. A short way that
needs a slot or a call still has the whole frame. An edge that fills
a saved register or a slot of an opening block opens the frame before its moves. So does an
edge into a block that can also be reached with the frame already open, as the first block
of a [loop on the cold side](../../../tests/compiler/coda/graph/modules/late_loops.coda). This changes neither the maximum frame size nor the checks on
the program's logical stack. The [framing cases](../../../tests/compiler/coda/graph/modules/framing.coda)
exercise both kinds of path.

## Workers

Modules may import synthetic `linux` syscall numbers answered in-process (all return `i64`; mismatched inputs or C imports yield `unsupported imports`; other archs pass through to Linux):

| Number | Inputs | Answer |
| --- | --- | --- |
| `2048` | Shared offset, word | Atomic swap; returns old word |
| `2049` / `2051` | Shared offset, range, len | `0`; copies range to / from shared memory |
| `2050` | Shared offset | Reads shared word |
| `2052` | File+1 or `0`, live memory bytes | `0` in new worker; worker ID `1..16` or error in main thread |
| `2053` | Worker ID, range, len | Status (low) + total result length (high half) |
| `2054` | Range, len | Exits worker with result and status 0 (error in main thread) |
| `2055` | None | Exit status of main thread (`0` until its final wait) |

A *worker* ([workers.lyr](workers.lyr)) clones stack, state, and non-zero memory pages (using `/proc/self/pagemap` when readable) at a fixed `FS`-relative offset (differs from `spawn` [threads](../../graph/threads.md#workers); [copies.lyr](copies.lyr) adds a 1-byte `FS` prefix only in worker-using binaries). Each worker reserves 5 GB of virtual address space (`ulimit -v` applies; out-of-bounds faults exit the worker with status 1). Main waits for all workers before exit; workers close their file; `fork` (57) works only on main (child has no workers); closed fds 0–2 map to `/dev/null` at startup. Shared memory is 8 MiB on demand (out-of-bounds or unaligned traps; swaps synchronize prior writes). A 16 MiB program spawns and joins a worker in [~0.1 ms](../../../.x/bench/workers.md).

## Threads

A module with [`spawn`, `join`, `wait` or `wake`](../../graph/threads.md#in-a-program-for-linux) gets
the parts of [threads.lyr](threads.lyr). No other program has a byte of them. All threads share the
memory at its address, so code that touches it is the same as without threads.

- **Numbers.** The words beside the memory stand in one page, see [layout.lyr](layout.lyr). Each thread
  has a page of its own for all but the first three, which belong to the streams. FS holds how far
  that is from the one of the first thread, where it is zero, and an instruction that names such a
  place has one byte more.
- **Block.** A thread gets a guard page of 64 KiB, its stack, its page and a stack for signals. The
  next thread of the same row uses the block again. A full stack ends the run with the usual line.
- **Table.** 128 rows of 24 bytes stand under a lock. A handle is the number of the row and how many
  threads it has had. A `join` takes the handle out of its row and then waits until the system has
  cleared the number of the thread.
- **Streams.** The output has a lock and the input has one, as on [macOS](../../system/README.md#threads).
  Each byte asks for one, so a [streak](#streaks) writes its bytes one by one.
- **End.** An end takes the lock of the output and keeps it, writes what waits and calls
  `exit_group`.
- **Sleep.** `wait` and `wake` put their operands into the page of the thread and call the futex of the
  system.

A module with threads can have neither [workers](#workers) nor symbols of a linker.

## Places of code

- **32-byte function alignment ([lower.lyr](lower.lyr)):** Avoids decoded-icache layout cliffs (a 72-byte shrink previously slowed downstream code 5%) at 2–3% code-size cost ([measurements](../../../.x/bench/optimizer.md#where-functions-begin--2026-12-27)).
- **Short conditional branches:** Uses a 1-byte displacement when a function has no late NaN repairs and an edge has ≤ 3 moves (≤ 4 steps with a cycle × 24 B + 13 B units + 7 B room + 5 B jump = 121 ≤ 127 B); otherwise 4-byte.
- **Loop-header tail duplication:** On a back-edge with no moves or room changes to a pure two-way `switch` header (≤ 1 fused comparison, ≤ 8 unspotted literals, no fuel charges), repeats the test inline when exit moves + NaN repairs ≤ 8.
- **Switch dispatch ([dispatch.lyr](dispatch.lyr), [selects.lyr](selects.lyr), [switches.lyr](switches.lyr)):** Two-way switches whose edges go to the same block lower one or two differing word inputs to `cmovcc` ([selects.lyr](selects.lyr)), using `mov r32, 0` instead of `xor` to preserve flags for zero literals, `setcc` and `movzx` between 0 and 1 of either width (a slot gets the result from `r11`, so it needs no branch), and handling register cycles via `r11`. Equal adjacent edges, including arguments, retain unsigned range checks, guarded bit tests for gaps in 0–63 and signed splits from eight keys unless the first group covers at least half. Misses share one default edge. With 5–1,024 edges and no adjacent repeats, dense nonnegative register keys (last key below both 256 and twice the case count) use PC-relative tables. Other distinct edges in that range use a signed search. The per-function limit is 64 tables and 1,024 entries. A full table pool falls back to signed search. Larger switches keep grouped dispatch.

For a signed split at zero, [conditions.lyr](conditions.lyr) compares the
wrapped result with zero. Only equality and inequality may reuse a recorded
zero flag. For example, adding one to the largest signed 32-bit integer sets
both the sign and overflow flags. A signed branch on those flags would put
the smallest signed integer in the nonnegative half of the switch.

The flag record must also name a register. In
[pinned_zero](../../../tests/compiler/coda/graph/modules/pinned_zero.coda)
thirteen live bases keep their registers while a memory update sets the
flags. Both the switch and the explicit comparison must recompute the
zero key from its base. The update wrote a different, nonzero word.

## Short branches

A short jump or conditional branch takes two bytes, including its signed
one-byte displacement. A backward jump already knows its target. For a
forward edge, [shorts.lyr](shorts.lyr) uses the size of the intervening
blocks in the graph to choose candidates, in the order that
[rare.lyr](../../machine/rare.lyr) gives. This estimate never establishes
that a jump fits. After writing the function, the lowerer measures from the
end of each candidate to the target in machine code. Only distances from
0 through 127 bytes are accepted. When a short conditional branch goes to
the next block and an unconditional jump follows it, [switches.lyr](switches.lyr)
inverts the condition to the jump target and omits that jump. Because removing
the jump shortens the path, the fold uses a wider estimate than a new short
branch; the same final distance check still decides whether it stays short.

Two logs grow towards each other in the space released by register allocation,
after the last switch case offset in [behind.lyr](behind.lyr).
One records candidate branches. The other holds forward calls and function
addresses until all displacements have been checked. For a function that
delays register saves the logs leave the last 4096 bytes for the block
marks, including on a retry for loop alignment. When the logs meet,
further branches use the long form. If a call cannot be recorded or a branch
misses, [lower.lyr](lower.lyr) restores the accounting and deferred addresses,
then writes just that function again at the same entry with ordinary branches.
There is at most one retry. Earlier callers still point to the same entry.

Before emission, [covers.lyr](covers.lyr) counts reads only on encountering
the first candidate check, before changing any instruction. [early.lyr](early.lyr)
skips float literal hoisting when there are no float values.

## Loops

A loop of at most 256 bytes that starts in the first 16 bytes of a line of 64 bytes
of the loaded program runs slower than the same loop further in: on one processor
(AMD EPYC) a strict `spectral-norm` took 254 ms with its two loops at offsets 0 and 4,
230 ms at 8 and 205 to 212 ms from 12 on. The instructions are the same, so no pass of
the graph could see it. The same loop moved that much when a shorter
branch forward moved the loop by a few bytes (see [short branches](#short-branches)).

So [loops.lyr](loops.lyr) takes the blocks to which a branch back of less than 256
bytes goes, at most 24 per function, and gives each one that starts at an address
modulo 64 below 16 multi-byte no-operations of at most 16 bytes, up to offset 16 (the
address is the one that the program has when it runs, `addresses.address_of`). The
others stay where they are, so a loop costs 0 to 16 bytes.

A tight loop, of at most 24 bytes, has another rule: it only has to stay within one
line. Loops of 9 to 15 bytes at each of the 64 offsets ran equally fast on an Intel
Xeon (Cascade Lake) as long as the last byte was in the line of the first one. Across
the end of a line a turn took 1.4 to 1.9 times as long, since the processor then gets
the loop in two cycles and not in one. A loop that waits three cycles or more for a
product does not notice, and loops of 28 bytes and more changed by less than 20% in
both directions. So a tight loop that crosses the end moves to the start of the next
line, by at most 23 bytes, and one that does not cross stays where it is, also in the
first 16 bytes. The slow start of a line was seen with loops of about 100 bytes. Tight
loops have not been measured on AMD.

The nearest branch back gives the size of a loop, as code that stands behind it can go
back to the same block (a [loop in front](../../graph/vectors.md#a-loop-in-front) does).
In [the 40 programs](../../../.x/bench/coverage/programs.tsv) 76 of 371 loops of at most
24 bytes crossed a line before and 2 do now, for 32 bytes more in all of them together.
`sieve` takes 26% less time and `bounce` 24%. `rows` takes 1% more, and the others
changed by no more than the measurements of one program differ.

The branch that closes a loop is written after its target, so the function is written
once without padding to find the blocks (`loops.see`, called by `shorts.to_block`). If
one of them stands where it should not, [lower.lyr](lower.lyr) restores the accounting
as for a [retry](#short-branches) and writes the function again, this time with the
padding in front of each block that was found. The padding is chosen from the real
address when the block starts, so that one loop cannot push another into the first 16
bytes. A short branch that no longer reaches because of the padding is checked and
written long as before. A function that needs none is written once. A function of
one block keeps its jump and is not looked at.

The no-operations are the nine forms of the manual and fall through into the block: a
block that follows another one runs them once. [bytes.txt](../../../tests/compiler/coda/machine/bytes.txt)
has each form, and `small_loops` in [arithmetic.txt](../../../tests/compiler/coda/graph/arithmetic.txt)
loops that stand at offsets below and above 16, with a branch forward that stays short
and one that has to be written long after the padding. `tight_loops` there has twelve
loops of 11 and 19 bytes at offsets where most would cross the end of a line.
A function starts at a multiple of 32 bytes, so at one of two places in a line. In
[moved_count_downs](../../../tests/compiler/coda/graph/modules/moved_count_downs.coda)
one of three loops crosses the end for either place. A mistake that only shows when
a function is written again needs such a function (`count_down_twice` in
[x64_linux.wrong.txt](../../../tests/compiler/coda/linux/x64_linux.wrong.txt)).

## Measurements

Best of 31 runs on a shared VM comparing [compact Linux lowerer](../../../lyren/compiler/backends/native/README.md#compact-linux-programs) vs Coda + passes (identical output bytes):

| Program and input | Instructions | With Coda | Time | With Coda |
| --- | ---: | ---: | ---: | ---: |
| C0 compiles itself | 102.0 M | 21.8 M | 7.8 ms | 3.0 ms |
| [Tono](../../../tono/README.md), 292 client sessions | 339.0 M | 69.2 M | 26.7 ms | 6.8 ms |
| Tono, goals with bounds | 28.2 M | 6.4 M | 2.5 ms | 1.0 ms |
| Tono, wrapping integers | 122.4 M | 25.0 M | 8.9 ms | 2.7 ms |

Streaks later saved another 6% instructions on C0 and 2–6% on Tono. C0 code shrank from 261 KB to 112 KB (~12% instructions still charge units, 6% check room; empty startup/exit takes 0.1 ms).

## Windows

Function bodies match [Linux](../../system/README.md#linux); only runtime wrappers differ ([Windows](../../system/README.md#windows), tested by [suites 90–91](../../../tests/compiler/coda/windows/README.md) in CI):
- [windows.lyr](windows.lyr) allocates memory and calls `ReadFile`/`WriteFile`, saving Windows volatile regs (`rdx`, `r8`–`r10`, `xmm0`–`xmm5`, and upper `ymm` halves when [AVX2](#avx2) is both needed and present) that Linux syscalls preserve.
- [exceptions.lyr](exceptions.lyr) redirects the fault context register record.
- [win64.lyr](win64.lyr) passes the first 4 args in `rcx`/`rdx`/`r8`/`r9` (or `xmm0`–`xmm3`) and the rest above 32-byte shadow space.

## Files

Variant lists: [x64_linux.files](../../targets/x64_linux.files), [x64_windows.files](../../targets/x64_windows.files). Verified against interpreter by [suite 69](../../../tests/compiler/coda/linux/README.md).

| File(s) | Contents |
| --- | --- |
| [bank.lyr](bank.lyr), [frame.lyr](frame.lyr), [layout.lyr](layout.lyr), [values.lyr](values.lyr), [moves.lyr](moves.lyr) | Register bank, frames, memory layout, operand locations, parallel moves |
| [encoder.lyr](encoder.lyr), [codes.lyr](codes.lyr), [locked.lyr](locked.lyr), [branches.lyr](branches.lyr), [lower.lyr](lower.lyr) | Instruction/branch encoding, function/block/edge lowering |
| [touched.lyr](touched.lyr), [leaving.lyr](leaving.lyr) | [Registers that a function leaves alone](#registers-that-a-function-leaves-alone) |
| [handover.lyr](handover.lyr), [shorts.lyr](shorts.lyr), [loops.lyr](loops.lyr), [dispatch.lyr](dispatch.lyr), [selects.lyr](selects.lyr), [switches.lyr](switches.lyr) | Arguments and results, [short forward branches](#short-branches), [places of loops](#loops), conditional moves, switch dispatch |
| [forms.lyr](forms.lyr), [compute.lyr](compute.lyr), [conditions.lyr](conditions.lyr), [quotients.lyr](quotients.lyr), [products.lyr](products.lyr), [zeros.lyr](zeros.lyr) | Power-of-two rewrites, ALU/cmp, magic division, `rax`/`rcx`/`rdx` + `mul` fusion, `extend_u` elision |
| [distances.lyr](distances.lyr), [scales.lyr](scales.lyr), [segments.lyr](segments.lyr), [chains.lyr](chains.lyr), [covers.lyr](covers.lyr), [fused.lyr](fused.lyr), [updates.lyr](updates.lyr), [extracts.lyr](extracts.lyr), [wide_folds.lyr](wide_folds.lyr) | [Addressing distances](#distances), [scaled sums](#scaled-sums)/rotations, [sums with a carry](#sums-of-long-numbers), [access-covered checks](#checks-that-an-access-makes), load fusion, [updates in place](#updates-in-place), [parts of words](#parts-of-words) |
| [behind.lyr](behind.lyr), [literals.lyr](literals.lyr), [early.lyr](early.lyr) | [Large literals](#large-literals)/NaN repairs/jump tables behind functions; vector literals; loop float literal hoisting (`flt`/`fle`) |
| [nonzero.lyr](nonzero.lyr), [latest.lyr](latest.lyr) | Words that no way brings as 0, counters right in front of their test |
| [cpu.lyr](cpu.lyr), [joins.lyr](joins.lyr), [vex.lyr](vex.lyr), [wides.lyr](wides.lyr), [packed.lyr](packed.lyr), [floats.lyr](floats.lyr), [vectors.lyr](vectors.lyr), [long_lanes.lyr](long_lanes.lyr), [shuffles.lyr](shuffles.lyr), [hashing.lyr](hashing.lyr) | [AVX2](#avx2) detection, `ymm` pairing, VEX, SSE2/float/vector/shuffle lowering |
| [references.lyr](references.lyr), [atomics.lyr](atomics.lyr), [actions.lyr](actions.lyr), [deferred.lyr](deferred.lyr), [ranges.lyr](ranges.lyr) | Indirect calls, [atomics](#atomic-forms), memory/I/O/check/charge actions, `copy`/`fill` |
| [trail.lyr](trail.lyr), [trail.kept.lyr](trail.kept.lyr) | [Which bytes an instruction became](../../targets/origins.md), for a lowerer that says so |
| [debts.lyr](debts.lyr), [rooms.lyr](rooms.lyr), [streaks.lyr](streaks.lyr), [bursts.lyr](bursts.lyr), [streams.lyr](streams.lyr) | Deferred units/room, byte streaks, I/O buffers and `send`/`stop` |
| [linux.lyr](linux.lyr), [copies.lyr](copies.lyr), [workers.lyr](workers.lyr), [linked.lyr](linked.lyr) | Linux header/faults, [workers](#workers), C-linked startup/calls |
| [bridges.lyr](bridges.lyr), [services.lyr](services.lyr), [crossing.lyr](crossing.lyr), [start_data.lyr](start_data.lyr) | [Import](../../system/README.md#imports)/[C](../../system/README.md#functions-of-c) bridges, process services, [start data](../../system/README.md#start-data) copy |
| [windows.lyr](windows.lyr), [exceptions.lyr](exceptions.lyr), [win64.lyr](win64.lyr) | [Windows](#windows) startup/I/O, fault handler, Win64 call bridge |
