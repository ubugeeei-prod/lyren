# Passes, one change at a time

[Benchmarks](README.md) · [Older measurements](optimizer.md) ·
[Paired inputs](paired.md) ·
[Loops](loops.md)

Each section has what one change to a pass or a lowerer brings to whole programs.

## Addresses of adjacent fields · 2026-12-28

In [NBody](awfy/nbody.lyr), two halves of a number have addresses `p` and
`p + 4`. Going from bytes to words and back hid that distance. For an i32
with two low bits known to be zero, [fold](../../coda/graph/fold.lyr) now
cancels the unsigned division by four and multiplication by four. The
[rule](../../coda/rules/fold.lyr) is about the address alone. A load still
needs the [same memory state](../../coda/graph/checks.md#what-a-load-knows).
The [tests](../../tests/compiler/coda/graph/modules/field_words.coda) include
a store one byte into a word, where rounding changes the address.

On an M2 Max with macOS 26.6.2, take the input of `optimize` from
`lyr build .x/bench/awfy/nbody.lyr` at `236a9ceed`. Run
the same `wide bare lanes` request with both optimizers, lower both results
with the original `aarch64_macos` and link with `cc`. Run with
[request.json](awfy/request.json) under `/usr/bin/time -l`. After one warm
pair, 12 pairs in alternating order gave these medians including startup.
The output agreed in every pair.

| Program | Millions of instructions before and after | Time before and after | Median time change per pair |
| --- | ---: | ---: | ---: |
| NBody | 789 to 611 | 56.9 to 46.7 ms | −17.6% |
| Bounce | 526 to 399 | 52.0 to 41.9 ms | −19.4% |

NBody has 164 checks left from 190. Of 34 modules in the two benchmark
suites, 25 came out byte for byte the same. On `spans` the first 12 pairs
took 3.3% longer and another 24 took 0.6% less. On `finds` the second run
still took 0.6% longer with 0.07% more instructions. The optimizer itself
took 0.07% fewer instructions for NBody and 0.21% more for Bounce.

## Tests of tests · 2026-12-28

On an Apple silicon Mac, built by `lyr build` with the tools of one boot and two
optimizers: the one of `50381946c4`, and the same with the row of
[`shorter`](../../coda/graph/shorter.md) for `t = 1`, where t is itself a comparison. The
millions of instructions are the least of 5 runs of [Are We Fast Yet](awfy/README.md):

| Program | Before | After |
| --- | ---: | ---: |
| `mandelbrot` | 168.4 | 160.4 |
| `cd` | 1,409.7 | 1,389.8 |

The other ten differ by at most 0.15 percent, and all print the same as before.

## Comparisons turned round · 2026-12-28

`shorter` also looks through `t xor 1`, which [next_coda](../../lyren/coda/README.md) writes for
`x ≤ y`. It does not take these programs with the text that they print, so here `main` gives the
number. An Apple silicon Mac, one lowerer, the least of 5 runs, in millions of instructions:

| Program | Before | After |
| --- | ---: | ---: |
| `sieve` | 1,288.8 | 1,188.6 |

`bounce` and `nbody` have no such comparison in a loop and stay the same.

## Literal addresses on AArch64 · 2026-12-28

An instruction for AArch64 holds an address up to 4,095 times the width of its access. The lowerer
used that below 4,096 bytes only and put every other literal into a register. Since #4654 it takes [all that
fit](../../coda/arch/aarch64/README.md#memory-and-streams). These are modules of
[next_coda](../../lyren/coda/README.md), where `main` gives the number in place of the text. An
Apple silicon Mac, the same optimized modules, the least of 3 runs, in millions of instructions:

| Program | Before | After |
| --- | ---: | ---: |
| `sieve` | 1,189.1 | 1,032.5 |
| `bounce` | 499.2 | 484.7 |
| `nbody` | 565.5 | 549.5 |

The programs of [Are We Fast Yet](awfy/README.md) that the generator for S0 makes have few such
addresses and differ by at most 0.8 percent.

## Bits of floats on x86-64 · 2026-12-28

The lowerer of `cc3ddd057` and the same with
[words that are the bits of a float](../../coda/arch/x64/README.md#words-that-are-the-bits-of-a-float)
in `xmm` registers, on the same optimized modules of [Are We Fast Yet](awfy/README.md). These are
counts in the program, since no processor of this kind was at hand to measure time:

| Program | Moves between the two kinds of register | All instructions | Bytes |
| --- | ---: | ---: | ---: |
| `nbody` | 78 → 55 | 6,000 → 5,983 | 26,696 → 26,640 |

`cd` keeps its 239 moves and `mandelbrot` its 3. The other programs that were looked at, `json`,
`havlak`, `bounce`, `storage` and `list`, have none. AArch64 had
[gained 6 percent](../../coda/arch/aarch64/README.md#measuring-carried-floats) on its `nbody`.

## Halves of a word in one store · 2026-12-29

[gather](../../coda/graph/checks.md#words-that-a-program-writes-byte-by-byte) now writes the
two halves of a word of 64 bits with one store. On a virtual machine with Linux x86-64, each
program of [Are We Fast Yet](awfy/README.md) was built by `lyr build` with the
tools of `3abd9f64f7` and with the same ones after this change. `valgrind` counted 687.0
million instructions for `cd` before and 3.68 % fewer after. The other eleven programs have
the same counts as before, and all twelve print the same.

The time of `cd` depends on where its code stands, so it was built with the code at three
positions. Both programs ran in turns on one processor:

| Position | Pairs | Median time change per pair |
| --- | ---: | ---: |
| As built | 133 | −4.7 % |
| 8 bytes on | 158 | −7.8 % |
| 19 bytes on | 183 | −6.3 % |

A copy of the same program differed by 0.5 % in 141 pairs.

## Tagged lists and disjoint sets

On 2026-12-31, replay the Coda inputs of the [12 programs](awfy/README.md)
and [components](workloads/components.lyr) captured at `10cb414df3` on an M4 Max.
The latter has an explicit discard on `vec.push` in this checkout.
Compare the optimizer and lowerer at `1306ef2615` with both changed.
Use `wide bare lanes aarch64`, verify each result, lower with
`aarch64_macos` and link with `cc`. Check stdout and exit status every
time. Time one process at a time, including startup, after a warm run.
Rotate the order and use medians. No compilation is timed.

[List](awfy/list.lyr) takes 33.17 ms before and 17.76 ms after over
ten runs each. The [packed test](../../coda/graph/README.md#testing-a-packed-word)
lets the switch test one word. In three separate `/usr/bin/time -l`
runs, instructions retired fell by 8% and cycles by 51%. The other
eleven programs changed by less than 1.5% in either direction.

The graph benchmark repeats union by size and path halving 24 times
over the same input, starting with a fresh forest each time. Each edge
occupies four bytes, two little-endian vertex numbers masked to 15 bits.
Ignore an incomplete edge. For a short check run

```bash
lyr=$(cat .work/boot-path)
"$lyr" build .x/bench/workloads/components.lyr
printf '\0\0\1\0\1\0\2\0' | .work/next/components
```

Expect `Edges 1705816960` and `value ()`. The timed inputs use
65,536 edges and seeds 1729, 6053 and 9277. For each pair in the
random case draw two independent `randrange(32768)` values from
Python 3.15 `Random(seed)`. Check the score with separate parent
and size arrays, walking to roots without shortening paths.
Each median below pools eight runs at each of the three seeds.

| Shape | Before (ms) | After (ms) |
| --- | ---: | ---: |
| Chain, two circuits | 7.78 | 6.03 |
| Balanced unions, then queries | 9.56 | 7.35 |
| Groups of 128 vertices | 16.00 | 13.14 |
| Random | 16.95 | 13.33 |

In a separate staged run, the random case took 18.27 ms before,
16.82 ms with the common residue of the two increments, 17.32 ms
after also combining byte loads and 15.30 ms after [inlining the
root walk](../../coda/graph/embed.md#leaf-loops). The combined loads
alone lost some of the gain. Treat the weights as a local heuristic.

## Short paths in loops

Repeat the [same replay](#tagged-lists-and-disjoint-sets) with the
optimizer and AArch64 lowerer from `b9e4db814c` and the two changes below.
Use one warm round and ten timed rounds on the M4 Max. Each round runs
the twelve programs once per build, rotating program and build order.
Take the median of the ten sums for the last row. Collect instruction
and cycle counts in three separate runs per program.

| Program | Before (ms) | After (ms) | Retired instructions | Cycles |
| --- | ---: | ---: | ---: | ---: |
| Sieve | 26.17 | 20.22 | +0.02% | −24.5% |
| Queens | 13.02 | 11.43 | +0.47% | −15.3% |
| Bounce | 15.98 | 15.33 | −6.28% | −7.5% |
| CD | 23.71 | 23.78 | −0.01% | +0.3% |
| All twelve | 271.87 | 264.66 | −0.36% | −3.7% |

[Branch placement](../../coda/machine/README.md#branch-placement)
changed the object code of Sieve and Queens without changing the graph.
Instructions retired rose slightly in both. In CD, Havlak and Towers the
same heuristic changed the objects with at most 1.1% change in elapsed
time in either direction. [Combining the tests](../../coda/graph/README.md#conditional-increments)
changed only Bounce. Its four comparisons already run on every iteration.
OR and addition remove four conditional branches from the final update.

The other six objects and the disjoint-set object were byte-identical.
Across nine graph input families the two builds of that same object
differed by up to 4.8% in median time. Treat small timing differences
with caution. Branch frequencies and core placement were uncontrolled.

## Consecutive bounds tests

Repeat the [short path replay](#short-paths-in-loops) from `41673c0cc0`
on an M4 Max, changing only [block order](../../coda/machine/README.md#branch-placement).
The 13 optimized modules were byte-identical. Only the object for
[Bounce](awfy/bounce.lyr) changed. Its four bounds tests now run
consecutively when neither coordinate needs correction. The object grew
from 6,172 to 6,188 bytes. Replaying with the tools from `795220d638`
produced the same modules and objects on both sides of the change.

| Program | Before (ms) | After (ms) | Retired instructions | Cycles |
| --- | ---: | ---: | ---: | ---: |
| Bounce | 14.60 | 12.27 | +0.76% | −18.41% |
| All twelve | 257.13 | 255.13 | +0.04% | −1.33% |

Across another 36 paired rounds, rotate the two builds and a copy
of the old binary. The median elapsed change for Bounce was −17.25%
(copy +0.14%). Link each object behind zero to seven four-byte NOPs
and alternate order for 14 pairs per placement. Median changes ranged
from −19.89% to −15.94%. These are measurements of one input and CPU.
In a separate two-million-step loop, moving single-block corrections
that execute on nearly every step cost 14–17%. Keep those in place.

## Conditional negation

Repeat the [short path replay](#short-paths-in-loops) on the M4 Max
from `a18d6c3e31` with and without [AArch64 conditional negation](../../coda/arch/aarch64/README.md#operations).
The optimized wire modules agree byte for byte. Four signed branches
in Bounce become `cneg`, and its object shrinks from 6,240 to 6,196 bytes.
Here are the medians in milliseconds over ten rounds and the changes in
the medians of three separate counter runs.

| Program | Before | After | Instructions | Cycles |
| --- | ---: | ---: | ---: | ---: |
| Bounce | 15.07 | 14.51 | −1.14% | −4.66% |
| Sieve | 19.81 | 20.10 | +0.00% | +0.22% |
| Storage | 63.18 | 64.28 | +0.00% | +0.95% |
| All twelve | 259.33 | 260.71 | −0.06% | +0.01% |

In 36 further rounds alternate the order of the two builds and a copy
of the original. The median paired changes (middle half of the pairs)
were −2.74% (−4.09 to −2.02%) for Bounce, −0.73% (−1.79 to +0.30%) for
Sieve and +1.91% (+0.85 to +3.43%) for Storage. The total changed by
+0.24% (−0.11 to +0.43%). The identical copy gave +0.03% for the total.

To check placement, precede each object at link time with a four-byte
aligned text section of zero through seven AArch64 NOPs. Verify the start
addresses with `llvm-objdump -d`. Shuffle program and offset each round,
alternate build order and use 14 pairs per position after one warm pair.
Bounce improved at all eight positions (median of 112 pairs −3.92%).
Storage ranged from −0.91% to +3.83% (pooled median +1.03%). Its only
new `neg` is in the error path. The allocation size loop immediately
after it moved four bytes earlier. Check that loop separately.

## Bounded doubling

Repeat the [same replay](#conditional-negation) from `74366efd81` with
the [bounded search](../../coda/machine/README.md#bounded-doubling) enabled.
In each of the 13 objects the capacity search shrank by 16 bytes. Check
for `clz w14, w14` with `llvm-objdump -d`. Optimized wire bytes matched
in all cases. The medians below use ten rounds for process time, three
separate runs for counters and the M4 Max for both.

| Program | Before (ms) | After (ms) | Instructions | Cycles |
| --- | ---: | ---: | ---: | ---: |
| Storage | 64.93 | 63.14 | −3.34% | −6.04% |
| Bounce | 14.90 | 14.85 | −0.25% | +0.31% |
| Permute | 20.27 | 20.45 | +0.02% | −1.16% |
| All twelve | 266.06 | 263.60 | −0.95% | −1.21% |

Over 36 additional paired rounds the median change in Storage was
−2.72% (middle half −4.07 to −1.54%). The twelve-program total changed
by −0.65% (−1.08 to −0.10%). For an identical copy of the original,
the total changed by −0.09% (−0.35 to +0.58%). Permute changed by
−0.26% in these pairs, reversing the small increase in the first run.
Use the deltas within each run. The baseline time itself varies across
runs.

## Comparing floats with zero

Repeat the [short path replay](#short-paths-in-loops) on an M4 Max from
`652c4341d7` with and without the [immediate form of
FCMP](../../coda/arch/aarch64/README.md#floats-and-vectors). Check with
`llvm-objdump -d` for 24 comparisons with `#0.0` in CD. Its object shrank
from 46,368 to 46,272 bytes. The other twelve objects and all thirteen
optimized wire modules were byte-identical.

In CD the median of three counter runs fell 1.96% for retired instructions
and 0.70% for cycles. Process time was less conclusive. The ten-round
median rose from 23.40 to 23.51 ms. In 36 further paired rounds the
median change was −0.88% (middle half −1.76 to +0.25%), compared with
−0.24% (−0.96 to +0.53%) for an identical copy of the original. Linking
zero through seven leading NOPs and alternating order for 14 pairs per
placement gave a pooled median of −0.16%. The evidence supports a saving
in instructions and code size. A consistent time saving remains uncertain.

## Guarding a join

Repeat the [short path replay](#short-paths-in-loops) on an M4 Max from
`b9e5801062` with and without [guarded joins](../../coda/graph/README.md#guarded-joins).
In CD, `line` moved two tests in `spread` ahead of the window calculations.
The module stayed at 38,776 bytes and the object at 46,272 bytes.
The other eleven programs and the components control produced identical
optimized modules and objects.

| Program | Before (ms) | After (ms) | Retired | Cycles |
| --- | ---: | ---: | ---: | ---: |
| CD | 23.37 | 22.28 | −5.13% | −3.98% |
| All twelve | 256.84 | 256.08 | −0.48% | −0.56% |

In 36 more paired rounds the median change in CD was −3.83% (middle
half −4.30 to −3.00%). An identical copy of the original gave +0.23%
(−0.96 to +1.56%). Linking zero through seven leading NOPs and alternating
order for 14 pairs per placement gave a lower median at every placement
and −3.78% across all pairs. The twelve-program total changed by −0.49%
(−1.12 to +0.27%) in the 36 rounds, too small to establish a saving for
the suite as a whole.

## Returning before a second window

Repeat the [short path replay](#short-paths-in-loops) on an M4 Max with
the optimizer and AArch64 lowerer from `8694349b87`. Compare the same
input graphs with and without [early returns](../../coda/graph/README.md#early-returns).
In CD, `spread` now checks the first coordinate before computing the
second window. Both inner guards still apply. The module stayed at
38,776 bytes and the object at 46,168 bytes. The other eleven programs
and the components control kept identical modules and objects.

| Program | Before (ms) | After (ms) | Retired | Cycles |
| --- | ---: | ---: | ---: | ---: |
| CD | 22.24 | 21.52 | −3.83% | −4.62% |
| All twelve | 256.03 | 257.28 | −0.33% | +0.52% |

Over 36 additional pairs CD changed by −3.63% (middle half −4.61 to
−2.99%). An identical copy of the original gave +0.13% (−1.04 to +1.03%).
Linking zero through seven leading NOPs and alternating order for 14
pairs at each placement gave −3.68% across all 112 pairs, with a saving
at every placement. The twelve-program change reversed sign to −0.31%
in the 36 pairs. Only CD showed a consistent time saving.

## Longer store runs

Use the [same inputs and checks](#short-paths-in-loops) on an M4 Max
with `5be871fb6f` and the [memory version walk](../../coda/graph/checks.md#what-a-load-knows)
changed. Count `ld64` in the disassembly of `wide bare lanes aarch64`
and bytes in the `aarch64_macos` object. Only two of the twelve objects
changed. The components control was also identical.

| Case | Loads before | Loads after | Bytes before | Bytes after |
| --- | ---: | ---: | ---: | ---: |
| CD | 86 | 80 | 46,128 | 46,056 |
| Havlak | 109 | 65 | 35,472 | 34,976 |

Across 36 pairs, elapsed time changed by +0.11% in CD and +0.19% in
Havlak. Identical copies of the original gave +0.51% and +0.33%.
These timings do not establish a speedup. Over twelve alternating
rounds, median CPU time to optimize all twelve inputs was 1,253 ms
before and 1,252 ms after, including process startup.

To isolate a dependent reload, use one page of flat memory and start
with `cursor = 0`. For each i32 `i` from 0 through 2,499,999, set
`p = (cursor & 255) * 128`, store `cursor + 37` at `p`, then call a
helper with `p + 8` and `i`. Its body stores `i` in each of 16 consecutive
i32 words, with one store per word. Reload `cursor` from `p` and pass
it to the next iteration. Write the final 92,500,000 as four little-endian
bytes. Use the same passes and linker as above. Repeat with the helper
body inside a countdown loop starting at one, which exercises the call
summary before inlining.

Link zero through seven leading AArch64 NOPs. Rotate the running order
after warmup for 14 pairs per placement. Across 112 pairs the median
change was −8.09% for the straight body (8.46 to 7.78 ms) and −5.26%
for the loop (8.21 to 7.80 ms). Both lost the reload at every placement.
With 12 words the straight body already lost it before this change.

## Repeated word stores

Repeat the [dependent reload](#longer-store-runs) on the same M4 Max
with the [AArch64 word run](../../coda/arch/aarch64/README.md) changed
from `cf48a7c994`. Keep the optimized input fixed. Vary the number of
payload words and use either the straight helper or its one-trip loop.
Check the four output bytes on every run. The times include process
startup. The last column gives the median of the 112 paired changes
over eight placements.

| Body | Words | Object bytes saved | Before (ms) | After (ms) | Paired |
| --- | ---: | ---: | ---: | ---: | ---: |
| Straight | 12 | 24 | 6.50 | 4.23 | −35.09% |
| Straight | 16 | 32 | 7.83 | 4.73 | −39.96% |
| Straight | 20 | 40 | 9.16 | 5.25 | −42.86% |
| Loop | 12 | 0 | 6.58 | 6.54 | −0.91% |
| Loop | 16 | 8 | 7.85 | 7.21 | −7.75% |
| Loop | 20 | 16 | 9.16 | 7.89 | −13.82% |

For the straight body with 16 words, the lowerer emits four broadcasts
and four vector stores. Every placement saved time. In the loop the
first twelve addresses are computed before entry. Their stores still
use separate registers, and the twelve-word object stayed identical.
The twelve benchmark programs and the components control also retained
identical objects. The timing benefit here applies to repeated words.

## Addresses computed before a store run

Repeat the [same experiment](#repeated-word-stores) after `05158947e5`,
changing only the AArch64 lowerer. The first twelve addresses in the
loop now share the first sum. With sixteen payload words, the number of
vector stores rose from one to four. The straight helper can include the
header in the run. Its four vectors start at offsets 8, 24, 40 and 56, so each
uses [a byte displacement](../../coda/arch/aarch64/README.md#memory-and-streams).
Counting only groups at multiples of sixteen lost one of the four.

| Body | Words | Object bytes saved | Before (ms) | After (ms) | Paired |
| --- | ---: | ---: | ---: | ---: | ---: |
| Straight | 12 | 4 | 4.66 | 4.69 | +0.44% |
| Straight | 16 | 4 | 5.17 | 5.15 | −0.19% |
| Straight | 20 | 4 | 5.69 | 5.75 | −0.15% |
| Loop | 12 | 64 | 6.97 | 4.65 | −34.13% |
| Loop | 16 | 80 | 7.73 | 5.22 | −32.75% |
| Loop | 20 | 80 | 8.39 | 5.80 | −31.35% |

Every loop placement improved. The straight helper showed no consistent
change across placements. The twelve benchmark programs and the components
control retained identical objects and results.

## Zero stores in a frame

Replay the same optimized [AWFY modules](awfy/README.md) on the Apple
M4 Max after `46f09ee896`. In Storage the temporary array starts at
`room + 4864`. All charges preserve its alignment. Sharing only the
address of the ten zero stores cost 3.09% across 96 pairs. Using the
[frame residue](../../coda/arch/aarch64/README.md#memory-and-streams) also
allows two `stp xzr, xzr` instructions and two scalar stores. This saves
56 object bytes. Havlak saves 76 bytes on shorter runs. The ten other
programs and the components control keep identical objects.

Alternate the original and the change with a second run of the original.
Link each behind zero through seven four-byte NOPs. After one warmup,
rotate and reverse the order for 18 rounds per placement. For each of
the 144 pairs take the percentage change in the counts reported by
`/usr/bin/time -lp` and in elapsed time including startup.

| Program | Instructions | Cycles | Elapsed | Original twice, cycles |
| --- | ---: | ---: | ---: | ---: |
| Storage | −4.51% | −1.95% | −2.01% | −0.30% |
| Havlak | −0.09% | 0.00% | −0.01% | −0.07% |

Storage took fewer cycles at all eight placements. Elapsed time under
concurrent builds varied. Two earlier runs of the same Storage objects
gave −2.59% and +1.08%. The cycle and instruction counts provide stronger
evidence here. Havlak showed no consistent speedup.

## Fixed copies through 48 bytes

On the Apple M4 Max, compare the AArch64 emitter at `5ef2f6c951` with
[byte displacements and vector pairs](../../coda/arch/aarch64/few.lyr).
Keep variable counts and explicit bounds checks on the general path.
Replay the optimized [AWFY modules](awfy/README.md) and the components
control. Only Sieve changes, from 5,924 to 5,940 object bytes.

For the copy loop, start with one page. Set bytes `i = 0..255` to
`(3*i + floor(i/17) + 157) mod 256` and seed `r = 159`. For each of
one million iterations starting at zero, in 32-bit arithmetic,

1. Set `r = 1664525*r + 1013904223` and `s = 32 + (r & 127)`.
2. Store the low byte of the iteration number at `s`. Copy a constant
   number of bytes from `s` to `s + gap` with `mcpy`.
3. Add the final destination byte to a running sum. After the loop,
   write the sum as four little-endian bytes. Check it against a
   snapshot copy on every run.

Use `wide bare lanes aarch64` for the loop. Link behind zero through
five NOPs. After one warmup, shuffle cases and rotate and reverse
the order of the five executables for ten rounds at each placement.
Report median paired changes from the original over 60 pairs using
`/usr/bin/time -lp`. Elapsed time includes startup.

| Case | Gap | Instructions | Cycles | Elapsed | Original twice, cycles |
| --- | ---: | ---: | ---: | ---: | ---: |
| 17 | 512 | −8.45% | −4.46% | −1.08% | −0.28% |
| 33 | 512 | −41.96% | −25.49% | −13.49% | −2.11% |
| 40 | 512 | −42.02% | −26.11% | −12.12% | −1.56% |
| 48 | 512 | −42.03% | −24.44% | −13.13% | −0.27% |
| 40 | 3 | −45.04% | −15.81% | −6.75% | −2.24% |
| 40 | −3 | −41.96% | −13.37% | −8.26% | −1.00% |
| Sieve | | −2.86% | −0.64% | −0.50% | +0.05% |

The 16 and 49 byte controls retained identical objects. Their cycles
varied by +2.05% and −1.58%. Small cycle differences need caution.
For context, lower the same copy loop through the LLVM dialect with
and without MLIR canonicalization, CSE, inlining, SCCP and symbol DCE.
Give both paths an inline `llvm.memmove` with 64-bit end checks and
a trap, then use Clang 23.1.7 at `-O3 -mcpu=apple-m4 -ffp-contract=off`.
At 40 bytes and gap 512 the median cycles in millions were 15.78
originally, 11.62 for the new code, 12.13 for LLVM and 12.14 with
MLIR passes. With gap 3 they were 16.65, 13.75, 13.82 and 13.60.
At 49 bytes and gap 512 the general path still took 14.91 million
cycles against 11.85 and 12.00 for the two controls.

## Covering the middle of a 64-byte copy

Repeat the preceding experiment with the 48-byte limit as the baseline.
At 49 through 64 bytes a pair of integer registers covers the remaining
bytes at offset 32 after the vector pair advances the source. The added
load reuses the source register. The two versions emit identical objects
for the same 13 program inputs, and for the 48 and 65 byte loop controls.
Each affected loop adds 24 object bytes. A single function with seven
copies of every size from 0 through 65 grew from 81,057 to 84,193 bytes
relative to the original 32-byte limit.

| Case | Gap | Instructions | Cycles | Elapsed | Original twice, cycles |
| --- | ---: | ---: | ---: | ---: | ---: |
| 49 | 512 | −38.41% | −13.92% | −5.90% | +0.32% |
| 64 | 512 | −38.41% | −14.24% | −7.97% | −1.99% |
| 49 | 3 | −41.64% | −6.74% | −4.11% | −0.84% |
| 49 | −3 | −38.41% | −6.79% | −3.67% | +0.79% |
| 64 | 3 | −41.64% | −4.43% | −1.27% | −0.46% |
| 64 | −3 | −38.41% | −3.83% | −1.98% | +0.60% |

Use the same-run controls since absolute times drifted between runs.
At 49 bytes and gap 512 the median cycles in millions were 12.77 for
the range routine, 10.95 with the middle pair, 9.70 for LLVM and 9.84
with MLIR passes. LLVM could interleave loads and stores in this loop.
At 64 bytes and gap 3 the corresponding counts were 13.96, 13.32,
14.10 and 14.22. The unchanged controls varied by +1.09% and +1.12%.

## Using the offset registers

Use the same fixed copy loop on the M4 Max with six million iterations,
six placements and sixteen rounds. Compare four runs in each round.
Repeat the 64-byte emitter, pass each allocated offset register straight
to the address addition, and try register-indexed loads and stores for
copies of one piece. Check every sum against the snapshot result.

| Bytes, gap 512 | Instructions, adds | Cycles, adds | Cycles, indexed | Original twice, cycles |
| --- | ---: | ---: | ---: | ---: |
| 1 | −10.12% | −0.17% | +1.24% | −0.07% |
| 2 | −9.63% | −0.20% | +1.74% | −0.06% |
| 4 | −9.62% | +0.21% | +1.80% | +0.06% |
| 8 | −9.63% | +0.05% | +1.50% | +0.32% |
| 16 | −9.63% | −0.22% | +1.66% | +0.16% |

Keep the two address additions. Dropping them too saved more instructions
but increased cycles for every single-piece size. Removing only the moves
saved eight object bytes in each loop and showed no consistent cycle
change. At 40, 49 and 64 bytes the instruction savings were 8.78%, 8.08%
and 8.07%. Sieve used one allocated offset and saved four bytes.

## Keeping a frame across rounds

Replay the Full [AWFY](awfy/) programs from 5471d32952 through
`wide bare lanes aarch64` with and without
[keeping the frame](../../coda/graph/frames.md#one-frame-for-a-loop).
Only Queens and Towers changed. On an M4 Max, link zero through seven
four-byte no-ops ahead of each program to vary its placement. Warm up
once and run eighteen rounds at each placement. Shuffle the placements.
Rotate and reverse the order of the original, the change and another
run of the original. Check the output on every run.

Times include startup. The two times are medians in milliseconds. The
changes are medians of 144 paired ratios per program. The final column
compares cycles on two runs of the same original executable.

| Program | Before | After | Time | Instructions | Cycles | Repeat |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Queens | 14.293 | 12.847 | −9.82% | −17.25% | −12.91% | +0.02% |
| Towers | 14.597 | 13.885 | −4.49% | −2.84% | −6.10% | +0.98% |

Each placement saved cycles, from 8.22% to 15.16% for Queens and from
4.52% to 7.76% for Towers. The Queens object grew from 5,996 to 6,004
bytes. The Towers object stayed at 6,624 bytes.

## Filling the available part of a buffer

Replay the same twelve Full AWFY inputs through the optimizer with
loop frames held, then with the [append rule](../../coda/graph/checks.md#filling-the-available-part-of-a-buffer)
in `ahead`. CD, Havlak and JSON changed. The other nine and the separate
components program had identical Wire output.

Use the same M4 Max, eight placements, warmup and eighteen rounds as
above. Check the output on each launch, including the request file for
JSON. Before and after are medians in milliseconds including startup.
Changes are medians of 144 paired ratios per program. Repeat compares
cycles for two runs of the original executable in the same round.

| Program | Before | After | Time | Instructions | Cycles | Repeat | Object bytes added |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Havlak | 34.379 | 29.181 | −15.05% | −11.26% | −16.59% | +0.10% | 168 |
| JSON | 10.176 | 9.574 | −5.99% | −9.75% | −8.76% | +0.11% | 144 |
| CD | 22.517 | 22.033 | −2.23% | −2.64% | −2.37% | +0.06% | 168 |

All eight placements saved cycles in each program. In a separate
instrumented run of Havlak, the loop appended 7,823,536 words and
took the capacity failure arm 2,466 times. The check for four available
words avoids entering the fill for the shortest spans. Those appends
still pay for the selection of the span and its size test.

## Skipping unread fields

Keep the append rule. Compare the same Full inputs with and without
the [field proof](../../coda/graph/checks.md#unread-fields-between-two-accesses)
in `checks`. The rule removed 78 load instructions in the optimized
Havlak module, 29 in JSON and five in CD. Ten other programs produced
identical Wire. These are static counts. An unread field still needs
a load when only the fault matters and neither bound is known.

Use the same placements and paired rounds as above, including the
same AArch64 emitter from before f4702e3e4a. Repeat compares cycles
for two runs of the original executable. Times include startup.

| Program | Before ms | After ms | Time | Instructions | Cycles | Repeat | Object bytes saved |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Havlak | 29.310 | 28.951 | −1.14% | −1.89% | −1.27% | +0.04% | 444 |
| JSON | 9.673 | 9.702 | +0.42% | +0.01% | +0.77% | +0.38% | 120 |
| CD | 22.114 | 22.115 | −0.09% | −0.03% | +0.06% | +0.09% | 16 |

Only Havlak showed a consistent cycle saving across all eight placements.
In a second run with f4702e3e4a, only CD had different objects, both
32 bytes larger. Havlak again saved 1.89% of instructions and 1.35% of
cycles. The second run had more background load. The CD and JSON cycle
changes of −0.22% and +0.90% were smaller than their repeat differences
of −1.03% and +1.84% in magnitude.

## Guarding a row of words

[Nodes](std/nodes.lyr) evaluates, hashes and checks a graph of 8,192
nodes. Each sweep reads six words per node. [Testing the last index](../../coda/graph/assured.md#adjacent-reads)
saves five comparisons and five pointer reads per complete row in each
of the three loops. The partial row keeps its separate reads. Wire
grew by 220 bytes and the macOS object by 60. The other 31 captured
Full inputs produced identical Wire.

Replay the same `wide bare lanes aarch64` request with both optimizers
and the same `aarch64_macos` lowerer on an M4 Max. Link with `cc`,
preceding the code with zero through seven AArch64 nops. At each
placement, warm up once and run twelve rounds, rotating and reversing
the order. Check every output. Times include startup. Percentages are
medians of paired changes. Repeat compares cycles for two runs of the
original executable.

| Program | Before ms | After ms | Time | Instructions | Cycles | Repeat |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Nodes | 134.052 | 90.013 | −33.31% | −33.19% | −34.07% | −0.59% |

The new executable took less time in all 96 pairs. Median cycle savings
ranged from 30.34% to 35.85% across placements. These sweeps always
read complete rows. Short rows pay for the last comparison before
testing their individual fields.

## One update per pair of blocks

[Shelf](std/shelf.lyr) inserts and removes items in a sorted vector
one million times. In the [AArch64 copy loop](../../coda/arch/aarch64/README.md#wide-accesses-and-ranges),
update each address once per 64 bytes. In both directions the other
32-byte transfer uses a fixed displacement of −32 bytes. For 32
captured Full inputs, only these eight instructions changed in
each object. Each iteration still has the same instruction count.

Lower the same optimized Wire with both `aarch64_macos` executables.
Use the M4 Max and the eight placements above, with one warm and ten
measured rounds per placement. Repeat compares cycles for two runs
of the original executable. Check the output after every launch.

| Program | Before ms | After ms | Time | Instructions | Cycles | Repeat |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Shelf | 229.093 | 223.737 | −2.39% | 0.00% | −2.52% | 0.00% |

Cycles fell by 2.34% to 2.82% across placements. In a separate
four-placement trial, unrolling to 128 bytes while still updating
each address every 32 bytes saved 12.87% of instructions and 0.02%
of cycles. That version also added 104 bytes to the object.
