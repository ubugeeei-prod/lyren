# Facts from checked types

[← 37-plan](37-plan.md) · [Contents](README.md) · [39-scalars →](39-scalars.md)

[Coda Wire alpha](contracts.md#extension-proposal) · “Wire v1” here denotes this proposal · Part 1 of 1

Status: informative. This chapter takes the 15 kinds of [facts][source] of the
[upstream plan](37-plan.md) and says how each one reaches this proposal. The
examples, the upstream state and the prior work come from revision `a12ed0e2`.
A mark † names a [candidate pass](37-plan.md#5-pipeline) without a decision.

The other compilers infer, assume or observe. Lyren knows more before Coda
starts: who owns a value, which loans live, what a call may do, and which
equations were proved. A fact arrives in one of the
[five forms](37-plan.md#9-checked-facts). This proposal can recheck types,
tokens and summaries. It has no rule yet for branches, and `cert_disjoint` is
its only certificate.

| Fact | What it allows | Form | Owner |
| --- | --- | --- | --- |
| [F1](#f1-reuse-of-uniquely-owned-storage) | Update in place, no allocation | Token | `sroa-and-slot-reuse`† |
| [F2](#f2-independent-memory-from-loans) | Loads and stores moved or removed | Token | `load-elimination`, `store-and-copy-opt`†, `loop-opt`† |
| [F3](#f3-erased-evidence) | No code for proofs, types and indices | Does not arrive | adapter |
| [F4](#f4-indexing-without-a-check) | No bounds check | Type or certificate | `check-elimination`† |
| [F5](#f5-arithmetic-without-a-check) | No overflow check, narrower words | Branch or certificate | `check-elimination`†, `simplify-arithmetic` |
| [F6](#f6-calls-removed-shared-and-moved) | Calls removed, shared and moved | Summary | `dce`, `inline` |
| [F7](#f7-parallel-and-memoized-calls) | Parallel work, cached results | Summary and token | on hold (Q1, Q2) |
| [F8](#f8-smaller-layouts-and-unboxed-values) | Tags inside spare codes, values in registers | Type | `sroa-and-slot-reuse`†, `layout-optimization` |
| [F9](#f9-one-version-per-type-and-dictionary) | No dispatch, no closures | Type or summary | `inline`, `interprocedural-opt`† |
| [F10](#f10-fused-traversals) | One loop, no lists in between | Certificate | adapter, `loop-opt`† |
| [F11](#f11-other-proven-equations) | Regrouped reductions, cheaper forms | Certificate | `simplify-arithmetic`, `vectorize`† |
| [F12](#f12-regions-and-the-stack) | Release at once, fixed offsets | Token | `sroa-and-slot-reuse`† |
| [F13](#f13-evaluation-at-compile-time) | Calls replaced by constants, loops deleted | Summary and certificate | `fold-constants`, `loop-opt`† |
| [F14](#f14-known-handlers) | Failure and handlers as plain branches | Summary | `switch-and-cfg`† |
| [F15](#f15-exhaustive-matches-and-empty-types) | No default case, no `unreachable` | Type | `switch-and-cfg`† |

The *next checker* is [elaborate][elaborate], the *dependent checker* is the
[fragment][compiler-dependent] with a proof kernel. They do not share a term
language yet, and neither one feeds Coda ([#16]). So “missing” always includes
that path. Q1 to Q14 are the [open questions](42-order.md#4-questions).

## F1. Reuse of uniquely owned storage

| Aspect | Content |
| --- | --- |
| Fact | On this path an owner is consumed, no loan of its slot lives, and a later construction needs a slot of the same size and alignment from the same provider. |
| Upstream today | The checker tracks [moves and loans][elaborate-rules]. The [generator][generate-lowering] drops the old slot and requests a new one. |
| Missing upstream | Pairing the drop with the construction. A proof that both use one provider. |
| In Coda Wire alpha | Consuming an owner would yield a *slot* value with size, alignment and origin, and a construction would take a slot instead of allocating. Neither a slot type nor a reuse instruction exists. The [origin injection](15-validation.md#12-origin-injection) forbids a rewrite that drops a live source origin, so reuse by a pass needs a wider relation. |
| Recheck | The verifier would count slots like owners, used exactly once on every path (V603, V604). |
| If wrong | A store hits storage that someone still reads, or a slot is freed twice. |
| Prior work | [Perceus][perceus], [Counting Immutable Beans][beans], [FP²][fp2] |

```lyren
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

Every `leaf` and `node` that is taken apart pays for the one that is built,
so the mirrored tree needs no new slot. [Q9](42-order.md#4-questions) decides
whether the requests may disappear, or only the work behind them. Perceus
and the beans find a unique value by counting at run time. Here the ownership
rule has shown it. A constructor whose last field is the recursive call can
also become a loop that fills the previous slot, as in
[tail recursion modulo context][trmc]. The checker reports this example as
unsupported today, because it reads no storage under a pure signature.

## F2. Independent memory from loans

| Aspect | Content |
| --- | --- |
| Fact | While a `mut` loan lives, no other access touches its range. While a `ref` loan lives, nobody writes there. |
| Upstream today | The checker compares the loans of [one call][elaborate-rules]. |
| Missing upstream | Loans that a result keeps, loops, and any producer of memory instructions. |
| In Coda Wire alpha | State tokens per range. A `mut` loan becomes a `state_split` and its end a `state_merge`. A `read` grant is copied to both sides. Ownership and loans themselves belong to the front end, and the verifier does not check them (ADR-035). A load is forwarded when origin, interval and state are equal. |
| Recheck | The verifier checks that the parts of a split are disjoint (`cert_disjoint`, V622) and that no token is used twice. |
| If wrong | A stale value is read, or a store is lost. |
| Prior work | [Stacked Borrows][stacked], which gives such optimizations a dynamic meaning for Rust |

```lyren
let slot := (value : u32, limit : u32,)

let publish :=
  | (from : ref slot) (into : mut (cell u32)) : bool / state -> (
    cell.set into from.value;
    from.value < from.limit
  )
```

`from.value` is loaded once: the store through `into` cannot change it. The
next checker accepts the example. The fact holds only while the loans live.
The specification [forbids][spec-18-interfaces-raw-access-model]
turning it into a promise about a whole function, which is what `noalias` is.

## F3. Erased evidence

| Aspect | Content |
| --- | --- |
| Fact | An input has usage 0, or is a type, a level or a proof. No step of the program reads it. |
| Upstream today | The dependent checker checks [`@ 0`][compiler-dependent-usage-annotations], and the [specializer][compiler-dependent-specialize] erases types, levels and proofs. |
| Missing upstream | Usage in the next checker. |
| In Coda Wire alpha | Nothing arrives. Parameters, arguments and fields are gone before. |
| Recheck | The module verifies without them. That the erased program means the same is an [obligation][spec-12-kernel-soundness-obligations] of the adapter ([chapter 15](15-validation.md#3-independent-validator), ADR-063). |
| If wrong | A value that is needed is missing, and the module does not verify. |
| Prior work | [Quantitative type theory][qtt] |

```lyren
let pick :=
  | (a : type 0) (n @ 0 : nat) (x : a) : a -> x

let main :=
  | (x : u32) : u32 -> pick u32 3 x
```

The specializer prints `| (x0 : u32) : u32 -> x0` for `main`. A length index,
a sortedness proof and a permission cost nothing at run time in the same way.

## F4. Indexing without a check

| Aspect | Content |
| --- | --- |
| Fact | `i < n` for this index and for the length of this live slice, and the scaled offset fits an address. |
| Upstream today | `fin 4` accepts [numerals][elaborate-rules] below 4. [Tono][tono] proves linear facts on naturals below 2²⁸ and replays its certificates. |
| Missing upstream | `xs[i]` and arrays in the checker, arithmetic in the kernel, and a way from Tono to Coda. |
| In Coda Wire alpha | A value of `fin<N>` (`coda.v1.fin`) carries its bound. A load is always checked. Only the part of its guard whose trap is proved unreachable can go. No certificate for `i < n` is specified (Q8). |
| Recheck | The verifier compares bounds, or would replay a certificate. A write to the length ends the fact. A certain violation is V611, a wrong `fin` type V648. |
| If wrong | A load outside the allocation. This is the worst case on this page, so a certificate that fails puts the check back. |
| Prior work | [Dependent types for bounds checks][xi], [proof-carrying code][pcc], [ABCD][abcd] without proofs |

```lyren
let byte_at :=
  | {n @ 0 : nat} (xs : ref (array u8 n)) (i : fin n) : u8 -> xs[i]
```

The example is the target from [chapter 30][spec-30-execution-indexing].
No checker reads it yet. An index of type `u32` keeps the check and the
effect `fail bounds`.

## F5. Arithmetic without a check

| Aspect | Content |
| --- | --- |
| Fact | An interval for a value at this point, such as 0 ≤ n < 1000. |
| Upstream today | The checker types the guard and [`checked.add`][elaborate-rules]. It keeps no range. |
| Missing upstream | Intervals in Coda, and lemmas for products and other nonlinear terms. |
| In Coda Wire alpha | The intervals of `fin<N>` and `range<T, L, H>` are in the type. No rule recomputes an integer interval from a dominating branch. It has to come with `check-elimination`†. A lemma needs a certificate. |
| Recheck | The same computation in the verifier. |
| If wrong | A carry is lost, and the program continues with the wrong number. |
| Prior work | [ABCD][abcd] |

```lyren
let next_page :=
  | (n : u32) : option u32 -> match n with
    | _ when n < 1000 -> checked.add n 1
    | _               -> none
```

The addition cannot overflow after the guard, so it is a plain one and the
result is always `some`. The next checker accepts the example. The same
intervals choose 32-bit registers for indices and 8-bit lanes for vectors.

## F6. Calls removed, shared and moved

| Aspect | Content |
| --- | --- |
| Fact | The row of a call. An empty row means that it has no effect, does not fail and ends. |
| Upstream today | The checker infers [rows][elaborate-rules] with effect variables and regions. |
| Missing upstream | Rows in the generated code. A call in upstream Wire v0 says nothing about its callee. |
| In Coda Wire alpha | Each function declares an effect row. A row without `trap`, `fail`, `throw` and `diverge` is total. |
| Recheck | The verifier recomputes the row from the body and the callees. A declared row may be larger, never smaller (V624, V631). |
| If wrong | Output is lost, doubled or out of order. |
| Prior work | [Effect-dependent optimisations][effects] |

```lyren
let square :=
  | (n : u32) : u32 -> n * n

let report :=
  | (n : u32) : u32 / log -> (
    let before := square n;
    log "squared";
    before + square n
  )
```

`square` runs once, across the `log`. The next checker accepts the example.
Each use needs its own part of the row:

| Change | Needs |
| --- | --- |
| Remove a call whose result is unused | No effect, no `fail`, no `diverge` |
| Share two equal calls | No effect, equal inputs, a result that may be copied |
| Move a call across an effect | No `fail`, no `diverge`, and disjoint regions |

## F7. Parallel and memoized calls

| Aspect | Content |
| --- | --- |
| Fact | Two calls with empty rows, or with rows on disjoint regions. |
| Upstream today | As for F6. |
| Missing upstream | A cost estimate, evidence that a value may move to another thread, and permission. |
| In Coda Wire alpha | A split of the state token, two tasks and a join (`coda.v1.threads`). |
| Recheck | The verifier checks the split. A pass may not [introduce a thread](16-passes.md#4-preserved-observable-properties), so only tasks that the adapter states can run in parallel. |
| If wrong | A data race, or a result that depends on timing. |
| Prior work | [Effect-dependent optimisations][effects] for the reordering |

```lyren
let square :=
  | (n : u32) : u32 -> n * n

let distance :=
  | (x : u32) (y : u32) : u32 -> square x + square y
```

The facts would allow two tasks, or a table of earlier results. The text of
the specification does not. Parallel work is
[explicit][spec-43-operations-partition-parallel-execution-and-simd],
and only [explicit memoization][spec-21-resources-effects-and-handlers]
reuses a keyed result. Until the owner decides, Coda uses the facts for what
stays inside one thread: scheduling (G6) and vector lanes (V1, V2).

## F8. Smaller layouts and unboxed values

| Aspect | Content |
| --- | --- |
| Fact | The set of codes that a closed type can hold. A `new` type hides its representation. |
| Upstream today | The [layout engine][compiler-layout] computes sizes, spare codes and `option` codecs. |
| Missing upstream | A front end that uses it, sums other than `option`, and a rule for the order of fields. |
| In Coda Wire alpha | Types with a layout, among them `enum niche` (`coda.v1.niche`). In registers a sum can be a tag and a payload. The stored form is needed only where memory can be observed. |
| Recheck | The verifier recomputes the layout from the type (V650). The engine already checks [witnesses][compiler-layout] for spare codes. |
| If wrong | A valid payload reads as `none`. |
| Prior work | [Bit-Stealing Made Legal][bits], the [representation][option] of `Option` in Rust |

```lyren
let index := new (fin 200)

let find :=
  | (wanted : bool) : option index -> match wanted with
    | true  -> some (index 7)
    | false -> none
```

`option index` takes one byte, and 200 stands for `none`. The next checker
accepts the example. A layout may [not depend][spec-24-layout-using-proofs-in-coda]
on a profile or on the time that the compiler had.

## F9. One version per type and dictionary

| Aspect | Content |
| --- | --- |
| Fact | The types and the dictionary of a call are known, and so is the definition of each method. |
| Upstream today | The [specializer][compiler-dependent-specialize] leaves no type argument, dictionary or known function argument. |
| Missing upstream | Dictionaries in the next dialect, sharing of equal versions, a growth budget. See [#239](https://github.com/ubugeeei-prod/lyren/issues/239). |
| In Coda Wire alpha | Only plain functions arrive. The name of a version records definition, types and representation. |
| Recheck | The kernel checks the reduced terms. Coda verifies each version like any function. |
| If wrong | The method of another type runs. |
| Prior work | [Compile-time parameters in Zig][zig] |

```lyren
let twice :=
  | (f : a -> a) (x : a) : a -> f (f x)

let next :=
  | (n : u32) : u32 -> n + 1

let main :=
  | () : u32 -> twice next 40
```

`twice` at `u32` with `next` is `n + 1 + 1`, and `main` is 42. The next checker
accepts the example. Two versions may share code only when representation,
operations, cleanup, effects and identity
[agree][spec-32-toolchain-optimization-budgets].

## F10. Fused traversals

| Aspect | Content |
| --- | --- |
| Fact | `map f (map g t) = map (compose f g) t` for the resolved `map`, with a proof that covers pulls, failures and effects. |
| Upstream today | The dependent checker proves such equations between functions. The [word traversals][std-iter] pull one item at a time and build no list in between. |
| Missing upstream | Iterators in the next dialect, laws as dictionary fields, and a relation on observations. An equation between values is [not enough][spec-02-language-laws-and-optimization]. |
| In Coda Wire alpha | The rewrite happens on terms. Coda then inlines the pulls (I1), decides the tests on their state (C4) and fuses what is left (L9). |
| Recheck | The kernel checks the law and that the old and the new term are its two sides. |
| If wrong | An item is skipped, doubled or taken in another order. |
| Prior work | [Stream fusion][stream], [Stream fusion, to completeness][complete] |

```lyren
let compose :=
  | (f g : nat -> nat) (x : nat) : nat -> f (g x)

let fuse : ∀ (f g : nat -> nat) (x : nat) -> compose f g x = f (g x) :=
  | (f g : nat -> nat) (x : nat) -> refl
```

The dependent checker accepts this small law. GHC applies such rules too, but
its guide says that it makes [no attempt to verify][rules] them. In Lyren an
equation without a proof changes nothing.

## F11. Other proven equations

| Aspect | Content |
| --- | --- |
| Fact | An equation about a resolved operation: associative, commutative, a unit, or a cheaper equal form. |
| Upstream today | The kernel checks [paths][compiler-dependent-paths], the library [transports, reverses, joins and maps][std-proof-proofs-about-paths] them, and Tono finds some by itself. |
| Missing upstream | Arithmetic lemmas on machine words, and laws that travel in dictionaries. |
| In Coda Wire alpha | Laws of built-in operations are part of Coda and proved once. A law of a user operation is applied to terms before Coda. |
| Recheck | The kernel verdict, tied to the exact definition. An edit of the definition ends it. |
| If wrong | A wrong result, only for some inputs. |
| Prior work | [egg][egg] for the search among equal forms |

```lyren
let associative :=
  | (f : u32 -> u32 -> u32) : type 0 ->
    ∀ (a b c : u32) -> f (f a b) c = f a (f b c)

let fold_right :=
  | (f : u32 -> u32 -> u32) (h @ 0 : associative f) (a b c : u32) : u32 ->
    f a (f b c)
```

Whoever calls `fold_right` hands over a proof, and it costs nothing at run
time (F3). With it a reduction may run as a balanced tree, in vector lanes
(V1) or with an accumulator (C10). The dependent checker accepts the example.

## F12. Regions and the stack

| Aspect | Content |
| --- | --- |
| Fact | A value dies before its region or its frame does, and the region has a known size. |
| Upstream today | The checker rejects a box that leaves the scope of an [arena without a name][elaborate-rules]. The generator places a tree in the slots of an `arena`. |
| Missing upstream | Regions in results, size bounds next to types, a stack limit check. |
| In Coda Wire alpha | Each allocation names its provider. One instruction ends a region and all its origins. A frame is a region that ends with the return (`coda.v1.state_regions`, `coda.v1.arena`). |
| Recheck | The verifier refuses a return or a store that lets an origin outlive its region (V641). |
| If wrong | A use after release, or storage that is never released. |
| Prior work | [Region-based memory management][regions] |

```lyren
let tree :=
  | a -> (
    | leaf a
    | node (tree a, tree a)
  )

let scratch := arena 3

let main :=
  | () -> with (alloc scratch) (node (leaf 1, leaf 2))
```

The arena has three slots and the tree asks for three. Each request gets a
fixed offset, none can fail, and no cursor is needed. The next checker accepts
the example. Whether a request may disappear is [Q9](42-order.md#4-questions).

## F13. Evaluation at compile time

| Aspect | Content |
| --- | --- |
| Fact | An empty row, a certificate that the call ends, and known inputs. |
| Upstream today | The [group filter][elaborate-recursion] certifies structural recursion. The specializer reduces transparent definitions. |
| Missing upstream | The certificate in the generated code, an evaluator with a budget, results as constant data. |
| In Coda Wire alpha | `fold-constants` folds only total instructions with constant operands. The contract does not cover calls. If they are added, the reference interpreter runs the call on fixed fuel, and the call stays when the fuel ends. |
| Recheck | Run it again. The same certificate lets L8 delete a loop without results. |
| If wrong | A wrong constant, or a build that depends on the machine. |
| Prior work | [Compile-time evaluation in Zig][zig] |

```lyren
let area :=
  | (width : u32) (height : u32) : u32 -> width * height

let page := area 64 64
```

`page` is 4096. C0 evaluates such a unit value again at
[each use][bootstrap-c0-core-calling-convention-calls]. The next
checker accepts the example.

## F14. Known handlers

| Aspect | Content |
| --- | --- |
| Fact | The handler that a request reaches is known where the request happens, and it resumes at most once. |
| Upstream today | The checker reads `attempt` and `alloc`. The generator returns a status and branches on it. |
| Missing upstream | Handlers written by users, and the usage of their continuations. |
| In Coda Wire alpha | A failure is the second edge of a call (`coda.v1.fail`). A handler that is not known arrives as an argument (`coda.v1.handlers`). |
| Recheck | Ordinary checks of edges, types and owners. |
| If wrong | Cleanup is skipped or runs twice. |
| Prior work | [Generalized evidence passing][evidence] |

```lyren
let positive :=
  | (n : u32) : u32 / fail -> match n with
    | 0 -> fail "zero"
    | _ -> n

let main :=
  | () : u32 -> (
    with attempt (positive 0);
    7
  )
```

After inlining, `fail` is a jump to the end of the scope. No frame is walked
and no closure is made. The next checker accepts the example.

## F15. Exhaustive matches and empty types

| Aspect | Content |
| --- | --- |
| Fact | A match names every constructor. A type such as `fin 0` has no value. |
| Upstream today | The checker proves [coverage][elaborate-rules]. |
| Missing upstream | Sums and a switch in Coda. |
| In Coda Wire alpha | A `switch` on the `i32` that `enum_tag` returns. The default is always required, and a switch without one is V418. An exhaustive match puts `unreachable` (T0) there. To drop it, a rule has to derive from the range of the tag that the block cannot run. `never` cannot be the type of a block parameter. |
| Recheck | The verifier does not compare the cases with the variants. It refuses only a repeated case (V417) and a missing default (V418). |
| If wrong | A jump outside the table. For this reason bytes from outside are [decoded and checked][compiler-layout] before they become a sum. |
| Prior work | – |

```lyren
let port  := new u16

let state := (
  | closed
  | open port
)

let is_open :=
  | (s : state) : bool -> match s with
    | closed -> false
    | open _ -> true
```

The goal is two cases, one compare and no third path. The next checker accepts
the example. LLVM reaches this code with `unreachable` in the default block,
which is a promise. `unreachable` of this proposal traps T0, so it is safe, but
the branch stays. For a switch without a default the verifier would have to
count the cases, as upstream plans, and V418 would have to change.

[#16]: https://github.com/ubugeeei-prod/lyren/issues/16
[#239]: https://github.com/ubugeeei-prod/lyren/issues/239
[abcd]: https://doi.org/10.1145/349299.349342
[beans]: https://arxiv.org/abs/1908.05647
[bits]: https://doi.org/10.1145/3607858
[bootstrap-c0-core-calling-convention-calls]: https://github.com/ubugeeei-prod/lyren/blob/a12ed0e2/lyren/bootstrap/c0/core/calling-convention.md#calls
[compiler-dependent]: https://github.com/ubugeeei-prod/lyren/blob/a12ed0e2/lyren/compiler/dependent/README.md
[compiler-dependent-paths]: https://github.com/ubugeeei-prod/lyren/blob/a12ed0e2/lyren/compiler/dependent/paths.md
[compiler-dependent-specialize]: https://github.com/ubugeeei-prod/lyren/blob/a12ed0e2/lyren/compiler/dependent/specialize.md
[compiler-dependent-usage-annotations]: https://github.com/ubugeeei-prod/lyren/blob/a12ed0e2/lyren/compiler/dependent/README.md#usage-annotations
[compiler-layout]: https://github.com/ubugeeei-prod/lyren/blob/a12ed0e2/lyren/compiler/layout/README.md
[complete]: https://arxiv.org/abs/1612.06668
[effects]: https://doi.org/10.1145/2103656.2103698
[egg]: https://arxiv.org/abs/2004.03082
[elaborate]: https://github.com/ubugeeei-prod/lyren/blob/a12ed0e2/lyren/elaborate/README.md
[elaborate-recursion]: https://github.com/ubugeeei-prod/lyren/blob/a12ed0e2/lyren/elaborate/recursion.md
[elaborate-rules]: https://github.com/ubugeeei-prod/lyren/blob/a12ed0e2/lyren/elaborate/rules.md
[evidence]: https://doi.org/10.1145/3473576
[fp2]: https://doi.org/10.1145/3607840
[generate-lowering]: https://github.com/ubugeeei-prod/lyren/blob/a12ed0e2/lyren/generate/lowering.md
[option]: https://doc.rust-lang.org/std/option/index.html#representation
[pcc]: https://doi.org/10.1145/263699.263712
[perceus]: https://doi.org/10.1145/3453483.3454032
[qtt]: https://doi.org/10.1145/3209108.3209189
[regions]: https://doi.org/10.1006/inco.1996.2613
[rules]: https://downloads.haskell.org/ghc/latest/docs/users_guide/exts/rewrite_rules.html
[source]: https://github.com/ubugeeei-prod/lyren/blob/a12ed0e2/coda/optimizations/facts.md
[spec-02-language-laws-and-optimization]: https://github.com/ubugeeei-prod/lyren/blob/a12ed0e2/lyren/.x/spec/02-language.md#laws-and-optimization
[spec-12-kernel-soundness-obligations]: https://github.com/ubugeeei-prod/lyren/blob/a12ed0e2/lyren/.x/spec/12-kernel.md#soundness-obligations
[spec-18-interfaces-raw-access-model]: https://github.com/ubugeeei-prod/lyren/blob/a12ed0e2/lyren/.x/spec/18-interfaces.md#raw-access-model
[spec-21-resources-effects-and-handlers]: https://github.com/ubugeeei-prod/lyren/blob/a12ed0e2/lyren/.x/spec/21-resources.md#effects-and-handlers
[spec-24-layout-using-proofs-in-coda]: https://github.com/ubugeeei-prod/lyren/blob/a12ed0e2/lyren/.x/spec/24-layout.md#using-proofs-in-coda
[spec-30-execution-indexing]: https://github.com/ubugeeei-prod/lyren/blob/a12ed0e2/lyren/.x/spec/30-execution.md#indexing
[spec-32-toolchain-optimization-budgets]: https://github.com/ubugeeei-prod/lyren/blob/a12ed0e2/lyren/.x/spec/32-toolchain.md#optimization-budgets
[spec-43-operations-partition-parallel-execution-and-simd]: https://github.com/ubugeeei-prod/lyren/blob/a12ed0e2/lyren/.x/spec/43-operations.md#partition-parallel-execution-and-simd
[stacked]: https://plv.mpi-sws.org/rustbelt/stacked-borrows/
[std-iter]: https://github.com/ubugeeei-prod/lyren/blob/a12ed0e2/lyren/std/iter/README.md
[std-proof-proofs-about-paths]: https://github.com/ubugeeei-prod/lyren/blob/a12ed0e2/lyren/std/proof/README.md#proofs-about-paths
[stream]: https://doi.org/10.1145/1291151.1291199
[tono]: https://github.com/ubugeeei-prod/lyren/blob/a12ed0e2/tono/README.md
[trmc]: https://doi.org/10.1145/3571233
[xi]: https://doi.org/10.1145/277650.277732
[zig]: https://ziglang.org/documentation/master/#comptime
