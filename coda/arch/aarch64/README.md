# aarch64

On [macOS](../../system/README.md#macos) this backend emits AArch64 [object files](#object-file) callable from C or standalone [programs](#programs) such as the [bootstrap filters](../../../lyren/build/native_darwin.md#filters-through-coda). [Shared machine code](../../machine/README.md) assigns and verifies locations.

## Registers

| Registers | Use |
| --- | --- |
| `x0`–`x14` | Values, call inputs, and results (caller-saved) |
| `x19`–`x25` | Values live across calls (callee-saved) |
| Slots | Spilled values |
| `v0`–`v7`, `v16`–`v28` | [Floats and vectors](#floats-and-vectors), call inputs/results in this order (caller-saved) |
| `x15`–`x17`, `v29`–`v31` | Scratch; `x15` can hold the base of a [run of byte, word or wide accesses](runs.lyr) |
| `x26`–`x28` | `room`, `units`, and memory base of a [program](#programs) |
| `x18` | Reserved by OS |
| `x29`, `x30`, `sp` | Frame pointer, return address, stack pointer |

## Encoder

[encoder.lyr](encoder.lyr) encodes each instruction form and [branches.lyr](branches.lyr) encodes branches. Literals take 1–4 instructions. The [test suite](../../../tests/compiler/coda/machine/README.md#instructions) compares emitted words against an assembler (not used during builds).

The encoder checks for a lone `movz` or a low-lane `movn` first. For other
[bitmask immediates](patterns.lyr) with a zero high word it emits
`orr wd, wzr, #mask` to clear the upper 32 bits. With a nonzero high word,
`orr xd, xzr, #mask` can form a repeated pattern such as `0x100000001` or
a single circular run such as `0xf00000000000000f`. Destination 31 keeps
the move sequence because an immediate `orr` would write the stack pointer.
The cost for a general register uses the same selection as the instruction
writer, so these masks need no literal pool entry.

## Bounded doubling

For a [proved doubling search](../../machine/README.md#bounded-doubling)
[lower.lyr](lower.lyr) emits a leaf with no frame. `subs` and `csel`
form the saturating predecessor of the unsigned input in w0. Shift it
right by the initial exponent s, then subtract the `clz` result from
32. Counting leading zeros of zero gives 32, so an exact initial fit
needs no special branch. When the cap equals `32 - s` the length already
fits. A smaller cap needs a comparison and a final select. Only w0, w13
and w14 change. See the [measurements](../../../.x/bench/passes.md#bounded-doubling).

## Operations

- **Immediates & traps:** [forms.lyr](forms.lyr) encodes `add`/`sub`/`cmp` immediates in `0..4095`, shifted pages (`×4096`), or the negatives of either nonzero amount (`cmn` for negative comparisons). Division checks for zero unless the divisor is a nonzero literal (Coda traps; AArch64 returns 0). Unused operations emit no code except that zero test.
- **64-bit literals:** When no single instruction fits, start with `movz` at the first nonzero 16-bit lane. At 3+ moves, `ldr` loads deduplicated constants from [behind the function](behind.lyr) (1 instruction, no pre-use register, works across calls). Because `ldr` reaches 1 MiB, functions exceeding 65,536 bytes of cells or > 64 pooled constants materialize the rest inline.
- **Literal sharing & hoisting:** [alike.lyr](alike.lyr) reuses registers for multi-instruction non-immediate literals across the same or dominated blocks (up to 4 active; evicts non-dominating ones). In functions with calls (excluding calls directly before `trap`), only literals saving > 2 instructions are shared to cover callee-save cost. [early.lyr](early.lyr) [hoists](../../machine/upward.lyr) loop literals to preheaders: call-free loops run outermost-first, picking from [32 candidates](candidates.lyr) (even 1-`mov` words or [short floats](wides.lyr)) up to 4 words and 8 floats by depth then savings; loops with calls run innermost-first and hoist only words saving 4 instructions per iteration. Skipped if > 1,024 blocks or > 4,095 edges.
- **Bitwise masks**. [patterns.lyr](patterns.lyr) encodes a circular run of
  ones in a repeating field for `and`, `orr` and `eor`. Identical 32-bit
  halves use the word encoding. Unequal halves require a single run
  across the whole doubleword. Count transitions at both boundaries,
  including bit 63 to bit 0, and set N for this 64-bit field. For example,
  `0xf00000000000000f` rotates eight ones right by four. Multiple runs
  in unequal halves, all ones and zero have no logical immediate.
- **Division**. Unsigned division by powers of two uses a shift or mask where possible. For other literal divisors from 3 through 2^32 − 1, [quotients.lyr](quotients.lyr) uses a product and a shift for both word widths. The 32-bit path can use a widening multiply-add. The 64-bit path can shift out trailing zeros first or correct the upper product with half the difference. Multiply-subtract gives the remainder. Division by zero still traps.
- **Signed division and remainder by positive powers of two**. For a literal 2^n
  with n from 1 through 30 (i32) or 62 (i64), [operations.lyr](operations.lyr)
  adds 2^n − 1 to negative inputs before ASR by n. This rounds toward
  zero without overflow. ASR of the input by the word width minus one
  gives a sign mask. ADD shifts that mask right logically by the width
  minus n, so nonnegative inputs get no bias. For n = 1 use the sign
  bit directly. [forms.lyr](forms.lyr) tests the entire literal and
  excludes the signed minimum. For the remainder, AND clears the low n
  bits of the biased input, giving the quotient times the divisor.
  Subtract this multiple from the original input. For example, −5
  divided by 4 uses −2 after bias, −4 after masking and −1 as its
  remainder. Other divisors keep their usual lowering.
- **Zero-extension, shifts & biased signed comparisons:** 32-bit writes clear upper bits, so [zeros.lyr](zeros.lyr) feeds `extend_u` consumers the source word directly (register move or no-op otherwise; promoted literals are non-negative). [scales.lyr](scales.lyr) folds single-use same-block/same-width fixed shifts (including power-of-two mul/udiv) into `add`/`and`/`orr`/`eor`/RHS-`sub`, folds right-shift + low-mask into `ubfx`, and undoes the [generator's](../../../lyren/generate/lowering.md) `+2^31` signed-comparison bias into direct signed comparisons (`cmp`/`cmn`, including ×4096 or small negatives) when single-use in-block ([compared.coda](../../../tests/compiler/coda/graph/modules/compared.coda) keeps sums if live on an edge, mismatched bias, or `i64`).
- **Sign tests**. For the value of `x <s 0`, use `lsr` by 31 or 63 to
  extract the sign bit. Check the condition after exchanging operands,
  so `0 <s x` keeps its comparison. A branch that uses flags still goes
  through the branch selector in [operations.lyr](operations.lyr).
- **Conditional negation**. For `0 - x`, `sub` reads the zero register
  and can include a left or logical right shift of x.
  If a signed branch skips just this subtraction, [operations.lyr](operations.lyr)
  can put `csneg d, x, x, cc` in its place. It keeps x when the old branch
  would have gone to the join. Otherwise it negates x at its original width,
  including wraparound at the signed minimum. Both paths finish with the
  same move to the join, if needed.

  The direct edge must pass x in the join register. The other arm has
  no inputs, reloads or effects and passes just the result. In unmetered
  code [debts.lyr](debts.lyr) counts incoming edges on the first candidate.
  Reject a shared arm or a test that a [back edge](../../machine/heads.lyr)
  could repeat. Only `b.ge` and `b.lt` qualify, so the second equality
  test of a repeated dispatch cannot skip the new instruction.
  [jumps.lyr](../../machine/jumps.lyr) checks the branch is still waiting
  for this join and restores the previous link before replacement.
- **Unsigned intervals**. For `(x - y) × (y <u x)` in either product order, [scales.lyr](scales.lyr) uses `subs` and `csel` to keep the difference only when x is above y. Both i32 operations must read the same registers in reverse order and have only the product as a reader in the block.
- **Issue [#3829](https://github.com/lyren-lang/lyren/issues/3829) check:** Building `lyr build .x/bench/awfy/bounce.lyr --out .work/bounce` after `./x boot` shows direct comparisons with `500` and `0` in `otool -tvV .work/bounce`. On an M2 Max vs `ac8e465f8` (9 alternating pairs after warm-up via `/usr/bin/time -l`), median retired instructions dropped from 755.54 M to 644.11 M (both printed `Bounce 1500`).

For unsigned 32-bit division by a literal, [quotients.lyr](quotients.lyr)
uses the rounded-up reciprocal when its error is small enough. Otherwise
`umaddl` multiplies by the rounded-down reciprocal and adds it once more
before the shift. This keeps the increment of a maximum dividend in 64
bits. The [division cases](../../../tests/compiler/coda/graph/modules/quotients.coda)
include exact multiples of seven and the largest word.

[Integer products](products.md) can use `madd` or `msub` with register
operands. For literal multipliers, [scaled_products.lyr](scaled_products.lyr)
can split one product across two shifted additions or subtractions.

## Floats and vectors

[Floats](../../graph/floats.md) and [vectors](../../graph/vectors.md) live in `v` registers or [slots](../../machine/README.md#where-values-live) (2 words per vector; `f32` upper bits are unspecified). Values live across calls spill to slots (`v8`–`v15` are unused so C calls need no float callee-saves).

- **Widening sums**. Before allocation, [widening.lyr](widening.lyr)
  selects `uaddw` and `uaddw2` for an `i32` vector add of a low or high
  halfword shuffle with zero extension. The macOS executable target
  can also add four bytes per word with `udot` against ones. This
  requires the exact two mask/shift pairs from the [sum loop](../../graph/vectors.md#independent-integer-sums-on-aarch64)
  and no other readers of the intermediate results. Generic AArch64
  keeps the portable byte reduction. The selection leaves Wire unchanged.
- **Unsigned words as doubles**. A zero-extended word added to the bits
  of `2^52` fills the low fraction bits. Reading the sum as an `f64` and
  subtracting `2^52` gives the exact value, even for zero. When that
  subtraction is the only reader of `fbits`, [floats.lyr](floats.lyr)
  uses `ucvtf dD, wN`. Keep the arithmetic for a wider input, a shifted
  addition or a different bias. See the
  [near misses](../../../tests/compiler/coda/graph/modules/register_literals.coda).
- **Comparisons with zero** use `fcmp sN, #0.0` or `fcmp dN, #0.0` for
  either sign of a literal zero. [floats.lyr](floats.lyr) uses the same
  flags for a branch and for a word result. With zero on the right the
  conditions for `=.`, `<.` and `≤.` are EQ, MI and LS. With zero on the
  left they are EQ, GT and GE. All six reject unordered inputs. See the
  [edge cases](../../../tests/compiler/coda/graph/modules/float_zero.coda)
  and [CD measurements](../../../.x/bench/passes.md#comparing-floats-with-zero).
- [Adjacent branches on the same floating pair](../../../tests/compiler/coda/machine/README.md#adjacent-floating-comparisons)
  can share an FCMP, including when the second test reverses the operands.
- **`fpcr` & C ABI:** Standalone Linux programs set `fpcr` at startup; macOS and linked Linux programs save/restore caller `fpcr` in the [frame](frame.lyr) (skipped by [modes.lyr](modes.lyr) if the module has no float/vector ops and no imports). Bit `DN` is set so hardware produces canonical NaNs without extra checks. [C functions](../../system/README.md#functions-of-c) pass the first 8 floats in `s0`/`d0`–`s7`/`d7` (excess packed on stack on macOS, 8-byte slots on Linux) and return in `s0`/`d0`.
- **Conversions & immediates:** `fcvtzu`/`fcvtzs` saturate out-of-range inputs, so truncated values are bounds-checked first (NaN fails the upper check). [ends.lyr](ends.lyr) leaves that out where comparisons above the conversion already hold both ends. `fmov` materializes [short floats](wides.lyr) (e.g., `1.0`, `0.5`) directly.
- **Byte constants** use `movi vD.16b, #n` for the low byte of a constant
  `splat.i8` and for a repeated 32-bit word with four equal bytes. The
  [byte test](../../../tests/compiler/coda/graph/modules/packed_lanes.coda)
  prints `ABCDEFGH` with input 69. It checks the last lane, unequal bytes,
  different halves of a 64-bit lane, a variable byte, a 16-bit splat and two
  32-bit splats that differ by one byte.
- **Halfword constants** use `movi vD.8h` with a byte shifted by 0 or 8.
  A constant `splat.i16` takes the low 16 bits. A 32-bit word must have
  matching halves. A 64-bit lane may differ in the upper word.
  [Halfword tests](../../../tests/compiler/coda/graph/modules/half_splats.coda)
  check both byte positions, truncation, unequal halves and words,
  a two-byte value and a variable input.
- **Word constants** use `movi vD.4s` for a single nonzero byte shifted
  by 0, 8, 16 or 24. The [word tests](../../../tests/compiler/coda/graph/modules/word_splats.coda)
  cover every position, unequal words, 64-bit lanes and a variable input.
- **Inverted bytes** use `mvni vD.8h` or `mvni vD.4s` when all but one
  byte of each lane are 255. Shift the complemented byte into place, then
  invert the entire lane. The two halfwords of a word must match for
  the halfword form. A 64-bit splat cannot be selected by its low word alone.
- **Ones below a byte** use `movi vD.4s` with `msl #8` or `msl #16`.
  This fills the low 8 or 16 bits with ones and places the byte above
  them. For example, `#0x45, msl #16` gives 0x0045ffff in each word.
  The same operands with `mvni` give 0xffba0000.
- **Byte masks** use `movi vD.2d` when each byte is zero or 255 and both
  64-bit halves agree. Each immediate bit supplies one byte in each half.
  The same encoding covers a word mask repeated four times.
- **Multi-instruction vector ops:** Most vector ops emit one non-destructive instruction; exceptions:

| Operation | Lowering |
| --- | --- |
| `vmul` (`i64`) | Shift for a repeated power of two, add or subtract for sums or differences of two powers, otherwise low and cross products in NEON |
| `vfmin`, `vfmax` | `fcmgt` + select (`fmin` differs on NaN and `±0`) |
| `vselect` | `bsl`/`bit`/`bif` overwriting a dead operand, or copy mask + `bsl` |
| Variable shift | `dup` shift count (negated for right shifts) + `ushl`/`sshl` |
| `vbits` | `ushr`, up to 3 `usra` reductions per half, and sum |
| `shuffle` | `zip`/`uzp`/`trn`/`ext`/`rev16`/`rev32`/`rev64`/`dup` or `rev64` + `ext` for four reversed words; else 4-byte lane moves from dominant source; else `tbl` ([shuffles.lyr](shuffles.lyr)) |
| [Steps of SHA-256](../../graph/features.md#steps-of-sha-256) | `sha256h`, `sha256h2`, `sha256su0`, `sha256su1` ([hashing.lyr](hashing.lyr)). Linux answers `mrs x, id_aa64isar0_el1` at the start of a program that asks |

Consecutive variable shifts of the same kind and shape reuse the signed
counts in `v31` when they read the same SSA count. This includes a wide
Full shift split into several 128-bit operations. A skipped result does
not establish a count. The [runtime counts case](../../../tests/compiler/coda/graph/modules/runtime_counts.coda)
changes first the count and then the lane width.

On M2 Max, a Full release bit-column count over 16,384 words took 97.44 ms
before and 76.17 ms after reuse (31 alternating pairs after two warm-up
pairs, medians, base `2cc6829480`). Fill a vector of unsigned 64-bit words
starting at 1, advancing by `x * 6364136223846793005 + 1442695040888963407`.
For 16,384 passes, count set bits at positions 63 down to 0 cyclically.
Load eight words at a time, shift right, mask each lane with 1 and add
into one eight-lane vector. Sum the lanes after each
pass and fold the counts with `sum * 131 + count` from zero, wrapping at
64 bits. The result is `12695899829366493440`. Four `ushl.2d` instructions
now share one mask, negation and broadcast. This measures that generated
program, including initialization, on a single machine.

If all 16 indices select one input, use that register for both operands
before matching lane patterns. Then `zip` can duplicate consecutive lanes,
`uzp` can repeat an even or odd subsequence, and `trn` can duplicate each
even or odd lane. A byte rotation wraps within that register using `ext`.

For three equal words and one exception, `dup` broadcasts the common
word and `ins` replaces the exception. For a consecutive run with one
exception, `ext` supplies the starting vector. Three selectors must have
the same offset from their output positions modulo the input size.
Check all four bytes of each word first. If the result register holds
the exception, build the vector in a temporary and copy it back.
When two words of the first input already occupy their final positions,
keep the ordinary inserts. A single input always counts as the first.

For word inserts, fill the result from low to high. When the destination
is the starting vector, omit both copies through a temporary if every
read of an earlier destination word sees its original value. For a
swap or another destructive update, save the starting vector once. Read
its words from the saved copy while inserting into the destination.
Words from the other input still come from their original register.

For an arbitrary byte permutation, `tbl` reads a single register if all
indices select that input or both operands occupy the same register.
Only the low four bits of each index select a byte in that register.
When the first two vector operands name the same value in a slot,
reload it once. This preserves single-register shuffle patterns such
as `rev16` even when the mask selects bytes from both halves of the table.
A mix of distinct inputs needs a consecutive register pair and the full
five-bit indices. Use adjacent inputs directly. For a descending pair,
toggle bit 4 of every index so each byte still selects its original input.
Keep the copies for nonadjacent inputs and for descending inputs when
the original mask has a zero halfword that can save literal moves.

When either operand of `vmul.i64` is the same power of two in both lanes,
one `shl.2d` gives the wrapping product. Check both halves of each lane in
a vector literal or the constant input of a 64-bit integer splat. A splat
with smaller lanes repeats the bits within each doubleword.

For a repeated 2^k ± 2^n with 0 ≤ n < k < 64, add or subtract the
two shifts of the input. When n is zero, use the input directly.
For example, multiplying by 10 adds the shifts by 3 and by 1. Both
shifts read the input before the result can overwrite its register.

Remove trailing zeros across the two words, then test whether the odd
part differs from a power of two by one. Account for the carry from
0xffffffff. If subtraction would require shifting by 64, the high
term vanishes modulo 2⁶⁴. Use `neg.2d` on the shifted input. For −1
use `neg.2d` directly since incrementing that factor wraps to zero.

If both low words of a vector literal are zero, its high words can
differ. Reverse the words within each doubleword of the other input
with `rev64.4s`. Multiplying the resulting pair `(b, a)` by `(0, d)`
with `mul.4s` gives exactly `(0, a*d)` modulo 2⁶⁴.

If both high words are zero, reverse the literal instead. The word
product of `(0, c)` and `(a, b)` gives `(0, b*c)`. This is the only
cross product and it is already in the high word. Narrow the original
operands in register order for `umull` and add its full product `a*c`.
Either input can occupy a scratch register, so swapping operands for
the cross product must leave the narrowing order intact.

Otherwise, for each `vmul.i64` lane, split the inputs into 32-bit halves `(a, b)`
and `(c, d)`, low first. The result modulo 2⁶⁴ is
`a*c + ((a*d + b*c) << 32)`. Reversing the second input within each
lane with `rev64` lets one `mul.4s` form all four cross products.
`addp` and `shll` position their sums. In parallel, `xtn` gathers each
input's low halves for `umull`. Both paths stay in the three reserved
vector registers until the final add.

For a square the two cross products agree. Read the input once even if it
comes from a slot. `shrn` by 32 takes the high words and `xtn` takes the
low words. Two `umull` instructions compute `a*b` and `a*a`. Shifting the
first product left by 33 doubles it and places its surviving bits above
the low word. The [square cases](../../../tests/compiler/coda/graph/modules/product_lanes.coda)
keep both inputs across calls.

Lyren `simd f32 8` and `simd f32 16` lower to 2 and 4 vectors (SVE is unused since vector length is runtime-dependent).

### Words that are the bits of a float

An integer word used solely via `from_bits`/`bits` [occupies a float register](../../machine/README.md#words-that-are-bits-of-floats): `load64`/`store64` become `ldr d`/`str d`, 32-bit accesses become `ldr s`/`str s` with identical bounds checks, and `bits`/`from_bits` become float register moves or no-ops.

## References

[References](../../graph/references.md#on-a-processor) are code addresses. `adr` reaches 1 MiB and names functions defined nearby above; otherwise it targets an inline 128 MiB trampoline:

```text
adr x3, .+8
b   .+8
b   FUNCTION
```

Calls load the reference into `x15` before moving arguments and execute `blr`/`br` from `x15` (untouched by moves and epilogues).

## Atomic forms

`ldar`/`stlr` implement `acquire`, `release`, and `seq_cst` (`stlr` orders before later `ldar`); `relaxed` loads/stores are plain. Read-modify-write [atomics](../../graph/atomics.md) emit LL/SC loops (baseline AArch64; v8.1 LSE is not used, strength is at least `acq_rel`):

```text
again: ldaxr w0, [x15]
       add   w16, w0, w1
       stlxr w17, w16, [x15]
       cbnz  w17, again
```

- Base address goes in `x15` (no offset mode); [atomics.lyr](atomics.lyr) borrows 1–2 extra registers if needed, stashing them via `fmov` in `v30`/`v31`.
- No other memory accesses occur inside the loop; literals materialize in `stlxr`'s status register.
- `min` and `max` have a `cmp` and a `csel` in the loop. For a signed one `sxtb` or `sxth` extends the old word first, and `cmp` does so with the input.
- 1-/2-byte CAS masks expected values; `tst` checks alignment after any bounds check.

## Calls and frames

The private Coda convention passes the first 15 words in `x0`–`x14` and first 21 floats/vectors in `v0`–`v7`, `v16`–`v28`; overflow goes in a shared area above the [entry frame](frame.lyr) via `x29` (zero extra stack depth for tail calls; omitted if unused). Tail calls tear down the frame and jump.

[Frames](frame.lyr) hold return address, callee-saved registers, and spill slots (16-byte aligned; omitted for register-only leaf functions; `x30`-only frames may defer to a lone call in a trapping block; a function opens its frame only in the blocks that [need it](../../machine/framing.lyr)).

Exported [entries](entry.lyr) have signature `uint32_t name(const uint64_t *inputs, uint64_t *results)`:

| Return | Meaning |
| --- | --- |
| `0` | Returned; results written with upper zero padding on `i32`/`f32` (floats as raw bits) |
| `1` | Trapped |
| `2` | Out of stack room (256 KiB limit; interpreter reports `inconclusive room`, not a trap) |

Standard entries save `x29` for trap unwinding and every modified pair in `x19`–`x28` (programs save all pairs). [Integer leaf direct entries](../../../tests/compiler/coda/machine/README.md#direct-entries) inline 7 ops plus one per paired load, or 64 when [exports.lyr](exports.lyr) keeps only entries. Masked `i32` inputs can use a 2-register [lookup](lookups.lyr).

[Direct entries](entry.lyr) keep the C pointers in `x0` and `x1`.
Rename the private body's first two registers to `x15` and `x16` in
the loads, copied instructions and result store. Reject an original
use of either scratch register. Only register fields move, including
the accumulator of a multiply-add. Finish loading all inputs before
writing the result so overlapping slots work.

For a leading sequence of masks in argument order, load the low byte
or halfword directly from each little-endian slot. Match the entire
`and` word using [encoder.lyr](encoder.lyr). The destination must
survive all later argument loads. When it differs from the source,
scan the remaining body up to its first complete write of the source.
The [renaming walk](entry.lyr) checks every input field before that
write, including the accumulator. A partial write by `movk` or `bfm`
still needs the old value. The result store reads private `x0`.
At the first failed proof, use the usual loads and copy the remaining
body. The direct-entry size check still counts the original operations.

Once the inputs have been loaded, a copied low-mask product may use
`x17` for `lsl tmp, x, #k` immediately followed by `sub d, tmp, x`.
Both instructions count against the limit. They must agree on width and
source, and neither may use an original `x15` or `x16`.

## Object file

[object.lyr](../../system/macos/object.lyr) wraps code in Mach-O for macOS 13+ linkers. `//coda/targets:exports` ([exports_main.lyr](../../targets/exports_main.lyr)) emits it. Build on Apple silicon after `./x boot`:

```sh
lyr build //coda/targets:exports --profile dev
tools=$(dirname "$(cat .work/boot-path)")/workspace-tools
P=.work/dev/coda+targets
"$tools/darwin_arm64" < "$P/exports.b0" > "$P/exports.o"
cc "$P/exports.o" -o "$P/exports"
```

Lower and link a module ([Try it](../../README.md#try-it) builds `coda_asm`):

```sh
P=.work/dev/coda+targets
.work/dev/coda+graph/coda_asm < coda/examples/sum.coda | "$P/exports" > "$P/sum.o"
cat > "$P/main.c" <<'END'
#include <stdint.h>
#include <stdio.h>
uint32_t sum(const uint64_t *inputs, uint64_t *results);
int main(void) {
  uint64_t inputs[] = {100}, results[1];
  uint32_t end = sum(inputs, results);
  printf("%u %llu\n", end, results[0]);
}
END
cc "$P/main.c" "$P/sum.o" -o "$P/sum" && "$P/sum"
```

Prints `0 5050`. Errors match [spots](../../machine/README.md#print-the-spots); `unsupported instruction` rejects [actions](../../graph/README.md#actions), [atomics](../../graph/atomics.md), and [threads](../../graph/threads.md). Output is written last so refused modules leave no partial file.

### Functions with a signature

An [export for C](../../graph/imports.md#functions-for-c) gets the symbol of its line and a
function with its types instead:

```sh
cat > "$P/ratio.coda" <<'END'
coda 2 {
  export @ratio as c "ly_ratio" (i32, i32) → i32
  @ratio(%0: i32, %1: i32) → i32 {
  ^0:
    %2 := %0 ÷s %1
    ← %2
  }
}
END
.work/dev/coda+graph/coda_asm < "$P/ratio.coda" | "$P/exports" > "$P/ratio.o"
cat > "$P/main.c" <<'END'
#include <stdint.h>
#include <stdio.h>
int32_t ly_ratio(int32_t x, int32_t y);
int main(void) { printf("%d\n", ly_ratio(-9, 2)); }
END
cc "$P/main.c" "$P/ratio.o" -o "$P/ratio" && "$P/ratio"
```

Prints `-4`. The [entry](c_entry.lyr) leaves the first eight words and floats where C puts them, which is where the function looks. It reads the others from the stack of the caller, where Apple gives each one only as many bytes as it has, and extends each number that is shorter than its register.

A trap [ends the process](../../.x/spec/host.md#2-instances) with `brk #1`, and a full stack (256 KiB as above) with `brk #2`, both as `SIGTRAP`. A program that handles this signal may not call the module again. `unsupported exports of both kinds` refuses a module that also has an export without a signature, since that one returns after a trap.

The caller needs 260 KiB of free stack at the call. The entry does not test how much there is, and with less a function can write past its end. A program that handles `SIGTRAP` needs a stack of its own for that (`sigaltstack`), or more room than this. The bound holds for every module:

| Part | Bytes, at most |
| --- | --- |
| The frame of the entry, which it takes before it sets the limit: 128, and room for [values without a register](frame.lyr). A function of the module can have 128 inputs or results of type `v128`. 21 of them have a register, and the other 107 take 16 bytes each | 1,840 |
| What the functions may take together | 262,144 |
| One more frame, since a function that calls nothing takes its own without a test. It has an even number of words, and the lowerer refuses 256 with `unsupported size` | 2,032 |

The entry tests neither [the thread nor the nesting](../../.x/spec/host.md#32-exports-with-a-signature), which the specification asks for. So call the functions of a module from one thread only, since an export cannot say `shared` yet. They cannot nest, as a module that `exports` takes never calls C.

## Programs

`//coda/targets:aarch64_macos` ([program_main.lyr](../../targets/program_main.lyr)) lowers modules exporting only `main : () -> ()` (else `unsupported exports`; oversized modules emit a [rest](../../machine/README.md#several-runs)). Example ([reverse.coda](../../examples/reverse.coda)):

```sh
.work/dev/coda+graph/coda_asm < coda/examples/reverse.coda | "$P/aarch64_macos" > "$P/reverse.o"
cc "$P/reverse.o" -o "$P/reverse"
printf 'hello, world' | "$P/reverse"
```

Exit codes and diagnostics follow [program endings](../../system/README.md#how-a-program-ends). `lyr build` with `optimize := true` and backend `native` (macOS) or `aarch64_macos` runs `lift` → `optimize` → `aarch64_macos` via [optimize.lyr](../../../lyren/build/optimize.lyr), falling back to `darwin_arm64` on refusal (matching [Linux builds](../x64/README.md#programs-of-lyr-build)).

### Linux programs

`//coda/targets:aarch64_linux` emits a static executable (no linker/libc), or an ELF64 relocatable object when importing a [C function](../../system/README.md#functions-of-c):

```sh
lyr build //coda/targets:aarch64_linux --profile dev
.work/dev/coda+graph/coda_asm < coda/examples/reverse.coda | "$P/aarch64_linux" > "$P/reverse"
chmod +x "$P/reverse"
```

[linux.lyr](linux.lyr) handles Linux setup, [linked.lyr](linked.lyr) provides AAPCS64 bridges and C-runtime entry, and [layout.lyr](layout.lyr) fixes section addresses; function bodies match macOS.

### Memory and streams

Memory is one zeroed region: stack, 64 KiB of buffers, then module pages (base in `x28`). On macOS [start.lyr](../../system/macos/start.lyr) maps it with `mmap`/`mprotect` leaving a 16 KiB guard page below the stack and unmapped space [behind memory](outside.md); on Linux it is part of the binary plus 64 KiB for the `x29` frame. Both can size the stack [from charges](../../system/README.md#linux).

- **Bounds & flags:** If the module counts units, [access.lyr](access.lyr) bounds-checks addresses unless [proven in-bounds](../../machine/README.md#accesses-that-are-inside) (adding 3 in 64 bits for words; inline up to 255 pages, else size in `x17`; literals checked at lowering). `check`/switches branch directly on zero (including `0 <u x`, `x <u 1`); conditional selects use flags. [Float comparisons](#floats-and-vectors) reject NaN in either operand order.
- **Streams & threads:** [streams.lyr](streams.lyr) provides [16 KiB buffered `read`/`write`](streams.md) plus `send`/`stop` routines clobbering only `x15`–`x17`. Output flushes before blocking reads, `send`, and exit; EOF is sticky; `send` leaves `SIGPIPE` unchanged. On macOS, [threads](../../system/README.md#threads) keep state in the 16 KiB between buffers and memory (private `x26`/`x29`, shared `x28`).

- **Elements:** [indexed.lyr](indexed.lyr) marks a load with its own sum `base + index × size` in front if [uppers.lyr](../../machine/uppers.lyr) tells that this cannot wrap, as the tests of [`apart`](../../graph/apart.md) do. [elements.lyr](elements.lyr) writes `add x16, x28, w7, uxtw` and `ldr w4, [x16, w5, uxtw #2]` then, so the load does not wait for a shifted sum.

[Word stores](../../../tests/compiler/coda/graph/modules/word_stores.coda)
can use a shared base in x15 just like word loads. Keep the first store
and each following store in order. Require a multiple of four through
252 for every displacement, even if the first address is unaligned.
Use the same proof requirement on every access and keep additions with
other readers. A store that faults must leave earlier stores visible.

A sum can be available before the first store, including at loop entry.
[scales.lyr](scales.lyr) looks up its single-use SSA definition. The
first address may be `x + m`, even if it wrapped. When a later address
is `x + n`, their difference is `n - m` modulo 2³². After the first
successful access the short positive difference cannot wrap because the
memory is at least one page short of 4 GiB. Only the address calculation
can come from another block. The stores still form one local run.
An i32 zero between an address addition and its store also leaves
the base register intact. This occurs in zero initializers.

In a module without threads, [runs.lyr](runs.lyr) can mark the final
word of a 16-byte group as in bounds. Keep the proof from
[within.lyr](../../machine/within.lyr) on checked runs. For system faults,
start with the exclusive bound `memory_bytes - offset - 3` on the base.
For an addition by a literal, subtract it only if the bound stays positive.
For a product by a positive literal, divide the largest allowed value by
that literal. A constant mask can bound the remaining index. Stop after
four definitions or at an unknown operation.

There is a second proof for system faults. The [wire reader](../../graph/wire_code.lyr)
records whether every `enter` and `leave` in the module preserves the
low four bits of `room`. Only those two operations change it. Even a
wrapping addition preserves the residue. Follow up to four definitions
through literal displacements to `room`, including the offset of the
first word in the group. If that address is a multiple of 16, the
group lies entirely in memory or faults on the first word because
the memory length is a multiple of 65,536. No upper bound on `room`
is needed. Use this fact only on the module as read.

The marker uses the low bit of a multiple-of-four displacement. Scalar
stores divide by four as usual. [The emitter](access.lyr) requires four
adjacent instructions storing the same word register at consecutive
offsets from `x15`. For zero and a displacement divisible by eight, use
`stp xzr, xzr`. Otherwise use `dup.4s` and a store from `q29`.
For a vector starting at a multiple of 16 from the base,
use `str q29`. Otherwise use `stur q29` with the exact byte offset.
The largest possible start is 240, within the signed nine-bit field.
This keeps the four words together after a shorter record header.
See the [machine cases](../../../tests/compiler/coda/graph/modules/broadcast_stores.coda)
and [timings](../../../.x/bench/passes.md#repeated-word-stores).

### Wide accesses and ranges

A [run of byte, word or wide accesses](runs.lyr) can start at `x + m`. Keep
that i32 sum and the first access. Once it succeeds, an access at
`x + n` can use the same native base with displacement `n − m` modulo
2³². Both sums must use the same x and literal offsets. Allow byte
displacements through 253, multiples of four through 252 for words, and
multiples of eight through 248 for wide accesses. The first address
need not have the alignment of the displacement. With at least one page less than 4 GiB
of memory, the displacement cannot wrap after a successful first
access. Where the code checks bounds, each access still needs its proof.

A distant store can [rebuild a field address](fields.md). When that frees
the second address, a pair of word reads can form a run on its own.

Two successive loads of the same kind (W, X or D) can share one LDP.
[access.lyr](access.lyr) checks the previous instruction after allocation.
Both must use x15, the second field must immediately follow the first
in memory, and the first displacement must fit the signed pair offset.
Every run sets x15 in the same block before using a positive displacement.
An intervening store, spill or check breaks the match. The first load
cannot overwrite x15 and the destinations must differ, even for wzr or xzr.
Both loads touch the same eight or sixteen bytes. A fault on either field
still stops the program before the next effect. Keep the loads separate
in threaded modules. See the [machine tests](../../../tests/compiler/coda/machine/README.md).

On an Apple M4 Max, sum the eight i32 fields of 32 consecutive records
in a ring for 2²³ iterations. Four pairs replace eight loads. Across
eight placements and 18 paired rounds each, the median instruction
count fell 17.14% for aligned records and 17.16% for records one byte
off alignment. Cycles fell 3.03% and 1.74%. Two runs of the same
original executable differed by −0.78% and −0.12% in cycles.

Of the [Full programs](../../../.x/bench/passes.md), Havlak gained 39
pairs, CD two and JSON one after removing unread fields. Their objects
shrank by 156, eight and zero bytes. Havlak retired 0.80% fewer
instructions. CD and JSON changed by at most 0.01%. Background load
was high. Elapsed times were too variable to establish a speedup.

[access.lyr](access.lyr) supports unaligned 2- and 8-byte accesses (adding 1 and 7 before bounds checks). [ranges.lyr](ranges.lyr) uses `x15`–`x17` (saving `x0`/`x1` on stack) and checks 64-bit end bounds (even for count 0; `copy` checks max start + count) before writing.

- With [system faults](outside.md), [few.lyr](few.lyr) inlines known
  counts from 1 through 64. [actions.lyr](../../machine/actions.lyr)
  passes the registers holding the two offsets, using distinct scratch
  registers for literals or spills. Add the memory base directly to each
  zero-extended offset, placing the addresses in `x15` and `x16`. Only
  these scratch registers can advance. The original offsets may still
  be live and both arguments may name one value.
  At 17 to 32 bytes, `ldur q30` and `stur q30`
  reach the last vector at byte offset `n - 16` without adjusting either
  base. At 33 to 64 bytes, load the last vector into `q29` and the
  first 32 bytes into `q30` and `q31` with a pair load. At 49 bytes and
  above, the last vector starts past offset 32. Load the intervening
  bytes with `ldp x16, x17, [x16]` from the advanced source. This final
  load can replace its own base because it has no writeback. Store
  the last vector first, then the first pair and, if present, the
  middle pair at the advanced destination. All loads precede every
  store, including for a one-byte shift in either direction.
- In the general routine, `copy` above 32 bytes saves the final block in
  `q31`, `x0` and `x1`. It copies two 32-byte blocks per iteration
  (plus one if needed) via `q29` and `q30`, working backward when the
  destination overlaps a lower source. Advance both addresses by 64
  after the first forward block, then use offset −32. Backward, use
  offset −32 first, then retreat by 64 before the second access.
  Both directions update each pointer only once per iteration.
  Lengths 2–32 load both ends
  (2/4/8/16 bytes) before storing. One byte uses one load and store.
  Align the destination for [long copies](copies.md). Forward, from
  512 bytes, align the start. Backward, from 2 KiB, align the end.
  If misaligned, load the first or last 33–47 bytes in two overlapping
  pieces before either store. The loop then writes at 16-byte boundaries.
- `fill` repeats the low byte in `v29` with `dup` and advances by 32 bytes per
  `stp`. From 256 bytes it aligns to 128 bytes and writes four pairs per
  iteration. A prefix or a tail may overlap another store inside the range.
  Lengths below 16 use scalar stores.
- [Suite 64](../../../tests/compiler/coda/machine/programs.txt) tests ranges and post-trap bytes. To sweep counts `0..260`,
  `511..513`, `543..545`, `2047..2049`, `2079..2081`, `4096`, `65536`
  across all alignments mod 32 with [pairs.coda](../../../tests/compiler/coda/machine/pairs.coda):

```sh
sed -E '/^  export @(move|stamp|copy|fill)$/d' tests/compiler/coda/machine/pairs.coda |
  .work/dev/coda+graph/coda_asm | "$P/aarch64_macos" > "$P/pairs.o"
sdk=$(xcrun --sdk macosx --show-sdk-path)
cc -isysroot "$sdk" "$P/pairs.o" -o "$P/pairs" && "$P/pairs"
```

### Units and room

`x26` holds `room` (`enter`/`leave` update it). Remaining units equal `x27` minus deferred debt tracked by [debts.lyr](debts.lyr). Debt accumulates on `spend` and pays at 65,535, before calls, returns, explicit traps, streams, ranges, atomics, and back-edges; debt only crosses forward edges whose targets have a single incoming edge. Trapping ops with debt jump to a stub loading debt into `w16` and branching to a shared exit where exhaustion beats traps (up to 64 distinct debts cached per function). Modules with imports of [reach](../../graph/imports.md#what-a-module-promises) `memory` or `all` pay eagerly; modules without `spend` emit neither plan nor exit. x27 holds a [page](pages.lyr) of its memory in a module without `spend`.

### Measuring deferred charges

27 December 2026, Apple M3 Pro, `d26a531bf` vs deferred charges on C0 images lifted + `all` ([boot](../../../.x/coda_tools.lyr), omitting `inputs` for the optimizer). 9 alternating pairs after warm-up (`/usr/bin/time -l`, load 67.6–81.7); medians in millions, `__text` bytes:

| Work | Instructions | Cycles | Bytes |
| --- | ---: | ---: | ---: |
| C0 on itself | 45.29 → 40.44 | 17.35 → 17.27 | 115460 → 112216 |
| Formatter on `encoder.lyr` | 30.00 → 26.40 | 12.23 → 11.93 | 84152 → 78824 |
| Verifier on lifted C0 | 45.92 → 41.81 | 15.66 → 15.48 | 249860 → 235920 |
| All passes on lifted C0 | 879.85 → 743.64 | 213.62 → 212.85 | 682560 → 648380 |
| Interpreter on `sum 90000` | 164.04 → 140.12 | 30.95 → 32.68 | 307680 → 288900 |

Outputs matched byte-for-byte. Cycle ranges overlapped; a 41-pair follow-up at load ~25 confirmed −14.67% instructions and −0.97% cycles on the interpreter (cycles flat within noise; instructions −9% to −16%, code size −2.8% to −6.3%). Self-hosted lowerers lowering C0 took 167.11 → 145.71 M instructions and 48.20 → 44.56 M cycles. C0 compiled itself in 1,064,133,660 units; testing that exact budget, budget − 1 (which still emitted the full image then reported exhaustion), and 40 evenly spaced points in the final tenth gave identical outputs, diagnostics, and statuses.

### Measuring zeros and scales

27 December 2026, Apple M3 Pro, `2eef3d6b7` → +[zeros.lyr](zeros.lyr) → +[scales.lyr](scales.lyr) on [library probes](../../../.x/bench/std/README.md) (`lyr build` input), 9 runs × both orders after warm-up (`/usr/bin/time -l`, load 8–20); medians in millions, `__text` bytes:

| Work | Instructions | Cycles | Bytes |
| --- | ---: | ---: | ---: |
| `powers` (large-number powers) | 3200.22 → 3005.53 → 2937.90 | 389.57 → 368.73 → 363.38 | 98400 → 97632 → 97424 |
| `samples` (test rows) | 16207.07 → 15979.01 → 15879.75 | 2298.67 → 2303.59 → 2295.01 | 72856 → 72608 → 72548 |
| `tally` (map counts) | 2518.69 → 2501.44 → 2471.46 | 713.06 → 709.30 → 706.62 | 32200 → 32112 → 32072 |
| `stable` (stable sort) | 3941.21 → 3904.13 → 3875.03 | 654.90 → 656.30 → 644.60 | 24540 → 24492 → 24448 |
| `digits` (pi digits) | 4621.90 → 4610.01 → 4492.65 | 656.13 → 654.51 → 655.30 | 59188 → 58780 → 58676 |
| All passes on lifted C0 | 733.04 → 732.98 → 730.51 | 180.83 → 181.05 → 180.86 | 629144 → 629144 → 627172 |
| Lowerer on C0 | 141.53 → 142.87 → 143.26 | 37.33 → 37.89 → 37.98 | 420340 → 421656 → 426652 |
| Lowerer on optimizer | 761.77 → 769.40 → 778.72 | 189.88 → 192.46 → 195.06 | 420340 → 421656 → 426652 |

Outputs matched except the self-hosted last two rows. Only `powers` and `stable` improved robustly across 8–64 byte alignment shifts (which alone shifted [json_lines.lyr](../../../.x/bench/workloads/json_lines.lyr) cycles up to 12%). Lifted C0, verifier, and optimizer had no `extend_u` and only 4 changed sums in C0.

### Measuring carried floats

28 December 2026, Apple M5 Max, `f8b3e16a4` vs [carried.lyr](../../machine/carried.lyr) (9 alternating runs, `/usr/bin/time -l`, load > 90); medians in millions, object bytes:

| Program | Instructions | Cycles | Bytes |
| --- | ---: | ---: | ---: |
| `nbody` | 341.3 → 320.8 | 55.2 → 52.4 | 31085 → 30893 |
| `nbody` on a record | 333.0 → 312.6 | 54.4 → 51.4 | 30093 → 29901 |
| `spectral norm` | 834.2 → 824.0 | 169.2 → 168.2 | 34421 → 34405 |
| `mandelbrot` | 572.6 → 572.6 | 205.3 → 205.0 | 25793 → 25793 |

Instruction counts stayed within 0.4% (cycle ranges overlapped); `fannkuch-redux`, binary trees, heapsort, sieve, and two text programs changed < 1%; all outputs matched.

On 28 December 2026 (Apple M5 Max, 3,000,000-iteration loops carrying 1/2/8 float-bit words across a call), comparing `f3c912f23` vs carrying every word vs keeping integer-produced words in integer callee-saves across calls (M retired instructions):

| Words over call | Before | All carried | This one |
| --- | ---: | ---: | ---: |
| 1 / 2 / 8, only moved | 44.8 / 56.7 / 135.0 | 47.9 / 62.9 / 152.8 | 41.7 / 50.8 / 110.9 |
| 1 / 2 / 8, computed with | 62.8 / 93.2 / 279.0 | 59.8 / 86.9 / 248.9 | 57.1 / 80.8 / 231.4 |

Loop-header inputs that are computed with remain carried (instructions moved ≤ 3%; cycles for 1–2 words fell from 54–55 M to 23–24 M), as do pre-call computed words passed to such inputs (as an integer word, an 8th spilled via `x16` and took 63 M cycles vs 55.7 M before).

## Measurement

Medians from an Apple M5 Pro on 25 December 2026 (load 65–88). Compared programs produced identical bytes and exit status; "Today" refers to pre-Coda macOS boot tools.

### Whole programs

C0 images lifted by [lift](../../lift/README.md), optimized with `ranges share inputs line inline ranges share inputs line uncalled dead` ([passes](../../graph/README.md#optimize-a-module)), and lowered by `//coda/targets:aarch64_macos` (keeping all units, room, and undecided checks) vs [darwin_arm64](../../../lyren/compiler/backends/native/darwin_arm64.md). Medians of 15 runs (M instructions, M cycles):

| Program and workload | Today | From Coda | Cycle speedup |
| --- | ---: | ---: | ---: |
| C0 compiles itself | 520.8, 119.0 | 105.8, 24.6 | 4.8× |
| Formatter (33,536-byte source) | 365.8, 85.7 | 59.4, 16.2 | 5.3× |
| Verifier (lifted C0) | 797.4, 203.5 | 108.6, 23.9 | 8.5× |
| Optimizer (all passes on C0) | 7,408.9, 1,778.9 | 904.4, 167.6 | 10.6× |
| Interpreter (`sum 90000`) | 3,372.4, 787.8 | 349.6, 60.1 | 13.1× |

Empty program baseline: 13.2 M instructions, 6.8 M cycles. Both versions used buffered I/O (unbuffered syscalls raised Today's C0 to 451 M cycles and formatter to 178 M). Object size shrank 5× (98,074 vs 479,648 bytes for C0), while compile time rose (`lift` 0.11 s + passes 0.66 s + `aarch64_macos` 0.19 s vs 0.03 s). Equivalence held across all 3,792 repo sources (formatter), 1,019 mostly malformed inputs (other 4 tools), 4,909 budget runs from `100,000` to `1,000,000,000` units (3,371 exhausted), and exact C0 self-compile budget `2,308,544,503` (including `−1` and 40 points in the final tenth).

### What the charges cost

21-run medians (M cycles) removing `spend` and/or `enter`/`leave`, compared against Apple clang 17 `-O2` on equivalent C with identical bounds checks (and fixed registers for charges):

| Program | No charges | Units | Room | Both | clang, both | clang, none |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| C0 | 20.7 | 23.1 | 21.8 | 24.0 | 24.8 | 17.0 |
| Formatter | 13.8 | 15.1 | 13.9 | 15.5 | 15.7 | 11.0 |
| Verifier | 17.8 | 22.1 | 19.9 | 24.1 | 24.8 | 13.2 |
| Optimizer | 112.3 | 149.7 | 129.0 | 165.5 | 185.8 | 69.2 |
| Interpreter | 40.7 | 53.1 | 46.9 | 59.8 | 74.6 | 39.3 |

Units cost up to 33%, room up to 15%, both up to 47% (predating [joined charges](../../.x/spec/semantics.md#charges); per-call stack checks cost ≤ 2%). [Address facts](../../optimizations/facts.md) target the remaining gap with uncharged clang.

### One function

On the 128,603-byte Lyren checker, C0 calls `save` 418,813 times (1/3 of instructions). Replacing `save` in macOS C0 with hand-written [save.coda](../../examples/save.coda) (34 instructions, unchanged by [passes](../../graph/README.md#optimize-a-module), charging B0's 1,540 records per call) across 40 buffered runs:

| C0 variant | Instructions | Cycles | User time |
| --- | ---: | ---: | ---: |
| Baseline / repeat | 704.1 M / 704.2 M | 161.5 M / 161.5 M | 64.3 ms / 64.7 ms |
| `save` from Coda | 506.6 M (−28%) | 114.8 M (−29%) | 45.9 ms (−29%) |
| `save` from Apple clang 17 `-O2` | 502.0 M | 114.5 M | 45.6 ms |

All produced identical bytes and remaining fuel (verified across 40 additional sources for baseline vs Coda).

### Threads

[crew.coda](../../examples/crew.coda) writes and sums 16,000,000 numbers across `N` threads (`main` included). On 28 December 2026 (Apple M3 Pro, 11 cores, 105 alternating runs after all passes, load 330–340):

| Threads | Median | IQR | Fastest | M instructions | M cycles |
| --- | ---: | ---: | ---: | ---: | ---: |
| 1 | 232 ms | 185–287 ms | 51 ms | 399.3 | 107.1 |
| 2 | 92 ms | 68–116 ms | 20 ms | 398.5 | 105.8 |
| 4 | 49 ms | 34–73 ms | 14 ms | 397.1 | 107.1 |

Instructions stayed within 1%; 4 threads beat 1 in 104/105 rounds (4.5× median, 3.1–6.7× IQR, super-linear due to scheduler share on a crowded host; earlier 227-round fastest was 29 vs 12 ms, 2.4×). Build and run (prints `34359729837768192` for 1–8):

```sh
.work/dev/coda+graph/coda_asm < coda/examples/crew.coda | "$P/aarch64_macos" > "$P/crew.o"
cc "$P/crew.o" -o "$P/crew" && printf 4 | /usr/bin/time -l "$P/crew"
```

An empty `spawn` + `join` takes 93,600 instructions (matching C `pthread_create`/`pthread_join` at 95,000 within noise). Uncontended threaded byte writes take 12–14 instructions; under 3-writer contention, 340–590 instructions (lock + register saves).

## Files

Entry programs live in [targets](../../targets/README.md#programs).

| File(s) | Contents |
| --- | --- |
| [bank.lyr](bank.lyr), [frame.lyr](frame.lyr), [steps.lyr](steps.lyr) | Register bank, stack frames, and value moves (reuse a register or move its value across words that preserve both the register and its slot) |
| [encoder.lyr](encoder.lyr), [branches.lyr](branches.lyr), [lower.lyr](lower.lyr) | Instruction/branch encoding and [shared lowerer](../../machine/README.md#registers-only) hooks |
| [forms.lyr](forms.lyr), [patterns.lyr](patterns.lyr), [operations.lyr](operations.lyr), [quotients.lyr](quotients.lyr) | Immediates, flag switches, bitmask runs, integer ops, magic division |
| [bit_counts.lyr](../../machine/bit_counts.lyr) | [Leading zeros](../../../tests/compiler/coda/graph/modules/leading.coda) of a 64-bit word with `clz`, including 64 for zero, and [trailing zeros](../../../tests/compiler/coda/graph/modules/trailing.coda) of either width with `rbit` and `clz` |
| [zeros.lyr](zeros.lyr), [scales.lyr](scales.lyr), [population.lyr](population.lyr) | [Bit counts](../../../tests/compiler/coda/graph/modules/populations.coda) with `cnt.8b` and `addv.8b`, `extend_u` elision, shifted ops, signed comparisons, [carries](../../../tests/compiler/coda/graph/modules/carry_words.coda), [rotations](../../machine/rotations.lyr) |
| [alike.lyr](alike.lyr), [behind.lyr](behind.lyr), [early.lyr](early.lyr) | Literal reuse, post-function 64-bit pools, loop literal hoisting |
| [modes.lyr](modes.lyr), [wides.lyr](wides.lyr), [packed.lyr](packed.lyr), [floats.lyr](floats.lyr), [ends.lyr](ends.lyr), [vectors.lyr](vectors.lyr), [shuffles.lyr](shuffles.lyr), [hashing.lyr](hashing.lyr), [processor.lyr](processor.lyr) | `fpcr` detection, float/vector moves, SIMD and shuffle lowering; a float is not reloaded from the slot just stored |
| [atomics.lyr](atomics.lyr), [references.lyr](references.lyr) | [Atomic forms](#atomic-forms), function addresses, indirect calls/tail calls |
| [access.lyr](access.lyr), [outside.lyr](outside.lyr), [faults.lyr](faults.lyr), [covers.lyr](covers.lyr), [ranges.lyr](ranges.lyr), [few.lyr](few.lyr) | Loads/stores, [out-of-bounds](outside.md) faults, checks that a later access covers, `copy`/`fill` routines, inline copies of a few bytes |
| [charges.lyr](charges.lyr), [debts.lyr](debts.lyr) | Units/room, deferred debt payments, and trap exit |
| [streams.lyr](streams.lyr), [start_data.lyr](start_data.lyr) | I/O stream buffers and [start data](../../system/README.md#start-data) copy loop |
| [macos.lyr](macos.lyr), [entry.lyr](entry.lyr), [c_entry.lyr](c_entry.lyr), [exports.lyr](exports.lyr) | macOS Mach-O info, exported C entries/exits, [those with a signature](#functions-with-a-signature), C library codegen |
| [bridges.lyr](bridges.lyr), [services.lyr](services.lyr), [adapters.lyr](adapters.lyr), [handed.lyr](handed.lyr), [linked.lyr](linked.lyr) | Linux/macOS [import](../../system/README.md#imports) & [C](../../system/README.md#functions-of-c) bridges, [process services](../../graph/imports.md#services-of-the-process), AAPCS64 entry, range checks |
