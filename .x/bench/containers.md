# Containers in place

What the steps of the plan for [containers](../../lyren/std/core.md) changed, each measured
before and after. The other measurements are in [performance.md](performance.md).

## A map in place · 2026-12-26

The [programs of the library probe](std/README.md) on a virtual machine with Linux x86-64
and four processors. Both columns run the same programs. The compiler and the library before
the change are those of `7292008e` with the new maps and the rule of the generator that they
need. Times are the shortest of 9 runs in turn and in brackets the median, with the start of
the process.

| Program | Before (ms) | After (ms) | Bytes before | After |
| --- | ---: | ---: | ---: | ---: |
| `sort` | 249.8 (250.6) | 246.9 (248.1) | 17,920 | 15,892 |
| `stable` | 360.8 (364.4) | 337.2 (342.2) | 16,310 | 14,540 |
| `search` | 422.5 (425.1) | 400.4 (411.0) | 11,926 | 10,666 |
| `sweep` | 111.7 (115.7) | 116.1 (126.5) | 14,563 | 12,940 |
| `tally` | 976.4 (1,124.0) | 733.9 (822.9) | 27,439 | 24,208 |
| `names` | 2,592.1 (2,690.1) | 2,159.8 (2,610.3) | 23,731 | 20,738 |

`names` varies much from run to run. `sweep` runs 13 percent fewer instructions, and the
difference of its times is noise: 39 more runs gave 108.3 and 111.0 ms, with medians of
121.5 and 123.7. Three changes, with what they save:

1. `main` of a generated program [asks for its memory
   itself](../../lyren/generate/entry.lyr). A function did that before, so Coda did not know
   the address, and every function took it and the size as inputs. Now both are numbers in
   the code. That is 15 percent of the instructions of `tally` and of `names`.
2. The [lifter](../../coda/lift/README.md) makes one multiplication of the function that
   multiplies two words in parts of 16 bits. A product of two `u64`s takes 15 instructions
   in place of 38, which is 8 percent of `names`.
3. `hash.text` asks once for the length of a text and not for each byte. That is 6 percent
   of `names`.

One more was tried and left out: Coda forgets at the start of each block which words it has
loaded. A pass that kept them along blocks with one way in saved less than 1 percent of the
instructions of `sort` and nothing in the maps.

## A vec in place · 2026-12-26

The [programs of the library probe](std/README.md) on a virtual machine with Linux x86-64
and four processors. Both columns run the same sources of
[env.std.vec](../../lyren/std/vec.lyr). The compiler before the change is the
one of `6306c1f5` with the two rules of the checker that these sources need, and both
programs come out of the lifter without charges. Times are the shortest of 9 runs in turn
and in brackets the median, with the start of the process.

| Program | Before (ms) | After (ms) | Bytes before | After |
| --- | ---: | ---: | ---: | ---: |
| `sort` | 1,408.7 (1,530.9) | 250.6 (258.3) | 32,713 | 17,901 |
| `stable` | 2,152.5 (2,184.8) | 362.7 (407.6) | 32,975 | 16,291 |
| `search` | 2,297.3 (2,595.6) | 426.4 (556.8) | 16,571 | 11,907 |
| `sweep` | 275.5 (277.3) | 106.0 (107.8) | 24,570 | 14,544 |

Three changes make the difference, in the order of what they save:

1. A local that is only read through its loan stays [a
   variable](../../lyren/generate/pointers.lyr). It had a cell for its place, and each
   comparison made one. This alone halves the time of a sort.
2. Coda [threads jumps](../../coda/graph/README.md) through a block that only asks again
   for the 0 or 1 which the way to it settles, as behind each comparison.
3. An index that the checker proved [reads at once](../../lyren/generate/vecs.md).

With charges, as `lyr build` made its programs until now, `sort`, `search` and `sweep`
took 5 to 8 percent longer. `stable` showed no difference beyond the noise. A program of
the older compiler with charges does not get to the end of three of the four: it ran out
of 1,280 billion instructions of B0. Now a program that Coda compiles counts none.

## A text that grows · 2026-12-26

