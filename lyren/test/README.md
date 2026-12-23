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
for each failed expectation: the one-based line and column of its
expect, the expected value and the actual value. The totals come last.
With `(2 + 3) to_be 4` on line 6 and a second case named wraps, the
report is

```
FAIL should add
  6:7  expected 4, actual 5
ok wraps
1 passed, 1 failed
```

After a failure the program traps once the totals are out. lr passes
the report through to stdout unchanged and exits with status 1. On
stderr it adds `lr: Test failed.` for a B0 suite, or the program path
and its exit status for a native one. Lines count from the start of the
translator's input. A label suite's input starts with its library
sources, so its lines number the joined unit rather than the suite's
own file.

The bootstrap accepts u32 expressions separated by a space, to_be and a
space. Evaluation is left to right and each expression runs once.
Names beginning with suite_ and main are reserved for generated code.
The runtime uses no other names, not even for inputs and locals, so a
helper may take any other name.

## Expansion

Compile suite.lr and feed it the test source. On failure discard partial
output and read the last T1 diagnostic for the source line. On success
prepend test_runtime.lr and LF to the generated S0, then compile and
run with empty input. The generated suite_step is a table with one arm
per step, which opens a case, checks one expectation or closes the case.
A loop calls it with indexes from 0 and calls itself in tail position,
so a long suite does not deepen the native call stack. The normal C0
source, token and instruction limits apply to the expanded program.
Type errors refer to the expanded source.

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
