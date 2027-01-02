# Standard operation families

[Contents](README.md) · [Cases](../tests/operations.jsonl)

Schemas extend [library profile 1](19-services.md) under `env.std`. The last data argument is the pipeline input; bare inputs move, `ref` borrows, `mut` borrows exclusively, and returned views keep their loan. `N` is a checked natural extent, `E`/`F` are input effects, and `index` has target width. Count mutation, cleanup, callback and provider effects where they run. Sinks and comparators are ordinary values (no receiver search). See [GPU](../../std/gpu.md) and [derivatives](../../std/grad.md).

## Traversal

| Path | Inputs | Result |
| --- | --- | --- |
| `iter.take` | `n`, `iter[A,E]` | `iter[A,E]` (at most `n` items) |
| `iter.zip` | `iter[B,F]`, `iter[A,E]` | `iter[(A,B), E union F]` |
| `iter.zip_exact` | `len eq`, `exact[B,N,F]`, `exact[A,N,E]` | `exact[(A,B), N, E union F]` |
| `iter.enumerate` | `iter[A,E]` | `iter[(nat,A), E]` (index storage accounted) |
| `iter.fold` | init `B`, `(B,A) -> B / F`, `iter[A,E]` | `B / E union F` |
| [`iter.fields.split`](../../std/iter/fields.lyr) | delimiter `char` or `str`, input `str` | pull source of [fields](46-library-laws.md#pull-operations) |
| [`iter.sum_ops.sum`](../../std/iter/sum_ops.lyr) | pull source of `A` with effects `E`, `summable A` | `A / diverge, fail overflow, E` by [checked left fold](46-library-laws.md#pull-operations) |
| `iter.any` | `ref A -> bool / F`, `iter[A,E]` | `bool / E union F` |
| `iter.find` | `ref A -> bool / F`, `iter[A,E]` | `option A / E union F` |
| `iter.count` | `iter[A,E]` | `nat / E` + required exact arithmetic |
| `iter.reverse` | `double_ended[A,E]` | `double_ended[A,E]` |
| `iter.chain` | `iter[A,F]`, `iter[A,E]` | `iter[A, E union F]` |

Advance the pipeline input first. `zip` retains a left item across right skips, releases unmatched items on stop, stops at the first end and closes both; `chain` exhausts the pipeline input first; `take 0` polls nothing; `find`/`any` stop at first success; `fold` associates left. Exact iterators certify remaining emissions on normal exhaustion (`skip` preserves count, `emit` decrements, `done` requires 0; `map` keeps it, `filter` may lose it). `count` counts in `nat`, preserving pulls/failure/divergence/cleanup, charging `alloc, fail oom` if dynamic storage is needed (a [text view](14-data.md#traversal-and-chunking) bounds every prefix; move the accumulator without duplicating digits).

### One traversal protocol

[Traversal](19-services.md#required-operation-contracts) uses one advance op under `env.std.iter`, ordinary calls, [projections](26-destruction.md#field-projection-functions) and effects (no loop syntax, method search or implicit executor):

```lyren
let env.std.iter.(from, filter, map, take, collect)

let names :=
  users
    |> from
    |> filter .active
    |> map .name
    |> take 8
    |> collect
```

Stages construct left-to-right without pulling; `collect` pulls at most 8 matches, keeping source, callbacks and allocator live only for their loans and cleanup. Setup, pulling and closing have distinct effect/cost summaries.

| Type under `env.std.iter` | Guaranteed observation |
| --- | --- |
| `iter A` | Emitted `A` may survive later pulls (within `A`'s lifetime) |
| `lending A` | Shared view of `A` valid only during this step |
| `exact A n` | Ordinary iterator with `n` remaining emissions on normal exhaustion |
| `splittable A n` | Exact iterator with checked independent prefix partition |

Forget capabilities via explicit dictionary projection (no structural subtyping, ambient registration or runtime representation test; generic bodies check only declared capabilities).

#### Implementing a source

`derive advance` pairs owned state `S` with `S -> step S A` (`done`, `skip s`, `emit (a, s)`), deriving `map`/`filter`/`take`/`fold` when usage/cleanup hold (`from` supplies initial state). For reusable buffers, `derive_lending` checks producers under a fresh step lifetime whose success continuation receives the view and exclusive resume permission *after* that lifetime ends (backing state stays stationary during the loan; continuation is inlineable). In general, items are indexed by step lifetime (constant family = ordinary iteration; mutable views need exclusive loans and disjointness proofs for simultaneous views). Steps package item and suspended successor so the successor cannot be advanced/moved/dropped while a view lives; discarding releases item before closing successor; closing consumes state once with no extra allocation, refcount or runtime loan flag.

#### Retaining an item

Callbacks check for *every* fresh step lifetime, tracking dependencies through tuples, closures, futures, handlers, dictionaries and sinks; returned values outlive the step only if type, captures and cleanup have no step dependency:

- `map` returning a detached value restores `iter` (identity keeps the loan; copying a field detaches; never clone). `filter` borrows for its predicate, forwards on match, and drops rejects before the next pull.
- `take`/`enumerate` preserve lending restrictions; `zip` ties pairs to both steps (holding left loan across right skips/suspensions, rejecting overlapping pulls); `chain` checks both sources against the output contract.
- `fold` accumulators must be step-independent; `find` cannot return a cursor-bound loan; `collect`/buffering/sending/returning cursors enforce the same escape check (loans into external slices may survive with the slice). Disjoint mutable slice iterators yield independently retained refs; overlapping sliding mutable windows lend only per step.

**Suspension, cancellation & remaining emissions.** Async `advance` suspends in place (`future`/`.await` drive terminals; a `map` returning futures yields futures *as data*, never auto-awaited). At most one advance per cursor is active: `pending` keeps suspended op/wake/extent without replaying prefixes (`skip` completes an advance, never stands for pending); step loans crossing suspension follow [frame/migration rules](28-computation.md) with no background prefetch. Cancellation stops demand, joins outstanding work, unwinds consumers before lenders, finishes mandatory close and applies [scope arbitration](29-concurrency.md#scope-arbitration) (caught errors count as emissions; escaping failures end without normal exhaustion).

Exact remaining counts (`n`, `m` in `nat`): `map`/`enumerate`/`reverse` -> `n`; `take k` -> `min(n, k)`; `zip` -> `min(n, m)`; `zip_exact` (with `n = m`) -> `n`; `chain` -> `n + m`; `filter` -> `[0, n]` (`0` if `n = 0`). Checked cardinality proofs refine intervals (size hints do not). Counts prove neither termination, absence of skips, nor callback reusability (use call-count bounds for [one-shot captures](21-resources.md); `filter f |> take 1` may call `f` many times). Revalidate extent per step; check index/byte conversions before allocation; drop only initialized prefixes on failure; proved counts may remove growth checks, never required pulls, OOM paths or destructors.

#### Partition, parallel execution and SIMD

`split_at k` consumes `splittable A n` with `k <= n`, returning two `splittable` halves (`k`, `n - k`, either possibly empty) covering the stream without gaps/duplication, with independent state/cleanup, disjoint writable storage, shared immutable backing if borrowed, and no callback calls (exactness/reverse/contiguity alone grant no split; `filter` loses output-index splitting).

Parallelism uses explicit [scoped tasks](29-concurrency.md) per partition (checking transfer/loans/usage/budgets, preserving ordered output regardless of completion order, tracking initialized prefixes separately, joining all users before freeing shared backing, never adding hidden schedulers/heaps in freestanding builds). Transformations must preserve all pulls, failures, cancellations, cleanups and effects (no unsafe speculative polls past short-circuits).

Contiguous partitions of length `p` and lane width `w` issue `<= floor(p / w)` full blocks plus `p mod w` tail items (proving range, alignment, aliasing and target support per block; masked tails must avoid observable inactive-lane accesses/faults/callbacks, else scalar tails; no cross-partition loads; e.g., length 8 split at 3 with `w = 4` gives 3 scalar left, 1 block + 1 scalar right). Fusion, vectorization and parallelism are independent: keep lane order and first-failure semantics; regrouping reductions needs [checked associativity](02-language.md#laws-and-optimization) and identity (plus commutativity for permutation) covering overflow/rounding/effects (keep sequential folds for IEEE floats). Report surviving buffers/calls/checks/costs/scalar tails in [inspection](45-inspection.md). See [S0](../../bootstrap/traversal/), [iter](../../std/iter.md), [traversal cases](../tests/operations/traversal/), [model limits](../tests/models.md#traversal-models) and [pull laws](46-library-laws.md#pull-operations).

## Functions

See [pairs](46-library-laws.md#pairs) and [curried calls](02-language.md#curried-calls-and-product-adapters).

| Path | Inputs | Result | Definition |
| --- | --- | --- | --- |
| `function.same` | `A` | `A` | `same x = x` |
| `function.constant` | `A`, `B` | `A` | `constant x y = x` |
| `function.compose` | `B -> C / F`, `A -> B / E`, `A` | `C / E union F` | `compose g f x = g (f x)` |
| `function.flip` | `A -> B -> C / F`, `B`, `A` | `C / F` | `flip f x y = f y x` |
| `function.curry` | `(A, B) -> C / F`, `A`, `B` | `C / F` | `curry f x y = f (x, y)` |
| `function.uncurry` | `A -> B -> C / F`, `(A, B)` | `C / F` | `uncurry f (x, y) = f x y` |
| `function.on` | `A -> B / E`, `B -> B -> C / F`, `A`, `A` | `C / E union F` | `on part f x y = f (part x) (part y)` |
| `function.tap` | `ref A -> () / F`, `A` | `A / F` | `tap look x = (look x; x)` |

`compose` runs `f` before `g`; `on` evaluates `part x` before `part y`; `tap` lends `x` then returns it. Laws: `compose same f = f`, `compose f same = f`, `compose (compose h g) f = compose h (compose g f)`, `flip (flip f) = f`, `curry (uncurry f) = f`, `uncurry (curry f) = f`, `on same f = f`, `tap (constant ()) = same`; and for pure terminating functions: `compose (constant x) f = constant x`, `compose f (constant x) = constant (f x)`, `on (compose q p) f = on p (on q f)`. See [function laws](../../../tests/cli/function_laws.lyr) and [module](../../std/modules.md#functions).

## Optional values

Callbacks run at most once; unreturned inputs drop. `fold` takes `none` then `some` answers; `or_else` runs only on `none`; `filter` lends its value.

| Path | Inputs | Result | Equational definition |
| --- | --- | --- | --- |
| `option.fold` | `B`, `A -> B / F`, `option A` | `B / F` | primitive (`fold none some = same`) |
| `option.map` | `A -> B / F`, `option A` | `option B / F` | `fold none (compose some f)` |
| `option.and_then` | `A -> option B / F`, `option A` | `option B / F` | `fold none f` |
| `option.flatten` | `option (option A)` | `option A` | `fold none same` |
| `option.filter` | `ref A -> bool / F`, `option A` | `option A / F` | `filter (constant true) = same`, `filter (constant false) = constant none` |
| `option.or_value` | `A`, `option A` | `A` | `fold x same` |
| `option.or_else` | `() -> option A / F`, `option A` | `option A / F` | `compose (or_else f) nothing = f`, `compose (or_else f) some = some` |

With `nothing () = none`, all effectful laws hold: `map same = same`, `map (compose g f) = compose (map g) (map f)`, `compose (and_then f) some = f`, `and_then some = same`, `and_then (compose (and_then g) f) = compose (and_then g) (and_then f)`, `or_else nothing = same`, `or_else (compose (or_else g) f) = compose (or_else g) (or_else f)`. See [option laws](../../../tests/cli/option_laws.lyr) and [module](../../std/modules.md#optional-values).

## Results

Callbacks run at most once; unreturned inputs drop (`X`, `Y` are error types). `fold` takes `ok` then `err`; `or_else` runs only on `err`; `transpose` maps `none` to `ok none`.

| Path | Inputs | Result | Equational definition |
| --- | --- | --- | --- |
| `result.fold` | `A -> B / F`, `X -> B / F`, `result A X` | `B / F` | primitive (`fold ok err = same`) |
| `result.map` | `A -> B / F`, `result A X` | `result B X / F` | `fold (compose ok f) err` |
| `result.map_err` | `X -> Y / F`, `result A X` | `result A Y / F` | `fold ok (compose err f)` |
| `result.and_then` | `A -> result B X / F`, `result A X` | `result B X / F` | `fold f err` |
| `result.or_else` | `X -> result A Y / F`, `result A X` | `result A Y / F` | `fold ok f` |
| `result.flatten` | `result (result A X) X` | `result A X` | `fold same err` |
| `result.or_value` | `A`, `result A X` | `A` | `fold same (constant x)` |
| `result.swap` | `result A X` | `result X A` | `fold err ok` |
| `result.to_option` | `result A X` | `option A` | `fold some (constant none)` |
| `result.from_option` | `X`, `option A` | `result A X` | `option.fold (err e) ok` |
| `result.transpose` | `option (result A X)` | `result (option A) X` | `option.fold (ok none) (map some)` |

Effectful laws: `map same = same`, `map (compose g f) = compose (map g) (map f)`, `compose (map g) (map_err f) = compose (map_err f) (map g)`, `compose (and_then f) ok = f`, `and_then ok = same`, `and_then (compose (and_then g) f) = compose (and_then g) (and_then f)`, `compose swap swap = same`, `compose swap (map_err f) = compose (map f) swap`, `compose swap (or_else f) = compose (and_then (compose swap f)) swap`, `compose to_option (from_option e) = same`, `compose (from_option e) to_option = map_err (constant e)`, `compose (fold (option.map ok) (compose some err)) transpose = same`. See [result laws](../../../tests/cli/result_laws.lyr) and [module](../../std/modules.md#results).

## Integers

For [`env.std.num.T`](15-numeric.md#one-module-for-each-type) (`T` in `u8..u64`, `i8..i64`; `U` = unsigned peer), ops return exact values or `num.overflow` (`too_large` / `too_small` only below min `T`) without wrapping, failing or allocating:

| Path | Inputs | Result | Scope |
| --- | --- | --- | --- |
| `lowest`, `highest` | | `T` | all |
| `least`, `greatest`, `clamp` | `T, T` / `T, T, T` | `T` | all (`clamp` order-agnostic on bounds) |
| `distance`, `size` | `T, T` / `T` | `U` | all / signed (`size x = distance x 0`) |
| `power` | `u32` (exp), `T` | `result T overflow` | all (`power 0 x = 1`, `power (n+1) x = power n x * x`) |
| `gcd`, `lcm` | `T, T` | `T` / `result T overflow` | unsigned (`gcd x 0 = x`, `gcd x y * lcm x y = x * y`) |
| `root`, `digits` | `T` | `T` / `u32` | unsigned (`root x^2 <= x < (root x + 1)^2`; `digits x <= n+1 <=> x < 10^(n+1)`) |

The [general functions](../../std/num/README.md#integer-operations) in
`env.std.num.integer` use the [implicit dictionary](18-interfaces.md#one-operation-one-name)
`unsigned T` for `gcd`, `lcm`, `root` and `digits`, and `powered T` for `power`.
The exponent is always a `u32`. In `power 3 x` the base `x` determines `T`.
Both arguments of `gcd` and `lcm` must have the same type.

Also `least highest = same`, `greatest lowest = same`, `clamp a b x = greatest (least a b) (least (greatest a b) x)`, `clamp a b = clamp b a`, `least x y + distance x y = greatest x y`, and `gcd x y` is the greatest common divisor. Exhaustive [u8](../../../tests/stdlib/num/unsigned_laws.lyr) and [i8](../../../tests/stdlib/num/signed_laws.lyr) laws live under [numbers](../../std/modules.md#numbers).

The pure [HTTP path extractor](../../std/http.md#requests)
`http.segment_u32 : str -> option u32` gives `some n` exactly when
`num.u32.parse` gives `ok n` on the whole input. Every parse error gives
`none`. Like [`segment`](14-data.md#matching-path-segments), the extractor
does no URL decoding.

## Storage, text and services

[Indexing](30-execution.md#indexing) may `fail bounds`; `slice.get`/`slice.at` cannot. See [prelude text](14-data.md#operations-of-the-prelude), [text ops](14-data.md#text-operations), [Unicode](49-unicode.md#fields-trimming-and-word-boundaries), [regex](50-regex.md) and [globs](../../std/text.md#globs).

| Path | Inputs | Result / contract |
| --- | --- | --- |
| `sized.len` / `slice.len` | `ref T` (sized) / `ref slice[A]` | `index` (O(1)) |
| `slice.get` / `slice.at` / `slice.split_at` | `index`/`fin N`/`fin (N+1)`, slice | `option (ref A)` / `ref A` / disjoint mutable halves |
| [vec operations](#collection-storage) | fixed or growable owner | see below |
| `deque.pop_front` | `mut deque[A]` | `option A` |
| `map.get` / `map.insert` / `set.contains` | `ref K`, map/set | `option (ref V)` / `result (option V) (K,V,capacity_error)` / `bool` |
| [Packed sets and sequences](../../std/succinct.md) | provider and shape or input, then queries by shared loan | [Membership, rank, select and range laws](46-library-laws.md#packed-sets-and-sequences). Construction and Roaring insertion may fail with `oom`. Invalid shapes or input order can fail with `bounds`. Queries allocate nothing. |
| `str.from_utf8`, `str.slice`, [`str.slice_at`](14-data.md#views-and-evidence) | bytes / indices + `ref str` (+ evidence) | `result (ref str) index` / `ref str` |
| `str.chars`, `str.graphemes`, [`str.lines`](49-unicode.md#lines-and-their-endings), [`str.line_spans`](49-unicode.md#the-span-invariant) | `ref str` (+ `line_endings`) | `iter[char]` / `iter[ref str]` (pinned Unicode / `lf_crlf`) / `iter[line_span]` |
| [`mem.reserve`, `mem.release`](#blocks-of-a-provider) | `layout`, [`ref p`](25-placement.md#providers-in-a-program) with `serves p` / `owned_block[R]` | `result owned_block[R] oom` / `()` (provider effects) |
| `io.flush`, [`fs.glob`](../../std/fs/README.md#matching-names), `net.accept` | writer / `ref str, ref str` / listener | `result () io_error` / `result (list str) io_error` (`fs.read, alloc, fail oom`) / `result stream net_error` |
| `net.url.parse`, `sync.send` | `ref str` / `A, mut sender[A]` | `net.url.url / fail net.url.problem`; `result () (A,send_error) / async, state r` |
| `simd.load`, `simd.store` | `ref`/`mut slice[A,N]` | `lanes[A,N]` / `()` at [element alignment](35-abi.md#portable-lane-access) ([simd.bitmask and other lane ops](35-abi.md#lane-operations)) |
| `simd.of_bytes_le`, `simd.of_bytes_be` and inverses `simd.bytes_le`, `simd.bytes_be` | `lanes[u8,N × k]` ↔ `lanes[A,N]` | Pure [byte order conversion](35-abi.md#byte-order-of-lanes) for k-byte integer lanes |
| [autograd.squared_error](../../std/autograd/README.md#operations-and-laws) | ref variable x, ref variable y, mut tape | variable / alloc, state, fail oom, fail bounds. Sum the squared differences in row order. Reject unequal shapes. A seed g contributes 2g(x − y) to x and its negative to y. |
| [autograd.pull](../../std/autograd/README.md#operations-and-laws) | ref variable y, slice[f32] seed, mut tape | unit / state, fail bounds. Replace gradients by the derivative of the dot product of y and seed. Sum all contributions to a shared input. A wrong seed length leaves gradients unchanged. |
| `math.sum`, `proof.decide` | `(0, +), iter[A,E]` / decision evidence | left fold `A / E, op` (reordering needs law) / `decision P` |
| [`num.decimal.read_rounded`](../../std/exact.md#quoted-amounts), [`of_f64`, `near`](../../std/exact.md#binary-readings), [`times_rounded`](../../std/exact.md#decimals) | rounding, `u32 p`, text/`f64`/decimal | single rounding at `p <= 18` within `i64` units (ties-to-even for `near`; reject `p > 18`, malformed, nonfinite, out-of-range) |
| [`num.rational.limited`](../../std/exact.md#ratios), [`num.interval.square`, `sqrt`, `over`](../../std/exact.md#intervals) | `u64 cap` / `u32 p` + `ref ratio`/`interval` | nearest reduced ratio `denom <= cap` (tie: smaller denom, magnitude); tight bounds (`sqrt` outward `2^-p`, `p <= 63`); `by_zero`/`out_of_range` |
| [`num.f64.of_u64`, `to_u64`](../../std/floats.md#unsigned-counts), [`num.dual.wide_times`, `wide_over`](../../std/math.md#slopes) | `u64`/`f64` / `ref dual, ref dual` | ties-to-even / exact whole in `[0, 2^64)` (`±0 -> 0`); single-rounded finite slope with nonzero divisor, stepwise otherwise |
| [`stats.repeated`](../../std/stats.md#frequency-counts), [`paired`](../../std/stats.md#paired-readings), [`combine`](../../std/stats.md#combining-batches) | `u64 n, f64 x` / `empty, add, covariance, correlation, predict` / `ref sample` | `sample` (`0 -> empty`, nonfinite -> NaN spread); `u64`-bounded readings returning `option f64`; pooling (`empty` identity, `none` on overflow) |

Keep resident keys on map replacement, returning old values; capacity failures return inputs intact; equal keys hash alike (no implicit NaN policy, entropy or allocator); fixed small vecs spill only if provider allows; failed sends transfer nothing; release requires original allocation identity; fallible async close stays explicit.

**URL parts.** For [valid URLs/relative links](../../std/url.md), `net.url.parse` borrows all parts as written (escapes intact, no alloc/net); path is text; [optional parts](../../../tests/stdlib/net/url/choices.lyr) are `none` if absent or `some` (even empty); failure gives kind + 0-based byte offset. [`net.query.parse (net.query.encode p) = p`](../../std/url.md#query-pairs); lookup returns first match or `none`, `values_of` returns all in order.

**[Request cookies](../../std/http.md#request-cookies).**
`http.cookie.parse_sent : str -> list (string, string) / alloc, fail oom`
keeps field order and duplicates. Split on `;`, then the first `=`. A bare
token has an empty name. Apply `text.trim` to both parts, drop pairs with
two empty parts and keep every other character literally.
`value_of : str -> ref (list (string, string)) -> option string / alloc, fail oom`
gives the first exact match, including an empty value, or `none`.

### UTF byte encodings

In [`encoding.utf8`](../../std/encoding.md#utf-8-packets-and-files),
`decode` is `str.from_utf8`. For a text t, `encode t` copies its UTF-8 bytes
and `encode_file t` prepends exactly one `EF BB BF`. Both return a fresh
`vec u8`. The file decoders skip that prefix once if present. Error offsets
include the skipped bytes. Thus `decode_file` on the bytes of `encode_file t`
borrows t's spelling, even if t begins with U+FEFF.

`read_lossy i data` gives `done` when i is at or beyond the end. Otherwise
it gives `scalar (c, j)` for a valid scalar c at i or `replaced j` for a
[malformed maximal subpart](49-unicode.md#decoding-and-recovery), where
[i, j) is the consumed byte range. `decode_lossy` reads these steps from
zero, emitting c or U+FFFD respectively. `decode_file_lossy` starts after
the optional signature.

In [`encoding.utf16`](../../std/utf16.md#recovering-text),
`decode_lossy order` and `decode_file_lossy` use the same byte order and
framing rules as `decode order` and `decode_file`. Each unmatched surrogate
consumes one unit and emits U+FFFD. A missing required mark or a partial
unit remains an error. Lossy decoding produces owned text. Allocating
operations may fail with `oom`.

For [`encoding.utf16.stream`](../../std/utf16.md#streaming-utf-16),
`start mode order` keeps the initial unit and `file mode` consumes one
required mark. For any partition of the input, including empty chunks,
repeated `pull` followed by `close` gives the same scalars on success
or the same first flaw and byte offset as whole-input decoding in that
mode. A replacement is distinct from a literal U+FFFD. A result reports
only the bytes taken from the current chunk. `more` consumes the chunk,
and each output advances `position` even if it consumes zero new bytes.
Offsets include the mark. The decoder fails with `too_long` before the
accepted byte count overflows `u64`. It keeps no input loan and allocates
nothing.

For [`text.utf16_index`](../../std/text.md#indexed-utf-16-positions),
let v be a successful `from_in p t`. Then `len v = str.len t`,
`units v = utf16.units t` and `byte_at k v = utf16.place_of k t`.
For i at most `len v`, let s be the longest whole-scalar prefix of t
ending at or before byte i. Then `unit_at i v` gives
`at_offset (utf16.units s)` if `str.len s = i` and
`inside (utf16.units s)` otherwise. Larger i give `past_end`.
Construction may fail with `oom` and retains no loan of t. Queries
allocate nothing.

## Blocks of a provider

A program that builds its own collection asks a provider for bytes. The
[provider](25-placement.md#what-the-provider-observes) sees a layout, so a layout is a
value, and the size can be found while the program runs:

| Operation under `env.core.mem` | Type | Answer |
| --- | --- | --- |
| `mem.layout_of a` | `layout` | The size and alignment of one `a`, as `mem.size_of a` and `mem.align_of a` give them |
| `mem.layout_for a n` | `result layout out_of_range` | `n` slots of `a` at their stride. An overflow ends here, before any request |
| `mem.layout size align` | `result layout out_of_range` | Bytes without a type. The alignment has to be a power of two, and the size rounded up to it has to fit `index` |
| `mem.reserve shape r` | `result (owned_block {r}) oom / state r` | One request to the provider `r` with exactly this layout |
| `mem.release block` | `() / state r` | Gives the block back now |
| `mem.slots_of a block` | `result (mut (slice (slot a))) out_of_range` | The block as places without values, by an exclusive loan. It fails if the block is too small for one `a` or aligned too weakly |
| `mem.pointer_of block` | `ptr u8` | The address, for [raw access](23-provenance.md) under `unsafe` |

* [`serves p`](25-placement.md#providers-in-a-program) selects the provider methods.
  `reserve` names its provider, as `vec.empty_in r ()` does, and lends it shared, since a
  provider changes inside. The provider of a surrounding `with alloc r` is not asked.
* An `owned_block {r}` is an owner that moves. It keeps its origin, its layout and its
  provider, so a drop gives the block back without another input, and `mem.release` is that
  drop with a name. Neither destroys a payload. A block whose slots still hold values with
  a [duty](26-destruction.md#storage-obligations) is an error at its end, as for the slots
  of a `vec` that somebody else has filled.
* The region in the type is the whole check that a block goes back to where it came
  from. Two arenas have two regions, and nothing is compared while the program runs.
* A slot that is written becomes a value by the rules of
  [partial initialization](25-placement.md#destination-passing). Nothing reads a slot before.
* A pinned place is a block that nobody moves, so `pin` of a loan of its slots needs no
  other storage.

```lyren
let env.core.(
  effect.(attempt, state),
  failure.(oom, out_of_range),
  mem.(arena, mem),
  num.(u32),
  result.(err, ok),
)

let main : () -> u32 :=
  | () -> (
    let r := arena 2;
    match mem.layout_for u32 2 with
      | err _    -> 0
      | ok shape -> match mem.reserve shape r with
        | err _ -> 1
        | ok b  -> (
          let full := mem.reserve (mem.layout_of u32) r;
          mem.release b;
          match full with
            | ok _  -> 2
            | err _ -> 3
        )
  )
```

The arena has two slots, the first block takes both, and the result is 3. See the
[cases](../tests/ownership/resources/blocks.lyr).

## Collection storage

A `vec` owns a live prefix (`len`) and remaining slots (`capacity`); an exclusive writer may hold an unpublished tail. Storage policy selects slot origin without altering ownership, order or insertion semantics:

```lyren
let env.core.(
  array.(vec),
  mem.(mut),
  num.(u8),
)
let env.std.vec.(fixed, try_push, push, reserve, spare, put, finish)

let bounded :=
  | () -> (
    let xs := mut (fixed u8 4 ());
    xs |> try_push 7
  )

let append_pair :=
  | (xs : mut (vec u8)) (a b : u8) -> (
    let _    := (reserve 2 xs)?;
    let tail := mut (spare xs);
    put a tail;
    put b tail;
    finish tail
  )
```

One fallible `reserve 2` justifies both `put` writes with no `unsafe` or manual proof.

### One interface, explicit storage

Operations under `env.std.vec` share identities with `env.core.vec` (non-growing) and `env.alloc.vec` (provider growth). `C` = checked `vec` owner of `A`, `G` = growable `C` (fixed owners never gain growth from ambient handlers):

| Operation | Inputs | Output |
| --- | --- | --- |
| `fixed` / `empty_in` | `A, N, ()` / `provider R, ()` | empty inline `N`-slot owner / empty growable `vec` (cap 0, no alloc) |
| `len`, `capacity`, `view` | `ref C` | `index` / shared slice of published prefix |
| `try_push`, `pop` | `A, mut C` / `mut C` | `result () A` (no alloc) / `option A` (keeps cap) |
| `reserve`, `push`, `append` | `k`/`A`/`ref slice[A]` (copy `A`), `mut G` | `result () alloc_error` / `result () (A, alloc_error)` |
| `repeat`, `copy_within` | `A, n, mut G` / `from, to, count, mut C` (copy `A`) | `result () alloc_error` / `()` |
| `truncate`, `shrink`, `turn`, `pour` | `n`/`n`/`from, mid, to`/`n, mut C`, `mut C`/`G`/`mut C`/`G` | `()` / `()` / `()` / `result () alloc_error` |
| `spare`, `write`, `put`, `finish` | `mut C` / `A, mut guard` / owned guard | tail guard / `result () A` / `()` (needs static room) / `()` |

Moving an owner transfers its provider obligation (ambient [handlers](25-placement.md) never redirect growth/release; provider borrows must outlive last release; `send`/`sync` need both element and provider evidence). `push` reserves 1 then inserts (returning `(x, err)` on failure); `append` reserves full length atomically (loan of slice excludes `xs`); `repeat x n` reserves alike and adds `n` copies of `x`; `copy_within from to count` copies `[from..from + count)` onto `[to..to + count)` as if through a buffer if both lie in `[0..len)`, else it changes nothing; `slice.copy from to` copies the first `min` of both lengths; no op clones `x`. `truncate n` drops items past `n` last-first (O(1) without destructors, keeps capacity). `shrink n` sets the capacity to `max(len, n)` if that is less. It requests nothing, moves and drops no item and cannot fail, so it has no `alloc`. The storage behind the slots that stay goes back to the system or to later requests. A provider that counts slots, such as an `arena`, does not get them back. A vec of zero-sized items keeps its capacity. `turn from mid to` rotates `[mid..to)` before `[from..mid)` when `from < mid < to <= len`. `pour n ys xs` reserves and moves `ys[n..]` in order onto `xs` atomically.

### Reserve and relocation

For length `n`, capacity `c`, additional `k`, aligned stride `s`, and max valid array index `M` (index limit when `s = 0`), maintain `0 <= n <= c <= M`:

1. Reject `k > M - n` with capacity overflow before calling providers; if `k <= c - n`, succeed as a no-op (still requiring exclusive access).
2. Zero stride sets `c = M` on growth while keeping logical slots/loans/drops and a live aligned [provenance](23-provenance.md) origin.
3. Otherwise request exactly `s * max(n + k, min(M, 2 * c))` bytes at element alignment (saturating doubling; visible capacity = requested slots even if provider rounds up; no retry/fallback).
4. Renew/replace in [one transaction](25-placement.md#backing-storage): refusal preserves old origin, capacity, length, values and release duty while keeping performed provider effects observable.
5. Preflight relocation/release; move each live value once in order (no callbacks, cancellation, unused reads or source drops); publish new block and retire old duty once.

Successful growth renews authority even at the same address; live slices/iterators/tails block growth; reject relocating pinned elements (proven in-place append may preserve pinned elements; pinning the handle alone does not). Apply [storage obligations](26-destruction.md#storage-obligations) to inline moves, spills, arena resets, removals and rehashes.

**Initialization and rollback.** `spare xs` freezes `n, c` exclusively with `w = 0` (guard owns `[n, n + w)`, never forming slices of uninitialized slots). `write` initializes next slot and increments `w` atomically (returning input at `w = c - n`); `put` requires static room (`reserve k` gives `>= k`, each push/write spends 1, `finish` keeps remainder, rollback restores pre-guard bound, joins take min, discarded results prove nothing, unknown mutation invalidates). `finish` publishes `n + w`; unfinished guards drop `w` items in reverse order on every exit/cancel while keeping original `n` and reservations (rejecting suspension unless loan/stability/cancel cleanup survive).

### Sinks and costs

- `collect` binds the active allocation handler at construction (`collect_in r` selects `r`); exact extents reserve once before first pull (`0` still runs source protocol); unknown extents grow on demand (hints trigger no speculative alloc); fusion preserves order including pre-pull failure.
- Failed inserts drop the uninserted item, close residual source and clean up builder (failed initial reserve closes untouched source); default `collect` reports overflow/refusal via `oom`; retaining sinks need independent/long-lived items.
- `fill_into` is bounded (full dest never pulls) leaving residual source; `collect_as` uses sink contract; rings keep logical order across wrap/relocation; spills need explicit growable policies; hashed inserts check existing keys before capacity failure and finish fallible hash/eq/placement before moving entries.
- Proved fit erases allocation paths before checking `no_alloc`; fixed-arena dynamic requests still count as allocation. Known providers specialize without vtables, per-element tags, evidence alloc or runtime loan flags; static write counts erase `w`. Cost reports separate bounds checks, requests, bytes, transfers and cleanup; no rewrite erases provider calls or changes failure order. See [storage cases](../tests/operations/storage/) and [model protocol](../tests/models.md#storage-models).

## Orders and monoids

[Orders](../../std/modules.md#orders) (`less`, `equal`, `greater`) and monoids (`combine`, `empty ()`): `reversed (reversed o) = o`, `then r (then p o) = then (then r p) o`, `vec.search_pure o x xs = vec.search o x xs` (pure `o`, sorted `xs`), `combine (empty ()) x = x = combine x (empty ())`, `combine (combine x y) z = combine x (combine y z)`.

## Time of day

[`clock.reading`](../../std/time/README.md#time-of-day) counts nanoseconds from midnight in `[0, 86,400,000,000,000)` (count determines order). `at` accepts unsigned fields `< (24, 60, 60, 1,000,000,000)`, with `at (parts t) = some t` and parsing `show t` giving `ok t`. [`later d t` / `earlier d t`](../../../tests/stdlib/clock/midnight.lyr) add/subtract in exact integers mod `86,400,000,000,000`. For local time `l`, `on (time.date_of l) (of_local l) = some l`; `on` succeeds iff the combined count fits `i64`.

## Publishing an operation

For each [inventory member](20-std-crosswalk.md), expand canonical path, strip markers, and record origin, member, status, required/derived role, binder telescope, result, usage, phased effect rows, laws, safety and target predicates (resolving aliases by origin). Target-only ops need positive target witnesses; reject ambiguous paths and baseless derived cycles; require valid/invalid client fixtures and `no_std` capability checks. Missing signatures remain unavailable; family schemas do not publish individual Rust inventory members.
