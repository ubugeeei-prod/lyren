# riscv64

This directory writes programs for [Linux](../../system/README.md#linux) on riscv64. The
code uses rv64im: 64-bit registers, multiplication and division. Only a module with
[floats](#floats) needs another [extension](#extensions). The directory has what this processor does its own way. The rest
is [shared](../../machine/README.md#without-flags) with the other processors that have no
flags.

## Registers

| Registers | Use |
| --- | --- |
| x8 to x22 | Values, and the inputs and results of calls. A call may change them all |
| x23 to x29 | Values that live across a call. A function restores those that it uses |
| Slots | Values that found no register |
| x7, x30, x31 | Free for the lowerer inside of one operation or move. A far jump changes x7 |
| x3 to x6 | The frame of the entry, the memory, the units and the room of a program |
| x0, x1, x2 | Zero, the return address and the stack |

## Instructions

[encoder.lyr](encoder.lyr) has the instructions, and [distances.lyr](distances.lyr) says
how a branch holds its distance. A literal takes one to eight instructions. A number in an
instruction has 12 bits with a sign. The
[suite](../../../tests/compiler/coda/machine/README.md#instructions) compares the words
with those of an assembler, which takes no part in a build.

### Branches

| Branch | Reach | Bytes |
| --- | --- | --- |
| With a condition | 4 KiB | 4 |
| Jump or call | 1 MiB | 4 |
| [Far](far.lyr) jump or call | 2 GiB | 8 |
| With a condition, beyond its reach | That of the jump behind it | 8 or 12 |

A branch to code that already stands takes the shortest form that gets there. A call of a
function that comes later cannot know how far it is, so it is always short. Before such
calls get out of reach, the lowerer writes an [island](islands.lyr) between two functions.
It has one far jump for each function that calls wait for, and they go there. There is no
island as long as the code and the next function are surely shorter than 1 MiB together, so
most programs have none.

One function can still be too large. If a jump inside of it goes forward by more than
1 MiB, the answer is `unsupported size`. The same happens if a call waits in front of a
function that long.

## Floats

A [float](../../graph/floats.md) is its bits in a register or slot for words, and an `f32`
has copies of its highest bit above it, like an i32. The [shared
file](../../machine/floats.lyr) brings operands into f0 and f1 and takes the result out
again, and [scalars.lyr](scalars.lyr) has the steps.

- The instructions are those of the extensions F and D, which each processor for a usual
  Linux distribution has. A program of a module without floats has none of them. On a
  processor without F and D the first such instruction ends the program with the signal
  `SIGILL`.
- Each instruction that can round says that it takes the nearest number and a tie to the
  even one, or that it goes toward zero. So no program sets a mode, and there is none that
  loses subnormal numbers.
- The processor gives each NaN that it makes the bits of the format. So a result needs no
  test.
- A conversion to a word takes the nearest one if the float has none. So the float is
  compared with the [numbers right outside](../../machine/limits.lyr) of the word before.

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
code may use it, and none has a name yet. F and D are the exception: a module with
[floats](#floats) asks for them itself. These would help first:

| Extension | Instructions | Use |
| --- | --- | --- |
| zba | `zext.w`, `add.uw` | `extend_u` in one instruction instead of two |
| c | Instructions of two bytes | Smaller code. The [step](../README.md#what-the-shared-code-needs) of a branch would be 2 |
| zbb | `min`, `max`, `rev8`, `cpop` | Coda has no operation for them yet |
