# Standard library evidence and derived operations

[Contents](README.md) · [Inventory](20-std-crosswalk.md) · [Services](19-services.md)

## Evidence for every export

The full dialect requires a checked contract for every public operation, constant, constructor, overload, derived op, `unsafe` entry and protocol implementation under `env.core`, `env.alloc` and `env.std` (re-exports reference origin evidence; adapters changing preconditions, effects, representations or ordering need their own refinement proof).

| Obligation | Required check |
| --- | --- |
| Meaning | Admitted inputs/environments satisfy declared result/failure relations; prove coverage and termination (or specify divergence/productivity). |
| Resources | Refine input to output ownership ledger on every exit (failure, suspension, cancellation), accounting for loans, init, drop order and OOM. |
| Effects | Project implementation traces to allowed observations preserving order, multiplicity, short-circuiting and errors; state environment permissions. |
| Cost | Prove promised [cost bounds](31-cost.md) (including scratch space, separate callback costs, and advertised no-alloc/no-dynamic-dispatch claims). |
| Laws | Quantify over exact selected operations/relations and prove every law relied on by callers, optimizations or derivations. |

Prove derivations once over abstract dictionaries and instantiate per dictionary; verify with the kernel before erasure (specializations must preserve proved observations). External primitives declare named assumptions, target and scope propagated transitively (syscalls returning requested bytes, eventual scheduling and allocation success are never implicit axioms). Cache `(statement, body, methods, hypotheses, assumptions, kernel profile, dep fingerprints)` and mark each claim `pending`, `checked` (with assumptions) or `rejected` (stable profiles publish only `checked` claims within their trust boundary; pre-alpha runs, finite models and prose arguments are separate; no runtime proof objects or implicit heap).

## Selecting operators and helpers

