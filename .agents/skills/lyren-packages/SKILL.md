---
name: lyren-packages
description: Use for Lyren workspace configurations, package resolution, module visibility, catalogs, provider bindings, lockfiles, distribution or build cache invalidation.
---

# Trace configuration, resolution and reuse

Start at the repository root. Follow [project instructions](../../../AGENTS.md).

Identify whether the task targets the [current driver](../../../lyren/build/),
[local lock](../../../lyren/build/packages.md) or full [package contract](../../../lyren/.x/spec/44-packages.md).
Check the actual reader and supported typed-root cases before using
proposed build-library examples. Keep the bootstrap package in the
module dialect that the evaluator supports.

1. Trace one request through the root .config.lyr, member, target,
   plan, interface filter, build key and output. Keep host and target
   separate. Use `./x check --explain` for workspace task dependencies.
   Inspect the booted driver's help and the owning test before changing CLI forms.
2. For names test same module, child, sibling, package root and external
   consumer. Check [binding visibility](../../../lyren/.x/spec/18-interfaces.md)
   and the [workspace fixtures](../../../tests/compiler/visibility/link/).
   Keep module file and child directory names aligned. No special mod.lyr.
   A name that a file passes on keeps its identity and never reaches further
   than its own scope.
3. For resolution compare a fresh solve, frozen lock, missing input and
   failed update. Preserve the last complete state. Test disabled providers,
   target-specific edges, private origins and supply through an alias.
   Never probe a public source for a private miss. Catalog fields use symbol
   identity. Local lock checksums cannot authenticate a publisher.
4. For reuse run cold, warm, one leaf change, a shared input change and a
   failed rebuild. Compare with clean output. Check invalidation, leases,
   pinned objects and publication using the [artifact rules](../../../lyren/.x/spec/34-artifacts.md).
   Distinguish logical source reuse from reuse of a typed instance.
5. Run the affected [driver tests](../../../lyren/build/tests/) through the
   bootstrap job. For external origins use synthetic data in an isolated
   fixture. Follow [provider policy](../../../lyren/.x/spec/32-toolchain.md#cryptographic-providers)
   and keep all real credentials away from builds and logs.
