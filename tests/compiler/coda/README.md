# Suites of Coda

These suites hold [Coda](../../../coda/README.md) to its rules. Each reads tables
with one case in a line, so most new cases need no code.

| Suite | Program | What it compares |
| --- | --- | --- |
| 2 | [wire/assembled.lyr](wire/assembled.lyr) | What the assembler of the [text of Wire v2](wire/README.md#the-text) makes of texts, or says about them |
| 3 | [graph/verify.lyr](graph/verify.lyr) | The verifier, refusals of the Wasm and SPIR-V compilers, shader bytes and [kernel requests](graph/kernels.txt) |
| 51 | [graph/runs.lyr](graph/runs.lyr) | Runs in the interpreter and in the [engine of the Wasm suite](../wasm/README.md#execution-in-the-reference-engine) with stated answers |
| 52 | [graph/passes.lyr](graph/passes.lyr) | Modules before and after the passes |
| 55 | [machine/replay.lyr](machine/replay.lyr) | The registers, instructions, object files and runs of the lowerer for aarch64 |
| 62 | [lift/replay.lyr](lift/replay.lyr) | Programs of C0 as images and as the modules that the lifter makes of them |
| 64 | [machine/programs.lyr](machine/programs.lyr) | Whole programs on a model of aarch64 and macOS, and the same modules in the interpreter |
| 69, 74, 76 to 79, 87, 88 | [linux/programs.lyr](linux/programs.lyr) | Whole programs for Linux on each processor, and the same modules in the interpreter |
| 90, 91 | [windows/keeping.lyr](windows/keeping.lyr) | The same programs for [Windows](windows/README.md), which another job starts |
| 75 | [next/replay.lyr](next/replay.lyr) | Lyren modules lowered directly to Coda by `next_coda`, compared with the evaluator, optimizer, Wasm and native programs |
| 93 | [next/limits.lyr](next/limits.lyr) | Host and command requests, GPU exports, wide modules, refusals and deep calls in `next_coda` |
| 94 | [next/held.lyr](next/held.lyr) | Every step of the workers held up once. Suite 97 takes each seventh. It runs only if it is named |
| 95 | [next/sampled.lyr](next/sampled.lyr) | Programs with tasks on other threads, and the mistakes that their logs show. Also [programs with addresses of eight bytes](next/wide.lyr) and those that [wait for a time](next/time_programs.txt) |
| 97 | [next/paced.lyr](next/paced.lyr) | Each seventh step of the workers held up, and the mistakes that this shows |
| 80 | [graph/halves.lyr](graph/halves.lyr) | Modules before and after they lose their words of 64 bits |
| 81 | [board/programs.lyr](board/programs.lyr) | Whole programs for a board without a system, and the same modules in the interpreter |
| 82 | [ownership/replay.lyr](ownership/replay.lyr) | Standalone F2 owned-memory verifier (`F2.01`–`F2.15`), wrong modules, and wrong-verifier mutants |
| 83 | [component/replay.lyr](component/replay.lyr) | Components with the ones of modules that have only what their world reaches, and runs in the engine of the Wasm suite |
| 84 | [api/replay.lyr](api/replay.lyr) | Sources in the full dialect as components of a world, with the ones of sources that have only what it needs |
| 85 | [wire/replay.lyr](wire/replay.lyr) | What the reader of [Wire v2](wire/README.md) says about the frames and tables of modules, and what the tools do with them |
| 86 | [wire/written.lyr](wire/written.lyr) | What the assembler, the printer and the writer of [Wire v2](wire/README.md#the-way-back) make of every module of the graph suites |
| 89 | [graph/remembered.lyr](graph/remembered.lyr) | Modules of the optimizer with a [log of earlier runs](graph/remembered.md) and without one, and with a list of [where the instructions come from](../../../coda/graph/origins.md) |

[grad/replay.lyr](grad/README.md) has no number and runs by itself. It compares
derivatives with answers worked out on paper.

The pages of the [graph](graph/README.md), the [machine](machine/README.md), the
[lifter](lift/README.md), [programs for Linux](linux/README.md),
[programs for a board](board/README.md), [components](component/README.md) and
[components of a source](api/README.md) describe their tables. A name in a table is unique,
and a failure prints it. [suite.lyr](suite.lyr) has what the suites share. It
builds a tool from its last file, because [join.sh](../../../.x/join.sh) adds the
modules that it imports. [outcomes.lyr](outcomes.lyr) compares how two forms of
one program end, and [wrapped.lyr](wrapped.lyr) makes programs of runs and compares
them with the interpreter. [stated.lyr](stated.lyr) reads the lines that state an end.
[texts.lyr](texts.lyr) assembles the modules that are texts of Wire v2.

The [scenarios](../../../coda/.x/tests/semantics.jsonl) of the
[execution rules](../../../coda/.x/spec/semantics.md) each have a line with
their name in one of the tables. Those that nothing can run yet stand in
[pending.txt](graph/pending.txt) with the reason. Suite 51 fails if one has no
line at all.

### Lanes

The suites that start whole programs, 64, 69, 74, 76 to 79, 81, 87 and 88,
and suites 52, 82 and 83 for passes, ownership and components each run thousands
of cases.
[lanes.lyr](lanes.lyr) divides these among four processes by default. Suites
74 and 76 to 79 use five each, 64 and 69 use six and 81 uses eight. The suite
builds its shared tools once, copies its directory for each lane and starts
itself again. Usually the lanes take turns one row at a time. In suites 64,
69, 74 and 76 to 79 they take 16 consecutive rows at a time from each of the
two pure tables and from the action and flat requests. The eight lanes of
[suite 81](board/README.md) take eight rows at a time from the same tables.
Nearby rows often name the same module. Each row still runs in its own child,
including the rows of a short final group.
Suite 52 keeps the six scaled comparisons and its mutants in the parent.
Most suites divide generated cases by seed. Suite 82 gives whole ranges of
seeds to lanes so the minimum counts for acceptance still apply to each range.
The counts in the output of the lanes add up to the totals. The lines of a lane
stand together, and the last ones before `exit` name the case that failed.

The parent keeps all allocations until it exits. Read the lane arguments
once per table or seed range and copy only the selected cases. To check
[suite.lyr](suite.lyr), capture the lines at the entrance to `in_child`
in a private probe. Compare them in order with the rows of each table
whose zero-based group number modulo the number of lanes equals the lane.
For seeds use the seed itself, including in ranges that start above zero.

For a small control, give three lanes five rows in groups of two with no
final newline. Lanes zero and one each get two rows, lane two gets the last.
A child exiting with status 3 on row three must leave its name in `case.name`
and stop lane one before row four. A seed range of 5 through 8 gives the
same lanes `6`, `7` and `5 8`, respectively.

When a lane [wraps a request](graph/modules.lyr), it keeps the disassembly
of each fixed `of.NAME.cw` beside that module. The next request still runs
the wrapper and assembler. A generated module can change at the same path,
so it goes through the disassembler every time.

To check this part alone, compare the bytes of `program.cw` for each request
of [runs.txt](graph/runs.txt), [arithmetic.txt](graph/arithmetic.txt),
[machine_forms.txt](graph/machine_forms.txt) and [sends.txt](graph/sends.txt) that reaches `wrap_run`. Use a fresh directory
for each lane. To check the other path, put the assembled `basics` and then
`word_order` in `numbers.cw` in one directory. Wrap `100 add 2147483647 1`
and then `300 tight 7 0`. Each must match the program from its named module.
The truncated `cut` must still fail in the disassembler.

For [wrap.lyr](machine/wrap.lyr) itself, compare the text before assembly
on the [four groups of tables](board/README.md). In a small control with
exports `@add` and `@main` and a private function `@main2`, ask for `add`.
Check that only the new `@main` is exported, the old definition and calls
become `@its_main`, and `@main2` keeps its name. The wrapper reads the
[disassembler's output](../../../coda/graph/dis.lyr), with consecutive export
lines before the definitions. Also request the last function and compare
the whole result. Removing all exports or requesting a missing function must
stop the wrapper with status 1.

For a case outside a table, use `once` of [suite.lyr](suite.lyr) with a number
or assign the case to a lane. Otherwise every lane answers it.

Suite 89 keeps one log for all the modules it finds. A single lane runs that
sequence in order, twice per module. Both runs must match the status and
output of one run without a log. The second run must add no records.
The checks with wrong keys and damaged logs run alongside it in the
original directory, with their own files.

## One format

Every tool gets modules of [Wire v2](../../../coda/graph/wire.md). Those of the tables are
texts, and the tool gets what [the assembler](graph/README.md) makes of them. `dis` stands in
front of `wrap`, which reads and writes the text of a module, and
[roomy.lyr](graph/roomy.lyr) behind it. That is the assembler with the budget of `verify`,
since `asm` refuses the text of a module with 60,000 tests.

[limits.lyr](graph/limits.lyr) and others with [lines.lyr](graph/lines.lyr) write a large
module as a text, and so do the programs that [draw modules](graph/generated.md). The
assembler gives a module one literal for each use, see [the way
back](../../../coda/graph/wire.md#the-way-back). So a line about a limit counts them as Wire
v2 does.

[turns.lyr](turns.lyr) compares the program made in one run with the one made
in several. Within that comparison it writes the module once, then overwrites
the request after it with each new rest. The comparison reads the tag with
the first chunk of the answer and copies the rest from that same open file.
The answer only serves the comparison. A shorter rest needs a fresh input file.
Cases that change the module build the entire input again.

A table whose lines edit a program, as [refused_programs.txt](machine/refused_programs.txt)
does, edits its text. `\n` in the edit is a line break.
For [mutations of next_coda](api/wrong.txt), [the suite](suite.lyr) looks
for the old text in each of the three joined filters. One edit can affect
more than one filter. A filter with no match keeps its executable, but the
edit fails if all three miss. The [search](../native/table.lyr) and the
replacement both take the first complete match, even when it overlaps
a partial one. [Suite 64](machine/programs.lyr) checks these boundaries.

Outside of these suites, the [workspace fixture](../../../lyren/build/tests/coda.lyr)
builds the tools as a package, and the
[WASI checks](../../../.x/wasi_tests.lyr) run compiled code in Wasmtime, also all that has
[vecs](../../../.x/lane_tests.lyr). The
[filters of the compiler](../../../lyren/build/tests/coda_tools.lyr) go through
the lifter, the passes and the lowerer, and some of them run in the interpreter.
[polynomial.lyr](polynomial.lyr) writes the module that calls it, byte by byte.
