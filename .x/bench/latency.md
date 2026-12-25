# Daily commands on a Mac

How long the commands of a workday take on a Mac, and how much memory they need.
The [nightly report](../coverage.md) has such numbers for Linux and fails if a
build of the compiler or a large graph takes much longer than before.

Every tool of the package is machine code. No command starts an interpreter for its
own work, and [coda_tools.lyr](../../lyren/build/tests/coda_tools.lyr) checks on
Linux and on a Mac that no file of a package holds an image of C0.

## Numbers

Apple M5 Pro, macOS 26.4.1, 26 December 2026, a boot of 5ee7910888. Each row has 20 new
processes after three that do not count. The time runs from the start of the process
to its end. The memory is the peak of the largest one, `lyr` or a tool that it
started. Other work ran on the machine, with a load of about 5, so the lowest time
says more than the highest.

| Command | Lowest ms | Median ms | Highest ms | Peak MiB |
| --- | ---: | ---: | ---: | ---: |
| `lyr --help` | 4.8 | 5.4 | 6.3 | 1.7 |
| `lyr check` of 5 lines | 11.0 | 11.8 | 14.1 | 2.6 |
| `lyr exec` of the same 5 lines | 17.2 | 19.3 | 21.5 | 2.6 |
| `lyr check --dialect s0` of an example | 30.9 | 34.1 | 39.3 | 1.8 |
| `lyr build //bootstrap:compiler`, the target has no key | 34.0 | 36.0 | 41.2 | 2.8 |
| The same build again | 17.1 | 19.7 | 21.7 | 2.2 |

A second series gave medians that differ by at most 3 ms. The driver has 1,190,816
bytes, and the package takes 13.5 MiB on disk.

## Measure again

Boot once and take the driver from `.work/boot-path`. [hyperfine] gives the
times, and `/usr/bin/time -l` the peak memory:

```bash
lyr=$(cat .work/boot-path)
"$lyr" build //bootstrap:compiler
hyperfine --warmup 3 --runs 20 -N \
  "$lyr --help" \
  "$lyr check --dialect s0 lyren/compiler/examples/example.lyr" \
  "$lyr build //bootstrap:compiler"
hyperfine --warmup 3 --runs 20 -N \
  --prepare 'rm -f .work/dev/bootstrap/compiler.b0.key' \
  "$lyr build //bootstrap:compiler"
/usr/bin/time -l "$lyr" build //bootstrap:compiler
```

The five lines are these. Save them outside the workspace:

```lyr
let f : u32 -> u32 :=
  | x -> x + 1

let main :=
  | () -> f 3
```

[hyperfine]: https://github.com/sharkdp/hyperfine
