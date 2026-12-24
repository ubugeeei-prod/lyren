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

An optimization of Wire v1 is a [pass](../../../coda/graph/README.md#optimize-a-module)
of its own. It fills the table of stand.lyr and leaves the writing to
rewrite.lyr. Take the next one from the
[order of work](../../../coda/optimizations/order.md). Show its output in
[passes.txt](../../../tests/compiler/coda-graph/README.md#passes), add it to the
passes that the suite compares, and seed a mistake to see that a comparison
notices it.

The [machine path](../../../coda/machine/README.md) chooses registers, and a
witness checks them. A new rule of the choice gets a line in
[refused.txt](../../../tests/compiler/coda-machine/README.md#wrong-allocators)
with a mistake that the witness has to refuse. A new instruction gets a line in
[words.txt](../../../tests/compiler/coda-machine/README.md#instructions) and a
case in the [model](../../../tests/compiler/coda-machine/processor.lyr) from
the manual of the processor. Give the lowering a mistake as well and see that
a run [notices it](../../../tests/compiler/coda-machine/README.md#wrong-lowerers).

For a wire change update every producer, verifier, consumer and version
fixture. For optimization compare observable results, traps, effect order,
reachability and source mapping before measuring size. Check
[Coda replay](../../../tests/compiler/coda/) and [native clients](../../../tests/compiler/coda-native/).
Keep optional tool comparisons separate from core dependencies.
