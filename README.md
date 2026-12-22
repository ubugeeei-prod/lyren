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

## Run workspace tasks

Run **`./x boot`** once to build `lr` from the checked-in seed. Run it
again to refresh the local toolchain. Set `LR` to an absolute path to
use an existing driver instead.

- [Linux x86-64](docs/checks.md) needs Bash, GNU coreutils and procfs.
- [Apple silicon](lyren/cli/native_darwin.md#workspace-integration) needs
  Xcode Command Line Tools and MLIR 17. Put `mlir-translate` on `PATH`
  or set `MLIR_TRANSLATE` to its path.

Optionally enter [`nix-shell`](shell.nix) before bootstrapping. Use a
nixpkgs with LLVM 17 on macOS. The Apple SDK still comes from the host.

Run `./x` to list tasks, `./x check --dry-run` to preview the plan,
or `./x check` to run it. Lyren reads the tasks and their dependencies
from [`.config.lr`](.config.lr).

See the [first project guide](lyren/cli/#native-binaries-in-new-projects)
to build an executable or the [Linux replay guide](docs/checks.md) to
compare the compiler with the seed and run the [test corpus](tests/).
[CI reports](https://github.com/ubugeeei-prod/lyren/actions/workflows/resources.yml)
track [coverage](.x/coverage.md), resource use and [source languages](.x/languages.md).

## Read the design

- [Design notes](docs/design.md) · [Specification](lyren/.x/spec/) · [Decisions](lyren/.x/spec/decisions.md) · [Open questions](lyren/.x/spec/open.md)
- [Compiler](lyren/compiler/) · [Standard library](lyren/std/) · [Editor](lyren/lsp/) · [Coda](coda/) · [Tono](tono/)
- [Performance goals](docs/performance.md) · [Benchmarks](.x/bench/) · [Contributing](CONTRIBUTING.md)
- Japanese design book ([PDF](docs/book/language-design.pdf) · [HTML](docs/book/language-design.html), download and open locally)

Lyren combines *lyre* with the end of *seven*. Its seven starting points
were Rust, OCaml, Lean, Cubical Agda, Haskell, MoonBit and Go. Source files use `.lr`.
