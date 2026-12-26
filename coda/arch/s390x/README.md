# s390x

This directory writes programs for [Linux](../../system/README.md#linux) on s390x, the
64-bit processors of IBM Z. The code needs a z13 from 2015 or a later one. It uses no
vectors and no numbers with a point. The functions come from the
[shared lowerer](../../machine/README.md#registers-only).

## The order of bytes

This processor has the highest byte of a number first, and a module always has the lowest
byte of a word first. Four places know about that:

- A load or a store of two, four or eight bytes in the [memory](#memory) of a program turns
  them around, in the same instruction. `copy` and `fill` do not, since they store a word as
  they loaded it, or one with the same byte at all places.
- What the lowerer keeps for itself, such as a slot, has the order of the processor.
- The [encoder](encoder.lyr) writes an instruction with its highest byte first.
- `first_byte` in [linux.lyr](linux.lyr) says how the
  [header of the file](../../system/linux/object.lyr) has its numbers.

So a program answers with the same bytes as on any other processor. The compiler of C0
makes itself again there, and what it writes is the same as on this one.

## Registers

| Registers | Use |
| --- | --- |
| r2 to r7 | Values, and the inputs and results of calls. A call may change them all |
| r8 to r10 | Values that live across a call. A function restores those that it uses |
| Slots | Values that found no register |
| r0, r1 | Free for the lowerer inside of one operation or move. A division takes both |
| r11, r12, r13 | The room, the units and the memory of a program |
| r14, r15 | The return address and the stack |

An i32 is in the lower half of a register or a slot, and the upper half can have anything,
since an instruction for 32 bits leaves it alone. Only `extend_u`, `extend_s` and an
address look further than the lower half, and each makes the upper one first.

r0 stands for the number zero in an address, so no address goes there.

## Instructions

An instruction has two, four or six bytes. [encoder.lyr](encoder.lyr) has them, and the
[suite](../../../tests/compiler/coda/machine/README.md#instructions) compares its bytes
with those of an assembler. A literal takes one or two instructions, and most operations
hold one of 32 bits, see [forms.lyr](forms.lyr). [operations.lyr](operations.lyr) writes
more than one instruction in these cases:

- A product, or an operation with a literal that has no register of its own for the result,
  first moves an operand there.
- A shift takes six bits of its count. For 32 bits a count in a register loses the sixth one
  first.
- A division has its dividend in r0 and r1. A divisor in r0 goes to memory, and the
  instruction takes it from there.
- The processor faults if a quotient does not fit. A dividend of 32 bits gets 64 before the
  division, so its quotient always fits. For 64 bits a divisor of -1 changes the sign of
  the dividend instead, unless the divisor is another literal.

A comparison leaves its answer in the condition code for the branch behind it, or for an
instruction that writes 1. Each [branch](branches.lyr) has six bytes and gets 4 GiB far.
There is a shorter one that gets 64 KiB far, which this directory does not use yet.

## Memory

[access.lyr](access.lyr) compares an address with the end of the memory, for the lower half
of its register and without a sign. Nothing is added to it before that, since the sum could
start again at zero. Then the instruction itself adds r13. A word may stand at any address.

[ranges.lyr](ranges.lyr) has the [routines](../../machine/README.md#ranges-of-the-memory) for
`copy` and `fill`. Only r0 and r1 are free for operands, so the count waits in a word of the
program.

The numbers of a program and the words for values without a register stand in front of the
memory, close enough for an instruction to hold the distance, see [steps.lyr](steps.lyr).

## Programs

`//coda/targets:s390x_linux` reads a module and writes a program that needs no linker and no
library. Build and start it [as for riscv64](../riscv64/README.md#programs), with
`qemu-s390x-static`. There is no measurement of this target, since an emulator says nothing
about speed.

A call of the system has its number in r1 and changes only r2, which gets the answer.
