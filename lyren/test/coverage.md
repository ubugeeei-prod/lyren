# Branch coverage

[Tests](README.md)

`lyr test --coverage TARGET...` runs [suites in S0](README.md) and shows which branches
of the code under test none of them took. Take [the package store](../../tests/coverage/store/):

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
missed function opposite store/inner/parity.lyr:11:14
missed branch width store/table.lyr:11:7
missed branch clamp store/table.lyr:17:5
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

## Other tools

`--lcov FILE` also writes the facts in the format of lcov, which editors and services for
coverage read. `genhtml FILE` makes pages from it. A line counts as taken when a function
or a case that starts there is.

## How it works

[arms.lyr](../compiler/inspect/arms.lyr) finds the cases in the
[expanded suite](README.md#expansion) and puts a probe in front of each body. C0 compiles
that, and [cover.lyr](../compiler/inspect/cover.lyr) turns the probes of the image into
calls of a routine that writes each case once. [coverage.lyr](../compiler/inspect/coverage.lyr)
joins what the suites wrote. All suites of the standard library together take about a
second.

- An error of the compiler is shown for the suite without probes.
- A suite that stops with a trap reports what it took up to there.
- Under `LYREN_TEST_CASE` the report has what the chosen cases take.

## Limits

- Suites of [`env.std.testing`](../std/next/testing.md) in the full dialect are refused.
- A file suite that imports is refused, so give its label.
- An expanded suite has at most 16,384 cases. The probes take fuel and space, so a suite
  close to another [limit](../build/README.md#limits-of-a-target) can fail only here. One
  that asks for 15 MiB of memory has 16 KiB less.
- A case that is taken says nothing about what the suite expects of it.
