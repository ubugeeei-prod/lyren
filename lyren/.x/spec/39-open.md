# Decision queue

[38 · Rule concordance](38-rules.md) · [Contents](README.md)

[Specification](README.md) · [All open issues](https://github.com/lyren-lang/lyren/issues)

Use the linked issue for current status. Each design question has a concrete acceptance example there. Closing a question requires incorporating the resolution into the relevant contract and its observations. A prototype choice does not silently decide a full-language question.

The [Lyren record](10-elaboration.md) settles definition syntax,
nominal identity and eligible signature names for #223 and #66. It also
specifies checking boundaries for #68 and the closed #67. Track remaining
work in the open issues. See the [cases](../tests/README.md).

## Decisions still needed

Start with an issue and the smallest pair of programs that distinguishes
the choices. Check [decided Coda work](../../coda/coverage.md#decided-awaiting-implementation)
before treating a missing lowering as a language question.

## Implementation questions

[Floating semantics](15-numeric.md#floating-semantics) settle
[#6408](https://github.com/lyren-lang/lyren/issues/6408). Only arithmetic on
a `fast` type may choose the bits of a NaN it produces.
[RUN.NUM.998](../tests/evaluation/numbers/fast.lyr) checks that ∞ − ∞ gives a NaN.
[RUN.NUM.673](../tests/evaluation/numbers/float_bits.lyr) checks that a NaN
built from bits keeps its payload.

Wasm [batches checks](../../../coda/graph/vectors.md#one-nan) on strict arithmetic results.
To omit a check, use [alias facts](../../../coda/optimizations/memory.md)
(M19) to prove that no reader can observe the bits before the last copy dies
or is overwritten. Compare a private store read only by a floating comparison
with one [copied out](../../../coda/.x/spec/optimization.md#observing-a-stored-nan).

[Law coverage](55-laws-and-goals.md#laws) and [editor goals](55-laws-and-goals.md#open-goals)
are settled. The driver still needs to check the declared pairs in
[these cases](../tests/evidence/claims/proofs.lyr). A goal belongs to a
[document revision](../tests/evidence/goals/reports.lyr). See
[#8200](https://github.com/lyren-lang/lyren/issues/8200).

The linked chapters determine the expected behavior. A pending case
identifies a gap in a particular implementation phase. Close a design
question once the contract and observations answer it. Link both in
the resolution. Track target support through the pending cases and
implementation issues. When an issue explicitly requires execution,
keep it open until that evidence is available.

[Cleanup handlers](29-concurrency.md#closing-and-publication) and their
[execution cases](../tests/evaluation/units/cleanup_handlers.lyr) settle
[#8366](https://github.com/lyren-lang/lyren/issues/8366).
[Fixed integer storage](24-layout.md#fixed-integer-storage) and the
[layout queries](../tests/types/layout/queries.lyr) settle
[#8404](https://github.com/lyren-lang/lyren/issues/8404).
Track lowering and execution separately from these decisions.

[Equality precedence](02-language.md#equality-and-comparison-precedence)
and [guard decisions](06-guards.md#combining-conditions) settle
[#5026](https://github.com/lyren-lang/lyren/pull/5026) and
[#5025](https://github.com/lyren-lang/lyren/pull/5025).
Keep the [parser](../../syntax/README.md) and [guard cases](../tests/evidence/relations/guards.lyr)
in step as the precedence changes.

[Record storage](25-placement.md#recursive-records) determines the
[construction cases](../tests/types/layout/functions.lyr) beyond the declaration
in [#8216](https://github.com/lyren-lang/lyren/pull/8216).
[Constructor arity](02-language.md#constructor-patterns) determines the
[payload cases](../tests/types/matches/payloads.lyr) for
[#7664](https://github.com/lyren-lang/lyren/pull/7664).

[Mask packing](35-abi.md#packing-a-mask) and [shifts](35-abi.md#integer-lane-shifts)
fix the [lane cases](../tests/evaluation/lanes/parts.lyr) for
[#7954](https://github.com/lyren-lang/lyren/pull/7954) and
[#7990](https://github.com/lyren-lang/lyren/pull/7990).
Track [checker support](../../elaborate/lanes.md) separately.

[Task captures](21-resources.md#sharing-and-asynchronous-work) apply to
[callbacks and arrays](../tests/effects/tasks/chosen.lyr) in
[#4247](https://github.com/lyren-lang/lyren/pull/4247). For
[#8178](https://github.com/lyren-lang/lyren/pull/8178) distinguish
[trying a later extractor](06-guards.md#trying-an-arm) from
[generating array cleanup](26-destruction.md#exit-paths).

[Natural subtraction](15-numeric.md#natural-subtraction) settles
[#8154](https://github.com/lyren-lang/lyren/issues/8154).
The [natural difference cases](../tests/evaluation/numbers/natural_difference.lyr)
cover operands, guards, inferred failure and handling. The [index cases](../tests/types/indices/closed.lyr)
cover negative intermediates. Track [operator values and remaining
inference limits](../../elaborate/exact.md#natural-subtraction) separately.

The [match contract](50-regex.md) fixes what a hit proves. The
[stage](../../std/regex/spec.lyr) checks exact starts and raw ranges.
[Rechecking](../../std/regex/ways_spec.lyr) verifies selection at run time.
The [remaining cases](../tests/operations/unicode/regex_views.lyr)
require indexed hits, view evidence and target-width positions.

[Build-time evaluation](52-comptime.md) settles when an argument is
known, which storage is private and how work is charged. Track the
[checker](../../elaborate/stages.md) against [arguments](../tests/effects/staging/known.lyr)
and [state](../tests/effects/staging/local.lyr). Compare the
[evaluator](../../interpret/stages.md) with the [work model](../tests/models.md#build-work-model).

[Pattern coverage](53-coverage.md) requires the same check for matches and
clauses. [Union and guard cases](../tests/types/matches/usefulness.lyr)
run in the checker. [Remaining cases](../tests/types/matches/boundaries.lyr)
include `fin` literals and decoded text inside products. The [checker](../../elaborate/guards.md#coverage)
identifies the hidden arm and the arms in front that take its values. Around an extractor
[the same union](../tests/types/matches/joint_arms.lyr) decides. Numerals that fill
a type only together with an extractor in between remain unnoticed there.

[Refactoring](54-refactoring.md) connects [checked predicates](../../elaborate/slices.md#reading-a-slice-of-any-length),
[local calculations](../tests/inference/numerals/locals.lyr) and
[named effect rows](../tests/effects/rows/named.lyr). Track exported
implications, contextual inference beyond the entry computation and
[editor explanations](54-refactoring.md#what-an-editor-must-explain)
separately from the cases exercised by this stage.

[Measured runs](30-execution.md#native-programs-and-fuel) end with one report after
every thread has stopped. Here the process ends too, but a worker that computes
[first spends its own budget](../../build/commands.md#steps) and may report a second time.

| Issue | Contract | Cases |
| --- | --- | --- |
| [#10256](https://github.com/lyren-lang/lyren/issues/10256) | [Linking several roots](32-toolchain.md#linking-several-roots) | [One build, shared dependencies and stale objects](32-toolchain.md#linking-several-roots) |
| [#10016](https://github.com/lyren-lang/lyren/issues/10016) [#3537](https://github.com/lyren-lang/lyren/issues/3537) | [C entry addresses](../../../coda/.x/spec/host.md#32-exports-with-a-signature) and [device access](../../../coda/.x/spec/wire-v2-records.md#device-operands) | [Reentry and device transactions](../../../coda/.x/tests/extensions.md) |
| [#10249](https://github.com/lyren-lang/lyren/issues/10249) | [Task slots](29-concurrency.md#task-slots) | [Peak demand](../tests/effects/tasks/retention.lyr) |
| [#10213](https://github.com/lyren-lang/lyren/issues/10213) | [State at return](09-types.md#state-at-return) | [Normal and failing exits](../tests/ownership/evidence/stores.lyr) |
| [#10255](https://github.com/lyren-lang/lyren/issues/10255) | [Reindexing a value](27-transport.md#reindexing-a-value) | [Choosing the indices](../tests/types/proofs/casts.lyr) |
| [#10015](https://github.com/lyren-lang/lyren/issues/10015) | [Providers in a program](25-placement.md#providers-in-a-program) | [Delegation and release](../tests/ownership/resources/blocks.lyr) |
| [#10270](https://github.com/lyren-lang/lyren/issues/10270) | [Raw pointer results](35-abi.md#raw-pointer-results) | [Extents](../tests/abi/link/metadata.lyr) |
| [#8763](https://github.com/lyren-lang/lyren/issues/8763) | [Byte order of lanes](35-abi.md#byte-order-of-lanes) | [Encoding, decoding and bounds](../tests/evaluation/lanes/memory.lyr) |
| [#8625](https://github.com/lyren-lang/lyren/issues/8625) | [Read-only file views](19-services.md#read-only-file-views) | [Scoped file access](../tests/effects/host/opened.lyr) |
| [#10047](https://github.com/lyren-lang/lyren/issues/10047) | [Source correspondence](45-inspection.md#source-correspondence) | [Origins](../tests/inspection.jsonl) |
| [#9988](https://github.com/lyren-lang/lyren/issues/9988) [#10154](https://github.com/lyren-lang/lyren/issues/10154) [#10244](https://github.com/lyren-lang/lyren/issues/10244) | [Borrow checking](26-destruction.md#borrow-checking) and [delayed calls](26-destruction.md#loans-across-delayed-calls) | [Order](../tests/ownership/borrows/unnamed_order.lyr), [partial applications](../tests/ownership/borrows/unnamed_kept.lyr) and [future and lazy bodies](../tests/ownership/borrows/tasks.lyr) |
| [#3105](https://github.com/lyren-lang/lyren/issues/3105) [#3377](https://github.com/lyren-lang/lyren/issues/3377) [#3489](https://github.com/lyren-lang/lyren/issues/3489) | [Exclusive arguments](21-resources.md) | [origins](../tests/ownership/places/origins.lyr) |
| [#3111](https://github.com/lyren-lang/lyren/issues/3111) | [Shared ownership and workers](21-resources.md) | [handles](../tests/ownership/sharing/handles.lyr), [workers](../tests/ownership/sharing/workers.lyr) |
| [#3348](https://github.com/lyren-lang/lyren/issues/3348) [#3114](https://github.com/lyren-lang/lyren/issues/3114) | [Initialization and cleanup](26-destruction.md) | [initialization](../tests/ownership/places/initialization.lyr), [fields one by one](../tests/ownership/places/empty_types.lyr), [destructors](../tests/ownership/places/destructors.lyr) |
| [#3349](https://github.com/lyren-lang/lyren/issues/3349) [#3098](https://github.com/lyren-lang/lyren/issues/3098) | [Pointer and device access](23-provenance.md) | [access](../tests/ownership/pointers/access.lyr) |
| [#3466](https://github.com/lyren-lang/lyren/issues/3466) [#3495](https://github.com/lyren-lang/lyren/issues/3495) | [Text ownership](14-data.md) | [literals](../tests/ownership/text/literals.lyr) |
| [#3465](https://github.com/lyren-lang/lyren/issues/3465) [#3379](https://github.com/lyren-lang/lyren/issues/3379) | [Stable projections](08-recursion.md) | [measures](../tests/types/stability/measures.lyr), [parts](../tests/types/stability/parts.lyr) |
| [#3241](https://github.com/lyren-lang/lyren/issues/3241) | [Product declarations](07-defaults.md) | [measures](../tests/types/stability/measures.lyr) |
| [#3165](https://github.com/lyren-lang/lyren/issues/3165) | [Latent effects](28-computation.md) | [order](../tests/effects/joins/order.lyr) |
| [#3218](https://github.com/lyren-lang/lyren/issues/3218) | [Failure order](21-resources.md) | [failures](../tests/effects/joins/failures.lyr) |
| [#3104](https://github.com/lyren-lang/lyren/issues/3104) [#3493](https://github.com/lyren-lang/lyren/issues/3493) | [Failure values and bounds](30-execution.md) | [failures](../tests/effects/joins/failures.lyr) |
| [#3108](https://github.com/lyren-lang/lyren/issues/3108) [#3116](https://github.com/lyren-lang/lyren/issues/3116) | [Exact integers and shifts](15-numeric.md) | [runtime](../tests/types/arithmetic/runtime.lyr) |
| [#3115](https://github.com/lyren-lang/lyren/issues/3115) | [Conversions](15-numeric.md) | [conversions](../tests/types/arithmetic/conversions.lyr) |
| [#3320](https://github.com/lyren-lang/lyren/issues/3320) | [Reference layout](24-layout.md) | [signatures](../tests/abi/boundaries/signatures.lyr) |
| [#3106](https://github.com/lyren-lang/lyren/issues/3106) [#3107](https://github.com/lyren-lang/lyren/issues/3107) [#3109](https://github.com/lyren-lang/lyren/issues/3109) | [Targets, callbacks and SIMD](35-abi.md) | [signatures](../tests/abi/boundaries/signatures.lyr) |
| [#3432](https://github.com/lyren-lang/lyren/issues/3432) [#3239](https://github.com/lyren-lang/lyren/issues/3239) | [Bootstrap limits](00-design.md) | [S0](s0/nested-calls.md) |
| [#72](https://github.com/lyren-lang/lyren/issues/72) | [Implicit bindings](18-interfaces.md#implicit-bindings) | [Selection](../tests/inference/evidence/selection.lyr) |
| [#77](https://github.com/lyren-lang/lyren/issues/77) | [Operator groups](02-language.md#declaring-operator-groups) | [Precedence](../tests/inference/operators/groups.lyr) |
| [#69](https://github.com/lyren-lang/lyren/issues/69) | [Size dependencies](25-placement.md#finite-representation-and-costs) | [Functions](../tests/types/layout/functions.lyr) |
| [#3298](https://github.com/lyren-lang/lyren/issues/3298) | [Relevance](10-elaboration.md#inferred-erasure-and-explicit-zero) | [Erasure](../tests/types/erasure/evidence.lyr) |
| [#3297](https://github.com/lyren-lang/lyren/issues/3297) | [Owned state](../../../coda/.x/spec/ownership.md) | [Verifier scenarios](../../../coda/.x/tests/ownership.md) |
| [#4555](https://github.com/lyren-lang/lyren/issues/4555) | [Text patterns](14-data.md#text-patterns) and [extractors](06-guards.md#extractor-patterns) | [Captures](../tests/types/text/patterns.lyr) and [decomposition](../tests/operations/unicode/decomposition.lyr) |
| [#7646](https://github.com/lyren-lang/lyren/issues/7646) | [Rendering a value](14-data.md#rendering-a-value) and [numbers in text](15-numeric.md#numbers-in-text) | [Holes](../tests/types/text/rendering.lyr) and [numeric controls](../tests/operations/unicode/rendering.lyr) |
| [#7765](https://github.com/lyren-lang/lyren/issues/7765) | [Line callback arguments](49-unicode.md#blocks-counting-and-stopping) | [Captures and direct native execution](../tests/operations/unicode/line_callbacks.lyr) |
| [#7797](https://github.com/lyren-lang/lyren/issues/7797) [#7807](https://github.com/lyren-lang/lyren/issues/7807) | [Channel commitment and cancellation](51-channels.md) | [Finite transitions](../tests/effects/tasks/line_model.lyr) and [scheduled transfers](../tests/effects/tasks/channel.lyr). Verify the drivers with the same endpoint after cancellation. |
| [#6839](https://github.com/lyren-lang/lyren/issues/6839) [#7507](https://github.com/lyren-lang/lyren/issues/7507) [#7542](https://github.com/lyren-lang/lyren/issues/7542) | [Literal ownership](14-data.md#literal-ownership) and [prefix reuse](14-data.md#reusing-a-text-prefix) | [Loans and provider calls](../tests/ownership/text/prefix.lyr) |
| [#3575](https://github.com/lyren-lang/lyren/issues/3575) [#10014](https://github.com/lyren-lang/lyren/issues/10014) | [Stack depth and effects](31-cost.md#depth-and-effects) | [Capacity and cleanup](../tests/ownership/resources/depth.lyr) |
| [#3597](https://github.com/lyren-lang/lyren/issues/3597) | [Ownership of digits](15-numeric.md#ownership-of-digits) | [Independent owners](../tests/types/arithmetic/digits.lyr) |
| [#3650](https://github.com/lyren-lang/lyren/issues/3650) | [Values behind a loan](26-destruction.md#values-behind-a-loan) | [Operators and interpolation](../tests/inference/operators/shown.lyr) |
| [#3852](https://github.com/lyren-lang/lyren/issues/3852) | [Square root](15-numeric.md#square-root) | [Bits and names](../tests/types/arithmetic/roots.lyr) |
| [#3582](https://github.com/lyren-lang/lyren/issues/3582) [#10069](https://github.com/lyren-lang/lyren/issues/10069) | [Recursive suspension](28-computation.md#recursive-suspension) and [boxed futures](28-computation.md#boxed-futures) | [Retention](../tests/effects/tasks/retention.lyr) |
| [#3567](https://github.com/lyren-lang/lyren/issues/3567) [#3598](https://github.com/lyren-lang/lyren/issues/3598) | [Backing storage](25-placement.md#backing-storage) and [provider observations](25-placement.md#what-the-provider-observes) | [Backing cases](../tests/evaluation/units/backing.lyr) |
| [#3566](https://github.com/lyren-lang/lyren/issues/3566) [#9956](https://github.com/lyren-lang/lyren/issues/9956) | [Construction effects](14-data.md#literal-ownership) | [Owned text](../tests/ownership/text/construction.lyr) |
| [#66](https://github.com/lyren-lang/lyren/issues/66) [#72](https://github.com/lyren-lang/lyren/issues/72) | [Types without their constructors](18-interfaces.md#types-without-their-constructors) | [Sealed types](../tests/library/modules/sealed.lyr) |
| [#9318](https://github.com/lyren-lang/lyren/issues/9318) [#9428](https://github.com/lyren-lang/lyren/issues/9428) | [Values behind a dictionary](56-dynamic-dispatch.md) | [Packages](../tests/types/layout/packages.lyr) |
| [#9316](https://github.com/lyren-lang/lyren/issues/9316) | [Counted loans of a cell](21-resources.md#counted-owners-and-synchronization) | [Guards](../tests/ownership/sharing/ref_cells.lyr) |
| [#9317](https://github.com/lyren-lang/lyren/issues/9317) | [Blocks of a provider](43-operations.md#blocks-of-a-provider) | [Blocks](../tests/ownership/resources/blocks.lyr) |
| [#9352](https://github.com/lyren-lang/lyren/issues/9352) | [Types without a word of their own](15-numeric.md#types-without-a-word-of-their-own) | [Formats and widths](../tests/types/arithmetic/named_formats.lyr) |
| [#9353](https://github.com/lyren-lang/lyren/issues/9353) | [Rounding and flags](15-numeric.md#rounding-and-flags) | [Modes](../tests/types/arithmetic/rounding.lyr) |
| [#9354](https://github.com/lyren-lang/lyren/issues/9354) | [Working with decimals](15-numeric.md#working-with-decimals) | [Decimals](../tests/types/arithmetic/decimals.lyr) |
| [#9355](https://github.com/lyren-lang/lyren/issues/9355) | [Writing a contract](31-cost.md#writing-a-contract) | [Contracts](../tests/ownership/resources/contracts.lyr) |
| [#9277](https://github.com/lyren-lang/lyren/issues/9277) [#9518](https://github.com/lyren-lang/lyren/issues/9518) | [What tasks share](29-concurrency.md#what-tasks-share-with-their-surroundings) | [Output and handlers](../tests/effects/tasks/around.lyr) |
| [#9541](https://github.com/lyren-lang/lyren/issues/9541) | [Typed channels](51-channels.md#typed-channels) | [Ends of a channel](../tests/effects/tasks/ends.lyr) |
| [#9674](https://github.com/lyren-lang/lyren/issues/9674) | [Cancelled clauses](28-computation.md#cancelled-clauses) | [Owners](../tests/effects/handlers/cancelled_owners.lyr) |
| [#8414](https://github.com/lyren-lang/lyren/issues/8414) | [Rows](28-computation.md#rows) | [Answers at once](../tests/effects/rows/steady.lyr) |
| [#9855](https://github.com/lyren-lang/lyren/issues/9855) | [Literal ownership](14-data.md#literal-ownership) | [Texts of an arena](../tests/ownership/text/served.lyr) |
| [#9913](https://github.com/lyren-lang/lyren/issues/9913) | [Output](30-execution.md#output) | [Forms](../tests/evaluation/programs/forms.lyr) |
| [#4502](https://github.com/lyren-lang/lyren/issues/4502) [#4869](https://github.com/lyren-lang/lyren/issues/4869) | [Text views](14-data.md#text-operations) and [positions](49-unicode.md#positions-belong-to-a-view) | [Text operations](../tests/operations/README.md#text-operations) |

## [#223](https://github.com/lyren-lang/lyren/issues/223) Typed clauses and uniform definitions

The [proposal and acceptance cases](04-typed-clauses.md) cover dependent results, proof checking, static overloads and the existing nominal declaration conflict. [S0 revision 7](s0/#uniform-definitions-in-revision-7) implements a restricted, backwards-compatible subset.

## [#64](https://github.com/lyren-lang/lyren/issues/64) Integer division

[Stage semantics and migration](16-division.md) are settled.
Track implementation and differential replay against the [acceptance cases](../tests/division.jsonl).

## [#65](https://github.com/lyren-lang/lyren/issues/65) Disambiguate clause bars, bitwise OR and nested expression boundaries

[Clause boundaries](05-bars.md) and [pure guards](06-guards.md) are settled.
The [syntax tests](../../../tests/compiler/syntax/README.md) replay all
[bar cases](../tests/syntax/bars/).
For [operator groups](02-language.md#declaring-operator-groups)
with no order between them, the [group cases](../tests/inference/operators/groups.lyr)
reject the second operator in either declaration order (INF.GROUP.006 and
INF.GROUP.007). Parentheses select the inner operation in INF.GROUP.008.
The wider syntax extension question remains with
[#77](https://github.com/lyren-lang/lyren/issues/77).

Scope — Book pp. 25–28, 45, 294, R229–R240

## [#66](https://github.com/lyren-lang/lyren/issues/66) Specify generalization, default construction and ambiguity boundaries

Pure let bindings can generalize, a mutable cell cannot acquire unrelated types, and coord () should use defaults. No capitalization rule or implicit spelling correction is intended.

[Construction and default derivation](07-defaults.md) settle the evaluation order and the `new representation with` spelling. Track remaining [scenario coverage](../../../tests/compiler/defaults/rows.txt) and generic specialization separately.

Scope — Book pp. 20–24, 32–39, 285, R116, R124, R141, R158–R171

## [#68](https://github.com/lyren-lang/lyren/issues/68) Define the cubical kernel and transport of resource-bearing types

[transport](27-transport.md) · [kernel](12-kernel.md) · [model of faces and systems](../../../tests/compiler/faces/README.md). Track mechanization and the [pending rows](../../../tests/compiler/faces/rows.txt).

Scope — Book pp. 117–125, 289, R061–R064

## [#69](https://github.com/lyren-lang/lyren/issues/69) Settle recursive representation, positivity and productivity

[placement](25-placement.md) · [recursion](08-recursion.md) · [interfaces](18-interfaces.md). Check recursive layout and productivity.

Scope — Book pp. 18–19, 41, 56, 90, R043–R048

## [#70](https://github.com/lyren-lang/lyren/issues/70) Formalize place conflicts, provenance and partial initialization

[provenance](23-provenance.md) · [destruction](26-destruction.md) · [interfaces](18-interfaces.md). Validate optimizers against the loan model.

Scope — Book pp. 50–54, 62–84, R007–R019, R069–R093

## [#71](https://github.com/lyren-lang/lyren/issues/71) Choose numeric formats, width limits and conversion guarantees

[numeric](15-numeric.md). Replay exact bit vectors.

Scope — Book pp. 38, 45, 78–79, 290–291, R096–R141, R189–R193

## [#72](https://github.com/lyren-lang/lyren/issues/72) Specify module loading, sealing and dictionary coherence

[interfaces](18-interfaces.md). Verify separate compilation.

Scope — Book pp. 102–116, 168–172, R026–R030, R059–R060, R236, R253

## [#73](https://github.com/lyren-lang/lyren/issues/73) Define cancellation, lock recovery and bounded failure reporting

[concurrency](29-concurrency.md) · [scheduler model](../tests/models.md#scheduler-model). Replay the traces of compiled tasks. [Resumptions are one-shot](29-concurrency.md#commitment).

Scope — Book pp. 43–44, 68–69, 85–94, R020–R025, R049–R058

## [#74](https://github.com/lyren-lang/lyren/issues/74) Version the standard library surface and capability profiles

[services](19-services.md) · [operation families](43-operations.md). Track per-operation typed signatures and implementations.

Scope — Book pp. 104–109, 130–199, R026–R029

## [#75](https://github.com/lyren-lang/lyren/issues/75) Specify external ABI, target layout and Wasm component boundaries

[abi](35-abi.md) · [freestanding](36-freestanding.md). Track foreign peers, board tests and final images.

Scope — Book pp. 79–84, 129, 297–298, R079–R089

## [#76](https://github.com/lyren-lang/lyren/issues/76) Define artifact compatibility and cache eviction contracts

[artifacts](34-artifacts.md) · [cache model](../tests/models.md#cache-model). Check malformed containers and cache equivalence.

Scope — Book pp. 129, 298–304, tests/edits.jsonl, tests/compat.jsonl

## [#77](https://github.com/lyren-lang/lyren/issues/77) Freeze lexical profiles and scoped syntax extension contracts

[syntax](03-syntax.md). Check lossless incremental editing.

Scope — Book pp. 293–294, R189–R269

## Implementation and verification

These work items track implementation or evidence independently of the decisions above. Retain the issue links as history after completion.

- [#6](https://github.com/lyren-lang/lyren/issues/6) feat(bootstrap): implement the C0 front end in S0
- [#7](https://github.com/lyren-lang/lyren/issues/7) feat(bootstrap): lower C0 programs to B0
- [#8](https://github.com/lyren-lang/lyren/issues/8) test(bootstrap): audit the first hand-translated C0 image
- [#9](https://github.com/lyren-lang/lyren/issues/9) feat(bootstrap): emit static Linux x86-64 executables
- [#10](https://github.com/lyren-lang/lyren/issues/10) feat(compiler): introduce C1 modules, polymorphism and borrowing
- [#11](https://github.com/lyren-lang/lyren/issues/11) feat(compiler): introduce C2 effects and dependent elaboration
- [#12](https://github.com/lyren-lang/lyren/issues/12) feat(kernel): recheck elaborated proof evidence
- [#13](https://github.com/lyren-lang/lyren/issues/13) feat(compiler): extend C3 to paths and universes
- [#14](https://github.com/lyren-lang/lyren/issues/14) test(bootstrap): compare successive compiler generations
- [#15](https://github.com/lyren-lang/lyren/issues/15) feat(syntax): share lossless parsing and name resolution
- [#16](https://github.com/lyren-lang/lyren/issues/16) feat(compiler): lower checked runtime terms to Coda
- [#17](https://github.com/lyren-lang/lyren/issues/17) feat(ir): extend Coda beyond single-block i32
- [#18](https://github.com/lyren-lang/lyren/issues/18) feat(tooling): share incremental queries with the editor and formatter
- [#19](https://github.com/lyren-lang/lyren/issues/19) feat(build): persist content-addressed incremental artifacts
- [#20](https://github.com/lyren-lang/lyren/issues/20) feat(packages): lock dependencies and enforce edition boundaries
- [#21](https://github.com/lyren-lang/lyren/issues/21) perf(ir): measure selective cross-module optimization
- [#22](https://github.com/lyren-lang/lyren/issues/22) test(spec): track executable coverage across all draft rules
- [#24](https://github.com/lyren-lang/lyren/issues/24) refactor(tests): move the corpus runner, reference adapter and literal checks to Lyren
- [#25](https://github.com/lyren-lang/lyren/issues/25) refactor(tests): port build and compatibility models to Lyren
- [#26](https://github.com/lyren-lang/lyren/issues/26) refactor(ir): port standalone Coda and its tools to Lyren
- [#27](https://github.com/lyren-lang/lyren/issues/27) refactor(tooling): port the document model and edit tests to Lyren
- [#28](https://github.com/lyren-lang/lyren/issues/28) build: replace shell replay with a Lyren driver
- [#29](https://github.com/lyren-lang/lyren/issues/29) build(bootstrap): replace the host seed with a reproducible Lyren image
- [#34](https://github.com/lyren-lang/lyren/issues/34) docs(book): replace embedded JavaScript with static Lyren-generated navigation
- [#58](https://github.com/lyren-lang/lyren/issues/58) feat(tooling): normalize declaration spacing with a Lyren formatter
- [#61](https://github.com/lyren-lang/lyren/issues/61) feat(native): emit static Linux x86-64 ELF from checked B0 records
- [#62](https://github.com/lyren-lang/lyren/issues/62) test(native): compare generated Linux programs with the B0 interpreter
- [#63](https://github.com/lyren-lang/lyren/issues/63) feat(bootstrap): rebuild C0 and its Linux backend using their native outputs
