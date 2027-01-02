# Reads and checks that ask once

Full-dialect code bounds-checks every access and often re-checks adjacent words or re-reads known values. [`loads`](README.md#optimize-a-module) and [`checks`](README.md#optimize-a-module) eliminate redundant work:

```text
a = lt_u p 65533; check a; x = load32 p            a = lt_u p 65529; check a; x = load32 p
q = add p 4                                  ==>   q = add p 4
b = lt_u q 65533; check b; y = load32 q            y = load32 q
```

## What a load knows

Address calculations in [affine.lyr](affine.lyr) use arithmetic modulo
`2^32`. In a `memory wide` module the high word of an address or a byte
count can decide whether an access traps. Keep loads, stores, copies
and fills when a proof needs this arithmetic. The same limit applies
to moving a loop's first read, dropping an unused load and combining
checks across an access. Repeated checks of the same condition can
still share an answer. See
[wide_addresses.coda](../../tests/compiler/coda/graph/modules/wide_addresses.coda).

Stores, `copy`, `fill`, opaque calls, and atomics increment memory state. A load reuses a dominating load/store of [equal address](../../tests/compiler/coda/graph/forward.md#equal-fields) and width ([all 5 widths](../../tests/compiler/coda/graph/forward.md#five-widths); [discarded bits](../../tests/compiler/coda/graph/forward.md#stored-bits) must be 0) if memory states match or every intervening mutation is provably disjoint. Disagreeing incoming edges start a fresh state. A [loop header](#memory-on-a-back-edge) does too unless every path back preserves the entry state.

- Plain stores retain up to four recent [disjoint-field](../../tests/compiler/coda/graph/forward.md#disjoint-fields) facts.
  [Memory versions](memory_versions.lyr) allow eight more steps checking
  [both widths](../../tests/compiler/coda/graph/forward.md#store-widths).
  A step covers one [call](imports.md#what-a-pass-may-assume) or up to
  four plain stores that form a single interval. Per-address lists inspect
  at most five accesses to bound the work on loops over many addresses.
- Two elements of one array keep their fields apart if neither product can wrap
  ([elements.lyr](elements.lyr)). With records of 56 bytes and both indices below 5,
  the distance of two fields is theirs in one record plus a multiple of 56. So a write
  to `bodies[j].vx` leaves what is known of `bodies[i].x`, for equal indices too. The
  bounds come from comparisons above the block that defines each address, through at most
  16 blocks and two limits that are values. A common word such as the start of a vec
  falls out first. A record of 64 bytes needs no bound.
- **Load-to-param promotion ([joined.lyr](joined.lyr)):** Turns an `ld8`, `ld16` or `ld32` into an `i32` block parameter when every predecessor knows the same width at the requested address and nothing mutates memory before it (prefers literals then params; [translates params](../../tests/compiler/coda/graph/forward.md#memory-versions) across edges; skips unvisited loop headers and blocks with 128 inputs):

```text
block 1: store32 a x, jump 3          block 1: store32 a x, jump 3 (x)
block 2: store32 a y, jump 3   ==>    block 2: store32 a y, jump 3 (y)
block 3: v = load32 a                 block 3 (v):
```

For narrow reads, an incoming store must already fit the unsigned width,
so the extra parameter has the correct zero extension. A missing fact,
width mismatch or possible truncation leaves the read in place. The
[examples](../../tests/compiler/coda/graph/modules/narrow_join.coda)
also check a store that traps at the page boundary.

- **Dead store elimination:** In single-threaded modules, a literal-range store is dropped if a [later in-block store covers it](../../tests/compiler/coda/graph/forward.md#covered-stores) before any possible read of its bytes. [Forwarded loads and disjoint literal reads](../../tests/compiler/coda/graph/forward.md#a-comparison-through-memory) preserve this fact (checks/charges may intervene since post-trap memory is [unobservable](../.x/spec/semantics.md); eliminates fixed-address multi-return slots after [`embed`](embed.md)).

### Memory on a back edge

[loads](loads.lyr) can carry a memory
state across a loop. Collect the sources of backward edges in [block
order](flow.lyr). For each target remember the last source. Disqualify
the target if it fails to dominate even one such source.

Check the interval from the header through that last source, inclusive.
Stop before any other backward edge target. This catches a path that
visits a write beyond the interval and comes back inside, and keeps
the scanned intervals disjoint. If no instruction in the interval can
mutate memory, carry the merged forward entry state directly into the
header.

When the interval contains only plain stores and direct calls whose
module imports are all `!args`, [memory versions](memory_versions.lyr)
summarizes every write in the interval into one memory definition
(up to eight merged ranges) linked to the forward entry state. If
every call is read-only and there are no stores, carry the entry state
directly. Otherwise a dominating load or store from before the loop
reuses its value across the header when its range is provably disjoint
from every summarized write. Any fence, atomic, bulk memory action,
unknown call or ninth range falls back to a fresh opaque state.

Every path from the header to a latch before the next visit must stay
in the interval. A block before the header on such a path would let
the latch be reached without visiting the header. A detour past the
last latch would need a backward edge into the interval. So every
return to the header preserves the non-aliasing bytes. Merge the forward
edges as usual. Keep all effects and the original access that proves
the bounds. Only dominating facts can supply a value. Never request
a new block argument from an unvisited latch.

See [examples and controls](../../tests/compiler/coda/graph/forward.md#loop-entries).

### Addresses relative to room

In a single-threaded module, [levels](levels.lyr) checks that every
reachable block has one nonnegative depth and every return and tail
call restores the entry depth. If this holds throughout the module,
each `room` read in the same activation is `R - d`, where `R` is the
unknown entry allowance and `d` is the depth at the read. Therefore

```text
(m * (R - d) + p) - (m * (R - e) + q) = p - q + m * (e - d) mod 2^32
```

For a unit scale and a literal address, use `0 ≤ R - d ≤ C - d`.
The [entry bound](level.lyr) `C` starts at the initial room and
subtracts the smallest depth among direct callers. A reference, tail
call, export or missing caller keeps the full allowance. If the
interval is empty or the unsigned difference can cross zero, keep
the read. Test both access widths even for an exact difference.

The [table of depths](frame_depths.lyr) keeps 128 recent
depths tagged with the full value number. On a miss or a failed
level check use the ordinary affine proof. A disjointness proof only
permits looking through a write. Every charge and the original
possibly trapping access remain. See [examples](../../tests/compiler/coda/graph/forward.md#frame-addresses).

## Copies and fills

In single-threaded modules, [`copies`](copies.lyr) optimizes `mcpy` and
`mfill` while preserving exact bounds traps (including `n = 0` when
`addr > end`) and snapshot overlap semantics:

- Drops zero-length `mcpy`/`mfill` and self-copy `mcpy [a], [a], n` only when
  bounds are proven by declared minimum memory, bit facts, dominating `chk`
  guards, or dominating successful accesses.
- Turns `mcpy [dst], [src], n` into `mfill [dst], byte, n` when a dominating,
  unmutated `mfill` covers `[src, src + n)` (already checking `src` bounds),
  and drops redundant identical fills.
- Forwards small fixed-size `mcpy` (1/2/4/8/16 bytes) from a dominating,
  unmutated load/store of matching width at `src` into a plain store, and
  scalarizes remaining 1/2/4/8-byte `mcpy` into `ld` + `st`.
- Drops unread in-block `mcpy`/`mfill` overwritten by a covering `mfill`,
  plain store, or source-disjoint `mcpy` with no intervening read or
  observable trap.
- Drops an `mfill` of a literal range that a counted loop
  [writes again](covered.lyr) before anybody reads it, as in
  [filled_loops.coda](../../tests/compiler/coda/graph/modules/filled_loops.coda).
  Plain jumps have to lead from the fill to the loop, and other counted loops
  that leave the range alone may stand between. The loop counts by one from a
  literal to a literal or down to zero. A turn is a chain of blocks that reads
  nothing of the range, calls nothing and cannot trap. Its stores cover each
  step without a gap, so records of several fields count as well.

## Redundant and implied checks

A dominated duplicate check is dropped (without `ranges`'s per-block capacity limit). Checks on related fields also imply one another using dominating per-base comparisons and [fixed low bits](../../tests/compiler/coda/graph/forward.md#field-residues): in [aligned_fields.coda](../../tests/compiler/coda/graph/modules/aligned_fields.coda), `16*i + 18 < 64` allows groups `0..3` so `16*i + 24 ≤ 56` drops `< 61` (keeps `< 56`, keeps intervening writes).

### Shifted fields

From `m*i + p < limit` (`m ≠ 0`, `s = 2^v2(m)`), admitted values are `low = p % s` plus multiples of `s` up to `limit - 1` (`low ≥ limit` admits none; odd `m` has `s = 1`). For `m*i + q`, [translate by `q - p` mod `2^32`](affine_gaps.lyr): if the last word falls below the first (wrapped once), max is `2^32 - s + q % s`, else the last word; compare against the second limit. [shifted_fields.coda](../../tests/compiler/coda/graph/modules/shifted_fields.coda) ([result](../../tests/compiler/coda/graph/modules/shifted_fields_less.coda), [calls](../../tests/compiler/coda/graph/remaining_actions.txt), [steps](../../tests/compiler/coda/graph/steps.txt)): `next` (`+22` ≤ 72) drops the second check; `upper` (`-10` max `-8`) drops `< -7` and keeps `< -8`. Suite 52 runs [distances.lyr](../../tests/compiler/coda/graph/distances.lyr) (`f`) over 65,536 cases (`2^28` scales, 16-index period).

### Scaled fields

For a second check `n*i + q < next` under `m*i + p = low + s*j < limit`, invert odd `m/s` mod `2^32/s` ([bounds.lyr](bounds.lyr)).
- If `s | n`: second address runs from `q - stride * floor(p/s)` by `stride = n * inv(m/s)` ([affine_run](bounds.lyr) in shorter direction, or [failing-residue test](#repeated-wraps) on width overflow).
- If `s ∤ n`: with `d = 2^v2(n)`, shifting `i` by `2^31/d` preserves the first address and flips the second's MSB (`next ≤ 2^31` cannot hold for both; otherwise double `n, q, next mod 2^32` until `s | n`).

[scaled_fields.coda](../../tests/compiler/coda/graph/modules/scaled_fields.coda) ([result](../../tests/compiler/coda/graph/modules/scaled_fields_less.coda), [calls](../../tests/compiler/coda/graph/remaining_actions.txt)): `4*i + 2 < 40` admits `0..9 + k*2^30`; `split` (`10`) fails, `aliases` (`3*2^30 + 10`) drops, `edge` keeps. Suite 52 (`s`) verifies 65,536 combinations.

### Repeated wraps

Address `y` fails `y < h` (`h ≠ 0`) iff `2^32 - 1 - y < 2^32 - h` (same prefix-hit query as [lane dependences](affine_gaps.lyr)). For progression `a + j*t mod M` (`a + count*t = k*M + r`, using [two words](number.lyr) for `M = 2^32`), if `a` misses the target prefix, only the `k` post-wrap entries can hit; their overshoots `(r + (k - j)*M) % t` form a reverse progression mod `t` with step `M % t`, shrinking period like Euclid's algorithm in `O(log M)` steps. [wrapped_fields.coda](../../tests/compiler/coda/graph/modules/wrapped_fields.coda) ([result](../../tests/compiler/coda/graph/modules/wrapped_fields_less.coda), [steps](../../tests/compiler/coda/graph/steps.txt)): `reach` peaks at index 13 of `0..16`; `long` fails only at excluded `-1`; `last` fails at `-2`. Suite 52 tests 256 odd strides.

### Masked fields

Write a base with fixed low bits as `r + step*j` ([affine.lyr](affine.lyr)), transforming `m*base + p` to `(m*step)*j + (m*r + p) mod 2^32` (keyed by original SSA value; zero scale compares directly). [masked_fields.coda](../../tests/compiler/coda/graph/modules/masked_fields.coda) ([result](../../tests/compiler/coda/graph/modules/masked_fields_less.coda), [steps](../../tests/compiler/coda/graph/steps.txt), [calls](../../tests/compiler/coda/graph/remaining_actions.txt)): `record` (`q = (x & -16) | 2 < 64` → `q ≤ 50`, `q + 6 < 57`), `scaled` (`q*(2^28+1) - 2^29 == q`), `cross`/`wrap` (fixed bits shift group boundaries), `blocked` (exact limit traps).

## One check for two

In one block, `x < L1` followed by `x + d < L2` merges into `x < min(L1, L2 - d)` when:
- Both are `i32` `lt_u` against literals on the same index/scale after [stripping fixed bits](#masked-fields) (≤ 4 [affine steps](bounds.md#scalar-evolution), e.g. `4*(x+3) == (x<<2)+12`).
- `d ≥ 0`, `L1 ≤ 2,147,483,648`, `d < 2,147,483,648` (no wrap), and the first comparison has no other reader.
- Intervening ops are unobservable on trap ([joined checks](../.x/spec/semantics.md#joined-checks)):

| Between the two checks | Joinable? |
| --- | --- |
| Non-trapping ops, `leave`, `room` | Yes |
| [Covered access](#scaled-accesses) in single-threaded module | Yes |
| Any memory access in threaded module | No (race) |
| Other loads/stores or possibly-zero division | No (may trap first) |
| Calls, `spend`, `enter`, I/O, `copy`, `fill`, atomics | No |

## Bytes that make a word

[`gather.lyr`](gather.lyr) merges little-endian `load8` chains or adjacent `load32` halves (joined by `or`/`add`/`xor`, shifted or multiplied by powers of two, any order; larger whole words replace smaller ones) into unaligned `load16`/`load32`/`load64` at the final combine point:
- All part loads must dominate the combine with identical [memory state](#what-a-load-knows), and `< 65,536` pages (no wrap past `0`) or [addresses of 64 bits](bounds.md#words-of-64-bits), which do not wrap. What combines them has one reader. A load can have others, as where `fold` gives the top byte for `w ≫u 24`, and then it stays for them.
- A part load is dropped if its full width is proven in-bounds, or if only checks, loads, and pure ops stand between it and the combined load in the same block (preserving trap behavior; checks already removed by `ranges` don't count). All lowerers support unaligned loads (may be slow on [Linux riscv64](../arch/riscv64/README.md)). With addresses of 64 bits only the second of these holds, and stores are not joined.

## Bytes that a program compares with a word

[bytewise.lyr](bytewise.lyr) runs inside `gather` and compares two, four or eight adjacent bytes at once where the whole is only asked for zero, by `= 0`, `≠ 0` or a switch with the one case `0`:

```text
x = (load8 a ⊕ c) | (load8 (a + 1) ⊕ d); x = 0      ==>  load16 a = c + 256 * d
x = (load8 a ⊕ load8 p) | (load8 (a + 1) ⊕ load8 (p + 1)); x ≠ 0
                                                    ==>  load16 a ≠ load16 p
```

- The bytes can stand in any order, with `⊕` or `≠`, with a `zext` around a part, or bare for the number 0. All of them have a number on the other side or all have a byte of one second run, whose sides can change. The lowest byte can have a value instead of a number if its [bits](bounds.md) show that it is below 256, and then up to three numbers follow it.
- The loads obey the rules above: equal memory state at the comparison, `< 65,536` pages or addresses of 64 bits ([matched_wide.coda](../../tests/compiler/coda/graph/modules/matched_wide.coda)), no threads, and a load goes only if its trap stays in its place. If the `⊕`, `≠`, `|` or `zext` has another reader, all stays. If a load has one, only that load stays.
- A number above 255 never equals a byte, and the word has no such number, so the bytes stay. So do three bytes, a gap, and a run with a store in it.
- The comparison names two words that the writer makes, so [shorter.lyr](shorter.lyr) must not look through it for the switch behind it.

[matched_bytes.coda](../../tests/compiler/coda/graph/modules/matched_bytes.coda) has what becomes a word ([result](../../tests/compiler/coda/graph/modules/matched_bytes_less.coda)) and [unmatched_bytes.coda](../../tests/compiler/coda/graph/modules/unmatched_bytes.coda) what stays, with [edits](../../tests/compiler/coda/graph/forwarding.txt) from one to the other and [calls](../../tests/compiler/coda/graph/data.txt).

A chain of branches, `a[i] = c && a[i + 1] = d`, stays. It reads the second byte only behind a first one that matches, so one word would read bytes that the program may never read. That needs a `chk` in front of the chain that covers the whole word. Lyren's vectors have none: the test `i + 1 < len` is about a length, and nothing in the module says that `len` bytes stand behind the address. Three bytes at the end of the memory would trap where the chain answers. A chain over bytes that were all read in front of it would be sound, and no pass does that yet.

## Words that a program writes byte by byte

[scatter.lyr](scatter.lyr) merges same-block consecutive low-byte stores of a word (via div/shift/mask/rem) into `store64` (8 bytes of an `i64`), `store32` (the first 4) or `store16` (first 2 of 2–3 bytes; [store_cells.coda](../../tests/compiler/coda/graph/modules/store_cells.coda)). The lower half `wrap w` and `w` itself count as one word, and a shorter store of an `i64` cuts the half off. The store names its word by a value number, which a literal does not have, so the `wrap` of a literal stays the word ([literal_cells.coda](../../tests/compiler/coda/graph/modules/literal_cells.coda)). A byte that was loaded also counts where the same loads made the word, so four bytes copied one by one become one load and one store ([wide_cells.coda](../../tests/compiler/coda/graph/modules/wide_cells.coda): `copied` joins, `beside` has a byte from another address and `changed` one from behind a store).
- Runs end at loads, other stores, or calls; skipped in threaded modules; requires `< 65,536` pages. Checks may intervene (trap memory is unobservable), while `spend` allows only already-proven in-bounds bytes to wait. Big-endian and multi-block byte stores are not yet merged.
- Split 64-bit stores `store32 a (wrap x); store32 (a+4) (wrap (x shr_u 32))` merge into `store64 a x` (even unchecked; checks/divs may intervene, `spend` may not per [semantics](../.x/spec/semantics.md); [covered-bytes](../../tests/compiler/coda/graph/runs.md#covered-bytes) checks apply across scales/wraps).
- Two adjacent `st32` stores of known numbers can also become one `st64`.
  The lower address supplies the low 32 bits. The writer gives the new
  literal a value number of its own. Keep the stores apart if another
  instruction uses the same value number for the upper address, so
  [loads.lyr](loads.lyr) can forward that field from an exact-width store.
  A separate value number for an equal address does not count. See
  [literal_stores.coda](../../tests/compiler/coda/graph/modules/literal_stores.coda)
  and [its rewrite](../../tests/compiler/coda/graph/modules/literal_stores_less.coda).

### Tagged byte addresses

Checks, loads, and stores [project](affine.lyr) addresses at their own scale before extracting `(base, scale, offset)` (e.g., bits 30–31 don't affect `4*x mod 2^32`, unlike bit 0 for byte accesses), keeping width, trap, and memory-state checks. [tagged_bytes.coda](../../tests/compiler/coda/graph/modules/tagged_bytes.coda) ([result](../../tests/compiler/coda/graph/modules/tagged_bytes_less.coda), [calls](../../tests/compiler/coda/graph/data.txt), [steps](../../tests/compiler/coda/graph/steps.txt)): `read`/`write`/`halves` merge; `partial`/`between` stay.

### A shared term in two addresses

[Gather](gather.lyr) and [scatter](scatter.lyr) can also compare two
unscaled sums. Cancel an identical SSA term on either side, then ask
[affine](affine.lyr) for the exact modular difference of the other
terms. For example, `i + base` and `base + (i + 1)` are consecutive.
Keep the original state, order, alignment and trap checks. A gap,
a different base or a possible wrap through the end of a 65,536-page
memory still blocks the rewrite. See [split_index](../../tests/compiler/coda/graph/modules/split_index.coda).

## A load that nobody reads

An unused load is dropped by `checks` (freeing its address calc for `dead`) if literal or proven in-bounds on every path:

```text
a = lt_u p 65521; check a                         a = lt_u p 65521; check a
q = add p 4;  x = load32 q   (x unused)   ==>     r = add p 12; y = load32 r
r = add p 12; y = load32 r
```

[accesses.lyr](accesses.lyr) also drops unread loads dominated by any same-address access of `≥` width (valid across calls/stores since memory never shrinks; saved 43% x86-64 instructions on [AWFY](../../.x/bench/awfy/README.md) `nbody` and 18% on `bounce`). For consecutive `load32 p` + unused `load32 (p+4)` with only the private address add between, [read_pair.coda](../../tests/compiler/coda/graph/modules/read_pair.coda) fuses to `wrap (load64 p)` below 65,536 pages (`p = -4` wraps at 65,536 pages; `spend` or [threads](threads.md) block fusion).

### Bounds from accesses

A successful `w`-byte access at `p` proves `p < mem_size - w + 1` for [scaled fields](#scaled-fields) (vacuous for `w = 1` at 4 GiB). Skipped when no unread load exists; otherwise stores `(block, width)` per address, linking bases via reused comparison slots with dominance checks (exact-address sufficient-width matches bypass field math). [access_fields.coda](../../tests/compiler/coda/graph/modules/access_fields.coda) ([result](../../tests/compiler/coda/graph/modules/access_fields_less.coda), [calls](../../tests/compiler/coda/graph/access_actions.txt), [steps](../../tests/compiler/coda/graph/steps.txt)): `tail` (high half), `after` (+1 byte crosses end), `whole` (`8*i` byte proves `8*i+4` word; `8*i+5` can trap).

### Unread fields between two accesses

Consider an access at `a` that succeeded on every path to an unread
load at `a + d`. Suppose the next load starts at `a + e`. Require a
common base and scale in [affine.lyr](affine.lyr). Subtract offsets
modulo 2^32 to get the two unsigned displacements, even for fields
on opposite sides of the base.

For a memory of M bytes, success implies `a < M`. If both displacements
are at most `2^32 - M`, neither address wraps. For widths w and v,
`d + w <= e + v` then proves that any trap in the middle implies a
trap on the next load. The end offsets fit in a word since a nonempty
memory has at least one page. At 4 GiB there is no positive displacement
to use. Keep the first load even if its result has no readers.

[accesses.lyr](accesses.lyr) looks through at most four i32 literals,
adds, subtracts or multiplies. No branch, charge or effect can intervene.
An omitted load supplies no facts for the next one. In a longer sequence
each removal has its own proof against a retained earlier access. The
last read must still check the upper end unless independently proven
safe. Skip modules with threads. See the
[examples](../../tests/compiler/coda/graph/modules/middle_reads.coda)
and [measurement](../../.x/bench/passes.md#skipping-unread-fields).

### Dominating checks

Calls and branches end check-merging, but dominating checks still cover later accesses. After counting readers, [checks.lyr](checks.lyr) clears and refills comparison slots in instruction order (recording the check's block and reading [updated merged limits](stand.lyr); checks dominance against sibling overwrites). [guarded_loads.coda](../../tests/compiler/coda/graph/modules/guarded_loads.coda) ([result](../../tests/compiler/coda/graph/modules/guarded_loads_less.coda), [calls](../../tests/compiler/coda/graph/access_actions.txt), [steps](../../tests/compiler/coda/graph/steps.txt)): `both`, `arm`, `after`, `narrow`, `loop`.

### Scaled accesses

A `w`-byte access at `y` fits iff every admitted index satisfies `y < mem_size - w + 1` (`2^32` for 65,536 pages, `w = 1`). Unread loads may use shared comparisons; check-tightening requires a private comparison. [scaled_loads.coda](../../tests/compiler/coda/graph/modules/scaled_loads.coda) ([result](../../tests/compiler/coda/graph/modules/scaled_loads_less.coda), [calls](../../tests/compiler/coda/graph/access_actions.txt), [steps](../../tests/compiler/coda/graph/steps.txt)): `i < 16384` covers `4*i` word (`+1` traps), `aliases` (`4*i < 40` admits `2^30`), `pair` (tightens to `16383`). In [thread_loads.coda](../../tests/compiler/coda/graph/modules/thread_loads.coda) ([runs](../../tests/compiler/coda/graph/threads.txt)), threaded unread loads (`direct`, `scaled`) stay so data races still trigger.

## Complete rows of a reduction

Before cloning an inner loop, `ahead` checks for [two counted loops](rectangles.lyr)
that reduce complete rows. After the entry block, the outer header tests
`i <u (n >> s)`. The next block sets the base to `i * W`, with `W = 2^s`.
The inner header counts `j` from zero to `W` and the next block checks
`k = i * W + j` against the same `n`. One body updates the total and increments
`j`. Advancing the row increments `i` and carries the total unchanged. The exit
returns that total.

Keep the initial row test. A starting row outside the range returns the seed,
even when multiplying it by `W` would wrap. On the other arm,
`i * W < (n >> s) * W <= n`, so both products fit in an unsigned word.
For each row, the last index is one below the first index of the next row.
A single loop from the first base up to the exclusive limit visits the same
indices in order, skipping the partial row. Its body keeps the same address
arithmetic, loads and traps. A word index below `n` alone does not prove
that a byte address is in memory.

The body can use entry values, its own results, the total and `k`. No other
use of a row base, row number, column or increment may survive. The matcher
also excludes calls, writes, charges and extra work at a row boundary.
[Complete rows](../../tests/compiler/coda/graph/modules/complete_rows.coda)
pairs a sum with a reduction that needs the column and keeps both loops.

## Checks in front of a loop

[ahead.lyr](ahead.lyr) + [fast.lyr](fast.lyr) clone inner single-backedge loops (no calls/charges/nested loops; strict `<u` or inclusive `<=u` headers with any positive constant stride `< 2^31`, unit-step `≠`/`=` headers, or unit countdowns to `0`) when tests are strict `<u` or inclusive `<=u` (via `!(limit <u x)` or inverted switches) on affine loop indices (step `< 2^31` or loop-invariant, built with `add`/`sub`/`mul`/`shl`) vs invariant limits (up to 8 limits; same-index strict and inclusive tests merge into one max-offset limit; checks, loop-exiting switches, and access-guarding switches qualify; decrementing indices stay):
- **Preheader 1:** Checks `(rounds - 4) <u 2^24`. For strided, inclusive, or equality headers, also verifies initial order (`start <u stop`) and that the exiting step cannot wrap or underflow (e.g., `stop <= 2^32 - stride` for strict step-up, `stop <= 2^32 - 1 - stride` for inclusive step-up, `start >= stride - 1` or `start >= stride` for step-down), using a right shift when `stride` is a power of two and unsigned division otherwise.
- **Preheader 2:** Checks 64-bit peak `p + step*(rounds - 1) + offset < limit` (or `< limit + 1` for zero-offset inclusive `<=u`; positive-offset `p + k <=u limit` reduces to `p + (k - 1) <u limit`) for each limit (ensures no `2^32` wrap).
- **Fast copy:** Runs without hoisted tests, exiting to the original loop header so post-loop SSA values remain valid (header may load but not store; early exits stay if no post-loop block reads their values). Only one clone per loop. See `strided_checks` in [passes.txt](../../tests/compiler/coda/graph/passes.txt) and [rewrites.txt](../../tests/compiler/coda/graph/rewrites.txt).

### Two loops for two sides of a number

A counted loop can ask in every round whether its counter `i` is below a steady number `c`,
with a way for each answer that stays in the loop. The counter is below the end of the loop
in each round and goes up, so it never begins again at 0 and the answer changes at most
once. [thresholds.lyr](thresholds.lyr) finds such a switch for `ahead`:

- In front of the loop comes `m = min(c, end)`, without a branch.
- The copy runs while `i < m` and only has the way for the first answer. Blocks that only
  the other way leads to have no copy.
- When `i` reaches `m`, the loop itself goes on. Either `i` is not below `c` and stays so, or
  it is not below the end and the loop is over. So its question compares `i` with itself,
  and `fold` drops it.

`c < i` has the other order, with `c + 1` in place of `c`. That cannot wrap where `c` is below
the end. No test decides between the two loops, so this needs no promise about any input
and comes before a [fast copy](#checks-in-front-of-a-loop) for the same switch. A loop
with further tests for limits still gets that one instead.

The loop needs a strict `<u` header, and a literal end if the step is not 1. It stays as it
is if the question is about anything but the counter itself or stands in the first block,
which runs once more at the end, if a literal `c` is below 8, or if the loop has more than
96 instructions. Every copy still has at least eight possible rounds. Each of the two can
then get lanes or a fast copy of its own. On the program of
[#10888](https://github.com/lyren-lang/lyren/issues/10888) this took 1.62 billion
instructions in place of 2.86 on an Apple M-series processor, with 0.70 times the cycles.

### A first or last round apart

`i + 1 < end` holds in every round but the last, where a loop often must not read the next
element. This is the same split with `c - 1` in place of `c`, or 0 for `c = 0`, and `c < i + 1`
is one with `c` itself. `i + 1` cannot begin again at 0, since `i` is below `end`. So the first
loop has all rounds with a next element, and the loop itself does the last one. Sums with any
other literal stay.

An input of the loop can also mark the first round: the way in hands on one value, the jump
back always the same other one, and a switch looks at the input or compares it with a steady
number. [firsts.lyr](firsts.lyr) finds it. The copy does a single round with the value from
the way in, and its jump back leads to the loop itself. Now every way into the loop has the
same value for the input, so `inputs` drops it, which comes right after `ahead`. If there is
no round at all, the copy leads to the loop with that value as well. So nobody behind the
loop may use the input, nor the first block, which runs in that case too
([leaks.lyr](leaks.lyr)).

A split at a number comes first if a loop has both. On the program of
[#10931](https://github.com/lyren-lang/lyren/issues/10931) the two took 2.72 billion
instructions in place of 5.23 on an Apple M2 Max, with 0.67 times the cycles.

### Filling the available part of a buffer

When no loop gets a fast copy, [appends.lyr](appends.lyr) can use
the same table to record one countdown. Look for this sequence on
the arm where a word buffer has space.

1. Test the remaining count for zero. Load the length and capacity
   at offsets 4 and 8 from an invariant parameter.
2. If length is below capacity, read the pointer at offset 0.
3. Store a word with four identical bytes at `pointer + 4 * length`.
   Store `length + 1` and return to the test with one less to do.

Match every instruction, including the slot of each store. The stride
and the decrement may reuse earlier constants. Keep the other arm
unchanged, including any allocation, call or trap. Skip modules with
thread operations and memories above 32,768 pages.

Only redirect the edge where there is space. Let `k` be the lesser of
the remaining count and `capacity - length`. Require at least four
words and at most a memory's worth. Compute the first address `a` with
the same wrapping arithmetic as the loop. For `s = 4 * k`, require
`a <= memory_bytes - s`. This makes every later scalar address agree
with the contiguous span.

That span must miss all twelve bytes of metadata. It overlaps exactly
when `a - base` is in `[1 - s, 11]` modulo 2^32. Adding `s - 1` gives one
unsigned comparison against `s + 11`, which fits by the memory limit.
Otherwise the pointer and capacity stay unchanged and the length can
increase by k without wrapping. Fill the bytes, publish the final
length once and return to the original test with k fewer words to do.

On failure take the original scalar path, including the already loaded
pointer if available. This keeps partial writes before a trap and lets
an overlapping store affect the next iteration. See the
[tests](../../tests/compiler/coda/graph/README.md#passes) and
[measurements](../../.x/bench/passes.md#filling-the-available-part-of-a-buffer).

### Short loops

Loops bounded to `< 4` rounds never enter the fast copy (e.g., `i < 3`, `4294967292 < i`, countdowns use lower end `0` so [`hoist`](reduction.md#a-counter-that-only-stops-the-loop) keeps the bound):
- Substitute [affine forms](affine.lyr) on a unique direct entry (constant ends give exact count; equal variable terms give unsigned offset diff, e.g., `x..x+7` → `0` or `7`).
- Shared bases maximize distance via [affine_gaps.lyr](affine_gaps.lyr) over a [progression](bit_facts.lyr) from [expression_bits.lyr](expression_bits.lyr) (≤ 7 defs, depth 3, no branch facts; inward-rounded `2^k` steps: [masked bases](../../tests/compiler/coda/graph/loops.md#masked-bases), [expression trips](../../tests/compiler/coda/graph/dependences.md#expression-trips)). Using shorter directions, if `step * width < 2^32`, test endpoints and wrap neighbors (`(2^32 - 1 - p)/m` or `p/m`); on overflow, split even/odd (doubles steps mod `2^32`, ≤ 12 candidate pairs: [trip peaks](../../tests/compiler/coda/graph/loops.md#trip-peaks)).
- Otherwise bound ends via [`affine.interval`](affine.lyr) (arc width `min(m,-m)*width` if non-overflowing), subtracting `min(lo)` from `max(hi)`, and for shared bases clip the modular difference arc at the separate upper bound (e.g., `8x..9x+4` for `x ∈ 0..3` → `≤ 7`; `9x..8x+7` for `x ∈ 0..15` clips `[-8..7]` at `127` → `≤ 7`).
- For 4–7 rounds, leave plain checks to [`assured`](assured.md) unless a switch is also removed; `≥ 8` rounds use both tests ([vector pass threshold](vectors.md#loops-in-lanes) uses the same bound).

### Tagged limits

If the difference retains two terms, [project](affine.lyr) one tag per end at its scale and re-subtract (keeping original expressions for separate intervals). [scaled_trips.coda](../../tests/compiler/coda/graph/modules/scaled_trips.coda) ([result](../../tests/compiler/coda/graph/modules/scaled_trips_less.coda), [edits](../../tests/compiler/coda/graph/remaining.txt), [scalar](../../tests/compiler/coda/graph/access_actions.txt), [vector](../../tests/compiler/coda/graph/vector_loops.txt)): `seven` (≤ 7), `stop` (≤ 3), `narrow` (`4x+4 - 3x ≤ 7` for `x ∈ 0..3`), `wider` (8), `other`/`carry` (low bit survives).

### Tagged peaks

When projection exposes a shared base, compare unsigned words per wrap-free piece before subtracting and take the min with interval/modular bounds ([odd scales](../../tests/compiler/coda/graph/forward.md#odd-scales)). [tagged_peaks.coda](../../tests/compiler/coda/graph/modules/tagged_peaks.coda) ([result](../../tests/compiler/coda/graph/modules/tagged_peaks_less.coda), [scalar](../../tests/compiler/coda/graph/loop_actions.txt), [vector](../../tests/compiler/coda/graph/vector_loops.txt), `q ∈ 0..15`): `seven` (`9q..8q+7` ≤ 7), `middle` (`5q-5..4q+3` peaks 7 at `q=1`), `longer` (keeps vector copy), `stop` (3).

### Tagged operands

[Scalar evolution](evolution.lyr) shares projected [bases](affine.lyr) for unsigned comparisons, subtractions, and single-entry loops ([tagged_order.coda](../../tests/compiler/coda/graph/modules/tagged_order.coda), [result](../../tests/compiler/coda/graph/modules/tagged_order_less.coda), [edits](../../tests/compiler/coda/graph/remaining.txt), [calls](../../tests/compiler/coda/graph/loop_actions.txt), [steps](../../tests/compiler/coda/graph/steps.txt)): `cross` (`0xffffffff + 1` wraps for odd inputs), `path` (`8x+8 - 9x ∈ 1..8` on `x ∈ 0..7`), `suffix` (`8*x` low 3 bits zero), `rise` (`x+4` step 3 → 2–4 turns), `over` (13 → 5th traps), `fall` (countdown includes equality).

### Reusing a loop bound

In the lowerer, [spans.lyr](../machine/spans.lyr) re-recognizes 64-bit pre-loop guards `extend(p) + extend(n - 1)*s` (proving bounds on AArch64 and no-wrap displacements on x86-64) when the guard feeds a single-entry, single-backedge loop whose body dominates the access and back-edge (stepping address by `s` and counter by `±1` toward `0` or an unsigned limit; 4,096 attempts/function; see [counted_past.coda](../../tests/compiler/coda/graph/modules/counted_past.coda)).

### A table read out of order

A loop like `t[f(a[i])]` reads `a` in order and `t` anywhere. Once `t` is larger than the
caches, nearly each of its loads waits for the memory, and the processor cannot guess the
next address. [gathers.lyr](gathers.lyr) finds such loops, and [prefetch.lyr](prefetch.lyr)
writes a copy that loads `a[i + 16]`, works out `f` of it and gives the address in `t` to
the action `prefetch`. That action changes nothing a program can see and never traps.

- The copy runs if `t` has at least 8 MiB and more than 16 rounds are left. The first loop
  stands behind it for the last 16 rounds and for a smaller table, so `a[i + 16]` is
  always inside of `a`. Each address in `t` passes the same bound as the load itself.
  A loop with a second exit may never reach that round, so the tests in front also ask
  whether the last early load of `a` lies inside of the memory.
- The loop has one way back, at most 16 blocks and a counter that grows by 1 up to an
  unsigned limit. It calls, stores and waits for nothing. `f` has at most four pure
  operations, each with one input that changes.
- A module with threads or with wide addresses gets none.
- If a second exit of the loop reads one of its values, the verifier refuses the copy and
  the loop stays as it was.

[prefetched.coda](../../tests/compiler/coda/graph/modules/prefetched.coda) has the
[rows](../../tests/compiler/coda/graph/passes.txt) of the pass and the
[runs](../../tests/compiler/coda/graph/vectors.txt) at both sides of each bound. On a
Ryzen 5 5500 the program of [M18](../optimizations/memory.md) went from 580.7 to 484.8
million cycles, as 5208f29526 says.

## Order and impact

`checks` runs after `frames`, `once`, `line`, `loads`, `share`, and `ranges`, followed immediately by `gather` (both also run before later `embed`s so 8-byte readers shrink to 1 load and inline). `ahead` runs after `hoist` and before `line`. On 27 full-dialect x86-64 programs ([measurements](../../.x/bench/optimizer.md#checks-that-ask-twice--2026-12-26)), this reduced instructions by 1.02× (up to 1.08× on lists) and code size by 1.2% (minimal wall-time change due to branch prediction).

## Files

| File(s) | Contents |
| --- | --- |
| [loads.lyr](loads.lyr), [copies.lyr](copies.lyr), [checks.lyr](checks.lyr), [stand.lyr](stand.lyr) | Memory states/dominating facts, copy/fill optimization, check merging/elision & dead loads, action/limit rewrites |
| [gathers.lyr](gathers.lyr), [prefetch.lyr](prefetch.lyr) | Loops over a table in the order of another one, and their copies that ask early |
| [gather.lyr](gather.lyr), [word_parts.lyr](word_parts.lyr), [bytewise.lyr](bytewise.lyr), [scatter.lyr](scatter.lyr) | Multi-byte/halfword load, comparison and store coalescing |
| [ahead.lyr](ahead.lyr), [rectangles.lyr](rectangles.lyr), [even.lyr](even.lyr), [fast.lyr](fast.lyr), [thresholds.lyr](thresholds.lyr), [firsts.lyr](firsts.lyr), [leaks.lyr](leaks.lyr) | Pre-loop check hoisting, affine induction tracking, loop cloning, split bounds |

Test modules `loads`, `reread`, `rechecked`, `unread_loads`, and `ahead` live in [suite passes](../../tests/compiler/coda/graph/README.md#passes).
