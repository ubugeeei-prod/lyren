# Values, control flow and checks

[Plan](../optimizations.md) · [Columns and codes](../optimizations.md#how-to-read-a-row) · [Facts](facts.md) · [Rule](rule.md)

These rows work inside one function, on a block or on its graph of blocks. They
need no memory model.

## Values

| # | Optimization | Found in | Needs | Promise in the original, and what replaces it | Today | Size |
| --- | --- | --- | --- | --- | --- | --- |
| S1 | **Constant folding and propagation**<br>also through branches | [LLVM sccp], [MLIR sccp], [Cranelift cprop.isle], [V8 machine optimization], [JSC constant folding], [Zig comptime arithmetic] | SSA | LLVM may fold to `undef` or `poison`. In Coda each fold has one result, and a check that must fail folds to its failure edge. | Partial: `fold` of [Coda graphs](../graph/README.md#optimize-a-module), and `inputs` for literals that every edge gives, the [B0 folder](../../lyren/compiler/README.md#optional-constant-folding), off by default, and [Darwin segments](../../lyren/compiler/backends/native/darwin_arm64.md#straight-line-segments) | S |
| S2 | **Algebraic rules**<br>`x - x`, `x * 8`, masks, double negation | [LLVM instcombine], [MLIR canonicalize], [Cranelift arithmetic.isle], [V8 machine optimization], [JSC reduce strength] | SSA, types | Many LLVM rules need `nsw`, `nuw` or `exact`. Coda takes rules that hold for every input of the width, or cite a range ([F5](facts.md#f5-arithmetic-without-a-check)). | Partial: `fold` of [Coda graphs](../graph/README.md#optimize-a-module) handles single operations and [offsets](../../tests/compiler/coda/graph/modules/offsets.coda) that cancel in two. The [B0 folder](../../lyren/compiler/README.md#optional-constant-folding) joins chains of `+`, `-` and `*` | M |
| S3 | **Keep equal forms, pick the cheapest**<br>acyclic e-graph with a cost function | [Cranelift egraph], [Cranelift cost.rs], and to read first [Merckx et al., 2026], which keeps the e-graph between passes, and [Statewalk DP], which keeps loads and stores in order without a solver | SSA, state | None. | Missing. For one shared factor [factors](../graph/shorter.md#common-factors-in-sums) picks the form with fewer products | L |
| S4 | **Common subexpressions**<br>global value numbering | [LLVM gvn], [LLVM early-cse], [MLIR cse], [Cranelift egraph], [V8 value numbering], [JSC B3 CSE], [JSC DFG CSE] | SSA, state | LLVM must intersect the flags of merged instructions. Coda has no such flags. | Exists: `share` of [Coda graphs](../graph/README.md#optimize-a-module). The [specializer](../../lyren/compiler/dependent/specialize.md) shares equal pure calls | S |
| S5 | **Dead instructions**<br>results that nobody reads | [LLVM adce], [MLIR trivial-dce], [JSC B3 dead code], [V8 code elimination], [Zig liveness] | SSA, summary | LLVM drops an unused call only with `willreturn`, an unchecked attribute. Coda asks for a row without effects, `fail` and `diverge` ([F6](facts.md#f6-calls-removed-shared-and-moved)). | Exists: `dead` of [Coda graphs](../graph/README.md#optimize-a-module) | S |
| S6 | **Dead bits and narrow widths**<br>compute only the bits that are read | [LLVM bdce], [LLVM type-promotion], [MLIR arith-int-range-narrowing], [V8 truncation], [JSC backwards propagation], [JSC double to float] | SSA, types | None. | Partial: a sum in 64 bits that is only compared with a literal, and the halves of a word that a program of S0 [takes apart and puts together](../graph/shorter.md#halves-of-a-word), also around a loop | M |
| S7 | **Value ranges**<br>from branches, types and earlier checks | [LLVM correlated-propagation], [LLVM constraint-elimination], [MLIR int-range-optimizations], [V8 range analysis], [JSC integer ranges] | SSA, facts | LLVM also reads ranges from `assume` and `nsw`. Coda reads them from `fin n`, dominating branches and checked lemmas ([F4](facts.md#f4-indexing-without-a-check), [F5](facts.md#f5-arithmetic-without-a-check)). | Partial: `ranges` of [Coda graphs](../graph/bounds.md) for words of 32 and [64 bits](../graph/bounds.md#words-of-64-bits), with loops of a fixed step and [arguments of direct calls](../graph/bounds.md#bounds-from-callers). Results of calls and types say nothing yet | M |
| S8 | **Reassociation**<br>constants together, balanced trees | [LLVM reassociate], [LLVM nary-reassociate], [JSC expression trees] | SSA | LLVM regroups floats under the `reassoc` flag. Coda regroups integers modulo 2^w, never [strict floats](../../lyren/.x/spec/15-numeric.md#floating-semantics), and other operations by law ([F11](facts.md#f11-other-proven-equations)). | Partial: `fold` and `share` ([shorter.md](../graph/shorter.md)) fold and regroup `+`, `-`, `*`, `&`, `\|`, `^` across trees in `i32` and `i64` (never floats); balanced deep trees and proof-based laws still open | S |
| S9 | **Straight-line strength reduction**<br>`b + i * s` from its neighbour | [LLVM slsr], [LLVM separate-const-offset] | SSA | LLVM keeps `inbounds` on the rewritten address. Coda keeps the checked interval of the access. | Exists: `fold` and `share` give `b + (i + 1) × s` as a distance from `b + i × s` | S |
| S10 | **Division by a constant**<br>multiply and shift | [Cranelift div_const.rs], [V8 machine optimization], [JSC reduce strength] | types, target | None. All four [division rules](../../lyren/.x/spec/16-division.md#arithmetic) need their own rounding. | Partial: [x86-64](../arch/x64/README.md#registers), for words without a sign | S |
| S11 | **One division for quotient and remainder**<br>or a multiply-subtract | [LLVM div-rem-pairs], [Cranelift aarch64 lower.isle] | SSA, target | None. | Exists: `share` ([quotient and remainder](../graph/reduction.md#quotient-and-remainder)) derives `r = x - q * y` for `i32` and `i64`, signed and unsigned, both when `div` dominates `rem` and when `rem` precedes `div` in the same block | S |
| S12 | **Overflow checks into plain arithmetic**<br>the check is decided by ranges | [Cranelift skeleton.isle], [MLIR arith-unsigned-when-equivalent], [LLVM constraint-elimination], [JSC check combining] | SSA, facts | None. The check stays when the range is unknown ([F5](facts.md#f5-arithmetic-without-a-check)). | Partial: `ranges` of [Coda graphs](../graph/bounds.md) knows when a sum of 32 or [64 bits](../graph/bounds.md#words-of-64-bits) cannot wrap, and when the upper half of a product is zero | S |
| S13 | **Selects from branches, and back**<br>if-conversion before machine code | [LLVM speculative-execution], [LLVM select-optimize], [Cranelift selects.isle], [V8 select lowering], [JSC specialize select] | SSA, target | LLVM may speculate an operation that yields `poison`. Coda speculates only total operations, and a load never without proof. | Partial. [arms.lyr](../graph/arms.lyr) folds a choice of 0 and 1. [Short pure arms](../graph/README.md#selecting-a-word-by-a-masked-tag) of comparisons and masked tags can feed `csel` on AArch64 and [conditional moves](../arch/x64/selects.lyr) on x86-64. | M |
| S14 | **Comparison chains**<br>several fields in one compare | [LLVM mergeicmps], [Cranelift icmp.isle], [Cranelift spaceship.isle] | SSA, state | The merged compare reads bytes that the source may skip. Both ranges must be proved live and initialized. | Partial: `line` ([chains.lyr](../graph/chains.lyr)) folds integer range checks, equal-width power-of-2 dual ranges, power-of-2 equality pairs, and bitwise-OR zero pairs across pure two-block chains; multi-field memory compares still open | S |
| S15 | **Bit idioms**<br>rotate, byte swap, count of ones | [LLVM aggressive-instcombine], [Cranelift bitops.isle], [Cranelift shifts.isle] | SSA, target | A shift by the width or more is `poison` in LLVM. In Lyren it [fails](../../lyren/.x/spec/30-execution.md#operation-preconditions), so an idiom must keep that check or prove it. | Partial: the lowerers find rotations, byte swaps, leading and trailing zeros, packed bit counts and bit fields. Each has a search of its own | S |
| S16 | **Floating point fusion**<br>multiply-add, sine with cosine, exact integers | [MLIR math-uplift-to-fma], [MLIR math-sincos-fusion], [LLVM float2int] | types, target | Fusing changes the rounding. The [`fast` profile](../../lyren/.x/spec/15-numeric.md#floating-semantics) permits one multiply-add and nothing else. Exact integer forms need no permission. | Partial: `ranges` ([exact_cmp.lyr](../graph/exact_cmp.lyr), [real_facts.lyr](../graph/real_facts.lyr)) lowers lossless integer-in-float comparisons (`from_u`/`from_s` pairs and float constants) to integer comparisons; FMA and `sincos` fusion still open | M |
| S17 | **Canonical NaN**<br>one bit pattern per NaN result | [Cranelift nan_canonicalization.rs] | types | None. | Partial: the compilers for WebAssembly [do so](../graph/vectors.md#one-nan) | S |
| S18 | **Placement of `freeze`**<br>stops the spread of `poison` | [LLVM canon-freeze] | – | The problem is `poison` itself. | No subject: Coda has no undefined value | – |

## Control flow

| # | Optimization | Found in | Needs | Promise in the original, and what replaces it | Today | Size |
| --- | --- | --- | --- | --- | --- | --- |
| C1 | **Trivial blocks and jumps**<br>merge, forward, drop | [LLVM simplifycfg], [JSC CFG simplification], [JSC Air CFG], [V8 jump threading], [Cranelift buffer.rs] | SSA | LLVM deletes a path that always meets undefined behaviour. Coda deletes a path that no edge reaches or whose condition is proved false, and a switch whose ways all do the same. | Exists: `line` of [Coda graphs](../graph/README.md#optimize-a-module) | S |
| C2 | **Unreachable blocks**<br>after folding | [Cranelift unreachable_code.rs], [JSC CFG simplification], [LLVM simplifycfg] | SSA | LLVM believes the `unreachable` instruction. Coda needs a missing edge or an empty type ([F15](facts.md#f15-exhaustive-matches-and-empty-types)). | Exists: every pass of [Coda graphs](../graph/README.md#optimize-a-module), and `halt` for what stands [behind an error](../graph/README.md#passes-on-calls) | S |
| C3 | **Constant or equal block parameters**<br>φ-nodes with one source | [Cranelift remove_constant_phis.rs], [MLIR canonicalize], [JSC fix SSA] | SSA | None. | Exists: `inputs` of [Coda graphs](../graph/README.md#optimize-a-module) | S |
| C4 | **Branch decided by an earlier branch**<br>same or implied condition | [V8 branch elimination], [JSC path constants], [LLVM correlated-propagation] | SSA, facts | None. | Partial: `ranges` of [Coda graphs](../graph/bounds.md), for conditions about one value and literals | S |
| C5 | **Jump threading**<br>also for state machines | [LLVM jump-threading], [LLVM dfa-jump-threading], [V8 branch elimination] | SSA | LLVM freezes conditions that may be `poison`. Nothing to freeze in Coda. | Exists: `thread` of [Coda graphs](../graph/thread.md), but not for the state of a loop | M |
| C6 | **Switches**<br>from chains, then as tables, bit tests or trees | [JSC infer switches], [V8 if-else to switch], [LLVM lower-switch], [LLVM jump-table-to-switch] | SSA, target | A jump table without a range check trusts the tag. Exhaustive sums prove the range ([F15](facts.md#f15-exhaustive-matches-and-empty-types)). A decoded tag was checked when it was decoded. | Partial: [`cases`](../graph/README.md#one-switch-for-several-tests) makes one switch from tests of a word. [x86-64](../arch/x64/README.md) and [WebAssembly](../graph/webassembly.md#branches) have tables. C0 still tests the arms one after another | M |
| C7 | **Direct threaded dispatch**<br>one indirect jump per state | [Zig language reference], [LLVM tail-duplication], [LLVM dfa-jump-threading] | SSA, target | None. | Missing | M |
| C8 | **Tails duplicated or merged**<br>by size and heat | [JSC duplicate tails], [LLVM tail-duplication], [LLVM branch-folding], [LLVM gvn-hoist], [LLVM gvn-sink], [V8 duplication] | SSA | None. | Partial: [`thread`](../graph/thread.md) and `retest` copy a small join for an edge that decides it, `merge` has one copy of equal functions, and [`meet`](../graph/webassembly.md#one-block-for-equal-endings) one of equal tails of two ways, for a program that has to be short | S |
| C9 | **Tail calls as jumps**<br>self, sibling and mutual | [LLVM tailcallelim], [LLVM sibling calls], [Cranelift instructions.rs] | SSA, target | LLVM has to prove that the callee leaves the caller frame alone. In Lyren a live loan of the frame forbids the jump. | Partial: `move`, `jumps` and `loop` of [Coda graphs](../graph/tails.md), and [C0](../../lyren/bootstrap/c0/core/calling-convention.md#calls). A direct self call becomes a jump, and a function moves to its only call. No mutual calls with several places. See [Q6](order.md#questions) | S |
| C10 | **Accumulators**<br>a loop for `x + f rest` | [LLVM tailcallelim] | SSA, facts | LLVM knows the associative operations. Coda also takes a proof for others ([F11](facts.md#f11-other-proven-equations)). | Partial: [`jumps`](../graph/tails.md#work-behind-a-call-to-itself), for one call with add, mul, and, or and xor of words behind it. The loop counts the room that each level would take, so no run can tell it from the recursion. One without `room` stays ([Q6](order.md#questions)). No operation with a proof | S |
| C11 | **Structured control flow**<br>blocks and loops for Wasm | [LLVM cfg-stackify], [LLVM structurizecfg], [MLIR lift-cf-to-scf] | SSA | None. | Exists: the [compiler of Coda graphs](../graph/README.md#compile-a-module), except for loops with two entries | M |

## Checks

| # | Optimization | Found in | Needs | Promise in the original, and what replaces it | Today | Size |
| --- | --- | --- | --- | --- | --- | --- |
| K1 | **Repeated checks**<br>dominated by an equal or stronger one | [V8 known node aspects], [V8 wasm gc], [JSC DFG CSE], [LLVM constraint-elimination], [Cranelift skeleton.isle] | SSA, facts | None. The stronger check must dominate and nothing may invalidate it. | Partial: as C4, also for the `check` of an address. [checks.lyr](../graph/checks.md) lets one check stand for neighbours in a block | S |
| K2 | **Range checks split from a loop**<br>first, checked, last part | [LLVM irce] | loops, facts | The bounds of the middle part come from counters that do not wrap. A counter of type `fin n` proves that. | Partial: [`assured`](../graph/assured.md) takes a copy of the loop without the checks if a test in front of it holds, and the old loop otherwise. Nothing splits the turns into three ranges | M |
| K3 | **Range checks moved out of a loop**<br>one early, wider check | [LLVM loop-predication], [LLVM guard-widening], [JSC check combining], [JSC type check hoisting] | loops, facts | These fail early because deoptimizing is always allowed. Coda keeps the checked loop and enters it when the wide test fails. | Exists: [`ahead`](../graph/checks.md#checks-in-front-of-a-loop) asks once in front of a loop, also for strides and inclusive ends, and `assured` keeps the checked loop for the other runs | M |
| K4 | **Null checks by page fault**<br>no compare at all | [LLVM implicit-null-checks] | – | The machine fault stands for the check. | No subject: a reference is [never null](../../lyren/compiler/layout/README.md) | – |
| K5 | **One charge for many limit checks**<br>fuel, stack and interrupts | [V8 load elimination phase] | SSA | None. | Exists: [Darwin segments](../../lyren/compiler/backends/native/darwin_arm64.md#straight-line-segments) check once per segment. By the [rules for Coda](../.x/spec/semantics.md#charges) `charges` joins those of one block, and [`frames`](../graph/frames.md) those for room also across blocks and calls. For fuel nothing goes across blocks yet, although these charges [cost much](../arch/aarch64/README.md#what-the-charges-cost). The lowerer for x86-64 [owes units](../arch/x64/README.md#units) and pays several at once | S |
| K6 | **Conditional traps**<br>instead of a branch to a trap block | [Cranelift branch_to_trap.rs] | SSA, target | None. | Exists as `chk`, whose branch goes straight to the trap. A switch whose arm only traps takes one jump more. The four largest tools have 3 such arms in 117,000 blocks and 23,000 checks | S |
| K7 | **Shape and contract checks**<br>removed as a class | [MLIR remove-shape-constraints], [MLIR generate-runtime-verification] | facts | The MLIR pass replaces every constraint with a true witness, so the caller promises them. Coda removes one only with its proof ([F4](facts.md#f4-indexing-without-a-check)). | Missing | S |

[Cranelift aarch64 lower.isle]: https://github.com/bytecodealliance/wasmtime/blob/2984ebe33cde25d67ea118063785fd101690c13b/cranelift/codegen/src/isa/aarch64/lower.isle
[Cranelift arithmetic.isle]: https://github.com/bytecodealliance/wasmtime/blob/2984ebe33cde25d67ea118063785fd101690c13b/cranelift/codegen/src/opts/arithmetic.isle
[Cranelift bitops.isle]: https://github.com/bytecodealliance/wasmtime/blob/2984ebe33cde25d67ea118063785fd101690c13b/cranelift/codegen/src/opts/bitops.isle
[Cranelift branch_to_trap.rs]: https://github.com/bytecodealliance/wasmtime/blob/2984ebe33cde25d67ea118063785fd101690c13b/cranelift/codegen/src/branch_to_trap.rs
[Cranelift buffer.rs]: https://github.com/bytecodealliance/wasmtime/blob/2984ebe33cde25d67ea118063785fd101690c13b/cranelift/codegen/src/machinst/buffer.rs
[Cranelift cost.rs]: https://github.com/bytecodealliance/wasmtime/blob/2984ebe33cde25d67ea118063785fd101690c13b/cranelift/codegen/src/egraph/cost.rs
[Cranelift cprop.isle]: https://github.com/bytecodealliance/wasmtime/blob/2984ebe33cde25d67ea118063785fd101690c13b/cranelift/codegen/src/opts/cprop.isle
[Cranelift div_const.rs]: https://github.com/bytecodealliance/wasmtime/blob/2984ebe33cde25d67ea118063785fd101690c13b/cranelift/codegen/src/opts/div_const.rs
[Merckx et al., 2026]: https://arxiv.org/abs/2602.16707
[Statewalk DP]: https://arxiv.org/abs/2609.31887
[Cranelift egraph]: https://github.com/bytecodealliance/wasmtime/blob/2984ebe33cde25d67ea118063785fd101690c13b/cranelift/codegen/src/egraph/mod.rs
[Cranelift icmp.isle]: https://github.com/bytecodealliance/wasmtime/blob/2984ebe33cde25d67ea118063785fd101690c13b/cranelift/codegen/src/opts/icmp.isle
[Cranelift instructions.rs]: https://github.com/bytecodealliance/wasmtime/blob/2984ebe33cde25d67ea118063785fd101690c13b/cranelift/codegen/meta/src/shared/instructions.rs
[Cranelift nan_canonicalization.rs]: https://github.com/bytecodealliance/wasmtime/blob/2984ebe33cde25d67ea118063785fd101690c13b/cranelift/codegen/src/nan_canonicalization.rs
[Cranelift remove_constant_phis.rs]: https://github.com/bytecodealliance/wasmtime/blob/2984ebe33cde25d67ea118063785fd101690c13b/cranelift/codegen/src/remove_constant_phis.rs
[Cranelift selects.isle]: https://github.com/bytecodealliance/wasmtime/blob/2984ebe33cde25d67ea118063785fd101690c13b/cranelift/codegen/src/opts/selects.isle
[Cranelift shifts.isle]: https://github.com/bytecodealliance/wasmtime/blob/2984ebe33cde25d67ea118063785fd101690c13b/cranelift/codegen/src/opts/shifts.isle
[Cranelift skeleton.isle]: https://github.com/bytecodealliance/wasmtime/blob/2984ebe33cde25d67ea118063785fd101690c13b/cranelift/codegen/src/opts/skeleton.isle
[Cranelift spaceship.isle]: https://github.com/bytecodealliance/wasmtime/blob/2984ebe33cde25d67ea118063785fd101690c13b/cranelift/codegen/src/opts/spaceship.isle
[Cranelift unreachable_code.rs]: https://github.com/bytecodealliance/wasmtime/blob/2984ebe33cde25d67ea118063785fd101690c13b/cranelift/codegen/src/unreachable_code.rs
[JSC Air CFG]: https://github.com/WebKit/WebKit/blob/d762ac47744db49eeecd76eb863b640986257fdf/Source/JavaScriptCore/b3/air/AirSimplifyCFG.h
[JSC B3 CSE]: https://github.com/WebKit/WebKit/blob/d762ac47744db49eeecd76eb863b640986257fdf/Source/JavaScriptCore/b3/B3EliminateCommonSubexpressions.cpp
[JSC B3 dead code]: https://github.com/WebKit/WebKit/blob/d762ac47744db49eeecd76eb863b640986257fdf/Source/JavaScriptCore/b3/B3EliminateDeadCode.h
[JSC backwards propagation]: https://github.com/WebKit/WebKit/blob/d762ac47744db49eeecd76eb863b640986257fdf/Source/JavaScriptCore/dfg/DFGBackwardsPropagationPhase.h
[JSC CFG simplification]: https://github.com/WebKit/WebKit/blob/d762ac47744db49eeecd76eb863b640986257fdf/Source/JavaScriptCore/dfg/DFGCFGSimplificationPhase.h
[JSC check combining]: https://github.com/WebKit/WebKit/blob/d762ac47744db49eeecd76eb863b640986257fdf/Source/JavaScriptCore/dfg/DFGIntegerCheckCombiningPhase.h
[JSC constant folding]: https://github.com/WebKit/WebKit/blob/d762ac47744db49eeecd76eb863b640986257fdf/Source/JavaScriptCore/dfg/DFGConstantFoldingPhase.h
[JSC DFG CSE]: https://github.com/WebKit/WebKit/blob/d762ac47744db49eeecd76eb863b640986257fdf/Source/JavaScriptCore/dfg/DFGCSEPhase.h
[JSC double to float]: https://github.com/WebKit/WebKit/blob/d762ac47744db49eeecd76eb863b640986257fdf/Source/JavaScriptCore/b3/B3ReduceDoubleToFloat.h
[JSC duplicate tails]: https://github.com/WebKit/WebKit/blob/d762ac47744db49eeecd76eb863b640986257fdf/Source/JavaScriptCore/b3/B3DuplicateTails.h
[JSC expression trees]: https://github.com/WebKit/WebKit/blob/d762ac47744db49eeecd76eb863b640986257fdf/Source/JavaScriptCore/b3/B3OptimizeAssociativeExpressionTrees.h
[JSC fix SSA]: https://github.com/WebKit/WebKit/blob/d762ac47744db49eeecd76eb863b640986257fdf/Source/JavaScriptCore/b3/B3FixSSA.h
[JSC infer switches]: https://github.com/WebKit/WebKit/blob/d762ac47744db49eeecd76eb863b640986257fdf/Source/JavaScriptCore/b3/B3InferSwitches.h
[JSC integer ranges]: https://github.com/WebKit/WebKit/blob/d762ac47744db49eeecd76eb863b640986257fdf/Source/JavaScriptCore/dfg/DFGIntegerRangeOptimizationPhase.h
[JSC path constants]: https://github.com/WebKit/WebKit/blob/d762ac47744db49eeecd76eb863b640986257fdf/Source/JavaScriptCore/b3/B3FoldPathConstants.h
[JSC reduce strength]: https://github.com/WebKit/WebKit/blob/d762ac47744db49eeecd76eb863b640986257fdf/Source/JavaScriptCore/b3/B3ReduceStrength.cpp
[JSC specialize select]: https://github.com/WebKit/WebKit/blob/d762ac47744db49eeecd76eb863b640986257fdf/Source/JavaScriptCore/b3/B3SpecializeSelect.h
[JSC type check hoisting]: https://github.com/WebKit/WebKit/blob/d762ac47744db49eeecd76eb863b640986257fdf/Source/JavaScriptCore/dfg/DFGTypeCheckHoistingPhase.h
[LLVM adce]: https://github.com/llvm/llvm-project/blob/f91aa5af0a40d787c7d4afb3c3c20e166dc4c66c/llvm/lib/Transforms/Scalar/ADCE.cpp
[LLVM aggressive-instcombine]: https://github.com/llvm/llvm-project/blob/f91aa5af0a40d787c7d4afb3c3c20e166dc4c66c/llvm/lib/Transforms/AggressiveInstCombine/AggressiveInstCombine.cpp
[LLVM bdce]: https://github.com/llvm/llvm-project/blob/f91aa5af0a40d787c7d4afb3c3c20e166dc4c66c/llvm/lib/Transforms/Scalar/BDCE.cpp
[LLVM branch-folding]: https://github.com/llvm/llvm-project/blob/f91aa5af0a40d787c7d4afb3c3c20e166dc4c66c/llvm/lib/CodeGen/BranchFolding.cpp
[LLVM canon-freeze]: https://github.com/llvm/llvm-project/blob/f91aa5af0a40d787c7d4afb3c3c20e166dc4c66c/llvm/lib/Transforms/Utils/CanonicalizeFreezeInLoops.cpp
[LLVM cfg-stackify]: https://github.com/llvm/llvm-project/blob/f91aa5af0a40d787c7d4afb3c3c20e166dc4c66c/llvm/lib/Target/WebAssembly/WebAssemblyCFGStackify.cpp
[LLVM constraint-elimination]: https://github.com/llvm/llvm-project/blob/f91aa5af0a40d787c7d4afb3c3c20e166dc4c66c/llvm/lib/Transforms/Scalar/ConstraintElimination.cpp
[LLVM correlated-propagation]: https://github.com/llvm/llvm-project/blob/f91aa5af0a40d787c7d4afb3c3c20e166dc4c66c/llvm/lib/Transforms/Scalar/CorrelatedValuePropagation.cpp
[LLVM dfa-jump-threading]: https://github.com/llvm/llvm-project/blob/f91aa5af0a40d787c7d4afb3c3c20e166dc4c66c/llvm/lib/Transforms/Scalar/DFAJumpThreading.cpp
[LLVM div-rem-pairs]: https://github.com/llvm/llvm-project/blob/f91aa5af0a40d787c7d4afb3c3c20e166dc4c66c/llvm/lib/Transforms/Scalar/DivRemPairs.cpp
[LLVM early-cse]: https://github.com/llvm/llvm-project/blob/f91aa5af0a40d787c7d4afb3c3c20e166dc4c66c/llvm/lib/Transforms/Scalar/EarlyCSE.cpp
[LLVM float2int]: https://github.com/llvm/llvm-project/blob/f91aa5af0a40d787c7d4afb3c3c20e166dc4c66c/llvm/lib/Transforms/Scalar/Float2Int.cpp
[LLVM guard-widening]: https://github.com/llvm/llvm-project/blob/f91aa5af0a40d787c7d4afb3c3c20e166dc4c66c/llvm/lib/Transforms/Scalar/GuardWidening.cpp
[LLVM gvn]: https://github.com/llvm/llvm-project/blob/f91aa5af0a40d787c7d4afb3c3c20e166dc4c66c/llvm/lib/Transforms/Scalar/GVN.cpp
[LLVM gvn-hoist]: https://github.com/llvm/llvm-project/blob/f91aa5af0a40d787c7d4afb3c3c20e166dc4c66c/llvm/lib/Transforms/Scalar/GVNHoist.cpp
[LLVM gvn-sink]: https://github.com/llvm/llvm-project/blob/f91aa5af0a40d787c7d4afb3c3c20e166dc4c66c/llvm/lib/Transforms/Scalar/GVNSink.cpp
[LLVM implicit-null-checks]: https://github.com/llvm/llvm-project/blob/f91aa5af0a40d787c7d4afb3c3c20e166dc4c66c/llvm/lib/CodeGen/ImplicitNullChecks.cpp
[LLVM instcombine]: https://github.com/llvm/llvm-project/blob/f91aa5af0a40d787c7d4afb3c3c20e166dc4c66c/llvm/lib/Transforms/InstCombine/InstCombineAddSub.cpp
[LLVM irce]: https://github.com/llvm/llvm-project/blob/f91aa5af0a40d787c7d4afb3c3c20e166dc4c66c/llvm/lib/Transforms/Scalar/InductiveRangeCheckElimination.cpp
[LLVM jump-table-to-switch]: https://github.com/llvm/llvm-project/blob/f91aa5af0a40d787c7d4afb3c3c20e166dc4c66c/llvm/lib/Transforms/Scalar/JumpTableToSwitch.cpp
[LLVM jump-threading]: https://github.com/llvm/llvm-project/blob/f91aa5af0a40d787c7d4afb3c3c20e166dc4c66c/llvm/lib/Transforms/Scalar/JumpThreading.cpp
[LLVM loop-predication]: https://github.com/llvm/llvm-project/blob/f91aa5af0a40d787c7d4afb3c3c20e166dc4c66c/llvm/lib/Transforms/Scalar/LoopPredication.cpp
[LLVM lower-switch]: https://github.com/llvm/llvm-project/blob/f91aa5af0a40d787c7d4afb3c3c20e166dc4c66c/llvm/lib/Transforms/Utils/LowerSwitch.cpp
[LLVM mergeicmps]: https://github.com/llvm/llvm-project/blob/f91aa5af0a40d787c7d4afb3c3c20e166dc4c66c/llvm/lib/Transforms/Scalar/MergeICmps.cpp
[LLVM nary-reassociate]: https://github.com/llvm/llvm-project/blob/f91aa5af0a40d787c7d4afb3c3c20e166dc4c66c/llvm/lib/Transforms/Scalar/NaryReassociate.cpp
[LLVM reassociate]: https://github.com/llvm/llvm-project/blob/f91aa5af0a40d787c7d4afb3c3c20e166dc4c66c/llvm/lib/Transforms/Scalar/Reassociate.cpp
[LLVM sccp]: https://github.com/llvm/llvm-project/blob/f91aa5af0a40d787c7d4afb3c3c20e166dc4c66c/llvm/lib/Transforms/Scalar/SCCP.cpp
[LLVM select-optimize]: https://github.com/llvm/llvm-project/blob/f91aa5af0a40d787c7d4afb3c3c20e166dc4c66c/llvm/lib/CodeGen/SelectOptimize.cpp
[LLVM separate-const-offset]: https://github.com/llvm/llvm-project/blob/f91aa5af0a40d787c7d4afb3c3c20e166dc4c66c/llvm/lib/Transforms/Scalar/SeparateConstOffsetFromGEP.cpp
[LLVM sibling calls]: https://github.com/llvm/llvm-project/blob/f91aa5af0a40d787c7d4afb3c3c20e166dc4c66c/llvm/docs/CodeGenerator.md
[LLVM simplifycfg]: https://github.com/llvm/llvm-project/blob/f91aa5af0a40d787c7d4afb3c3c20e166dc4c66c/llvm/lib/Transforms/Utils/SimplifyCFG.cpp
[LLVM slsr]: https://github.com/llvm/llvm-project/blob/f91aa5af0a40d787c7d4afb3c3c20e166dc4c66c/llvm/lib/Transforms/Scalar/StraightLineStrengthReduce.cpp
[LLVM speculative-execution]: https://github.com/llvm/llvm-project/blob/f91aa5af0a40d787c7d4afb3c3c20e166dc4c66c/llvm/lib/Transforms/Scalar/SpeculativeExecution.cpp
[LLVM structurizecfg]: https://github.com/llvm/llvm-project/blob/f91aa5af0a40d787c7d4afb3c3c20e166dc4c66c/llvm/lib/Transforms/Scalar/StructurizeCFG.cpp
[LLVM tail-duplication]: https://github.com/llvm/llvm-project/blob/f91aa5af0a40d787c7d4afb3c3c20e166dc4c66c/llvm/lib/CodeGen/TailDuplication.cpp
[LLVM tailcallelim]: https://github.com/llvm/llvm-project/blob/f91aa5af0a40d787c7d4afb3c3c20e166dc4c66c/llvm/lib/Transforms/Scalar/TailRecursionElimination.cpp
[LLVM type-promotion]: https://github.com/llvm/llvm-project/blob/f91aa5af0a40d787c7d4afb3c3c20e166dc4c66c/llvm/lib/CodeGen/TypePromotion.cpp
[MLIR arith-int-range-narrowing]: https://github.com/llvm/llvm-project/blob/f91aa5af0a40d787c7d4afb3c3c20e166dc4c66c/mlir/include/mlir/Dialect/Arith/Transforms/Passes.td#L84
[MLIR arith-unsigned-when-equivalent]: https://github.com/llvm/llvm-project/blob/f91aa5af0a40d787c7d4afb3c3c20e166dc4c66c/mlir/include/mlir/Dialect/Arith/Transforms/Passes.td#L55
[MLIR canonicalize]: https://github.com/llvm/llvm-project/blob/f91aa5af0a40d787c7d4afb3c3c20e166dc4c66c/mlir/include/mlir/Transforms/Passes.td#L24
[MLIR cse]: https://github.com/llvm/llvm-project/blob/f91aa5af0a40d787c7d4afb3c3c20e166dc4c66c/mlir/include/mlir/Transforms/Passes.td#L93
[MLIR generate-runtime-verification]: https://github.com/llvm/llvm-project/blob/f91aa5af0a40d787c7d4afb3c3c20e166dc4c66c/mlir/include/mlir/Transforms/Passes.td#L308
[MLIR int-range-optimizations]: https://github.com/llvm/llvm-project/blob/f91aa5af0a40d787c7d4afb3c3c20e166dc4c66c/mlir/include/mlir/Dialect/Arith/Transforms/Passes.td#L70
[MLIR lift-cf-to-scf]: https://github.com/llvm/llvm-project/blob/f91aa5af0a40d787c7d4afb3c3c20e166dc4c66c/mlir/include/mlir/Conversion/Passes.td#L417
[MLIR math-sincos-fusion]: https://github.com/llvm/llvm-project/blob/f91aa5af0a40d787c7d4afb3c3c20e166dc4c66c/mlir/include/mlir/Dialect/Math/Transforms/Passes.td#L84
[MLIR math-uplift-to-fma]: https://github.com/llvm/llvm-project/blob/f91aa5af0a40d787c7d4afb3c3c20e166dc4c66c/mlir/include/mlir/Dialect/Math/Transforms/Passes.td#L19
[MLIR remove-shape-constraints]: https://github.com/llvm/llvm-project/blob/f91aa5af0a40d787c7d4afb3c3c20e166dc4c66c/mlir/include/mlir/Dialect/Shape/Transforms/Passes.td#L102
[MLIR sccp]: https://github.com/llvm/llvm-project/blob/f91aa5af0a40d787c7d4afb3c3c20e166dc4c66c/mlir/include/mlir/Transforms/Passes.td#L446
[MLIR trivial-dce]: https://github.com/llvm/llvm-project/blob/f91aa5af0a40d787c7d4afb3c3c20e166dc4c66c/mlir/include/mlir/Transforms/Passes.td#L108
[V8 branch elimination]: https://github.com/v8/v8/blob/845575b9d4d7408116717da48514daf64d4f4a66/src/compiler/turboshaft/branch-elimination-reducer.h
[V8 code elimination]: https://github.com/v8/v8/blob/845575b9d4d7408116717da48514daf64d4f4a66/src/compiler/turboshaft/code-elimination-and-simplification-phase.cc
[V8 duplication]: https://github.com/v8/v8/blob/845575b9d4d7408116717da48514daf64d4f4a66/src/compiler/turboshaft/duplication-optimization-reducer.h
[V8 if-else to switch]: https://github.com/v8/v8/blob/845575b9d4d7408116717da48514daf64d4f4a66/src/compiler/turboshaft/if-else-cascade-to-switch-reducer.h
[V8 jump threading]: https://github.com/v8/v8/blob/845575b9d4d7408116717da48514daf64d4f4a66/src/compiler/backend/jump-threading.cc
[V8 known node aspects]: https://github.com/v8/v8/blob/845575b9d4d7408116717da48514daf64d4f4a66/src/maglev/maglev-kna-processor.h
[V8 load elimination phase]: https://github.com/v8/v8/blob/845575b9d4d7408116717da48514daf64d4f4a66/src/compiler/turboshaft/load-elimination-phase.cc
[V8 machine optimization]: https://github.com/v8/v8/blob/845575b9d4d7408116717da48514daf64d4f4a66/src/compiler/turboshaft/machine-optimization-reducer.h
[V8 range analysis]: https://github.com/v8/v8/blob/845575b9d4d7408116717da48514daf64d4f4a66/src/maglev/maglev-range-analysis.h
[V8 select lowering]: https://github.com/v8/v8/blob/845575b9d4d7408116717da48514daf64d4f4a66/src/compiler/turboshaft/select-lowering-reducer.h
[V8 truncation]: https://github.com/v8/v8/blob/845575b9d4d7408116717da48514daf64d4f4a66/src/maglev/maglev-truncation.h
[V8 value numbering]: https://github.com/v8/v8/blob/845575b9d4d7408116717da48514daf64d4f4a66/src/compiler/turboshaft/value-numbering-reducer.h
[V8 wasm gc]: https://github.com/v8/v8/blob/845575b9d4d7408116717da48514daf64d4f4a66/src/compiler/turboshaft/wasm-gc-optimize-phase.cc
[Zig comptime arithmetic]: https://codeberg.org/ziglang/zig/src/commit/82a9aa7f718e7e299a0ebf52e3770620e010a27f/src/Sema/arith.zig
[Zig language reference]: https://codeberg.org/ziglang/zig/src/commit/82a9aa7f718e7e299a0ebf52e3770620e010a27f/doc/langref.html.in
[Zig liveness]: https://codeberg.org/ziglang/zig/src/commit/82a9aa7f718e7e299a0ebf52e3770620e010a27f/src/Air/Liveness.zig
