# Pure guards

[05 · Clause boundaries and bitwise OR](05-bars.md) · [Contents](README.md) · [07 · Construction and derived defaults](07-defaults.md)

This is the next-dialect contract for every clause with `when`, including
ordinary functions and match arms. See [decisions and evidence](10-elaboration.md#decidable-guards-and-relation-laws).

```lyren
let take_if_ready :=
  | some x when ready x -> some x
  | _                   -> none
```

Here ready inspects the payload through a shared loan. The first body
receives ownership only after the test succeeds.

## Check

Check every guard, even if this particular subject cannot match. Require
a pure Boolean or the total pure decision of a proposition. Resolve all
latent effects of the actual call, including those of dictionaries,
defaults, closure invocation and cleanup. No unresolved effect may be
assumed empty. A polymorphic predicate can be instantiated at a pure
signature. Apply ordinary termination and purity rules. Reject potential
divergence, failure, suspension and observable effects. Conditional
execution alone cannot hide an effect.

External places, including captures and the candidate payload, are
available for shared inspection only. Copying a copyable value is fine.
Reject taking ownership, exclusive borrowing, escaping loans or consuming
a linear capture. Shared access does not authorize interior mutation,
volatile loads or synchronization. Pure local temporaries may be consumed
normally. Hidden local state must satisfy the language's existing
[isolation rules](21-resources.md). No guard-specific effect
mask exists.

## Execute

1. Evaluate the subject once. On mismatch skip the guard.
2. On a match expose provisional bindings. Evaluate the guard once in
   source order. Release guard-only loans on either outcome.
3. On false discard provisional bindings and try the next pattern with
   the original owner intact. Never destroy a provisional payload.
4. On true commit the pattern moves and enter the body. Keep normal
   ownership and drop obligations. The body may have effects.

A positive decision carries checked evidence for that exact proposition.
A Boolean alone does not. Evidence cannot outlive the branch or justify a
later read after mutation. Do not infer a negative fact at a join that
also admits pattern mismatch. Guards do not establish exhaustiveness by
themselves. Optimizations must preserve observable behavior and proof
validity. Reference evaluation counts need not survive optimization.

## Tests

[R146](../tests/evaluation/terms/clauses.lyr#L25) keeps its empty trace. The evaluator
observes guard entries from outside the program. The old book's probe
description is superseded. The probe itself is pure. R147 still tests an
effectful expression outside a guard.

[Cases](../tests/guards.jsonl) are independent next-dialect scenarios.
Use an option of a noncopyable handle unless stated otherwise. Bind
the indicated predicate in the following template. The miss predicate
returns false, the hit predicate true. Both inspect by shared loan.

```lyren
match subject with
  | some x when probe x -> use x
  | some x              -> recover x
  | none                -> empty
```

Both payload bodies consume once. For accepted rows check evaluator
entries and the selected body. For rejection check the violated rule
without matching diagnostic text. The
[guard suite](../../../tests/compiler/guards/README.md) replays them. Two rows
still [wait for the checker](../tests/guards/README.md).
