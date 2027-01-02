# Cortex-M3

This directory writes programs for [boards](../../system/README.md#a-board) with a
Cortex-M3, a processor for devices without an operating system. The code has the Thumb
instructions of ARMv7-M, and a register has 32 bits. The functions come from the
[shared lowerer](../../machine/README.md#registers-only).
[Chapter 36](../../../lyren/.x/spec/36-freestanding.md) says what a program for such a
board has to be.

## Words of 64 bits

A module can have an `i64`, and no register here holds one. So the pass
[narrow](../../graph/halves.md) runs first and writes the module without any. This
directory refuses a module that still has one, with the line `unsupported i64`.

## Floats

The Cortex-M3 has no instruction for [floats](../../graph/floats.md), and ARMv7-M leaves
them to processors with an extension. So this directory refuses a module with floats, with
the line `unsupported type` or `unsupported instruction`, and `narrow` does so before it.
Routines that compute them with words would be an equal answer only after a proof or a test
of each bit, and nobody has written them. The [suite](../../../tests/compiler/coda/board/README.md)
checks both lines.

## Registers

| Registers | Use |
| --- | --- |
| r0 to r4 | Values, and the inputs and results of calls. A call may change them all |
| r8 to r11 | Values that live across a call. A function restores those that it uses |
| Slots | Values that found no register |
| r5, r12 | Free for the lowerer inside of one operation or move |
| r6 | The place of the memory of a program |
| r7 | The place of its [state](#state) |
| r13, r14 | The stack and the return address |

A function with a call puts r14 on the stack in the same instruction as r8 to r11. It takes
it back into the program counter, which returns.

## State

The units of a program can be more than 32 bits hold, and there is no register for them
anyway. So they stand in memory, and so do the room for frames and the limit of the stack.
A `spend` takes six instructions or more: it loads each half, takes from it, stores it, and
leaves if both together had too little. [steps.lyr](steps.lyr) has the place of each word.
The words for values that a call or a return passes without a register come behind them.

## Instructions

An instruction has two or four bytes. [encoder.lyr](encoder.lyr) takes the short form
wherever the operands allow it, and the
[suite](../../../tests/compiler/coda/machine/README.md#instructions) compares its bytes
with those of an assembler.

Most short forms change the flags, and the lowerer may bring values to their places
between a comparison and the branch that looks at it. So a move, a literal, a load, a
store and an addition for the stack take a form that leaves the flags alone, even where
this costs two bytes more.

An instruction holds a number with 12 bits, which stand for a byte, for a byte that comes
again in the word, or for eight bits at any place. `number_of` finds these bits. Any other
number needs a register first, and a literal takes one instruction or two. An operation can
also take the opposite of a number, or the bits that a number does not have, see
[forms.lyr](forms.lyr).

[operations.lyr](operations.lyr) writes more than one instruction in these cases:

- A shift looks at the lowest eight bits of its count, and a module counts modulo 32. So a
  count in a register loses the others first.
- A division by zero gives zero here and no fault. So the test for it stands in front. The
  smallest number divided by -1 is the smallest number again, as a module means it.
- A remainder is a division, a product and a subtraction. If there is no register for the
  quotient, the dividend waits in the state.

## Memory

[access.lyr](access.lyr) compares an address with the end of the memory, without a sign.
Nothing is added to it before that, since the sum could start again at zero. Then the
instruction itself adds r6. A word may stand at any address.

[ranges.lyr](ranges.lyr) has the [routines](../../machine/README.md#ranges-of-the-memory) for
`copy` and `fill`, which go on in words of four bytes. A sum has no more than 32 bits here,
so they compare the count with the bytes that follow the address. The count waits in the
state, since only two registers are free for operands.

## Devices

[devices.lyr](devices.lyr) writes the [accesses to a device](../../system/README.md#devices).
Each one is a single load or store of its width, also if nobody reads what it loads. Code in
front of it looks at the offset that the program computes:

1. The offset is compared with the first one that is too large, without a sign. Nothing is
   added to it before that.
2. A halfword or a word looks at the lowest bits of the offset, since a Cortex-M3 would make
   several accesses out of an uneven one.
3. The address is the base of the mapping with both offsets, in r12.

An offset that is known needs no code for this. If it is outside or uneven, a branch to the
trap stands there. If the bus has the highest byte first, `rev` or `rev16` puts the bytes of
the word into that order.

A `dmb` stands in front of each access and another one behind it. The architecture keeps the
accesses to devices in their order, but not those to the memory among them, and a device may
read and write the memory by itself.

A device that does not answer makes the processor fault, and that is a trap of the program.
The handler knows it by the address of the access. The processor only has this address if it
waits for each store, so a program with a mapping turns the buffer for stores off before it
starts, in the register ACTLR. Nothing of this is in a program without a mapping.

A word of 64 bits would be two accesses, so an access of that width is an `unsupported i64`.

## Stack

A Cortex-M3 has no page that faults below the stack. So the test of a function has to be
enough: before it writes anything, it compares the place that its frame would end at with
the limit in the state. A function without a call does not look, and
[regions.lyr](../../system/board/regions.lyr) leaves room for one such frame and for what
the processor itself writes for a fault.

## Branches

A [branch](branches.lyr) has four bytes. One with a condition gets 1 MiB far and any other
one 16 MiB, counted from the place behind it. If the target of a condition is further back
than that, the opposite condition goes around a branch that gets there. The lowerer does
not know how far a target is that follows later. If it turns out to be too far, the module
is an `unsupported size`.

A branch that has no target yet holds a count in the bits of its distance: how far back the
last branch stands that waits for the same target. For a condition these are 20 bits. If
the two are 2 MiB apart, that is an `unsupported size` too.

There are branches of two bytes, which this directory does not use yet.

## Programs

`//coda/targets:thumbv7m_board` reads a module and writes an ELF file for the flash of the
[board](../../system/README.md#a-board). With the tools for this machine in `$P` and QEMU:

```sh
"$P/narrow" < module.cw | "$P/thumbv7m_board" > program.elf
qemu-system-arm -M mps2-an385 -display none -kernel program.elf
```

QEMU goes on after the program has ended, since the processor waits. How a run has ended
is a word in the memory of the board. There is no measurement of this target, since an
emulator says nothing about speed, and no program has run on a real board yet.
