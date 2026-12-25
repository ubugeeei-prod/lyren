# Whole program

[Plan](../optimizations.md) · [Columns and codes](../optimizations.md#how-to-read-a-row) · [Facts](facts.md) · [Rule](rule.md)

These rows look at more than one function. Their input is a summary per
function, not the body.

| # | Optimization | Found in | Needs | Promise in the original, and what replaces it | Today | Size |
| --- | --- | --- | --- | --- | --- | --- |
| I1 | **Inlining**<br>bottom-up, with a cost and a growth budget | [LLVM inline], [LLVM module-inline], [MLIR inline], [Cranelift inline.rs], [V8 inlining], [Zig language reference] | SSA, summary | None. | Partial: `inline` of [Wire v1](../graph/README.md#passes-on-calls) for leaves of one block, `embed` for light functions of a few blocks, and the [B0 inliner](../../lyren/compiler/inspect/README.md#inlining), leaves of up to 48 records, opt-in | M |
| I2 | **Hot part inlined, cold part outlined**<br>also as separate functions | [LLVM partial-inliner], [LLVM hotcoldsplit] | SSA, profile | None. | Missing | M |
| I3 | **Constants across calls**<br>a copy of the function per constant | [LLVM ipsccp], [LLVM function-specialization], [LLVM called-value-propagation] | SSA, summary | None. | Partial: the [specializer](../../lyren/compiler/dependent/specialize.md), for types and known functions, and `given` of [Wire v1](../graph/README.md#passes-on-calls) for numbers that all calls share | M |
| I4 | **Unused inputs and results**<br>removed from the signature | [LLVM deadargelim], [MLIR remove-dead-values] | summary | LLVM passes `poison` where it cannot change the signature. In Coda the input disappears or stays. | Partial: the [specializer](../../lyren/compiler/dependent/specialize.md) erases types, levels and proofs ([F3](facts.md#f3-erased-evidence)) | S |
| I5 | **Inputs by value or by reference**<br>whichever is cheaper | [LLVM argpromotion], [Zig language reference] | types, summary | LLVM needs `dereferenceable` to load earlier. A `ref` input is live and readable for the whole call ([F2](facts.md#f2-independent-memory-from-loans)). | Missing | S |
| I6 | **Function summaries**<br>effects, failure, size, termination | [LLVM function-attrs], [LLVM attributor], [Cranelift alias_analysis.rs] | SSA | Hand-written attributes are trusted there. Coda recomputes a summary from the body and compares it with the row ([F6](facts.md#f6-calls-removed-shared-and-moved)). | Partial: [summary.lyr](../graph/summary.lyr) computes actions, traps and divergence per function of Wire v1 for `dead` and `pure`, `halt` finds functions that never come back, and [cost reports](../../lyren/compiler/README.md#effects-and-arena-cost) list effects and arena bytes of S0 functions | S |
| I7 | **Unreachable functions and data**<br>from the exports | [LLVM globaldce], [MLIR symbol-dce] | – | None. | Exists: `uncalled` of [Wire v1](../graph/README.md#passes-on-calls) and [C0](../../lyren/bootstrap/c0/core/README.md#reachability-and-library-images) emit what the exports reach | S |
| I8 | **Equal functions merged**<br>after specialization | [LLVM mergefunc], [MLIR duplicate-function-elimination] | summary | LLVM reads `unnamed_addr`. The specification [forbids merging](../../lyren/.x/spec/32-toolchain.md#optimization-budgets) an address that a program can observe. | Missing | S |
| I9 | **Repeated code outlined**<br>for size | [LLVM machine-outliner] | target | None. | Missing | M |
| I10 | **Indirect calls made direct**<br>one possible callee | [LLVM wholeprogramdevirt], [LLVM called-value-propagation] | summary | LLVM relies on type tests that the front end asserts. In Lyren a dictionary is an argument, so its function is known when the dictionary is ([F9](facts.md#f9-one-version-per-type-and-dictionary)). | Partial: the [specializer](../../lyren/compiler/dependent/specialize.md) leaves no static higher-order call | S |
| I11 | **Selected bodies from other modules**<br>by summary, or all bodies on request | [LLVM function-import], [LLVM pass pipelines] | summary | None. | Missing: tracked in [#21](https://github.com/ubugeeei-prod/lyren/issues/21) | L |
| I12 | **Profiles**<br>collected, stored, read back | [LLVM pgo-instr-use], [JSC speculation] | profile | None. See [Q3](order.md#questions) for its place among the build inputs. | Partial: [entry traces](../../lyren/compiler/inspect/README.md#entry-traces) count function entries exactly | M |
| I13 | **Expected callee or size first**<br>a test, then the special case | [LLVM pgo-icall-prom], [LLVM pgo-memop-opt] | profile | None. The test stays. | Missing | M |
| I14 | **Hot and cold code and data apart**<br>fewer branches on hot paths | [LLVM chr], [LLVM bbsections], [LLVM static-data-splitter] | profile, target | None. | Missing | M |
| I15 | **Constant data**<br>folded, shared, addressed from one base | [LLVM globalopt], [LLVM constmerge], [LLVM global-merge] | types | Sharing needs data whose address nobody compares. | Missing | S |
| I16 | **Evaluation at compile time**<br>calls with known inputs | [Zig comptime arithmetic], [Zig comptime memory], [LLVM globalopt] | SSA, summary | Zig reports illegal behaviour that it meets at compile time. Coda keeps the call when a check fails or the budget ends ([F13](facts.md#f13-evaluation-at-compile-time)). | Partial: the [specializer](../../lyren/compiler/dependent/specialize.md) reduces transparent definitions | M |
| I17 | **Generic code per representation**<br>shared when nothing differs | [Zig language reference] | types | None. | Partial: the [specializer](../../lyren/compiler/dependent/specialize.md), one copy per use ([F9](facts.md#f9-one-version-per-type-and-dictionary)) | M |
| I18 | **Coroutines**<br>split at suspensions, frame in the caller | [LLVM coro-split], [LLVM coro-elide] | SSA, state | None. The owner of a future bounds the life of its frame ([F12](facts.md#f12-regions-and-the-stack)). | Missing | L |
| I19 | **Library calls with known meaning**<br>by name in C, by law here | [LLVM simplify-libcalls], [LLVM partially-inline-libcalls] | facts | LLVM trusts that a function with a C name is that function. Coda rewrites by a law of the resolved definition ([F11](facts.md#f11-other-proven-equations)). | Missing | S |
| I20 | **Call sites split by known facts**<br>one call per case | [LLVM callsite-splitting] | SSA, facts | None. | Missing | S |
| I21 | **Allocator chosen from a heap profile**<br>per calling context | [LLVM memprof] | – | None. | No subject: the source [chooses the provider](../../lyren/.x/spec/25-placement.md#regions-and-checking) | – |
| I22 | **Compiled functions reused**<br>between builds | [Cranelift incremental_cache.rs] | – | None. | Missing: a [build](../../lyren/build/README.md) reuses a whole program or nothing of it | S |
| I23 | **Code generated in parallel**<br>one worker per function group | [Zig target features], [LLVM distributed ThinLTO] | – | None. The output must not depend on the order of the workers. | Missing | M |

[Cranelift alias_analysis.rs]: https://github.com/bytecodealliance/wasmtime/blob/2984ebe33cde25d67ea118063785fd101690c13b/cranelift/codegen/src/alias_analysis.rs
[Cranelift incremental_cache.rs]: https://github.com/bytecodealliance/wasmtime/blob/2984ebe33cde25d67ea118063785fd101690c13b/cranelift/codegen/src/incremental_cache.rs
[Cranelift inline.rs]: https://github.com/bytecodealliance/wasmtime/blob/2984ebe33cde25d67ea118063785fd101690c13b/cranelift/codegen/src/inline.rs
[JSC speculation]: https://webkit.org/blog/10308/speculation-in-javascriptcore/
[LLVM argpromotion]: https://github.com/llvm/llvm-project/blob/f91aa5af0a40d787c7d4afb3c3c20e166dc4c66c/llvm/lib/Transforms/IPO/ArgumentPromotion.cpp
[LLVM attributor]: https://github.com/llvm/llvm-project/blob/f91aa5af0a40d787c7d4afb3c3c20e166dc4c66c/llvm/lib/Transforms/IPO/Attributor.cpp
[LLVM bbsections]: https://github.com/llvm/llvm-project/blob/f91aa5af0a40d787c7d4afb3c3c20e166dc4c66c/llvm/lib/CodeGen/BasicBlockSections.cpp
[LLVM called-value-propagation]: https://github.com/llvm/llvm-project/blob/f91aa5af0a40d787c7d4afb3c3c20e166dc4c66c/llvm/lib/Transforms/IPO/CalledValuePropagation.cpp
[LLVM callsite-splitting]: https://github.com/llvm/llvm-project/blob/f91aa5af0a40d787c7d4afb3c3c20e166dc4c66c/llvm/lib/Transforms/Scalar/CallSiteSplitting.cpp
[LLVM chr]: https://github.com/llvm/llvm-project/blob/f91aa5af0a40d787c7d4afb3c3c20e166dc4c66c/llvm/lib/Transforms/Instrumentation/ControlHeightReduction.cpp
[LLVM constmerge]: https://github.com/llvm/llvm-project/blob/f91aa5af0a40d787c7d4afb3c3c20e166dc4c66c/llvm/lib/Transforms/IPO/ConstantMerge.cpp
[LLVM coro-elide]: https://github.com/llvm/llvm-project/blob/f91aa5af0a40d787c7d4afb3c3c20e166dc4c66c/llvm/lib/Transforms/Coroutines/CoroElide.cpp
[LLVM coro-split]: https://github.com/llvm/llvm-project/blob/f91aa5af0a40d787c7d4afb3c3c20e166dc4c66c/llvm/lib/Transforms/Coroutines/CoroSplit.cpp
[LLVM deadargelim]: https://github.com/llvm/llvm-project/blob/f91aa5af0a40d787c7d4afb3c3c20e166dc4c66c/llvm/lib/Transforms/IPO/DeadArgumentElimination.cpp
[LLVM distributed ThinLTO]: https://github.com/llvm/llvm-project/blob/f91aa5af0a40d787c7d4afb3c3c20e166dc4c66c/llvm/docs/DTLTO.md
[LLVM function-attrs]: https://github.com/llvm/llvm-project/blob/f91aa5af0a40d787c7d4afb3c3c20e166dc4c66c/llvm/lib/Transforms/IPO/FunctionAttrs.cpp
[LLVM function-import]: https://github.com/llvm/llvm-project/blob/f91aa5af0a40d787c7d4afb3c3c20e166dc4c66c/llvm/lib/Transforms/IPO/FunctionImport.cpp
[LLVM function-specialization]: https://github.com/llvm/llvm-project/blob/f91aa5af0a40d787c7d4afb3c3c20e166dc4c66c/llvm/lib/Transforms/IPO/FunctionSpecialization.cpp
[LLVM global-merge]: https://github.com/llvm/llvm-project/blob/f91aa5af0a40d787c7d4afb3c3c20e166dc4c66c/llvm/lib/CodeGen/GlobalMerge.cpp
[LLVM globaldce]: https://github.com/llvm/llvm-project/blob/f91aa5af0a40d787c7d4afb3c3c20e166dc4c66c/llvm/lib/Transforms/IPO/GlobalDCE.cpp
[LLVM globalopt]: https://github.com/llvm/llvm-project/blob/f91aa5af0a40d787c7d4afb3c3c20e166dc4c66c/llvm/lib/Transforms/IPO/GlobalOpt.cpp
[LLVM hotcoldsplit]: https://github.com/llvm/llvm-project/blob/f91aa5af0a40d787c7d4afb3c3c20e166dc4c66c/llvm/lib/Transforms/IPO/HotColdSplitting.cpp
[LLVM inline]: https://github.com/llvm/llvm-project/blob/f91aa5af0a40d787c7d4afb3c3c20e166dc4c66c/llvm/lib/Transforms/IPO/Inliner.cpp
[LLVM ipsccp]: https://github.com/llvm/llvm-project/blob/f91aa5af0a40d787c7d4afb3c3c20e166dc4c66c/llvm/lib/Transforms/IPO/SCCP.cpp
[LLVM machine-outliner]: https://github.com/llvm/llvm-project/blob/f91aa5af0a40d787c7d4afb3c3c20e166dc4c66c/llvm/lib/CodeGen/MachineOutliner.cpp
[LLVM memprof]: https://github.com/llvm/llvm-project/blob/f91aa5af0a40d787c7d4afb3c3c20e166dc4c66c/llvm/lib/Transforms/IPO/MemProfContextDisambiguation.cpp
[LLVM mergefunc]: https://github.com/llvm/llvm-project/blob/f91aa5af0a40d787c7d4afb3c3c20e166dc4c66c/llvm/lib/Transforms/IPO/MergeFunctions.cpp
[LLVM module-inline]: https://github.com/llvm/llvm-project/blob/f91aa5af0a40d787c7d4afb3c3c20e166dc4c66c/llvm/lib/Transforms/IPO/ModuleInliner.cpp
[LLVM partial-inliner]: https://github.com/llvm/llvm-project/blob/f91aa5af0a40d787c7d4afb3c3c20e166dc4c66c/llvm/lib/Transforms/IPO/PartialInlining.cpp
[LLVM partially-inline-libcalls]: https://github.com/llvm/llvm-project/blob/f91aa5af0a40d787c7d4afb3c3c20e166dc4c66c/llvm/lib/Transforms/Scalar/PartiallyInlineLibCalls.cpp
[LLVM pass pipelines]: https://github.com/llvm/llvm-project/blob/f91aa5af0a40d787c7d4afb3c3c20e166dc4c66c/llvm/lib/Passes/PassBuilderPipelines.cpp
[LLVM pgo-icall-prom]: https://github.com/llvm/llvm-project/blob/f91aa5af0a40d787c7d4afb3c3c20e166dc4c66c/llvm/lib/Transforms/Instrumentation/IndirectCallPromotion.cpp
[LLVM pgo-instr-use]: https://github.com/llvm/llvm-project/blob/f91aa5af0a40d787c7d4afb3c3c20e166dc4c66c/llvm/lib/Transforms/Instrumentation/PGOInstrumentation.cpp
[LLVM pgo-memop-opt]: https://github.com/llvm/llvm-project/blob/f91aa5af0a40d787c7d4afb3c3c20e166dc4c66c/llvm/lib/Transforms/Instrumentation/PGOMemOPSizeOpt.cpp
[LLVM simplify-libcalls]: https://github.com/llvm/llvm-project/blob/f91aa5af0a40d787c7d4afb3c3c20e166dc4c66c/llvm/lib/Transforms/Utils/SimplifyLibCalls.cpp
[LLVM static-data-splitter]: https://github.com/llvm/llvm-project/blob/f91aa5af0a40d787c7d4afb3c3c20e166dc4c66c/llvm/lib/CodeGen/StaticDataSplitter.cpp
[LLVM wholeprogramdevirt]: https://github.com/llvm/llvm-project/blob/f91aa5af0a40d787c7d4afb3c3c20e166dc4c66c/llvm/lib/Transforms/IPO/WholeProgramDevirt.cpp
[MLIR duplicate-function-elimination]: https://github.com/llvm/llvm-project/blob/f91aa5af0a40d787c7d4afb3c3c20e166dc4c66c/mlir/include/mlir/Dialect/Func/Transforms/Passes.td#L19
[MLIR inline]: https://github.com/llvm/llvm-project/blob/f91aa5af0a40d787c7d4afb3c3c20e166dc4c66c/mlir/include/mlir/Transforms/Passes.td#L323
[MLIR remove-dead-values]: https://github.com/llvm/llvm-project/blob/f91aa5af0a40d787c7d4afb3c3c20e166dc4c66c/mlir/include/mlir/Transforms/Passes.td#L132
[MLIR symbol-dce]: https://github.com/llvm/llvm-project/blob/f91aa5af0a40d787c7d4afb3c3c20e166dc4c66c/mlir/include/mlir/Transforms/Passes.td#L503
[V8 inlining]: https://github.com/v8/v8/blob/845575b9d4d7408116717da48514daf64d4f4a66/src/maglev/maglev-inlining.h
[Zig comptime arithmetic]: https://codeberg.org/ziglang/zig/src/commit/82a9aa7f718e7e299a0ebf52e3770620e010a27f/src/Sema/arith.zig
[Zig comptime memory]: https://codeberg.org/ziglang/zig/src/commit/82a9aa7f718e7e299a0ebf52e3770620e010a27f/src/Sema/comptime_ptr_access.zig
[Zig language reference]: https://codeberg.org/ziglang/zig/src/commit/82a9aa7f718e7e299a0ebf52e3770620e010a27f/doc/langref.html.in
[Zig target features]: https://codeberg.org/ziglang/zig/src/commit/82a9aa7f718e7e299a0ebf52e3770620e010a27f/src/target.zig
