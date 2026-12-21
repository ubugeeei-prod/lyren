# Compiler boundaries

## Current compiler

The [C0 core](../bootstrap/c0/core/) implements a subset of [S0 revision 7](../../spec/s0/).
Its library (`//bootstrap:core`) and self-build entry (`//bootstrap:compiler`)
stay in [bootstrap](../bootstrap/). The [compiler manifest](.config.lr)
defines the following tools. From the repository root, `lr build //compiler:lower`
builds the Linux emitter as a B0 program. To compile the example straight
to ELF, use `lr build //compiler:example --profile release`.

| Target | Input and output |
| --- | --- |
| `//compiler:example` | [Example program](examples/example.lr) that writes A and LF |
| `//compiler:check` | [Check declarations](check_entry.lr) without requiring `main` |
| `//compiler:lib` | [Compile exported roots](library_entry.lr) to entry indices and B0 |
| `//compiler:dependent` | [Check dependent declarations and universe levels](dependent/) |
| `//compiler:types` | [Report checked occurrences](types.lr) in a source fragment |
| `//compiler:fold` | [Fold constant expressions](opt/fold.lr) in B0 |
| `//compiler:lower` | [Lower B0](backends/native/lower_entry.lr) to static Linux x86-64 ELF |
| `//compiler:native` | [Compile source directly](backends/native/compile_entry.lr) to the same ELF format |
| `//compiler:darwin_arm64` | [Lower B0 to a Mach-O object](backends/native/darwin_arm64.md) for the macOS linker |
| `//compiler:wasm1`, `//compiler:wasi` | [Lower B0](backends/wasm/) to a core module or a WASI Preview 1 command |
| `//compiler:llvm` | [Emit textual LLVM IR](backends/llvm/) from B0 |

The [native replay](backends/native/#native-bootstrap-check) compares successive
compiler and backend generations. The [standalone build](standalone/) first
compiles the Linux backend from source, then runs the resulting B0 image
on itself to produce a native backend. The [saved image](../../tests/bootstrap/lower.b0)
serves as a comparison fixture. The [Rust decoder](b0/image.rs)
and [VM](b0/machine.rs) run B0 in the [CLI adapter](../cli/lr.rs) and
[reference tests](../../tests/bootstrap/b0/). The CLI owns [tool packaging](../cli/#embedded-tool-archive)
under `//driver:pack`.

## Checked S0 occurrences

`types.lr` reuses C0's fragment analysis. Run `lr types FILE` to inspect a
single file without requiring a `main` function or running any user code.
Analysis must succeed for the whole fragment before any facts are emitted.

Each LF-terminated row contains three tab-separated fields in source order.
The first is the zero-based byte offset in the exact input, followed by the
identifier spelling and its checked type. For example, the fragment
`let same : u32 -> u32 = | x -> x` produces

```text
4	same	u32 -> u32
26	x	u32
31	x	u32
```

Bindings and uses have separate rows. Local annotations, inference and
product patterns all use the resolved type at that occurrence. Functions
and payload constructors include the input and result types. A nullary
constructor has its parent type. Type names, keywords and wildcards do
not have rows of their own.

The [LSP](../lsp/) queries the same unit for the open snapshot and
converts byte offsets to UTF-16 positions. C0 currently accepts at most
65,535 bytes of non-NUL ASCII source and resolves only the supplied fragment.

## Optional constant folding

Compile [opt/fold.lr](opt/fold.lr) alone with C0. Its input and output are B0 v1 images.
The pass validates all records before emitting a byte. Invalid images
trap. It considers only contiguous trees of constants and binary operators.
It starts a fresh tree at every Jump, Zero or Call target and stops at
other instructions and at division or remainder by zero.

Each folded tree starts with a Const of its result. The remaining records
are balanced Dup and Drop instructions. Combining two trees replaces the
second Const with Dup and the operator with Drop. This preserves absolute
PCs, instruction fuel, stack peaks and the exact point of any overflow.
No tree spans a side effect, a branch or a call.

### Measurement

Run from [tests/bootstrap/b0](../../tests/bootstrap/b0/) on a quiet worker.

```
rustc --edition 2021 -O --test main.rs -o /tmp/b0-tests
/tmp/b0-tests compiler_tests::fold::
/tmp/b0-tests --ignored compiler_tests::fold:: --nocapture --test-threads=1
```

One M2 Max run with rustc 1.98.1 measured the following medians over
21 alternating pairs. The harness checks output equality before timing.
VM times exclude decoding and memory allocation. Pass costs include
validation of the rewritten image and exclude compiling the pass itself.

| Input | Folds | Bytes before / after | VM before / after | Pass cost |
| --- | ---: | ---: | ---: | ---: |
| 8,192 division and remainder trees | 16,384 | 245,769 / 245,769 | 96.5 / 82.8 µs | 2.94 s |
| 20,000 countdown steps | 4 | 1,704 / 1,704 | 10.25 / 10.50 ms | 16.0 ms |
| C0 compiling [digit.lr + decimal.lr](../../tests/bootstrap/c0/) | 2 | 52,574 / 52,574 | 82.13 / 83.79 ms | 488 ms |

The arithmetic workload benefits from removing divisions. The other two
workloads show no speedup, and the pass adds substantial build time.
Keep this pass opt-in. The measurements are observations on a shared
worker and do not set CI thresholds.

## Longer-term compiler boundary

The full compiler remains unimplemented. Its intended responsibilities include

- Consume versioned syntax and resolve names, scoped grammars and overloads.
- Elaborate into explicit terms. Track effects, borrows, linear use and outstanding proof obligations.
- Recheck generated evidence in a small kernel. Exclude unfinished terms from executable output.
- Erase only information proved irrelevant at runtime. Compute layouts and lower to [Plectra](../../plectra/) through one translation layer.
- Publish interface summaries separately from private bodies. Preserve original source locations for tooling.

Plectra must remain usable without any compiler, editor or Lyren standard library import. See the [architecture notes](../../docs/design.md).
