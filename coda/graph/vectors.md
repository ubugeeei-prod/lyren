# Vectors

[Coda graphs](README.md)

`v128` is a 128-bit vector whose lane shape is specified per operation (subset of [F5](../.x/spec/vectors.md)). Supported by verifier, interpreter, passes, [WebAssembly](#in-webassembly), and [x86-64 / aarch64](#on-x86-64-and-aarch64); [other backends](#the-other-tools) do not yet support it.

```text
coda 2 {
  memory 1
  export @sum
  @sum(%0: i32, %1: f32) → f32 {
  ^0:
    %2 := ld128 [%0]
    %3 := splat.f32 %1
    %4 := vmul.f32 %2, %3
    %5 := shuffle [8, 9, 10, 11, 12, 13, 14, 15, 0, 1, 2, 3, 4, 5, 6, 7], %4, %4
    %6 := vadd.f32 %4, %5
    %7 := lane.f32 %6[0]
    %8 := lane.f32 %6[1]
    %9 := %7 +. %8
    ← %9
  }
}
```

## Instructions

Shapes `L`: `i8` (16), `i16` (8), `i32` (4) use `i32` scalars (zero-extended on extract, low bits on insert); `i64` (2) uses `i64`; `f32` (4), `f64` (2) use floats. Lane `0` is lowest bits / lowest address. Masks are all-ones or all-zeros per lane (no distinct type).

| Instruction / Action | Semantics | Shapes `L` |
| --- | --- | --- |
| `v128(a, b, c, d)` | Literal from 4×32-bit words (lowest first) | – |
| `splat.L a` / `lane.L v[k]` / `set_lane.L v[k], a` | Broadcast / extract / replace lane `k` | All |
| `shuffle [k0..k15], v, w` | 16 byte indices in `0..31` across `v` then `w` | – |
| `vadd.L`, `vsub.L`, `vmul.L` | Lane-wise `+`, `-`, `×` (int or float) | All |
| `vdiv.L`, `vsqrt.L`, `vfmin.L`, `vfmax.L` | Float `÷.`, `√`; `vfmin`/`vfmax` return `w` if `w < v` (or `v < w`) else `v` (preserves `v` on NaN or `±0`, unlike IEEE min) | Floats |
| `vand`, `vor`, `vxor`, `vselect m, v, w` | Bitwise ops; `vselect` picks bit from `v` where `m == 1` else `w` | – |
| `vshl.L v, b`, `vshr_u.L`, `vshr_s.L` | Shift lanes by `i32` `b mod lane_width` | Ints |
| `veq.L`, `vlt_u.L`, `vlt_s.L` / `vfeq.L`, `vflt.L`, `vfle.L` | Lane-wise comparison returning mask (float NaN → zeros) | Ints / Floats |
| `vbits.L v` | `i32` whose bit `i` is MSB of lane `i` | All |
| `ld128 [a]` / `st128 [a], v` | Unaligned 16-byte load / store (only vector ops that can trap) | – |

Each lane matches [scalar semantics](README.md#instructions) and [canonical NaN](floats.md#instructions). Functions, blocks, and [references](references.md) allow `v128`; exports and [imports](imports.md) forbid it (`T4` invalid shape or vector import; `T5`/`D6` bad lane/byte/shape; `G2` type mismatch; `G13@exports.NAME` vector export).

## Steps of SHA-256

Processors have instructions for parts of [FIPS 180-4](https://csrc.nist.gov/pubs/fips/180-4/upd1/final).
Here they have the same meaning on every machine, and [hashing.lyr](hashing.lyr) computes them. Only a
function for [such a processor](features.md#steps-of-sha-256) may have one. `a` to `h` are
the words of the state, `W` those of the message, and lane 0 stands first:

| Instruction | Inputs | Result |
| --- | --- | --- |
| `sha256_two x, y, k` | `(h, g, d, c)`, `(f, e, b, a)`, `W + K` of two rounds in lanes 0 and 1 | `(f, e, b, a)` two rounds later. `y` is `(h, g, d, c)` then |
| `sha256_abcd x, y, k` | `(a, b, c, d)`, `(e, f, g, h)`, `W + K` of four rounds | `(a, b, c, d)` four rounds later |
| `sha256_efgh x, y, k` | `(e, f, g, h)`, `(a, b, c, d)`, the same | `(e, f, g, h)` four rounds later |
| `sha256_mix x, y` | `W0` to `W3`, `W4` to `W7` | `W[i] + σ0(W[i + 1])` for `i` from 0 to 3 |
| `sha256_next x, y, z` | What `sha256_mix` gives, `W8` to `W11`, `W12` to `W15` | `W16` to `W19` |

[sha256.coda](../../tests/compiler/coda/graph/modules/sha256.coda) has a whole block for both kinds of
processors. It adds no constant and no padding by itself: Coda has the steps and no hash.

## In the interpreter

Frames allocate 8 bytes/value, storing upper vector halves past frame end—reducing the [pages with storage](README.md#run-a-module) by 6 to 294. [vectors.lyr](vectors.lyr) lowers to [number.lyr](number.lyr) and [floats.lyr](floats.lyr) with step costs: `v128`/`ld128`/`st128` = 1; `splat`/`lane`/`set_lane` = 2; `shuffle` = 5; `vand`/`vor`/`vxor` = 9; `vselect` = 13; `vdiv`/`vsqrt` = `1 + 9×lanes`; others = `1 + 3×lanes`.

## In the passes

`fold` removes a shuffle that [undoes](undone.lyr) one or two others. `share` CSEs identical vector ops (including shape/lane/shuffle); `dead` removes unused ones; inlining handles them normally; only [`abreast`](#loops-in-lanes) and [`across`](#loops-around-others) introduce vectors (enabled via `all lanes` or `bare lanes`, not plain `all`).

### Straight-line packs

When no loop takes a vector plan or [ordered fold](#ordered-word-folds), [slp.lyr](slp.lyr) packs 4-store `st32` runs in one block (1 reported change per pack or loop):
- Each lane copies or applies the same `+`/`-`/`×`/`&`/`|`/`⊕` to a loaded word and either a second load or shared scalar (`splat.i32`), at literal addresses `+0, +4, +8, +12` (first address checked against last valid 16-byte start even at 65,536 pages; with addresses of 64 bits the upper half has to be 0, and all below 4 GiB is inside).
- Emits `ld128`(s) + op + `st128` at the final store when: each load and computed result has exactly 1 [use](regroup.lyr) across the function; no other loads, traps, calls, or effects intervene; and each input `x` vs output `y` satisfies `y ≤ x` or `y - x ≥ 16` (rejecting any forward overlap).
- [Suite 52](../../tests/compiler/coda/graph/forwarding.txt) checks [slp.coda](../../tests/compiler/coda/graph/modules/slp.coda) → [slp_less.coda](../../tests/compiler/coda/graph/modules/slp_less.coda), [slp_edges.coda](../../tests/compiler/coda/graph/modules/slp_edges.coda), and [vector_loops.txt](../../tests/compiler/coda/graph/vector_loops.txt): `abreast dead` cut `340 → 210` cells, `all lanes` cut Wasm `438 → 313` B. On 64-word `aarch64_macos` loops (490561 + 3653i, odd factors `524289..3`, Apple M4 Max, median of 32 runs): `4.57 → 3.64 ms` (mul), `4.35 → 3.65 ms` (add).

### Loops in lanes

[abreast.lyr](abreast.lyr) + [lanewise.lyr](lanewise.lyr) vectorize 2-block counted loops (header counts as in [`ahead`](checks.md#checks-in-front-of-a-loop); all header inputs step by literals or are [totals](#totals); all accesses are `ld32`/`st32` or `ld64`/`st64` advancing by exact width, or reads of [one field of a record](#a-field-of-each-record); allowed body ops: `+.`/`-.`/`×.`/`÷.`/`√`/`bits`/`fbits` or `+`/`-`/`×`(no `i64`)/`&`/`|`/`⊕`; no `div`/`rem` even if unused; skipped at 65,536 pages where wrap differs from vector trap). Skipped if [entry distance](checks.md#short-loops) rules out minimum trips (e.g., `n & 7 < 8`). Emits 4 blocks, or 5 with totals, before falling back to the scalar loop:
1. **First:** Checks trips `≥ 8 + floor(alias_tests / 2)`.
2. **Second:** Runs runtime alias checks and splats loop-invariant operands.
3. **Head / Turn:** Vector loop using `ld128`/`vmul`/etc. (stores flush before next load or block end for batched [NaN checks](#one-nan); trapping runs may differ in written bytes).

**Static dependence analysis** (for any pair with a store, checking whether the later access lies `1..15` bytes above the earlier; `0` and `≥ 16` are safe because stores emit in-order within a round):
- Tracks per-stream [affine forms](bounds.md#scalar-evolution) (substituting single-entry arguments; keeping original forms across multi-edge switches) and a second scale-[projected](affine.lyr) form (16×10 B in [across.lyr](across.lyr) latch scratch; accepts constant gap if original difference leaves 2 terms: [scaled starts](../../tests/compiler/coda/graph/dependences.md#scaled-starts)). Bitwise bases refine via [nested masks](../../tests/compiler/coda/graph/dependences.md#nested-masks) (`r + t*j` → `m*r + p` step `m*t`, keeping original value IDs).
- **Entry arcs & strides ([affine_gaps.lyr](affine_gaps.lyr)):** Tests each order separately on [entry arcs](checks.md#short-loops) (2 words/stream in 128 B pending-store scratch: [bounded addresses](../../tests/compiler/coda/graph/loops.md#bounded-addresses)). Independent arcs ([independent strides](../../tests/compiler/coda/graph/loops.md#independent-strides)) check whether the wider progression hits `j*n .. j*n + 14` via Euclidean remainder reduction ([finite strides](../../tests/compiler/coda/graph/dependences.md#finite-strides)). Single-variable differences ([relative gaps](../../tests/compiler/coda/graph/loops.md#relative-gaps), [masked bases](../../tests/compiler/coda/graph/loops.md#masked-bases), [address steps](../../tests/compiler/coda/graph/loops.md#address-steps), [strided gaps](../../tests/compiler/coda/graph/loops.md#strided-gaps)) test `(last - 1) % stride < 15`; full-word arcs probe `0..14` via odd modular [inverse](bounds.lyr) in ≤ 15 steps ([wrapped gaps](../../tests/compiler/coda/graph/loops.md#wrapped-gaps)).
- **Shifted residues & equality:** Shifts unsafe distances to `0..14` (one-way: `-1`) or `0..30` (both orders: `+15`) and checks [residue](bit_facts.lyr) mod `gcd_pow2(scales)` (e.g., `4x` vs `20x` gives `16x`, min `15` clears both). Both-order tests allow `0` only if residue admits `15` (`max == 2^32 - 1`) and index range reaches `0` ([equal starts](../../tests/compiler/coda/graph/dependences.md#equal-starts)). If [confined](bounds.lyr) proves every shifted gap lies in `0..cap` (excluding `0` for two-way), keeps loop scalar ([unavoidable dependences](../../tests/compiler/coda/graph/loops.md#unavoidable-dependences)).
- **Test deduplication:** Normalizes `(bases, coeffs, offset)` up to sign in a 64 B hash table in [abreast.lyr](abreast.lyr) (merging opposite single-way tests into one two-way test; up to 40 distinct tests, then stays scalar).
- When [cloning](fast.lyr), [rings.lyr](rings.lyr) forgets only prior-loop values (and first-round addresses) so later loops still see outer definitions.

### Totals

[totals.lyr](totals.lyr) finds up to four totals, as `s` in `s = s + x`. A total starts with any `i32` or `i64` as wide as the accesses. Each round puts lane values or shared ones into it by one operation: `+` and `-`, `&`, `|` or `⊕`. These give the same word in any order, also when they wrap. So each lane starts with the word that changes nothing (`0`, or all ones for `&`), and a fifth block joins them behind the vector loop:

```text
rest (i, t):   jump h (i, s + lane.i32 t[0] + … + lane.i32 t[3])
```

- `s - x` takes away from the lanes, and `rest` adds them up. `x - s` turns the sign of `s` in each round, so the loop stays.
- Only operations on a total may read it inside the loop, and a round hands on just what it put into the same total. A store of the running sum, an address made of it, `s + s`, `31 * s + x`, two operations in one total and two totals that change places keep the loop scalar.
- The scalar loop goes on with the joined total, so blocks behind it and values that the first block makes of the total need no change. A loop that only reads needs no store and no overlap test.
- A float sum keeps its order and stays scalar.
- A product of all words stays scalar, too. Each vector waits for the one before it, and SSE2 has no product of `i32` lanes. With it, 200,000 passes over 4,096 words took twice as long on x86-64 (598 → 1,187 ms). A product inside of a sum, as in `s + x × y`, does go into lanes.
- [rings.lyr](rings.lyr) knows a scalar loop behind such a block by the `lane` at its start, so a second `abreast` leaves it alone.
- Copies for a [target](#target-profiles) put one vector after the other into the same total. A loop with a total has no 256-bit pairs yet.

[lane_totals.coda](../../tests/compiler/coda/graph/modules/lane_totals.coda) → [lane_totals_less.coda](../../tests/compiler/coda/graph/modules/lane_totals_less.coda) has nine loops that change, and [lane_totals_kept.coda](../../tests/compiler/coda/graph/modules/lane_totals_kept.coda) has twelve that must not. [vector_loops.txt](../../tests/compiler/coda/graph/vector_loops.txt) runs them with no rounds, around the least number of rounds, with each length of the tail, and up to the last word of the memory and past it.

### A field of each record

`xs[4 * i + 2]` goes on by sixteen bytes in each round and reads four of them. If all accesses
of a loop step by two or by four words (two with `i64`), and the loop only puts what it reads
into [totals](#totals), [records.lyr](records.lyr) takes it:

- A vector starts at the field, so it has the field at lane 0 and at each second lane with two
  words in a record. The lanes between them compute along, which nobody can tell since no
  operation there traps. The last block joins only the lanes of the field. So there is no
  shuffle, and a vector holds one record of four words or two of two.
- The step of a record and that of a vector are two numbers. A turn has eight records in four
  or eight vectors, sixteen bytes from each to the next, and the index goes on by eight.
- Each vector would wait for the total of the one before it. So a turn starts with the word
  that changes nothing, puts its own vectors together and then adds them to the total.
- The last vector ends where the field of one record more would start, and the memory can end
  in front of that. So a turn needs nine rounds that are left. The scalar loop reads the ninth,
  so all bytes of the turn lie between two that the loop reads in any case.
- A loop with a store stays, since a vector would write the other fields. So does one with two
  different steps, with a body of more than 180 bytes, or in a module with threads, which could
  write a word that only the vector reads.

With fewer than sixteen rounds the scalar loop runs, which costs about 8 instructions for the
question on x86-64. With 16 a call takes 82 instead of 90 for a sum of pairs, and with 100
rounds 240 instead of 510 (counted in QEMU).

| [#10889](https://github.com/lyren-lang/lyren/issues/10889) | Before | After |
| --- | ---: | ---: |
| Instructions on x86-64, in QEMU | 624.8 M | 346.7 M |

In [fields.coda](../../tests/compiler/coda/graph/modules/fields.coda) eight loops change and
seven must not. [vector_loops.txt](../../tests/compiler/coda/graph/vector_loops.txt) runs them
around each number of rounds above, up to the last word of the memory and past it.

### Independent integer sums on AArch64

[partial_sums.lyr](partial_sums.lyr) recognizes a loop
with two carried words, an index increasing by one up to an invariant
unsigned exclusive bound and an `i32` sum of one unsigned `ld8`,
`ld16` or `ld32`. The address advances by the access width, or by
eight bytes for a word load.
The latch may contain only the one load and non-trapping arithmetic.
Other loops still go through the general checks. Full 4 GiB memories
keep their scalar behavior at the wrap boundary.

Each vector turn sums 64 bytes of data. Enter only for `i < end`.
For contiguous loads also require `end - i >= 64 / width`.

- Four word vectors feed four independent accumulators.
- For bytes, mask with `0x00ff00ff` and add the logical high byte of
  each halfword. Repeat with `0xffff` and the high halfword. The pair
  fits in 16 bits and the group of four fits in 32. Apple silicon can
  use a [dot product with ones](../arch/aarch64/README.md#floats-and-vectors).
- For halfwords, interleave the low and high halves of each load with
  zeros. Eight accumulators allow separate `uaddw` and `uaddw2`.
- For every other word, require **at least 17** remaining iterations.
  Four pairs of 16-byte loads each keep the even words (`uzp1`). A turn
  advances 16 indices over 128 bytes. With exactly 16 words the last
  required load can end at byte 123, so fetching through byte 127 could
  trap. With 17 words the next original load at 128 must also succeed
  or the scalar loop would have trapped without intervening effects.

Combine the vectors as a tree modulo 2^32, add the seed once and resume
the original loop at the first unconsumed index.

A pass group containing `vec_a64` has 1024 extra bytes in its growth
budget, once per group and within the existing hard limit. Check
[the example](../../tests/compiler/coda/graph/modules/partial_sums.coda)
with `write vec_a64` and `write vec_a64 vec_a64`. The two outputs
agree. [Boundary cases](../../tests/compiler/coda/graph/vector_loops.txt)
cover unaligned starts, exact turns, wrap in the sum and traps.

### Target profiles

Appending a target to `all lanes` or `bare lanes` substitutes [plan](fusion.md#when-to-keep-a-map-separate) + target pass for `fuse` + `abreast`, and on x64 and AArch64 also [`seek_x64` or `seek_a64`](reduction.md#sixteen-bytes-in-a-vector) for `seek` (preserved across resumed requests and [memo](memo.md); [program.lyr](../../lyren/cli/program.lyr) uses `bare lanes aarch64` on macOS and `all lanes x64` on Linux):

| Target | Pass | Pressure budget | Max vectors/test |
| --- | --- | ---: | ---: |
| `aarch64` | `vec_a64` | 20 | 2 |
| `x64` | `vec_x64` | 10 | 2 |
| `wasm` | `vec_wasm` | 20 | 4 |

- **256-bit AVX2 pairing (`vec_x64`):** For single-stream `x64.avx2` functions, [tiles.lyr](tiles.lyr) prices 2 adjacent halves (even for dynamic lengths since entry checks `≥ 8`), emitting paired loads → paired ops → paired stores in [lanewise.lyr](lanewise.lyr) so [x64 AVX2](../arch/x64/README.md#avx2) fuses them (never reordered across distinct streams; see [lane_widths.coda](../../tests/compiler/coda/graph/modules/lane_widths.coda)).
- **Multi-vector unrolling:** Priced by [tiles.lyr](tiles.lyr) for known counts `≤ 65,535`, ≤ 2 header inputs, blocks `≤ 96` B, no alias tests (pressure = inputs + streams + `body/12`; ties favor fewer copies; addresses offset `+16` per copy; stores flush before next load group). Checked by [Suite 52](../../tests/compiler/coda/graph/forwarding.txt) on [scheduling.coda](../../tests/compiler/coda/graph/modules/scheduling.coda) → [scheduling_less.coda](../../tests/compiler/coda/graph/modules/scheduling_less.coda) (`update`: 4, `walk`: 2 + 3 scalar, `vary`: 1). On 64-word in-place mul, 2 vectors/test won on M4 Max and 4 won in V8.

### Ordered word folds

When no loop takes a vector plan, `vec_a64` and `vec_x64` try one
[ordered fold](ordered.lyr) before straight-line packs. It keeps scalar
loads in program order. The accumulator need not be associative. Each
step applies the same affine map with a different constant term. For two
consecutive words `x` and `y`, compute

```
(a * m + x) * m + y = a * (m * m) + (x * m + y)    modulo 2^32
```

Compute the square in the compiler. The part depending on the two
words can run independently of the incoming accumulator. This works
for even and odd multipliers, including a square that wraps to zero.

The two header arguments are the accumulator and the index. Require
only literals and the unsigned test `i < limit`. The true arm must
consist of the six operations for `a * m + ld32[base + i * 4]` and
`i + 1`, literals and the jump back. Require a literal multiplier
and a base and limit that are literal or defined strictly above the
header. The exact count excludes stray reads, charges and writes.
The lane pass already excludes full memory.

#### Groups in each turn

For `vec_a64` redirect just the nonempty arm to three new blocks. The original
test proves that `limit - i` is exact even for nonzero starts. Below
four words take the original body. Otherwise fold four and either
return to the header or continue to the full width when enough words
remain. No index step wraps. Addresses still wrap as words, and no
load reads past its original four bytes, even at an unaligned base.
The first test stays in place for empty runs.

The 16-word plan adds 288 cells plus at most three for a literal base.
Use it for functions of at least 582 graph bytes. For smaller functions
use eight words (176 cells plus at most three). This depends only on
the function in the [memo key](memo.md). The normal growth and verifier
checks still apply. A single threshold of eight made seven-word runs
slower on an M4 Max. Giving four words their own path avoided that
cost. See the [two widths and boundary cases](../../tests/compiler/coda/graph/README.md#ordered-word-folds).

In [batches](../../.x/bench/std/batches.lyr), comparing the same
`bare lanes aarch64` inputs after [inlining](embed.md#leaf-loops),
the fresh and reused cases took 8.98% and 19.32% less time on that
machine. These are medians of paired changes over eight placements
and ten repetitions, including startup. Sort and Sweep retired fewer
instructions but their elapsed changes were within 0.2%. Each of
the four objects grew by 196 bytes.

#### A loop in front

`vec_x64` leaves the loop as it is and puts three blocks in front of it.
The first asks whether `limit - i` is at least 32 words. A shorter run
goes on with the old loop, so it pays for this one test. Behind the limit
the difference says nothing, so the second block asks `i <u limit`. The
third is a loop that folds eight words in each turn, as two fours:

```
a * m^4 + ((x * m + y) * m^2 + (z * m + w))    modulo 2^32
```

At least eight words are left at the start of each turn, so the index
does not wrap and `limit - i` stays exact. The old loop takes the last
words. A second pass sees that a loop of one block leads to it with its
last words, and leaves it alone. A literal limit below 32 gets no new
loop. The plan adds 210 cells plus at most nine for a literal base and
limit. A pass group containing `vec_x64` has 512 extra bytes in its growth
budget for it, so [a small module](../../tests/compiler/coda/graph/modules/ordered_after.coda)
gets the plan too.

The first comparison is signed. It only misses runs of 2^31 words or more,
which the old loop can do as well. [rare.lyr](../machine/rare.lyr) takes a
signed comparison with a literal as unlikely and writes the two blocks
behind the function, so a short run falls into the old loop without a jump.

One multiply-add for four words depends on the accumulator. One for
two words halves the time for a multiplier of 31 and does nothing for
5, where `lea` already makes the product in one cycle. The measurements
are from one Intel Xeon (Cascade Lake, 2.8 GHz), whole programs on the
same words, as the shortest of seven interleaved runs. They include where
[loops.lyr](../arch/x64/README.md#loops) places the old loop:

| Multiplier | Words in a run | Before, ns per run | After | Change |
| ---: | ---: | ---: | ---: | ---: |
| 31 | 1, 2, 3, 4, 6, 8, 12, 15, 16, 24, 31 | 1.24 to 37.6 | same | within 0.3% |
| 31 | 32 | 38.8 | 9.8 | -75% |
| 31 | 4,096 | 4,975 | 1,263 | -75% |
| 5 | 32 | 19.5 | 9.8 | -49% |
| 5 | 4,096 | 2,495 | 1,258 | -50% |
| 2 | 32 | 11.7 | 6.7 | -42% |
| 2 | 4,096 | 1,842 | 793 | -57% |
| 4, 8 | 32 | 11.7 | 7.0 | -40% |
| 4, 8 | 4,096 | 1,848 | 803 | -57% |
| 16 | 32 | 19.5 | 7.5 | -62% |
| 16 | 4,096 | 2,494 | 960 | -61% |

The test in front costs about one cycle where nothing hides it. For
2, 4, 5, 8 and 16 a run of one word takes 0.94 ns and not 0.63, and one of
four words 3.4 ns and not 2.6. With 5 and 16 every other length up to 31
takes the same time within 1%. With 2, 4 and 8 a run of 3 words takes 10%
less, one of 6 words 12% more, and any other at most 6% more.

Where the length changes at random from run to run, the time is mostly that
of a branch that was predicted wrong:

| Words in a run | 31 | 2 | 4 | 8 | 5 | 16 |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 0 to 3 | +4% | +6% | +6% | +6% | +3% | +5% |
| 0 to 7 | +4% | +6% | +6% | +6% | +5% | +5% |
| 0 to 12 | +1% | +1% | +1% | +2% | +1% | +1% |
| 0 to 16 | +1% | 0% | 0% | 0% | -1% | 0% |
| 0 to 20 | +3% | +2% | +1% | +2% | +4% | +4% |
| 0 to 24 | +1% | 0% | +1% | 0% | 0% | 0% |
| 0 to 32 | -2% | -1% | -1% | -1% | 0% | -2% |
| 0 to 40 | -14% | -1% | 0% | 0% | 0% | 0% |
| 0 to 48 | -21% | +2% | +5% | +5% | +2% | +4% |
| 0 to 64 | -33% | -1% | +2% | +2% | -5% | +4% |

The new loop could start at 16 or 24 words. Then lengths of 16 to 31 that
do not change gain as much as longer ones, but random lengths around
the limit lose more than they gain: from 16 words on, 0 to 24 took 7% to
9% longer for 31, 2 and 5, and from 24 on, 0 to 40 took 5% to 6% longer
for 2 and 5. Asking in each turn, as `vec_a64` does, took 11% to 24%
longer on this processor for random lengths up to 16.

Of the 40 programs in [the list](../../.x/bench/coverage/programs.tsv),
four have such a loop. `sweep` takes 5% less time and `sort` 2%. `reuse`
and `fresh` fold fewer than 32 words at a time and stay the same.

### Two rows at once

A product of a matrix and a vector reads the vector again for each row, and what becomes of a
row may keep the rows apart, as in `t + (s ⊕ 12345)`. [rows.lyr](rows.lyr) finds such a loop
around another one, and [beside.lyr](beside.lyr) writes a copy where two rows go through the
inner loop together:

```text
head (j, s, s'):  j < m
turn ():          x = load32 (from + 4 * j)
                  s + load32 (row + 4 * j) * x        s' + load32 (row + 32 + 4 * j) * x
rest ():          the last block for row i, then for row i + 1;  jump first (i + 2, t)
```

- A value that does not depend on the row is there once, and so is its load. If the rows
  differ by a literal in a word, the second word is the first one and that literal.
- The blocks behind the inner loop run for one row after the other. So nothing is asked of
  `t`, as long as no block in front of them reads it.
- Nothing on the way may store, call, write, charge or end. So a run cannot tell that a load of
  the second row comes before the last ones of the first. If one of them leaves the memory, the
  run traps, and there is nothing between that shows which one it was.
- Each row can have a test in front of the inner loop, as [`assured`](assured.md) writes it.
  The two rows need both. If one does not hold, or one row is left, the old loop goes on.
- The index has to go up by one, both limits stay the same, and a load has to be the same in
  both rows. The inner loop has at most 192 bytes and the function 2,047 values.

A list for lanes has this step right before `abreast`, which then finds an inner loop with two
totals. Its word is `across`, which looks for rows if it finds no loop of its own. Behind it
`inputs` and `fold` settle the questions in front of vector loops that start with a literal.

| [#10927](https://github.com/lyren-lang/lyren/issues/10927) | Before | After |
| --- | ---: | ---: |
| Instructions on x86-64, in QEMU | 3,154.8 M | 2,304.8 M |

In [rows_beside.coda](../../tests/compiler/coda/graph/modules/rows_beside.coda) four nests
change and seven must not, and [matrix_loops.txt](../../tests/compiler/coda/graph/matrix_loops.txt)
runs them, also over the end of the memory in either row.

### Loops around others

[across.lyr](across.lyr) + [crosswise.lyr](crosswise.lyr) outer-loop-vectorize nests (e.g., convolutions with inner float reductions; ≤ 200 blocks, ≤ 12 ranges; inner-most qualifying loop wins; requires no `chk`/calls/actions, so targets `next_coda` output while `abreast` covers both `lift` and `next_coda`). [alike.lyr](alike.lyr) classifies values across 2 or 4 outer lanes:
- **Uniform** (e.g., `k`, `weight k`): scalar, `splat`ted as needed; switches take one path.
- **Strided** (e.g., `j + k`): tracks lane 0; switch checks lane 0 and last lane, restarting the round in scalar loop on divergence (safe because stores only appear with jump-only paths to round end).
- **Varying** (`x`, `s`): `v128` ops; diamond switches lower to `vselect`.
Range bounds and store-overlap checks run once before the vector loop; all accesses to a stored range share one address per round.

## In WebAssembly

Requires [128-bit SIMD](https://webassembly.github.io/spec/core/) (no relaxed SIMD). All ops map 1-to-1 except `vmul.i8` (two `i16x8` products + narrow) and `vlt_u.i64` (`i64x2.lt_s` with flipped sign bits).

### One NaN

[nans.lyr](nans.lyr) canonicalizes NaNs (for Wasm and x86-64) only when bit patterns can escape to `st128`, `bits`, returns, calls, references, imports, non-mask integer bitwise/shift/bitmask ops, or shuffles/selects feeding them (arithmetic, comparisons, and `f2s` ignore NaN payload). Block inputs canonicalize before use (if all paths carry arithmetic-produced NaNs, preserving loaded payloads) so loops avoid per-iteration overhead. In Wasm, canonicalization defers until bit-read or block end, testing up to 8 vectors at once behind one cold branch ([slots.lyr](slots.lyr) drops overwritten locals).

In Wasm, scalar floats whose only bit-reading use is a store in the same block can wait too ([batches.lyr](batches.lyr) picks groups of 2 to 8 of one width, [batched.lyr](batched.lyr) writes them). The stores write what arithmetic gave, one test of the sum follows the last one, and a cold branch does the stores again, put right. A group ends before a call, an atomic, a block end, and any access that is not provably apart from the waiting stores (same base, distinct offsets). A load that only feeds float arithmetic or comparisons may read a waiting NaN if both addresses are multiples of its width: a part of a NaN could read as a number. A trap may come first, since [memory after a trap is no part of the answer](../.x/spec/semantics.md#joined-checks). No byte that a caller, the host or a load can see differs.

Node 26.12.1, x86-64, the median of three least times of 30 runs in turns (ms). "None" leaves the test out, which is wrong and shows what is left to gain:

| | One by one | Together | None | Bytes |
| --- | ---: | ---: | ---: | ---: |
| FFT of 1,024, 2,000 times, twiddle fixed in the inner loop | 23.2 | 20.5 | 16.0 | 1,355 → 1,395 |
| The same, twiddle turned in each step, which the loop waits for | 26.4 | 26.6 | 24.1 | 1,367 → 1,407 |
| [`nbody`](../../.x/bench/awfy/nbody.lyr) | 22.1 | 20.6 | 17.7 | 2,061 → 2,406 |

## On x86-64 and aarch64

- **`//coda/targets:x64_linux`:** 14 `xmm` registers + 16-byte slots, baseline SSE2 ([multi-op table](../arch/x64/README.md#floats-and-vectors)); functions requiring [AVX2](features.md) fuse pairs into [256-bit `ymm` ops](../arch/x64/README.md#avx2).
- **AArch64 (macOS, Linux, C):** [21 `v` registers](../arch/aarch64/README.md#floats-and-vectors), baseline NEON, mostly 1-instruction ops, hardware canonical NaNs (`DN`).

## The other tools

Board, `riscv64`, `loongarch64`, `ppc64le`, `s390x` lowerers, and `narrow` query [kinds.lyr](kinds.lyr) and report `unsupported vector` whenever `v128` or any vector op appears (even in unreachable functions; planned lowering in [vectors.md](../.x/spec/vectors.md#5-lowering)).

**Scope limits:** No 256-/512-bit types (Lyren lowers [`simd f32 8`/`16`](../../lyren/coda/README.md#vectors-of-lanes) as 2/4 `v128`s); no `fma`, lane int↔float conversions, saturating adds, or horizontal sums (producers use `lane`/`set_lane`).
