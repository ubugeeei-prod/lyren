# Worker threads

Suite 60 checks the
[rules for workers](../../../lyren/compiler/backends/native/workers.md) of LRP5
programs. [workers.lyr](workers.lyr) has a mode for each rule.
[replay.lyr](replay.lyr) builds it with 1, 4 and 15 MiB of memory and compares
exit codes, both streams and files. The program is the same on macOS and on
Linux. A mode that returns writes `done`, because a program that ends too early
can exit 0 as well. [Below](#teams) are the checks of the module for workers.

| Arguments | Checks |
| --- | --- |
| none | Four workers run at the same time, on four kernel threads besides that of the caller. They print the hashes that the caller computes once more |
| `repeat` | 200 rounds of eight workers, each hash checked |
| `bound` | Handles 1 to 16 in order, then the errno of the spawn that fails, and all of it again after the joins |
| `reuse` | A spawn takes the lowest free handle |
| `fail` | Status 1 after a trap, 7 and 4,294,901,767 after `process_exit`, each without a result, while another worker goes on |
| `stream` | Status 3 after a Read and after a Write, each with `lyren: IO error` on stderr |
| `spent` | Status 1 after the last fuel, with `workers1: Out of fuel after 5 billion steps` on stderr, while another worker goes on |
| `budget` | A worker can spend more than half of a budget after its caller has done so |
| `join` | EINVAL for a second join and for the handles 0, 2, 17 and 4,294,967,295 |
| `refuse` | EPERM for thirteen requests of a worker and for `host_finish` in the caller. A worker has no arguments |
| `private` | Neither side sees what the other writes after the spawn. The worker finds the slice of `host_scratch` and what was on the operand stack |
| `memory LENGTH` | Two arrays that take all of the memory reach the worker and come back |
| `truncate` | A result of 100 bytes joined into 10 reports 100 and leaves the byte behind the buffer alone |
| `fork` | A forked child gets EINVAL for the handle of its caller, starts workers of its own and ends without waiting. The caller still joins its worker |
| `exec` | A program that does not exist leaves the workers alone. The next one does not wait for a worker that is blocked |
| `unread` | A write to a pipe without a reader gives EPIPE on macOS, and on Linux if the shell ignores SIGPIPE. By default the signal ends the process there |
| `input` | The caller reads one byte |
| `own FILE` | A worker opens, writes, locks, reads and closes a file |
| `return FILE`, `exit FILE`, `trap FILE`, `error FILE` | The caller ends in each way without a join, and the file of its worker is complete. The last one writes to the end of a pipe that is for reading |
| `last FILE` | The caller runs out of fuel. FILE is the stderr, and the worker waits until the line of the runtime about that is there. Then it makes an I/O error, whose line comes second |

`times` prints how long the four workers and the caller alone took. The suite
does not run it.

A shell starts `own` without one of the descriptors 0 to 2 and without all three.
The worker still has to get its file. The streams of the caller stay closed:
`input` without descriptor 0 and the first mode without descriptor 1 end with an
I/O error.

On Linux the suite also runs `bound`, `repeat` and `fork` below a limit on the
address space. A spawn returns ENOMEM there, a join has to give everything back,
and a forked child drops the copies that belong to its caller. In `denied` the
user may have one thread only, so that `clone` fails a hundred times, and
nothing of the blocks may remain. A Mac has no such limits. Root is free of the
one on threads, which the suite says, and `qemu-x86_64` ignores the one on
memory. So all rows need a user on a Linux kernel for x86-64.

## Teams

[teams.lyr](teams.lyr) checks the laws of
[env.std.thread](../../../lyren/std/thread/README.md#laws). It writes a line for
each step that the program gets, and [teams](teams/) holds the lines that a run
has to write.

| Arguments | Checks |
| --- | --- |
| `mixed WORKERS COUNT` | Jobs that end with a result of up to seven letters, with a trap, with a status or with a Write. The lines of 24 jobs are the same for 1, 2, 5 and 16 workers, and for 0 and 4,294,967,295, which count as 1 and 16. Without jobs the team is over at once. |
| `backward COUNT` | All jobs run at the same time and end one after the other, the last one first. The program still hears of job 0 first. Sixteen of them need every handle. |
| `marked WORKERS COUNT` | No job starts before the one that is `WORKERS` before it has ended |
| `closed` | A team of four closes after its third result. Six jobs have started, and all of them have ended. The third result is still in the region, the team is over, and every handle is free. |
| `crowded` | Other workers hold 14 handles, and a team of four goes on with two. Then they hold all of them, and each job gets no thread. |
| `nested` | A team that a worker makes gets no threads. A worker that asks the team of the program for a step stops, and so does one that closes it. One that lets the program run on to its end is done with an empty result. |
| `spent` | A job runs out of fuel between two others |
| `outside` | The program stops when it calls `finish` itself |

On Linux `mixed` also runs with memory for two workers only, which gives the
same lines, and as a user who may have one thread only, where each job gets no
thread.

[primes.lyr](primes.lyr) is an example of a program with a team. It has to write
the same lines with one worker and with four.

[copy.lyr](copy.lyr) is an example that reads and writes files on its workers.
`copy WORKERS SOURCE TARGET [SOURCE TARGET]...` gives each pair a worker, which
opens, copies and closes both files. A target must be a new file. An error of the
system stands behind the name of its target, as in `x: error 2`, and the target of
such a copy may be incomplete. The suite compares the copies of one worker and of
four. It also copies from a pipe whose bytes come from the target of the next job,
which only works if both jobs run at the same time.

A worker finds no arguments, so the program reads the paths before its first job.
Build the example from the root of the repository, with
[the commands for primes](../../../lyren/std/thread/README.md#build-a-program-with-workers)
and this file in place of `squares.lyr`. Then `copy 4 a.txt b.txt` prints
`b.txt: 8 bytes` for a file of 8 bytes.

## Run it

A hang in an emulator says little. Under `qemu-x86_64` a forked child can wait
for ever for a lock of the emulator that another thread held during the fork.
Rosetta for Linux can lose a thread that ends at once, and it gives the number of
a closed descriptor to a file of its own.

Run the suite alone as the [native replay](../native/README.md#run-one-suite)
describes. It expects the binder and the process linker of the checkout as `bind`
and `link` in the root, and it needs nothing of suite 0. On Apple silicon the
[Darwin replay](../darwin/README.md#run-it) runs it as `workers`.
