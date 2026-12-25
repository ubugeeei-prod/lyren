# Memory

[Plan](../optimizations.md) · [Columns and codes](../optimizations.md#how-to-read-a-row) · [Facts](facts.md) · [Rule](rule.md)

[Wire v1](../graph/README.md#actions) has one memory of bytes with loads and
stores. [loads.lyr](../graph/loads.lyr) performs intra-block store-to-load
forwarding and redundant load elimination on exact addresses (M6). Most other
rows here wait for the state tokens of the
[graph rules](../.x/spec/semantics.md#memory).

| # | Optimization | Found in | Needs | Promise in the original, and what replaces it | Today | Size |
| --- | --- | --- | --- | --- | --- | --- |
| M1 | **Slots become values**<br>stack slots to block parameters | [LLVM mem2reg], [MLIR mem2reg], [JSC SSA conversion] | SSA, state | LLVM gives `undef` for a read before the first write. In Coda such a load does not verify. | Partial: [Darwin segments](../../lyren/compiler/backends/native/darwin_arm64.md#straight-line-segments) keep operands in registers | M |
| M2 | **Aggregates split into fields**<br>one value per field | [LLVM sroa], [MLIR sroa], [V8 escape analysis], [JSC allocation sinking] | state, types | None. | Missing | M |
| M3 | **Allocations that never escape**<br>removed or kept in registers | [V8 late escape analysis], [V8 escape analysis], [JSC allocation sinking], [JSC wasm GC allocations], [MLIR promote-buffers-to-stack] | state, summary | None. Escape is inferred there. Here ownership and regions state it ([F12](facts.md#f12-regions-and-the-stack)). | Missing | M |
| M4 | **Allocation sunk to the path that needs it**<br>partial escape | [JSC allocation sinking] | state | None. Moving a request may move `fail oom`, see [Q9](order.md#questions). | Missing | M |
| M5 | **One request for several allocations**<br>folding of neighbours | [V8 memory optimization] | state | None. The provider can see the difference, see [Q9](order.md#questions). | Missing | M |
| M6 | **Repeated loads, loads after stores**<br>value taken from the last access | [LLVM gvn], [Cranelift alias_analysis.rs], [V8 load elimination], [JSC DFG CSE], [MLIR affine-scalrep] | state, facts | LLVM trusts `noalias` and type tags. Cranelift trusts the alias regions of its producer. Coda compares origins, intervals and loans ([F2](facts.md#f2-independent-memory-from-loans)). | Partial: intra-block forwarding and redundant load elimination on exact addresses in [loads.lyr](../graph/loads.lyr); the [routines of C0](../../lyren/compiler/backends/native/darwin_arm64.md#routines-of-c0) on Darwin join four byte loads | M |
| M7 | **Dead stores**<br>overwritten before a read | [LLVM dse], [V8 store elimination], [JSC B3 CSE], [Cranelift alias_analysis.rs] | state, facts | As above. Stores that a provider, a device or another thread can see stay. | Missing | S |
| M8 | **Wider and paired accesses**<br>neighbouring loads and stores | [LLVM aarch64-ldst-opt], [LLVM load-store-vectorizer], [LLVM mldst-motion], [V8 store pairs], [JSC paired load store] | state, target | The joined access must cover exactly the bytes of its parts. | Partial: the [routines of C0](../../lyren/compiler/backends/native/darwin_arm64.md#routines-of-c0) on Darwin and their Linux twin | S |
| M9 | **Copies**<br>forwarded, merged, turned into fills | [LLVM memcpyopt], [LLVM loop-idiom], [LLVM pgo-memop-opt] | state, facts | LLVM needs `noalias` or an alias query. A move ends the source, so its copy can go ([F1](facts.md#f1-reuse-of-uniquely-owned-storage)). | Missing | M |
| M10 | **Results built in place**<br>the caller gives the address | [MLIR one-shot-bufferize], [MLIR buffer-results-to-out-params], [LLVM memcpyopt], [Zig language reference] | state, summary | None. [Chapter 25](../../lyren/.x/spec/25-placement.md#destination-passing) requires it for some forms. | Partial: the [generator](../../lyren/generate/lowering.md) moves fields straight into their slot | M |
| M11 | **Shared stack and buffer slots**<br>by disjoint lifetimes | [LLVM stack-coloring], [LLVM stack-slot-coloring], [MLIR static-memory-planner-analysis], [JSC stack coloring] | state | LLVM trusts lifetime markers. Coda derives lifetimes from owners and loans. | Missing | S |
| M12 | **Buffers out of loops, early release**<br>shorter or shared lifetimes | [MLIR buffer-hoisting], [MLIR buffer-loop-hoisting], [MLIR optimize-allocation-liveness] | state, loops | None. The [drop order](../../lyren/.x/spec/26-destruction.md#exit-paths) is fixed when a program can see it. | Missing | M |
| M13 | **Release derived from ownership**<br>no collector, no counts | [MLIR ownership-based-buffer-deallocation] | state | None. | Partial: the [generator](../../lyren/generate/lowering.md) drops owners on every exit | S |
| M14 | **Reference counts cancelled**<br>pairs of retain and release | [LLVM objc-arc], [MLIR async-runtime-ref-counting-opt] | – | None. | No subject: Lyren inserts [no counts](../../lyren/.x/spec/21-resources.md#placement-and-costs). `rc` is a library type | – |
| M15 | **Write barriers**<br>removed, grouped | [V8 memory optimization], [JSC barrier clustering] | – | None. | No subject: there is no tracing collector | – |
| M16 | **Values carried to the next iteration**<br>store, then load one step later | [LLVM loop-load-elim], [MLIR affine-scalrep] | loops, state | LLVM adds a run-time overlap test. Loans remove most of them ([F2](facts.md#f2-independent-memory-from-loans)). | Missing | M |
| M17 | **Field order and array layout**<br>smaller or closer data | [Zig target features], [MLIR normalize-memrefs], [MLIR linalg-block-pack-matmul] | types | None. A layout that outside code sees is fixed. | Partial: the [layout engine](../../lyren/compiler/layout/README.md) finds spare codes but keeps field order ([F8](facts.md#f8-smaller-layouts-and-unboxed-values)) | M |
| M18 | **Software prefetch**<br>ahead of a stride | [LLVM loop-data-prefetch] | loops, target | None. A prefetch reads no value. | Missing | S |
| M19 | **Alias facts**<br>which accesses are independent | [LLVM alias analysis], [Cranelift alias_analysis.rs], [JSC clobberize] | state, facts | Type tags, `noalias` and regions are trusted there. Coda proves disjoint intervals per access ([F2](facts.md#f2-independent-memory-from-loans)). | Missing | M |
| M20 | **Alignment**<br>known low zero bits | [LLVM infer-alignment], [LLVM alignment-from-assumptions] | types | LLVM reads `assume`. Coda reads the layout and the checked offset. | Partial: the [layout engine](../../lyren/compiler/layout/README.md) computes it, no producer yet | S |
| M21 | **Zeroing that nobody reads**<br>moved or dropped | [LLVM move-auto-init], [LLVM dse] | state | None. A read of a byte that is not initialized does not verify. | Missing | S |

[Cranelift alias_analysis.rs]: https://github.com/bytecodealliance/wasmtime/blob/2984ebe33cde25d67ea118063785fd101690c13b/cranelift/codegen/src/alias_analysis.rs
[JSC allocation sinking]: https://github.com/WebKit/WebKit/blob/d762ac47744db49eeecd76eb863b640986257fdf/Source/JavaScriptCore/dfg/DFGObjectAllocationSinkingPhase.h
[JSC B3 CSE]: https://github.com/WebKit/WebKit/blob/d762ac47744db49eeecd76eb863b640986257fdf/Source/JavaScriptCore/b3/B3EliminateCommonSubexpressions.cpp
[JSC barrier clustering]: https://github.com/WebKit/WebKit/blob/d762ac47744db49eeecd76eb863b640986257fdf/Source/JavaScriptCore/dfg/DFGStoreBarrierClusteringPhase.h
[JSC clobberize]: https://github.com/WebKit/WebKit/blob/d762ac47744db49eeecd76eb863b640986257fdf/Source/JavaScriptCore/dfg/DFGClobberize.h
[JSC DFG CSE]: https://github.com/WebKit/WebKit/blob/d762ac47744db49eeecd76eb863b640986257fdf/Source/JavaScriptCore/dfg/DFGCSEPhase.h
[JSC paired load store]: https://github.com/WebKit/WebKit/blob/d762ac47744db49eeecd76eb863b640986257fdf/Source/JavaScriptCore/b3/air/AirOptimizePairedLoadStore.h
[JSC SSA conversion]: https://github.com/WebKit/WebKit/blob/d762ac47744db49eeecd76eb863b640986257fdf/Source/JavaScriptCore/dfg/DFGSSAConversionPhase.h
[JSC stack coloring]: https://github.com/WebKit/WebKit/blob/d762ac47744db49eeecd76eb863b640986257fdf/Source/JavaScriptCore/b3/air/AirAllocateStackByGraphColoring.h
[JSC wasm GC allocations]: https://github.com/WebKit/WebKit/blob/d762ac47744db49eeecd76eb863b640986257fdf/Source/JavaScriptCore/b3/B3EliminateWasmGCAllocations.h
[LLVM aarch64-ldst-opt]: https://github.com/llvm/llvm-project/blob/f91aa5af0a40d787c7d4afb3c3c20e166dc4c66c/llvm/lib/Target/AArch64/AArch64LoadStoreOptimizer.cpp
[LLVM alias analysis]: https://github.com/llvm/llvm-project/blob/f91aa5af0a40d787c7d4afb3c3c20e166dc4c66c/llvm/docs/AliasAnalysis.md
[LLVM alignment-from-assumptions]: https://github.com/llvm/llvm-project/blob/f91aa5af0a40d787c7d4afb3c3c20e166dc4c66c/llvm/lib/Transforms/Scalar/AlignmentFromAssumptions.cpp
[LLVM dse]: https://github.com/llvm/llvm-project/blob/f91aa5af0a40d787c7d4afb3c3c20e166dc4c66c/llvm/lib/Transforms/Scalar/DeadStoreElimination.cpp
[LLVM gvn]: https://github.com/llvm/llvm-project/blob/f91aa5af0a40d787c7d4afb3c3c20e166dc4c66c/llvm/lib/Transforms/Scalar/GVN.cpp
[LLVM infer-alignment]: https://github.com/llvm/llvm-project/blob/f91aa5af0a40d787c7d4afb3c3c20e166dc4c66c/llvm/lib/Transforms/Scalar/InferAlignment.cpp
[LLVM load-store-vectorizer]: https://github.com/llvm/llvm-project/blob/f91aa5af0a40d787c7d4afb3c3c20e166dc4c66c/llvm/lib/Transforms/Vectorize/LoadStoreVectorizer.cpp
[LLVM loop-data-prefetch]: https://github.com/llvm/llvm-project/blob/f91aa5af0a40d787c7d4afb3c3c20e166dc4c66c/llvm/lib/Transforms/Scalar/LoopDataPrefetch.cpp
[LLVM loop-idiom]: https://github.com/llvm/llvm-project/blob/f91aa5af0a40d787c7d4afb3c3c20e166dc4c66c/llvm/lib/Transforms/Scalar/LoopIdiomRecognize.cpp
[LLVM loop-load-elim]: https://github.com/llvm/llvm-project/blob/f91aa5af0a40d787c7d4afb3c3c20e166dc4c66c/llvm/lib/Transforms/Scalar/LoopLoadElimination.cpp
[LLVM mem2reg]: https://github.com/llvm/llvm-project/blob/f91aa5af0a40d787c7d4afb3c3c20e166dc4c66c/llvm/lib/Transforms/Utils/PromoteMemoryToRegister.cpp
[LLVM memcpyopt]: https://github.com/llvm/llvm-project/blob/f91aa5af0a40d787c7d4afb3c3c20e166dc4c66c/llvm/lib/Transforms/Scalar/MemCpyOptimizer.cpp
[LLVM mldst-motion]: https://github.com/llvm/llvm-project/blob/f91aa5af0a40d787c7d4afb3c3c20e166dc4c66c/llvm/lib/Transforms/Scalar/MergedLoadStoreMotion.cpp
[LLVM move-auto-init]: https://github.com/llvm/llvm-project/blob/f91aa5af0a40d787c7d4afb3c3c20e166dc4c66c/llvm/lib/Transforms/Utils/MoveAutoInit.cpp
[LLVM objc-arc]: https://github.com/llvm/llvm-project/blob/f91aa5af0a40d787c7d4afb3c3c20e166dc4c66c/llvm/lib/Transforms/ObjCARC/ObjCARCOpts.cpp
[LLVM pgo-memop-opt]: https://github.com/llvm/llvm-project/blob/f91aa5af0a40d787c7d4afb3c3c20e166dc4c66c/llvm/lib/Transforms/Instrumentation/PGOMemOPSizeOpt.cpp
[LLVM sroa]: https://github.com/llvm/llvm-project/blob/f91aa5af0a40d787c7d4afb3c3c20e166dc4c66c/llvm/lib/Transforms/Scalar/SROA.cpp
[LLVM stack-coloring]: https://github.com/llvm/llvm-project/blob/f91aa5af0a40d787c7d4afb3c3c20e166dc4c66c/llvm/lib/CodeGen/StackColoring.cpp
[LLVM stack-slot-coloring]: https://github.com/llvm/llvm-project/blob/f91aa5af0a40d787c7d4afb3c3c20e166dc4c66c/llvm/lib/CodeGen/StackSlotColoring.cpp
[MLIR affine-scalrep]: https://github.com/llvm/llvm-project/blob/f91aa5af0a40d787c7d4afb3c3c20e166dc4c66c/mlir/include/mlir/Dialect/Affine/Transforms/Passes.td#L310
[MLIR async-runtime-ref-counting-opt]: https://github.com/llvm/llvm-project/blob/f91aa5af0a40d787c7d4afb3c3c20e166dc4c66c/mlir/include/mlir/Dialect/Async/Passes.td#L75
[MLIR buffer-hoisting]: https://github.com/llvm/llvm-project/blob/f91aa5af0a40d787c7d4afb3c3c20e166dc4c66c/mlir/include/mlir/Dialect/Bufferization/Transforms/Passes.td#L336
[MLIR buffer-loop-hoisting]: https://github.com/llvm/llvm-project/blob/f91aa5af0a40d787c7d4afb3c3c20e166dc4c66c/mlir/include/mlir/Dialect/Bufferization/Transforms/Passes.td#L345
[MLIR buffer-results-to-out-params]: https://github.com/llvm/llvm-project/blob/f91aa5af0a40d787c7d4afb3c3c20e166dc4c66c/mlir/include/mlir/Dialect/Bufferization/Transforms/Passes.td#L365
[MLIR linalg-block-pack-matmul]: https://github.com/llvm/llvm-project/blob/f91aa5af0a40d787c7d4afb3c3c20e166dc4c66c/mlir/include/mlir/Dialect/Linalg/Passes.td#L199
[MLIR mem2reg]: https://github.com/llvm/llvm-project/blob/f91aa5af0a40d787c7d4afb3c3c20e166dc4c66c/mlir/include/mlir/Transforms/Passes.td#L407
[MLIR normalize-memrefs]: https://github.com/llvm/llvm-project/blob/f91aa5af0a40d787c7d4afb3c3c20e166dc4c66c/mlir/include/mlir/Dialect/MemRef/Transforms/Passes.td#L63
[MLIR one-shot-bufferize]: https://github.com/llvm/llvm-project/blob/f91aa5af0a40d787c7d4afb3c3c20e166dc4c66c/mlir/include/mlir/Dialect/Bufferization/Transforms/Passes.td#L438
[MLIR optimize-allocation-liveness]: https://github.com/llvm/llvm-project/blob/f91aa5af0a40d787c7d4afb3c3c20e166dc4c66c/mlir/include/mlir/Dialect/Bufferization/Transforms/Passes.td#L201
[MLIR ownership-based-buffer-deallocation]: https://github.com/llvm/llvm-project/blob/f91aa5af0a40d787c7d4afb3c3c20e166dc4c66c/mlir/include/mlir/Dialect/Bufferization/Transforms/Passes.td#L34
[MLIR promote-buffers-to-stack]: https://github.com/llvm/llvm-project/blob/f91aa5af0a40d787c7d4afb3c3c20e166dc4c66c/mlir/include/mlir/Dialect/Bufferization/Transforms/Passes.td#L622
[MLIR sroa]: https://github.com/llvm/llvm-project/blob/f91aa5af0a40d787c7d4afb3c3c20e166dc4c66c/mlir/include/mlir/Transforms/Passes.td#L459
[MLIR static-memory-planner-analysis]: https://github.com/llvm/llvm-project/blob/f91aa5af0a40d787c7d4afb3c3c20e166dc4c66c/mlir/include/mlir/Dialect/Bufferization/Transforms/Passes.td#L216
[V8 escape analysis]: https://github.com/v8/v8/blob/845575b9d4d7408116717da48514daf64d4f4a66/src/maglev/turbolev-escape-analysis.h
[V8 late escape analysis]: https://github.com/v8/v8/blob/845575b9d4d7408116717da48514daf64d4f4a66/src/compiler/turboshaft/late-escape-analysis-reducer.h
[V8 load elimination]: https://github.com/v8/v8/blob/845575b9d4d7408116717da48514daf64d4f4a66/src/compiler/turboshaft/late-load-elimination-reducer.h
[V8 memory optimization]: https://github.com/v8/v8/blob/845575b9d4d7408116717da48514daf64d4f4a66/src/compiler/turboshaft/memory-optimization-reducer.h
[V8 store elimination]: https://github.com/v8/v8/blob/845575b9d4d7408116717da48514daf64d4f4a66/src/compiler/turboshaft/store-store-elimination-reducer-inl.h
[V8 store pairs]: https://github.com/v8/v8/blob/845575b9d4d7408116717da48514daf64d4f4a66/src/compiler/turboshaft/store-pair-reducer.h
[Zig language reference]: https://codeberg.org/ziglang/zig/src/commit/82a9aa7f718e7e299a0ebf52e3770620e010a27f/doc/langref.html.in
[Zig target features]: https://codeberg.org/ziglang/zig/src/commit/82a9aa7f718e7e299a0ebf52e3770620e010a27f/src/target.zig
