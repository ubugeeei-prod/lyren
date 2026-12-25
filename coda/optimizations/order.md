# Order of work

[Plan](../optimizations.md) · [Facts](facts.md) · [Rule](rule.md)

Each step uses only what the steps before it leave behind. The codes point to
the tables ([S, C, K](values.md), [M](memory.md), [L, V](loops.md),
[I](program.md), [G](machine.md), [J](jit.md)) and to the [facts](facts.md).

## Steps

Today Coda has a verifier, a reference interpreter and a Wasm compiler for
[Wire v1](../graph/README.md), which has the blocks of step 3, 64-bit words and
tail calls. Of step 8 it has [loads and stores](../graph/README.md#actions) in
one memory without owners, which the Wasm compiler does not know yet. The
[passes](../graph/README.md#optimize-a-module) have the driver
of step 1. Of step 2 they do S1, S2, S4, S5 and I1 for small leaves, of step 3
C1 to C3, and C4 and K1 for conditions with literals, of step 4 the self calls
of C9, and of step 7 the intervals inside one function (S7, S12). The suite runs
every rule on all 8-bit inputs. The proofs for 32 bits are open, since
[Tono](../../tono/README.md) has no theory of machine words. Step 6
[has aarch64](../arch/aarch64/README.md) and [x86-64](../arch/x64/README.md) with a witness for
the registers, up to whole programs. The rules for choosing instructions are open.

| Step | Adds | Rows and facts | Done when |
| --- | --- | --- | --- |
| 1. Pass driver | Verify, rewrite, verify again. Keep the last checked body. Report what was applied and refused. | – | A seeded wrong rewrite is refused, and each pass runs against the interpreter |
| 2. Clean-up | Passes on one block. Calls leave only if the calls below them form no cycle. | S1, S2, S4, S5, S8, and I1 for one-block callees | Every rule holds for all 8-bit inputs and has a proof for 32 bits |
| 3. Control flow | Blocks with parameters, Booleans, checked traps, structured output for Wasm. | C1–C5, C11, K1, K5, K6, S13 | The [graph rules](../.x/spec/semantics.md#execution) run in the interpreter, the scenario `semantics_swap` included |
| 4. Summaries | Effects, failure, termination and size per function. | I6, I1, I3, I4, I20, C8, C9, F6 | A summary that claims too little is refused |
| 5. A real producer | The [generator](../../lyren/generate/README.md) writes Coda ([#16](https://github.com/ubugeeei-prod/lyren/issues/16)). | F3, F9, F14, I10, I17, J10 | A program runs through S0 and through Coda with equal output |
| 6. Machine path | Selection rules, one-pass register allocation, frames, block order. | G1–G4, G9, G10, G13, G15, G16, G19, J1, J2 | Each allocation passes the witness check, on both processors |
| 7. More types | Widths, floats, sums, products and their layout. Intervals. | F5, F8, F15, C6, C7, G5, S6, S7, S9–S12, S15–S17, M17, M20 | Interpreter, Wasm and native code agree on each width |
| 8. Memory | Loads, stores, allocation, state tokens. | F2, F12, F1, M1–M3, M6–M11, M13, M16, M19, M21, I5, I15, S14, J12 | A false loan and a slot used twice are refused |
| 9. Loops | Loop form, trip counts, arrays. | L1–L8, L10, L13, L14, F13, I16, K2, K3, M12, M18, G17 | A loop that may run forever is never deleted |
| 10. Certificates | Fact records with replay. | F4, F10, F11, K7, C10, L9, L11, I19, J11 | A changed certificate, length or definition brings the check back |
| 11. Better machine code | Global register allocation and scheduling. | G6, G8, G11, G12, G14, G18 | It beats step 6 on the pinned workloads by more than the noise |
| 12. Profiles | Counts per edge, versions behind guards. | I12, I2, I13, I14, J3–J5 | A wrong profile changes speed, never output |
| 13. Whole program | Summary index, selected imports, sharing. | I8, I9, I11, I23 | The comparison that [#21](https://github.com/ubugeeei-prod/lyren/issues/21) asks for is published |
| 14. Vectors | Vector types and lanes. | V1–V5 | No lane past the last element, equal results to the scalar loop |
| 15. Large single items | Each needs its own plan. | S3, I18, L12, V6, G7 | – |

Steps 1 to 5 come first because nothing can be measured without a producer of
real programs. Step 6 can start beside step 4. The rows M4, M5, F7 and V7 are
in no step. They wait for an answer below. J13 waits for an interpreter that
needs speed.

### Order of the passes

Within one build the order follows the [tables](../optimizations.md).

1. On terms, before Coda: F3, F9, F10, F11.
2. Per function, callees first: S, C and K rows, then I1, then S, C and K again.
3. Memory, then loops, then vectors, with a short clean-up after each.
4. Machine code: G1, scheduling, registers, G15, G16.

Development builds run the clean-up of step 2 once and use G9. Release builds
run everything. Both run all checks. The build key records the pass list, the
target and the budgets, and a budget counts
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
hide each other.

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
checker on the repository, a [traversal](../../lyren/std/iter/README.md),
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
| Q3 | Is a profile a build input? In which format, and pinned how? | Layout [may not depend](../../lyren/.x/spec/24-layout.md#using-proofs-in-coda) on it. The [query key](../../lyren/.x/spec/34-artifacts.md#query-identity) does not name it. | I2, I12–I14, J3–J5 | No profile |
| Q4 | Can a user tell two traps apart, by reason, place or time? | The [semantics](../.x/spec/semantics.md#traps-and-order) keeps traps, returns and divergence apart. It leaves this question open. | K3, K5, merging of traps | Traps keep their order. The lowerer of B0 merges them, since B0 traps are silent |
| Q5 | Is fuel part of a compiled program? | Fuel is a limit of [interpreters](../.x/spec/semantics.md#execution). The B0 lowerers charge it in native code. | K5, every pass that changes step counts | A program pays only where it says so, with [`spend`](../.x/spec/semantics.md#actions) |
| Q6 | What happens when a call finds no room for its frame? Are tail calls guaranteed? | A bound or a [capacity check](../../lyren/.x/spec/31-cost.md#stack-capacity) is required, and tail position alone gives no credit. The rule [R044](../../lyren/.x/spec/38-rules.md) wants a constant stack for mutual tail calls. | C9, C10, I1 | Inlining keeps the [charges](../.x/spec/semantics.md#charges) of the callee. Self tail calls only. A producer states the room for frames, and `enter` and `leave` count it |
| Q7 | May a call with an empty row disappear if it would run out of stack or memory? | `diverge` covers calls that do not end. Exhaustion in a function that ends is [not listed](../../lyren/.x/spec/08-recursion.md#inductive-computation). | S5, L8, F13 | Removed only when its stack is bounded |
| Q8 | Who defines certificates for Coda, and who checks them? | Coda must work [without Lyren proof terms](../../lyren/.x/spec/32-toolchain.md#lowering-and-coda). The kernel checks only those. | F4, F10, F11, K7 | Facts that the verifier can recompute |
| Q9 | Is an allocation request observable? | [`alloc` is an effect](../../lyren/.x/spec/21-resources.md#effects-and-handlers), and a program can see `fail oom`. The [placement cases](../../lyren/.x/spec/25-placement.md#regions-and-checking) count requests with observable providers and compare the traces at every optimization level. | F1, F12, M3–M5, S4 | A request may go only where the text promises [direct construction](../../lyren/.x/spec/25-placement.md#destination-passing) |
| Q10 | May a pass use the contract of an `unsafe` block? | A violation [voids the guarantee](../../lyren/.x/spec/30-execution.md#no-implicit-permission-for-undefined-behavior) at that boundary. The rule of this plan allows only checked facts. | F2, M6 at foreign code | No |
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
