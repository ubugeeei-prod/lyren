# Tests

This page is about suites in [S0](../.x/spec/s0/README.md). A file in the
[full dialect](../build/commands.md#tests) is a suite with
[env.std.testing](../std/testing.md). `lyr test` takes files of both, and so do
[branch coverage](#branch-coverage) and [mutation tests](#mutation-tests).

The [reader](reader/reader.lyr) uses the full dialect to find the source mark,
memory request and comparison import, classify steps and check trailing text.
For each expectation it returns the byte offsets of `expect`, both operands and
the separator. [The expander](suite.lyr) shares the spellings of `| it "`,
`expect ` and ` to_be ` across all steps. It uses their lengths to find the
opening quote and operands without allocating new strings for each line.
It reports the column and emits S0 for [the runtime](test_runtime.lyr).
Build the reader with its imports using `lyr build //test:assertions`.

[example-suite.lyr](../../tests/example-suite.lyr) shows a complete suite.
Put ordinary S0 helpers before one env.test block. Keep the explicit
comparison import immediately after the opening line. Start each case
with a nonempty quoted ASCII title of at most 255 bytes without escapes.
Give it one or more assertion lines. Blank lines and whole-line comments
between cases and assertions are allowed. A suite that needs more than one MiB
[asks for its memory](../.x/spec/s0/README.md#memory) at the top of the file.

```lyren
env.test (
  let env.test.(expect, to_be);

  | it "should add"
    | expect (1 + 2) to_be 3
    | expect (2 + 2) to_be 4
)
```

Run a file with `lyr test FILE`, or a declared suite target with
`lyr test //PACKAGE:NAME`. This suite prints

```
ok should add
1 passed
```

Every case runs, even after an earlier one failed. A passing case prints
one ok line. A failing case prints FAIL and its title once, then a line
for each failed expectation: the file, the one-based line and column of
its expect, the expected value and the actual value. The totals come
last. With `(2 + 3) to_be 4` on line 6 and a second case named wraps,
`lyr test sum.lyr` reports

```
FAIL should add
  sum.lyr:6:7  expected 4, actual 5
ok wraps
1 passed, 1 failed
```

A file suite can [import](../build/packages.md#one-file) from the members of
the workspace. It names FILE as given, or the absolute path that a test task
reads. A label suite names its source relative to its package, as in
`spec.lyr:295:7` for `//bootstrap:libraries`, and counts lines within that file even
though its libraries come first in the unit. After a failure the program
traps once the totals are out. lyr passes the report through to stdout
unchanged and exits with status 1. On stderr it adds `lyr: Test failed.`, or
the path of the program and its exit status for a native label.

## Several targets

`lyr test A B C` runs several files, labels or `.x` scopes at once, each in
a process of its own. `--jobs N` limits how many run at a time, from 1 to
64. The default is the number of processors that `nproc` or `getconf`
reports. A target listed twice runs once.

```
== sum.lyr
ok should add
ok should multiply
2 passed
== wrong.lyr
FAIL should add
  wrong.lyr:5:7  expected 4, actual 5
ok wraps
1 passed, 1 failed
lyr: Test failed.
FAIL wrong.lyr
targets: 1 passed, 1 failed
```

Each target's output is written whole and in the order of the arguments,
so N never changes it. `==` names the target. Its stdout and stderr both
follow on stdout, so a message stays below the target that it is about.
The end names each failed target again and counts the targets. lyr exits with status 1 if any failed, also when one
does not compile or a signal stops it. An unknown label or option fails
before any target runs.

One target alone prints only its own report, as above. The
[lanes](../cli/lanes.lyr) follow those of the
[native suites](../../tests/compiler/lanes.lyr). `lyr build` without a label
and [the steps of `lyr task`](../build/README.md#native-workspace-driver) use
them too. The CLI harness replays
[a transcript](../../tests/lanes/transcript.txt) of both forms.

## Selected cases

Set `LYREN_TEST_CASE` to run only the cases whose titles contain its text.
`LYREN_TEST_CASE=wraps lyr test sum.lyr` prints

```
ok wraps
1 passed, 1 filtered out
```

A filtered case prints nothing and evaluates none of its expressions.
A filter that selects no case fails with `0 passed, 2 filtered out`, so
a misspelled title cannot pass unnoticed. lyr gives the text to every
test program on stdin, a binary included. The suite runtime reads all
of stdin as the filter and stops before the first case when it exceeds
255 bytes, the longest title. At that limit a filter can only match a
whole title, including its last byte. With several targets each one needs
a selected case.

The bootstrap accepts u32 expressions separated by a space, to_be and a
space. Evaluation is left to right and each expression runs once.
Names beginning with suite_ and main are reserved for generated code.
The runtime is a module of its own, so a helper may take any other name.

## Function entries

`lyr test --profile` also counts how often each suite entered its functions.
[entries.lyr](../../tests/lanes/entries.lyr) has a wrong expectation on
line 24, and `lyr test --profile entries.lyr` reports

```
ok calls itself
FAIL loops
  entries.lyr:24:7  expected 14, actual 15
1 passed, 1 failed
entries 16
runner 67
hot 15 of 16 fib entries.lyr:5:5
hot 1 of 16 suite entries.lyr:10:5
```

The suite's own report comes first, then the counts, of a failed run too.
`entries` counts the functions that the suite and its libraries declare,
and `runner` those that the suite runtime and the translator add. Only the
name tells them apart, so main and the names that start with `suite_` count
as the runner's in a library, too. Each `hot` line gives a function's
entries out of the first number and the place of its name. The ten
functions entered most often have one. A file suite names FILE as given.
A label suite names each file from the workspace root, as in
`lyren/std/mem/rc.lyr:279:5` for `//std/mem:spec`, since its libraries can come
from other packages. A library in the full dialect is in the suite as
[next_module](../modules/README.md) wrote it, so its functions have the names there,
such as `digit_at74`, and the places of their declarations in the source. A function
that next_module added has the start of the file. A call that C0 replaces by a
[copy of the function](../bootstrap/c0/core/calling-convention.md#copies-of-small-functions)
is no entry. A file suite that imports is refused here, so give its
label.

These are exact counts, not times. A loop in tail position counts one
entry, as the [entry traces](../compiler/inspect/README.md#entry-traces)
explain. The exit status is that of the suite. The profile runs an
instrumented B0 image even when the dev profile is native, builds no
product and takes more fuel, so a suite close to a limit can trap only
here. A run that writes more than 4 MiB with its trace is refused with
`run limit`. `origins` refuses a suite with more than 512 functions or more
than 4,096 bytes of names, the libraries and the runner included.

`lyr test --profile //bootstrap:spec` shows [the work of the compiler
itself](../bootstrap/c0/core/README.md#counting-the-compilers-work).

`LYREN_TEST_CASE` selects cases as above, which profiles one case. Several
targets run in lanes, each with counts of its own. The option comes before
the first target. After a label `--profile NAME` chooses a build profile in
`lyr build`, so `lyr test //app:main --profile b0` stays an error. A binary
target is refused, and [`lyr profile FILE`](../compiler/inspect/README.md#session)
counts the entries of a program.

## Branch coverage

`lyr test --coverage TARGET...` reports the branches of the code under test that no suite
took, one report for all targets, and `--lcov FILE` writes the same for other tools. See
[branch coverage](coverage.md). The [transcript](../../tests/coverage/transcript.txt) shows
its reports.

## Mutation tests

`lyr test --mutate TARGET...` changes the code under test in one place after the other,
runs the suites for each change and lists the changes that none of them noticed. Such a
place has a branch that is taken and a result that no case looks at. See
[mutation tests](mutation.md).

## Expansion

Compile what `bash .x/join.sh lyren/test/suite.lyr` prints and feed the
program the test source. On failure discard partial
output and read the last T1 diagnostic for the source line. On success put
test_runtime.lyr, the header `let env.module := env.deps.test.test_runtime`
and LF before the generated S0, then compile and run with empty input. The
generated main starts the run. suite_step is a
table with one arm per step, which opens a case, checks one expectation
or closes the case. A loop calls it with indexes from 0 and calls
itself in tail position, so a long suite does not deepen the native
call stack. suite.lyr takes 1,000,000 bytes, which hold the sources of the
libraries with their comments. The
[limits of a target](../build/README.md#limits-of-a-target) apply to the
expanded program. Type errors refer to the expanded source.

The input may end with a mark, a line that starts with byte 1: the path
to report, then optionally the input lines on which the suite's own file
starts and on which its module starts, each behind a tab. lyr appends
`LF, 1, FILE` to a file suite. In mode T the
[interface linker](../build/interfaces.lyr) appends the last unit's
package-relative path and these lines. The translator escapes the path into
a string literal and removes the mark before it reads the suite. It imports
the runtime at the start of the module. The import ends at its first blank
line and the source around it up to env.test is unchanged, which is how
`--profile` finds the line of a function. T1 lines still count from the start
of the input, which for a label suite includes its libraries. A mark that names
a line behind the start of the suite is a T1. Without a mark the report gives
LINE:COLUMN alone.

An invalid title, including one with a non-ASCII byte, is reported as T1
at its line in the suite before generated code is compiled. Type errors in
the expanded source keep their generated-source locations.

A hand-written program can join the runtime and check its own steps
with suite_ok and suite_eq, as the [document programs](../document/tests/)
does. suite_eq traps at the first mismatch.
