# Optimizations from checked types

[Plan](../optimizations.md) · [Rule](rule.md) · [Order](order.md)

Unlike compilers that infer or assume properties late, Lyren establishes ownership, loans, effect rows, and proven equations before Coda runs.

| Fact | Optimization enabled | Checked today by |
| --- | --- | --- |
| [F1](#f1-reuse-of-uniquely-owned-storage) | In-place update, no allocation | Lyren checker, moves only |
| [F2](#f2-independent-memory-from-loans) | Reorder or eliminate loads/stores | Lyren checker, one call at a time |
| [F3](#f3-erased-evidence) | No runtime code for proofs, types, indices | dependent checker |
| [F4](#f4-indexing-without-a-check) | Omit bounds check | nothing yet |
| [F5](#f5-arithmetic-without-a-check) | Omit overflow check, narrower words | `ranges` in Coda, and `callers` for the arguments of direct calls |
| [F6](#f6-calls-removed-shared-and-moved) | Remove, CSE, or hoist calls | Lyren checker |
| [F7](#f7-parallel-and-memoized-calls) | Parallel work, cached results | Lyren checker, but see [Q1 and Q2](order.md#questions) |
| [F8](#f8-smaller-layouts-and-unboxed-values) | Niche tags, register-resident sums | layout engine, no producer |
| [F9](#f9-one-version-per-type-and-dictionary) | No dispatch, no closures | dependent checker |
| [F10](#f10-fused-traversals) | Single loop, no intermediate lists | dependent checker, for functions |
| [F11](#f11-other-proven-equations) | Regrouped reductions, cheaper forms | dependent checker, no arithmetic |
| [F12](#f12-regions-and-the-stack) | Bulk release, fixed offsets | Lyren checker, for providers |
| [F13](#f13-evaluation-at-compile-time) | Constant folding, dead-loop deletion | group filter, structural recursion |
| [F14](#f14-known-handlers) | Failure and handlers as plain branches | Lyren checker |
| [F15](#f15-exhaustive-matches-and-empty-types) | No default branch, no `unreachable` | Lyren checker |

The *Lyren checker* is [elaborate](../../lyren/elaborate/README.md) and the *dependent checker* is the [dependent fragment](../../lyren/compiler/dependent/README.md) with a proof kernel. They do not yet share a term language, and neither feeds Coda ([#16](https://github.com/lyren-lang/lyren/issues/16)), so every "Missing" note implicitly includes that bridge. Facts reach Coda in one of [five verifiable forms](rule.md#facts).

## F1. Reuse of uniquely owned storage

- **Fact:** On this path an owner is consumed, no loan of its slot lives, and a later construction needs a slot of equal size and alignment from the same provider.
- **Today / Missing:** Lyren checker tracks [moves and loans](../../lyren/elaborate/rules.md); [generator](../../lyren/generate/lowering.md) drops and reallocates. Missing: drop-to-construction pairing and same-provider proof.
- **In Coda / Recheck:** Consuming an owner yields a *slot* (size, alignment, origin) passed to construction or freed if unused; verifier enforces linear slot usage on every path.
- **If wrong / Prior work:** Use-after-free or double-free. [Perceus][perceus], [Counting Immutable Beans][beans], [FP²][fp2].

```lyren
let env.core.num.(u32)

let tree :=
  | a -> (
    | leaf a
    | node (tree a, tree a)
  )

let mirror : tree u32 -> tree u32 :=
  | (t : tree u32) -> match t with
    | leaf x      -> leaf x
    | node (l, r) -> node (mirror r, mirror l)
```

Each destructured `leaf`/`node` pays for the rebuilt one (zero new slots; [Q9](order.md#questions) decides whether requests vanish or only backing work). Ownership proves uniqueness statically rather than via runtime refcounts; last-field recursion also lowers to an in-place loop ([TRMC][trmc]). Rejected as unsupported by the Lyren checker today because it reads no storage under a pure signature.

## F2. Independent memory from loans

- **Fact:** While a `mut` loan lives, no other access touches its range; while a `ref` loan lives, nobody writes there.
- **Today / Missing:** Lyren checker checks loans across [one call](../../lyren/elaborate/rules.md). Missing: loans retained in results, loops, and memory-instruction emission.
- **In Coda / Recheck:** Per-range state tokens split on borrow and join on end; loads forward when origin, interval, and state match. Verifier checks disjoint splits and linear token use.
- **If wrong / Prior work:** Stale load or lost store. [Stacked Borrows][stacked], [Tree Borrows][tree], and [how both differ from Lyren](loans.md).

```lyren full
let env.core.(
  bool.(bool),
  effect.(state),
  mem.(cell, mut, ref),
  num.(u32),
)

let slot := (
  value : u32,
  limit : u32,
)

let publish : ref slot -> mut (cell u32) -> bool / state :=
  | from into -> (
    cell.set into from.value;
    from.value < from.limit
  )
```

Accepted by the Lyren checker. `from.value` loads once because storing through `into` cannot alias it. Valid only during loan lifetime; the spec [forbids](../../lyren/.x/spec/18-interfaces.md#raw-access-model) promoting this to whole-function `noalias`.

## F3. Erased evidence

- **Fact:** Inputs with usage `0`, types, levels, and proofs are never read at runtime.
- **Today / Missing:** Dependent checker checks [`@ 0`](../../lyren/compiler/dependent/README.md#usage-annotations); [specializer](../../lyren/compiler/dependent/specialize.md) erases types, levels, and proofs. Missing: usage in the Lyren checker.
- **In Coda / Recheck:** Erased parameters, arguments, and fields never arrive; module verifies without them. Semantic preservation is an [erasure soundness obligation](../../lyren/.x/spec/12-kernel.md#soundness-obligations).
- **If wrong / Prior work:** Missing live value fails verification. [Quantitative type theory][qtt].

```lyren
let env.core.num.(nat, u32)
let env.core.universe.(type)

let pick :=
  | (a : type 0) (n @ 0 : nat) (x : a) : a -> x

let main : u32 -> u32 :=
  | x -> pick u32 3 x
```

The specializer outputs `| (x0 : u32) : u32 -> x0` for `main`; length indices, sortedness proofs, and permissions erase identically.

## F4. Indexing without a check

- **Fact:** `i < n` for the live slice length `n`, and the scaled offset fits an address.
- **Today / Missing:** `fin 4` checks [numerals](../../lyren/elaborate/rules.md) `< 4`; [Tono](../../tono/README.md) proves linear `nat` facts `< 2²⁸` and replays certificates. Missing: `xs[i]` and arrays in the checker, kernel arithmetic, and Tono-to-Coda plumbing.
- **In Coda / Recheck:** `fin n` carries its bound; other indices cite a block-local certificate for `i < n`. Verifier compares bounds or replays the certificate; writes to length invalidate it.
- **If wrong / Prior work:** Out-of-bounds load (worst case on this page, so failed certificates reinsert the check). [Xi & Pfenning][xi], [PCC][pcc], [ABCD][abcd].

```lyren full
let env.core.(
  array.(array),
  mem.(ref),
  num.(fin, nat, u8),
)

let byte_at :=
  | {n @ 0 : nat} (xs : ref (array u8 n)) (i : fin n) : u8 -> xs[i]
```

Target form from [chapter 30](../../lyren/.x/spec/30-execution.md#indexing) (not yet checked). A `u32` index keeps the check and `fail bounds`.

## F5. Arithmetic without a check

- **Fact:** A point-local value interval, e.g., `0 <= n < 1000`.
- **Today / Missing:** Lyren checker types guards and [`checked.add`](../../lyren/elaborate/rules.md) without retaining ranges; Coda's [`ranges`](../graph/bounds.md) finds the intervals of `i32` and `i64` values, also in loops with a fixed step and from the arguments of direct calls, and drops the checks of sums and products that cannot wrap. Missing: intervals of results and nonlinear lemmas.
- **In Coda / Recheck:** Verifier recomputes intervals from constants, widths, and dominating branches; only lemmas need certificates.
- **If wrong / Prior work:** Dropped carry produces wrong numbers. [ABCD][abcd].

```lyren full
let env.core.(
  arith.(checked),
  num.(u32),
  option.(none, option),
)

let next_page : u32 -> option u32 :=
  | n -> match n with
    | _ when n < 1000 -> checked.add n 1
    | _               -> none
```

Accepted by the Lyren checker. After the guard, `checked.add` becomes plain addition returning `some`; intervals also pick 32-bit index registers and 8-bit vector lanes.

## F6. Calls removed, shared and moved

- **Fact:** A call's effect row (empty = pure, total, non-failing).
- **Today / Missing:** Lyren checker infers [effect rows](../../lyren/elaborate/rules.md) with effect variables and regions. A signature may claim too much, and `lyr check` [warns about it](../../lyren/elaborate/effects.md#effects-named-in-vain). Coda infers the same from [bodies](../graph/README.md#quiet-calls), so a coarse row costs the caller nothing there. Missing: rows and regions in lowered Coda calls.
- **In Coda / Recheck:** Function summaries declare effects by region, failures, and termination; verifier recomputes summaries from bodies and callees (summaries may over-approximate, never under-approximate).
- **If wrong / Prior work:** Lost, duplicated, or reordered output. [Effect-dependent optimisations][effects].

```lyren full
let env.core.(effect.(log), num.(u32))
let env.std.io.(println)

let square : u32 -> u32 :=
  | n -> n * n

let report : u32 -> u32 / log :=
  | n -> (
    let before := square n;
    println "squared";
    before + square n
  )
```

Accepted by the Lyren checker; `square` runs once across `log`. Required row guarantees:
- **Remove unused call:** No effects, no `fail`, no `diverge`.
- **Share equal calls:** No effects, equal inputs, copyable result.
- **Move across an effect:** No `fail`, no `diverge`, disjoint regions.

## F7. Parallel and memoized calls

- **Fact:** Two calls have empty rows or disjoint effect regions.
- **Today / Missing:** Same as F6. Missing: cost model, thread-transfer evidence, and spec permission.
- **In Coda / Recheck:** Split state token, two tasks, join ([graph memory rules](../.x/spec/semantics.md#memory)); verifier checks the split.
- **If wrong / Prior work:** Data race or timing-dependent result. [Effect-dependent optimisations][effects].

```lyren
let env.core.num.(u32)

let square : u32 -> u32 :=
  | n -> n * n

let distance : u32 -> u32 -> u32 :=
  | x y -> square x + square y
```

Current spec requires [explicit parallelism](../../lyren/.x/spec/43-operations.md#partition-parallel-execution-and-simd) and [explicit memoization](../../lyren/.x/spec/21-resources.md#effects-and-handlers). Until decided, Coda limits these facts to single-thread scheduling (G6) and SIMD lanes (V1, V2).

## F8. Smaller layouts and unboxed values

- **Fact:** Closed-type bit-pattern domains; `new` types hide representation.
- **Today / Missing:** [Layout engine](../../lyren/compiler/layout/README.md) computes sizes, spare codes, and `option` codecs. Missing: front-end integration, general sums, field ordering.
- **In Coda / Recheck:** Typed layouts keep sums as `(tag, payload)` in registers and materialize memory representation only when observable. Verifier recomputes layouts and checks spare-code [witnesses](../../lyren/compiler/layout/README.md).
- **If wrong / Prior work:** Valid payload decodes as `none`. [Bit-Stealing Made Legal][bits], Rust [`Option`][option].

```lyren full
let env.core.(
  bool.(bool, false, true),
  num.(fin),
  option.(none, option, some),
)

let index := new (fin 200)

let find : bool -> option index :=
  | wanted -> match wanted with
    | true  -> some (index 7)
    | false -> none
```

Accepted by the Lyren checker. `option index` fits in 1 byte (`200` = `none`). Layouts may [never depend](../../lyren/.x/spec/24-layout.md#using-proofs-in-coda) on profiles or compiler time.

## F9. One version per type and dictionary

- **Fact:** Call types, dictionary, and method definitions are statically known.
- **Today / Missing:** [Specializer](../../lyren/compiler/dependent/specialize.md) eliminates type, dictionary, and known-function arguments. Missing: Lyren dictionaries, code sharing, growth budget ([#239](https://github.com/lyren-lang/lyren/issues/239)).
- **In Coda / Recheck:** Only plain functions arrive (names encode definition, types, representation); kernel checks reduced terms and Coda verifies each specialization.
- **If wrong / Prior work:** Wrong type's method executes. [Zig `comptime`][zig].

```lyren
let env.core.num.(u32)

let twice : (a -> a) -> a -> a :=
  | f x -> f (f x)

let next : u32 -> u32 :=
  | n -> n + 1

let main : () -> u32 :=
  | () -> twice next 40
```

Accepted by the Lyren checker; `twice` specializes to `n + 1 + 1` and `main` to `42`. Sharing requires identical representation, operations, cleanup, effects, and identity ([optimization budgets](../../lyren/.x/spec/32-toolchain.md#optimization-budgets)).

## F10. Fused traversals

- **Fact:** `map f (map g t) = map (compose f g) t` for the resolved `map`, proved over pulls, failures, and effects.
- **Today / Missing:** Dependent checker proves function equations; [word traversals](../../lyren/bootstrap/traversal/README.md) pull without intermediate lists. Missing: Lyren iterators, dictionary laws, observational relations (value equality alone is [insufficient](../../lyren/.x/spec/02-language.md#laws-and-optimization)).
- **In Coda / Recheck:** Term rewrite runs pre-Coda, then Coda inlines pulls (I1), folds state tests (C4), and fuses loops (L9). Kernel verifies the law and both sides.
- **If wrong / Prior work:** Skipped, duplicated, or reordered items. [Stream fusion][stream], [to completeness][complete].

```lyren
let env.core.num.(nat)
let env.core.proof.(refl)

let compose : (nat -> nat) -> (nat -> nat) -> nat -> nat :=
  | f g x -> f (g x)

let fuse : ∀ (f g : nat -> nat) (x : nat) -> compose f g x = f (g x) :=
  | (f g : nat -> nat) (x : nat) -> refl
```

Accepted by the dependent checker. Unlike GHC's [unchecked rewrite rules][rules], unproved equations never rewrite in Lyren.

## F11. Other proven equations

- **Fact:** Proven associativity, commutativity, identity, or equivalence for a resolved operation.
- **Today / Missing:** Kernel checks [paths](../../lyren/compiler/dependent/paths.md); stdlib [transports, reverses, joins, maps](../../lyren/std/proof/README.md#proofs-about-paths) them; Tono searches some automatically. Missing: machine-word arithmetic lemmas and dictionary-carried laws.
- **In Coda / Recheck:** Built-in laws are proved once in Coda; user laws rewrite pre-Coda. Kernel verdict is tied to the exact definition and invalidated on edit.
- **If wrong / Prior work:** Wrong result on some inputs. [egg][egg].

```lyren full
let env.core.(num.(u32), universe.(type))

let associative :=
  | (f : u32 -> u32 -> u32) : type 0 -> ∀ (a b c : u32) -> f (f a b) c = f a (f b c)

let fold_right :=
  | (f : u32 -> u32 -> u32) (h @ 0 : associative f) (a b c : u32) : u32 -> f a (f b c)
```

Accepted by the dependent checker. The erased proof `h` (F3) enables tree reduction, SIMD lanes (V1), or accumulators (C10).

## F12. Regions and the stack

- **Fact:** Value lifetime fits inside its region or frame, and region capacity is known.
- **Today / Missing:** Lyren checker rejects boxes escaping an [unnamed arena](../../lyren/elaborate/rules.md); generator places trees in `arena` slots. Missing: result regions, type size bounds, stack-limit checks.
- **In Coda / Recheck:** Allocations name their provider; one op ends a region and all its origins (frames end at return). Verifier rejects escaping origins.
- **If wrong / Prior work:** Use-after-free or leak. [Region-based memory management][regions].

```lyren
let env.core.mem.(alloc, arena)

let tree :=
  | a -> (
    | leaf a
    | node (tree a, tree a)
  )

let scratch := arena 3

let main :=
  | () -> with alloc scratch
    node (leaf 1, leaf 2)
```

Accepted by the Lyren checker. Three slots cover three nodes with fixed offsets, no failure, and no cursor ([Q9](order.md#questions) governs eliminating requests).

## F13. Evaluation at compile time

- **Fact:** Empty effect row, termination certificate, and known inputs.
- **Today / Missing:** [Group filter](../../lyren/elaborate/recursion.md) certifies structural recursion; specializer unfolds transparent definitions. Missing: lowered certificates, budgeted evaluator, constant-data results.
- **In Coda / Recheck:** [Reference interpreter](../graph/README.md#run-a-module) evaluates on fuel and replaces the call (keeping it if fuel expires); rechecked by re-running. Same certificate lets L8 delete resultless loops.
- **If wrong / Prior work:** Wrong constant or host-dependent build. [Zig `comptime`][zig].

```lyren
let env.core.num.(u32)

let area : u32 -> u32 -> u32 :=
  | width height -> width * height

let page := area 64 64
```

Accepted by the Lyren checker (`page` = `4096`; C0 still re-evaluates unit bindings at [each use](../../lyren/bootstrap/c0/core/calling-convention.md#calls)).

## F14. Known handlers

- **Fact:** The target handler is statically known at the request site and resumes at most once.
- **Today / Missing:** Lyren checker handles `attempt` and `alloc`; generator returns status + branch. Missing: user-defined handlers and continuation usage.
- **In Coda / Recheck:** Failure is a second call edge; unknown handlers pass as arguments. Checked by standard edge, type, and ownership verification.
- **If wrong / Prior work:** Skipped or duplicated cleanup. [Generalized evidence passing][evidence].

```lyren full
let env.core.(effect.(attempt, fail), num.(u32))

let positive : u32 -> u32 / fail :=
  | n -> match n with
    | 0 -> fail "zero"
    | _ -> n

let main : () -> u32 :=
  | () ->
    let _ := with attempt
      positive 0
    7
```

Accepted by the Lyren checker. After inlining, `fail` jumps directly to scope exit with no stack walk or closure.

## F15. Exhaustive matches and empty types

- **Fact:** A match covers every constructor; types like `fin 0` are uninhabited.
- **Today / Missing:** Lyren checker proves [coverage](../../lyren/elaborate/guards.md#coverage). Missing: sums and sum switches in Coda.
- **In Coda / Recheck:** Defaultless sum switch; blocks taking an empty type emit no code. Verifier counts cases against the sum type.
- **If wrong / Prior work:** Out-of-table jump (so foreign bytes are [decoded and checked](../../lyren/compiler/layout/README.md) before becoming a sum).

```lyren full
let env.core.(bool.(bool, false, true), num.(u16))

let port  := new u16

let state := (
  | closed
  | open port
)

let is_open : state -> bool :=
  | s -> match s with
    | closed -> false
    | open _ -> true
```

Accepted by the Lyren checker: two cases, one compare, no third path (verifier counts to 2 instead of trusting an `unreachable` default as in LLVM).

[abcd]: https://doi.org/10.1145/349299.349342
[beans]: https://arxiv.org/abs/1908.05647
[bits]: https://doi.org/10.1145/3607858
[complete]: https://arxiv.org/abs/1612.06668
[effects]: https://doi.org/10.1145/2103656.2103698
[egg]: https://arxiv.org/abs/2004.03082
[evidence]: https://doi.org/10.1145/3473576
[fp2]: https://doi.org/10.1145/3607840
[option]: https://doc.rust-lang.org/std/option/index.html#representation
[pcc]: https://doi.org/10.1145/263699.263712
[perceus]: https://doi.org/10.1145/3453483.3454032
[qtt]: https://doi.org/10.1145/3209108.3209189
[regions]: https://doi.org/10.1006/inco.1996.2613
[rules]: https://downloads.haskell.org/ghc/latest/docs/users_guide/exts/rewrite_rules.html
[stacked]: https://plv.mpi-sws.org/rustbelt/stacked-borrows/
[stream]: https://doi.org/10.1145/1291151.1291199
[tree]: https://doi.org/10.1145/3735592
[trmc]: https://doi.org/10.1145/3571233
[xi]: https://doi.org/10.1145/277650.277732
[zig]: https://ziglang.org/documentation/master/#comptime
