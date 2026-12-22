# Standalone Plectra

The compiler reads one Wire v0 JSON module on stdin and writes a Wasm v1
binary to stdout. The optional RPN front end reads a postfix expression
and writes Wire JSON. Both are plain C0 programs with byte I/O.

Use a fresh process per request. Keep output private until the child exits
zero. A Wire error prints the existing `P<reason>@<offset>` line to stdout
and exits 1. A runtime trap can leave short output. The CLI should forward
diagnostics on failure and publish the destination only on success.

## Assemble the two units

On Linux x86-64 use the [workspace targets](../README.md).
The compiler and verifier share `verify_input`. The caller owns the
buffer so code generation can read decoded names and symbol slots.
The RPN parser shares the scalar reader and 24-bit cells.

For Apple silicon, assemble each unit from the repository root. Use a
private build directory D and the [Darwin compiler and lowerer][darwin].
Build the resulting units as standalone executables named unit and rpn.

[darwin]: ../../lyren/compiler/backends/native/darwin_arm64.md

```
P=plectra/native
D=$(mktemp -d)
cat plectra/wire.lr plectra/verify.lr \
  "$P"/{index,order,instructions,module,main}.lr > "$D/unit.lr"
cat plectra/wire.lr "$P/rpn.lr" > "$D/rpn.lr"
```

## Check the output

```
"$D/unit" < plectra/examples/poly.json > "$D/poly.wasm"
cmp plectra/examples/poly.wasm "$D/poly.wasm"
printf 'x x * 2 +' | "$D/rpn" > "$D/rpn.json"
"$D/unit" < "$D/rpn.json" > "$D/rpn.wasm"
```

The two modules export `main(i32) -> i32`. Both return 18 on input 4.
See the [native tests](../../tests/compiler/plectra-native/) for execution,
negative checks and the Linux replay.

## What fits in one invocation

* The 982,100-byte workspace includes the original 819,200-byte input
  limit, verifier vocabulary and 16,384 symbol slots. A 30,000-byte
  worklist starts after the slots. Each live function enters it once.
* The first walk redirects spellings to declarations. That frees call
  strings for reuse, even if a forward call interned the name first.
  The two three-byte cells before each name hold temporary sort links,
  then instruction length and Wasm index. The two before each body hold
  return index and local count.
* Sort live names by decoded ASCII and signatures by arity. Only live
  bodies are encoded. Compact them in place before writing the header.
  Calls are direct, including recursive calls. Termination is unchecked.
* RPN accepts ASCII whitespace, `x`, signed decimal integers and binary
  `+`, `-`, `*`. It checks stack shape, i32 bounds and the 10,000-operation
  limit before writing JSON. The stack holds Wire value numbers.
* Runtime fuel and the verifier's linear probing still bound worst-case
  work. This one-shot path has no fragment cache or statistics. The
  [native session library](session.md) adds a bounded fragment cache,
  function replacement and rollback on rejected edits.
