---
name: lyren-tono
description: Use for Tono solver search, certificates, proof replay, Lyren dependent checking, conversion and kernel trust changes.
---

# Check Tono and proof boundaries

Start at the repository root. Follow [project instructions](../../../AGENTS.md).

Choose the owning judgment from [kernel](../../../lyren/.x/spec/12-kernel.md),
[solver contract](../../../lyren/.x/spec/13-solver.md) and [Tono protocol](../../../tono/).
Keep the standalone solver independent of Lyren syntax and compiler internals.
The host owns conversion. Search proposes evidence and the checker decides.

- Reduce a failure to a signature, context, goal and logical budget. Keep
  term IDs, binder order and snapshot fixed. Give one positive proof and
  one goal for which those exact premises are insufficient.
- Replay the certificate independently in the client. Change the goal,
  context or a premise and require refusal. Cover invalid frame lengths,
  stale handles, arena exhaustion and logical budget exhaustion. Do not
  turn incomplete search into a proof of negation.
- Compare warm and cold results, including logical charges. Check the
  [solver replay](../../../tests/compiler/solver/) via the native job. Use its
  phase, frames, wire cases and kernel input to isolate the first mismatch.
  Read [the independent client](../../../tests/solver/) and
  [kernel adapter](../../../lyren/compiler/dependent/solver/solver.lyr) before updating
  outputs.
- For dependent checking, compare the positive and negative controls in
  [elaboration tests](../../../tests/elaboration/). Keep trusted assumptions,
  admitted goals and unverified transformations visible. Document which
  judgment was checked and what remains a metatheory obligation.
