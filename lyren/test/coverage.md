# Branch coverage

[Tests](README.md)

`lyr test --coverage TARGET...` runs suites in [S0](README.md) or in
[Lyren](#lyren) and shows which branches of the code under test none of
them took. Run the examples from `tests/coverage`, the workspace for the
[report tests](../../tests/coverage/transcript.txt). The first example checks
[store/table.lyr](../../tests/coverage/store/table.lyr) and
[store/inner/parity.lyr](../../tests/coverage/store/inner/parity.lyr).

```text
$ lyr test --coverage //store:spec //store:more //store/inner:spec
== //store:spec
ok keeps an even width
1 passed
== //store:more
ok takes the lower bound
1 passed
== //store/inner:spec
ok names an odd number
1 passed
missed function opposite store/inner/parity.lyr:13:11
missed branch width store/table.lyr:12:7
missed branch clamp store/table.lyr:18:5
file 2 of 4 store/inner/parity.lyr
file 3 of 5 store/table.lyr
functions 3 of 4 (75%)
branches 5 of 9 (55%)
targets: 3 passed
```

One report covers all targets of the command, so a branch counts as taken when one suite
takes it. The number of [lanes](README.md#several-targets) does not change it. The exit
status is that of the suites: a low number is no failure.

## What a branch is

A branch is a case of a `match` or a clause of a function that has at least one other
case or clause beside it. It is taken when its body starts, so a guard that is false
takes nothing. S0 has no other way to branch: there is no `if`, and it has no operators
that skip a side. [shapes.lyr](../../tests/coverage/shapes.lyr) has each form.

- `missed branch NAME FILE:LINE:COLUMN` names a case in the function NAME by the place
  of its bar. A case within one that nobody took is not named again, though it counts.
- `missed function NAME FILE:LINE:COLUMN` names a function that no suite called. Its
  branches are not named, though they count.
- `file N of M PATH` counts the branches of a file. One whose functions decide nothing
  has 0 of 0.

## Which files count

A label suite counts the files of its own package and of the
[packages below it](../build/packages.md), without the suite itself. If the package has
no other file in the suite, the files count that the suite imports. A file suite has no
libraries, so it counts its own functions, but never the cases of `env.test`. The other
files of a suite have probes too and no line in the report. A file that no suite of the
command links does not appear, so it is missing from the numbers.

A Lyren library never counts for a suite in S0. The suite runs what
[next_module](../modules/README.md) wrote for it, and that has other branches than the
source. Give the library a suite in [its own dialect](#lyren), as
[cmp](../std/order/.config.lyr) has one.

## Lyren

A suite of [`env.std.testing`](../std/testing.md) gives the same report, also next to
suites in S0. [shelf](../../tests/coverage/branches/shelf/) has two for one package:

```text
$ lyr test --coverage //branches:spec //branches:more
== //branches:spec
ok keeps an even width
1 passed
== //branches:more
ok takes the lower bound
1 passed
missed branch of branches/shelf/inner/parity.lyr:11:5
missed branch width branches/shelf/shelf.lyr:17:7
missed branch clamp branches/shelf/shelf.lyr:22:3
file 1 of 2 branches/shelf/inner/parity.lyr
file 3 of 5 branches/shelf/shelf.lyr
functions 3 of 3 (100%)
branches 4 of 7 (57%)
targets: 2 passed
```

- **Branches** are also the clauses of a handler and of a function without a name. An
  `&&` or `||` is none, though it can skip its right side.
  [shapes.lyr](../../tests/coverage/branches/shapes.lyr) has each form.
- **The files that count** are those of the package of a label and of the ones below it.
  For a file they are the modules in its directory and below. If there are none, those
  count that the suite imports itself, and else the suite. The library that comes with
  `lyr` and `main` never count.
- The checker erases a [refinement predicate](../elaborate/refinements.md).
  Neither coverage nor mutation testing counts its clauses. A function declared with
  the name `refine` still counts.
- **The suite is the native program** of `lyr test` with a counter at each clause. So its
  tests read the same files and the same standard input, and they have the same clocks,
  tasks and processes. [host.lyr](../../tests/coverage/branches/host.lyr) has one of each.
- **The evaluator** runs only a suite without a native program, such as
  [refused.lyr](../../tests/coverage/branches/refused.lyr). Its
  [limits](../interpret/README.md#limits-and-cost) hold then: 2,000,000 steps, 120 nested
  evaluations and no [host](../std/modules.md). If the suite needs more, the report has
  what ran up to there, a row says what was missing, and the command fails. The row for an
  operation of the host also says why there is no native program.

## Other tools

`--lcov FILE` also writes the facts in the format of lcov, which editors and services for
coverage read. `genhtml FILE` makes pages from it. A line counts as taken when a function
or a case that starts there is.

## How it works

For a suite in S0, [arms.lyr](../compiler/inspect/arms.lyr) finds the cases in the
[expanded suite](README.md#expansion) and puts a probe in front of each body. C0 compiles
that, and [cover](../compiler/inspect/cover/main.lyr) turns the probes of the image into
calls of a routine that writes each case once. [coverage](../compiler/inspect/coverage/main.lyr)
joins what the suites wrote. All suites of the standard library together take about a
second.

In Lyren the source stays as it is, and the compiler puts the calls into the
program. The body of each clause begins with one. It writes the place of the body in the
source to stream 99, but only when the program comes there for the first time. From then on
it costs one load: a loop of 300,000,000 turns with two clauses each takes 554 ms under
`lyr test` and 623 ms here on an Apple M-series processor. The direct compiler has the calls
of [coda/covered.lyr](../coda/covered.lyr), and the generator, which takes what that one
refuses, those of [generate/covered.lyr](../generate/covered.lyr).
[covered_runs.lyr](../cli/covered_runs.lyr) opens the stream and runs the program. It adds
the clauses that ran [at build time](../interpret/stages.md), which the evaluator knows. Then
[next_arms.lyr](../compiler/inspect/next_arms.lyr) finds the clauses in the tree of the
parser and compares them with these places.

- An error of the compiler is shown for the suite without probes.
- A suite that stops with a trap reports what it took up to there.
- Under `LYREN_TEST_CASE` the report has what the chosen cases take. A suite in the full
  dialect is refused then.

## Limits

- A file suite in S0 that imports is refused, so give its label.
- An expanded suite in S0 has at most 16,384 cases. The probes take fuel and space, so a suite
  close to another [limit](../build/README.md#limits-of-a-target) can fail only here. One
  that asks for 15 MiB of memory has 16 KiB less.
- A program in Lyren must leave stream 99 alone. It would get that number only
  for its 97th open file.
- A case that is taken says nothing about what the suite expects of it.
