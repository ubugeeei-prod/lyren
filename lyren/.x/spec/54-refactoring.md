# Refactoring without losing evidence

[Contents](README.md) · [Guards](06-guards.md) · [Inference](42-inference.md) ·
[Effects](28-computation.md#effects)

Giving a calculation a name, extracting a test and naming a row are
ordinary edits. A programmer should be able to predict which fact, type
and effect each edit preserves. This chapter defines those guarantees
and their boundaries. The [language review](https://gist.github.com/mizchi/f1089293fbd5214f082986dd8b902556)
supplies the motivating examples.

## What stays the same

Compare programs in the same edition, configuration and checking
profile. Preserve resolved names, the point of evaluation, the inputs
and their order, strictness, the lifetime of each loan, cleanup and all
observable uses of a place. Apply each law below at that point.

| Edit | Required invariant | A different edit |
| --- | --- | --- |
| Name a strict subexpression with a fresh immutable local used once | Same contextual type, selected operations, evidence and effects | Hoist an access out of a guard |
| Pass a test to a named pure predicate as below | Same facts on the corresponding edges for the same actual values | Pass only a callback of unknown behavior |
| Expand or abbreviate a row with an accessible transparent name | Same permitted operations, payloads, regions and open parameters | Add a failure to a shared alias |

Preserve acceptance and the observable result, including rejection for
a missing obligation. Source spans may change. Do not introduce a
dynamic check, a second evaluation or an allocation to recover a lost
fact. A function call still obeys the usual calling convention. The
guarantee applies before optimization, including in a debug build.
It does not require deciding the equivalence of arbitrary programs.

For a [law](55-laws-and-goals.md#what-proves-a-law), preserve the resolved
claim through import aliases, transparent forwarding definitions and
extraction of a helper. Writing the formula anew can preserve its meaning
while dropping the explicit link to the declaration.

## A condition across a call

```lyren
let env.core.(
  array.(slice),
  bool.(bool),
  mem.(ref),
  num.(u8, u16),
  option.(none, option, some),
)

let length : ref (slice u8) -> option u16 :=
  | xs when has_header xs -> some ((u16 xs[0] << 8) | u16 xs[1])
  | _                     -> none

let has_header : ref (slice u8) -> bool :=
  | packet -> 2 ≤ slice.len packet
```

Require the same two bounds as for `when 2 ≤ slice.len xs`. The call
produces one ordinary Boolean. The checker also establishes two
implications about that result, with the **formal** input `packet`.

| Result | Fact available on this edge |
| --- | --- |
| `true` | `2 ≤ slice.len packet` |
| `false` | `slice.len packet < 2` |

At the call substitute the identity of the **evaluated argument** `xs`.
The first implication entails both `0 < slice.len xs` and
`1 < slice.len xs`. Neither the bare return type nor a second evaluation
of the predicate would justify this step.

### Deriving and using the implications

1. Resolve the function and its ordinary input and result types. Check
   its definition once under the [guard rules](06-guards.md#check).
   For a total, pure Boolean definition with one unconditional clause,
   irrefutable inputs and a condition in the fragment below, infer the
   implications. They are checked [reflection evidence](09-types.md#propositions-and-equality)
   indexed by the definition and its instantiation. An earlier use may
   wait for this check. Declaration order cannot change its outcome.
2. Include stable formal values, integer literals, primitive lengths,
   comparisons, checked decisions, pure arithmetic already admitted in
   a direct condition, Boolean connectives, immutable names for these
   expressions and calls with checked implications. Resolve every
   operation by identity. Preserve representability, signedness and
   [machine arithmetic](15-numeric.md). A wrapping `i + 1` cannot be
   replaced by its mathematical successor without a no-wrap proof.
3. For a primitive test use the same rule as the direct guard.
   Negation swaps the edges. A true conjunction gives both true facts.
   A false conjunction gives the alternatives that the left side failed,
   or that it succeeded and the right failed. Dualize for disjunction.
   Keep short-circuit order. A one-way guarantee supplies nothing on
   the other edge. In particular, never give both disjuncts on success.
4. Bind each actual to its own value and applicable place version.
   Apply evidence only after the corresponding result is known, including
   through an immutable alias of the result. Merely calling the function
   establishes neither outcome. Do not transfer a length to another view
   of the same backing store. Rebinding a name cannot retarget a fact.
5. Carry only facts valid on every incoming path at a join. Invalidate
   facts about a place on any operation that may change what they
   observe, including an intervening exclusive loan. A fact about a
   retained value can survive a write to the original place. It cannot
   justify a fresh read of that place. Pattern mismatch can bypass the
   test entirely. A guarded arm still contributes no definite
   [coverage](53-coverage.md#two-questions-about-each-arm).

A helper that checks only `1 ≤ slice.len xs` permits `xs[0]`. It leaves
`xs[1]` subject to the ordinary [bounds rule](30-execution.md#operation-preconditions).
A predicate that always returns `true` proves no lower bound. Taking
`(ref (slice u8) -> bool)` as a parameter promises no relationship
between the input and the answer. Expressions involving mutable state,
a hidden operation or a body whose termination is unknown cannot acquire
a guarantee by extraction.

### Checking boundaries

Construct the implications from an independently checked body or a
checked contract. A recursive group cannot assume the very consequence
under construction. Within the fragment, share the checked derivation
across callers, including forwarding helpers. Use a graph of premises
and substitutions. Do not duplicate the body down every call path.
Normalize aliases and substitutions before charging logical search
for the caller's original goal. Extracting a comparison must not use
up a heuristic inlining or search allowance. Resource exhaustion is
never evidence. [Solver limits](13-solver.md#reproducibility) still
apply to the original goal.

Keep the proof dependency separate from ordinary value dependencies.
For a transparent definition accessible to the caller, the producer
supplies its checked implications over the visible inputs and result.
Record the evidence, operation identities and dependencies in its
[checked interface](42-inference.md#publication-and-reuse). An opaque
boundary exposes only checked public guarantees. A caller cannot
inspect private code, gain a new implicit assumption from linking or
use a concrete specialization to strengthen an abstract callback.

A producer can instead export a [decision](10-elaboration.md#decidable-guards-and-relation-laws)
with a witness, or pass [a view of length two](../../../tests/stdlib/slices/header.lyr)
to the reader. Both make the requirement explicit. A change from two
bytes to one invalidates dependent callers even if `bool` and the ABI
are unchanged. Weakening an exported guarantee must pass the
[compatibility check](44-packages.md#preservation-obligations).
A rename of a formal alone preserves the guarantee.

## Naming a calculation

At a local `let` collect constraints from its initializer and uses in
the same inference region before choosing a representation. A use
transmits its expected type back through a fresh single-use binding
just as it would to the original expression. Follow binding identities
through grouping and aliases. Preserve the [application constraints](42-inference.md#inference-across-an-application)
of a known head. Do not make a source position, the last expression of
a block, the first use visited or the order of an editor query a tie
breaker.

| Context | Result |
| --- | --- |
| `1 - 2` or `let n := 1 - 2; n` with no other constraint | `int`, value `-1` |
| `let x := 1; let y := 2; x - y` | `int`, value `-1` |
| `let n := 4294967295 + 1; (n * 2, n < 2)` | `(8589934592, false)` |
| `let n := 255 + 1; let byte : u8 := n; n` | `u8`, value `0` |
| `let n := 256 + 1; let byte : u8 := n; byte` | Range error at `256` |

The last two rows distinguish wrapping an operation from truncating
a literal. In the fourth row, moving a comparison of `n` before the
annotation still compares the same octet. The annotation determines
the width of the addition itself.

1. Solve all independent equations first. For a shared computed value
   require one representation. Reject conflicting rigid requirements
   with the binding and both demands. A second use cannot change an
   earlier committed interface or re-execute an initializer.
2. Apply [ordinary generalization](10-elaboration.md#from-source-to-an-explicit-term)
   to eligible bindings. An unspecialized numeral or a generalized
   numeric operation may have independent instances. Check the digits
   at each demanded type. A fixed value, a mutable place, a loan or
   an effectful computation cannot regain a choice of representation.
3. At a required concrete boundary default an independent, unconstrained
   whole calculation to `int` and fractional syntax to `rational` under
   [literal elaboration](14-data.md#literal-elaboration). Never guess
   a machine width from magnitude, the host or a convenient overload.
   A fixed-width-only operation needs a justified width. If selection
   remains ambiguous, name the unresolved input and show where to give
   it a type. Proof search cannot choose an overload.
4. A separately declared function closes its scheme before clients use
   it. An extracted overloaded value that needs a discriminating input
   at that boundary must carry the input type. Do not infer it by
   searching callers. A tool extracting such a function should preserve
   the checked type explicitly or decline that edit.

For example, extracting a closed difference into `let delta := | () -> 1 - 2`
preserves the result −1. At a concrete interface the result has type
`int`. A caller that expects an octet cannot turn that result into 255.
To request octet subtraction at the definition, write
`let delta : () -> u8 := | () -> 1 - 2`. The input of
`let adjust := | x -> x + 1` participates in the addition. The two calls
`adjust (u8 255)` and `adjust (u32 255)` can choose different widths.

## Reading large effect rows

Use [ordinary named rows](28-computation.md#rows). The review boundary
is the expanded set of operations on each arrow. Keep the written
abstraction visible alongside it.

```lyren
let note_store : effect := (state, alloc, fail oom)

let routed :
  ref (cell log_book) -> message.method -> route -> str ->
    reply / note_store, fail refusal, diverge :=
  | book message.get shelf _     -> (
    let all := notes.read book listed;
    shown 200 (json.items all)
  )
  | book message.post shelf text -> added book text
// Remaining routes omitted.
```

This excerpt shows two clauses of the
[HTTP implementation](../../compiler/examples/http/app.lyr). Group
operations that change together. Keep
endpoint-specific failures and divergence visible at the call boundary.
A narrower helper should not acquire `diverge` for visual uniformity.

An internal clause can state its input and result and infer its effects.
A separate function signature with no row promises purity. For a public
budget that must resist accidental growth use a written allowance with
the intended audience. A shared private row may change without silently
widening that budget. Public inference remains
[producer-owned](42-inference.md#producer-owned-public-inference).

| Step | Propagated effects |
| --- | --- |
| Expand the example | `state, alloc, fail oom, fail refusal, diverge` |
| Handle only `fail refusal` with a pure handler | `state, alloc, fail oom, diverge` |
| Check against `state, alloc, diverge` | Report the missing `fail oom` |

Grouping has no runtime representation. Keep polymorphic tails and
distinct failure payloads separate. Adding an effect to a named row
rechecks every dependent inclusion, handler and published contract.
Changing only the alias spelling or order cannot change a caller's
effective row. See [the guide](../../compiler/examples/http/README.md#read-the-effects-of-a-route).

## What an editor must explain

Use one [checked snapshot](32-toolchain.md#editing-and-conformance).
The same evidence drives a diagnostic, hover, `^?` and a refactoring
preview. None of these queries may run the program.

- **Predicate.** Show which actual value the selected result constrains,
  its supporting test and the exact remaining obligation. For a weaker
  helper, show the known lower bound and the index that needs more.
  Preserve the original predicate when adding a necessary check.
- **Type.** Distinguish an annotation, a constraint from another use,
  a generalized parameter, a default and an unsolved goal. Link a
  nonlocal constraint back to its source. For a named expression that
  needs a width, suggest a checked annotation in the same dialect.
- **Effects.** Show the written row or mark an inferred row. On demand
  expand it in stable semantic order and separate the permitted row
  from the effects required by the body. A collapsed display must show
  that entries remain. Report the difference at a failing boundary.
  For each effect retain the call, callback substitution, primitive,
  implicit cleanup or handler that carries it. Show a path to a known
  source, with other contributing sites available on demand. Stop at an
  opaque signature. Multiple possible origins cannot justify naming one
  callback as the unique cause. A handled effect ends at its handler.
  Do not replace a named allowance with the body's flattened row.

Compare edits by resolved identity, normalized types, effects, proof
obligations and evaluation traces. Recheck the changed snapshot before
offering an automatic fix. A stale or incomplete result cannot certify
a safe refactoring.

## Stage and observations

The current checker recognizes a single pure clause with stable inputs,
a supported test or a chain of direct forwarding calls in the same
checking unit. It can also follow a local name for the result.
The [slice tests](../tests/types/slice/lengths.lyr)
and [packet](../../../tests/stdlib/slices/extracted.lyr) compare direct
and extracted tests. The [negative control](../../../tests/elaboration/refusals/guard_predicate.lyr)
passes a predicate whose type promises only a Boolean. The
[numeric cases](../tests/inference/numerals/locals.lyr) exercise concrete
computations in helpers, constants and `main`. The [effect cases](../tests/effects/rows/named.lyr)
compare aliases, handlers and an inferred clause. The
[call diagnostics](../../../tests/elaboration/refusals/callback/transcript.txt)
exercise individual missing effects. General exported implications,
full contextual inference and the complete editor explanations above
remain implementation work.
