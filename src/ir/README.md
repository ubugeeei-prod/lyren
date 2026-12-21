# Plectra

An experimental IR and WebAssembly emitter. This directory runs independently with Node.js 24 and no third-party packages.

```sh
node test.mjs
node cli.mjs examples/poly.json poly.wasm
node -e 'const m=new WebAssembly.Module(require("fs").readFileSync("poly.wasm"));console.log(new WebAssembly.Instance(m).exports.main(4))'
node bench.mjs
```

The example returns 18. A second front end in [examples/rpn.mjs](examples/rpn.mjs) lowers reverse Polish notation. The tests exercise both paths for x squared plus two on every integer from -32768 through 32767.

## Wire format v0

```json
{"version":0,"exports":["double"],"functions":[
  {"name":"double","args":1,"body":[["add",0,0]],"ret":1}
]}
```

Only the fields shown above are allowed. Names must be unique and match `^[a-z][a-z_0-9]{0,95}$`. Exports form a nonempty list of distinct defined names. The limits are 10,000 functions per module, 10,000 instructions per function and 128 arguments. Each function has one block and one result. Every value is i32.

- Number arguments from zero. Each instruction defines the next value. Operands refer only to earlier values. The return index designates an existing value.
- `["const", n]` accepts signed 32-bit integers. Binary add, sub and mul take two value indices and compute modulo 2^32.
- `["call", name, ...args]` checks the callee and arity. Calls may refer to later declarations or recurse. Termination is unchecked.

## API and limits

`verify(m)` returns a function table or throws. `compile(m, cache)` returns bytes, compiled, reused and omitted. Retain the optional Map across builds. Call target indices participate in cache keys because removing unreachable functions can change indices.

`start(m, limit)` in [session.mjs](session.mjs) exposes current(), replace(f) and reset(m). The limit counts function fragments. A failed update preserves the published snapshot.

[Sample measurements](measurement.jsonl) give median and 95th percentile times over 31 samples per cohort after four warmups. Validation and assembly still scan the module. Native targets, control-flow graphs, memory and LTO remain future work.

[WebAssembly specification](https://webassembly.github.io/spec/core/) · [MLIR](https://mlir.llvm.org/docs/LangRef/) · [Cranelift](https://cranelift.dev/)
