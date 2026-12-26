# Systems

What Coda knows about one system is in a directory here: how a program starts and
ends, how it asks the system for something, and the file that it comes in. The
[processor](../arch/README.md) is a choice of its own.

| Directory | System | Processors | File |
| --- | --- | --- | --- |
| [board](board/) | None, the program has the [board](#a-board) for itself | [Cortex-M3](../arch/thumbv7m/README.md) | An image for the flash, in the format ELF |
| [linux](linux/) | Linux | [aarch64](../arch/aarch64/README.md), [loongarch64](../arch/loongarch64/README.md), [ppc64le](../arch/ppc64le/README.md), [riscv64](../arch/riscv64/README.md), [s390x](../arch/s390x/README.md), [x86-64](../arch/x64/README.md) | A static program in the format ELF, or an object file for a linker if it calls [C](#functions-of-c) |
| [macos](macos/) | macOS 13 and later | [aarch64](../arch/aarch64/README.md) | An object file in the format Mach-O, for a linker |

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
| `bridges` | `must_bind` | Refuse a module with an import that the target cannot call. Linux and macOS also have `all`, which writes the code for the [imports](#imports) |
| `object` | `program` | Print the file |

A system asks the processor in turn. `arch/x64/linux.lyr` is what Linux has to know about
x86-64, and `arch/aarch64/macos.lyr` is the same for macOS and aarch64.

## How a program ends

| Status | Line on stderr | Meaning |
| --- | --- | --- |
| 0 | | `main` returned |
| 0 to 255 | | `stop` ended the program with this status |
| 1 | | A trap, or the system refused memory, input or output |
| 1 | `NAME: Out of fuel after 5 billion steps` | The [budget](../graph/README.md#actions) has too few units left. A step is a unit, and the number is the budget |
| 2 | `NAME: Out of stack` | The stack is full. The interpreter calls this `inconclusive room` |

A program on a board leaves [a word](#a-board) instead of a status and a line.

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
[aarch64](../arch/aarch64/start_data.lyr). A program for a [board](#a-board) has none yet.

## Imports

A program can call the [imports](../graph/imports.md) with these origins:

| Target | `["linux",n]` | `["start",service]` | `["c",symbol]` |
| --- | --- | --- | --- |
| `x64_linux` | Yes | Yes, but not beside a symbol | [Yes](#functions-of-c) |
| `aarch64_linux` | Yes | Yes | No |
| `aarch64_macos` | No | No | [Yes](#functions-of-c) |

The number of a system call is that of the target, and Coda does not look it up: `write` is 1
on x86-64 and 64 on aarch64. A module with another origin, or with any import on another
target, gets no program but the line `unsupported imports`.

Each import gets a *bridge* behind the ways out, which the module `bridges` of
[Linux](linux/bridges.lyr) or of [macOS](macos/bridges.lyr) writes. A function calls it like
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
range in the same way and does the work itself, in `services.lyr` of the processor. The system
puts the arguments on the first stack. So a program with such an import first keeps the
place of that stack, in the word `arguments` of its layout, and any other one stays as it was.
`arg_size` and `arg_copy` look for the zero behind the argument in each call. `exit` writes the
output that waits and takes the [way out](#how-a-program-ends) of all ends.

The program has read more of its input than `read` has given out, so a system call that reads
stdin gets only what is behind that. A system call that writes to a closed pipe answers
-32. In a module with a `send` the signal ends the program instead.

## Functions of C

An import `["c",symbol]` is a function that the linker finds. Coda writes an object file
which needs that symbol, and names no library. Whoever links the program chooses what
defines the symbol: another object file or a library. If nothing does, the linker says so and
there is no program.

```bash
lyr build //coda/targets:x64_linux --profile release
.work/release/coda+targets/x64_linux < module.json > module.o
cc -no-pie module.o functions.c -o program
```

On macOS every program is an object file, so only the functions are added to the
[command](../arch/aarch64/README.md#programs) for the linker. On Linux a module gets an
object file only if it imports a symbol. The linker of such a program needs `-no-pie`, as the
code contains addresses, and it refuses the file without that. `-static` works too.

The bridge does the [steps from above](#imports) with these differences:

- The function gets its inputs and gives its result as the C compiler of the system
  expects. A function has to be declared in C with the types of the import. An `s8` is an
  `int8_t`, a `u16` is a `uint16_t`, a range is a pointer, and an `i32` or `i64` can have a
  sign or none. On macOS the inputs without a register are packed, so the widths matter
  there also for those.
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
| `unsupported import that can call back` | The reach is `"all"`. A program has no export that foreign code could call within its instance |
| `unsupported import of main` | The program defines this symbol itself |
| `unsupported type` | An input or the result is a float |
| `unsupported import of a service beside C` | On Linux, the module also imports a [service of the process](../graph/imports.md#services-of-the-process). Those read the arguments where the system leaves them, and the runtime of C promises no such place |
| `unsupported import without a bound for its stack` | On Linux, the module has a `room`. Such a program only starts if its stack [cannot be full](../machine/README.md#the-bound-of-the-stack), and nothing shows how much a function of C takes |
| `unsupported size` | The program has more than 140 places for a linker. Each import takes one, and the program some more of its own |

An import has as many inputs as it says, so no import can be a function with a variable
number of them, such as `printf`. The convention of macOS is another one for these. Write a
function with fixed inputs in C that calls it.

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

The stack ends at a fixed address and grows down. [capacity.lyr](linux/capacity.lyr) says how
far. A module with a `room` gets [as much as its calls can take](../machine/README.md#the-bound-of-the-stack)
and 32 KiB for the routines of the streams and the ways out. It gets no program if nothing
shows a bound, or if that is more than 247 MiB. So the stack of such a program is never full. Any
other module gets 8 MiB and finds out when they are full. Below the stack at least 7 MiB of
addresses do not exist.

The numbers in the header of the file have the [order](order.lyr) of the processor, the
lowest byte first or the highest one.

[start.lyr](linux/start.lyr) holds for every processor. It puts steps of the module
`linux` together, such as `begin`, `load` and `wait_if_zero`. The module `faults` of the
processor writes what handles an access outside of the memory, and tells the system
about it through [signals.lyr](linux/signals.lyr). On x86-64 such an access faults, so
there is a handler with a stack of its own. The code for the others compares each address
and each frame before it uses them, so it needs no handler. These processors share
[one layout](linux/regions.lyr).

A system can have pages of 4, 16 or 64 KiB on aarch64 and loongarch64, and of 4 or 64 KiB
on ppc64le. All parts of a program start at a multiple of 64 KiB, so it runs on each of
them.

## macOS

A program calls [six functions of the library](macos/calls.lyr), as macOS promises
nothing about the numbers of its calls. The [object file](macos/object.lyr) has a symbol
and a relocation for each, as for each [function of C](#functions-of-c) that the module
imports, and a linker makes the program. The library gives the memory
with `calloc`, so no address is known before the start.

aarch64 is the only processor of this system here, so [start.lyr](macos/start.lyr) uses
its instructions as they are.

## A board

A program for a board starts from the flash when the board gets power. No system is there
that could give it something, so it may ask for nothing: a module with `read` or `write` is
refused, with the line `unsupported read without a system` or the same for `write`. What a
program leaves is its memory.

[descriptor.lyr](board/descriptor.lyr) says which board that is: where its flash and its
memory are, how large they are, and how many bytes the stack gets. The one here is the
MPS2 board of Arm that QEMU calls `mps2-an385`. For another board change these five
numbers. A module that needs more than the board has is refused.

The [memory](board/regions.lyr) has three parts, the lowest one first:

| Part | Contents |
| --- | --- |
| Stack | It starts at the upper end and grows down |
| State | The word that says how the run stands, and what the processor keeps for a program |
| Memory | The pages of the module |

The word stands right behind the stack, so its address depends only on the board. It is the
first thing that a program writes, and the last one:

| Word | Meaning |
| --- | --- |
| 1 | The program runs |
| 2 | `main` returned |
| 3 | A trap |
| 4 | Out of units |
| 5 | The stack is full |
| 6 | The processor found a fault. No module leads to this, so it is a mistake of Coda or of the board |

All other writes are done before the last word comes. Then the processor waits and never
goes on. A reset starts the program again. It clears its state and its memory itself, so
nothing that was there before has a meaning.

The [file](board/object.lyr) has one part for the flash, with the table of the processor in
front of the code. [start.lyr](board/start.lyr) puts steps of the module `board` of the
processor together, as Linux does. All faults have one handler, which writes 6. A program
never lets an interrupt in.

The code compares each frame with the limit of the stack before it writes, so an overflow
ends with 5. The stack is at the lower end of the memory. If that test were wrong, most
boards would find an access below their memory and end with 6.

[Chapter 36](../../lyren/.x/spec/36-freestanding.md) asks for more than this. There is no
image without the header of ELF, no map of the addresses, no handler of a program's own for
an interrupt, and no access to the devices of a board. A descriptor is a file of Coda, and
a profile cannot choose another one yet.
