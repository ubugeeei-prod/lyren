# Elaboration and checked evidence

[09 · Elaboration, computation and proof](09-types.md) · [Contents](README.md) · [11 · Universe schemas and conversion](11-levels.md)

**Accepted direction for Lyren.** Resolves definition and free-name choices in [#223](https://github.com/lyren-lang/lyren/issues/223) and [#66](https://github.com/lyren-lang/lyren/issues/66). The [dependent checker](../../compiler/dependent/) inserts [one-letter levels and type parameters in unnamed arrows](../../compiler/dependent/implicits.md#levels-without-a-binder); the [Lyren checker](../../elaborate/) implements more of this contract (see [cases](../tests/README.md); no edition number or release date is implied).

## Binding and identity

```lyren
let env.core.(
  num.(nat, u32),
  path.(path),
  proof.(refl),
)

let answer := u32 42

let id :=
  | x -> x

let word    := u32

let user_id := new u32

let same : a -> a :=
  | x -> x

let id_path : ∀ (n : nat) -> path (id n) n :=
  | n -> refl
```

Use `let name := expression` uniformly for locals, aliases, modules, proofs, and functions (optional `: T` checks the RHS: `let step : type := u32 -> u32` is valid, `let n : u32 := u32` is a type error). Ordinary bindings evaluate once; only nullary clauses `| -> ...` delay per call. Use `:=` for updates, labeled fields, and named implicit instantiation ([ordinary application](02-language.md#positional-application) is positional; grouped imports expand to ordinary bindings).

The [leading bar](05-bars.md#leading-clause-bars) introduces the clause before
name resolution. A visible type name cannot change how its header parses.

Contextual `new` in `let t := new rep` generates a fresh nominal identity at the declaration site (preserved across rechecking, imports, re-exports, aliases, and parameterized instantiations; distinct declarations never share identity even with identical representations). Representation access, constructor visibility, and unfolding are separate controls; there is no implicit cast or structural subtyping.

Migrate legacy files by recorded dialect and old declaration kind (transparent -> `:=`, nominal -> `:= new`), leaving S0 and explicit dependent files intact; stop on ambiguity, contextual collisions, or missing dialect metadata, and recheck interfaces/clients before accepting edits.

## Binding, update and equality

In Lyren, `:=` supplies a value and `=` forms a `path` type (no default `==` or universal `eq`; use [decidable guards](#decidable-guards-and-relation-laws) or named ops like `ieee.equal`/`bits.equal`). Preserve all roles in the lossless tree:

| Form | Meaning |
| --- | --- |
| `let x : nat := 42` / `let ops.(local := exported)` | Checked binding / renamed import selection |
| `x := 42;` / `p.y := 42;` / `(x, y) := (y, x);` | Place update / [field update](26-destruction.md#field-updates) / simultaneous update (RHS read before disjoint writes) |
| `(x := 1, y := 2)` / `(x := 1,)` | Labeled product / singleton labeled product (trailing comma required) |
| `id {a := nat} 42` | Named implicit argument |
| `let p := x = y` / `let h : x = x := refl` / `(x = y, y = z)` | `path x y` type (no runtime test) / reflexivity evidence / product of path types |

Parsing needs no symbol table, mutability, expected type, or indentation: `:=` parses as binding after `let`, rename in selection, named implicit inside `{...}`, labeled field in comma-separated products (singleton needs trailing `,`; nested commas do not count), and statement update in sequences (`place := rhs;`). Reject `(x := 1)` and chained assignment; check permissions, duplicate labels, and overlapping places after parsing.

`x = y` forms a path at the endpoints' common checked type (no dictionary, non-associative, [comparison precedence](02-language.md#equality-and-comparison-precedence), excluded from chains; parenthesize nested paths). Conversion (`≡` in metatheory only) is a kernel judgment; path assumptions never add conversion rules, and Boolean `true` yields no path without checked reflection (IEEE NaN compares false to itself yet inhabits `refl`). Migrate old files by resolved role (`==` paths -> `=`, keeping Boolean comparison ops and old S0/R-series files unchanged).

For a path constructor of an unindexed sum, if the left endpoint starts
with an earlier point of that sum, check it at the sum applied to its
declared parameters. This holds for both `x = y` and `path x y`, including
points with nested inputs. Resolve names in the scope of the constructor
inputs first. An input with the same name as a point still denotes the input.

## Decidable guards and relation laws

A [pure guard](06-guards.md) accepts a `bool` or a decidable proposition with a unique total, pure, checked decision procedure (`decide p` returns `yes h` with `h : p` or `no k` with `k : p -> void`; `decide_bool p` projects the tag; no implicit prop-to-bool coercion outside guards; no runtime search):

```lyren
let env.core.(bool.(decide_bool, false, true), num.(nat))

let is_zero :=
  | (n : nat) when n = 0 -> true
  | _                    -> false

let compare_nat :=
  | (x y : nat) -> decide_bool (x = y)
```

Guards evaluate once post-pattern and pre-move: on success, the checked witness enters proof search (not kernel conversion; match `decide p` to name witnesses); on failure, matching continues (later arms do not inherit negations if reachable via pattern mismatch; Boolean guards alone prove no paths). The same applies to bounds/membership predicates; arbitrary paths are neither propositions nor universally decidable (`refl` does not decide carrier equality).

### Partial and full equality

For carrier `A` and relation `r : A -> A -> prop u`, laws are ordinary terms (no new keywords or equality primitives):

```lyren
let reflexive :=
  | r -> ∀ x -> r x x

let symmetric :=
  | r -> ∀ x y -> r x y -> r y x

let transitive :=
  | r -> ∀ x y z -> r x y -> r y z -> r x z

let partial_eq :=
  | r -> (symmetric r, transitive r)

let full_eq :=
  | r -> (partial_eq r, reflexive r)
```

A Boolean `test` induces `R x y := (test x y = true)`; dictionaries pairing a test with an independent `R` must prove both directions and use the same `R` across decisions, laws, and hashing. Like Rust's [`PartialEq`](https://doc.rust-lang.org/std/order/trait.PartialEq.html)/[`Eq`](https://doc.rust-lang.org/std/order/trait.Eq.html), partiality omits reflexivity (not decidability); `full_eq` projects to `partial_eq`, neither gives a decision procedure alone, finite search uses any decidable predicate, hash tables require decidable `full_eq` + hash congruence, and cross-carrier laws are typed separately:

| Relation | Partial | Full | Observable distinction |
| --- | --- | --- | --- |
| `nat` paths | Yes | Yes | Positive decision yields a path. |
| IEEE `f64` (all values) / (non-NaN) | Yes / Yes | No / Yes | NaN fails reflexivity; `+0.0`/`-0.0` compare equal (must hash alike). |
| Exact `f64` bits | Yes | Yes | Identical NaN bits match; signed zeros differ. |
| `\|x - y\| <= 1` on integers | No | No | Fails transitivity (`0 ~ 1`, `1 ~ 2`, `0 !~ 2`). |

Even `full_eq` cannot substitute in arbitrary dependent types (e.g., parity cannot transport `array _ 2` to `array _ 4`); require a path or a congruence proof, and never substitute bit equality for IEEE equality.

## Which names can be omitted?

Resolve lexical names, explicit parameters, and modules first (wrong-kind bindings are errors; reserve later telescope names against accidental forward capture). In handwritten signatures (including typed clause inputs/results), NFC-normalized single scalars in `a`–`z` or `α`–`ω` (`U+03B1`–`U+03C9`) are shorthand for synthesized implicit binders (case never determines category; qualified names, labels, constructors, expression vars, and free value indices never synthesize binders):
- Unbound eligible name in type position -> type parameter; in `type u` -> level parameter; constructor var `f` in `f a` requires a uniquely determined kind (no invented dependent families); in effect position (`a -> b / e`) -> row-wide `{e : effect}`.
- Occurrences share one binder per signature (reject conflicting roles), ordered dependencies-first then first-occurrence, scoped over the declaration (clauses keep fresh locals and compare up to renaming).
- `let same : a -> a := | x -> x` inserts a fresh level schema and implicit type param; longer names (`{element : type u}`) and value indices (`n : nat` in `array a n`) require explicit binders; typos like `uesr_id` error. Signatureless `let id := | x -> x` generalizes from its body.
- Public interfaces record all binders, implicitness, inferred effects/regions, and resolved ops (shown in `^?`); negative lookups are tracked dependencies (new imports capturing shorthand trigger recheck/interface reports); formatters never insert/remove binders.

## From source to an explicit term

Bidirectional checking synthesizes from heads and checks arguments against successive domains, introducing rigid parameters for clauses, substituting arguments capture-avoidingly, and sharing constraints [across applications](42-inference.md#inference-across-an-application) (omitted params create scoped unknowns without implying erasure):
1. **Resolve & group:** Use declared signatures for polymorphic recursion; infer unannotated recursive groups monomorphically, generalizing only afterward.
2. **Solve constraints:** Propagate expected types inward, synthesize outward, solve definitional equations first (with occurs, scope, level, and usage checks; higher-order pattern unknowns abstract over distinct bound vars), postpone blocked equations, and apply [constructor recovery](42-inference.md#recovering-omitted-constructors) without guessing family inverses.
3. **Dispatch & dictionaries:** Apply [clause overload rules](04-typed-clauses.md#one-lexical-overload-set). Resolve explicit dictionary -> unique local implicit -> defining origin (blocked candidates do not fall through; ties require annotations; record choice in core).
4. **Generalize:** Generalize independent parameters of pure, reusable bindings (never variables shared with environment, mutable cells, live loans, or captured linear duties; closures retain latent effects without running; never duplicate captures; pure fractions abstract over numeric ops; `let empty := none` and `let copy := id` stay polymorphic unless annotated). The form of the right side decides: clauses, a name, a constructor and a literal are reusable, and a call is not, also a partial one. So `let f := k 3` holds one value of one type, whatever `k` is, and `let f := | x -> k 3 x` is polymorphic. A reader sees which one it is without the definition of `k`, and a new input of `k` cannot change the type of `f`.
5. **Default & construct:** Default independent numeric literals only when concrete representation is required (never to pick overloads; preserve exact values until conversion). For `coord ()`, resolve constructor first, then evaluate missing defaults once in dependency order (never guess constructors or zero values; [default dictionaries](07-defaults.md) derive from the checked unit entry).
6. **Side conditions:** Revisit blocked obligations as inputs settle and prove side conditions (never letting proof success pick executable code). Expose the smallest unsolved goal if stuck (editors may show partial results; published builds reject unresolved terms).

## Higher-rank parameters

Public target: predicative checking at arbitrary finite rank with limited whole-function inference (`D`). Explicit/contextual-only bidirectional checking (`A`) is an internal milestone with no public edition/flag.

### Check a known domain

Function parameters may accept type parameters via binder annotations or enclosing expected types. Open universal binders with fresh rigid names when checking polymorphic arguments, instantiate omitted parameters freshly per call (never sharing one instantiation across calls), preserve binders when forwarding whole functions, reject escaping rigids, and enforce predicative universe levels:

```lyren
let env.core.(
  bool.(bool, true),
  num.(u32),
  universe.(type),
)

let poly := {a : type 0} -> a -> a

let use : poly -> (u32, bool) :=
  | f -> (f (u32 7), f true)

let forward :=
  | f -> (f true, use f)
```

`use` supplies `f`'s domain from its signature; `forward` infers `f`'s domain from `use f` and checks `f true` against its own instantiation (order-independent).

### Infer from a whole-function use

For an unannotated clause parameter without an expected domain:
1. Collect direct uses of the parameter as an argument to an already resolved static function whose independently determined polymorphic domain (after alias unfolding and independent earlier-arg substitution) is expressible in the parameter's original scope (no unknowns, later binders, branch-local witnesses, or self-dependent choices).
2. Require all collected demands to agree by conversion (respecting binder modes, effects, and usage); reject disagreements without picking first-use, ranking by search cost, inventing generalizations, or searching through wrappers, coercions, overloads, optional proofs, or callers.
3. If unique, check the entire clause against that domain without reordering execution; otherwise fall back to ordinary monomorphic inference (or request an annotation; ordinary `let id := | x -> x` still generalizes at the binding).
4. Recheck the explicit term with full usage/loan/effect rules (two calls cannot copy one-shot closures or repeat captured effects for free) and publish the inferred domain.

Thus `| f -> (f (u32 7), f true)` alone needs a signature (ambiguous between identity and constant). Gate public release on [paired rank cases](../tests/inference/rank/) in both traversal orders (unsupported != rejected).

## Borrowed views

One view is inserted. Where a slice, or a loan of one, is expected, a place with an
`array a n` lends all of its elements, as `xs[0..n]` does:

```lyren
let count : slice u32 -> u32 :=
  | xs -> slice.len xs

let four : ref (array u32 4) -> u32 :=
  | xs -> count xs
```

- The place keeps its element type and its length, so an `array u8 8` is no
  `slice u8 7` and no `slice u32`. Nothing is copied or allocated, and nothing can fail.
- The loan is the one that the written range makes. A `mut (slice a)` asks for a place
  that may change. An exclusive loan of an array lends shared slices until its next use,
  and shared access never becomes exclusive.
- The callee is chosen before. The view never picks an overload, tells a missing type or
  adds a case to a type. It is part of the checked program, so the evaluator, a compiled
  program and the editor see the same range.
- It stands for one place. An array that no place holds, a literal or what a call gives,
  gets one first, as if `let t := e;` stood in front of the call that borrows it or, where
  that call may give the loan on, in front of the whole expression. So `count [1, 2]` and
  `count (pair 7)` are valid, and a loan that would outlive the expression is an error.
  The array is evaluated where it stands: what runs before it still does.
- A vec is lent with `vec.view xs`, as its length is known only at run time.

Nothing else is inserted. A function that gives a view of a value is called by its name,
as in `read (project msg)`. Its type says all that a caller relies on: what it borrows,
how long, and by its row that it cannot fail, allocate or wait, and the function is
checked for that as any other. A projection that a module could designate would hide a
call and its cost, need a rule for two candidates and a second proof of what the type
says already. So there is no such registration.

See the [cases](../tests/inference/views/).

## Runtime indices

Immutable values bound by ordinary sequencing may index types even when produced with effects (same stability rules govern [omitted natural arguments](42-inference.md#recovering-natural-indices)):

```lyren
let env.core.(
  array.(array),
  num.(nat, u8, u32),
  unit.(unit),
)

let packet :
  (unit -> u32 / io) -> ((k : nat) -> array u8 k / io) ->
    (size : nat, array u8 size) / io :=
  | read take -> (
    let n := nat (read ());
    let data : array u8 n := take n;
    (n, data)
  )
```

1. Check the producer as a computation, bind its result as a fresh rigid variable preserving effects, and evaluate once at runtime (conversion may reference the variable but never substitute/re-run/duplicate/drop the producer; two reads yield distinct variables).
2. Only stable observations enter types (immutable snapshots stay fixed across later writes; live mutable places cannot serve as snapshots; post-mutation reads need [fresh evidence](26-destruction.md#evidence-across-mutation); immutable handles do not freeze target contents).
3. Escaping results must be well-formed without local names (return a dependent pair or convert/transport to an outer index; never silently package or extend borrow lifetimes).
4. Shape, storage, and erasure are separate: dynamic lengths never imply VLAs or heap fallback (check allocation/layout/stack budgets separately; retain lengths unless recoverable from retained data). `u32` bounds both uses of `n` via [digit copying](15-numeric.md#ownership-of-digits) (unconstrained `nat` moves once); dynamic stack growth must prove fit or declare [`fail stack_full`](31-cost.md#depth-and-effects) and cannot escape local pointers ([`reads.lyr`](../tests/types/indices/reads.lyr)).

## Proof boundary

Predicative, non-cumulative dependent type theory (`type u : type (u + 1)`, max-level formation, no cyclic bounds, no top universe, no implicit lift, no type of all levels). Conversion compares terms at a common type via NbE on total, transparent definitions (independent of unfolding caches; [opaque bodies](12-kernel.md#opaque-definitions) stay closed; theorems/Booleans/tactics never add reduction rules; `refl` requires conversion; paths need explicit transport; Boolean guards need checked reflection; expected types never convert paths <-> Booleans).

Require positivity, coverage, termination, and recursive-group checks before admitting computation to conversion (uncertified recursion carries `diverge`; divergence, effects, foreign claims, `unsafe`, and compiler evaluation cannot inhabit propositions or run during conversion). Use the [independent solver](13-solver.md) for omitted proofs with deterministic order/step budgets: exhaustion is inconclusive (never proves negation or selects overloads/dictionaries; undecided [operation preconditions](30-execution.md#operation-preconditions) may take declared checked paths; explicit proofs work with search disabled). Any failed kernel check (including unused arms, generated code, and macro expansions) invalidates the declaration.

## Ownership and erasure

Typing, usage, and region validity are separate judgments. Type/erased index occurrences do not consume runtime owners; erased inputs cannot control retained branches, layouts, or effects unless reconstructible from retained data; recheck retained uses post-erasure. Constructor indices refine only inside matched branches (omitted impossible cases need checked contradictions; failed guards preserve values; check moves/loans/linear duties on all exits including cancellation/abandoned continuations; type equivalences never permit storage casts, duplication, drop changes, or unsupported resource transports).

### Inferred erasure and explicit zero

Unannotated clauses infer runtime relevance per binder; declared signatures retain every binder without `@ 0` (preventing silent ABI shifts when bodies change). `@ 0` asserts zero runtime uses independently of explicit `(...)` vs implicit `{...}` ([usage annotations](04-typed-clauses.md#usage-annotations); `(0 : u32)` stays a literal pattern; `@ 0` is neither a default nor a compile-time requirement):

```lyren
let env.core.(
  array.(array),
  mem.(ref),
  num.(nat, u8),
)

let at :=
  | {n @ 0 : nat} (xs : ref (array u8 n)) (i : nat) {h @ 0 : i < n} : u8 -> xs[i]

let invalid :=
  | (n @ 0 : nat) : nat -> n
```

`at` erases `n` and `h` after checking the bound; `invalid` is rejected even if all callers pass constants.

### Checking relevance

1. Elaborate and check the entire declaration (including terms to be erased) and solve usage across recursive groups before publishing interfaces.
2. Propagate demand backward from retained results, control flow, effects, layout ops, captures, and drops (type positions and forwarding to verified `@ 0` params add no demand; executable hidden dictionaries do). Retain inferred args when zero use is unproved; reject unsatisfied `@ 0`.
3. Check relevance pre-optimization (inlining, profiles, proof fuel, callers, and DCE never establish erasure; reconstructing an index needs checked justification from retained data).
4. Strip `@ 0` params from runtime calls/closures while preserving strict call-site evaluation, failure, divergence, linear duties, drops, and loans, then recheck. Proof irrelevance does not imply runtime irrelevance (`transport p true` for erased `p : bool = bool` is rejected unless replaced; identity transport still obeys [ownership](27-transport.md); see [`evidence.lyr`](../tests/types/erasure/evidence.lyr)).

### Published contracts

Export normalized quantities on every binder (including implicits and nested domains, shown in `^?`), pinned in public interface fingerprints across separate/opaque compilation (missing bodies default to retained unless explicitly `@ 0`). Changing inferred `0` to explicit `@ 0` is compatible; changing published `0` -> retained breaks erased callers; retained -> `0` needs interface review and ABI transition/wrappers; invalidate lowering on changes and keep contracts uniform across optimization profiles ([erasure cases](../tests/types/erasure/)).

### Usage inference and polymorphism

Omitted usage annotations request inference (never granting copy/drop); write `@ 0`, `@ 1`, or `@ q` on explicit or implicit binders:

| Contract | Consuming uses per reachable exit |
| --- | --- |
| Zero / Linear | `0` (no runtime demand/reads/drops) / exactly `1` (transfer or permitted consuming discharge) |
| Affine / Unrestricted | `<= 1` (permitted disposal if unused) / arbitrary (requires copy & drop capabilities) |

Track `(min, max)` bounds internally: sequence adds bounds on one path; alternative exits take `(min of mins, max of maxes)` (never summing mutually exclusive arms); keep path/place info to reject double moves even before divergence; rule out impossible exits only with checked evidence. Borrowed reads and unmoved owners needing destructors are still retained (not `@ 0`). Automatic disposal does not discharge `@ 1`; explicit permitted drop, transfer, or registered consuming cleanup does, and linear duties persist across storage/returns/captures. Infer ordinary uses first (identity forwards once; copy/drop need capabilities; check cleanup/failure/cancellation/skipped callbacks; signatures may strengthen contracts if checked; bodiless boundaries require explicit witnesses).

### Higher-order use

For direct forwarding (`let apply := | f x -> f x`), infer a shared usage parameter for `f`'s input demand and `x` when environment-independent and `x` has no other use, instantiating per call and rechecking for all admitted usages (including `0`) without assuming copy/drop (symbolic quantities constrain uses, never branch at runtime; reject inconsistency or request annotations). Keep invoking `f`, consuming captures, using inputs, and evaluating strict arguments distinct (`f (g x)` evaluates `g x` once regardless of `f`'s usage; only lift callback counts from lengths when traversal/exit/cancellation contracts justify it; lazy `map` promises no calls; see [usage scenarios](../tests/inference/usage/)).

## Acceptance and trust

Rederive explicit types pre-erasure (implicits, branch evidence, levels), verify usage/effects/loans pre-lowering, preserve calls/effect order/cleanup through specialization, and ensure check, build, preview, and hover agree. Current checker shares conversion/substitution with its rechecker; independent kernel ([#12](https://github.com/lyren-lang/lyren/issues/12)), metatheory proofs (substitution, preservation, conversion soundness, erasure simulation, resource safety), and cubical/resource-transport rules ([#68](https://github.com/lyren-lang/lyren/issues/68)) remain open — reject unsupported cases until checkable.
