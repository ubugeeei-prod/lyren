# Contributing to Lyren

Start with one observable behavior. The [language specification](../lyren/.x/spec/)
describes the target. The bootstrap, dependent checker and next-dialect
checker support different fragments. A rule can have a passing reference
test and still be missing from the compiler.

Check [roles and review](CONTRIBUTING.md#roles-and-review) before choosing
scope and [how to land changes](CONTRIBUTING.md#commit-and-merge-policy)
before publishing. Leave [reproducible decisions](CONTRIBUTING.md#keep-decisions-reproducible)
in the checkout so the next person can continue without chat history.

For coverage work, follow the [conformance loop](../.agents/skills/lyren-conformance/SKILL.md).

## Choose a workflow

The [project guide](../AGENTS.md#select-the-work) links the same workflows
for humans and agents. Select one by task, then use the current handoff
below for the next unblocked change. For example, start a literal fix with
`$lyren-frontend` and verify the corpus separately with `$lyren-corpus`.
The instructions live in the repository under `.agents/skills/`.

## First session

1. Read the [setup and trust notes](../.x/setup.md).
   In a trusted checkout run `./x boot`, then `./x std_tests`. Use
   `./x check` for the workspace group. It does not run every corpus adapter.
2. Pick a row below. Check the open pull requests, the
   [open issues](https://github.com/ubugeeei-prod/lyren/issues) and recent
   changes before editing a shared file. Open a draft early, so that others
   see which behavior and paths you are taking. Work on a separate row if
   someone already owns the next step.
3. Reproduce the gap before changing expectations. Keep a positive and a
   negative control. Follow the [review guide](CONTRIBUTING.md) and
   [evidence policy](ENGINEERING.md#keep-the-expected-result-independent).
4. Update the affected row in the same change. Record the command, actual
   observation, remaining gap and next unblocked step. Link the issue or
   commit for active work. Keep personal assignments in the coordination
   thread so this page stays useful after a handoff.

## Current handoff

Observed on 25 December 2026 at `0a8ec7748`. Main moves every few minutes, so
repeat an observation before you build on it. Each guide lists its gaps,
usually under *Not yet*. The last column names steps that no pull request
covered at that time. Look for new ones first, for example with
`gh pr list --search "feat(generate)"`.

| Area | Runs on main | Free next step |
| --- | --- | --- |
| [Next-dialect checker](../lyren/elaborate/) | Type parameters, sums, records, products, options, results, clauses by pattern under a signature, [arrays](../lyren/elaborate/arrays.md), [slices](../lyren/elaborate/slices.md), [vectors](../lyren/elaborate/vectors.md), cells, futures, effect rows, guards, pipelines and closed [modules](../lyren/elaborate/modules.md), with moves, loans and regions. The checker is one unit for the [wide compiler](../lyren/bootstrap/c0/core/README.md#units-with-more-tokens), which reads 1,310,719 bytes and 327,678 tokens and emits 455,000 [instructions](../lyren/bootstrap/b0/README.md#length) | The type of an input that only its calls tell, unsupported `binder` today, with the pending cases of [INF.RANK](../lyren/.x/tests/inference/rank/conflicts.lyr). A [polymorphic input](../lyren/elaborate/declarations.md#polymorphic-inputs) at a loan, unsupported `region` today. Clauses by pattern without a signature or as an argument, unsupported `binder` today, since nothing gives their input a type. Recursion without a written signature, unsupported `recursion` today |
| [Evaluator](../lyren/interpret/) | What the checker accepts, apart from its [gaps](../lyren/interpret/README.md#not-yet) | Destructors with effects, and what [handlers](../lyren/elaborate/handlers.md) of a program do not take yet, as a box that goes to one |
| [Generator](../lyren/generate/) | Integers of 8, 16, 32 and 64 bits, bools, texts, options, [sums](../lyren/generate/sums.md) and records at any types, boxes and cells with their drops, `f32` and `f64`, arrays and slices, arenas, `attempt`, generic functions and function values, also [kept in a sum, a record or an array](../lyren/generate/stored.md). [lyr build](../lyren/build/next.md#native-programs) makes a native program of a unit | Loans of a record that owns a box and functions with an owner of their own in a sum, a record or an array, all unsupported today. Functions of more than 25 steps, which reach the limit on depth |
| [Modules in S0](../lyren/modules/) | The filter `next_module` writes a checked module of numbers of at most 32 bits, truth values, tuples, records, sums, options and results as a module of S0, which C0 compiles | `slice.len`, operators on bits, no build writes a module yet |
| [Values at build time](../lyren/elaborate/stages.md) | `comptime e` and `(n : comptime t)` for integers, truth values, texts, options, results, sums, records, arrays and pure functions. The reference evaluator gives the values between the checks and the run or the generator, as [EFF.STAGE](../lyren/.x/tests/effects/staging/values.lyr) shows | Floating numbers other than `f32` and `f64` in native code, tables that a loop fills, and an index computed by a call, which needs a round that evaluates before the types that use it. The specification has yet to say how many steps a build may take and which effects it admits |
| [Syntax](../lyren/syntax/) and [editor](../lyren/lsp/) | Lossless trees with recovery, both formatters, diagnostics, hover and definitions | Names in normal form: `é` composed and decomposed are two names today ([#77](https://github.com/ubugeeei-prod/lyren/issues/77)). Operator declarations with a partial order. Rename, and completion of names in scope ([#18](https://github.com/ubugeeei-prod/lyren/issues/18)) |
| [Compile errors](../qy/error/README.md) | Subagents score what `lyr check` says about 28 mistakes, ten of them from [recorded sessions](../qy/error/README.md#record-real-mistakes), and the [history](../qy/error/history.md) lists the worst messages | Say what is wrong where an arm of several steps lacks its own [parentheses](../lyren/syntax/ungrouped.md) and its `match` stands in some. `| 0 -> a; b` ends the match there, and the message is `Some values match nothing here`. Then the input of a function whose type nothing tells, `unsupported binder` today, the worst message by its total. Give a [reason](../lyren/elaborate/README.md#reasons) to the errors that still have none, most of them type errors |
| [Dependent checker](../lyren/compiler/dependent/) | [Levels, higher kinds and higher ranks](../lyren/compiler/dependent/polymorphism.md), dependent pairs, [sums with induction](../lyren/compiler/dependent/sums.md) and [with paths](../lyren/compiler/dependent/sums.md#sums-with-paths), [paths by points, with an induction that computes along them and closes boxes](../lyren/compiler/dependent/paths.md), [paths between equivalent types](../lyren/compiler/dependent/paths.md#equal-types), which move nothing yet, [sums, products and orders of `nat`](../lyren/compiler/dependent/numbers.md) that compute, [proofs of orders](../lyren/.x/spec/12-kernel.md#proofs-of-orders) and the [faces](../lyren/compiler/dependent/faces.md) of the cubical core. [Opaque](../lyren/compiler/dependent/README.md#opaque-definitions) laws keep a library cheap to check. Another tool can hand over [many units](../lyren/compiler/dependent/requests.md) and get a verdict with its own place for each. Start from the [examples](../lyren/compiler/examples/README.md#dependent-checker) | The [plan for higher sums and univalence](../lyren/compiler/dependent/cubical.md). A check of written usage in the kernel would close a gap of the [trusted base](../lyren/compiler/dependent/trusted.md) ([#12](https://github.com/ubugeeei-prod/lyren/issues/12)) |
| [Tono](../tono/) | Search with laws, induction, [chains of natural facts](../tono/README.md#differences), proofs by [cases](../tono/README.md#cases) and [bounds](../tono/bounds.md) of naturals and integers that divide and multiply. It proves the usual [goals of a program](../tono/goals.md) about indices, slices and overflow from 8 to 64 bits | The [prover](../lyren/prove/README.md) of the next-dialect checker asks it about each index of an array, each divisor, each count of a shift and each conversion to a narrower type. A place without a proof is checked when the program runs, where the row names the failure. A range and the length of a slice have to follow. Such a proof counts only if a [second replay](../lyren/audit/README.md) confirms it, and [suite 73](../tests/compiler/audit/README.md) replays confirmed prover proof frames (request `P` of the settling filter) in the dependent kernel in CI. The kernel checks every proof about [naturals](../tono/kernel.md#naturals-in-the-kernel), also by cases. It has no term for integers (`sort 7`), so the adapter refuses [such proofs](../tono/kernel.md#what-the-kernel-lacks) |
| [Coda](../coda/) | A verifier, an interpreter, a Wasm compiler and passes over a [graph of blocks](../coda/graph/README.md), a [reader of C0 programs](../coda/lift/README.md) and programs for [macOS on aarch64](../coda/arch/aarch64/README.md#programs) and [Linux on x86-64](../coda/arch/x64/README.md) | Any row of the [plan](../coda/optimizations.md) whose step is done. Prove a rule for 32 bits, since the suite tries 8 bits only |
| [Standard library](../lyren/std/) | S0 packages for text, numbers, collections, encodings, checksums and time, and the first [modules of the next dialect](../lyren/std/next/README.md) | Modules of steps 7, 8, 9 and 11 of the [plan](../lyren/std/surface.md#order-of-work) do not touch each other. The [functional library](../lyren/std/functional.md) has its own order |
| [Conformance cases](../lyren/.x/tests/) | The cases that claim a pass, replayed by every stage that they name. A report shows for [each draft rule](../.x/coverage.md#rules-and-their-evidence) the case that it accepts and the one that it rejects | A pending case, or a rule that lacks a side in that report, after checking its intent, see [which dialect to use](../tests/README.md#which-dialect-to-use) |
| [Coverage and mutation tests](../lyren/test/) | `lyr test --coverage` shows the [branches](../lyren/test/coverage.md) of the code under test that no suite takes, and `lyr test --mutate` the [changes](../lyren/test/mutation.md) of it that none notices, in S0 and in the full dialect | Cases for the survivors of a package, such as `lyr test --mutate //std/collections:spec`. Suites in the full dialect that pass as native programs and come to a limit of the [evaluator](../lyren/test/mutation.md#the-full-dialect), which `--coverage` and `--mutate` still refuse. A run of only those cases that take the changed branch, since the slowest suites of `std/regex` need a minute each |
| [Fuzzing](../lyren/fuzz/) | `lyr fuzz lsp_parse\|lsp_check\|fmt_next` on drawn sources, 64 runs per target in CI | More seeds outside CI, a smaller source from a failing one, and the evaluator against the generator as a target |

Ownership, dependent types and effects come first. The
[roadmap](../lyren/.x/roadmap.md) says in which order they are finished and then
used in the tools, and [the ticks](../lyren/.x/tests/finish.md) say what has to
work. One command there counts how far each of the three is. The
[issues](https://github.com/ubugeeei-prod/lyren/issues) hold the other larger
goals. For work outside this table, follow the
[profile-to-test map](../lyren/.x/spec/01-profile.md) to the relevant contract
and examples. [CI coverage](../.x/coverage.md) describes how to read adapter
results.

## Land a change

- CI runs every suite on each push of a pull request in about seven minutes.
  Run the formatter and the suite that covers your change, then push. Only the
  [browser suite](../tests/compiler/browser/README.md#run) waits for the merge.
  If you change a page of the book, start it by hand. A branch without a pull
  request gets no run, and neither does
  [a pull request with a conflict](CONTRIBUTING.md#what-ci-runs).
- Rebase on main right before the merge. A new shard stands at its alphabetical
  place in [shards.txt](../lyren/.x/runner/shards.txt), and no total of cases is
  written down, so two pull requests with new cases seldom meet in a conflict.
  A case that names a rule can move the line of
  [rules with evidence](../.x/coverage.md#rules-and-their-evidence).
- A changed message, offset or listing has other readers. Search for its exact
  text before you push.
