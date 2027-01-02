# Processors

What Coda knows about one processor is in a directory here. The
[system](../system/README.md) that a program runs on is a choice of its own. Both
together are a [target](../targets/README.md).

| Directory | Processor | Systems | What it writes |
| --- | --- | --- | --- |
| [aarch64](aarch64/README.md) | aarch64, as in Apple silicon | [macOS](../system/README.md#macos), [Linux](../system/README.md#linux) | Programs, and for macOS functions that C can call |
| [loongarch64](loongarch64/README.md) | loongarch64, as in desktops and servers | [Linux](../system/README.md#linux) | Programs |
| [ppc64le](ppc64le/README.md) | ppc64le, POWER8 or later | [Linux](../system/README.md#linux) | Programs |
| [riscv64](riscv64/README.md) | riscv64, the base rv64im, and F and D for [floats](riscv64/README.md#floats) | [Linux](../system/README.md#linux) | Programs |
| [s390x](s390x/README.md) | s390x, z13 or later | [Linux](../system/README.md#linux) | Programs |
| [thumbv7m](thumbv7m/README.md) | Cortex-M3, the Thumb instructions of ARMv7-M | [A board](../system/README.md#a-board) | Programs |
| [x64](x64/README.md) | x86-64 | [Linux](../system/README.md#linux) | Programs |

Files of the same name are [variants](../../lyren/build/packages.md#modules) of one
module. `aarch64/bank.lyr` and `x64/bank.lyr`, for example, are both `env.package.arch.bank`, and a
program chooses between them with the first file of a directory that it lists. All
files of a program come from one directory here and from one in `system`.

## What the shared code needs

The [shared files](../machine/README.md) choose where values live, check the choice,
order the moves and close the branches. They ask a processor three questions.

| Module | Names | Answer |
| --- | --- | --- |
| `bank` | `last_free` | Spots 1 to this one are registers that a call may change |
| | `word` | How many bytes a register has, and so a word of the frame |
| | `passing` | How many words among the inputs, results and operands of a call have a register. They have spots 1, 2 and so on |
| | `first_wide`, `wides` | The spot of the first [wide register](../machine/README.md#where-values-live) and how many there are, or two zeros |
| | `first_kept`, `last_kept` | The spots of the registers that a function has to restore. None is above 32 |
| | `spares` | Whether a caller learns which registers a function [leaves alone](../machine/README.md#what-a-call-leaves-alone). The code of each function then has to say so |
| | `counting` | How many of the last ones hold the units if a module counts them |
| | `register_of` | The number of the register behind a spot |
| | `keeper` | A spot for no value. Moves that form a circle keep one there |
| `forms` | `operand`, `held` | Which operand an instruction holds as a literal, so that it needs no register for it |
| | `writes_literals` | Whether each instruction can write a literal for itself |
| | `reads_vectors` | Whether an operation on vectors finds a literal behind the function that is being lowered, so that it needs no register for it |
| | `can_test` | Which comparisons a switch can test directly |
| | `subject`, `subject_of` | Whether a switch or a `check` takes over the comparison right in front of it, by its flags or as a part of the branch. The comparison then has no result |
| `branches` | `step` | How many bytes the places in the code are apart |
| | `wait` | Write a branch to a target that has no place yet. Its last four bytes carry a number |
| | `aim` | Give such a branch its target, and return the number |
| | `back` | Write a branch to a place that is already there, however far that is |
| | `short_reach`, `short_form` | How far a [short branch](../machine/README.md#branches) gets, and how to ask for one. 0 stands for a processor that needs none |

A branch is a number that `branches` makes and reads, for example `jump` or
`jump_if` with a condition. The witness asks `forms` as well, so it looks for an
operand where the instruction will read it.

All variants of these three modules offer the same names, and nothing else checks
that. A name that is missing stops the build of the first program that needs it.

## What a processor does for itself

Everything that writes instructions belongs to one processor. The directories
use the same names for the same work.

| Module | Work |
| --- | --- |
| `encoder` | The instructions as bytes. Each function has a line in the [table of its suite](../../tests/compiler/coda/machine/README.md#instructions) |
| `frame` | The part of the stack that a function uses, and values that are passed without a register |
| `lower` | The functions. This can be the [shared lowerer](#with-the-shared-lowerer) |
| `streams` | The buffers for input and output |
| `ranges` | The [routines](../machine/README.md#ranges-of-the-memory) for `copy` and `fill`, and where their operands come. riscv64, loongarch64 and ppc64le pass on the [shared ones](../machine/ranges.lyr) |
| `linux`, `macos`, `board` | What this system has to know about the processor. For Linux and a board that includes `bring`, which copies the [start data](../system/README.md#start-data). A processor without such a file has no programs for the system |
| `bridges` | For Linux: the code between a call of an [import](../system/README.md#imports) and the system. All six processors for Linux have it |
| `floats` | [Floats](../graph/floats.md): `must_fit` looks for what the processor cannot do, and `instruction` writes an operation. [aarch64](aarch64/README.md#floats-and-vectors) and [x86-64](x64/README.md#floats-and-vectors) have a file of their own. The other processors for Linux pass on the [shared one](../machine/floats.lyr). The Cortex-M3 has [no such instruction](thumbv7m/README.md#floats), so it passes on the names of [floatless.lyr](../machine/floatless.lyr) and refuses the module. `on_vectors` writes an operation on [vectors](../graph/vectors.md), if there are registers for them |
| `wides` | Moves of [floats and vectors](../machine/README.md#where-values-live) between their own registers, slots and the words of a call. A processor without such registers passes on [wideless.lyr](../machine/wideless.lyr) |
| `scalars` | The steps that the shared `floats` asks for: bring bits into a float register, compute there, and take a result out again. `begin` sets how a program rounds |
| `references` | [References to functions](../graph/references.md#on-a-processor): the address of a function, and a call and a jump to one. All processors for Linux and macOS have them. The Cortex-M3 passes on the names of [referenceless.lyr](../machine/referenceless.lyr), and `must_fit` of its `floats` refuses the module |
| `atomics` | [Atomic forms](../graph/atomics.md#on-a-processor). All processors for Linux and macOS have them. The Cortex-M3 passes on the name of [atomicless.lyr](../machine/atomicless.lyr), and `must_fit` of its `floats` refuses the module |
| `devices` | [Accesses to a device](../graph/wire.md#on-a-board). Only the Cortex-M3 has them, as no system for the others lets a program reach one |
| `services` | For Linux: the [services of the process](../graph/imports.md#services-of-the-process) that `bridges` passes on to, and the step that keeps the place of the arguments |
| `workers` | For Linux: what a program with [workers](x64/README.md#workers) does at its start and at its end. Every processor but x86-64 passes on the names of [workerless.lyr](../machine/workerless.lyr) |
| `linked` | For Linux: how a linker completes a program that calls [C](../system/README.md#functions-of-c), what calls such a function, and how the program starts and ends then. A processor without it passes on the names of [linkless.lyr](../machine/linkless.lyr) |
| `layout`, `faults` | For Linux: how a program divides its region, and what happens when an access faults |

[whole.lyr](../machine/whole.lyr) puts a program together. It takes four names from
`lower`. `begin` decides what holds for all functions, and `exits` writes ways out that
only this processor needs. `prepare` counts what one function needs, and `function` writes
it. A program can take [several runs](../machine/README.md#several-runs), and only the
first one calls `begin`. So what it decides has to be a part of the rest.

`streams` has `routines`, which stand between the ways out. They ask the system through
[calls](../system/README.md#what-a-system-provides) and fill the entries `flush`, `input`
and `output` of [tables.lyr](../machine/tables.lyr).

### With the shared lowerer

A processor that computes in registers only, which is any here but x86-64, takes the
[shared lowerer](../machine/README.md#registers-only). Its `lower` has one line for that,
and these modules write the instructions. For a processor
[without flags](../machine/README.md#without-flags) most of them are shared, too.

| Module | Names | Work |
| --- | --- | --- |
| `bank` | `spare`, `other` | Two registers for operands that have none |
| `steps` | `move`, `fetch`, `keep` | Bring a value from register to register, and between registers and slots |
| | `literal`, `number` | Write a literal into a register, or name one that has it |
| | `hand_over`, `take_over` | Pass a value that has no register |
| `operations` | `on_registers`, `on_number` | An operation or a comparison with its result. A test for a divisor of zero is already there |
| | `branch`, `branch_number` | A comparison without a result, and the branch that goes if it says yes |
| | `is_number`, `convert` | The branch for a case of a switch, and the three conversions |
| `access` | `reach` | Test an address, and say how an instruction gets to it |
| | `load`, `store`, `stored` | The access itself, and the register whose value a store takes |
| `charges` | `spend`, `enter`, `leave` | Units and room |
| | `room_left` | The register that has the room that is left |
| `branches` | `jump`, `call`, `unless` | Branches as numbers, and the one for the opposite case |
| `decide` | `zero` | The branch that goes if a register is zero, behind what has to stand in front of it |
| | `equal`, `below`, `not_positive` | The same for other questions, which only the shared [frame](../machine/frame.lyr) and [streams](../machine/streams.lyr) ask |
| `frame` | `enter`, `leave`, `return` | Open and close the frame of a function |
| `references` | `instruction` | The address of a function |
| | `hold` | Keep a reference where the moves of the inputs and the end of the frame do not change it |
| | `call`, `jump` | Go to the one that is held |
| `atomics` | `instruction` | An atomic form |

The shared lowerer calls `charges.plan` after allocation and `start_block`
before the first instruction. `finish_block` runs before the comparison or
moves of an ending. `settle` pays before a call, a stream or range operation,
an atomic form or a fence. `trap` writes a branch that accounts for any
unpaid units on the failing path alone. Processors that pay at each `spend`
use [eager.lyr](../machine/eager.lyr) for these five operations.

## What a module means

Every processor keeps [what a module means](../.x/spec/semantics.md). Where the processors
differ from it, the lowerer writes a test or another instruction.

| Case | Meaning | aarch64 | riscv64, loongarch64 | ppc64le | s390x | x86-64 | Cortex-M3 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Division by zero | A trap | A test in front, since the result would be zero | A test in front, since the result would be some number | A test in front, since the result could be any number | A test in front, since the processor would fault | A test in front | A test in front, since the result would be zero |
| The smallest number divided by -1 | The smallest number again, and the remainder 0 | The instruction does that | The instruction does that | Not divided, since the result could be any number. An i32 has 64 bits for the division, so that fits | Not divided, since the processor would fault. An i32 has 64 bits for the division, so that fits | Not divided, since the processor would fault | The instruction does that |
| A shift by the width or more | The count modulo the width | The instruction does that | The instruction does that | The count first loses the bits above it | The instruction does that for 64 bits. For 32 the count loses a bit first | The instruction does that | The count first loses the bits above it |
| An access outside of the memory | A trap | No page is there, and a handler makes the fault a trap. In a module that counts units a comparison in front | A comparison in front | A comparison in front | A comparison in front | No page is there, and a handler makes the fault a trap | A comparison in front |
| A word in the memory | Its lowest byte first | As the processor has it | As the processor has it | As the processor has it | The access turns the bytes around | As the processor has it | As the processor has it |

## What the system may change

A program holds values in registers while it asks the system for something. So the code has
to know which registers a call of the system leaves alone. This is what Linux 6.12 does:

| Processor | A call changes | Where the source of Linux says so |
| --- | --- | --- |
| aarch64 | x0 | `kernel_exit` in [entry.S](https://github.com/torvalds/linux/blob/v6.12/arch/arm64/kernel/entry.S) loads all others again |
| loongarch64 | r4, r12 to r20 | `handle_syscall` in [entry.S](https://github.com/torvalds/linux/blob/v6.12/arch/loongarch/kernel/entry.S) does not save r12 to r20 |
| ppc64le | r0, r3 to r12, the flags, `ctr` and `xer` | `.Lsyscall_exit` in [interrupt_64.S](https://github.com/torvalds/linux/blob/v6.12/arch/powerpc/kernel/interrupt_64.S) sets r0 and r4 to r12 to zero. The [rules](https://github.com/torvalds/linux/blob/v6.12/Documentation/arch/powerpc/syscall64-abi.rst) are in a page of their own |
| riscv64 | x10 | `ret_from_exception` in [entry.S](https://github.com/torvalds/linux/blob/v6.12/arch/riscv/kernel/entry.S) loads all others again |
| s390x | r2 | `system_call` in [entry.S](https://github.com/torvalds/linux/blob/v6.12/arch/s390/kernel/entry.S) loads all others again |
| x86-64 | rax, rcx, r11 | The instruction itself takes rcx and r11, see [entry_64.S](https://github.com/torvalds/linux/blob/v6.12/arch/x86/entry/entry_64.S) |

At the start of a program only the stack pointer has a meaning. The handler for faults,
which only x86-64 has, gets rdi, rsi, rdx and the stack pointer. It takes everything else
from the context that rdx points to. Its handler never returns. Only a program with
[workers](x64/README.md#workers) starts threads, and each of these begins with the registers
of the one that called `clone`.

Nothing there changes how the processor rounds. So a program for a
processor with `floats` sets that once, where it starts. On riscv64 each instruction says
itself how it rounds, so nothing has to be set.

QEMU leaves more registers alone than Linux does. So a program that relies on one of them
still runs there and fails on a real machine. The [suite](../../tests/compiler/coda/linux/README.md#a-strange-system)
therefore also runs programs that fill all these registers with garbage themselves. That
shows whether the code keeps to the table. No test can show whether the table is right:
someone has to read the source.

## Add a processor

1. Write `encoder` with a line for each function in a table of words or bytes from
   an assembler, see [the suite](../../tests/compiler/coda/machine/README.md#instructions).
2. Add `bank`, `forms` and `branches`. Then `//coda/targets:spots` with these files shows
   and checks the choice of registers.
3. Add the modules of the second table, and those for the
   [shared lowerer](#with-the-shared-lowerer) if it fits. For Linux the module `linux` has the numbers
   and steps that [start.lyr](../system/linux/start.lyr) puts together. If the code
   compares each address and each frame, `faults` has nothing to do. If it leaves the
   addresses to the system, `access.unread` has to load.
4. [Add the target](../targets/README.md#add-a-target). Its list has one file of the
   processor and one of the system in front of
   [program_main.lyr](../targets/program_main.lyr).
5. Read in the source of the system what a call [changes](#what-the-system-may-change), and
   add a row to that table.
6. Give the target a [suite](../../tests/compiler/coda/linux/README.md) that runs the
   modules of the others and compares them with the interpreter. Its file has the registers
   of that table.
