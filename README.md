# Lyren

<p align="center">
  <img src="site/public/assets/strings.jpg" width="544"
       alt="Lyren — The fabric of computation. Ivory and blue strings frame the stars of Lyra.">
</p>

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

This is [frames.lyr](lyren/compiler/examples/next/frames.lyr). Each idea below has an
[example](lyren/compiler/examples/README.md) to run and a twin with one mistake, which
the compiler refuses.

[Syntax](#one-shape-for-every-case) · [Effects](#effects-in-the-type) ·
[Memory](#memory-without-a-collector) · [Types and proofs](#types-are-statements) ·
[Self-hosting](#lyren-builds-lyren) · [Builds](#small-and-fast-builds)

## One shape for every case

```lyren
let coin := (
  | copper
  | silver
  | gold
)

let worth : coin -> u32 :=
  | copper -> 1
  | silver -> 20
  | gold   -> 400
```

- **One sign for every case.** A line that starts with `|` is a case of a type, a
  function, a `match` or a handler of effects.
- **One way to define.** Types, functions, constants and proofs all read
  `let name : type := value`.
- **Top to bottom.** `main` comes first and what it uses follows, in any order.
- **Few parentheses.** Functions take their inputs one by one, and `some 4 |> map grow`
  reads in the order in which it runs.
- **Nobody aligns by hand.** `lyr fmt` lines up arrows, labels and `:=`.

## Effects in the type

Whatever a function does besides giving a result stands behind the slash of its type.
Here it asks for a tax rate, and the caller answers:

```lyren
let main :=
  | () ->
    log "Japan:   ${with (taxed 10) (total 200)}"
    log "Germany: ${with (taxed 19) (total 200)}"

let total : u32 -> u32 / rate :=
  | net -> net + div (net * rate ()) 100

let rate : () -> u32 / rate

let taxed : u32 -> (() -> a / (rate, e)) -> a / e :=
  | percent -> (
    | (rate () k) -> k percent
    | x           -> x
  )
```

- **No hidden control flow.** Without the `/ rate` the compiler refuses `total`.
- **One mechanism.** [Failures](lyren/compiler/examples/next/failures.lyr),
  [tasks](lyren/compiler/examples/next/tasks.lyr), state and allocation stand in the same
  row. A failure needs no exception, and a task cannot outlive its scope.
- **Yours to define.** `rate` is no part of the language. A test can answer it with
  another handler and leave `total` as it is.

This is [effects.lyr](lyren/compiler/examples/next/effects.lyr), and it compiles to a
native program. [Operations and handlers](lyren/elaborate/handlers.md) has the limits.

## Memory without a collector

- **One owner.** A value goes away where its owner ends, in a fixed order. There is no
  garbage collector and no reference count. A loan reads or changes the value
  meanwhile, and [using it after a move](lyren/compiler/examples/next/reject/owners.lyr)
  does not compile.
- **You say where memory comes from.** `with (alloc scratch) (work ())` serves each
  allocation of `work` from [an arena](lyren/compiler/examples/next/arenas.lyr), which
  gives everything back at once.
- **What needs no memory takes none.** Tuples, records and functions held in a value
  are plain machine words. A function that ends by calling itself runs in one frame.
- **Work moves to the compiler.** `comptime` leaves [a finished
  table](lyren/compiler/examples/next/tables.lyr) in the program, and a proved bound
  leaves no check.

Still to come are updates in place for a value with one owner, and results that are built
where the caller wants them. The [plan](coda/optimizations/memory.md) compares 21 such
optimizations with LLVM, MLIR, V8, JavaScriptCore, Cranelift and Zig.

## Types are statements

A type can say more than how many bytes a value has. By the correspondence of Curry and
Howard it is a statement, and a program of that type is the proof:

| Statement | Type | Proof |
| --- | --- | --- |
| p and q | `(p, q)` | A pair of both proofs |
| p or q | a sum with two cases | One of the cases |
| If p, then q | `p -> q` | A function |
| P holds for every n | `∀ (n : nat) -> P n` | A function that takes n |
| P holds for some n | `(n : nat, P n)` | A number and a proof about it |
| x is y | `x = y` | `refl`, if both compute to the same |

```lyren
// From "p and q" follows "q and p".
let and_swap :=
  | {p q : type 0} (h : (p, q)) : (q, p) -> (h.1, h.0)

// Some number is its own double.
let own_double : (n : nat, 2 * n = n) := (0, refl)
```

- **Dependent types.** A type may name a value. If `xs : vec a m` and `ys : vec a n`,
  then [append](lyren/compiler/examples/dependent/numbers.lyr) gives a `vec a (m + n)`,
  so a wrong length is a type error.
- **Universes.** A type is a value, so it has a type: `u32 : type 0`, `type 0 : type 1`
  and so on. One [`twice`](lyren/compiler/examples/dependent/levels.lyr) over a level `u`
  repeats a function on numbers and one on types.
- **Equality you can compute with.** Proofs of `x = y` are
  [cubical paths](lyren/compiler/examples/dependent/paths.lyr). Two functions with equal
  results are equal, and a type can have [paths of its
  own](lyren/compiler/examples/dependent/circle.lyr), as the circle has.
- **Nothing left at run time.** Proofs, levels and types [leave no
  code](lyren/compiler/dependent/polymorphism.md).

The snippet is from [logic.lyr](lyren/compiler/examples/dependent/logic.lyr). This checker
is still a [part of its own](#what-works-today): it does not check the programs above yet.

## Lyren builds Lyren

The compiler, the build system, the test runner, the formatter, the language server and
the optimizer are written in Lyren, and a boot needs no other compiler. It starts from
two small files: a 171 KB image of the compiler, and a translator to machine code, which
has 71 KB on Linux. From there it compiles the whole toolchain from the sources of your
checkout. The compiler compiles itself on the way, and that has to give [the same image
again](lyren/bootstrap/c0/core/README.md#rebuild-the-compiler), byte for byte.

## Small and fast builds

| Step | Time |
| --- | ---: |
| `./x boot` in a fresh checkout, the whole toolchain from source | 12 s |
| `lyr build` of all 63 programs of this workspace | 1.7 s |
| The same after a change in one file, or in none | 0.1 s |
| `lyr check` of the example above | 0.03 s |

Measured on 25 December 2026 on an Apple M5 Pro that had other work to do.

- **Nothing is built twice.** A product is used again if its whole input is the same,
  byte for byte and not only by a hash. All others build side by side.
- **Kind to your disk.** After those steps `.work` took 37 MB. What lyr keeps there has
  a [budget](lyren/build/README.md#budget-of-the-cache), 512 MiB unless you set another
  one, and what was not used for the longest time goes first.
- **Kind to your memory.** Building the compiler peaks at 2.2 MB. CI has a
  [ceiling](.x/resources.lyr) for that, for the size of each tool and for the storage.
- **Small programs.** `frames` above is a native program of 85 KB.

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
lyr=$(cat .work/boot-path)
"$lyr" exec lyren/compiler/examples/next/frames.lyr
"$lyr" build lyren/compiler/examples/next/frames.lyr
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
| `lyr check FILE` | Check a file without running it |
| `lyr exec FILE` | Check a file and run it in the evaluator |
| `lyr build FILE` | Compile a file to a native program |
| `lyr fmt --write FILE` | Format a file in place |
| `lyr new NAME` | Start a [project](lyren/build/README.md#native-binaries-in-new-projects) |
| `lyr editor setup` | Connect [your editor](lyren/editors/README.md) |

## What works today

The language arrives in three parts, which are still separate:

| Part | Try it with | Today |
| --- | --- | --- |
| The [language of the design](lyren/build/next.md), as above | `lyr new`, or `dialect := full` in a [package](lyren/build/next.md#dialects) | Checks, runs and compiles small programs. It says `Not checked yet` about the rest. |
| [Dependent types and proofs](lyren/compiler/dependent/README.md) | `check --dependent` | Checks proofs, also with cubical paths. It is not joined with the part above yet. |
| [S0](lyren/.x/spec/s0/README.md), a small subset | `dialect := s0` | The compiler and its tools are written in it and rebuild themselves. |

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

## License

Lyren is under the [Apache License 2.0](LICENSE). Data of the Unicode Character Database,
in the [tables](lyren/std/text/unicode/README.md#licence) of the standard library and in
its tests, is under the [Unicode License
V3](lyren/std/text/unicode/tables/LICENSE.txt).
