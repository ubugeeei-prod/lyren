# Native literal adapter

The adapter reads one JSON request and emits one JSON object with LF.
It inspects the decoded source only. It recognizes byte wrapping, byte
escapes and forbidden text escapes, Unicode scalar escapes, integer bounds, signed division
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
cat "$c"/{layout,lexer,modules,image,signatures,expressions,variants,emit,clauses}.lr "$n/process_entry.lr" | "$work/c0" | "$seed" > "$work/bind"
cat "$n"/{linux_x64,linux_process}.lr | "$work/c0" | "$seed" > "$work/link"
"$work/c0" < lyren/build/native/bind_input.lr | "$seed" > "$work/trim"
chmod 700 "$work/bind" "$work/link" "$work/trim"
cat "$n"/{process,host_process}.lr lyren/build/native/host.lr \
  lyren/lsp/{common,json}.lr .x/audit.lr tests/corpus/{compare,request,verify}.lr \
  lyren/.x/runner/legacy/{cases,ids,rows}.lr tests/corpus/run.lr |
  "$work/trim" | "$work/bind" | "$work/link" > "$work/runner"
chmod 700 "$work/runner"
"$work/runner" "$work" --verify
```

C0 reads at most 122,879 bytes, so the
[input filter](../../lyren/build/native/bind_input.lr) first drops the
unit's indentation and whole-line comments. Every line break stays, so
C0's diagnostics still name the right lines.

Every run first writes `$work/rows`: the manifest, then the rows of the
[legacy cases](../../lyren/.x/runner/legacy/README.md) that left it,
whose decoded sources it writes beside them. The audit, the policies and
the adapter read those rows. `--rows` stops after checking them.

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

## Compiler adapter

[compiler.lr](compiler.lr) answers check observations with one of two
pipelines. Every other observation and every scenario, whose setup is
prose, returns unsupported. Report the two pipelines separately.

`compiler dependent LR DIR` checks expression and module fragments with
`lr --ai check --dependent`. Exit 0 is acceptance. Exit 1 is a
rejection unless the first diagnostic is E30 or E31, which are syntax
errors, or E32, an unknown name. Those, a crash and a timeout count as
unsupported, so a missing feature never passes a negative case. A
rejection still does not show its reason. `0b102` and `42u32` pass
because lr reads a second argument (E36), not because it checks the
literal.

`compiler next DIR` checks modules with `DIR/next-parse`,
`DIR/next-groups`, `DIR/next-check` and `DIR/next-settle`, built as in the
[literal probe](#next-dialect-literal-probe) and the group filter of the
[next checker](../../lyren/elaborate/README.md#recursive-groups). The
parse filter writes the image, the group filter must accept it, the
checker writes a checked image, and the settling filter gives the verdict. Only `accepted` and `rejected` count. A
recovered tree, which includes every legacy `let x = e`, a missing
feature and a limit are unsupported. Expressions are unsupported.

```
n=lyren/compiler/backends/native
cat "$n"/{process,host_process}.lr lyren/build/native/host.lr \
  lyren/lsp/{common,json}.lr tests/corpus/compiler.lr |
  "$work/bind" | "$work/link" > "$work/compiler"
chmod 700 "$work/compiler"
"$work/runner" "$work" --adapter "$work/compiler" dependent "$work/lr" "$work"
"$work/runner" "$work" --adapter "$work/compiler" next "$work"
```

## Next-dialect literal probe

Run this from the repository root in Bash after building `$work/c0` as
[above](#native-conformance-runner). This directly exercises the
[next checker](../../lyren/elaborate/). No corpus adapter is involved.

```bash
seed=lyren/bootstrap/b0/mlir/linux0.static
"$work/c0" < lyren/build/native/bind_input.lr | "$seed" > "$work/trim"
c=lyren/bootstrap/c0/core
cat "$c"/{layout_wide,lexer,modules,image,signatures,expressions,variants,emit,clauses}.lr \
  "$c/b0_entry.lr" | "$work/c0" | "$seed" > "$work/c0_wide"
chmod 700 "$work/trim" "$work/c0_wide"
cat lyren/syntax/{arena,tokens,lexer,expressions,groups,clauses,integers}.lr lyren/elaborate/parse.lr |
  "$work/trim" | "$work/c0" | "$seed" > "$work/parse"
e=lyren/elaborate
cat lyren/syntax/arena.lr "$e"/{tree,arena,words,print,types,nodes,masks}.lr \
  "$e"/{unify,candidates,literals,scope,ownership,effects,expressions}.lr \
  "$e"/{operators,guards,forms,declarations,records,sums,variants,main}.lr |
  "$work/trim" | "$work/c0_wide" | "$seed" > "$work/elaborate"
cat lyren/syntax/arena.lr "$e"/{tree,arena,words,print,types,nodes,masks}.lr \
  "$e"/{report,residues,escapes,coverage,external,settle}.lr |
  "$work/trim" | "$work/c0_wide" | "$seed" > "$work/settle"
chmod 700 "$work/parse" "$work/elaborate" "$work/settle"
for src in 'let s : str := "a"' 'let s : str := "\x41"' 'let s : string := "a"' 'let s : string := "\x41"' ; do
  printf 'I%s' "$src" | "$work/parse" > "$work/image"
  printf C | cat - "$work/image" | "$work/elaborate" > "$work/checked"
  printf C | cat - "$work/checked" "$work/image" | "$work/settle"
done
```

The target verdicts in order are accept, reject, accept, reject. The
checker prints `accepted`, `rejected literal@16`, `accepted` and
`rejected literal@19`. Check the paired controls before interpreting a
rejection as escape validation.
See [current handoff](../../.github/START_HERE.md#literal-checker-acceptance).
