# Counts of a training run

[Machine](README.md)

A lowerer guesses which arm of a branch is [rare](README.md#rare-arms). A program can
count that instead, and a later build of the same program follows the counts. Nothing
happens without the two options, and the guess stays wherever there is no count.

```sh
lyr build --train FILE --out counting
./counting < training-input 2> run.counts
lyr build --trained run.counts FILE --out program
```

The counts choose the order of the code and nothing else. No check goes away, and a wrong
file gives a slower program at worst.

## Counting

Behind a module the request `{0}T,A,B,C,D;` asks for a program that counts.
[counting.lyr](counting.lyr) changes the module in its cells before the checks, so each
processor has this for nothing. In front of a return of `main` and of each `stop`, the
program calls a new function, which writes to stderr:

| Bytes | |
| --- | --- |
| 16 | `coda edges 1`, a line feed and three zeros |
| 20 | The five numbers of the request. `lyr` gives the target and the module in them |
| 12 | The number of sites and two zeros |
| 16 for each site | How often its case was taken, and how often the other edge |

A site is a switch with one case and two different targets, counted through the module in
its order. The block of the switch adds 1 to one of its two numbers of 64 bits.
[counters.lyr](counters.lyr) makes a copy of each function with that code, just before the
lowerer takes the function. So the counters need no room in the module.

A function can have 16,384 values, and each counter needs nine. If a function has no room
for all of its sites, the first ones count. One that is too much work with counters goes
without them. Such a site has two zeros, like a switch that never ran.

A program that traps writes nothing. Threads that count at once lose some, so take a run
with one worker.

## Following

The request `{N}SITE,YES,OTHER;...` has N rows that go up by their sites, at most 32768
([trained.lyr](trained.lyr)). The lowerer refuses rows that do not go up or that are behind
the last site with `unsupported profile`, and a broken list with `P1` or `P3` at its place.

[rare.lyr](rare.lyr) asks the rows before it guesses. An arm is rare if it was taken less
than half as often as the other way, since out of line it takes two jumps and saves the
other way one. It moves if

- the other way follows then, and the edge to the arm needs no moves,
- it always traps, or
- the block in front of it jumps to the one behind it.

An arm with a count that is not rare stays in line, also where the guess would move it. In
a function with counts the guess about an [early latch](README.md#branch-placement) is off,
because the two orders exclude each other.

Only this choice reads the counts. Registers, inlining, the passes of the
[optimizer](../graph/README.md) and the order of the functions do not.

## Which module

[lyr](../../lyren/cli/trained.lyr) puts two things into the counts: the name of the target
and a key of 64 bits of the optimized module. It reads the last counts of the file, so the
program may have written something else to stderr.

| The file | The build |
| --- | --- |
| is of another module, because the source, an option or the compiler changed | says so and follows no counts |
| is of another target | says so and follows no counts |
| has a switch that never ran | guesses there |
| is cut, has no counts, or does not exist | ends with 1 |

The key of a finished program has a key of the counts, so other counts never get a program
from the cache. A warning appears only in the build that makes the program. The same source
and the same counts give the same bytes.

Programs that go through the generator and those that `lyr` splits into modules have the
options too, as long as their last step is a lowerer of Coda. Programs for WebAssembly have
neither option.
