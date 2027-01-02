# When a stored word can replace a byte load

The `byte_forward` rows of [suite 52](README.md#passes) extend [#4072](https://github.com/lyren-lang/lyren/issues/4072) to [`loads`](../../../../coda/graph/loads.lyr). After `store8` of `x & mask`, a [load from the same address](../../../../coda/.x/spec/semantics.md) returns only the low byte; returning the full word diverges once any higher bit survives `mask`.

The [full Lyren model](masks/masks.lyr) clears the low byte of `mask` and finds the lowest remaining set bit. The input with only that bit set loses it on reload; any smaller unsigned input has only lower bits set, which the mask clears above the byte. If no bit remains, forwarding is `safe` for every input. The last column of [passes.txt](passes.txt) records this first differing input or `safe`, and [forward.lyr](forward.lyr) verifies observed words bit by bit.

| Mask | Expected | Replay input | Reloaded byte | Whole word |
| --- | --- | --- | --- | --- |
| `0` / `255` | `safe` | `1023` | `0` / `255` | `0` / `255` |
| `256`, `511` / `512` / `1024` | `256` / `512` / `1024` | `256` / `512` / `1024` | `0` | `256` / `512` / `1024` |
| `2147483903` | `2147483648` | `2147483648` | `0` | `2147483648` |

The suite checks the exact output of `loads` and runs the original, optimized, and proposed replacement Wire v2 modules at the last page byte on the first differing input and its predecessor (`1023` for `safe`). All three must trap one byte past the page because the store remains.

## Loop entries

[read_rounds](modules/read_rounds.coda) reads the same word on two
paths back to the header. In [the result](modules/read_rounds_less.coda),
`run` returns the initial value and still traps on a store at 65533.
At four turns with an initial value of 37, `later` writes on the odd
turns and returns 0, `different` enters with 4, and `inside` writes
in an inner loop and returns 0. The [edits](frame_accesses.txt) also
cover frame charges, threads, partial stores, fences, calls and loads
of another width or address. See the [run cases](rewrites.txt).

In [reread](modules/reread.coda), `asks` emits bytes but preserves
memory. Reuse its entry byte on every turn. `rounds` updates the
word on each turn. Making [the pass](../../../../coda/graph/checks.md#memory-on-a-back-edge)
ignore that store returns 12 instead of 24 on input 3. The
[mutated optimizer](passes.lyr) must expose the difference.

[loop_disjoint](modules/loop_disjoint.coda) ([result](modules/loop_disjoint_less.coda))
tests loop-crossing forwarding (`loads`) and entry-edge load hoisting (`hoist`)
across disjoint constant offsets (`offset`, `merged`, `hoist_offset`), literals
(`literal`), modular residues (`residue`), and internal helpers (`callee`,
`readonly`), while keeping overlapping (`overlap`, `hoist_overlap`), potentially
aliasing (`alias`, `dynamic`), conditional body (`hoist_cond`), fenced, filled,
and threaded cases intact. [loop_grants](modules/loop_grants.coda)
([result](modules/loop_grants_less.coda)) exercises `!args` import grants
(`observe` and `touch`) across both passes and checks `!memory`, `!all`, and
writable-grant controls in [passes.txt](passes.txt).

## Fixed reads

In [fixed_reads](modules/fixed_reads.coda), `sum` reads the final four
bytes of a page. The [result](modules/fixed_reads_less.coda) reads
once before the loop. Moving the address one byte higher in `cross`
must preserve the zero-turn return and the one-turn trap. In `changing`,
a byte store on the way back to the header makes the three terms
5, 3 and 2. Reading just once would give 15 instead of 10.

The [pass tests](frame_accesses.txt) cover all four scalar widths,
wrap, a second page, changes on a back edge or only on exit, a metered
loop and a threaded module. The [runs](rewrites.txt) check both forms.

[wide_reads](modules/wide_reads.coda) has 32 blocks in the loop and
two ways back to its header. The last word of the page supplies 5
on every trip. At count two add 3 from the preceding byte as well.
Starting at four with no early exit gives 23. Stopping at guard 8
gives 10. The [result](modules/wide_reads_less.coda) moves both reads.
Remove either back edge to leave 17 blocks. A store on just one of
the two paths, an unproved header address or a 33rd loop block must
prevent both moves. A store on exit does not reach another iteration.

See [fixed addresses](../../../../coda/graph/reduction.md#a-read-at-a-fixed-address).

## Disjoint fields

In [disjoint_loads](modules/disjoint_loads.coda), `next` writes at `x` then `x+4` so the reload at `x` forwards; `partial` (`x+3`) may change one byte; `chain` keeps the first two fields across a third write; `merge` passes `12` or `3` as a block argument per edge. In `literal`, a word at address `3` covers the byte stored there, removing the byte store (saving 3 cells vs. 2 for load forwarding; report counts 1 change) while keeping the byte load for the low byte.

[`loads`](../../../../coda/graph/loads.lyr) bounds address differences (including through tags in `scaled`): a `w`-byte fact at `x` and a 4-byte store at `y` overlap only if `y - x` lies in `[-3, w - 1]` mod `2^32`; [residues](#separate-slots) also rule out overlap, and traps stay. Both bounds are cached per SSA pair (`width` lets a byte survive while exposing a word) across 32 slots cleared per function with full-key checks (256 bytes after unread stores in scratch; misses recompute). Because the [board suite](../board/README.md) has no start data, seed nonzero bytes with plain stores at fixed addresses before reading a parameter. See [result](modules/disjoint_loads_less.coda), [calls](loop_actions.txt), [edits](remaining.txt), and [instruction counts](steps.txt); saving a forwarded local can add one instruction before a trapping store.

## Memory versions

[memory_versions.coda](modules/memory_versions.coda) ([result](modules/memory_versions_less.coda), [requests](forwarding.txt), [runs](field_actions.txt)) tests multi-state recovery:

- `paths` looks up the per-edge address; `common` passes each predecessor's word as an extra block argument (original stores and traps remain); `ambiguous` keeps the load because one predecessor needs two words.
- In `series` and `distant`, the first word aged out of the last four facts; [memory_versions.lyr](../../../../coda/graph/memory_versions.lyr) records new state, incoming state, and plain-store byte range to walk back to a dominating fact of equal width and address across disjoint ranges. `overlap`, `potential`, and `blocked` keep the load (byte overlap, possible offset collision, or fill). `versions_stop` uses a fence for the pass; suite 80 narrows the original and refuses fences.

The table holds 32 recent definitions. Check each full state number and
follow the incoming state. Stop on an unknown write, synchronization,
mixed states or a loop entry. After four eager copies, `versions_eight`
needs all eight steps. For longer distances a step can cover up to four
consecutive plain stores if their relative addresses are fixed and their
bytes touch or overlap. Stop before the requested state or a call.
`versions_nine` and `versions_reverse` can reuse the first word.
`versions_partial_hit`, `versions_scattered` and `versions_barrier`
keep the load. See [measurements](../../../../.x/bench/passes.md#longer-store-runs).

In suite 52 [Wasm instructions](remaining_steps.txt), `series` drops from 21 (unoptimized) and 20 (old) to 16 (trapping path stays 12).

[`many`](modules/bits_carried.coda) takes 344 [steps](steps.txt) before
the passes. Walking one store at a time leaves 17 loads and takes 304
steps. Grouping adjacent stores lets the pass forward all 30 loads.
The run takes 253 steps and the Wasm module grows from 1791 to 1808
bytes compared with the single-store walk. Both return the bits of 30.0.

## Frame addresses

In [frame_gaps](modules/frame_gaps.coda) the caller takes 16 of 128
bytes and the callee takes 16 more. Its first word covers [100, 104).
After taking 8 more bytes it writes [96, 100), then [104, 108).
The [first value survives](modules/frame_gaps_less.coda) by the
[relative and absolute bounds](../../../../coda/graph/checks.md#addresses-relative-to-room).
The [edits](frame_accesses.txt) close either gap by one byte or
invalidate the entry bound with a second call, tail call, reference
or export. A change to a caller also tests [replay](remembered.md).

In [frame_paths](modules/frame_paths.coda), both arms take 8 bytes.
Scaling both readings by four leaves a difference of 32. Adding 28
to the second address keeps it one word below the first. A different
depth on one arm or a one-byte overlap prevents the
[rewrite](modules/frame_paths_less.coda). With only 23 bytes of room,
the charge still traps. [Run both arms](rewrites.txt).

## Call grants

In [packed_writes](modules/packed_writes.coda) the ninth store at offset
zero connects the ranges at −4 and +4. This frees a slot for the tenth
store. Only `probe` reads untouched bytes. The range at +52 changes
slots and still covers `last`. The store at −4 overlaps `inside`.
Check the [edits](forwarding.txt) and the [page boundary runs](rewrites.txt).
In [large_grants](modules/large_grants.coda) a 65,535-byte grant and a
halfword need two slots. Truncating their span would lose the high
byte of the halfword, which is the first byte read by `tail`.

[call_grants.coda](modules/call_grants.coda) ([result](modules/call_grants_less.coda) of `write loads`, [edits](forwarding.txt)) tests direct imports with [`!args` reach](../../../../coda/graph/imports.md#what-a-pass-may-assume). Every call remains (`readonly`); scalar addresses are not grants. In `away`, `touch` receives the stored word's address as a scalar and the next four bytes as a writable range, allowing reuse even when the second address wraps (range traps stop the call). Any 1-byte overlap, unresolved alias, unbounded write, defined function, synchronization point, thread, or broader import anywhere in the import list prevents forwarding.

[grant_sets.coda](modules/grant_sets.coda) brackets a stored word between two grants: in `bounded`, `x & 3` proves the second grant ends by byte 12; a wider mask or moving the first grant one byte earlier breaks the proof. Empty-range calls stay, and neither `2³⁰ * 4` nor the high half of a 64-bit argument may be treated as zero bytes. Host replay compiles original and result to Wasm with `observe` (4-byte read), `touch` (4-byte write at arg 2), `both` (two writes), `many` (one write/word), and `count` (constant), comparing call traces, return word, and all 65,536 memory bytes (fresh instance after traps). Library size dropped from 751 to 736 bytes (`loads`) and 772 to 754 bytes (`all`).

## Store widths

For a plain `s`-byte store at `y`, compare the first cached bound with `w` and the second with `s - 1`; unknown-width stores, opaque calls, copies, fills, and atomics end the old state. In [store_widths.coda](modules/store_widths.coda), `change` stores 1 then 2 bytes at `x - 1` (only the first preserves the word at `x`), `reverse` swaps widths to check both on cache hits, and `chain` adds its own byte without losing the first. See [result](modules/store_widths_less.coda), [calls](loop_actions.txt), and [steps](steps.txt). In [vector_stores.coda](modules/vector_stores.coda), `x - 16` preserves `x` while `x - 15` overwrites byte 0; check [result](modules/vector_stores_less.coda) and [calls](vector_loops.txt) with the interpreter (the step counter skips vectors) and [edits](forwarding.txt).

## Covered stores

[`loads`](../../../../coda/graph/loads.lyr) tracks the last four plain stores
to literal in-memory ranges per block, except with threads or wide memory.
[`pending_stores`](../../../../coda/graph/pending_stores.lyr) keeps an instruction,
start and byte width for each in a 52-byte table including the count.
The table ends at byte 222,268 relative to `places.notes`, before
[the predecessor rows](../../../../coda/graph/elements.lyr) at 228,340.
It scans only the populated prefix until the table fills. A new store
then replaces the oldest entry. Forgetting a store keeps it in the program.

A `w`-byte store at `x` covers an `n`-byte store at `y` when `n ≤ w` and unsigned `y - x ≤ w - n` (`y < x` wraps to `≥ w` since `x ≤ 2³² - w`; both must fit even at 65,536 pages, preserving traps before the next charge).

In [covered_stores.coda](modules/covered_stores.coda), one 8-byte store replaces four writes including the last page byte, while a halfword crossing either end of a word stays observable. `low` runs the `literal` overlap edit (`0x01020304` gives `4`, `256` gives `0`). Compare [result](modules/covered_stores_less.coda), [calls](slot_actions.txt), [low byte](field_actions.txt), [edits](forwarding.txt), and [steps](steps.txt). [covered_vectors.coda](modules/covered_vectors.coda) ([result](modules/covered_vectors_less.coda), [calls](vector_loops.txt)) checks the upper vector half and reverse order.

### A comparison through memory

A forwarded load gets the same bits from its dominating value. Removing the
store that supplied them cannot affect that replacement. For a load that
remains, compare its start `r` and width `n` with each pending store at `s`
of width `w`. If the ranges intersect, the larger start belongs to the other
range. Thus at least one unsigned difference satisfies `r - s < w` or
`s - r < n`. Forget the store in either case. A wrapping difference can
only add a reason to keep a store. The load and its bounds check remain.
An unknown address, a call or a synchronization point ends the proof for
all pending stores. The end of a block discards the facts, keeping any
store still visible to the caller.

In [float_stores.coda](modules/float_stores.coda), `beside32` reads the
word just after the stored value and `beside64` the one just before it.
Both overwrite all the original bytes. Only the comparison needs the sum.
Moving the read back one byte in `overlap32` exposes the high byte of
the canonical NaN. A variable read or write address keeps the first store.
A return or a copy can still observe the bits after forwarding.

Compare the [result](modules/float_stores_less.coda) of
`write loads fold share dead` with the two rows in [forwarding.txt](forwarding.txt).
The [calls](floats.txt) check both signs of zero, NaNs, ordering and traps.
The last store in each function remains observable through exported memory.

## Five widths

Plain accesses record width `1`, `2`, `4`, `8`, or `16`; two loads must match widths even when both yield `i32`. In [full_loads.coda](modules/full_loads.coda), `width` (4-byte store, 8-byte load) can still trap, `repeat` traps only on the first 8-byte load, and `partial` shifts the store back one byte. A 2-byte store forwards `x & 65535`, a loaded halfword, or literals `< 65536`; byte stores cannot forward halfwords (`half` vs. `narrow`). [full_loads_less.coda](modules/full_loads_less.coda) keeps unread first accesses as in [flat_loads.coda](modules/flat_loads.coda) ([result](modules/flat_loads_less.coda); [calls](loop_actions.txt), [steps](steps.txt); in `masked`, keeping a mask omitted by a store adds 1 Wasm instruction to save a load). [vector_loads.coda](modules/vector_loads.coda) checks five widths at one address (`all_widths`, 5-entry lookback) and `beside` (lane 4 survives `x + 16`, not `x + 15`); see [result](modules/vector_loads_less.coda), [calls](vector_loops.txt), and [edits](forwarding.txt).

## Equal fields

On an address-list miss, try the latest dominator fact matching memory state and width using [affine.lyr](../../../../coda/graph/affine.lyr) for an exact `0 mod 2^32` difference (the [disjoint cache](#separate-slots) rounds down so `0` and `{0, 2^31}` both yield `(0, 65535)`). In [equal_fields.coda](modules/equal_fields.coda), clearing the top two bits before `* 4` equals `4x`; `low` clears bit 0 (differs for odd `x`); `dominates` preserves both paths; `split` blocks reuse with a one-sided byte store. See [result](modules/equal_fields_less.coda), [edits](forwarding.txt), [calls](loop_actions.txt), and [steps](steps.txt). In [tagged_bytes.coda](modules/tagged_bytes.coda), `halves` reuses the high word from the `i64` (+1 Wasm instruction in the full sequence).

## Stored bits

Byte stores drop bits `≥ 8` and halfword stores drop bits `≥ 16`; [expression_bits.lyr](../../../../coda/graph/expression_bits.lyr) proves all set bits fit (without affecting traps). In [stored_bits.coda](modules/stored_bits.coda), unsigned `>> 24` fits one byte while `>> 23` (9 bits) and signed shifts do not; `plus` (`128 + 7-bit ≤ 255`) fits while `carry` (`129`) reaches `256`; `pack`/`spill` and `flag`/`high` test byte and `i64` comparison shifts. [affine.lyr](../../../../coda/graph/affine.lyr) uses the same bits: a byte `x` has bit 8 clear so `x | 256 == x + 256` (`field`), whereas bit 7 varies in `overlap` (input `128` in [loop_actions.txt](loop_actions.txt); first load stays in both). See [result](modules/stored_bits_less.coda), [edits](forwarding.txt), and [counts](steps.txt) (`again` already keeps the stored value; `top` saves a local, adding 1 instruction before an out-of-bounds trap).

## Word parts

[expression_bits.lyr](../../../../coda/graph/expression_bits.lyr) and `ranges` share [bit_facts.lyr](../../../../coda/graph/bit_facts.lyr), looking only at definitions up to 3 levels (at most 7 definitions even with repeated operands). In [word_parts.coda](modules/word_parts.coda), byte-safe expressions are:

- `top`: unsigned `/ 2^24` (`≤ 255`; `extra` uses `2^24 - 1`, reaching `256`).
- `triple`: 6-bit value `* 3` (`≤ 189`; `fifth` reaches `315`).
- `minus`: `255 - byte` (`254` borrows past the high bit); `cancel` requires identical values (equal masks on distinct values can differ in every bit).

Unsigned div/rem needs a known power-of-two divisor: `variable` shares low 5 bits (input `511` would give `511` vs. `255`), `zero` traps before the store, `field` (`% 256`) clears bit 8, and `overlap` (`% 257`, input `256`) does not. See [result](modules/word_parts_less.coda), [calls](loop_actions.txt), [edits](forwarding.txt), and [steps](steps.txt) (`rest` adds 1 Wasm instruction to retain `% 65536` for a halfword reload).

### Odd scales

In the [edits](remaining.txt) to [tagged_peaks.coda](modules/tagged_peaks.coda), let `B = 2^28` and `q = unsigned quotient by B` (`0 ≤ q ≤ 15`), so flipping bit 28 gives `B + q` and `flip` has upper end `7q + 6`:

- Scale `7`: lower end `7(B + q) - 8B = 7q - B mod 2^32` always exceeds `7q + 6` unsigned; skip the vector copy.
- Scale `B + 1`: lower end `(q - 7)B + q mod 2^32` (`B² = 0`) runs `7..55` (48 iterations) at `q = 7`; keep the vector copy.

## Field residues

[affine.lyr](../../../../coda/graph/affine.lyr) writes fixed-low-bit bases as `r + step*j`, subtracting scales before applying `step` on a shared base while keeping distinct bases independent. In [residue_checks.coda](modules/residue_checks.coda), clearing low 3 bits then shifting right by 1 (or signed `>> 33`, count mod 32) yields a multiple `b` of 4: in `twice`, `a = 5*b mod 2^32 < 64` implies `a ≤ 60` and `10*b + 7 ≤ 127` even after wrap; `past` (`24` -> `b = 12`, `+ 8 = 128`), `third` (`184 / 3 = 61`), and `odd` (`312 % 255 = 57`) fail. In [residue_reads.coda](modules/residue_reads.coda), a byte store at a multiple of 4 (last start `65532` in page `65536`) makes `+3` safe and `+4` trap; `half` sets bit 2 then divides by 2 (`2 mod 4`: `+1` byte safe, halfword can cross end; store stays). See [checks](modules/residue_checks_less.coda), [reads](modules/residue_reads_less.coda), [edits](forwarding.txt), [calls](slot_actions.txt), and [counts](steps.txt).

## Separate slots

Overlap between a `w`-byte fact at `x` and an `s`-byte store at `y` requires `y - x` in `[1 - s, w - 1]` mod `2^32`. Bounding with [affine residues](../../../../coda/graph/affine.lyr) proves disjointness when min `≥ w` and max `≤ 2^32 - s` (including `s = 1`; store traps stay). [`loads`](../../../../coda/graph/loads.lyr) caches the low endpoint and the complement of the high endpoint (capped at `65535`) and tests widths on every hit.

In [separate_slots.coda](modules/separate_slots.coda), `8*x` vs. `8*y + 4` has residue `4 mod 8`; `several` (`4*x` vs. `12*x + 4`) subtracts scales first (distinct indices overlap); `wider` (`5 mod 8`, i.e., `-3`) allows a 1-byte store but not 4 bytes; `prior` preserves a byte but not a word. In [tagged_bytes.coda](modules/tagged_bytes.coda), `apart` uses the low word directly (the load at `+4` may read high word or original data; saving the low word adds Wasm instructions even on the trapping path). See [result](modules/separate_slots_less.coda), [edits](forwarding.txt), [calls](slot_actions.txt), and [counts](steps.txt).

## Fixed gaps

Subtracting [affine forms](../../../../coda/graph/affine.lyr) leaves `m * (r + step*i) + d`; if `m * step == 0 mod 2^32`, the gap is constant `m*r + d` (distinct inputs keep separate coefficients). In [fixed_gaps.coda](modules/fixed_gaps.coda) (`k = 2^29`):

- `equal`, `back`: `8 | x` gives `(k + 1)x = x`; `maybe` (`x = 4`) loads at `2^31 + 4`; `pair` uses distinct inputs.
- `tag`: `x ≡ 3 mod 8`, subtracting `3k` recovers `x`; `late` subtracts one less (`+1` byte); `slot` (`(16 | x) >> 1` gives `8 |`); `lose` (`8 >> 1 = 4`).
- `zero`: `kx = 0`; `high` (`x = 4` sets bit 31).
- `window`: `x < y` with halfword `y` implies `x + 3 < y + 3`; `short` (`x = 8, y = 9`) fails `x + 4`; `wrap` (`y = 2^32 - 1`) wraps `y + 3` to `2`.

See [result](modules/fixed_gaps_less.coda), [edits](forwarding.txt), [calls](slot_actions.txt), and [counts](remaining_steps.txt).

## Nested loop domains

In [nested_domains.coda](modules/nested_domains.coda), each header's body edge must dominate its only back-jump (any other incoming edge must be a dominated back-jump) so the first visit takes the tested edge. Outer body bounds apply on inner header entry before row reuse and restore upon leaving dominated blocks, without a fixed axis limit. `volume` reaches `209` for `(6*i + j)*7 + k` at `(4, 5, 6)` (`210` safe, `209` traps); `triangle` grows row base by 15 and column by 2 up to row index (row 14 reaches `224`); `bypass` skips the guard on a second entry (nonzero input traps at 5).

## Rectangular sums

In [box_sums.coda](modules/box_sums.coda), `box` axes are `≤ 15` (last index `3374`; lowering check by 1 keeps trap; changing row stride changes sum); in [nested_domains.coda](modules/nested_domains.coda) only `volume` collapses (`triangle` steps by 2 inclusively). On `m × n`, `patch` subtracts `(i + 2)(j - 1) + i` per point, totaling `(T(m) + 2m)(T(n) - n) + nT(m)` where `T(k) = k(k - 1)/2` (empty axis preserves seed). `grid` tests `T(mn)` at volumes `65536` vs. `65537` (overflows before `/2`); check [exact output](modules/box_sums_closed.coda), [edits](forwarding.txt), [proof conditions](../../../../coda/graph/reduction.md#rectangular-nests), [values](field_actions.txt), and [counts](remaining_steps.txt).

In [box_powers.coda](modules/box_powers.coda), `fifth` sums the 5th power of the dense index (substituting a component breaks independence); `mixed` subtracts `i⁴j³ - j⁵ + (i - j)²`, yielding `S₄(m)S₃(n) - mS₅(n) + nS₂(m) - 2S₁(m)S₁(n) + mS₂(n)` (`4670` for `m = 4, n = 5`). Verify [closed form](modules/box_powers_closed.coda) with unbounded forward differences of `xᵈ` at 0 times `C(n, r + 1)`; two 6th-power edits test ordinary and dense axes, and `powers_budget` (4th power of a difference) exhausts the distribution budget.

In [rising_sums.coda](modules/rising_sums.coda), one interval adds even powers and subtracts odd powers for degrees 6–10 ([closed forms](modules/rising_sums_closed.coda), checked at lengths 0/1, 101, and large unsigned inputs). An 11th-power edit, check, carried factor, signed comparison, or step 2 from 0 keeps the loop; starting at 1 skips zero. See [formulas](../../../../coda/graph/reduction.md#dense-indices-and-shared-factors).

## Runtime starts

For affine sums over several axes, use integral midpoints for even steps and halve even coefficients up front on odd steps when possible. Otherwise check the [reflection bound](../../../../coda/graph/reduction.md#reflected-indices) before halving a product (compare `near`, `far`, and `wide` in [field_actions.txt](field_actions.txt)).

Compare [quadratic_sums.coda](modules/quadratic_sums.coda) with its [closed forms](modules/quadratic_sums_closed.coda). The [shared division](../../../../coda/graph/reduction.md#squares-on-independent-axes) uses a common upper bound in `shifted` and a common start in `reverse`. Equal intervals cancel in `equal`. Check the bias in `opposite` and `weighted`, steps 2 and 3 in `steps`, and the inactive middle index in `passive`.

For `near`, the estimate `6 * 63² * 23 * 62² = 2,105,443,368` fits. At starts 0 and bounds 63 the numerator for `far` reaches `2,183,942,250`. Keep separate sums for `far` and full-width `wide`. [Slot actions](slot_actions.txt) run small originals and check the largest domains on the closed code. [Step counts](remaining_steps.txt) include both fallbacks.

With full-width bounds, `halved` sums `i(i + 1) - j(j + 1)` using the common upper bound. Removing the linear term in `j` in `uneven` forces separate sums. In `overflow` the combined endpoint coefficient `3(2³¹ - 1) + 1` wraps before halving. Check the most negative even coefficient in `linear` and the parity of `c + q d` at steps 2 and 3 in `stride_half`. None of the four eligible cases needs a signed shift.

With steps 2 and 4, `middle` adds `i² + i - j² - j + 7`. Both linear coefficients are odd. Check the integral midpoints with odd starts and keep the bias outside the division. In `landing`, step 2 admits `2i² - 3i` and step 3 admits `j - j²`. Removing `+ j` in `unmatched` forces separate sums at the same bounds. Include a last step past the bound, an empty inner axis and a wrapping volume in [slot actions](slot_actions.txt).

[variable_sums.coda](modules/variable_sums.coda) (args: starts, bounds, seed) matches [variable_sums_closed.coda](modules/variable_sums_closed.coda) on small intervals and unbounded finite differences at the lower endpoint on long intervals (including sign-bit crossings):

- `length` (`+1`), `line` (`seed·i + 3`), `gap`/`stride` (`i - i²`, steps 1 and 7), `tenth` (`i¹⁰`), `third` (differences of `(a + 3j)⁴`, bound up to `2³² - 3`; `+1` wraps).
- `row` (`i·b + j`, inner bound `b`), `axes` (outer square sum × middle trips × inner sum, including empty inner axis).
- `fixed` (adds start `≤ 1` time), `ordered` (start `≤` bound), `same` (self-test), `idle` (index-only terminating loop returns seed).

[Edits](forwarding.txt) confirm enclosing indices and carried sums cannot supply independent starts; see [proof](../../../../coda/graph/reduction.md#runtime-starts).

## Offset sums

Compare [offset_sums.coda](modules/offset_sums.coda) with [offset_sums_closed.coda](modules/offset_sums_closed.coda) at, below, and above unsigned endpoints (preserving seed once even for empty inner intervals): `odd` (`floor(n/2)²`), `ticks` (count `1..n` excl.), `gap` (`i - i²` from 7), `biased` (`seed·i + 3` from 3), `prefix` (omits 4th powers `0..4`), `forced` (low 3 bits of `n` set), `fifth` (5th powers from 5 step 3 via forward diffs of `(5 + 3j)⁵` × `C(m, r + 1)`, `r = 0..5`), `row` (`i·b + j`, rows from 2, cols from 3), `axes`, `near` (at most `-5` and `-3` unsigned), `fixed` (`+4` once when bound `> 4`), `empty`, and `idle` (direct back edge to largest word). [Edits](forwarding.txt) test parity, short latches, checks, and enclosing bounds; verify [termination conditions](../../../../coda/graph/reduction.md#strided-intervals) before large runs.

## Strided sums

Compare [strided_sums.coda](modules/strided_sums.coda) with [strided_sums_closed.coda](modules/strided_sums_closed.coda) for masked unsigned bound `n`, step `d`, `m = ceil(n/d)`, adding `dᵏ` times the first `m` powers from zero ([termination and rounding conditions](../../../../coda/graph/reduction.md#strided-intervals)): `even` (low bit cleared, `m(m - 1)`; unmasked bound may be unreachable), `third` (squares of multiples of 3; at max word `n + 2` wraps), `shift` (`2i + 1` at multiples of 7 -> `7m(m - 1) + m`), `cloud` (10th powers at multiples of 5), `row` (step 2 rows, step 3 cols, `p`/`q` visits, inner bound `b` -> `bqp(p - 1) + 3pq(q - 1)/2`), `axes`, `huge` (`+1` iff high bit set), `fixed` (`+3` once for nonzero masked bound), and `once`/`threaded` (preserve seed; lowering a constant back edge below max bound loops forever).

## Factored sums

Compare [factored_sums.coda](modules/factored_sums.coda) with [factored_sums_closed.coda](modules/factored_sums_closed.coda) at lengths 0/1, 101, and large unsigned `n` using unbounded `T = n(n - 1)/2` and `Q = n(n - 1)(2n - 1)/6` before word reduction:

| Function | Added to seed | Reason |
| --- | --- | --- |
| `fall` / `seed` | `T - Q` / `0` | Subtracting diff restores accumulator; `(i + 1)(i - 1) - i² + 1 = 0`. |
| `square` / `cube` | `n²` / `n³` | Consecutive squares / cubes telescope. |
| `mixed` / `odd` | `-2³¹Q + (2³¹ - 2 + u)T + 7n` / `-Q - 2T - 3n` | Dynamic `u`; linear/quadratic coefficients differ in parity. |
| `powers` / `wrapped` | `T²` / `3Q + (2³¹ - 1)T` | Tenth powers cancel; outer subtraction flips both signs. |

[Edits](forwarding.txt) keep loops with carried products, changed accumulator coefficients, signed comparisons, larger steps, or checks; see [derivation](../../../../coda/graph/reduction.md#coefficients-on-a-single-interval).

## Strictly nested sums

In [chain_sums.coda](modules/chain_sums.coda), `pairs` adds `i² + j` (`0 ≤ j < i < n`, variable row lengths leave gaps); the `box_limit` edit of `patch` gives `-2C(n,2) + 4C(n,3) + 3C(n,4)` before subtracting from seed (running sum stays out of bounds/terms; inner bounds can skip levels in the [binomial calculation](../../../../coda/graph/reduction.md#strictly-nested-bounds)). `power` (`0 ≤ k < j < i < n`) subtracts `i j² k²` (degree 8; `chain_ninth` keeps loops); `quads` adds one copy of seed per 4-subset plus initial seed. Verify [chain_sums_closed.coda](modules/chain_sums_closed.coda) at wide bounds via forward differences over `n = 0..8` times `C(n, r)`; see [step counts](remaining_steps.txt).

In [forest_sums.coda](modules/forest_sums.coda), `forked` (`j, k < i`) subtracts `i` times the squared sum of squares below `i`; `slab` has independent `j < m` and `k < i` (edits `chain_mixed`, `chain_partial`, `chain_skip`). `groups` has two degree-8 trees (`i < m` summing `i²l³` with `l` and an unused axis `< i`; `j < n` summing `j²k⁴` with `k < j`), multiplying both sums then adding `m` ([wide results](modules/forest_sums_closed.coda); attaching another child keeps loops).

## Inclusive sums

In [inclusive_sums.coda](modules/inclusive_sums.coda) ([closed forms](modules/inclusive_sums_closed.coda), [edits](forwarding.txt), [calls](field_actions.txt), [counts](remaining_steps.txt)), evaluate unbounded formulas before word reduction: `rise` (`0 ≤ j ≤ i < n`, literal first in bound) adds `C(n + 1, 2)` (`2³¹ mod 2³²` at `n = 2³² - 1`); `layers` (`0 ≤ k ≤ j ≤ i < n`) subtracts `C(n + 2, 3)` (inner exits carry index and sum directly to enclosing header; changing arguments or skipping parent keeps loops); `twigs` (`j, k ≤ i`, `(i + 1)²` per row) adds `n(n + 1)(2n + 1)/6` (even `n = 1` needs the product of constant terms).

## Reassociated updates

In [additive_sums.coda](modules/additive_sums.coda) ([closed forms](modules/additive_sums_closed.coda), [edits](forwarding.txt), [calls](field_actions.txt), [counts](remaining_steps.txt)), `reflect` (`s := i - (j - s)` on `n × m`) returns `m + mC(n, 2) - nC(m, 2)`; `balance` (`(s + s) - (s - j)` for `0 ≤ j < i < n`) returns `m + C(n, 3)`; `cubes` (`j, k ≤ i`, `j + k + 1` -> `(i + 1)³`) returns `m + C(n + 1, 2)²` (`additive_direct` changes addition order). Edits making `s`'s coefficient 0, negative, `> 1`, or multiplying `s` keep loops.

## Shared sums

In [shared_sums.coda](modules/shared_sums.coda) ([closed forms](modules/shared_sums_closed.coda)), for `i < n` and initial sum `m`:

- `skew` (`(j - k)³` for `j, k < i`): symmetry leaves `m` (`k < j` breaks symmetry).
- `sloped` (`-((i - j)(i + j) - m·j)` for `j < i`): `m + (m - n)C(n, 3) - (n - 1)n(2n - 1)/6`.
- `weighted` (`s := 2j - (k - s)` for `j ≤ i, k < i`, adding `i(i + 1)²/2` per `i`): `m + 2C(n, 2) + 5C(n, 3) + 3C(n, 4)`.

Checks, products with the carried value, or negative accumulator coefficients keep loops ([reduction rules](../../../../coda/graph/reduction.md#strictly-nested-bounds)).

## Idle nests

In [idle_nests.coda](modules/idle_nests.coda), `single` returns its second argument; `stair` exits inner directly to outer header with `i + 1` (keeping preheader `3n`); `siblings` runs two `< i` inner loops with separate latches returning `-7`; `vanish` folds `(j - j)(i + j) = 0` and drops invariant block inputs. Verify [idle_nests_closed.coda](modules/idle_nests_closed.coda) after isolated hoist and full Wasm/AArch64 pipelines. [forwarding.txt](forwarding.txt) keeps live exit indices, non-unit steps (step 2 can skip max unsigned forever), stuck parents, checks, and charges; verify [termination proof](../../../../coda/graph/reduction.md#idle-counted-loops) before large inputs.

## Calls through parameters

In [propagated_stores.coda](modules/propagated_stores.coda), `relay` permutes arguments to `choose`; `apart` writes at `p + 4` and ending at `p - 1` (moving either 1 byte closer keeps the load; the call can still trap). In [propagated_grants.coda](modules/propagated_grants.coda), the host writes at most `3 × 4` bytes before the load at 12 (scale 5 breaks the proof, including on [replay](remembered.md)).

In [deep_calls.coda](modules/deep_calls.coda) ([result](modules/deep_calls_less.coda), [edits](forwarding.txt)) the
loads are seven calls down. The pass maps arguments for four levels only, so behind those it just asks whether anything
writes: `far`, `beside` and `paid` keep their stored words. A byte store or a fence at the bottom ends that for the calls
above it, and a cycle uses up the work of the caller. `paid` is what is left of a constant that several functions add up.

In [after_calls.coda](modules/after_calls.coda), `later`, `around` and `copied`
have no memory facts before the recursion. The pass can save its work for
the call to `read` after the store. In `kept` the store precedes the loop,
so forwarding the word requires inspecting the call inside the loop.

In [elements.coda](modules/elements.coda), a call adds to eight bytes at 24 of one record of 56 bytes between two reads of another. `other`, `beside` and `owned` (the array starts at a loaded word) keep the first value. `partial` and `behind` share four bytes, `same` all eight. `moved` loads the start again behind a call that changes it. In `wraps` an index up to 153,391,690 puts the write on the read field of record 1.

In [process.coda](modules/process.coda), the child can modify the last byte of a shared page before wait returns, requiring `!memory` despite taking no address; keep the parent load across read-only `bytes` ([`copy_shared_last`](../linux/imports.txt)). An [owned slot](../ownership/modules/loaned_cell.coda) lends 4 initialized bytes across a call and tail call: after lowering, the callee read stays, `loads` forwards the caller reload, and the caller frees the slot ([execution checks](../ownership/README.md)).
