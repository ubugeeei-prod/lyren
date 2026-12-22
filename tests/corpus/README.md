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

## Native conformance runner

Use Linux x86-64 and a fresh private directory. The runner uses the
repository root as its working directory. The commands below use Bash
brace expansion to list the source files in compilation order.

```
work=$(mktemp -d)
seed=lyren/bootstrap/b0/mlir/linux0.static
c=lyren/bootstrap/c0/core
n=lyren/compiler/backends/native
"$seed" < "$c/compiler.b0" > "$work/c0"
chmod 700 "$work/c0"
cat "$c"/{lexer,image,signatures,expressions,variants,emit,clauses}.lr "$n/process_entry.lr" | "$work/c0" | "$seed" > "$work/bind"
cat "$n"/{linux_x64,linux_process}.lr | "$work/c0" | "$seed" > "$work/link"
chmod 700 "$work/bind" "$work/link"
cat "$n"/{process,host_process}.lr lyren/build/native/host.lr \
  lyren/lsp/{common,json}.lr .x/audit.lr tests/corpus/{compare,request,verify,run}.lr |
  "$work/bind" | "$work/link" > "$work/runner"
chmod 700 "$work/runner"
"$work/runner" "$work" --verify
```

Build the adapter above in the same directory. Pass its absolute path
after `--adapter`. The runner uses GNU find, sha256sum and timeout in
/usr/bin. Each child receives an empty environment. Use a trusted adapter
and protect the scratch directory, which holds the latest request,
response and stderr. The time limit defaults to ten seconds per case.
Set `--timeout SECONDS` before the adapter command to override it.

Manifest records may use up to 4,096 bytes. The runner bounds each source
and response at 65,536 bytes. The [JSON reader](../../lyren/lsp/json.lr)
checks nesting, duplicate keys, UTF-8 and trailing input. Each reply is
decoded in a separate process so a malformed reply counts as a single
error. The [protocol](../README.md) describes filtering and exit codes.
