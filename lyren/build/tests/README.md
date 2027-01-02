# Native workspace regression driver

The Linux [fixture builder](../../../.x/workspace.lyr) uses the same compiler, binder, and linker as the [report driver](../../../.x/checks.md), replacing [quiet.lyr](../native/quiet.lyr) with [trace.lyr](trace.lyr) to observe planner, interface, and lint calls. Both use [workspace_host.lyr](../native/workspace_host.lyr) for tool lookup and cache keys. Linux runs generated programs from anonymous files via procfs; Darwin's [builder](../../../.x/darwin_pack.lyr) links Mach-O objects with the system linker.

The builder lowers each Lyren module once into `WORK/lowered` for the build's filters (used by runtime and process joins). Tools copied into suites carry no such cache, so edited sources are always re-read.

The [check job](../../../.github/workflows/check.yml) builds the fixture executable before running the packaged CLI, giving each invocation a fresh directory. The trace records execution separately from tool-identity cache-key reads so warm builds assert skipped work.

## Core fixture suites

* [diagnostics.lyr](diagnostics.lyr): source spans, escaped paths, one JSON object per diagnostic, malformed input, usage, and dependent checks.
* [workspace.lyr](workspace.lyr) / [linker.lyr](linker.lyr): binary I/O, frozen builds, reuse, and reuse across the 32 KiB member read limit.
* [cache.lyr](cache.lyr): ordered tool calls, damaged artifacts, changed sources/names, lint cache, and library inspection.
* [handoff.lyr](handoff.lyr) / [lease_control.lyr](lease_control.lyr): interrupted publication, client races, [lease proofs and deadlines](../leases.md) vs. native decisions and recovered attempts, [simulator](../lease_simulation.md) vs. model, takeover and schedule replays, controller keys, stopping four WASI lanes after replies, expiry/output limits, and rejecting edits to [signal rules](../../../tests/dependent/lease_interrupt.lyr). See [isolated worker checks](../wasi_worker.md#checks).
* [contracts.lyr](contracts.lyr): entry ownership, private names, version pins, package graph isolation, closing header when another file imports root, suite suffix when open; 160-file unit importing the penultimate file 2,304 and 4,096 times under one step budget; distinct resolution for same-basename modules (including rejected imports); 2,048-file duplicate-path cost and first-duplicate ordering on shared slots.
* [records.lyr](records.lyr): [record store](../native/README.md#records) joins, cuts, and comparisons in memory and file.
* [filter_io.lyr](filter_io.lyr): split input, copy boundaries, EOF, exit status, partial output before trap, and exhausted-fuel reports.
* [Native trimmer checks](trim.md): empty output, pending slashes, word/pair boundaries, rejected input, and large joined source.
* Standalone tool checks: [binder input](../../../tests/compiler/binder/input.lyr), [binder library](../../../tests/compiler/binder/library.lyr) ([library in front of a unit](../native/README.md#a-library-in-front-of-a-unit)), and [lowerer replay](../../../tests/compiler/lowering/replay.lyr) (hand-built images as filters and processes).

## CLI, workspace, and dialect suites

* [coda.lyr](coda.lyr): builds Coda tools with packaged `lyr` and runs each on an example.
* [projects.lyr](projects.lyr): creates all three templates via `lyr new`/`lyr init`, runs `check`, answers stdin prompts, checks minimal template parity between evaluator and native, builds S0 projects with template `s0`, ensures rejected requests (closed stdin, empty/overlong answer, unknown template) create nothing, and compares a one-binary project's warm build with display reports. Runs on Darwin (observes only status, streams, files).
* [typed.lyr](typed.lyr): tests [typed/root.lyr](typed/root.lyr) against [typed/transcript.txt](typed/transcript.txt) (list, explain, dry-run, plan; warm row reuse; rejected roots stop before `.work`; post-edit dialect lookup reuses open-workspace rows; unknown target keeps old root key until next success). With [typed/members.lyr](typed/members.lyr): `app#check` waits for `app#build`, `lyr run -r build` plans builds in member order, invalid last step aborts before first build, `ci` waits for `lint`, `app#check`, `shared#build`, and missing/ambiguous waits are refused. With [typed/components.lyr](typed/components.lyr): `wasip2` builds via `adapt_wasip2` and `component_wit` (`lyr exec` stand-ins), `scalar` forbids simd/threads, `validate_wasm` runs `test` per profile row, unknown/repeated/conflicting proposals stop before `.work`, and `lyr toolchain` checks tool pins (missing pin stops before `.work`).
* [requests.lyr](requests.lyr) + [rules.lyr](rules.lyr) (one program, also on Darwin): rejects product edges into `.x` (including symlink aliases/members), dependency cycles, and symlinked output directories before product actions; invalid dev configs leave warm builds intact; nested `.x` invocations ignore them; `lyr test .x` reports them; plan-preserving config edits replan without rerunning; `rules.lyr` tests repo lint rules (including inside `git init` checkouts) and identical missing-source/target wording across lint, build, and task.
* [nested.lyr](nested.lyr): on [nested](nested/.config.lyr) (`kit` nesting two levels), checks labels, build order, `{super}` reach below outermost package, and missing/repeated/misplaced child errors.
* [modules.lyr](modules.lyr) with [module_edges.lyr](module_edges.lyr) + [single.lyr](single.lyr) (sharing [copies.lyr](copies.lyr), on [modules](modules/.config.lyr)): name-based imports, shared `step` names and input shadowing, `deps` order invariance (identical image), per-variant builds, `E59` on mixed module variants, `E66` on mixed package directory variants ([system](modules/app/system/), [host](modules/app/host/)), 1,024-file single-variant join and slot-sharing earliest-file error precedence, `E26` on broken import/scope, step-name reuse across blocks vs. `E17` on duplicate binding. `single.lyr` runs `lyr check`/`types`/`exec`/`test` and a lint rule on single files before building (including an import larger than plain C0 reads, and `.x`-private [modules/tools/.x/](modules/tools/.x/)).
* [grants](grants/.config.lyr) runs with [mixed.lyr](mixed.lyr). It checks a renamed factory across packages, a revoked move on a warm build, and invalid promises with the client removed. Two unused lists force separate compilation. The tests check a linked call, a private edit that keeps the object of the client, two spellings of the same receiver and one close on return, failure and cancellation after a pause.
* [dialects.lyr](dialects.lyr): runs `lyr exec`/`check`/`fmt` on [dialects](dialects/.config.lyr) (Lyren imports never see S0; 8-byte driver read alignments; `env.package` scoping; `lyr build`/`test` caching and mixed-dialect suites; root dialect, `--dialect`, broken configs, outside-workspace checks; [byte-limit](../commands.md#modules-and-files) at/over boundary and 120-module program) and [mixed](mixed/.config.lyr) (S0 binary/library/suite depending on `dialect := full` libraries via `next_module`, `.b0lib` output, cache reuse/invalidation, borders, visibility, `N30`/`N38`, `E26` at the source import of a package module that the library does not depend on; a Lyren binary that `lyr build` leaves out under `dev` and builds under `native`). On [undeclared](undeclared/.config.lyr) a Lyren target that imports from a package without a dependency is refused by `build`, `test` and `run`, and builds with one. Its [transcript](undeclared/transcript.txt) also has `check`, a file that no target names, coverage and the single file, which needs no dependency. A generated program with 150 of the 300 libraries of a package, each of which imports the one before it, builds below a root with 61,000 bytes of task arguments, within the memory of the driver.
* [layouts.lyr](layouts.lyr): `lyr fmt --check`/`--write` with no file across S0, `verbatim`, gitignored, untracked, and out-of-tree symlinks (from root and subdirs; re-check on edits/dialect/`verbatim` changes); `embedded` labels on [given.txt](layouts/given.txt) vs. [one.txt](layouts/one.txt) and [two.txt](layouts/two.txt); Markdown with alternating S0 blocks, a verbatim block, and a final Lyren edit.
* [join.lyr](join.lyr): [join.sh](../../../.x/join.sh) clears [comment lines](join/comments.in) preserving line numbers, keeps comments and [memory headers](join/memory.in) inside multiline strings, and orders `env.x.shared` before the second `.x` importer. A list with `--used` keeps what `main` reaches, where a word in a text reaches nothing, and the five [process imports](../../compiler/backends/native/process.lyr) that the Mac binder needs by name. One with `--called` keeps `load_word` and the single lines that read or write one word functions.
* [limits.lyr](limits.lyr): on [limits](limits/.config.lyr), builds/runs library, program (all backends), and suite past plain C0 limits; too-long image still builds as B0; target [limits](../README.md#limits-of-a-target) stop with distinct messages. In Lyren (`--memory 16` [generator](../../generate/limits.md)): 96 `fin` types for a zero fit, 97th gives `N39` naming literal types; a call tree with sixteen calls per leaf fills the 720,896-byte S0 output and gives `N39`, while fourteen calls per leaf fit. [large_limit.lyr](large_limit.lyr): a `main` over the limit on frame words keeps its `N39` and place behind 960 functions, where `next_generate` lowers the unit many times.
* [writes.lyr](writes.lyr): four builds (cold, warm, new comment, changed body) with ample budget and budget 0, asserting exact files written, unchanged-byte counts, evictions, and timings (new comment rewrites identical bytes). Its [second table](../../../.x/bench/workspace.md#rebuilds-after-library-edits) tracks three consumers of [packages/shared/](packages/shared/) (reachability, written bytes, key/image retention on rejected edits, spurious library length forcing rebuild) plus [mixed/](mixed/) an S0 library between Lyren libraries.
* [installs.lyr](installs.lyr): tests [old-install pruning](../../bootstrap/b0/native/README.md#old-installs), keeping an install while its driver, LSP, or editor uses it, then removing it.
* [display.lyr](display.lyr): replays [display](../../../.x/display) via [replay.lyr](display/replay.lyr) against [frames.txt](display/frames.txt) (`^` = ESC, `<` = CR), then tests the launcher over a pipe and Linux `script` PTY.
* [stale.lyr](stale.lyr): on [stale](stale/.config.lyr), seeds 16 MiB stale products (exceeding single-process fuel), verifies single-diagnostic failure, the same fuel limit for a build and a task with the stopped target or step named, sequential lint visibility, build waiting on lint, bad-label ordering before builds, [twin-hash](../../../tests/cli/twins/README.md) isolation for sources/graphs, corrupt/truncated key/product recovery, repair ordering and full-slot last-pair eviction, and empty-stamp misses. On [lanes](lanes/.config.lyr) (acting as linker): enforces `--jobs` concurrency, single planner run, identical reports across job counts for `build`/`run`, and no concurrent linking during `exec`.
* [check.lyr](check.lyr): builds/runs a [native program](../commands.md#native-programs) inside an outer invalid workspace (detecting stray upward lookups), checks unchanged/changed/damaged reports, and profiles [modules](modules/.config.lyr) preserving file/line. For the reversal law ([chapter 46](../../.x/spec/46-library-laws.md#items-in-place)), [cli_tests.lyr](../../../.x/cli_tests.lyr) tests both pair projections with [check/reverse.lyr](check/reverse.lyr) against `vec.reverse` on all four bit pairs (evaluator + native): both satisfy double reversal, only swap proves `reverse a (x, y) = (y, x)`. Repair starts from identity (`01 01 10`), returns it at budget 0, swaps on one retry, and rejects weakened proposals (only `00`/`11`, dropped exact equation, added premise).
* [transcript.lyr](transcript.lyr): replays `$ ARGS` transcripts ([CLI](../../../tests/cli/transcript.txt), [numbers](../../../tests/stdlib/num/transcript.txt), [lanes](../../../tests/lanes/transcript.txt), [compiler examples](../../compiler/examples/README.md), [stdlib examples](../../std/examples/README.md)); empty transcripts fail, and on Linux each command starts with the usual effect of SIGPIPE, which the runner of a job may have ignored. `cli_tests.lyr` also checks each [stdlib module](../../std/modules.md) standalone ([imported-only rule](../commands.md#modules-and-files)) with up to 4 concurrent jobs per group (reporting first failure in order), and replays stdlib, encodings, HTTP, and guide transcripts in parallel groups on Linux and [Mac](../../../tests/compiler/darwin/README.md#run-it).
  Run [filesystem](../../../tests/fs/transcript.txt) and [process](../../../tests/stdlib/process/transcript.txt) transcripts in the CLI runner's private copies. Put their temporary files under the working directory so concurrent runs cannot overwrite each other's inputs or leave files in a source directory.
  For [WIT worlds](../../../tests/compiler/wasm/world/), `world_checks` writes each successful
  build to scratch, checks the component header and compares the complete Coda report
  with the file length. Keep diagnostic cases in the [transcript](../../../tests/compiler/wasm/world/transcript.txt).
  [WASI tests](../../../.x/world_tests.lyr) validate and run components.
* [debugger.lyr](debugger.lyr): `lyr dap` request/response [sessions](../../../tests/tooling/debugger/README.md).
* [refused_modules.lyr](refused_modules.lyr): replaces `optimize`/lowerer with always-refusing filters (verifying single call, fallback to `next_coda`/`lift`, and `Plain` profile); checks that a generator fuel stop retains the direct refusal in human and JSON errors and that an exhausted proof checker reports its full limit and last declaration; shares the [optimization log](../../../coda/graph/memo.md) across six builds (concurrent, truncated, altered, foreign, and crash fallback); checks parser limits (42 at all three limits; +1 byte/token/node gives `N21`/`N22`/`N23`).
* [frame_rooms.lyr](frame_rooms.lyr): runs 131,073 waiting calls with the usual allowance, with `--stack` alone and with `--frame-room`.
* [step_limits.lyr](step_limits.lyr): runs loops past the steps that the memory of a program once gave it, through the process linker and in S0; stops [four programs](../../../tests/cli/steps/) with `--steps 1`, three of which have a task on another thread that waits for the first one or the other way round; ends a spinning program with a signal.
* [signal_checks.lyr](signal_checks.lyr): ends a program with a signal once its listener is gone, and starts one with `SIGTERM` or `SIGINT` ignored, which refuses to listen, and one with `SIGHUP` ignored, which hears of the other two. The [transcript](../../../tests/stdlib/signals/transcript.txt) has the other rules of [signals](../../std/signal.md).
* [terminal_checks.lyr](terminal_checks.lyr): runs a program of Coda and one of the generator in the terminal of `script`, with a size, without one and with a pipe, a file or nothing in place of each stream. Coda's program runs with 64 MiB and with 8 GiB, too, where an address has 8 bytes. The [transcript](../../../tests/stdlib/terminal/transcript.txt) has the recorded runs of [terminals](../../std/terminal.md).
* [variable_checks.lyr](variable_checks.lyr): reads a variable of the environment in a program of Coda and in one of the generator, where longer names and other values look like it.
* [generated_checks.lyr](generated_checks.lyr): builds a library from the output of two [generators](../generated.md) in a chain, with a pinned tool of its own. Then the tool breaks each rule in turn.
* [fetched_checks.lyr](fetched_checks.lyr): creates local Git repositories of both object formats, gets and locks their [packages](../packages.md#packages-from-git) and checks each command's exit status. The [transcript](fetched/checks.txt) includes missing packages, a second commit and a build with the repository offline. The two build reports have the exact size of the executable for each host.
* [objects_checks.lyr](objects_checks.lyr): links programs with the [C code of a package](../objects.md), links them again after a change, and then gives its libraries each wrong object in turn.
* [driver_checks.lyr](driver_checks.lyr): builds a program of each dialect with a [driver](../drivers.md) of the project, which copies, changes or loses it.
* [other_targets.lyr](other_targets.lyr): builds two programs for Windows on any host, one of which asks for its terminal, and stops for a target without a writer and for a program that the lifter refuses.
* [origins.lyr](origins.lyr): `lyr build --origins` gives offsets of both files of a unit that loses their comments, names the program by its SHA-256, leaves its bytes alone and refuses a unit of the generator.
* [library_words.lyr](library_words.lyr): verifies stdlib lookup across declaration spellings without tripping on unreferenced broken declarations.
* Boot failure check: boots a tree copy with a broken binder and without a binder, verifying [step/reason reporting](../../bootstrap/b0/native/README.md#when-a-boot-stops) and no leftover install.

### Cleanup and cancellation model

The CLI driver compares [cleanup.lyr](../../../tests/cli/exits/cleanup.lyr) against the [two-file model](../../../tests/cli/exits/model.lyr) (caller transfers file 1; callee acquires file 2; return, typed failure, and single race schedule where left yields once then right cancels it). Across all 27 triples of closing file 1, closing file 2, and observing the result, only closing 2 then 1 before observation satisfies [destruction](../../.x/spec/26-destruction.md) and [publication](../../.x/spec/29-concurrency.md#commitment). Both comparisons after boot must be silent:

```bash
set -e; lyr=$(cat .work/boot-path); dir=$(mktemp -d .work/exits.XXXXXXXX)
"$lyr" exec tests/cli/exits/model.lyr > "$dir/model"
"$lyr" exec tests/cli/exits/cleanup.lyr > "$dir/eval"
"$lyr" exec --native tests/cli/exits/cleanup.lyr > "$dir/native"
cmp "$dir/model" "$dir/eval" && cmp "$dir/model" "$dir/native"
```

## Darwin units and Coda tool suites

* [darwin_units.lyr](darwin_units.lyr): compiles on Linux what Apple silicon boots bind ([Mac CI](../../../.github/CONTRIBUTING.md#a-mac-in-ci)), using [boot.sh](../../../.x/boot.sh) `--mac-units DIR`, [darwin_units.lyr](../../../.x/darwin_units.lyr), and [three weekly Mac suites](../../../tests/compiler/darwin/README.md#sources-through-coda). Verifies missing-file join failure and C0 checks for missing/duplicate names and out-of-order memory headers.
* [coda_tools.lyr](coda_tools.lyr): builds [Coda tools](../../../.x/coda_tools.lyr) from boot tools (at most one worker per case per phase) and lowers every filter via [Coda](../../../coda/README.md) to `aarch64_macos` (and on Linux also `aarch64_linux`, `loongarch64_linux`, `ppc64le_linux`, `riscv64_linux`, `s390x_linux`, `x64_linux`, each taking both lifted [Wire v2](../../../coda/lift/README.md#wire-v2) `.plain` and optimized `.cw`). Both `c0_wide` builds must reproduce each saved B0 image byte-for-byte. Refusals must match [refused.txt](coda_tools/refused.txt) exactly (stale entries fail the test).
  Both hosts also lift the bound `optimize` process with the Mac boot prefix
  `MRP8192`. Its system calls can exhaust the function table even when the
  filter image fits.
  * `check_one_run` verifies byte-for-byte parity with a single [wide turn](../../../coda/machine/README.md#a-wide-turn). On Linux, workers share the 12 checks per filter (only optimized x64 installs comparison binaries; retries stream module + continuation directly; parent reads results in fixed order; see [CI](../../../.x/ci/README.md#keep-a-run-short)).
  * Keep plain modules of `lsp_check` and `next_generate` in comparison: on `23027a09b3` the fourth run refused both on s390x and `lsp_check` on ppc64le ([#7616](https://github.com/lyren-lang/lyren/issues/7616)); the [bound of the stack](../../../coda/machine/README.md#the-bound-of-the-stack) costs about a third with prices of its own (11.8 and 11.3 million units), which the run that writes the last function has left, so each module takes three runs, and on x86-64 four.
  * Budget and feature checks: `filter`-built tools lack a [wide request](../../../coda/graph/groups.md#a-wide-request) budget and [skip oversize passes](../native_darwin.md#a-pass-that-is-too-much) (`check_left_out` via [limits.lyr](../../../tests/compiler/coda/graph/limits.lyr)); `check_first_pass` compares `r73` vs. `R6000` (6,000 repeated literals triggering [multi-request passes](../../../coda/graph/groups.md#a-pass-in-several-requests), as for `r74`; `r160` stops over budget); `check_floats` runs [float rows](../../../coda/graph/floats.md); `check_references` runs [called.coda](../../../tests/compiler/coda/graph/modules/called.coda) ([references](../../../coda/graph/references.md)); Mac `check_atomics` runs [together.coda](../../../tests/compiler/coda/graph/modules/together.coda) ([atomics](../../../coda/graph/atomics.md#on-a-processor)); `check_crews` checks 1/2/4-process [optimizer parity](../../../coda/graph/crew.md) and pipe-less failure.
* [coda_native.lyr](coda_native.lyr): checks stdout, stderr, and exit-status parity between Coda and native builds (binder+linker on Mac, `filter` on Linux) across [runs.txt](coda_tools/runs.txt), three filters over all filter units, and [draw.lyr](coda_tools/draw.lyr) seeded S0 units (24 programs x 7 inputs: div-by-zero, region exit, stack overflow, fuel exhaustion; CI seeds 1..6 on Linux and [Mac](../../../.github/CONTRIBUTING.md#a-mac-in-ci)).
  On both hosts, each row in `runs.txt` also checks the expected exit status
  and runs the optimized module in Coda's interpreter. Its output and return
  or trap must agree with the two executables.
  On Mac, `check_links` links [C functions](../../../tests/compiler/coda/linux/README.md#functions-of-c) and `check_exports` checks register preservation via [caller.c](../../../tests/compiler/coda/linked/caller.c). Full Mac run:

```sh
work=$(dirname "$(cat .work/boot-path)") sdk=$(xcrun --sdk macosx --show-sdk-path)
api="lyren/build/native/records.lyr .x/native_host.lyr"
steps=$(echo .x/{build_steps,workspace,darwin_sources,darwin_units,coda_tools}.lyr)
bash .x/join.sh $api $steps lyren/build/tests/coda_{tools,native}.lyr |
  "$work/bind" | "$work/link" > "$work/coda.o"
ld -arch arm64 -platform_version macos 13.0 13.0 -syslibroot "$sdk" -lSystem \
  -o "$work/coda-tools" "$work/coda.o"
"$work/coda-tools" "$work/workspace-tools" "$(mktemp -d)" 6 "$sdk" /usr/bin/ld 100 140
```

## Joined and apart

[separate_agrees.lyr](separate_agrees.lyr) builds each program of [apart/](apart/) twice, with its [modules joined and apart](../../coda/split/README.md). It compares the verdicts of `check` and `build`, the output and the exit status, and pins the programs that only a build apart refuses. `crew` has tasks that call functions of two other objects, on other threads on x86-64 Linux, `boxes` has a handler that holds a box which another object drops. In `texts` one object drops the texts that another one makes. It also runs with only 16 MiB, which all the texts together exceed. `waits` has functions of other modules that wait, spawn and open scopes. `named` has variables and fields with the name `scope`, which open none. In `shares` two tasks use the arena of another object, in `spoken` another object writes between two log lines, and `refined` passes refined and linear values between objects.

[`drops`](apart/drops.lyr) releases a file returned in an option by another object. [`drop_exits`](apart/drop_exits.lyr) hands two such options to a third module. The first call returns and the second fails. [`drop_failure`](apart/drop_failure.lyr) catches a failure whose payload holds the only owner. Compare the entire log and exit status to catch a missed or repeated release. [`drop_twice`](apart/drop_twice.lyr) must fail to check or build at the second move and leave no program.

[separate_objects.lyr](separate_objects.lyr) gives `coda_link` objects that do not [agree](../../coda/split/README.md#tasks). [separate_compile.lyr](separate_compile.lyr) runs it with the other tests of separate compilation.

## Cache, budget, and eviction suites

* [user_cache.lyr](user_cache.lyr) runs the [user commands](../shared_cache.md#set-a-directory-once) with private homes, separate configurations and cold workspaces. It checks both access modes, command overrides, distinct results at one label, rejected settings, local fallback and retention after unset.

* [budget.lyr](budget.lyr): tests [cache budgets](../README.md#budget-of-the-cache) (accepts 9 digits with leading zeros and max u32-KiB whole MiB/GiB; rejects 10 digits, bad suffixes, and overflows with no files created), eviction [answers](budget/answers.txt), [suffix grouping](../capacity/entries.lyr) (objects/temps with product, key last), padded byte counts around 1 KiB, spaces in paths, `wc` total line, LRU eviction, warm-build non-eviction, running-task protection, and non-traversal through symlinks to another `.work`.
* [shared.lyr](shared.lyr): tests a [shared directory](../shared_cache.md) across package/mixed fixtures (restored bytes, execution, edits, reverts, failed builds, corruption), offline HTTP origin parsing, batch-index stand-in (3 keys cold, 0 warm, 1 after edit; keys/B0 parity; inline requests only on cold group; action-hash helper counts), and the [conditional cache proof](../shared_cache.md#what-a-cache-hit-must-establish) via the dependent checker (`E37` for bad payload check, wrong-generation token, changed call, [different input](../../../tests/dependent/reject/shared_cache.lyr), dropped state-update induction, fixed generation, stale copy when skipping blob fetch; consumer local image beats unused producer edit unless damaged; [inline proof](../../../tests/dependent/cache_inline.lyr) rejects deleting an index claim on body verification failure).
* [inline.lyr](inline.lyr): compares inline cache reads with clean compilations on Linux and macOS ([checks and proof boundaries](cache_inline.md), [replay](cache_batch.md#compare-native-reads-with-the-proof)).
* [Snapshot tests](../shared_cache.md#one-source-capture-per-action): `pinned_modules` mutates a transitive source after key capture and restores before publication (both workspaces run the captured program); `all_reached` changes output with one specialization.
* Large eviction replies: see [eviction.md](eviction.md) (single survivor, no survivors, full-set ranking).
* Wrapped 32-bit KiB total: 1 KiB budget, root `/w/`, empty graph; notes `linked/tiny` then `linked/00000`..`linked/01023`; sizes `1049600 /w/.config/use.log`, `1 /w/linked/tiny`, and `4294966272` per numbered path (no commas). Sum wraps to 2 KiB; dropping `linked/tiny` leaves 1 KiB. Expect 1 entry, 1 KiB freed, budget `1`, all 1,024 numbered notes in order, blank line, and `/w/linked/tiny\0`. Repeat with log last.
* Zero-size release: 1 KiB budget, root `/w/`, empty graph; notes `linked/a`, `linked/b`, `linked/c`; sizes `1 /w/linked/b`, `0 /w/linked/a`, `1 /w/linked/c`. Releasing `a` frees 0 KiB, so `b` must also go. Expect 2 entries, 1 KiB freed, budget `1`, only `linked/c`, and NUL-terminated paths in listing order (`/w/linked/b` then `/w/linked/a`).

### Rebuild the eviction filter after edits

Splitting [rows.lyr](../capacity/rows.lyr) from [entries.lyr](../capacity/entries.lyr) previously broke incremental builds after the first edit (as did importing the checksum module into `entries.lyr`). Keep the bounded FNV-1a step inside `entries.lyr` for file and assembled names; [evict.lyr](../evict.lyr) uses both. Verify with a packed `lyr` in a disposable checkout with an empty build directory:

1. Run `lyr build //driver:evict` twice (build, then reuse) and save `.work/dev/driver/evict.b0`.
2. Change `"linked"` to `"linkex"` in [evict.lyr](../evict.lyr), rebuild, check `cmp` differs, revert, rebuild, and check `cmp` matches the saved copy byte-for-byte.
3. Repeat edit/rebuild/revert with: slash code `47` -> `46` in `place_bounds` ([entries.lyr](../capacity/entries.lyr)), initial minimum `4294967295` -> `4294967294` ([weights.lyr](../capacity/weights.lyr)), and final slot width `4` -> `5` in `rows.lyr`. Repeat all four edits and restorations once more, keeping product and key throughout.
4. Expect reuse on the next unchanged build; also build `//driver/capacity:rows` to check the `field_ends` import.

## Replay an HTTP cache on macOS

Run `./x boot` first. [cache_httpd.conf](cache_httpd.conf) uses system Apache with a private document root serving only [B0 cache paths](../shared_cache.md#http-store). Run from the repository root on a trusted single-user host with port 18764 free (local processes can write to the store during the run). Use a physical path (`cd -P .`) because Apache returns HTTP 403 on symlinks such as macOS `/var`.

```bash
(
  set -eu; cd -P .
  lyr=$(cat .work/boot-path); url=http://127.0.0.1:18764
  d=$(mktemp -d "$PWD/.work/http.XXXXXXXX"); store=$d/objects/lyren-b0-v1
  mkdir -p "$store/ac" "$store/cas"
  for client in producer consumer damaged duplicate denied; do
    cp -R lyren/build/tests/packages "$d/$client"
  done
  cp -R lyren/build/tests/packages "$d/batch"
  cp -R lyren/build/tests/writes/. "$d/batch/app/"
  /usr/sbin/httpd -X -d "$d" -f "$PWD/lyren/build/tests/cache_httpd.conf" &
  pid=$!; trap 'kill "$pid" 2>/dev/null || true' EXIT
  for i in {1..100}; do kill -0 "$pid"; [ ! -s "$d/httpd.pid" ] || break; sleep 0.05; done
  test "$(cat "$d/httpd.pid")" = "$pid"
  cd "$d"; image=.work/dev/app/run.b0
  (cd producer && "$lyr" --write-shared-cache "$url" build //app:run)
  (cd consumer && "$lyr" --shared-cache "$url" build //app:run 2>../hit)
  grep Restored hit && cmp "producer/$image" "consumer/$image"
  (cd consumer && "$lyr" --shared-cache "$url" build //app:run 2>../warm)
  grep Reused warm
  test "$(awk '{print $1 $3}' requests.log | paste -sd, -)" = GET404,PUT201,PUT201,GET200,GET200

  printf '\n// another action\n' >>duplicate/app/main.lyr
  (cd duplicate && "$lyr" --write-shared-cache "$url" build //app:run)
  test "$(ls "$store/ac" | wc -l)" -eq 2
  blob=$(shasum -a 256 "producer/$image" | awk '{print $1}')
  test "$(ls "$store/cas")" = "$blob"
  # Checked unused edit needs no index request even with publication enabled.
  before=$(wc -l <requests.log)
  cp consumer/shared/constant.lyr original
  sed 's/3735928559/3735928558/' original >consumer/shared/constant.lyr
  (cd consumer && "$lyr" --write-shared-cache "$url" build //app:run 2>../unused)
  grep Reused unused && test "$(wc -l <requests.log)" -eq "$before"
  cp original consumer/shared/constant.lyr

  # New action matching held bytes fetches only the row.
  cp duplicate/app/main.lyr consumer/app/main.lyr
  (cd consumer && "$lyr" --shared-cache "$url" build //app:run 2>../row)
  grep Restored row && test "$(wc -l <requests.log)" -eq "$((before + 1))"
  tail -1 requests.log | grep '^GET /lyren-b0-v1/ac/.* 200 128$'
  cmp "duplicate/$image" "consumer/$image"

  # Damaged local candidate forces CAS fetch on revert.
  cp producer/app/main.lyr consumer/app/main.lyr
  printf damaged >"consumer/$image"
  (cd consumer && "$lyr" --shared-cache "$url" build //app:run 2>../repair)
  grep Restored repair && test "$(wc -l <requests.log)" -eq "$((before + 3))"
  tail -1 requests.log | grep "^GET /lyren-b0-v1/cas/$blob 200 "
  cmp "producer/$image" "consumer/$image"

  printf damaged >"$store/cas/$blob"
  (cd damaged && "$lyr" --shared-cache "$url" build //app:run 2>../miss)
  grep Built miss && cmp "producer/$image" "damaged/$image"
  test "$(cat "$store/cas/$blob")" = damaged

  # Two actions share one image; third needs another.
  for client in plain seed first second; do cp -R batch "$client"; done
  (cd plain && "$lyr" build --jobs 1)
  (cd seed && "$lyr" --write-shared-cache "$url" build --jobs 1)
  for client in first second; do
    before=$(wc -l <requests.log)
    (cd "$client" && "$lyr" --shared-cache "$url" build --jobs 1 2>../batch.log)
    test "$(grep -c Restored batch.log)" -eq 3
    tail -n "+$((before + 1))" requests.log >batch.http
    test "$(awk '/^GET /{print $2}' batch.http | cut -d/ -f3 | paste -sd, -)" = ac,cas,ac,ac,cas
    test "$(grep /ac/ batch.http | sort -u | wc -l)" -eq 3
    for target in direct through other; do
      cmp "plain/.work/dev/app/$target.b0" "$client/.work/dev/app/$target.b0"
    done
  done

  # Helper op 56 (fd 3 reserved for diagnostics): valid local file, fallback to store, misplaced row.
  tools=$(dirname "$lyr")/workspace-tools/lyr-tools
  a=$(printf probe | shasum -a 256 | cut -d' ' -f1)
  b=$(printf yes | shasum -a 256 | cut -d' ' -f1)
  printf '%s%s' "$a" "$b" >"$store/ac/$a"; printf yes >"$store/cas/$b"
  printf '\103\0\0\0%sbad\003\0\0\0yesprobe' "$b" >with_file
  printf '\103\0\0\0%sbad\0\0\0\0probe' "$b" >without_file
  before=$(wc -l <requests.log)
  test "$("$tools" 56 "$url" 3>&2 <with_file)" = "$b"yes
  test "$(wc -l <requests.log)" -eq "$((before + 1))"
  test "$("$tools" 56 "$url" 3>&2 <without_file)" = "$b"yes
  test "$(wc -l <requests.log)" -eq "$((before + 3))"
  tail -1 requests.log | grep "^GET /lyren-b0-v1/cas/$b 200 3$"
  printf '%s%s' "$b" "$b" >"$store/ac/$a"
  printf '\103\0\0\0%syes\0\0\0\0probe' "$b" >valid_copy
  test "$("$tools" 56 "$url" 3>&2 <valid_copy)" = "$a"
  test "$(wc -l <requests.log)" -eq "$((before + 4))"

  rows=$(ls "$store/ac" | wc -l); mv "$store/cas" "$store/away"
  printf '\n// no blob directory\n' >>denied/app/main.lyr
  (cd denied && "$lyr" --write-shared-cache "$url" build //app:run)
  tail -1 requests.log | grep '^PUT /lyren-b0-v1/cas/.* 409 '
  test "$(ls "$store/ac" | wc -l)" -eq "$rows"
)
```

Expected invariants: the first GET misses even if the 404 body exceeds 128 bytes; the second client restores identical bytes and sends no request on warm builds; two distinct actions share one CAS blob; readers leave corruption in place; a failed CAS PUT writes no index row.

See also the [batch replay](cache_batch.md) (read-only CGI, matching rows, local/shared blobs, connection reuse, transfer failure) and the [provider replay](cache_batch.md#check-the-local-hash-provider) (hash process counts, damaged groups sending no keys).
