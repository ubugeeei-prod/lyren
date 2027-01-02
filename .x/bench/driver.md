# How long lyr itself takes

Measurements of `lyr`, the process that reads configurations, finds sources, compares
keys and starts the tools. [optimize.md](optimize.md) has the time of the largest tool,
and [latency.md](latency.md) that of whole commands on a Mac.

## Scanning names and comments in interfaces · 2026-12-31

The build filter reads every source in dependency order. Read four bytes at a
time where the arena allows it. A lowercase run cannot borrow across byte
boundaries when subtracting four copies of its lower bound. At the first
exception use the original byte. For comments the lower bound is 11 so both LF
and the zero sentinel stop the run.

On an Apple M2 Max, use the plans at `ccb2a5d117` for these dev targets.
Take the rows after the plan's NUL, remove the first field and its TAB and
frame the remaining metadata and each file as in the
[visibility replay](../../tests/compiler/visibility/link/README.md).
Use mode `B`. Compare the packed `interfaces` filter with the same build
through Coda (`wide all`, AArch64 macOS) changing only the scanner. Check
exit status and every output byte against the packed tool on each run.

| Target | Input bytes | Median ms before / after | Paired time | Retired |
| --- | ---: | ---: | ---: | ---: |
| `//compiler:native` | 170457 | 9.91 / 9.51 | −4.1% | −6.9% |
| `//coda/graph:verify` | 531523 | 18.30 / 16.83 | −8.0% | −8.7% |
| `//coda/graph:optimize` | 1789271 | 49.12 / 44.51 | −9.6% | −9.1% |

Alternate the order for two warmup pairs and 25 measured pairs. Time the
whole filter including process start, file input and pipe output. Use
`/usr/bin/time -l` for retired instructions and peak footprint. The last two
columns give median changes within pairs. Median peak footprint stayed the
same. The object grew from 73,798 to 74,366 bytes. These times cover the
interface step alone.

## bind and link through Coda on a Mac · 2026-12-28

An Apple M5 Max with macOS 27.2, at `f7453e661` alone and with this change. A boot on
Linux makes the packaged `bind` and `link` through Coda. On a Mac the package had the
programs that the plain linker writes at the start of a boot, whose code is that of a
stack machine. Now the packer makes both once more from the same texts, as it does every
filter. The input is the unit that `lyr build` of [havlak](awfy/havlak.lyr) binds, and
then the table that comes out. Retired instructions as `/usr/bin/time -l` counts them, of
which about 12 million start a process:

| Tool | Instructions, millions | After | Cycles, millions | After | Bytes | After |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| `bind` | 296.1 | 56.5 | 62.5 | 20.5 | 496,120 | 149,272 |
| `link` | 234.9 | 51.0 | 53.5 | 18.4 | 413,560 | 149,272 |

All filters of that build took 1,416 million before, so it takes 17 % fewer. A program that
[next_coda](../../lyren/coda/README.md) lowers needs neither tool and gains nothing. The
machine was busy, so there are no times.

## lyr through Coda · 2026-12-27

