# Checking, computation and evidence

[11 · Universe schemas and conversion](11-levels.md) · [Contents](README.md) · [13 · Independent proof solver](13-solver.md)

## Logical elaboration

Resolve operands and expected sort before selecting a connective: on `bool`, `∧`/`∨` are short-circuiting and `¬` is complement; on propositions, `∧` is product, `∨` is propositional truncation of a sum (eliminating into data requires proving the target is a proposition — use a sum to inspect choices), and `¬` is implication to `void`. Never truncate data implicitly, resolve unresolved choices, or use decision procedures to select a reading. [Guards](06-guards.md#combining-conditions) accept either resolved reading and reject mixed operands in both orders. A general `Path` is not a proposition.

## Search profile 1

Each omitted proof gets a default budget of `4096` logical attempts (nonnegative override is an elaboration input; `0` disables search; checking supplied evidence and kernel conversion cost `0`). Visit obligations in declaration order, then left-to-right subterm order after type constraints settle; wait on blocked metas; never commit proofs from speculative overloads.

Charge 1 attempt before every direct assumption, `refl`, theory candidate, or explicit rule application (success or failure). Search order: local evidence (newest lexical binder first) -> `refl` -> enabled built-in theories (`propositional`, `congruence`, `linear natural`, `integer`, `rational`, `fixed-width`, `polynomial`, `constructor`; natural goals follow [Tono's pinned row order](../../../tono/README.md#search) extended by [linear arithmetic](13-solver.md#search)) -> explicitly scoped rules (declaration order, BFS, oldest subgoal first; tie-break by stable rule ID then premise position). Charge 1 per complete finite-enumeration assignment; charge shared subgoals as if uncached; publish candidate enumeration and certificate checker per theory and pin profile/theories in build inputs. Reject cyclic certificates; first success in logical order wins regardless of worker timing; invalid certificates error; budget/time/memory stops are inconclusive (never altering completed answers; never hide unbounded nested calls behind one step).

## Cubical core

Adopt pure [CCHM](https://arxiv.org/abs/1611.02108v1) interval substitution, systems, composition, `Glue`, and universes with [predicative levels](11-levels.md) (on conflict keep the smaller fragment; no extra kernel equations from tactics, optimizations, or ownership):
- **Dimensions:** Free De Morgan algebra (push `¬` inward via involution/De Morgan; distributivity, absorption, bounds, idempotence; never assume `i ∨ ¬i = 1`).
- **Faces:** Bounded distributive lattice of endpoint atoms (`i=0 ∧ i=1 = ⊥`), normalized to antichains of consistent finite assignments (empty family = `⊥`, singleton empty assignment = `⊤`; endpoints do not cover the interval; substitute dimensions before normalizing: `(r ∧ s) = 1` iff both `1`, `= 0` iff either `0`; dualize `∨`, swap under `¬`).
- **Systems & composition:** Check systems on every inhabited overlap under the ambient face and require coverage. Composition along `i` in `A` over extent `φ` (independent of `i`) with tube `u : A` on `φ` and base `a : A[0]` agreeing with `u[0]` on `φ` yields `A[1]` restricting to `u[1]` on `φ` (total tube reduces to endpoint; empty extent gives transport). Compute via the two operations of [Coquand et al. §3.4](https://arxiv.org/abs/1802.01170v2) (transport along a face-constant line + homogeneous composition; heterogeneous composition is their combination by lemma 5), by type former (contravariant domain filling for functions, dependent second components for pairs, endpoint constraints for paths, `Glue` for universes; neutral heads stick unless a face applies).
- **Funext & univalence:** `funext h := | i x -> h x i` (matching dependent endpoints). `ua e` glues `A` by `e` on `i=0` and `B` by `id` on `i=1` over base `B` at a common level; transport along `ua` exposes the forward map via a checked computation path (no extra judgmental rule; erasure/execution obey [resource transport](27-transport.md)).
- **HITs:** Admit circle, suspensions, and pushouts per [Coquand et al.](https://arxiv.org/abs/1802.01170v2) with homogeneous composition and strict positivity; reject arbitrary user rewrites, higher recursion through unknown families, unchecked HITs, and UIP.

The [dependent checker](../../compiler/dependent/) implements dimensions, [paths by points](#paths-by-points), [transport](#transport), [composition](#composition), [sums with paths](#sums-with-paths), and [glued types](#glued-types) (`ua e` and boxes of types); see its [roadmap](../../compiler/dependent/cubical.md) and [systems library](../../compiler/dependent/faces.md#systems).

## Eta for functions

Stage contract of the [dependent checker](../../compiler/dependent/README.md): `(| (x : a) -> t)` converts to `g` (in either order, under multiple/implicit/dependent inputs; usage and braces live in the shared type) iff `t` converts to `g x` for fresh `x : a`. Two variables/calls convert only syntactically (extensional equality needs [paths by points](#paths-by-points)). [Pairs](#dependent-pairs) have eta; paths do not.

## Paths by points

Stage contract of the [dependent checker](../../compiler/dependent/paths.md#points-of-a-path):

```text
path {| i -> a} x y : type u                    for a : type u, x : a[0], y : a[1]
| i -> t : path {| i -> a} (t[0]) (t[1])        for t : a
p r : a[r]                                      for p : path {| i -> a} x y
r = 0 | 1 | i | ¬r | r ∧ r | r ∨ r
p 0 ≡ x,   p 1 ≡ y,   (| i -> t) r ≡ t[r]
```

- `x = y` is a path over a constant line. Dimensions are neither values nor types and carry no usage (mixing values and dimensions fails with `E37`).
- Paths do not consume endpoints (`refl` works on erased values); evaluating `p 0` uses `p` and `x`, `p 1` uses `p` and `y`, and `p r` uses `p` (plus [both ends](47-glued-types.md#erased-inputs-and-paths-between-types) if `r` moves something else, `E49`).
- Dimension expressions convert by free De Morgan normal form (`¬(i ∧ j) ≡ ¬i ∨ ¬j`, `i ∧ ¬i != 0`). Clause endpoints must match expected path endpoints (`E38`; unannotated name-only clauses need an expected path type, `E36`).
- Two path clauses convert if equal at a fresh dimension, but no variable `p` converts to `| i -> p i` and `refl` does not convert to `| i -> x` (avoiding constant-line transport collapsing to judgmental identity; CCHM §9.1). `refl` and `elim` require constant lines (`a[i] ≡ a[0]`). Variable-path applications retain both endpoints for kernel checking.

## Path induction

Stage contract ([`paths.md`](../../compiler/dependent/paths.md)): prelude `elim`:

```text
elim p : p x refl -> ∀ {z : a} -> ∀ (h : x = z) -> p z h    where p : ∀ (z : a) -> x = z -> type v
```

Motive `p` fixes carrier `a`, start `x`, and level `v` (other motives rejected). `elim p d refl ≡ d`; along `| i -> t` it reduces to [transport](#transport); along other paths it is neutral (paths add no conversion). Kernel re-derives and rechecks `h`, motive, and method. `d` moves once ([identity transport](27-transport.md#admissible-execution)); neither `d` nor `h` is erased. Codegen accepts only path-free reduced terms (rejecting stuck `elim`/transport). Following CCHM §9.1 identity types, `x = y` pairs a path with a constancy face so `elim` computes strictly on `refl`.

## Transport

Stage contract ([`paths.md#transport`](../../compiler/dependent/paths.md#transport)): internal `tr` arises from `elim` on path clauses:

```text
tr {| i -> a} [f] x : a[1]            for x : a[0], a independent of i on f
elim p d (| i -> t) = tr {| i -> p t (h i)} [g] d   (h i = | j -> t[i ∧ j], const on g ∨ i=0)

tr {| i -> a} [f] x = x                                     where f holds
tr {| i -> type u | u32 | bool | nat | plain sum} [f] x = x
tr {| i -> ∀ (y : b i) -> c i y} [f] g = | (y : b 1) -> tr {| i -> c i (y to i)} [f] (g (y to 0))
tr {| i -> (y : b i, c i y)} [f] (x, z) = (tr {| i -> b i} [f] x, tr {| i -> c i (x to i)} [f] z)
```

`g` is the constancy face (`⊥` for source clauses). `y to i` (from `b 1` to `b i`) and `x to i` (from `b 0` to `b i`) are partial transports (identity when segment length is 0). Parameterized sum constructors transport field by field to the `i=1` parameters; variable pairs transport by projections. Transport sticks on neutral types, orders, assumed paths, non-constructor parameterized sums, indexed families, and functions/constructors whose [erased inputs would steer transport](47-glued-types.md#erased-inputs-and-paths-between-types). Stuck transports convert structurally (matching face, line, and `x`; never reducing to `x` on non-face-constant lines — prove equality via `elim`, see [`constant.lyr`](../../compiler/examples/dependent/constant.lyr)) and use `x` plus line names. A path whose face is `⊤` is `refl` (kernel checks `t[i] ≡ t[0]` per face cell). Transport along [`ua`](#glued-types) follows [Chapter 47](47-glued-types.md#transport-along-glued-types).

## Composition

Stage contract ([`paths.md#composition`](../../compiler/dependent/paths.md#composition)): internal `comp` arises from transporting paths:

```text
comp a [f -> u, g -> v] x : a    (u, v : a on f, g; u[0] = v[0] = x; u = v on f ∧ g)
tr {| i -> path {| j -> a i j} (l i) (r i)} [f] p
  = | j -> box {| i -> a i j} [f] [f -> p j, j=0 -> l i, j=1 -> r i] (p j)
box {| i -> a i} [f] [g -> u] x
  = comp (a 1) [g -> tr {| k -> a (i ∨ k)} [f ∨ i=1] u] (tr {| i -> a i} [f] x)

comp a [f -> u] x                  = u[1]    where f holds
comp (∀ (y : b) -> c y) [f -> u] g = | y -> comp (c y) [f -> u y] (g y)
comp (y : b, c y) [f -> u] p       = (to 1, box {| i -> c (to i)} [f -> u.1] p.1)
  where to i                       = comp b [f -> u.0[i ∧ k], i=0 -> p.0] p.0
comp (path {| j -> a j} l r) [f -> u] p = | j -> comp (a j) [f -> u j, j=0 -> l, j=1 -> r] (p j)
```

Path rules require `p` and each `u` to be `refl` or path clauses (preserving constancy on `f` when `p` or `u[1]` is constant). Over `nat`, `u32`, `bool`, `comp` returns `x` when every side is `x` at all `i`; order proofs return `x`. Over unindexed pathless sums, matching constructors compose fieldwise; for nonempty enumerations `E`, `comp E [] x = x` even for variables. In universes, `comp` yields a [glued type](47-glued-types.md#boxes-of-types). All other compositions are neutral (including `comp a [] x` for assumed `a`). Neutral compositions convert structurally (comparing sides globally, not only on faces — stricter than CCHM). The kernel checks each side per face cell by substituting cell endpoints across the context and verifying overlaps ([`compose.lyr`](../../compiler/examples/dependent/compose.lyr)).

## Glued types

A glued type attaches equivalences on faces to turn an equivalence into a path between types; see [Chapter 47](47-glued-types.md).

## Dependent pairs

Stage contract ([`09-types.md`](09-types.md)):

```text
(x : a, b x) : type (max u v)   (a : type u, b : a -> type v)
(l, r)       : (x : a, b x)     (l : a, r : b l)
p.0 : a,     p.1 : b p.0        (l, r).0 ≡ l,   (l, r).1 ≡ r
```

Without an expected type, `(l, r)` forms a non-dependent pair (no inferred dependent fiber). Eta holds: `(l, r) ≡ p` when `l ≡ p.0` and `r ≡ p.1` (two assumed pairs convert only syntactically). Field labels belong to [type identity](02-language.md#labels-spread-and-assignment) (`(x : a, b)`, `(y : a, b)`, `(a, b)` are distinct). Longer tuples nest right (`(a, b, c) = (a, (b, c))`, preserving the last label). `p.x` elaborates to numeric projections and `(x := l, y := r)` to `(l, r)` (labels erased before kernel checking, which verifies formation, components, and reduced projections). Spreads and pair patterns are rejected here.

## Declared sums

For `p : bool -> type u`, `elim p : p false -> p true -> ∀ (x : bool) -> p x` (erased motive, unrestricted methods/input, kernel checks both fibers; [neutral inputs](../../compiler/dependent/sums.md#booleans) stick).

Top-level [sums](02-language.md#products-sums-and-nominal-identity) with a written universe also generate constructors and `elim` ([`sums.md`](../../compiler/dependent/sums.md)):

```text
let t : type u := (| c | d a)
c : t,   d : a -> t
elim p : ∀ (c : p c) (d : ∀ (y : a) -> p r -> ... -> p (d y)) (x : t) -> p x   (p : t -> type v)
```

Each recursive component `r` of payload `y` (whole payload, nested pair component, function codomain `∀ (z : e) -> t` giving `∀ (z : e) -> p (f z)`, or parameter of an older [nested sum](08-recursion.md#nested-types)) adds an induction hypothesis under [strict positivity](08-recursion.md#inductive-declarations). Declarations are generative; `elim` computes on constructors and sticks otherwise; payloads/indices fit in `<= u` while motives target any `type v`. Kernel checks declarations once before use.

Parameterized/indexed sums use clauses before alternatives and function types before `type u`:

```text
let t := | (a : b) : (i -> type u) -> (| d {y : c} (z : t a j, e) : t a k)
d      : ∀ {a : b} {y : c} -> (z : t a j, e) -> t a k
elim p : ∀ (d : m) ... {n : i} (x : t a n) -> p n x    (p : ∀ (n : i) -> t a n -> type v)
m      : ∀ {y : c} (w : (z : t a j, e)) -> p j w.0 -> p k (d {y := y} w)
```

Parameters (which may be levels) are uniform across all `t` occurrences and implicit in constructors (indices `j, k` cannot mention `t`; indexed alternatives must state explicit results; declared payloads decide recursive positions). Empty sums are outside this stage. A family can still be empty at some indices.

Mutually dependent sums form one group (same parameters, families declared before constructors without self-references, strictly positive occurrences across the group). `elim (p, q)` takes a tuple of motives (`<= 1` per sum; sums without motives add no hypotheses) and returns the matching tuple of functions (single motive -> single function). Kernel checks groups in older-before-newer dependency order.

## Clauses with patterns

```lyren
let env.core.(
  num.(nat),
  proof.(refl),
  universe.(type),
)

let vec : (a : type 0) -> nat -> type 0 :=
  | a -> (
    | nil : vec a 0
    | cons {n : nat} (a, vec a n) : vec a (n + 1)
  )

let first : ∀ {a : type 0} {n : nat} -> vec a (n + 1) -> a :=
  | cons (x, _) -> x

let append : ∀ {a : type 0} {m n : nat} -> vec a m -> vec a n -> vec a (m + n) :=
  | nil ys            -> ys
  | (cons (x, xs)) ys -> cons (x, append xs ys)

let append_nil : ∀ {a : type 0} (xs : vec a 0) -> append xs nil = xs :=
  | nil -> refl
```

Stage contract of the [dependent checker](../../compiler/dependent/matches.md). Clauses with patterns, `match` and a function that calls itself are **written as inductions** (`elim`), and the kernel checks that term as it stands. It has no rule for patterns, coverage or recursion. In conversion such a function is its induction, so `append (cons (x, xs)) ys ≡ cons (x, append xs ys)`, while `append xs ys` sticks.

- **Patterns** are names, `_`, constructors with a payload, pairs, `true`/`false`, `nat` numerals and `(n + k)`. A name that is a constructor in scope is that constructor, also in a single clause. Another name for one (`let other := zero`) is a variable there. The first clause that fits applies. [Coverage](53-coverage.md) is exact: a gap is `missing_case` (`E73`) and a clause that takes nothing `unreached_clause` (`E74`). There are no guards at this stage.
- **Indices.** In the clause for a constructor the indices of its type are those of the matched value, in the goal and in each local that depends on them. A constructor whose indices cannot be equal to these needs no clause, and a pattern for it is an error (`E76`). An index of the matched type has to be a variable of its own, a number or a constructor of such (`E77`). In particular no pattern proves `p = refl` for `p : x = x` (axiom K).
- **Recursion.** One input gets smaller in each call, or stays while another one does, in a fixed order of the inputs. Smaller is a component of the matched value, also inside a pair or applied to an argument, and `n` for `n + 1`. Parts of these are smaller too, as far down as the patterns of the clause tell: `fib n` has a hypothesis for `n + 2`, and `f 0` has none there. Any other call is an error (`E75`), even if the [full rule](08-recursion.md#inductive-computation) takes it. This holds for each call that is written, also one that reduction discards, and for the function without an input. There is no general recursion here.
- **Usage.** An induction can run a clause many times and needs the value it is about. So inputs with `@ 1` or `@ 0` cannot serve there (`E49`), unless a single clause takes every value. Then a `match` uses its value as often as the clause uses what the pattern names.

## Sums with paths

The rules for paths and squares apply at every level. A level parameter
does not change how a box computes or whether induction needs the motive
at run time. See [the cases with level parameters](../tests/evidence/sums/levels.lyr).

Stage contract ([`sums.md#sums-with-paths`](../../compiler/dependent/sums.md#sums-with-paths)): alternatives may end in `l = r` over `t a`:

```text
let t := | (a : b) : type u -> (| c d | s {x y : t a} (z : e) : l = r)
s : ∀ {a : b} {x y : t a} (z : e) -> l = r
n : ∀ {x : t a} (h : p x) {y : t a} (k : p y) (z : e) ->
    path {| i -> p (s z i)} (elim p c s l) (elim p c s r)
elim p c s (s z i) = s h k z i   (h = elim p c s x, k = elim p c s y)
elim p c s (comp (t a) [f -> u] x) = box {| i -> p (to i)} [f -> elim p c s u] (elim p c s x)
```

`s z i` reduces to `l` at `0` and `r` at `1` (`s z` is not `refl`; `l, r` use only inputs and earlier constructors, no `elim`). In method types, endpoint inductions compute (`c` -> its method, `x` -> `h`, `f z` -> `h z`). Compositions in HITs stay as box elements (reducing under `elim` via `box` over `to i`), while pathless sums still compose fieldwise; parameter transport moves point constructors fieldwise and sticks on path points/boxes. Only `flat {x y : T} {c d : x = y} : c = d` may take paths in `T` (`E58`; indexed paths fail `E38`; see [set quotients](../../compiler/dependent/sums.md#set-quotients)). Kernel derives `l, r` from earlier constructors and checks methods sequentially.

## Numbers

`nat` terms convert by polynomial normal form (sum of numeral-weighted products of convertible `nat` factors, ignoring context assumptions so conversion stays decidable):

```lyren
let env.core.(num.(nat), proof.(refl))

let square : ∀ (m n : nat) -> (m + n) * (m + n) = m * m + 2 * m * n + n * n :=
  | m n -> refl
```

`+` and `*` operate on `nat` (distinct from wrapping `u32`; after a level, `+ k` forms successors). `x ≤ y : type 0` (`x < y` is `x + 1 ≤ y`, `≥`/`>` swap sides); `refl` proves `x ≤ y` when every monomial in `x` has `<=` multiplicity in `y` (`m ≤ 3 * m + n` holds; `n ≤ n * n` needs a proof). `elim p` for `p : nat -> type v` has type `p 0 -> (∀ (n : nat) -> p n -> p (n + 1)) -> ∀ (n : nat) -> p n`, computing on numerals and on normal forms with trailing constant `>= 1` (`n + 2` steps twice; `m + n` does not step):

```lyren
let env.core.(num.(nat), proof.(elim, refl))

let cong := opaque
  | {x y : nat} (h : x = y) (f : nat -> nat) : f x = f y ->
    elim (| (z : nat) (q : x = z) -> f x = f z) refl h

let sum : nat -> nat := elim (| (n : nat) -> nat) 0 (| (n s : nat) -> s + n + 1)

let step := opaque
  | (n : nat) (h : 2 * sum n = n * (n + 1)) : 2 * sum (n + 1) = (n + 1) * (n + 2) ->
    cong h (| x -> x + 2 * n + 2)

let law : ∀ (n : nat) -> 2 * sum n = n * (n + 1) :=
  | n -> elim (| (n : nat) -> 2 * sum n = n * (n + 1)) refl step n
```

### Proofs of orders

```lyren
let env.core.num.(nat)

let cell : ∀ (i j w h : nat) -> i < h -> j < w -> i * w + j < h * w :=
  | i j w h p q -> w * p + q

let squares : ∀ (a b : nat) -> a ≤ b -> 2 * a * b ≤ a * a + b * b :=
  | a b h -> h * h
```

- **Sum / Product:** `h : a ≤ b`, `k : c ≤ d` -> `h + k : a + c ≤ b + d` and `h * k : a * d + b * c ≤ a * c + b * d`; `n * h : n * a ≤ n * b` (using `0 ≤ n`; `n + h` is invalid).
- **Counting:** `p ≤ q` silently proves `x ≤ y` at a known expected type when `y + p` dominates `x + q` monomial-by-monomial.
- **Refutation:** When `x` dominates `y + 1` (e.g., `n < n`, not `n ≤ 0`), `elim p : ∀ (h : x ≤ y) -> p h` takes no methods.
- **Proof irrelevance & erasure:** Any two proofs of `x ≤ y` convert (proving `is_prop (m ≤ n)` via `refl`), have no runtime representation, may reference erased inputs, and are exempt from usage counting. These rules cover all [sum/product certificates](13-solver.md#search) (splits `x ≤ y ∨ y < x` are proved by induction).

### Search by `omega`, `simp` and `grind`

```lyren
let env.core.(
  num.(nat),
  proof.(grind, omega, simp),
  universe.(type),
)

let index : ∀ (i n : nat) -> 2 * i + 1 < 2 * n -> i < n := omega

let moved : ∀ (p : nat -> type 0) (m n : nat) -> m = n -> p (m + 1) -> p (n + 1) :=
  | p m n h v -> simp (h, v)

let inverse :
  ∀ (f g : nat -> nat) ->
    (∀ (x : nat) -> g (f x) = x) -> ∀ (x y : nat) -> f x = f y -> x = y := grind
```

Stage contract of the [dependent checker](../../compiler/dependent/search.md), where a program asks for a search by name ([omitted proofs](#search-profile-1) need none). Each word writes a term for a known goal (`E36` without one), which the kernel checks like a written proof. They add no conversion, no axiom and no kernel rule, and a goal that they cannot prove is an error (`E71`, `E72`, `E78`), never an assumption.

- **`omega`** proves an order or an equality of `nat`, pairs of these and functions to these, or any goal from contradictory facts. Facts are the orders, `nat` equalities, pairs of facts and refuted orders in scope and in its argument (`omega (p, q)`). It is linear: a product of unknown factors counts as one number. It is sound and incomplete over whole numbers.
- **`simp (p, q)`** rewrites by each argument `∀ x -> l = r` from `l` to `r`, below inputs too, and proves premises by itself. Conversion, an argument, a hypothesis of the goal's type or `omega` closes what remains. **Only its arguments are rules**: a hypothesis, a declaration or an [import](13-solver.md#automatic-search) never becomes one.
- **`grind (p, q)`** reads the facts in scope and its arguments. It closes equalities under congruence, constructors (distinct and injective) and the computation of inductions, applies each lemma among the facts to terms at hand that match it, and proves premises by itself. Then it splits facts of a sum and the targets of stuck inductions, and proves each case. `omega` reads the numbers in each. It is incomplete. A declaration is no fact until it is an argument.
  - Laws of a [commutative ring](../../compiler/dependent/search.md#commutative-rings) among the facts, known by their shape and not by a name, give sums and products a normal form. Two terms with the same one are equal. The path between them uses these laws and nothing else, so a law that is missing stays missing.
  - It refuses a goal that is known to be data, as `nat` or `list a` (`E78`).
  - A goal of an unknown type, as `a` or `p x` for inputs `a` and `p`, can be a claim, so it searches. An instance at data then computes with the element that the search took. A witness pair, as `(x : nat, f x = y)`, gives its first part in the same way, and a sum of claims its constructor. Which one a search takes, if several fit, is unspecified.
- **Limits** count steps and never time. A search at its limit fails.

## Usage in a normal form

For [clause inputs](04-typed-clauses.md#usage-annotations) (including from signatures), the kernel checks `0` uses for `@ 0`, `1` for `@ 1`, and matching `q` for `@ q` (order proofs consume nothing), verifying [source demand](../../compiler/dependent/trusted.md#source-demand), [written quantities](../../compiler/dependent/trusted.md#written-quantities), [argument bindings](../../compiler/dependent/trusted.md#argument-bindings), [renaming](../../compiler/dependent/trusted.md#renaming-under-a-binder), [substitution](../../compiler/dependent/trusted.md#symbolic-substitution), scope extensions, synthesis scope, local results, visits, argument products, restored multipliers, and [inferred erasure](../../compiler/dependent/trusted.md#inferred-erasure) (common inputs must agree).

The kernel also bounds the normal body `t` (allowing lost uses like `(3, x).0 ≡ 3` or `x * 0 ≡ 0`): `@ 0` has `0` uses; `@ 1` has `<= 1` use at multiplier `1`; `@ q` has `<= 1` use at multiplier `q`. Multipliers compose on arguments (unrestricted in value-level types, path/HIT motives, induction methods/targets, and active path endpoints; quantities are `0`, `1`, `q`, else unrestricted). Types beside values, constructor params, order proofs, `@ 0` args, constant lines, composition types, static equivalence types, and declared-sum type families contribute no uses (equivalence maps/proofs do). Because transport/multiplication can copy, projections and transported values do not count as copies for `@ 1`/`@ q` (sums take max branch use). Source counts still reject `x + x` (`≡ 2 * x`) and `3` for `x @ 1` (`E49`).

## Opaque definitions

```lyren
let env.core.(num.(nat), proof.(refl))

let start := opaque
  | (n : nat) : n = n -> refl
```

Contextual `opaque` directly after top-level `:=` (a normal name elsewhere; write `let y := (opaque | 4)` for bitwise OR) checks the body normally, then seals it as a distinct constant (no unfolding in conversion; two identical opaque bodies stay distinct; self-reference cannot prove itself; body remains available for codegen). Sums, levels, and multi-clause overloads cannot be opaque. Keep definitions transparent when types compute with them (e.g., `cong f refl ≡ refl` requires transparent `cong`).

## Soundness obligations

Keep the trusted mathematical core small; treat elaboration, search, macros, inference, and optimization as untrusted. Before claiming soundness, publish machine-checked proofs in a theorem ledger (keyed by statement, revision, dependencies, checker build, and axioms; replayed by a pinned independent checker; publishing the full trusted base, e.g., [dependent checker TCB](../../compiler/dependent/trusted.md) — self-hosting or finite tests certify nothing):
1. Weakening, term/level/dimension substitution, face restriction, conversion congruence, context preservation, and checker soundness.
2. Closed-term preservation, `nat`/`bool` canonicity, consistency (no closed `void`), normalization/decidability per conversion fragment, composition stability under substitution, and `Glue`/HIT boundary coherence.
3. Runtime store/linear-obligation preservation and progress (return, admitted effect, suspension, or allowed divergence; no stuck safe accesses or data races under stated scheduler/FFI assumptions).
4. Erasure simulation and lowering proofs or translation certificates covering traces, failure, resource bounds, and ABI (with unsafe imports/devices as explicit hypotheses). [erasure.md](../../compiler/dependent/erasure.md) states the erasure part for the dependent dialect.
