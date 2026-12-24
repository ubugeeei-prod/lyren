# Coda

Build the verifier, [Wasm compiler and RPN front end](native/) with
the [native workspace driver](../lyren/build/). From the repository root
on Linux x86-64 run the following commands.

```
lyren build //coda:verify --profile release
lyren build //coda:compile --profile release
lyren build //coda:rpn --profile release
P=.work/release/coda
"$P/verify" < coda/examples/poly.json
"$P/compile" < coda/examples/poly.json > "$P/poly.wasm"
cmp "$P/poly.wasm" coda/examples/poly.wasm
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

## Run a module

The [reference interpreter](native/evaluate.lyr) defines what each
instruction does. It reads a request line and then a module, which it
verifies first.

```sh
lyren build //coda:evaluate --profile release
{ echo '100 main 4'; cat coda/examples/poly.json; } | "$P/evaluate"
```

The line holds the fuel, the name of an export and its inputs as decimal
numbers, with one space between them. This run prints `return 18`. One
unit of fuel pays for one transition of the
[execution rules](.x/spec/semantics.md#scalar-execution): an instruction,
a call or a return.

| Answer | Exit | Meaning |
| --- | --- | --- |
| `return N` | 0 | The export returned N, printed as a signed number |
| `inconclusive fuel` | 0 | No unit was left for the next transition |
| `inconclusive room` | 0 | The values and frames filled the 819,200 bytes that the module leaves free |
| `P<reason>@<offset>` | 1 | The verifier refused the module, with an offset in the module alone |
| `malformed request` | 1 | The line is not of the form above |
| `unknown export` | 1 | The module does not export the name |
| `wrong number of inputs` | 1 | The export takes another number of inputs |

An inconclusive run says nothing about whether the module terminates. The
[replay](../tests/compiler/coda-run/) runs the interpreter, the verifier
and the emitted Wasm on the same requests.

## Read and verify

[wire.lyr](wire.lyr) holds the scalar helpers shared with the native
sessions. It accepts exactly integral decimal or exponent forms and
never rounds fractions to integers. The B0 arena imposes the input
size cap in addition to the Wire v0 limits below.

[verify.lyr](verify.lyr) decodes escaped ASCII names in place and rejects
duplicate fields. It checks even unexported functions. Each symbol
records one arity shared by all calls and its declaration. The number
of distinct names must equal the number of unique declarations. When
a body precedes its argument count, the verifier records the minimum
arity needed by its operands and checks it when the object closes.
This supports arbitrary field order and mutually recursive declarations.

The example's `main` returns 18 for input 4. The [RPN front
end](native/rpn.lyr) lowers reverse Polish notation. The [WASI
checks](../.x/wasi_tests.lyr) run both paths for x squared plus two on
every integer from -32768 through 32767 in Wasmtime.

## Wire format v0

[Wire v1](graph/README.md) adds blocks, switches, tail calls and 64-bit words.
It has a verifier, an interpreter, a WebAssembly compiler and
[passes](graph/README.md#optimize-a-module) of its own. The first part of a
[path to machine code](machine/README.md) reads it too. The tools on this page
read version 0.

```json
{"version":0,"exports":["double"],"functions":[
  {"name":"double","args":1,"body":[["add",0,0]],"ret":1}
]}
```

Only the fields shown above are allowed. Names must be unique and match `^[a-z][a-z_0-9]{0,95}$`. Exports form a nonempty list of distinct defined names. The limits are 10,000 functions per module, 10,000 instructions per function and 128 arguments. Each function has one block and one result. Every value is i32.

- Number arguments from zero. Each instruction defines the next value. Operands refer only to earlier values. The return index designates an existing value.
- `["const", n]` accepts signed 32-bit integers. Binary add, sub and mul take two value indices and compute modulo 2^32.
- `["call", name, ...args]` checks the callee and arity. Calls may refer to later declarations or recurse. Termination is unchecked.

## Incremental sessions

[Native sessions](native/session.md) provide start, reset, replace and
rebuild. The limit counts retained function fragments. A rejected edit
leaves the published module, counters and cache intact. Call target
indices participate in cache keys because removing unreachable functions
can change indices. The Linux bootstrap job checks rollback,
renumbering, eviction, resource limits and exact poly.wasm with
hand-encoded expectations.

The [session benchmark](../.x/bench/coda.md) times a cold build, a
one-function edit and an unchanged rebuild for 64 and 1,024 functions.
Each main build reports the median and 95th percentile of 31 samples per
cohort after four warmups. [Historical measurements](measurement.jsonl)
came from the removed JavaScript reference on Node.js. A reset that
edits one function patches its body in place, even when the source
length changes. Other updates still validate and assemble the whole
module. Native targets, control-flow graphs, memory and LTO remain
future work.

[WebAssembly specification](https://webassembly.github.io/spec/core/) · [MLIR](https://mlir.llvm.org/docs/LangRef/) · [Cranelift](https://cranelift.dev/)

See the [execution semantics and pass obligations](.x/spec/semantics.md)
and the [optimization plan](optimizations.md).
