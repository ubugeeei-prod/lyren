# B0 draft 1

An image starts with the bytes 4c 42 30, then the [memory](#memory) of its
program in MiB and 1 to 65,536 instructions.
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
from 1 to 15. All bytes start as zero, and an address is valid below that
number times 1,048,576. A tool refuses an image with a number that it does
not support, as it refuses any other malformed image.

A program with more memory usually has more to do, so its budget grows too.
The backends below stop it after five billion instructions for each MiB.

| Tools | Supported |
| --- | --- |
| [Native lowerers and process linkers](../../compiler/backends/native/), [LLVM](../../compiler/backends/llvm/), [constant folding](../../compiler/README.md#optional-constant-folding) and [inlining](../../compiler/inspect/README.md#inlining) | 1 to 15 |
| The seeds of the [first boot](#native-first-boot), the [WebAssembly lowerer](../../compiler/backends/wasm/), the [playground](../../playground/) and the [archive packer](../../build/README.md#embedded-tool-archive) | 1 |

C0 writes 1 unless the unit [asks for more](../../.x/spec/s0/README.md#memory).
The [memory suite](../../../tests/compiler/memory/) runs programs at the bounds
of 1, 4 and 15 MiB.

## Native first boot

Use the [fixed Linux lowerer](mlir/#first-boot-with-the-fixed-linux-seed)
or [bootstrap on Apple silicon](native/). Both paths turn
the [C0 image](../c0/core/compiler.b0) into a native compiler and check
the regenerated images and native output. See the [standalone tools](../../compiler/standalone/)
for packaging and the [driver](../../build/native.md) for real file input.

The [native replay](../../../tests/compiler/native/) builds its own
compiler generations and checks exact output, malformed images and
the fixed budget. The [Darwin replay](../../../tests/compiler/darwin/)
covers Mach-O process bindings, malformed inputs and native commands.
