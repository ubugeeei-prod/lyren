# Are We Fast Yet

[Benchmarks](../README.md)

[Are We Fast Yet](https://github.com/smarr/are-we-fast-yet) of Stefan Marr compares
compilers by programs that do the same work in the same way in each language. These are
12 of its 14 benchmarks in Lyren, after the JavaScript of commit `18be356`. DeltaBlue and
Richards are not here, since no open license for them was found. Each program runs as many
iterations as the `rebench.conf` of the original asks for, checks the answers as that does
and prints a line that depends on them.

| Program | Work | Iterations |
| --- | --- | ---: |
| `json` | A reader of JSON for the 25,820 bytes of [request.json](request.json) | 100 |
| `cd` | Collisions among aircraft, with [red-black trees](red_black.lyr) | 250 |
| `havlak` | The loops of a control flow graph, with a [dictionary](numbers.lyr) | 1,500 |
| `bounce` | Balls in a box | 1,500 |
| `list` | Recursion on linked lists | 1,500 |
| `mandelbrot` | Floating numbers in a loop | 500 |
| `nbody` | Floating numbers in records | 250,000 |
| `permute` | The orders of seven numbers | 1,000 |
| `queens` | Eight queens on a board | 1,000 |
| `sieve` | Prime numbers | 3,000 |
| `storage` | A tree of arrays | 1,000 |
| `towers` | The towers of Hanoi | 600 |

[som.lyr](som.lyr) is what they need of the small library of collections that the original
brings along, since a comparison of compilers leaves out the libraries of the languages.

## Run them

[report.lyr](report.lyr) supplies the build arguments and version
windows. The [entry point](../reports/awfy_host.lyr) uses the same
[driver](../core/driver.lyr) and [native host](../reports/host.lyr) as
the library report. Run from the repository root on Linux x86-64 or
Apple silicon after `./x boot`.

```sh
work=$(mktemp -d)
tools=$(dirname "$(cat .work/boot-path)")
bash .x/join.sh --tools "$tools/workspace-tools" -- \
  .x/bench/reports/report_imports.lyr lyren/build/native/records.lyr \
  .x/native_host.lyr .x/bench/reports/host.lyr .x/bench/reports/awfy_host.lyr |
  "$tools/bind" | "$tools/link" > "$work/report"
if [ "$(uname -s)" = Darwin ]; then
  mv "$work/report" "$work/report.o"
  /usr/bin/ld -arch arm64 -platform_version macos 13.0 13.0 \
    -syslibroot "$(xcrun --sdk macosx --show-sdk-path)" -lSystem \
    -o "$work/report" "$work/report.o"
fi
chmod 700 "$work/report"
"$work/report" "$tools/lyr" "$work" 5
```

The last number is how many times each program runs. The report stops at a wrong answer.
Check a program directly with `"$tools/lyr" check .x/bench/awfy/json.lyr`.
Run `"$tools/lyr" exec --native .x/bench/awfy/check_report.lyr` and repeat
with `--interpret` to check the version windows, including a failed command.

To check that a round still does all its work, try these changes in separate
scratch copies and build each with `lyr build`.

- In [bounce.lyr](bounce.lyr), replace `horizontal | vertical` with
  `horizontal + vertical`. Expect `Bounce 0`. A ball that crosses two walls
  in one step must reverse both velocities but count as just one bounce.
- In [sieve.lyr](sieve.lyr), change the 125 batches of 40 flags to 124 or 126.
  Both must print `Sieve 0`. An extra batch leaves the first 5,000 flags and the
  count of 669 primes unchanged.
- Copy [som.lyr](som.lyr) beside [json.lyr](json.lyr). In `benchmark`, give
  `letters` alone a separate `arena 256`. With [request.json](request.json) on
  standard input, expect `Json 0`. The reader can still count 156 operations
  when the arena refuses to store part of a string.

## Compare two revisions

[compare.lyr](compare.lyr) says whether a change made a program slower. It builds each
program with two compilers and runs them in turn:

```sh
lyr=$(cat .work/boot-path)
"$lyr" exec .x/bench/awfy/compare.lyr -- OLD NEW WORK [--cpu N] \
  [--pairs N] [--limit SECONDS] [--strict] [NAME...]
```

- `OLD` and `NEW` are each a `lyr`, such as the one that `.work/boot-path` of a checkout
  names. `LYR@FOLDER` takes the sources from another folder. So the same `LYR` with two
  folders measures a change of the sources, and two with one folder that of the compiler.
  Old compilers can lack what new sources use. Then give `OLD` its own folder.
- `WORK` gets the programs, what each build said, and all samples in `NAME.tsv`.
- Each round starts the old program, the new one and the old one again, and the order turns.
  A round in front of them does not count. There are at least 15 of them.
- `--cpu N` keeps the programs on one processor with `taskset` of Linux. Without it a
  system moves them around.
- With `--strict` the status is 1 if a program is slower. Nothing asks for that in CI, as
  nobody has measured how restless its machines are.

```text
| Program | Old ms | New ms | New / old | Middle half | Old / old | Middle half | Rounds slower | |
| nbody | 20.34 | 20.69 | 1.0093 | 1.0015 to 1.0316 | 1.0085 | 0.9990 to 1.0271 | 16 of 21 | same program |
| permute | 22.65 | 28.20 | 1.2470 | 1.2353 to 1.2651 | 0.9997 | 0.9885 to 1.0138 | 21 of 21 | slower |
```

These rows are from macOS on a busy M2 Max. The first one compared a compiler with itself. In
the second one the new source did 1,300 rounds in place of 1,000. The ratios are medians of
what the runs of one round gave, and `Old / old` says how far two runs of one program differ.
A row ends with

| Verdict | When |
| --- | --- |
| `slower`, `faster` | The middle half of `New / old` lies on one side of that of `Old / old` and of 1 |
| `no clear change` | It does not. Take more rounds or a quiet machine |
| `same program` | Both builds gave the same bytes |
| `missing`, `failed`, `timed out`, `wrong answer` | The build, the status, the limit or the line of [programs.tsv](programs.tsv) |

To find the commit that made a program slower, let Git run the comparison. In a worktree
of its own, with `OLD` from a good commit:

```sh
git bisect start BAD GOOD
git bisect run sh -c './x boot --jobs 2 || exit 125
  lyr=$(cat .work/boot-path)
  "$lyr" exec .x/bench/awfy/compare.lyr -- OLD "$lyr" WORK --strict list'
```

On macOS `/usr/bin/time -l` also counts instructions, which do not depend on other programs.

The other languages stand beside these programs if you build them first. Take those whose
compiler you have. A column stays empty without its program.

```sh
git clone https://github.com/smarr/are-we-fast-yet "$work/original"
git -C "$work/original" checkout 18be3568b637d26f84fb6b2d2aa108436cd7cfb9
CXX=g++ OPT=-O3 bash "$work/original/benchmarks/C++/build.sh"

git clone --depth 1 --branch v1.0.0 \
  https://github.com/wogikaze/are-we-fast-yet-ports "$work/ports"
for language in rust go zig moonbit; do sh "$work/ports/$language/build.sh"; done

"$work/report" "$tools/lyr" "$work" 5 "$work/original" "$work/ports"
```

The report starts with the version of each compiler and each checkout. That of C++ is the
`g++` in `PATH`.

The original brings C++ and the JavaScript that `node` runs. It has no Rust, Go, Zig or
MoonBit, so we [translated](https://github.com/wogikaze/are-we-fast-yet-ports) the same 12
programs. They have a repository of their own, since this one takes no more sources in
other languages.

The [column selector](../core/programs.lyr) chooses the checkout for both
the harness and its version. Without the ports checkout the four port
columns stay empty. Check the column order and missing checkouts with
`"$(cat .work/boot-path)" exec .x/bench/core/check_programs.lyr`.

The report prints the minimum and, in parentheses, the median in milliseconds.
Each process runs the benchmark once, leaving little time for a JIT to warm up.

## Results on 31 December 2026

The table shows medians of 15 runs after one warmup. The report and its children
ran on logical CPU 6 of a Compute Engine c4-standard-8 VM (Intel Xeon Platinum
8581C, Ubuntu 24.04.5, x86-64). Lyren includes process startup. The other
harnesses time only the benchmark.

To repeat the run, use `taskset -c 6` before the final report command above
and change the run count from 5 to 15.

The builds used Lyren `b272570bdf`, g++ 11.4 `-O3`, rustc 1.90 `-C opt-level=3`,
Go 1.27.5, Zig 0.17.1 `-O ReleaseFast`, moon 0.1.20261218 `--release` for
native code and Node 26.12.1. C++ and Zig omit bounds checks in these builds.

| Benchmark | Lyren | C++ | Rust | Go | Zig | MoonBit | Node |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| `json` | 8.4 | 98.1 | 15.8 | 27.8 | 23.1 | 13.1 | 61.9 |
| `cd` | 24.5 | 26.1 | 27.4 | 67.0 | 26.0 | 64.7 | 139.3 |
| `havlak` | 30.1 | 77.8 | 35.0 | 127.7 | 39.5 | 115.0 | 221.7 |
| `bounce` | 18.6 | 12.4 | 10.8 | 24.8 | 10.8 | 15.8 | 41.9 |
| `list` | 22.3 | 14.4 | 21.2 | 16.7 | 15.5 | 54.8 | 38.3 |
| `mandelbrot` | 29.6 | 28.3 | 30.0 | 29.7 | 30.1 | 29.2 | 36.4 |
| `nbody` | 15.4 | 22.0 | 8.0 | 16.1 | 8.4 | 11.3 | 21.2 |
| `permute` | 14.7 | 16.0 | 23.1 | 20.5 | 19.4 | 34.3 | 39.5 |
| `queens` | 6.5 | 9.6 | 9.6 | 13.2 | 5.4 | 11.6 | 33.3 |
| `sieve` | 28.4 | 21.8 | 17.7 | 22.7 | 14.6 | 25.6 | 56.4 |
| `storage` | 105.6 | 185.5 | 225.9 | 225.5 | 113.6 | 153.4 | 69.8 |
| `towers` | 12.4 | 16.0 | 13.5 | 13.0 | 13.5 | 26.6 | 34.6 |

The [earlier run](../native.md#floating-numbers-in-hardware--2026-12-27)
records the move to hardware floating-point arithmetic in `mandelbrot`,
`nbody` and `cd`. Coda also lowers [square root](../../../lyren/std/math.md#cost)
to a hardware instruction.

### Walks along lists on 1 January 2027

Two changes of the lowering to Coda, before and after on an Apple M2 Max while other builds
ran, as medians of 15 runs in turn. The other eight programs have the same code in both.

| Program | Instructions (millions) | Cycles (millions) |
| --- | ---: | ---: |
| `list` | 373.6 → 352.4 | 71.0 → 68.1 |
| `json` | 171.6 → 153.3 | 37.0 → 30.7 |
| `cd` | 365.2 → 345.8 | 102.0 → 95.3 |
| `havlak` | 679.6 → 567.7 | 133.8 → 100.8 |

- A function that [asks for room](../../../lyren/coda/recursion.md#who-asks) without need no
  longer does. That gives all of the gain here.
- An empty list is a [number behind all nodes](../../../lyren/coda/nodes.lyr) instead of 1.
  So the test for it also says that the address of the tail does not wrap, and x86-64 loads
  it with `mov esi, [rsi + 0x60041004]` and without an `add` in front. AArch64 has no such
  address and as many instructions as before.

On x86-64 `list` takes 290.2 instead of 364.4 million instructions with both, as QEMU
counts them with `-icount shift=0`. Nothing was timed there.

### Strikes of the sieve on 1 January 2027

The inner loop of `sieve` had `lea r8d, [rdi + rsi]` in front of each store on x86-64, since
the address of the flags comes from the memory and the sum could wrap. A slice of a vec has
that address [without its sign](../../../lyren/coda/arrays.lyr) now, which changes nothing in
a program of less than 2 GiB. So the store is `mov byte ptr [rdi + rsi + 0x60041000], 0`. That
takes 281.7 instead of 329.9 million instructions, as QEMU counts them, and `bounce` takes
264.9 as before. An aarch64 access has no such address, so `sieve`, `bounce` and `json` take
as many instructions there as before, within 0.4 %. Nothing was timed on x86-64.

### Checking the three builds

On 2 January 2027 all twelve programs passed their checks in Lyren, Rust
and C++ on an M2 Max with macOS 26.6.2. The machine was busy. Repeat the
measurements only when its load average is below 20.

Use the checkouts above. We built Lyren with `./x boot --jobs 2` at
`0ee7771fb3` with the [edge walk change](../README.md#surveying-edges)
and built each program with `lyr build`. Rust used rustc 1.98.1 with
`-C opt-level=3`. C++ used Homebrew g++ 13.2.0 with `-O3` and the macOS
13.3 SDK. The linker warned of different deployment versions (16 and 26).

For each row of [programs.tsv](programs.tsv), feed [request.json](request.json)
to the program and to each harness, passing columns two through four as
arguments to the harnesses. Check the Lyren output against column five
followed by `value ()` and require each harness to report success.

## Results on 2 January 2027

These are wall times in milliseconds on an Apple M2 Max with macOS 26.6.2.
Build Lyren at `a6a017bb0c` with `./x boot --jobs 1`. Use the Rust and C++
builds and the input checks [above](#checking-the-three-builds).

Time each child from launch through exit, including startup and reading the
output for all three languages. Run Lyren, Rust and C++ once to warm up.
Rotate the first language by one place each round and take the median of
nine more rounds. Check the one-minute load before and after each process
and every half second while it runs. Discard the row if it reaches 20.

| Program | Lyren | Rust | C++ | Lyren / Rust |
| --- | ---: | ---: | ---: | ---: |
| `json` | 12.59 | 26.18 | 178.19 | 0.481 |
| `cd` | 35.66 | 39.34 | 75.02 | 0.906 |
| `havlak` | 38.14 | 60.94 | 198.64 | 0.626 |
| `bounce` | 20.59 | 16.82 | 31.67 | 1.225 |
| `list` | 28.32 | 32.01 | 47.36 | 0.885 |
| `mandelbrot` | 53.72 | 54.07 | 70.03 | 0.994 |
| `nbody` | 19.38 | 14.73 | 33.31 | 1.315 |
| `permute` | 22.08 | 28.21 | 45.91 | 0.783 |
| `queens` | 12.11 | 18.18 | 44.52 | 0.666 |
| `sieve` | 31.03 | 46.10 | 50.80 | 0.673 |
| `storage` | 88.31 | 317.87 | 467.29 | 0.278 |
| `towers` | 22.05 | 22.21 | 33.58 | 0.992 |

On this host `nbody` and `bounce` took longer than Rust. The medians for
`mandelbrot` and `towers` were within 1% of Rust. Compare implementations
within this table. The December run used another processor and timed
the other languages inside their harnesses.

On 3 January 2027 the [NBody and Bounce profile](bodies.md) compared one
workload with five in one process. Both gaps to Rust persisted. It includes
the distribution and a count of the instructions in the generated loops.

## Where they differ

The structure of a program and the order of its arithmetic are those of the original. Lyren
asks for some differences, and a comparison should know them:

- Objects that name each other are rows of a vec, and a name is a place in it. No item
  of a vec could hold another vec when these programs came here, so the lists of a
  program share one vec of words.
- Havlak and CD keep one finder and one radar and empty them, where the original makes new
  ones each time.
- Havlak numbers its blocks with a path of its own, where the original calls itself. About
  [1,900 calls](../../../lyren/build/commands.md#native-programs) can wait for one another here.
- The vecs of `sieve` and `storage` get their items by `vec.append`: 40 at a time in
  `sieve`, and in `storage` all of a leaf at once. The original asks for the whole array.
  `permute`, `queens`, `towers` and `nbody` have arrays of the lengths that the original
  gives them.
- The functions of `permute`, `queens` and `towers` ask for
  [proofs](../../../lyren/elaborate/propositions.md) that their numbers are below these
  lengths, as in `{h @ 0 : c < 8}`. The checker finds them at each call, so no such access
  has a check when the program runs. In `sieve` and `nbody` the comparison that ends a loop
  is the proof for the access behind it. `sieve` counts places for that and not numbers. An
  access in Go or in safe Rust has a check unless their compilers find the same.
- The same proofs bound how many calls of `permute`, `queens` and `move_disks` of
  `towers` nest. See [fixed frame bounds](../../../lyren/coda/depth.md).
  `towers` counts the height of a pile along its calls, where the port first added one
  behind each call. The original has no such function.
- `json` appends a part of its text to a string at once, as the original does.
- `sieve` and `bounce` lend their arrays as slices for the whole run, and `json` lends its
  text. An array of C++ or a slice of Rust says the same: nothing in the run
  makes it longer or puts it elsewhere. A slice is an address and a length in registers. Those
  of a vec are in the memory, and each store into an item could have changed them.
- `json` reads its text from the standard input before it starts. As a literal in the
  source it is longer than what Coda takes, `G9` in
  [its limits](../../../coda/graph/README.md), and `lyr build` would go on without Coda.
- The tree of CD cannot take a key out, since no aircraft ever leaves.

To add a program write it here and put its name, its call and its answer into
[report.lyr](report.lyr). The checker nests the check of a function inside that of its
caller, down to a limit. CD reaches it, so its [geometry](geometry.lyr) is a module of its
own, which is checked before.

## License

These are translations, and [LICENSE.txt](LICENSE.txt) has the notices of the originals.
