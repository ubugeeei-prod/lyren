# Programs of Coda on a board

Suite 81, [programs.lyr](programs.lyr), lowers modules to
[programs for a board](../../../../coda/system/README.md#a-board) and starts them on the
board `mps2-an385` with a [Cortex-M3](../../../../coda/arch/thumbv7m/README.md), as
`qemu-system-arm` has it. What they write and how they end has to be what the interpreter
says about the same module. CI runs it in the job `processors`.

Each module loses its words of 64 bits first, through the pass
[narrow](../../../../coda/graph/halves.md). It runs these modules:

- The [runs of suite 51](../graph/README.md#runs) that end with a result or a trap, as they
  are and after all passes. [wrap.lyr](../machine/wrap.lyr) gives each module a `main`. The
  runs with wide accesses, `copy` and `fill` are among them.
- All rows of [numbers.json](../graph/numbers.json) in one program, which finds a wrong one
  itself.
- The [programs of the lifter](../lift/README.md), from C0 over the passes.
- Modules of [grow.lyr](../graph/README.md#generated-modules), 20 of the kind `values` and
  20 of the kind `crowded`, which has many values in slots.

## Input and output

A board gives a program no input and takes no output, so the lowerer refuses a module that
asks for one. This suite makes a second lowerer out of the first one, with the two
routines of [mailbox.lyr](mailbox.lyr). They take the input from the first half MiB of the
memory of the board and leave the output there. The rest of the lowerer is the same, but
for the numbers that say where the memory starts and how large it is.

That memory is a file for the emulator. The suite writes the input into it, starts the
program and looks at the word that [says how the run stands](../../../../coda/system/README.md#a-board).
Then it ends the emulator, since a program on a board waits after its end.

An emulator starts with empty registers and an empty memory, and a real board does not. So
the file is full of garbage, and a program fills its registers with garbage first.

## Tables

[programs.txt](programs.txt) states ends that the interpreter does not know. Its lines end
a budget exactly or one unit too early, fill the stack, and use many pages. Its modules
are those of [the same table for Linux](../linux/README.md).

```text
NAME | MODULE | REQUEST | END
```

[refused.txt](refused.txt) has modules that the lowerer refuses, and the line that says
why. A request of a system is refused by its name, and so is a module that does not fit
the board. The lowerer is the one without a mailbox, `plain`, or one for a small board,
`small`. With `direct` a module goes to `plain` with its words of 64 bits.

```text
NAME | MODULE | REQUEST | LOWERER | LINE
```

[wrong.txt](wrong.txt) puts a mistake into the lowerer. The program has to write something
else then or end in another way. The first OLD in the joined source becomes NEW, so `|`
cannot be part of it.

```text
NAME | OLD => NEW | MODULE | REQUEST
```

## A full stack

On `mps2-an385` QEMU lets a program write below the memory without a fault, so an overflow
that nobody looks for would stay unseen. The board `stm32vldiscovery` faults there. The
suite makes a lowerer for it, and a program that calls itself too often ends with the word
for a full stack. Then it makes one that does not look for room, and the same program ends
with the word for a fault.

The memory of this board is not a file. The suite asks the emulator for the word.
