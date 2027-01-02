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
| Maintainers | kazupon, mizchi, ryoppippi, t3tra-dev, wattanx, wogikaze | Maintain components, guide contributors and review changes. |
| Write contributors | naokihaba, takymt, tanahiro2010 | Support development with focused implementation, tests, fixes and documentation. |

The [page of the contributors](https://lyren.cc/contributors/) says what each of them works
on. Change its [list](../site/ui/people.lyr) together with this table, see
[how to add a person](../site/README.md#add-a-contributor).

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
[Unicode tables](../lyren/bootstrap/text/unicode/tables/LICENSE.txt) do.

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
4. Credit each person once per commit. When rebasing an external pull request,
   keep the original author. Never repeat the author as a co-author, even
   with another email address for the same GitHub account.

   If an AI commits under your Git identity, you are already the author.
   Only when the AI is the Git author should it add a trailer for the person
   it represents. Give each additional human contributor one trailer at
   the end of the message:

   ```text
   Co-authored-by: NAME <ID+LOGIN@users.noreply.github.com>
   ```

   `gh api users/LOGIN --jq .id` prints the ID. After fetching `origin/main`,
   run [`./x commit_credits`](../.x/ci/README.md#commit-credits) to check
   every commit on your branch. Remove repeated trailers and keep the
   original author and the other contributors when rebasing.

### Before pushing

Fetch and rebase onto `origin/main`. [Boot](../.x/setup.md), build, lint
and run the affected tests in a trusted checkout. Use `./x precheck` to
select checks from changed paths or `./x precheck --dry-run` to see the
plan. The [dialect check](../.x/ci/README.md#choose-checks-before-pushing)
in `./x lint` rejects redundant Full options and dialect-specific source
and test directories. Stage new files so Git includes them in the check.
Changes under `lyren/std` also check the examples in the standard
library guides selected by `page_examples`. Changes to gradient filters,
graph tools or derivative tests run `derivatives` on the host.
Changes to the toolchain, WASI commands, benchmarks, physics worlds or
[Wasm size table](../tests/compiler/wasm/sizes.tsv) run `wasm_sizes` on the
host. Use `./x wasm_sizes` to repeat that check on its own.
Precheck binds native runners whose sources changed and checks the
Playground and conformance joiners when their inputs change. On Apple
silicon this uses the ordinary binder limits of Linux on the Mac.
When a source of the language server, parser or names filter changes,
the Mac also runs the [LSP name tests](../tests/compiler/lsp/names.files).
For suite 9, the Mac compares root members in order, task names and the plans for
`check` and `precheck` with the [workspace fixtures](../tests/compiler/workspace/data).
For suite 55, it runs the interpreter tables and the
[machine cases](../tests/compiler/coda/machine/runs.txt) on the AArch64 model.
For suite 70, it compares changed programs under `tests/programs` and the
[corpus roots](../tests/compiler/soundness/corpora.lyr) with the evaluator
and the native arm64 executable. A new case that only the evaluator can
run needs investigation before integration.
The default also runs the [memory layout check](../tests/compiler/places/README.md)
when suite 72 is selected. For suite 86 it assembles and disassembles
changed `.coda` files in `tests/compiler/coda/graph/modules` and
`coda/examples` and reports any byte differences.
Only `./x precheck --linux` can start a Linux guest.
A full Linux run is optional for local review. For Wasm host changes, use
Node.js with WebAssembly JSPI and put `tsc` on `PATH` to include the
declaration checks. See the
[CI guide](../.x/ci/README.md#choose-checks-before-pushing)
for prerequisites and the checks available on each host.

Push a topic branch, open a pull request against main and use Rebase and
merge. Include local results and outstanding checks in the description.
If your change breaks main, fix it before continuing other work.

### What CI runs

The [checks](workflows/check.yml) run once for each push to a pull request. They
test the merge of the branch with main, so a change on main that breaks the branch
shows up before landing. A new push cancels the run of the push before it. Merging or
closing the pull request cancels a run that has not finished.

On main one run at a time goes to its end, and only the newest push waits for it. The
pushes between have no run of their own. If the next run fails, look for the cause in
all commits since the last one that passed.

The [Nix workflow](workflows/nix.yml) runs in a pull request only if it changes the Nix
files, `x` or `x.sh`. Other changes to the compiler and the tools meet Nix on main.
The [distributions workflow](workflows/distributions.yml) boots on Alpine, Ubuntu 22.04
and Fedora after a change of the boot or the host code of `lyr`, and every Monday.

In a pull request the jobs `check`, `native`, `processors` and `components` start after
`bootstrap` passes, and are skipped if it fails. On main and on the schedule they start at
once, beside `bootstrap-beside`, which has the same steps. Two runners share the suites of
[`native`](../tests/compiler/native/README.md#run-chosen-suites), and two those of `processors`.

In a pull request, the first failure ends the jobs `check`, `native` and `processors`, and
what is likely to fail [runs first](../.x/ci/README.md). The log names what did not run.
Run the job again with debug logging to see all failures. The jobs `native` and
`processors` take the [passes of main](../tests/compiler/native/README.md#take-passes-from-earlier-runs)
for suites whose inputs did not change. They also leave out the suites whose inputs are
the same in the base of the pull request, because main tests those.

GitHub cannot make that merge while the two conflict. A pull request with a
conflict therefore gets no run at all, and its page may still show the results
of an older push. Rebase it, push it again and wait for the new run. A branch
without a pull request gets no run either. Open a draft to try something in CI.

### The Linux check job

On a GitHub-hosted Ubuntu runner, `check` boots from the checkout and runs
`lyr ci` without a shared B0 cache. The [inline cache replay](../lyren/build/tests/cache_inline.md)
runs alongside it in a private directory. Both must pass. See the
[CI guide](../.x/ci/README.md) for how the jobs divide the work.

### A Mac in CI

The job [mac](workflows/mac.yml) boots on Apple silicon, runs `./x check` and
`./x build` and then the [suites of a Mac](../tests/compiler/darwin/README.md). A Mac
is expensive, so a pull request gets it only for files that are about the Mac
alone. On main the first push in each half hour [starts it](workflows/main_on_a_mac.yml)
in a run of its own, so the other checks of main do not wait for a Mac.
A schedule takes the newest commit if no Mac has tested it, and once a week an
older and a newer macOS. GitHub starts scheduled runs hours late at times. If the
job is red on main, the reason is a commit since the green run before it.

If your change can break a Mac in another way, start the job for your branch:

```sh
gh workflow run mac.yml --ref BRANCH
```

Its result shows up among the checks of the pull request. Such a run and the weekly one
also have [suites 75, 84 and 93](../tests/compiler/darwin/README.md#sources-through-coda). So
start it if you change `next_coda` or the lowerer for macOS.

### Move a branch over the new name

The command `lyren` is now `lyr`. The language and the folder `lyren` keep their name.
A branch that started before that change moves with one command.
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
and gives the texts of the branch the new name. It prints the old tip, so `git reset --hard` with that commit undoes the move. Read the files
that it lists and run `git rebase origin/main`, or `git rebase upstream/main`
in a clone of a fork. Then run `./x boot` and format the changed sources,
because the shorter name can move an alignment. Offsets and sizes that a new
test pins to a text with such a name need a second look. Replace a branch that
is on GitHub already with `git push --force-with-lease`. Do not run `git pull`
there, since it brings the old commits back.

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
Put ordered tests in `when` guards on function clauses where the dialect
allows it. If local values decide the result, match the value you inspect
or use a short-circuit condition. Keep checks before the operations they guard.

```lyren
let env.core.bool.(false, true)
let env.core.num.(u32)
let env.s0.io.(write)
let env.s0.mem.(bytes, get, size)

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

- Aim for **666 physical lines** per source file. Split by responsibility.
  Keep the spacing and examples that make code readable. Count blank lines,
  comments and an unterminated final line. The [line rule](../lyren/lint/README.md#file-length-in-this-repository)
  warns at 667 lines and blocks CI at 1,001. It exempts README.md, file
  lists, the listed data formats and the design book archive.
- Order each file [from top to bottom](#read-a-file-from-top-to-bottom). Keep
  local bindings and initialization in dependency order.
- Leave one blank line between top-level `let` declarations. Imports on
  adjacent lines form a group. A long list of imported names
  [fills lines](../lyren/fmt/README.md#names-of-an-import). Keep related local
  bindings together. Inside a function, use blank lines only to separate
  distinct groups of work.
- Write a function in one form. Its type stands behind its name, with an arrow behind
  each input, and its clauses name the inputs without types:

  ```lyren full
  let env.core.num.(u32)

  let clamp : u32 -> u32 -> u32 -> u32 :=
    | low high n when n    < low -> low
    | low high n when high < n   -> high
    | _ _ n -> n
  ```

  A type names an input only if a later part speaks of it, as in a theorem:

  ```lyren
  let env.core.num.(nat)

  let singleton : ∀ (n : nat) (p : (m : nat, n = m)) -> n = p.0 :=
    | n p -> p.1
  ```

  Leave the type out where the compiler infers all of it, as for a lambda that is an
  argument. Never write a type at an input of a clause that has a declared type.
- Put clauses, constructors and `match` arms on separate lines. Indent
  and align sibling bars. `lyr fmt` [aligns](../lyren/fmt/README.md#alignment)
  the labels, bindings, arrows and words of related lines in both dialects, and
  gives the labels of rows such as `task (name := "cmp", action := lint)`
  [columns](../lyren/fmt/README.md#rows-of-one-shape).
- Keep parentheses and matches shallow.
  [Source lint](../lyren/lint/README.md#source-lint) warns at the fourth
  nested parenthesis in an expression (L1) and the fourth nested `match`
  at increasing indentation (L2).
- Aim for **88 columns** of code. Break long calls at argument boundaries.
  Keep a line intact when wrapping would change exact bytes in a fixture.
- The workspace task `layout` runs `lyr fmt --check` on every source and page, and
  `lyr fmt --write` repairs what it names. A fixture whose bytes a test needs
  stands in `fixtures` of the [root](../.config.lyr). In a pull request
  [autofix.ci](workflows/autofix.yml) commits formatting only for files the pull
  request changes since its merge base, excluding `.github`. Fetch that commit
  before your next push. The layout check still covers the whole tree. Repair
  unrelated formatting on the branch that introduced it.
- The workspace task `lint_code_width` runs the [width rule](../.x/lint/core/code_width.lyr).
  It reads the `lyr` blocks of Markdown too. No source directive is needed.
  Keep new files free of lint headers.

## Read a file from top to bottom

A reader who starts at the first line should never need a name that was not
used or explained above.

- A file starts with its header comment and its imports. What it offers comes
  next: `main`, or the functions that other files use. Helpers follow.
- A file imports each name that another module gives, also `u32` and `some` of
  `env.core`. `lyr fix --write FILE` [writes the lines](../lyren/build/commands.md#missing-imports)
  that are missing. A program in a page does the same. Only a test about such an
  error leaves an import out.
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
- The workspace task `lint_file_order` runs the [order rule](../.x/lint/core/order.lyr)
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
`lyr`, compare observable output and check the cost on large inputs.
Keep the bootstrap path reproducible and document any remaining stage
restriction at the point where it matters.

Treat Lyren source as an example readers can copy. Revisit the standard
library, examples, documentation and generated projects when a new
construct makes their intent clearer. For example, the
[line limit rule](../.x/lint/core/lines.lyr) uses a sum to track whether
it is reading a path, counting lines or skipping the rest of a file.
Run each example with the compiler stage its readers use. Preserve
fixtures that exercise older syntax or intentionally invalid input.
