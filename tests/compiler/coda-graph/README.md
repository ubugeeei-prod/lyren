# Verifying Wire v1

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

A refusal tells little unless the same module without the fault is valid,
so each module has a line of its own with `-`. To see whether the suite
notices a wrong rule, change one in [check.lr](../../../coda/graph/check.lr)
or [flow.lr](../../../coda/graph/flow.lr) and run it again. A line has to
fail.
