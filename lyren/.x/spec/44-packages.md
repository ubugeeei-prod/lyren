# Resolution and distribution

[Contents](README.md) · [Cases](../tests/packages.jsonl)

## Resolution inputs

Use the [build graph](33-build.md) to collect explicit workspace members,
roots, overrides, host tools, target sets, enabled features and source
authorities. No ambient registry, parent search or network during ordinary
builds. Each registry is an explicitly named logical origin with a pinned
immutable index snapshot. Mirrors provide identical bytes without changing
identity. A path dependency uses a declared logical root. A repository
dependency requires an immutable revision and content identity. Reject
path escapes, duplicate normalized names and a changed digest for the same
published origin, name and version.

For profile 1 a release version is a triple of nonnegative decimal integers,
no leading zeros except zero. Order numerically by major, minor, patch.
Use exact versions or half-open ranges with explicit endpoints. Admit
preview releases only by exact version, with an ASCII alphanumeric or
hyphen suffix after a separating hyphen. Compare suffixes by byte order
below the corresponding release. No implicit compatibility expansion.
Select only declared target-compatible candidates. Exclude withdrawn
versions on fresh resolution. Preserve already locked entries unless
explicitly revoked by trust policy, in which case stop with no update.

## Choice rule

A solution is the reachable closure from the requested roots. For each
active edge choose one matching release. Unify requested additive features
per (origin, name, version, role, target) to a least fixed point. Features
only enable edges or features. Check mutually exclusive requirements after
closure. No splitting the same instance to escape a conflict. Build tools
and target libraries have separate feature sets. Require matching public
interface identities wherever values cross configurations. Reject cycles
in the final package graph and incompatible requirements. Omit unreachable
candidates. Explicit overrides constrain candidates before scoring.

A root key consists of its logical origin, declared member label, role
and target. Order these fields lexicographically by unsigned UTF-8 bytes.
Use occurrence labels local to each parent. Resolve a shared instance
once, recording every incoming edge. Visit roots in root key order.
Compare complete feasible graphs in this order.

1. Minimize the sum over (origin, name) of distinct selected versions
   minus one per present package. Count a shared version once across
   targets and build roles. Different origins never unify.
2. Maximize the direct version vector in canonical root and dependency
   label order. Then maximize the remaining edge versions in canonical
   breadth-first order, visiting each instance once. Sort sibling edges
   by unsigned UTF-8 bytes of their normalized labels, role and target.
   Compare vectors lexicographically with a proper prefix ordered first.
3. Minimize the canonical byte sequence of the complete graph on ties.
   Encode sorted records with length-prefixed UTF-8 fields and unsigned
   little-endian 64-bit counts and lengths. Sort instances by origin,
   name, numeric version, role and target. Include active edges by label,
   resolved instance index, sorted features, content identity and edition.
   Include the ordered root list. No timestamps or host paths.

For example, a direct dependency permits 1 or 2 while a required tool
uses 1 only. Choose 1 for both. If both permit 2, choose 2. If one
requires 2 and the other 1, retain both identities and reject implicit
type exchange. A single forced root requiring an extra unrelated package
does not count as version duplication.

Use propagation, memoized conflicts and branch bounds. Never publish the
first feasible result without establishing optimality. Parallelism and
cache warmth cannot decide ties. On exhaustion report inconclusive and
preserve the old lock. On inconsistency provide a deterministic irreducible
conflict by attempting constraint deletions in canonical order and keeping
a deletion only if inconsistency is established. A budget-limited report
must not claim irreducibility.

## Lock and store

Only explicit initial resolution or update can change the lock. A targeted
update freezes unselected edges outside the updated dependency closure.
If satisfying the update needs wider changes, report the blocked edges.
A dependency-free standalone package has a unique empty external closure
and needs no registry snapshot. Record roots, manifest identities, index
snapshots, overrides, selected
graph, feature sets, tools, targets, editions and resolver revision.
Validate the locked closure before building. Never silently re-resolve.
An offline miss lists missing content identities in sorted order.

Separate acquisition from compilation. Verify the index against configured
trust roots and packages against locked identities. Reject ambiguous file
trees and undeclared build inputs. Publish complete validated trees and
locks atomically. A failed fetch cannot destroy a previous usable snapshot.
Share immutable content across projects, keeping semantic identities and
build keys separate. Lease live inputs and pin explicitly retained offline
closures. Apply [artifact eviction](34-artifacts.md) only to unpinned
reconstructible data. Never delete a source checkout, user output or lock.