The machine is the one of [the other measurements](optimizer.md), and the tools before are
those of `bf80b66f4`. The four programs of the package that call the system were made by
the [process linker](../../lyren/compiler/backends/native/README.md#compact-linux-programs),
which writes the code of a stack machine. Now the [lifter](../../coda/lift/README.md#processes)
takes programs that start other ones, so they go through the passes of Coda as the filters
do.

| Bytes of the program | Before | After |
| --- | ---: | ---: |
| `lyr` | 1,120,387 | 751,177 |
| `editor` | 263,491 | 147,306 |
| `lyr-tools` | 164,675 | 90,600 |
| `lsp` | 124,355 | 69,052 |

`valgrind` counts 3.1 million instructions of `lyr` in place of 11.5 for `lyr exec` of
[few.lyr](../../tests/stdlib/map/few.lyr), and 0.7 in place of 2.5 for that of
[hello.lyr](../../tests/cli/hello.lyr). So a command gains what `lyr` itself took of it.
That is much of a build without a change, and little where the filters do the work:

| Median of 40 runs | Before | After | Times as fast |
| --- | ---: | ---: | ---: |
| `lyr build` of this repository, nothing changed | 65.5 ms | 47.5 ms | 1.38 |
| `lyr build //bootstrap:compiler` | 4.9 ms | 3.4 ms | 1.43 |
| `lyr build` of one file | 2.3 ms | 1.6 ms | 1.43 |
| `lyr test //std/order:spec` | 6.2 ms | 4.8 ms | 1.30 |
| `lyr check` of `few.lyr` | 6.2 ms | 5.7 ms | 1.09 |
| `lyr exec` of `few.lyr` | 7.6 ms | 7.1 ms | 1.07 |
| `lyr lint` | 61.0 ms | 57.3 ms | 1.06 |
| `lyr fmt --check` | 65.2 ms | 63.2 ms | 1.03 |

A build that has to compile takes as long as before. Each tool set had a checkout of its
own, and the two changed places after half of the runs. A boot from nothing takes 15.2 s
in place of 14.8.

`lyr exec` and `lyr check` of 812 programs of the full dialect gave the same status and
output with both. So did 90 runs with a full disk, a closed pipe, no input, an empty or a
large environment, and signals.

## A build without a change · 2026-12-27

The machine is the one of [the other measurements](optimizer.md), and the driver before is
the one of `35b0a06c0`. With nothing to do, `lyr build` of this repository looks at 96
targets and starts no tool, so all its time is its own. The system calls took most of it.
What changed:

- **Small records stay in memory.** Each path, row and digest was a
  [record](../../lyren/build/native/README.md#records) in an anonymous file, written with
  three calls and read with two. Records of up to 1,024 bytes now have room in the
  process.
- **A key is compared with the files.** `lyr` had put all sources of a target together
  and wrote that copy into the record file, to compare it with the key. Now it
  [reads both beside each other](../../lyren/build/body_keys.lyr).
- **A product stays where it is.** Only its digest is needed, so a build no longer keeps a
  copy of each product, and only `lyr test` does.
- **What does not change is read once.** The configuration and the rows of a folder, and
  the folders above a file, were looked up again for each source.
- **Words at a time.** The digest takes 8 bytes a step, copies and comparisons 16, and the
  search for a word in a source looks at 4 places at once.

| `lyr build` of this repository, nothing changed | Before | After |
| --- | ---: | ---: |
| Shortest of 21 runs | 105.0 ms | 63.1 ms |
| Median of 21 runs | 121.9 ms | 74.4 ms |
| Time on a processor, all lanes | 382 ms | 228 ms |
| Calls of the system | 461,769 | 69,168 |
| Bytes written | 109 MB | 15 MB |
| Bytes read | 172 MB | 76 MB |

The other commands in the same run, each with all its results from before. A build of one
file starts no tool either. What is left of it is the start of the process and its key,
which has the whole runtime as text.

| Median of 21 runs | Before | After |
| --- | ---: | ---: |
| `lyr build //bootstrap:compiler` | 6.9 ms | 4.5 ms |
| `lyr test //std/order:spec` | 9.4 ms | 7.7 ms |
| `lyr test` of two suites of texts | 17.2 ms | 14.0 ms |
| `lyr lint` | 69.8 ms | 69.0 ms |
| `lyr build` of one file | 3.2 ms | 2.3 ms |

`lyr lint` gains nothing that counts, since its filter runs also without a change. A build
that has to compile gains nothing either: the tools take 58 ms for map, and `lyr` had less
than 1 ms to lose there. `lyr` has 1,060,867 bytes in place of 1,035,907.

What `lyr` writes to `.work` is byte for byte the same. A comparison of both drivers ran
134 commands in one place, 91 of which succeed, with edited, damaged and missing files
between them. All messages, exit codes and files agreed.

## Measure again

Boot two revisions, and give each a checkout of its own, since a target is built again
once a tool has another digest:

```bash
lyr=$(cat .work/boot-path)
"$lyr" build
hyperfine --warmup 3 --runs 21 -N "$lyr build" "$lyr lint" "$lyr test //std/order:spec"
strace -f -c -o calls.txt "$lyr" build
```
