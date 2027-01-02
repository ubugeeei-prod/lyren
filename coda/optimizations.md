# Optimization plan

[Coda](README.md) should take over the optimizations of LLVM, MLIR, Cranelift,
Zig, V8 and JavaScriptCore, and then go further where only a strong type
system can. The owner decided this on 2026-12-24 and forbade undefined
behaviour. This plan reads the decision as follows.

> An optimization may use a checked fact: a type, an owner, an effect row or a
> proof. It never uses a promise whose violation is undefined. Without a fact
> the check stays. What the JIT compilers do by speculation becomes a version
> chosen by a profile behind a checked guard, with the ordinary path beside it.

Nothing here is a claim about speed. Sizes and expected gains are estimates
until the [measurements](optimizations/order.md#measurements) exist.

| Page | Content |
| --- | --- |
| [Facts](optimizations/facts.md) | Fifteen kinds of checked facts, with examples, and what each one allows |
| [Loans](optimizations/loans.md) | Which raw accesses are valid, compared with Stacked and Tree Borrows, and the rule that each row on memory needs |
| [Destinations as values](optimizations/destinations.md) | Whether a program may hold the address of a result, compared with destination calculi |
| [Rule](optimizations/rule.md) | What Coda cannot express, what every instruction does, how a pass is validated |
| [Order](optimizations/order.md) | Steps, measurements, open questions |
| [Coverage](optimizations/coverage.md) | Do native programs get faster across workloads? |
| [Values](optimizations/values.md) | Values, control flow and checks |
| [Memory](optimizations/memory.md) | Loads, stores, allocation and layout |
| [Loops](optimizations/loops.md) | Loops, vectors and parallel work |
| [Program](optimizations/program.md) | Inlining, summaries, profiles, modules |
| [Machine](optimizations/machine.md) | Selection, registers, frames, layout of code |
| [JIT](optimizations/jit.md) | Techniques that depend on running code, and their form here |
| [Rust MIR](optimizations/rust.md) | Rust 1.98.1 pass sites, their conditions and test ideas, and the handoff to LLVM for full LTO |

## Where Coda stands

Each optimization counts once, regardless of its name in other projects.
The counts use the first status in each `Today` cell in the six pages from
[Values](optimizations/values.md) through [JIT](optimizations/jit.md).
The counts give each row equal weight regardless of effort or runtime gain.

| Area | Rows | Exists | Partial | Missing | No subject |
| --- | ---: | ---: | ---: | ---: | ---: |
| Values | 18 | 4 | 10 | 3 | 1 |
| Control flow | 11 | 5 | 4 | 2 | 0 |
| Checks | 7 | 3 | 2 | 1 | 1 |
| Memory | 21 | 0 | 13 | 6 | 2 |
| Loops | 14 | 1 | 9 | 4 | 0 |
| Vectors and parallel work | 10 | 0 | 3 | 5 | 2 |
| Whole program | 23 | 5 | 11 | 6 | 1 |
| Machine code | 19 | 2 | 12 | 5 | 0 |
| JIT techniques | 13 | 1 | 4 | 4 | 4 |
| Total | 136 | 21 | 68 | 36 | 11 |

*Exists* means in Coda or a native lowerer. *Partial* means a narrower form,
sometimes in a stage before Coda. *No subject* means that Lyren has nothing for
it to act on, such as a tracing collector or `poison`. If that changes, the row
counts again.

## Ten steps with the best expected gain

| # | Step | Why |
| --- | --- | --- |
| 1 | Registers instead of a stack in memory (G1, G8, G9, M1) | A loop took [49.64 ms in B0 code and 1.21 ms in Rust](../.x/bench/performance.md#linux-measurements--2026-12-21). Keeping operands in registers inside segments already took C0 from [0.49 s to 0.31 s](../lyren/compiler/backends/native/darwin_arm64.md#native-comparison). All of C0 through Coda needs [a fifth of the cycles](arch/aarch64/README.md#whole-programs) of today. |
| 2 | Inlining with summaries (I1, I6) | Small leaves alone took C0 from [0.48 s to 0.31 s](../lyren/compiler/inspect/README.md#inlining). It also shows the values that the next rows need. |
| 3 | Clean-up of values and branches (S1, S2, S4, S5, C1, C4) | Little by itself: the B0 folder gained [about 2 %](../lyren/compiler/README.md#measurement). It collects what steps 2, 7 and 8 leave behind. |
| 4 | Switches from matches (C6, F15) | C0 tests the arms of a match one after another. Compilers, parsers and interpreters consist of matches. |
| 5 | Reuse of owned storage (F1) | A pass over a tree needs no new slot. The proof exists already, as the ownership rule. |
| 6 | Regions and stack slots (F12, M3) | Fixed offsets instead of a cursor, one release for many values. |
| 7 | Checks decided by ranges and proofs (K1, K3, F4, F5) | A check also blocks code motion and vector lanes, so its removal pays again in step 10. |
| 8 | Known dictionaries and fused traversals (F9, F10) | A [traversal](../lyren/bootstrap/traversal/README.md) dispatches on every stage for every item. |
| 9 | Loads and stores under loans (F2, M6, M7, L2) | The loans exist already. LLVM needs overlap tests at run time for the same loops. |
| 10 | Vector loops over bytes and words (V1, V4) | Both processors have 128-bit registers, 16 bytes at a time. It needs steps 7 and 9. |

The [order of work](optimizations/order.md#steps) differs from this list,
since a step can only use what exists before it.

## How to read a row

Every row applies to a compiler that works ahead of time as it stands. The
[JIT page](optimizations/jit.md) has a column for the form that it takes here.

| Column | Meaning |
| --- | --- |
| Found in | The project and its name for the pass, linked to the source at a fixed revision |
| Needs | What Coda must have first, see below |
| Promise | What the original believes without a check. "None" means that it is sound as it stands. After it: the checked fact, or the check that stays |
| Today | The state in this repository, with a link |
| Size | S: one pass over a function. M: several passes or a new analysis. L: a component with its own design |

| Need | Meaning | Comes with [step](optimizations/order.md#steps) |
| --- | --- | --- |
| SSA | Blocks with parameters, edges with arguments. One block is the smallest case | 3 |
| summary | Effects, failure, termination and size of a function | 4 |
| target | Instructions, costs and registers of a processor | 6 |
| types | Widths other than 32, floats, sums, products | 7 |
| state | Tokens for memory and effects, origins of allocations | 8 |
| loops | Loop headers, exits and trip counts | 9 |
| arrays | Indexed storage with a length | 9 |
| facts | [Facts](optimizations/rule.md#facts) that the verifier rechecks: branches, then ranges, then certificates | 3, 7 and 10 |
| profile | Counts of blocks, edges, sizes and callees | 12 |

## Sources

The rows come from the pass lists and the source trees, read on 2026-12-24.

| Project | Revision | Read first |
| --- | --- | --- |
| LLVM | `f91aa5af0a40` | [Passes][l1], [pass registry][l2], [machine passes][l3], [code generator][l4] |
| MLIR | `f91aa5af0a40` | [Passes][m1], [Bufferization][m2] |
| Cranelift | `2984ebe33cde` | [Order of the mid-end][c1], [rules][c2], [allocator][c3] at `aa0144fa9a0d` |
| Zig | `82a9aa7f718e` | [Language reference][z1], [legalization][z2], [backends][z3] |
| V8 | `845575b9d4d7` | [Turboshaft pipelines][v1], [Maglev][v2], [Ignition][v3], [Sparkplug][v4] |
| JavaScriptCore | `d762ac47744d` | [DFG and FTL plan][j1], [B3][j2], [Air][j3], [speculation][j4] |

Not confirmed, or left out:

* The Zig documentation has no list of optimization passes. That release
  builds leave general optimization to LLVM is our reading of its backends.
* JavaScriptCore also inlines while it parses bytecode. That part was not
  read, so row I1 does not name it. The regular expression compilers of both
  engines were not read either.
* The papers are cited for their subject. No number is taken from them. Their
  titles were checked against the DOI registry, not their text.
* Sanitizers, hardening, debug information and calling conventions are not
  optimizations and have no row. A pass must keep what they add.

[c1]: https://github.com/bytecodealliance/wasmtime/blob/2984ebe33cde25d67ea118063785fd101690c13b/cranelift/codegen/src/context.rs
[c2]: https://github.com/bytecodealliance/wasmtime/blob/2984ebe33cde25d67ea118063785fd101690c13b/cranelift/codegen/src/opts/README.md
[c3]: https://github.com/bytecodealliance/regalloc2/blob/aa0144fa9a0d9a7b469ee9b5684c6fa0689e0fd9/doc/ION.md
[j1]: https://github.com/WebKit/WebKit/blob/d762ac47744db49eeecd76eb863b640986257fdf/Source/JavaScriptCore/dfg/DFGPlan.cpp
[j2]: https://github.com/WebKit/WebKit/blob/d762ac47744db49eeecd76eb863b640986257fdf/Source/JavaScriptCore/b3/B3Generate.cpp
[j3]: https://github.com/WebKit/WebKit/blob/d762ac47744db49eeecd76eb863b640986257fdf/Source/JavaScriptCore/b3/air/AirGenerate.cpp
[j4]: https://webkit.org/blog/10308/speculation-in-javascriptcore/
[l1]: https://llvm.org/docs/Passes.html
[l2]: https://github.com/llvm/llvm-project/blob/f91aa5af0a40d787c7d4afb3c3c20e166dc4c66c/llvm/lib/Passes/PassRegistry.def
[l3]: https://github.com/llvm/llvm-project/blob/f91aa5af0a40d787c7d4afb3c3c20e166dc4c66c/llvm/include/llvm/Passes/MachinePassRegistry.def
[l4]: https://llvm.org/docs/CodeGenerator.html
[m1]: https://mlir.llvm.org/docs/Passes/
[m2]: https://mlir.llvm.org/docs/Bufferization/
[v1]: https://github.com/v8/v8/blob/845575b9d4d7408116717da48514daf64d4f4a66/src/compiler/turboshaft/pipelines.h
[v2]: https://v8.dev/blog/maglev
[v3]: https://v8.dev/docs/ignition
[v4]: https://v8.dev/blog/sparkplug
[z1]: https://ziglang.org/documentation/master/
[z2]: https://codeberg.org/ziglang/zig/src/commit/82a9aa7f718e7e299a0ebf52e3770620e010a27f/src/Air/Legalize.zig
[z3]: https://codeberg.org/ziglang/zig/src/commit/82a9aa7f718e7e299a0ebf52e3770620e010a27f/src/codegen.zig
