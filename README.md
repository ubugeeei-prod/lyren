# Lyren

Lyren is a functional language for low-latency systems programming and
machine-checked proofs. You write a parser once, borrow its input, let the compiler
prove that every read stays in bounds, and get a tight native loop without a garbage
collector.

> **Pre-alpha.** The compiler builds itself, and small programs run natively. Syntax,
> semantics and file formats still change without notice.

[Get started](#get-started) · [Examples](lyren/compiler/examples/README.md) ·
[Specification](lyren/.x/spec/README.md) · [Contribute](.github/START_HERE.md)

## A first look

The first two bytes of a packet hold its length:

```lyren
let main :=
  | () ->
    let packet : array u8 4 := [1, 44, 7, 9]
    log (told packet[0..4])
    log (told packet[0..1])

let told : ref (slice u8) -> string :=
  | packet -> match length packet with
    | some n -> "the frame has ${n} bytes"
    | none   -> "the packet is too short"

let length : ref (slice u8) -> option u16 :=
  | xs when 2 ≤ slice.len xs -> some ((u16 xs[0] << 8) | u16 xs[1])
  | _                        -> none
```

```text
the frame has 300 bytes
the packet is too short
```

- **Nothing is copied.** `packet[0..4]` lends the bytes, and `ref` says so in the type.
- **No read is checked at run time.** The guard `2 ≤ slice.len xs` proves both.
- **A missing proof is no crash.** With `1 ≤ slice.len xs` the compiler does not build
  the program and points at `xs[1]`.

This is [frames.lyr](lyren/compiler/examples/next/frames.lyr). More to try:

| Idea | Example |
| --- | --- |
| A value has one owner, and loans read it | [owners](lyren/compiler/examples/next/owners.lyr) |
| The type of a function says how it can fail | [failures](lyren/compiler/examples/next/failures.lyr) |
| A task cannot outlive its scope | [tasks](lyren/compiler/examples/next/tasks.lyr) |
| You choose where memory comes from | [arenas](lyren/compiler/examples/next/arenas.lyr) |
| The compiler computes a table ahead of time | [tables](lyren/compiler/examples/next/tables.lyr) |
| A program and a proof about it stand side by side | [append](lyren/compiler/examples/dependent/append.lyr) |

## Get started

Use a checkout that you trust, since a build runs its tasks without a sandbox.

| System | Before the first boot |
| --- | --- |
| Any, with [Nix](https://nixos.org/download/) | `./x dev` opens a shell with all tools |
| Mac with Apple silicon | `xcode-select --install` |
| Linux on x86-64 | Bash and GNU coreutils |
| Windows on x86-64 | `wsl --install`, then `./x.ps1` in place of `./x` |

Build the toolchain, then run the example and compile it:

```sh
./x boot
lyren=$(cat .work/boot-path)
"$lyren" exec --next lyren/compiler/examples/next/frames.lyr
"$lyren" build --next lyren/compiler/examples/next/frames.lyr
.work/next/frames
```

The [setup guide](.x/setup.md) has the details of each system, other linkers and what to
do if a boot fails.

## Everyday commands

| Command | What it does |
| --- | --- |
| `./x` | List all tasks |
| `./x boot` | Build the toolchain again after a pull |
| `./x check` | Run lint and tests side by side |
| `./x build` | Build every program of the workspace |
| `lyren check --next FILE` | Check a file without running it |
| `lyren exec --next FILE` | Check a file and run it in the evaluator |
| `lyren build --next FILE` | Compile a file to a native program |
| `lyren fmt --write FILE` | Format a file in place |
| `lyren new NAME` | Start a [project](lyren/build/README.md#native-binaries-in-new-projects) |
| `lyren editor setup` | Connect [your editor](lyren/editors/README.md) |

## What works today

The language arrives in three parts, which are still separate:

| Part | Try it with | Today |
| --- | --- | --- |
| The [language of the design](lyren/build/next.md), as above | `--next` | Checks, runs and compiles small programs. It says `Not checked yet` about the rest. |
| [Dependent types and proofs](lyren/compiler/dependent/README.md) | `check --dependent` | Checks proofs, also with cubical paths. It is not joined with the part above yet. |
| [S0](lyren/.x/spec/s0/README.md), a small subset | no flag | The compiler and its tools are written in it and rebuild themselves. |

[Coverage](.x/coverage.md) counts the rules that have tests, and
[Start here](.github/START_HERE.md) lists what is missing.

## Find your way

| Folder | What is inside |
| --- | --- |
| [lyren/compiler](lyren/compiler/README.md) | The bootstrap compiler, the proof checker and the examples |
| [lyren/elaborate](lyren/elaborate/README.md) | The checker of the language: types, ownership and effects |
| [lyren/std](lyren/std/README.md) | The standard library |
| [coda](coda/README.md) | The intermediate representation, its optimizer and the machine code |
| [tono](tono/README.md) | The solver that proves bounds |
| [lyren/lsp](lyren/lsp/README.md) | The language server |
| [tests](tests/README.md) | The test corpus |

## Read more

- **The language:** [design notes](lyren/.x/spec/00-design.md),
  [specification](lyren/.x/spec/README.md), [decisions](lyren/.x/spec/37-decisions.md)
  and [open questions](lyren/.x/spec/39-open.md)
- **Speed:** [goals](.x/bench/performance.md) and [benchmarks](.x/bench/)
- **Working on Lyren:** [start here](.github/START_HERE.md),
  [contributing](.github/CONTRIBUTING.md), [principles](.github/ENGINEERING.md) and
  [workflows for people and agents](AGENTS.md#select-the-work)
- **Security:** [private reports](.github/SECURITY.md)
- **Japanese design book:** [PDF](lyren/.x/book/language-design.pdf) and
  [HTML](lyren/.x/book/language-design.html), to download and open. The PDF still shows
  an older notation and the former name `lr`.

The name joins *lyre* with the end of *seven*, for the seven languages it started from:
Rust, OCaml, Lean, Cubical Agda, Haskell, MoonBit and Go.
