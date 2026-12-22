# Plectra

Build the verifier, [Wasm compiler and RPN front end](native/) with
the [native workspace driver](../lyren/cli/). From the repository root
on Linux x86-64 run the following commands.

```
lr build //plectra:verify --profile release
lr build //plectra:compile --profile release
lr build //plectra:rpn --profile release
P=.work/release/plectra
"$P/verify" < plectra/examples/poly.json
"$P/compile" < plectra/examples/poly.json > "$P/poly.wasm"
cmp "$P/poly.wasm" plectra/examples/poly.wasm
```

The verifier reads one complete JSON module from stdin. Success produces
no bytes. Rejection writes `P<reason>@<byte offset>` followed by LF and
traps. The zero-based offset is where the failure was established. A
forward reference may only fail when its declaration or the end of the
module is reached.

| Code | Reason |
| --- | --- |
| P1 | Malformed input or input above 819,200 bytes |
| P2 | Invalid name |
| P3 | Number outside the signed i32 domain |
| P4 | Invalid schema, duplicate field or unsupported version |
| P5 | Duplicate declaration, duplicate export or unresolved name |
| P6 | Invalid or inconsistent arity |
| P7 | Invalid operand or return index |
| P8 | Unknown instruction |
| P9 | Too many functions, names or instructions |

[wire.lr](wire.lr) decodes the restricted JSON scalar forms. It accepts
escaped ASCII names and exactly integral decimal or exponent forms. It
rejects duplicate fields and never rounds fractions to integers. These
checks take place before any JavaScript object conversion, which can
silently merge keys or round numbers. The B0 arena imposes the input
size cap in addition to the Wire v0 limits below.

[verify.lr](verify.lr) checks even unexported functions. Each symbol
records one arity shared by all calls and its declaration. The number
of distinct names must equal the number of unique declarations. When
a body precedes its argument count, the verifier records the minimum
arity needed by its operands and checks it when the object closes.
This supports arbitrary field order and mutually recursive declarations.

## JavaScript reference

The reference compiler, session and benchmark use Node.js 24 without
third-party packages. Run these commands from plectra.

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

[Native sessions](native/session.md) provide start, reset, replace and
rebuild in Lyren. A rejected edit leaves the published module intact.
The Linux bootstrap job checks rollback, renumbering, eviction, resource
limits and exact poly.wasm with hand-encoded expectations.

[Sample measurements](measurement.jsonl) give median and 95th percentile times over 31 samples per cohort after four warmups. Validation and assembly still scan the module. Native targets, control-flow graphs, memory and LTO remain future work.

[WebAssembly specification](https://webassembly.github.io/spec/core/) · [MLIR](https://mlir.llvm.org/docs/LangRef/) · [Cranelift](https://cranelift.dev/)
