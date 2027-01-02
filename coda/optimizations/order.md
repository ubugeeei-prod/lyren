# Order of work

[Plan](../optimizations.md) · [Facts](facts.md) · [Rule](rule.md)

The steps group related work by dependency. The codes point to
the tables ([S, C, K](values.md), [M](memory.md), [L, V](loops.md),
[I](program.md), [G](machine.md), [J](jit.md)) and to the [facts](facts.md).

## Steps

The table gives completion criteria. Several later steps already have working
passes while earlier steps still have open rows.

- **Graph and calls (1–4).** The [driver](../graph/README.md#optimize-a-module)
  checks rewritten functions and reverts refused changes. The
  [call passes](../graph/README.md#passes-on-calls) inline single-block leaves,
  small acyclic functions and selected loops. The [rule proofs](../rules/README.md)
  cover only [part of the optimizer](../rules/README.md#not-yet).
- **Native code (6, 11).** The [machine layer](../machine/README.md) checks
  register and stack placement. The [target table](../targets/README.md)
  lists the programs and objects each backend can write. Some aarch64
  selections also have [solver checks](../rules/aarch64.md#checking-what-comes-out).
- **Types and memory (7–8).** The [Wasm compiler](../graph/README.md#compile-a-module)
  handles flat memory loads and stores, floats and vectors.
  [Owned memory](../graph/owned.md) has a verifier, an interpreter and a
  separate lowering to flat memory.
- **Loops and vectors (9, 14).** Coda can [hoist loads](../graph/reduction.md#a-read-on-the-entry-edge),
  [fuse adjacent loops](../graph/fusion.md) and [delete finite loops](../graph/prune.lyr)
  under restricted conditions. The [vector passes](../graph/vectors.md#in-the-passes)
  handle straight-line packs and selected inner and outer loops.

| Step | Adds | Rows and facts | Done when |
| --- | --- | --- | --- |
| 1. Pass driver | Verify, rewrite, verify again. Keep the last checked body. Report what was applied and refused. | – | A seeded wrong rewrite is refused, and each pass runs against the interpreter |
| 2. Clean-up | Passes on one block. Calls leave only if the calls below them form no cycle. | S1, S2, S4, S5, S8, and I1 for one-block callees | Every rule holds for all 8-bit inputs and has a proof for 32 bits |
| 3. Control flow | Blocks with parameters, Booleans, checked traps, structured output for Wasm. | C1–C5, C11, K1, K5, K6, S13 | The [graph rules](../.x/spec/semantics.md#execution) run in the interpreter, the scenario `semantics_swap` included |
| 4. Summaries | Effects, failure, termination and size per function. | I6, I1, I3, I4, I20, C8, C9, F6 | A summary that claims too little is refused |
| 5. A real producer | The [generator](../../lyren/generate/README.md) writes Coda ([#16](https://github.com/lyren-lang/lyren/issues/16)). | F3, F9, F14, I10, I17, J10 | A program runs through S0 and through Coda with equal output |
| 6. Machine path | Selection rules, one-pass register allocation, frames, block order. | G1–G4, G9, G10, G13, G15, G16, G19, J1, J2 | Each allocation passes the witness check, on both processors |
| 7. More types | Widths, floats, sums, products and their layout. Intervals. | F5, F8, F15, C6, C7, G5, S6, S7, S9–S12, S15–S17, M17, M20 | Interpreter, Wasm and native code agree on each width |
| 8. Memory | Loads, stores, allocation, state tokens. | F2, F12, F1, M1–M3, M6–M11, M13, M16, M19, M21, I5, I15, S14, J12 | A false loan and a slot used twice are refused |
| 9. Loops | Loop form, trip counts, arrays. | L1–L8, L10, L13, L14, F13, I16, K2, K3, M12, M18, G17 | A loop that may run forever is never deleted |
| 10. Certificates | Fact records with replay. | F4, F10, F11, K7, C10, L9, L11, I19, J11 | A changed certificate, length or definition brings the check back |
| 11. Better machine code | Global register allocation and scheduling. | G6, G8, G11, G12, G14, G18 | It beats step 6 on the pinned workloads by more than the noise |
| 12. Profiles | Counts per edge, versions behind guards. | I12, I2, I13, I14, J3–J5 | A wrong profile changes speed, never output |
| 13. Whole program | Summary index, selected imports, sharing. | I8, I9, I11, I23 | The comparison that [#21](https://github.com/lyren-lang/lyren/issues/21) asks for is published |
| 14. Vectors | Vector types and lanes. | V1–V5 | No lane past the last element, equal results to the scalar loop |
| 15. Large single items | Each needs its own plan. | S3, I18, L12, V6, G7 | – |

Steps 1 to 5 come first because nothing can be measured without a producer of
real programs. Step 6 can start beside step 4. The rows M4, M5, F7 and V7 are
in no step. They wait for an answer below. J13 waits for an interpreter that
needs speed.

### Where the work is tracked

When a change affects a row, update its `Today` column. If its status changes,
also recount the area and total in [Where Coda stands](../optimizations.md#where-coda-stands).
A row gets an issue once a program shows
what it costs, with the program and the numbers, as
[#10078](https://github.com/lyren-lang/lyren/issues/10078) and
[#9920](https://github.com/lyren-lang/lyren/issues/9920) did. Issues that only repeated
rows, 10104 to 10119, are closed for that reason and not because their rows are done.

### Order of the passes

The [graph guide](../graph/README.md#optimize-a-module) lists the current
`all` sequence. It repeats clean-up between other passes. The
[vector passes](../graph/vectors.md#in-the-passes) run with `all lanes` or
`bare lanes`. Plain `all` leaves them out.

The plan groups passes into four stages.

1. On terms, before Coda: F3, F9, F10, F11.
2. Per function, callees first: S, C and K rows, then I1, then S, C and K again.
3. Memory, then loops, then vectors, with a short clean-up after each.
4. Machine code: G1, scheduling, registers, G15, G16.

The plan calls for development builds to run the clean-up of step 2 once
and use G9. Release builds would run the full sequence. Both would keep
all checks and record the pass list, target and budgets in the build key.
Each budget counts
[work, not time](../../lyren/.x/spec/34-artifacts.md#query-identity).

## Measurements

Existing numbers, each from one machine and one workload. They set no
threshold, but they show where the time is.

| Change | Before | After | Source |
| --- | ---: | ---: | --- |
| Loop in B0 machine code, against the same loop in Rust | 49.64 ms | 1.21 ms | [Linux, 63037e4](../../.x/bench/performance.md#linux-measurements--2026-12-21) |
| Checks per segment, operands in registers | 0.49 s | 0.31 s | [Darwin lowerer](../../lyren/compiler/backends/native/darwin_arm64.md#native-comparison) |
| One function of C0 through Coda instead of B0 | 64.3 ms | 45.9 ms | [Coda on aarch64](../arch/aarch64/README.md#one-function), the whole compiler |
| All of C0 through Coda instead of B0 | 119.0 M cycles | 24.6 M cycles | [Coda on aarch64](../arch/aarch64/README.md#whole-programs), C0 compiles itself |
| Small leaves inlined in C0 | 0.48 s | 0.31 s | [Inliner](../../lyren/compiler/inspect/README.md#inlining) |
| Constants folded in B0 | 1,026 µs | 1,007 µs | [Folder](../../lyren/compiler/README.md#measurement), 218,791 µs for the pass |

The first row compares two implementations, not one change. The last row is
the reason for the rule below: a correct pass can still cost more than it
gives.

### What decides whether a pass stays

Measure each pass alone and also removed from the full pipeline, since passes
hide each other. The [Optimization Coverage Benchmark](coverage.md) asks a
separate question about releases. How many kinds of programs get faster?

| Question | Measure |
| --- | --- |
| Does the code get faster? | Median and spread of alternating runs, on pinned [workloads](../../.x/bench/README.md) |
| Does it get smaller? | Bytes of code and data in the final file |
| What does it cost? | Time and peak memory of the pass, and of the whole build |
| Does it do its job? | Checks, allocations, calls and loads that are left, from the [report](../../lyren/.x/spec/45-inspection.md) |
| Is it still right? | Refused rewrites, and the controls that must be refused |

Proposal for the rule, to be confirmed with the first measurements:

1. A pass runs by default in release builds if one pinned workload gains more
   than the spread and none loses more than the spread.
2. It runs in development builds only if it makes the whole build faster.
3. Otherwise it stays opt-in, as the B0 folder does, or it is removed.
4. A pass that only prepares another one is judged together with it.

The workloads need at least C0 on its own source, the formatter and the
checker on the repository, a [traversal](../../lyren/bootstrap/traversal/README.md),
a tree rewrite, a byte scanner and an arithmetic kernel. A hand-written peer
with [equal checks](../../lyren/.x/spec/32-toolchain.md#optimization-budgets)
shows the distance that is left.

## Questions

These are decisions about the language. The plan does not take them. The last
column says what Coda does until then, always the cautious side.

| # | Question | What the text says | Waits | Until then |
| --- | --- | --- | --- | --- |
| Q1 | May the compiler start parallel tasks on its own? | Parallel work is [explicit](../../lyren/.x/spec/43-operations.md#partition-parallel-execution-and-simd). The plan was asked to consider rows as permission. | F7, V7 | No tasks. Lanes and scheduling only |
| Q2 | May the compiler cache results of pure calls? | [Only explicit memoization](../../lyren/.x/spec/21-resources.md#effects-and-handlers) reuses a keyed result. | F7 | Sharing inside one function only |
| Q3 | Is a profile a build input? In which format, and pinned how? For the order of blocks it is: an option of one build, [bound to the module and the target](../machine/training.md). | Layout [may not depend](../../lyren/.x/spec/24-layout.md#using-proofs-in-coda) on it. The [query key](../../lyren/.x/spec/34-artifacts.md#query-identity) does not name it. | I2, I12–I14, J3–J5 | No profile |
| Q4 | Can a user tell two traps apart, by reason, place or time? | The [semantics](../.x/spec/semantics.md#traps-and-order) keeps traps, returns and divergence apart. It leaves this question open. | K3, K5, merging of traps | Traps keep their order. The lowerer of B0 merges them, since B0 traps are silent |
| Q5 | Is fuel part of a compiled program? | Fuel is a limit of [interpreters](../.x/spec/semantics.md#execution). The B0 lowerers charge it in native code. | K5, every pass that changes step counts | A program pays only where it says so, with [`spend`](../.x/spec/semantics.md#actions) |
| Q6 | What happens when a call finds no room for its frame? Are tail calls guaranteed? | A bound or a [capacity check](../../lyren/.x/spec/31-cost.md#stack-capacity) is required, and tail position alone gives no credit. The rule [R044](../../lyren/.x/spec/38-rules.md) wants a constant stack for mutual tail calls. | C9, C10, I1 | Inlining keeps the [charges](../.x/spec/semantics.md#charges) of the callee. Self tail calls, and a self call with work behind it only where the room [still counts each step](../graph/tails.md#work-behind-a-call-to-itself). A producer states the room for frames, and `enter` and `leave` count it |
| Q7 | May a call with an empty row disappear if it would run out of stack or memory? | `diverge` covers calls that do not end. Exhaustion in a function that ends is [not listed](../../lyren/.x/spec/08-recursion.md#inductive-computation). | S5, L8, F13 | Removed only when its stack is bounded |
| Q8 | Who defines certificates for Coda, and who checks them? | Coda must work [without Lyren proof terms](../../lyren/.x/spec/32-toolchain.md#lowering-and-coda). The kernel checks only those. | F4, F10, F11, K7 | Facts that the verifier can recompute |
| Q9 | Is an allocation request observable? | [`alloc` is an effect](../../lyren/.x/spec/21-resources.md#effects-and-handlers), and a program can see `fail oom`. The [placement cases](../../lyren/.x/spec/25-placement.md#regions-and-checking) count requests with observable providers and compare the traces at every optimization level. | F1, F12, M3–M5, S4 | A request may go only where the text promises [direct construction](../../lyren/.x/spec/25-placement.md#destination-passing) |
| Q10 | May a pass use the contract of an `unsafe` block? | A violation [voids the guarantee](../../lyren/.x/spec/30-execution.md#no-implicit-permission-for-undefined-behavior) at that boundary. The rule of this plan allows only checked facts. [Programs](loans.md#what-this-means-for-coda) where it matters. | F2, M6 at foreign code | No |
| Q11 | Who chooses the order of fields? | Open in the [layout engine](../../lyren/compiler/layout/README.md). Pairs keep their declared order. | F8, M17 | Declared order |
| Q12 | How does a law reach the optimizer? | A law is a proof, passed as a parameter or in a [dictionary](../../lyren/.x/spec/02-language.md#laws-and-optimization). No dialect reads one yet, and no text names the relation for effects. | F10, F11, C10, V1, I19 | Only laws of built-in operations |
| Q13 | May storage from one provider hold a value that another provider was asked for? | [Chapter 25](../../lyren/.x/spec/25-placement.md#regions-and-checking) ties a value to the provider in scope. | F1, M11 | Reuse inside one provider |
| Q14 | May the optimizer evaluate a call without `comptime`, and up to which budget? | [`comptime e`](../../lyren/.x/spec/09-types.md) asks for evaluation. Folding is [allowed](../../lyren/.x/spec/30-execution.md#operation-preconditions) if effects stay. No budget is given. | F13, I16 | Folding of single operations |

Four places look like contradictions rather than gaps.

* The owner's plan lists parallel evaluation and memoization among the goals.
  Chapters 43 and 21 forbid both without a request in the source (Q1, Q2).
* Chapter 08 builds trees under pure signatures. Chapter 25 makes the same
  construction request storage, which may fail. The
  [checker](../../lyren/elaborate/rules.md) reports such code as unsupported.
  The answer decides whether F1 removes a possible failure or only work (Q9).
* The plan wants in-place reuse, which removes requests. The placement cases
  want the same requests at every optimization level (Q9).
* The semantics lets a failed guard trap. Chapter 30
  [forbids](../../lyren/.x/spec/30-execution.md#panic-free-safe-code) lowering a
  safe failed check to a trap. Coda needs both, a failure edge for Lyren and a
  trap for other producers, and must keep them apart (Q4).
