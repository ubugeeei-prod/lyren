# Order of work, measurements and open decisions

[← 41-functions](41-functions.md) · [Contents](README.md) · [43-lyren →](43-lyren.md)

[Coda Wire alpha](contracts.md#extension-proposal) · “Wire v1” here denotes this proposal · Part 1 of 1

Status: informative. This chapter assigns the 136 rows of the
[plan](37-plan.md) to the present contracts and repeats the upstream
[order of work][source], measurements and questions from the side of this
proposal. It decides nothing. A mark † names a
[candidate pass](37-plan.md#5-pipeline).


## 1. The 136 rows

The upstream state says what exists in that repository. This table answers
another question: can a row be implemented under the present contract?

| Class | Rows | Which |
| --- | ---: | --- |
| Present contract | 26 | S2, S5, S8, S9, S10, S11, S15, C2, K6, M6, M19, I1, I7, G1, G2, G3, G4, G5, G8, G9, G10, G11, G12, G15, G16, J2 |
| Wider contract of a present pass | 11 | S1, S3, S4, S6, S16, C1, C3, M20, I15, I16, G14 |
| Candidate pass† | 63 | S7, S12, S13, S14, C4, C5, C6, C7, C8, C9, C10, K1, K2, K3, K5, K7, M1, M2, M3, M7, M8, M9, M10, M11, M12, M16, M18, M21, L1, L2, L3, L4, L5, L6, L7, L8, L9, L10, L11, L12, L13, L14, V1, V2, V3, V4, V5, V6, I3, I4, I5, I8, I9, I10, I18, I19, I20, G6, G7, G17, G18, G19, J11 |
| Candidate pass† and a profile | 7 | I2, I12, I13, I14, J3, J4, J5 |
| Outside the passes: adapter, lowering, LTO, build or session | 12 | S17, C11, M13, I6, I11, I17, I22, I23, G13, J1, J10, J12 |
| On hold for a language decision or a need | 5 | M4, M5, M17, V7, J13 |
| No subject | 12 | S18, K4, M14, M15, V8, V9, V10, I21, J6, J7, J8, J9 |
| Total | 136 | |

These classes are a judgment of this chapter. The upstream tables do not have
them.

**The proposal does not cover the upstream plan today.** Its eleven passes can
implement 26 rows. All 14 loop rows need a candidate pass, and so do the six
vector rows that are neither on hold nor without a subject. Listing the rows
does not close the gap. That takes the
[decisions of section 5](#5-decisions-that-are-needed).

## 2. Order of work

Each step uses only what the steps before it leave behind. The rows and the
conditions are the upstream ones. The last column says what this proposal needs
first. Phases are those of the [roadmap](27-roadmap.md).

| Step | Adds | Rows and facts | Done when | Needed here first |
| --- | --- | --- | --- | --- |
| 1. Pass driver | Verify, rewrite, verify again. Keep the last checked body. Report what was applied and refused | – | A seeded wrong rewrite is refused, and each pass runs against the interpreter | Phase 3 |
| 2. Clean-up of one block | Passes on one block | S1, S2, S4, S5, S8, and I1 for one-block callees | Every rule holds for all 8-bit inputs and has a proof for 32 bits | Wider contracts for S1 and S4 |
| 3. Control flow | Blocks with parameters, checked traps, structured output for Wasm | C1–C5, C11, K1, K5, K6, S13 | The graph rules run in the interpreter, `semantics_swap` included | `check-elimination`†, `switch-and-cfg`† |
| 4. Summaries | Effects, failure, termination and size per function | I6, I1, I3, I4, I20, C8, C9, F6 | A summary that claims too little is refused | Summary records of phase 5, `interprocedural-opt`† |
| 5. A real producer | The generator writes Coda ([#16]) | F3, F9, F14, I10, I17, J10 | A program runs through S0 and through Coda with equal output | Obligations of the adapter (ADR-063) |
| 6. Machine path | Selection rules, one-pass register allocation, frames, block order | G1–G4, G9, G10, G13, G15, G16, G19, J1, J2 | Each allocation passes the witness check on both processors | Phase 4 |
| 7. More types | Widths, floats, sums, products and their layout, intervals | F5, F8, F15, C6, C7, G5, S6, S7, S9–S12, S15–S17, M17, M20 | Interpreter, Wasm and native code agree on each width | A rule for integer ranges from branches |
| 8. Memory | Loads, stores, allocation, state tokens | F2, F12, F1, M1–M3, M6–M11, M13, M16, M19, M21, I5, I15, S14, J12 | A false loan and a slot used twice are refused | A wider [origin injection](15-validation.md#12-origin-injection) |
| 9. Loops | Loop form, trip counts, arrays | L1–L8, L10, L13, L14, F13, I16, K2, K3, M12, M18, G17 | A loop that may run forever is never deleted | `loop-opt`†, a check for termination |
| 10. Certificates | Fact records with replay | F4, F10, F11, K7, C10, L9, L11, I19, J11 | A changed certificate, length or definition brings the check back | A certificate format and its checker (Q8) |
| 11. Better machine code | Global register allocation and scheduling | G6, G8, G11, G12, G14, G18 | It beats step 6 on pinned workloads by more than the noise | `machine-schedule`† |
| 12. Profiles | Counts per edge, versions behind guards | I12, I2, I13, I14, J3–J5 | A wrong profile changes speed, never output | A change of ADR-043 (Q3) |
| 13. Whole program | Summary index, selected imports, sharing | I8, I9, I11, I23 | The comparison that [#21] asks for is published | LTO layer of phase 5 |
| 14. Vectors | Vector types and lanes | V1–V5 | No lane past the last element, equal results to the scalar loop | `vectorize`† |
| 15. Large single items | Each needs its own plan | S3, I18, L12, V6, G7 | – | A design for each |

M4, M5, F7 and V7 are in no step. They wait for answers to Q1, Q2 and Q9. J13
waits for an interpreter that needs speed. I7 and I22 existed upstream at that
revision, so no step lists them.

Steps 1 to 5 come first because nothing can be measured without a producer of
real programs. Step 6 can start beside step 4.

### 2.1 Order within one build

Upstream rewrites terms first (F3, F9, F10, F11). Then each function is cleaned
up and inlined, callees first. Memory, loops and vectors follow, and then
machine code. The clean-up runs again after inlining and after each of the
memory, loop and vector parts.

A pipeline here is a subsequence of a fixed order. To repeat a pass, the
pipeline profile has to
[declare it](16-passes.md#1-closed-pass-set-and-pipeline-order), and the pass
has to meet its obligations on determinism and idempotence. The present rules
allow such a declaration.

## 3. Measurements

Each upstream number comes from one machine and one workload. They set no
threshold but show where the time is. This proposal has no implementation and
no numbers.

| Change | Before | After | Source |
| --- | ---: | ---: | --- |
| Loop in B0 machine code, against the same loop in Rust | 49.64 ms | 1.21 ms | [Linux, 63037e4][linux] |
| Checks per segment, operands in registers | 0.49 s | 0.31 s | [Darwin lowerer][darwin] |
| Small leaves inlined in C0 | 0.48 s | 0.31 s | [Inliner][inliner] |
| Constants folded in B0 | 1,026 µs | 1,007 µs | [Folder][folder], 218,791 µs for the pass |

The first row compares two implementations, not one change. The last row is
the reason for the rule below: a correct pass can cost more than it gives.

### 3.1 What decides whether a pass stays

Measure each pass alone and also removed from the full pipeline, since passes
hide each other.

| Question | Measure |
| --- | --- |
| Does the code get faster? | Median and spread of alternating runs on pinned workloads |
| Does it get smaller? | Bytes of code and data in the final file |
| What does it cost? | Time and peak memory of the pass, and of the whole build |
| Does it do its job? | Checks, allocations, calls and loads that are left |
| Is it still right? | Refused rewrites, and the controls that must be refused |

Upstream proposes this rule and wants to confirm it with the first
measurements.

1. A pass runs by default in release builds if one pinned workload gains more
   than the spread and none loses more than the spread.
2. It runs in development builds only if it makes the whole build faster.
3. Otherwise it stays opt-in or is removed.
4. A pass that only prepares another one is judged together with it.

People use this rule to write a pipeline profile. A measurement is never an
input of a pass, as the [cost model](16-passes.md#5-cost-model) requires.

The workloads need at least C0 on its own source, the formatter and the checker
on the repository, a traversal, a tree rewrite, a byte scanner and an
arithmetic kernel.

## 4. Questions

The 14 upstream questions are decisions about the language. Rules of this
proposal answer some of them already.

| # | Question | Upstream until then | Rule here | State here |
| --- | --- | --- | --- | --- |
| Q1 | May the compiler start parallel tasks on its own? | No tasks. Lanes and scheduling only | A pass may not change the [thread model](16-passes.md#4-preserved-observable-properties) | Settled: no |
| Q2 | May the compiler cache results of pure calls? | Sharing inside one function only | None | Open |
| Q3 | Is a profile a build input? | No profile | Rejected by ADR-043 | Settled: no, until that decision changes |
| Q4 | Can a user tell two traps apart? | Traps keep their order | A trap is one outcome, and its code is a diagnostic (ADR-071) | Settled: no |
| Q5 | Is fuel part of a compiled program? | Coda programs carry no fuel | [Fuel](13-execution-02.md#51-work-units-and-fuel) is a budget of an execution. A program that wants a limit writes `spend` (ADR-073) | Settled: only if it asks |
| Q6 | What happens when a call finds no room for its frame? Are tail calls guaranteed? | Inlining may only lower the bound. Self tail calls only | A program compares its [room](43-lyren.md#5-stack-capacity) and fails (ADR-073). A tail call always reuses the frame (ADR-072) | Settled |
| Q7 | May a call with an empty row disappear if it would run out of stack or memory? | Removed only when its stack is bounded | Nothing relates T19 to the effect row | Open |
| Q8 | Who defines certificates for Coda, and who checks them? | Facts that the verifier can recompute | Only `cert_disjoint`. No dependence on Lyren proof terms (ADR-051) | Open |
| Q9 | Is an allocation request observable? | It may go only where the text promises direct construction | `alloc` has a state effect. A live origin [may not be dropped](15-validation.md#12-origin-injection) | Treated as observable |
| Q10 | May a pass use the contract of an `unsafe` block? | No | No mark for facts from `unsafe` is specified | Not used |
| Q11 | Who chooses the order of fields? | Declared order | [Declared order](03-types-03.md#92-formal-rules) (ADR-032) | Settled |
| Q12 | How does a law reach the optimizer? | Only laws of built-in operations | None | Open |
| Q13 | May storage from one provider hold a value that another provider was asked for? | Reuse inside one provider | None. The rule under Q9 excludes reuse altogether | Open |
| Q14 | May the optimizer evaluate a call without `comptime`? | Folding of single operations | `fold-constants` takes instructions with constant operands only | The same as upstream |

Upstream names four places that look like contradictions rather than gaps.

- The owner's plan has parallel evaluation and memoization among its goals.
  Chapters 43 and 21 of the Lyren specification forbid both without a request
  in the source (Q1, Q2).
- Chapter 08 of that specification builds trees under pure signatures. Chapter
  25 makes the same construction request storage, which may fail. The answer
  decides whether F1 removes a possible failure or only work (Q9).
- The plan wants reuse in place, which removes requests. The placement cases
  want the same requests at every optimization level (Q9).
- The semantics lets a failed guard trap. Chapter 30 forbids lowering a safe
  failed check to a trap. Coda needs a failure edge for Lyren and a trap for
  other producers (Q4). Here a failure of Lyren is a value and an edge, and a
  trap is never its meaning (ADR-071).

## 5. Decisions that are needed

Chapters 37 to 41 change no rule. The plan can be implemented only after the
following decisions. Each one needs an entry in the
[decision records](35-decisions.md) together with the listed changes, and the
[review](../../../.github/CONTRIBUTING.md#roles-and-review) that the project
asks for.

| Decision | Rows that it opens | Text to change | Without it |
| --- | --- | --- | --- |
| **A. A larger pass set.** Some or all of the nine candidates | 63, and the 7 with a profile | ADR-044, ADR-059, [registry](36-registry-04.md#13-pass-pipeline-and-translation-validation), chapters 15, 16, 20, 24 to 27 | No loop or vector optimization |
| **B. Removal of an origin that nobody observes** | The memory rows of A, such as M1–M3 and M10–M12, with F1 and F12 | [Origin injection](15-validation.md#12-origin-injection) and [relation](15-validation.md#13-the-relation), chapter 16, the meaning of `max_alloc_calls` | A stack slot never becomes a value, and the first of the ten steps keeps only its G rows |
| **C. Fact records and certificates** | F4, F5, F10, F11 and the rows that use them | Chapter 14, the codec of LYRA kind 3, the [proof record](15-validation.md#2-proof-record-schema) | Checks go only as far as types and `cert_disjoint` reach |
| **D. Profiles as an input** | I2, I12–I14, J3–J5 | ADR-043, chapter 16, the cache key | The source or the adapter has to state each version |
| **E. No default for an exhaustive switch** | The range check in C6, F15 | V418, chapters 04, 07 and 14 | The default holds `unreachable`, and one branch stays |

This chapter recommends to start with the ranges from branches in C. Then come
`check-elimination`†, `sroa-and-slot-reuse`† and `loop-opt`† from A, with the
part of B that they need. Steps 3 and 7 to 9 depend on them. D is step 12
upstream and can wait.

A does not have to happen at once. ADR-044 closes the set because an unknown
pass has no validator. If each new pass arrives with its contract, its
obligations and the controls that it must refuse, that reason still holds.

## 6. Keeping in step with upstream

Chapters 37 to 42 copy the catalog at `a12ed0e2`. When a row changes, update its
state, the totals in [chapter 37](37-plan.md#2-coverage-of-the-catalog) and the
classes in [section 1](#1-the-136-rows). Each row appears once in chapters 39 to
41 and once in section 1.

Upstream has moved on. At `21b7b071` it has retired Wire v0 with its sessions
and lowers Coda to arm64. I22 went from existing to missing, and G3, G9, G10 and
G15 from missing to partial. At `1a84ed0f6` 10 rows exist, 35 are partial, 79 are
missing and 12 have no subject. S7 and S12 are done inside one function by
`ranges`, so `check-elimination`† has a first implementation there. Whole
programs run on arm64, charges join by [rules][charges], and a lifter reads B0
images, so step 5 has programs to measure before the generator writes Coda.

[source]: https://github.com/ubugeeei-prod/lyren/blob/a12ed0e2/coda/optimizations/order.md
[charges]: https://github.com/ubugeeei-prod/lyren/blob/1a84ed0f6/coda/.x/spec/semantics.md#charges
[#16]: https://github.com/ubugeeei-prod/lyren/issues/16
[#21]: https://github.com/ubugeeei-prod/lyren/issues/21
[linux]: https://github.com/ubugeeei-prod/lyren/blob/a12ed0e2/.x/bench/performance.md#linux-measurements--2026-12-21
[darwin]: https://github.com/ubugeeei-prod/lyren/blob/a12ed0e2/lyren/compiler/backends/native/darwin_arm64.md#native-comparison
[inliner]: https://github.com/ubugeeei-prod/lyren/blob/a12ed0e2/lyren/compiler/inspect/README.md#inlining
[folder]: https://github.com/ubugeeei-prod/lyren/blob/a12ed0e2/lyren/compiler/README.md#measurement
