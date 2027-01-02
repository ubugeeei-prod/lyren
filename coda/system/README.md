# Systems

What Coda knows about one system is in a directory here: how a program starts and
ends, how it asks the system for something, and the file that it comes in. The
[processor](../arch/README.md) is a choice of its own.

| Directory | System | Processors | File |
| --- | --- | --- | --- |
| [board](board/) | None, the program has the [board](#a-board) for itself | [Cortex-M3](../arch/thumbv7m/README.md) | An image for the flash, in the format ELF |
| [linux](linux/) | Linux | [aarch64](../arch/aarch64/README.md), [loongarch64](../arch/loongarch64/README.md), [ppc64le](../arch/ppc64le/README.md), [riscv64](../arch/riscv64/README.md), [s390x](../arch/s390x/README.md), [x86-64](../arch/x64/README.md) | A static program in the format ELF, or an object file for a linker if it calls [C](#functions-of-c) |
| [macos](macos/) | macOS 13 and later | [aarch64](../arch/aarch64/README.md) | An object file in the format Mach-O, for a linker |
| [windows](windows/) | Windows, tested on Server 2025 | [x86-64](../arch/x64/README.md#windows) | A program in the format PE |

A program takes the files of one directory here and of one processor. The name of a
target has both, the processor first. The [table](../targets/README.md) says which pairs there are.
None of this costs a program anything, since the choice is made when the lowerer is
built.

## What a system provides

| Module | Names | Work |
| --- | --- | --- |
| `calls` | `call` | What a program can ask for. `read_some` and `write_some` are there on each system but a board, and take what the C functions of the system take |
| | `choose` | Write which call comes next, in front of its inputs |
| | `enter` | Write the call. Its answer is zero or less if it failed |
| `start` | `exits` | Write the [ways out](#how-a-program-ends) that all functions share |
| | `prepare` | Find what the end of the program needs to know about all functions, or say that this has to wait for the next run |
| | `main` | Write what runs first, and return its place and the one after the code |
| `bridges` | `must_bind` | Refuse a module with an import that the target cannot call. All systems but a board also have `all`, which writes the code for the [imports](#imports) |
| `object` | `program` | Print the file |
| `threads` | `must_fit` | Refuse a module with [threads](#threads) that the system cannot start |
| | `spawn`, `join` | Write a call of the routine that starts a thread or waits for one |
| | `open_streams`, `guard_streams` | What the streams of [aarch64](../arch/aarch64/README.md#memory-and-streams) need around their routines |
| `devices` | `must_fit` | Refuse a module with a [mapping](#devices) that the system has no place for |
| | `instruction` | Write an access to a device |

A system asks the processor in turn. `arch/x64/linux.lyr` is what Linux has to know about
x86-64, `arch/x64/windows.lyr` is the same for Windows, and `arch/aarch64/macos.lyr` for macOS
and aarch64.

## How a program ends

| Status | Line on stderr | Meaning |
| --- | --- | --- |
| 0 | | `main` returned |
| 0 to 255 | | `stop` ended the program with this status |
| 1 | | A trap, or the system refused memory, input or output |
| 1 | `NAME: Out of fuel after 5 billion steps` | The [budget](../graph/README.md#actions) has too few units left. A step is a unit, and the number is the budget |
| 2 | `NAME: Out of stack` | The stack is full. The interpreter calls this `inconclusive room` |

A program on a board leaves [a word](#a-board) instead of a status and a line. On Windows
the name in a line is that of the file, such as `tool.exe`.

The output so far is written in each case, before the line. A closed pipe is a failure
of the output and no signal. Only a program with a `send` leaves the signal as it is, and
the system ends it like most programs. A program has 312,500,000 units for each page of its
memory, and at least those of 16 pages. These are the units that a program of C0 has
with as much memory, see [budget.lyr](../machine/budget.lyr).

## Start data

A program brings the [start data](../graph/data.md) of its module along in a table, which
[data.lyr](data.lyr) writes right in front of the place where the program starts. The first
thing that the program does with its memory is to copy the table there. This costs no
units. The memory itself is no part of the file, since segments can be a gigabyte apart.

The table has *runs*: an address and a number of bytes, in eight bytes each, and then the
bytes. Both numbers are multiples of eight, so a program can copy eight bytes at a time.
Segments with less than 24 bytes between them share a run, with zeros where no segment is.
The code and the table have 4,000,000 bytes together, and more is an `unsupported size`.

The module `linux` of a processor has the loop in `bring`, and macOS takes that of
[aarch64](../arch/aarch64/start_data.lyr). For a [board](#a-board) it is in the module
[board](../arch/thumbv7m/board.lyr), which copies four bytes at a time. The table
stays in the flash there.

## Imports

A program can call the [imports](../graph/imports.md) with these origins:

| Target | `linux n` | `start` service | `c "symbol"` |
| --- | --- | --- | --- |
| `x64_linux` | Yes | Yes, but not beside a symbol | [Yes](#functions-of-c) |
| `aarch64_linux` | Yes | Yes, but not beside a symbol | [Yes](#functions-of-c) |
| `riscv64_linux`, `loongarch64_linux` | Yes | Yes, but not beside a symbol | [Yes](#functions-of-c) |
| `ppc64le_linux`, `s390x_linux` | Yes | Yes, but not beside a symbol | [Yes](#functions-of-c) |
| `aarch64_macos` | No | Yes | [Yes](#functions-of-c) |
| `x64_windows` | No | No | [Functions of Windows](#functions-of-windows) |

The number of a system call is that of the target, and Coda does not look it up: `write` is 1
on x86-64 and 64 on aarch64. `x64_linux` answers the numbers from 2048 to 2054 itself, for the
[workers](../arch/x64/README.md#workers) of a program. A module with another origin, or with any import on another
target, gets no program but the line `unsupported imports`.

Each import gets a *bridge* behind the ways out, which the module `bridges` of
[Linux](linux/bridges.lyr), [macOS](macos/bridges.lyr) or [Windows](windows/bridges.lyr) writes. A function calls it like
any other one, so no lowerer knows an import in a call. The bridge to a system call does this:

1. It tests each range. The length and the end are exact numbers of 64 bits, so neither can
   start again at zero. If one range is not in the memory, the program traps, and the system
   gets nothing.
2. It writes the output that waits, so the bytes of a `write` come before those of a system
   call behind it. If the output fails, the program ends as it does [elsewhere](#how-a-program-ends).
3. It puts the inputs that are not hidden into the registers of the system. A narrow one is
   extended to 64 bits, and a range becomes the address of its first byte.
4. It calls the system and returns the answer. An error is a number below zero, and no trap.

The units that a function owes are paid before the call. The call itself costs none, and it
counts nothing from the room. [foreign.lyr](../machine/foreign.lyr) has what does not depend
on the processor.

The bridge to a [service of the process](../graph/imports.md#services-of-the-process) tests its
range in the same way and does the work itself, in `services.lyr` of the processor on Linux
and in `adapters.lyr` on macOS. On Linux the system puts the arguments on the first stack, so
a program with such an import first keeps the place of that stack in the word `arguments` of
its layout; on macOS `_main` keeps `argc` and `argv` in its [entry frame](../arch/aarch64/frame.lyr),
which also works alongside [functions of C](#functions-of-c). Any other program stays as it was.
`arg_size` and `arg_copy` look for the zero behind the argument in each call. `exit` writes the
output that waits and takes the [way out](#how-a-program-ends) of all ends.

The program has read more of its input than `read` has given out, so a system call that reads
stdin gets only what is behind that. A system call that writes to a closed pipe answers
-32. In a module with a `send` the signal ends the program instead.

## Functions of C

An import `c "symbol"` is a function that the linker finds. Coda writes an object file
which needs that symbol, and names no library. Whoever links the program chooses what
defines the symbol: another object file or a library. If nothing does, the linker says so and
there is no program.

```bash
lyr build //coda/targets:x64_linux --profile release
.work/release/coda+targets/x64_linux < module.cw > module.o
cc -no-pie module.o functions.c -o program
```

On macOS every program is an object file, so only the functions are added to the
[command](../arch/aarch64/README.md#programs) for the linker. On Linux a module gets an
object file only if it imports a symbol. The linker of such a program needs `-no-pie`, as the
code contains addresses, and it refuses the file without that. `-static` works too.

The bridge does the [steps from above](#imports) with these differences:

- The function gets its inputs and gives its result as the C compiler of the system
  expects. A function has to be declared in C with the types of the import. An `s8` is an
  `int8_t`, a `u16` is a `uint16_t`, a range is a pointer, an `f32` is a `float`, an `f64`
  is a `double`, and an `i32` or `i64` can have a sign or none. On macOS the inputs without
  a register are packed by their natural width, including `f32` (4 bytes) and `f64` (8
  bytes). On Linux on aarch64, AAPCS64 gives every input without a register an 8-byte slot
  on the stack. On Linux on riscv64 and loongarch64, LP64D passes the first eight floats in
  `fa0` to `fa7`, spills further floats into remaining integer registers `a0` to `a7`, and
  places every overflow input in an 8-byte slot on the stack. On Linux on ppc64le, PowerPC64
  ELFv2 advances the 8-byte parameter slot starting at `32(r1)` for every visible input,
  passing integer inputs from slots 0 to 7 in `r3` to `r10`, the first thirteen floats in
  `f1` to `f13`, and every overflow input in its 8-byte slot. On Linux on s390x, the
  z/Architecture ELF64 ABI passes the first five integers in `r2` to `r6`, the first four
  floats in `f0`, `f2`, `f4` and `f6`, and every overflow input in an 8-byte slot starting
  at `160(%r15)`, with big-endian `f32` right-justified at `+4`. Floats pass all of their
  bits unchanged across the boundary.
- It runs on the stack with which the system started the program, and not on that of the
  module. So neither one is a limit for the other.
- It rounds floats as the runtime of C does, and the module does not.
- What C leaves above a narrow result or an `i32` does not get into the program.
- A program starts with the runtime of C and ends by going back to it, also after a trap.
  So the streams of C are written, and the functions of `atexit` run. The program stops with
  the signal if a function of C faults. A trap or a full stack in the module still has its
  own [status](#how-a-program-ends).

A process has one instance of the module, and the static data of C lives as long.

Some modules get no program:

| Line | Reason |
| --- | --- |
| `unsupported import that can call back` | The reach is `!all`. A program has no export that foreign code could call within its instance |
| `unsupported import of main` | The program defines this symbol itself |
| `unsupported import of a service beside C` | On Linux, the module also imports a [service of the process](../graph/imports.md#services-of-the-process). Those read the arguments where the system leaves them, and the runtime of C promises no such place |
| `unsupported import with a second result` | A function of C gives a [record in two registers](../graph/imports.md#records-of-c), and the bridge of this target does not take that yet |
| `unsupported import with a third result` | On Linux x86-64, a function of C gives [three or four floats](../graph/imports.md#records-of-c), which only the bridges for aarch64 take |
| `unsupported import without a bound for its stack` | On Linux and macOS, the module has a `room`. Such a program only starts if its stack [cannot be full](../machine/README.md#the-bound-of-the-stack), and this import does not state its [`stack`](../graph/imports.md#the-stack-of-a-function-of-c) |
| `unsupported size` | The program has more than 140 places for a linker. Each import takes one, and the program some more of its own |

### The stack of C

The stack on which functions of C run belongs to the runtime of C, and the user limits it, for
example with `ulimit -s`. The system lets it grow while a program uses it, and ends the program
with a signal behind the limit. Imports can state
[how much they take](../graph/imports.md#the-stack-of-a-function-of-c). None of them calls back
into the module, so only one takes some at a time. A program with such an import does this when
it starts, before the first function of the module and so before the first import:

1. It takes the largest `stack` of its imports, and adds 2 KiB for the inputs without a
   register and the words of the bridge.
2. It goes down from the stack pointer in steps of a page, to the end of all that. At each step
   it lets the system write a few bytes there: the time on [Linux](linux/depth.lyr), and a limit
   on [macOS](macos/depth.lyr). Nothing reads them. Unlike a store of the program, such a
   call answers with an error if it cannot write.
3. If a call fails, the stack cannot reach that far. The program writes `NAME: Out of stack`
   and ends with status 2, the [end](#how-a-program-ends) for a full stack. It has written no
   output and called no import then.

The steps are not larger than a page since the system keeps at least a page without access
below the stack. A larger step could go over that and write to the memory of a library.

This makes the memory for the pages, so state what the function needs and not much more. A
program whose imports state nothing starts as before. If C takes more than its import states,
the promise is broken, and the program can stop with a signal as any program in C does.

An import has as many inputs as it says, so no import can be a function with a variable
number of them, such as `printf`. The convention of macOS is another one for these. Write a
function with fixed inputs in C that calls it.

`open`, `fcntl` and `ioctl` are the exceptions, on macOS. If an import of `open` gives an
`i32` and C gets a range and two `i32` from it, an import of `fcntl` gives an `i32` and C
gets three `i32` from it, or an import of `ioctl` gives an `i32` and C gets an `i32`, an
`i64` and a range from it, the last one is behind `...`. The
[bridge](macos/bridges.lyr) puts it on the stack, where a function declared with `...`
finds it, and into its register as well, for a function of the user with three fixed
inputs. Any other list of inputs is passed as it stands. On Linux the third input has
the same register in both conventions.

On Linux the program asks for its [region](#linux) when it starts, at the usual fixed
addresses. If another part of the process is there, the program ends with status 1 before
`main` of the module runs. That happens with the address sanitizer of a C compiler. The heap of
C never is there, see [addresses.lyr](linux/addresses.lyr). The program also takes the
signals for a fault and for a closed pipe, as every program for Linux here does.

## Linux

A program needs no library and no loader, unless it calls [C](#functions-of-c). Without [imports](#imports) it makes four or six
[calls of the system](linux/calls.lyr), whose numbers the module `linux` of the processor
has. All its [addresses](linux/addresses.lyr) are fixed, and the layout of the processor
divides the region that the system gives. An answer below zero is an error.

The stack ends at a fixed address and grows down. [stack.lyr](stack.lyr) says how far.
A module with a `room` gets [as much as its calls can take](../machine/README.md#the-bound-of-the-stack)
and 32 KiB for the routines of the streams and the ways out. It gets no program if nothing
shows a bound, or if that is more than 247 MiB. So the stack of such a program is never full. Any
other module gets 8 MiB, or [what the caller asks for](../machine/README.md#the-size-of-the-stack),
and finds out when they are full. Below the stack at least 7 MiB of addresses do not exist.

The numbers in the header of the file have the [order](order.lyr) of the processor, the
lowest byte first or the highest one.

[start.lyr](linux/start.lyr) holds for every processor. It puts steps of the module
`linux` together, such as `begin`, `load` and `wait_if_zero`. The module `faults` of the
processor writes what handles an access outside of the memory, and tells the system
about it. On x86-64 such an access faults, and so does a frame without room. So there is a
handler with a stack of its own, see [signals.lyr](linux/signals.lyr). On aarch64 only the
access faults, so the handler runs on the stack of the program, see
[contexts.lyr](linux/contexts.lyr). The code for the others compares each address and each
frame before it uses them, so it needs no handler. These processors share
[one layout](linux/regions.lyr).

### Names for a profile

The program that ships has no sections and no symbols. `x64_linux_named` takes the same
module and writes the same code, but [named.lyr](linux/named.lyr) puts a table of symbols
behind it: one for each function of the module, with its address and size. A debugger or
callgrind reads them. Nothing in the program depends on the table, and the system does not
load it. [The tools for profiles](../../.x/profile/README.md) use it.

A system can have pages of 4, 16 or 64 KiB on aarch64 and loongarch64, and of 4 or 64 KiB
on ppc64le. All parts of a program start at a multiple of 64 KiB, so it runs on each of
them.

## macOS

A program without [threads](#threads) calls up to [eight functions of the library](macos/calls.lyr), as macOS promises
nothing about the numbers of its calls. The [object file](macos/object.lyr) has a symbol
and a relocation for each that it calls, as for each [function of C](#functions-of-c) that the module
imports, and a linker makes the program.

The program maps its memory with `mmap` and leaves a 16 KiB page below the stack without
access, so no address is known before the start. If the module counts no units, the mapping
goes on for 4 GiB and 16 MiB behind the start of the memory. It has no access there either,
so [no address is compared](../arch/aarch64/outside.md). Such
pages take no memory, but a limit for the addresses of a process counts them.
[stack.lyr](stack.lyr) chooses the size of the stack as for Linux, in multiples of 16 KiB: a
module with a `room` gets [as much as its calls can take](../machine/README.md#the-bound-of-the-stack)
and 32 KiB for the library and the ways out, up to 248 MiB, and gets no program if nothing
shows a bound. Any other module gets 8 MiB, or what the caller asks for, and finds out when
they are full.

aarch64 is the only processor of this system here, so [start.lyr](macos/start.lyr) uses
its instructions as they are.

### Threads

A program for macOS can start [threads](../graph/threads.md#in-a-program-for-macos). That of a module
without `spawn` and `join` has nothing of this. [threads.lyr](macos/threads.lyr) has the routines:

- **Start.** `spawn` puts its inputs where a call of the function has them. The routine keeps
  all those registers, and the words of the inputs without one, at the upper end of the new
  stack. `pthread_create` starts a thread that loads them and calls the function. So an input can
  have any type.
- **State of a thread.** Each thread has a frame like that of `main` in x29, with the limit of its
  stack and the words that a call passes without a register, and its room in x26. The functions
  have the same code in every thread.
- **Stack.** Each row of the table keeps the stack of its first thread, with a guard page of 16
  KiB below it, for all later ones. Functions of C run on the one that the library makes. A module
  that imports some asks for 8 MiB there, or for [what they state](#the-stack-of-c).
- **Table of handles.** It has 256 rows in the 16 KiB below the memory. A handle is the number of
  its row and 256 times how many threads the row has had. A `join` takes the handle out of the row
  under a lock and then waits. It traps for a number that is in no row.
- **Threads without a join.** They are counted. The return of `main` traps if any is left. The
  streams look there too: without another thread they need no lock and cost two instructions more.
- **Streams.** The output has a lock and the input has one. While a thread waits for input, each
  byte that another one writes goes out at once.
- **End.** A trap, `stop`, a full stack and the return of `main` take the lock of the output and
  never give it back. Then they write what waits and call `exit`. So one thread ends the process,
  and other threads run until then, but nothing that they write comes behind that.

`must_fit` refuses a module with [`wait` or `wake`](../graph/threads.md#sleep). A program for another
system passes on the names of [threadless.lyr](../machine/threadless.lyr),
whose `must_fit` refuses the module.

## Windows

Coda writes the whole file, so no linker, no SDK and no other library takes part. A
program calls ten functions of `KERNEL32.dll`, and [library.lyr](windows/library.lyr) has
their names. Windows promises these functions and no numbers of system calls. No runtime of C is
there.

```bash
"$P+targets/x64_windows" < module > program.exe
```

The [image](windows/object.lyr) has three parts:

| Part | Contents | Address |
| --- | --- | --- |
| `.data` | Single numbers and the buffers for input and output. All of it is zero, so none of it is in the file | `0x401000` |
| `.rdata` | The [names](windows/names.lyr) of the functions. The system puts their addresses there | `0x440000` |
| `.text` | The code and the [start data](#start-data) | `0x450000` |

The [name writer](windows/names.lyr) counts import slots and descriptors in
one pass. Each used library has one terminating slot and the whole directory
has one terminating descriptor. The writer uses the same sizes as the header.

All [addresses](windows/addresses.lyr) are fixed, as on Linux, so nothing in the image can
move. The header asks for a system from 6.0 on. Windows Server 2025 does not start this image
if the header asks for 6.3 or more.

**Memory.** The memory of the module starts at `0x7fff0000`. In front of that Windows has a page
with its clock at `0x7ffe0000` in every process, and nobody can move it. When a program starts, it
reserves the 4 GiB from there on without access, and then takes the pages of the module. So
an access outside of the memory faults, and the code compares no address.

**Stack.** The module runs on the stack that the system makes for the first thread. Functions of
Windows look for the ends of that stack, so it cannot be one of Coda's own. The header says how large it
is: what [stack.lyr](stack.lyr) chooses as for Linux, 32 KiB for the handler, 96 KiB for the
system, and the largest [`stack`](../graph/imports.md#the-stack-of-a-function-of-c) of the
imports. So a module can get up to 128 KiB more than it asks for. The system adds memory page by page while the program goes down. A module with a
`room` gets all of it at the start, or does not start.

**Faults.** A [handler for exceptions](../arch/x64/exceptions.lyr) gets two of them: an access
that an instruction of the module has made, and a full stack. It sets the stack pointer back
to the upper end and lets the program go on where it ends as a trap or with `Out of
stack`. A fault within a function of Windows stays what it is, and the system ends the
program.

**Streams.** The numbers 0 to 2 are the streams with which the program was started. Any other number
is a handle of Windows. The end of a pipe is the end of the input. If a stream does not take
the bytes of a `send`, the answer is -1. Nothing turns a line feed into two bytes.

### Functions of Windows

An import `c "symbol"` is a function of a library that [library.lyr](windows/library.lyr)
knows. The table there says which library has it, since the module does not. So far a module can call
`GetLastError`, `GetStdHandle`, `ReadFile` and `WriteFile`. The lookup
reuses the spelling of each runtime function. Other names such as
`ExitProcess` [remain unavailable to modules](../../tests/compiler/coda/windows/refused.txt).
The [bridge](../arch/x64/win64.lyr) tests the ranges and writes the output that waits
[as for a system call](#imports). It passes the inputs as the convention of Windows wants them, and
the rules for types are those of a [function of C](#functions-of-c). `GetLastError` right behind
another import says why that one failed.

| Line | Reason |
| --- | --- |
| `unsupported import of an unknown function` | The table has no function with this name |
| `unsupported import that can call back`, `unsupported import without a bound for its stack` | As for a [function of C](#functions-of-c) |
| `unsupported imports` | The module has an import with another origin. The [services of the process](../graph/imports.md#services-of-the-process) are not there yet |
| `unsupported size` | The names of the functions take more than 64 KiB |

Files, arguments, the environment, the clock and other processes are
[not there yet](https://github.com/lyren-lang/lyren/issues/4868).

## A board

A program for a board starts from the flash when the board gets power. No system is there
that could give it something, so it may ask for nothing: a module with `read` or `write` is
refused, with the line `unsupported read without a system` or the same for `write`. What a
program leaves is its memory.

[descriptor.lyr](board/descriptor.lyr) says which board that is: where its flash and its
memory are, how large they are, and how many bytes the stack gets if the caller of the lowerer
[asks for no other size](../machine/README.md#the-size-of-the-stack). The one here is the
MPS2 board of Arm that QEMU calls `mps2-an385`. For another board change these five
numbers. A module that needs more than the board has is refused. Two more numbers say where
its [devices](#devices) are.

The [memory](board/regions.lyr) has three parts, the lowest one first:

| Part | Contents |
| --- | --- |
| Stack | It starts at the upper end and grows down |
| State | The word that says how the run stands, and what the processor keeps for a program |
| Memory | The pages of the module |

The word stands right behind the stack, so its address depends only on the board and on the
size of the stack: it is the start of the memory and that size, rounded up to a multiple of
eight. It is the first thing that a program writes, and the last one:

| Word | Meaning |
| --- | --- |
| 1 | The program runs |
| 2 | `main` returned |
| 3 | A trap, or a [device](#devices) that did not answer |
| 4 | Out of units |
| 5 | The stack is full |
| 6 | The processor found a fault. No module leads to this, so it is a mistake of Coda or of the board |

All other writes are done before the last word comes. Then the processor waits and never
goes on. A reset starts the program again. It clears its state and its memory itself and
then copies the [start data](#start-data), so nothing that was there before has a meaning.

The [file](board/object.lyr) has one part for the flash, with the table of the processor
in front of the code. The start data is in that part too. If it is larger than the flash,
the module is an `unsupported size for this board`. [start.lyr](board/start.lyr) puts
steps of the module `board` of the processor together, as Linux does. All faults have one
handler, which writes 6, or 3 for a fault at a device. A program never lets an interrupt in.

The code compares each frame with the limit of the stack before it writes, also in a module
with a `room`, so an overflow ends with 5. The stack is at the lower end of the memory. If that test were wrong, most
boards would find an access below their memory and end with 6.

[Chapter 36](../../lyren/.x/spec/36-freestanding.md) asks for more than this. There is no
image without the header of ELF, no map of the addresses, and no handler of a program's own
for an interrupt. A descriptor is a file of Coda, and a profile cannot choose another one
yet.

### Devices

A board is the only system here whose programs reach devices. A module names their registers
with [mappings](../graph/wire.md#device-mappings). [devices.lyr](board/devices.lyr) refuses a
mapping that is not between `devices` and `device_end` of the descriptor, with the line
`unsupported device for this board`. On a Cortex-M3 these are the first 32 MiB of the
addresses for devices, from 0x40000000. Behind them each address stands for one bit, and a
store there would also read. The registers of the processor itself are not in that range, so
no module can change how its program runs.

The lowerer does not know which devices a board has. An access to an address where none is
ends with 3. [The processor](../arch/thumbv7m/README.md#devices) says what an access becomes.

The other systems let no program reach a device, so they refuse a module with a mapping, with
the line `unsupported profile`. A system says so in its file `devices.lyr`.
