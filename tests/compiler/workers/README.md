# Worker threads

Suite 60 checks the
[rules for workers](../../../lyren/compiler/backends/native/workers.md) of LRP5
programs. [workers.lyr](workers.lyr) has a mode for each rule.
[replay.lyr](replay.lyr) builds it with 1, 4 and 15 MiB of memory and compares
exit codes, both streams and files. The program is the same on macOS and on
Linux.

| Arguments | Checks |
| --- | --- |
| none | Four workers run at the same time, on four kernel threads besides that of the caller. They print the hashes that the caller computes once more |
| `repeat` | 200 rounds of eight workers, each hash checked |
| `bound` | Handles 1 to 16 in order, then the errno of the spawn that fails, and all of it again after the joins |
| `reuse` | A spawn takes the lowest free handle |
| `fail` | Status 1 after a trap, 7 and 4,294,901,767 after `process_exit`, each without a result, while another worker goes on |
| `stream` | Status 3 after a Read and after a Write, each with `lyren: IO error` on stderr |
| `spent` | Status 1 after the last fuel, with `workers1: Out of fuel` on stderr, while another worker goes on |
| `join` | EINVAL for a second join and for the handles 0, 2, 17 and 4,294,967,295 |
| `refuse` | EPERM for thirteen requests of a worker and for `host_finish` in the caller. A worker has no arguments |
| `private` | Neither side sees what the other writes after the spawn. The worker finds the slice of `host_scratch` |
| `memory LENGTH` | Two arrays that take all of the memory reach the worker and come back |
| `truncate` | A result of 100 bytes joined into 10 reports 100 and leaves the byte behind the buffer alone |
| `fork` | A forked child gets EINVAL for the handle of its caller, starts workers of its own and ends without waiting. The caller still joins its worker |
| `exec` | A program that does not exist leaves the workers alone. The next one does not wait for a worker that is blocked |
| `unread` | A write to a pipe without a reader gives EPIPE on macOS, and on Linux if the shell ignores SIGPIPE. By default the signal ends the process there |
| `own FILE` | A worker opens, writes, reads and closes a file |
| `return FILE`, `exit FILE`, `trap FILE`, `error FILE` | The caller ends in each way without a join, and the file of its worker is complete. The last one writes to the end of a pipe that is for reading |

`times` prints how long the four workers and the caller alone took. The suite
does not run it.

On Linux the suite also runs `bound` and `repeat` below a limit on the address
space, where a spawn returns ENOMEM and a join has to give everything back. A
Mac has no such limit, and `qemu-x86_64` ignores it, so these two rows need a
Linux kernel on x86-64.

Run the suite alone as the [native replay](../native/README.md) describes, with
the parts of row 60 of [suites.lyr](../suites.lyr). It expects the binder and
the process linker of the checkout as `bind` and `link` in the root, and it needs
nothing of suite 0. On Apple silicon use the
[Darwin linker](../../../lyren/build/native_darwin.md) and `ld` under that name.
