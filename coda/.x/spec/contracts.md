# Coda stage contracts

[Contents](README.md) · [Scenarios](../tests/README.md)

Select the reader before interpreting a version. Two independent documents used
the name Wire v1. A version number alone cannot identify the extension proposal.
No new wire number is assigned here. The extension proposal has the working
name **Coda Wire alpha**.

## Wire v0

This branch has the [JSON reader](../../wire.lr), [verifier](../../verify.lr)
and [native tools](../../native/). A function has an argument count, a sequence
of operations and a return index. See [the format](28-wire-v0.md),
[execution](semantics.md) and [incremental sessions](../../native/session.md).
The graph and memory sections of this branch's execution document describe
requirements beyond that reader. Upstream removed Wire v0 and its sessions at
`21b7b071`, after the base revision of this branch.

## Upstream Wire v1

The [graph format][graph] at upstream revision `4ba80455` uses JSON with
`"version":1`, typed blocks, i32 and i64 words, and explicit endings.
[Sum][sum] passes the counter and accumulator to a loop. Every edge must name
a block other than the entry. A graph whose back edge targets block zero
fails verification. [Execution][exec] distinguishes a trap from exhaustion.
The verifier, interpreter, Wasm compiler and optimizer have separate contracts.
Compiler refusal of a graph shape alone says nothing about graph validity.

The [optimization plan][plan] includes future work. See the pass table in
[the graph guide][graph] for implemented transformations and the
[graph suite][suite] for their acceptance tests. These are pinned references
to another checkout. This proposal branch does not ship those tools.

## Extension proposal

Chapters 00–27, 29–36 and 43 record a design under review, **Coda Wire alpha**.
Within that text the historical labels Wire v1 and v1 identify this
**extension proposal**. Its feature strings `coda.v1.*`, ADRs and byte examples
keep those labels. ADR-069 gives up the separate encoding: what the proposal adds
becomes forms of the upstream JSON, and [chapter 43](43-lyren.md) writes them that
way. The [text format](17-wire.md) is a notation. A module beginning with
`module @arith_v1` is written in it, and no tool reads it. No new form has been
approved upstream.

The [registry](36-registry.md) resolves internal naming conflicts.
“Accepted” in an ADR and “normative” in a chapter describe the proposal's
internal rules. Adoption requires [project review](../../../.github/CONTRIBUTING.md#roles-and-review).
The [roadmap](27-roadmap.md) describes work to do. The existing implementation
observations in the proposal refer to its base revision `de6a74e2`.

[graph]: https://github.com/ubugeeei-prod/lyren/blob/4ba80455/coda/graph/README.md
[sum]: https://github.com/ubugeeei-prod/lyren/blob/4ba80455/coda/examples/sum.json
[exec]: https://github.com/ubugeeei-prod/lyren/blob/4ba80455/coda/.x/spec/semantics.md
[plan]: https://github.com/ubugeeei-prod/lyren/blob/4ba80455/coda/optimizations.md
[suite]: https://github.com/ubugeeei-prod/lyren/blob/4ba80455/tests/compiler/coda-graph/README.md

## Optimization references

Use the [pass interface](16-passes.md) for proposed transformation obligations.
Chapters [37](37-plan.md) to [42](42-order.md) are informative. They compare the
upstream plan at `a12ed0e2` with those obligations and list what is missing.
The upstream plan groups related techniques by the information they need.

| Question | Upstream design at 4ba80455 |
| --- | --- |
| What may a pass assume? | [Facts][facts] and [rules][rules] |
| When is a transformation useful? | [Order and measurements][order] |
| What happens to control and data? | [Values][values] and [loops][loops] |
| Which accesses may move? | [Memory][memory] |
| What crosses a function boundary? | [Whole program][program] |
| What depends on a target or profile? | [Machine code][machine] and [JIT techniques][jit] |

[facts]: https://github.com/ubugeeei-prod/lyren/blob/4ba80455/coda/optimizations/facts.md
[rules]: https://github.com/ubugeeei-prod/lyren/blob/4ba80455/coda/optimizations/rule.md
[order]: https://github.com/ubugeeei-prod/lyren/blob/4ba80455/coda/optimizations/order.md
[values]: https://github.com/ubugeeei-prod/lyren/blob/4ba80455/coda/optimizations/values.md
[loops]: https://github.com/ubugeeei-prod/lyren/blob/4ba80455/coda/optimizations/loops.md
[memory]: https://github.com/ubugeeei-prod/lyren/blob/4ba80455/coda/optimizations/memory.md
[program]: https://github.com/ubugeeei-prod/lyren/blob/4ba80455/coda/optimizations/program.md
[machine]: https://github.com/ubugeeei-prod/lyren/blob/4ba80455/coda/optimizations/machine.md
[jit]: https://github.com/ubugeeei-prod/lyren/blob/4ba80455/coda/optimizations/jit.md
