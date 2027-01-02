# Native lowering

For the handoff from the seed to native tools, see the
[standalone build](../../standalone/). For Apple silicon, see [Darwin ARM64 object generation](darwin_arm64.md).
For Linux on aarch64, [linux_arm64.lyr](linux_arm64.lyr) puts an ELF header and routines with
system calls in front of the code of that lowerer. It buffers both streams, as
[filter_entry.lyr](filter_entry.lyr) does on x86-64, and `lyr` evaluates a `.config.lyr` with it.
For records that cross a C boundary, see [C boundary records](abi/README.md).

## Linux x86-64 lowering

[linux_x64.lyr](linux_x64.lyr) translates validated
[B0](../../../bootstrap/b0/) records to machine code. Pass a B0 image on standard input. A malformed image stops before
the first output byte. Always check the process result before using output.
It takes 131,072 instructions, twice as many as the seed. The
[table of lengths](../../../bootstrap/b0/README.md#length) names what the other
tools take.

The ELF has three program headers. The first maps the file read/execute at
0x400000. The second reserves zeroed read/write memory for the byte storage
and two 4,096-word stacks. One MiB of bytes starts at 0x1000000, before the
stacks at 0x1100000. An image with
[more memory](../../../bootstrap/b0/README.md#memory) has all of it at
0x1200000, after the stacks. GNU_STACK is writable and non-executable. No interpreter, dynamic loader, runtime library, libc, CRT
or host linker is needed by the output.

The ordinary lowerer reserves 64 bytes per instruction. It maps each
index to 0x400140 + 64 * index, including forward calls. The entry sets up the
stack cursors, trap destination and a budget of five billion source
instructions for each MiB of memory. Exit 0 means Halt. Invalid execution
exits 1. The budget limits instructions and does not bound blocking system
calls.

The block of the first record in a
[routine of C0](../../../bootstrap/c0/core/calling-convention.md#runtime) does the
work of all its records but the return. It charges and checks them at once and
jumps behind them. A store and the writer of a word have two such blocks each,
since one would be too long. Every other record keeps its own block, so a branch
can lead to any of them.

### Exhausted fuel

A native program that has spent its budget writes one line to stderr, such
as `demo: Out of fuel after 5 billion steps`, and exits 1. The name is the
last part of `argv[0]`, and the limit follows from the memory of the program. A program
that has to stop earlier, or never, gets a
[budget of its own](../../../build/native_darwin.md#a-budget). `lyr` builds the programs of
users [without a limit](../../../build/commands.md#steps).
Other traps print nothing. On Linux r8 holds the fuel, and only a failed
charge makes it negative. `code_report` in
[linux_segments.lyr](linux_segments.lyr) checks that after every trap and
writes the line in one `writev` call. The [compact
programs](#compact-linux-programs) below carry the report. The programs of
lower_entry.lyr stay silent, because the checked-in
[Linux seed](../../../bootstrap/b0/native/#where-the-seeds-come-from) is an image of that
emitter.

Run from `lyren/compiler/backends/native` on Linux x86-64. The tree
program writes A. The seed does not know the routines that C0 writes today. Its
programs are right, but take about eight times the instructions. So the lowerer
makes itself and C0 again.

```
set -e
work=$(mktemp -d)
seed=../../../bootstrap/b0/native/linux0.static
"$seed" < ../../../bootstrap/c0/core/compiler.b0 > "$work/c0"
chmod 700 "$work/c0"
cat linux_x64.lyr lower_entry.lyr > "$work/lower.lyr"
"$work/c0" < "$work/lower.lyr" > "$work/backend.b0"
"$seed" < "$work/backend.b0" > "$work/first"
chmod 700 "$work/first"
"$work/first" < "$work/backend.b0" > "$work/lower"
chmod 700 "$work/lower"
"$work/lower" < ../../../bootstrap/c0/core/compiler.b0 > "$work/c0"
"$work/c0" < ../../examples/tree.lyr > "$work/tree.b0"
"$work/lower" < "$work/tree.b0" > "$work/tree"
chmod 700 "$work/tree"
"$work/tree"
```

### Native bootstrap check

The [Linux bootstrap](../../../bootstrap/b0/native/#first-boot-on-linux)
rebuilds both the compiler and backend and compares their B0 images
and ELF executables with the initial versions.

The test establishes repeatability from the supplied seed and starting
image. Independent reconstruction of that starting image remains separate.

### Direct source-to-ELF compiler

The frontend and backend can share the instruction buffer in a single C0
program. Source concatenation simply joins complete declarations, including
exactly one entry point. The combined program takes Lyren source on stdin
and emits an executable directly on stdout. It is longer than C0's source
limit, so the compiler with the
[wide limits](../../../bootstrap/c0/core/README.md#units-with-more-tokens) builds
it, and it has these limits to read itself.

```
join=../../../../.x/join.sh core=../../../bootstrap/c0/core
bash "$join" "$core"/{layout_wide,lexer,modules,image,signatures,expressions,variants,emit,clauses,b0_entry}.lyr |
  "$work/c0" | "$work/lower" > "$work/c0_wide"
chmod 700 "$work/c0_wide"
bash "$join" "$core"/{layout_wide,lexer,modules,image,signatures,expressions,variants,emit,clauses}.lyr \
  linux_x64.lyr compile_entry.lyr > "$work/native.lyr"
"$work/c0_wide" < "$work/native.lyr" > "$work/native.b0"
"$work/lower" < "$work/native.b0" > "$work/native"
chmod 700 "$work/native"
"$work/native" < "$work/native.lyr" > "$work/native-again"
cmp "$work/native" "$work/native-again"
"$work/native" < ../../examples/tree.lyr > "$work/tree-again"
cmp "$work/tree" "$work/tree-again"
```

After the initial build the native compiler needs only the source and Linux.
The executable is independent of a particular checkout path. Repeated builds
are identical to the separate B0 compiler and lowering steps. Run only
programs from trusted sources and check the exit status before using output.

## Compact Linux programs

[program_entry.lyr](program_entry.lyr) lowers the programs of users,
[filter_entry.lyr](filter_entry.lyr) the private tools and
[linux_process.lyr](linux_process.lyr) the images with
[process imports](../../../build/native.md). They share a generator in three
files behind `linux_x64.lyr`:

| File | Content |
| --- | --- |
| [linux_code.lyr](linux_code.lyr) | State, machine code, registers and arithmetic |
| [linux_records.lyr](linux_records.lyr) | One record or group: slots, memory, branches, calls and streams |
| [linux_segments.lyr](linux_segments.lyr) | Groups, segments, their checks, addresses and the routines of every program |

The process linker also needs [process_table.lyr](process_table.lyr) in front of
all other files and [linux_threads.lyr](linux_threads.lyr) in front of its own.
The linker for macOS reads the same table.

Join the files of a unit with [.x/join.sh](../../../../.x/join.sh). It puts the
line in which `linux_code.lyr` asks for [memory](../../../bootstrap/b0/README.md#memory)
at the top, where C0 wants it. The seed refuses such a program, so use the
[plain lowerer](#linux-x86-64-lowering):

```
n=lyren/compiler/backends/native
bash .x/join.sh "$n"/{process_table,linux_{x64,code,records,segments,threads,files,process}}.lyr |
  "$work/c0" | "$work/lower" > "$work/link"
```

The image, the state and the code of a program have these properties.

- **Segments.** A segment ends at a branch, a call, a return, a stream or a
  record that another one names. Its first instructions take the fuel of all
  its records and check both ends of the operand stack once. The records need
  no check of their own, apart from memory and division.
- **Registers.** A constant stays a number until an instruction needs it, and
  five registers hold operands and the slots of the current frame. What is
  pending goes to the operand stack in memory before a segment ends.
- **Groups.** C0 calls
  [routines](../../../bootstrap/c0/core/calling-convention.md#runtime) for the
  slots of a frame, the frame pointer, checked indexes and words. `elf_helpers`
  in `linux_x64.lyr` has their records for all emitters on this page. The
  generator compares a called routine with that text, never its name or place,
  and writes a few instructions for the call. Fuel and traps stay those of the
  records. A routine that differs is an ordinary call.
- **Bits.** B0 has no operator on bits. The [generator of the full
  dialect](../../../generate/lowering.md) writes `x & y` as a sum of sixteen digits,
  for which C0 makes 351 records. If their slots and numbers are right and nothing
  leads into them, they are a group of one `and`. A function of 360 records that does
  nothing else is a group for its caller. Both charge the 1,439 or 1,605 instructions
  of the records. The generator for macOS and the ordinary lowerer run the records.
- **Numbers as divisors.** `div` takes many cycles and two registers. A power of two is a
  shift or a mask, and any other number of the program the upper half of a product, as in
  [Coda](../../../../coda/arch/x64/quotients.lyr). The charge stays that of the record. A
  divisor that only the run knows takes `div` and a check for zero.
- **Last byte of a word.** For `get4` and `put4` C0 makes eight records that find the
  last byte of a word and look for a wrapped index. They are a group of `lea`, `cmp`
  and `cmovb`, unless something leads into them, and charge eight instructions.
- **Frame pointer.** `ebp` is the frame pointer as an address, so an access to a
  slot is one instruction. The memory starts at a multiple of 65,536, so the low
  half of `ebp` is the word at 0 at all times. A store that reaches this word
  loads `ebp` again.
- **Calls.** B0 calls are machine calls, and `rsp` is the return stack, with
  one page of slack behind its 4,096 entries for system calls. The process
  linker also calls a routine for each stream. A stream takes no entry in B0, so
  that call has no check, and its return address may lie in the slack. Linux
  gives the stack of the process, whose address the entry saves.
- **Threads.** Each access to the memory or the stacks of the program goes
  through `code_fs`. In a program with
  [workers](#worker-threads-on-linux-x86-64) it writes a prefix that adds the
  distance of the thread's own copy. Other programs pay nothing.
- **Addresses.** The generator runs twice. The first run finds the address of
  each segment, the second one writes. A record that nothing reaches gets no
  code. The routines take blocks of 64 bytes: eight before the code, the
  report and the host routines behind it.

The output is a function of the image. Exit status, output and the point at
which a program runs out of fuel are those of the ordinary lowerer, with two
exceptions. A segment that has less fuel left than all its records take ends
there with `Out of fuel`, even if one of its records would have trapped
first. A conditional branch to a trap does not charge the two records of the
trap, so a program whose fuel ends in them exits without that message. The
status is 1 each time, and what the program wrote before is the same.

These lowerers take the [longest image](../../../bootstrap/b0/README.md#length),
655,360 records. The generator is a B0 program with a budget of its own. A
program of C0 takes about 35,000 instructions for each record, and some images
take more. The most expensive one that a search found calls the routine for
indexes in two of three records, and other calls enter between them. At full
length the process linker needs 84 billion for it if it has the imports for
workers. So `linux_process.lyr` asks for 32 MiB of memory, which pay for 160 billion. The
lowerers need up to 75 and ask for 16, so the [interpreter](../../../../coda/graph/README.md)
of Coda has room for them too.

The process linker checks every branch of the image before it replaces
imports and byte I/O. Only those may enter the host routines behind the
image. Returning or falling past the last record reaches a trap. An import ends
with a return, which traps like any other if no call is left. So a branch may
enter an import, too.

### Checks of the generator

The [lowering suite](../../../../tests/compiler/lowering/replay.lyr) lowers every
opcode for both kinds of program, the [filter
suite](../../../build/tests/filter_io.lyr) runs stack, frame and slot cases and
records that are nearly a group, and every tool of the workspace is itself such
a program.

The suite of [random images](../../../../tests/compiler/images/) runs each image
in a machine that follows the [B0 rules](../../../bootstrap/b0/README.md) and
compares exit status and output with those of the lowered programs. It draws
operand stacks near both ends, slots, helpers with one changed record, branches
into groups, the digits that join bits, and fuel that ends inside a segment. Before you trust it with a new
group, put a wrong check into the generator, to see that the suite finds it.

## Files and folders on Linux x86-64

[linux_files.lyr](linux_files.lyr) has the system calls of
[file_process.lyr](file_process.lyr) for LRP6 to LRPE programs, the one of
[signal_process.lyr](signal_process.lyr) from LRP8 on and the one of
[poll_process.lyr](poll_process.lyr) from LRP9 on, the one of
[queue_process.lyr](queue_process.lyr) from LRPA on, the one of
[ring_process.lyr](ring_process.lyr) from LRPB on, the one of
[socket_process.lyr](socket_process.lyr) from LRPC on and the three of
[tree_process.lyr](tree_process.lyr) from LRPD on, one slot of 128 bytes for each. The
[guide for macOS](../../../build/native_darwin.md#files-and-folders) says what both
systems have in common.

A unit that has `wasi_open` gets the table LRPF of 39 entries instead of LRPC. It has the
[functions of WASI](../../../generate/wasi_calls.lyr) in the places of the five imports for
open files but `host_arg` and of those that name a file. If it also declares
`wasi_env_sizes`, LRPI adds two entries for the environment to LRPF.
One that has `wasi3_open` gets LRPG of
43 entries, with the [functions of WASI 0.3](../../../generate/wasi3_calls.lyr) there, in the
place of `host_seek` and in four places behind the sockets. Only the
[lifter](../../../../coda/lift/wasi.md#files) reads these tables, and the
process linkers refuse them.

## Worker threads on Linux x86-64

[linux_threads.lyr](linux_threads.lyr) keeps the [rules for workers](workers.md)
in LRP5 and LRPE programs. A worker is a thread that the program makes with `clone`. It
runs on one mapping of its own, its block.

### Why a thread

A forked process would get its copy of the memory for less, and its code would
need no prefix. But a worker must end with its caller, and it must not do more
than a worker on macOS could:

- `execve` ends the other threads in the step in which it succeeds, and leaves
  them alone if it fails. Processes would go on and keep descriptors open. The
  caller could not end them first, since the call may still fail.
- A signal that ends the caller ends all its threads, also SIGKILL. A process
  would live on, or need a second signal that the kernel has to be asked for.
- A signal cannot end one thread alone, so a join never has to tell of a worker
  that was killed. One process of several can be.
- Threads share their descriptors, as the rules say.

### The block of a thread

A block is as large as the data segment of the program. Each address of the
segment has its place in the block, at the same distance for all of them.

| Address | Content |
| --- | --- |
| 0x1000000 | The memory of the program. More than 1 MiB is at 0x1200000 instead |
| 0x1100000 | Operand stack |
| 0x1104000 | Slack for the return stack. Its lowest words belong to the thread: distance, id, status, result and the edges of the return stack |
| 0x1105000 | Return stack |
| 0x110D000 | Guard page, which no thread may touch |
| 0x110E000 | Machine stack for the host routines |

All threads run the same code. The base of FS holds the distance of the block,
which is zero in the caller, and each access to the memory or a stack has the FS
prefix. `rsp` is an address in the block itself, so a check of the return stack
reads its edges from the block. This makes the code of our tools 10 to 18 percent
longer, so only LRP5 and LRPE programs have it.

### From spawn to join

Before the program starts, a routine opens `/dev/null` for each of the
descriptors 0 to 2 that is closed, for the opposite direction of its stream. So
no file of a worker gets a number that only the caller may use.

A spawn maps the block, copies the memory, closes the guard page, copies both stacks
and calls `clone` with the flags below. It reads each page of the memory, but writes only
those that are not all zero. The others are zero in a new block too, and the system then
gives no pages for them. In a program of 15 MiB that uses little of it a spawn and its join
take about 0.3 milliseconds this way, and more than 3 with a copy of everything.

| Flags | Use |
| --- | --- |
| `CLONE_VM`, `CLONE_FS`, `CLONE_FILES`, `CLONE_SIGHAND`, `CLONE_THREAD`, `CLONE_SYSVSEM` | One process with one address space and one set of descriptors |
| `CLONE_SETTLS` | The thread starts with its distance in FS |
| `CLONE_PARENT_SETTID` | The kernel stores the thread id in the block before the thread runs |
| `CLONE_CHILD_CLEARTID` | The kernel clears the id when the thread has left its memory, and wakes who waits for it |

The worker leaves its status and the place of its result in the block and calls
`exit`. A join waits with `futex` until the id is zero, copies the result and
unmaps the block. A thread needs its stack up to its last system call, so nothing
unmaps a block before that. Halt, a trap, `process_exit` and an I/O error in the
caller wait for each worker in the same way, and then `exit_group` ends the
process. A forked child has no other thread. It unmaps its copies of the blocks
and forgets the handles.

No two threads use a word at the same time. The caller writes a block before its
thread exists and reads it after the id is zero. The id itself is written by the
kernel only, in one store, and x86-64 shows a store no earlier than the ones
before it.

Each failure has a result:

| Call | Result |
| --- | --- |
| `mmap`, `mprotect`, `clone` | The spawn unmaps the block, takes no handle and returns the error |
| `futex` | Whatever it returns, the wait looks at the id again |
| `munmap` | Cannot fail, since it gets the block that `mmap` returned, and the program has fewer than a hundred mappings |

## File filters on Linux x86-64

[filter_entry.lyr](filter_entry.lyr) is an opt-in entry point for tools that
receive a complete input file and write a separate output file. The
[workspace fixture builder](../../../../.x/workspace.lyr) uses it for its
private tool directory. The programs of `program_entry.lyr` and the ordinary
lowerer perform one operation per byte. Use one of those when another process
observes read progress, shares a file offset or needs output before providing
more input.

The filter keeps two 4,096-byte pages behind the return stack. A read refills
the first page when empty. Writes drain the other page when full and on
either normal or trapping exit. A failed drain exits directly to avoid
repeating a partial write. A signal that ends the process drops what this page
still holds, so up to 4,095 bytes of the output are missing then.

[The copy fixture](../../../build/tests/filter_io.lyr) checks empty, partial,
exact and multi-page output, including failure after the final byte.
Its timings include startup, input and output. Each of seven alternating
pairs runs the same 64 KiB payload, then checks the bytes outside the
timed interval. CI reports the median without imposing a timing threshold.
