# Loops, vectors and parallel work

[Plan](../optimizations.md) · [Columns and codes](../optimizations.md#how-to-read-a-row) · [Facts](facts.md) · [Rule](rule.md)

The graph passes use [bounds on counters](../graph/bounds.md#scalar-evolution)
to reason about trips through a loop. The [vector passes](../graph/vectors.md#in-the-passes)
also check the addresses of the streams they combine.

## Loops

| # | Optimization | Found in | Needs | Promise in the original, and what replaces it | Today | Size |
| --- | --- | --- | --- | --- | --- | --- |
| L1 | **Loop form and trip count**<br>one entry, one latch, a known count | [LLVM loop-simplify], [LLVM loop-rotate], [LLVM indvars], [MLIR scf-for-loop-canonicalization], [MLIR affine-loop-normalize], [JSC loop preheaders] | SSA, loops | LLVM reads counts from `nsw`, and assumes progress under `mustprogress`. Coda reads them from `fin n`, a range or a termination measure ([F13](facts.md#f13-evaluation-at-compile-time)). | Exists as facts: [`ranges`](../graph/bounds.md#scalar-evolution) has the least and greatest number of turns from a comparison at any place that every turn passes, and [rings.lyr](../graph/rings.lyr) the loops. The machine code turns the test to the end | M |
| L2 | **Invariant code out of a loop**<br>values, then loads | [LLVM licm], [MLIR loop-invariant-code-motion], [Cranelift elaborate.rs], [JSC B3 hoist], [JSC DFG LICM] | loops, state | LLVM hoists a load that is marked `dereferenceable`. Splitting the entry edge preserves the first trap even when the loop can be skipped. | Partial: pure, non-trapping values, [quiet calls](../graph/README.md#quiet-calls) and [the base of a scaled sum](../graph/reduction.md#a-base-that-a-loop-scales) in [hoist.lyr](../graph/hoist.lyr), reads of [fixed addresses](../graph/reduction.md#a-read-at-a-fixed-address), also past calls that write nothing, plus [ordinary header loads](../graph/reduction.md#a-read-on-the-entry-edge) with an invariant address and unchanged memory | S |
| L3 | **Code into colder paths**<br>the opposite direction | [LLVM loop-sink], [MLIR control-flow-sink] | loops | None. Fixed guesses stand in until there is a profile. | Partial: [a value that few ways read](../graph/reduction.md#a-value-that-few-ways-read) in [sink.lyr](../graph/sink.lyr), without a profile | S |
| L4 | **Fewer and cheaper counters**<br>strength reduction, exit test on another counter | [LLVM loop-reduce], [LLVM indvars], [LLVM loop-term-fold], [JSC pre and post increments] | loops, target | LLVM drops or proves `nsw` on the new counter. Coda preserves the address sequence even when the counter wraps. | Partial: `hoist` turns [a base that a loop scales](../graph/reduction.md#a-base-that-a-loop-scales) and [a counter that only stops it](../graph/reduction.md#a-counter-that-only-stops-the-loop). It can also [advance an address](../graph/reduction.md#an-address-carried-around-a-loop) alongside an index starting at zero | M |
| L5 | **Unrolling**<br>full, partial, with jam | [LLVM loop-unroll], [LLVM loop-unroll-and-jam], [MLIR affine-loop-unroll], [MLIR affine-loop-unroll-jam], [V8 loop unrolling], [JSC loop unrolling], [Zig language reference] | loops | Require consecutive checked bytes for wide loads and prove the last increment cannot wrap for full unrolling. | Partial. [Four bytes per turn](../graph/reduction.lyr) for a byte sum with a scalar suffix and [full unrolling](../graph/assured.md#a-short-search) for short searches with several latches | M |
| L6 | **Peeling**<br>first or last steps apart | [LLVM loop-peel], [MLIR scf-for-loop-peeling], [V8 loop peeling] | loops | None. | Partial: [`ahead`](../graph/checks.md#a-first-or-last-round-apart) does a first round apart that an input marks, and a last one that looks at the next index | S |
| L7 | **Unswitching**<br>an invariant test outside, two loops inside | [LLVM simple-loop-unswitch], [MLIR scf-for-loop-specialization] | loops | LLVM freezes the condition because it may be `poison`. Not needed in Coda. | Partial: [`assured`](../graph/assured.md) for the checks of addresses, and [`once`](../graph/frames.md#a-question-asked-once) asks before the loop if one side leaves it, so no second loop is needed | S |
| L8 | **Loops without results**<br>deleted | [LLVM loop-deletion] | loops, summary | LLVM deletes a loop that may run forever if it is marked `mustprogress`. Coda deletes only a loop that is certified to end ([F13](facts.md#f13-evaluation-at-compile-time)). | Partial: [`prune`](../graph/prune.lyr) deletes single-entry pure, non-trapping, non-charging, call-free loops with proven finite termination when no loop value escapes | S |
| L9 | **Fusion**<br>one loop for several passes | [LLVM loop-fusion], [MLIR affine-loop-fusion], [MLIR linalg-fuse-elementwise-ops], [MLIR scf-parallel-loop-fusion] | loops, state, arrays | None. Dependences decide. Lyren fuses earlier, on iterators ([F10](facts.md#f10-fused-traversals)). | Partial: [`fuse`](../graph/fusion.md) joins adjacent counted loops with matching counters and independent bodies. The [word traversals](../../lyren/bootstrap/traversal/README.md) pull one item at a time | M |
| L10 | **Distribution and split bounds**<br>several loops for one | [LLVM loop-distribute], [LLVM loop-bound-split] | loops, state, arrays | LLVM may add an overlap test. Loans remove most of them ([F2](facts.md#f2-independent-memory-from-loans)). | Partial: [`ahead`](../graph/checks.md#two-loops-for-two-sides-of-a-number) splits a counted loop at one number that its counter passes. Loops for separate statements are open | M |
| L11 | **Interchange and flattening**<br>order and number of nested loops | [LLVM loop-interchange], [LLVM loop-flatten], [MLIR affine-loop-coalescing] | loops, state, arrays | Flattening needs `n * m` not to wrap. LLVM widens the counter or tests it. Coda can also take a lemma ([F5](facts.md#f5-arithmetic-without-a-check)). | Partial: [complete rows of a reduction](../graph/checks.md#complete-rows-of-a-reduction) before vectorization | M |
| L12 | **Tiling and packing**<br>blocks that fit a cache | [MLIR affine-loop-tile], [MLIR linalg-block-pack-matmul], [MLIR affine-data-copy-generate] | loops, state, arrays, target | None. | Missing | L |
| L13 | **Loop idioms**<br>fill, copy, search, count | [LLVM loop-idiom] | loops, state | The unsigned counter must decrease to zero without any other effect. A search may read ahead only where every byte is in the memory. | Partial. [Triangular sums](../graph/reduction.lyr) with a wrapping accumulator, and [a search for bytes](../graph/reduction.md#a-byte-that-a-loop-looks-for) eight at a time, or [sixteen](../graph/reduction.md#sixteen-bytes-in-a-vector) on x86-64 | S |
| L14 | **Two loops behind an overlap test**<br>the fast copy knows more | [LLVM loop-versioning-licm], [LLVM loop-load-elim], [LLVM vectorizers] | loops, state | The test is real, so nothing is assumed. In Coda the fast copy receives the interval that the test proved. | Partial: [`ahead`](../graph/checks.md#checks-in-front-of-a-loop) asks for the limits of all indices, and the copy has no tests for them. It does not compare addresses yet | M |

## Vectors and parallel work

| # | Optimization | Found in | Needs | Promise in the original, and what replaces it | Today | Size |
| --- | --- | --- | --- | --- | --- | --- |
| V1 | **Vector loops**<br>reductions, tails, early exits | [LLVM loop-vectorize], [LLVM vectorizers], [MLIR affine-super-vectorize] | loops, state, arrays, target | LLVM tests overlap at run time and regroups floats under a flag. Coda uses loans ([F2](facts.md#f2-independent-memory-from-loans)) and laws ([F11](facts.md#f11-other-proven-equations)), keeps the order of floats and never reads past the [last element](../../lyren/.x/spec/24-layout.md#using-proofs-in-coda). | Partial: [`abreast`](../graph/vectors.md#loops-in-lanes) vectorizes counted loops with a header and one body block, with tests for overlap at run time and the old loop for the tail. [`across`](../graph/vectors.md#loops-around-others) does so for loops around others. `abreast` also keeps [totals](../graph/vectors.md#totals) of integers in lanes. Early exits, totals in `across`, totals of a wider type than the elements and one half per total in AVX2 are open | L |
| V2 | **Vectors from straight lines**<br>equal operations side by side | [LLVM slp-vectorizer], [LLVM vector-combine], [LLVM load-store-vectorizer], [V8 wasm revec] | SSA, state, target | As above for the loads. | Partial: [`slp`](../graph/vectors.md#straight-line-packs) packs four stores of `i32`. Lanes of `i64` and floats are open | M |
| V3 | **Interleaved and complex data**<br>one shuffle for several fields | [LLVM interleaved-access], [LLVM complex-deinterleaving] | loops, state, arrays, target | Gaps between the fields may be padding that holds no value. They must not be written. | Partial: [a total over one field](../graph/vectors.md#a-field-of-each-record) of records with two or four words, without a shuffle. Missing: several fields, stores, and narrower words | M |
| V4 | **Masks, reductions, missing vector types**<br>lowered for the target | [MLIR eliminate-vector-masks], [LLVM expand-reductions], [LLVM scalarizer], [Cranelift vector.isle], [Zig legalize] | types, target | None. | Missing | M |
| V5 | **Vector mathematics**<br>a library call per lane group | [LLVM replace-with-veclib] | types, target | The library may round differently. Coda needs the result that the [numeric profile](../../lyren/.x/spec/15-numeric.md#floating-semantics) fixes. | Missing | M |
| V6 | **Matrix operations**<br>blocks of vector code | [LLVM lower-matrix-intrinsics], [MLIR linalg-block-pack-matmul] | loops, state, arrays, target | None for the layout. A float sum keeps its order. | Partial: [two rows at once](../graph/vectors.md#two-rows-at-once) share what they both read. Missing: more rows, and blocks of both loops | L |
| V7 | **Parallel loops**<br>found by the compiler | [MLIR affine-parallelize], [MLIR async-parallel-for], [LLVM openmp-opt] | loops, state, arrays, summary | OpenMP takes independence from the programmer. Rows and loans prove it ([F7](facts.md#f7-parallel-and-memoized-calls)), but the specification wants explicit tasks, see [Q1](order.md#questions). | Missing | L |
| V8 | **Loops over sparse data**<br>only stored elements | [MLIR sparsification-and-bufferization] | – | None. | No subject: Lyren has no sparse type | – |
| V9 | **Kernels for a device**<br>split, fuse, fewer barriers | [MLIR gpu-kernel-outlining], [MLIR gpu-eliminate-barriers] | loops, state, target | Keep the order of dependent accesses. | Partial: [Explicit maps](../spirv/README.md#requests) fuse stages and tile contiguous rows after checking dependence. [Grids](../spirv/README.md#independence) check affine views for independent writes across jobs. Automatic extraction and shared-memory tiling are open. | – |
| V10 | **Loop hardware**<br>counted branch instructions | [LLVM hardware-loops] | – | None. | No subject: LLVM asks for it on Arm and PowerPC, not on x86-64, AArch64 or Wasm | – |

[Cranelift elaborate.rs]: https://github.com/bytecodealliance/wasmtime/blob/2984ebe33cde25d67ea118063785fd101690c13b/cranelift/codegen/src/egraph/elaborate.rs
[Cranelift vector.isle]: https://github.com/bytecodealliance/wasmtime/blob/2984ebe33cde25d67ea118063785fd101690c13b/cranelift/codegen/src/opts/vector.isle
[JSC B3 hoist]: https://github.com/WebKit/WebKit/blob/d762ac47744db49eeecd76eb863b640986257fdf/Source/JavaScriptCore/b3/B3HoistLoopInvariantValues.h
[JSC DFG LICM]: https://github.com/WebKit/WebKit/blob/d762ac47744db49eeecd76eb863b640986257fdf/Source/JavaScriptCore/dfg/DFGLICMPhase.h
[JSC loop preheaders]: https://github.com/WebKit/WebKit/blob/d762ac47744db49eeecd76eb863b640986257fdf/Source/JavaScriptCore/dfg/DFGLoopPreHeaderCreationPhase.h
[JSC loop unrolling]: https://github.com/WebKit/WebKit/blob/d762ac47744db49eeecd76eb863b640986257fdf/Source/JavaScriptCore/dfg/DFGLoopUnrollingPhase.h
[JSC pre and post increments]: https://github.com/WebKit/WebKit/blob/d762ac47744db49eeecd76eb863b640986257fdf/Source/JavaScriptCore/b3/B3CanonicalizePrePostIncrements.h
[LLVM complex-deinterleaving]: https://github.com/llvm/llvm-project/blob/f91aa5af0a40d787c7d4afb3c3c20e166dc4c66c/llvm/lib/CodeGen/ComplexDeinterleavingPass.cpp
[LLVM expand-reductions]: https://github.com/llvm/llvm-project/blob/f91aa5af0a40d787c7d4afb3c3c20e166dc4c66c/llvm/lib/CodeGen/ExpandReductions.cpp
[LLVM hardware-loops]: https://github.com/llvm/llvm-project/blob/f91aa5af0a40d787c7d4afb3c3c20e166dc4c66c/llvm/lib/CodeGen/HardwareLoops.cpp
[LLVM indvars]: https://github.com/llvm/llvm-project/blob/f91aa5af0a40d787c7d4afb3c3c20e166dc4c66c/llvm/lib/Transforms/Scalar/IndVarSimplify.cpp
[LLVM interleaved-access]: https://github.com/llvm/llvm-project/blob/f91aa5af0a40d787c7d4afb3c3c20e166dc4c66c/llvm/lib/CodeGen/InterleavedAccessPass.cpp
[LLVM licm]: https://github.com/llvm/llvm-project/blob/f91aa5af0a40d787c7d4afb3c3c20e166dc4c66c/llvm/lib/Transforms/Scalar/LICM.cpp
[LLVM load-store-vectorizer]: https://github.com/llvm/llvm-project/blob/f91aa5af0a40d787c7d4afb3c3c20e166dc4c66c/llvm/lib/Transforms/Vectorize/LoadStoreVectorizer.cpp
[LLVM loop-bound-split]: https://github.com/llvm/llvm-project/blob/f91aa5af0a40d787c7d4afb3c3c20e166dc4c66c/llvm/lib/Transforms/Scalar/LoopBoundSplit.cpp
[LLVM loop-deletion]: https://github.com/llvm/llvm-project/blob/f91aa5af0a40d787c7d4afb3c3c20e166dc4c66c/llvm/lib/Transforms/Scalar/LoopDeletion.cpp
[LLVM loop-distribute]: https://github.com/llvm/llvm-project/blob/f91aa5af0a40d787c7d4afb3c3c20e166dc4c66c/llvm/lib/Transforms/Scalar/LoopDistribute.cpp
[LLVM loop-flatten]: https://github.com/llvm/llvm-project/blob/f91aa5af0a40d787c7d4afb3c3c20e166dc4c66c/llvm/lib/Transforms/Scalar/LoopFlatten.cpp
[LLVM loop-fusion]: https://github.com/llvm/llvm-project/blob/f91aa5af0a40d787c7d4afb3c3c20e166dc4c66c/llvm/lib/Transforms/Scalar/LoopFuse.cpp
[LLVM loop-idiom]: https://github.com/llvm/llvm-project/blob/f91aa5af0a40d787c7d4afb3c3c20e166dc4c66c/llvm/lib/Transforms/Scalar/LoopIdiomRecognize.cpp
[LLVM loop-interchange]: https://github.com/llvm/llvm-project/blob/f91aa5af0a40d787c7d4afb3c3c20e166dc4c66c/llvm/lib/Transforms/Scalar/LoopInterchange.cpp
[LLVM loop-load-elim]: https://github.com/llvm/llvm-project/blob/f91aa5af0a40d787c7d4afb3c3c20e166dc4c66c/llvm/lib/Transforms/Scalar/LoopLoadElimination.cpp
[LLVM loop-peel]: https://github.com/llvm/llvm-project/blob/f91aa5af0a40d787c7d4afb3c3c20e166dc4c66c/llvm/lib/Transforms/Utils/LoopPeel.cpp
[LLVM loop-reduce]: https://github.com/llvm/llvm-project/blob/f91aa5af0a40d787c7d4afb3c3c20e166dc4c66c/llvm/lib/Transforms/Scalar/LoopStrengthReduce.cpp
[LLVM loop-rotate]: https://github.com/llvm/llvm-project/blob/f91aa5af0a40d787c7d4afb3c3c20e166dc4c66c/llvm/lib/Transforms/Scalar/LoopRotation.cpp
[LLVM loop-simplify]: https://github.com/llvm/llvm-project/blob/f91aa5af0a40d787c7d4afb3c3c20e166dc4c66c/llvm/lib/Transforms/Utils/LoopSimplify.cpp
[LLVM loop-sink]: https://github.com/llvm/llvm-project/blob/f91aa5af0a40d787c7d4afb3c3c20e166dc4c66c/llvm/lib/Transforms/Scalar/LoopSink.cpp
[LLVM loop-term-fold]: https://github.com/llvm/llvm-project/blob/f91aa5af0a40d787c7d4afb3c3c20e166dc4c66c/llvm/lib/Transforms/Scalar/LoopTermFold.cpp
[LLVM loop-unroll]: https://github.com/llvm/llvm-project/blob/f91aa5af0a40d787c7d4afb3c3c20e166dc4c66c/llvm/lib/Transforms/Scalar/LoopUnrollPass.cpp
[LLVM loop-unroll-and-jam]: https://github.com/llvm/llvm-project/blob/f91aa5af0a40d787c7d4afb3c3c20e166dc4c66c/llvm/lib/Transforms/Scalar/LoopUnrollAndJamPass.cpp
[LLVM loop-vectorize]: https://github.com/llvm/llvm-project/blob/f91aa5af0a40d787c7d4afb3c3c20e166dc4c66c/llvm/lib/Transforms/Vectorize/LoopVectorize.cpp
[LLVM loop-versioning-licm]: https://github.com/llvm/llvm-project/blob/f91aa5af0a40d787c7d4afb3c3c20e166dc4c66c/llvm/lib/Transforms/Scalar/LoopVersioningLICM.cpp
[LLVM lower-matrix-intrinsics]: https://github.com/llvm/llvm-project/blob/f91aa5af0a40d787c7d4afb3c3c20e166dc4c66c/llvm/lib/Transforms/Scalar/LowerMatrixIntrinsics.cpp
[LLVM openmp-opt]: https://github.com/llvm/llvm-project/blob/f91aa5af0a40d787c7d4afb3c3c20e166dc4c66c/llvm/lib/Transforms/IPO/OpenMPOpt.cpp
[LLVM replace-with-veclib]: https://github.com/llvm/llvm-project/blob/f91aa5af0a40d787c7d4afb3c3c20e166dc4c66c/llvm/lib/CodeGen/ReplaceWithVeclib.cpp
[LLVM scalarizer]: https://github.com/llvm/llvm-project/blob/f91aa5af0a40d787c7d4afb3c3c20e166dc4c66c/llvm/lib/Transforms/Scalar/Scalarizer.cpp
[LLVM simple-loop-unswitch]: https://github.com/llvm/llvm-project/blob/f91aa5af0a40d787c7d4afb3c3c20e166dc4c66c/llvm/lib/Transforms/Scalar/SimpleLoopUnswitch.cpp
[LLVM slp-vectorizer]: https://github.com/llvm/llvm-project/blob/f91aa5af0a40d787c7d4afb3c3c20e166dc4c66c/llvm/lib/Transforms/Vectorize/SLPVectorizer.cpp
[LLVM vector-combine]: https://github.com/llvm/llvm-project/blob/f91aa5af0a40d787c7d4afb3c3c20e166dc4c66c/llvm/lib/Transforms/Vectorize/VectorCombine.cpp
[LLVM vectorizers]: https://github.com/llvm/llvm-project/blob/f91aa5af0a40d787c7d4afb3c3c20e166dc4c66c/llvm/docs/Vectorizers.md
[MLIR affine-data-copy-generate]: https://github.com/llvm/llvm-project/blob/f91aa5af0a40d787c7d4afb3c3c20e166dc4c66c/mlir/include/mlir/Dialect/Affine/Transforms/Passes.td#L28
[MLIR affine-loop-coalescing]: https://github.com/llvm/llvm-project/blob/f91aa5af0a40d787c7d4afb3c3c20e166dc4c66c/mlir/include/mlir/Dialect/Affine/Transforms/Passes.td#L403
[MLIR affine-loop-fusion]: https://github.com/llvm/llvm-project/blob/f91aa5af0a40d787c7d4afb3c3c20e166dc4c66c/mlir/include/mlir/Dialect/Affine/Transforms/Passes.td#L56
[MLIR affine-loop-normalize]: https://github.com/llvm/llvm-project/blob/f91aa5af0a40d787c7d4afb3c3c20e166dc4c66c/mlir/include/mlir/Dialect/Affine/Transforms/Passes.td#L392
[MLIR affine-loop-tile]: https://github.com/llvm/llvm-project/blob/f91aa5af0a40d787c7d4afb3c3c20e166dc4c66c/mlir/include/mlir/Dialect/Affine/Transforms/Passes.td#L196
[MLIR affine-loop-unroll]: https://github.com/llvm/llvm-project/blob/f91aa5af0a40d787c7d4afb3c3c20e166dc4c66c/mlir/include/mlir/Dialect/Affine/Transforms/Passes.td#L212
[MLIR affine-loop-unroll-jam]: https://github.com/llvm/llvm-project/blob/f91aa5af0a40d787c7d4afb3c3c20e166dc4c66c/mlir/include/mlir/Dialect/Affine/Transforms/Passes.td#L231
[MLIR affine-parallelize]: https://github.com/llvm/llvm-project/blob/f91aa5af0a40d787c7d4afb3c3c20e166dc4c66c/mlir/include/mlir/Dialect/Affine/Transforms/Passes.td#L380
[MLIR affine-super-vectorize]: https://github.com/llvm/llvm-project/blob/f91aa5af0a40d787c7d4afb3c3c20e166dc4c66c/mlir/include/mlir/Dialect/Affine/Transforms/Passes.td#L356
[MLIR async-parallel-for]: https://github.com/llvm/llvm-project/blob/f91aa5af0a40d787c7d4afb3c3c20e166dc4c66c/mlir/include/mlir/Dialect/Async/Passes.td#L19
[MLIR control-flow-sink]: https://github.com/llvm/llvm-project/blob/f91aa5af0a40d787c7d4afb3c3c20e166dc4c66c/mlir/include/mlir/Transforms/Passes.td#L70
[MLIR eliminate-vector-masks]: https://github.com/llvm/llvm-project/blob/f91aa5af0a40d787c7d4afb3c3c20e166dc4c66c/mlir/include/mlir/Dialect/Vector/Transforms/Passes.td#L19
[MLIR gpu-eliminate-barriers]: https://github.com/llvm/llvm-project/blob/f91aa5af0a40d787c7d4afb3c3c20e166dc4c66c/mlir/include/mlir/Dialect/GPU/Transforms/Passes.td#L62
[MLIR gpu-kernel-outlining]: https://github.com/llvm/llvm-project/blob/f91aa5af0a40d787c7d4afb3c3c20e166dc4c66c/mlir/include/mlir/Dialect/GPU/Transforms/Passes.td#L24
[MLIR linalg-block-pack-matmul]: https://github.com/llvm/llvm-project/blob/f91aa5af0a40d787c7d4afb3c3c20e166dc4c66c/mlir/include/mlir/Dialect/Linalg/Passes.td#L199
[MLIR linalg-fuse-elementwise-ops]: https://github.com/llvm/llvm-project/blob/f91aa5af0a40d787c7d4afb3c3c20e166dc4c66c/mlir/include/mlir/Dialect/Linalg/Passes.td#L172
[MLIR loop-invariant-code-motion]: https://github.com/llvm/llvm-project/blob/f91aa5af0a40d787c7d4afb3c3c20e166dc4c66c/mlir/include/mlir/Transforms/Passes.td#L399
[MLIR scf-for-loop-canonicalization]: https://github.com/llvm/llvm-project/blob/f91aa5af0a40d787c7d4afb3c3c20e166dc4c66c/mlir/include/mlir/Dialect/SCF/Transforms/Passes.td#L22
[MLIR scf-for-loop-peeling]: https://github.com/llvm/llvm-project/blob/f91aa5af0a40d787c7d4afb3c3c20e166dc4c66c/mlir/include/mlir/Dialect/SCF/Transforms/Passes.td#L29
[MLIR scf-for-loop-specialization]: https://github.com/llvm/llvm-project/blob/f91aa5af0a40d787c7d4afb3c3c20e166dc4c66c/mlir/include/mlir/Dialect/SCF/Transforms/Passes.td#L47
[MLIR scf-parallel-loop-fusion]: https://github.com/llvm/llvm-project/blob/f91aa5af0a40d787c7d4afb3c3c20e166dc4c66c/mlir/include/mlir/Dialect/SCF/Transforms/Passes.td#L52
[MLIR sparsification-and-bufferization]: https://github.com/llvm/llvm-project/blob/f91aa5af0a40d787c7d4afb3c3c20e166dc4c66c/mlir/include/mlir/Dialect/SparseTensor/Transforms/Passes.td#L482
[V8 loop peeling]: https://github.com/v8/v8/blob/845575b9d4d7408116717da48514daf64d4f4a66/src/compiler/turboshaft/loop-peeling-reducer.h
[V8 loop unrolling]: https://github.com/v8/v8/blob/845575b9d4d7408116717da48514daf64d4f4a66/src/compiler/turboshaft/loop-unrolling-reducer.h
[V8 wasm revec]: https://github.com/v8/v8/blob/845575b9d4d7408116717da48514daf64d4f4a66/src/compiler/turboshaft/wasm-revec-phase.cc
[Zig language reference]: https://codeberg.org/ziglang/zig/src/commit/82a9aa7f718e7e299a0ebf52e3770620e010a27f/doc/langref.html.in
[Zig legalize]: https://codeberg.org/ziglang/zig/src/commit/82a9aa7f718e7e299a0ebf52e3770620e010a27f/src/Air/Legalize.zig
