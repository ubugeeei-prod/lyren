# Lyren

**Extremely early development · pre-alpha.** Lyren is a language design and a set of research prototypes. The bootstrap compiler rebuilds itself for a restricted dialect. The full language, proof kernel and stable release remain in development. Syntax, semantics, file formats, and APIs can change without notice.

Lyren aims to bring low-latency systems programming, functional programming, and machine-checked proofs into one language. A parser should be able to borrow a buffer, express why a read is in bounds, and compile to a tight loop without requiring a tracing garbage collector.

Every change must meet [Lyren’s code quality standard](CONTRIBUTING.md).

## Why Lyren?

- **Shorter builds on a smaller disk.** Large Rust projects motivated the project. We want to measure both the time saved by reusing work and the storage cost of keeping it.
- **One implementation to run and reason about.** We want ownership, pattern matching, dependent types, and proofs to work on the same definitions.
- **A toolchain built for editing.** The compiler, formatter, and editor should share versioned queries and retain incomplete input, including comments and malformed syntax.
- **Sustainable AI-assisted development.** Every change should be reviewable against an explicit rule, a reproducible input, and an observable result. We aim for complete coverage within stated bounds. Unchecked behavior must remain visible.

## Source languages

[Each main build](https://github.com/ubugeeei-prod/lyren/actions/workflows/resources.yml)
counts tracked source bytes, including `.lr` and `.config.lr`. The summary and
the attached `languages.md` contain the totals for that commit.
[Counting rules](.x/languages.md) exclude the three external comparison files.

Snapshot at [b37d3c3](https://github.com/ubugeeei-prod/lyren/tree/b37d3c3)

| Language | Files | Bytes | Share |
| --- | ---: | ---: | ---: |
| Lyren | 1885 | 1631256 | 98.24% |
| MLIR | 3 | 20671 | 1.24% |
| JavaScript | 6 | 8579 | 0.52% |

The remaining JavaScript files belong to [Plectra](plectra/).
The only tracked Rust file is the [comparison input](tests/bench/mix.rs).

## What works today

[.config.lr](.config.lr) declares the workspace. See the [build guide](lyren/cli/) for package configuration and target labels.
Run `lr toolchain show` to inspect the [local tool versions](lyren/cli/README.md#local-toolchains) selected for this directory.

| Component | Current scope |
| --- | --- |
| [B0](lyren/bootstrap/b0/) | Static Linux x86-64 lowerer generated with [MLIR](lyren/bootstrap/b0/mlir/). No LLVM or libc needed to run it. |
| [C0 core](lyren/bootstrap/c0/core/) | A Lyren compiler for a subset of [S0](spec/s0/) that reproduces its B0 image |
| [Standard library](lyren/std/) | Checked unsigned arithmetic and UTF-8 validation with a package-local test suite |
| [Workspace driver](lyren/cli/) | Typed manifests, task plans, local package locks, scaffolding and profile selection |
| [Editor](lyren/lsp/) | Document synchronization, diagnostics and formatting over stdio |
| [Benchmarks](.x/bench/) | Native comparisons and synthetic incremental graphs |
| [Native C0](lyren/compiler/backends/native/) | Linux x86-64 ELF and [Darwin arm64 Mach-O](lyren/compiler/backends/native/darwin_arm64.md) output for the S0 subset |
| [Plectra](plectra/) | Standalone, single-block i32 IR, verifier, incremental function cache, and WebAssembly emitter |
| [Document model](lyren/tooling/) | Versioned edits, recovery, and conservative formatting for a line-oriented subset |
| [Language rules](spec/index.json) | 269 draft rules linked to examples, with [two](spec/core.lr) [fragments](spec/contracts.lr) of a formal specification in Lyren |
| [Test corpus](tests/) | 1,386 inputs, a partial reference adapter, and separate build and compatibility models |

## Rebuild C0 or run a project

On Linux x86-64, [rebuild the C0 image](lyren/bootstrap/b0/mlir/#first-boot-with-the-fixed-linux-seed) with
the shipped seed or follow the [native handoff](lyren/compiler/standalone/#bootstrap-without-the-harness)
to build standalone `lyrenc` and `lyren-check`. Both routes work without
Rust or LLVM. The [compiler package](lyren/compiler/) contains the other
entry points, optimizations and backends. The [standalone Lyren driver](lyren/cli/native.md)
runs `lr check FILE` and `lr build FILE > ELF` on Linux x86-64 and
[Apple silicon](lyren/cli/native_darwin.md) without Rust. Both hosts
target Linux x86-64. The Mac replay also builds and runs Mach-O programs.

Build the native workspace CLI on [Apple silicon](lyren/cli/native_darwin.md#workspace-integration)
or [Linux x86-64](#run-the-checks). Put the directory containing the
`lr` symlink on PATH and keep its private tools together.

```
lr new hello
cd hello
lr build //app:main
.work/dev/app/main
```

The executable runs without `lr`. Linux emits a standalone static ELF. On macOS the system linker uses the active SDK and links libSystem. This hosted Darwin target does not satisfy the freestanding distribution contract. Existing projects keep the backend declared in their profile. See [contracts and open decisions](docs/contracts.md) for the scope and the differences between S0 and full Lyren.

## Run the checks

The [native replay](tests/compiler/native/) starts with the fixed Linux lowerer.
The Plectra prototype checks use Node.js 24. Rust is optional for the
[benchmark comparison](.x/compare.lr).

Build the native workspace driver on Linux x86-64 in a trusted checkout
with Bash, procfs and GNU coreutils. Keep the private `workspace-tools`
directory beside the `lr` symlink. The commands through `cmp` need no Rust
or Node.js. This driver supports repository tasks, local builds,
[pinned tools](lyren/cli/native/tools/) and [editor sessions](lyren/lsp/native/).

```bash
work=$(mktemp -d)
n=lyren/compiler/backends/native c=lyren/bootstrap/c0/core seed=lyren/bootstrap/b0/mlir/linux0.static
"$seed" < "$c/compiler.b0" > "$work/c0" && chmod 700 "$work/c0"
cat "$c"/{lexer,image,signatures,expressions,variants,emit,clauses}.lr "$n/process_entry.lr" | "$work/c0" | "$seed" > "$work/bind"
cat "$n"/{linux_x64,linux_process}.lr | "$work/c0" | "$seed" > "$work/link"
chmod 700 "$work/bind" "$work/link"
cat "$n"/{process,host_process,report_process}.lr lyren/cli/native/records.lr \
  .x/{native_host,report,corpus,replay,standalone,compare,resources,probes}.lr |
  "$work/bind" | "$work/link" > "$work/probes"
chmod 700 "$work/probes"
"$work/probes" pack "$work"
"$work/lr" run check
cmp .work/dev/bootstrap/compiler.b0 "$c/compiler.b0"
"$work/probes" check
"$work/probes" replay
```

The replay command repeats the checks in a different working directory with a different time zone. It compares the logs. These checks exercise the prototypes and validate the corpus. Passing them does not establish language conformance or prove the theorems.

## Read the design

- [English specification](spec/README.md) · [Design decisions](spec/decisions.md) · [Rule concordance](spec/rules.md) · [Open questions](spec/open.md)
- [Architecture and implementation plan](docs/design.md)
- [Performance and verification goals](docs/performance.md) · Mac baseline and Blacksmith reports
- [Language design book, Japanese edition, draft 0.15](docs/book/language-design.pdf) · [Interactive HTML](docs/book/language-design.html) — download the HTML and open it locally.
- [Self-hosting C0](lyren/bootstrap/) · [Compiler boundaries](lyren/compiler/) · [Test protocol](tests/)
- [Coverage and resources](https://github.com/ubugeeei-prod/lyren/actions/workflows/resources.yml) · [How to interpret coverage](.x/coverage.md) · [Native measurements](.x/bench/README.md) · [Scale probes](.x/bench/scale.md)

The name Lyren (リレン) combines *lyre* with the end of *seven*. Its seven starting points were Rust, OCaml, Lean, Cubical Agda, Haskell, MoonBit, and Go. Lyren source files use `.lr`.
