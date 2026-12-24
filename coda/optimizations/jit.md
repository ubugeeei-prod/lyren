# Techniques of the JIT compilers

[Plan](../optimizations.md) · [Columns and codes](../optimizations.md#how-to-read-a-row) · [Facts](facts.md) · [Rule](rule.md)

A JIT compiler observes the program, bets on what it saw and can take the
bet back. Coda compiles ahead of time and never takes code back. Three things
remain useful: the profile, the special version, and the check in front of it.
Passes that V8 and JSC share with the other projects are in the other tables.

| # | Technique | Found in | Relies on at run time | Form ahead of time | Needs | Today | Size |
| --- | --- | --- | --- | --- | --- | --- | --- |
| J1 | **Tiers**<br>start fast, compile hot code better | [V8 Ignition], [V8 Sparkplug], [V8 Maglev], [V8 Turboshaft], [JSC speculation] | Counters in running code. | Two pipelines: development builds with the fast allocator, release builds with every pass. `lr exec` interprets. | none | Partial: the B0 interpreter and the native lowerers are two such stages | M |
| J2 | **Baseline code**<br>one pass, no graph | [V8 baseline compiler], [JSC baseline plan], [Zig backends] | Nothing. | As is, for development builds. | target | Exists: the [Darwin](../../lyren/compiler/backends/native/darwin_arm64.md) and [Linux](../../lyren/compiler/backends/native/README.md#linux-x86-64-lowering) lowerers, from B0 | S |
| J3 | **Speculation with deoptimization**<br>compile the expected case only | [V8 Maglev], [JSC prediction], [JSC speculation] | Feedback, and an exit that rebuilds interpreter state. | A version chosen by a profile, behind a checked guard at the function or loop entry. The ordinary version is always complete, so no state is rebuilt. | SSA, loops, profile | Missing | M |
| J4 | **On-stack replacement**<br>switch code inside a running loop | [V8 Sparkplug], [JSC speculation] | Two frame layouts and a map. | A loop header with the same block parameters in both versions. The switch is a plain edge. | loops, profile | Missing | S |
| J5 | **Several expected callees**<br>inlined one after another | [V8 inlining], [LLVM pgo-icall-prom] | Feedback per call. | Tests on the tag of a closed set of functions, most frequent first, then the ordinary call. A tag, since a program may not observe [addresses](../../lyren/.x/spec/32-toolchain.md#optimization-budgets). | SSA, profile | Missing | M |
| J6 | **Inline caches**<br>field offset or method per object shape | [JSC speculation], [V8 known node aspects] | Shapes that appear at run time. | No use: the type fixes every offset, and a known dictionary fixes the method ([F9](facts.md#f9-one-version-per-type-and-dictionary)). | – | No subject: offsets are static | – |
| J7 | **Shape checks and watchpoints**<br>code invalidated later | [JSC type check hoisting], [JSC invalidation points], [V8 known node aspects] | The right to discard compiled code. | No use: a layout or a definition never changes after the build. | – | No subject: layouts are closed | – |
| J8 | **Tags removed from numbers**<br>integers and floats unboxed | [V8 phi representation], [JSC value representation] | Feedback on number kinds. | No use: the width is in the type. The tag of a sum remains ([F8](facts.md#f8-smaller-layouts-and-unboxed-values)). | – | No subject: words are never boxed | – |
| J9 | **Bookkeeping for exits**<br>removed when no exit reads it | [JSC MovHint removal] | Deoptimization state. | No use without deoptimization. | – | No subject: there is no exit state | – |
| J10 | **Argument objects**<br>forwarded without an allocation | [JSC arguments elimination], [JSC varargs forwarding] | Nothing. | Partial applications: a call that has all its inputs builds no closure. | SSA, summary | Partial: the [specializer](../../lyren/compiler/dependent/specialize.md) resolves partial applications | S |
| J11 | **String trees**<br>concatenations that only feed others | [V8 string escape analysis] | Nothing. | Parts of a text that are only joined write once, into the final buffer ([F1](facts.md#f1-reuse-of-uniquely-owned-storage), [F10](facts.md#f10-fused-traversals)). | state, summary | Missing | M |
| J12 | **Compressed pointers**<br>offsets from a base | [V8 decompression] | One heap base. | A handle that stays in one region is a 32-bit offset ([F8](facts.md#f8-smaller-layouts-and-unboxed-values), [F12](facts.md#f12-regions-and-the-stack)). | types, state | Partial: the [generator](../../lyren/generate/README.md#lowering) uses word handles in one arena | M |
| J13 | **Bytecode peepholes**<br>fewer register moves | [V8 bytecode registers] | Nothing. | As is, if an interpreter for Coda needs speed. | SSA | Partial: the [B0 folder](../../lyren/compiler/README.md#optional-constant-folding) and the [B0 inliner](../../lyren/compiler/inspect/README.md#inlining) work on the B0 interpreter | S |

[JSC arguments elimination]: https://github.com/WebKit/WebKit/blob/d762ac47744db49eeecd76eb863b640986257fdf/Source/JavaScriptCore/dfg/DFGArgumentsEliminationPhase.h
[JSC baseline plan]: https://github.com/WebKit/WebKit/blob/d762ac47744db49eeecd76eb863b640986257fdf/Source/JavaScriptCore/jit/BaselineJITPlan.cpp
[JSC invalidation points]: https://github.com/WebKit/WebKit/blob/d762ac47744db49eeecd76eb863b640986257fdf/Source/JavaScriptCore/dfg/DFGInvalidationPointInjectionPhase.h
[JSC MovHint removal]: https://github.com/WebKit/WebKit/blob/d762ac47744db49eeecd76eb863b640986257fdf/Source/JavaScriptCore/dfg/DFGMovHintRemovalPhase.h
[JSC prediction]: https://github.com/WebKit/WebKit/blob/d762ac47744db49eeecd76eb863b640986257fdf/Source/JavaScriptCore/dfg/DFGPredictionPropagationPhase.h
[JSC speculation]: https://webkit.org/blog/10308/speculation-in-javascriptcore/
[JSC type check hoisting]: https://github.com/WebKit/WebKit/blob/d762ac47744db49eeecd76eb863b640986257fdf/Source/JavaScriptCore/dfg/DFGTypeCheckHoistingPhase.h
[JSC value representation]: https://github.com/WebKit/WebKit/blob/d762ac47744db49eeecd76eb863b640986257fdf/Source/JavaScriptCore/dfg/DFGValueRepReductionPhase.h
[JSC varargs forwarding]: https://github.com/WebKit/WebKit/blob/d762ac47744db49eeecd76eb863b640986257fdf/Source/JavaScriptCore/dfg/DFGVarargsForwardingPhase.h
[LLVM pgo-icall-prom]: https://github.com/llvm/llvm-project/blob/f91aa5af0a40d787c7d4afb3c3c20e166dc4c66c/llvm/lib/Transforms/Instrumentation/IndirectCallPromotion.cpp
[V8 baseline compiler]: https://github.com/v8/v8/blob/845575b9d4d7408116717da48514daf64d4f4a66/src/baseline/baseline-compiler.cc
[V8 bytecode registers]: https://github.com/v8/v8/blob/845575b9d4d7408116717da48514daf64d4f4a66/src/interpreter/bytecode-register-optimizer.cc
[V8 decompression]: https://github.com/v8/v8/blob/845575b9d4d7408116717da48514daf64d4f4a66/src/compiler/turboshaft/decompression-optimization.h
[V8 Ignition]: https://v8.dev/docs/ignition
[V8 inlining]: https://github.com/v8/v8/blob/845575b9d4d7408116717da48514daf64d4f4a66/src/maglev/maglev-inlining.h
[V8 known node aspects]: https://github.com/v8/v8/blob/845575b9d4d7408116717da48514daf64d4f4a66/src/maglev/maglev-kna-processor.h
[V8 Maglev]: https://v8.dev/blog/maglev
[V8 phi representation]: https://github.com/v8/v8/blob/845575b9d4d7408116717da48514daf64d4f4a66/src/maglev/maglev-phi-representation-selector.h
[V8 Sparkplug]: https://v8.dev/blog/sparkplug
[V8 string escape analysis]: https://github.com/v8/v8/blob/845575b9d4d7408116717da48514daf64d4f4a66/src/compiler/turboshaft/string-escape-analysis-reducer.h
[V8 Turboshaft]: https://v8.dev/blog/leaving-the-sea-of-nodes
[Zig backends]: https://codeberg.org/ziglang/zig/src/commit/82a9aa7f718e7e299a0ebf52e3770620e010a27f/src/codegen.zig
