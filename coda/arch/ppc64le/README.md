# ppc64le

This directory writes programs for [Linux](../../system/README.md#linux) on ppc64le, the
64-bit processors of IBM Power with the lowest byte of a number first. The code needs a
POWER8 from 2014 or a later one. It uses no vectors.

The functions come from the [shared lowerer](../../machine/README.md#registers-only). The
branches, the frames and the streams are [shared](../../machine/README.md#without-flags)
with the processors that have no flags.

## Registers

| Registers | Use |
| --- | --- |
| r3 to r10 | Values, and the inputs and results of calls. A call may change them all |
| r14 to r27 | Values that live across a call. A function restores those that it uses |
| Slots | Values that found no register |
| r0, r11, r12 | Free for the lowerer inside of one operation or move |
| r28, r29, r30, r31 | The frame of the entry, the room, the units and the memory of a program |
| r1 | The stack |
| r2, r13 | Reserved for the system |

An i32 is in the lower half of a register or a slot, and the upper half can have anything.
Only `extend_u`, `extend_s`, an address and a division with a sign look further than the
lower half, and each makes the upper one first.

r0 stands for the number zero in an address and in an addition of a number. So it is never
the first operand there. The return address is in a register of its own, and goes through
r0 on its way to the stack and back.

## Instructions

[encoder.lyr](encoder.lyr) has the instructions, and [distances.lyr](distances.lyr) says
how a branch holds its distance. The
[suite](../../../tests/compiler/coda/machine/README.md#instructions) compares the words
with those of an assembler. A literal takes one to five instructions. Most operations hold
a number of 16 bits, and an addition and an operation on bits take a second instruction for
32, see [forms.lyr](forms.lyr). [operations.lyr](operations.lyr) writes more than one
instruction in these cases:

- A shift takes one bit more of its count than the width has. So a count in a register
  loses the bits above it first.
- A division by zero gives any number, and so does the smallest number divided by -1. A
  division of 32 bits gets operands of 64, where every quotient fits. For 64 bits a divisor
  of -1 changes the sign of the dividend instead, unless the divisor is another literal.
- There is no instruction for a remainder. It is what the quotient times the divisor leaves.

A comparison leaves its answer in the flags for the branch behind it. If the answer is a
value, `isel` chooses between 1 and 0.

A branch with a condition gets 32 KiB far. Beyond that the opposite one goes around a jump,
which gets 32 MiB far.

## Floats

A [float](../../graph/floats.md) is its bits in a register or slot for words, with anything
above an `f32`. The [shared file](../../machine/floats.lyr) brings operands into f0 and f1
and takes the result out again, and [scalars.lyr](scalars.lyr) has the steps.

- A program sets `fpscr` to zero where it starts. It rounds to the nearest number then,
  keeps subnormal numbers, and no operation faults.
- A float register has every number as an f64. So the bits of an `f32` go through
  `xscvspdpn` and `xscvdpspn`, which leave a NaN alone. An instruction for `f32` rounds once
  to that width.
- The processor hands on the bits of a NaN that goes in. So a comparison of the result with
  itself follows, and `isel` takes the NaN of the format instead.
- After a comparison with a NaN none of the flags for less, more and equal is set. "At most"
  would be "not more", so `cror` joins the flags for less and equal first.
- A conversion to a word takes the nearest one if the float has none. So the float is
  compared with the [numbers right outside](../../machine/limits.lyr) of the word before.

## Memory

[access.lyr](access.lyr) compares an address with the end of the memory, for the lower half
of its register and without a sign. Then the instruction itself adds r31. A word may stand
at any address. `ld` and `std` hold only a multiple of four, so an access of eight bytes at
any other literal address takes it from a register.

## Programs

`//coda/targets:ppc64le_linux` reads a module and writes a program that needs no linker and no
library. Build and start it [as for riscv64](../riscv64/README.md#programs), with
`qemu-ppc64le-static`. There is no measurement of this target, since an emulator says
nothing about speed.

A call of the system has its number in r0 and may change r0 and r3 to r12. So
[streams.lyr](../../machine/streams.lyr) saves the values among them, which the list `lost`
in [bank.lyr](bank.lyr) names. The page of all processors says
[where that is written](../README.md#what-the-system-may-change).

Linux says in a flag whether a call failed, and the answer is the number of the error then.
The encoder makes that a number below zero, as on the other processors.
