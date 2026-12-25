# Optimizations from checked types

[Plan](../optimizations.md) · [Rule](rule.md) · [Order](order.md)

The other compilers infer, assume or observe. Lyren knows more before Coda
starts: who owns a value, which loans live, what a call may do, and which
equations were proved. This page takes each kind of fact in turn.

| Fact | What it allows | Checked today by |
| --- | --- | --- |
| [F1](#f1-reuse-of-uniquely-owned-storage) | Update in place, no allocation | next checker, moves only |
| [F2](#f2-independent-memory-from-loans) | Loads and stores moved or removed | next checker, one call at a time |
| [F3](#f3-erased-evidence) | No code for proofs, types and indices | dependent checker |
| [F4](#f4-indexing-without-a-check) | No bounds check | nothing yet |
| [F5](#f5-arithmetic-without-a-check) | No overflow check, narrower words | `ranges` in Coda, inside one function |
| [F6](#f6-calls-removed-shared-and-moved) | Calls removed, shared and moved | next checker |
| [F7](#f7-parallel-and-memoized-calls) | Parallel work, cached results | next checker, but see [Q1 and Q2](order.md#questions) |
| [F8](#f8-smaller-layouts-and-unboxed-values) | Tags inside spare codes, values in registers | layout engine, no producer |
| [F9](#f9-one-version-per-type-and-dictionary) | No dispatch, no closures | dependent checker |
| [F10](#f10-fused-traversals) | One loop, no lists in between | dependent checker, for functions |
| [F11](#f11-other-proven-equations) | Regrouped reductions, cheaper forms | dependent checker, no arithmetic |
| [F12](#f12-regions-and-the-stack) | Release at once, fixed offsets | next checker, for providers |
| [F13](#f13-evaluation-at-compile-time) | Calls replaced by constants, loops deleted | group filter, structural recursion |
| [F14](#f14-known-handlers) | Failure and handlers as plain branches | next checker |
| [F15](#f15-exhaustive-matches-and-empty-types) | No default case, no `unreachable` | next checker |

The *next checker* is [elaborate](../../lyren/elaborate/README.md), the
*dependent checker* is the [fragment](../../lyren/compiler/dependent/README.md)
with a proof kernel. They do not share a term language yet, and neither one
feeds Coda ([#16](https://github.com/ubugeeei-prod/lyren/issues/16)). So
"missing" always includes that path. The examples say which tool accepts
them. A fact reaches Coda in one of the [five forms](rule.md#facts) that the
verifier can recheck.

## F1. Reuse of uniquely owned storage

| | |
| --- | --- |
| Fact | On this path an owner is consumed, no loan of its slot lives, and a later construction needs a slot of the same size and alignment from the same provider. |
| Today | The checker tracks [moves and loans](../../lyren/elaborate/rules.md). The [generator](../../lyren/generate/lowering.md) drops the old slot and requests a new one. |
| Missing | Pairing the drop with the construction. A proof that both use one provider. |
| In Coda | Consuming an owner yields a *slot* value with size, alignment and origin. A construction takes a slot instead of allocating. A slot left over is freed. |
| Recheck | The verifier counts slots like owners: used exactly once on every path. |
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
so the mirrored tree needs no new slot. [Q9](order.md#questions) decides
whether the requests may disappear, or only the work behind them. Perceus
and the beans find a unique value by counting at run time. Here the ownership
rule has shown it. A constructor whose last field is the recursive call can
also become a loop that fills the previous slot, as in
[tail recursion modulo context][trmc]. The checker reports this example as
unsupported today, because it reads no storage under a pure signature.

## F2. Independent memory from loans

| | |
| --- | --- |
| Fact | While a `mut` loan lives, no other access touches its range. While a `ref` loan lives, nobody writes there. |
| Today | The checker compares the loans of [one call](../../lyren/elaborate/rules.md). |
| Missing | Loans that a result keeps, loops, and any producer of memory instructions. |
| In Coda | State tokens per range. A borrow splits a token and its end joins it. A load is forwarded when origin, interval and state are equal. |
| Recheck | The verifier checks that the parts of a split are disjoint and that no token is used twice. |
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
The specification [forbids](../../lyren/.x/spec/18-interfaces.md#raw-access-model)
turning it into a promise about a whole function, which is what `noalias` is.

## F3. Erased evidence

| | |
| --- | --- |
| Fact | An input has usage 0, or is a type, a level or a proof. No step of the program reads it. |
| Today | The dependent checker checks [`@ 0`](../../lyren/compiler/dependent/README.md#usage-annotations), and the [specializer](../../lyren/compiler/dependent/specialize.md) erases types, levels and proofs. |
| Missing | Usage in the next checker. |
| In Coda | Nothing arrives. Parameters, arguments and fields are gone before. |
| Recheck | The module verifies without them. That the erased program means the same is an [obligation](../../lyren/.x/spec/12-kernel.md#soundness-obligations) of the erasing pass. |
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

| | |
| --- | --- |
| Fact | `i < n` for this index and for the length of this live slice, and the scaled offset fits an address. |
| Today | `fin 4` accepts [numerals](../../lyren/elaborate/rules.md) below 4. [Tono](../../tono/README.md) proves linear facts on naturals below 2²⁸ and replays its certificates. |
| Missing | `xs[i]` and arrays in the checker, arithmetic in the kernel, and a way from Tono to Coda. |
| In Coda | A value of type `fin n` carries its bound. Any other index cites a certificate for `i < n` in the block of the load. |
| Recheck | The verifier compares bounds, or replays the certificate. A write to the length ends the fact. |
| If wrong | A load outside the allocation. This is the worst case on this page, so a certificate that fails puts the check back. |
| Prior work | [Dependent types for bounds checks][xi], [proof-carrying code][pcc], [ABCD][abcd] without proofs |

```lyren
let byte_at :=
  | {n @ 0 : nat} (xs : ref (array u8 n)) (i : fin n) : u8 -> xs[i]
```

The example is the target from [chapter 30](../../lyren/.x/spec/30-execution.md#indexing).
No checker reads it yet. An index of type `u32` keeps the check and the
effect `fail bounds`.

## F5. Arithmetic without a check

| | |
| --- | --- |
| Fact | An interval for a value at this point, such as 0 ≤ n < 1000. |
| Today | The checker types the guard and [`checked.add`](../../lyren/elaborate/rules.md). It keeps no range. In Coda, the pass [`ranges`](../graph/README.md#bounds-of-numbers) finds intervals inside one function and drops the test of a sum that cannot wrap. |
| Missing | Intervals of inputs, results and loops, and lemmas for products and other nonlinear terms. |
| In Coda | The verifier recomputes intervals from constants, widths and dominating branches. Only a lemma needs a certificate. |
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

| | |
| --- | --- |
| Fact | The row of a call. An empty row means that it has no effect, does not fail and ends. |
| Today | The checker infers [rows](../../lyren/elaborate/rules.md) with effect variables and regions. |
| Missing | Rows in the generated code. A call in Coda says nothing about its callee. |
| In Coda | Each function declares a summary: effects by region, failures, whether it ends. |
| Recheck | The verifier recomputes the summary from the body and the callees. A declared row may be larger, never smaller. |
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

| | |
| --- | --- |
| Fact | Two calls with empty rows, or with rows on disjoint regions. |
| Today | As for F6. |
| Missing | A cost estimate, evidence that a value may move to another thread, and permission. |
| In Coda | A split of the state token, two tasks, a join. The [graph rules](../.x/spec/semantics.md#memory) already describe it. |
| Recheck | The verifier checks the split. |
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
[explicit](../../lyren/.x/spec/43-operations.md#partition-parallel-execution-and-simd),
and only [explicit memoization](../../lyren/.x/spec/21-resources.md#effects-and-handlers)
reuses a keyed result. Until the owner decides, Coda uses the facts for what
stays inside one thread: scheduling (G6) and vector lanes (V1, V2).

## F8. Smaller layouts and unboxed values

| | |
| --- | --- |
| Fact | The set of codes that a closed type can hold. A `new` type hides its representation. |
| Today | The [layout engine](../../lyren/compiler/layout/README.md) computes sizes, spare codes and `option` codecs. |
| Missing | A front end that uses it, sums other than `option`, and a rule for the order of fields. |
| In Coda | Types with a layout. In registers a sum is a tag and a payload. The stored form is built only where memory can be observed. |
| Recheck | The verifier recomputes the layout from the type. The engine already checks [witnesses](../../lyren/compiler/layout/README.md) for spare codes. |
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
accepts the example. A layout may [not depend](../../lyren/.x/spec/24-layout.md#using-proofs-in-coda)
on a profile or on the time that the compiler had.

## F9. One version per type and dictionary

| | |
| --- | --- |
| Fact | The types and the dictionary of a call are known, and so is the definition of each method. |
| Today | The [specializer](../../lyren/compiler/dependent/specialize.md) leaves no type argument, dictionary or known function argument. |
| Missing | Dictionaries in the next dialect, sharing of equal versions, a growth budget. See [#239](https://github.com/ubugeeei-prod/lyren/issues/239). |
| In Coda | Only plain functions arrive. The name of a version records definition, types and representation. |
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
[agree](../../lyren/.x/spec/32-toolchain.md#optimization-budgets).

## F10. Fused traversals

| | |
| --- | --- |
| Fact | `map f (map g t) = map (compose f g) t` for the resolved `map`, with a proof that covers pulls, failures and effects. |
| Today | The dependent checker proves such equations between functions. The [word traversals](../../lyren/std/iter/README.md) pull one item at a time and build no list in between. |
| Missing | Iterators in the next dialect, laws as dictionary fields, and a relation on observations. An equation between values is [not enough](../../lyren/.x/spec/02-language.md#laws-and-optimization). |
| In Coda | The rewrite happens on terms. Coda then inlines the pulls (I1), decides the tests on their state (C4) and fuses what is left (L9). |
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

| | |
| --- | --- |
| Fact | An equation about a resolved operation: associative, commutative, a unit, or a cheaper equal form. |
| Today | The kernel checks [paths](../../lyren/compiler/dependent/paths.md), the library [transports, reverses, joins and maps](../../lyren/std/proof/README.md#proofs-about-paths) them, and Tono finds some by itself. |
| Missing | Arithmetic lemmas on machine words, and laws that travel in dictionaries. |
| In Coda | Laws of built-in operations are part of Coda and proved once. A law of a user operation is applied to terms before Coda. |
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

| | |
| --- | --- |
| Fact | A value dies before its region or its frame does, and the region has a known size. |
| Today | The checker rejects a box that leaves the scope of an [arena without a name](../../lyren/elaborate/rules.md). The generator places a tree in the slots of an `arena`. |
| Missing | Regions in results, size bounds next to types, a stack limit check. |
| In Coda | Each allocation names its provider. One instruction ends a region and all its origins. A frame is a region that ends with the return. |
| Recheck | The verifier refuses a return or a store that lets an origin outlive its region. |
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
the example. Whether a request may disappear is [Q9](order.md#questions).

## F13. Evaluation at compile time

| | |
| --- | --- |
| Fact | An empty row, a certificate that the call ends, and known inputs. |
| Today | The [group filter](../../lyren/elaborate/recursion.md) certifies structural recursion. The specializer reduces transparent definitions. |
| Missing | The certificate in the generated code, an evaluator with a budget, results as constant data. |
| In Coda | The [reference interpreter](../graph/README.md#run-a-module) runs the call on fuel. The result replaces it. When fuel ends, the call stays. |
| Recheck | Run it again. The same certificate lets L8 delete a loop without results. |
| If wrong | A wrong constant, or a build that depends on the machine. |
| Prior work | [Compile-time evaluation in Zig][zig] |

```lyren
let area :=
  | (width : u32) (height : u32) : u32 -> width * height

let page := area 64 64
```

`page` is 4096. C0 evaluates such a unit value again at
[each use](../../lyren/bootstrap/c0/core/calling-convention.md#calls). The next
checker accepts the example.

## F14. Known handlers

| | |
| --- | --- |
| Fact | The handler that a request reaches is known where the request happens, and it resumes at most once. |
| Today | The checker reads `attempt` and `alloc`. The generator returns a status and branches on it. |
| Missing | Handlers written by users, and the usage of their continuations. |
| In Coda | A failure is the second edge of a call. A handler that is not known arrives as an argument. |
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

| | |
| --- | --- |
| Fact | A match names every constructor. A type such as `fin 0` has no value. |
| Today | The checker proves [coverage](../../lyren/elaborate/guards.md#coverage). |
| Missing | Sums and a switch in Coda. |
| In Coda | A switch on a sum type without a default. A block whose parameter has an empty type needs no code. |
| Recheck | The verifier counts the cases against the type. |
| If wrong | A jump outside the table. For this reason bytes from outside are [decoded and checked](../../lyren/compiler/layout/README.md) before they become a sum. |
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

Two cases, one compare, no third path. The next checker accepts the example.
LLVM reaches the same code with `unreachable` in the default block, which is
a promise. Here the verifier counts to two.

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
[trmc]: https://doi.org/10.1145/3571233
[xi]: https://doi.org/10.1145/277650.277732
[zig]: https://ziglang.org/documentation/master/#comptime
