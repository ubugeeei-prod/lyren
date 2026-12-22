---
name: lyren-handoff
description: Use when starting or resuming Lyren work, selecting an unclaimed task, coordinating concurrent changes or leaving a reproducible handoff.
---

# Pick up and hand off work

Start at the repository root. Follow [project instructions](../../../AGENTS.md).

Identify the contributor and apply [roles and review](../../../.github/CONTRIBUTING.md#roles-and-review).
For consequential Write work, leave the diff ready for review until
ubugeeei or their designated AI explicitly approves the reviewed change.
Include any [missing knowledge](../../../.github/CONTRIBUTING.md#keep-decisions-reproducible)
in the owning document or test.

1. Check [current work](../../../.github/START_HERE.md), the latest relevant
   commits and any linked issue. Run `git status --short --branch` and
   `git log -5 --oneline -- <paths>` with actual paths. Record HEAD.
   A stale status row is a lead. Check its observation against this checkout.
2. Pick one observable change. Identify the owning component, shared files
   and first failing input. Check related active work before editing shared
   case manifests, syntax images, compiler images or task lists. Agree on
   the interface with the collaborator through the user's chosen channel.
   Do not send messages externally without authorization.
3. For independent parallel work use a clean worktree at the intended base.
   Keep its own driver and staging area. A worktree at HEAD omits local edits.
   Protect existing edits and untracked files. Never clean a shared checkout.
4. Choose the focused workflow from the project table. Save evidence of the
   initial gap and the smallest useful test. If blocked, name the exact missing
   prerequisite and work on a disjoint observation when possible.
5. Update the relevant status row or component guide with the new evidence.
   Use this format for a review, direct commit handoff or progress reply.

```text
Scope and base revision
Observed before / expected / observed after
Changed paths and shared interfaces
Commands, host, exit status and skipped coverage
Contributor role, impact and review status (reviewer, revision and evidence if required)
Next unblocked action, owner if agreed, and issue or commit link
```

Follow the [commit and merge policy](../../../.github/CONTRIBUTING.md#commit-and-merge-policy).
Check every commit for Conventional Commits. Use Rebase and merge for PRs.
Never create a merge commit. Reassess approval after conflict resolution.

Before an authorized publish, fetch the intended branch, inspect overlapping
changes, integrate without overwriting others, rerun affected checks and use
a normal fast-forward update. If the branch moves, repeat against the new
tip. Confirm the commit is reachable from the remote branch. Keep unrelated
changes out of the commit. A request for a review alone is read-only.
