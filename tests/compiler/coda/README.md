# Suites of Coda

These suites hold [Coda](../../../coda/README.md) to its rules. Each reads tables
with one case in a line, so most new cases need no code.

| Suite | Program | What it compares |
| --- | --- | --- |
| 3 | [graph/verify.lyr](graph/verify.lyr) | The answer of the verifier to each module, and that of the compiler to modules that it does not support |
| 51 | [graph/runs.lyr](graph/runs.lyr) | Runs in the interpreter and in the [engine of the Wasm suite](../wasm/README.md#execution-in-the-reference-engine) with stated answers |
| 52 | [graph/passes.lyr](graph/passes.lyr) | Modules before and after the passes |
| 55 | [machine/replay.lyr](machine/replay.lyr) | The registers, instructions, object files and runs of the lowerer for aarch64 |
| 62 | [lift/replay.lyr](lift/replay.lyr) | Programs of C0 as images and as the modules that the lifter makes of them |
| 64 | [machine/programs.lyr](machine/programs.lyr) | Whole programs on a model of aarch64 and macOS, and the same modules in the interpreter |
| 69, 74, 76 to 79 | [linux/programs.lyr](linux/programs.lyr) | Whole programs for Linux on each processor, and the same modules in the interpreter |
| 75 | [next/replay.lyr](next/replay.lyr) | Next-dialect modules lowered directly to Wire v1 by `next_coda`, compared with the evaluator, optimizer, Wasm and Linux x86-64 |
| 80 | [graph/halves.lyr](graph/halves.lyr) | Modules before and after they lose their words of 64 bits |
| 81 | [board/programs.lyr](board/programs.lyr) | Whole programs for a board without a system, and the same modules in the interpreter |

The pages of the [graph](graph/README.md), the [machine](machine/README.md), the
[lifter](lift/README.md), [programs for Linux](linux/README.md) and
[programs for a board](board/README.md) describe their tables. A name in a table is unique,
and a failure prints it. [suite.lyr](suite.lyr) has what the suites share. It
builds a tool from its last file, because [join.sh](../../../.x/join.sh) adds the
modules that it imports. [outcomes.lyr](outcomes.lyr) compares how two forms of
one program end, and [wrapped.lyr](wrapped.lyr) makes programs of runs and compares
them with the interpreter. [stated.lyr](stated.lyr) reads the lines that state an end.

The [scenarios](../../../coda/.x/tests/semantics.jsonl) of the
[execution rules](../../../coda/.x/spec/semantics.md) each have a line with
their name in one of the tables. Those that nothing can run yet stand in
[pending.txt](graph/pending.txt) with the reason. Suite 51 fails if one has no
line at all.

Outside of these suites, the [workspace fixture](../../../lyren/build/tests/coda.lyr)
builds the tools as a package, and the
[WASI checks](../../../.x/wasi_tests.lyr) run compiled code in Wasmtime. The
[filters of the compiler](../../../lyren/build/tests/coda_tools.lyr) go through
the lifter, the passes and the lowerer, and some of them run in the interpreter.
[polynomial.lyr](polynomial.lyr) writes the module that calls it, byte by byte.
