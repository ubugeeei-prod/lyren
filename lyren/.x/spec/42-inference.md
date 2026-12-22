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
   Check each resulting group's pattern matrix independently, including
   unguarded coverage of every reachable constructor and payload.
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
