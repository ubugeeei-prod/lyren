# Worker threads

An LRP5 or LRPE program runs scoped workers, each on a thread of the operating system.
These rules hold on macOS and on Linux x86-64.
[One fixture](../../../../tests/compiler/workers/) checks them on both systems.
The four imports are in [thread_process.lyr](thread_process.lyr). The module
[env.std.thread](../../../std/thread/README.md) uses them to run many jobs on a
few workers and hands the results back in order.

```lyren
let start_job :=
  | (job : u32) : u32 -> (
    let handle := host_spawn 0;
    match handle with
      | 0 -> host_finish (run_job job)
      | _ -> handle
  )
```

- `host_spawn 0` returns twice, like `host_fork`. A new thread receives 0
  and a private copy of the caller's B0 memory, both stacks and the
  `host_scratch` slice, taken at the call. Pages that are all zero cost little, since
  the spawn only reads them. So it costs more in a program that has used more memory, or
  that [asks for more](../../../.x/spec/s0/README.md#memory). The thread
  has its own fuel and native stack. The caller receives the lowest free handle
  from 1 to 16. Neither side sees a later write by the other.
- `host_spawn (file + 1)` also gives the descriptor `file` to the worker, which closes
  it at its end, whatever ends it: `host_finish`, a trap, `process_exit` or spent fuel.
  The caller must not close it unless the spawn failed.
- `host_finish result` keeps the bytes for the join and ends the worker with
  status 0. A trap gives status 1, and a worker without fuel writes the
  same line as a process. `process_exit n` ends only the worker.
  A worker has no B0 streams: Read or Write gives status 3 and the
  runtime's I/O message on stderr.
- `host_join (handle, buffer)` waits until the worker has ended, copies at most
  `size buffer` bytes, releases the worker and returns the status and the
  full result length. A joined or unknown handle gives EINVAL and zero
  without waiting. `host_thread 0` returns the low word of the kernel
  thread ID.
- A spawn returns EAGAIN while 16 handles are unjoined, or the error of the
  system if it has no memory or no thread left. Nothing remains of a failed
  spawn.
- A worker gets EPERM for spawn, join, fork, exec, command, wait, dup, pipe,
  memfd and `select_output` and for reads, writes and closes on descriptors 0
  to 2. Its argv is empty. Descriptors are shared by the process, so a worker
  should close only those it opened. `host_lock` locks an open file, so threads
  that use one descriptor share its lock.
- An LRPE program has the calls of LRPD too, and a worker may use them for descriptors of
  its own, but not `host_ring`, which gives EPERM: a place of the rings has one word, too
  short for the copy. To wait for a worker beside other work, give it the writing end of
  a pipe and wait for the other end with `host_poll` or `host_queue`. The join takes no
  time then.
- A file takes the lowest free number, and a worker cannot use 0 to 2. So before
  the program starts, `/dev/null` takes each of the three that is closed. Read
  and Write still fail there, and a program that this one starts finds the
  descriptor closed again. If `/dev/null` is missing too, the program ends with
  status 1 at its start. A caller that closes one of the three itself leaves the
  number to the next file, and its stream uses that file from then on. If a worker
  opens the file, the worker gets EPERM for its reads, writes and closes.
- Halt, a trap, `process_exit`, spent fuel and an I/O error in the caller first
  join every unjoined worker and release its result. The line on stderr about
  fuel or I/O comes before that wait. No worker outlives the image, and none is
  cancelled. Only `host_exec` and `host_command` in the caller and a signal that
  ends the process stop the workers too. A forked child drops the copied handles.

The systems differ in the following. Errors keep their numbers, so EAGAIN is 35
on macOS and 11 on Linux, while EPERM, ENOMEM and EINVAL are 1, 12 and 22 on
both. A failed spawn returns ENOMEM or the error of `pthread_create` on macOS,
and the error of `mmap`, `mprotect` or `clone` on Linux. On macOS `host_finish`
copies the result to new memory and traps if there is none. On Linux the result
stays in the memory of the worker until the join. A forked child keeps the
copies of its parent's workers on macOS and unmaps them on Linux.

The caller can close a descriptor, or replace it with `host_dup`, while a worker
waits in a read on it. If the file is a pipe, that read ends with 0 on macOS. On
Linux it goes on with the old file until there is a byte or the end.

The runtime for macOS ignores SIGPIPE, so a write to a pipe without a reader
returns EPIPE. A program on Linux inherits from its parent what this signal does.
By default it ends the process with its workers. If the parent ignores it, the
write returns EPIPE too.

The routines are in [darwin_threads.lyr](darwin_threads.lyr) for macOS, which
uses POSIX threads, and in [linux_threads.lyr](linux_threads.lyr) for
[Linux](README.md#worker-threads-on-linux-x86-64). Both process linkers take
the calls that a worker may not make from
[process_table.lyr](process_table.lyr).
