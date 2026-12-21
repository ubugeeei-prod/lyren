# Native document replay

The Linux bootstrap job runs [runner.lr](runner.lr) with the staged workspace
tools. It reuses a single executable slot across five programs. Each run
gets a fresh arena. The [library guide](../../../lyren/tooling/document/)
describes the snapshot API and Unicode limitations.

To reproduce on Apple silicon, use the [Darwin compiler and lowerer](../../../lyren/compiler/backends/native/darwin_arm64.md).
Concatenate the six library sources in the order given in the guide.
Append the inputs below, compile each unit and link a separate executable.
In this table, runtime means [test_runtime.lr](../../../lyren/tooling/test_runtime.lr)
and model means [model.lr](../../../lyren/tooling/model.lr).

| Program | Additional sources in order | Standard input |
| --- | --- | --- |
| Matrix | runtime, matrix.lr | Empty |
| Direct cases | runtime, checks.lr, cases.lr | Empty |
| Recorded lines | model, runtime, checks.lr, lines.lr | lines.jsonl |
| Limits | runtime, checks.lr, limits.lr | One byte per run, `d`, `l` or `s` |
| Formatter | filter.lr | UTF-8 document |

Each invocation must exit zero. A suite comparison failure prints a diagnostic
and traps. The matrix uses the exact input and insertion order from
[test.mjs](../../../lyren/tooling/test.mjs). The counts are pinned per input.

| Fixture | UTF-16 units | Valid boundaries | Edits |
| --- | ---: | ---: | ---: |
| Arithmetic | 24 | 25 | 200 |
| Greek name, emoji and CRLF | 21 | 20 | 160 |
| Unterminated string | 27 | 28 | 224 |
| Comment and array | 24 | 25 | 200 |
| Decomposed accent | 18 | 19 | 152 |
| Total | 114 | 117 | 936 |

The second fixture rejects offsets 10 and 13. All 117 other boundaries
receive eight insertions each. The harness checks token reconstruction
against the original prefix, insertion and suffix using independently
calculated byte offsets. A backward search checks line identities. A fresh
parse checks text, version, line spans, tokens, bindings and ordered holes.
Each result also gets a formatter fixed-point check and an inverse edit.

* [cases.lr](cases.lr) has nine groups covering the prototype assertions,
  the [hover range](../lsp/facts.lr), stale and invalid edits, nine malformed
  UTF-8 inputs on open and edit, version overflow, duplicate lines, alias
  rejection, reloads, binding keys, recovery and conservative formatting.
* [lines.lr](lines.lr) uses the existing model reader to check 16 explicit
  [records](lines.jsonl). Changing a token boundary, formatted byte, hole
  label or record count should fail.
* [limits.lr](limits.lr) uses separate processes to stay within the Mac
  backend's instruction budget. Mode `d` exercises 65,535 pending closers,
  `l` exercises 4,096 lines and overflow recovery, and `s` alternates
  4,096 edits between two small slots and checks collisions and ID overflow.

## Formatter replay

The [formatter probe](filter.lr) accepts up to 65,535 bytes and 24,576
lines. Invalid UTF-8 and capacity overflow must fail with empty stdout.
The runner checks all five existing [layout outputs](../tooling/layout/)
byte for byte and formats two assignments around a broken line.
The separate S0 layout tests still check the original input/output pairs.
