# Calls for files, folders, signals, waits, sockets and threads

Suite 71 checks the [calls](../../../lyren/compiler/backends/native/file_process.lyr) that
an LRP7 program has for files, folders and links.
[calls.lyr](calls.lyr) asks for each of them in an empty directory, also where it has to
fail, and writes a line for each answer. [replay.lyr](replay.lyr) compares the lines with
[calls.txt](calls.txt). The program is the same on Linux and on macOS, where the
[suites of the Mac](../darwin/README.md) run it.

The two systems lay out the records of `host_stat` and `host_entries` in different ways.
The first octet of each answer tells which one it is, and the program reads both by it.
Only the number for a folder that is not empty differs, 39 or 66, and the program
writes 39 for both.

[signals.lyr](signals.lyr) does the same for the
[call](../../../lyren/compiler/backends/native/signal_process.lyr) that LRP8 adds. Shells
send it the signals, also two at once and one while it waits.

[polls.lyr](polls.lyr) does it for the
[wait](../../../lyren/compiler/backends/native/poll_process.lyr) that LRP9 adds, with
pipes that are empty, full of room or written to later, and as a sleep.

[queues.lyr](queues.lyr) asks for the
[queue](../../../lyren/compiler/backends/native/queue_process.lyr) that LRPA adds, which is
epoll on Linux. macOS has none and says so, see [no_queues.txt](no_queues.txt).

[rings.lyr](rings.lyr) asks for the
[rings](../../../lyren/compiler/backends/native/ring_process.lyr) that LRPB adds, which are
io_uring on Linux. It reads a pipe that is empty at first and a file that is not open. A
system without them, or a Linux before 6.5, says `no rings`, and the suite passes with a line about it.

[sockets.lyr](sockets.lyr) asks for the
[sockets](../../../lyren/compiler/backends/native/socket_process.lyr) that LRPC adds, both
ends of one connection over the address 127.0.0.1. The errors of the two systems have other
numbers, and the program writes those of Linux.

[threads.lyr](threads.lyr) runs two [workers](../../../lyren/compiler/backends/native/workers.md)
in an LRPD program, which has all these calls. Each worker asks for a file, a socket and a
wait of its own, and tells through a pipe that it is about to end. The program waits for
both pipes and joins the worker that is first. The last worker finds single bytes in a
memory that is zero otherwise, since a spawn passes over what is all zero.

An LRP6 program has the same calls without those for reports. The
[file module](../../../lyren/std/next/fs.md) of the next dialect runs on it.
