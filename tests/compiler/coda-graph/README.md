# Verifying, running and compiling Wire v1

Suite 52 gives the [verifier of Wire v1](../../../coda/graph/README.md) one
module for each line of [cases.txt](cases.txt) and compares the exact
answer: silence and status 0, or one line and status 1.

```text
NAME | MODULE | EDIT | ANSWER
```

MODULE is a file of [modules](modules/) without its extension, or `sum` for
the [example](../../../coda/examples/sum.json) of the format. EDIT is `-`,
or `OLD => NEW` to replace the first OLD in its text. An OLD that the text
does not have fails the suite. ANSWER is `valid` or the whole refusal.

For the module `limit`, EDIT is a request to [limits.lyr](limits.lyr), which
writes a module of that size. Each limit has a line for the largest module
that fits and one for the next larger one.

| Module | Shows |
| --- | --- |
| [joins](modules/joins.json) | Two branches that meet, and a block that nothing reaches |
| [crossing](modules/crossing.json) | A branch that joins the other one halfway |
| [entries](modules/entries.json) | A loop with two entries, whose dominators take a second pass |
| [calls](modules/calls.json) | Calls with several results, tail calls, both types and a switch |
| [moves](modules/moves.json) | An edge that swaps two values, recursion, and division |
| [unknown](modules/unknown.json) | An instruction that does not exist |

A refusal tells little unless the same module without the fault is valid,
so each module has a line of its own with `-`. To see whether the suite
notices a wrong rule, change one in [check.lyr](../../../coda/graph/check.lyr)
or [flow.lyr](../../../coda/graph/flow.lyr) and run it again. A line has to
fail.

[compile.txt](compile.txt) has the same form for the
[compiler](../../../coda/graph/README.md#compile-a-module). It also refuses
what the verifier refuses, and says so before it says that a module is
unsupported.

## Runs

Each line of [runs.txt](runs.txt) is `NAME | MODULE | REQUEST | ANSWER`, a
[request](../../../coda/graph/README.md#run-a-module) to the interpreter and
the whole answer. The answers were worked out from the rules by hand,
including the fuel: `sum 5` takes two transitions before its loop, five in
each round and two after it.

[numbers.json](numbers.json) has 469 results of the operations. They come
from Python, whose integers have no width, and cover the smallest and the
largest numbers, shifts by the width and halves with a carry.
[numbers.lyr](numbers.lyr) computes each row with the code that the
interpreter uses. As a control the suite changes one result, and the
program has to name that row.

An answer that is a result or a trap also has to come from WebAssembly. The
suite compiles the module and runs it in the
[engine of the Wasm suite](../wasm/README.md#execution-in-the-reference-engine),
which shares no code with Coda. A line may have a fifth part for what this
way answers instead:

| Fifth part | Meaning |
| --- | --- |
| `limit` | The run is too long or too deep for the engine |
| `unsupported ...` | The compiler prints this line |

[rows.lyr](rows.lyr) turns the table of numbers into a module, with
[rows.txt](rows.txt) as its form. Its function `main` computes every row and
compares the results itself. So the interpreter and the compiled code are
held to the results of Python too. The module `numbers` has the table, and
`wrong` has the table with one wrong result, which `main` has to name.

## Generated modules

[grow.lyr](grow.lyr) writes a random module and a request for it. It takes a
kind and a seed, and the same two always give the same module. Every run
of such a module ends, since each block that a loop can come back to takes
one from a budget. The interpreter and the compiled code have to agree on
40 modules of each kind.

| Kind | Loops |
| --- | --- |
| `tame` | Each has one entry, so the compiler has to support the module |
| `wild` | An edge may lead to any segment, so some modules are unsupported |

To look for faults with more seeds, build `grow`, `run`, `compile` and
`engine` as the suite does and repeat its steps. A seed that shows a fault
becomes a module with a line in runs.txt, after it has been cut down.
