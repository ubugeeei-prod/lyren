---
name: lyren-conformance
description: Expand specification coverage with structured Lyren cases, executable oracles and independently verified phase results.
---

# Raise conformance coverage

Use [project instructions](../../../AGENTS.md), the [handoff](../../../.github/START_HERE.md)
and [case protocol](../../../lyren/.x/tests/README.md). A request to
increase coverage authorizes this loop within the requested scope.

1. Refresh main, inspect concurrent edits and run the inventory commands.
   Preserve existing work. Pick one unclaimed family. First fix false
   passes or an unrelated rejection masking a rule. Then enable an existing
   pending observation, then cover an unobserved prohibition or exception.
   Break ties by owner path and source order. Search existing tests by rule
   and behavior. Missing links alone do not justify duplicating tests.
2. Read the owning chapter, profile, stage and executable entry point.
   Split every independent must, must not, exception, interaction, ordered
   step and table cell into observable obligations. Link the source section.
   Distinguish adopted decisions from proposals. If rules conflict, leave
   the smallest distinguishing programs and continue independent work.
3. Derive the oracle before running the implementation. Write a minimal
   positive, a negative changing one fact and a repaired control. Include
   empty, singleton, multiple, first, last, just inside and just outside
   every bound. Include order reversal, aliasing, nesting and edits where
   relevant. For finite products enumerate all points when feasible.
   Otherwise list partitions, mandatory interactions, exclusions and the
   residual space. Cover every pair and higher-order interactions named
   by the rule. Keep seeds and minimized counterexamples reproducible.
4. Write data in Lyren in the [family directory](../../../lyren/.x/tests/README.md#finding-work).
   Use the [reader](../../../lyren/.x/runner/ir.lyr), check each shard
   with [cases.lyr](../../../lyren/.x/runner/cases.lyr) and put its path
   at its alphabetical place in
   [the shard list](../../../lyren/.x/runner/shards.txt) of the document
   runner. Name the rule of the specification that a case shows as its
   [law](../../../lyren/.x/tests/README.md#authoring). Keep an old ID as the
   case's `legacy` and existing readers until equivalent coverage is
   demonstrated. Never hand-maintain a second JSONL oracle. Add adapters in
   Lyren. Check the exact stage, identity and result. Never execute rejected
   code.
5. Run the focused recipe and affected integration path. Perturb the
   expected result, stage or relevant condition in scratch and prove
   the test fails for the intended reason. Check duplicate IDs and stale
   references. Require unchanged neighboring controls. Do not weaken an
   expectation, hide pending rows or silently shrink a matrix.
6. Report new obligations, measured phase results, remaining gaps and
   next family. Keep commit boundaries reviewable. Repeat while budget
   permits. Follow the repository publication rules. Never treat an
   unexamined family, a feature limit or an interrupted run as complete.
