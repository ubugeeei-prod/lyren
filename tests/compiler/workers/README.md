# Worker threads

Suite 60 checks the
[rules for workers](../../../lyren/compiler/backends/native/workers.md) of LRP5
programs. [workers.lyr](workers.lyr) has a mode for each rule.
[replay.lyr](replay.lyr) builds it with 1, 4 and 15 MiB of memory and compares
exit codes, both streams and files. The program is the same on macOS and on
Linux. A mode that returns writes `done`, because a program that ends too early
can exit 0 as well.

| Arguments | Checks |
| --- | --- |
| none | Four workers run at the same time, on four kernel threads besides that of the caller. They print the hashes that the caller computes once more |
| `repeat` | 200 rounds of eight workers, each hash checked |
| `bound` | Handles 1 to 16 in order, then the errno of the spawn that fails, and all of it again after the joins |
| `reuse` | A spawn takes the lowest free handle |
| `fail` | Status 1 after a trap, 7 and 4,294,901,767 after `process_exit`, each without a result, while another worker goes on |
| `stream` | Status 3 after a Read and after a Write, each with `lyren: IO error` on stderr |
| `spent` | Status 1 after the last fuel, with `workers1: Out of fuel` on stderr, while another worker goes on |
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

A hang in an emulator says little. Under `qemu-x86_64` a forked child can wait
for ever for a lock of the emulator that another thread held during the fork.
Rosetta for Linux can lose a thread that ends at once, and it gives the number of
a closed descriptor to a file of its own.

Run the suite alone as the [native replay](../native/README.md) describes, with
the parts of row 60 of [suites.lyr](../suites.lyr). It expects the binder and
the process linker of the checkout as `bind` and `link` in the root, and it needs
nothing of suite 0. On Apple silicon use the
[Darwin linker](../../../lyren/build/native_darwin.md) and `ld` under that name.
