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

1. Read the [setup and trust notes](../README.md#run-workspace-tasks).
   In a trusted checkout run `./x boot`, then `./x std_tests`. Use
   `./x check` for the workspace group. It does not run every corpus adapter.
2. Pick a row below. Check the [open issues](https://github.com/ubugeeei-prod/lyren/issues)
   and recent changes before editing a shared file. Tell collaborators
   which behavior and paths you are taking. Work on a separate row if
   someone already owns the next step.
3. Reproduce the gap before changing expectations. Keep a positive and a
   negative control. Follow the [review guide](CONTRIBUTING.md) and
   [evidence policy](ENGINEERING.md#keep-the-expected-result-independent).
4. Update the affected row in the same change. Record the command, actual
   observation, remaining gap and next unblocked step. Link the issue or
   commit for active work. Keep personal assignments in the coordination
   thread so this page stays useful after a handoff.

## Current handoff

| Order | Work and entry point | Evidence and next step |
| --- | --- | --- |
| Ready | [Literal contract and corpus](../tests/README.md#which-dialect-to-use) | T and N use `:=`. The partial adapter passes 1,077 boundary inputs. The [standard library suite](../lyren/std/spec.lyr) checks all 256 individual octets separately. |
| Done | [Next-dialect checker](../lyren/elaborate/) | The [four-input probe](../tests/corpus/README.md#next-dialect-literal-probe) gives accept, reject, accept, reject. Escape errors are `rejected literal` at the backslash. No suite replays the probe yet, and byte literals are unsupported. |
| Done | [Compiler adapter](../tests/corpus/compiler.lyr) | `compiler next` routes module checks through the parse filter, group filter and checker, reported apart from `lyren check --dependent` in coverage.md. It passes the 256 T rows and the 60 N rows, with no failure. X requires an actual hex observation. |
| 1 | [Integer scalars](../lyren/elaborate/) | The checker reads signed decimal and hex numerals and range checks every type from u8 to i128, as the [judgment replay](../tests/compiler/judgments/README.md#numeral-matrix) pins at each edge. Next, give the [evaluator](../lyren/interpret/) numerals with a point or an exponent and a choice between heads by the new types, whose runs are unsupported. It runs every width from 1 to 65535 within its [limits](../lyren/interpret/operators.md#wide-numbers). The filters go through the [wide compiler](../lyren/bootstrap/c0/core/README.md#units-with-more-tokens), and the [resource report](../.x/coverage.md) lists how much of its limits each one takes. Compute what needs no type in the parse filter and store it as a [node fact](../lyren/elaborate/README.md). |
| Done | [Explicit layout](../lyren/elaborate/) | The checker reads `layout packed t` for a record `t` as a distinct type with no implicit conversion, and `wire_header (...)` constructs one; the [packed shard](../lyren/.x/tests/types/layout/packed.lyr) records 8 cases. The [layout engine](../lyren/compiler/layout/) packs the two fields of `packed (a, b)` with alignment one, places the second field at offset 1 for `uint 8` then `uint 32`, and refuses a C boundary without a binding. `layout c`, `layout (align n)` and packing a non-record remain unsupported. |
| 2 | [Declared sums](../lyren/elaborate/declarations.md) | The checker and the evaluator read sums of at most one parameter whose constructors take nothing, one field or a pair, recursive ones included, as [TYP.MATCH](../lyren/.x/tests/types/matches/sums.lyr) and [TYP.REC](../lyren/.x/tests/types/recursion/) show. Four rules need a decision in the specification first: whether storage that a recursive payload requests may stay out of a signature, which member of a mutual group holds the handle, whether a sum of copyable parts copies, and whether an unreachable arm is an error. Signatures that name `alloc` and `fail`, wider payloads and more parameters come next. |
| Next | [Values at build time](../lyren/elaborate/README.md#values-at-build-time) | `comptime e` and `(n : comptime t)` work for integers, truth values and pure functions: the reference evaluator gives the values between the checks and the run or the generator, as [EFF.STAGE](../lyren/.x/tests/effects/staging/values.lyr) shows. Tables need arrays in every stage, and an index computed by a call needs a round that evaluates before the types that use it. The specification has yet to say how many steps a build may take and which effects it admits. |
| Next | [Standard library](../lyren/std/surface.md) | The plan lists every module with its state and an order of work. A program can import the [modules](../lyren/elaborate/README.md#modules) joined with it. The checker and the evaluator read generic functions such as `map : (a -> b) -> option a -> option b`, so step 1, a generic `option` module, waits only for generic functions in the generator ([#239](https://github.com/ubugeeei-prod/lyren/issues/239)). |
| Parallel | [Draft rules and pairs](../tests/README.md#which-dialect-to-use) | Migrate one R rule or P pair at a time after checking its intent. Keep this work separate from the literal checker. |
| Parallel | [Syntax and editor](../lyren/syntax/) | Check incomplete input and recovery against the [syntax tests](../tests/compiler/syntax/). Coordinate tree image changes with the checker and evaluator. |
| Parallel | [Evaluation](../lyren/interpret/) and [generation](../lyren/generate/) | Start with an accepted source and compare observations. Preserve unsupported cases separately from execution failures. |
| Parallel | [Solver arithmetic](../lyren/.x/spec/13-solver.md#steps-of-linear-arithmetic) | The specification orders six steps. Step 1 runs: [Tono](../tono/README.md#differences) chains any number of natural facts under signature version 6, and the [solver replay](../tests/compiler/solver/) covers it. The kernel adapter rebuilds chains of three facts and none of four. [31 cases](../tests/elaboration/README.md#linear-arithmetic) state the other steps, and no suite reads those yet. Next is step 2, elimination with a divisor. It changes the trusted check, and its rule may still change, so ask the owner before you start. About 4,900 tokens are left in Tono's unit. |
| Next | [Command line](../lyren/build/next.md) | `lyren check --next` and `lyren exec --next` run the checker and the reference evaluator, `lyren test A B --jobs N` runs [targets in lanes](../lyren/test/README.md#several-targets) and `lyren profile` [counts entries](../lyren/compiler/inspect/README.md#session), as `lyren test --profile` does [for a suite](../lyren/test/README.md#function-entries). Neither measures time. No command runs the [generator](../lyren/generate/) yet. On a Mac the first start of each linked suite costs more than the suite, so lanes gain little past eight. Running a suite without a new program would remove that cost |
| Parallel | [Fuzzing](../lyren/fuzz/) | `lyren fuzz lsp_parse\|lsp_check\|fmt_next` runs a filter on drawn sources. CI replays 64 runs from seed 0 per target, a regression check rather than a search, and none has failed. Run more seeds outside CI, keep a failure's saved source as a regression, and add a filter as a target with its oracle. Saved sources are not yet minimized. |

For work outside this slice, follow the [profile-to-test map](../lyren/.x/spec/01-profile.md)
to the relevant contract and examples. [CI coverage](../.x/coverage.md)
describes how to read adapter results. See [Coda](../coda/) for IR and
[Tono](../tono/) for solver work.

## Literal checker acceptance

At the [baseline revision](https://github.com/ubugeeei-prod/lyren/commit/c2b3838)
both `str` probes failed at name resolution and both `string` probes
passed. The checker now accepts `str` and rejects `\x41` in both text
types as `literal`. It also checks a surrogate, an out-of-range scalar
and an unknown escape, and keeps NUL as `\0` or `\u{0}`. The lexer already recognizes quoted spans. Follow
[lex_text](../lyren/syntax/lexer.lyr) through the tree image into
[prelude words](../lyren/elaborate/words.lyr), [types](../lyren/elaborate/types.lyr)
and [expression checking](../lyren/elaborate/expressions.lyr).

- Accept the ordinary control for each type and reject its otherwise
  identical forbidden escape. Preserve the distinction between borrowed
  `str` and owned `string`. Check a valid scalar, NUL, a surrogate,
  malformed source UTF-8 and byte literals as separate cases.
- A missing type, an unsupported parser feature or a failed process must
  never earn a passing rejection. Check the literal rule independently of
  human-readable diagnostics. Do not infer outcomes from corpus IDs.
- Keep the [partial adapter](../tests/corpus/literals.lyr) independent of
  compiler results. The compiler adapter currently invokes a different
  checker. Report each pipeline's results separately.
