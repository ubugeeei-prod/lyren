# Conformance corpus

```sh
python3 -B tests/run.py --verify
node tests/literals.mjs --check
python3 -B tests/run.py --prefix F --adapter node tests/literals.mjs
```

Verification uses rustc with std to run [the Lyren finite model](reference.lr) through B0. It checks the manifest, input hashes, policy models and finite reference calculations. The second command runs the partial adapter across 1,077 boundary inputs. The third uses the process protocol for the 16 floating-point examples. No complete compiler adapter exists yet.

## Bootstrap and compiler checks

[bootstrap/b0](bootstrap/b0/) contains the Rust reference executable and
unit suite. See the [B0 test commands](../lyren/bootstrap/b0/#reference-and-replay-tests).
[bootstrap/c0](bootstrap/c0/) preserves the early hand-translated images.
The [native](compiler/native_replay.rs) and [LLVM](compiler/llvm_replay.rs)
replays build as separate Rust test executables. The B0 unit suite includes
the [Wasm tests](compiler/wasm_tests.rs).

## Process protocol

Place the adapter command last. The runner starts one process per input, with a JSON object on stdin containing id, form, context, observe and source_b64. Decode source_b64 as bytes. Some inputs deliberately contain invalid UTF-8. Forms are expr, module and scenario. The 175 scenarios need the setup in context. Use --portable to omit them.

Write one JSON object to stdout and exit with code zero on a completed exchange. Examples of separate responses follow.

```jsonl
{"status":"accepted","infer":"requires(copy x)"}
{"status":"accepted","value":"42"}
{"status":"accepted","trace":["a","b"]}
{"status":"rejected"}
{"status":"unsupported"}
```

The runner checks the fields in expect with their exact types. Extra diagnostics are ignored. For check, only status matters. Other accepted observations use the field named by observe. A trace is an ordered list of strings. Other observed values use canonical strings. Return unsupported for unimplemented observations.

Abnormal exits, timeouts or invalid JSON produce ERROR. Runner exit codes are 0 for all passed, 1 for failures or errors and 2 for incomplete coverage or an empty selection without failures.

## Coverage

| Family | Subject |
| --- | --- |
| R | One example per [draft rule](../spec/index.json) |
| P | 20 acceptance and rejection pairs |
| U, X, T | All 256 byte values for addition, byte escapes and single-byte string validity |
| I, N | Signed division and integer representation boundaries |
| F, C | Selected floating-point bit patterns and Unicode scalars |

The partial adapter reads a restricted set of expression shapes and uses BigInt, UTF-8 decoding and host floating-point conversions. The selected float examples do not establish correct rounding for arbitrary literals. Compatibility and incremental scenarios model policies separately from the source corpus.

To replay public contracts, compile lyren/tooling/model.lr followed by
tests/compat.lr with a separating newline. Feed contract.jsonl followed by
compat.jsonl. A disagreement traps. Each checked row writes one digit
from 0 through 5 in order of severity (compatible, rebuild, review, major,
ABI break, block). A later change cannot hide a higher severity.

Compile lyren/tooling/model.lr and tests/build_model.lr together. Feed
build-defaults.jsonl then edits.jsonl. Each line in build-trace.txt was
captured from the prior Python model. It lists misses in execution order
for a cache large enough for both builds, then 0, 64, 256 and 1024 bytes.
Each group ends in a vertical bar. A through P follow the stages array in
build-defaults.jsonl. An empty group means all queries hit.

The model interns exact pairs within each scenario and compares cached
outputs to a fresh result at every query. Each simulated entry costs 64
bytes. This is a policy test, with no measurement of resident memory.