Use [implicit bindings](18-interfaces.md#implicit-bindings) and [ordinary selection](42-inference.md). Infix and parenthesized operators share standard operation identity (named paths must be in scope; never scan all imports; a local `add` never rebinds `+`). Fix protocol and input heads before projecting results, effects, usage and laws:

| Origin | Minimal sufficient evidence | Operations |
| --- | --- | --- |
| `env.std.ops` | Checked binary method on `A, B` -> unique `C / E` | Operator, named fn, higher-order and partial applications |
| `env.std.cmp` | Total, transitive, reflexive comparison antisymmetric mod equivalence | `cmp`, `min`, `max`, `clamp`, total comparisons |
| `env.std.slice` | Total order with pure, terminating, non-retaining comparator | `sort`, `is_sorted`, `binary_search` on sorted slices |
| `env.std.iter` | Checked step + disposal contract | `from`, `map`, `filter`, `take`, `fold`, `any`, `all`, `find`, `enumerate`, `zip` |
| `env.std.iter` | Traversal + sink resource contract | `collect_as`, `fill_into` (subject to capacity/sink) |
| `env.std.algebra` | Closed associative op + two-sided identity | `gather`, order-preserving grouping |

Operators (`+`/`add`, `-`/`sub`, `*`/`mul`, `^`/`bitxor`) have distinct keys; distinct input heads may produce distinct result types (e.g., point minus point -> displacement), but two `add` impls on identical heads cannot disambiguate by result alone. Commutation, reassociation, reverse direction and assignment need separate evidence; consuming methods never substitute for borrowing ones; no implicit copies, widening or conversions.

```lyren
let env.core.num.(u8)
let env.std.iter.(exact, fold)

let parity : exact u8 3 -> u8 :=
  | xs -> xs |> fold 0 (_ ^ _)
```

Here the iterator fixes `u8` and homogeneous `^` fixes `0` and accumulator before literal defaulting (selected prefixes stay fixed; sequential folds need no associativity; checked addition retains overflow unless proved bounded; empty folds return the seed without invoking the op).

**Ordering.** `min`/`max` consume two values, compare once via shared loans, end loans, return first minimum / last maximum, and drop the other once (`less`/`equal`/`greater` pick `(left, right)`, `(left, right)`, `(right, left)`; same for explicit `smaller`/`larger`). `clamp` takes two bounds in either order then the value, compares bounds without duplicating them, returns lower/upper/value accordingly, and drops unselected inputs in cleanup order (matching numeric [clamp](43-operations.md)). Partial orders (e.g., IEEE floats) never authorize total sorts without an explicit total order or refined domain. Mutable-slice `sort` is an exclusive, non-allocating stable permutation (reference insertion-by-rotation uses O(1) extra storage and `<= n(n-1)/2` comparisons); `is_sorted` checks adjacent pairs; `binary_search` uses an overflow-safe midpoint on a sorted slice returning the first equal index or insertion point (user evidence never licenses unchecked memory access).

## Pairs

[Implementation](../../std/function.lyr) · [Examples](../../../tests/cli/function_pairs.lyr) · [Core proofs](../tests/evidence/functions/utilities.lyr) · [Pending checks](../tests/library/derived.lyr)

| `env.std.function` | Inputs | Result | Pointwise reduction |
| --- | --- | --- | --- |
| `map_first` | `A -> C / E`, `(A, B)` | `(C, B) / E` | `(f x, y)` |
| `map_second` | `B -> D / F`, `(A, B)` | `(A, D) / F` | `(x, g y)` |
| `bimap` | `A -> C / E`, `B -> D / F`, `(A, B)` | `(C, D) / E union F` | `(f x, g y)` |
| `swap` | `(A, B)` | `(B, A)` | `(y, x)` |

Each input is used once (no copy required); `swap (swap p) = p`, `bimap same same p = p`, and `map_second g (map_first f p) = bimap f g p` pointwise for total pure functions. Effectfully, `bimap` runs `f` before `g` (if `f` fails, drop `y` and skip `g`; if `g` fails, drop `f x`; swapping callbacks needs independent order evidence; no allocation or loops). Explicit dependent terms check double swap, composition and identity over `type 0` (negative control: single swap != identity); module-linked `LIB.DERIVE` equations remain pending.

## Function proof coverage

Explicit terms in [utilities.lyr](../tests/evidence/functions/utilities.lyr) checked by the dependent checker:

| Case | Checked statement / control |
| --- | --- |
| `PRF.UTIL.001` | Double `swap` returns original pair |
| `PRF.UTIL.002` | `bimap` equals successive component maps and preserves identity |
| `PRF.UTIL.003` | Single `swap` identity fails at `refl` (negative control) |
| `PRF.UTIL.004` | `compose` has `same` as both units, associates, preserves outer `constant` |
| `PRF.UTIL.005` | `flip` is involutive; `curry`/`uncurry` cancel pointwise |
| `PRF.UTIL.006` | `on` projects both operands and preserves op at `same` |
| `PRF.UTIL.007` | Pure trace model of `tap` records observation and returns input (no runtime trace; concrete borrow/release requires effect/ownership checking) |
| `PRF.UTIL.008` | Both pair projections associate |
| `PRF.UTIL.009` | Two pure `mapping` steps fuse in input order |
| `PRF.UTIL.010` | First and last cannot be equated for arbitrary inputs |

## Fold consumers

On an `n`-item single-pass owned source, `reduce_with join` calls `join` `max(0, n - 1)` times, starting at `none`, establishing `some x` on the first item and updating `some (join x y)` left-associatively while preserving effect order and cleanup. `mapping f step` substitutes `f x` (fusing `g (f x)`); `filtering p step` borrows `x` once for `p`, ends the loan, then forwards or drops `x` (both O(1) space; fusion preserves moves/drops/effects). For a total preorder, `ordered` compares once and swaps only descending pairs, establishing `min_by` (first min) and `max_by` (last max) tie rules (equivalent keys give no payload path). Lifting an op to `option` makes `none` both units and reduces associativity on triples to the inner op's associativity (first/last satisfy it by reduction; arbitrary ops need evidence; connecting pure models to executable modules remains a refinement obligation).

## Pull operations

In [`env.std.iter.pull`](../../std/iter.md#selecting-items), adapters transform one [step](43-operations.md#implementing-a-source) per request without pulling at construction (source `skip` passes through without calling callbacks or advancing counters; `done` gives `done`):

| Adapter | Callback | On emitted `x` |
| --- | --- | --- |
| `filter_map f` | Consume `x` | `some y` -> emit `y`; `none` -> skip |
| `map_while f` | Consume `x` | `some y` -> emit `y`; `none` -> stop |
| `take_while p` | Borrow `x` | `true` -> emit `x`; `false` -> stop |
| `skip_while p` | Borrow `x` until first `false` | Skip `true` prefix, emit first `false` item and all later items |
| `skip_n n` (`u32`) | None | Skip first `n` emissions (`skip_n 0` = identity) |
| `step_by n` (`u32`) | None | Emit 1st and every `n`th emission (`step_by 1` = identity; `step_by 0` raises `fail bounds` and drops source unpolled) |
| `inspect visit` | Borrow `x` | Run `visit`, emit `x` unchanged |

Sinks consume sources ignoring skips (effects include pulls, callbacks, cleanup, and divergence on skip-only sources; propagate failures before further pulls; drop discarded items before next pull; close once on early exit; no collection needed):
- `nth n`: returns `some` at 0-based `u32` index `n` (or `none`); `find_map f = (filter_map f |> nth 0)`.
- `all p`: borrows each item, stops with `false` on first `false`, `true` on exhaustion.
- `reduce join` (see [left reduction](#fold-consumers)) and `last` (picks later item): `none` on empty.
- `min_by order` / `max_by order`: reduce with `smaller`/`larger` using pure `order` (first min / last max; `none` on empty).
- `is_sorted_by order`: compares adjacent pairs once (earlier first), stops `false` on `greater`, propagates comparison failure, `true` on `<= 1` items.
- [`iter.fields.split gap text`](../../std/iter/fields.lyr) yields the fields
  between leftmost non-overlapping occurrences of `gap` in order. Keep
  empty fields, including the first and last. A `char` delimiter matches
  one Unicode scalar, like a `str` containing just that scalar. An empty or
  absent delimiter yields the input once, even when the input is empty.
  Each pull searches only as far as the next delimiter or the end.
- [`sum`](../../std/iter/sum_ops.lyr) with evidence `d : summable A` is
  `fold (d.zero ()) d.add`. The fixed-width signed and unsigned integers
  use zero and checked addition in the item type. A skip leaves the sum
  unchanged. Each emission adds one item. A result above the maximum
  raises `fail too_large`, one below the minimum raises `fail too_small`.
  Stop at the first overflow, dropping the successor once without another
  pull. Preserve source failures. Return the accumulator on exhaustion,
  including zero for an empty source. The sum itself needs no allocation.
- `for_each visit`: moves each item to `visit` in order, returning `()`.

## Items in place

In `env.std.vec`, only `grow`, `insert`, `split_off` and `extend` allocate (`xs ++ ys` = concatenation, `o` = order, `f` = predicate, `chunks n`/`runs s` = slices from `look_chunks n`/`look_runs s`, `join` = concat slices, `g` = index fn; `->` shows two post-call vecs):

```text
reverse (reverse xs) = xs                               rotate (len xs) (xs ++ ys) = ys ++ xs
retain f (xs ++ ys) = retain f xs ++ retain f ys        retain f (retain f xs) = retain f xs
sort o xs = stable permutation in order o               sort o (sort o xs) = sort o xs
sort_unstable o xs = permutation in order o
search o x (sort o xs) = found i (least equal i) | gap i (insertion index keeping order)
join (chunks n xs) = xs (n != 0; chunks have len n, last in 1..n); join (runs s xs) = xs (split iff !s)
grow n g xs = xs ++ [g (len xs), ..., g (len xs + n - 1)]
insert (len xs) x (xs ++ ys) = xs ++ [x] ++ ys          insert n x xs = xs ++ [x] (n > len xs)
remove (len xs) (xs ++ [x] ++ ys) = xs ++ ys (returns some x)
split_off (len xs) (xs ++ ys) zs -> xs, zs ++ ys        split_off n xs zs -> xs, zs (n > len xs)
extend xs zs -> [], zs ++ xs
```

`retain` drops omitted items; both [searches](../../std/vec.md#finding-the-first-equal-item) borrow `x, xs` (`search_pure` requires pure `o`). Out-of-bounds indices change nothing; contradictory orders still terminate with a permutation. Refused `grow`/failing `g` leaves `xs` unchanged; refused `insert` returns `x`; refused `split_off`/`extend` fails leaving both vecs unchanged. Checked up to len 40 ([laws.lyr](../../../tests/stdlib/vecs/laws.lyr), [parts.lyr](../../../tests/stdlib/vecs/parts.lyr)) and len 24 ([moves.lyr](../../../tests/stdlib/vecs/moves.lyr)); unproven.

## Maps in place

`env.std.hash_map` mutates `m` in place (`j != k`; equality by key-value set; `push` for vec-valued maps; `env.std.hash_set` obeys the same laws without values):

```text
get k (insert k v m) = some v                   get j (insert k v m) = get j m
insert k w (insert k v m) = insert k w m        get k (remove k m) = none
get j (remove k m) = get j m                    remove k (insert k v m) = m (k absent)
get k (retain f m) = get k m if f k v else none reserve n m = m
get k (push k x m) = some (xs ++ [x]) if some xs else some [x]; get j (push k x m) = get j m
get k (change g m) = some (g k v) if some v else none
size m = count of keys; look visits each key once (insert order, remove swaps last into slot)
```

Requires equivalence + consistent hashing (otherwise duplicate keys may appear, calls still terminate). Tested up to 30 keys including single-bucket collisions ([laws.lyr](../../../tests/stdlib/hash_maps/laws.lyr), [group_laws.lyr](../../../tests/stdlib/hash_maps/group_laws.lyr)); unproven.

## Maps in order in place

`env.std.sorted_map` mutates `m` in place (`row m` = ascending entries; `from`/`after`/`before`/`up_to` filter keys `>=`/`>`/`<`/`<=`; `env.std.sorted_set` mirrors without values):

```text
get k (insert k v m) = some v                   get j (insert k v m) = get j m
insert k w (insert k v m) = insert k w m        get k (update f v k m) = some (f (get k m ?? v))
get k (remove k m) = none                       get j (remove k m) = get j m
remove k (insert k v m) = m (k absent)          size m = len (row m)
look visits row m in rising key order           first/last m = first/last of row m (or none)
first_from/first_after k m = first of from/after k (row m) (or none)
last_before/last_up_to k m = last of before/up_to k (row m) (or none)
look_between k j visits from k (before j (row m)) (empty if j <= k)
pop_first / pop_last removes and returns first / last entry of row m
row (retain f m) = filtered row m in order      row (change g m) = mapped values of row m
get k (push k x m) = some (xs ++ [x]) if some xs else some [x]
```

Requires total consistent order (otherwise calls still terminate and `look` visits each entry once). Tested up to 60 keys ([laws.lyr](../../../tests/stdlib/sorted_maps/laws.lyr)); unproven.

## The first in place

`env.std.heap` mutates `h` in place (`drain h` = repeated `pop o h` until `none`; rows compared modulo `o`-equivalence; `sort` per [items in place](#items-in-place)):

```text
drain (of_vec o xs) = sort o xs                 drain (push o x h) = sort o (items h ++ [x])
first h = first of drain h (or none)            push_pop o x h = pop o (push o x h)
drain (update o f h) = sort o (items h with f on first h)
size h = len (drain h); look visits each item once
```

Requires total consistent order (else terminates and `drain` visits each item once). Tested up to 40 items ([laws.lyr](../../../tests/stdlib/heaps/laws.lyr)); unproven.

## A row with two ends

`env.std.deque` mutates `d` in place (`items d` = front-to-back sequence as `look` visits it):

```text
push_back x d  : xs -> xs ++ [x]                push_front x d : xs -> [x] ++ xs
pop_back d     : xs ++ [x] -> xs (x); [] -> none
pop_front d    : [x] ++ xs -> xs (x); [] -> none
rotate n d     : xs ++ ys -> ys ++ xs (len xs = n, ys != [])
replace n x d  : xs ++ [y] ++ ys -> xs ++ [x] ++ ys (y, len xs = n)
swap i j d     : swap positions i, j            truncate n d : xs ++ ys -> xs (len xs = n)
clear d        : xs -> []                       size d = len (items d)
at n d = nth item (or none); first d = at 0 d; last d = at (size d - 1) d (none if empty)
```

Out-of-bounds `rotate`/`swap`/`truncate` are no-ops; out-of-bounds `replace` returns `none` and drops `x`; refused pushes fail with `oom` preserving `items d`. Tested up to 20 items across 10 start slots against [items in place](#items-in-place) ([laws.lyr](../../../tests/stdlib/deques/laws.lyr)); unproven.

## Packed sets and sequences

The [modules](../../std/succinct.md) count from zero. The laws assume values
made and updated through the modules. Construction uses the given provider and
fails with `oom` on refusal. Queries take shared loans and allocate nothing.

For `bit_set.empty_in p n`, the universe is [0, n) and initially no index belongs.
`insert` and `remove` give true exactly when membership changes. An index outside
the universe never belongs. `clear` removes all members. `size` counts members and
`next i` finds the least member at least i, or none. For equal universes the four
updates apply union, intersection, difference (destination minus source) and
symmetric difference pointwise. Unequal lengths give false without an update.
For `intersection_size`, `union_size`, `difference_size` and `hamming_distance`,
the answer is the size of the corresponding result without mutation. For
operands b then a, `is_subset` tests a ⊆ b. `intersects` tests for a nonempty
intersection and `is_disjoint` for an empty one. `union_changed b a` replaces a
by its union with b and reports whether a changed. These counts, predicates
and change report give none without mutation for unequal lengths.

`insert_range`, `remove_range` and `flip_range` set, clear and complement exactly
the bits in [lo, hi). They succeed iff lo ≤ hi ≤ n. Failure changes nothing.
`each` visits every member once in increasing order. `fold` follows the same
order, passing the running result before the index, starting with its seed.

`bit_matrix.empty_in p r c` makes r empty rows of width c. If r times ⌈c / 32⌉
exceeds the range of u32 it fails with `bounds`. Each row follows the set laws
for membership, insertion and removal. An invalid row behaves like an invalid
column for these operations. `row_size` and `intersection_size` count members
of one row and common members of two rows. `union_rows src dst` applies
`union_changed` to these rows. These three give none without mutation for any
invalid row. `transitive_closure` succeeds iff r = c and then sets (i, j) iff
the original relation has a nonempty path from i to j. Failure changes nothing.

`roaring_bitmap` uses the same membership, edit and successor laws over all
u32 values. `empty_in p` has no members. `from_in p xs` contains exactly the
distinct items of xs, in any input order. If `insert_in p` fails with `oom`,
membership is unchanged. The cardinality, union and intersection counts are
exact u64 values.

`bit_vector.freeze_in p s` consumes s. For the resulting v, bit i is one exactly
when i belonged to s. Write B for either bit, and R for its rank.

```text
R(0) = 0
R(i + 1) = R(i) + 1 if i < len v and bit i is B, otherwise R(i)
selectB k v = some i iff i < len v, bit i is B and R(i) = k
nextB i v = selectB (R(i)) v
prevB i v = selectB (R(i + 1) - 1) v if R(i + 1) > 0, otherwise none
```

A missing occurrence gives none. Padding contributes to neither rank.
`sparse_bit_vector.from_in p n xs` follows the same laws for length n and
ones exactly at xs. It fails with `bounds` unless xs is strictly increasing
within [0, n) and the Elias–Fano index fits.

For `text.line_index.from_in p t`, byte length 4294967295 fails with `bounds`.
Otherwise `len` is the byte length of t, `line_count` is one plus its LF count
and `at i` equals `text.place.at i t`. For a one-based line and scalar column,
`offset` gives the least byte position at or before the end with that spot, or
none. `line_start` is `offset` at column one.

`packed_vector.zeros_in p w n` has n zeros for 0 ≤ w ≤ 32. A successful
`set i x` changes just item i to x. It gives false without change when i ≥ n
or x ≥ 2^w. A larger width fails with `bounds`.

For `elias_fano.from_in p xs` and `wavelet_matrix.from_in p xs`, `at i` gives
item i of xs or none. Both fail with `bounds` if the indexed bit length exceeds
the range of u32. Elias–Fano requires nondecreasing input or fails with `bounds`.
Its rank counts values strictly below x, including duplicates. Its predecessor
is the greatest such value and `next_geq` the least value at least x.

In a wavelet matrix, `rank x end` counts x before end, and `select x k` gives
the position of occurrence k of x. In xs[lo..hi], `range_freq` counts values
in [min, max), `quantile` takes item k in sorted order and `predecessor` finds
the greatest value strictly below x. Reversed ranges, positions past the end
of a range query and missing answers give none.

The [relations](../../../tests/stdlib/succinct/relations.lyr),
[sparse positions](../../../tests/stdlib/succinct/sparse.lyr),
[bucket changes](../../../tests/stdlib/succinct/roaring.lyr),
[line positions](../../../tests/stdlib/succinct/lines.lyr),
[prefixes](../../../tests/stdlib/succinct/laws.lyr),
[packed fields](../../../tests/stdlib/succinct/packed.lyr),
[ordered sequences](../../../tests/stdlib/succinct/ordered.lyr) and
[ranges](../../../tests/stdlib/succinct/ranges.lyr) have finite checks.
The [checked models](../../std/succinct.md#checked-models) cover set counts,
transitive closure, sparse zero selection, bucket promotion, word addressing
and line coordinates. Proving that the mutable implementations realize these
models, the remaining laws and the resource bounds is still open.

## Lines of what comes in pieces

`env.std.text.scan` reads chunks from `more` (concatenation `t`, empty scanner `s`, `parts c t` = bytes between `c` including nonempty tail, `all n` = fold `n` until `none`):

```text
lines f x more s = ok (text.lines f x t)        all (line more) = text.lines f x t
all (word more) = text.words f x t              all (until c more) = fold (parts c t) f x
```

Holds for valid UTF-8, sufficient storage, succeeding steps and all nonempty finite chunk partitions (even splitting scalars or CR LF), with `more` returning `ok 0` on subsequent polls; compare results, step args and step effects in order; steps cannot retain scanner loans. Check [lines](49-unicode.md#lines-and-their-endings) independently against `line_spans lf_crlf t` bodies (full profile keeps trailing bare CR; stage folds currently drop it). Compare [words](49-unicode.md#counting-and-reading-fields) against `fields_by ascii_space t`: `word` consumes one following blank (`"a  b"` -> word `"a"`, then line `" b"`; see [word_scan.lyr](../tests/operations/unicode/word_scan.lyr)). Read errors preserve unfinished input for retry; invalid UTF-8 consumes the offending record, returns `no_text`, and resumes after it (see [reader boundaries](49-unicode.md#a-reader-that-reuses-storage)). Tested in [laws.lyr](../../../tests/stdlib/scan/laws.lyr), [steps.lyr](../../../tests/stdlib/scan/steps.lyr) and [files.lyr](../../../tests/stdlib/scan/files.lyr); unproven.

## Searches with an expression

`env.std.regex` matches `x` in text `t` of byte length `n` (`s` = scalar boundary, `h` = whole hit; subexpressions grouped with `(?:...)`; see [match contract](50-regex.md) and [Go comparison](../../std/regex/README.md#how-it-is-tested)):

```text
here s t x = match starting at s (or none); inside scalar -> none; past n -> none
next s t x = first here at scalar boundaries >= s; first t x = next 0 t x
after [i,n) t x = none; after [j,j) t x = next k t x (k = next scalar boundary > j < n)
after [i,j) t x (i < j) = next j t x (if [j,j), use next k t x); occurs t x = is_some (first t x)
here s t (a|b) = here s t a ?? here s t b (first alternative wins); whole t a = occurs t (\Aa\z)
whole t (a|b) = whole t a or whole t b; a+ = aa*, a? = a|, a?? = |a, a{2} = aa
first t (escape u) = first literal occurrence of u in t
fold f z t x visits first then after h until none; split ignores [0,0) and [n,n) keeping all fields
replace "$0" t x = t; replace u t x (no $) replaces every visited hit including edges
group 0 (groups_of h t x) = some h; captured t x = none or texts of groups 1..count x ("" if absent)
```

Tested on 13 expression pairs × 4 texts ([laws.lyr](../../../tests/stdlib/regex/laws.lyr)) and 6 texts × 4 groups ([captured_laws.lyr](../../../tests/stdlib/regex/captured_laws.lyr)); unproven.

## Texts in place

`env.std.text.builder` mutates `b` in place (`within` = [byte cut](../../std/text.md#characters)): `view (empty_in r) = ""`, `add s` appends `s`, `add_char c` appends scalar `c` (invalid -> U+FFFD = 65533), `add_u64 n` appends digits, `add_f64 x` appends `shown x`, `truncate n` keeps first part of `within n (view b)`, `clear` resets to `""`, `text b = view b`, `len b` = byte count, `last b` = last byte or `none`, `ends s b` checks suffix `s`. Refused `add` leaves `b` unchanged. Tested in [laws.lyr](../../../tests/stdlib/text/builder/laws.lyr) (12 texts, all pairs/cuts) and [numbers.lyr](../../../tests/stdlib/text/builder/numbers.lyr); unproven.

## Numbers as short texts

`env.std.num.f64.shown x` and `parse`: for every finite `x`, `parse (shown x)` recovers exact bits; for finite nonzero `x`, shortest significand round-tripping to `x`, nearest to `x`, ties to even final digit. [Rendering rules](15-numeric.md#numbers-in-text) fix decimal point placement, `-0` and nonfinite spellings; `shown`, `add_f64` and `f64` interpolation emit identical bytes (`shown` charges its own temporary owner storage). Compared with Node in [shown.lyr](../../../tests/elaboration/floats/shown.lyr) and [shown_many.lyr](../../../tests/elaboration/floats/shown_many.lyr) (150,000 values).

## Whole numbers of any length

In `env.std.num.big` (`=` means equal sign and digits; `n : u32`, `b` = base): `plus`/`less`/`times` match exact `+`/`-`/`*`; `over`/`cut` satisfy `x = whole * y + rest` (`y != 0`) with `|rest| < |y|` and nonzero `rest` matching the sign of `y` (`over`) or `x` (`cut`); `power_in m k = some ((x |> power n |> over m).rest)` for `k = n`; `root x` (`x >= 0`) satisfies `r^2 <= x < (r+1)^2`; `gcd` is greatest common divisor; `halved n = (x |> over (of 1 |> doubled n)).whole`; `parse_in b (shown_in b x) = ok x`. Compared with Python across 2,820 cases in [many.lyr](../../../tests/stdlib/num/big/many.lyr); unproven.

## Samples that a test draws

In `env.std.testing.sample`, `row` is the drawn sequence ordered shorter-first, then lexicographically: `draw most one <= most`; `between first last` in `[first, last]` (`first <= last`); `index n < n` (`n > 0`); `repeat n act` runs `<= n` times hitting all `0..n`; `text n` concatenates `repeat n` chars; `fill n item xs = repeat n (| () -> put (item ()) xs)`; `each n body = seeded 0 n body` (deterministic per seed; succeeds iff all `n` samples pass); for stateless bodies, any reported failing row fails, came from actual draws, and is `<=` the first failing row (not necessarily minimal overall). Tested in [ranges.lyr](../../../tests/stdlib/testing/ranges.lyr), [draws.lyr](../../../tests/stdlib/testing/draws.lyr), [smaller.lyr](../../../tests/stdlib/testing/smaller.lyr) and [pairs.lyr](../../../tests/stdlib/testing/pairs.lyr); unproven.

For `exhaustive limit body` (terminating, deterministic given prior draws): each `draw most one` branches `0..most` in order depth-first ignoring `one` (no draws = one empty row). Successful searches visit every row once (up to `limit`); the first failing row stops the search and replays once outside `limit` (lexicographic order, no shorter-first preference); exceeding `limit` or storage reports incomplete via `missed` (`limit = 0` runs nothing). Tested in [exhaustive.lyr](../../../tests/stdlib/testing/exhaustive.lyr), [incomplete.lyr](../../../tests/stdlib/testing/incomplete.lyr) and [long_rows.lyr](../../../tests/stdlib/testing/long_rows.lyr); unproven.

## Sums and texts of data

- `env.std.checksum.{crc32, adler32}`: `of x = add x start`; `add y (of x) = of (x ++ y)` ([checksums](../../std/checksum/README.md)).
- `env.std.encoding.base64`: `items (into f xs (encode f x)) = items xs ++ x`; `encode f` is injective; valid `into f xs s` appending `x` implies `encode f x = s` ([Base64](../../std/encoding.md#base64)).
- `env.std.encoding.csv`: `rows s (encode s t) = t` (rectangular nonempty rows); `fold_uneven s step b (encode s t)` folds all cells of nonempty rows ([tables](../../std/encoding/csv/README.md)).
- `env.std.encoding.json` (finite numbers, unique object keys, nesting `<= 128`): `parse (encode v) = v`, `parse (indented n v) = v`, `encode (parse (encode v)) = encode v`, `find "" v = some v` ([JSON](../../std/json.md)).

Each suite runs against Python, Node or Go; proofs remain open.
