# Coda Wire alpha specification

[Stage contracts](contracts.md) ·
[Rule index](index.json) · [Acceptance scenarios](../tests/README.md)

Coda gives front ends a way to describe programs and check transformations.
Start with the **[stage contracts](contracts.md)** to choose a reader.
The extension chapters are a design proposal awaiting project review. Its
working name is **Coda Wire alpha**, which keeps it apart from the JSON graph
format that upstream calls Wire v1. Where these chapters say “Wire v1” without
more, they mean Coda Wire alpha.
Their normative statements and accepted decisions govern the proposal only.

**To see what Lyren needs from Coda, read [chapter 43](43-lyren.md) first.** It
selects from the other chapters, puts the selection on the upstream JSON format
and gives the order of work. The forms themselves stand in one table of
[instructions](instructions.md), which replaces the chapters 05 to 08 and 10.

## Reading order

For a first tour, follow [design](00-design.md), [a complete program](30-examples.md),
[values](04-values.md), [state](11-state.md) and [validation](15-validation.md).
For running code see [execution semantics](semantics.md) and the
[upstream graph reader](contracts.md#upstream-wire-v1).

Chapter numbers indicate reading order. A suffix continues the same chapter.
The [registry](36-registry.md) fixes the names and limits used by the proposal.
Preserve decision IDs and wire literals when editing the surrounding prose.

## Design and scope

- [00 · Coda Design Philosophy](00-design.md)
- [01 · Proposal scope and terminology](01-profile.md)

## Values and control flow

- [02 · Modules, declarations, and symbols](02-modules.md)
- [03 · Type system, layout, and type validation](03-types.md)
- [04 · CFG, SSA, dominance, and block parameters](04-values.md)
- [05 · Scalar, bit, comparison, and conversion instructions](05-scalar.md)
- [06 · Aggregate instructions](06-aggregates.md)
- [07 · Control instructions and terminators](07-control.md)
- [08 · Pointer instructions](08-pointers.md)

## Memory and effects

- [09 · Memory model](09-memory.md)
- [10 · Memory instruction reference](10-access.md)
- [11 · State tokens and linearity](11-state.md)
- [12 · Effects and concurrency](12-effects.md)

## Verification and optimization

- [13 · Operational semantics](13-execution.md)
- [14 · Static verifier](14-verifier.md)
- [15 · Translation validation](15-validation.md)
- [16 · Pass interface](16-passes.md)

## Encoding and targets

- [17 · Wire v1 text and binary format](17-wire.md)
- [18 · Target descriptor](18-targets.md)
- [19 · ABI and calling conventions](19-abi.md)
- [20 · Lowering pipeline](20-lowering.md)
- [21 · Wasm backend: Core32, WASI Preview 1, and Component](21-wasm.md)
- [22 · ELF64 backend: x86_64 and AArch64](22-elf64.md)
- [23 · Mach-O, PE/COFF, and board backends](23-backends.md)

## Sessions and integration

- [24 · Sessions, caching, and artifact storage](24-sessions.md)
- [25 · Versioning, artifacts, and security](25-versioning.md)
- [26 · Lyren and B0 Integration](26-lyren.md)
- [27 · Coda Implementation Roadmap](27-roadmap.md)

## Compatibility

- [28 · Wire v0 normative behavior](28-wire-v0.md)
- [29 · Wire v0 to Wire v1 migration and compatibility](29-migration.md)

## Worked examples

- [30 · Coda cookbook: basic v0 and v1 programs](30-examples.md)
- [31 · Coda cookbook: memory, state tokens, effects, and concurrency](31-resources.md)
- [32 · Coda cookbook: Lyren source to Coda IR to Wasm and x86_64](32-programs.md)
- [33 · Coda cookbook: negative verifier examples](33-refusals.md)

## References

- [34 · Coda Compared with Other Intermediate Representations](34-comparison.md)
- [35 · Coda Wire v1 Architecture Decision Records](35-decisions.md)
- [36 · Coda Wire alpha registry](36-registry.md)

## Optimization plan

- [37 · Optimization plan and its rule](37-plan.md)
- [38 · Facts from checked types](38-facts.md)
- [39 · Values, control flow and checks](39-scalars.md)
- [40 · Memory, loops and vectors](40-loops.md)
- [41 · Whole program, machine code and JIT techniques](41-functions.md)
- [42 · Order of work, measurements and open decisions](42-order.md)

These chapters compare the upstream plan with the eleven passes of the proposal.
They change no rule. [Chapter 42](42-order.md#5-decisions-that-are-needed) lists
what the plan needs before it fits.

## Lyren

- [43 · The profile for all of Lyren](43-lyren.md)

## Direct references

| Task | Start here | Cross-check |
| --- | --- | --- |
| Learn the vocabulary | [Glossary](01-profile-02.md#5-glossary) | [Types](36-registry.md#3-type-system) |
| Implement a reader | [Grammar](17-wire.md) | [Limits](36-registry-04.md#12-limits-and-resource-contracts) |
| Diagnose a refusal | [Error codes](36-registry-03.md#10-verifier-error-codes) | [Counterexamples](33-refusals.md) |
| Review a rewrite | [Passes](16-passes.md) | [Validation](15-validation.md) |
| Lower Lyren terms | [Profile](43-lyren.md) | [Adapter](26-lyren-02.md) |
| Pick the next piece of work | [Order](43-lyren.md#9-order-of-work) | [Inventory](27-roadmap.md) |
| Plan an optimization | [Plan](37-plan.md) | [Open decisions](42-order.md#5-decisions-that-are-needed) |
| Trace a decision | [ADR index](36-registry-04.md#16-adr-index) | [Decision records](35-decisions.md) |

For a registry change, update its owning chapter and the linked examples.
Keep historical decision IDs stable and record supersession in the ADR index.
The numbered reading order is independent of binary tags and version numbers.