The machine and the programs of the [library probe](std/README.md) are those of the
sections above. The compiler before is the one of `fb1e8857`. `lines` writes 1,500,000
lines with [`env.std.text.builder`](../../lyren/std/builder.md), 42 MB in the end.
Before, the module had to push byte for byte. The shortest of 9 runs in turn and in
brackets the median, with the start of the process:

| Program | Before (ms) | After (ms) | Bytes before | After |
| --- | ---: | ---: | ---: | ---: |
| `lines` | 332.4 (340.4) | 159.2 (163.9) | 18,784 | 18,955 |
| `sort` | 211.7 (220.5) | 210.9 (229.6) | 15,143 | 15,266 |
| `sweep` | 84.1 (88.9) | 80.9 (83.4) | 12,251 | 12,483 |
| `tally` | 564.1 (673.9) | 574.4 (654.0) | 23,182 | 23,414 |
| `names` | 1,043.5 (1,579.9) | 974.8 (1,762.4) | 19,572 | 19,804 |
| `stable` | 275.2 (283.9) | 288.5 (302.1) | 13,238 | 13,361 |
| `search` | 341.3 (370.6) | 352.6 (362.0) | 11,894 | 12,017 |

`stable` and `search` take 3 to 5 percent longer, in 21 more runs too, although `valgrind`
counts 0.2 and 0.1 percent fewer instructions. The reason is not known. Their loops stand
at other addresses than before.

Four changes make the difference for `lines`:

1. [`vec.append`](../../lyren/generate/vecs.md) asks for the slots of a whole slice
   at once and copies its bytes in one go.
2. Coda turns the loop of the runtime that copies bytes or words into
   [one `copy`](../../coda/lift/README.md). That also serves texts with holes and vecs
   that grow. A text of 23 MB made by `"${made}..."` took 44 ms instead of 54.
3. A `u64` divided by a number of 16 bits or less takes [two divisions of
   words](../../lyren/generate/runtime_integers.lyr) for each word of the quotient, and
   a longer divisor finds its highest bit in 9 steps instead of 31. To write 3,000,000
   numbers behind a text took 695 ms with the old division and 240 with the new one.
4. The [check of UTF-8](../../lyren/generate/runtime_utf8.lyr) takes four octets of ASCII
   in one step. Ten checks of 48 MB of ASCII took 386 ms instead of 476, and of a text
   with other characters 1,156 instead of 1,364.

## A row of texts in place — 2026-12-26

Since `c8410fb7` a `string` owns its text, so a record with one owns something, and a
vec kept each such element in a block of its own. The entry of a map with texts as
keys is one. `valgrind` counted one more load for each look of `names`, which missed the
second cache in 1.2 million of 3 million looks. An element whose only owners are texts now
lies in [the buffer](../../lyren/generate/vecs.md) again.

Linux x86-64, 9 runs in turn, the lowest time and in brackets the median, against
`b347db2d`. `rows` is not in the repository. It sorts 300,000 records of a text and two
numbers and hands 1,000,000 more through a heap.

| Program | Before (ms) | After (ms) | Instructions |
| --- | ---: | ---: | ---: |
| `names` | 894.2 (976.5) | 801.2 (893.2) | 0.99 |
| `rows` | 476.0 (489.8) | 234.0 (243.9) | 0.52 |

In 11 other rounds the `names` from before `c8410fb7` took 897 ms, that of `b347db2d` 991
and the new one 892. `sort`, `stable`, `search` and `sweep` have no such elements and run
the same number of instructions to within 30. `search` took 9 percent longer and `stable`
6, `sort` and `sweep` 2 and 4. The likely reason is that their code stands at other
addresses.

## Vecs in a vec · 2026-12-27

The machine and the way to measure are those of the [library probe](std/README.md).
`groups` puts 3,000,000 numbers under 200,000 keys with
[`hash_map.push`](../../lyren/std/hash_map.md), and `roads` gives 1,000,000 places a
vec each and pushes 6,000,000 neighbors into them. The shortest of 7 runs in turn, all
in one session, and the instructions that `valgrind` counts:

