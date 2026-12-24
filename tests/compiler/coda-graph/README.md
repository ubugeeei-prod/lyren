# Verifying and running Wire v1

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

For the module `limit`, EDIT is a request to [limits.lr](limits.lr), which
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
notices a wrong rule, change one in [check.lr](../../../coda/graph/check.lr)
or [flow.lr](../../../coda/graph/flow.lr) and run it again. A line has to
fail.

## Runs

Each line of [runs.txt](runs.txt) is `NAME | MODULE | REQUEST | ANSWER`, a
[request](../../../coda/graph/README.md#run-a-module) to the interpreter and
the whole answer. The answers were worked out from the rules by hand,
including the fuel: `sum 5` takes two transitions before its loop, five in
each round and two after it.

[numbers.json](numbers.json) has 469 results of the operations. They come
from Python, whose integers have no width, and cover the smallest and the
largest numbers, shifts by the width and halves with a carry.
[numbers.lr](numbers.lr) computes each row with the code that the
interpreter uses. As a control the suite changes one result, and the
program has to name that row.
