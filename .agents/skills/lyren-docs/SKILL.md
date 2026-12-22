---
name: lyren-docs
description: Use when updating Lyren documentation, the design book, onboarding, repository skills, example provenance or correcting a stale workflow.
---

# Keep instructions reproducible

Start at the repository root. Follow [project instructions](../../../AGENTS.md).

Identify the authoritative owner before writing. Use the map in AGENTS.md.
A new contributor should be able to start without chat history.

- Reproduce each changed instruction in a trusted fresh checkout or a
  separate worktree. State the platform, prerequisites, working directory,
  shell, environment inputs, expected exit/output and a failure recovery.
  When a command needs a previous block, link that block explicitly.
- Distinguish target syntax, executable stage syntax and historical text.
  Mark proposed APIs as examples. The [Japanese draft](../../../lyren/.x/book/)
  predates some decisions. Follow the [book tooling](../../../lyren/book/) for
  companion pages. Never hand-edit generated binaries or claim that a
  document was regenerated without running its producer.
- Use relative links to the owning source and check paths, fragments,
  capitalization and any renamed commands. Find stale copies with
  `git grep -n -F` using the old spelling. Preserve intentional negative
  fixtures and legacy stage examples. Run touched examples.
- Keep each project workflow in .agents/skills/<name>/SKILL.md with
  matching lowercase hyphenated name and a description of when to use it.
  Add a row to AGENTS.md. Resolve links from the skill directory. Check that
  each row maps to exactly one skill and every skill has a row. Keep shared
  policy in one place and exclude personal paths, credentials and local state.
- For a handoff, leave the observed behavior, revision, exact command and
  first unblocked step in [Start here](../../../.github/START_HERE.md). Retire stale
  guidance when the implementation catches up. Document any step that
  still depends on a platform, permission or an unavailable tool.
