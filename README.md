# Lyren

Lyren is an experimental functional language for low-latency systems programming
and machine-checked proofs. The goal is to write a parser once, borrow its input
buffer, prove that each read stays in bounds, and compile it to a tight loop
without a tracing garbage collector.

**Pre-alpha.** The [bootstrap compiler](lyren/bootstrap/) rebuilds itself for a
[subset of S0](lyren/.x/spec/s0/). The full language and proof kernel are in development.
Syntax, semantics, file formats and APIs can change without notice.

## Why Lyren?

- **Build time and disk space.** Large Rust projects prompted us to measure
  both the time saved by reusing work and the storage it costs.
- **One definition to run and reason about.** Ownership, pattern matching,
  dependent types and proofs should work together on the same code.
- **Editing incomplete programs.** The compiler, formatter and editor should
  share queries and preserve comments and unfinished syntax.
- **Reviewable AI-assisted development.** Each change should connect a rule to
  a reproducible input and an observable result. Coverage should make its
  bounds and unchecked cases visible.

## Try a project

Build the workspace CLI for [Linux x86-64](docs/checks.md) or
[Apple silicon](lyren/cli/native_darwin.md#workspace-integration).
Add the directory containing the `lr` symlink to `PATH` and keep
`workspace-tools` beside it.

```sh
lr new hello
cd hello
lr build //app:main
.work/dev/app/main
```

The executable runs on its own. Linux produces a static ELF. On macOS the
linker uses the active SDK and links libSystem. See the [CLI guide](lyren/cli/)
for project configuration and [build contracts](docs/contracts.md) for target limits.

## Run the checks

Follow the [Linux build and replay guide](docs/checks.md) to rebuild C0,
compare its image with the seed input and run the [test corpus](tests/).
[CI reports](https://github.com/ubugeeei-prod/lyren/actions/workflows/resources.yml)
track [coverage](.x/coverage.md), resource use and [source languages](.x/languages.md).

## Read the design

- [Design notes](docs/design.md) · [Specification](lyren/.x/spec/) · [Decisions](lyren/.x/spec/decisions.md) · [Open questions](lyren/.x/spec/open.md)
- [Compiler](lyren/compiler/) · [Standard library](lyren/std/) · [Editor](lyren/lsp/) · [Coda](coda/) · [Tono](tono/)
- [Performance goals](docs/performance.md) · [Benchmarks](.x/bench/) · [Contributing](CONTRIBUTING.md)
- Japanese design book ([PDF](docs/book/language-design.pdf) · [HTML](docs/book/language-design.html), download and open locally)

Lyren (リレン) combines *lyre* with the end of *seven*. Its seven starting points
were Rust, OCaml, Lean, Cubical Agda, Haskell, MoonBit and Go. Source files use `.lr`.
