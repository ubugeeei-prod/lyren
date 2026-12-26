# Lyren specification

**Extremely early development.** This is the English working specification for Lyren (.lyr). It describes the intended full language, its standard library and its toolchain. For inputs that build today, start with the [stage contracts](contracts.md) and the [C0 implementation scope](../../bootstrap/c0/core/).

Lyren combines low-latency systems programming, functional programming and machine-checked mathematics. Uniform binding, clauses, products, sums and ordinary term application should keep the number of special forms small. A programmer should be able to state and prove a bound on a buffer operation, choose storage and inspect the resulting code in the same language. No required tracing collector, mandatory runtime, implicit heap fallback or default libc dependency is part of that design.

[Behavioral coverage and test entry points](../tests/README.md)

## Reading order

Start with **00** for the design goals, **01** for the scope of each
profile and **02** for the core syntax. For a shorter tour,
read **00 → 02 → 09 → 14 → 17 → 21 → 32**.
The numbers indicate reading order. Existing profile numbers, rule IDs
and decision IDs keep their meaning.

For the bootstrap compiler, go directly to the [S0 revision 7 contract](s0/).

### Language basics

- [00 · Lyren design notes](00-design.md)
- [01 · Development profiles](01-profile.md)
- [02 · Source, binding and evaluation](02-language.md)
- [03 · Source profile 1](03-syntax.md)
- [04 · Typed clauses and uniform definitions](04-typed-clauses.md)
- [05 · Clause boundaries and bitwise OR](05-bars.md)
- [06 · Pure guards](06-guards.md)
- [07 · Construction and derived defaults](07-defaults.md)
- [08 · Recursive groups and productivity](08-recursion.md)

### Types and proofs

- [09 · Elaboration, computation and proof](09-types.md)
- [10 · Elaboration and checked evidence](10-elaboration.md)
- [11 · Universe schemas and conversion](11-levels.md)
- [12 · Checking, computation and evidence](12-kernel.md)
- [13 · Independent proof solver](13-solver.md)

### Values and modules

- [14 · Numbers and text](14-data.md)
- [15 · Numeric profile 1](15-numeric.md)
- [16 · Integer division](16-division.md)
- [17 · Modules and library contracts](17-library.md)
- [18 · Modules, layout and access](18-interfaces.md)
- [19 · Library profile 1](19-services.md)
- [20 · Standard library operation index](20-std-crosswalk.md)

### Ownership and memory

- [21 · Effects, resources and concurrency](21-resources.md)
- [22 · Memory model 1](22-memory.md)
- [23 · Addresses and access authority](23-provenance.md)
- [24 · Validity, layout and optimization 1](24-layout.md)
- [25 · Construction in place](25-placement.md)
- [26 · Partial moves and destruction](26-destruction.md)
- [27 · Checked transport of owned values](27-transport.md)

### Effects and execution

- [28 · Computations and retained state](28-computation.md)
- [29 · Structured concurrency profile 1](29-concurrency.md)
- [30 · Checked execution and the built-in interpreter](30-execution.md)
- [31 · Resource contracts and cost queries](31-cost.md)

### Toolchain and interoperability

- [32 · Implementation and compatibility](32-toolchain.md)
- [33 · Self-hosted builds](33-build.md)
- [34 · Development artifacts and incremental reuse](34-artifacts.md)
- [35 · External boundaries, profile 1](35-abi.md)
- [36 · Foreign interoperability and freestanding systems](36-freestanding.md)

### Reference

- [37 · Design decisions](37-decisions.md)
- [38 · Rule concordance](38-rules.md)
- [39 · Decision queue](39-open.md)

### Cross-cutting decisions

- [40 · Reflection and generated terms](40-reflection.md)
- [41 · Formal judgments and evidence](41-semantics.md)
- [42 · Deterministic inference and exported overloads](42-inference.md)
- [43 · Standard operation families](43-operations.md)
- [44 · Resolution and distribution](44-packages.md)
- [45 · Inspection, debugging and profiling](45-inspection.md)
- [46 · Standard library evidence and derived operations](46-library-laws.md)
- [Coda execution and validation](../../../coda/.x/spec/semantics.md)

## How to use a contract

1. Identify the dialect and edition. Stage specifications govern stage behavior. Never infer full-language semantics from a seed shortcut.
2. Find the [78 design entries](37-decisions.md). D01–D53 record adopted directions and D71–D78 what the owner decided since. D54–D70 retain the recommendation status of the original ledger. Later specific observations can settle a narrower question.
3. Look up the [269 rules](38-rules.md). Each R identifier links its [law](rules.files), original page, input and expected observation. These are finite requirements. The remaining corpus adds boundary and scenario cases. A fixture is not proof that an adapter executes it.
4. Check the [decision queue](39-open.md). Within the full draft use specific revisions and recorded rules over earlier illustrative examples. Where requirements conflict, keep both examples, document the conflict and settle it explicitly before treating one as normative. A recommendation, performance target or open algorithm is not a stable promise.
5. For a change, update the English chapter, affected rule and evidence together. Retain prior observations for supported editions. Run [the checks](../../../.x/checks.md). Record unsupported cases rather than inferring success from the absence of a diagnostic.

The [core](core.lyr) and [contract](contracts.lyr) fragments express part of the specification in Lyren. Independent checking and full positive and negative coverage are ongoing [work](https://github.com/ubugeeei-prod/lyren/issues/22).

## Source coverage

The source record is the [Japanese design book](../book/language-design.pdf) ([HTML](../book/language-design.html)), draft 0.15, together with the repository's subsequent stage and distribution contracts. The ledger records recoverable decisions. A selection letter without its alternatives is insufficient evidence of a rule.

| Pages | Role |
| --- | --- |
| 1–6 | Goals, notation and reading guide |
| 7–49 | Source, types, effects, arithmetic and staging |
| 50–94 | Ownership, resources, representations and concurrency |
| 95–129 | Evidence, environments, visibility, paths, higher inductive types and implementation boundaries |
| 130–199 | Standard functions, derivation, iteration and the Rust crosswalk |
| 200–208 | Decision ledger and references |
| 209–284 | Application exercises below |
| 285–294 | Revisions incorporated by subject above |
| 295–320 | Backend, packages, self-hosting, repository and editor design |
| 321–394 | R001–R269 |

### Application exercises

These are integration workloads. Their local choices do not extend the grammar or establish general correctness claims.

| Pages | Workload | Distinction to preserve |
| --- | --- | --- |
| 209–216 | JSON parser | Accepted bytes, result and failure location |
| 217–222 | Optimized JSON | Compare scalar and vector paths on identical input including short tails |
| 223–255 | Mini functional language | Separate evaluation, inference, checking and their proof obligations |
| 256–261 | JavaScript VM | State the numeric subset and preserve bytecode behavior |
| 262–266 | JIT | Compare compiled execution with the VM on the supported domain |
| 267–271 | Small OS | Make storage, hardware and scheduling assumptions explicit |
| 272–278 | FFT | Separate the exact transform theorem from numerical error |
| 279–284 | Web server | Preserve request bounds, resource lifetimes and cleanup on failure |
