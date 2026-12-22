---
name: lyren-resources
description: Use for Lyren memory safety, placement, provenance, borrow and move checks, destruction, async cancellation or resource-aware optimization.
---

# Test ownership and memory effects

Start at the repository root. Follow [project instructions](../../../AGENTS.md).

Pin the relevant [memory rules](../../../lyren/.x/spec/22-memory.md),
[provenance](../../../lyren/.x/spec/23-provenance.md) and
[destruction rules](../../../lyren/.x/spec/26-destruction.md). Name the execution
layer that owns the check. A library model and a language guarantee have
different scopes.

1. Write a trace of allocation identity, initialized range, live loans,
   moves, releases and observable effects. Include the last valid access
   and first invalid access. Distinguish an address from a live allocation.
2. For pointer changes pair a [scenario and program](../../../lyren/.x/tests/provenance/)
   and run [provenance replay](../../../tests/compiler/provenance/). Check that
   a denied operation touches no storage. Include reuse, zero extent,
   misalignment and an expired loan where relevant.
3. For [placement](../../../lyren/.x/tests/placement/) compare a fresh expression
   and an already constructed value. Exercise nested providers, partial
   failure and cleanup. Check event order and allocation counts through
   [generated native replay](../../../tests/compiler/placement/).
4. For suspension enumerate cancellation at each suspension point. Check
   retained loans, destruction exactly once and synchronization under
   [concurrency rules](../../../lyren/.x/spec/29-concurrency.md). Record schedules
   explored and remaining cases.
5. For check elimination identify the proof subject and invalidation
   conditions. Keep a runtime check or reject the operation when evidence
   cannot establish this access. Verify behavior both before and after the
   transformation, including traps, cleanup and failure order.
