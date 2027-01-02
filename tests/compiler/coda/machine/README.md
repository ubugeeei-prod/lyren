# Machine code of Coda

[Suite 55](replay.lyr) tests the [AArch64 lowering path](../../../../coda/arch/aarch64/README.md); [suite 64](programs.lyr) runs full [programs](#programs).

## Spots

The suite tests the register allocator on [graph modules](../graph/modules/), `sum` ([sum.coda](../../../../coda/examples/sum.coda)), [kept.coda](../graph/modules/kept.coda) (two back edges with different inputs), and [full.coda](../graph/modules/full.coda) (27 inputs reversed).

For each module, [revisited.lyr](revisited.lyr) saves fresh check tables, inverts every cell bit before [WebAssembly](../../../../coda/graph/wasm.lyr) and [native lowering](../../../../coda/machine/revisit.lyr) walks, and verifies matching ends, restored value homes/types, block rows, reachable order (4 of 5 in [joins.coda](../graph/modules/joins.coda)), and price. [live_in.lyr](live_in.lyr) chains 224 calls with early exit on zero (`1` returns `1 + 224 + (1 + ... + 112) = 6553`; `-100` leaves on call 100 returning `-100`; [runs.txt](runs.txt)). Without sharing, 112 values across `≥ 112` edges (12,544 entries) overflow the list table (checked in [wrong.txt](wrong.txt)).

[spots.txt](spots.txt) (`NAME | MODULE | ANSWER`, `"; "` between lines) pins value locations; only `slots`, `lightest_stays`, `loops_weigh`, `exit_not_weighed`, `carried_weighs`, `fresh_weights`, `pressure_arms` and `rare_names` use stack slots.

- [across_words.coda](../graph/modules/across_words.coda): `after` uses arg 1 in `wrap` and arg 2 on the right of `mul_high_u`, surviving `split` in `x19`/`x20` while results stay in `x0`/`x1` (wrong allocator `lost_second` in [refused.txt](refused.txt)).
- [loop_joins.coda](../graph/modules/loop_joins.coda): the inputs of the joining block, and the values that the arm brings there, have the registers of the loop's first block. A literal on the other edge says nothing. `chosen` joins without a loop.
- [rare_names.coda](../graph/modules/rare_names.coda): `around` calls on a way that a turn can go around, so the names of that way get the slots and the six words of the other one stay in registers. `each_turn` calls each time and keeps its choice.
- [long_block.coda](../graph/modules/long_block.coda): nine rounds in one block, as of a hash, whose message words wait for up to all of it. [spots.x64.txt](spots.x64.txt), which has the same parts for the registers of x86-64, keeps the short-lived values of a round there in registers.
- [weights_reset.coda](../graph/modules/weights_reset.coda): 8 words live across a call with 7 registers; returning a word twice raises weight from 2 to 3 (`left` keeps 0/spills 1; `right` keeps 1/spills 0; `idle` needs no weights).
- [carried_weight.coda](../graph/modules/carried_weight.coda): loop counter (value 2) and its successor (value 50) keep `x19` while words 20 and 22 spill, outranking 8 words live across `grow` read 3× each in a rare block.

[profiles.txt](profiles.txt) pairs an evaluator request and answer with
the expected [block counts](../../../../coda/machine/README.md#block-profiles)
and the allocator answer on that profile. For
[pressure_arms.coda](../graph/modules/pressure_arms.coda) the second arm
uses the last 14 of 28 loaded words. Training on `Z` moves seven spilled
values to the first arm. Both allocations still go through the witness.
A dash skips evaluation and tests refusal of a supplied profile.
Both evaluator (`P1`) and native (`N1`) rows cover stale stamps and
the count limit for their format. [CLI tests](../../../../lyren/build/tests/origins.lyr)
run a native training binary, check its guided build and cache reuse,
and try the counts on another module.

## Wrong allocators

[refused.txt](refused.txt) (`NAME | OLD => NEW | MODULE | ANSWER`, first `OLD` replaced in joined source) verifies the [witness refusal](../../../../coda/machine/README.md#witness) on single-bug allocators (`semantics_spill` comes from [semantics.jsonl](../../../../coda/.x/tests/semantics.jsonl)):

- [hash.coda](../graph/modules/hash.coda): in `rotate` (`x0`, `x1`, first const `x14`), `last_free_unmarked` triggers `W3`, `even_spots_unmarked` hides `x1` at spot 2, and `inputs_together` triggers `W2`; in `mix`, recording only the last call loses arg 1 between two `rotate` calls.
- [halves_named_less.coda](../graph/modules/halves_named_less.coda) checks
  `wide_lost_in_call`. The edit in [survivors.lyr](../../../../coda/machine/survivors.lyr)
  treats every wide register as preserved. The witness still consults the
  callee and catches the loss of the second float in `reals` after `halved`.
- [sum.coda](../../../../coda/examples/sum.coda): `no_block_inputs` breaks block 0's jump; `no_results` breaks block 3's loop-back sums.
- [calls.coda](../graph/modules/calls.coda): `no_second` loses `halves`'s second result; sum must survive `nothing`.
- [kept.coda](../graph/modules/kept.coda): block 1 (starts at 3, uses 2) loops via block 3 (`too_early` and ignoring successor needs free value 2 early; last block starts at 6, uses 5). Single-use and single-predecessor bugs fail on [entries.coda](../graph/modules/entries.coda) and [repeated.coda](../graph/modules/repeated.coda).
- [through.coda](../graph/modules/through.coda): starting the result range early in `ways` block 2 loses the pre-call product.
- [referred_less.coda](../graph/modules/referred_less.coda) tests two omissions.
  Missing the first indirect call loses the input of `unread`. Recording only
  the first loses the result that must survive the second call in `shared`.

Add a refusal row for every new allocator rule.

## Instructions

Encoding tables (`REQUEST | ASSEMBLY | CODE`, answered by [encode.lyr](encode.lyr), covering min/max immediates, all register slots, and branch wait numbers): [words.txt](words.txt) and [words.aarch64.txt](words.aarch64.txt) (AArch64 [encoder](../../../../coda/arch/aarch64/README.md#encoder)), [words.riscv64.txt](words.riscv64.txt), [words.loongarch64.txt](words.loongarch64.txt), [words.ppc64le.txt](words.ppc64le.txt), [bytes.txt](bytes.txt) (x86-64, `@` = line label), [words.s390x.txt](words.s390x.txt), and [words.thumbv7m.txt](words.thumbv7m.txt) (Cortex-M3, `.n`/`.w` sizes).

On riscv64, ppc64le, and loongarch64, `repeat_if` ([repeat.lyr](repeat.lyr)) emits two conditionals and reports the second, reaching a prior jump up to 4, 32, or 128 KiB back (1 instruction further requires a fresh jump; inputs: distance back, second target distance, first target offset, mode `0` write / `1` measure / `2` fresh fn / `3` leave). On s390x, `short_if` takes condition, origin, destination, and link gap in halfwords and verifies the prior link before reporting patched bytes. Reference bytes come from LLVM 22.1.8 (`repeat_if` & s390x branch boundaries), Apple clang 17.0.0, GNU as 2.42 (non-Apple targets + floats/indirect calls), GNU as 2.38 (AArch64/x86-64 floats, indirect calls, 2-byte/register-indexed accesses, `rep movsb`/`rep stosb`), `llvm-mc` 18.1.3 (whole AArch64 `v` registers), and Apple clang 21.0.0 (writeback pairs).

Re-verify against system assemblers (`binutils-{riscv64,loongarch64,powerpc64le,s390x}-linux-gnu`, `binutils-arm-none-eabi` on Ubuntu; `work=$(mktemp -d); here=tests/compiler/coda/machine`):

```bash
# arm64 (macOS clang)
cut -d'|' -f2 $here/words.txt $here/words.aarch64.txt | tr ';' '\n' > "$work/a.s"
clang -c -arch arm64 "$work/a.s" -o "$work/a.o"
otool -X -t "$work/a.o" | cut -d' ' -f2- | tr -s ' ' '\n' | grep . > "$work/clang"
cut -d'|' -f3 $here/words.txt $here/words.aarch64.txt | tr -s ' ' '\n' | grep . > "$work/table" && diff "$work/clang" "$work/table"

# x86_64 (macOS clang)
{ echo .intel_syntax noprefix; awk -F'|' '{ gsub(/@/, "s" NR, $2); print "s" NR ":" $2 }' $here/bytes.txt; } > "$work/b.s"
clang -c -arch x86_64 "$work/b.s" -o "$work/b.o"
otool -X -t "$work/b.o" | cut -d' ' -f2- | tr -s ' ' '\n' | grep . > "$work/clang"
cut -d'|' -f3 $here/bytes.txt | tr -s ' ' '\n' | grep . > "$work/table" && diff "$work/clang" "$work/table"

# riscv64 (for loongarch64 omit .option norelax and as flags)
p=riscv64; { echo .option norelax; cut -d'|' -f2 $here/words.$p.txt | tr ';' '\n'; } > "$work/c.s"
$p-linux-gnu-as -march=rv64im -mabi=lp64 "$work/c.s" -o "$work/c.o"
$p-linux-gnu-objdump -d "$work/c.o" | awk '/^ *[0-9a-f]+:/ {print $2}' > "$work/gnu"
cut -d'|' -f3 $here/words.$p.txt | tr -s ' ' '\n' | grep . > "$work/table" && diff "$work/gnu" "$work/table"

# ppc64le (od -tx4 --endian=little), s390x (-march=z13, od -tx1), thumbv7m (.syntax unified / .thumb, -mcpu=cortex-m3, od -tx1)
cut -d'|' -f2 $here/words.ppc64le.txt | tr ';' '\n' > "$work/e.s"
powerpc64le-linux-gnu-as -mpower8 "$work/e.s" -o "$work/e.o" && powerpc64le-linux-gnu-objcopy -O binary -j .text "$work/e.o" "$work/e.bin"
od -An -v -tx4 --endian=little "$work/e.bin" | tr -s ' ' '\n' | grep . > "$work/gnu"
cut -d'|' -f3 $here/words.ppc64le.txt | tr -s ' ' '\n' | grep . > "$work/table" && diff "$work/gnu" "$work/table"

cut -d'|' -f2 $here/words.s390x.txt | tr ';' '\n' > "$work/d.s"
s390x-linux-gnu-as -march=z13 "$work/d.s" -o "$work/d.o" && s390x-linux-gnu-objcopy -O binary -j .text "$work/d.o" "$work/d.bin"
od -An -v -tx1 "$work/d.bin" | tr -s ' ' '\n' | grep . > "$work/gnu"
cut -d'|' -f3 $here/words.s390x.txt | tr -s ' ' '\n' | grep . > "$work/table" && diff "$work/gnu" "$work/table"

{ printf '%s\n' '.syntax unified' .thumb; cut -d'|' -f2 $here/words.thumbv7m.txt | tr ';' '\n'; } > "$work/f.s"
arm-none-eabi-as -mcpu=cortex-m3 "$work/f.s" -o "$work/f.o" && arm-none-eabi-objcopy -O binary -j .text "$work/f.o" "$work/f.bin"
od -An -v -tx1 "$work/f.bin" | tr -s ' ' '\n' | grep . > "$work/gnu"
cut -d'|' -f3 $here/words.thumbv7m.txt | tr -s ' ' '\n' | grep . > "$work/table" && diff "$work/gnu" "$work/table"
```

## A model of the processor

### Paired inputs

[Paired inputs](../graph/modules/paired_inputs.coda) covers a forward
assignment, a reverse assignment, a register cycle and a signed
comparison. In `cycle`, return the two selected inputs as `100 * a + b`
to distinguish a swap from either duplicated value. In `reverse`, both
64-bit results may need the first argument. [Runs](runs.txt) checks
both orders and the endpoint cases of `rank`. Six edits in
[wrong.txt](wrong.txt) reverse an operand pair, copy the wrong result
or force an unsafe order. Each edit must produce its specified wrong
answer on the machine model.

### Modeled instructions

For [population counts](../graph/modules/populations.coda), the model counts
bits in each of eight bytes for `cnt.8b` and sums the bytes for `addv.8b`.
The narrow-input mutation drops the high half of the word. Replacing the
count with a second sum exposes the split shift used by the lifter. Trailing
zeros reverse with `rbit` at the instruction width and count with `clz`; the
narrow mutation reverses only the low half, so a high bit reports 64 instead
of 63.

Because the suite runs on Linux x86-64, [processor.lyr](processor.lyr) models AArch64 independently of the encoder using [state.lyr](state.lyr), [memory.lyr](memory.lyr), and interpreter arithmetic (verified vs. Python in [suite 3](../graph/runs.md)). It stops on unknown words or out-of-bounds memory accesses, initializes registers/stack to odd values, and enforces callee-saved registers and zeroed upper `i32` halves.

[scalars.lyr](scalars.lyr) models scalar floats (caller rounds toward zero, flushes subnormals, one NaN; stops if code computes floats before setting `fpcr`, returns/calls out without restoring it, or converts out-of-range floats; preserves NaN bits unless canonical mode is set) and 16-byte `v` registers for [wide copies](../../../../coda/arch/aarch64/README.md#wide-accesses-and-ranges): 33–64 bytes load both blocks before storing; direction mutations use 65 bytes; each loop iteration moves 2 blocks (96 exact, 97 needs an extra block, extra block at 65 risks OOB; 129 and 193 take 2 and 3 iterations including 1-byte gaps). The model also checks all 16 copies of the low byte made by `dup` for memory fills. [Vector lanes](../../../../coda/graph/vectors.md) run in [Linux suite](../linux/README.md) on AArch64. Single-threaded: fences are no-ops, [threads](../../../../coda/system/README.md#threads) run on [macOS](../../darwin/README.md#programs-with-threads), every other `stlxr` fails to test retries, and the max-memory line of [atomics.txt](../graph/atomics.txt) runs only on Linux.

For variable-length copies, [pairs.coda](pairs.coda) initializes each
source byte from its offset. Check both ends of the destination and the
two bytes just outside it. For two 32-byte transfers, the signed offset
access must leave the base untouched. Only the post-index or pre-index
access updates it. [programs.txt](programs.txt) includes shifts by 32
and 33 at the end of memory, and [wrong_programs.txt](wrong_programs.txt)
changes one displacement, step or register order at a time. See the
[native sweep](../../../../coda/arch/aarch64/README.md#wide-accesses-and-ranges).

At the 512-byte forward threshold, `copy_forward_` cases cover a
one-byte shift, 0, 1 and 15 bytes to the next aligned destination,
and both ranges ending at or just past the memory limit. An overrun
must trap before any store. The four edits vary the alignment mask, either
pointer advance or the remaining count. The native sweep also tests
lengths around the next 32-byte boundary in both directions.

[fixed_copies.coda](../graph/modules/fixed_copies.coda) checks overlapping
33-, 40- and 64-byte copies and both ends at 48 and 64 bytes. The model adds
the byte displacement of `ldur q` or `stur q` to the full address before
looking for a fault. A failing target with 32 bytes left must preserve
the last byte, even though the first pair would fit. At 49 bytes the
test reads offset 32, which only the middle pair covers. At 65 bytes
it reads offset 48, the gap if the inline limit is raised by one.
The `offsets` entry alternates the direction of three overlapping
copies of 64, 16 and 8 bytes. It reads the original offsets after
the pair instructions and checks both single-piece copies. In `same`,
one argument supplies both offsets. A 49-byte copy must still trap
when only 48 bytes remain, even if it would leave the bytes untouched.
See [the copy bounds](../../../../coda/arch/aarch64/outside.md).

[word_splats.coda](../graph/modules/word_splats.coda) stores the result of each
`movi` byte placement in 8-, 16- and 32-bit lanes. Its `masks` entry checks
all four words, including the bytes that must be zero. The `byte_masks`
entry checks both halves of a repeated doubleword, including a mask
that has no set bits in its lower word. The `inverted` entry checks
both byte positions of `mvni .8h` and all four of `mvni .4s` after
storing the full vector. Each remaining byte must be 255.
The `ones_below` entry checks both MSL shifts with and without inversion.

[product_lanes.coda](../graph/modules/product_lanes.coda) checks both lanes of
a wrapping 64-bit product and two squares. It keeps inputs live across calls
to exercise slot reloads and checks each half against a fixed value. The model
executes the individual vector instructions, including in-place narrowing.
A power of two in both lanes can occur on either side. Check shifts by 0,
3, 32 and 63. Test the neighboring factors with a shifted add or
subtract, including 2³² ± 1 and 2⁶³ ± 1. Change each half of the
second lane independently to reject a uniform shift. A smaller splat
and an i64 splat of 11 exercise the general product.
For two shifts, test 10, 2³² − 2,
2⁴⁰ + 2³², 2⁶³ + 2 and 2⁶³ − 2³¹. Include 22 to check a remaining
odd factor of 11. The negative factors −1, −2, −2³² and −2⁶¹ exercise
both direct and in-place negation without a shift by 64. For factors
with zero low words, use different high words on either side of the
multiply. Set one low word at a time to require the general product.
Check the converse with two zero high words, including one zero lane,
and restore each high word in turn to require both cross products.

[simulate.lyr](simulate.lyr) lowers modules to [C entries](../../../../coda/arch/aarch64/README.md#object-file) and runs [requests](../../../../coda/graph/README.md#run-a-module) without fuel (C entries lack a `check` budget; e.g., `checks_swap` in [longer.coda](../graph/modules/longer.coda) branches to `trap`):

- All pure [suite 51](../graph/runs.md) runs ending in a result or trap (including 532 numeric rows).
- [runs.txt](runs.txt): 256 KiB stack limit, `> 16` inputs, and [far.lyr](far.lyr) (`> 65,536` instructions calling one function from both ends).
- 40 modules per kind from [grow.lyr](../graph/README.md#generated-modules) (including floats and crowded functions with `> 100` live stack slots).

### Adjacent floating comparisons

[float_order.coda](../graph/modules/float_order.coda) tests a three-way
comparison made of two branches. [floats.lyr](../../../../coda/arch/aarch64/floats.lyr)
records the Coda location of a comparison and the address immediately
after its expected conditional branch. Only the sole incoming edge of an
unmetered block can carry those flags. The parent must end with the
recorded test. Exclude headers whose test could be repeated on a jump.
Require a single B.cond and no instructions before the next comparison.

For a second test of the same two SSA values, use EQ, MI or LS for
equality, less than or at most. If the values trade places use EQ, GT
or GE. The unordered flags satisfy none of these conditions. Exclude
constants because the zero comparison may exchange the operands.
[Cases](../graph/floats.txt) cover both precisions, both signs of zero,
NaNs on either side, a different third value and a second entrance.
In `again` the back edge brings flags for equality into a test for
strict order. Its three-way switch prevents copying the test to the
latch. [Mutations](wrong.txt) bypass that test, accept a NaN, reverse
the wrong comparison or ignore one operand.

The [model](runs.txt) also runs `checks`, the entry used by the
[x86-64 mutations](../linux/x64_linux.wrong.txt). Each comparison branches
to the next test on its expected result and traps otherwise. Keep that
entry free of actions such as `chk`. The AArch64 C lowerer checks the
whole module even when the request names only `order`.

## Object files

[objects.txt](objects.txt) (`NAME | MODULE | EXPORT RESULTS HALF... | ANSWER`, or `unsupported ...`) lowers modules to [object files](../../../../coda/arch/aarch64/README.md#object-file) and calls exports via [file.lyr](file.lyr) (refuses unknown commands/wrong sizes) and [start.lyr](start.lyr) (refuses system-call imports). `ref_called` calls through a [reference](../../../../coda/graph/references.md) without relocation.

For an [export for C](../../../../coda/arch/aarch64/README.md#functions-with-a-signature) the request is `SYMBOL LETTER COUNT x HALF... d HALF... s HALF...`: both halves of `x0` on, those of `d0` on, and the stack of the caller. The answer is COUNT halves of `x0` or `d0`, or the number of the `brk`. In [c_entries.coda](c_entries.coda) `words`, `reals` and `both` have more inputs than there are registers, `both` of the two kinds in turns, and each input has its own weight in the answer. In [c_within.coda](c_within.coda) every input has a register in the function, and [c_beyond.coda](c_beyond.coda) has one input more of each kind. Their answers come from the last two inputs. Nobody may read behind the halves of the stack. Every half that a convention leaves open is `2863311530` or 7, so a number that the entry does not extend changes the answer. [wrong_objects.txt](wrong_objects.txt) (`NAME | OLD => NEW | MODULE | REQUEST | ANSWER`) puts a mistake into the tool. On a Mac [typed_caller.c](../linked/typed_caller.c) calls the same functions. The modules stand here, since `optimize` does not take them and [suite 86](../wire/README.md#the-way-back) gives it all others.

### Direct entries

[entry_words.coda](../graph/modules/entry_words.coda) checks [entry.lyr](../../../../coda/arch/aarch64/entry.lyr) and [encoder.lyr](../../../../coda/arch/aarch64/encoder.lyr). An ordinary integer entry needs at least 11 instructions plus one load per argument. A direct entry uses 3 plus loads and copied operations. [entries.txt](entries.txt) breaks inline copies for `echo`, `six`, `seven`, `scaled`, and `paired` (8 ops via paired load), while `eight`, `nine`, `far` (PC-relative literal), `checked` (trap branch), and `forward` (tail jump to `six`) keep ordinary entries. `woven` ([objects.txt](objects.txt)) pairs around an `i32` whose upper half must clear.

[packed_entries.coda](../graph/modules/packed_entries.coda) tests modules where every export has `≤ 64` register operations and no relocations (built behind code and moved over it; falls back if any export fails or space lacks; tests reordered exports including 0-arg, `pairs` 8 ops, and word-0 corruption).

[compared_entries.coda](../graph/modules/compared_entries.coda) tests `cmp` with registers, a literal and a page count, and `cmn` with 4095. Check both halves after `cset` and `csel`. Breaking the first word of the packed entries must break `clipped`. For `distance` and `swapped`, `(x - y) × (y <u x)` becomes `subs` and `csel d, d, xzr, hi`. Changing the condition to signed greater must fail across the sign boundary.

Six [edits](entries.txt) probe stack operands, a read or write of x16 and a conditional increment disguised as a select. Accepting one would stop the copy at the start of `below`, returning 5 instead of 1 for `5 < 9`. The model never executes those probe words.

`short_masks` fits three shift/subtract pairs and an add in seven words.
`long_masks` needs eight and keeps a call. `wide_mask` shifts by 32.
Four more edits use the same `below` test to reject pairs that read or
write the reserved register, mix widths or disagree on the source.

[entry_fields.coda](../graph/modules/entry_fields.coda) checks `movk`,
`ror`, `ubfx`, logical and add immediates, and a pair starting at
argument 1. Six `rename_` edits stop at the start of `below` only for
the expected encodings of `madd`, `ror` and `movk` or a refusal of
`x15` or `x16` in each source position. The probe returns 5 on success.

In the same module, `octets` takes 8, 16 and 8 bits from three slots.
Check both offsets and the upper halves in [objects.txt](objects.txt).
The `narrow_` edits in [entries.txt](entries.txt) break the direct loads.
Reading the first byte again in place of the last changes 66,663 to 66,411.
`retained` still needs the original second argument, `accumulated` needs
the first, and `top_byte` uses a rotated mask. Check an in-place mask
in `low_byte` and a pair of wide loads after the mask in `masked_pair`.
Two probes check an accumulator read and the final read of private `x0`.

[shift_products.coda](../graph/modules/shift_products.coda) fits seven
products in a direct entry. `short_masks` and `long_masks` use 63 in
place of 3 to keep testing two-word products. `wide` checks carries
between halves, including the positive `4294967293` and a shift by 63.
`scaled` covers both directions of subtraction, a shared product, a
bitwise use and an immediate add. `minus` folds a shift by 33. The
[mutations](wrong.txt) change each input sign and the consuming opcode.

[paired_shifts.coda](../graph/modules/paired_shifts.coda) checks two
shifted terms at strides 12 and 48 and near the sign bit. For a stride
of 12, [scaled_products.lyr](../../../../coda/arch/aarch64/scaled_products.lyr)
forms `z + (x << 2)` followed by adding `x << 3` at the original width.
`spanning` puts both bits in the low word, one in each word and both
in the high word. The mutations change the first shift or its sign
and count upper bits from the wrong word. Check reversed subtraction,
an extra reader, a later addend, OR and a three-bit stride as controls.
Compare the local multiplier in `digit` with the hoisted divisor in
`digits` and the common multiplier in `shared`.

### Masked inputs

[table_entries.coda](../graph/modules/table_entries.coda) checks two-register [lookups](../../../../coda/arch/aarch64/lookups.lyr) for sole-`i32`-input functions starting with literal mask + AND: 4, 8, or 16 indices evaluated before selection, 32/16/8-bit answers with one zero/sign extension, variable right shift (low 6 bits) + bit 6 selecting register, emitted only if smaller (128-word scratch; first 127 exports fit). `steps` computes `C(n+4, 5)` for `x & 7`; with `P(n) = n + n² + ... + n⁸`, word table holds `65537 P(x & 3)` and signed byte table holds `(P(x & 15) mod 256) - 128`; `mixed` (`-1` at 0, `253` at 2), `raw` (`7` vs. `-1`, bit 31), and `tie` (12 instructions each -> keep copy) fail when [entries.txt](entries.txt) breaks inline copies. [objects.txt](objects.txt) checks zeroed upper words for negative `i32`.

## Wrong lowerers

[wrong.txt](wrong.txt) (`NAME | OLD => NEW | MODULE | REQUEST | ANSWER`) injects lowerer bugs and checks wrong results, [witness](../../../../coda/machine/README.md#witness) refusals, or model stops:

- In [made_once.coda](../graph/modules/made_once.coda), `apart`, `trapped`
  and `called` need two distinct literals that cost more than one instruction
  on AArch64. Keep the addend at `0x22222223`. The repeated mask `0x22222222`
  fits one `orr` and bypasses the equality check these mutations exercise.
- [filtered.coda](../graph/modules/filtered.coda) sums the odd numbers below
  six. Using the old successor after moving the zero path skips all three
  additions and gives 0 instead of 9.
- [doubling.coda](../graph/modules/doubling.coda) checks a cap of 25
  starting at 8 and a full-width search starting at 1 with both switches
  reversed. The [mutations](wrong.txt) change the borrow, exact boundary,
  cap, word width and overflow proof. Starting at 2³⁰ with a last index
  of 2, the third threshold wraps to zero. For input 2³² − 1 the loop
  returns 3 and an unchecked bit length would return 2. Non-power starts,
  larger counter steps and another saturation result also keep the loop.
- [negation.coda](../graph/modules/negation.coda) checks both polarities of
  a signed branch over `0 - x` and both widths. Reversing the condition
  leaves −17 negative. A narrow negation discards the high half of
  −(2³² + 13). Losing the older branch to the join leaves `another`
  looping. Repeating the header of `repeated` with the subtraction gone
  keeps 21 on the second visit instead of returning 22. The other
  [runs](../graph/rewrites.txt) cover a second entry, a live input,
  signed minima and a nonzero literal with a zero low half.
- [switch_bounds.coda](../graph/modules/switch_bounds.coda): comparison meets [bounds](../../../../coda/machine/README.md#where-values-live) and moves past sum (`1, 4` -> `5`; `sum_keeps_number` reads value 4 -> `1`).
- `words_refused` ([lower.lyr](../../../../coda/arch/aarch64/lower.lyr)) & `carried_upper` ([bits_words.coda](../graph/modules/bits_words.coda)): verify [float-bit search](../../../../coda/machine/README.md#words-that-are-bits-of-floats) (`pick -1` -> `11` in [calls.coda](../graph/modules/calls.coda); single float input `upper`).
- [reloads.coda](../graph/modules/reloads.coda): [steps.lyr](../../../../coda/arch/aarch64/steps.lyr) reuses a preserved slot value with a move if the destination changes (`chain` `x16`, `rotate` 12 words/`x17`, `wide` literals between store and compare, `swing` from `x16` to `x17`, `reload_of_another_slot`, `reload_after_other_code`, `move_from_another_register`).
- `float_reload_cleared` ([wides.lyr](../../../../coda/arch/aarch64/wides.lyr)): in `square` of [reloads.coda](../graph/modules/reloads.coda) a sum stored from v30 is read twice without a load (v30 and a move to v31); clearing v30/v31 gives 7.5 for 63.75.
- [trap_calls.coda](../graph/modules/trap_calls.coda): [late frames](../../../../coda/arch/aarch64/README.md#calls-and-frames) before `trap` (`guard 20000` with `late_frame_unchecked`, `twice` with `late_frame_after_a_call`/`late_frame_half`, `pair` at depth 10,000 in 256 KiB / 16-byte frames with `late_frame_per_call`).
  The unchecked edit must hit the arm that still checks the stack. In
  `twice`, the nonrecursive callee `once` avoids the separate optimization
  that delays the frame of a recursive function past its early return.
  The first late-frame guard is in `enter_late`. The half-frame edit
  opens the frame there and saves the return address, leaving the exit
  unchanged. The caller then adds one twice and returns 10 instead of 9.
- [framing.coda](../graph/modules/framing.coda): a function opens its frame only in blocks that [need it](../../../../coda/machine/framing.lyr) (`both` joins two light blocks, `into` passes a kept value, `hop` ends its light path with a tail call, `plain` defers on its acyclic call path; `back` needs it from its first block on; `kept_forgotten`, `call_forgotten`).
- [late_loops.coda](../graph/modules/late_loops.coda): the frame opens on the edges into a loop (`probe`),
  from a table and from another arm with and without inputs (`picked`), behind a loop that
  needs none (`twice`), and into two blocks that a heavy one leads to (`counted`). The
  mistakes open it on each turn (`light_not_asked`), not for a block that has other ways in
  (`joined_forgotten`), and leave its instructions out of a branch over an edge without
  moves (`plain_edge_forgotten`).
- [late_stores.coda](../graph/modules/late_stores.coda): a light arm that stores stands behind
  the loop that it leads to. If it repeats the test at the head of the loop, the second way
  opens the frame once more (`frame_opened_twice`).
- [modes.txt](modes.txt) & [entries.txt](entries.txt): corrupt `fpcr` instructions ([floats-and-vectors](../../../../coda/arch/aarch64/README.md#floats-and-vectors)) and `x19`–`x28` save/restore pairs to verify only needed registers/modes are emitted.
- [rare_arms.coda](../graph/modules/rare_arms.coda) checks both orders of a trap and a return. `rare_falls_through` incorrectly names the trap as the physical successor and returns 7.
- [cold_returns.coda](../graph/modules/cold_returns.coda) tests which returns move behind
  their function. The mistake names the next block in the order of flow.lyr as the
  physical successor, so a function changes its answer only if an arm of it has moved.
  The returns of `search`, `seven` and `other`, the tail call of `handed` and the return
  behind two tests in `partly` move and give wrong answers. The controls keep the right
  ones: `usual` returns on the likely way, `equal` compares two values, `positive` asks
  for `0 < x`, and `filled` hands a literal to its return. On x86-64 the
  [same mistake](../linux/x64_linux.wrong.txt) runs in `checks_*`, which trap on a wrong
  answer, and in `guarded`, whose trap moves as well.
- [delayed_save.coda](../graph/modules/delayed_save.coda): `maybe_down` stores x30 only in the block with the call, see [late.lyr](../../../../coda/machine/late.lyr); `restored_unsaved` makes the early return load x30 from a slot nobody wrote.
- [shared_save.coda](../graph/modules/shared_save.coda): three ways lead to the block where
  `joined` stores x30, and the two of its rare arm come from behind it. In
  `saves_passed_by` they repeat the test of that block instead of jumping to it. Then
  nobody stores x30, and the return leaves the code.

## Programs

For [wrong_programs.txt](wrong_programs.txt) pick a unique source
fragment without a vertical bar on either side of `=>`. The
[table reader](../../native/table.lyr) splits on every bar, including
the one in a pipeline operator. Check that each row has five fields
before replaying the edited lowerer.

- **Limits & budgets**: [crowded.lyr](../graph/crowded.lyr) (`x93` fits without overflowing slots from [sharing](../../../../coda/graph/tails.md#values-kept-by-sharing)); [loop_budget.lyr](loop_budget.lyr) (61 back edges = 64 visits, +1 keeps check; switch 1 vs. 1,024 cases). [long_block.lyr](../graph/long_block.lyr) writes one block of 3,000 instructions behind an element load, which a walk of the lowerer may not take with a call for each.
- **Instruction selection**: [scales.lyr](../../../../coda/arch/aarch64/scales.lyr) fuses `i64` carry (`adds`/`adc` with zero rhs; [carry_words.coda](../graph/modules/carry_words.coda) tests bit 63, bit 31, high wrap, dead low word, and control cases), shifted [register_literals.coda](../graph/modules/register_literals.coda) (add/bitwise/mul/udiv/rem `4097` & `4294967297`, `differences`, `wraps` via [operations.lyr](../../../../coda/arch/aarch64/operations.lyr) for `lsr ≥ 32` / low-32 mask vs. 31/95/variable/high/signed/`joined`, `pieces` shifts 16 & 8, `chains`), base-displacement runs in `x15` ([byte_runs.coda](../graph/modules/byte_runs.coda) `0x87654321` -> `21 62 f8` in `shift_bytes`, [word_runs.coda](../graph/modules/word_runs.coda) mult of 4 up to 252 vs. 256 / marker starts 3 / float reg, [wide_runs.coda](../graph/modules/wide_runs.coda) mult of 8 up to 248 vs. 256/12; remainder ends runs and dead end-of-memory loads still fault, [memory.lyr](memory.lyr)), [paged_places.coda](../graph/modules/paged_places.coda) (`≥ 65536` split into `x16` pages + offset), and [room_compared.coda](../graph/modules/room_compared.coda) ([room.lyr](../../../../coda/machine/room.lyr) direct `room_left` literal compare vs. reused/`enter`/sum).
- **System model**: [system.lyr](system.lyr) simulates macOS [programs](../../../../coda/arch/aarch64/README.md#programs) (memory, guard page, 7-byte stdin / 5-byte stdout chunks, caller-clobbered regs, read-only code holding [start data](../../../../coda/system/README.md#start-data)); [signals.lyr](signals.lyr) dispatches reserved-range faults to handlers. Answers report output and end (`return`, `trap`, `exhausted`, `inconclusive room`).
- **Held page**. Without unit charges, [x27](../../../../coda/arch/aarch64/pages.lyr) can hold the base of a range of literal accesses. `held_page_early` sets that base one page too low. [held_page](../graph/modules/held_page.coda) spends a unit in a call before its store, and `held_page_beside_budget` keeps the page there anyway, so the charge moves the store.

| Model way | Behavior |
[loop_budget.lyr](loop_budget.lyr) inspects the mark on the first load after
verification and address analysis. With 61 back edges, the input, its initial
literal and the 62 incoming edges use all 64 visits. One more edge keeps the
check. A second loop needs the result of a switch on the way back. A single
case fits, while 1,024 cases keep the check.

[The memory model](memory.lyr) recognizes the AArch64 encoder's immediate
and register forms of `prfm pldl1keep`. The hint does not read memory and
cannot fault, even for an address outside the mapping.
[The hint program](../graph/modules/cache_hints.coda) keeps a stored byte
across both forms. [A changed hint](wrong_programs.txt) must still stop the
model. The [gather actions](../graph/loop_actions.txt) exercise the register
form at the last readable index and a real load past the end.

[system.lyr](system.lyr) starts a [program](../../../../coda/arch/aarch64/README.md#programs)
from its object file. It does what macOS does for the functions that a
program calls: memory, guard page, input, output, the signals and the line for the
user. Each call changes all registers that the system may change, and has to find
room on the stack above the guard page. An access to the guard page stops the run.
The input arrives in pieces of 7 bytes and the output leaves in pieces of 5, so a
program that takes a part for the whole is noticed.

An access behind the memory, where the program has reserved addresses, is a fault.
[signals.lyr](signals.lyr) then does what the system does: it puts the registers on the
stack, changes the others and starts the handler that the program has named. After the
handler the program goes on with the registers that stand on the stack then. An access that
is neither in the memory nor in what is reserved stops the run, and so does a fault without
a handler.

When an i64 sum is smaller in unsigned order than either addend, it
carried. [scales.lyr](../../../../coda/arch/aarch64/scales.lyr) looks
for this comparison, a zero extension and an addition to the high word
immediately after the low sum. If only the high addition needs the bit,
`adds` sets C and `adc` adds C to the high word. Keeping the low sum
live ensures that the flags are set. Slot accesses preserve them.

The `double_masks` case in [register_literals](../graph/modules/register_literals.coda)
uses logical immediates with runs crossing bits 31 and 63. It also checks
the sign bit, a 63-bit run, equal halves and a second separated bit that
needs a register. The model decodes each half from the rotation and run
length. Changing the rotation by one must trap.

[Register literals](../graph/modules/register_literals.coda) combine a
shift with addition or a bitwise operation when the literal already needs
a register. The examples put the literal on either side, use both word
widths and include a product and an unsigned quotient. Other readers
keep a shift separate. Small immediates, bit fields and a signed comparison
still use their own forms. The remainders by 4097 and 4294967297 each need
the shifted dividend. The second divisor exceeds 32 bits, so even a
lowerer with reciprocal division by a 32-bit literal needs a register
for it. Each shift has just one reader. A shift on the divisor side can
make it zero and must still trap in that case.

The `signs` case adds signed comparison results at both widths. It
includes the two minima, a wide negative with zero low word and a
positive with bit 31 set. It also checks a reversed comparison, unsigned
ordering and a nonzero bound.

The `differences` case subtracts a shifted operand with a wrapped count,
an unsigned quotient and a product from a literal. Subtraction keeps
the operands in order, so a shift on the left stays separate. Another
reader of a product also keeps it separate.

The `wraps` case widens each wrapped word again. A logical right shift of
an i64 by 32 or more (after reducing the count modulo 64) and a mask in
the low 32 bits already leave the high bits clear. In a shared register
[operations.lyr](../../../../coda/arch/aarch64/operations.lyr) can omit
the move that would clear them. A count of 31 or 95, a variable count, a
high mask and a signed shift all need the move.
The `joined` case takes a block input from either the shift by 32 or
the unmodified value. Only the former has its high bits clear.

In the same module, `pieces` assembles three bytes. The first two shift
left by 16 and 8. With the third already available, the
[AArch64 lowerer](../../../../coda/arch/aarch64/scales.lyr) combines it
with the second and then the first, using a shift in each instruction.
The two operations must be neighbors in one block, have the same width
and operation, and share no intermediate result with another reader.
`chains` checks the other operand order, XOR, 64-bit AND, a shared OR
and an OR followed by AND. The mutation loses the first byte.

[Two-word sums](../graph/modules/carry_words.coda) check carry out of
bit 63, a carry only out of bit 31, high-word wrap, and the case where
the low word has no other reader. The model remembers only C from
`adds` and accepts only `adc` with a zero second operand for that flag.
The other cases keep a separate use of the bit or the extension, or
compare with a third operand or in the opposite order.

[Byte runs](../graph/modules/byte_runs.coda) exercise displacements from
a shared base in x15. With `0x87654321`, the shifts and XOR between
stores in `shift_bytes` give the bytes `21 62 f8` in hex. Folding the
last displacement to zero overwrites the first one.

The first access can fault too. A later load without
a reader at the end of memory must still fault. A counted program needs
a proof for each access before using this form. A remainder using x15 for
its quotient ends a run, even for a divisor of one. See the selection in
[scales.lyr](../../../../coda/arch/aarch64/scales.lyr) and the reserved
pages in [memory.lyr](memory.lyr).

[Word stores](../graph/modules/word_stores.coda) check the bytes after
a trap. With base 65528 the second word reaches byte 65535 and the
store at displacement 252 traps. With base 65281 that last store would
cross the end by one byte, so none of its bytes change. The uneven
case stores at offsets 4 and 5 and must leave the bytes BCCC at 4.

[Word loads](../graph/modules/word_runs.coda) may share an unaligned
base, but the distance must be a multiple of four. The marker starts at
three to leave two for a fixed loop address. A sum of loaded words can
stand between loads. A remainder still ends the run. The model checks
all four bytes for an immediate load from x15, including when the bits
go directly to a float register. A displacement of 252 reaches the last
word or runs one byte past it in the two boundary cases. The next
distance of 256 would wrap the marker to the one for the base, so
that load keeps its addition.

In [word_runs.coda](../graph/modules/word_runs.coda), `pairs` reads
unaligned words at displacements 0 and 4, then 248 and 252. Subtraction
checks both the order and values of the results. `right` ignores the
first result and `last` ignores the second of the distant pair. Even a
word read into wzr can cross the end of memory. Check all eight bytes
before fetching either word. Reject equal destinations. The mutations
reverse a pair, move it by one word or drop one of its two reads.

In [field_updates.coda](../graph/modules/field_updates.coda), `mix` reads
two fields, computes five updates and writes both results. A base of −4
places the first field at zero. The explicit guard must still trap on
that base. Check both paths, a counted module, unaligned fields and the
last valid and first invalid records. The mutations change the rebuilt
offset, drop the guard or reverse the paired reads. In `separate` both
addresses are used only for reads. Mutate an ordinary indexed load to
ensure this case still uses it. See [field addresses](../../../../coda/arch/aarch64/fields.md).

The `relative` entries also exercise [byte loads](../graph/modules/byte_runs.coda),
word loads and word stores from a field at offset 24. The first sum can
wrap to 0 or 1. Check the last encodable displacement of 253 or 252,
a second input with the same literal offset, and stores on both sides
of the memory limit. The byte run reads both 252 and 253, whose marks
are 254 and 255. Ignoring the opcode would mistake the former for a
shifted index. Packing the first two bytes with a shifted operand
makes the byte case enter the pass in [zeros.lyr](../../../../coda/arch/aarch64/zeros.lyr).

In [load_swaps](../graph/modules/load_swaps.coda) a walk follows the
word at offset 8 and checks the previous index at the end of the chain.
The new index lands in the register for the previous one. On a lone
jump [steps.lyr](../../../../coda/arch/aarch64/steps.lyr) can use x16
for the address, copy the parent and load the child into its final
register. Start at −8 to wrap the addition to zero, or at 65527 to
trap on a word crossing the end of memory. `marked` has a third input,
set to 2 only when the walk takes a step. `narrow` reads the low byte
of 300 and visits 44. A word load there would end the walk too soon.
The mutations lose the parent, change the offset or marker, or accept
the byte load.

[Broadcast stores](../graph/modules/broadcast_stores.coda) repeat the
four distinct bytes of a word starting at address 1. `page` reaches the
last byte with the second vector. `last` ends at displacement 252.
`checked` uses a dominating guard in a counted module. In `gap` the
second store can fault even when the last one fits. `unproved` and
`overflow` must leave the byte at 65535 written before the trap.
The [wrong lowerers](wrong_programs.txt) change the lane size, displace
the vector, ignore a register or a hole, or assume an unchecked bound.

In `hoisted`, four addresses cross a loop edge. In `shifted` and `far`
a different word comes first. The following vector starts 8 or 236 bytes
from the base. Check both ends and the bytes of the header. Dropping
the high bit or rounding the displacement down loses part of the update.
In `partial` the last word traps after three successful payload stores.
In `other` the third address has a different base and must leave a hole.

[Frame stores](../graph/modules/frame_stores.coda) start with 65,524 bytes
of room. A displacement of −20 aligns the first word of two zero groups.
Read back through independent addresses so each sum has one user.
In `after_header` the first pair starts eight bytes into the run.
In `past` and `past_words` the second group starts at the end of memory.
Both the pair of zero registers and the vector must trap after writing
the first group. At the original residue three words fit before the
fourth traps. The [callee](../graph/modules/frame_change.coda) reaches
that same residue by giving four bytes back in another function.
The mutations drop a pair offset, halve the stride, assume alignment
and overlook the callee's change to `room`.

[Wide runs](../graph/modules/wide_runs.coda) can start at a field.
In `relative`, adding 24 to −24 wraps to address 0. Fields at 32 and
272 then have displacements of 8 and 248. The same addition of 32 to
a different input must still read address 32. Check a store through
the shared base at address 16. In `relative_touch`, the unread loads
must still trap on the first or last access outside memory.

[Fixed addresses](../graph/modules/paged_places.coda) from 65536 can put
their pages into x16 and the rest into the displacement of the access.
At address 70000, `paged_without_pages` uses the counting module so x27
holds the budget and the store needs x16. Without counting, the store
uses the page held in x27, which `held_page_early` tests.
The module reads data on either side of a page, writes each width at the
last place of a page and reads an unaligned word, which keeps the old
form. The wrong lowerers leave out the pages, take one page too few or
scale the uneven displacement.

In [scaled_pages](../graph/modules/scaled_pages.coda) the repeated address
4224 makes page 1 the original choice. A word there also fits as
`x28 + 1056 * 4`, freeing x27 to cover addresses starting at 65536.
At each width from 1 to 16 bytes, `far` reads at the last encodable
displacement, 4095 times the width. The word at 81920 needs a separate
base. Shifting the low address, keeping only the low twelve bits or
scaling too far changes an answer. In `atom`, the sequentially consistent
loads need a separate address. An ADD takes a byte displacement.
Neither 4224 from x28 nor
4464 from x27 fits that instruction. Repeat all three entries with
unit charges to keep x27 reserved for the budget. See the
[requests](programs.txt) and [mutations](wrong_programs.txt).

A comparison with a literal may read the room register itself when it
stands right behind `room_left` and nothing else reads the value, see
[room.lyr](../../../../coda/machine/room.lyr).
[Room comparisons](../graph/modules/room_compared.coda) take the room
either way round and before a switch. The controls read the value again
in the block or in a later one, compare after an `enter`, or compare a
sum. Each mistake drops one of these guards, and the run traps.

[Wide accesses](../graph/modules/wide_runs.coda) of eight bytes form a
run of their own, where loads and stores mix and the base may stand again
after the first access. In `product`, the sums precede both halves of
17 times (2^64 − 1). The halves XOR to all ones, so the next load of 34
gives −35 after XOR. A float sum may also stand between accesses, but a
remainder still ends the run. It leaves its quotient in x15, so a later
access would reach a wild address that the model reports as out of
reach. The distance must be a multiple of eight
up to 248. The next one of 256 and an uneven one of 12 keep their
additions. The model checks all eight bytes for an immediate access from
x15, so a later load without a reader at the end of memory still faults.

Two adjacent eight-byte loads can already pay for a shared base. Allow
a literal, an address sum and a conversion of bits to a float between
the two loads in the graph. [Access selection](../../../../coda/arch/aarch64/access.lyr)
requires consecutive instructions of the same kind after allocation.
The model checks all sixteen bytes before writing either register.
In [wide_runs.coda](../graph/modules/wide_runs.coda), `doubles` subtracts
the two doubles and `fields` subtracts their bit patterns as integers.
Run each on aligned and misaligned fields. In `last_pair` both doubles
fit at 65520 and the second one faults one byte later. The mutations
reverse each pair or shift its address by eight bytes.

On an Apple M4 Max, sum eight i64 fields in a ring of 32 records for
2²³ iterations. Four pairs replace eight loads. With 18 paired rounds
at each of eight code placements, median retired instructions fell
17.23% on aligned records and 17.22% one byte off alignment. Cycles
fell 7.72% and 7.81%. Repeating the original binary changed cycles by
+0.09% and −0.14%. In the Full CD port twelve D pairs saved 48 bytes
and 0.90% of retired instructions. The cycle change was only −0.17%.

The first line for the model names its way and the size of the file.

| Way | What happens |
| --- | --- |
| `usual` / `one_arg` / `no_args` | Calls succeed with 4 / 1 / 0 simulated process arguments. |
| `preserved` / `asking` / `telling` | Print checked memory bytes on exit / `<` on stdin wait / spent-budget line. |
| `shallow` | C stack ends 512 KiB below start (8 MiB otherwise). |
| `full`, `unguarded`, `deaf`, `unwatched`, `torn`, `closed` | Fail memory, guard, signal, handler, stdin, or stdout call. |

[Suite 64](programs.lyr) runs: (1) [suite 51](../graph/runs.md) runs wrapped by [wrap.lyr](wrap.lyr) (before/after passes), (2) [programs.txt](programs.txt) (`-` = interpreter answer), (3) [refused_programs.txt](refused_programs.txt), [unbounded.txt](../linux/unbounded.txt), and [unbounded_references.txt](../linux/unbounded_references.txt), and (4) [lifter programs](../lift/README.md). `counting NAME` adds a unit-counting function so every address is [compared](../../../../coda/arch/aarch64/outside.md). In [debts.coda](../graph/modules/debts.coda), `last` leaves 69 units for `many` (69th traps, 70th exhausts past 64 cached debts), `reuse` tests `> 512`-byte debt reuse under [reach.txt](reach.txt), and `spin` spends zero units.

[callee.lyr](callee.lyr) models [callee.c](../linked/callee.c) for [symbols.coda](../graph/modules/symbols.coda) (macOS packed stack args, garbage upper narrow results; [depth.lyr](depth.lyr) enforces stack probing per page; C-compiled in [suite 69](../linux/README.md#functions-of-c) and [macOS build tests](../../../../lyren/build/tests/README.md)). [turns.lyr](../turns.lyr) tests [per-function lowering](../../../../coda/machine/README.md#several-runs). [rests.lyr](rests.lyr) checks [rests.txt](rests.txt) and refuses altered start data. [sized.lyr](../sized.lyr) tests [stack sizes](../../../../coda/machine/README.md#the-size-of-the-stack) via [sizes.txt](sizes.txt) (`NAME | MODULE | STACK | REQUEST | END`) and [sizes_refused.txt](sizes_refused.txt). [wrong_programs.txt](wrong_programs.txt) (`NAME | OLD => NEW | MODULE | REQUEST | ANSWER`), [program_modes.txt](program_modes.txt), and [reach.txt](reach.txt) (512-byte conditional branch reach forcing 1 MiB long traps) mirror [wrong lowerers](#wrong-lowerers). In [covers.txt](covers.txt) a check that stays becomes a word that the model does not know: a [check that a later access covers](../../../../coda/arch/aarch64/outside.md) has no code, so its export still answers, and one whose limit is one too small stops the model.

A function of a module with a `room` [compares no frame](../../../../coda/arch/aarch64/frame.lyr) of at most a page with the end of the stack, since the bound makes the stack large enough. So `frames_too_small` and `reference_without_a_bound`, whose bound is wrong, touch the guard page. `deep` has no `room`, so its frames still compare, and `least_and_full` and `larger_and_full` in sizes.txt end when their stack is full. The model stops after 2 million steps, too few to fill the 8 MiB that such a program gets by default. So the mistake `unchecked_without_room`, which leaves out the comparison there as well, is in [wrong_sizes.txt](wrong_sizes.txt) with 64 KiB of stack, and touches the guard page.

```text
NAME | OLD => NEW | MODULE | STACK | REQUEST | ANSWER
```

On Linux the memory of C can stand right below the stack, so its `guarded` is 0 and every frame there compares as before. The mistake changes nothing on Linux, and the suites of those targets have no line for it.
