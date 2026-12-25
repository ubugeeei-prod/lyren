# loongarch64

This directory writes programs for [Linux](../../system/README.md#linux) on loongarch64.
It has what this processor does its own way. The rest is
[shared](../../machine/README.md#without-flags) with the other processors that have no
flags.

The base is the one of processors for desktops and servers, without numbers with a point
and without vectors. These processors load and store a word at
[any address](#memory).

## Registers

| Registers | Use |
| --- | --- |
| r4 to r17 | Values, and the inputs and results of calls. A call may change them all |
| r23 to r29 | Values that live across a call. A function restores those that it uses |
| Slots | Values that found no register |
| r18, r19, r20 | Free for the lowerer inside of one operation or move |
| r2, r22, r30, r31 | The room, the frame of the entry, the units and the memory of a program |
| r0, r1, r3 | Zero, the return address and the stack |
| r21 | Reserved |

A call of the system may change r12 to r20. So [streams.lyr](../../machine/flagless/streams.lyr)
saves the values among them, which the list `lost` in [bank.lyr](bank.lyr) names. QEMU
changes none of these registers, so no test here can notice one that is missing in the
list.

## Instructions

[encoder.lyr](encoder.lyr) has the instructions, and [distances.lyr](distances.lyr) says
how a branch holds its distance. A literal takes one to four instructions. The number in
`andi`, `ori` and `xori` has zeros above its 12 bits, and that of the others a sign.
`bstrpick` keeps the lowest bits of a register in one instruction, also for `extend_u`. The
[suite](../../../tests/compiler/coda/machine/README.md#instructions) compares the words
with those of an assembler.

A branch with a condition gets 128 KiB far, and a jump or a call 128 MiB. That is more
than the code of any module.

## Memory

[access.lyr](access.lyr) adds the address to the place of the memory in the load or the
store itself. The test in front of it is [shared](../../machine/flagless/bounds.lyr).

A word may stand at any address. The
[convention for software](https://github.com/loongson/la-softdev-convention) says that
processors and systems for desktops and servers take such an access. On one that does
not, the system ends the program with the signal `SIGBUS`.

## Programs

`//coda:loongarch64_linux` reads a module and writes a program that needs no linker and no
library. Build and start it [as for riscv64](../riscv64/README.md#programs), with
`qemu-loongarch64-static`.
