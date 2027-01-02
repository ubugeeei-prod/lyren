# Functional library

Design for the functional standard library (algebra with laws, folds, optics, streams, parsers, property tests, equational proofs): [six ideas](#six-ideas), [modules and order of work](#modules-and-order-of-work), [how laws pay off](#how-laws-pay-off), [choices](functional_choices.md) ([questions for the owner](functional_choices.md#questions-for-the-owner)), and [inventory](functional_index.md). Examples are **Checked** (`lyr check --dependent` accepts them; [algebra](algebra/README.md#operations-with-laws), [paths](proof/README.md#proofs-about-paths)) or **Target** (`lyr fmt`-formatted plan notation not yet fully accepted by the full-dialect checker).

## Six ideas

| Idea | Summary | Replaces |
| --- | --- | --- |
| [Law](#laws) | A law is a type; its proof is a value. | Comments, law tests |
| [Structure](#structures) | A named record of operations and law proofs passed explicitly. | Type classes, instances, newtype wrappers |
| [Fold](#folds) | A summary decoupled from its input traversal. | `Foldable`, writers, recursion schemes |
| [Focus](#focus) | Update a part to update the whole; one type for all effects. | `Functor`, `Traversable`, lenses, prisms, traversals |
| [Reader](#readers) | A function reading from a mutable cursor. | Parser and generator combinators |
| [Quotient](#quotients) | A type that identifies values so no function can distinguish them. | Informal "ignore order" contracts |

Three language capabilities replace library abstractions: **effects** replace monads/transformers (`fn / net, fail lookup_error` in direct style); **ownership** replaces resource classes (file-owning streams close once on completion, early exit, or failure); **dependent types** replace refinement libraries (`fin n` or value-plus-proof).

## Laws

A law is a type and its proof is an ordinary input value.

**Checked**

```lyren
let env.core.universe.(level, type)

let associative : ∀ {u : level} {a : type u} -> (a -> a -> a) -> type u :=
  | f -> ∀ (x y z : a) -> f (f x y) z = f x (f y z)

let left_unit : ∀ {u : level} {a : type u} -> (a -> a -> a) -> a -> type u :=
  | f e -> ∀ (x : a) -> f e x = x

let right_unit : ∀ {u : level} {a : type u} -> (a -> a -> a) -> a -> type u :=
  | f e -> ∀ (x : a) -> f x e = x
```

Equational proofs use pipelines of `start x` and `to y reason` (ordinary functions over `refl` and `trans`, requiring no special syntax). Below, a left unit `e` and right unit `i` must coincide:

**Checked**

```lyren full
let env.core.universe.(level, type)

let units_agree :=
  | {u : level} {a : type u} {f : a -> a -> a} {e : a} (left : left_unit f e) {i : a}
    (right : right_unit f i) : e = i ->
      start e
        |> to (f e i) (symm (right e))
        |> to i (left i)
```

Proofs over recursive types are recursive functions where recursive calls supply the induction hypothesis. The termination checker accepts `map_fuses` today; the type checker does not read it yet.

**Target**

```lyren
let env.core.proof.(refl)

let list :=
  | a -> (
    | nil
    | cons (a, list a)
  )

let map : (a -> b) -> list a -> list b :=
  | f nil              -> nil
  | f (cons (x, rest)) -> cons (f x, map f rest)

let map_fuses : ∀ g f (xs : list a) -> map g (map f xs) = map (compose g f) xs :=
  | g f nil              -> refl
  | g f (cons (x, rest)) -> cong (prepend (g (f x))) (map_fuses g f rest)
```

## Structures

A structure is a record of operations and law proofs: `semigroup`, `monoid`, `group`, plus `ranking` and `order` [below](#order) (`lattice` will follow when needed). Extra laws such as `commutative m.combine` are passed as separate arguments rather than creating a combinatorial hierarchy.

**Target**

```lyren
let env.core.universe.(type)

let semigroup :=
  | (a : type) -> (combine : a -> a -> a, assoc : associative combine)

let monoid :=
  | (a : type) -> (
    ..semigroup a,
    empty : a,
    left  : left_unit combine empty,
    right : right_unit combine empty,
  )

let group :=
  | (a : type) -> (
    ..monoid a,
    undo   : a -> a,
    undone : ∀ (x : a) -> combine (undo x) x = empty,
  )
```

**Values, not instances.** Structures are named values in their type's module (`nat.sum`, `nat.product`, `nat.max`) passed explicitly at call sites—no newtype wrappers, no instance search, no orphan instances, and no imports silently changing program meaning.

**Target**

```lyren full
let env.core.(num.(nat), text.(str))
let env.std.(fold.gather, nat)

let item := (
  name  : str,
  price : nat,
  count : nat,
)

let cost : item -> nat :=
  | x -> x.price * x.count

let total : list item -> nat :=
  | cart -> cart |> gather nat.sum cost

let dearest : list item -> nat :=
  | cart -> cart |> gather nat.max .price
```

Today, dependent pairs carry structures through the dependent checker:

**Checked**

```lyren
let env.core.(proof.(refl), universe.(level, type))

let semigroup :=
  | {u : level} (a : type u) : type u -> (f : a -> a -> a, associative f)

let first :=
  | {u : level} (a : type u) : semigroup a -> (
    | (x y : a)   -> x,
    | (x y z : a) -> refl,
  )
```

### Order

Sorting compares two items and returns erased ordering evidence.

**Target**

```lyren
let env.core.universe.(type)

let ranked :=
  | (before : a -> a -> prop) (x y : a) -> (
    | first  (before x y)
    | second (before y x, ¬(before x y))
  )

let ranking :=
  | (a : type) -> (
    before : a -> a -> prop,
    rank   : ∀ (x y : a) -> ranked before x y,
    trans  : transitive before,
  )

let order :=
  | (a : type) -> (
    ..ranking a,
    antisym : ∀ (x y : a) -> before x y -> before y x -> x = y,
  )
```

- `rank` combines comparison with totality; erased evidence compiles to the comparison alone.
- `second` includes `¬(before x y)`, guaranteeing stability when merges keep `x` on `first`.
- Sorting requires `ranking`; sorted sets and maps require `order` (antisymmetry) and index their type by the order (e.g., `set text.order`), preventing unions across incompatible orders without forcing one order per type.
- Rankings compose as values:

**Target**

```lyren full
let env.core.num.(nat)
let env.std.(list.(sort), text)

let roster :=
  | people -> (
    let by_age := by .age nat.ranking |> then (by .name text.ranking);
    people |> sort by_age
  )
```

## Folds

`gather` (`foldMap`) maps each item into a monoid and combines them, forwarding any callback effect `e`. A `fold` reifies a summary as data (`state`, `start`, `step`, `finish`) so `both` runs two folds in one pass with law `run (both f g) xs = (run f xs, run g xs)`.

**Target**

```lyren
let env.core.(num.(nat), universe.(type))

let gather : monoid b -> (a -> b / e) -> list a -> b / e :=
  | m f nil              -> m.empty
  | m f (cons (x, rest)) -> m.combine (f x) (gather m f rest)

let fold :=
  | (a b : type) -> (
    state  : type,
    start  : state,
    step   : state -> a -> state,
    finish : state -> b,
  )

let both : fold a b -> fold a c -> fold a (b, c) :=
  | f g -> (
    state := (f.state, g.state),
    start := (f.start, g.start),
    step  :=
      | (s, t) x -> (f.step s x, g.step t x),
    finish :=
      | (s, t) -> (f.finish s, g.finish t),
  )

let receipt : fold item (nat, nat) := both (gathered nat.sum cost) count

let main :=
  | (cart : list item) -> cart |> run receipt
```

**Recursion.** Structural recursion is total under the [recursive-group rules](../.x/spec/08-recursion.md), and each recursive type gets a derived `fold` accepting named constructor handlers:

**Target**

```lyren
let env.core.(num.(nat), universe.(max))

let expr := (
  | number nat
  | add    (expr, expr)
  | times  (expr, expr)
)

let value : expr -> nat :=
  | (number n)     -> n
  | (add   (x, y)) -> value x + value y
  | (times (x, y)) -> value x * value y

let depth : expr -> nat :=
  | e -> (
    let deeper :=
      | (x, y) -> 1 + max x y;
    e |> expr.fold (
      number :=
        | _ -> 1,
      add   := deeper,
      times := deeper,
    )
  )
```

| Recursion scheme | Equivalent in Lyren |
| --- | --- |
| Catamorphism | Derived `fold` of a type |
| Paramorphism, zygomorphism, histomorphism | Plain structural recursion (all subterms in scope) |
| Anamorphism | [`derive advance`](../.x/spec/43-operations.md#implementing-a-source) of `iter` |
| Hylomorphism | Source followed by fold (total if source shrinks a [measure](../.x/spec/08-recursion.md)) |

## Focus

A `focus s a` navigates from whole `s` to parts `a`, composes by application, and unifies lenses, prisms, and traversals across effects. See [functional_focus.md](functional_focus.md) for types, laws, and examples.

## Readers

A parser is a function `mut cursor -> a / fail syntax_error` (`parser a`). Choice uses `match` on the next character; recursion is ordinary recursion. The library supplies tokens, `many`, `chain`, `within`, and error positions.

**Target**

```lyren
let env.core.num.(nat)
let env.std.parser.(chain, number, parse, parser, peek, symbol, within)

let atom : parser nat :=
  | input -> match peek input with
    | '(' -> input |> within "(" ")" sum
    | _   -> number input

let product : parser nat := atom |> chain (symbol "*" (_ * _))

let sum : parser nat := product |> chain (symbol "+" (_ + _))

let main := parse sum "2 * (3 + 4)"
```

Property-test generators use the same shape (`sample a` = `mut choices -> a`): shrinking replays the generator on shorter or smaller choice sequences, preserving generator invariants without per-type shrinkers.

**Target**

```lyren full
let env.core.num.(nat, u8)

let outcome :=
  | (claim : a -> prop) -> (
    | held   nat
    | broken (x : a, ¬(claim x))
  )

let reversed_twice :=
  | (xs : list u8) -> reverse (reverse xs) = xs

let tested := check 100 (lists any_byte) (| xs -> decide (reversed_twice xs))

let proven : ∀ (xs : list u8) -> reversed_twice xs := reverse_reverse
```

- Claims are propositions decided per sample with [`decide`](../.x/spec/09-types.md#propositions-and-equality). `broken` returns the smallest failing sample and a refutation proof; `held 100` is not a proof and cannot convert into one. A formal proof replaces the test without changing the claim.
- The full dialect provides [sampling without propositions](sample.md): `draw` is an effect operation, `missed` marks failure, and `each` shrinks to the smallest failing choice row.

## Streams

The specification's [one traversal protocol](../.x/spec/43-operations.md#one-traversal-protocol) replaces separate streaming libraries (`conduit`, `streaming`, `fs2`, ZIO streams). Streams own resources, pull lazily in constant memory, close files on completion, early stop, or failure without brackets/scopes, and accept folds directly as sinks (`run receipt`).

**Target**

```lyren full
let env.core.effect.(fail, log)
let env.std.(fs, host.(io_error), io.(println))

let first_errors : fs.path -> () / fs.read, log, fail io_error :=
  | path ->
    fs.open path
      |> lines
      |> filter (starts_with "error")
      |> take 10
      |> each println
```

## Quotients

Higher inductive types express unordered structures directly (bags, finite sets, hashed-map entries, fractions): `swap` equates adjacent reorderings and `flat` truncates equality proofs to propositions.

**Target**

```lyren
let env.core.universe.(type)

let bag :=
  | (a : type) -> (
    | empty
    | add  (a, bag a)
    | swap (x : a,     y : a,     r : bag a) : add (x, add (y, r)) = add (y, add (x, r))
    | flat (x : bag a, y : bag a, p : x = y, q : x = y) : p = q
  )
```

Eliminating a `bag` requires respecting `swap` (`gather` requires `commutative m.combine`) and `flat` (result must be a set, not a type). Because the kernel currently admits only [the circle, suspensions, and pushouts](../.x/spec/12-kernel.md#cubical-core), the checker rejects `swap` today; until `bag` lands, unordered maps offer the same `gather` signature requiring the commutativity proof.

## Modules and order of work

*Step* refers to the [stdlib plan](surface.md#order-of-work). *Needs* uses [plan feature names](surface.md#missing-language-features) plus four functional-library features:
- `proofs`: full-dialect checker accepts paths, recursive proofs, and proof fields in records.
- `effects`: declared types can bind effect variables (`∀ {e : effect} ->`; signatures already support letter variables like `(a -> b / e) -> option a -> option b / e`).
- `eta`: function and pair eta conversion (needed for function composition to be a checked monoid; the dependent checker already has [function](../.x/spec/12-kernel.md#eta-for-functions) and [pair](../.x/spec/12-kernel.md#dependent-pairs) eta).
- `quotients`: kernel support for higher inductive types such as `bag`.

| Module | Contents | Needs | Step | Today |
| --- | --- | --- | --- | --- |
| `path` | `symm`, `trans`, `cong`, `start`, `to` | `base`, `proofs` | 6 | [Dependent-checker library](proof/README.md#proofs-about-paths) |
| `algebra` | laws, `semigroup`, `monoid`, `group`, corollaries | `dictionaries`, `proofs` | 6 | [Dependent-checker library](algebra/README.md#operations-with-laws) (no `group`); [full-dialect monoids](algebra.md) without proofs |
| `cmp` | `ranking`, `order`, `by`, `then` | `dictionaries`, `proofs` | 6 | [Full-dialect orders](modules.md#orders) as functions without proofs |
| `fold` | `gather`, `fold`, `both`, `run`, `count` | `dictionaries`, `closures` | 6 | None |
| `focus` | `focus`, `lens` | `effects`, `closures` | 6 | None |
| `container` | `container`, `both`, `via`, `map` laws | `effects`, `dictionaries`, `proofs` | 6 | [Full-dialect functions](modules.md#containers) taking `map` |
| `iter` | sources, stages, sinks | see [plan](surface.md#collections-iteration-and-sorting) | 6 | [S0 word traversals](../bootstrap/traversal/README.md) |
| `parser` | `parser`, tokens, `many`, `chain`, `within` | `failure`, `views`, `closures` | 8 | None |
| `testing.sample` | `sample`, `check`, `outcome` | `proofs` (for refutation) | 9 | [Full-dialect draws and shrinking](sample.md) without proof |
| `text.layout` | width-fitting documents joined by a monoid | `storage`, `dictionaries` | 9 | Tool: [formatter](../fmt/README.md) |
| derived `fold`, field focus | generated from type descriptions | `comptime` | 16 | None |
| `bag` | `bag`, finite sets, relation quotients | `quotients`, `proofs` | > 17 | None |

**Status on 2026-12-25:**
- **Checked:** Laws, structures as dependent pairs, and equational proofs for any type/level. Laws about declared sums have proofs by [induction](../compiler/dependent/sums.md) (`map_fuses` holds for `list` with `elim`-defined `map`; the fragment lacks recursive functions and induction over built-in `nat`).
- **Read, not checked:** Termination rules accept `map` and `gather` as written; the full checker reads [pattern clauses](../elaborate/declarations.md) and stops at types (`unsupported effects` on `map` without `alloc`/`fail`; `unsupported type` on `monoid`).
- **Run:** Dependent-checker programs can use structures because pairs [reduce away](../compiler/dependent/pairs.md). In the full dialect, unbundled `gather` (separate `empty` and `combine` inputs) and `u32` `value` run in both evaluator and native code; `nat` `value` and `map` with `/ alloc, fail` run in the evaluator.
- **Containers:** The full checker and evaluator accept `{f : type -> type}` and `{a b : type} -> (a -> b) -> f a -> f b / e`, enabling [`env.std.container`](modules.md#containers) (`keeps`, `fuses`). Records like `container f` and effect binders (`{e : effect}`) still report `unsupported type`, blocking `focus`.

## How laws pay off

Laws supply optimizer evidence under the [spec rules](../.x/spec/02-language.md#laws-and-optimization) and [Coda optimization plan](../../coda/optimizations.md):

| Law | Optimization permitted | Pass |
| --- | --- | --- |
| `assoc` | Regroup into accumulator loops, SIMD lanes, or requested parallel blocks | [C10](../../coda/optimizations/values.md#control-flow), [V1](../../coda/optimizations/loops.md#vectors-and-parallel-work), [F11](../../coda/optimizations/facts.md#f11-other-proven-equations) |
| `left`, `right` | Seed blocks with `empty`, allow empty blocks, drop `empty` steps | [V1](../../coda/optimizations/loops.md#vectors-and-parallel-work), [F11](../../coda/optimizations/facts.md#f11-other-proven-equations) |
| `commutative` | Consume blocks out of order or items in storage order | [F11](../../coda/optimizations/facts.md#f11-other-proven-equations) |
| `idempotent` | Allow duplicate observations (e.g., overlapping blocks) | [F11](../../coda/optimizations/facts.md#f11-other-proven-equations) |
| `fuses` | Fuse two maps into one loop with no intermediate list | [F10](../../coda/optimizations/facts.md#f10-fused-traversals), [L9](../../coda/optimizations/loops.md#loops) |
| `keeps` | Eliminate identity maps | [F10](../../coda/optimizations/facts.md#f10-fused-traversals) |
| `both` law | Merge two passes over one input into one | [L9](../../coda/optimizations/loops.md#loops) |
| `gather` over `append` | Split input, gather partitions, combine | [V1](../../coda/optimizations/loops.md#vectors-and-parallel-work) |
| lens `replaces` | Eliminate dead first write to the same part | [M7](../../coda/optimizations/memory.md) |
| `combine`-preserving map | Hoist map out of loops (e.g., `length (append x y)`) | [I19](../../coda/optimizations/program.md) |

Invariants across all rows:
- **Value-level only:** Effects, first failures, loans, and destructor order are checked [separately](../.x/spec/02-language.md#laws-and-optimization) (e.g., `fuses` requires purity or commuting effects).
- **No law, no change:** Unproven operations keep their original order.
- **Explicit parallelism:** `assoc` permits parallel `gather`, but source must [request it](../../coda/optimizations/order.md#questions).
- **Zero-cost evidence:** Usage-0 proofs are removed by [erasure](../../coda/optimizations/facts.md#f3-erased-evidence), and known structures disappear via [monomorphization](../../coda/optimizations/facts.md#f9-one-version-per-type-and-dictionary).
- **Open question (Q12):** How laws reach the optimizer remains open in the [order of work](../../coda/optimizations/order.md#questions); storing laws as fields of named records lets call-site resolution locate their proofs.
