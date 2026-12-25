# Lyren’s code quality standard

**Beauty and readability are required for every change.** Fix clarity
problems before merging, even when the program runs and every test passes.

This standard covers the bootstrap, the compiler and standard library, tooling, tests, examples, generated output and the experience of
using Lyren.

Before merging, read the full diff in context. Follow one successful path
and one failure path where applicable. Revise any part that forces the
reader to guess why it works. In the pull request, explain a design
choice that helps the reader and share what you verified.

Apply the [engineering principles](ENGINEERING.md) to direct commits and
pull requests. Explain the independent basis for changed expectations,
especially when one agent produced both code and tests. Follow the
[security policy](SECURITY.md) before sharing sensitive examples.

See [Start here](START_HERE.md) for the current handoff and focused checks.

Use the [project workflows](../AGENTS.md) for component-specific checks.
When a fix required a previously undocumented step, leave the reproducer
and the step in the owning guide or test with the change.

## Roles and review

| Project role | People | Responsibility |
| --- | --- | --- |
| Owner | ubugeeei | Reviews consequential Write contributions personally or delegates that review to an AI. |
| Maintainers | mizchi, t3tra | Maintain components, guide contributors and review changes. |
| Write contributors | wogikaze, tanahiro | Support development with focused implementation, tests, fixes and documentation. |

Classify a change by its effect, including work done through an agent.
For Write contributors, the following distinction applies before landing on
`main`, even if someone else presses merge or pushes the commit.

| Routine work under the usual checks | Requires prior review by ubugeeei or an AI designated by ubugeeei |
| --- | --- |
| Correct a typo or document an existing rule | Decide a language rule or change project policy |
| Add a regression for specified behavior | Change the acceptance contract or weaken a test gate |
| Fix a local implementation to match its contract | Change a public API, ABI, shared format or cross-component architecture |
| Improve a local test runner without changing coverage | Change trust boundaries, CI permissions or the release process |

These examples are illustrative. A one-line change can affect every user.
For mixed or uncertain scope, flag the impact and leave the change pending
review. Routine work needs no extra owner sign-off under this rule.

Record the reviewer's identity, reviewed commit, scope and explicit approval
in the PR or linked handoff before landing. A passing build, silence or the
author's own AI review cannot substitute for that decision. A maintainer
review alone does not replace the owner's review for these contributions.
Recheck the diff after rebasing and renew approval if the substance changed.
The [independent human review requirement](ENGINEERING.md) for stronger
assurance claims still applies even when an AI approved landing.

## License of contributions

Lyren is under the [Apache License 2.0](../LICENSE). By its section 5, what you submit
for inclusion is under the same terms, unless you state otherwise. Add material from
elsewhere only if its license allows that, and put its license text beside it, as the
[Unicode tables](../lyren/std/text/unicode/tables/LICENSE.txt) do.

## Commit and merge policy

