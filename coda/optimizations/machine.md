# Machine code

[Plan](../optimizations.md) · [Columns and codes](../optimizations.md#how-to-read-a-row) · [Facts](facts.md) · [Rule](rule.md)

These rows start where Coda ends. The native lowerers read B0 today, not Coda.
Their techniques carry over, their input does not. The
[machine path](../machine/README.md) of Coda writes code for two
[processors](../arch/README.md), and the filters of a Mac go through it.

| # | Optimization | Found in | Needs | Promise in the original, and what replaces it | Today | Size |
| --- | --- | --- | --- | --- | --- | --- |
| G1 | **Instruction selection by rules**<br>largest matching pattern first | [LLVM code generator], [Cranelift lower.rs], [Cranelift aarch64 lower.isle], [V8 instruction selection], [JSC lower to Air], [Zig backends] | target | LLVM patterns may use the flags. In Coda each rule carries its own [obligation](rule.md#how-a-pass-is-validated). | Partial: the [routines of C0](../../lyren/compiler/backends/native/darwin_arm64.md#routines-of-c0) on Darwin and [Linux](../../lyren/compiler/backends/native/README.md#compact-linux-programs) match fixed B0 sequences | L |
| G2 | **Addresses and immediates**<br>folded into the instruction | [LLVM codegenprepare], [LLVM x86-optimize-leas], [JSC memory offsets], [V8 machine optimization] | target | A folded address must wrap or be checked exactly as before. | Partial: [Darwin segments](../../lyren/compiler/backends/native/darwin_arm64.md#straight-line-segments) use 12-bit immediates, and [operations of Coda](../arch/aarch64/README.md#operations) hold small literals. So do its [loads and stores](../arch/aarch64/README.md#memory-and-streams) with an address below 4,096 | S |
| G3 | **Compare with branch**<br>flags used once, or reused | [LLVM aarch64-condopt], [LLVM peephole-opt], [Cranelift aarch64 lower.isle], [V8 duplication] | target | None. | Partial: a switch or a `check` behind a comparison [uses its flags](../machine/README.md#where-values-live) | S |
| G4 | **Multiply-add**<br>and multiply-subtract | [LLVM machine-combiner], [Cranelift aarch64 lower.isle] | target | Always for integers. For floats only in the `fast` profile. | Missing | S |
| G5 | **Operations the target lacks**<br>wide integers, narrow types | [LLVM code generator], [MLIR arith-emulate-wide-int], [V8 int64 lowering], [Zig legalize], [JSC lower macros] | types, target | None. | Missing | M |
| G6 | **Scheduling**<br>before and after register allocation | [LLVM machine-scheduler], [V8 scheduler] | target | None. State tokens keep the order of effects. | Missing | M |
| G7 | **Software pipelining**<br>overlapped iterations | [LLVM pipeliner] | loops, target | Loads of a later iteration run early. They need the proof that the iteration happens. | Missing | L |
| G8 | **Register allocation**<br>global, with splitting and spill weights | [LLVM greedy], [regalloc2 ION.md], [V8 register allocator], [JSC Air greedy] | target | None. Each result is [checked](rule.md#how-a-pass-is-validated) against a witness. | Partial: [Darwin segments](../../lyren/compiler/backends/native/darwin_arm64.md#straight-line-segments) cache nine stack positions | L |
| G9 | **Fast register allocation**<br>one pass, for development builds | [LLVM regallocfast], [regalloc2 FASTALLOC.md], [V8 maglev regalloc], [Zig register manager] | target | None. | Partial: [one spot for each value](../machine/README.md#how-a-spot-is-chosen), with a [witness](../machine/README.md#witness) | M |
| G10 | **Fewer moves**<br>coalescing, parallel copies | [LLVM register-coalescer], [LLVM phi-node-elimination], [LLVM machine-cp], [regalloc2 ION.md], [V8 move optimizer] | target | None. | Partial: values on both ends of a move [wish](../machine/README.md#how-a-spot-is-chosen) the same register, and [moves that happen at once](../machine/README.md#moves) are replayed on names | M |
| G11 | **Values recomputed or placed once**<br>instead of a spill | [Cranelift remat.isle], [LLVM consthoist], [JSC move constants], [JSC constant hoisting] | target | None. | Missing | S |
| G12 | **Spill clean-up**<br>fewer reloads, later stores | [JSC obvious spills], [V8 spill placer], [regalloc2 ION.md] | target | None. | Missing | S |
| G13 | **Frames only where needed**<br>shrink-wrapping, leaf functions | [LLVM shrink-wrap], [V8 frame elider] | target | None. | Partial: the [routines of C0](../../lyren/compiler/backends/native/darwin_arm64.md#routines-of-c0) need no call, and so does a [function of Coda](../arch/aarch64/README.md#calls-and-frames) that calls nothing | S |
| G14 | **Clobbered registers known to callers**<br>and private calling conventions | [LLVM reg-usage-propagation] | summary, target | None. Exported functions keep the [stable form](../../lyren/.x/spec/32-toolchain.md#abi-and-storage-formats). | Missing | M |
| G15 | **Block order**<br>likely successor next | [LLVM block-placement], [Cranelift blockorder.rs], [JSC block order], [V8 pipelines] | SSA | None. | Partial: a block [follows](../machine/README.md#branches) one that leads to it, likely or not | S |
| G16 | **Short branches**<br>exact lengths, islands, compact tables | [LLVM branch-relaxation], [LLVM aarch64-jump-tables], [Cranelift buffer.rs] | target | None. | Exists: [Linux](../../lyren/compiler/backends/native/README.md#compact-linux-programs) and [Darwin](../../lyren/compiler/backends/native/darwin_arm64.md#layout-and-execution) lay out exact lengths | S |
| G17 | **Late motion, sharing and sinking**<br>on machine instructions | [LLVM machinelicm], [LLVM machine-cse], [LLVM machine-sink] | loops, target | None. | Missing | S |
| G18 | **Conditional moves**<br>or branches, by predictability | [LLVM early-ifcvt], [LLVM x86-cmov-conversion] | target | None. Fixed guesses stand in until there is a profile. | Missing | S |
| G19 | **Processor details**<br>partial registers, false dependences, store forwarding | [LLVM break-false-deps], [LLVM x86-avoid-sfb], [JSC partial registers] | target | None. | Missing | S |

[Cranelift aarch64 lower.isle]: https://github.com/bytecodealliance/wasmtime/blob/2984ebe33cde25d67ea118063785fd101690c13b/cranelift/codegen/src/isa/aarch64/lower.isle
[Cranelift blockorder.rs]: https://github.com/bytecodealliance/wasmtime/blob/2984ebe33cde25d67ea118063785fd101690c13b/cranelift/codegen/src/machinst/blockorder.rs
[Cranelift buffer.rs]: https://github.com/bytecodealliance/wasmtime/blob/2984ebe33cde25d67ea118063785fd101690c13b/cranelift/codegen/src/machinst/buffer.rs
[Cranelift lower.rs]: https://github.com/bytecodealliance/wasmtime/blob/2984ebe33cde25d67ea118063785fd101690c13b/cranelift/codegen/src/machinst/lower.rs
[Cranelift remat.isle]: https://github.com/bytecodealliance/wasmtime/blob/2984ebe33cde25d67ea118063785fd101690c13b/cranelift/codegen/src/opts/remat.isle
[JSC Air greedy]: https://github.com/WebKit/WebKit/blob/d762ac47744db49eeecd76eb863b640986257fdf/Source/JavaScriptCore/b3/air/AirAllocateRegistersByGreedy.h
[JSC block order]: https://github.com/WebKit/WebKit/blob/d762ac47744db49eeecd76eb863b640986257fdf/Source/JavaScriptCore/b3/air/AirOptimizeBlockOrder.h
[JSC constant hoisting]: https://github.com/WebKit/WebKit/blob/d762ac47744db49eeecd76eb863b640986257fdf/Source/JavaScriptCore/dfg/DFGConstantHoistingPhase.h
[JSC lower macros]: https://github.com/WebKit/WebKit/blob/d762ac47744db49eeecd76eb863b640986257fdf/Source/JavaScriptCore/b3/B3LowerMacros.h
[JSC lower to Air]: https://github.com/WebKit/WebKit/blob/d762ac47744db49eeecd76eb863b640986257fdf/Source/JavaScriptCore/b3/B3LowerToAir.h
[JSC memory offsets]: https://github.com/WebKit/WebKit/blob/d762ac47744db49eeecd76eb863b640986257fdf/Source/JavaScriptCore/b3/B3LegalizeMemoryOffsets.h
[JSC move constants]: https://github.com/WebKit/WebKit/blob/d762ac47744db49eeecd76eb863b640986257fdf/Source/JavaScriptCore/b3/B3MoveConstants.h
[JSC obvious spills]: https://github.com/WebKit/WebKit/blob/d762ac47744db49eeecd76eb863b640986257fdf/Source/JavaScriptCore/b3/air/AirFixObviousSpills.h
[JSC partial registers]: https://github.com/WebKit/WebKit/blob/d762ac47744db49eeecd76eb863b640986257fdf/Source/JavaScriptCore/b3/air/AirFixPartialRegisterStalls.h
[LLVM aarch64-condopt]: https://github.com/llvm/llvm-project/blob/f91aa5af0a40d787c7d4afb3c3c20e166dc4c66c/llvm/lib/Target/AArch64/AArch64ConditionOptimizer.cpp
[LLVM aarch64-jump-tables]: https://github.com/llvm/llvm-project/blob/f91aa5af0a40d787c7d4afb3c3c20e166dc4c66c/llvm/lib/Target/AArch64/AArch64CompressJumpTables.cpp
[LLVM block-placement]: https://github.com/llvm/llvm-project/blob/f91aa5af0a40d787c7d4afb3c3c20e166dc4c66c/llvm/lib/CodeGen/MachineBlockPlacement.cpp
[LLVM branch-relaxation]: https://github.com/llvm/llvm-project/blob/f91aa5af0a40d787c7d4afb3c3c20e166dc4c66c/llvm/lib/CodeGen/BranchRelaxation.cpp
[LLVM break-false-deps]: https://github.com/llvm/llvm-project/blob/f91aa5af0a40d787c7d4afb3c3c20e166dc4c66c/llvm/lib/CodeGen/BreakFalseDeps.cpp
[LLVM code generator]: https://github.com/llvm/llvm-project/blob/f91aa5af0a40d787c7d4afb3c3c20e166dc4c66c/llvm/docs/CodeGenerator.md
[LLVM codegenprepare]: https://github.com/llvm/llvm-project/blob/f91aa5af0a40d787c7d4afb3c3c20e166dc4c66c/llvm/lib/CodeGen/CodeGenPrepare.cpp
[LLVM consthoist]: https://github.com/llvm/llvm-project/blob/f91aa5af0a40d787c7d4afb3c3c20e166dc4c66c/llvm/lib/Transforms/Scalar/ConstantHoisting.cpp
[LLVM early-ifcvt]: https://github.com/llvm/llvm-project/blob/f91aa5af0a40d787c7d4afb3c3c20e166dc4c66c/llvm/lib/CodeGen/EarlyIfConversion.cpp
[LLVM greedy]: https://github.com/llvm/llvm-project/blob/f91aa5af0a40d787c7d4afb3c3c20e166dc4c66c/llvm/lib/CodeGen/RegAllocGreedy.cpp
[LLVM machine-combiner]: https://github.com/llvm/llvm-project/blob/f91aa5af0a40d787c7d4afb3c3c20e166dc4c66c/llvm/lib/CodeGen/MachineCombiner.cpp
[LLVM machine-cp]: https://github.com/llvm/llvm-project/blob/f91aa5af0a40d787c7d4afb3c3c20e166dc4c66c/llvm/lib/CodeGen/MachineCopyPropagation.cpp
[LLVM machine-cse]: https://github.com/llvm/llvm-project/blob/f91aa5af0a40d787c7d4afb3c3c20e166dc4c66c/llvm/lib/CodeGen/MachineCSE.cpp
[LLVM machine-scheduler]: https://github.com/llvm/llvm-project/blob/f91aa5af0a40d787c7d4afb3c3c20e166dc4c66c/llvm/lib/CodeGen/MachineScheduler.cpp
[LLVM machine-sink]: https://github.com/llvm/llvm-project/blob/f91aa5af0a40d787c7d4afb3c3c20e166dc4c66c/llvm/lib/CodeGen/MachineSink.cpp
[LLVM machinelicm]: https://github.com/llvm/llvm-project/blob/f91aa5af0a40d787c7d4afb3c3c20e166dc4c66c/llvm/lib/CodeGen/MachineLICM.cpp
[LLVM peephole-opt]: https://github.com/llvm/llvm-project/blob/f91aa5af0a40d787c7d4afb3c3c20e166dc4c66c/llvm/lib/CodeGen/PeepholeOptimizer.cpp
[LLVM phi-node-elimination]: https://github.com/llvm/llvm-project/blob/f91aa5af0a40d787c7d4afb3c3c20e166dc4c66c/llvm/lib/CodeGen/PHIElimination.cpp
[LLVM pipeliner]: https://github.com/llvm/llvm-project/blob/f91aa5af0a40d787c7d4afb3c3c20e166dc4c66c/llvm/lib/CodeGen/MachinePipeliner.cpp
[LLVM reg-usage-propagation]: https://github.com/llvm/llvm-project/blob/f91aa5af0a40d787c7d4afb3c3c20e166dc4c66c/llvm/lib/CodeGen/RegUsageInfoPropagate.cpp
[LLVM regallocfast]: https://github.com/llvm/llvm-project/blob/f91aa5af0a40d787c7d4afb3c3c20e166dc4c66c/llvm/lib/CodeGen/RegAllocFast.cpp
[LLVM register-coalescer]: https://github.com/llvm/llvm-project/blob/f91aa5af0a40d787c7d4afb3c3c20e166dc4c66c/llvm/lib/CodeGen/RegisterCoalescer.cpp
[LLVM shrink-wrap]: https://github.com/llvm/llvm-project/blob/f91aa5af0a40d787c7d4afb3c3c20e166dc4c66c/llvm/lib/CodeGen/ShrinkWrap.cpp
[LLVM x86-avoid-sfb]: https://github.com/llvm/llvm-project/blob/f91aa5af0a40d787c7d4afb3c3c20e166dc4c66c/llvm/lib/Target/X86/X86AvoidStoreForwardingBlocks.cpp
[LLVM x86-cmov-conversion]: https://github.com/llvm/llvm-project/blob/f91aa5af0a40d787c7d4afb3c3c20e166dc4c66c/llvm/lib/Target/X86/X86CmovConversion.cpp
[LLVM x86-optimize-leas]: https://github.com/llvm/llvm-project/blob/f91aa5af0a40d787c7d4afb3c3c20e166dc4c66c/llvm/lib/Target/X86/X86OptimizeLEAs.cpp
[MLIR arith-emulate-wide-int]: https://github.com/llvm/llvm-project/blob/f91aa5af0a40d787c7d4afb3c3c20e166dc4c66c/mlir/include/mlir/Dialect/Arith/Transforms/Passes.td#L128
[regalloc2 FASTALLOC.md]: https://github.com/bytecodealliance/regalloc2/blob/aa0144fa9a0d9a7b469ee9b5684c6fa0689e0fd9/doc/FASTALLOC.md
[regalloc2 ION.md]: https://github.com/bytecodealliance/regalloc2/blob/aa0144fa9a0d9a7b469ee9b5684c6fa0689e0fd9/doc/ION.md
[V8 duplication]: https://github.com/v8/v8/blob/845575b9d4d7408116717da48514daf64d4f4a66/src/compiler/turboshaft/duplication-optimization-reducer.h
[V8 frame elider]: https://github.com/v8/v8/blob/845575b9d4d7408116717da48514daf64d4f4a66/src/compiler/backend/frame-elider.cc
[V8 instruction selection]: https://github.com/v8/v8/blob/845575b9d4d7408116717da48514daf64d4f4a66/src/compiler/turboshaft/instruction-selection-phase.cc
[V8 int64 lowering]: https://github.com/v8/v8/blob/845575b9d4d7408116717da48514daf64d4f4a66/src/compiler/turboshaft/int64-lowering-phase.cc
[V8 machine optimization]: https://github.com/v8/v8/blob/845575b9d4d7408116717da48514daf64d4f4a66/src/compiler/turboshaft/machine-optimization-reducer.h
[V8 maglev regalloc]: https://github.com/v8/v8/blob/845575b9d4d7408116717da48514daf64d4f4a66/src/maglev/maglev-regalloc.h
[V8 move optimizer]: https://github.com/v8/v8/blob/845575b9d4d7408116717da48514daf64d4f4a66/src/compiler/backend/move-optimizer.cc
[V8 pipelines]: https://github.com/v8/v8/blob/845575b9d4d7408116717da48514daf64d4f4a66/src/compiler/turboshaft/pipelines.h
[V8 register allocator]: https://github.com/v8/v8/blob/845575b9d4d7408116717da48514daf64d4f4a66/src/compiler/backend/register-allocator.cc
[V8 scheduler]: https://github.com/v8/v8/blob/845575b9d4d7408116717da48514daf64d4f4a66/src/compiler/backend/instruction-scheduler.cc
[V8 spill placer]: https://github.com/v8/v8/blob/845575b9d4d7408116717da48514daf64d4f4a66/src/compiler/backend/spill-placer.cc
[Zig backends]: https://codeberg.org/ziglang/zig/src/commit/82a9aa7f718e7e299a0ebf52e3770620e010a27f/src/codegen.zig
[Zig legalize]: https://codeberg.org/ziglang/zig/src/commit/82a9aa7f718e7e299a0ebf52e3770620e010a27f/src/Air/Legalize.zig
[Zig register manager]: https://codeberg.org/ziglang/zig/src/commit/82a9aa7f718e7e299a0ebf52e3770620e010a27f/src/register_manager.zig
