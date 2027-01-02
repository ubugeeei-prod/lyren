# Integer reductions

The [optimizer](README.md#optimize-a-module) recomputes all conditions from the verified graph and re-verifies every rewrite. [Pass cases](../../tests/compiler/coda/graph/README.md#passes) cover both matches and counterexamples.

## Quotient and remainder

[share.lyr](share.lyr) matches a dominating division with the same operands, order, width, and signedness (so division already succeeded). Because `x = q*y + r (mod 2^w)` holds for all inputs including `INT_MIN ÷s -1`, `r` rewrites to `x - q*y`. When a remainder precedes its matching division in the same block (and is not an unsigned power-of-two mask), [share.lyr](share.lyr) computes `q` at the remainder, derives `r = x - q*y` there (preserving any division-by-zero trap at the exact point of `r`), and reuses `q` at the division. Unsigned remainder by a known power of two keeps its cheaper mask.

## Divisibility

For an odd literal `d > 1`, [share.lyr](share.lyr) can replace a private
`i32` remainder `r = x remu d` and its zero test with a product and an
unsigned comparison. Let `q = floor((2³² − 1) / d)` and
`p = x * inverse(d) mod 2³²`, using [bounds.landing](bounds.lyr) with gap 1.
Multiplication by the inverse permutes words. The multiples of `d` in
the word map exactly to 0 through `q`. Conversely, for every `p ≤ q`,
`d * p` fits and equals the original word. Use `p <u q+1` for `r = 0`
and `r <u 1`, or `q <u p` for `r ≠ 0` and `0 <u r`. The increment fits
since the divisor exceeds one.

Run only on a stable graph after sharing and collecting products.
Count every use of the original remainder, including edge arguments.
Record the new test at the remainder, then redirect the comparison to
that bit. A switch in the same block can also use the remainder
directly if it has just one explicit case, zero. Replace the key by
the nonzero bit and leave the switch intact. Allow two extra values
per pair or three per direct switch within the
[frame limit](tails.md#values-kept-by-sharing). The next pass sees
the new code, so a switch cannot bypass the comparison and read the
product as a boolean. See the
[positive and negative tests](../../tests/compiler/coda/graph/README.md#divisibility).

## Triangular sum

[hoist.lyr](hoist.lyr) and [loop.lyr](loop.lyr) share [recurrence.lyr](recurrence.lyr), matching a 3-block self tail call or 4-block preheader loop exiting on `0` with accumulator `s`, advancing `(i - 1, s + P(i))` from `(n, seed)` or `(n, 0)` with no skipped charges, actions, or traps. For `P(i) = i`, the wrap-safe identity (including `n = 2^32 - 1`) is:

```text
(n | 1) * ((n >> 1) + (n & 1))
```

Both this identity and quotient-remainder have [proofs](../rules/README.md#proved).

## Rectangular nests

[box_sums.lyr](box_sums.lyr) walks 1–8 nested ascending loops (after single-loop countdowns and byte sums; 4 blocks, or 3 for index-only headers with direct back-edges). Each header carries `(index, sum)` from a literal or pre-outermost start, tests `index <u bound` (invariant), steps by a positive literal without wrapping past `bound`, and passes its final sum outward. Only the innermost loop adds/subtracts a term; the seed contributes once. Every instruction (even unused) is checked for effects; checks must already be eliminated.

Axis dependencies are tracked by bitmask. A zero-based unit-step axis of length `n` sums via `T(n) = (n >> 1) * ((n - 1) | 1)` (exact mod `2^32`, including `0`). Extending to another axis multiplies by its length; `+`/`-` extend to mask union; `*` multiplies sums when masks are disjoint (rejects carried sums inside products).

### Strided intervals

For start `a` and step `d > 0` (`M = 2^32 - 1`), the last wrap-free index is `M - ((M - a) mod d)`, requiring [upper bound](expression_bits.lyr) `n ≤` that limit (or `n ≤ M - (d - 1)` for runtime starts; `n ≤ d` for a constant back-edge `d`). With `i = a + d*j`, `L = max(n - a, 0)`, and trip count `m = ceil(L / d)`:
- `a = 0` scales sums of `j^k` by `d^k mod 2^32`; `d = 1` subtracts prefix `0..a-1` from `0..n-1` (`0` if `n < a`; `a = 1` has zero prefix for positive powers).
- General `(a, d)` expands `Σ (a + d*j)^k = Σ C(k, r) a^(k-r) d^r S_r(m)` (caching unscaled `S_r(m)`). Literal-start quadratics `x*i^2 + y*i + z` substitute `(x*d^2, (2*x*a + y)*d, x*a^2 + y*a + z)` into the [parity test](#coefficients-on-a-single-interval). Row-major dense shortcuts and dependent nests require `a = 0, d = 1`.
- [sum_plan.lyr](sum_plan.lyr) caches `m`: if `L ≤ d`, uses `n > a`; if `a < d` and `n + (d - 1 - a)` fits, divides by `d`; else divides `L + (d - 1)` by `d` (or `L/d + (L%d != 0)` if adding wraps). When `x ≤ U` admits `P = 2^k` (`1 ≤ k ≤ 31`), `h = ceil(P/d)`, `e = h*d - P` with `U*h ≤ M` and `U*e < P`, replaces `x /u d` with `(x * h) >> k` ([strided sums](../../tests/compiler/coda/graph/forward.md#strided-sums)).

### Runtime starts

Independent axes retain start SSA values, using known bits to prove empty/`a ≤ n` or guarding differences by `a < n`. For `d = 1` degree 1, shares `m` via `a*m + T(m)`; higher degrees subtract ring prefixes. For `d > 1`, Horner's rule evaluates the binomial expansion (even `d` uses `m*(a + (d/2)*(m - 1))`; quadratics add `a*((x*a + y)*m + 2*x*d*T(m))` to the zero-based sum, vanishing at `m = 0`; [runtime starts](../../tests/compiler/coda/graph/forward.md#runtime-starts)).

### Reflected indices

For an independent rectangle, try [reflection](reflected.lyr) before expanding the update. Collect the accumulator, bias and coefficients of individual indices and their squares in the word ring. This needs accumulator coefficient 1 and at least two active axes. The scratch space for binomial rows is free on independent axes. A failed match or bound leaves no new nodes and restores the visit budget for the usual walk.

With total trip count `V` (including zero-coefficient axes) and axis endpoint sum `E_k = 2a + d(m - 1)` (`a + n - 1` for unit step; reflection `j -> m - 1 - j` permutes the rectangle even when a point pairs with itself), the total increment for coefficients `c_k` and constant `z` is `V*z + (V * Σ c_k E_k) / 2`. The numerator is even; to halve via signed shift, prove it fits the signed word using signed `c_k`, `m ≤ ceil(u_k / d_k)`, and `E_k ≤ 2(u_k - 1)` on nonempty domains (positive upper bound `u_k` on `n`): divide `2^31 - 1` by each max trip count (floor) and require `Σ 2|c_k|(u_k - 1)` to leave a positive remainder (checking each term by division before multiplying). Bias and seed stay outside this proof (both may wrap); empty domains give `V = 0` even if endpoint math wraps.

Compare [reflected_sums](../../tests/compiler/coda/graph/modules/reflected_sums.coda) with its [closed forms](../../tests/compiler/coda/graph/modules/reflected_sums_closed.coda): `near` max estimate is `65*508*255^2 = 2,147,125,500`; `far` actual numerator at zero starts and bounds `255` is `2,659,132,350` (keep per-axis sums there and for full-width `wide`); in `passive`, the middle axis still scales the answer.

### Squares on independent axes

For a nonempty axis with last point `l`, set `E = a + l`. Expanding the sum of `(a + d*j)²` gives six times the mean square `Q = 2(E² - a(l + d)) + dE`. For updates `z + Σ(c_k i_k + q_k i_k²)`, form one numerator `V * Σ(3c_k E_k + q_k Q_k)`. Every axis length divides `V`, so the numerator is a multiple of six. Add `V*z` and the seed separately.

Let `r = 3` for a quadratic update and `r = 1` for an affine one. With `T = E² - a(l + d)` each axis contributes `A E + 2q T` to the sum before scaling by `V / (2r)`, where `A = r c + q d`. Choose the same division for all axes.

- Cancel the two before emission if every odd-step axis has even `c + q`. On such axes `A` is even, so use `(A/2) E + q T`. Halving the wrapped signed word can change the exact half by a multiple of `2^31`. Since `V E` is twice the sum of the index over the rectangle, that difference vanishes modulo `2^32`. Keep `q` intact since doubling it first could lose a bit. Even steps always have an integral midpoint, so they impose no parity condition.
- Otherwise halve the full product by signed shift only under the signed bound above. For squares reserve a factor of three and charge `2|q_k|(u_k - 1)²` alongside each linear term. Require `u_k - 1 ≤ 65535` before squaring. This proves the final numerator fits even when individual endpoint operations wrap.

For step `2h` the midpoint is `x = a + h(m - 1)`. The deviations from `x` sum to zero and three times the mean square is `3x² + h²(m² - 1)`. Use weights `w = r c` and `t = q` when cancelling the two, or double both for the signed shift. Writing `y = a + h m` gives

`w x + t(3x² + h²(m² - 1)) = y(w - 6ht + 3ty) + th²m² + h(2ht - w)`.

For odd `d > 1`, take `w,t` as the weights of `E,T` above. Use `u = a + d m` and `y = a + u` to get `w E + t T = y(w - 2dt + ty) - t a u + d(dt - w)`. In both expansions the final term is constant. Sum these constants across axes at compile time, keeping them inside the division.

An empty axis makes the volume zero in either case. For squares divide by three by multiplying by `2863311531`, its inverse modulo `2^32`. With early cancellation this can precede multiplication by the volume. Add the source bias after division so a single product with `V` covers both the bias and the terms in the indices.

At unit stride `T(a,n) = (a + n - 1)² - an`. Two axes with opposite coefficients of `T` and a common start or bound `z'` can share a product. With remaining endpoints `x,y`, their difference in `T` is `(x - y)(x + y + z' - 2)`. Their endpoint sums differ by `x - y`. Move the combined endpoint coefficient to the second axis and keep both lengths in the volume. See the [quadratic tests](../../tests/compiler/coda/graph/forward.md#runtime-starts).

### Reassociated updates

Beyond `s + f`, `f + s`, `s - f`, nested add/sub updates decompose into `a*s + f` (leaf `s` → `(1, 0)`; other leaves expand as polynomials rejecting embedded `s`). Rewrites require `a == 1` (e.g., `(s + s) - (s - j)` adds `j`; `a = 3` keeps the loop), expanding every leaf over all axes or the dependent forest within the shared 64-visit limit and [sum_plan.lyr](sum_plan.lyr) ([reassociated updates](../../tests/compiler/coda/graph/forward.md#reassociated-updates)).

### Dense indices and shared factors

A row-major index over inner bounds enumerates `0..N-1` (sum `T(N)`; if [expression_bits.lyr](expression_bits.lyr) proves `N ≤ 65536`, `(N*(N - 1)) >> 1` avoids wrapping). Products sharing an axis distribute over `+`/`-` into monomials (exponents `0..10` per axis, packed as 9 base-11 digits since `11^9 < 2^32`, rejecting monomials mixing a dense index with its component axes). With `T = T(n)`, power sums for degrees 2–10 ([sum_plan.lyr](sum_plan.lyr); odd denominators use modular inverses mod `2^32`):
- deg 2–5: `T(2n-1)/3`, `T^2`, `T(2n-1)(6T-1)/15`, `T^2(4T-1)/3`
- deg 6–8: `T(2n-1)(12T^2-6T+1)/21`, `T^2(6T^2-4T+1)/3`, `T(2n-1)(40T^3-40T^2+18T-3)/45`
- deg 9–10: `T^2(16T^3-20T^2+12T-3)/5`, `T(2n-1)(48T^4-80T^3+68T^2-30T+5)/33`

Limits: ≤ 128 input values, ≤ 64 visits per traversal, planned in [analyses.lyr](analyses.lyr) scratch before committing (dependent trees cap total degree at 8; [rectangular sums](../../tests/compiler/coda/graph/forward.md#rectangular-sums)).

### Coefficients on a single interval

Single-axis expansion collects literal coefficients by degree in 11 words of [sum_plan.lyr](sum_plan.lyr) (flipping signs on RHS of `-`; keeping runtime factors in residual). For `a*i^2 + b*i + c`:
- Odd `a + b`: `T(n)*(2*a*n + 3*b - a)/3 + c*n`.
- Even `a + b`: with `q = a/3` in `Z/2^32` and `r = (b - a)/2 ∈ [-2^30, 2^30)`, factors to `n*((q*n + r)*n + c - q - r)` (or `n*(n - 1)*(a*n + (3*b - a)/2)/3` when `c = 0, a ≠ 0`; e.g., `Σ (i - i^2) = n(n - 1)(2 - n)/3`; [factored sums](../../tests/compiler/coda/graph/forward.md#factored-sums)).

## Strictly nested bounds

[box_sums.lyr](box_sums.lyr) handles 2–8 zero-based unit-step loops with fixed, `x`, or `x + 1` bounds (`x + 1` fits even when `x`'s bound is `2^32 - 1`; jump-threaded exits back to enclosing headers are checked). Bounds form a forest evaluated innermost-out in the binomial basis ([binomial.lyr](binomial.lyr)):
- `x*C(x, r) = r*C(x, r) + (r + 1)*C(x, r + 1)`, `Σ_{0 ≤ x < n} C(x, r) = C(n, r + 1)`, inclusive `C(x + 1, k) = C(x, k) + C(x, k - 1)`.
- Sibling products use `C(x, i)*C(x, j) = Σ_{k=max(i,j)}^{i+j} C(k, i)*C(i, k - j)*C(x, k)` (updated high-to-low in place).
- Total exponent + axis count per tree ≤ 8 (40 B/coeff row, 18 B/root cache). Outermost-rooted trees accumulate literal-scaled terms into a 36 B row evaluated once ([shared sums](../../tests/compiler/coda/graph/forward.md#shared-sums)).
- `C(n, r)` uses odd inverse of `r! / 2^v2(r!)` times paired falling factorial `F(n, 1) = n`, `F(n, 2m + 1) = (n - 2m)*F(n, 2m)`, `F(n, 2m) = F(n >> 1, m) * Π_{0 ≤ j < m} ((n - 2j - 1) | 1)` (cached per root; [strictly nested sums](../../tests/compiler/coda/graph/forward.md#strictly-nested-sums)).

## Polynomial sums

[recurrence.lyr](recurrence.lyr) tracks polynomials in `i` up to degree 5, two accumulator coefficients, and `i*s`/`i*t` (bare counter × bare accumulator; ≤ 64 local values including header inputs/literals; checks unused ops). Power sums 1–5 are `T`, `T(2n+1)/3`, `T^2`, `T(2n+1)(6T-1)/15`, `T^2(4T-1)/3` (inverses `2863311531` for 3 and `4008636143` for 15). [reduction.lyr](reduction.lyr) emits `a*n + T*(b + c*n + T*(d + e*n + f*T))`; [GPU offload](../spirv/teams.md) evaluates the same expression for single sums ([higher.coda](../../tests/compiler/coda/graph/modules/higher.coda), [kernels.txt](../../tests/compiler/coda/graph/kernels.txt)).

### Two accumulators and products

A [fused pair](fusion.md) returning `s + t` reduces `s + t + P(i)` directly, or reduces `s + P(i)` while guarding `i*t` (unit step, no separate accumulator uses). Standalone/paired `seed * n!` returns `0` for `n ≥ 34` (`v2(34!) = 32`, `v2(33!) = 31`); for `n < 34`, multiplies `i*(i - 1)` stepping by `-2` while `i > 1`.

### Idle counted loops

Drops canonical decrement-to-zero loops returning a literal or preheader value (no checks/charges/extra ops), and 1–8 ascending index-only headers via [box_sums.lyr](box_sums.lyr) with proven termination ([strided intervals](#strided-intervals), dependent zero-based unit bounds, threaded back-edges; [idle nests](../../tests/compiler/coda/graph/forward.md#idle-nests)).

### Replay measurements

Suite 52 ([remaining_steps.txt](../../tests/compiler/coda/graph/remaining_steps.txt), `n = 129, seed = 1`): square `1423 → 20` Wasm steps, cubic `2844 → 29`, 4th `1810 → 29`, 5th `2068 → 23`, 6th stays `2068`; [siblings.coda](../../tests/compiler/coda/graph/modules/siblings.coda) (`n = 128`) `2830 → 25`. SPIR-V (`KP auto 129 1 1 squares` + `kernel squares` vs `4093ee48f9`): `2404 → 912` bytes, `11 → 0` barriers. Local AArch64 (`squares` export, Apple M4 Max, 512 pairs `n ∈ 0..255`, 1024 passes × 24 rounds): median `41.75 → 1.53 ns/call` (plain add `1.54 ns`).

## Four bytes per turn

Matches `i = 0; while i < len` loops adding `load8 (base + start + i)` guarded by `p = start + i < cap` (constant `cap ≥ 4`, `base + cap ≤ 2^32`, no stores/calls/charges; literals anywhere). Advances by 4 while `len - i ≥ 4` using `p < cap - 3` (guarantees no wrap or traps identically), one unaligned `load32`, SWAR `0x00ff00ff` pair sum + halfword sum, and leaves `0..3` tail bytes to the original loop.

## A byte that a loop looks for

[seek.lyr](seek.lyr) + [eight.lyr](eight.lyr) vectorize single-input `+1` scan loops containing only pure ops, one `load8`, invariant upper/not-equal limits, and up to 8 byte exit tests (`≠ k` or `≥ k` for literal `k ≤ 128`, including switch cases; linear block chain, no `spend`, no [threads](threads.md#in-the-passes)):

```text
first (i):  end' = end - 7; room' = room - 7; mark = splat_byte(10)
            ? (7 < end) { 0 ↦ ^1(i), _ ↦ ^turn(i) }
turn (i):   ? (i < end' && start + i < room') { 0 ↦ ^1(i), _ ↦ ^word }
word:       w = load64(base + start + i); y = w ^ mark
            some = (y - 0x01..01) & (y ^ 0x80..80) & 0x80..80
            ? (some == 0) { 0 ↦ ^last, _ ↦ ^turn(i + 8) }
last:       → ^1(i + leading_zero_bytes(some))
```

- `some` sets bit 7 of the first matching byte (for `< n`, `n ≤ 128`, subtracts `n` directly; multiple tests OR together); `(some ^ (some - 1)) * 0x01..01` counts matching byte index in the top byte. The original loop runs the final turn so exits and traps stay exact.
- Value `0` can be a scan limit ([sought_zero.coda](../../tests/compiler/coda/graph/modules/sought_zero.coda), [captured.lyr](../../tests/stdlib/text/lines/captured.lyr)): `end = 10` tests `3`, never falling back to page size unless no limit value exists.
- Lyren `p < room` + `base + room ≤ mem_size` proves 8-byte readability; otherwise the scan adds the limit `addr < mem_size - 7`. That is the way for `next_coda`, which writes no check for an index that the types prove, as in the three tests of a [JSON string](../../.x/bench/json_lines.md#without-a-check-of-the-address--30-december-2026). Startup costs ~40 ops; 30-byte scans take ~1/3 the ops.

### Sixteen bytes in a vector

`seek_x64` and `seek_a64` share the ordinary byte tests and let [eight.lyr](eight.lyr) write four more blocks in front of those above:

```text
first (i):  end' = end - 15; room' = room - 15; mark = splat_byte(10)
            ? (15 < end) { 0 ↦ ^first8(i), _ ↦ ^turn(i) }
turn (i):   ? (i < end' && start + i < room') { 0 ↦ ^first8(i), _ ↦ ^vector }
vector:     some = vbits.i8 (veq.i8 (load128(base + start + i), mark))
            ? some { 0 ↦ ^turn(i + 16), _ ↦ ^last }
last:       → ^1(i + lowest_bit(some))
```

- On x86-64, `some` has one exact bit per byte. `< n` flips bit 7 of both sides and compares signed (`pcmpgtb`), and `vbits.i8` is `pmovmskb`: one SSE2 instruction each.
- AArch64 compares unsigned bytes directly with `vlt_u.i8` (NEON `cmhi` with reversed operands). Wasm and untuned profiles keep `seek`.
- AArch64 also handles loops that **continue** on `byte <u n` for a
  literal in 1..255. Their zero edge exits when `n - 1 <u byte`.
  Reverse the operands of the unsigned comparison, with no truncation
  or wrap. In particular, the [ASCII scan](../../tests/compiler/coda/graph/modules/sought_ascii.coda)
  stops at the first byte above 127. Keep the original path for a
  dynamic cutoff, zero or any cutoff above 255.
- In `seek_a64` an eight-byte miss goes to the original loop with `i + 8`.
  The sixteen-byte guard already failed, so a second word would repeat
  the failed bound. If the address reaches the end of memory, the original
  loop still decides whether to read and trap. The [tail cases](../../tests/compiler/coda/graph/vector_loops.txt)
  include the first byte after a word and the last word of memory.
- On AArch64 each byte of the [comparison mask](../../tests/compiler/coda/graph/modules/sought_bare_a64.coda)
  is zero or 255. Continue if the OR of its two halves is zero. Otherwise
  select the first nonzero half `w`. For a first match at byte `k`,
  `w & -w` equals `1 << (8 * k)`. Multiplying by `0x0001020304050607`
  shifts byte `k` into the high byte. Shift right 56 and add eight
  for the second half. With several comparisons the
  [eight-byte tail](../../tests/compiler/coda/graph/modules/sought_plain_a64.coda)
  duplicates the guarded word in a vector and uses just the low half.
  A single upper cutoff also uses this tail. Other single comparisons
  keep their word test and high-bit calculation.
- Both AArch64 paths can [return the index](../../tests/compiler/coda/graph/modules/sought_frame_a64.coda)
  on a hit. Every byte test must compare with a literal in 0 through 255
  and lead on a match to the same block with no parameters. Its only
  instructions may be one optional `leave` and the return of the loop
  index. Copy the `leave` exactly. For a switch, a dynamic operand or
  a larger literal the low byte alone can give a false hit. In these
  and all other unproved cases the original loop resumes at the hit.
  Misses keep the same bounds and trap behavior.
- With a packed mask, `lowest_bit` needs no new instruction: `(some & -some) * 0x09af` has a different number in bits 12 to 15 for each of the 16 places, which picks half a byte of an `i64` literal.
- The three tests of a JSON string take 27 instructions per 16 bytes, against 35 per 8. The test vectors stand [behind the function](../arch/x64/README.md#large-literals), so no turn makes them again. See the [times](../../.x/bench/json_lines.md#sixteen-bytes-at-a-time--30-december-2026).
- Each loop adds about 300 cells. A tiny module can exceed the growth limit of a pass, answers `too large` and keeps the loop as it is.

### ASCII decoding on Apple M2 Max · 31 December 2026

Build a Full driver with [charset.decode](../../lyren/std/encoding/charset.lyr)
and the `us_ascii` argument. Read two copies of a source separated by
NUL, validate UTF-8 and split once. In each iteration compare the string
view returned by the decoder to the second copy and check the total number
of successes. Use `lyr build` and replay its same Coda input
through `wide bare lanes aarch64` with the optimizer at `56c6e5550c` and
with the added test. Use the same native writer. Include startup, take
two warmup pairs and 25 alternating AB/BA pairs with `/usr/bin/time -l`.
Results are median process times and median paired changes for 512
iterations per process on three ASCII files under `lyren/std/text`.

| Source | Before (ms) | After (ms) | Time | Cycles | Retired |
| --- | ---: | ---: | ---: | ---: | ---: |
| normal/forms.lyr | 12.92 | 8.20 | −36.0% | −49.9% | −57.1% |
| case/tables.lyr | 8.91 | 6.53 | −24.2% | −41.8% | −52.0% |
| unicode/kinds.lyr | 8.58 | 6.42 | −24.3% | −41.0% | −50.8% |

At 200,000 iterations on runs of `x`, seven bytes took 3.9% longer,
eight took 5.8% less time and sixteen took 9.4% less. Median peak
footprint was unchanged in this run. The object grew from 9,094 to
9,366 bytes. The loop uses a guarded `ldr q` and `cmhi.16b`.

## A store indexed from the limit

When there is no byte search to widen, `seek_x64` can change the index
of a [strided store](../../tests/compiler/coda/graph/modules/stepped_store.coda).
The loop tests `i <u limit`, stores at `base + i` and adds a step to `i`.
[distances.lyr](distances.lyr) carries `d = i - limit` instead. It adds
`limit` to the base on entry and tests `d <s 0`. The addition on the
back edge can then supply the sign for the next test. The store keeps
its address modulo 2^32 and stays behind the test, even on an empty trip.

The positive limit and the step are at most 2^31. On entry, the initial
index must be at most `limit + 2^31 - 1` so the difference fits a signed
word. Every taken turn starts with `-limit <= d < 0`. Adding the step
keeps the result in the signed range, and the original unsigned addition
cannot wrap. A bound from a switch holds only below its true destination
when that block has no other incoming edge.

The index has exactly three reads, in the test and the two additions.
Only the jump back may read the next index. The [reader count](use_counts.lyr)
saturates at four to distinguish a fourth use. Keep the original loop
when a literal rules out a second turn or gives a zero step.

The two rewrites share a table of loop headers and back edges. A search
that can widen takes priority and replaces any store rows. If the block
or value table cannot hold a widened search, the pass can still rewrite
stores. Each needs four spare values and no new blocks.

## Request size

[credit.lyr](credit.lyr) charges groups upfront; `some` and `all` refund part for functions with `< 64` blocks (`work = cells + 16*blocks`): after group 1, up to `8/unit` off base price (functions `≤ 4,096` work); for `≤ 4,096` cells with no change, up to `12/unit` for skipped rewrite/verify (capped at half pass rate and half group price; refused rewrites refund 0; balance never increases).

## A base that a loop scales

[hoist.lyr](hoist.lyr) + [spread.lyr](spread.lyr) distribute single-use in-loop sums out of literal scales (`< 4,096`, incl. shifts; combining `(base + i*2)*4` → `i*8 + base*4`) and literal offsets (`k + (base + i)` → `i + (base + k)`), leaving 1 `lea` on x86-64 / shifted `add` on AArch64 (always wrap-safe; [scaled_return.coda](../../tests/compiler/coda/graph/modules/scaled_return.coda); up to 32 sums/fn, ≤ 4 extra values each, call-free loops only; shared per `(base, factor)`). Runs after [`assured`](assured.md) + `dead` + `share` (which remove checks reading `s`); outer-loop indices hoist out of inner loops too. On Apple M5: scaled bases cut instructions 7.0% (`heapsort`), 6.4% (`fannkuch-redux`), 2.0% (`spectral-norm`); offset literals cut another 9.8% (`heapsort`), 6.8% (`nbody`), 4.8% (`sieve`), 4.8% (`fannkuch-redux`); cycles flat within noise.

## An address carried around a loop

When an i32 index starts at zero and advances by one, a load at
`base + i * stride` can use the base on entry and add the stride on
the jump back. This gives the same address modulo 2³² on every visit.
The loop condition stays the same. The load and its bounds check stay
where they were, even when the loop can finish without reading anything.

[walking.lyr](walking.lyr) takes one such address in a call-free loop
with one jump in and one back. The base must be available on entry.
The load must dominate the jump back, so the literal stride is available
there too. A private product frees its number for the next address.
The current address becomes a header input and can still leave on an
[early exit](../../tests/compiler/coda/graph/modules/walking.coda).
The header must have room for that input.

Keep a literal base in the displacement and leave small scales to the
addressing mode. Strides from 9 through 4095 fit an immediate add on
AArch64 and exceed the scales of an x86-64 memory operand.

## A read at a fixed address

[hoist.lyr](hoist.lyr) can move an ordinary scalar load from a loop
body to an unconditional preheader, even when the loop can run zero
times. The address must be a literal. Add the width minus one,
reject unsigned wrap and compare the last byte's page to the declared
page count. This also works at the [4 GiB limit](../.x/spec/semantics.md). A memory with more
than 65,536 pages has addresses of 64 bits. Every literal below 2^32 is inside there, and a
greater one stays in the loop, as in
[wide_headers](../../tests/compiler/coda/graph/modules/wide_headers.coda).

[steady.lyr](steady.lyr) checks the loop members for calls and memory
changes in one walk. A call blocks ordinary hoisting, unless it is a
[quiet call](README.md#quiet-calls) that left the loop. Only the reads of
fixed addresses still go if no call of the loop writes memory. The callee
may have a loop or a trap of its own then, as a read moves up past the call
and not the call itself. Other values stay, since each would need a
register that the call leaves alone. In
[loop_headers](../../tests/compiler/coda/graph/modules/loop_headers.coda)
`guarded` and `product` lose their reads, and `written`, `passed_on` and
`stored` keep them. A memory barrier still allows pure computations. Only unmetered modules qualify. A module
with threads does, since each place that [orders memory](threads.md#plain-accesses-between-two-orders) counts as a write here.
In loops of up to 16 blocks the load can be anywhere. In loops of 17
through 32 blocks first look for a fixed, in-bounds load in the header.
Every trip visits it. This limits the risk of keeping values live over
many branches just for a rare path. Still check all paths back to the
header for writes. The address and the load share the usual
twelve-instruction budget with other invariants.
Only after both fit can the old load be omitted. See the
[boundary cases](../../tests/compiler/coda/graph/forward.md#fixed-reads).

## A read in an arm

A guard often stands in front of a read, as in `? i < len { 0 ↦ slow, _ ↦ fast }`. The base
that `fast` reads at a fixed address is then unknown to the next guard, since `fast` does
not stand above it. [early_reads.lyr](early_reads.lyr) lets such a read go up to the switch
if the arm leads to a block that reads the same address again. Then
[loads](checks.md) takes the later reads out.

The read is total there, one edge leads to the arm, and nothing in front of it in the arm
can write. So the value is the same, whatever else happens. To see whether it is worth it,
the pass looks at up to 24 blocks behind the arm and ends at a loop or at anything that may
write. In [arm_reads](../../tests/compiler/coda/graph/modules/arm_reads.coda) `again` has
one read instead of two. `once` and `apart` read only once on each way, `called` and
`behind_write` call a function that writes, and two edges lead to the arm of `two_ways`.

## A read on the entry edge

[steady.lyr](steady.lyr) moves the first ordinary scalar load of a loop
header into a new block on its unique outside edge. The header dominates
all its latches and the outside predecessor dominates the header. A switch
can skip the loop entirely. Splitting just the entering edge preserves
that choice even when the address would trap. The new block takes no
parameters and forwards the original edge arguments.

Only up to three i32 literals and wrapping additions may precede the read.
Each operand must already dominate the outside edge or come from that
prefix. This excludes loop parameters. Every path back to the header must
leave the loaded bytes untouched. Check all members with
[memory versions](memory_versions.lyr): allow plain stores provably
disjoint from the loaded range and direct calls whose `!args` grants or
callee writes leave it untouched. A store confined to an exit is harmless.
A potentially aliasing store or opaque action on any latch rules out the move.

Skip metered modules. Bound the search to 96 blocks and 384
values per function and 16 blocks per loop. Try one prefix per function
only when ordinary loop motion found nothing. The [edge table](detours.lyr)
reuses scratch space after loop analysis, so that rewrite runs alone.
See [steady_reads](../../tests/compiler/coda/graph/modules/steady_reads.coda)
for a conditional entry, two latches and a wide load.

## A word for the next turn

A loop can read what its last turn has written (M16):

```text
^1(i, s):  ? i <u n { 0 ↦ out, _ ↦ ^2 }
^2:        x := ld32 [p + 4 × i - 4]   y := x + ld32 [p + 4 × i]
           st32 [p + 4 × i], y         → ^1(i + 1, s ⊕ y)
```

[handed.lyr](handed.lyr) finds such a load, and [handing.lyr](handing.lyr) writes a copy of the
loop that has `x` as one more input. Its jump back hands `y` on. In front of it stand the test
and the load of the first turn, so a loop without turns reads nothing, and a load that traps
does so where it did. No later load can trap, since the store before it has not.

- **Address.** Take both addresses apart into sums of values times literals, modulo 2^32. An
  input of the loop is in the next turn what the jump back gives it. Then the sums have to be
  equal. So no order of the two and no bound of `i` is needed, and a fixed address counts as
  well: a counter in the memory stays in a register, and each turn only stores it.
- **Order.** The store is the last step of a turn that writes, on each way to the jump back.
  Edges inside of a turn lead to later blocks, so all other stores have run before it. Nothing
  in front of the load may write, trap in another way or spend.
- **Word.** Both have the same width of at least 32 bits and the same type.
- **Loop.** It has no other loop and no call inside, one way in, one jump back, at most 16
  blocks and 512 bytes. Modules with threads or wide memories stay as they are.

`cases` looks for these loops if it finds nothing else, in front of `abreast`. If a value leaves
the loop, the old loop stays as the way out. In
[handed_on.coda](../../tests/compiler/coda/graph/modules/handed_on.coda) `written_behind`,
`two_further`, `narrow`, `half` and `one_way` must not change.

## A loop that a switch can skip

A loop often stands behind a test, as in `? n { 0 ↦ out, _ ↦ loop }`. No block leads to it
alone, so there is no place in front of the loop where an invariant runs only if the loop
does. If nothing else of a function moves, [entries.lyr](entries.lyr) gives the edge a block:

```text
^0:  ? n { 0 ↦ ^3(7), _ ↦ ^1(n, 0) }        ^0:  ? n { 0 ↦ ^3(7), _ ↦ ^1 }
                                            ^1:  p := x × x            → ^2(n, 0)
^1(i, s):  p := x × x   t := s + p ...      ^2(i, s):  t := s + p ...
```

- The edge has to be the only one into the loop from outside. So two arms of a switch that
  both enter it get no block, nor does a loop with two entries.
- Only what each turn does can move, as many of these loops have few turns. So a value in
  a rare arm stays there, and so does all of a loop with a call that stays.
- It is the same work as in front of any other loop: whole instructions that cannot trap,
  and loads of fixed addresses in the memory. Checks, charges and other actions keep their
  order and their number.
- The block exists only if something stands in it. The next run finds a loop with a block
  in front, so no edge gets a second one, and products can come apart there, too.

In [loop_entries.coda](../../tests/compiler/coda/graph/modules/loop_entries.coda) `plain` and
`skipped` are the same loop in both shapes, and `both_arms`, `calling` and `rarely` must not
change. Of the 20 programs of [AWFY](../../.x/bench/awfy/README.md) and of the
[library](../../.x/bench/std/) that were compared, two have such a loop: `sort` takes 110.7
instead of 115.1 million cycles on an Apple M2 Max (41 runs in turn while other builds ran,
with as many instructions), and `groups` 0.3 % fewer instructions in the same time. Eight
tools of the compiler have none. The optimizer does at most 0.2 % more work for them.

## A counter that only stops the loop

[remaining.lyr](remaining.lyr) converts a loop with one entry, a direct
back edge and a literal start `a < n` into a countdown from `n - a`.
The test `i <u n` and the step `i + 1` or `1 + i` must be the only
[readers](regroup.lyr) of `i`. The countdown switches directly on zero
and steps by `i - 1`, which is safe even at `n = 2^32 - 1`.
[ahead](ahead.lyr) and [abreast](abreast.lyr) recognise that form.
`even.without` strips at most one addition. See `remaining_two_adds` and
`remaining_large_case` in [remaining.txt](../../tests/compiler/coda/graph/remaining.txt).
Both edit [the same loop](../../tests/compiler/coda/graph/modules/remaining.coda).

## A value that few ways read

[sink.lyr](sink.lyr) sinks pure, non-trapping, non-load/non-call computations (and their private inputs) down to the lowest single-switch-arm dominator of all readers without crossing any loop entry (skipped in irreducible loops). On Apple M5: cuts instructions 13.0% (`spectral-norm`), 6.2% (`sieve`), 3.1% (256-byte hash), 2.0% (`fannkuch-redux`), 0.6% (`nbody`); `binary-trees` and `mandelbrot` within 0.2%.
