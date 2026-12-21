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

Run all tests with `rustc --edition 2021 --test main.rs -o /tmp/b0-tests`
and then `/tmp/b0-tests`.

## Standalone seed

The shipped B0 executable targets Linux x86-64. It is a static, freestanding
ELF with its own entry point. Rust core and compiler builtins are allowed.
There is no std, heap allocator, C runtime, libc (including static musl),
dynamic loader, Cargo dependency, or external runtime. The host build needs
rustc and GNU ld. Only the test harnesses use std.

From this directory, build and run the same executable used in CI.

```sh
rustc @seed.flags -Clink-arg=-Map=/tmp/b0.map main.rs -o /tmp/b0
rustc --edition 2021 --test cli_tests.rs -o /tmp/b0-replay
/tmp/b0-replay
printf 42 | /tmp/b0 ../c0/decimal.b0 > /tmp/42.b0
/tmp/b0 /tmp/42.b0 10000000
```

The loader, stacks and zeroed VM memory have fixed capacity in .bss. The
kernel supplies zero-filled pages. File size and reserved address space are
different measurements. The only host-specific Rust code is in linux.rs.
It handles startup, argument access, blocking SIGPIPE, image loading, byte
streams and exit via Linux system calls. The interpreter cannot issue
arbitrary syscalls. This seed favors a small implementation over buffered I/O.

CI checks the link map as well as undefined symbols, the interpreter segment
and dynamic dependencies. A statically linked libc would have no NEEDED entry.
Do not substitute a hosted build when a target has no freestanding backend.

[The Rust core library](https://doc.rust-lang.org/core/) ·
[Linux x86-64 syscall table](https://github.com/torvalds/linux/blob/master/arch/x86/entry/syscalls/syscall_64.tbl)

Pass an image path and an optional unsigned fuel budget (default 10 million).
The CLI starts with 1 MiB of zeroed memory. Standard input and output carry
bytes. A failure returns status 1 and writes a diagnostic to standard error.
Earlier writes are observable even if a later instruction traps. Fuel counts
instructions and does not impose a wall-clock limit on blocking I/O.
