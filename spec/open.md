# Decision queue

[Specification](README.md) · [All open issues](https://github.com/ubugeeei-prod/lyren/issues)

Use the linked issue for current status. Each design question has a concrete acceptance example there. Closing a question requires incorporating the resolution into the relevant contract and its observations. A prototype choice does not silently decide a full-language question.

The [next-dialect record](elaboration.md) settles definition syntax,
nominal identity and eligible signature names for #223 and #66. It also
specifies checking boundaries for #67 and #68. Track remaining work in
those issues. See the [acceptance corpus](../tests/elaboration/).

## [#223](https://github.com/ubugeeei-prod/lyren/issues/223) Typed clauses and uniform definitions

The [proposal and acceptance cases](typed-clauses.md) cover dependent results, proof checking, static overloads and the existing nominal declaration conflict. [S0 revision 7](s0/#uniform-definitions-in-revision-7) implements a restricted, backwards-compatible subset.

## [#64](https://github.com/ubugeeei-prod/lyren/issues/64) Define the S0 to full Lyren integer-division migration

S0 uses unsigned / and % while the full language rejects / on resolved integers. C0 already uses the S0 spelling.

Choose a versioned rewrite or an explicit long-lived dialect boundary. Specify quotient, remainder and zero-divisor behavior in each stage.

Scope — spec/s0/README.md, tests/bootstrap/c0/decimal.lr, R127, R130

## [#65](https://github.com/ubugeeei-prod/lyren/issues/65) Disambiguate clause bars, bitwise OR and nested expression boundaries

A bar can start a clause or denote bitwise OR. S0 knows arm counts. The general language has guards, open terms and imported operators.

Specify token and precedence rules independent of types and layout, the role of grouping, and a recovery boundary for unfinished arms.

Scope — Book pp. 25–28, 45, 294, R229–R240

## [#66](https://github.com/ubugeeei-prod/lyren/issues/66) Specify generalization, default construction and ambiguity boundaries

Pure let bindings can generalize, a mutable cell cannot acquire unrelated types, and coord () should use defaults. No capitalization rule or implicit spelling correction is intended.

Complete constructor and defaulting rules for type application versus value construction, single-value defaults and repeated effectful defaults. Implement the adopted signature rules and compare expanded interfaces.

Scope — Book pp. 20–24, 32–39, 285, R116, R124, R141, R158–R171

## [#67](https://github.com/ubugeeei-prod/lyren/issues/67) Specify universe quantification, conversion and proof-search limits

Non-cumulative levels and independently checked proof terms are intended. Level-polymorphic signatures do not establish an internal type of all levels.

Separate level schemas from internal quantification. Define conversion, opacity, termination and search budgets. Settle how logical connectives elaborate when boolean and proposition readings are both possible.

Scope — Book pp. 34, 95–101, 117–119, R035–R036, R059–R064

## [#68](https://github.com/ubugeeei-prod/lyren/issues/68) Define the cubical kernel and transport of resource-bearing types

The design includes paths, univalence and HITs. An equivalence of ordinary types does not grant permission to duplicate a linear handle.

Choose face and composition rules, computation of transport and ua, higher-constructor boundary checking, and the evidence required to preserve usage, regions, destruction and effects. Specify the rejected fragment until then.

Scope — Book pp. 117–125, 289, R061–R064

## [#69](https://github.com/ubugeeei-prod/lyren/issues/69) Settle recursive representation, positivity and productivity

Recursive declarations should not require a box at every recursive occurrence. S0 arena payloads are one implementation with a fixed lifetime.

Define admissible recursive occurrences, default indirection and ownership, layout overrides, stack and allocation costs, and the guard for productive streams. Distinguish runtime recursion from kernel reduction.

Scope — Book pp. 18–19, 41, 56, 90, R043–R048

## [#70](https://github.com/ubugeeei-prod/lyren/issues/70) Formalize place conflicts, provenance and partial initialization

Disjoint borrows and explicit raw operations require a model shared by checking and optimization.

Define alias permissions, invalidation, zero-length and unaligned access, provenance after reuse, initialization tracking, moves from destructible fields and unwind cleanup. Specify safe versus unsafe entry points.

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