| | `groups` (ms) | Instructions | `roads` (ms) | Instructions |
| --- | ---: | ---: | ---: | ---: |
| As the elements first ran | 694 | 2.22 billion | 1,431 | 2.10 billion |
| With the first buffer in the vec | 599 | 2.16 billion | 1,160 | 1.82 billion |
| Go, `append` to a slice in a map or a slice | 440 | | 563 | |
| Rust, `Vec` in a `HashMap` or a `Vec` | 290 | | 593 | |
| MoonBit, `Array` in a `HashMap` or an `Array` | 434 | | 793 | |

Other work kept the machine busy then. In a quieter hour `roads` went from 1,191 to 975
ms and `groups` from 545 to 513.

A vec is a [block](../../lyren/generate/vecs.md#runtime) of five words, for which
the runtime takes eight, and a second block had the elements. A vec that grows to six
of them took four such blocks, for 1, 2, 4 and 8. Now the three free words are the first
buffer, and the next one has room for eight. So that vec takes two blocks and copies
its elements once. The provider still counts the slots of each capacity.

What is left is one more way to the memory. A vec in a vec is the number of its
block, so a push reads that number, the length in the block and the place of the buffer,
one after another. The other three keep length and address in the outer vec. Elements
of three words would do the same here, but then a loan of an inner vec would be a
place in a buffer that may move.

## A map in order in place · 2026-12-27

[`env.std.sorted_map`](../../lyren/std/sorted_map.md) is a B-tree in three vecs.
The parts of [`spans`](std/README.md) in milliseconds, the shortest of 5 runs or more on
the machine of the library probe:

| | 2,000,000 counts | 166,667 keys out | 1,000,000 next keys | 200,000 sums | 100,000 first keys out |
| --- | ---: | ---: | ---: | ---: | ---: |
| As first written | 632 | 59.8 | 382 | 279 | 21.7 |
| With one numbering of places | 502 | 30.0 | 283 | 223 | 10.0 |
| With the children beside the slots | 444 | 28.2 | 250 | 226 | 8.5 |
| Rust, `BTreeMap` | 268 | 12.7 | 139 | 113 | 2.2 |

With a walk over all keys at the end that is 959 ms in place of 1,379, and 536 for Rust.

1. **One numbering of places.** A `mut` in a call is a number that tells where the value
   lies. That of a cell counted cells, and that of a field or an element counted words of
   the machine from a base on. So each read of a field behind a `mut` asked which of the
   two it had, in a function of its own. Now both count
   [words of the machine](../../lyren/generate/lent_parts.lyr), and a read is one load.
   Only a write that has to drop what was there asks for the difference.
2. **Children beside the slots.** The children of a node were a row that the node named by
   a number, as only inner nodes have any. A search read the node for that number on each
   level. Now the child in front of the item at a slot has the same place in a second
   vec. This takes 64 bytes more for each leaf and saves a load that waits for another.

On the last of these layouts the first change alone takes 6 percent of the instructions,
a fifth of the time of the removals and a third of that of the first keys, and the program
has 42 KB in place of 57.

The checker asked for a new guard after each `nodes[i].count := n;`, although a write of a
number in an element changes no length.
[It keeps the guard](../../lyren/elaborate/vecs.md#proofs-about-a-length) now, as it did
for `nodes[i] := x;`.

What is left is the loop that compares the key with one item after the other. See
[what is left](../../lyren/std/core.md#speed) of the plan.

## Items that move · 2026-12-27

[`shelf`](std/README.md) keeps 2,000 records of 8 bytes in order while a million go in and a
million come out, each somewhere in the row. So it moves 16 GB in pieces of 8 KB, up by one
record or down by one. In milliseconds, the shortest of 9 runs:

| | `shelf` |
| --- | ---: |
| `insert` and `remove` that let neighbors trade places, one after another | 3,990 |
| With `vec.turn` of the prelude, whose runtime moves four bytes a turn | 3,030 |
| With one `copy` of Coda for each such loop, also for one that goes backward | 2,720 |
| With lines of 32 bytes in that `copy` | 326 |
| Go | 307 |
| Rust | 116 |
| MoonBit | 2,060 |

1. **A turn.** A library can only let two items trade places, so an item that goes to the
   front of 1,000 others made 1,000 trades with a check for each. `vec.turn` lets
   [two parts trade places](../../lyren/.x/spec/43-operations.md#one-interface-explicit-storage)
   at once. `rotate`, `insert`, `remove` and the merges of `sort` use it.
2. **Copies that go backward.** The [lifter](../../coda/lift/README.md) knew a loop that
   copies from the first byte on, and an item that goes in moves the others from the last one
   on. It knows both now, so a text that takes in another one at its front has the `copy`
   too.
3. **Lines.** `copy` left all ranges of more than 128 bytes to `rep movsb`. The processor of
   the probe does 8 KB with it in 45 ns, but in 2,061 if the target stands less than 64 bytes
   in front of the source, which is where the others go when an item comes out. Lines
   [take 155](../../coda/arch/x64/README.md#wide-accesses-and-ranges) wherever it stands.

`split_off` and `extend` first moved one item after another, 1,000 ms for 100,000 times 1,000
records there and back. `vec.pour` asks for the slots once and copies one block. That takes
13 ms, and Rust takes 15.

The other programs moved less. `stable` went from 232 ms to 188 and `letters` from 196 to 172,
and the rest is where it was.

What is left is the width of a line. The memory moves of Go and Rust ask the processor what
it has and go in lines of 256 bits or more, three times as fast as those of 128. An x86-64
program of Coda asks for nothing that its first processors did not have.

## Adjacent runs

On 30 December 2026 we timed `dedup` with the index of the last item kept.
The same comparison handles items before and after the first repeat in
the vec. The [sweep](std/sweep.lyr) printed `1996281 3225504647`
before and after. Both executables took 33,896 bytes.

The same Coda build at `1ecdcc14fe` on Apple M5, macOS 26.6.2, compiled
both versions with `lyr build --dialect full`. Only the library changed.
Each series ran two warmups, then alternated which process started first.
The table gives whole-process medians and ranges in milliseconds. The
last column gives median retired instructions in millions from separate
`/usr/bin/time -l` runs. Each pair printed the same bytes.

| Input | Before (ms) | After (ms) | Instructions before → after (M) |
| --- | ---: | ---: | ---: |
| `sweep` | 24.71 (21.53–109.03) | 24.14 (20.74–220.03) | 296.7 → 292.7 |
| `n` | 11.79 (10.05–18.55) | 11.81 (9.97–37.22) | 149.6 → 149.9 |
| `n >> 1` | 11.35 (9.87–19.42) | 11.58 (9.63–26.44) | 154.4 → 145.2 |
| `n >> 3` | 10.83 (8.72–56.50) | 10.08 (8.68–19.80) | 137.2 → 126.2 |
| `1` | 9.61 (8.24–18.85) | 9.06 (7.87–18.82) | 125.8 → 113.7 |

For the other four inputs, replace `seed >> 22` in `fill` with the expression
shown and omit both calls to `retain`, the reversal and the rotation.
Keep the three million pushes, `dedup`, the length and the checksum.

Two series rotated through all five inputs for 31 and 41 pairs each, with
9 and 11 counter pairs. A third ran only `sweep` for 81 pairs with 15 counter
pairs. The new loop finished sooner in 108 of 153 pairs on `sweep`. The
three median changes were +3.2%, −0.7% and −2.4%. The clearest savings
came with long runs. Runs of two took 2% longer despite fewer instructions.

## Short vecs

On 30 December 2026 the [library probe](std/README.md#the-cost-of-growing-a-short-vec)
ran five programs on an Apple M5 with macOS 26.6.2, one process at a time.
Lyren at `e58dbcb7f4` with these cases built all five through Coda with
`lyr build --dialect full`. The local Rust ports used rustc 1.100.0 with
`-O`. Both sides printed the same first line on every run.

After two warmups, each of 15 rounds started at the next program and
alternated which language ran first for each pair. Times include process
startup. The table gives the median and range in milliseconds. The last
column gives the median instructions retired by Lyren in millions from
seven separate runs with `/usr/bin/time -l`.

| Program | Lyren (ms) | Rust (ms) | Lyren (M) |
| --- | ---: | ---: | ---: |
| `lines` | 37.5 (35.6–73.6) | 38.5 (35.6–78.1) | 569 |
| `fresh` | 43.3 (40.6–69.4) | 77.1 (71.7–131.2) | 1,095 |
| `reuse` | 23.6 (21.0–44.9) | 13.5 (10.9–24.3) | 481 |
| `search` | 148.1 (142.9–310.0) | 24.7 (23.4–46.7) | 500 |
| `sweep` | 24.7 (23.8–38.7) | 18.9 (16.6–26.1) | 298 |

Keeping the capacity of one vec saved 46% of the median time in Lyren.
Both programs reached a median peak RSS of 1,408 KiB. A million new vecs
do not need to be live at once. The Rust ports used a common function for
one batch with inlining disabled, a new `Vec` or `clear`, and 16 pushes
without a reservation.

## Multiplication in a fold on AArch64

Each batch in [reuse](std/batches.lyr) folds the words with `31 * h + x`.
For a multiplier of `2^k - 1` the [lowerer](../../coda/arch/aarch64/forms.lyr)
can shift by k and subtract the original word. Both operations keep the
low bits of the same width. The [model cases](../../tests/compiler/coda/graph/modules/low_ones_products.coda)
cover both operand orders, overflow, the full mask and nearby multipliers.

On an Apple M5 with macOS 26.6.2, compare `94b14f171a` with the same sources
and this lowering. Boot each revision and build each [program](std/README.md)
with `lyr build --dialect full`. The output matched on every run. After two
warmups, 21 pairs alternated which executable ran first. Times are medians
and ranges in ms including startup. The last column gives median cycles in
millions from seven separate pairs with `/usr/bin/time -l`.

| Program | Before | After | Cycles (M) |
| --- | ---: | ---: | ---: |
| `reuse` | 19.38 (18.95–19.96) | 16.04 (15.58–21.20) | 77.9 → 63.0 |
| `fresh` | 39.19 (37.56–67.70) | 38.21 (34.56–45.46) | 161.7 → 157.1 |
| `sweep` | 21.64 (21.14–32.33) | 21.23 (20.78–25.19) | 87.0 → 85.1 |

The shift and subtraction cost an extra instruction when the multiplier
already had a register. On `reuse` the median instruction count rose from
480.1 to 495.1 million. Each step depends on the previous result, and the
shorter time here need not carry over to independent products.

## A partition without a guess

`vec.sort_unstable` scanned from both ends and stopped at each item that was
on the wrong side. On items in no order a processor guesses such a stop
wrong about every second time. The new partition trades at every step and
only its position depends on the answer.

On 30 December 2026 `d1edc38f` was compared with the new partition on a
virtual machine with Linux x86-64, an Intel Xeon at 2.10 GHz and four
processors. Each driver built its programs through Coda with
`lyr build --dialect full`. Both sides ran in turn, nine times for `sort`
and `groups` and five times for the others. Times are the shortest and in
brackets the median, in ms, with the start of the process. `sort` and
`groups` are the [library probes](std/README.md). The others sort
1,000,000 `u32`, or 300,000 records of 32 bytes in the last row.

| Items | Before | After |
| --- | ---: | ---: |
| `sort` | 112.6 (113.2) | 45.3 (46.0) |
| `groups` | 302.8 (317.8) | 301.4 (309.5) |
| in no order | 104.2 (114.7) | 47.7 (49.0) |
| of two kinds | 26.1 (33.5) | 12.7 (13.5) |
| of 16 kinds | 37.9 (47.5) | 11.3 (11.9) |
| of 1,000 kinds | 63.7 (76.5) | 21.4 (21.8) |
| rising again and again | 47.4 (48.1) | 22.1 (23.2) |
| up to the middle and down again | 40.2 (40.7) | 29.1 (35.9) |
| in order, but the first one stands last | 27.3 (29.2) | 30.3 (31.0) |
| nearly in order | 29.6 (30.2) | 31.3 (32.6) |
| records of 32 bytes in no order | 46.7 (47.6) | 46.3 (57.9) |

Where the old scans guessed well the new one gains nothing, and the trades it
makes for every item cost up to 11% on nearly sorted `u32`. The times of the
records spread too far to tell a difference.
