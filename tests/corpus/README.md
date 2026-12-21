# Native literal adapter

The adapter reads one JSON request and emits one JSON object with LF.
It inspects the decoded source only. It recognizes byte wrapping, two
byte escapes, Unicode scalar escapes, integer bounds, signed division
and decimal floating-point bit queries. Unknown syntax and inputs above
4,096 bytes return unsupported. The document reader accepts up to
262,144 bytes, and the native execution budget still applies.

Build from the repository root using the native C0 and lowerer described
in [the bootstrap guide](../../lyren/bootstrap/c0/core/).

```
cat lyren/lsp/{common,json}.lr tests/corpus/{numbers,float,literals,adapter}.lr > "$work/adapter.lr"
"$work/c0" < "$work/adapter.lr" > "$work/adapter.b0"
"$seed" < "$work/adapter.b0" > "$work/literals"
chmod 700 "$work/literals"
printf '%s\n' '{"source_b64":"KHU4IDApICsgMQ=="}' | "$work/literals"
```

The sample asks for the successor of zero and returns an accepted value
of 1. The [process contract](../README.md) describes the other fields.

Integer operations use decimal digit arrays. Floating-point conversion
normalizes a decimal ratio, rounds to binary64 with ties to even, and
rounds that result to binary32 when requested. This preserves the
two conversions of the initial adapter. [Boundary tests](edges.lr)
include normal and subnormal numbers, ties, overflow, signed zero and
division errors. Replace adapter.lr with edges.lr and compare the
program output with [edges.jsonl](edges.jsonl) to run them separately.
