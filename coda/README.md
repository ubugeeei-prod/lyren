# Coda

Coda is an intermediate representation: functions made of blocks with inputs,
over words of 32 and 64 bits and a memory of bytes. It has a verifier, a
reference interpreter, a WebAssembly compiler, optimizing passes and a way to
machine code. It can read every program that C0 compiles. It needs neither Lyren
nor a compiler to be useful.

| Part | Contents |
| --- | --- |
| [Wire v1](graph/README.md) | The format, its rules and the tools that read it |
| [Machine code](machine/README.md) | The choice of registers with a witness, for every processor |
| [Processors](arch/README.md) | The instructions of each processor, and measurements |
| [Systems](system/README.md) | How programs for macOS and Linux start, end and ask for something |
| [Programs of C0](lift/README.md) | The lifter, which makes a module of a B0 image |
| [Execution](.x/spec/semantics.md) | What a module does, and what a pass must preserve |
| [Optimizations](optimizations.md) | What exists, what is missing and in which order it comes |
| [Extensions to Wire v1](.x/spec/README.md#status) | Which [profiles](.x/spec/extensions.md) are settled and what is still proposed |

## Packages

Each directory is a [package](../lyren/std/build/README.md#nested-packages) with a
`.config.lyr` of its own. After a change the build makes only the tools again that contain
the changed file, and reads only the configuration that changed.

| Package | Depends on | Programs |
| --- | --- | --- |
| `coda/graph` | Nothing | `verify`, `evaluate`, `compile`, `compile_wasi`, `optimize`, `narrow` |
| `coda/lift` | `graph` | `lift` |
| `coda/machine`, `coda/machine/flagless` | `graph` | |
| `coda/system`, with one package for each system | `graph`, `machine` | |
| `coda/arch`, with one package for each processor | `graph`, `machine`, `system` | |
| `coda/targets` | All of them | One for each [target](targets/README.md), `exports` and `spots` |

`machine` and `system` import modules of the processor, and `machine` some of the system.
These have the same names in each package of `arch` and `system`, and the program in
`targets` chooses [one of them](../lyren/build/packages.md#modules). In every file
`env.package` is `coda`.

## Try it

Build the tools with the [workspace driver](../lyren/build/) from the root of
the repository. These programs are for Linux x86-64.

```sh
for tool in verify evaluate compile optimize; do
  lyr build "//coda/graph:$tool" --profile release
done
P=.work/release/coda+graph
"$P/verify" < coda/examples/sum.json
{ echo '100 sum 5'; cat coda/examples/sum.json; } | "$P/evaluate"
"$P/compile" < coda/examples/sum.json > "$P/sum.wasm"
{ echo 'write fold dead'; cat coda/examples/sum.json; } | "$P/optimize"
```

The verifier is silent, since the module is valid. The interpreter adds the
numbers from 5 down to 1 and prints `return 15`. The last tool prints the
module as it was, because these passes find nothing to change.

On a Mac with Apple silicon, build a B0 image and lower it with the tools of
`./x boot`. This works for each target of Coda.

```sh
lyr build //coda/graph:evaluate --profile dev
tools=$(dirname "$(cat .work/boot-path)")/workspace-tools
P=.work/dev/coda+graph
"$tools/darwin_arm64" < "$P/evaluate.b0" > "$P/evaluate.o"
cc "$P/evaluate.o" -o "$P/evaluate"
{ echo '100 sum 5'; cat coda/examples/sum.json; } | "$P/evaluate"
```

## Examples

| Module | Contents |
| --- | --- |
| [sum.json](examples/sum.json) | A loop that adds the numbers up to its input |
| [poly.json](examples/poly.json) | x squared plus two. The [WASI checks](../.x/wasi_tests.lyr) run it in Wasmtime for every integer from -32768 through 32767 |
| [reverse.json](examples/reverse.json) | A [program](arch/aarch64/README.md#programs) that writes its input backwards, up to 65,536 bytes |
| [save.json](examples/save.json) | A function of C0 that was [measured](arch/aarch64/README.md#one-function) as machine code |

The [suites](../tests/compiler/coda/README.md) say what is tested and how to
add a case.

[WebAssembly specification](https://webassembly.github.io/spec/core/) · [MLIR](https://mlir.llvm.org/docs/LangRef/) · [Cranelift](https://cranelift.dev/)
