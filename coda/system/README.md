# Systems

What Coda knows about one system is in a directory here: how a program starts and
ends, how it asks the system for something, and the file that it comes in. The
[processor](../arch/README.md) is a choice of its own.

| Directory | System | Processors | File |
| --- | --- | --- | --- |
| [linux](linux/) | Linux | [aarch64](../arch/aarch64/README.md), [loongarch64](../arch/loongarch64/README.md), [ppc64le](../arch/ppc64le/README.md), [riscv64](../arch/riscv64/README.md), [s390x](../arch/s390x/README.md), [x86-64](../arch/x64/README.md) | A static program in the format ELF |
| [macos](macos/) | macOS 13 and later | [aarch64](../arch/aarch64/README.md) | An object file in the format Mach-O, for a linker |

A program takes the files of one directory here and of one processor. The name of a
target has both, the processor first. The [table](../targets/README.md) says which pairs there are.
None of this costs a program anything, since the choice is made when the lowerer is
built.

## What a system provides

| Module | Names | Work |
| --- | --- | --- |
| `calls` | `call` | What a program can ask for. `read_some` and `write_some` are there on each system, and take what the C functions of the system take |
| | `choose` | Write which call comes next, in front of its inputs |
| | `enter` | Write the call. Its answer is zero or less if it failed |
| `start` | `exits` | Write the [ways out](#how-a-program-ends) that all functions share |
| | `main` | Write what runs first, and return its place and the one after the code |
| `object` | `program` | Print the file |

A system asks the processor in turn. `arch/x64/linux.lyr` is what Linux has to know about
x86-64, and `arch/aarch64/macos.lyr` is the same for macOS and aarch64.

## How a program ends

| Status | Line on stderr | Meaning |
| --- | --- | --- |
| 0 | | `main` returned |
| 1 | | A trap, or the system refused memory, input or output |
| 1 | `NAME: Out of fuel after 5 billion steps` | The [budget](../graph/README.md#actions) has too few units left. A step is a unit, and the number is the budget |
| 2 | `NAME: Out of stack` | The stack is full. The interpreter calls this `inconclusive room` |

The output so far is written in each case, before the line. A closed pipe is a failure
of the output and no signal. A program has 312,500,000 units for each page of its
memory, and at least those of 16 pages. These are the units that a program of C0 has
with as much memory, see [budget.lyr](../machine/budget.lyr).

## Linux

A program needs no library and no loader. It makes four or six
[calls of the system](linux/calls.lyr), whose numbers the module `linux` of the processor
has. All its [addresses](linux/addresses.lyr) are fixed, and the layout of the processor
divides the region that the system gives. An answer below zero is an error.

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
and a relocation for each, and a linker makes the program. The library gives the memory
with `calloc`, so no address is known before the start.

aarch64 is the only processor of this system here, so [start.lyr](macos/start.lyr) uses
its instructions as they are.
