# Decision queue

[Specification](README.md) · [All open issues](https://github.com/ubugeeei-prod/lyren/issues)

Use the linked issue for current status. Each design question has a concrete acceptance example there. Closing a question requires incorporating the resolution into the relevant contract and its observations. A prototype choice does not silently decide a full-language question.

The [next-dialect record](elaboration.md) settles definition syntax,
nominal identity and eligible signature names for #223 and #66. It also
specifies checking boundaries for #67 and #68. Track remaining work in
those issues. See the [acceptance corpus](../tests/elaboration/).

## [#223](https://github.com/ubugeeei-prod/lyren/issues/223) Typed clauses and uniform definitions

The [proposal and acceptance cases](typed-clauses.md) cover dependent results, proof checking, static overloads and the existing nominal declaration conflict. [S0 revision 7](s0/#uniform-definitions-in-revision-7) implements a restricted, backwards-compatible subset.

## [#64](https://github.com/ubugeeei-prod/lyren/issues/64) Integer division

[Stage semantics and migration](../lyren/.x/spec/division.md) are settled.
Track implementation and differential replay against the [acceptance cases](../lyren/.x/tests/division.jsonl).

## [#65](https://github.com/ubugeeei-prod/lyren/issues/65) Disambiguate clause bars, bitwise OR and nested expression boundaries

[Clause boundaries](../lyren/.x/spec/bars.md) are settled. Track parser,
formatter and recovery against the [syntax cases](../lyren/.x/tests/bars.jsonl).
[Guards](../lyren/.x/spec/guards.md) are pure. R146 observes evaluator events.

Scope — Book pp. 25–28, 45, 294, R229–R240

## [#66](https://github.com/ubugeeei-prod/lyren/issues/66) Specify generalization, default construction and ambiguity boundaries

Pure let bindings can generalize, a mutable cell cannot acquire unrelated types, and coord () should use defaults. No capitalization rule or implicit spelling correction is intended.

[Construction and default derivation](../lyren/.x/spec/defaults.md) settle the semantic order. Track the proposed declaration spelling, implementation and [acceptance cases](../lyren/.x/tests/defaults.jsonl).

Scope — Book pp. 20–24, 32–39, 285, R116, R124, R141, R158–R171

## [#67](https://github.com/ubugeeei-prod/lyren/issues/67) Specify universe quantification, conversion and proof-search limits

[Universe schemas and conversion](../lyren/.x/spec/levels.md) specify inference, canonical level expressions and blocked judgments. Finish logical connective resolution and exact solver scheduling and costs.

Scope — Book pp. 34, 95–101, 117–119, R035–R036, R059–R064

## [#68](https://github.com/ubugeeei-prod/lyren/issues/68) Define the cubical kernel and transport of resource-bearing types

[Checked transport](../lyren/.x/spec/transport.md) specifies resource obligations and higher boundary checks. Complete the face algebra, composition calculus and computation of ua.

Scope — Book pp. 117–125, 289, R061–R064

## [#69](https://github.com/ubugeeei-prod/lyren/issues/69) Settle recursive representation, positivity and productivity

[Placement](../lyren/.x/spec/placement.md) and [recursive groups](../lyren/.x/spec/recursion.md) specify default layout, strict positivity, structural descent and productive observations. Track explicit layout overrides and kernel implementation.

Scope — Book pp. 18–19, 41, 56, 90, R043–R048

## [#70](https://github.com/ubugeeei-prod/lyren/issues/70) Formalize place conflicts, provenance and partial initialization

[Pointer authority](../lyren/.x/spec/provenance.md) and [destruction](../lyren/.x/spec/destruction.md) specify access checks, loan conflicts, partial moves and exit cleanup. Finish public grant syntax, the raw alias model and optimizer validation.

Scope — Book pp. 50–54, 62–84, R007–R019, R069–R093

## [#71](https://github.com/ubugeeei-prod/lyren/issues/71) Choose numeric formats, width limits and conversion guarantees

Exact mathematics and IEEE operations have distinct observations. Fixed-width addition wraps. Literal range checks precede folding.

Settle zero and maximum widths, supported float and decimal formats, available rounding modes, NaN payload and subnormal policy, direct conversion from exact literals, and behavior when allocation is forbidden.

Scope — Book pp. 38, 45, 78–79, 290–291, R096–R141, R189–R193

## [#72](https://github.com/ubugeeei-prod/lyren/issues/72) Specify module loading, sealing and dictionary coherence

Projection bindings select fields from explicit environments. Visibility limits and nominal identity must survive separate compilation.

Settle file-to-module mapping, cycle rules, opaque unfolding across package boundaries, names of privileged constructors and dictionary authority across versions.

Scope — Book pp. 102–116, 168–172, R026–R030, R059–R060, R236, R253

## [#73](https://github.com/ubugeeei-prod/lyren/issues/73) Define cancellation, lock recovery and bounded failure reporting

One-shot resumption, structured child cleanup and fresh retry attempts are the baseline. Multiple failures must retain causal structure.

Specify simultaneous winners, deadlines during protected cleanup, interrupted updates, lock poisoning or recovery, history bounds and truncation. State conditions for any future continuation cloning.

Scope — Book pp. 43–44, 68–69, 85–94, R020–R025, R049–R058

## [#74](https://github.com/ubugeeei-prod/lyren/issues/74) Version the standard library surface and capability profiles

The trait crosswalk suggests destinations and method names. It does not establish exact signatures, platform support or stability.

Publish the canonical std paths, effects, capability requirements and unsafe boundaries. Classify each crosswalk row as provided, derived, target-only, experimental or intentionally absent. Define random-source and explicit deterministic generator interfaces.

Scope — Book pp. 104–109, 130–199, R026–R029

## [#75](https://github.com/ubugeeei-prod/lyren/issues/75) Specify external ABI, target layout and Wasm component boundaries

Native standalone programs must stay libc-free. Explicit FFI and Wasm host capabilities require their own contracts.

Define field layout notation, pointer spaces, bit validity, symbol naming, calling conventions, ownership of variable-size values, failure across boundaries, and supported Wasm Core versus Component/WASI profiles.

Scope — Book pp. 79–84, 129, 297–298, R079–R089

## [#76](https://github.com/ubugeeei-prod/lyren/issues/76) Define artifact compatibility and cache eviction contracts

Compiler generation, source edition, package version, target ABI and Plectra wire format are independent. The book sketches an indexed container.

Specify required and optional sections, version negotiation, identity and invalidation keys, atomic publication, limits, leases and eviction order. Settle the edition support and migration policy before promising stability.

Scope — Book pp. 129, 298–304, tests/edits.jsonl, tests/compat.jsonl

## [#77](https://github.com/ubugeeei-prod/lyren/issues/77) Freeze lexical profiles and scoped syntax extension contracts

The full language permits Unicode and prefers ASCII spellings. Names compare under normalization. Source bytes must survive recovery.

Select Unicode versions, identifier classes, aliases, raw and multiline delimiter rules, grammar registration and limits on extension execution. Specify source maps, edits and version changes.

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
- [#16](https://github.com/ubugeeei-prod/lyren/issues/16) feat(compiler): lower checked runtime terms to Plectra
- [#17](https://github.com/ubugeeei-prod/lyren/issues/17) feat(ir): extend Plectra beyond single-block i32
- [#18](https://github.com/ubugeeei-prod/lyren/issues/18) feat(tooling): share incremental queries with the editor and formatter
- [#19](https://github.com/ubugeeei-prod/lyren/issues/19) feat(build): persist content-addressed incremental artifacts
- [#20](https://github.com/ubugeeei-prod/lyren/issues/20) feat(packages): lock dependencies and enforce edition boundaries
- [#21](https://github.com/ubugeeei-prod/lyren/issues/21) perf(ir): measure selective cross-module optimization
- [#22](https://github.com/ubugeeei-prod/lyren/issues/22) test(spec): track executable coverage across all draft rules
- [#24](https://github.com/ubugeeei-prod/lyren/issues/24) refactor(tests): move the corpus runner, reference adapter and literal checks to Lyren
- [#25](https://github.com/ubugeeei-prod/lyren/issues/25) refactor(tests): port build and compatibility models to Lyren
- [#26](https://github.com/ubugeeei-prod/lyren/issues/26) refactor(ir): port standalone Plectra and its tools to Lyren
- [#27](https://github.com/ubugeeei-prod/lyren/issues/27) refactor(tooling): port the document model and edit tests to Lyren
- [#28](https://github.com/ubugeeei-prod/lyren/issues/28) build: replace shell replay with a Lyren driver
- [#29](https://github.com/ubugeeei-prod/lyren/issues/29) build(bootstrap): replace the host seed with a reproducible Lyren image
- [#34](https://github.com/ubugeeei-prod/lyren/issues/34) docs(book): replace embedded JavaScript with static Lyren-generated navigation
- [#58](https://github.com/ubugeeei-prod/lyren/issues/58) feat(tooling): normalize declaration spacing with a Lyren formatter
- [#61](https://github.com/ubugeeei-prod/lyren/issues/61) feat(native): emit static Linux x86-64 ELF from checked B0 records
- [#62](https://github.com/ubugeeei-prod/lyren/issues/62) test(native): compare generated Linux programs with the B0 interpreter
- [#63](https://github.com/ubugeeei-prod/lyren/issues/63) feat(bootstrap): rebuild C0 and its Linux backend using their native outputs
