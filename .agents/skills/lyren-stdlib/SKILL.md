---
name: lyren-stdlib
description: Use to add or change Lyren standard library operations, numeric semantics, UTF-8, iterators, service providers or freestanding profiles.
---

# Implement a standard library operation

Start at the repository root. Follow [project instructions](../../../AGENTS.md).

Look up the [inventory](../../../lyren/.x/spec/20-std-crosswalk.md),
[service profile](../../../lyren/.x/spec/19-services.md) and
[operation signatures](../../../lyren/.x/spec/43-operations.md). Confirm which
subset [actually ships](../../../lyren/std/). An inventory entry can be a plan.

1. Record the discoverable path, minimal inputs, ownership, effects,
   allocation policy, target constraints and failures. For pipeline
   operations put the data input last. Check derived operations against
   the primitive contract. Avoid adding a keyword for a library operation.
2. For an S0 library follow the nested package of its subject, as
   [num](../../../lyren/std/num/.config.lyr).
   Mark the intended names `{public}` at their bindings, wire the
   dependency of [the suite](../../../lyren/std/.config.lyr) and add a
   focused positive and negative case to
   [spec.lyr](../../../lyren/std/spec.lyr).
   Preserve the stage's syntax and explicit dependency boundaries.
   A module of the next dialect goes to
   [lyren/std/next](../../../lyren/std/next/README.md), with a run and a
   refused program in the [transcript](../../../tests/next/transcript.txt).
3. Choose domain controls. For integer division check signs, extrema,
   zero and stale evidence against [division cases](../../../lyren/.x/tests/division/).
   For text separate source decoding, literal escapes and runtime octets.
   For streams check short reads, zero capacity, early exit and cleanup
   against [service fixtures](../../../lyren/.x/tests/services/).
4. Run `./x std_tests`, then `./x check`. Verify the new case is named
   in output or covered by its named group. Run the corresponding native
   replay when an operation also has generated cases. The suites of the
   [modules](../../../lyren/std/README.md#modules) run in
   [suite 53](../../../tests/compiler/std/README.md) of the native replay.
   Document results per profile. Do not add ambient OS access, entropy or a
   heap fallback.
