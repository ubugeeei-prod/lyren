# Workers through Coda

The machine of the [boots on Linux](performance.md), with four processors. `lyr build` gives
a program with [other workers](../../lyren/generate/turns.md#tasks-on-other-workers) to the
[passes of Coda](../../lyren/generate/program.md#through-coda), where it called the process
linker. The [workers](../../coda/arch/x64/README.md#workers) themselves cost the same on both
ways at first. What they compute gets faster, as in any other program of Coda.

Times are the median of 21 runs in milliseconds, 11 for the first two and 31 for the lines and
the server, which has 32 MiB. Both programs of a row took turns, and the times include the
start of the process.

| Program | Before | After | Factor | Bytes before | After |
| --- | ---: | ---: | ---: | ---: | ---: |
| Four loops of 60 million rounds on `u32`, three of them on workers | 427.8 | 153.2 | 2.79 | 244,035 | 61,360 |
| 2,000 tasks that add 1, two at a time on workers | 594.7 | 558.7 | 1.06 | 242,307 | 60,976 |
| [primes](../../tests/compiler/workers/primes.lyr) `4 60`, 60 parts on four workers | 135.5 | 28.1 | 4.83 | 31,939 | 7,804 |
| `primes 1 6`, six parts on one worker | 44.7 | 9.2 | 4.85 | 31,939 | 7,804 |
| [long](../../tests/stdlib/channel/long.lyr), texts over a line between workers | 22.8 | 9.5 | 2.41 | 399,107 | 94,192 |
| [owner](../../tests/stdlib/channel/owner.lyr), a table that one worker keeps | 2.9 | 2.8 | 1.02 | 437,123 | 105,104 |
| [crew](../../tests/stdlib/tcp/crew.lyr), a server on several workers and its callers | 36.6 | 14.0 | 2.62 | 357,379 | 90,512 |

The second row was the price of a worker, 0.28 ms. The [next section](#the-start-of-a-worker)
has the one of today.

The same tools built the programs of both columns but for the lifter. Each pair gave the same
output in all runs.

## The start of a worker

A worker gets a copy of each page of the memory that is not zero. To find these the first
thread read all of the used memory, which for most programs is all of the memory. Now it asks
the system first [which pages are there](../../coda/arch/x64/README.md#workers), and reads
only those. The machine and the way to measure are the same. Medians of 15 runs, and of 31 for
the last three rows:

| Program | Before | After | Factor |
| --- | ---: | ---: | ---: |
| 2,000 tasks that add 1, with the usual 15 MiB | 582.5 | 178.0 | 3.27 |
| 40 such tasks, with 16 MiB | 14.6 | 4.1 | 3.55 |
| The same with 64 MiB | 47.8 | 6.3 | 7.55 |
| The same with 1,024 MiB | 686.6 | 45.7 | 15.0 |
| owner | 2.90 | 0.93 | 3.12 |
| long | 8.9 | 7.4 | 1.21 |
| crew | 14.4 | 10.2 | 1.41 |

So one worker costs about 0.1 ms with 16 MiB, where the start and the end of a thread alone
take 0.065 ms, and 1.1 ms with 1,024 MiB. Before, the first worker of a program cost more than
the others, since the system had to put zeros into each page that the first thread read. What
the workers compute takes the same time as before. A program gets 160 bytes longer.

A program that has touched all of its memory gains nothing, as its pages have to be read and
copied.
