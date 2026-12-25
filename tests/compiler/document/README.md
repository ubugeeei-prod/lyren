# Document suite

The Linux bootstrap job runs [runner.lyr](runner.lyr) with the staged workspace
tools. It builds the [programs over line
documents](../../../lyren/document/tests/README.md) one after another in a single
executable slot. Each run gets a fresh arena. From the same slot it then builds
the [next-dialect syntax tests](../syntax/) and, with
[shards.lyr](shards.lyr), the [conformance shards](../../../lyren/.x/tests/). Each
shard has a process of its own, since each case takes a part of the arena, and a full
arena ends a program with exit 1 and no message. The suite fails if a file of cases stands in
no list of shards.

A case with a `main` that gives a number or a bool runs a third way beside the
evaluator and the generator: [next_module](../../../lyren/modules/) writes it as a
module of S0, C0 compiles that, and [shown.lyr](../modules/shown.lyr) prints the value.
The suite ends with the text and both values if the evaluator says something else, and
`written:` with the count comes behind the shards. What the writer refuses and what
passes a limit of C0 counts nothing.

The lists of these shards then give the [evidence for the
rules](../../../.x/coverage.md#rules-and-their-evidence). [rules.txt](rules.txt)
is a sample of such evidence, and [rules.out](rules.out) is its page.

Last it prints how far [ownership, dependent types and
effects](../../../lyren/.x/tests/finish.md) are, as
[finish.lyr](../../../lyren/.x/runner/finish.lyr) counts it. The page and the
cases in [finish.txt](finish.txt) have their answer in [finish.out](finish.out).
