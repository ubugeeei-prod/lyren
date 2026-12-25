# Lyren

Lyren is an experimental functional language for low-latency systems programming
and machine-checked proofs. The goal is to write a parser once, borrow its input
buffer, prove that each read stays in bounds, and compile it to a tight loop
without a tracing garbage collector.

**Pre-alpha.** The [bootstrap compiler](lyren/bootstrap/) rebuilds itself for a
[subset of S0](lyren/.x/spec/s0/). The full language and proof kernel are in development.
Syntax, semantics, file formats and APIs can change without notice.

[Engineering principles](.github/ENGINEERING.md) · [Security and private reporting](.github/SECURITY.md)

**[Start contributing](.github/START_HERE.md)** · Current work, first commands,
known gaps and handoff criteria.

[Project workflows](AGENTS.md#select-the-work) · Setup, focused verification and troubleshooting by component.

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

Run setup and build commands only in a trusted checkout or isolated environment.
The current [frozen mode](lyren/build/packages.md) does not sandbox tasks.

With Nix, run **`./x dev`**, then **`./x boot`** once to build `lyren`.
To build without entering an interactive shell, run `./x dev -c ./x boot`.
The launcher selects the pinned flake by path so Git SHA-256 checkouts
work even when Nix cannot open the repository.

On Apple silicon, install Xcode Command Line Tools for the SDK, Clang
and linker. Both hosts boot from [native seeds](lyren/bootstrap/b0/native/).
The Nix shell also has [mold](https://github.com/rui314/mold), and `./x`
links with it when `ld64.mold` is on the path. Its Mach-O linker is a beta.
Set `LYREN_LD=` for Apple's linker or give another absolute path.
Use `./x dev --full` on Apple silicon only for the optional MLIR 17
reproduction path. On Linux x86-64 both commands enter the same shell.

Without Nix, follow the prerequisites for [Linux x86-64](.x/checks.md)
or [Apple silicon](lyren/build/native_darwin.md#workspace-integration).

On Windows x86-64, run `wsl --install` as administrator, restart, and open Ubuntu
once to choose a user. This [WSL](https://learn.microsoft.com/windows/wsl/install)
distribution has all that a boot needs. Then run `./x.ps1` in PowerShell in place
of `./x`. It runs the same commands in the default distribution, which must use
WSL 2. If PowerShell refuses scripts, allow those of your own computer with
`Set-ExecutionPolicy -Scope CurrentUser RemoteSigned`. With a checkout in the home
directory of Ubuntu, start `./x` there: a check takes 3 seconds instead of about a
minute on a Windows drive. [CI](.github/workflows/windows.yml) runs `./x.ps1`.

Rerun `./x boot` to refresh the toolchain or set `LYREN` to an existing
driver's absolute path.

Run `./x` to list commands. `./x build` builds every declared binary in the
dev profile, reusing unchanged products. Preview labels with
`./x build --dry-run`, select one with `./x build //editor:server`, or use
`./x stage` for the bootstrap compiler alone.

`./x check` runs lint and tests, as many at a time as there are processors, and
prints their output in plan order. `./x check --jobs 1` runs one after the other.
`./x check --explain` shows dependencies from [`.config.lyr`](.config.lyr).
On a terminal the launcher draws each step as a string of a lyre. A thin
string waits, a vibrating one runs, a solid one is done and a broken one has
failed. Each finished tool or test plucks the strings, so a string that hangs
falls quiet. On Apple silicon the first boot compiles a small painter as soon
as the new tools can, and the strings turn into a lyre. With Bash 5 you can
play it during the boot: the mouse strums the strings and the number keys
pluck them. A click or the wheel leaves the mouse to the terminal until the
next number. Text that you type goes to the next prompt.
`LYREN_MOTION=reduced` keeps the strings plain and still. `.work/x.log` has
the full output of the last run. The launcher prints plain lines in CI, with
`NO_COLOR=1` or `TERM=dumb` and when stdout or stderr is redirected.

See the [first project guide](lyren/build/#native-binaries-in-new-projects)
to build an executable or the [Linux replay guide](.x/checks.md) to
compare the compiler with the seed and run the [test corpus](tests/).
[CI reports](https://github.com/ubugeeei-prod/lyren/actions/workflows/resources.yml)
track [coverage](.x/coverage.md), resource use and [source languages](.x/languages.md).

## Read the design

- [Design notes](lyren/.x/spec/00-design.md) · [Specification](lyren/.x/spec/) · [Decisions](lyren/.x/spec/37-decisions.md) · [Open questions](lyren/.x/spec/39-open.md)
- [Examples](lyren/compiler/examples/) · [Compiler](lyren/compiler/) · [Standard library](lyren/std/) · [Editor](lyren/lsp/) · [Coda](coda/) · [Tono](tono/)
- [Performance goals](.x/bench/performance.md) · [Benchmarks](.x/bench/) · [Contributing](.github/CONTRIBUTING.md)
- Japanese design book ([PDF](lyren/.x/book/language-design.pdf) · [HTML](lyren/.x/book/language-design.html), download and open locally). The PDF still shows the former names `lr` and `.lr` and the former notation, in which `=` binds, `==` compares and `:=` declares a nominal type.

Lyren combines *lyre* with the end of *seven*. Its seven starting points
were Rust, OCaml, Lean, Cubical Agda, Haskell, MoonBit and Go. Source files use `.lyr`.
