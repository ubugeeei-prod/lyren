# CI of this repository

The job `check` runs [`lyr ci`](../../lyren/ci/README.md), which takes the task `ci` of
[.config.lyr](../../.config.lyr), and the jobs `native` and `processors` run the
[native suites](../../tests/compiler/native/README.md#run-chosen-suites). Both start first
what is likely to fail, as [lyr.ci](../../lyr.ci) says. In a pull request the first
failure ends the job. A push to main and a run again with debug logging go to the end.

In a pull request, the jobs `native` and `processors` also leave out suites that
[passed on main](../../tests/compiler/native/README.md#take-passes-from-earlier-runs) with
the same inputs. Their log says `Reused` for each.

[program.lyr](program.lyr) builds and runs one of the programs that are steps of the task,
here the tests of the command line:

```bash
./x boot
"$(cat .work/boot-path)" exec --native .x/ci/program.lyr -- cli
```

[pages.lyr](pages.lyr) runs `lyr check` on each code block marked `lyren`
as a file of its own. Use `lyren dependent` for a complete proof that requires
`lyr check --dependent`, as in [algebra](../../lyren/std/algebra/README.md).
Mark fragments that require other declarations with `lyren part` and show how
to check the complete file, as in the
[word proofs](../../lyren/std/proof/README.md#laws-of-machine-words).
The [page_examples task](../../.config.lyr) selects the top-level module pages except
the functional designs, plus package guides with standalone examples. Add a guide
there once all its programs work outside a workspace. Configuration files and
proofs that need other declarations require their own checks.

Run the task after boot. To try a page before adding it, pass its tracked path
to the same runner.

```bash
./x page_examples --jobs 1
"$(cat .work/boot-path)" exec --native .x/ci/pages.lyr -- lyren/std/fs/README.md
```

[derivatives.lyr](derivatives.lyr) is the step `derivatives`. It builds the filters of
[coda/grad](../../coda/grad/README.md) with the profile `native` and compares their
[tables](../../tests/compiler/coda/grad/README.md). No boot has these filters, so they go
beside a copy of `lyr` that ends with the step.

## Conditional proofs

Run `./x theorem_audit --jobs 1` after boot. The `check` job runs this task
through `ci`. Local `precheck` selects it for changes to the checker, the
octet proof or its imports, the claim table and the task itself.

[The audit](theorems.lyr) checks the octet module without axiom permissions.
It then reads the [assumption ledger](../../lyren/compiler/dependent/modules.md#assumption-audits)
for every declaration. Both the assumptions and schema applications must be
empty. The report counts conditional proofs separately from declarations.
It names the trusted base, the features of the model, its exclusions and
its rules. Runtime scenarios contribute to neither count.

Review the fragment in `reviewed` against the
[octet model](../../tests/dependent/theorems/octets.lyr). The model path,
universe, transparency policy and all three lists must match. Keep each
entry separate and in ledger order. The recorded checker command must
check this module without axiom permissions. The audit never executes a
command read from the ledger.

Review the mapping in `mappings` against the
[theorem ledger](../../lyren/.x/spec/41-semantics.md#theorem-ledger). Each row
gives a claim ID, its kind and its rules in ledger order. Both the proof
and its rules must occur in the live module. Removing a rule from `agreement`,
adding an axiom, changing the trust hypothesis or promoting a claim to
`machine_checked` must fail. No independent verifier is installed.

The audit checks the current proof unit and both imports against the Git
blob IDs in `inputs`. It reads the files with `git hash-object --no-filters`
in the [SHA-256 checkout](../setup.md). Suite 45 owns the current runtime
examples. Changes to those examples do not invalidate a proof.

The historical record includes all eight inputs. The audit reconstructs
their Git tree listing in the order of `paths` and checks its identity
together with `revision`. A full checkout also compares the listing with
the commit itself. A shallow checkout uses the reviewed `snapshot` without
fetching the commit. The output identifies which check ran.

To update the record, review the original inputs and driver in a full
checkout. Set `rev` to the full commit ID. Reproduce `snapshot` from the
commit, keeping the final newline of the listing.

```bash
set -eo pipefail
rev=$(git rev-parse --verify 'ead0536b13^{commit}')
{
  printf '%s\n' "$rev"
  git --no-replace-objects ls-tree -r "$rev" -- \
    lyren/.x/tests/judgments.jsonl \
    lyren/.x/tests/judgments/judgments_{max,range,wrap}.lyr \
    lyren/std/proof/numbers.lyr tests/compiler/judgments/rows.txt \
    tests/dependent/theorems/{cases,octets}.lyr
} | git hash-object --stdin
```

Check the direct imports and claim dependencies against chapter 41. Each
ID must be unique and appear before its dependents. Each conditional claim
must also give the exact type from its public declaration, on one line in
this edition. The printed types from the CLI can be abbreviated.

To exercise invalidation in a disposable checkout, add a blank line to
`tests/dependent/theorems/cases.lyr`. The module still checks, but the audit
must identify the stale blob. Restore the file, then remove `same_result`
from the dependencies of `agreement` in the ledger. The audit must reject
that change too. Restore the ledger between tests. Remove `typed` from
`fragments.octets.rules`, change the kind of `reconstructed` to
`kernel_soundness` or add `--allow-axioms` to the recorded command.
Each change must fail even though the proof source still checks.
Changing a proof input and its ledger blob ID together must also fail
while the recorded revision stays the same. Reordering the keys in
`inputs` must pass.

The task uses the current driver. For the original driver and proof
inputs, follow the [pinned replay procedure][pinned-replay].

[pinned-replay]: ../../lyren/.x/spec/41-semantics.md#replaying-the-octet-fragment

## Predicative reference proofs

`./x reference_audit --jobs 1` checks the Git blob IDs of the
[toolchain, model and audit](../../tests/dependent/reference/README.md)
against the reviewed inputs in [reference.lyr](reference.lyr). Both `ci`
and `ci_checks` run this offline step. Precheck selects it on changes to
the inputs, the runner or the root tasks. Passing this step establishes
input identity only. It neither installs nor runs Lean.

Use `./x reference_replay --jobs 1` with Elan or the Lean 4.30.0 release
on PATH to check the proof itself. The task checks the release commit,
builds the modules in import order with a fresh output directory, and
treats warnings as errors. Each `#print axioms` line must give exactly
the named declaration with no axiom dependencies. Lean can exit with
success even when a declaration depends on an axiom. After the named
checks, [audit.lean](../../tests/dependent/reference/audit.lean) checks the
imports and axiom dependencies of every declaration in the three compiled
modules. The model never imports the audit.

Review changes to the model and its coverage together. Run the
[module commands](../../tests/dependent/reference/README.md) first and
check that all public theorems have a matching `#print axioms`. Compare
the following output with `pins` before updating the affected lines.
Run both tasks again after updating the pins.

```sh
git -C tests/dependent/reference hash-object --no-filters -- \
  lean-toolchain scope.lean equations.lean rules.lean audit.lean
```

The proofs cover the stated structural rules. They give no evidence for
the production checker or the octet claims above.

## Sizes of WebAssembly

[wasm_sizes.lyr](wasm_sizes.lyr) is the step `wasm_sizes`. It builds the
[commands](../../tests/compiler/wasm/commands) of the WASI tests, the
[Are We Fast Yet programs](../bench/awfy/README.md) and both engines of the
[physics example](../../lyren/examples/realworld/physics/README.md), and holds each
to its row in [sizes.tsv](../../tests/compiler/wasm/sizes.tsv). The build takes about
two seconds and needs no engine.

The table is a ratchet:

- A program that is longer than its row fails, by one byte as well.
- One that is shorter by more than 1 % and 8 bytes fails too, until its row follows.
  So no later change can lose the gain.
- A program of the table that does not build fails.

Write the sizes of this checkout to the table after a boot, and commit it with the
change that made the difference:

```bash
./x boot
./x wasm_sizes
"$(cat .work/boot-path)" exec --native .x/ci/wasm_sizes.lyr -- write
```

A longer row needs a reason in the pull request. To add a program, put a row with the
size 0 into the table and write it. Each name needs a row for `wasip1`, since those rows
say what the workspace has. `world` builds `NAME_main.lyr` with the world `NAME.wit`.

## Commit credits

Run `git fetch origin main` and `./x commit_credits` to check
`origin/main..HEAD`. Both `ci` and `ci_checks` run
[credits.lyr](credits.lyr). In the shallow pull request checkout it fetches
the history of the checked merge with a commit-only filter. It compares the
second parent against the first, so a later push to main cannot change the
range. Missing history fails the check.

The [authorship rule](../../.github/CONTRIBUTING.md#commit-and-merge-policy)
applies separately to each commit. Git reads its author and the
`Co-authored-by` trailers. Any matching name, email or GitHub login in a
`users.noreply.github.com` address counts as a repeated credit. Comparisons
ignore ASCII case and the numeric prefix before `+` in those addresses.
The error lists each affected commit. Keep the author and one trailer for
each other contributor. No GitHub account lookup is needed.

## Choose checks before pushing

After [boot](../setup.md), fetch and rebase onto `origin/main`. Run
`./x precheck` at the root of a trusted checkout. Preview the plan with
`./x precheck --dry-run`. To add a task, use for example
`./x precheck commit_credits`. Extra tasks never replace the automatic checks.

Both precheck and the CI check run [dialect lint](dialects.lyr) before
workspace lint. From the root after boot, run `./x lint_dialects` to
repeat this check alone. It uses Git to read tracked working files, so
stage new files before checking them. Outside GitHub workflows it reports
the file and line of each redundant Full option, including in task plans.
Omit the option and use the owning package's dialect. If a test or guide
must demonstrate switching dialects, record its exact file and line with
a reason in `exception`. No lines currently need that exemption.
Keep standard modules directly under `lyren/std` and group tests by area.
The link for the Mac workflow is the only legacy test alias allowed.

The [launcher](precheck.sh) finds paths changed since the merge base with
`origin/main`, including local commits, staged and unstaged edits, deletions,
both sides of renames and untracked files outside the ignore rules. It runs
the booted linter on changed files in [suite 7's source trees](../../tests/compiler/tooling/tree.lyr)
before the six shared checks. This catches findings in modules outside the
workspace targets. Nested test fixtures can contain invalid input and stay
outside this scan. It also runs the [language inventory](../languages/README.md)
on a private Git tree, so an unlisted script fails locally even before it
has been committed. The [selector](../../tests/compiler/precheck.lyr)
adds checks for the union of those paths. For example, a change under
`coda/arch/x64` selects the CLI and library tests, the binaries, the size
table, tooling, source probes and native Coda suites.

The host binds each native runner whose source list contains a changed
file. It takes the order and `--used` flag from [the suite table](../../tests/compiler/suites.lyr).
A change to that table binds the replay command itself. A change to
`tests/compiler/evidence/rows.lyr` binds suite 35 once. Changing
a fixture alone leaves this step out. The three standalone source joiners
for the Playground and conformance runner follow their own manifests.
For example, `lyren/cli/joined.lyr` selects all three. On a Mac the check
uses the ordinary binder from boot or rebuilds it from its saved source.
This checks compilation limits and missing declarations before a replay.

On Apple silicon, changes to the [WASI driver](wasi.files), the root
configuration, the ignore rules, the component tasks or dialect lint
also run [workspace lint in a private copy](../wasi/README.md).
This exercises the driver's Git index and the generated configuration
without the network or a Linux guest. Changes to the driver entry point
or its file list also run the [Darwin replays](../../tests/compiler/darwin/README.md)
for manifests, native test execution and linking. A change to the WASI
driver alone leaves the separate CLI test program out of the plan.

Changes to conformance shards, either shard list, the case reader, the
progress collector or the launcher select [`./x progress --check`](../progress/README.md).
It checks the combined inventory on the host. Two branches can each add
a valid case and choose the same ID. Rebase before running precheck so
both cases are visible. The check leaves the saved snapshot alone.

Changes under `lyren/std` select `page_examples` on the host, as do edits
to the task configuration, example runner, dependent checker, elaborator,
module resolver or generator. The task reads its usual page list from
the workspace. Its Git index includes new, untracked guides and leaves
out deleted files. Your staged changes stay intact.

The [short experiments](../../tests/experiments/run/main.lyr) run on the
host. A change to `tests/experiments/goals/prepare.lyr` selects only 8200
after the shared checks. Changing the shared runner selects all short
experiments. A change to the window model selects both 4072 and the native
suites that use it. Keep report names and their readers in the selector
together when adding an experiment.

Changes to `coda/grad`, `coda/graph`, the gradient compiler and CLI files,
the task definition, [runner](derivatives.lyr) or its
[tables](../../tests/compiler/coda/grad/README.md) select `derivatives`
on the host. Editing only the tables selects no numbered native suites.

The [Wasm host tests](../../tests/compiler/wasm/) run on Node.js, one file
at a time. The preview names the selected groups (`command`, `core`, `poll`).
For example, editing `poll/binary.lyr` selects the poll tests. The native
runner excludes this directory from its input copy. A change to a command
shared with the CLI can select both the command host and CLI tests.

Use Node.js with WebAssembly JSPI and put `tsc` on `PATH` for all three
groups. See [the CI tool versions](#check-the-wasm-poll-hosts). If a tool
or JSPI is unavailable, precheck reports which tests it skips and runs the
remaining files. It does not install packages or start browsers.

The host runs [`wasm_sizes`](wasm_sizes.lyr) when a toolchain change can affect
the output or a change touches the size task, its table, the WASI commands,
the Are We Fast Yet programs or the physics worlds. This compares the builds
with [sizes.tsv](../../tests/compiler/wasm/sizes.tsv) without a VM or a Wasm engine.

The [Linux runner](precheck_linux.sh) uses a private copy of the current
files. When workspace tools can change it runs a fresh Linux boot and
checks every row of `workspace-tools.sizes.tsv`. Each row gives the bytes,
the limit in bytes and the tool name. Reduce code that exceeds its limit.
The driver runs the selected `cli_tests`, `library_tests` and `binaries`
tasks one at a time. The first failure stops the run.

For suites with [declared inputs](../../tests/compiler/inputs.lyr), the
preview lists candidates. The runner builds [base keys](../../tests/compiler/base_keys.lyr)
and lets [replay](../../tests/compiler/reuse.lyr) compare the exact inputs,
including lowered modules and tool bytes, just as it does for a pull request.
A line starting with `Reused` means the inputs matched. The key file lasts
only for that invocation. Other suites use the [suite table](../../tests/compiler/suites.lyr)
and groups of readers in the selector. For example, members that include
`coda/suite` also cover Coda readers without pass keys, such as worker
tests in suite 97. The [scheduler](../../tests/compiler/schedule.lyr)
adds prerequisites. Shared toolchain changes can select the entire native job.
Some suites read fixtures outside their directories. For example,
`tests/compiler/clauses/dispatch.lyr` selects the two toolchain generations
(57), clause behavior (65) and the soundness replay (70). The selector tests
check all [roots of the soundness corpus](../../tests/compiler/soundness/corpora.lyr).
The test runtime selects tooling (7), both workspace suites (9 and 32),
the two toolchain generations (57), source probes (72) and the input
comparison. It also selects the CLI, library, binary and size checks.
The separate browser and processor jobs are outside this check.

On Linux x86-64 use the [native prerequisites](../../tests/compiler/native/README.md#build).
On Apple silicon the default builds on the Mac and runs the selected
[Darwin suites](../../tests/compiler/darwin/README.md) and CLI parts locally.
For changes to the language server, its parser or its names filter, the
Mac checks [name lookup](../../tests/compiler/lsp/names.files) using the
same program as `bootstrap-beside`. It reads the boot's input lists so
a change in a nested parser source also selects this test.
When suite 9 is selected, precheck compares root member names, paths and
order, task names and the `check` and `precheck` plans with the
[same fixtures](../../tests/compiler/workspace/data) as the Linux runner.
It shows a diff for the first mismatch. After changing workspace membership,
compare the `member` rows before the first profile in `lyr pkg list` with
[root_members.txt](../../tests/compiler/workspace/data/root_members.txt).
Later rows describe nested packages, which the Linux suite checks separately.
For suite 55, `coda_machine` checks the return values and traps in the
shared graph tables and all [machine cases](../../tests/compiler/coda/machine/runs.txt)
on the AArch64 model. The Linux job also runs the allocator, encoder,
object file, mutation and generated program tests.
For suite 70, the Mac runs changed `.lyr` files in `tests/programs` and the
[other corpora](../../tests/compiler/soundness/corpora.lyr). The
[comparison](../../tests/compiler/soundness/changed.lyr) uses the same
evaluator, generator and verdict rules as the Linux suite. A use case
must give its stated value both ways. For the other corpora a program
that finishes in the evaluator must agree with its native run or have
a matching entry in [evaluated.txt](../../tests/compiler/soundness/evaluated.txt).
An obsolete entry prints a warning. The full corpus and the soundness
attacks still run on Linux. A change to the compiler alone selects no
individual program for this Mac comparison.
When the plan includes [suite 72](../../tests/compiler/places/README.md),
the Mac builds the same reader as Linux and checks for overlapping memory
locations in the joined sources before the Darwin replays.
For suite 86 it checks changed `.coda` files in the
[two trees the suite reads](../../tests/compiler/coda/graph/found.lyr).
It links the assembler and disassembler from the Mac build once, only
when a changed text exists. The disassembly must match the file byte
for byte. The remaining Wire checks run in the Linux suite.
Precheck reports skipped Linux checks separately and prints elapsed wall time
even on failure. No Docker daemon or VM is needed for the default.

On a Mac, `./x precheck --linux --dry-run` previews the additional Linux
checks. Only `./x precheck --linux` with Linux work selected can start a
container or guest, even for backend changes. It uses the same suite list.
For a guest, QEMU and a Docker engine with amd64 image support are needed
for the initial setup. The [guest builder](precheck.Dockerfile)
downloads Ubuntu packages and caches a Linux kernel and userspace in
`.work`. Subsequent runs can use the cached image offline. The
[guest](precheck_vm.sh) runs with one CPU and 4 GiB of RAM and receives
only private copies of the inputs. It brings up the loopback interface for
tests such as `worker_peers` in suite 95. QEMU supplies no network card.
Emulating individual processes can
crash on the seed or generated tools. An x86-64 Docker engine can run the
container directly. A missing comparison base, unavailable Linux runtime
or failed boot stops the check. A preview does not count as a pass.

Keep the [selection tests](precheck_test.sh) current when adding a reader.
They run with the selector even in a preview. On Apple silicon compare
both plans after `./x build --jobs 1` with `bash .x/ci/precheck_test.sh --darwin`.
It exercises lint and Coda text checks on private fixtures and previews
both plans without starting a guest.
To investigate a failed suite,
use [the focused replay instructions](../../tests/compiler/native/README.md#run-chosen-suites).

## Keep a run short

The times below are mostly of machines with 32 processors. Since 31 December 2026 the
jobs run on hosted machines with four, where a run of all suites takes about ten minutes.
The aim of 60 seconds for a whole run ended with the larger machines. More lanes cannot
help here, since each processor is busy. What helps is work that does not run again:
suites that [passed on main](../../tests/compiler/native/README.md#take-passes-from-earlier-runs)
with the same inputs, and the stop at the first failure.

The longest jobs overlap on separate GitHub-hosted runners. Linux replay
uses `nproc` to size its worker pool. The groups below can run concurrently
even when they outnumber the available processors.

| Job | What runs at the same time |
| --- | --- |
| `bootstrap` | The groups of [workspace.lyr](../../lyren/build/tests/workspace.lyr), each in a checkout of its own, and in `documents` eight [shards](../../tests/compiler/document/README.md) |
| `native`, `processors` | The suites, and in the longest ones several [lanes](../../tests/compiler/coda/README.md#lanes) of rows |
| `check` | The tasks of `ci`, including two for the command line, and the [inline cache replay](../../lyren/build/tests/cache_inline.md) in its own directory |
| `components` | Browser installation beside the build, the watcher in its own checkout and the Wasm command and poll tests beside the site build |
| `report`, `coverage` | The [measurements](../../.github/workflows/resources.yml), only on main. Those of time have a machine for themselves |

The six groups of [the workspace tests](../../lyren/build/tests/workspace.lyr)
use the same tools with tracing enabled. Run `fixtures WORK prepare` once
on the fresh checkout. Copy the whole directory with `cp -a` so the names
`check` and `lyr-check` still share a file inside each copy. Wait for every
copy to finish before starting any group with `fixtures WORK GROUP --prepared`.
A group can then replace a tool or its identity without changing another
group's inputs. Keep the six checkouts separate too. Without `--prepared`
a group builds its own tools as before. No files carry over from a previous job.

On 29 December the median of 14 runs was 43 to 44 seconds for `programs`
and `commands`, and 33 for `boots` and `documents`. So `boots` also took the
[build scenarios](../../lyren/.x/tests/build/README.md) in their own clean roots,
and `documents` took the [Mac units](../../lyren/build/tests/darwin_units.lyr)
after both halves of the document suite finish. Keep the formatter in
`programs` after the checkout configuration is warm. Otherwise the trace of
the first configuration check adds a line to the expected empty standard error.

With the [shared cache tests](../../lyren/build/tests/shared.lyr) in `commands`,
that group finished last in six successful runs after the cache landed. Its
median was 43.5 seconds and that of `documents` was 36.5. The cache tests moved to
`documents` after both children finish. The ungrouped driver also runs
them after the documents.

In the next sample of 14 successful runs through
[52465643812](https://github.com/lyren-lang/lyren/actions/runs/52465643812),
`commands` still finished last each time. Its median was 41 seconds, against
37 for `boots` and 39 for each other group. Moving the whole
[fuzz suite](../../tests/compiler/fuzz/runner.lyr) to `boots` overshot the gap.
In the [trial](https://github.com/lyren-lang/lyren/actions/runs/52468887757/job/162315508028)
those groups took 27 and 48 seconds respectively. Instead, start fuzz at
the beginning of the command tests and check its result at the end. It
uses its own copy of the tools because other suites replace the runner
and test what happens when a tool changes.

After that change, eight successful pull requests through
[52501170505](https://github.com/lyren-lang/lyren/actions/runs/52501170505)
had median times of 41 seconds for `programs`, 40 for `documents` and 27 for
`commands`. Moving the [Coda package builds](../../lyren/build/tests/coda.lyr)
and the Mac units to `commands` took [49 seconds for that group and 24 for
`programs`](https://github.com/lyren-lang/lyren/actions/runs/52510717987/job/162455516528).
Keep the package builds in `programs`. Run the smaller
[division suite](../../lyren/build/tests/division.lyr) and the Mac units
in `commands` after the fuzz runner exits. Each has its own work directory.
Without a group the driver runs both once, after the document and shared
cache tests.

After #6382, `documents` finished last in eight successful runs through
[52560389841](https://github.com/lyren-lang/lyren/actions/runs/52560389841).
Its two children had to finish before the handoff and shared cache checks.
Now the `reuse` group runs those checks together in its own checkout.
The [first run](https://github.com/lyren-lang/lyren/actions/runs/52563827657/job/162637744331)
finished `documents` at 38 seconds and `reuse` at 28. Check the log for
both `Build handoff passed` and `Shared cache passed` exactly once. Running
all groups in one checkout still waits for both document children.

In ten successful bootstrap jobs on main from
[52576089002](https://github.com/lyren-lang/lyren/actions/runs/52576089002)
through [52577551524](https://github.com/lyren-lang/lyren/actions/runs/52577551524),
`programs` finished last every time. Its median was 46.5 seconds, followed by
`coda` at 45. The medians for `reuse` and `commands` were 29 and 35 seconds.
The [large workspace](../../tests/compiler/workspace/large.lyr) now runs
after the shared cache suite in `reuse`. The [worker comparisons](../../tests/compiler/workers/lifted.lyr)
run first in `commands`, before any test changes the tools. A run without
a group keeps the original order. The [search of all orders of workers](../../tests/compiler/schedules/README.md)
takes about 15 seconds. It runs first in `reuse`, the shortest group of that sample.

Check for `1000-member workspace passed.`, `21 broken runtimes were found.` and
`the workers of programs kept their rules with Coda` once each in those
groups on Linux. Compare the largest of the six group times in each log.
The times include the common preparation step, so do not add them.

On four processors all six groups compute without a pause, so moving work between them
saves nothing there. In [one run](https://github.com/lyren-lang/lyren/actions/runs/52995330347)
`boots` took 151 seconds for a cold `lyr run check` and 67 for five warm ones, beside the
other groups. The job `check` runs the same tasks. So `boots` now runs four of them, cold
and warm, which tell what a clean checkout prints and what a second run reuses.

In `check`, the [Coda suite](../../lyren/build/tests/README.md) hands off
two modules per filter to the Linux target workers. Each of the twelve
checks writes a separate result. A missing or empty result fails the run.
To compare timings, use the `Passed  coda_tools` line, the duration of
`check` and the last job to finish.

The `check` job runs the full `ci` task without a shared B0 directory.
It waits for both the task and the inline replay. If both fail, the job
returns the exit status of the task.

The [paired trial](https://github.com/lyren-lang/lyren/blob/768a7b5a6938c174f22bae2a4236835b1c94527bd711fac2dce08f761fdbe087/.github/workflows/ci-paired.yml)
used one 32-vCPU Linux runner per job. Each ran four fresh copies of
`c42c23268f`. The old runs took the two drivers and workflow from its
first parent, `267f37c775`. Times in seconds exclude checkout and setup.

| Work | Old | New | New | Old |
| --- | ---: | ---: | ---: | ---: |
| [check including boot](https://github.com/lyren-lang/lyren/actions/runs/52565771869/job/162644495094) | 39.962 | 35.280 | 36.030 | 40.726 |
| Of which `coda_tools` | 35.074 | 30.300 | 31.024 | 35.646 |
| [bootstrap](https://github.com/lyren-lang/lyren/actions/runs/52565771869/job/162644495824) | 54.177 | 43.362 | 43.752 | 55.247 |

All four checks read the same private cache seeded on the runner. Each
had 128 B0 hits, 16 module hits and 11 report misses. Paths and SHA-256
digests matched for all 140 B0 images and libraries. Each bootstrap ran
the handoff, shared cache and lease checks once. The jobs overlap in CI,
so their time savings do not add up.

In `processors`, check the `Reused` lines as well as the time. Each suite
now [hashes the same files it can read](../../tests/compiler/native/README.md#take-passes-from-earlier-runs)
for its target. In the [draft trial](https://github.com/lyren-lang/lyren/actions/runs/52569331369/job/162657134246)
the first replay ran all seven suites. The [trial step](https://github.com/lyren-lang/lyren/blob/3e3ef34109d20bad97e5852d2f2c1ddd0fcf3e2195b7db35b7a8c08781b10bcb/.github/workflows/check.yml#L285-L311)
then appended a comment to an AArch64 source and added a fixture used only
by machine tests. On the same 32-vCPU runner it timed three more replays
with the edited inputs, each in a fresh directory.

| Pass file at start | Reused | Seconds |
| --- | --- | ---: |
| From before the edit | 76, 77, 78, 79, 81 | 25.244 |
| Updated after that replay | All seven | 4.694 |
| Empty | None | 68.546 |

Each time includes suite 0 and input preparation. Checkout, installation
and building the runner are outside the timer. This is one sample per case.
Changes to a common input can still run all seven suites.

In ten successful pull requests through
[52510441848](https://github.com/lyren-lang/lyren/actions/runs/52510441848),
the median time for `components` was 48.5 seconds, including 14 for the
[site build](../../site/build.sh) and 8 for the
[poll tests](../../tests/compiler/wasm/poll/). The site builds its tools
in a private directory. Poll uses the boot and runs one file at a time.
Wait for both results before testing the site.

## Check the Wasm poll hosts

The [host checks](../../lyren/build/web/promises.md#test-browser-io) use
Node.js 24 and Corepack. The job installs test tools in the runner's temporary
directory. The compiler, generated modules and releases do not depend on them.

The poll maintainers update the [manifest](../../tests/compiler/wasm/poll/package.json)
and [lockfile](../../tests/compiler/wasm/poll/pnpm-lock.yaml) together. From npm,
pnpm 12.23.0 (MIT) installs Microsoft's TypeScript 7.1.2 to check the declarations
and Playwright 1.65.2 to drive the browsers. Both are Apache-2.0. TypeScript
selects a platform-specific `@typescript/typescript-*` binary at 7.1.2.
Playwright depends on `playwright-core` 1.65.2. Its browser revisions
select the Chromium headless shell, Firefox, WebKit and FFmpeg from
Playwright's downloads. Ubuntu supplies the system libraries.

On an update, check both the positive and negative type examples and all three
engines. To replace these tools, change the three poll setup, type and browser
steps in [checks](../../.github/workflows/check.yml), the manifest, lockfile
and local recipe together. The Node tests can run independently.

## Renew the history

[fetch.lyr](fetch.lyr) saves the logs of these jobs from the last 50 completed runs, of
pull requests and of main, which takes about a minute. It needs a `gh` that is signed in:

```bash
lyr=$(cat .work/boot-path) logs=$(mktemp -d .work/ci.XXXXXXXX)
"$lyr" exec --native .x/ci/fetch.lyr -- "$logs" 50
"$lyr" ci --learn "$logs"/*.log
```

Some versions of `gh api` refuse terminal escape sequences even in redirected
output. The fetcher checks `gh api --help` once and uses `--allow-escape-sequences`
only for log downloads to files when the option is available. Keep the raw logs
out of the terminal. On failure, retry with the same directory. A job keeps its
`.part` suffix until the download succeeds, so `*.log` skips incomplete files.
A retry skips complete logs.

Start a new directory for the next renewal so no log counts twice. Renew the
file when steps or suites were added or got much slower. An old one costs little: with 65 failures of 28
December 2026, a file from the first half of them found those of the second half within
half a second of one that was always fresh.

The first rows count the failures of 258 runs of that day, whose logs had no times yet. The
times come from the first runs that printed them.

After the new lanes in suites 41, 52, 82, 83 and 89, the second renewal on
29 December 2026 took the 50 completed runs through
[52451399318](https://github.com/lyren-lang/lyren/actions/runs/52451399318).
Their 150 jobs gave 7,409 observations in order of job ID. All came after the
[previous renewal](https://github.com/lyren-lang/lyren/actions/runs/52431613032).
Use a fresh log directory and leave out those runs when renewing again.

After the changes to the Coda and library suites, the next renewal on
29 December 2026 used 50 completed runs from
[52503595907](https://github.com/lyren-lang/lyren/actions/runs/52503595907)
through [52506292035](https://github.com/lyren-lang/lyren/actions/runs/52506292035).
The 147 jobs that passed or failed gave 7,514 observations in job ID order.
The new rows for `std#gzip`, `std#pack` and `std#write` are steps of the
[workspace](../../.config.lyr). Leave out these runs next time too.

A later sample of 50 runs through
[52568595519](https://github.com/lyren-lang/lyren/actions/runs/52568595519)
gave 5,837 observations from 142 jobs. After adding `room` and suites 92
and 93, the renewal on 30 December used 50 completed runs from
[52747260265](https://github.com/lyren-lang/lyren/actions/runs/52747260265)
through [52750179125](https://github.com/lyren-lang/lyren/actions/runs/52750179125).
The 147 jobs gave 7,058 observations in job ID order. Leave these runs
out of the next renewal.

### Check the fetcher

Use a private directory on `PATH` with a test double for `gh`. Return one run
and two job IDs for the two listings. Run the fetch command above with a count
of 1. Neither listing should get the extra option.

Try both spellings in the help text. One lists `--allow-escape-sequences`
alone. The other lists `--allow-escape-sequences[=true|false]`, as `gh`
2.107.0 does. Pass just the flag name in both cases.

| Response from the double | Expected result |
| --- | --- |
| Help lists either spelling | Both log requests have the option. A colour escape in the reply reaches the file unchanged and stdout stays empty. |
| Help lists only a longer name, or fails | Neither request has the option. |
| One job writes a timing and exits 1 | The fetcher fails. Only the other job contributes to `--learn` with the glob above. |
| Both jobs succeed on retry | Only the incomplete job is requested. Its log replaces the partial file. |
