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
| [Processors](arch/README.md) | The instructions of aarch64, riscv64 and x86-64, and measurements |
| [Systems](system/README.md) | How programs for macOS and Linux start, end and ask for something |
| [Programs of C0](lift/README.md) | The lifter, which makes a module of a B0 image |
| [Execution](.x/spec/semantics.md) | What a module does, and what a pass must preserve |
| [Optimizations](optimizations.md) | What exists, what is missing and in which order it comes |

## Try it

Build the tools with the [workspace driver](../lyren/build/) from the root of
the repository. These programs are for Linux x86-64.

```sh
for tool in verify evaluate compile optimize; do
  lyren build "//coda:$tool" --profile release
done
P=.work/release/coda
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
lyren build //coda:evaluate --profile dev
tools=$(dirname "$(cat .work/boot-path)")/workspace-tools
P=.work/dev/coda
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
