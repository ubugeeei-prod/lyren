# Working on Lyren

Start with [the current handoff](.github/START_HERE.md) and the nearest
component README. Follow [contributing](.github/CONTRIBUTING.md),
[engineering principles](.github/ENGINEERING.md) and [security reporting](.github/SECURITY.md).
These rules apply to direct commits as well as pull requests. Keep repository
instructions, specifications, tests and commit messages in English.

Check [roles and review](.github/CONTRIBUTING.md#roles-and-review) for the
person you represent. Hold consequential Write contributions for explicit
review by ubugeeei or their designated AI. Follow the
[commit and merge policy](.github/CONTRIBUTING.md#commit-and-merge-policy).
Use Conventional Commits throughout and Rebase and merge for PRs.
Never create a merge commit. Preserve each original author and credit each person
once. Add a `Co-authored-by` line for the person you represent only when the AI
is the Git author. If you use their Git identity, they are already the author.

## Select the work

Open the relevant workflow below. The links work for humans and agents.
Run commands from the repository root in Bash unless a recipe says otherwise.
For a new checkout use the workspace workflow first. For concurrent work
start with handoff. Each skill can also be selected by name.

| Task | Skill |
| --- | --- |
| [Pick up and hand off work](.agents/skills/lyren-handoff/SKILL.md) | `$lyren-handoff` |
| [Bootstrap a workspace and select checks](.agents/skills/lyren-workspace/SKILL.md) | `$lyren-workspace` |
| [Increase behavioral coverage](.agents/skills/lyren-conformance/SKILL.md) | `$lyren-conformance` |
| [Hunt for unknown bugs](.agents/skills/lyren-bug-hunt/SKILL.md) | `$lyren-bug-hunt` |
| [Change a language rule](.agents/skills/lyren-spec/SKILL.md) | `$lyren-spec` |
| [Repair or extend the conformance corpus](.agents/skills/lyren-corpus/SKILL.md) | `$lyren-corpus` |
| [Trace the Lyren pipeline](.agents/skills/lyren-frontend/SKILL.md) | `$lyren-frontend` |
| [Rebuild and audit the compiler](.agents/skills/lyren-bootstrap/SKILL.md) | `$lyren-bootstrap` |
| [Check editor and formatting behavior](.agents/skills/lyren-editor/SKILL.md) | `$lyren-editor` |
| [Score and improve compile errors](.agents/skills/lyren-error-quality/SKILL.md) | `$lyren-error-quality` |
| [Trace configuration, resolution and reuse](.agents/skills/lyren-packages/SKILL.md) | `$lyren-packages` |
| [Verify Coda IR and emitted code](.agents/skills/lyren-coda/SKILL.md) | `$lyren-coda` |
| [Check Tono and proof boundaries](.agents/skills/lyren-tono/SKILL.md) | `$lyren-tono` |
| [Measure cost and validate optimizations](.agents/skills/lyren-performance/SKILL.md) | `$lyren-performance` |
| [Profile native processes](.agents/skills/lyren-profiling/SKILL.md) | `$lyren-profiling` |
| [Test ownership and memory effects](.agents/skills/lyren-resources/SKILL.md) | `$lyren-resources` |
| [Implement a standard library operation](.agents/skills/lyren-stdlib/SKILL.md) | `$lyren-stdlib` |
| [Keep instructions reproducible](.agents/skills/lyren-docs/SKILL.md) | `$lyren-docs` |

## Resolve disagreements

| Question | Primary evidence |
| --- | --- |
| What should the full language mean? | [Profile map](lyren/.x/spec/01-profile.md) and the corresponding normative chapter |
| What does this stage accept? | [Stage contracts](lyren/.x/spec/contracts.md), the actual entry point and a minimal run on this revision |
| What should a test observe? | Its contract and an independent example. See [dialect rules](tests/README.md#which-dialect-to-use). |
| What actually ran? | [Workspace tasks](.config.lyr), the [CI job](.github/workflows/check.yml), its selected runner, exit status and output |
| What should I work on next? | [Handoff](.github/START_HERE.md), current issues and recent changes to those paths |

Keep the target, the executable subset and historical fixtures distinct.
Reproduce a contradiction with the smallest positive and negative controls.
If a contract is clear, fix the stale layer and record why. If two live
contracts disagree, leave the counterexample and the decision needed.
Do not make a checker accept legacy syntax solely to turn coverage green.

## Make each change transferable

1. Check status, relevant recent commits and existing work. Preserve unrelated
   edits. Run code only in trusted or isolated checkouts. Use a private
   scratch directory outside tracked paths. Keep generated work under .work.
2. Identify the supported dialect, owning rule, producer, readers and test
   entry point. Search for references before changing shared formats.
   Use Lyren for new tool implementations. Follow the existing component
   layout and snake_case. Separate top-level declarations with one blank
   line. Keep related local bindings together. Aim for 88 columns and
   666 lines per source file. Split by responsibility. The repository
   [line rule](lyren/lint/README.md#file-length-in-this-repository)
   warns above 666 lines and fails above 1,000 for files it counts.
   Keep exact-byte fixtures intact.
3. Reproduce the old result. Change the smallest coherent set of sources,
   tests and documents. Check failure behavior as well as success. Keep
   unsupported, rejected, timed out and failed results distinct.
4. Fetch and rebase onto `origin/main` before opening a pull request.
   Boot, build, lint and run the affected tests on the host. Stage new
   files for [dialect lint](.x/ci/README.md#choose-checks-before-pushing).
   Omit the default Full option and group tests by area.
   [`./x precheck`](.github/CONTRIBUTING.md#before-pushing) selects checks
   from changed paths, including guide examples for changes under
   `lyren/std` and derivative tests for Coda graph and gradient changes.
   Toolchain changes and changes to the inputs of the
   [Wasm size table](tests/compiler/wasm/sizes.tsv) run `wasm_sizes` on the host.
   Changes to a native runner or a standalone joiner also check the
   ordinary binder limits locally. Check the reported skips for missing
   Wasm host tools. On Apple silicon, selected checks include LSP name
   lookup for parser and name resolution changes, root members, task
   names and plans (suite 9), the AArch64 processor model (suite 55),
   evaluator and native runs of changed programs (suite 70),
   memory layouts (suite 72) and round trips for changed Coda graph
   modules and examples (suite 86).
   Linux checks on a Mac require an explicit `--linux`.
   Publish a topic branch and use Rebase and merge.
   Fix any regression you introduce on main first. Inspect
   `git diff --check` and `git diff --cached --check` plus new files.
   Report commands, outcomes, skipped checks and remaining assumptions.
   Use Conventional Commits, for example `fix(syntax): preserve the next declaration after recovery`.
   Follow the requested branch and publication scope. Never force-push
   over concurrent work.
5. When a task required knowledge missing from the checkout, leave it with
   the change. Put a semantic rule in the spec, a regression in tests, an
   invariant next to its implementation, a repeatable procedure in the
   component guide or skill, and current progress in the handoff. Link these
   sources. Do not require a reader to recover a decision from a chat.
