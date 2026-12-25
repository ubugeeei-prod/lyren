# Elaboration, computation and proof

[08 · Recursive groups and productivity](08-recursion.md) · [Contents](README.md) · [10 · Elaboration and checked evidence](10-elaboration.md)

[Specification](README.md) · Book chapters 2, 4–5, 10, 12, 15 · R026–R065, R097–R125, R141

## Inference contract

See [the next dialect](10-elaboration.md) for the adopted free-name,
constraint-solving and evidence rules. Examples here retain the earlier
draft spelling. The explicit dependent checker implements a subset.

Infer as much as the context uniquely determines. The output of elaboration must record inserted parameters, dictionary choices, coercion-free construction, usage, region relationships, effects, universe levels and remaining proof obligations. Distinguish an absent annotation from an explicit restrictive contract. Missing effects on a definition with a body are inferred. A declaration without a body cannot obtain effects from an imaginary implementation.

1. Resolve ordinary lexical and module names first. Unresolved expression names are errors. Only signatures admit eligible free type and level variables. Freshen implicit variables at each application. Do not bind names by capitalization, silently correct spelling or create a global pool of undeclared variables.
2. Synthesize from heads, arguments and patterns. Check against expected results and propagate constructor indices and expected fields inward. Unify constraints before defaulting numbers. Check solved terms again against the resulting type.
3. Generalize independent variables of eligible pure bindings. `let id := | x -> x` admits unrelated instantiations. A pure fractional expression can specialize independently before its type is fixed. Never generalize a shared mutable cell to allow unrelated writes and reads.
4. Keep type conversion, dictionary selection and proof search distinct. A larger proof budget cannot disambiguate two equally preferred implementations. If representation or dispatch needs a unique solution, report the smallest unresolved obligation. An unconstrained `none` cannot determine a concrete storage layout.
5. Reject unresolved executable holes and unproved required contracts. Interactive partial results stay local to the document revision. The remaining constructor and defaulting cases are tracked in [#66](https://github.com/ubugeeei-prod/lyren/issues/66).

```text
let id : {u : level} -> {a : type u} -> a -> a :=
  | x -> x

let n := id {u := 0} {a := u64} (u64 42)
```

`id (u64 42)` supplies the same type and level by inference. An implicit argument is not necessarily erased. `// ^?` requests the type at the indicated expression, including inferred arguments when requested. Distinguish the type of a function occurrence from that of its result. The query changes neither typing nor code generation.

## Higher kinds and dictionaries

For omitted constructors use [application inference](42-inference.md#recovering-omitted-constructors).

Type parameters, functions over types, associated types and type families use ordinary terms. A constructor of kind `type u -> type v` can be passed to another definition. A dependent field can name a previous field of its enclosing product. For instance an iterator dictionary can expose `item : type` and `next : mut self -> option item`. A module is a value of the same dependent product machinery.

A property packages operations and, where applicable, laws. Resolve an explicit argument first, then a unique locally supplied implicit, then the default designated by the defining type. Report ties within the selected tier. Merely importing another dictionary cannot replace a default. A foreign property for a foreign type can have a named local implementation. Deriving several capabilities introduces only the requested capabilities and their justified consequences. Check generated definitions like ordinary source. See [#72](https://github.com/ubugeeei-prod/lyren/issues/72).

Specialize known dictionaries and remove unused evidence. Preserve methods that actually execute. Erase no observable data simply because it was inferred. Runtime heterogeneous dispatch is an explicit representation such as `dyn draw`, with its own calling and storage costs.

## Levels and dependent terms

The [typed clause design](04-typed-clauses.md#one-application-rule)
uses the same binder and application syntax across values and types.
The [experimental checker](../../compiler/dependent/) covers explicit
arguments, level schemas and substitution without a fixed universe ceiling.

- `type u : type (u + 1)`. Bare `type` asks the checker to solve its level. `nat : type 0` and `type 0 : type 1`. There is no self-typed universe.
- Product and ordinary dependent function formation constrain the enclosing level by the maximum of the contributing levels. Quantifying over `type u` accounts for its successor. Universes are non-cumulative. Where an actual lift is needed, make it explicit.
- A declaration polymorphic in levels is a schema at admissible levels. This does not assert that the hierarchy is itself quantifiable in one small type. See [universe schemas](11-levels.md).
- `∀ (x : a) -> b x` expresses a dependent function. `(x : a, b x)` is a dependent pair with projections. `(3, [7, 5, 12])` inhabits `(n : nat, array u8 n)`. Replacing 3 with 4 fails. Index patterns refine the result type and possible constructors.
- Accept structural recursion on a smaller argument and check mutual groups together. A checked well-founded argument can justify other total code. Unproved termination permits a runtime `diverge` effect, never unrestricted reduction in proofs. Failure to establish termination does not prove divergence. Check strict positivity for inductive definitions. See [recursive groups and productivity](08-recursion.md).

## Stages

| Context | Required behavior |
| --- | --- |
| Definitional conversion | Reduce only as necessary in the trusted total fragment, respecting opacity. This does not schedule runtime initialization. |
| `comptime` parameter | Require a known argument at the call. `(f m) n` is one call, as `f m n` is. Parameters after the last `comptime` one may wait for their arguments. |
| `comptime e` | Complete permitted evaluation at build time. Reject unavailable runtime inputs. Track every observed external build input. |
| Quotation and splicing | Preserve type, hygiene, staging level and source provenance. Check inserted syntax and resulting terms. |
| Runtime | Preserve strict order, effects, lifetimes and arithmetic semantics across optimization levels. |

`comptime` takes the whole application after it. `comptime f x` is
`comptime (f x)`, and `comptime f x + 1` adds 1 to that value. As an
argument it stands in parentheses, `g (comptime f x)`, because
[application associates left](02-language.md#declarations-and-scope) and each
argument is one term.

No ambient entropy, live socket reads or untracked host effects during build evaluation. A supplied deterministic seed is data. Its algorithm and input identity must be explicit for repeatable results. See the [services profile](19-services.md). Treat host and compilation target as separate inputs. Code selected for a target-specific feature must execute only where supported. Never select based on accidental host features. See [target selection](35-abi.md) for specialization checks.

A quoted description can carry names and locations. An arbitrary mathematical type cannot be converted back to its defining syntax. Reflect only permitted information, including public fields. Specialize by explicit descriptions. Comparing byte sizes requires a concrete target representation. A path in a universe does not identify two ABI layouts.

## Propositions and equality

A single `=` [forms a path type](10-elaboration.md#binding-update-and-equality).
Comparing two values at run time is a decision about that type. See
[decidable guards and relation laws](10-elaboration.md#decidable-guards-and-relation-laws).

| Expression | Observation |
| --- | --- |
| `x = y` | Type of paths between the endpoints, also written `path x y`. No comparison runs. |
| `n when n = 0` | Guard that runs the decision procedure of the proposition. |
| `decide (x = y)` | Either `yes h` with `h : x = y` or `no k` with a refutation. |
| `decide_bool (x = y)` | The Boolean tag of that decision. |
| `refl` | Constant path when the endpoints are definitionally equal. Definitional equality is the checker's conversion relation. |
| `is_prop a` | Any two inhabitants of a are connected by a path. |
| `is_set a` | Every identity type of a is a proposition. |
| `∃ (x : a) -> p x` | Propositional truncation of the witness pair. Do not expose a general witness by projection. |
| `p ∧ q`, `p ∨ q`, `¬p` in proposition context | Conjunction, propositional disjunction and implication to the empty type. Use a data sum if the branch must be recoverable. |

A Boolean decision supplies proof evidence only through a checked reflection lemma. In particular, IEEE NaN is unequal to itself under numerical comparison while a term naming it admits `refl`. Accept an index after a successful checked bound guard. Do not assume arbitrary Boolean functions prove their claimed specification.

A refinement combines a representation with a predicate. Require evidence at construction. Nominality alone does not exclude zero. Track pre-state and post-state separately for mutable contracts, e.g. a sort preserves length. A public precondition constrains callers. A postcondition constrains implementations. A theorem about a definition may also be proved separately without attaching additional obligations to every call.

In a proposition a machine number stands for the integer that it holds, as in an index. `i + 1` is one more than `i` also for the greatest `u32`, and it does not wrap. In `at xs i` for a function with an input `{h @ 0 : i < n}`, the search for the omitted proof may use all that holds at the call. A written one, as in `at xs i {h := e}`, has to show the proposition by itself.

Use ordinary proof terms, scoped rule sets, automatic proof search and interactive holes. A hole reports the local context, target and unresolved constraints. A tactic receives the expected proposition and produces evidence for independent checking. A simplifier rule is not a new definitional equality. Search limits are measured in deterministic steps. Timeout, exhaustion and unknown never count as success. No proof from unchecked foreign behavior or unverified automation may enter the kernel.

## Cubical boundary

```text
let fun_ext : (∀ (x : a) -> f x = g x) -> f = g :=
  | p i x -> p x i

let fun_ext_inv : f = g -> ∀ (x : a) -> f x = g x :=
  | q x i -> q i x
```

The interval parameter i tracks a path. Endpoints must reduce to the stated boundary terms. A varying family uses `path {family} xs ys`. Applying a dependent function along a path yields a dependent path over its result family. Transport along `p : n = m` maps `array u8 n` into `array u8 m`. Reindexing and changing physical storage are distinct operations.

An equivalence has contractible fibers. Univalence says the canonical path-to-equivalence map is an equivalence. Its inverse `ua` turns a checked equivalence into a path. Transport along the path for Boolean negation takes true to false, with the corresponding computation witness. Equivalence does not grant an implicit cast between nominal types.

Higher inductive declarations admit points and paths. For a circle with `base` and `loop : base = base` an eliminator must supply a point image and a loop image with matching endpoints. Higher cells require all compatible faces. Ordinary point-pattern coverage alone is insufficient. A path used on linear resources additionally requires usage, region, destruction and effect preservation. Reject the operation when those obligations cannot be checked. See [checked resource transport](27-transport.md). See the [kernel profile](12-kernel.md).

[core.lyr](core.lyr) and [contracts.lyr](contracts.lyr) are Lyren specification fragments. The first indexes terms by result sort, defines forgetting and checking, and states a round-trip goal. The second models path usage, operation counts, ranges and bound changes. Neither is a trusted kernel or a completed proof of soundness.
