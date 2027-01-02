# Deterministic inference and exported overloads

[Contents](README.md) · [Cases](../tests/inference.jsonl)

Apply [elaboration](10-elaboration.md) and the [single lexical overload
set](04-typed-clauses.md). The checked subset in chapter 04 describes
implementation coverage. This chapter specifies separate compilation.

## Decision procedure

1. Resolve names and collect declared signatures for the binding group.
   Allocate scoped unknowns in syntax order. Propagate expected types and
   gather independent higher-rank demands over the whole clause before
   committing a monomorphic use. Check constructor telescopes left to
   right without reordering evaluation.
2. Solve rigid equalities by conversion, then scoped pattern equations
   with occurs and escape checks. Propagate level, usage, effect and
   region constraints. Suspended constraints record the unknowns they
   depend on. Wake only on a change. Order simultaneously ready items by
   declaration, source occurrence and rule ordinal. Fresh names carry no
   preference. Never use a timeout to reject a candidate.
3. Partition a lexical set only at its leftmost eligible input. Normalize
   transparent aliases. Typed binders and uniquely resolved constructors
   can identify a nominal owner. A guarded constructor constrains the
   domain through the constructor alone. Guards cannot establish coverage.
   Check [each resulting matrix](53-coverage.md#one-matrix-per-choice)
   independently for shadowed rows and unguarded coverage of every
   reachable constructor and payload.
4. Retain candidates consistent with known input heads. Unknown inputs
   block discrimination. An expected arrow can supply an input even
   before application. A bare result type cannot. An untyped numeral
   cannot split u8 from u64 by range. Report ambiguity even for 256.
   A prior explicit u8 choice followed by 256 is a range error.
   Independent shape constraints can rule out unit as in [defaults](07-defaults.md).
5. Commit only a unique justified selection. Resolve dictionaries in tier order.
   A blocked higher tier prevents fallback. Iterate when facts wake work.
   At quiescence generalize eligible parameters and representable
   constraints first. Default independent residual literals only if a
   concrete representation is required. Request the smallest unresolved discriminating domain
   or escaping binder at the boundary. Reject inconsistent constraints.
   Run proof search only for already determined goals. Recheck the final
   explicit term. An invalid proof cannot trigger a different choice.

A local name alone does not close a constraint before its uses.
[Chapter 54](54-refactoring.md#naming-a-calculation) specifies when
a local shares one representation, when to generalize and when
to default. A separately declared function still closes its own
scheme before any client can supply constraints.

## Inference across an application

[INF.APP cases](../tests/README.md#finding-work)

A [pipeline](02-language.md#checking-and-evaluation) has the same
discriminating input as its direct call. In `x |> pick flag`, the type
of either `flag` or `x` can settle the choice at the declared position,
even when both are local. Looking up a type neither evaluates nor moves
a value. Check the selected clause's inputs, effects and loans in the
[prescribed order](../tests/inference/pipelines/overloads.lyr), starting
with `x`. A failure there cannot reopen the choice.

An identical callback type in each clause can precede the distinguishing
input. In [INF.PIPE.115–117](../tests/inference/pipelines/overloads.lyr),
both clauses take a `u32 -> u32` callback. The second input chooses between
`bool` and `u32`. A callback of type `bool -> bool` then fails the ordinary
argument check in either clause. A logging callback also fails here, since
both clauses require a pure function.

In [INF.PIPE.118–121](../tests/inference/pipelines/overloads.lyr), the
input after a shared callback can distinguish `option` from `result`.
Choosing `option` still leaves its payload to check. An `option bool`
cannot satisfy the selected clause's `option u32` input. Stopping before
the distinguishing input leaves the choice ambiguous. When both clauses
take the same `option u32`, the next input can distinguish them.

A sum keeps the head of its declaration when applied to type arguments.
In [INF.PIPE.127–131](../tests/inference/pipelines/overloads.lyr),
`parcel u32` and `message u32` distinguish two clauses after a shared
callback. Two applications of `parcel` have the same head. Their type
arguments must agree to continue past this input, and a call still has
to match the full type of the selected clause.

For a known head, share the scoped unknowns of **one instantiation**
across the entire application, including earlier callbacks, later
arguments and the expected type. A curried prefix inside this application
is not a separate generalization boundary. Parentheses that merely group
the prefix have no effect.

```lyren
let env.core.(bool.(bool, true), num.(u8, u32))

let apply : (a -> b) -> a -> b :=
  | f x -> f x

let pick :=
  | (x : u8)  : bool -> true
  | (x : u32) : u32  -> x

let small   := apply pick (u8 7)

let wide    := (apply pick) (u32 7)

let delayed := apply (| n -> pick n) (u32 7)
```

Infer `bool`, `u32` and `u32` respectively. In the first call,
`pick` expects an input still unknown at the first argument. Suspend
selection. The second argument fixes `a` to `u8`. Check `pick` against
`u8 -> b`, select its first clause and solve `b` as `bool`. In the
third call the same constraint reaches the lambda parameter through
its expected domain. No callback annotation or explicit instantiation
is required.

When the callback candidates share an input prefix, use the
[distinguishing input](../tests/inference/application/later_inputs.lyr)
of the expected arrow. For example, if the callback type is
`u32 -> a -> b` and the candidates differ at the second input, the
argument that fixes `a` can settle the choice. The candidate must still
accept the common prefix. Neither `b` alone nor the range of a numeric
literal selects a candidate.

A [partially applied callback](../tests/inference/evidence/callbacks.lyr)
can also need a dictionary. If `choose : {d : choice t} -> t -> t -> t`,
then in `u8 2 |> apply (choose 7)` the callback takes a `u8`. This fixes
the type of `7` and the request for `choice u8`. In `2 |> apply (choose 7)`
neither numeral fixes the type. The available dictionaries cannot choose it.

1. Open the known telescope in order. Collect independently available
   equations even when an earlier argument is blocked. Substitute only
   checked arguments into dependent positions. Suspend a dependent
   constraint on its missing prerequisites. Resume to a fixed point,
   including through nested known applications. Preserve the
   [higher-rank restrictions](10-elaboration.md#higher-rank-parameters).
2. An expected result may determine a shared parameter through the
   **known** signature. For example, with `apply_same : (a -> a) -> a -> a`,
   a required `u32` fixes the callback input before inspecting any
   candidate. Never invert an unknown family or compare candidate
   outputs to obtain an input. Two blocked selections cannot justify
   each other by assuming a candidate.
3. Resolve executable selections before closing the binding. Generalize
   eligible parameters as usual. Do not export a suspended lexical
   overload choice or reopen a binding from later calls. A conflicting
   equation is an error even if dropping one fact would enable selection.
4. Recheck the explicit term in source evaluation order. Type information
   may travel backwards. Moves, loans, effects and branch-local evidence
   cannot. No extra application, allocation or runtime dispatch is implied.
   A preview must track the later argument as a dependency of the earlier
   selection. Invalidate that selection when its support disappears.

```lyren
let env.core.(bool.(bool), num.(u8, u32))

let ambiguous : bool := apply pick 7

let fixed   := apply pick (u8 7)

let pending := apply pick

let ready : u32 -> u32 := apply pick
```

Check these declarations independently. The first fails because `bool`
constrains only `b`. Show the unresolved input of `pick` and its two
possible domains. The second supplies just that input. The third lacks
an input even if a later caller supplies one. The fourth supplies it
through the expected arrow. An editor may offer either valid input
when both completions check, but must recheck each proposed repair
against the surrounding contract before presenting it as sufficient.

## Recovering omitted constructors

Use ordinary application and [scoped unknowns](10-elaboration.md#from-source-to-an-explicit-term)
for functions between universes. The following rule selects a canonical
elaboration within a restricted set of solutions. It adds no equation to
conversion and makes no claim that arbitrary functions are injective.

```lyren
let env.core.(
  bool.(bool),
  num.(u8),
  option.(option, some),
  universe.(type),
)

let probe : {f : type 0 -> type 0} -> f u8 -> f bool -> (f u8, f bool) :=
  | x y -> (x, y)

let inferred := probe (some (u8 7))

let written  := probe {f := option} (some (u8 7))

let fixed    := probe {f := (| _ -> option u8)} (some (u8 7))
```

Both `option` and the constant function send `u8` to `option u8`.
The remaining parameter distinguishes them. The first two bindings
accept `option bool` next. The third accepts `option u8` next.
The same rule recovers `result bool` from `result bool u8`.
No standard library name has special priority.

1. Honor written arguments. First propagate independent constraints
   across the [whole application](#inference-across-an-application),
   including expected types, conversion and scoped higher-order pattern
   solutions. A solved function checks by ordinary application. Keep
   each instantiation separate. Never overwrite an independent solution.
2. For a residual equation `?F a1 ... ak ≡ C p1 ... pm` with k positive,
   expose the checked application structure on the right by ordinary
   transparent reduction. Either orientation is valid. Require a known
   rigid data constructor at the type level, with visible type identity
   and a checked telescope. Never unfold a nominal representation.
   A stuck computation or unknown head supplies no proposal.
3. When m is at least k, propose the prefix `C p1 ... p(m-k)` for
   `?F` and equate each remaining argument with its corresponding
   `ai`. Work on elaborated arguments with binder modes preserved.
   Check the prefix against the required kind and check the suffix in
   order, substituting earlier arguments into dependent domains.
   Require occurs, scope, universe, usage and region checks. For example,
   `?F ?A ≡ option (option bool)` exposes `option` and `option bool`.
   Do not flatten the argument or permute indices.
4. Collect proposals without committing speculative substitutions.
   All demands for one unknown must agree by checked conversion and
   all suffix equations must hold. Wake blocked constraints when their
   dependencies change. Reject conflicting heads or arguments in either
   order. If no solution is available at the binding boundary, request
   the missing constructor locally. Do not invent a constant function,
   search for a wrapper, invert a family or use dictionary availability,
   proof search, layout or optimization cost to resolve the choice.
   The existing distinct-variable pattern rule remains available.
5. Insert the recovered arguments and independently recheck the explicit
   term. Compare inferred and written applications modulo conversion and
   binder renaming. Preserve constructor origin, retained arguments,
   evidence, effects and usage. An expanded type query shows the chosen
   substitution. Specialization and erasure consume that same checked
   term. Inference introduces no runtime search, dispatch or allocation
   and grants no extra permission to erase a value.

[Recovery cases](../tests/inference/constructors/recovery.lyr) compare
partial applications at a second input type. [Constraint cases](../tests/inference/constructors/constraints.lyr)
cover rejection, explicit repairs, reversed demands and fresh calls.
The syntax runner cannot establish inferred types or Core equivalence.

## Recovering natural indices

An omitted natural argument must be determined by the checked application.
Recover a witness for the original equations and justify its uniqueness.
A satisfying assignment alone cannot choose a dimension. This applies to
any eligible natural parameter, including erased parameters. No array,
matrix, SIMD or library name receives special treatment.

```lyren
let env.core.(array.(array), num.(nat, u8))

let shape := {n @ 0 : nat} -> array u8 (2 * n) -> array u8 n

let target :=
  | (reshape : shape) (xs : array u8 12) -> reshape xs
```

The application supplies `n := 6`. Its result is `array u8 6`. With input
length `2 * k + 2` the witness is `k + 1` for every natural k. The call
performs no search, division or length test at runtime.

### Closed indices

An index may be known when the program is built, as 4, `size` or
`2 * size + 1`. The name of a declared constant of an integer type stands
there for its exact value, and the operators compute with naturals, so
nothing wraps at the width of a constant. Indices of equal value make one
type. `comptime` in an index changes nothing. An index below zero has no
value. An [independently evaluated integer](52-comptime.md#indices-and-proofs)
can supply a numeral here. See [the cases](../tests/types/indices/closed.lyr).

Discharge `y ≤ x` for [each natural difference](15-numeric.md#natural-subtraction)
before cancellation or normalization. A later addition cannot repair a
negative intermediate. For open indices use the checked equation
`d + y = x` only where the order has been established. A runtime check
cannot solve an erased constraint.

### Constraint collection

1. Start with independently known signatures and checked structural
   equations from the [whole application](#inference-across-an-application).
   Substitute written arguments first. Collect all demands on each fresh
   unknown, including from later arguments and an independent result
   expectation. Never use arithmetic to rank overloads, choose a dictionary
   or change a checked generic body at a caller.
2. Separate omitted indices from rigid parameters and stable
   [runtime snapshots](10-elaboration.md#runtime-indices). Use only
   checked facts in scope at the solution site. Do not execute a read,
   identify two reads or generalize a branch assumption. An inconsistent
   local context cannot supply a dimension by vacuous uniqueness.
3. Normalize exact natural constants, successor, addition and products
   with a known nonnegative integer coefficient. Keep variables in binder
   order and combine coefficients with unbounded precision. Revisit
   blocked equations after substitution. For example, `n * m = 12`
   becomes linear when a later input establishes `m = 3`. Do not treat
   machine arithmetic, saturating subtraction, rounding or a user
   overload as natural arithmetic by spelling.
4. Solve connected linear constraints together over nonnegative integers.
   For each admitted rigid environment require existence of a solution
   and agreement of any two solutions on every index being filled.
   Check both properties against all original constraints. A supported
   subsystem may determine a candidate if every remaining equation is
   then independently discharged. Do not divide by a possibly zero
   coefficient or turn rational solutions into natural witnesses.

For `n + m = 0`, both values are zero. For `n + m = 16`, request just
one dimension. Adding `2 * n + m = 21` gives `n = 5` and `m = 11` in
either input order. Replacing 2 by 3 gives no integral solution.

### Certified inverses

Beyond linear arithmetic, admit only inverse rules in the defining
profile. A rule identifies the resolved operation, its domain and fixed
arguments, a terminating recovery procedure and checked evidence for
the forward equation and uniqueness on that domain. A negative answer
requires a checked exclusion. A partial rule may decline to decide.
Validate dependencies independently of the rule under consideration.
Pin the rule set with the producer. An import cannot extend it.

The initial nonlinear rule handles a natural square, including two
occurrences of the same unknown in multiplication. For a closed target
L compute an exact integer root r with `r*r <= L < (r+1)*(r+1)`.
Equality supplies the witness. Strict inequality on the left excludes
every natural root by strict monotonicity. Zero is admissible.
For a symbolic target convertible to the square of a known natural,
use that term and square injectivity. Do not factor an unconstrained
product of two different unknowns, guess the inverse of an opaque
function or try arbitrary user lemmas. A disagreement between verified
rules is a checking failure. Rule order cannot select program meaning.

### Evidence and execution

Use a fixed, versioned decision procedure for this inference fragment,
separate from optional lemma search. [Tono](13-solver.md) may produce
certificates. The elaborator reconstructs a scoped, total natural term
and independently checks the evidence. Preserve explicit witnesses.
Prefer a normalized affine expression when available, otherwise require
a reproducible witness in the supported pure index language. Check all
solutions for scope, relevance and dependency cycles before insertion.
An interrupted decision is incomplete. Never fall back to a guess.

Recheck the explicit application. When conversion does not suffice,
reconstruct the exact natural equality and congruence for the affected
family. Insert explicit Core transport only with a checked
[identity of runtime representation](27-transport.md#admissible-execution).
This rule neither reflects paths into conversion nor authorizes a cast
between nominal types. If the transport changes executable behavior,
require an explicit operation. Keep the same obligations for handwritten
and inferred arguments. Erasure cannot remove a required length, live
loan, drop or effect. A retained argument must be available as a constant
or an existing runtime value. Require explicit computation for additional
runtime arithmetic. Check storage bounds separately.

Distinguish checked impossibility, proven ambiguity and a blocked
unsupported equation. Request the smallest missing argument for the
latter two at the boundary. A runtime guard may check an operation on
already determined types. It cannot fill an unknown shape. Expose the
witness and its dependencies in expanded previews. Reuse the checked
term for specialization. Eliminating a bounds check or changing a
layout still requires its own evidence.

See [INF.INDEX](../tests/README.md#finding-work) and the existing
[opaque family control](../tests/inference/application/constraints.lyr)
INF.APP.014. These cases specify the full language.

## Producer-owned public inference

For each package instance and supported configuration, the defining
package elaborates its exports once per semantic input revision. Public
bindings may omit annotations under the ordinary inference rules.
Importers see the resulting checked type scheme, including its effect
row, quantified tails, implicit obligations and usage constraints.
Preserve polymorphism. Two clients may instantiate the same scheme
differently without changing it.

Record the producer's edition, inference and [search profile](12-kernel.md#search-profile-1),
enabled theories and rule versions, ordered scoped lemma dependencies,
logical charging rules and effective budgets including overrides.
Use the defining package's settings for its bodies even in a source
build inside a larger workspace. Pin those inputs with the checked
interface. A re-export preserves the original binding and contract.
A wrapper with a new body is checked in its own package.

For example, suppose a producer exports a read with the inferred type

```lyren
let env.core.(
  array.(array),
  effect.(fail),
  failure.(bounds),
  mem.(ref),
  num.(u8, u32),
)

let read : ref (array u8 4) -> u32 -> u8 / fail bounds
```

A consumer calling it at index 2 may prove the check redundant during
specialization. Preserve the imported row in type checking, hover,
overload selection and compatibility checks. Remove only the redundant
guard in that specialization. Index 4 still takes the declared failure
path of the already elaborated body. Inlining cannot retroactively reject
the client. An explicit bound required by a generic interface is a
different case. The caller supplies or searches for that evidence under
its own profile at the application site.

### Publication and reuse

1. Resolve proof obligations and [checked operations](30-execution.md#operation-preconditions)
   under the pinned inputs. A logical search limit can leave a guarded
   operation with an inferred failure. An unhandled effect in a closed
   pure row or a missing mandatory proof blocks publication.
2. Publish the checked scheme, profile references and required evidence
   atomically. Recheck evidence independently of discovery budgets.
   Reject invalid evidence. If a rebuild needs an unavailable profile,
   report the unsupported input. Never silently use the importer's
   defaults. An interrupted build cannot publish a partial replacement.
3. Follow [query identity](34-artifacts.md#query-identity). A change in
   producer inputs requires reevaluating affected queries. Propagate
   changes through the observations consumers actually read. Distinguish
   provenance of a rebuild from the observable public type. A new proof
   with an unchanged opaque interface need not invalidate type-only clients.
4. A new release may infer a different scheme. Apply the [compatibility
   gate](44-packages.md#preservation-obligations) before classifying the
   release. A producer can explicitly retain an older effect allowance
   while checking a purer implementation against it. Never silently
   replace a new inferred row with an earlier release's row.

## Interface and editing

Publish the owner identity, split position, complete candidate domains,
binder modes, dependent results, effects, usage, visibility and stable
target identity. Reject a public set with a private discriminating head.
A projection retains one complete set. Re-exporting it twice preserves
identity. Distinct same-name imports require explicit local names.
Never combine sets across modules. A dependency can add a candidate
only in its own declaration. Recheck consumers that observed the set,
including lookups where a candidate was absent. A changed selection of
a previously accepted client is a compatibility break.

An incomplete edit returns the current constraints, missing arguments
and surviving candidates from the same snapshot. A hole cannot establish
disjointness, force defaulting or enter an interface. Compare incremental
and clean terms modulo renaming of bound variables, including selected
evidence and all retained implicit arguments. Fully resolved calls must
agree across check, hover, direct execution and specialization.
