# Mutation tests

[Tests](README.md)

`lyr test --mutate TARGET...` finds out what suites in [S0](README.md) or in the
[full dialect](#the-full-dialect) notice. It changes the code under test in one place, runs
the suites and takes the change back, for one place after the other. A change that every suite passes *survived*: either no case looks at what
that place gives, or the change makes no difference. [Branch coverage](coverage.md) shows
what the suites run, and this shows what they check. Take
[the package store](../../tests/coverage/store/):

```text
$ lyr test --mutate //store:spec //store:more //store/inner:spec
== //store:spec
ok keeps an even width
1 passed
== //store:more
ok takes the lower bound
1 passed
== //store/inner:spec
ok names an odd number
1 passed
survived clamp store/table.lyr:16:16 < becomes <=
survived clamp store/table.lyr:17:14 condition becomes false
survived clamp store/table.lyr:17:19 < becomes <=
file 3 of 3 store/inner/parity.lyr
file 3 of 8 store/table.lyr
survived 3
untaken 2
mutants 6 of 11 (54%)
targets: 3 passed
```

The second survivor shows a gap: no suite asks `clamp` for a number above the upper bound.
The other two make no difference, since a number at a bound is that bound.

Each suite has to pass as it is. Then the report covers all targets of the command: a
change counts as noticed when one suite notices it. The exit status is that of the suites
without a change, so a survivor is no failure.

## The report

- `survived NAME FILE:LINE:COLUMN CHANGE` names a change that no suite noticed, by the
  function and the place where the changed text starts. The rows of a file are together.
- `file N of M PATH` counts the changes in a file that a suite noticed. The
  [files that count](coverage.md#which-files-count) are those of the coverage.
- `endless N` counts changes with which a run came to no end. They are noticed.
- `untaken N` counts changes in branches that no suite takes. They count as not noticed,
  but have no row, since `--coverage` names their branches.
- `unclear N` counts changes of a suite in the full dialect that neither the evaluator nor
  a [native program](#the-full-dialect) could decide. They are left out of `file` and
  `mutants`.
- `rejected N` counts changes that do not compile. They are left out in the same way.
- `mutants N of M` has the sums of the files.

A survivor is a question, not an error. Read the place, and then add a case that fails
with the change, or leave it if the change makes no difference. In
[cmp.lyr](../std/cmp/cmp.lyr) `larger` takes the second of two words if the first is less.
It gives the same with `<=`, so that change survives any suite.

## What it changes

| Place | Change |
| --- | --- |
| `a + b`, `a - b` | the other sign |
| `a * b`, `a / b` | the other sign |
| `a % b` | `a / b` |
| `a < b` | `a <= b` |
| `a = b` | `a < b` |
| a number, also in a pattern | the next one |
| `true`, `false` | the other one, apart from patterns and `match true` |
| a condition after `when` or of a match on `true` and `false` | `true` and `false` |
| `let _ := step` | nothing happens |

[changes.lyr](../../tests/coverage/changes.lyr) has each of them. A row says
`1 becomes 2`, `< becomes <=`, `condition becomes true` or `step left out`.

## The full dialect

A suite of [`env.std.testing`](../std/next/testing.md) gives the same report. The
[files that count](coverage.md#the-full-dialect) are those of its coverage. It has more
kinds of changes, and [full/changes.lyr](../../tests/coverage/full/changes.lyr) has most of
them:

| Place | Change |
| --- | --- |
| `a + b`, `a - b` | the other sign |
| `a * b` | `a + b` |
| `div a b`, `mod a b`, `quot a b`, `rem a b` | the other one of the pair |
| `a < b`, `a <= b`, `a > b`, `a >= b` | with or without equality |
| `a = b` | not equal |
| `a && b`, `a \|\| b` | the other one |
| `a & b`, `a \| b`, `a ^ b`, `a << b`, `a >> b` | another one of them |
| `-a`, `!a` | the operator is left out |
| a number, `true` or `false`, a condition | as in S0 |
| a step before `;` whose value nobody takes | nothing happens |

The [evaluator](../interpret/README.md) runs every change. A run is `endless` when it takes
2,000,000 steps and the suite without a change took less than half of them.

With a wrong sign a recursion often gets deeper instead of longer, and then it comes to
the limit of 120 nested evaluations. A program that ends can do that too, and a longer
suite can come to the limit on steps. Such a change runs once more, as the
[native program](../generate/program.md) that `lyr test` alone would start:

- It survives if that program ends with 0, and every other end is a case that noticed it.
  A full call stack is one, since `lyr test` alone fails with it too.
- It is `endless` if the program spends a budget of 100 billion
  [records](../bootstrap/b0/README.md), which takes about a second. The suite without a
  change has to pass with half of them.
- It stays `unclear` if no native program can be built, or if the program may ask the
  [host](../std/next/host.md) for something or wait for a time. Nobody has read what a
  changed program would write to a file, so it never starts. This holds for all of a
  suite that has such an operation in its reach, even where no case comes to it.

[full/limits.lyr](../../tests/coverage/full/limits.lyr) has a change of each kind, and
[full/asks.lyr](../../tests/coverage/full/asks.lyr) a suite that could write a file.

## How it works

For a suite in S0, [mutants.lyr](../compiler/inspect/mutants.lyr) lists the changes of the
[expanded suite](README.md#expansion) by the tokens and arms that it already finds for
the coverage, and [mutation.lyr](../compiler/inspect/mutation.lyr) chooses those that are
worth a run: they lie in a file that counts, in an arm that this suite takes, and no
earlier suite noticed them. A compilation takes longer than most runs, so up to 64 changes
share a program, where [switches.lyr](../compiler/inspect/switches.lyr) puts each of them
behind a switch. The input of the program starts with the number of the change. The run
without a change has to pass there too. A change that no switch can say has a program of
its own, and so has each change of a group that C0 refuses. The programs of a long suite
go through [Coda](../../coda/README.md) on Linux, which takes longer to make them and
saves more than that. `--jobs N` says how many of these groups go on at once, and does not
change the report. [groups.lyr](../../tests/coverage/groups.lyr) has changes that stand
inside of each other or have no switch.

For the full dialect [next_changes.lyr](../compiler/inspect/next_changes.lyr) lists the
changes of the joined source, and the driver runs the checks and the evaluator again for
each. Then [native_changes.lyr](../cli/native_changes.lyr) decides those that the
evaluator could not.

- A run in S0 ends at the first expectation that fails.
- A function in S0 that calls itself, or one above it, takes a turn each time it starts. A
  run is endless when it takes more than twice as many turns as the suite without a
  change, and a million on top. Every loop of S0 takes turns, so this does not depend on
  the machine.

A change costs a run of the suite and its share of a compilation. In the full dialect it
has a compilation of its own, and one that needs a native program takes 30 ms more.
`//std/compress:spec` with its 549 changes takes 3 seconds on four processors. All 54
suites of this repository with 19,776 changes take 66 seconds there, most of it for the
long suites of `std/regex`. See the [measurements](../../.x/bench/performance.md#changed-suites--2026-12-26)
for what sharing a program saves.

## Limits

- The limits of the [coverage](coverage.md#limits) hold here too.
- Texts, and constants outside of functions, are not changed.
- An S0 suite that writes or reads does so for each change. It has no other effects.
- Under `LYREN_TEST_CASE` only the chosen cases of S0 suites run.
- A command takes at most 65,536 changes.
- If the run of a change fails for another reason, for example because no memory is left,
  there is no report. The command ends with 1 and the messages of that run.
