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
2. For a compiler dependency that still requires S0, use the bootstrap package of its subject, as
   [int](../../../lyren/bootstrap/int/.config.lyr).
   Mark the intended names `{pub}` at their bindings, wire the
   dependency of [the suite](../../../lyren/bootstrap/.config.lyr) and add a
   focused positive and negative case to
   [libraries.lyr](../../../lyren/bootstrap/libraries.lyr).
   Preserve the stage's syntax and explicit dependency boundaries.
   A public standard library module goes to
   [lyren/std](../../../lyren/std/modules.md), with a run and a
   refused program in the [transcript](../../../tests/full/transcript.txt). A
   module with many runs gets a directory with a transcript of its own, as
   [num](../../../tests/full/num/transcript.txt), and a line in
   [cli_tests.lyr](../../../.x/cli_tests.lyr).
   State its laws in chapter 43 and run them in a program such as
   [option_laws.lyr](../../../tests/full/option_laws.lyr). It compares two
   functions with the helpers of [laws.lyr](../../../tests/full/laws.lyr).
   The laws have to say what a function gives for each constructor of its
   input. Then try the other bodies that its type admits, one at a time, and
   see that a law fails for each. An `or_else` that never ran its function
   passed the laws of a unit and of grouping. What turns the answers into
   numbers must not use the module, or a broken function can hide itself.
3. Choose domain controls. For integer division check signs, extrema,
   zero and stale evidence against [division cases](../../../lyren/.x/tests/division/).
   For text separate source decoding, literal escapes and runtime octets.
   For streams check short reads, zero capacity, early exit and cleanup
   against [service fixtures](../../../lyren/.x/tests/services/).
4. Run `./x std_tests`, then `./x check`. Verify the new case is named
   in output or covered by its named group. Run the corresponding native
   replay when an operation also has generated cases. Declare a new
   [module](../../../lyren/std/README.md#modules) as a library of its package
   and check it in the suite there. Document results per profile. Do not add
   ambient OS access, entropy or a heap fallback.
