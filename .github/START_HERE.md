# Contributing to Lyren

Start with one observable behavior. The [language specification](../lyren/.x/spec/) defines the target; the bootstrap, dependent checker and Lyren checker support different fragments, so a passing reference test does not imply compiler support.

Check [roles and review](CONTRIBUTING.md#roles-and-review) before choosing scope.
Before publishing, check
[authorship and the merge policy](CONTRIBUTING.md#commit-and-merge-policy).
If an agent uses your Git identity, the commit already credits you.
Leave [reproducible decisions](CONTRIBUTING.md#keep-decisions-reproducible)
in the checkout.

For coverage work, follow the [conformance loop](../.agents/skills/lyren-conformance/SKILL.md). For the [progress dashboard](../.x/progress/README.md), run `./x progress` and then `./x tui` or `./x dashboard`. Use `./x dashboard --watch` to follow [`origin/main`](../.x/progress/README.md#follow-main). Add `--github` to the progress or watch command for open issue counts. Coverage counts are recorded claims. Check the replay for what actually ran.

## Choose a workflow

The [project guide](../AGENTS.md#select-the-work) links workflows under `.agents/skills/` for humans and agents. Pick one by task (e.g., `$lyren-frontend` for a literal fix, `$lyren-corpus` to verify the corpus), then use the handoff below for the next unblocked step.

## First session

1. Read [setup and trust notes](../.x/setup.md) (with Nix, use [the root flake](../.x/setup.md#with-nix) to install `lyr` or `./x dev`). In a trusted checkout run `./x boot`, then `./x std_tests`. `./x check` runs the workspace group, not every corpus adapter.
2. Pick a row below after checking open PRs, [open issues](https://github.com/lyren-lang/lyren/issues) and recent commits. Open a draft early so others see your scope; take another row if someone owns the next step.
3. Reproduce the gap with positive and negative controls before changing expectations. Follow the [review guide](CONTRIBUTING.md) and [evidence policy](ENGINEERING.md#keep-the-expected-result-independent).
4. Update the affected row in the same change with command, observation, remaining gap, next unblocked step and linked issue/commit. Keep personal assignments in the coordination thread.

[Goals without an end](GOALS.md) has the long aims, as the speed of native code and the way off S0, each with its next steps.

## Current handoff

- [Project execution](../lyren/build/commands.md#run-a-project-or-a-file) — in a new
  project, compare `lyr run` with `lyr run --interpret`. Both select the same
  target. The [CLI replay](../lyren/build/tests/undeclared/transcript.txt) checks
  E26 on a sibling target with the same root. The [constant sum](../lyren/build/tests/separate_compile.lyr)
  runs in both modes beyond the joined token limit. The evaluator and WASI builds can
  run a [root cut](../lyren/.x/spec/contracts.md#execution-paths) when
  its selected function bodies fit a single tree. Object linking for
  larger programs remains open.

- **Checked machine & poll** — After `./x boot`, `node --test tests/compiler/wasm/poll/{compat,poll,scratch,write}.test.mjs` checks [contended parent waits](../.x/bench/wasm_async.md#contended-parent-waits), [pending calls](../tests/compiler/wasm/poll/retention.mjs), [byte buffer release](../tests/compiler/wasm/poll/scratch.mjs) and transfer of [byte arguments](../lyren/build/web/promises.md#exchange-bytes). A parked parent uses one abort listener with `Atomics.waitAsync` or the [timer fallback](../lyren/build/web/workers.md#supply-a-host). An early release needs none. The memory tests enable GC in child processes. Both hosts [hand off full buffers](../.x/bench/wasm_async.md#handing-off-full-byte-buffers). Short [text](../tests/compiler/wasm/poll/text_inputs.lyr) and [byte](../tests/compiler/wasm/poll/byte_inputs.lyr) inputs release excess space even with a cached name. One [spare reply buffer](../.x/bench/wasm_async.md#input-and-reply-storage-during-a-pause) can survive a pause. Callback lifetime and Worker startup remain pending in [#6388](https://github.com/lyren-lang/lyren/issues/6388).
  `node --test tests/compiler/wasm/poll/{compat,stream,jspi}.test.mjs` checks
  [listener reuse](../.x/bench/wasm_async.md#cancellable-replies) across
  suspensions, including [browser yields and lock retries](../.x/bench/wasm_async.md#browser-yields-and-lock-retries).
  A [stream yield](../.x/bench/wasm_async.md#a-stream-yield-during-a-guest-deadline)
  can overlap a guest timer. The reader keeps one listener across yields.
  The [retention test](../.x/bench/wasm_async.md#repeated-deadlines-on-one-read)
  checks that a pending pull releases old signals after repeated deadlines.
  [Direct reads](../tests/compiler/wasm/poll/read_deadlines.lyr) also reuse
  the pending observer. Wrapped imports still receive a Promise per call.
  The [byte copy comparison](../.x/bench/wasm_async.md#copying-direct-byte-replies)
  and `node --test tests/compiler/wasm/poll/write.test.mjs` check that direct
  reads skip a copy and retries survive a transfer in a wrapper. The tests transfer
  [binary EOF](../lyren/build/web/promises.md#stream-binary-data) and read
  again without reopening the source. Compare larger wrapped replies for
  [#6388](https://github.com/lyren-lang/lyren/issues/6388).
  The snapshot test in `compat.test.mjs` checks that the parent skips
  [large zero gaps](../.x/bench/wasm_async.md#gaps-inside-a-snapshot)
  even within 4 KiB. [Short copies](../.x/bench/wasm_async.md#copying-short-runs)
  use no temporary views for isolated words. The fragmented case in
  `scratch.test.mjs` checks [large index transfers](../.x/bench/wasm_async.md#sending-a-large-index)
  through a message channel. Check startup separately with cold Workers.
  With `tsc` on PATH, `node --test tests/compiler/wasm/poll/types.mjs` checks
  [JSPI options](../lyren/build/web/jspi.md#supply-a-host) with and without
  reachable callbacks. The browser test loads the latter with `run()`.
  The type test also checks [method binding](../lyren/build/web/promises.md#bind-methods-that-use-this)
  for generated hosts and leaves custom hosts free to choose a receiver.
  For [core callbacks](../lyren/build/web/core.md#bind-methods-that-use-this),
  `node --test tests/compiler/wasm/core/js.test.mjs` checks `write` and
  `withSlice` with explicit receivers. Bind methods that rely on an implicit
  receiver too. TypeScript can accept those unbound.
  For [named imports](../tests/compiler/wasm/poll/imports.mjs), run
  `node --test --test-name-pattern='named imports require poll' tests/compiler/wasm/poll/poll.test.mjs`.
  Check the [operation name](../tests/elaboration/refusals/rows/transcript.txt)
  on the synchronous and native paths separately from missing host effects.
- **Mathematical foundations (28 December):** The owner adopted [mathematical foundations](../lyren/.x/spec/48-mathematical-foundations.md): predicative Cubical Type Theory, scoped resizing, explicit axiom admissions, automated subtype proofs and checked nested induction. Homotopy levels, paths over propositions and subset extensionality live in a [library](../lyren/std/proof/README.md#propositions) without a new rule. The checker can [wait for an argument](../lyren/compiler/dependent/implicits.md#inputs-that-wait) to determine a level, [derive `is_prop`](../lyren/compiler/dependent/implicits.md#hypotheses) for functions/pairs ([`fibers.lyr`](../tests/dependent/library/fibers.lyr) compares derived paths with explicit laws), and use [registered evidence](../lyren/compiler/dependent/modules.md#registered-evidence) (family-application [registration](../lyren/compiler/dependent/modules.md#who-may-register-a-proof) belongs to the family or type owner; other modules pass proofs explicitly; `E36` distinguishes missing, ambiguous and cyclic evidence). The [audit](../lyren/compiler/dependent/modules.md#assumption-audits) checks units under both [package policies](../lyren/compiler/dependent/modules.md#package-policies) (`--allow-axioms package`), [`--verify-ledger`](../lyren/compiler/dependent/modules.md#verify-a-saved-ledger) replays it, and each audit [cross-checks direct uses and seals](../lyren/compiler/dependent/trusted.md#cross-checking-dependencies). [Boolean induction](../lyren/compiler/dependent/sums.md#booleans) supports decidable equality; the [first Lyren model](../lyren/compiler/dependent/judgments.md) checks dependent functions, pairs, booleans and based path induction. Run `lyr check --dependent tests/dependent/library/kernel.lyr` and expect E38 for [the wrong result](../tests/dependent/library/wrong_path.lyr). Dimension and face rules remain open. Remaining work: [#4838](https://github.com/lyren-lang/lyren/issues/4838).
- **Laws and open goals.** [Chapter 55](../lyren/.x/spec/55-laws-and-goals.md) requires an explicit link to the law being proved and distinguishes proofs conditional on grants. Implement and replay the [package checks](../lyren/.x/tests/evidence/claims/proofs.lyr). [Open goals](../lyren/.x/spec/55-laws-and-goals.md#open-goals) belong to an editor revision. The parser rejects `?name` as a term.

Observed on 25 December 2026 at `0a8ec7748`. Repeat observations before building on them; check open PRs first (e.g., `gh pr list --search "feat(generate)"`). Each guide lists gaps under *Not yet*.

| Area | Runs on main | Free next step |
| --- | --- | --- |
| [Lyren checker](../lyren/elaborate/) | Type parameters, sums, [recursive records](../lyren/.x/tests/types/layout/functions.lyr), products, options, results, pattern clauses under a signature or with one input determined by [constructors](../lyren/.x/tests/types/clauses/values.lyr), [arrays](../lyren/elaborate/arrays.md), [slices](../lyren/elaborate/slices.md), [vecs](../lyren/elaborate/vecs.md), cells, futures, effect rows, guards, pipelines and closed [modules](../lyren/elaborate/modules.md), with moves, loans and regions. A [polymorphic callback](../lyren/elaborate/declarations.md#polymorphic-inputs) can take `a` or `option a` with a loan for `a`. Calls [omit dictionaries](../lyren/elaborate/dictionaries.md) of one type (`option a` missing). One unit for the [wide compiler](../lyren/bootstrap/c0/core/README.md#units-with-more-tokens): 1,835,007 bytes, 327,678 tokens, 455,000 [instructions](../lyren/bootstrap/b0/README.md#length), nearly all 4,080 functions Coda's [lifter](../coda/lift/README.md) accepts | Review [integer vector operators and shifts](../lyren/.x/spec/35-abi.md#integer-lane-shifts) and [simd.bitmask](../lyren/.x/spec/35-abi.md#packing-a-mask) with the owner. [RUN.LANE.061–066](../lyren/.x/tests/evaluation/lanes/masks.lyr), [RUN.LANE.067–078 and 085](../lyren/.x/tests/evaluation/lanes/bits.lyr) and [suite 75](../tests/compiler/coda/next/lane_cases.txt) cover masks, integer lanes and checked shift counts. Input type determined only by calls (`unsupported binder`, pending [INF.RANK](../lyren/.x/tests/inference/rank/conflicts.lyr)). After `./x boot --jobs 1`, [clause replay](../lyren/.x/tests/reproduce.md) gives `true` in both runs of `TYP.CLAUSE.070`, accepts [TYP.CLAUSE.033](../lyren/.x/tests/types/clauses/types.lyr) and gives `(7, 0)` in both runs of [TYP.CLAUSE.131](../lyren/.x/tests/types/clauses/overloads.lyr). In `x \|> pick flag`, [a later input](../lyren/elaborate/README.md#selecting-a-clause-by-a-later-input) can select the clause ([INF.PIPE.101 and 106](../lyren/.x/tests/inference/pipelines/overloads.lyr)). Next: argument clauses, [untyped recursion](../lyren/elaborate/recursion.md#without-a-signature) over type parameters or with an owner as its result. Tracks [initially empty records](../lyren/elaborate/updates.md#places-without-a-first-value) up to 8 fields ([empty_fields.lyr](../lyren/.x/tests/ownership/places/empty_fields.lyr), [empty_cancel.lyr](../lyren/.x/tests/ownership/places/empty_cancel.lyr)); a 9th field needs >3 bits in [evaluator](../lyren/interpret/empty_places.lyr) and [generated code](../lyren/generate/runtime_vecs.lyr). Loan of [unnamed owner](../lyren/elaborate/loans.md#owners-without-a-name) in closure/task/cell/failure (`unsupported region`/`conflict`). Copying a [capture-free function](../lyren/.x/tests/ownership/pointers/reads.lyr) for a type parameter or `ptr.read` (`unsupported generic`, `MEM.ADDR.025–026`). `mapping t` for [registers](../lyren/elaborate/pointers.md#scalar-accesses). [Lemmas](../lyren/elaborate/propositions.md#lemmas) and [decisions](../lyren/elaborate/propositions.md#decisions) prove call obligations; pending cases in [proofs.lyr](../lyren/.x/tests/evaluation/programs/proofs.lyr) name their needs; an indexed type is step 1 of `RUN.PROG.148` |
| [External bindings](../lyren/elaborate/bindings.md) | The checker takes [views](../lyren/elaborate/bindings.md#borrowed-results), [statuses and owners](../lyren/elaborate/bindings.md#status-results-and-owners), [extents](../lyren/elaborate/bindings.md#raw-results-and-their-extent) and entries of code in a C signature. The [importer](../lyren/headers/README.md) writes the raw binding of a C17 prototype. All of [ABI.LINK](../lyren/.x/tests/abi/link/) passes in the document suite | No generator calls a function with a view, a status, an owner or an entry. `ABI.WEB` passes on the [hosts for JavaScript](../tests/compiler/wasm/plans/README.md), and the one of a core library checks [results in its buffer](../lyren/build/web/core.md#keep-a-result-in-the-host-buffer). `ABI.EDGE` passes, with [flat references](../lyren/elaborate/layouts.md#layouts-of-a-webassembly-module) on WebAssembly. `ABI.DYN` is pending: an [environment](../lyren/.x/tests/README.md#environment-adapters) needs an adapter that runs the host itself |
| [Evaluator](../lyren/interpret/) | Everything the checker accepts except its [gaps](../lyren/interpret/README.md#not-yet). [RUN.UNIT.315–317](../lyren/.x/tests/evaluation/units/passed_places.lyr) (scalar loans in options; request `D` gives `(8, 0)` and `true`), [EFF.FAIL.349–352](../lyren/.x/tests/effects/failure/selected.lyr) (widths via `option` aliases), [MEM.OWN.358–366](../lyren/.x/tests/ownership/owners/temporary_calls.lyr) (temporary-call cleanup), [RUN.PROG.142–144, 314, 375–381](../lyren/.x/tests/evaluation/programs/endings.lyr), [398–403](../lyren/.x/tests/evaluation/programs/duties.lyr), [382–397](../lyren/.x/tests/evaluation/programs/owned_inputs.lyr), [404–415](../lyren/.x/tests/evaluation/programs/owned_paths.lyr), [416–423, 425–429](../lyren/.x/tests/evaluation/programs/required_paths.lyr) (destructors, linear patterns, moves, typed failures, [partial moves](../lyren/elaborate/owned_paths.md#moving-a-field)), [EFF.FAIL.380, 382, 389–391](../lyren/.x/tests/effects/failure/deferred.lyr), [388](../lyren/.x/tests/effects/failure/deferred_work.lyr) ([non-resuming handler cleanup](../lyren/elaborate/results.md#delayed-cleanup)), [RUN.UNIT.331–342](../lyren/.x/tests/evaluation/units/cancellation.lyr) and [803–815](../lyren/.x/tests/evaluation/units/deferred_owners.lyr) (cancellation/resumption/sibling failure), [816–828](../lyren/.x/tests/evaluation/units/boxed_failures.lyr) (boxes across failure/cancellation in mixed joins/races), [829–838](../lyren/.x/tests/evaluation/units/factories.lyr) (destructor transfer after suspending factory returns), [343–357](../lyren/.x/tests/evaluation/units/owned_collections.lyr) ([array/vec cleanup](../lyren/elaborate/owned_paths.md#array-elements), refused push) | Generator still gives `unsupported input` for exclusive scalar loans in options; selectors cannot recover `none`'s type. [Destructors](../lyren/elaborate/declarations.md#destructors) with complex bodies after partial moves or [suspending cleanup](../lyren/elaborate/results.md#delayed-cleanup) ([#3114](https://github.com/lyren-lang/lyren/issues/3114)); unsupported program [handlers](../lyren/elaborate/handlers.md) (e.g., passing a box) |
| [Generator](../lyren/generate/) | Integers of [1–128 bits](../lyren/generate/exact.md), bounded `nat`/`int`, bools, texts, options, [sums](../lyren/generate/sums.md), records, boxes/cells with drops, `f32`/`f64`, arrays/slices, arenas, `attempt`, generics and function values ([stored in sums/records/arrays](../lyren/generate/stored.md)). [lyr build](../lyren/build/commands.md#native-programs) builds native programs. [Core Wasm `--js`](../lyren/build/web/core.md#use-the-generated-module) checks build ID and reuses [numeric slices](../lyren/build/web/core.md#reuse-a-numeric-slice); [raw ABI](../lyren/build/web/core.md#compatibility) stays experimental ([#6667](https://github.com/lyren-lang/lyren/issues/6667)). With Node 24 and [TypeScript](../lyren/build/web/promises.md#test-browser-io), `node --test tests/compiler/wasm/core/*.test.mjs tests/compiler/wasm/poll/types.mjs` checks [separate JS/raw `.d.ts`](../lyren/build/web/poll.md#build-outputs), repeated calls, [`--host-buffer 2621440` / `host_buffer()`](../lyren/build/web/core.md#choose-a-buffer-size) and [`--abi`](../lyren/build/web/core.md#read-the-source-field-map). [Wasm poll](../lyren/build/web/poll.md#choose-a-host) resumes timers and [named Promise imports](../lyren/build/web/promises.md); [Coda](../coda/graph/poll.md#callbacks-on-a-worker-parent) handles timers/immediate replies when no task leaves the parent (`--workers` shrank [timer.lyr](../tests/compiler/wasm/poll/timer.lyr) from 88,555 bytes at `fa43730117` to 14,755 and [future_join.lyr](../tests/compiler/placement/values/future_join.lyr) from 66,034 to 1,774). After boot: `node --test tests/compiler/wasm/poll/poll.test.mjs`, `node tests/compiler/wasm/poll/bench.mjs`, and `node --test --test-concurrency=1 tests/compiler/wasm/poll/*.test.mjs` (3 workers, scope reuse, final value 31, [byte](../lyren/build/web/promises.md#stream-binary-data) and [UTF-8 streams](../lyren/build/web/promises.md#read-a-stream); parent yields every 16 suspensions). Both generated JS and [custom hosts](../lyren/build/web/promises.md#supply-a-host) join in argument order; [host compatibility](../lyren/build/web/poll.md#reuse-a-generated-host) shares drivers. [#6388](https://github.com/lyren-lang/lyren/issues/6388) review ([host tests](../lyren/build/web/poll.md#check-the-examples), [timings](../.x/bench/wasm_async.md)) awaits decisions on keeping initial callbacks and 30 s Worker startup timeout. [Worker builds](../lyren/build/web/workers.md) share plain mutexes. [Components job](../lyren/build/web/promises.md#test-browser-io) checks Chromium, Firefox and WebKit (HTTP reads, [70,001-byte writable stream](../lyren/build/web/promises.md#write-a-stream), cancellation). Owned captures stay local. [Suite 41](../tests/compiler/placement/) checks short images/tables and misaligned node offsets | Storage for unbounded [`nat`/`int`](../lyren/elaborate/exact.md). Loans of a record owning a box; functions with an owner in sums/records/arrays. [Raw pointer addresses](../lyren/generate/lowering.md) (`ptr t` is the value reached, `MEM.ADDR.003`). Functions >25 steps (depth limit) |
| [Shared owners](../lyren/elaborate/sharing.md) | [`spawn`](../lyren/.x/spec/29-concurrency.md#spawning-a-task) replaces `fork` in `env.core.task`; [words_task.lyr](../tests/cli/units/words_task.lyr) returns 42 on `--interpret` and `--native`. Checker tracks [worker transfer](../lyren/.x/tests/ownership/sharing/workers.lyr) and [guards across waits](../lyren/.x/tests/ownership/sharing/transfers.lyr). Evaluator runs [strong/weak counts](../lyren/.x/tests/ownership/sharing/counts.lyr) and [payload views](../lyren/.x/tests/ownership/sharing/views.lyr) (atomic cell / [mutex](../lyren/.x/tests/ownership/sharing/guards.lyr) in `arc`). [Native workers](../lyren/generate/counts.md#workers) share counts across direct captures (one box or nested `arc`). [Destructors](../lyren/.x/tests/ownership/sharing/cleanup.lyr) run on last strong release or refused request; checker tracks `log` on strong transfers ([count_logs.lyr](../tests/compiler/program/count_logs.lyr), [count_cancel.lyr](../tests/compiler/program/count_cancel.lyr)). Local [races](../lyren/.x/tests/ownership/sharing/races.lyr), [joins](../lyren/.x/tests/ownership/sharing/joins.lyr) ([contents](../lyren/.x/tests/ownership/sharing/contents.lyr)) and [attempts](../lyren/.x/tests/ownership/sharing/attempts.lyr) release/preserve handles properly. [Native mutexes](../lyren/generate/counts.md#local-mutexes) move cells/handles, release guards and poison on failure; workers share [plain mutexes](../lyren/generate/counts.md#shared-mutexes) by [loan](../tests/compiler/program/mutex_tasks.lyr) or [`arc`](../tests/compiler/program/shared_mutex.lyr). [Recovery](../lyren/elaborate/mutexes.md#recovery) keeps the lock and [publishes](../tests/compiler/program/mutex_repair.lyr); [rwlocks](../lyren/elaborate/mutexes.md#reader-writer-locks) allow [concurrent readers / exclusive writers](../tests/compiler/program/rw_tasks.lyr). [Schedule search](../tests/compiler/schedules/README.md) tests all shared-access orders and [proofs](../lyren/generate/counts.md#what-confirms-the-workers) cover any worker count; waits have [no limit](../tests/compiler/schedules/patient.lyr) and end if a holder [exits](../tests/compiler/schedules/stopped.lyr) or the [parent traps](../lyren/generate/counts.md#a-holder-that-ends) | Deeper ownership, destructor effects beyond `log`, shared atomic cells, parking waiters (now sleep [1 ms at a time](../lyren/generate/counts.md#shared-mutexes)), other systems in schedule search, [borrowed payload reads](../lyren/elaborate/mutexes.md#not-yet) ([#3111](https://github.com/lyren-lang/lyren/issues/3111)) |
| [Modules in S0](../lyren/modules/) | `next_module` writes ≤32-bit numbers, bools, tuples, records, sums, options and results as S0. [Suite 67](../tests/compiler/modules/) checks [one and two failures](../lyren/modules/README.md#two-failures) of private functions, nested handlers and selective `attempt` ([RUN.PROG.301–302](../lyren/.x/tests/evaluation/programs/requests.lyr)) | Non-tail `?` failure propagation, anonymous sums `(t \| e)` for single `attempt` over two failures, failures across the public border |
| [Values at build time](../lyren/elaborate/stages.md) | `comptime e` and `(n : comptime t)` for ints, bools, texts, options, results, sums, records, arrays and pure functions ([EFF.STAGE](../lyren/.x/tests/effects/staging/values.lyr)). After `./x boot`, [native replay](../lyren/.x/tests/README.md) of [EFF.STAGE.059, 083](../lyren/.x/tests/effects/staging/composed.lyr) gives `107` and `(20, 12)` for returned clauses under shadowing; [captured maker locals](../lyren/.x/tests/effects/staging/captures.lyr) run natively | Captured text or `none` typed only by the checker (e.g., `let s := name n;`), unsupported in [clause literals](../lyren/generate/stored.md#from-the-build); non-`f32`/`f64` floats natively; loop-filled tables; call-computed indices (needs pre-type evaluation). [Full profile](../lyren/.x/spec/52-comptime.md) also needs unmarked computed arguments, confined storage and a per-demand meter; [ordered charges](../lyren/.x/tests/models.md#build-work-model) run on traces |
| [Syntax](../lyren/syntax/) and [editor](../lyren/lsp/) | Lossless trees with recovery, both formatters, diagnostics, hover, definitions and references | Normalized names (`é` composed vs decomposed, [#77](https://github.com/lyren-lang/lyren/issues/77)); partial-order operator declarations; rename and scope completion ([#18](https://github.com/lyren-lang/lyren/issues/18)) |
| [Debugger](../lyren/cli/dap.md) | `lyr dap` supports [conditional breakpoints](../lyren/cli/dap.md#conditions), stepping, the call stack and [expandable locals](../lyren/cli/dap.md#inspect-a-value) in the evaluator ([recorded sessions](../tests/tooling/debugger/README.md)); `lyr editor setup` [registers it](../lyren/editors/README.md#debugging) in Neovim, Helix, Emacs and VS Code | Log points, `stepBack`, native line numbers ([not yet](../lyren/cli/dap.md#not-yet)) |
| [Compile errors](../qy/error/README.md) | [Round 21](../qy/error/history.md#round-21-30-december-2026) compared all 33 messages; only `bitwise_or` changed (reporting `N2` alone raised its score from 18 to 24) | Check `/ fail bounds` advice for guards with fallback clauses; add [reasons](../lyren/elaborate/README.md#reasons) to remaining errors (mostly type errors) |
| [Dependent checker](../lyren/compiler/dependent/) | [Levels, higher kinds/ranks](../lyren/compiler/dependent/polymorphism.md), dependent pairs, [sums with induction](../lyren/compiler/dependent/sums.md) ([nested](../lyren/compiler/dependent/sums.md#nested-types), [with paths](../lyren/compiler/dependent/sums.md#sums-with-paths) at [all levels](../lyren/.x/tests/evidence/sums/levels.lyr)), [paths](../lyren/compiler/dependent/paths.md) and [equivalent types](../lyren/compiler/dependent/paths.md#equal-types), computing [`nat` arithmetic/orders](../lyren/compiler/dependent/numbers.md), [implicit indices](../lyren/compiler/dependent/implicits.md) of the form `d*n+k` or `d*n*n+k`, [order proofs](../lyren/.x/spec/12-kernel.md#proofs-of-orders), [proof search by `omega`, `simp` and `grind`](../lyren/compiler/dependent/search.md), [clauses with patterns, `match` and recursion](../lyren/compiler/dependent/matches.md), [effectful functions](../lyren/compiler/dependent/rows.md), [cubical faces](../lyren/compiler/dependent/faces.md), [opaque definitions](../lyren/compiler/dependent/README.md#opaque-definitions), [multi-unit requests](../lyren/compiler/dependent/requests.md) ([examples](../lyren/compiler/examples/README.md#dependent-checker)) | [Higher sums and univalence plan](../lyren/compiler/dependent/cubical.md). [Suite 92](../tests/compiler/evidence/indices.lyr) covers 10,626 products and exact natural roots including zero. It recovers the square of a sum of 21 calls from its fourth power ([#8682](https://github.com/lyren-lang/lyren/pull/8682)). [Theorems](../tests/compiler/evidence/path_theorems.lyr) check and export uniqueness and composition of left adjoints together through `free_at` ([#8637](https://github.com/lyren-lang/lyren/issues/8637)). [Nested types](../lyren/compiler/dependent/sums.md#nested-types) can occur in [older sums with nested types](../lyren/.x/tests/evidence/sums/layers.lyr). [Nested paths](../lyren/.x/tests/evidence/sums/nested_paths.lyr) can use [pairs of inputs and projections](../lyren/.x/tests/evidence/sums/nested_ends.lyr) and [points applied to points](../lyren/.x/tests/evidence/sums/composed_ends.lyr). A path can also use [a point with a nested input](../lyren/.x/tests/evidence/sums/payload_paths.lyr) in its own group or [build the input](../lyren/.x/tests/evidence/sums/fresh_ends.lyr), as in `node nil = leaf`. Both this spelling and `path leaf (node nil)` infer the [point parameters](../lyren/.x/tests/evidence/sums/implicit_ends.lyr) for an unindexed sum. A [variable tail](../lyren/.x/tests/evidence/sums/tail_ends.lyr) supplies its hypothesis at each use, even in `node (cons (node xs, xs))`. This works in [a copied tree](../lyren/.x/tests/evidence/sums/copied_ends.lyr) too. A [square in a copy](../lyren/.x/tests/evidence/sums/copied_squares.lyr) takes both path hypotheses in order. Kernel checks [lexical lookups/multipliers](../tests/compiler/evidence/usages.md#lexical-scope-and-nested-multipliers), [source demand](../lyren/compiler/dependent/trusted.md#source-demand), [normal form](../lyren/.x/spec/12-kernel.md#usage-in-a-normal-form), [bindings/visits](../tests/compiler/evidence/usages.md#bindings-and-visits), [active scope/call args](../tests/compiler/evidence/usages.md#active-scope-and-call-arguments), [inferred erasure](../tests/compiler/evidence/usages.md#inferred-erasure), [written quantities](../tests/compiler/evidence/usages.md#written-quantities), [symbolic substitution](../tests/compiler/evidence/usages.md#symbolic-substitution), [argument bindings](../tests/compiler/evidence/usages.md#argument-bindings), [binder renaming](../tests/compiler/evidence/usages.md#renaming-under-a-binder) (suite 20), [comparing two binders](../tests/compiler/evidence/usages.md#comparing-two-binders) and [fresh key](../tests/compiler/evidence/usages.md#a-variable-from-outside), and [function eta](../tests/compiler/evidence/usages.md#function-eta); other visits stay in the [trusted base](../lyren/compiler/dependent/trusted.md#what-the-kernel-cannot-see) ([#12](https://github.com/lyren-lang/lyren/issues/12)) |
| [Tono](../tono/) | Search with laws, induction, [natural chains](../tono/README.md#differences), [cases](../tono/README.md#cases) and [bounds](../tono/bounds.md) for 8–64-bit [program goals](../tono/goals.md) (indices, slices, overflow) | [Prover](../lyren/prove/README.md) queries Tono for array indices, divisors, shift counts and narrowing; unproven sites use runtime checks. Slice ranges/lengths must follow. Proofs require a [second replay](../lyren/audit/README.md); [suite 73](../tests/compiler/audit/README.md) replays confirmed prover frames (request `P`) in the kernel in CI. Kernel checks [natural](../tono/kernel.md#naturals-in-the-kernel) and [integer](../tono/kernel.md#integers-in-the-kernel) proofs including cases, but lacks [cases >8 bits](../tono/kernel.md#what-the-kernel-lacks) and connectives other than `or` |
| [Coda](../coda/) | Verifier, interpreter with [threads and race detection](../coda/graph/threads.md), [device mappings](../coda/graph/wire.md#device-mappings) that [each pass keeps](../coda/graph/wire.md#in-the-passes) and whose [replies](../coda/graph/wire.md#in-the-interpreter) a request states, with accesses in programs for a [board](../coda/graph/wire.md#on-a-board), Wasm compiler, [SPIR-V compiler](../coda/spirv/README.md) for structured maps over typed buffers, [graph passes](../coda/graph/README.md), [offset cancellation](../tests/compiler/coda/graph/modules/offsets.coda) in `fold`, [C0 lifter](../coda/lift/README.md), native programs for [macOS aarch64](../coda/arch/aarch64/README.md#programs) and [Linux x86-64](../coda/arch/x64/README.md), [components](../coda/component/README.md) (`lyr build --world` [commands.md](../lyren/build/commands.md#components)), and Lyren [WASI commands](../lyren/build/wasm.md#lyren) with [files](../lyren/build/wasm.md#files) in all 3 profiles | Tools use [Wire v2](../coda/graph/wire.md) ([trees](../coda/graph/roots.md)), the only format since [phase 5](../coda/.x/spec/roadmap.md#4-phased-migration-plan); `verify`, `coda_dis`, `coda_asm` (ASCII names) and `evaluate` support [owned memory](../coda/graph/owned.md) and [`lower`](../coda/ownership/README.md) removes it ([dis](../coda/graph/dis.md), [asm](../coda/graph/asm.md)). macOS and [Linux x86-64](../coda/graph/threads.md#in-a-program-for-linux) start [threads](../coda/system/README.md#threads); [`wait`/`wake`](../coda/graph/threads.md#sleep) on macOS and [other targets' threads](../coda/graph/threads.md#the-other-tools) remain open. SPIR-V: [compute dispatch](../lyren/std/shader/compute.md), [kernel cases](../tests/compiler/coda/graph/kernels.txt) ([#7078](https://github.com/lyren-lang/lyren/pull/7078)), [binary32 arithmetic](../coda/spirv/README.md#binary32-arithmetic) ([#7175](https://github.com/lyren-lang/lyren/pull/7175), suite 3, MoltenVK and SwiftShader), [structured control flow](../coda/spirv/README.md#structured-control-flow), [value facts](../coda/spirv/facts.lyr), [grid dispatch](../lyren/std/shader/grid.md) ([affine distances](../coda/spirv/README.md#independence)), [cooperative kernels](../coda/spirv/teams.md) ([row schedules](../coda/spirv/teams.md#row-schedules), [typed GPU dispatch](../lyren/std/shader/teams.md#offload-an-ordinary-loop)), [fixed array indices](../lyren/coda/README.md#fixed-array-indices), [polynomial sums](../coda/graph/reduction.md#polynomial-sums) through degree 5 (suite 52: [sum/product](../coda/graph/reduction.md#two-accumulators-and-products) at 128 trips takes 25 Wasm steps; products/pairs still need CPU lowering), POSIX Vulkan host ([repeated calls](../lyren/std/shader/teams.md#repeated-calls), [alternating kernels](../lyren/std/shader/teams.md#alternating-kernels)). Also open: [plan rows](../coda/optimizations.md), component results/options/lists/records and `.config.lyr` world targets, WASI 0.2 [connections](../lyren/build/wasm.md#connections), [workers](../lyren/generate/turns.md#tasks-on-other-workers) for all 3 command kinds, and [interval](../coda/graph/bounds.md) / block-rule proofs (word rules have [all-width proofs](../coda/rules/README.md); only signed shifts proved for intervals) |
| [Standard library](../lyren/std/) | [Standard modules](../lyren/std/modules.md) and packages with S0 callers. Run `./x boot` after the source move, then `./x std_tests` and `./x library_tests`. [Packed sets and sequences](../lyren/std/succinct.md) have [prefix and range checks](../tests/stdlib/succinct/). Record fields still allow direct edits to an index. [Autograd](../lyren/std/autograd/README.md) differentiates `f32` matrices with portable, SIMD and [Apple Accelerate](../lyren/std/autograd/README.md#apple-accelerate) kernels, and [replays a training step](../lyren/std/autograd/README.md#replay) on the CPU or on [Metal](../lyren/std/linalg/README.md#metal). [Sample tests](../lyren/std/sample.md#every-row) run every row within a limit and shrink by [two numbers at once](../lyren/std/sample.md#two-numbers-at-once) | Independent steps 7, 8, 9, 11 of the [plan](../lyren/std/surface.md#order-of-work); [core order](../lyren/std/core.md#where-to-pick-up) ([`net.url`](../lyren/std/url.md) has `parse`, `join` and `resolve`); [functional library](../lyren/std/functional.md) |
| [Conformance cases](../lyren/.x/tests/) | Passing cases replayed by every named stage. [Numeral cases](../lyren/.x/tests/inference/application/numerals.lyr) pass (`INF.APP.038` -> `true`, `INF.APP.042` -> `(8, true)`). Report shows accepted/rejected evidence per [draft rule](../.x/coverage.md#rules-and-their-evidence) | Pending cases or one-sided rules in the report after checking intent ([which dialect to use](../tests/README.md#which-dialect-to-use)) |
| [Coverage and mutation tests](../lyren/test/) | `lyr test --coverage` ([branches](../lyren/test/coverage.md)) and `lyr test --mutate` ([mutations](../lyren/test/mutation.md)) in S0 and Lyren. With [`seeds=4` / `--seeds=4`](../lyren/std/flags/spec.lyr), `lyr test --mutate //std/flags:spec` has 0 survivors and 0 missed branches | Cases for package survivors; Lyren suites hitting [evaluator limits](../lyren/test/mutation.md#lyren) still refused by `--mutate`; running only cases hitting a changed branch (`std/regex` slowest suites take 10–20 s) |
| [Fuzzing](../lyren/fuzz/) | `lyr fuzz lsp_parse\|lsp_check\|fmt_next` and `native` on owned-memory programs, 64 runs/target in CI | More seeds outside CI, more [native shapes](../lyren/fuzz/README.md#not-yet) |

### Recent implementation notes

#### Checker, recursion, and loops
- [RUN.UNIT.705–707](../lyren/.x/tests/evaluation/units/other_fields.lyr)
  cover [nominal fields](../lyren/generate/owners.md#fields-that-move) across
  cancellation, refill and failure. Compare the nested futures with
  [direct Coda](../tests/compiler/coda/next/capture_turns.txt).
- [Recursive group filter](../lyren/elaborate/recursion.md) indexes size-change graphs by caller/callee and merges matching-endpoint lists; [suite 43](../tests/compiler/recursion/) hits `limit calls@75624` after 96 rings of 10 two-input functions (check first call site in 2-function loops and 1–4-input limits when reordering meetings).
- [Loop back edges](../lyren/elaborate/updates.md#loop-headers) join separately from exits: replay [MEM.PLACE.231–242](../lyren/.x/tests/ownership/places/iterations.lyr), [243–257, 276–281](../lyren/.x/tests/ownership/places/iteration_states.lyr) ([native loops](../lyren/generate/parts.md#loop-states), 250–252 cancel/suspend on both engines), [258–275](../lyren/.x/tests/ownership/places/iteration_loans.lyr), [282–289](../lyren/.x/tests/ownership/places/iteration_turns.lyr) ([loop turns](../lyren/generate/turns.md#loop-parts)), and [290–299](../lyren/.x/tests/ownership/places/iteration_parts.lyr) ([suspended tuples/attempts](../lyren/interpret/ownership.md#turns-of-tasks); 297 closes new handle first, 298–299 end under `let _ := with (attempt u8);`).
- [Published field moves](../lyren/elaborate/owned_paths.md#published-field-moves)
  cover joined and [split](../lyren/coda/split/README.md#ownership)
  Lyren targets, including generic records and client reuse over
  private edits ([#10563](https://github.com/lyren-lang/lyren/issues/10563)).
  Run `./x cli_tests` on Linux for the split versions of
  [MEM.PLACE.441–443](../lyren/.x/tests/ownership/places/grants.lyr)
  in [mixed.lyr](../lyren/build/tests/mixed.lyr). The [client](../lyren/build/tests/grants/app/owned.lyr)
  can pass an option, a fresh payload or a named payload to `enter`.
  Before `enter`, cancellation or failure drops only the payload, even
  with a move to another name after a pause. Once the stream owns it,
  cancellation closes the stream first. After the buffer moves out, the
  payload drops first on all three exits.
  [Grouped calls](../lyren/elaborate/lent_owners.lyr) such as `(enter) p`,
  `p |> (enter)` and `p |> (enter {a := payload})` share this plan.
  Compare [borrowing before a pause](../tests/soundness/ownership/destructor_generic_callee_twin.lyr)
  with [moving twice](../tests/soundness/ownership/destructor_generic_callee.lyr).
  The same test covers `(enter) (payload (u32 1))` and
  `some (payload (u32 1)) |> (enter)`. Compare
  [moving a temporary](../tests/soundness/ownership/destructor_fresh_loan_twin.lyr)
  with [letting a loan escape](../tests/soundness/ownership/destructor_fresh_loan.lyr).
  For `keep : a -> a`, compare
  [binding the result](../tests/soundness/ownership/destructor_generic_destination_twin.lyr)
  with [returning it from main](../tests/soundness/ownership/destructor_generic_destination.lyr).
  `returned_buffer` in the package test covers both `a -> a` and
  `payload -> payload`. It cancels before entry, inside `keep`, after
  return and after the stream takes the returned owner.
  [RUN.FUT.001–006](../lyren/.x/tests/evaluation/futures/records.lyr)
  follow a record through capture, a call and the result of a future.
- [Nested fields in destructors](../lyren/elaborate/owned_paths.md#moving-a-field)
  follow [chapter 26](../lyren/.x/spec/26-destruction.md#the-checked-interface).
  After `./x boot`, [replay](../lyren/.x/tests/reproduce.md)
  [RUN.PROG.985–999](../lyren/.x/tests/evaluation/programs/nested_fields.lyr).
  A use of `pair.file` keeps `pair` live and permits moving `pair.buffer`.
  For a shared step and pause after a decision, replay
  [MEM.PLACE.412–419](../lyren/.x/tests/ownership/places/branch_fields.lyr)
  and [420–429](../lyren/.x/tests/ownership/places/iteration_fields.lyr).
  In 425 the buffer moves before the pause and is restored before `next`.
  [MEM.PLACE.430–440](../lyren/.x/tests/ownership/places/conditional_fields.lyr)
  extend 999 with a shared pause after an explicit drop or a field move.
  In 436 the loop exits at once and the old file must close only once.
  In 988 the move of the parent must still fail at the move. Imported
  permissions remain separate (#10563).
- Task suites: [RUN.UNIT.220](../lyren/.x/tests/evaluation/units/child_turns.lyr), [431–442](../lyren/.x/tests/evaluation/units/nested_turns.lyr), [453–461](../lyren/.x/tests/evaluation/units/task_races.lyr), [512–521, 643–648](../lyren/.x/tests/evaluation/units/task_results.lyr), [753–759](../lyren/.x/tests/evaluation/units/other_fields.lyr) ([disjoint field captures](../lyren/elaborate/owned_paths.md#fields-in-futures-and-closures)), [839–853](../lyren/.x/tests/evaluation/units/future_owners.lyr) (delivered and unclaimed owners), [854–872](../lyren/.x/tests/evaluation/units/future_captures.lyr) (ownership before and after capture), [873–890](../lyren/.x/tests/evaluation/units/returned_inputs.lyr) (inputs returned across suspensions), [891–905](../lyren/.x/tests/evaluation/units/deferred_turns.lyr) (turns inside deferred work), [906–920](../lyren/.x/tests/evaluation/units/cleanup_failures.lyr) (failures during cancellation), [921–936](../lyren/.x/tests/evaluation/units/cleanup_turns.lyr) (failures across cleanup turns), [718–733](../lyren/.x/tests/evaluation/units/cleanup_payloads.lyr) (owned cleanup errors), [737–750](../lyren/.x/tests/evaluation/units/wide_cleanup.lyr) (up to 14 scalar words in a nominal error, #8725), [558–568](../lyren/.x/tests/evaluation/units/timer_cleanup.lyr) (timer waits before publication, #8721), [953–968](../lyren/.x/tests/evaluation/units/return_bindings.lyr) (returns across bindings), [969–984](../lyren/.x/tests/evaluation/units/call_chains.lyr) (forwarded inputs), [985–999](../lyren/.x/tests/evaluation/units/task_cleanup.lyr) (task cleanup failures), [EFF.TASK.920–923](../lyren/.x/tests/effects/tasks/tail_drops.lyr) (tail drops), [924–938](../lyren/.x/tests/effects/tasks/cleanup_errors.lyr) (nominal errors), [939–947](../lyren/.x/tests/effects/tasks/transfer_turns.lyr) (suspended transfers), [948–961](../lyren/.x/tests/effects/tasks/cleanup_await.lyr) (await in deferred work), [962–975](../lyren/.x/tests/effects/tasks/cleanup_locals.lyr) (locals in deferred work), [976–991](../lyren/.x/tests/effects/tasks/early_transfers.lyr) (early transfers), [992–999](../lyren/.x/tests/effects/tasks/nested_transfers.lyr) (transfers after nested registration), [462–472](../lyren/.x/tests/evaluation/units/task_turns.lyr), [522–534](../lyren/.x/tests/evaluation/units/task_paths.lyr), [539–557, 649](../lyren/.x/tests/evaluation/units/task_handles.lyr) (17 independent races), [593–616](../lyren/.x/tests/evaluation/units/group_values.lyr), [MEM.SHARE.614–620, 625–633](../lyren/generate/turns.md#returned-groups), [634–635](../lyren/.x/tests/ownership/sharing/races.lyr), [RUN.UNIT.473–479](../lyren/.x/tests/evaluation/units/operand_turns.lyr) (`RUN.UNIT.176` gives 5), and mixed groups 480–506 ([turns](../lyren/.x/tests/evaluation/units/turns.lyr), [scopes](../lyren/.x/tests/evaluation/units/scopes.lyr), [futures](../lyren/.x/tests/evaluation/units/futures.lyr)).
- Handler suites: [EFF.HANDLE.859–866, 884–885](../lyren/.x/tests/effects/handlers/meetings.lyr), [867–876](../lyren/.x/tests/effects/handlers/answers.lyr), [877–883](../lyren/.x/tests/effects/handlers/requests.lyr) ([shared copyable inputs](../lyren/elaborate/handlers.md#turns-of-a-clause)), [886–894](../lyren/.x/tests/effects/handlers/owned.lyr), [895–906](../lyren/.x/tests/effects/handlers/replacements.lyr), [907–915](../lyren/.x/tests/effects/handlers/handoffs.lyr), [916–924](../lyren/.x/tests/effects/handlers/chains.lyr), and [925–938](../lyren/.x/tests/effects/handlers/pending.lyr) (keeps the committed box across a pending replacement or answer; a payload with owners still needs its original binding at every pause).

#### Checker names, loans, indices, and libraries

- [Request cookies](../lyren/std/http.md#request-cookies) keep duplicate
  names and join repeated fields in order. Run `lyr exec --native tests/stdlib/http/cookies.lyr`
  for parsing and lookup. Writing Set-Cookie attributes remains separate.
- [Checker local names](../lyren/elaborate/limits.md#local-names) index by spelling (suite 43 checks collisions, binding 512, caller hiding).
- Expected exclusive loans reach grouped call prefixes and typed local functions ([MEM.PLACE.046–047](../lyren/.x/tests/ownership/places/temporaries.lyr) and [controls](../lyren/.x/tests/ownership/places/call_results.lyr) give `(6, 6)` after `./x boot --jobs 1`; inferred locals still need a loan marker for the generator).
- The [evaluator](../lyren/interpret/ownership.md) keeps owners lent into options/results/letters ([RUN.UNIT.318–329](../lyren/.x/tests/evaluation/units/lent_owners.lyr), control `327`).
- Both generator filters use [checked index arithmetic](../lyren/generate/arrays.md#lengths-that-a-call-finds) ([suite 41](../tests/compiler/placement/lists/index.txt), [TYP.INDEX.047, 056–058](../lyren/.x/tests/types/indices/explicit.lyr) in [replay](../lyren/.x/tests/reproduce.md); arrays in tuples/options/boxes/`ref` excluded).
- Settling request `I` shows [use/binder indices](../lyren/elaborate/indices.md#reading-the-index-of-a-use); with checker `M`, `J` adds [argument equations](../lyren/elaborate/indices.md#reading-the-argument-equations); `K`+`J` shows [which argument fixed an index](../lyren/elaborate/indices.md#which-argument-fixed-the-index) and [matrix dimensions](../lyren/elaborate/indices.md#matrix-dimensions).
- [`hex.lyr`](../lyren/std/num/words/hex.lyr) returns `option u4` ([literal_hex](../tests/compiler/placement/values/literal_hex.lyr)); [reactive library](../lyren/std/reactive/README.md#checked-transitions) runs via `lyr test //std/web:client_spec`.

- [Numeric HTTP parameters](../lyren/std/http.md#requests) bind a
  `u32` in a path pattern. Run `lyr exec --native tests/stdlib/http/parameters.lyr`
  for mixed captures and decimal bounds after URL decoding.

#### Generator, bootstrap, syntax, and S0 modules
- [Growable vecs](../lyren/generate/vecs.md#runtime) keep 16 bytes beside
  the header in generated programs. With `lyr build --generator 16`,
  [inline_vecs](../tests/compiler/program/inline_vecs.lyr) reads 128,000 rows
  twice. Compare wider rows in the [SQLite benchmark](../lyren/std/sqlite/README.md)
  to measure the first move to a separate buffer.
- [Generator local names](../lyren/generate/limits.md#local-names) bound searches by last bucket push (suite 41 [runs_names](../tests/compiler/placement/runs.md)); [C0 module linker](../lyren/bootstrap/c0/core/modules.lyr) resumes at last name alias ([suite 65](../tests/compiler/native/)).
- [Literal decoder](../lyren/syntax/literals.md#fragments) copies unchanged UTF-8 runs ([literal tests](../tests/compiler/syntax/literals.md)).
- The [source trimmer](../lyren/build/trim/main.lyr) builds through the new driver in each boot. The [binder cases](../tests/compiler/binder/input.lyr) check the installed filter across 65,535-byte chunks. See the [build order](../lyren/build/README.md#building-the-source-trimmer) and [scanner](../lyren/build/trim/trim.lyr).
- [S0 module writer](../lyren/modules/README.md#local-field-updates) lowers checked refinements and local/multi-arm match record updates (`//driver:plan`, [visits.lyr](../lyren/build/visits/visits.lyr), [matches.txt](../tests/compiler/modules/cases/matches.txt), [guards.md](../lyren/generate/guards.md), [public border](../lyren/modules/README.md#public-record-updates) `(update := p,)`, suite 67).

#### Next-to-Coda lowering (`lyren/coda/`)
- [Inlined calls](../lyren/coda/inlined.lyr) restore the caller's known callees
  on return. In [inlined_callees](../tests/compiler/coda/next/fail_value_programs.txt)
  two closures from the same body call different targets and give 1 and 5.
- [Stored functions](../tests/elaboration/stored/transcript.txt) in the [CLI replay](../.x/cli_tests.lyr)
  give 21 for a partial application of a record field in Coda and the evaluator.
  `--generator 256` still reports N38. The [frame limit
  pair](../tests/cli/units/transcript.txt) gives 7 twice in Coda and reaches
  N39 only on the larger generator input. Next, lower that field in the
  generator and check the [comparison list](../tests/compiler/soundness/evaluated.txt).
- Names, switches, and columns: [output.lyr](../lyren/coda/output.lyr) (`fn_slots` in [`programs.txt`](../tests/compiler/coda/next/programs.txt), 9-digit boundary; 507-function [`pairs.lyr`](../tests/compiler/coda/next/pairs.lyr)), [match_cases.lyr](../lyren/coda/match_cases.lyr) (`switch_keys` in [`union_programs.txt`](../tests/compiler/coda/next/union_programs.txt)), [columns.lyr](../lyren/coda/columns.lyr) (`fail_columns` in [`failure_programs.txt`](../tests/compiler/coda/next/failure_programs.txt), `ref_columns` in [`ref_programs.txt`](../tests/compiler/coda/next/ref_programs.txt)), and [value_lists.lyr](../lyren/coda/value_lists.lyr) (`gathered_parts`).
- Records, types, and marks: [adts.lyr](../lyren/coda/adts.lyr) (`bound_fields`, `projection_words` in [`float_programs.txt`](../tests/compiler/coda/next/float_programs.txt)), [types.lyr](../lyren/coda/types.lyr) (`fixed_words`, `callback_width` `u128` in [`refusals.txt`](../tests/compiler/coda/next/refusals.txt)), and [marked.lyr](../lyren/elaborate/marked.lyr) (`inst_marks` in [`instance_programs.txt`](../tests/compiler/coda/next/instance_programs.txt), `marked_loan` in [`values.txt`](../tests/compiler/modules/cases/values.txt)).
- Frames, instances, and pools: [frame_graph.lyr](../lyren/coda/frame_graph.lyr) & [frame_scan.lyr](../lyren/coda/frame_scan.lyr) ([suite 75](../tests/compiler/coda/next/README.md): 512-function chain, 4 live frames, `linked_ring`/`linked_turns` in [`instance_programs.txt`](../tests/compiler/coda/next/instance_programs.txt)), [instances.lyr](../lyren/coda/instances.lyr) & [README.md](../lyren/coda/README.md#files) (`inst_layout`), and [data.lyr](../lyren/coda/data.lyr) (`str_data_slots` in [`string_programs.txt`](../tests/compiler/coda/next/string_programs.txt)).
- Refs, closures, and Wire v2: [ref_plan.lyr](../lyren/coda/ref_plan.lyr) & [refs.lyr](../lyren/coda/refs.lyr) (`ref_visits`, 254-spaced buckets, `ref_domains`/`ref_prefix`/`ref_alternate` `tail_ref`, [closure_emit](../lyren/coda/closure_emit.lyr) `ref_dispatch` 32/64-bit, `ref_frame` 20 inputs, `ref_signatures` 8 KiB / 32-bit hash collision), [wire2.lyr](../lyren/coda/wire2.lyr) (`wire_constants`), [wire2_tables.lyr](../lyren/coda/wire2_tables.lyr) (`wire_prefixes`, `wire_order`), [owner_cycles.lyr](../lyren/coda/owner_cycles.lyr) (`kept_inner_box` in [`entry_refusals.lyr`](../tests/compiler/coda/next/entry_refusals.lyr)), [closures.lyr](../lyren/coda/closures.lyr) (`fn_targets` in [`closure_programs.txt`](../tests/compiler/coda/next/closure_programs.txt), `ref_registry`), [captures.lyr](../lyren/coda/captures.lyr) (`inst_captures`), [dispatch.lyr](../lyren/coda/dispatch.lyr) (`fn_candidates`), and [direct native staged `u64`](../lyren/coda/README.md).
- After rebasing on `42fd0ade0f`, [the direct WASI lowerer](../lyren/coda/lower.commands.lyr)
  has 81,677 instructions free in `./x room`. The [joined dials](../tests/compiler/wasm/commands/redial.lyr)
  take 11,792 bytes with WASI 0.2 and 9,961 with 0.3. Calling them through
  [async helpers](../tests/compiler/wasm/command/helper_dials.lyr) gives identical bytes.
  The [nested winner](../tests/compiler/wasm/command/joined_winner.lyr) takes 11,389
  and 9,397 bytes. Check the [poll list](../coda/component/glue/sync_poll.wat)
  with `node --test --test-name-pattern='polls finite deadlines' tests/compiler/wasm/command/host.test.mjs`.
  See [command sizes](../lyren/build/wasm.md#connections) for
  current measurements. Earlier measurements below predate this rebase.
- WASI [task groups](../lyren/coda/command.md) now pass through
  [tuple helpers](../tests/compiler/wasm/command/wrapped_group.lyr) that can
  [reorder owners](../tests/compiler/wasm/command/wrapped_owners.lyr).
  [Two dials](../tests/compiler/wasm/command/wrapped_dials.lyr) with a timeout
  message returned from a nested block emit the same bytes as the
  [literal tuple](../tests/compiler/wasm/command/owned_dials.lyr)
  on Preview 2 (12,306) and Preview 3 (10,475). After `./x boot`, run
  `node --test tests/compiler/wasm/command/host.test.mjs`. A helper can
  [use a copied delay](../tests/compiler/wasm/command/dependent_group.lyr)
  and [lend text](../tests/compiler/wasm/command/borrowed_group.lyr) before
  returning them. If a result field fails, drop the partial tuple before
  the [remaining arguments](../tests/compiler/wasm/command/kept_owner.lyr).
  [Both dials](../tests/compiler/wasm/command/reserved.lyr) wait for the
  delay returned by `announce` in the second field of `prepare`. The
  components take 12,105 bytes on Preview 2 and 9,857 on Preview 3.
  These sizes include the effects of text interpolation. Callbacks that
  can raise `oom` still run inside the join. Check the
  [saved race](../tests/compiler/wasm/command/composed.lyr) with
  `--test-name-pattern='joins a race of dials'`.
  [Literal DNS names](../tests/compiler/wasm/command/dial_ports.lyr)
  skip the numeric probe even through a loan of a local string.
  [Known addresses](../tests/compiler/wasm/command/literal_peers.lyr)
  pass directly to the host after the port check. Packing IPv4 and IPv6
  at compile time keeps four dials with retries at 10,662 and 8,928 bytes.
  The [IPv6 example](../tests/compiler/wasm/commands/ipv6.lyr) imports neither
  IPv4 nor DNS. The [IPv4 writer](../tests/compiler/wasm/command/writers.lyr)
  needs no IPv6. [Ports](../tests/compiler/wasm/commands/ports.lyr) exercises the
  shared parser above eight calls.
  In rounds, [joined dials](../tests/compiler/wasm/command/round_dials.lyr)
  retain binary addresses across waits. Literal DNS names skip the
  address parser (13,100 and 11,247 bytes). Check the
  [port](../tests/compiler/wasm/command/round_ports.lyr) before DNS.
  [Block results](../tests/compiler/wasm/command/peers.mjs) keep the
  logs in each child before its lookup (13,189 and 11,336 bytes).
  With two distinct IPv4 literals the join imports neither DNS nor IPv6
  (11,451 and 9,735 bytes). Run
  `--test-name-pattern='block results|fixed IPv4 peers in rounds'`.
  [Spawned dials with comptime names](../tests/compiler/wasm/command/round_constants.lyr)
  also skip parsing (13,718 and 11,865 bytes). Run
  `--test-name-pattern='comptime DNS'` to check both retries.
  [Captured loans](../tests/compiler/wasm/command/round_locals.lyr) keep
  separate DNS names even when one binding hides the other (13,818 and
  11,965 bytes). With [one IPv6 address](../tests/compiler/wasm/command/round_peers.lyr)
  the pair takes 14,436 and 12,583 bytes. Run
  `--test-name-pattern='captured DNS name|reassigned hosts'` for both
  pairs and the [mutable case](../tests/compiler/wasm/command/round_changed.lyr).
  Moving [300 bindings](../tests/compiler/wasm/command/peers.mjs) across
  main leaves the component unchanged (13,910 and 12,057 bytes).
  [Nested loans](../tests/compiler/wasm/command/round_fields.lyr) retain the
  discarded field's effect (13,890 and 12,037 bytes). An
  [owned tuple](../tests/compiler/wasm/command/round_targets.lyr) matches the
  IPv6 pair above. Moving a [saved tuple](../tests/compiler/wasm/command/round_saved.lyr)
  preserves both numeric addresses without DNS (12,614 and 10,898 bytes).
  Run `--test-name-pattern='saved tuple'` for moves, loans and reassignment.
  [Moving the pair 300 times](../tests/compiler/wasm/command/peers.mjs)
  before destructuring leaves the component byte-identical. So does moving
  the two fields in turn 150 times each. The
  [DNS case](../tests/compiler/wasm/command/round_moved.lyr) drops both
  inner owners before `after` (14,079 and 12,226 bytes). Run
  `--test-name-pattern='300 (alternating )?moves|before its sibling'`.
  [Start IPv6 first](../tests/compiler/wasm/command/round_numeric.lyr)
  beside a choice of DNS names (14,554 and 12,701 bytes).
  A [generic helper](../tests/compiler/wasm/command/round_instance.lyr)
  shares the fixed address across instances (15,112 and 13,259 bytes
  for one instance). A [match](../tests/compiler/wasm/command/peers.mjs)
  between IPv4 and IPv6 needs no DNS (12,694 and 10,978 bytes).
  A direct join with nested IPv4 choices takes 9,031 and 7,297 bytes.
  Run `--test-name-pattern='chosen|match arms|generic instances'`.
  With a [choice of IPv6 or DNS](../tests/compiler/wasm/command/round_hosts.lyr)
  the two dials share the retry loop and skip the parser (13,983 and
  12,130 bytes). A [direct join](../tests/compiler/wasm/command/peers.mjs)
  that logs the chosen arm once takes 10,949 and 9,078 bytes. Run
  `--test-name-pattern='mixed address|mixed peer|mixed choices'` to check
  both forms and the limit on shared addresses.
  With [eight packed IPv4 peers and one DNS name](../tests/compiler/wasm/command/peers.mjs)
  the join takes 14,091 and 12,238 bytes. Nine DNS names before a single
  address take 13,991 and 12,138 bytes. Run
  `--test-name-pattern='packed IPv4|match arms|distinct addresses'`
  for duplicates and both sides of the packing limit.
  Two [lists of nine IPv4 addresses](../tests/compiler/wasm/command/peers.mjs)
  with malformed fallbacks take 9,192 and 7,458 bytes in a direct join,
  12,091 and 10,372 in rounds. With seven addresses and DNS beside eight
  addresses and a malformed name, the sizes are 11,047 and 9,176 bytes
  directly, 14,764 and 12,911 in rounds. Run
  `--test-name-pattern='wide IPv4|wide choices'` for interleaved retries,
  rejected peers and sharing the full parser with IPv6.
  With a [DNS name after nine IPv4 addresses](../tests/compiler/wasm/command/peers.mjs)
  on each side, a direct join takes 11,112 and 9,241 bytes, or 14,221
  and 12,368 in rounds. With five addresses on each side, only the
  combined table overflows (10,859 and 8,988 directly, 13,989 and 12,136
  in rounds). Adding `01.2.3.4` to either list of nine keeps DNS label
  checks in 11,306 and 9,435 bytes directly, 14,407 and 12,554 in rounds.
  Run `--test-name-pattern='DNS beside wide|late malformed'` for retries
  through IPv6, cancellation and rejected alternatives on either side.
  With [nine rejected spellings and a DNS name](../tests/compiler/wasm/command/peers.mjs)
  on each side, the join checks labels and skips the local address probe.
  It takes 10,892 and 9,021 bytes directly, 14,035 and 12,182 in rounds.
  Run `--test-name-pattern='validated DNS|after nine rejections|shares validation'`
  to cover DNS retries, a late IPv4 address and a sibling with a local list.
  A [nested match after nine IPv4 addresses](../tests/compiler/wasm/command/peer_attempts.mjs)
  can still avoid DNS and IPv6 imports (9,088 and 7,354 bytes directly,
  11,987 and 10,268 in rounds). With a DNS fallback the same pair retries
  in 11,151 and 9,280 bytes directly, 14,293 and 12,440 in rounds.
  Run `--test-name-pattern='nested (IPv4|DNS|IPv6)|saved peer match|nested match limit'`
  to check repeated bindings and DNS at and beyond 32 nested matches.
  Run `--test-name-pattern='(128|192|256) IPv4 choices'` to select the last
  address and check that a clock reading matching only in its low word
  still takes the DNS path. With 256 consecutive keys per child, a
  [wide switch](../lyren/coda/match_cases.lyr) stays within the
  [1,024-block limit](../lyren/coda/builder.lyr). The join takes 21,904 and
  20,033 bytes directly, 25,000 and 23,147 in rounds. The 192-key example
  starts with 4,294,967,297 to exercise the sequential path and the
  [cycle check](../lyren/coda/wire2_code.lyr) on a long chain.
  A [choice of IPv4 or malformed names](../tests/compiler/wasm/command/peers.mjs)
  needs no DNS (9,215 and 7,481 bytes in a direct join, 12,393 and 10,677
  in rounds). Run `--test-name-pattern='malformed'` to check port precedence,
  the ninth alternative and a DNS reply beside a rejected peer.
  For [temporary names](../tests/compiler/wasm/command/round_temporaries.lyr)
  the two dials take 15,530 and 13,677 bytes. A
  [comptime port](../tests/compiler/wasm/command/staged_dial.lyr)
  with borrowed names takes 12,434 and 10,578 bytes. Run
  `--test-name-pattern='temporary host'` to check retries and cancellation.
  A [lookup](../tests/compiler/wasm/command/round_lookup.lyr) or a
  [dial](../tests/compiler/wasm/command/round_timeout.lyr) can lose to a
  timer in the round that delivers the reply. Run
  `--test-name-pattern='in rounds'` for these cases and two clients
  [exchanging bytes](../tests/compiler/wasm/command/round_exchange.lyr)
  after 31 refusals each.
  After a DNS retry, [two spawned writers](../tests/compiler/wasm/command/round_writers.lyr)
  can share the same stream. Each writer keeps its own byte count across a
  pending flush. The components take 15,129 and 13,276 bytes. Run
  `--test-name-pattern='each pending flush'` to check the bytes sent
  through the Preview 2 socket and poll adapters.
  [Ten calls to one peer](../tests/compiler/wasm/command/repeated_peers.lyr)
  share one retry loop in 8,000 and 6,266 bytes. Run
  `--test-name-pattern='repeated literal peers'` to check that a final
  IPv6 address after nine IPv4 calls still reaches the right host.
  [A dial before a join](../tests/compiler/wasm/command/before_join.lyr)
  can inline even when a saved child and an inline child both call
  the same host. The second child also retries a DNS result over IPv6.
  [Awaiting the saved join in a tuple](../tests/compiler/wasm/command/tuple_dials.lyr)
  or a [call argument](../tests/compiler/wasm/command/argument_dials.lyr)
  emits the same 11,480 and 9,393 bytes. A
  [block inside some](../tests/compiler/wasm/command/option_dials.lyr)
  takes 11,492 and 9,405 bytes. A
  [record containing an array](../tests/compiler/wasm/command/report_dials.lyr)
  keeps the dial in the first field ahead of both DNS lookups in the next.
  It takes 12,127 and 10,040 bytes. Run
  `--test-name-pattern='before a join|starts the race|block inside some'`
  to check the dial order and cleanup when a
  [field](../tests/compiler/wasm/command/tuple_await.lyr),
  [argument](../tests/compiler/wasm/command/argument_await.lyr) or
  [block](../tests/compiler/wasm/command/block_await.lyr) fails.
  A [child wrapping a join](../tests/compiler/wasm/command/child_dials.lyr)
  in `some` takes 11,114 and 9,027 bytes. A
  [delayed child](../tests/compiler/wasm/command/child_limit.lyr) keeps the
  outer deadline through DNS and both TCP attempts in 11,226 and 9,139 bytes.
  Run `--test-name-pattern='child wrapping'` to check both cases and a
  [timer-only race](../tests/compiler/wasm/command/child_timer.lyr).
  A [match on each dial](../tests/compiler/wasm/command/matched_dials.lyr)
  now takes the same path as binding each result first. The commands
  shrink from 26,320 and 24,258 bytes to 9,373 and 7,286. Run
  `--test-name-pattern='matches both dial retries'` for out-of-order
  success, a refused retry and an empty reply.
  When the [dials](../tests/compiler/wasm/command/branch_dials.lyr) occur
  in the second arm of each match, the join now builds in 10,855 and 8,768
  bytes. The two children can skip both lookups, start one, or retry both.
  A [dial in the first arm](../tests/compiler/wasm/command/branch_limit.lyr)
  observes both enclosing deadlines (9,928 and 7,841 bytes).
  Run `--test-name-pattern='selected arm'` for both commands.
  A [question mark](../tests/compiler/wasm/command/checked_dials.lyr)
  on each dial skips the failed child's delay while its sibling retries.
  The commands take 10,877 and 8,790 bytes. A
  [call in an argument](../tests/compiler/wasm/command/dial_inputs.lyr) takes
  9,449 and 7,362 bytes. Both pairs match separate bindings byte for byte.
  A [timeout](../tests/compiler/wasm/command/checked_limit.lyr) at the last
  retry wins before `?` can propagate the refusal (9,888 and 7,801 bytes).
  Run `--test-name-pattern='checks each dial|joins dials inside|expires before'`.
  In [text holes](../tests/compiler/wasm/command/interpolated_dials.lyr) the
  join keeps the first number in each label through retries. It shrinks from
  29,584 and 27,522 bytes to 11,937 and 9,859. A
  [deadline](../tests/compiler/wasm/command/interpolated_limit.lyr) still wins
  at expiry (10,941 and 8,863 bytes). Run `--test-name-pattern='text hole'`.
  [Saving the dials](../tests/compiler/wasm/command/saved_holes.lyr) in
  reverse order before the join gives the same sizes. The
  [saved timeout](../tests/compiler/wasm/command/saved_hole_limit.lyr) matches
  the inline command byte for byte. The same test filter also checks two
  [saved races](../tests/compiler/wasm/command/hole_await.lyr) in one label.
  Only the first starts before the sibling timer wakes.
  A [synchronous child](../tests/compiler/wasm/command/ready_join.lyr)
  logs once and keeps its label while its sibling retries two dials.
  The commands shrink from 28,640 and 26,578 bytes to 11,034 and 9,178.
  A [ready winner](../tests/compiler/wasm/command/ready_race.lyr) can skip
  DNS, cancel a pending lookup or forget a connection. If DNS returns an
  error immediately, the first child finishes before its ready sibling.
  The two commands take 9,209 and 7,338 bytes. If the first child always
  wins, [later waits](../tests/compiler/wasm/command/skipped_waits.lyr)
  need no sockets or clocks. The commands shrink from 10,344 and 8,257
  bytes to 1,144 and 1,347. Run
  `--test-name-pattern='a ready sibling|skipped_waits'`.
  A [ready child](../tests/compiler/wasm/command/ready_timer.lyr) between
  timers logs once through early and late wakes. A
  [ready winner](../tests/compiler/wasm/command/ready_winner.lyr) avoids
  sleep in either position. Across previews 1, 2 and 3 the join takes
  1,050, 1,734 and 1,650 bytes and the races take 894, 1,600 and 1,516.
  Run `--test-name-pattern='a ready child|waits repeatedly without'`.
  [Losing children](../tests/compiler/wasm/command/losing_captures.lyr)
  release owned captures before the caller resumes. A child may never
  start or may park before or after moving the value. A loan stays
  with the caller. Run `--test-name-pattern='losing children'` for the
  drop order. The commands take 1,467, 2,089 and 2,005 bytes.
  A [failed racer](../tests/compiler/wasm/command/failed_race.lyr) can
  raise immediately or after a timer. The caller waits for a cancelled
  sibling's defer to resume and finish. A
  [failed join](../tests/compiler/wasm/command/failed_join.lyr) drops a
  completed result and selects the first ready error in argument order.
  The race takes 1,939, 2,306 and 2,222 bytes across previews 1, 2 and 3.
  The join takes 1,732, 2,389 and 2,305. A
  [failed timer](../tests/compiler/wasm/command/failed_dial.lyr) cancels
  DNS or either connection attempt before the caller catches the error
  (9,906 and 7,819 bytes on previews 2 and 3). Run
  `--test-name-pattern='a failed racer|a failed join|drains retries'`.
  With [one attempt around a join](../tests/compiler/wasm/command/failed_pair.lyr),
  a refused retry cancels the other lookup or dial. Both defers finish
  before the parent sees the error. The commands take 10,871 and 8,799
  bytes, down from 28,938 and 26,876 with the generator. Run
  `--test-name-pattern='cancels a joined dial'`.
  An [inner failure](../tests/compiler/wasm/command/inner_failure.lyr)
  caught inside a child drains the nested group and preserves the outer
  sibling's deadline (1,426, 2,048 and 1,964 bytes). In an
  [inner join](../tests/compiler/wasm/command/inner_pair.lyr), an empty
  DNS answer or a refused retry withdraws the other pending request
  (10,711 and 8,624 bytes). Run `--test-name-pattern='inner failure'`.
  When a [failed join](../tests/compiler/wasm/command/draining_failure.lyr)
  waits in cleanup, check the deadline before resuming the child that
  catches the failure. A [timed dial](../tests/compiler/wasm/command/draining_limit.lyr)
  can reach another deadline in its defer. Skip the inner timer's body
  if the outer deadline has passed. The join takes 11,305 and 9,072 bytes
  and the dial takes 10,228 and 7,980. Run
  `--test-name-pattern='checks the deadline after'`.
  A [leading timer](../tests/compiler/wasm/command/leading_limit.lyr)
  can also win while a failed join drains. Its owned error drops once
  on either side of expiry. The commands take 10,888 and 8,655 bytes.
  Run `--test-name-pattern='a leading deadline'`.
  A [two-step timer](../tests/compiler/wasm/command/leading_log.lyr)
  can wake during the same cleanup. Poll it before reporting the error.
  Its first wake leaves the attempt live and its second wins the race
  (11,772 and 9,539 bytes). Run `--test-name-pattern='polls a leading timer'`.
  A [nested winner](../tests/compiler/wasm/command/leading_winner.lyr)
  can also lose its string to the outer timer while the other dial drains
  (12,902 and 10,669 bytes). The same filter runs both cases.
  When the [timer fails in a join](../tests/compiler/wasm/command/joined_winner.lyr),
  each completed callback leaves a distinct owner. If the race chose a winner,
  drop the loser before the failure and the winner before the caller resumes.
  Run `--test-name-pattern='nested winner on joined failure'` (11,465 and 9,232 bytes).
  An [attempt in the child](../tests/compiler/wasm/command/attempt_dials.lyr)
  catches a failure after both retries. The two commands match the separate
  binding at 10,069 and 7,982 bytes. Run
  `--test-name-pattern='failure after dial retries'` for both outcomes.
  For [`first.await?`](../tests/compiler/wasm/command/try_dials.lyr), a
  refusal skips the next delay and cancels the other lookup or connection.
  Run `--test-name-pattern='winning dial error'` to check both paths.
  The commands take 10,978 and 8,891 bytes, as with a separate binding.
  A [losing dial](../tests/compiler/wasm/command/deferred_dials.lyr) runs
  synchronous defers in reverse order with its local drops. A
  [timed dial](../tests/compiler/wasm/command/deferred_limit.lyr) runs them
  once even if both deadlines expire. Run
  `--test-name-pattern='unwinds (the losing|a timed) dial'` to check both.
  The commands take 11,281 and 9,194 bytes for the race, 9,940 and 7,853
  for the timers. A [defer](../tests/compiler/wasm/command/draining_dials.lyr)
  can wait twice even when its sibling wins during the first delay. The
  command takes 11,922 and 9,689 bytes. When a deadline cancels
  [both children](../tests/compiler/wasm/command/draining_pair.lyr), release
  every DNS and connection wait before blocking on either defer. The
  commands take 12,269 and 10,036 bytes. Run
  `--test-name-pattern='waits for (both )?dial cleanup'` to check both.
  A [timer](../tests/compiler/wasm/command/draining_join.lyr) can close
  inside a join even when neither dial needs the allocation failure path.
  Run `--test-name-pattern='cleanup in a dial join'` to check both sides
  of the deadline. The commands take 11,748 and 9,500 bytes.
  A [yield](../tests/compiler/wasm/command/turn_limit.lyr) beside a dial
  join polls once without blocking (11,348 and 9,261 bytes). Check
  `--test-name-pattern='yields during dial cleanup|gives a dial join one turn'`
  for a retry winning during cleanup and a pending lookup losing the race.
  A [child attempt](../tests/compiler/wasm/command/caught_cleanup.lyr) keeps
  a cleanup error through inner defers and drops it before outer defers.
  A [deadline](../tests/compiler/wasm/command/caught_limit.lyr) still wins
  a tie with the last retry. Run
  `--test-name-pattern='catches a dial cleanup failure|bounds a dial catching cleanup'`.
  The commands take 12,438 and 10,205 bytes for the race, 8,999 and 6,912
  for the nested deadlines.
  The [checker](../lyren/elaborate/results.md) restricts suspending defers to
  turns and timers. Escaping failures during cancellation remain open.
  In an [arithmetic expression](../tests/compiler/wasm/command/operand_dials.lyr),
  the left operand finishes its delay before DNS starts. A refusal skips
  the last operand. Run `--test-name-pattern='dial operands'` for both
  orders of completion. At 10,989 and 8,902 bytes the commands match the
  separate bindings.
  A [guard](../tests/compiler/wasm/command/guarded_dials.lyr) can skip the
  race entirely. Run `--test-name-pattern='guarded dial race'` to check
  that a late wake starts no DNS request and that `||` skips the fallback
  delay after a positive answer. The commands take 11,083 and 8,996 bytes.
  In a [pipeline](../tests/compiler/wasm/command/piped_dials.lyr), the
  left side finishes both retries before the next input starts its timer.
  The command matches the separate binding at 11,308 and 9,221 bytes.
  A [named child](../tests/compiler/wasm/command/nested_dials.lyr) in an
  inner join matches the inline form at 11,509 and 9,422 bytes.
  [Matching the inner race](../tests/compiler/wasm/command/nested_limit.lyr)
  takes 11,595 and 9,508 bytes. Run
  `--test-name-pattern='named child inside|cached option'` to check that a
  [saved option](../tests/compiler/wasm/command/cached_limit.lyr) wins at
  expiry and a tied DNS reply starts no new connection.
  [Float 128 and DNS](../tests/compiler/wasm/command/quad_dials.lyr) use
  separate helper masks. Run `--test-name-pattern='fma after DNS'` to check
  both arms of `match both.await` after a retry. Only the subject can
  resume the saved join here. The components take 13,333 and 11,249 bytes.
  [Literal dials](../tests/compiler/wasm/command/literal_retry.lyr)
  retry once on error 22, even after a wait. A timer cancels the current
  attempt. The join and race take 9,611 and 7,658 bytes respectively.
  [Local retries](../tests/compiler/wasm/command/local_dials.lyr) after
  error 22 can wait on the same address again without importing DNS.
  Run `--test-name-pattern='retries local addresses'` to check that
  reusing event 7 for IPv6 never wakes IPv4 on event 41. The host
  sends 100 early wakes while both retries are pending.
  The four joined calls take 10,601 and 8,648 bytes respectively.
  A [timer racing a join](../tests/compiler/wasm/command/retry_timer.lyr)
  can cancel either a local retry or the next address from DNS. Both
  attempts at the local address share one wait. The components take
  11,058 and 8,971 bytes respectively.
  With [computed names](../tests/compiler/wasm/command/computed_retries.lyr),
  parse each input once. Only a local address can repeat on error 22,
  even if DNS returns one address immediately. The components take
  13,058 and 10,986 bytes respectively.
  [Malformed names](../tests/compiler/wasm/command/invalid_dials.lyr)
  need neither sockets nor clocks. All three calls finish on the first
  poll in 3,225 and 3,428 bytes, including the port and callback arguments.
  [Out-of-range ports](../tests/compiler/wasm/command/bad_ports.lyr)
  still evaluate a computed name once. The four calls take 4,052 and
  4,264 bytes without any network or clock imports.
  [Standalone calls](../tests/compiler/wasm/command/rejected_calls.lyr)
  also evaluate all arguments before rejecting a literal name or port.
  They take 2,379 and 2,582 bytes without sockets or clocks. Check
  [escaped names](../tests/compiler/wasm/command/sequential.lyr) after decoding.
  A [rejected dial](../tests/compiler/wasm/command/rejected_race.lyr)
  cancels a pending lookup when it wins a race. A join keeps the lookup
  and releases its answer.
  [Compute frame addresses](../lyren/coda/socket_spill.lyr) before dispatch.
  Reuse a value or its last reload when every path to a use passes through
  it. In [exchange](../tests/compiler/wasm/command/exchange.lyr) both clients
  [try 32 addresses](../tests/compiler/wasm/command/exchange.mjs) from mixed
  IPv4 and IPv6 lists before exchanging bytes. Each list occupies 544 bytes.
  The frame shrank from 1,448 to 1,336 bytes. The components take 13,228
  and 11,156 bytes respectively.
  [Two joined connections](../tests/compiler/wasm/commands/redial.lyr) take 12,247 bytes
  on Preview 2 and 10,175 on Preview 3, byte for byte the same through
  [async helpers](../tests/compiler/wasm/command/helper_dials.lyr) that own
  or borrow their arguments. Each dial checks its port before submitting
  the name. The [port test](../tests/compiler/wasm/command/dial_ports.lyr)
  skips 65,536 and retries 65,535 over IPv6 after an IPv4 refusal.
  It takes 10,857 and 8,770 bytes respectively.
  [Six dials across a nested join](../tests/compiler/wasm/command/reuse_dials.lyr)
  need four simultaneous lists. Each dial tries all 32 addresses in the
  [host test](../tests/compiler/wasm/command/exchange.mjs). Either outer
  sibling can finish last. Check the paired keys and the lone third key.
  Keep two outer queries pending while the inner calls reuse event 22.
  Sharing lists and event slots between successive calls and packing keys
  shrink the frame from 3,624 to 2,496 bytes. The components take 14,477
  bytes on Preview 2 and 12,390 on Preview 3.
  Without a timer or timeout the [outer join](../lyren/coda/socket_waits.lyr)
  passes the maximum signed 64-bit deadline to the host, even while
  the inner join waits.
  Only a child that can set a timer needs a
  [deadline slot](../lyren/coda/socket_cancel.lyr). In
  [between_dials](../tests/compiler/wasm/command/between_dials.lyr),
  neither DNS lookup inherits the deadline of the timer between them.
  An early wake leaves a lookup parked until its event or deadline. Check
  `--test-name-pattern='losers of each nested race'` for cancellation
  after unrelated wakes. Run `--test-name-pattern='late DNS'` for 100
  unrelated wakes before three timed lookups expire.
  [A timed dial](../tests/compiler/wasm/command/timed_dial.lyr) retries
  the next address and waits in the callback. Both the dial and its
  enclosing join have deadlines. Run `--test-name-pattern='dial deadline'`
  to check which one wins and that the stream closes once. During the
  second attempt, 100 early wakes must make no extra `tcp_connected` or
  `tcp_wait` calls. The components take 11,507 bytes on Preview 2 and
  9,420 on Preview 3. With the same failure effects, sharing the retry
  loop and waiting for the right event save 74 bytes per profile here
  and 336 for six dials. The literal join and race cost 57 bytes more.
  Dials without a lookup slot compare their own event numbers with
  one copy of the last event returned to the outer join.
  For both timer orders, add `--test-name-pattern='clears a timer'`
  after `node --test` in the command above.
  [A dial after a timed lookup](../tests/compiler/wasm/command/after_lookup.lyr)
  reuses the event slot whether the first query finished, timed out or
  delivered its reply at the deadline. Run with
  `--test-name-pattern='dials after a timed lookup'` to check all three.
  [Two public DNS queries](../tests/compiler/wasm/command/addresses.lyr)
  return in source order even if the host answers the second one first.
  [Cancellation](../lyren/coda/socket_cancel.lyr) uses the same handle as
  the normal return. Release even an immediate answer. The components
  take 12,731 bytes on Preview 2 and 14,685 on Preview 3.
  [DNS and TCP together](../tests/compiler/wasm/command/resolved.lyr)
  share submission and reply handling in 11,363 and 9,291 bytes respectively.
  The [test host](../tests/compiler/wasm/command/exchange.mjs) reuses a DNS
  event number for TCP while the other lookup waits for its IPv6 list.
  The next registration returns zero for an immediate poll, then the
  same connection waits on a new event. Only that event can resume it.
  To isolate this case, add `--test-name-pattern='joins DNS and TCP'`
  after `node --test` in the command above.
  Both profiles must return 32 addresses without padding the final group.
  To check retries on Wasmtime, use a scratch copy of `resolved.lyr`.
  Give both calls a name that resolves to both loopbacks and choose an
  unused port. A literal `localhost` takes the local path. Run with
  `-S inherit-network,allow-ip-name-lookup` and expect `err refused`.
  Listen only on the second address at that port and expect `ok 7` and EOF.
  [Computed names at the length limits](../tests/compiler/wasm/command/name_limits.lyr)
  reach the host at 1 and 254 bytes. Empty names and 255-byte names fail locally.
  [Four computed names](../tests/compiler/wasm/command/computed_lookup.lyr)
  mix local and remote answers under a deadline in 15,089 and 13,011 bytes.
  [Three local lookups](../tests/compiler/wasm/command/local_join.lyr)
  finish on their first poll without importing clocks or sockets
  (2,298 and 2,516 bytes).
  [Runtime names](../tests/compiler/wasm/command/lookup.lyr) share the
  label check for complete names and prefixes of `localhost`.
  `123.localhost.` resolves locally and `notlocalhost.` goes to the host.
  [Copy and lookup](../tests/compiler/wasm/command/copy_lookup.lyr)
  exercises file identity and DNS in one component. The copy rejects
  two names for one file and a read after the lookup still sees the source.
  [Both command drivers](../.x/wasi/README.md) run
  [copy.txt](../tests/compiler/wasm/commands/copy.txt) across all three WASI profiles.
  A directory source, even behind a link, leaves the target untouched.
  [Native Coda](../tests/compiler/coda/next/tree_programs.txt) reads back
  the previous contents after error 21.
  [Computed delays](../tests/compiler/wasm/command/computed_group.lyr) with
  nested waits and [local bindings](../tests/compiler/wasm/command/sequenced_group.lyr)
  match the inline programs byte for byte in all three profiles. So do
  [repeated views and units](../tests/compiler/wasm/command/repeated_label.lyr).
  [Creating a string](../tests/compiler/wasm/command/fresh_group.lyr) in a block
  handles failure before and after the field is ready.
  [A string argument](../tests/compiler/wasm/command/local_group.lyr) moves
  through two local bindings into the result. The test runs 7,001 iterations.
  [Interpolation](../tests/compiler/wasm/command/interpolated_group.lyr)
  waits for both holes in order before starting the race. The components
  take 3,070 and 2,993 bytes.
  A field can borrow a string before a later one takes it. Keep
  [`new_sibling`](../tests/compiler/coda/next/timer_refusals.txt) and the
  [lifted fallback](../tests/compiler/wasm/command/lifted.lyr) distinct
  ([#6815](https://github.com/lyren-lang/lyren/issues/6815)).

#### Coda Wire v2, Wasm, machine, and lifter
- Lifting the optimizer with ordered word folds used 4,090 names on Mac.
  [Checked readers](../coda/lift/README.md#wire-v2) with embedded index
  arithmetic bring it to 4,073. The graph has room for 8,192. After
  `./x boot --jobs 1`, check the
  [suite 62 boundary cases](../tests/compiler/coda/lift/README.md#boundary-cases)
  and lift the bound optimizer with `MRP8192` and `RP8192` before adding
  more helpers. Recheck the Linux tool sizes as the graph grows.
- Wire v2 & restore: [x86-64 lowerer](../coda/arch/x64/README.md#registers) uses 32-bit moves for `i32` ([suite 69](../tests/compiler/coda/linux/README.md#mistakes)); [Wire v2](../coda/graph/wire.md#the-way-back) ([suite 86](../tests/compiler/coda/wire/sink.txt), [wire_cells](../coda/graph/wire_cells.lyr) [`wrapped.txt`](../tests/compiler/coda/wire/wrapped.txt), [wire.lyr](../coda/graph/wire.lyr) [suite 85](../tests/compiler/coda/wire/README.md), [wire_order](../coda/graph/wire_order.lyr), [wire_layout](../coda/graph/wire_layout.lyr) `seek` pair, [wire_gather](../coda/graph/wire_gather.lyr), [wire_bodies](../coda/graph/wire_bodies.lyr) [`cycle_flags`](../tests/compiler/coda/graph/modules/cycle_flags.coda), [`function_places`](../tests/compiler/coda/graph/modules/function_places.coda)); [work.lyr](../coda/graph/work.lyr) ([suite 52 `priced.lyr`](../tests/compiler/coda/graph/priced.lyr)); post-verify [table restore](../coda/graph/restore.lyr) for [Wasm](../coda/graph/wasm.lyr) and [native](../coda/machine/revisit.lyr) ([suite 55](../tests/compiler/coda/machine/README.md#spots), [suite 83](../tests/compiler/coda/component/calls.txt)).
- Wasm emission: [Wasm](../coda/graph/webassembly.md#one-place-for-many-functions) supports 8,192 rows ([suite 3](../tests/compiler/coda/graph/compile.txt)), [`wasi_late_ref`](../tests/compiler/coda/graph/wasi.txt), [shared constants](../coda/graph/pool.lyr) & [use counts](../coda/graph/uses.lyr) ([suite 51](../tests/compiler/coda/graph/runs.md) `brief_operands`), [room inputs](../coda/graph/webassembly.md#room) ([`shared_room`](../tests/compiler/coda/graph/modules/shared_room.coda) 80/16/15/16, [`passes.txt`](../tests/compiler/coda/graph/passes.txt) `asking`), and [boolean results](../coda/graph/webassembly.md#shorter-instructions) ([`result_bits`](../tests/compiler/coda/graph/modules/result_bits.coda) in [`brief.txt`](../tests/compiler/coda/graph/brief.txt), [`brief`](../tests/compiler/coda/graph/modules/brief.coda) `carried`/`backwards` 7 vs 1).
- Machine allocator & lowerer: [needs](../coda/machine/needs.lyr), [spots](../coda/machine/spots.lyr), [wishes/first-call](../coda/machine/README.md#how-a-spot-is-chosen), [weights](../coda/machine/weights.lyr), [lasts](../coda/machine/lasts.lyr), [float-bit words](../coda/machine/README.md#words-that-are-bits-of-floats) ([x86-64](../coda/arch/x64/README.md#words-that-are-the-bits-of-a-float)), [operands](../coda/machine/operands.lyr) ([measures](../coda/graph/measures.lyr), 8-byte ref offset, owned `free`), [witness](../coda/machine/README.md#witness), [switch walk](../coda/machine/README.md#where-values-live), and [split move](../coda/graph/tails.md#repeated-literals) (checked by [suite 55](../tests/compiler/coda/machine/README.md#wrong-allocators)/[wrong-lowerers](../tests/compiler/coda/machine/README.md#wrong-lowerers), [suite 3](../tests/compiler/coda/graph/README.md#operand-places), [suite 69](../tests/compiler/coda/linux/README.md#mistakes), [AVX2 features](../tests/compiler/coda/linux/features.txt), [suite 86](../tests/compiler/coda/wire/README.md#the-way-back), and [build test](../lyren/build/tests/README.md) with [`next_generate`](../lyren/generate/limits.md#room-for-the-generator-itself)).
- Lifter: [coda/lift](../coda/lift/README.md) ([Wire v2](../coda/lift/README.md#wire-v2), [image](../coda/lift/image.lyr) 5-byte records, [functions](../coda/lift/functions.lyr), [suite 62](../tests/compiler/coda/lift/), [`refused.txt`](../tests/compiler/coda/lift/refused.txt), [`waiting`](../tests/compiler/coda/lift/programs/waiting.lyr), [joins](../coda/lift/joins.lyr) [`incoming`](../tests/compiler/coda/lift/programs/incoming.lyr), [body](../coda/lift/body.lyr)/[values](../coda/lift/values.lyr) [`changed.txt`](../tests/compiler/coda/lift/changed.txt), [out](../coda/lift/out.lyr) [`operands`](../tests/compiler/coda/lift/programs/operands.lyr), [`groups`](../tests/compiler/coda/lift/programs/groups.lyr), [wire](../coda/lift/wire.lyr) [`collisions`](../tests/compiler/coda/lift/programs/collisions.lyr), [wire_tables](../coda/lift/wire_tables.lyr) [`byte_keys`](../tests/compiler/coda/lift/programs/byte_keys.lyr)).

- For AArch64 [direct entries](../coda/arch/aarch64/entry.lyr), [suite 55](../tests/compiler/coda/machine/README.md#direct-entries) checks folding low-byte and halfword masks into argument loads. `octets` uses three loads and no masks. The first out-of-order mask still ends the scan. Check later raw reads and overlapping slots before extending it.

#### Coda optimizer and profiling
- [Bounded doubling](../coda/machine/README.md#bounded-doubling) computes a
  capped bit length on AArch64. After `./x boot`, repeat the [Storage
  comparison](../.x/bench/passes.md#bounded-doubling) and check the
  [wrapping case](../tests/compiler/coda/graph/modules/doubling.coda)
  before adding another target or accepting another recurrence.
- AArch64 [conditional negation](../coda/arch/aarch64/README.md#operations)
  removes four branches in Bounce. Check [the loop back edge and older
  branch](../tests/compiler/coda/machine/README.md#wrong-lowerers) with
  suite 55 before extending the rule to shared tests. Repeat the
  [comparison](../.x/bench/passes.md#conditional-negation) after `./x boot`.
- [Conditional increments](../coda/graph/README.md#conditional-increments) use
  comparison results already available before the test chain. Native
  [branch placement](../coda/machine/README.md#branch-placement) also shortens
  a filter's path back to the header. See [measurements](../.x/bench/passes.md#short-paths-in-loops).
- [Leaf loop inlining](../coda/graph/embed.md#leaf-loops) follows the
  last range and byte combining passes. See [whole-program results](../.x/bench/passes.md#tagged-lists-and-disjoint-sets)
  and [multi-latch facts](../coda/graph/bounds.md#scalar-evolution).
  Multiple steps still give no common trip count.
- [AArch64 register products](../coda/arch/aarch64/operations.lyr) use the last
  read to put a fused result in a different register. In the [machine
  cases](../tests/compiler/coda/graph/modules/multiply_add.coda), `sum` and
  `debit` can fuse, while `kept` and `across` need the product again.
- On top of [#8324](https://github.com/lyren-lang/lyren/pull/8324), `write hoist` uses [integral midpoints](../coda/graph/reduction.md#squares-on-independent-axes) on even steps. In [suite 52](../tests/compiler/coda/graph/forward.md#runtime-starts), `middle` and `landing` take 72 and 73 Wasm steps after optimization. The odd-step counterexample `unmatched` keeps 111. Next, measure how often an empty outer interval justifies skipping the closed form.
- Driver, CFG, and caching: [optimizer](../coda/graph/README.md#optimize-a-module) reuses dominating quotients and [call grants](../tests/compiler/coda/graph/forward.md#call-grants); `inputs` ([suite 52](../tests/compiler/coda/graph/apart.lyr): 3,200 in 1 chain, 3,001 in 8 chains; [`join_inputs`](../tests/compiler/coda/graph/modules/join_inputs.coda); [`paired_prefix`](../tests/compiler/coda/graph/modules/paired_prefix.coda) [halves](../coda/graph/shorter.md#halves-that-a-block-gets); [`r4094`](../tests/compiler/coda/graph/passes.txt)); [`uncalled`](../coda/graph/uncalled.lyr) ([`targets`](../tests/compiler/coda/graph/modules/targets.coda)); [dominator search](../coda/graph/flow.lyr) ([paths.lyr](../tests/compiler/coda/graph/paths.lyr), <64-block combined list; `report fold` on `s240` keeps 1,044,960 cells); [kept verified blocks](../coda/graph/files.md) (0-return pass leaves tables unchanged); [grouping](../coda/graph/groups.md) (`wide`, [wide turn](../coda/machine/README.md#a-wide-turn), [crew.md](../coda/graph/crew.md), [memo.md](../coda/graph/memo.md)/[memo.lyr](../coda/graph/memo.lyr)/[`remembered.txt`](../tests/compiler/coda/graph/remembered.txt), [`kept.lyr`](../tests/compiler/coda/graph/kept.lyr), suite 89 [short records](../tests/compiler/coda/graph/remembered.md#short-records)).
- `fold` & `ranges`: `fold` ([product bits](../coda/graph/bounds.md#bits-of-a-word), [`repeated_bits`](../tests/compiler/coda/graph/modules/repeated_bits.coda), [nested masks](../tests/compiler/coda/graph/dependences.md#nested-masks)); `ranges` ([covering masks](../tests/compiler/coda/graph/runs.md#covering-masks), [doubled indices](../coda/graph/bounds.md#scalar-evolution), [affine products](../coda/graph/bounds.md#products-of-affine-forms)/[tagged factors](../tests/compiler/coda/graph/runs.md#tagged-products), [guarded divisions](../tests/compiler/coda/graph/runs.md#guarded-parts), [checked orders](../tests/compiler/coda/graph/runs.md#checked-orders), [scaled tags](../tests/compiler/coda/graph/dependences.md#scaled-tags), [bit slices](../coda/graph/bounds.md#bit-slices), [loops](../tests/compiler/coda/graph/loops.md), [aligned addresses](../coda/graph/bounds.md#aligned-addresses), [separated bits](../coda/graph/bounds.md#separated-bits), [path differences](../tests/compiler/coda/graph/loops.md#path-differences), [fixed gaps](../tests/compiler/coda/graph/forward.md#fixed-gaps); suite 52 checks [unsigned order](../tests/compiler/coda/graph/loops.md#unsigned-order), [minimum trips](../tests/compiler/coda/graph/loops.md#minimum-trip-counts), [stepped inputs](../tests/compiler/coda/graph/loops.md#stepped-inputs), [tagged operands](../coda/graph/checks.md#tagged-operands)).
- `loads`, `share`, & `checks`: `loads` ([word parts](../tests/compiler/coda/graph/forward.md#word-parts), [stored bits](../tests/compiler/coda/graph/forward.md#stored-bits), [equal fields](../tests/compiler/coda/graph/forward.md#equal-fields), [five widths](../tests/compiler/coda/graph/forward.md#five-widths), [separate](../tests/compiler/coda/graph/forward.md#separate-slots)/[disjoint slots](../tests/compiler/coda/graph/forward.md#disjoint-fields), [store widths](../tests/compiler/coda/graph/forward.md#store-widths)); `share`/`checks` ([use_counts](../coda/graph/use_counts.lyr), [recovering a base](../coda/graph/shorter.md#recovering-a-base)/[tagged bases](../coda/graph/shorter.md#tagged-bases), `gather` [tagged byte addresses](../coda/graph/checks.md#tagged-byte-addresses)/[covered bytes](../tests/compiler/coda/graph/runs.md#covered-bytes), [masked](../coda/graph/checks.md#masked-fields)/[shifted](../coda/graph/checks.md#shifted-fields)/[scaled fields](../coda/graph/checks.md#scaled-fields) across [repeated wraps](../coda/graph/checks.md#repeated-wraps), [scaled accesses](../coda/graph/checks.md#scaled-accesses) via [field residues](../tests/compiler/coda/graph/forward.md#field-residues) with [dominating checks](../coda/graph/checks.md#dominating-checks) or [bounds from accesses](../coda/graph/checks.md#bounds-from-accesses)).
- [Common factors in sums](../coda/graph/shorter.md#common-factors-in-sums)
  use the reader counts of `share`. [Suite 52](../tests/compiler/coda/graph/remaining.txt)
  checks interleaved products, reversed subtraction and a sum on a second edge.
- `abreast`, `ahead`, & profiling: [straight-line packs](../coda/graph/vectors.md#straight-line-packs), [loops in lanes](../coda/graph/vectors.md#loops-in-lanes), [totals](../coda/graph/vectors.md#totals), [relative](../tests/compiler/coda/graph/loops.md#relative-gaps)/[strided](../tests/compiler/coda/graph/loops.md#strided-gaps)/[cyclic](../tests/compiler/coda/graph/loops.md#cyclic-gaps)/[wrapped gaps](../tests/compiler/coda/graph/loops.md#wrapped-gaps), [independent strides](../tests/compiler/coda/graph/loops.md#independent-strides) via [masked bases](../tests/compiler/coda/graph/loops.md#masked-bases)/[address steps](../tests/compiler/coda/graph/loops.md#address-steps)/[finite strides](../tests/compiler/coda/graph/dependences.md#finite-strides)/[equal starts](../tests/compiler/coda/graph/dependences.md#equal-starts), [expression trips](../tests/compiler/coda/graph/dependences.md#expression-trips) for [tagged limits](../coda/graph/checks.md#tagged-limits)/[peaks](../coda/graph/checks.md#tagged-peaks), [scaled starts](../tests/compiler/coda/graph/dependences.md#scaled-starts), [literal fields](../tests/compiler/coda/graph/dependences.md#literal-fields), [bounded](../tests/compiler/coda/graph/loops.md#bounded-addresses)/[masked addresses](../tests/compiler/coda/graph/loops.md#masked-addresses), [unavoidable dependences](../tests/compiler/coda/graph/loops.md#unavoidable-dependences), and [shared tests](../tests/compiler/coda/graph/loops.md#shared-tests). See [optimization passes](../coda/graph/README.md#optimize-a-module), [request sizes](../coda/graph/README.md#size-of-a-request), [retries probe](../.x/bench/retries.md), and [profiling](../.x/profile/README.md); [most build time](../.x/bench/functions.md) is in `optimize` and `lift` (`main` >20 blocks costs each tool function its memory register).

#### Dependent checker internals and operations
- [Direct product comparison](../lyren/compiler/dependent/numbers.md#indexing-products)
  counts variables before unlinking each matched call in source order.
  Darwin `proofs` [suite 96](../tests/compiler/evidence/places.lyr) swaps
  4,000 variable factors with 16 and 17 repeated, alternating or distinct
  calls. Check both verdicts and the position of `refl`. For longer products,
  compare reversed distinct calls with and without the variable blocks.
  Measure peak RSS separately from allocations in the checker arena.
- [Typed residual graph](../lyren/compiler/dependent/specialize.md#typed-residual-graph)
  — `lyr build //compiler:residual` builds a filter for checked scalar functions.
  Suite 20 compares erased inputs and shared calls, including E47 before output.
  [Scalar Coda](../lyren/compiler/dependent/specialize.md#scalar-coda) uses the
  same graph for a Coda library with supplied operations as WebAssembly imports.
- [Natural checker](../lyren/compiler/dependent/numbers.md): limb multiplication, shared-variable matching ([part 23](../tests/compiler/evidence/README.md#numbers-of-the-kernel): 36-variable square; 324 terms vs reversal in 325 free words; [`shared.lyr`](../tests/compiler/evidence/shared.lyr): 510-term product, 784-term carry/degree-3–4, 3×12-term disjoint sums, 324-term runs/alternating; [suite 46](../tests/compiler/evidence/indices.lyr): [implicit offsets](../lyren/compiler/dependent/implicits.md) across 6 limbs, induction, and proof export over 1,365 products; [monomials.lyr](../lyren/compiler/dependent/monomials.lyr): 288/864 matches; [products.lyr](../lyren/compiler/dependent/products.lyr) packed exponents ([#3927](https://github.com/lyren-lang/lyren/issues/3927)), [suite 35](../tests/compiler/evidence/rows.lyr) 13-var base 5, fallback at 14, degree-16 carry; [arena.lyr](../lyren/compiler/dependent/arena.lyr) tail sharing covers 29 vars / 35,960 products, 30 vars still OOMs).
- [Sums](../lyren/compiler/dependent/sums.md#sharing-a-closed-method) reuse closed motives/methods (suite 35: two 80-addition folds); [checking releases scratch](../lyren/compiler/dependent/specialize.md#sharing-during-checking) (Hall, interpolation, folds, certificates) and CLI exports `schedule`, `max_flow`, `reed_solomon` ([binder reuse](../lyren/compiler/dependent/specialize.md#keeping-a-binder)), monads, lists, stable, [locks](../lyren/compiler/dependent/pairs.md#structures), [range transports](../lyren/std/proof/README.md#recovering-the-range-of-any-map-into-a-set), `menger`, and `dilworth` ([longer fresh units](../lyren/compiler/dependent/modules.md#audit-request)).
- Suite 20 checks [constructor order across mutual sums](../lyren/compiler/dependent/trusted.md#constructor-order), [delayed bodies](../lyren/compiler/dependent/trusted.md#delayed-unfolding)/[domains](../lyren/compiler/dependent/implicits.md#calls-of-transparent-functions) and [nested function](../tests/compiler/evidence/usages.md#nested-function-types)/[pair types](../tests/compiler/evidence/usages.md#nested-pair-types); suite 92 checks [accepted-module LF header](../lyren/compiler/dependent/modules.md#checked-once); [long natural equality errors](../lyren/compiler/dependent/paths.md#reading-a-long-equality-error) inspect ≤4 reordered products/side and differing digits.
- [Suite 92](../tests/compiler/evidence/path_theorems.lyr) checks `limits.lyr`, its
  imports and
  [thirty uses](../tests/compiler/evidence/usages.md#substituting-a-projection) of
  `product_kept` after the original proof in one request D.
  For the example in [#8785](https://github.com/lyren-lang/lyren/issues/8785),
  run `lyr check --dependent fuel_probe.lyr` beside the three imported theorem files.
  On Darwin arm64 with the 8 MB command arena, [scanning a shared domain
  once](../lyren/compiler/dependent/specialize.md#keeping-a-binder) raises the
  count from 27 copies of `functions_pairs` at `bed2f02b8d` to 29 (suffixes
  `_2` through `_29` after the first). Requests D and P go from 25 to 27
  copies, E with an empty policy from 25 to 26. In `limits.lyr`, D and P
  check 31 extra uses of `product_kept`, up from 29. E with an empty policy
  exports 29, up from 28. The next copy or use exhausts fuel in each case.
- All 44 [ticks](../lyren/.x/tests/finish.md) of ownership, dependent types and effects
  closed on 3 January 2027, each with an accepted, a refused, an evaluated and a native
  case. Still open behind the ticks are a live line in the drivers of every target
  ([#7797](https://github.com/lyren-lang/lyren/issues/7797),
  [#7807](https://github.com/lyren-lang/lyren/issues/7807)), the owners of a cancelled
  clause in [Coda](../lyren/coda/coverage.md), and what each chapter below still calls
  `unsupported`.
- Priorities & ops: ownership, dependent types and effects come first ([roadmap](../lyren/.x/roadmap.md), [ticks](../lyren/.x/tests/finish.md), [issues](https://github.com/lyren-lang/lyren/issues), [profile-to-test map](../lyren/.x/spec/01-profile.md), [CI coverage](../.x/coverage.md)). [WASI guards](../lyren/build/wasi_worker.md#interrupt-a-running-guest) stop managed workers across 4 lanes; [lease simulator](../lyren/build/lease_simulation.md) checks 112 transitions; [CI](../.x/ci/README.md#keep-a-run-short) at `d3c7fa32a2` ran handoff/cache tests beside docs; the [Batch Spot trial](../lyren/build/aws_batch_spot.md) has never run on AWS and is not planned. Keep PRs open and conflict-free when authors ask to wait; [#3569](https://github.com/lyren-lang/lyren/pull/3569) follows its design steps.
## Lyren programs in Coda

Observed on 31 December 2026. `next_coda` lowers steps 1 to 10b of both orders of work
([storage](../lyren/coda/programs.md#9-order-of-work),
[futures and hosts](../lyren/coda/suspension.md#8-order-of-work)) and step 11 on Linux
x86-64. The [pipe](../lyren/coda/README.md) runs `next_coda`, one lowerer,
`coda_close` and `coda_finish`. Direct WASI commands use `coda_command` for the
[second stage](../lyren/coda/lower.commands.lyr). Commands in rounds and all other
targets use `coda_lower`. Each has [room](../lyren/coda/README.md#room-for-next_coda)
for its own scheduler under C0. Refused programs are rows of
[program_refusals.txt](../tests/compiler/coda/next/program_refusals.txt). Each table says
what one step still refuses. After `./x boot`, `./x room` shows what each unit has left,
and suites [75 and 93](../tests/compiler/coda/next/README.md) test the lowering.

Step 12, [workers](../lyren/coda/suspension.md#6-workers), is done on Linux x86-64 for tasks
that compute, stop and wait for a time, a [lock](../lyren/coda/suspension.md#locks) or a
[channel](../lyren/coda/channels.md). [Lines](../lyren/coda/lines.md) stay on the first
thread, like all requests of the host.
In flight by other contributors: a second round on the refusals. Check open PRs before
taking it.

| Next task | First step |
| --- | --- |
| [Tasks that log on other threads](../lyren/coda/suspension.md#what-still-stays-with-the-parent) | Publish [whole turns and failure reports](../lyren/.x/spec/29-concurrency.md#what-tasks-share-with-their-surroundings) without retry. `run_held` in suites 93 and 94 holds up each new step. |
| What [channels](../lyren/coda/channels.md) still refuse | Implement [typed channel ends](../lyren/.x/spec/51-channels.md#typed-channels) and [try_recv](../lyren/.x/tests/effects/tasks/ends.lyr). |
| `fail stack_full` in the checker ([#3575](https://github.com/lyren-lang/lyren/issues/3575)) | Implement [profile 1](../lyren/.x/spec/31-cost.md#logical-stack-charges) in the checker and the [lowering](../lyren/coda/recursion.md#what-is-left). Test the two [u16 limits](../lyren/.x/tests/ownership/resources/depth.lyr) before enabling catchable growth failure. |
| [Texts served by an arena](../lyren/elaborate/regions.md#texts-that-an-arena-serves) ([#3566](https://github.com/lyren-lang/lyren/issues/3566)) | [MEM.TEXT.075 and 088](../lyren/.x/tests/ownership/text/served.lyr) reject an escaping interpolated text and accept the same bytes in a static literal. Next, report a region error for [a closure that escapes](../tests/soundness/ownership/text_with_hole_captured.lyr) (currently unsupported) and keep accepting [one called inside the arena](../tests/soundness/ownership/text_with_hole_captured_twin.lyr). |
| A second owner of a `nat` with a known range ([#3597](https://github.com/lyren-lang/lyren/issues/3597)) | The [checker](../lyren/elaborate/exact.md#a-second-owner) accepts it and refuses the others. The lowering copies the word of names of up to 60 bits, also into closures, and the digits of wider ones. Neither asks the provider. A closure that leaves its frame takes the digits along. Next: let the checker mark the bound of a name, so that `exact_left_closure`, whose bound comes from a guard, runs too. A sum of what a guard bounds needs no request |
| Where the state of a recursive `async` function lies ([#3582](https://github.com/lyren-lang/lyren/issues/3582)) | Migrate the recursive children of `linked` and `lanes` to [boxed futures](../lyren/.x/spec/28-computation.md#boxed-futures). Extend the [cycle check](../lyren/elaborate/recursion.md#states-that-hold-themselves) to named futures and check [task slots](../lyren/.x/spec/29-concurrency.md#task-slots) through calls. |
| `ref_cell`, `mem.reserve` and `dyn` | Implement [counted loans](../lyren/.x/spec/21-resources.md#counted-owners-and-synchronization), [blocks](../lyren/.x/spec/43-operations.md#blocks-of-a-provider) and [packages](../lyren/.x/spec/56-dynamic-dispatch.md). |
| `decimal`, named rounding, `f16` conversions, chapter 31 bounds | The checker lacks each, see [coverage](../lyren/coda/coverage.md#decided-awaiting-implementation) |
| macOS for step 11 | Sockets and programs are refused there (`net_on_macos`, `reads_and_runs_macos`), and a Mac only verifies the network programs without running them |
| Division above 1,024 bits | It makes [one bit of the quotient in each turn](../lyren/coda/tall_divide.lyr). Measure it, then take a word at a time |
| The [steps of Coda](../lyren/coda/coverage.md#what-can-be-built-now) | Nothing has to be decided for these. Take one row, begin with the program that it names, and move the row when that runs |
| Iterator chains of seven or more stages | The state of a stage [triples](../lyren/coda/coverage.md#iterators), and a seventh `map` gives `unsupported generic`. [#8223](https://github.com/lyren-lang/lyren/pull/8223) shared substituted types, which is another limit |

## Decisions to build on

[Direct lowering](../lyren/coda/programs.md#9-order-of-work) recovers
ownership from the tree and `M`. Pass loop bounds with their resource
contracts ([#8665](https://github.com/lyren-lang/lyren/issues/8665)).
The [decision index](../lyren/.x/spec/39-open.md#implementation-questions)
links the remaining checks to their examples.

Made without asking the owner first; reopen in the linked place if needed.

| Decision | Reference |
| --- | --- |
| [Retire S0 in stages](../lyren/.x/spec/32-toolchain.md#retiring-s0). [Sources default to Lyren](../lyren/build/commands.md#dialects). The repository root still selects S0 for bootstrap. Track remaining S0 packages, forms, the guide, readers, units, directories and the seed | [No S0 is left](GOALS.md#no-s0-is-left) |
| No further speed work on the generator: its B0 image cannot exceed 655,360 instructions, and each tool of the boot pays for a longer one | [Limits](../lyren/generate/limits.md#room-for-the-generator-itself) |
| `println`, `print` and `debug` come from `env.std.io`; effect stays `log` | [Output](../lyren/.x/spec/30-execution.md#output) |
| Every `env.core` word needs an import (`N42`; `lyr fix --write` adds it). The [editor](../lyren/lsp/README.md#imports) checks local documents and units that import other files. | [Missing imports](../lyren/build/commands.md#missing-imports) |
| One function form, `let f : a -> b -> c := \| x y -> …`, omitting inferable types | [Contributing](CONTRIBUTING.md) |
| Grouped imports (`let env.core.(num.(u32), option.(none, some))`), gathered by `lyr fmt`. Only `env.core`, `env.std` and `env.deps` allow a plain name to mean a whole module | [Lists of imports](../lyren/.x/spec/17-library.md#lists-of-imports) |
| `with HANDLER` at line end handles the block below without parentheses | [Handlers](../lyren/.x/spec/03-syntax.md#layout-of-sequences) |
| S0 gets no new features; C0 gets repairs only | [No S0 is left](GOALS.md#no-s0-is-left) |
| A lent unnamed owner lives to the end of the enclosing expression where the result may retain the loan; longer loans need a named owner | [Owners without a name](../lyren/.x/spec/26-destruction.md), [#5196](https://github.com/lyren-lang/lyren/issues/5196) |
| One text type `str` (loan `ref str`); growable array is `vec`; `vector` stays mathematical | [Chapter 14](../lyren/.x/spec/14-data.md#literal-ownership), [what is left](GOALS.md#one-text-type), [text operations](../lyren/.x/tests/operations/README.md#text-operations) |
| `env.std.html` pages are programs (elements handle block messages, attributes are lines; no value trees). `show` accepts `"""` [templates](../lyren/elaborate/templates.md) with context-checked holes (same for `env.std.sqlite`); unsafe holes show `misplaced` | [html.md](../lyren/std/html.md) |

### Started and not finished

Written on the evening of 28 December 2026. Comment on a PR to take a row.

| Work | Next step |
| --- | --- |
| Lyren unit raised to 65,520 nodes, 81,920 tokens, 524,287 bytes ([#4949](https://github.com/lyren-lang/lyren/issues/4949)); larger programs hit another limit first | [Checker](../lyren/elaborate/limits.md) (32,768 types, 400,000 steps), [generator](../lyren/generate/limits.md), or Coda `limit steps` |
| Regex all-matches can take 450× S0 instructions | [#5009](https://github.com/lyren-lang/lyren/pull/5009) (`both`, `draws_both`, `laws`, `spec` pass); needs rebase and re-measurement |
| Library migration off S0 | [#4982](https://github.com/lyren-lang/lyren/pull/4982) moved `csv`; next `num`, rest of `encoding`, order in [No S0 is left](GOALS.md#no-s0-is-left) |
| [Every clause needs a leading bar](../lyren/.x/spec/05-bars.md#leading-clause-bars) | After boot, `lyr check tests/cli/groups/lone_result.lyr` reports N7 at 3:12 before the typed input. [Recovery tests](../tests/compiler/syntax/lone.txt) keep the result type, guard and next declaration. Move the pattern to the next line, apply the [bar insertion](../lyren/lsp/README.md) and check that N7 clears. |
| `=` compares wherever `bool` is expected, including behind a loan | Drafts [#5024](https://github.com/lyren-lang/lyren/pull/5024), [#5025](https://github.com/lyren-lang/lyren/pull/5025) (accepts 3 currently refused guards), [#5026](https://github.com/lyren-lang/lyren/pull/5026) never ran |
| Cross-OS paths (suites still hardcode Debian/macOS paths) | [#5033](https://github.com/lyren-lang/lyren/issues/5033) (Linux), [Windows without WSL](GOALS.md#windows-without-wsl) |
| Template vs browser parsing on edge fixed texts | [Compare comment ends, titles and attributes in a browser](../lyren/std/html.md#comparing-a-template-with-a-browser). The [label tests](../tests/stdlib/html/labels.lyr) cover the first attribute, quoted `>` and [character references](../lyren/std/html.md) in text and attributes. Compare line breaks in fixed text next. |
| C code of a package ([#11019](https://github.com/lyren-lang/lyren/issues/11019)): libraries have [objects](../lyren/build/objects.md), and an import can name a [library of macOS](../lyren/.x/spec/35-abi.md#macos-libraries) | `env.std.linalg` on top of both, and a name in the build file for a system library that only the C code of a package uses |
| Coda room for larger modules | The [graph tools](../coda/graph/README.md#graph-capacity) already use 32 MiB. When a module needs more than 8,192 functions and imports, test 16,384 names while keeping room for 2,400,000 code cells. |
| Missing imports in display examples | Check the [homepage example](../site/ui/home.lyr) in a local buffer and one importing a sibling. Both accept the two-byte guard, report N30 at `xs[1]` for one byte and [report N42](../lyren/lsp/README.md#imports) if `mem.(ref)` is removed under the two-byte guard. For [guide fragments](../site/guide/callbacks.en.md), assemble the lesson with its earlier imports before checking [imports](../lyren/build/commands.md#missing-imports). |

## Land a change

- CI runs all suites per PR push in ~7 minutes and [stops at the first failure](../.x/ci/README.md). Format and run affected suites before pushing. Only the [browser suite](../tests/compiler/browser/README.md#run) waits for merge (trigger manually for book changes). Branches without a PR and [conflicting PRs](CONTRIBUTING.md#what-ci-runs) do not run.
- Rebase on `main` right before merge. Insert new shards alphabetically in [the lists](../lyren/.x/tests/README.md#where-to-add-a-case) (no stored total). Cases naming a rule can shift [rules with evidence](../.x/coverage.md#rules-and-their-evidence).
- Search for exact text before changing any message, offset or listing.
