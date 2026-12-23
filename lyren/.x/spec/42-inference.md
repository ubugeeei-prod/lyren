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

```lr
ref (array u8 4) -> u32 -> u8 / fail bounds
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
