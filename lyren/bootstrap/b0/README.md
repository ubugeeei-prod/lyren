# B0 draft 1

An image starts with the bytes 4c 42 30, then the [memory](#memory) of its
program in MiB and 1 to [655,360](#length) instructions.
Each instruction has one opcode byte and a little-endian u32 operand. Only
Const and the three branch instructions use the operand. All other operands
must be zero. Targets are absolute, zero-based instruction indices.

| Code | Operations in order |
| --- | --- |
| 0–4 | Halt, Const, Drop, Dup, Swap |
| 5–11 | Add, Sub, Mul, Div, Rem, Eq, Lt |
| 12–15 | Jump, Zero, Call, Return |
| 16–19 | Load, Store, Read, Write |

Decode the whole image before executing instruction zero. Validation covers
framing, opcodes, reserved operands and targets, including unreachable bytes.
Stack depth, memory addresses and fuel depend on execution.

## Execution

Start with empty operand and return stacks (4,096 entries each). Every
instruction costs one unit of fuel, including Halt. Halt returns the operand
stack. Falling off the image is an error. Call saves the next index, Return
pops it and Zero pops its condition, branching only on zero.

For a stack ending in a, b, binary operations evaluate a op b. Add, Sub and
Mul wrap at 32 bits. Div, Rem and Lt are unsigned. Division by zero traps.
Comparisons yield 0 or 1. Load reads a byte at the popped address. Store pops a byte then its address. Both trap outside the [memory](#memory). Read pushes a byte or 0xffffffff for EOF. Write pops a byte. Values above 255 and stream errors trap.

## Memory

The fourth byte of an image is the number of MiB that its program runs with,
from 1 to 15. From 24 to 30 it is a power of two instead: 24 stands for 2^24 bytes,
which are 16 MiB, and 30 for 1,024 MiB. All bytes start as zero, and an address is valid
below the number of bytes. A tool refuses an image with a number that it does
not support, as it refuses any other malformed image.

A program with more memory usually has more to do, so its budget grows too.
The backends below stop it after five billion instructions for each MiB. The process
linkers and the lowerers for programs also take
[another budget, or none](../../build/native_darwin.md#a-budget), which is what
[`lyr build` and `lyr exec`](../../build/commands.md#steps) ask for.

| Tools | Supported |
| --- | --- |
| The [native lowerers and process linkers](../../compiler/backends/native/) and [lift](../../../coda/lift/) | 1 to 15, 24 to 30 |
| [Constant folding](../../compiler/README.md#optional-constant-folding) and [inlining](../../compiler/inspect/README.md#inlining) | 1 to 15 |
| The seeds of the [first boot](#native-first-boot), the [WebAssembly lowerer](../../compiler/backends/wasm/) and the [playground](../../playground/) | 1 |

C0 writes 1 unless the unit [asks for more](../../.x/spec/s0/README.md#memory).
The [memory suite](../../../tests/compiler/memory/) runs programs at the bounds
of 1, 4, 15, 16, 256 and 1,024 MiB.

## Length

An image holds at most 655,360 instructions. A tool may take fewer. The
WebAssembly lowerer, constant folding and the inspector refuse a longer image
with the line `image limit`. The others refuse it as any malformed image.

| Tools | Most instructions |
| --- | --- |
| The [compact lowerers and the process linker](../../compiler/backends/native/README.md#compact-linux-programs) for Linux, the [lowerer](../../compiler/backends/native/darwin_arm64.md) and the [process linker](../../build/native_darwin.md#process-boundary) for Apple silicon | 655,360 |
| [C0 with the wide limits](../c0/core/README.md#units-with-more-tokens), as output | 653,000 |
| The plain [Linux lowerer](../../compiler/backends/native/README.md#linux-x86-64-lowering) | 131,072 |
| The seeds, [constant folding](../../compiler/README.md#optional-constant-folding), the [inspector](../../compiler/inspect/README.md#limits-and-cost) and the [playground](../../playground/) | 65,536 |
| The [WebAssembly lowerer](../../compiler/backends/wasm/), which also makes the module of the [goal reporter](../../compiler/dependent/goals.md) | 81,920 |
| C0, as output | 47,872 |

A unit gets 1.1 to 1.4 instructions for each token, so one with as many tokens
as the wide C0 reads comes close to this limit or passes it. Four things depend
on the length, so check them before you raise a number of the table.

* **Memory of the tool.** It keeps five bytes and one or two table entries for
  each instruction. 655,360 of them need 6.6 MB in the compact lowerers and
  9.8 MB in the two tools for Apple silicon. A tool that the seed lowers has
  only one MiB.
* **Budget of the tool.** For each instruction that it reads, the plain lowerer
  spends 20,000 to 36,000, a tool for Apple silicon up to 74,000, a compact
  lowerer up to 114,000 and the process linker for Linux up to 128,000. One MiB
  of memory pays for five billion.
* **Addresses.** The memory of a Linux program starts at 16 MiB, and its code
  has to end below that. The plain lowerer writes 64 bytes for an instruction,
  the compact ones about eight in a program of C0 and 51 for a Store. Each
  refuses an image whose code is too long.
* **Packed numbers.** C0 keeps the number of an instruction in one word with the words
  on the stack, see `words_unit` in its [layout](../c0/core/layout.wide.lyr). An image
  that passes that number starts again from zero and says nothing.

## Native first boot

Use the [fixed Linux lowerer](native/#first-boot-on-linux)
or [bootstrap on Apple silicon](native/). Both paths turn
the [C0 image](../c0/core/compiler.b0) into a native compiler and check
the regenerated images and native output. See the [standalone tools](../../compiler/standalone/)
for packaging and the [driver](../../build/native.md) for real file input.

The [native replay](../../../tests/compiler/native/) builds its own
compiler generations and checks exact output, malformed images and
the fixed budget. The [Darwin replay](../../../tests/compiler/darwin/)
covers Mach-O process bindings, malformed inputs and native commands.