Write every commit in English using [Conventional Commits](https://www.conventionalcommits.org/en/v1.0.0/).
For example, use `fix(syntax): reject byte escapes in strings`.
Check every commit on the branch. A compliant PR title alone is insufficient.

1. Fetch the latest `main`. Inspect the incoming commits and combined diff
   with `git log --oneline origin/main..HEAD` and `git diff origin/main...HEAD`.
   `git rev-list --merges origin/main..HEAD` must print nothing.
2. Rebase your work onto the latest base when needed. Resolve conflicts,
   inspect the result and rerun affected checks. Preserve others' work.
3. Confirm any required review above. Use **Rebase and merge** for PRs.
   Do not squash-merge or create merge commits. If rebase is unavailable,
   resolve the blocker before landing. Authorized direct updates must
   fast-forward with a linear series of commits. Never force-push to main.
4. Name yourself in commits that an AI wrote. A rebase keeps the author of a
   commit and makes whoever merges its committer. If the author is an AI, main
   shows only the person who merged, and nothing counts for you. End each
   message with this line, beside its other trailers:

   ```text
   Co-authored-by: NAME <ID+LOGIN@users.noreply.github.com>
   ```

   `gh api users/LOGIN --jq .id` prints the ID.

### What CI runs

The [checks](workflows/check.yml) run once for each push to a pull request and
once for each push to main. In a pull request they test the merge of the branch
with main, so a change on main that breaks the branch shows up before landing.
A new push cancels the run of the push before it. Runs on main always finish.

GitHub cannot make that merge while the two conflict. A pull request with a
conflict therefore gets no run at all, and its page may still show the results
of an older push. Rebase it, push it again and wait for the new run. A branch
without a pull request gets no run either. Open a draft to try something in CI.

### A Mac in CI

The job [mac](workflows/mac.yml) boots on Apple silicon, runs `./x check` and
`./x build` and then the [suites of a Mac](../tests/compiler/darwin/README.md). A Mac
is expensive, so a pull request gets it only for files that are about the Mac
alone. On main the first push in each half hour starts it behind the job `check`.
A schedule takes the newest commit if no Mac has tested it, and once a week an
older and a newer macOS. GitHub starts scheduled runs hours late at times. If the
job is red on main, the reason is a commit since the green run before it.

If your change can break a Mac in another way, start the job for your branch:

```sh
gh workflow run mac.yml --ref BRANCH
```

Its result shows up among the checks of the pull request.

### Move a branch over the new names

Sources now end in `.lyr` instead of `.lr`, and the command `lr` is now
`lyren`. A branch that started before that change moves with one command.
Commit your work, then run this on the branch:

```sh
git fetch origin && bash -c "$(git show origin/main:.x/move_branch.sh)"
```

In a clone of a fork, `origin` is the fork. Name the remote of this
repository instead, here `upstream`, in all three places:

```sh
git fetch upstream &&
  bash -c "$(git show upstream/main:.x/move_branch.sh)" - upstream/main
```

The [script](../.x/move_branch.sh) rebuilds each commit on the renamed tree
and gives the files and texts of the branch the new names. It prints the old
tip, so `git reset --hard` with that commit undoes the move. Read the files
that it lists and run `git rebase origin/main`, or `git rebase upstream/main`
in a clone of a fork. Then run `./x boot` and format the changed sources,
because the longer names can move an alignment. Offsets and sizes that a new
test pins to a text with such a name need a second look. Replace a branch that
is on GitHub already with `git push --force-with-lease`. Do not run `git pull`
there, since it brings the old files back.

## Keep decisions reproducible

Before landing, ask whether a contributor with a fresh checkout could
repeat the work and explain the result without access to the original chat.
Record the decision, reason, scope and a concrete example in the owning
guide or spec. Add a regression for behavior changes. Document any missing
prerequisite, command, expected result and recovery step where the next
contributor will look. Link the source from the handoff instead of copying
a second rule. Identify unresolved questions and who can decide them.
Keep sensitive evidence in the [private reporting process](SECURITY.md).

## Breaking changes during pre-alpha

Choose the clearest sound design even when it breaks earlier drafts.
Backward compatibility is optional during pre-alpha. Replace superseded
syntax, APIs and internal formats directly. Avoid parallel spellings,
edition switches, compatibility shims and migration tools whose only
purpose is to keep an old draft working.

Update affected in-tree consumers, examples, specifications and tests
together. Keep regression cases for distinctions that still matter.
Stage labels describe implementation progress. They do not promise future
support. Keep the bootstrap reproducible and invalidate stale artifacts
when their interpretation changes. Revisit compatibility before declaring
a stable interface.

## Review the design

- **Structure.** Give each definition one job. Keep a rule in one place
  and arrange the code so a reader can follow data from input to result.
- **Names and types.** Use explicit identifiers from the domain, such as
  `byte_offset` and `display_column`. Use distinct types when the compiler
  should catch a mix-up.
- **Effects and failures.** Keep reads, writes and mutations in visible
  order. At each failure, make clear what has already happened, what the
  caller learns and whether any partial output escapes.
- **Cost.** Make allocations, copies and repeated scans easy to spot. A
  short expression can still rescan the whole input for every token.
- **Comments.** Explain invariants. A UTF-8 decoder keeps the starting
  offset because even a bad continuation byte must be reported at the
  start of the sequence.

## Let the patterns carry the rule

Prefer clause patterns when they can express the cases directly.
Binding the input just to match it again hides the rule.

```lyren
let is_empty :=
  | (0 : u32)        -> true
  | (_ : u32)        -> false
  | (buffer : bytes) -> is_empty (size buffer)

let main :=
  | (_ : u32) -> (
    let name := "Lyren";
    match is_empty name with
      | true  -> 0
      | false -> write (get (name, 0))
  )
```

This program writes `L`. [Overload a name](../lyren/compiler/clauses/README.md)
only when it means the same thing at each call site. Here, the static
argument type selects the clauses for a buffer or a byte count. The
buffer clause delegates to the same zero test.

In `main`, `match` guards the first byte access. Binding `name` makes it
clear that we check and read the same buffer. Keep meaningful intermediate
values and make the order of low-level I/O explicit. Cut chains of `let`
bindings that merely pass a result along.

## Make the shape visible

- Keep each file at **666 lines or fewer**. Count blank lines, comments
  and a final line without a newline. This repository's own
  [lint rule](../.x/lint/lines.lyr) reports L7 in `lyren run check` for every
  text file that Git tracks. Split along
  responsibilities while a reader can still follow each part on its own.
  Keep the whitespace and examples that make the code readable.
- Order each file [from top to bottom](#read-a-file-from-top-to-bottom). Keep
  local bindings and initialization in dependency order.
- Leave one blank line between top-level `let` declarations. Imports on
  adjacent lines form a group. A long list of imported names
  [fills lines](../lyren/fmt/README.md#names-of-an-import). Keep related local
  bindings together. Inside a function, use blank lines only to separate
  distinct groups of work.
- Put clauses, constructors and `match` arms on separate lines. Indent
  and align sibling bars. `lyren fmt` [aligns](../lyren/fmt/README.md#alignment)
  the labels, bindings, arrows and words of related lines in both dialects, and
  gives the labels of rows such as `task (name := "cmp", action := lint)`
  [columns](../lyren/fmt/README.md#rows-of-one-shape).
- Keep parentheses and matches shallow.
  [Source lint](../lyren/lint/README.md#source-lint) warns at the fourth
  nested parenthesis in an expression (L1) and the fourth nested `match`
  at increasing indentation (L2).
- Aim for **88 columns** of code. Break long calls at argument boundaries.
  Keep a line intact when wrapping would change exact bytes in a fixture.
- The workspace task `lint_code_width` runs the [width rule](../.x/lint/code_width.lyr).
  It reads the `lyren` blocks of Markdown too. No source directive is needed.
  Keep new files free of lint headers.

## Read a file from top to bottom

A reader who starts at the first line should never need a name that was not
used or explained above.

- A file starts with its header comment and its imports. What it offers comes
  next: `main`, or the functions that other files use. Helpers follow.
- A helper stands below its first caller, and its own helpers follow it. So a
  reader meets each step before its details, and the steps in the order in
  which they are used. If a file offers several functions, the helpers of each
  follow it.
- A type or a constant stands right before the first function that uses it. If
  several parts of the file use it, it stands near the top.
- Short functions that belong together, such as the accessors of a record,
  stay together. A comment moves with the declaration below it.
- In S0, write the result type of a function that is called above its
  declaration, as in `| (x : u32) : u32 -> x + 1`. Do not remove it as noise:
  C0 reads the call before the body, so only the written type tells it the
  result. Without one it reports E28. Keep a product type above every
  signature that names it.
- Some orders stay as they are: tables whose order has a meaning, such as
  numbered kinds, functions that call each other, generated files, and
  fixtures whose bytes or places a test pins.
- Files for the [dependent
  checker](../lyren/compiler/dependent/README.md#checking-rules) follow the same
  order. It reads the whole top level first and needs no written result type
  for a use above the declaration.
- The workspace task `lint_file_order` runs the [order rule](../.x/lint/order.lyr)
  on every source. A list in the rule names the places that have an order of
  their own and those that still wait. When you convert one of the latter, take
  it out of the list.

## Read what ships

- Name tests for the behavior they check. Keep inputs and expected results
  together so readers can see why a boundary case matters.
- Run examples as written. Teach the idiom you want readers to copy.
- Inspect generated output alongside its generator. Keep emitted source
  legible and make changes to exact bytes easy to trace to their cause.
- Read commands, help and diagnostics as a developer using them. Can you
  find the right command, locate a failure and tell what to do next?

## Use new language features in the tools

When a feature becomes executable in the workspace driver, look for a
tool that implements the same idea by hand. Replace the workaround when
the feature makes the rule clearer. Exercise that path with the current
`lyren`, compare observable output and check the cost on large inputs.
Keep the bootstrap path reproducible and document any remaining stage
restriction at the point where it matters.

Treat Lyren source as an example readers can copy. Revisit the standard
library, examples, documentation and generated projects when a new
construct makes their intent clearer. For example, the
[line limit rule](../.x/lint/lines.lyr) uses typed clauses so callers can
emit text and numbers without managing a byte offset. Run each example
with the compiler stage its readers use. Preserve fixtures that exercise
older syntax or intentionally invalid input.
