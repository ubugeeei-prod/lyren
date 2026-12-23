# Tests

[example-suite.lr](../../tests/example-suite.lr) shows a complete suite.
Put ordinary S0 helpers before one env.test block. Keep the explicit
comparison import immediately after the opening line. Start each case
with a nonempty quoted ASCII title without escapes. Give it one or more
assertion lines. Blank lines and whole-line comments between cases and
assertions are allowed.

```lr
env.test (
  let env.test.(expect, to_be);

  | it "should add"
    | expect (1 + 2) to_be 3
    | expect (2 + 2) to_be 4
)
```

The bootstrap accepts u32 expressions separated by a space, to_be and a
space. Evaluation is left to right and each expression runs once.
The comparison helper prints the first mismatch with the case title,
one-based source line and observed values before trapping. A complete
case prints one ok line. Names beginning with suite_ and main are
reserved for generated code. The runtime uses no other names, not even
for inputs and locals, so a helper may take any other name.

Compile suite.lr and feed it the test source. On failure discard partial
output and read the last T1 diagnostic for the source line. On success
prepend test_runtime.lr and LF to the generated S0, then compile and
run with empty input. The normal C0 source and frame limits apply to the
expanded program. Type errors refer to the expanded source.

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
