# Tests

[example-suite.lr](../../tests/example-suite.lr) shows a complete suite.
Put ordinary S0 helpers before one env.test block. Keep the explicit
comparison import immediately after the opening line. Start each case
with a nonempty quoted ASCII title of at most 255 bytes without escapes.
Give it one or more assertion lines. Blank lines and whole-line comments
between cases and assertions are allowed.

```lr
env.test (
  let env.test.(expect, to_be);

  | it "should add"
    | expect (1 + 2) to_be 3
    | expect (2 + 2) to_be 4
)
```

Run a file with `lr test FILE`, or a declared suite target with
`lr test //PACKAGE:NAME`. This suite prints

```
ok should add
1 passed
```

Every case runs, even after an earlier one failed. A passing case prints
one ok line. A failing case prints FAIL and its title once, then a line
for each failed expectation: the file, the one-based line and column of
its expect, the expected value and the actual value. The totals come
last. With `(2 + 3) to_be 4` on line 6 and a second case named wraps,
`lr test sum.lr` reports

```
FAIL should add
  sum.lr:6:7  expected 4, actual 5
ok wraps
1 passed, 1 failed
```

A file suite names FILE as given, or the absolute path that a test task
reads. A label suite names its source relative to its package, as in
`spec.lr:295:7` for `//std:spec`, and counts lines within that file even
though its libraries come first in the unit. After a failure the program
traps once the totals are out. lr passes the report through to stdout
unchanged and exits with status 1. On stderr it adds `lr: Test failed.`
for a B0 suite, or the program path and its exit status for a native
one.

Set `LR_TEST_CASE` to run only the cases whose titles contain its text.
`LR_TEST_CASE=wraps lr test sum.lr` prints

```
ok wraps
1 passed, 1 filtered out
```

A filtered case prints nothing and evaluates none of its expressions.
A filter that selects no case fails with `0 passed, 2 filtered out`, so
a misspelled title cannot pass unnoticed. lr gives the text to every
test program on stdin, a binary included. The suite runtime reads all
of stdin as the filter and stops before the first case when it exceeds
255 bytes, the longest title.

An expectation is two expressions separated by a space, to_be and a
space. Each is a u32, a bool or bytes, chosen by its static type through
the overloads of suite_value. Bytes compare by content and print as a
quoted S0 literal with `\n`, `\t`, `\r`, `\"`, `\\` and `\x` escapes,
so a failure shows a string the way a suite would spell it:

```
FAIL compares text
  text.lr:5:7  expected "a\tb", actual "a b"
```

Values of different types never compare equal, so `expect 7 to_be "7"`
fails with `expected "7", actual 7`. Any other type is a C0 error in the
expanded unit. Evaluation is left to right and each expression runs once.
Names beginning with suite_ and main are reserved for generated code.
The runtime uses no other names, not even for inputs and locals, so a
helper may take any other name.

## Expansion

Compile suite.lr and feed it the test source. On failure discard partial
output and read the last T1 diagnostic for the source line. On success
prepend test_runtime.lr and LF to the generated S0, then compile and
run with empty input. The generated main starts the run. suite_step is a
table with one arm per step, which opens a case, checks one expectation
or closes the case. A loop calls it with indexes from 0 and calls
itself in tail position, so a long suite does not deepen the native
call stack. The normal C0 source, token and instruction limits apply to
the expanded program. Type errors refer to the expanded source.

The input may end with a mark, a line that starts with byte 1: the path
to report, then optionally a tab and the input line on which the
suite's own file starts. lr appends `LF, 1, FILE` to a file suite. In
mode T the [interface linker](../build/interfaces.lr) appends the last
unit's package-relative path and its first line. The translator escapes
the path into a string literal and removes the mark before it reads the
suite. T1 lines still count from the start of the input, which for a
label suite includes its libraries. Without a mark the report gives
LINE:COLUMN alone.

A hand-written program can join the runtime and check its own steps
with suite_ok and suite_eq, as the [document replay](../../tests/compiler/document/)
does. suite_eq traps at the first mismatch.

## Model fixtures

Combine model.lr with a consumer and compile as S0 revision 3. Call
read_line with a reusable 196608-byte arena and offset 1. Zero means
EOF. A positive result is the object offset until the next read.
The first byte at each offset identifies the kind. The side table
records the exclusive end of each parsed value.

This reader accepts one object per line, nested objects and arrays,
plain printable ASCII strings without escapes, booleans and unsigned
decimal u32 integers. It rejects duplicate keys, unsupported JSON,
more than 16 container levels with scalar leaves, and lines longer
than 65533 bytes excluding LF. Invalid records trap before delivery.
