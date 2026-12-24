# Recursive groups and productivity

[07 · Construction and derived defaults](07-defaults.md) · [Contents](README.md) · [09 · Elaboration, computation and proof](09-types.md)

Check recursive dependencies as strongly connected components after name
resolution. Record dependencies through transparent aliases and elaborated
implicit arguments. A storage indirection guarantees neither positivity
nor termination. No runtime effect handler may turn divergent code into
kernel computation.

## Inductive declarations

For each constructor, strip its outer telescope and check each field type
for strict positivity in the entire group. Require the result to be the
declared family with its parameters preserved. Indices may refine the
result but must not hide another occurrence of the recursive family.
A direct recursive field or a product of positive fields is admissible.
Under a function type require the domain free of the group and recursively
check the codomain. Double negation does not repair a negative occurrence.
Reject recursive occurrences in opaque or unknown type constructors unless
the parameter has a checked strict-positivity summary. Ordinary covariance
does not establish that summary. Verify summaries at the defining origin.
The prelude gives one to the parameter of `option`, `box` and `vector`, to both
parameters of `result` and to the element type of `array`, whose values own
what they hold of it, and to that of `future` and `lazy`, whose values
compute it. `ref`, `mut`, `cell` and the pointer types have none.

## Inductive computation

Track strict subterms introduced by positive constructor decomposition.
Aliases preserve that relation. Rebuilding a same-sized value, following
an arbitrary pointer or applying an unproved view does not establish it.
Compose argument relations across mutual calls. For the structural
fragment use size-change termination. Every idempotent self-call relation
in the finite composition closure must have a strictly descending diagonal
on a well-founded argument. Include every possible callee. An unknown
higher-order recursive escape needs a separate checked termination
argument. A checked well-founded proof may justify other total recursion.

If certification fails, a runtime definition may carry diverge where
allowed. It cannot reduce during conversion or discharge a proof goal.
Reject a requested total signature that cannot be justified. A tail call
and a finite stack estimate are independent of termination.

## Productive observations

For coinductive streams, allow recursive calls only under a delayed
recursive field of a checked coinductive constructor. Count only a delay
that survives until the next external observation. An immediately forced
thunk contributes no guard. A strict constructor or an ordinary lazy
parameter alone is insufficient. Admit mutual groups only when deleting
the certified guarded edges leaves no cycle. Each next observation must
perform terminating work before yielding the constructor. Inspect helper
bodies or require checked productivity summaries. Reject unknown guards.

Unfold a productive definition only for a demanded observation. Never
normalize an entire infinite stream or assume equality of streams from
a finite prefix. Runtime streams with effects keep those effects and
cleanup duties. This rule grants no general corecursive reduction under
paths or arbitrary higher constructors.

[Cases](../tests/types/recursion/) are independent judgments. Arrows in field
examples denote function types inside a field. Check the complete group,
not a single favored definition. [Suite 43](../../../tests/compiler/recursion/)
checks them with the group filter and records each one that is unsupported.
