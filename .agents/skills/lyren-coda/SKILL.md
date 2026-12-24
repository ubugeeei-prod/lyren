---
name: lyren-coda
description: Use for standalone Coda IR schema, verification, lowering, optimization, Wasm emission or Coda client interoperability.
---

# Verify Coda IR and emitted code

Start at the repository root. Follow [project instructions](../../../AGENTS.md).

Read the [wire contract and examples](../../../coda/README.md) and
[native tools](../../../coda/native/). Keep Coda usable by another frontend.
Distinguish wire validity, optimization legality, emitted bytes and runtime
behavior. Never infer a verifier result from the backend accepting input.

After boot on Linux x86-64, establish the small golden case.

```bash
lyren=$(cat .work/boot-path)
work=$(mktemp -d)
"$lyren" build //coda:verify --profile release
"$lyren" build //coda:compile --profile release
P=.work/release/coda
"$P/verify" < coda/examples/poly.json
"$P/compile" < coda/examples/poly.json > "$work/poly.wasm"
cmp "$work/poly.wasm" coda/examples/poly.wasm
```

Expect silent verifier success. Change one reference or arity in a private
copy to test refusal. Distinguish malformed encoding, schema constraints,
invalid indices and limits. Preserve offsets and ensure a failed session
update keeps its previous state. Test valid boundary sizes too.

Run a module with the [reference interpreter](../../../coda/README.md#run-a-module)
and compare it with the emitted Wasm in the
[replay](../../../tests/compiler/coda-run/). Add a line to its cases.txt
for each new behavior. Keep `inconclusive` apart from a result.

[Wire v1](../../../coda/graph/README.md) has blocks, switches and tail calls.
The [graph suite](../../../tests/compiler/coda-graph/) builds its verifier,
its [interpreter](../../../coda/graph/README.md#run-a-module) and its
[compiler](../../../coda/graph/README.md#compile-a-module), and has a line for
each refusal and each answer. It also compares the last two on
[generated modules](../../../tests/compiler/coda-graph/README.md#generated-modules).
Keep `unsupported` apart from a refusal. A change of a rule starts in that page and in the
[execution rules](../../../coda/.x/spec/semantics.md#version-1).

For a wire change update every producer, verifier, consumer and version
fixture. For optimization compare observable results, traps, effect order,
reachability and source mapping before measuring size. Check
[Coda replay](../../../tests/compiler/coda/) and [native clients](../../../tests/compiler/coda-native/).
Keep optional tool comparisons separate from core dependencies.
