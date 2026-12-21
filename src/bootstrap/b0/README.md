# B0 draft 1

An image starts with bytes 4c 42 30 01 and contains 1 to 65,536 instructions.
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

Run the decoder tests in this directory with Rust 2021 and no crates.

```
rustc --edition 2021 --test image.rs -o /tmp/b0-image-tests
/tmp/b0-image-tests
```

## Execution

Start with empty operand and return stacks (4,096 entries each). Every
instruction costs one unit of fuel, including Halt. Halt returns the operand
stack. Falling off the image is an error. Call saves the next index, Return
pops it and Zero pops its condition, branching only on zero.

For a stack ending in a, b, binary operations evaluate a op b. Add, Sub and
Mul wrap at 32 bits. Div, Rem and Lt are unsigned. Division by zero traps.
Comparisons yield 0 or 1. Load reads a byte at the popped address. Store pops a byte then its address. Both check the supplied memory bounds. Read pushes a byte or 0xffffffff for EOF. Write pops a byte. Values above 255 and stream errors trap.

Run all tests with `rustc --edition 2021 --test lib.rs -o /tmp/b0-tests`
and then `/tmp/b0-tests`.
