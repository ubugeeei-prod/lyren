# Decision queue

[38 · Rule concordance](38-rules.md) · [Contents](README.md)

[Specification](README.md) · [All open issues](https://github.com/ubugeeei-prod/lyren/issues)

Use the linked issue for current status. Each design question has a concrete acceptance example there. Closing a question requires incorporating the resolution into the relevant contract and its observations. A prototype choice does not silently decide a full-language question.

The [next-dialect record](10-elaboration.md) settles definition syntax,
nominal identity and eligible signature names for #223 and #66. It also
specifies checking boundaries for #68 and the closed #67. Track remaining
work in the open issues. See the [cases](../tests/README.md).

## Implementation questions

The linked chapters determine the expected behavior. A pending case
identifies a gap in a particular implementation phase. Close a design
question once the contract and observations answer it. Link both in
the resolution. Track target support through the pending cases and
implementation issues. When an issue explicitly requires execution,
keep it open until that evidence is available.

| Issue | Contract | Cases |
| --- | --- | --- |
| [#3105](https://github.com/ubugeeei-prod/lyren/issues/3105) [#3377](https://github.com/ubugeeei-prod/lyren/issues/3377) [#3489](https://github.com/ubugeeei-prod/lyren/issues/3489) | [Exclusive arguments](21-resources.md) | [origins](../tests/ownership/places/origins.lyr) |
| [#3111](https://github.com/ubugeeei-prod/lyren/issues/3111) | [Shared ownership and workers](21-resources.md) | [handles](../tests/ownership/sharing/handles.lyr), [workers](../tests/ownership/sharing/workers.lyr) |
| [#3348](https://github.com/ubugeeei-prod/lyren/issues/3348) [#3114](https://github.com/ubugeeei-prod/lyren/issues/3114) | [Initialization and cleanup](26-destruction.md) | [initialization](../tests/ownership/places/initialization.lyr), [destructors](../tests/ownership/places/destructors.lyr) |
| [#3349](https://github.com/ubugeeei-prod/lyren/issues/3349) [#3098](https://github.com/ubugeeei-prod/lyren/issues/3098) | [Pointer and device access](23-provenance.md) | [access](../tests/ownership/pointers/access.lyr) |
| [#3466](https://github.com/ubugeeei-prod/lyren/issues/3466) [#3495](https://github.com/ubugeeei-prod/lyren/issues/3495) | [Text ownership](14-data.md) | [literals](../tests/ownership/text/literals.lyr) |
| [#3465](https://github.com/ubugeeei-prod/lyren/issues/3465) [#3379](https://github.com/ubugeeei-prod/lyren/issues/3379) | [Stable projections](08-recursion.md) | [measures](../tests/types/stability/measures.lyr), [parts](../tests/types/stability/parts.lyr) |
| [#3241](https://github.com/ubugeeei-prod/lyren/issues/3241) | [Product declarations](07-defaults.md) | [measures](../tests/types/stability/measures.lyr) |
| [#3165](https://github.com/ubugeeei-prod/lyren/issues/3165) | [Latent effects](28-computation.md) | [order](../tests/effects/joins/order.lyr) |
| [#3218](https://github.com/ubugeeei-prod/lyren/issues/3218) | [Failure order](21-resources.md) | [failures](../tests/effects/joins/failures.lyr) |
| [#3104](https://github.com/ubugeeei-prod/lyren/issues/3104) [#3493](https://github.com/ubugeeei-prod/lyren/issues/3493) | [Failure values and bounds](30-execution.md) | [failures](../tests/effects/joins/failures.lyr) |
| [#3108](https://github.com/ubugeeei-prod/lyren/issues/3108) [#3116](https://github.com/ubugeeei-prod/lyren/issues/3116) | [Exact integers and shifts](15-numeric.md) | [runtime](../tests/types/arithmetic/runtime.lyr) |
| [#3115](https://github.com/ubugeeei-prod/lyren/issues/3115) | [Conversions](15-numeric.md) | [conversions](../tests/types/arithmetic/conversions.lyr) |
| [#3320](https://github.com/ubugeeei-prod/lyren/issues/3320) | [Reference layout](24-layout.md) | [signatures](../tests/abi/boundaries/signatures.lyr) |
| [#3106](https://github.com/ubugeeei-prod/lyren/issues/3106) [#3107](https://github.com/ubugeeei-prod/lyren/issues/3107) [#3109](https://github.com/ubugeeei-prod/lyren/issues/3109) | [Targets, callbacks and SIMD](35-abi.md) | [signatures](../tests/abi/boundaries/signatures.lyr) |
| [#3432](https://github.com/ubugeeei-prod/lyren/issues/3432) [#3239](https://github.com/ubugeeei-prod/lyren/issues/3239) | [Bootstrap limits](00-design.md) | [S0](s0/nested-calls.md) |
| [#72](https://github.com/ubugeeei-prod/lyren/issues/72) | [Implicit bindings](18-interfaces.md#implicit-bindings) | [Selection](../tests/inference/evidence/selection.lyr) |
| [#77](https://github.com/ubugeeei-prod/lyren/issues/77) | [Operator groups](02-language.md#declaring-operator-groups) | [Precedence](../tests/inference/operators/groups.lyr) |
| [#69](https://github.com/ubugeeei-prod/lyren/issues/69) | [Size dependencies](25-placement.md#finite-representation-and-costs) | [Functions](../tests/types/layout/functions.lyr) |
| [#3298](https://github.com/ubugeeei-prod/lyren/issues/3298) | [Relevance](10-elaboration.md#inferred-erasure-and-explicit-zero) | [Erasure](../tests/types/erasure/evidence.lyr) |
| [#3297](https://github.com/ubugeeei-prod/lyren/issues/3297) | [Owned state](../../../coda/.x/spec/ownership.md) | [Verifier scenarios](../../../coda/.x/tests/ownership.md) |

## [#223](https://github.com/ubugeeei-prod/lyren/issues/223) Typed clauses and uniform definitions

The [proposal and acceptance cases](04-typed-clauses.md) cover dependent results, proof checking, static overloads and the existing nominal declaration conflict. [S0 revision 7](s0/#uniform-definitions-in-revision-7) implements a restricted, backwards-compatible subset.

## [#64](https://github.com/ubugeeei-prod/lyren/issues/64) Integer division

[Stage semantics and migration](16-division.md) are settled.
Track implementation and differential replay against the [acceptance cases](../tests/division.jsonl).

## [#65](https://github.com/ubugeeei-prod/lyren/issues/65) Disambiguate clause bars, bitwise OR and nested expression boundaries

[Clause boundaries](05-bars.md) and [pure guards](06-guards.md) are settled.
The [syntax tests](../../../tests/compiler/syntax/README.md) replay all
[bar cases](../tests/bars.jsonl). One case is left, operators without an order
between them. It needs the operator declarations of
[#77](https://github.com/ubugeeei-prod/lyren/issues/77).

Scope — Book pp. 25–28, 45, 294, R229–R240

## [#66](https://github.com/ubugeeei-prod/lyren/issues/66) Specify generalization, default construction and ambiguity boundaries

Pure let bindings can generalize, a mutable cell cannot acquire unrelated types, and coord () should use defaults. No capitalization rule or implicit spelling correction is intended.

[Construction and default derivation](07-defaults.md) settle the evaluation order and the `new representation with` spelling. Track remaining [scenario coverage](../../../tests/compiler/defaults/rows.txt) and generic specialization separately.

Scope — Book pp. 20–24, 32–39, 285, R116, R124, R141, R158–R171

## [#68](https://github.com/ubugeeei-prod/lyren/issues/68) Define the cubical kernel and transport of resource-bearing types

[transport](27-transport.md) · [kernel](12-kernel.md) · [model of faces and systems](../../../tests/compiler/faces/README.md). Track mechanization and the [pending rows](../../../tests/compiler/faces/rows.txt).

Scope — Book pp. 117–125, 289, R061–R064

## [#69](https://github.com/ubugeeei-prod/lyren/issues/69) Settle recursive representation, positivity and productivity

[placement](25-placement.md) · [recursion](08-recursion.md) · [interfaces](18-interfaces.md). Check recursive layout and productivity.

Scope — Book pp. 18–19, 41, 56, 90, R043–R048

## [#70](https://github.com/ubugeeei-prod/lyren/issues/70) Formalize place conflicts, provenance and partial initialization

[provenance](23-provenance.md) · [destruction](26-destruction.md) · [interfaces](18-interfaces.md). Validate optimizers against the loan model.

Scope — Book pp. 50–54, 62–84, R007–R019, R069–R093

## [#71](https://github.com/ubugeeei-prod/lyren/issues/71) Choose numeric formats, width limits and conversion guarantees

[numeric](15-numeric.md). Replay exact bit vectors.

Scope — Book pp. 38, 45, 78–79, 290–291, R096–R141, R189–R193

## [#72](https://github.com/ubugeeei-prod/lyren/issues/72) Specify module loading, sealing and dictionary coherence

[interfaces](18-interfaces.md). Verify separate compilation.

Scope — Book pp. 102–116, 168–172, R026–R030, R059–R060, R236, R253

## [#73](https://github.com/ubugeeei-prod/lyren/issues/73) Define cancellation, lock recovery and bounded failure reporting

[concurrency](29-concurrency.md) · [scheduler model](../tests/models.md#scheduler-model). Replay the traces of compiled tasks. State when a continuation may be cloned, if ever.

Scope — Book pp. 43–44, 68–69, 85–94, R020–R025, R049–R058

## [#74](https://github.com/ubugeeei-prod/lyren/issues/74) Version the standard library surface and capability profiles

[services](19-services.md) · [operation families](43-operations.md). Track per-operation typed signatures and implementations.

Scope — Book pp. 104–109, 130–199, R026–R029

## [#75](https://github.com/ubugeeei-prod/lyren/issues/75) Specify external ABI, target layout and Wasm component boundaries

[abi](35-abi.md) · [freestanding](36-freestanding.md). Track foreign peers, board tests and final images.

Scope — Book pp. 79–84, 129, 297–298, R079–R089

## [#76](https://github.com/ubugeeei-prod/lyren/issues/76) Define artifact compatibility and cache eviction contracts

[artifacts](34-artifacts.md) · [cache model](../tests/models.md#cache-model). Check malformed containers and cache equivalence.

Scope — Book pp. 129, 298–304, tests/edits.jsonl, tests/compat.jsonl

## [#77](https://github.com/ubugeeei-prod/lyren/issues/77) Freeze lexical profiles and scoped syntax extension contracts

[syntax](03-syntax.md). Check lossless incremental editing.

Scope — Book pp. 293–294, R189–R269

## Implementation and verification

These work items track implementation or evidence independently of the decisions above. Retain the issue links as history after completion.

- [#6](https://github.com/ubugeeei-prod/lyren/issues/6) feat(bootstrap): implement the C0 front end in S0
- [#7](https://github.com/ubugeeei-prod/lyren/issues/7) feat(bootstrap): lower C0 programs to B0
- [#8](https://github.com/ubugeeei-prod/lyren/issues/8) test(bootstrap): audit the first hand-translated C0 image
- [#9](https://github.com/ubugeeei-prod/lyren/issues/9) feat(bootstrap): emit static Linux x86-64 executables
- [#10](https://github.com/ubugeeei-prod/lyren/issues/10) feat(compiler): introduce C1 modules, polymorphism and borrowing
- [#11](https://github.com/ubugeeei-prod/lyren/issues/11) feat(compiler): introduce C2 effects and dependent elaboration
- [#12](https://github.com/ubugeeei-prod/lyren/issues/12) feat(kernel): recheck elaborated proof evidence
- [#13](https://github.com/ubugeeei-prod/lyren/issues/13) feat(compiler): extend C3 to paths and universes
- [#14](https://github.com/ubugeeei-prod/lyren/issues/14) test(bootstrap): compare successive compiler generations
- [#15](https://github.com/ubugeeei-prod/lyren/issues/15) feat(syntax): share lossless parsing and name resolution
- [#16](https://github.com/ubugeeei-prod/lyren/issues/16) feat(compiler): lower checked runtime terms to Coda
- [#17](https://github.com/ubugeeei-prod/lyren/issues/17) feat(ir): extend Coda beyond single-block i32
- [#18](https://github.com/ubugeeei-prod/lyren/issues/18) feat(tooling): share incremental queries with the editor and formatter
- [#19](https://github.com/ubugeeei-prod/lyren/issues/19) feat(build): persist content-addressed incremental artifacts
- [#20](https://github.com/ubugeeei-prod/lyren/issues/20) feat(packages): lock dependencies and enforce edition boundaries
- [#21](https://github.com/ubugeeei-prod/lyren/issues/21) perf(ir): measure selective cross-module optimization
- [#22](https://github.com/ubugeeei-prod/lyren/issues/22) test(spec): track executable coverage across all draft rules
- [#24](https://github.com/ubugeeei-prod/lyren/issues/24) refactor(tests): move the corpus runner, reference adapter and literal checks to Lyren
- [#25](https://github.com/ubugeeei-prod/lyren/issues/25) refactor(tests): port build and compatibility models to Lyren
- [#26](https://github.com/ubugeeei-prod/lyren/issues/26) refactor(ir): port standalone Coda and its tools to Lyren
- [#27](https://github.com/ubugeeei-prod/lyren/issues/27) refactor(tooling): port the document model and edit tests to Lyren
- [#28](https://github.com/ubugeeei-prod/lyren/issues/28) build: replace shell replay with a Lyren driver
- [#29](https://github.com/ubugeeei-prod/lyren/issues/29) build(bootstrap): replace the host seed with a reproducible Lyren image
- [#34](https://github.com/ubugeeei-prod/lyren/issues/34) docs(book): replace embedded JavaScript with static Lyren-generated navigation
- [#58](https://github.com/ubugeeei-prod/lyren/issues/58) feat(tooling): normalize declaration spacing with a Lyren formatter
- [#61](https://github.com/ubugeeei-prod/lyren/issues/61) feat(native): emit static Linux x86-64 ELF from checked B0 records
- [#62](https://github.com/ubugeeei-prod/lyren/issues/62) test(native): compare generated Linux programs with the B0 interpreter
- [#63](https://github.com/ubugeeei-prod/lyren/issues/63) feat(bootstrap): rebuild C0 and its Linux backend using their native outputs
