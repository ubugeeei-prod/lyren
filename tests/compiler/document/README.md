# Document suite

The Linux bootstrap job runs [runner.lyr](runner.lyr) with the staged workspace
tools. It builds the [programs over line
documents](../../../lyren/document/tests/README.md) one after another in a single
executable slot. Each run gets a fresh arena. From the same slot it then builds
the [Lyren syntax tests](../syntax/), those of literals with
[literals.lyr](literals.lyr), and, with [shards.lyr](shards.lyr), the
[conformance shards](../../../lyren/.x/tests/).
[generated.lyr](generated.lyr) compiles and runs the programs that the generator writes
for them. Each shard has a process of its own, since each case takes a part of the
arena, and a full arena ends a program with exit 1 and no message. Eight of them run at a
time, each with a copy of the tools, and [lanes.lyr](lanes.lyr) prints what they write in
the order of the list. An argument says which half of the suite runs, `cases` for the shards
or `syntax` for the rest. The suite fails if a
file of cases stands in no list of shards.

The unit of a case is its source behind the modules of [the
library](../../../lyren/std/README.md) that it imports, as
[library.lyr](../../../lyren/.x/runner/library.lyr) finds them and the code of the
driver joins them. The runner and Playground packer read the same
[package field](../../../lyren/build/package_language.lyr). Spacing around `:=`
does not affect the choice. A package that omits the field inherits its parent's
dialect. Only the names in use survive the join. When a module precedes
the source, the joiner replaces a leading UTF-8 byte order mark with three spaces to
keep all offsets. Every other source byte stays unchanged. The suite skips one such
mark at byte zero when looking for a line that starts with `let env.std.`
or `let {scope} env.std.`. Only those sources start the program. A case whose
modules cannot be joined goes on without them, so its import fails and the suite names
it.

A case that names an environment is not for this checker, and [adapted.lyr](adapted.lyr)
pairs it with what the adapter of that environment makes of it. For `c_header` that is the
[importer](../../../lyren/headers/README.md), whose module then goes through the checker.
For `web_host` it is a host in JavaScript, and for `core32` a module of WebAssembly. The
suite only names these cases, and the [plans](../wasm/plans/README.md) replay them with
Node.js.

An offset that a filter prints counts from the start of the unit, so
[linked.lyr](linked.lyr) moves it back into the source. If it lies in a module, the line
ends in `in the library at byte` and the offset, and no rejection can claim it. Before
the first shard, the suite joins every start of [imports.txt](imports.txt), since an
editor shows sources that end anywhere.

A case with a `main` that gives a number or a bool runs a third way beside the
evaluator and the generator: [next_module](../../../lyren/modules/) writes it as a
module of S0, C0 compiles that, and [shown.lyr](../modules/shown.lyr) prints the value.
The suite ends with the text and both values if the evaluator says something else, and
`written:` with the count comes behind the shards. What the writer refuses and what
passes a limit of C0 counts nothing.

A case that the evaluator runs to its end also takes the direct way, see
[lowered.lyr](lowered.lyr): [next_coda](../../../lyren/coda/) in Program mode, `optimize`
and `x64_linux`. The program has to write the same bytes to stdout and stderr as
`lyr exec` and end with the same status, or the suite ends with the source and both
answers. The evaluator has no [feature of a processor](../../../lyren/elaborate/features.md),
so the program is compiled without them too and gives the same on each machine. As `lyr`
does, the suite asks again with an `R` for a [recursion beside
frames](../../../lyren/coda/recursion.md). What a lowering refuses as unsupported counts
nothing, and `lowered:` gives the count of the others. A step that teaches `next_coda` more
forms thus meets every program of the corpora that has them. A case with
[`through := coda`](../../../lyren/.x/tests/README.md#compiled-code) requires that its
program agrees, so a refusal fails there.

The lists of these shards then give the [evidence for the
rules](../../../.x/coverage.md#rules-and-their-evidence). [rules.txt](rules.txt)
is a sample of such evidence, and [rules.out](rules.out) is its page.

Last it prints how far [ownership, dependent types and
effects](../../../lyren/.x/tests/finish.md) are, as
[finish.lyr](../../../lyren/.x/runner/finish.lyr) counts it. The page and the
cases in [finish.txt](finish.txt) have their answer in [finish.out](finish.out).
A first line of `?` adds [the pending phases](finish.pending) before that
answer. The sample checks a repeated case, an editor claim outside the count,
a pending check, a native run waiting alone and a final run waiting in both engines.
