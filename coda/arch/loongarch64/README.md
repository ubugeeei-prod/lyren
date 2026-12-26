# loongarch64

This directory writes programs for [Linux](../../system/README.md#linux) on loongarch64.
It has what this processor does its own way. The rest is
[shared](../../machine/README.md#without-flags) with the other processors that have no
flags.

The base is the one of processors for desktops and servers, with [floats](#floats) and
without vectors. These processors load and store a word at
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

A call of the system may change r12 to r20. So [streams.lyr](../../machine/streams.lyr)
saves the values among them, which the list `lost` in [bank.lyr](bank.lyr) names. The
page of all processors says [where that is written](../README.md#what-the-system-may-change).

## Instructions

[encoder.lyr](encoder.lyr) has the instructions, and [distances.lyr](distances.lyr) says
how a branch holds its distance. A literal takes one to four instructions. The number in
`andi`, `ori` and `xori` has zeros above its 12 bits, and that of the others a sign.
`bstrpick` keeps the lowest bits of a register in one instruction, also for `extend_u`. The
[suite](../../../tests/compiler/coda/machine/README.md#instructions) compares the words
with those of an assembler.

A branch with a condition gets 128 KiB far, and a jump or a call 128 MiB. That is more
than the code of any module.

## Floats

A [float](../../graph/floats.md) is its bits in a register or slot for words, and an `f32`
has copies of its highest bit above it, like an i32. The [shared
file](../../machine/floats.lyr) brings operands into f0 and f1 and takes the result out
again, and [scalars.lyr](scalars.lyr) has the steps.

- A program sets `fcsr0` to zero where it starts. It rounds to the nearest number then, and
  no operation faults. The processor always keeps subnormal numbers.
- The processor hands on the bits of a NaN that goes in. So a comparison of the result with
  itself follows, and `fsel` takes the NaN of the format instead.
- A conversion to a word takes some word if the float has none. So the float is compared
  with the [numbers right outside](../../machine/limits.lyr) of the word before.
- There is no conversion from or to a word without a sign. An i32 without one is a positive
  number of 64 bits. If an i64 has its highest bit, half of it becomes a float that is
  doubled, with the lost bit kept for the rounding. A float from 2^63 on loses so much
  before the conversion.

## Memory

[access.lyr](access.lyr) adds the address to the place of the memory in the load or the
store itself. The test in front of it is [shared](../../machine/flagless/bounds.lyr).

A word may stand at any address. The
[convention for software](https://github.com/loongson/la-softdev-convention) says that
processors and systems for desktops and servers take such an access. On one that does
not, the system ends the program with the signal `SIGBUS`.

## Programs

`//coda/targets:loongarch64_linux` reads a module and writes a program that needs no linker and no
library. Build and start it [as for riscv64](../riscv64/README.md#programs), with
`qemu-loongarch64-static`.
