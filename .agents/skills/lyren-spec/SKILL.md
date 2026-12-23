---
name: lyren-spec
description: Use when deciding Lyren language behavior, editing a normative contract, reconciling old syntax or documenting design decisions with acceptance scenarios.
---

# Change a language rule

Start at the repository root. Follow [project instructions](../../../AGENTS.md).

Start with the [profile map](../../../lyren/.x/spec/01-profile.md), then read
the linked contract and observations. Use the [decision queue](../../../lyren/.x/spec/39-open.md)
to find discussion. An open issue may track implementation of a settled rule.

Use [structured cases](../lyren-conformance/SKILL.md) for new observations.

1. State the smallest pair of programs that distinguish the choices.
   Check the dialect, ownership, effects, inference, visibility, proof
   assumptions and observable runtime cost where relevant. Ask only about
   unresolved user-visible tradeoffs, with a recommendation and consequences.
2. Apply the [binding rules](../../../lyren/.x/spec/10-elaboration.md) in new
   examples. Use `:=` for definitions, updates and labels, `=` for Path,
   `:= new` for nominal identity and `let {public}` for public bindings.
   Check [module boundaries](../../../lyren/.x/spec/18-interfaces.md) and
   [overload resolution](../../../lyren/.x/spec/42-inference.md). Keep existing
   S0 input under its pinned grammar. Preserve the stage distinction.
3. Put the decision in the owning chapter. Link it from overlapping chapters
   instead of maintaining independent copies. Keep rule IDs stable. Add
   acceptance, refusal and boundary observations in the linked test format.
   Keep diagnostic wording independent unless presentation is the subject.
4. Document unresolved evidence and any intentional pre-alpha break. Update
   examples, producers, consumers, cache identities and the current handoff
   as affected. A JSONL scenario records an expectation. Locate a reader
   with `git grep -n -F 'filename.jsonl'` and identify what actually ran.
5. For a stable package claim apply the [compatibility gate](../../../lyren/.x/spec/44-packages.md#api-compatibility-and-release-increments).
   Missing evidence stays unknown. Internal implementation stages do not
   grant a stable release promise.
