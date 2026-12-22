# Lyren specification

**Extremely early development.** This is the English working specification for Lyren (.lr). It describes the intended full language, its standard library and its toolchain. For inputs that build today, start with the [stage contracts](../../../docs/contracts.md) and the [C0 implementation scope](../../bootstrap/c0/core/).

Lyren combines low-latency systems programming, functional programming and machine-checked mathematics. Uniform binding, clauses, products, sums and ordinary term application should keep the number of special forms small. A programmer should be able to state and prove a bound on a buffer operation, choose storage and inspect the resulting code in the same language. No required tracing collector, mandatory runtime, implicit heap fallback or default libc dependency is part of that design.

Start with the [development profiles and conformance gates](profile.md) for decisions on issues #67 through #77.

## Chapters

| Chapter | Questions it answers |
| --- | --- |
| [Next dialect decisions](elaboration.md) | How do uniform definitions, automatic generalization, checked evidence and erasure interact? |
| [Independent proof solver](solver.md) | How are omitted proofs found, replayed and checked across language boundaries? |
| [Source, binding and evaluation](language.md) | How are values, types, proofs, clauses, labels, updates, continuations and syntax extensions written and evaluated? |
| [Elaboration, computation and proof](types.md) | What can be inferred, specialized, evaluated at build time or erased? What must the kernel check? |
| [Effects, resources and concurrency](resources.md) | Who owns a place, when can a task suspend, and what happens on failure or cancellation? |
| [Numbers and text](data.md) | What do exact literals, machine operations, Unicode views and interpolation preserve? |
| [Modules and library contracts](library.md) | How do projection, visibility, dictionaries and iterator consumers compose? See the [operation index](std-crosswalk.md). |
| [Implementation and compatibility](toolchain.md) | What must bootstrap, Plectra, packages, builds, editors and releases preserve? |

## How to use a contract

1. Identify the dialect and edition. Stage specifications govern stage behavior. Never infer full-language semantics from a seed shortcut.
2. Find the [70 design entries](decisions.md). D01–D53 record adopted directions. D54–D70 retain the recommendation status of the original ledger. Later specific observations can settle a narrower question.
3. Look up the [269 rules](rules.md). Each R identifier links its [law](index.json), original page, input and expected observation. These are finite requirements. The remaining corpus adds boundary and scenario cases. A fixture is not proof that an adapter executes it.
4. Check the [decision queue](open.md). Within the full draft use specific revisions and recorded rules over earlier illustrative examples. Where requirements conflict, keep both examples, document the conflict and settle it explicitly before treating one as normative. A recommendation, performance target or open algorithm is not a stable promise.
5. For a change, update the English chapter, affected rule and evidence together. Retain prior observations for supported editions. Run [the checks](../../../docs/checks.md). Record unsupported cases rather than inferring success from the absence of a diagnostic.

The [core](core.lr) and [contract](contracts.lr) fragments express part of the specification in Lyren. Independent checking and full positive and negative coverage are ongoing [work](https://github.com/ubugeeei-prod/lyren/issues/22).

## Source coverage

The source record is the [Japanese design book](../../../docs/book/language-design.pdf) ([HTML](../../../docs/book/language-design.html)), draft 0.15, together with the repository's subsequent stage and distribution contracts. The ledger records recoverable decisions. A selection letter without its alternatives is insufficient evidence of a rule.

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
