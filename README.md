# Lyren

<p align="center">
  <img src="site/public/assets/strings.jpg" width="660"
       alt="Lyren — The fabric of computation. Ivory and blue strings frame the stars of Lyra.">
</p>

<p align="center">
  <a href="https://lyren.cc/learn/reading/">Documentation</a> ·
  <a href="https://lyren.cc/ja/learn/reading/">日本語ドキュメント</a> ·
  <a href="#get-started">Get started</a> ·
  <a href="lyren/examples/README.md">Examples</a> ·
  <a href="https://lyren.cc/playground/">Web Playground</a> ·
  <a href="https://github.com/lyren-lang/lyren/releases">Nightlies</a> ·
  <a href="lyren/.x/spec/README.md">Specification</a> ·
  <a href=".github/START_HERE.md">Contribute</a>
</p>

**Lyren is a functional language for systems programming.** You can lend a value
without giving up ownership, name effects in a function's type and use a guard
to prove that an array access is safe.

> **Pre-alpha.** New projects use Lyren by default. See
> [what works today](#what-works-today) for proof checking and bootstrap limits.

## Get started

Try the [playground](https://lyren.cc/playground/), [start a project](#start-a-project)
with Nix or download a [Linux x86-64 nightly](.x/nightly/README.md#try-a-build).

To run the packet parser below, open Bash at the root of a trusted checkout.
Build tasks run without a sandbox. On Apple silicon you need the Xcode Command
Line Tools. On Linux x86-64 you need procfs, Git, GNU coreutils, findutils,
grep, sed and awk. See [setup](.x/setup.md) for Nix, WSL 2 and boot problems.

```sh
./x boot
lyr=$(cat .work/boot-path)
"$lyr" run lyren/compiler/examples/next/frames.lyr
"$lyr" run --interpret lyren/compiler/examples/next/frames.lyr
```

`run` builds a native program and stops if compilation fails.
Use `--interpret` to run the same source through the [evaluator](lyren/interpret/).
Both runs give the output below. Keep this shell open for the other examples.

## A first look

The packet declares a length of 300 in its first two bytes. Lend the
[parser](lyren/compiler/examples/next/frames.lyr) the whole header, then just one byte.

```lyren full
let env.core.(
  array.(array, slice),
  effect.(fail),
  failure.(oom),
  mem.(alloc, ref),
  num.(u8, u16),
  option.(none, option, some),
  text.(string),
)
let env.std.io.(println)

let main :=
  | () ->
    let packet : array u8 4 := [1, 44, 7, 9]
    println (told packet[0..4])
    println (told packet[0..1])

let told : ref (slice u8) -> string / alloc, fail oom :=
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
value ()
```

The guard proves both reads safe on the first branch. The second branch
handles the short slice. Both slices borrow the original array.

Weaken the guard by one and the compiler points to the second read.

```diff
- | xs when 2 ≤ slice.len xs -> some ((u16 xs[0] << 8) | u16 xs[1])
+ | xs when 1 ≤ slice.len xs -> some ((u16 xs[0] << 8) | u16 xs[1])
```

> `error[N30]` Nothing shows that the index 1 is below the length of xs.

`"$lyr" check lyren/compiler/examples/next/reject/frames.lyr` exits with status 1.
[Rejected version](lyren/compiler/examples/next/reject/frames.lyr) ·
[Full diagnostic](lyren/compiler/examples/next/transcript.txt)

[Pipelines](#pipelines-and-overloads) · [Syntax](#clauses) ·
[Effects](#effects-in-the-type) ·
[Memory](#memory-without-a-collector) · [Types and proofs](#dependent-types-and-proofs) ·
[SIMD and GPU](#native-simd-and-gpu-compute) · [Self-hosting](#self-hosting)

## Pipelines and overloads

Read `items |> filter even |> map square |> sum` from left to right. Each
stage takes the previous result as its last argument. For the numbers from
2 through 6, the filter keeps 2, 4 and 6. Their squares add up to 56.

The [same program](tests/stdlib/iter/squares.lyr) also squares a single byte.
The item type tells `map` which clause of `square` to call.

```lyren full
let env.core.num.(u8, u32)

let square :=
  | (n : u32) : u32 -> n * n
  | (n : u8)  : u32 -> u32 n * u32 n
```

The second clause widens the byte before multiplication, so 255 gives
65,025. Run both pipelines [after boot](#get-started).

```sh
"$lyr" exec --interpret tests/stdlib/iter/squares.lyr
"$lyr" exec --native tests/stdlib/iter/squares.lyr
```

Both print `value (56, 65025, 0, ok 4294967295, err too_large)`. The last
three results test an empty source, the largest sum that fits in a `u32`
and the first addition that overflows.
[Summing a pull source](lyren/std/iter.md#summing-a-pull-source)
explains how the caller handles that failure.

## Clauses

Two tasks square their arguments. Each [`spawn`](lyren/.x/spec/29-concurrency.md#spawning-a-task)
gives a future to the enclosing scope before either result is awaited.

```lyren full
let env.core.(
  effect.(fail, log),
  failure.(oom),
  mem.(alloc),
  num.(u32),
  task.(future, scope, spawn),
  text.(string),
)
let env.std.io.(println)

let main :=
  | () -> with scope
    let left  := spawn (future (work "left"  3))
    let right := spawn (future (work "right" 4))
    left.await + right.await

let work : string -> u32 -> u32 / log, alloc, fail oom :=
  | name n ->
    println "${name} works"
    n * n
```

[This program](lyren/compiler/examples/next/tasks.lyr) returns **25**.
Every function clause starts with `|`, even when there is only one.
The same bar introduces variants of a type and cases of an effect handler. The type
of `work` says exactly which effect the caller must account for.

## Effects in the type

The effects a function requires appear after the slash in its type. Here
`total` asks for a tax rate and the caller supplies a different answer each time.

```lyren full
let env.core.(arith.(div), num.(u32))
let env.std.io.(println)

let main :=
  | () ->
    let japan := with taxed 10
      total 200
    let germany := with taxed 19
      total 200
    println "Japan:   ${japan}"
    println "Germany: ${germany}"

let total : u32 -> u32 / rate :=
  | net -> net + div (net * rate ()) 100

let rate : () -> u32 / rate

let taxed : u32 -> (() -> a / (rate, e)) -> a / e :=
  | percent -> (
    | (rate () k) -> k percent
    | x           -> x
  )
```

Omit `/ rate` and the compiler [rejects
`total`](lyren/compiler/examples/next/reject/effects.lyr). A test can supply
its own handler without changing `total`.
[effects.lyr](lyren/compiler/examples/next/effects.lyr) compiles to a native program.
See [operations and handlers](lyren/elaborate/handlers.md) for the limits.

## Memory without a collector

In [tables.lyr](lyren/compiler/examples/next/tables.lyr), `comptime` builds the
Gray code table `[0, 1, 3, 2]` before the program runs.

```lyren full
let env.core.(array.(array), num.(u32))

let codes : array u32 4 := comptime [gray 0, gray 1, gray 2, gray 3]

let gray : u32 -> u32 :=
  | n -> n ^ (n >> 1)
```

- **Ownership.** A loan lets another function use a value. A move hands it
  over, and [using it again](lyren/compiler/examples/next/reject/owners.lyr)
  fails to compile. For shared ownership, [`rc` and `arc`](lyren/elaborate/sharing.md)
  count references explicitly.
- **Allocation.** In [arenas.lyr](lyren/compiler/examples/next/arenas.lyr),
  `with alloc scratch` puts both boxes in one arena. The arena gives their
  storage back all at once.

## Native SIMD and GPU compute

[After boot](#get-started), try these commands from the repository root without a GPU.

```sh
"$lyr" run --dialect full tests/compiler/judgments/cases/lanes_alias.lyr
"$lyr" run tests/stdlib/gpu/ordinary.lyr
"$lyr" check tests/stdlib/gpu/total.lyr
```

The [first program](tests/compiler/judgments/cases/lanes_alias.lyr) adds two
vectors of four bytes and checks that every lane holds 7. It prints `value true`.
[Coda](lyren/coda/README.md#vectors-of-lanes) uses native vector instructions
on Apple silicon and Linux x86-64. The [evaluator](lyren/elaborate/lanes.md#where-vectors-run)
works lane by lane and accepts some forms that native builds refuse.

The [second program](tests/stdlib/gpu/ordinary.lyr) uses `gpu.offload` to describe
a kernel. An ordinary call sums 1 through 129 on the CPU and adds the seed 1,
printing `value 8386`. The last command checks [a call to
`gpu.dispatch`](tests/stdlib/gpu/total.lyr) without running it.

[Build `compile_spirv`](coda/spirv/README.md#try-it) to emit SPIR-V for
[recognized loops](coda/spirv/teams.md#recognizing-a-loop). The
[dispatch example](lyren/std/shader/teams.md#offload-an-ordinary-loop) shows how
to run `vulkan --typed PROGRAM FILE` with the program and its matching shader.
Without the [Vulkan host](lyren/std/shader/compute.md#a-vector-and-a-scalar),
[dispatch fails](lyren/std/gpu.md#native-session).

## Dependent types and proofs

A vector counts its elements in its type. Concatenate two vectors in both
orders. The implementation computes a length of `(m + n) + (n + m)`.
The result type promises `2 * (n + m)`. The dependent checker verifies
that they agree for every pair of lengths.

<p align="center">
  <img src="site/vectors.svg" width="720"
       alt="The pair 7, 8 and the singleton 9 become the six elements 7, 8, 9, 9, 7, 8.">
</p>

```lyren
let env.core.num.(nat, u32)
let env.core.universe.(type)

let doubled :
  ∀ {a : type 0} {m : nat} -> vec a m -> ∀ {n : nat} -> vec a n ->
    vec a (2 * (n + m)) :=
  | xs ys -> append (append xs ys) (append ys xs)

let pair : vec u32 2 := cons (7, cons (8, nil))

let one : vec u32 1 := cons (9, nil)

let six : vec u32 6 := doubled pair one
```

Change the final `6` to `5` and the declaration fails to type-check.
[Read the vector definition and proof](lyren/compiler/examples/dependent/numbers.lyr) ·
[See the diagram source](site/ui/vector.lyr)

The same checker accepts a polynomial identity by normalization.

```lyren
let env.core.num.(nat)
let env.core.proof.(refl)

let square : ∀ (m n : nat) -> (m + n) * (m + n) = m * m + 2 * m * n + n * n :=
  | m n -> refl
```

- **Universes.** A type is a value, so it has a type: `u32 : type 0`, `type 0 : type 1`
  and so on. One [`twice`](lyren/compiler/examples/dependent/levels.lyr) over a level `u`
  repeats a function on numbers and one on types.
- **Equality you can compute with.** Proofs of `x = y` are
  [cubical paths](lyren/compiler/examples/dependent/paths.lyr). Two functions with equal
  results are equal, and a type can have [paths of its
  own](lyren/compiler/examples/dependent/circle.lyr), as the circle has.
- **Specialization.** For [programs it can lower to S0](lyren/compiler/dependent/specialize.md),
  the specializer removes levels, types and proofs used only as evidence.

[After boot](#get-started), check both examples with
`"$lyr" check --dependent lyren/compiler/examples/dependent/numbers.lyr`.
Success is silent. For propositions as types, start with
[logic.lyr](lyren/compiler/examples/dependent/logic.lyr).

## Self-hosting

Lyren's compiler and tools are written in Lyren. A [native seed](lyren/bootstrap/b0/native/README.md)
translates the checked-in compiler image to machine code. The compiler then
[rebuilds itself](lyren/bootstrap/c0/core/README.md#rebuild-the-compiler)
from source. The two images must agree byte for byte.

## Build time and disk use

On 26 December 2026, `lyr build //bootstrap:compiler` took a median of 36.0 ms
without the target's cache key and 19.7 ms on repeat builds. The
[measurements and recipe](.x/bench/latency.md) cover 20 runs each on an Apple
M5 Pro with macOS 26.4.1 at `5ee7910888`.

The [cache budget](lyren/build/README.md#budget-of-the-cache) defaults to 512 MiB.
Current build products can stay even when `.work` exceeds the budget.

## Start a project

With [Nix](https://nixos.org/download/) on Apple silicon or Linux x86-64, try
`lyr` without a checkout. Enable `nix-command` and `flakes`. On a Mac install
the Xcode Command Line Tools first.

```sh
lyren=tarball+https://github.com/lyren-lang/lyren/archive/refs/heads/main.tar.gz
nix run "$lyren" -- new hello
cd hello
nix shell "$lyren" -c lyr check
nix shell "$lyren" -c lyr build
nix shell "$lyren" -c lyr run
nix shell "$lyren" -c lyr test
```

`lyr run` reuses the build and prints `Hello, hello!`. The default
[`dev` profile](lyren/build/README.md#native-binaries-in-new-projects) builds
a native executable. Run `lyr test` to check the two greetings in the suite.
See how to [pin Lyren](.x/setup.md#pin-lyren-in-a-flake) or use
[`pkgs.callPackage ./package.nix { }`](.x/setup.md#use-your-own-nixpkgs) without flakes.

## Everyday commands

At the [repository root](#get-started), use `"$lyr"` in place of `lyr`.

| Command | What it does |
| --- | --- |
| `./x` | List all tasks |
| `./x boot` | Build the toolchain again after a pull |
| `./x check` | Run the [workspace checks](.config.lyr) |
| `./x build` | Build the workspace binaries |
| `lyr check` | Check the project without running it |
| `lyr run` | Build and run the only binary in the current package or workspace |
| `lyr run --bin NAME` | Choose a binary by name |
| `lyr build` | Build the binaries without running them |
| `lyr test` | Run the project's tests |
| `lyr task NAME` | Run a [configured task](lyren/build/README.md#tasks) and its prerequisites |
| `lyr check FILE.lyr` | Check a file without running it |
| `lyr run FILE.lyr -- ARG` | Run a file and pass one argument to the program |
| `lyr run --interpret FILE.lyr` | Evaluate a Lyren program |
| `lyr build FILE.lyr` | Compile a Lyren program to a native executable |
| `lyr test FILE.lyr` | Run a test suite |
| `lyr fmt --write FILE` | Format a file in place |
| `lyr fix --write FILE` | Add missing [imports](lyren/build/commands.md#missing-imports) to a file |
| `lyr expand FILE` | Show what its [macros and operators](lyren/elaborate/expansions.md) stand for |
| `lyr complete LINE COLUMN FILE` | Show in-scope [completions](lyren/lsp/completion.md) for a name |
| `lyr reparse OLD NEW` | Show which declarations an [edit leaves alone](lyren/syntax/reread.md) |
| `lyr new NAME` | Start a [project](lyren/build/README.md#native-binaries-in-new-projects) |
| `lyr editor setup` | Connect [your editor](lyren/editors/README.md) |
| `lyr dap` | Let an editor [debug a Lyren program](lyren/cli/dap.md) |

## What works today

| Part | How to select it | What it does |
| --- | --- | --- |
| [Lyren](lyren/build/commands.md) | Default, or `dialect := full` inside an S0 project | Check, evaluate or compile programs like the packet parser. |
| [Dependent checker](lyren/compiler/dependent/README.md) | `lyr check --dependent FILE` | Check types and proofs, including cubical paths. |
| [Bootstrap](lyren/.x/spec/s0/README.md) | `dialect := s0` | Rebuild the compiler and the tools that still require S0. |

You can [override the package dialect](lyren/build/commands.md#dialects) with
`--dialect full` or `--dialect s0`. A file can pass `check` and still be
[unsupported](lyren/build/commands.md#tests) by the evaluator or compiler.

The [template queue](lyren/compiler/macros/queue/slots.lyr),
[reactive graph](lyren/std/reactive/signal.lyr), [cache policy](lyren/std/web/policy/cache.lyr)
and [animation curves](site/core/motion.lyr) are examples of Lyren in this repository.

[Coverage](.x/coverage.md) counts the rules that have tests, and
[Start here](.github/START_HERE.md) lists what is missing, and
[goals without an end](.github/GOALS.md) the long aims.

### Where Lyren runs

The [boot script](.x/boot.sh) builds `lyr` on Linux x86-64 and Apple silicon.
[Coda](coda/targets/README.md) can also generate programs for other machines.
Only the two boot hosts have native build profiles.

| System and processor | `lyr` and `./x boot` | Program output | Where the tests run |
| --- | --- | --- | --- |
| [Linux x86-64](.x/setup.md#on-linux) | Native | ELF | [Native suites](tests/compiler/native/README.md) on Linux x86-64 |
| [macOS on Apple silicon](.x/setup.md#on-apple-silicon) | Native | Mach-O after linking | [Mac workflow](.github/workflows/mac.yml) on Apple silicon |
| [Linux AArch64](.x/setup.md#on-linux-aarch64) | `lyr` only, packed on Linux x86-64 | Static ELF | [Suites 74 and 88](tests/compiler/coda/linux/README.md) in QEMU, and the [arm workflow](.github/workflows/arm.yml) on an AArch64 machine |
| Linux RISC-V 64, LoongArch64, s390x and ppc64le | No host driver | Static ELF | [Suites 76–79](tests/compiler/coda/linux/README.md) in QEMU |
| [Windows x86-64](.x/setup.md#on-windows) | Linux driver through WSL 2 | Native PE | [Suites 90 and 91](tests/compiler/coda/windows/README.md) build on Linux and run the programs on Windows without WSL |
| Cortex-M3 board | No host driver | Flash image | [Suite 81](tests/compiler/coda/board/README.md) in QEMU |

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
  [contributing](.github/CONTRIBUTING.md),
  [authorship and merging](.github/CONTRIBUTING.md#commit-and-merge-policy),
  [principles](.github/ENGINEERING.md) and
  [workflows for people and agents](AGENTS.md#select-the-work)
- **People:** [contributors](https://lyren.cc/contributors/)
- **Security:** [private reports](.github/SECURITY.md)
- [Japanese design book](https://lyren.cc/book/), draft 0.15, one page without scripts

The name joins *lyre* with the end of *seven*, for the seven languages it started from:
Rust, OCaml, Lean, Cubical Agda, Haskell, MoonBit and Go.

## License

Lyren is under the [Apache License 2.0](LICENSE). Data from the Unicode Character Database,
in the [tables](lyren/bootstrap/text/unicode/README.md#licence) of the standard library and in
its tests, is under the [Unicode License
V3](lyren/bootstrap/text/unicode/tables/LICENSE.txt).
