# riscv64

This directory writes programs for [Linux](../../system/README.md#linux) on riscv64. The
code uses rv64im: 64-bit registers, multiplication and division. A program needs no other
[extension](#extensions). The directory has what this processor does its own way. The rest
is [shared](../../machine/README.md#without-flags) with the other processors that have no
flags.

## Registers

| Registers | Use |
| --- | --- |
| x8 to x22 | Values, and the inputs and results of calls. A call may change them all |
| x23 to x29 | Values that live across a call. A function restores those that it uses |
| Slots | Values that found no register |
| x7, x30, x31 | Free for the lowerer inside of one operation or move |
| x3 to x6 | The frame of the entry, the memory, the units and the room of a program |
| x0, x1, x2 | Zero, the return address and the stack |

## Instructions

[encoder.lyr](encoder.lyr) has the instructions, and [distances.lyr](distances.lyr) says
how a branch holds its distance. A literal takes one to eight instructions. A number in an
instruction has 12 bits with a sign. The
[suite](../../../tests/compiler/coda/machine/README.md#instructions) compares the words
with those of an assembler, which takes no part in a build.

A branch with a condition gets 4 KiB far, and a jump or a call 1 MiB. A module whose code
needs more than that for a jump or a call is refused with `unsupported size`.

## Programs

`//coda/targets:riscv64_linux` reads a module and writes a program that needs no linker and no
library. QEMU runs it on another processor:

```sh
lyr build //coda/targets:riscv64_linux --profile dev
tools=$(dirname "$(cat .work/boot-path)")/workspace-tools
P=.work/dev/coda+targets
"$tools/darwin_arm64" < "$P/riscv64_linux.b0" > "$P/riscv64_linux.o"
cc "$P/riscv64_linux.o" -o "$P/riscv64_linux"
"$P/riscv64_linux" < coda/examples/reverse.json > "$P/reverse"
chmod +x "$P/reverse"
printf 'hello, world' | qemu-riscv64-static "$P/reverse"
```

A load or a store adds a number to a register, but not another register. So
[access.lyr](access.lyr) first adds the address to the place of the memory, behind the
[test](../../machine/flagless/bounds.lyr) of the address.

A word may stand at any address. The
[calling convention of Linux](https://docs.kernel.org/arch/riscv/uabi.html#misaligned-accesses)
promises that a load or a store without alignment works in a program, though maybe slowly.
There is no measurement of this target, since an emulator says nothing about speed.

## Extensions

A processor for Linux often has more than rv64im. Whoever builds has to
[name such an extension](../../../lyren/.x/spec/35-abi.md#features-of-the-processor) before
code may use it, and none has a name yet, since no code uses one. These would help first:

| Extension | Instructions | Use |
| --- | --- | --- |
| zba | `zext.w`, `add.uw` | `extend_u` in one instruction instead of two |
| c | Instructions of two bytes | Smaller code. The [step](../README.md#what-the-shared-code-needs) of a branch would be 2 |
| zbb | `min`, `max`, `rev8`, `cpop` | Coda has no operation for them yet |
