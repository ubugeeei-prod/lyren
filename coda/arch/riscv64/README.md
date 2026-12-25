# riscv64

This directory writes programs for [Linux](../../system/README.md#linux) on riscv64. The
code uses rv64im: 64-bit registers, multiplication and division. A program needs no other
[extension](#extensions). The functions come from the
[shared lowerer](../../machine/README.md#registers-only).

## Registers

| Registers | Use |
| --- | --- |
| x8 to x22 | Values, and the inputs and results of calls. A call may change them all |
| x23 to x29 | Values that live across a call. A function restores those that it uses |
| Slots | Values that found no register |
| x7, x30, x31 | Free for the lowerer inside of one operation or move |
| x3 to x6 | The frame of the entry, the memory, the units and the room of a program |
| x0, x1, x2 | Zero, the return address and the stack |

An i32 in a register or a slot has copies of its sign above it, since every instruction
for 32 bits leaves its result like that. So `extend_s` is a move, `wrap` is `sext.w`, and
`extend_u` takes two shifts. One comparison serves both widths, with and without a sign.

## Encoder

[encoder.lyr](encoder.lyr) has the instructions, and [branches.lyr](branches.lyr) has the
branches. A literal takes one to eight instructions. The
[suite](../../../tests/compiler/coda/machine/README.md#instructions) compares the words
with those of an assembler, which takes no part in a build.

## Operations

[forms.lyr](forms.lyr) says which literal an instruction can hold. That is a number of 12
bits with a sign, and all counts of a shift. A division by zero gives a number on this
processor and is a trap in Coda, so there is a test in front of it.

There is no register for flags. A branch compares two registers itself, so a comparison
right in front of a switch or a `check` has no instruction of its own. Any other
comparison takes one or two instructions for its result.

## Branches

A branch with a condition gets 4 KiB far, and a jump or a call 1 MiB. Beyond 4 KiB the
opposite branch goes around a jump. The lowerer writes each function
[twice](../../machine/README.md#branches) to know which branches are near.

A module whose code needs more than 1 MiB for a jump or a call is refused with
`unsupported size`.

## Calls and frames

Calls work [as on aarch64](../aarch64/README.md#calls-and-frames), with x3 for the frame of
the entry. The first 15 inputs and results stand in x8, x9 and so on. A
[frame](frame.lyr) has the return address and the registers that the function restores,
then the slots above them. A function with a call compares the stack pointer with the
limit before it uses its frame.

## Programs

`//coda:riscv64_linux` reads a module and writes a program that needs no linker and no
library. QEMU runs it on another processor:

```sh
lyren build //coda:riscv64_linux --profile dev
tools=$(dirname "$(cat .work/boot-path)")/workspace-tools
P=.work/dev/coda
"$tools/darwin_arm64" < "$P/riscv64_linux.b0" > "$P/riscv64_linux.o"
cc "$P/riscv64_linux.o" -o "$P/riscv64_linux"
"$P/riscv64_linux" < coda/examples/reverse.json > "$P/reverse"
chmod +x "$P/reverse"
printf 'hello, world' | qemu-riscv64-static "$P/reverse"
```

[access.lyr](access.lyr) compares each address with the size of the memory before it
loads or stores. The address is compared without a sign, so one of 2 GiB or more is
always outside. Nothing is added to it before that, since the sum could start again at
zero.

A word may stand at any address. The
[calling convention of Linux](https://docs.kernel.org/arch/riscv/uabi.html#misaligned-accesses)
promises that a load or a store without alignment works in a program, though maybe slowly.
There is no measurement of this target, since an emulator says nothing about speed.

[charges.lyr](charges.lyr) takes the units away and then looks whether the rest is below
zero. The room for frames is compared first.

## Extensions

A processor for Linux often has more than rv64im. Whoever builds has to
[name such an extension](../../../lyren/.x/spec/35-abi.md#features-of-the-processor) before
code may use it, and none has a name yet, since no code uses one. These would help first:

| Extension | Instructions | Use |
| --- | --- | --- |
| zba | `zext.w`, `add.uw` | `extend_u` in one instruction instead of two |
| c | Instructions of two bytes | Smaller code. The [step](../README.md#what-the-shared-code-needs) of a branch would be 2 |
| zbb | `min`, `max`, `rev8`, `cpop` | Coda has no operation for them yet |
