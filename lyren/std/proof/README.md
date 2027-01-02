# Proofs

The [dependent checker](../../compiler/dependent/modules.md) reads proof
modules by name. Import just the definitions you need for paths, propositions,
sets, subsets, resizing, unions, fixed points, quotients and numbers.

Save this example as `roots.lyr` and run `lyr check --dependent roots.lyr`.
The pair gives a root and the proof that its square is nine. Replacing the
three in `(3, refl)` with four asks for a proof of `16 = 9` and fails.

```lyren dependent
let env.core.num.(nat)
let env.core.proof.(refl)
let env.core.universe.(type)
let env.std.proof.set.(nat_set)
let env.std.proof.subset.(member, same, subset)

let roots : nat -> subset nat :=
  | m x -> (x * x = m, nat_set (x * x) m)

let three : member (roots 9) := (3, refl)

let only_once : ∀ (x : member (roots 9)) -> x.0 = 3 -> x = three :=
  | x p -> same (roots 9) x three p
```

Machine-word modules (`words.lyr`, `bits.lyr`, `xor.lyr`, `signed.lyr`) still lack imports and must be [concatenated](#laws-of-machine-words) after `numbers.lyr`.

## Proofs about paths

[path.lyr](path.lyr) defines basic [path](../../compiler/dependent/paths.md) operations over `elim` (no extra kernel rules):

| Name | Signature / Result |
| --- | --- |
| `transport h x` | Given `h : a = b` and `x : a`, returns `b` |
| `symm h` / `trans h k` / `cong f h` | `y = x` / `x = z` / `f x = f y` |
| `start x` / `to z k` | Begins chain `x = x` / appends step `k : y = z` to `h : x = y` |

`transport (cong f h) w` moves `w : f x` to `f y` (e.g., protocol-version conversion in [carry.lyr](../../../tests/dependent/path/carry.lyr)). Each reduces to its input along `refl`. Paths have usage 1 unless reduced (`@ 0` path rejected by `transport` with E49). Bind bare `refl` with a type first (`let same : bool = bool := refl`).

## Propositions

[prop.lyr](prop.lyr) implements the homotopy levels of [Chapter 48](../../.x/spec/48-mathematical-foundations.md) at all universes:

| Name | Meaning |
| --- | --- |
| `is_contr a` / `is_prop a` / `is_set a` | Contractible / all elements equal / all parallel paths equal |
| `hprop u` | `(carrier, unique)` proposition at universe `u` |
| `of_contr c`, `set_of_prop h` | `is_contr -> is_prop`, `is_prop -> is_set` |
| `unique a` / `functions k`, `pairs h k` | `is_prop (is_prop a)` / closure of propositions under functions and pairs |
| `over k p s t` | Dependent path over `p` in a family of propositions witnessed by `k` |
| `equal_types h k f g`, `equal p q f g` | Propositional extensionality via [`ua`](../../compiler/dependent/paths.md#equal-types) (transport applies `f`) |
| `by_constant x k same` | Constant endofunction `k` on paths from `x` implies all such paths are equal |

The module [registers](../../compiler/dependent/implicits.md#registered-evidence) `prop_unique` and `prop_set` (checked in [registered.lyr](../../../tests/dependent/library/registered.lyr)). Path-between-paths laws are opaque to keep terms small.

## Equivalences

[equivalence.lyr](equivalence.lyr) defines `fiber f y` (`(x, y = f x)`), `fiber_prop` (for injections into sets), `is_equiv f` (contractible fibers), `inverse f h y` with `right` and `left` laws, and `unique f h k`. Across matching universes, `equal_types f h` gives a type path by univalence (e.g., pair swapping in [swap.lyr](../../../tests/dependent/library/swap.lyr)).

[univalence.lyr](univalence.lyr) defines `space a` (target type + map + `is_equiv` at the same level), contracts it to `base a` (identity equivalence), and exports `induction a p` (deriving `reverse`, `compose`, and induced path equivalences in [composition.lyr](../../../tests/dependent/library/composition.lyr)).

## Families of sets and homotopy levels

- [families.lyr](families.lyr): for `b : a -> type v`, `functions_set b` (dependent functions into sets form a set for any `a`), `pairs_set b` (`total b = (x : a, b x)` is a set when `a` and all `b x` are sets), and `unpack`/`pack` converting paths in `total b` to/from `components b s t` ([families.lyr test](../../../tests/dependent/library/families.lyr), [unequal_pair.lyr](../../../tests/dependent/library/unequal_pair.lyr)).
- [functions.lyr](functions.lyr): exports `functions_set` alone to keep pair proofs out of large ledgers like [differences.lyr](../../../tests/dependent/library/differences.lyr).
- [levels.lyr](levels.lyr): `at_level u n a` counts from contractible (0), with `proposition_level` (1 = `is_prop`), `set_level` (2 = `is_set`), `is_groupoid` (3), `mere` (each level is a proposition), and `raise` ([groupoid.lyr](../../../tests/dependent/library/groupoid.lyr), [not_proposition.lyr](../../../tests/dependent/library/not_proposition.lyr)).

## Sets, decisions, and logic

- [set.lyr](set.lyr): `decision a` (`yes`/`no`), `decides a`, Hedberg's `of_decision` (`decides a -> is_set a`), `nat_decided`/`nat_set`, `bool_decided`/`bool_set`, and `by_codes code read back` for finite enums ([enum.lyr](../../../tests/dependent/library/enum.lyr)).
- [decision.lyr](decision.lyr): `decision_prop` (any two decisions of a proposition agree), `by_decision`, `stable a` (`¬¬a -> a`), `by_stability` (deciding propositions from stability via `irrefutable`), tested in [decide.lyr](../../../tests/dependent/library/decide.lyr).
- [Propositional logic and choice](logic.md) covers conjunction, implication, disjunction, truncation, choice vs mere sections, and [maps out of a surjection](logic.md#maps-out-of-a-surjection).

## Subsets, resizing, unions, fixed points, power sets, and diagonal arguments

[subset.lyr](subset.lyr) defines `subset a = a -> hprop u`, `member s`, `within s t`, `same s x y p` (proof-irrelevant member equality; path, not `refl`—see [transcript.txt](../../../tests/dependent/library/transcript.txt)), `member_set s h` (via `by_constant`, used in [covered_subset.lyr](../../../tests/dependent/library/covered_subset.lyr)), `equal s t f g`, and `preserves_inclusion f` (aliased as `fixed.monotone f`).

- **Resizing ([resize.lyr](resize.lyr)):** `resizing u v` maps `hprop u` to `.small : hprop v` with `down`, `up`, `round_trip`, `round_trip_small` (no conversion required). `resized u v decide` builds a witness from excluded middle without assuming either axiom ([resized.lyr](../../../tests/dependent/library/resized.lyr)).
- **Unions ([union.lyr](union.lyr)):** `indexed i f` (`include_index`, `indexed_least`) for `i : type u`; `union r ss` (`include_subset`, `union_least`) using `r : resizing (u + 1) u` to shrink `membership ss x` ([unions.lyr](../../../tests/dependent/library/unions.lyr); omitting the witness gives E38 in [unbounded.lyr](../../../tests/dependent/library/unbounded.lyr)).
- **Images ([image.lyr](image.lyr)):** Direct image `image f s` (via [truncation.lyr](truncation.lyr), `include_image`), inverse image `inverse f t`, adjunction `image_least`/`image_bound`, and `image_indexed` ([images.lyr](../../../tests/dependent/library/images.lyr)).
- **Least/greatest fixed points:** [fixed.lyr](fixed.lyr) builds `least r f` (intersection of `f`-closed subsets) with `leastness`, `closed`, `fixed_of_least`, and `fixed r f mono` ([fixed.lyr test](../../../tests/dependent/library/fixed.lyr); non-monotone fails E37 in [not_fixed.lyr](../../../tests/dependent/library/not_fixed.lyr)). [coinduction.lyr](coinduction.lyr) builds `greatest r f` (resized union of post-fixed subsets) with `coinduct`, `unfold`, `coinduction.fixed`, and `characterize` for stream bisimulation ([streams.lyr](../../../tests/dependent/library/streams.lyr), [not_invariant.lyr](../../../tests/dependent/library/not_invariant.lyr)).
- **Power sets ([power.lyr](power.lyr)):** `propositions u` (`is_set (hprop u)` via `by_constant`), `subsets a`, `inclusion s t`, `singleton h x`, and `injective h` ([power.lyr test](../../../tests/dependent/library/power.lyr), [unequal_subsets.lyr](../../../tests/dependent/library/unequal_subsets.lyr)).
- **Diagonal arguments ([diagonal.lyr](diagonal.lyr)):** `covers rows`, `lawvere` (coverage yields a mere fixed point for any `f : b -> b`), `misses`, and `cantor` ruling out surjections onto power sets or Boolean sequences ([cantor.lyr](../../../tests/dependent/library/cantor.lyr)).

## Set quotients

[quotient.lyr](quotient.lyr) forms the set quotient of `a : type u` by `r : a -> a -> type u` using the [circle construction](../../compiler/dependent/cubical.md#quotients) (no extra kernel rules; `r` need not be an equivalence, and targets may live at [another level](../../../tests/dependent/library/large_classes.lyr)). Functions on classes must respect `r` ([classes.lyr](../../../tests/dependent/library/classes.lyr), [distinguished.lyr](../../../tests/dependent/library/distinguished.lyr)).

| Name in `env.std.proof.quotient` | Behavior |
| --- | --- |
| `quotient a r` / `mk a r x` / `sound a r x y w` | Quotient type in `type u` / class of `x` / path `mk x = mk y` from `w : r x y` |
| `quotient_is_set a r` | Set truncation proof for `quotient a r` |
| `lift a r b h f respects` / `lift_mk ... x` | Descends `f` into set `b`; computes to `f x` by `refl` |
| `induction a r p h f` / `ext a r b h f g` | Proves proposition family `p` / function extensionality into set `b` from representatives |

Related quotient modules:
- [propositions.lyr](propositions.lyr): standalone `proposition_set u` (same as `power.propositions u`) for lifting predicates without importing subsets.
- [effective.lyr](effective.lyr): for a proposition-valued `equivalence r`, `reflect r w x y` recovers `r x y` from `mk x = mk y`, and `effective r w x y` equates the two types ([effective.lyr test](../../../tests/dependent/library/effective.lyr), [asymmetric.lyr](../../../tests/dependent/library/asymmetric.lyr)).
- [binary.lyr](binary.lyr): `lift_two` and `ext_two` across two quotients at independent universe levels ([differences.lyr](../../../tests/dependent/library/differences.lyr), [bad_difference.lyr](../../../tests/dependent/library/bad_difference.lyr)).
- **Coimage ([coimage.lyr](coimage.lyr)):** Identifies inputs of `f : a -> b` with equal outputs. For set `b`, `evaluate h f` is injective; if `f` surjects (even under truncation), `recover h f all : coimage f = b` ([forget.lyr](../../../tests/dependent/library/forget.lyr), [wrong_class.lyr](../../../tests/dependent/library/wrong_class.lyr)). Shared lemmas: `covers_factor`, `of_bijection`, `equal_sets`.

### Recovering the range of any map into a set

[range.lyr](range.lyr) defines `range f` by mere preimage existence, `restrict f` into `member (range f)`, and `surjective f` (can [miss values](../../../tests/dependent/library/missing_value.lyr) in the full codomain). For set `b` (`h`), `compare h f`, `factor h f x`, and `represented f` yield `equivalent h f` and `identify h f : coimage f = member (range f)`. In [range.lyr test](../../../tests/dependent/library/range.lyr), transport sends classes of `(4, 1)` and `(3, 1)` to members `8` and `6` (checker [rejects 7](../../../tests/dependent/library/wrong_range.lyr)). Recheck full imports with:

```sh
lyr check --dependent --export - lyren/std/proof/range.lyr
lyr check --dependent --export - tests/dependent/library/range.lyr
```

## Pushouts, suspensions, and least witnesses

- **Pushouts ([pushout.lyr](pushout.lyr)):** Joins `f : c -> a` and `g : c -> b` (independent levels) via `in_left`, `in_right`, and `seam f g x`, with `induction`, `descend`, `rebuild`, `eta` (even into `type 0`), and `ext` (into sets). Tested in [pushout.lyr](../../../tests/dependent/library/pushout.lyr) (`(n + n)^2 = 4 * n^2`) and [broken_span.lyr](../../../tests/dependent/library/broken_span.lyr).
- **Suspensions ([suspension.lyr](suspension.lyr)):** Pushout of two points along `a`: `north a`, `south a`, `meridian a x`, `sections`, `extend`, `eta`. [meridians.lyr](../../../tests/dependent/library/meridians.lyr) suspends `bool` to prove the circle is not a set.
- **Least witnesses ([least.lyr](least.lyr)):** `minimum p` finds the unique least member of a decidable `nat` subset via `bounded p decide x` and `least p decide` (under truncation, [least.lyr test](../../../tests/dependent/library/least.lyr)). `locate` and `invert` construct sections for surjective enumerations of small decidable sets ([first_index.lyr](../../../tests/dependent/library/first_index.lyr), [no_minimum.lyr](../../../tests/dependent/library/no_minimum.lyr)).

## Laws of numbers

[numbers.lyr](numbers.lyr) proves inductive `nat` laws (the dependent checker [sums linear inequalities](../../compiler/dependent/numbers.md) automatically; import constructors explicitly, e.g., `let env.std.proof.numbers.(compare, compared, greater, not_greater)`; private helpers like `next_quotient` stay unexported). See [pages.lyr](../../../tests/dependent/library/pages.lyr) for `cut_twice`. `not_greater` and `greater` had the names `low` and `high` before clauses had patterns. [compared.lyr](../../../tests/dependent/library/compared.lyr) takes inputs with these names, and [old_compared.lyr](../../../tests/dependent/library/old_compared.lyr) is what an old import reports.

| Name | Result |
| --- | --- |
| `compare x y` / `otherwise x y no` | `not_greater` (`x ≤ y`) or `greater` (`y < x`) / `x ≤ y` from `y < x -> 1 ≤ 0` |
| `same h k` / `at_most h`, `at_least h` | Antisymmetry `x = y` / `x ≤ y` and `y ≤ x` from `x = y` |
| `minus x y`, `minus_law x y h` | Truncating subtraction; `minus x y + y = x` when `y ≤ x` |
| `quotient n k`, `remainder n k`, `parts`, `remainder_below`, `quotient_most`, `quotient_least`, `only_quotient`, `only_remainder` | Euclidean division laws for `1 ≤ k` |
| `cuts n k q r`, `cut`, `quotient_is`, `remainder_is`, `cut_twice`, `cut_scaled`, `cut_onto` | Bundled division certificates and product/scaling/sum-shift rules |
| `back h`, `chained h k` | Symmetry and transitivity for `nat` equality |

## Rational and real numbers, and matrices

| Modules | Hold |
| --- | --- |
| [rings.lyr](rings.lyr) | `commutative_ring`, the laws in one record, which [`grind`](../../compiler/dependent/search.md#commutative-rings) calculates with |
| [rational](rational/README.md) | The field of fractions with its order, where equality is decided |
| [real](real/README.md) | Real numbers as sequences of fractions, their order and completeness |
| [linear](linear/README.md) | Laws of matrices, and a proof that the loops of [`products.sgemm`](../linalg/products.lyr) compute `A B + beta C` |

## Truth values and temporal logic

[truth.lyr](truth.lyr) has `and`, `or` and `inverse` for `bool` with the rules to take a computed `true` apart: `first`, `second`, `together` and `absurd`. The modules in [temporal](temporal/README.md) define linear and branching temporal logic for any relation of states, with the checks of single steps that prove such claims. Those in [tla](tla/README.md) add the actions of TLA+, with rules for refinement and fairness.

## Laws of machine words

[words.lyr](words.lyr) models unsigned `w`-bit wrapping arithmetic as `nat < two w` (no extra kernel rules). `means v m t` states `v = m - t`; `itself x` wraps a variable; `exact_*` laws propagate `means`.

| Operation | Meaning | Exactness / bound laws |
| --- | --- | --- |
| `wrap w n` | `n mod two w` (also narrowing cast) | `wrap_same`, `exact_wrap` |
| `add`, `mul`, `sub` (`w x y`) | Wrapped sum, product, difference | `exact_add`, `exact_mul`, `exact_sub` |
| `shift_left w x s` / `shift_right x s` | Wrapped `* two s` / `/ two s` | `exact_shift` / `shift_most`, `shift_least` |
| `both`, `any`, `one` (`w x y`) | Bitwise AND, OR, XOR | `both_first/second`, `any_first/second/most/below`, `one_law/most` |

Overflow-free midpoint proof (`lo + (hi - lo) / 2 ≤ hi`):

```lyren part
let env.core.num.(nat)

let half : nat -> nat -> nat :=
  | lo hi -> shift_right (sub 32 hi lo) 1

let gap := opaque
  | (lo hi : nat) (h : lo ≤ hi) (small : hi < two 32) : sub 32 hi lo + lo = hi ->
    meaning (exact_sub 32 (itself hi) (itself lo) h small)

let within := opaque
  | (lo hi : nat) (h : lo ≤ hi) (small : hi < two 32) : lo + half lo hi ≤ hi ->
    at_most (gap lo hi h small) + shift_most (sub 32 hi lo) 1

let middle : ∀ (lo hi : nat) -> lo ≤ hi -> hi < two 32 -> add 32 lo (half lo hi) ≤ hi :=
  | lo hi h small ->
    at_most (wrap_same 32 (lo + half lo hi) (within lo hi h small + small))
      + within lo hi h small
```

Save this fragment as `.work/middle.lyr`. From the repository root, put the
definitions before the proof and check the resulting file. The
[complete example](../../../tests/dependent/words/middle.lyr) can take the
place of the fragment.

```bash
cat lyren/std/proof/{numbers,words}.lyr .work/middle.lyr > .work/unit.lyr
lyr check --dependent .work/unit.lyr
```

## Laws of bits

[bits.lyr](bits.lyr) (after `numbers.lyr` and `words.lyr`) proves width-polymorphic laws for `both`, `any`, `one` by induction on width: commutativity (`both_turned`, `any_turned`, `one_turned`), zero (`*_none`), idempotence/self-cancellation (`*_same`), bitmasks (`ones k`, `ones_law k` for `ones k + 1 = two k`, `both_all`, `any_all`, `both_ones s k x` = `x mod two k`), disjoint ranges (`both_apart`, `any_apart` for `x < two s` and `y * two s`), and sum identities (`any_is`, `one_is`, `one_sum`). [xor.lyr](xor.lyr) adds `one_undone w x y h k` (`(x ^ y) ^ y = x`), kept separate because its proof is nearly half the size of `bits.lyr`.

## Laws of signed numbers

[signed.lyr](signed.lyr) (after `words.lyr`) models `(w + 1)`-bit two's-complement integers (`w = 31` for 32-bit) reusing the unsigned machine operations:
- `reads w v m t`: `(w + 1)`-bit word `v` represents signed `m - t`.
- `stands w v m t`: `w`-bit word `v` equals `m - t` modulo `two w` (preserved unconditionally across wrapping).
- `ranged w m t`: `-two w ≤ m - t ≤ two w - 1`.

| Name | Result |
| --- | --- |
| `stands_itself`, `stands_add`, `stands_sub`, `stands_mul`, `stands_wrap` | Wrapping representation invariants (no range precondition) |
| `one_word`, `stands_exact`, `reads_exact` | Uniqueness of words; recovery of `means` or `reads` when final value fits |
| `signed_add`, `signed_sub`, `signed_mul`, `signed_shift`, `signed_negate` | Signed operation laws (negate excludes min value) |
| `signed_plain`, `signed_word`, `reads_range`, `reads_word` | Embeddings and range/word bounds |
| `biased`, `signed_less`, `signed_most`, `both_bounds` | Sign-bit flip order reduction; single-comparison `0 ≤ x < n` (`n ≤ two w`) |
| `narrow`, `widen_law`, `squares` | Narrowing/widening casts preserve value; squares are non-negative |

Signed midpoint gap (`hi - lo` fits unsigned even from `-2^31` to `2^31 - 1`; see [signed_middle.lyr](../../../tests/dependent/words/signed_middle.lyr)):

```lyren part
let env.core.num.(nat)

let gap := opaque
  | {lo m t : nat} (a : reads 31 lo m t) {hi n u : nat} (b : reads 31 hi n u)
    (h : m + u ≤ n + t) : means (sub 32 hi lo) (n + t) (u + m) ->
      stands_exact 32 (
        stands_sub 32 (reads_stands b) (reads_stands a) (reads_word a)
      ) (
        wrap_below 32 (minus (hi + two 32) lo)
      ) h ((reads_range a).0 + (reads_range b).1)
```

Save the fragment as `.work/gap.lyr`. It uses the signed interpretation as well
as the unsigned operations. From the repository root, run

```bash
cat lyren/std/proof/{numbers,words,signed}.lyr .work/gap.lyr > .work/unit.lyr
lyr check --dependent .work/unit.lyr
```

## Cost and programs

Checking all four machine-word files takes ~0.1 s; multi-program tools send them once to the [request filter](../../compiler/dependent/requests.md). The largest user is the [optimizer rule suite](../../../coda/rules/README.md) (including [proved](../../../coda/rules/README.md#proved) arithmetic right shift and signed division laws). [tests/dependent/words/](../../../tests/dependent/words/) covers indexing, bitset chunks, table cells, masks, signed bounds/midpoints/signs, and negative overflow controls (4 unsigned, 3 signed).
