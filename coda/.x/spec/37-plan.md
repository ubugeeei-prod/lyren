# Optimization plan and its rule

[← 36-registry-04](36-registry-04.md) · [Contents](README.md) · [38-facts →](38-facts.md)

[Coda Wire alpha](contracts.md#extension-proposal) · “Wire v1” here denotes this proposal · Part 1 of 1

Status: informative. This chapter connects the upstream
[optimization plan][plan] to the contracts of this proposal. The rules are in
the [registry](36-registry-04.md#13-pass-pipeline-and-translation-validation), the
[pass interface](16-passes.md) and [translation validation](15-validation.md).
They win where this chapter differs.

Chapters 37 to 42 describe the upstream plan at revision `a12ed0e2`. In them
“upstream” or `coda/graph` means the JSON [graph format][graph] of that
revision, and “Coda” in a column on assumptions means the rule of the plan.
A mark † names a **candidate pass**, which no decision has adopted.

This chapter claims no speed. Sizes and expected gains are estimates until
there are [measurements](42-order.md#3-measurements).

## 1. Policy

The upstream plan takes optimizations from LLVM, MLIR, Cranelift, Zig, V8 and
JavaScriptCore, and goes on to those that need a strong type system. The
project owner chose this direction on 2026-12-24 and ruled out undefined
behavior. This proposal reads the [rule][rule] as follows.

> A pass may use only checked facts: types, owners, effect rows and proofs.
> It never uses a promise whose violation is undefined. Without a fact the
> check stays. What a JIT compiler does by speculation becomes a version
> behind a checked guard, with the ordinary path beside it.

Most of this agrees with decisions that the proposal already has. ADR-010
excludes undefined values, chapter 15 validates every rewrite, and ADR-001 and
ADR-051 keep Coda independent of proof terms.

Two parts do not agree. ADR-043 rejects profiles as a selection rule, and the
closed set of eleven passes in ADR-044 has none for loops or vectors. This
chapter changes neither. [Chapter 42](42-order.md#5-decisions-that-are-needed)
lists the decisions that the plan needs.

## 2. Coverage of the catalog

The upstream catalog has 136 rows. A row is one optimization, whatever the
projects call it.

| Area | Rows | Exists | Partial | Missing | No subject | Details |
| --- | ---: | ---: | ---: | ---: | ---: | --- |
| Values | 18 | 2 | 2 | 13 | 1 | [39](39-scalars.md#1-values) |
| Control flow | 11 | 4 | 1 | 6 | 0 | [39](39-scalars.md#2-control-flow) |
| Checks | 7 | 1 | 0 | 5 | 1 | [39](39-scalars.md#3-checks) |
| Memory | 21 | 0 | 7 | 12 | 2 | [40](40-loops.md#1-memory) |
| Loops | 14 | 0 | 1 | 13 | 0 | [40](40-loops.md#2-loops) |
| Vectors and parallel work | 10 | 0 | 0 | 7 | 3 | [40](40-loops.md#3-vectors-and-parallel-work) |
| Whole program | 23 | 2 | 8 | 12 | 1 | [41](41-functions.md#1-whole-program) |
| Machine code | 19 | 1 | 4 | 14 | 0 | [41](41-functions.md#2-machine-code) |
| JIT techniques | 13 | 1 | 4 | 4 | 4 | [41](41-functions.md#3-techniques-of-jit-compilers) |
| Total | 136 | 11 | 27 | 86 | 12 | |

*Exists* means in upstream Coda or a native lowerer. *Partial* means a narrower
form, sometimes in a stage before Coda. *No subject* means that Lyren has
nothing for the row to act on, such as `poison`. These numbers describe the
upstream repository. Nothing of this proposal is implemented. Its work is in
the [roadmap](27-roadmap.md). At `1a84ed0f6` the last line reads 10, 35, 79 and
12: two rows of values (S7, S12), one of control flow, one of checks and four of
machine code have become partial, and one of the whole program is gone.

## 3. Ten steps with the best expected gain

| # | Step | Why |
| --- | --- | --- |
| 1 | Registers instead of a stack in memory (G1, G8, G9, M1) | A loop took 49.64 ms in B0 code and 1.21 ms in Rust. Keeping operands in registers inside segments took C0 from 0.49 s to 0.31 s. |
| 2 | Inlining with summaries (I1, I6) | Small leaves alone took C0 from 0.48 s to 0.31 s. It also shows the values that later steps need. |
| 3 | Clean-up of values and branches (S1, S2, S4, S5, C1, C4) | Little by itself: folding gained about 2 % on B0. It collects what steps 2, 7 and 8 leave behind. |
| 4 | Switches from matches (C6, F15) | C0 tests the arms of a match one after another. Compilers and parsers consist of matches. |
| 5 | Reuse of owned storage (F1) | A pass over a tree needs no new slot. The ownership rule is the proof. |
| 6 | Regions and stack slots (F12, M3) | Fixed offsets instead of a cursor, one release for many values. |
| 7 | Checks decided by ranges and proofs (K1, K3, F4, F5) | A check also blocks code motion and vector lanes, so its removal pays again in step 10. |
| 8 | Known dictionaries and fused traversals (F9, F10) | A traversal dispatches on every stage for every item. |
| 9 | Loads and stores under loans (F2, M6, M7, L2) | The loans exist already. LLVM needs overlap tests at run time for the same loops. |
| 10 | Vector loops over bytes and words (V1, V4) | Both processors have 128-bit registers. It needs steps 7 and 9. |

The numbers come from [measurements](42-order.md#3-measurements) of the
upstream repository. The [order of work](42-order.md#2-order-of-work) differs
from this list, since a step can use only what exists before it.

## 4. How to read a row

Every row applies to a compiler that works ahead of time.

| Column | Meaning |
| --- | --- |
| Needs | What Coda must have first |
| Owner | The pass or layer of this proposal that would do it |
| Assumption | What the original believes without a check. “None” means that it is sound as it stands. After it: the checked fact, or the check that stays |
| Upstream | The state in the upstream repository at `a12ed0e2` |
| Size | S: one pass over a function. M: several passes or a new analysis. L: a component with its own design |

The upstream files also name the pass in each project, linked to its source at
a fixed revision. Those lists are not copied here.

| Need | Meaning | In this proposal |
| --- | --- | --- |
| SSA | Blocks with parameters, edges with arguments | [CFG and SSA](04-values.md) |
| summary | Effects, failure, termination and size of a function | [Summary record](24-sessions.md#81-summary-lto-and-specialization-identity). `trap`, `fail` and `diverge` in the row stand for failure and termination |
| target | Instructions, costs and registers | [Target descriptor](18-targets.md) |
| types | Widths other than 32, floats, sums, products | [Type system](03-types.md) |
| state | Tokens for memory and effects, origins of allocations | [State tokens](11-state.md), [memory model](09-memory.md) |
| loops | Loop headers, exits and trip counts | No rule. The candidate `loop-opt`† would derive them |
| arrays | Indexed storage with a length | `coda.v1.collections`: slices, vectors and arrays |
| facts | [Facts](38-facts.md) that the verifier rechecks | Types, effect rows, state tokens and `cert_disjoint` only. See [section 9](#9-checked-facts) |
| profile | Counts of blocks, edges, sizes and callees | Not an input (ADR-043) |

## 5. Pipeline

The normative set has the eleven passes of the registry and ADR-044. This
chapter adds none.

| # | Pass | Rows under the present contract | Rows that need a wider contract |
| --- | --- | --- | --- |
| 1 | `verify` | – | – |
| 2 | `fold-constants` | – | S1, I16 |
| 3 | `simplify-arithmetic` | S2, S8–S11, S15 | S3, S4, S6, S16 |
| 4 | `dce` | S5 | – |
| 5 | `load-elimination` | M6, M19 | M20 |
| 6 | `block-fusion` | – | C1, C3 |
| 7 | `inline` | I1 | – |
| 8 | `reachability` | C2, I7 | – |
| 9 | `instruction-selection` | G1–G5, K6, J2 | – |
| 10 | `register-allocation` | G8–G12 | G14 |
| 11 | `layout-optimization` | G15, G16 | I15 |

The other rows need a place outside these passes. Chapters 39 to 41 use nine
candidates for it. None is a valid `pass_id`, so a validator refuses a proof
record that names one.

| Candidate | Position | Main rows |
| --- | --- | --- |
| `check-elimination`† | after `simplify-arithmetic` | S7, S12, K1–K3, K5, K7 |
| `sroa-and-slot-reuse`† | after `dce` | M1–M3, M10–M12, J11 |
| `store-and-copy-opt`† | after `load-elimination` | S14, M7–M9, M21 |
| `switch-and-cfg`† | after `block-fusion` | S13, C4–C10 |
| `interprocedural-opt`† | after `inline` | I3–I5, I8–I10, I18–I20 |
| `profile-specialize`† | after `interprocedural-opt`† | I2, I12–I14, J3–J5 |
| `loop-opt`† | before `reachability` | L1–L14, M16, M18 |
| `vectorize`† | after `loop-opt`† | V1–V6 |
| `machine-schedule`† | after `instruction-selection` | G6, G7, G17–G19 |

Function summaries need no pass. The LTO layer of ADR-059 defines the summary
record. [Chapter 42](42-order.md#1-the-136-rows) assigns every row.

## 6. What Coda cannot express

These forms are promises that nobody checks. The proposal leaves them out, or
gives them a check or a defined result.

| Elsewhere | Why it is excluded | In this proposal |
| --- | --- | --- |
| `undef`, `poison`, `freeze` | A value that may be anything | Absent (ADR-010). Every definition has one value of its type |
| `nsw`, `nuw`, `exact`, `inbounds` | Flags whose violation is `poison` | Modular arithmetic, or `*_with_overflow` and a branch |
| `noalias`, `dereferenceable`, `nonnull` | Attributes that nobody checks | Grants of a state token, and origins (F2) |
| Type tags, alias regions | The producer has to keep them right | An interval per access and `cert_disjoint` |
| `unreachable` in LLVM and in the fast modes of Zig | Assumes that control never arrives | A terminator of the same name that traps T0 when it runs |
| `assume` | A condition without a check | A branch with two edges |
| `willreturn`, `mustprogress` | Assumes that a loop ends | `diverge` in the effect row |
| Fast-math flags | One flag with many results | An exception, see below |
| Lifetime markers | Trusted start and end | The lifetime of the origin |
| A guard that only deoptimizes | May fail early without a reason | A branch to a complete ordinary path |
| Data races | No agreed result | The memory profile that the module names |

**The proposal does not follow the upstream rule on fast-math.** Upstream
admits only separate operations that list their permitted results. The
proposal accepts `nnan`, `ninf`, `nsz`, `arcp`, `contract`, `reassoc` and
`afn` as [instruction attributes](03-types.md#210-fast-math-attribute). No
chapter defines the result when an input violates `nnan` or `ninf`. A lowering
from Lyren may emit only `contract`. Until their results are defined, the
other flags justify no rewrite.

Speculation is allowed only where it does no harm. A total operation has a
result for every input, so it may run early even if nobody reads the result.
An operation that can fail, and every load, runs early only with a proof.

## 7. Meaning of instructions and rules of the source

Upstream and this proposal agree on integer words since ADR-070 and on NaN
results since ADR-076. Lyren is stricter for some inputs: there the operation
fails, and the lowering writes that as a comparison and an edge.

| Input | Upstream `coda/graph` | Coda Wire alpha | Lyren |
| --- | --- | --- | --- |
| `add`, `sub`, `mul` overflow | Modulo 2^w | The same. T2 outside the range of a `fin` or `range` type | Modulo 2^w |
| Checked arithmetic overflows | Compare and edge | Flag of `*_with_overflow` and a branch | Failure edge, no value |
| Divisor zero | Trap | T1 | Failure edge |
| Signed minimum by −1 | Minimum, remainder 0 | Minimum, remainder 0 | Minimum, remainder 0 |
| Shift by the width or more | Modulo the width | Modulo the width | Failure edge |
| Floating-point NaN result | One pattern | One pattern | Positive quiet NaN in strict mode |
| Float to integer, not finite or out of range | Failure edge | T13 | Failure edge |
| Selector of a switch | `i32` only | Any integer type, otherwise V416 | – |
| Switch without a matching case | Default. Optional if the type has no other value | Default, **always required** (V418) | Exhaustive match |
| Access outside a permitted range | Trap | T4, T5, T6, T8 or T9 | Not reached |
| Load of a byte that was never written | Trap | T7, or V610 if certain | Not reached |
| Allocation without room | Failure edge | T18 for `alloc`, failure edge for `alloc_try` | Failure edge |
| Double free | Does not verify | V614 if certain, otherwise T10 | Rejected by the checker |
| Call without room for its frame | A program counts it with `room` | The same for Lyren (ADR-073), otherwise T19 | A bound or a capacity check |
| Interpreter runs out of fuel | `inconclusive` | T20, which is no evidence of divergence | – |

The upstream column follows its rule for the target language. Its reader has no
owned memory and no floats yet. A lowering from Lyren puts a compare and a branch
before the instruction, as for a zero divisor and a shift count. A pass may drop
that compare only with checked evidence that the input is in range.

`load` and `store` are single checked instructions. No instruction stands for
the check alone. To remove a check means that `instruction-selection` leaves
out the part of the guard whose trap is proved unreachable.

## 8. Order of traps and effects

A state token passes through everything observable. It fixes the order of
effects, traps, failures and calls that may not return.

| Move | Allowed |
| --- | --- |
| A total operation to any place where its operands exist | Always |
| Two effects past each other | With tokens of disjoint state |
| A trap before an effect, or an effect before a trap | Never |
| A trap or an effect across a call or loop that may not end | Never |
| A trap across a total operation | Always |
| Two traps exchanged or merged | Only with equal codes and no observable event between them. The [code is observable](16-passes.md#4-preserved-observable-properties) |
| A failure edge before another one | Never. The first failure is part of the result |
| A check out of a loop | Only with a second, checked loop for the case that it fails |
| An effect removed | Never. A proof that nobody can observe it makes it no effect |

## 9. Checked facts

In the upstream plan a fact travels beside the module and does not reach the
output. A record names the claim, the block or edge where it holds, the values
it reads and the versions of the places it reads. It has one of five forms.
This proposal can recheck three of them.

| Form | Example | Upstream verifier | Coda Wire alpha |
| --- | --- | --- | --- |
| Type | A value of `fin 200` | Reads the type of the definition | Yes: `fin<N>` and `range<T, L, H>` |
| Branch | `n < 1000` on this edge | Recomputes it from the dominating edge | No rule. Pointer bounds have facts, but nothing narrows an integer by a branch |
| Token | Nobody wrote this range since | Follows the state token | Yes: grants, `cert_disjoint`, `state_split` |
| Summary | This call ends and has no effect | Recomputes it from the callee | Yes: effect rows (V624, V631) and summary records |
| Certificate | `i * 4 + 3 < size` | Replays a proof in a small checker | Only `cert_disjoint`. None for arithmetic or equations (Q8) |

The two missing forms need a record schema and a checker. Candidate fields are
`fact_kind`, `anchor` for the block or edge, `claim`, `read_places`,
`certificate` and `checker_revision`. The codec of LYRA kind 3 has no such
record today.

Whichever form is adopted, these rules hold. A fact ends where a write, a
call, a suspension or a synchronization may change a place that it reads. A
join keeps only the facts of all incoming edges. A pass that copies a block
copies its facts. A pass that moves an instruction above the block of a fact
loses that fact.

A run-time profile is not a fact. ADR-043 rejects it as a selection rule, and
the [cost model](16-passes.md#5-cost-model) excludes measurements from the
inputs and the budget of a pass.

## 10. How a pass is checked

| Layer | Shows | Cost | Required for |
| --- | --- | --- | --- |
| Verifier | The output is a module, its tokens and facts hold | Linear | Every pass, every time |
| Proof of a rule | The rewrite is right for all inputs and widths | Once per rule | Rules on values |
| Translation validation | This output refines this input | Per function | Passes that reorganize a function |
| Witness check | Each value is where the code reads it | Linear | Register allocation, block moves, scheduling |
| Reference run | The answers agree on chosen inputs | Per test | Every pass in CI. It finds errors and proves nothing |
| Exhaustion at a small width | The rule holds for all 8-bit inputs | Per rule | New rules, before their proof |

Here every rewrite of every pass needs a
[proof record](15-validation.md#2-proof-record-schema). A proof of a rule or an
exhaustive run does not replace it. They are checks to make before a rule enters
`proof_rules`.

What happens on failure is part of the rule.

1. An optional rewrite that does not validate is dropped. The last checked
   body stays, and the report names the rewrite and the open obligation.
2. A required step that does not validate stops the build.
3. An `inconclusive` reference run is not evidence.
4. Every checker has controls with wrong rewrites that it must refuse. The
   first are `semantics_dead`, `semantics_guard`, `semantics_spill` and
   `semantics_target`.

## 11. Unsafe code

An `unsafe` block of Lyren may state a contract that no checker proves. Such a
fact is marked as a foreign assumption in the module and stays in the audit.
No pass uses it until Q10 has an answer, so a broken contract cannot spread
through the optimizer.

## 12. Sources

Upstream made the rows from the pass lists and source trees on 2026-12-24.

| Project | Revision |
| --- | --- |
| LLVM | `f91aa5af0a40` |
| MLIR | `f91aa5af0a40` |
| Cranelift | `2984ebe33cde`, regalloc2 at `aa0144fa9a0d` |
| Zig | `82a9aa7f718e` |
| V8 | `845575b9d4d7` |
| JavaScriptCore | `d762ac47744d` |

The [plan][plan] says what it did not confirm. The Zig documentation has no
list of passes. The part of JavaScriptCore that inlines while it parses
bytecode was not read, nor were the regular expression compilers. Papers are
cited for their subject, and no number comes from them. Sanitizers, hardening,
debug information and calling conventions have no row, but a pass must keep
what they add.

[plan]: https://github.com/ubugeeei-prod/lyren/blob/a12ed0e2/coda/optimizations.md
[rule]: https://github.com/ubugeeei-prod/lyren/blob/a12ed0e2/coda/optimizations/rule.md
[graph]: https://github.com/ubugeeei-prod/lyren/blob/a12ed0e2/coda/graph/README.md
