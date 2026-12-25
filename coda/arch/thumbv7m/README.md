# Cortex-M3

This directory has the instructions of the Cortex-M3, a processor for devices without an
operating system. They are the Thumb instructions of ARMv7-M, and a register has 32 bits.
There is no lowerer for it yet, so it is no [target](../../targets/README.md) either, and
a profile that names it as its backend is refused.
[Chapter 36](../../../lyren/.x/spec/36-freestanding.md) says what a program for such a
board has to be.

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
number needs a register first, and a literal takes one instruction or two.

A shift looks at the lowest eight bits of its count. A module counts modulo 32, so a count
in a register needs the others cleared before it. A division by zero gives zero here and
no fault, so the test for it has to stand in front.

## Branches

A [branch](branches.lyr) has four bytes. One with a condition gets 1 MiB far and any other
one 16 MiB, counted from the place behind it. A branch that has no target yet holds a count
in the bits of its distance: how far back the last branch stands that waits for the same
target. For a condition these are 20 bits. If the two are 2 MiB apart, the module is an
`unsupported size`.

There are branches of two bytes, which this directory does not use yet.
