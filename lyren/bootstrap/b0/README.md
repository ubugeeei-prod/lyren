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

## Execution

Start with empty operand and return stacks (4,096 entries each). Every
instruction costs one unit of fuel, including Halt. Halt returns the operand
stack. Falling off the image is an error. Call saves the next index, Return
pops it and Zero pops its condition, branching only on zero.

For a stack ending in a, b, binary operations evaluate a op b. Add, Sub and
Mul wrap at 32 bits. Div, Rem and Lt are unsigned. Division by zero traps.
Comparisons yield 0 or 1. Load reads a byte at the popped address. Store pops a byte then its address. Both check the supplied memory bounds. Read pushes a byte or 0xffffffff for EOF. Write pops a byte. Values above 255 and stream errors trap.

## Standalone seed

The checked-in [Linux x86-64 interpreter](b0-linux-x86_64) needs only
the kernel. [Regenerating it from MLIR](mlir/) is a separate maintainer
task. To try the seed from `lyren/bootstrap/b0`, compile and run the
[example](../../compiler/examples/example.lr). Expect A followed by LF.

```sh
cp b0-linux-x86_64 /tmp/b0
/tmp/b0 ../c0/core/compiler.b0 5000000000 < ../../compiler/examples/example.lr > /tmp/example.b0 &&
  /tmp/b0 /tmp/example.b0
```

See [C0](../c0/core/) for the two-generation comparison and [standalone compiler](../../compiler/standalone/)
for the handoff to native Linux executables.

The loader, stacks and zeroed VM memory have fixed capacity in .bss. The
kernel supplies zero-filled pages. File size and reserved address space are
different measurements. See [linux.mlir](mlir/linux.mlir) for the process boundary.
It handles startup, argument access, blocking SIGPIPE, image loading, byte
streams and exit via Linux system calls. The interpreter cannot issue
arbitrary syscalls. This seed favors a small implementation over buffered I/O.

CI checks the Rust reference link map and inspects the shipped seed for
undefined symbols, an interpreter segment and dynamic dependencies. A statically linked libc would have no NEEDED entry.
Do not substitute a hosted build when a target has no freestanding backend.

[The Rust core library](https://doc.rust-lang.org/core/) ·
[Linux x86-64 syscall table](https://github.com/torvalds/linux/blob/master/arch/x86/entry/syscalls/syscall_64.tbl)

Pass an image path and an optional unsigned fuel budget (default 10 million).
The interpreter starts with 1 MiB of zeroed memory. Standard input and output carry
bytes. A failure returns status 1 and writes a diagnostic to standard error.
Earlier writes are observable even if a later instruction traps. Fuel counts
instructions and does not impose a wall-clock limit on blocking I/O.

## Reference and replay tests

The Rust [decoder](../../compiler/b0/image.rs) and [interpreter](../../compiler/b0/machine.rs)
are shared by the workspace CLI and the [reference executable](../../../tests/bootstrap/b0/main.rs).
The latter has its own [Linux entry point](../../../tests/bootstrap/b0/linux.rs).
From `lyren/bootstrap/b0` on Linux x86-64, use rustc and GNU ld to run
the unit suite and replay both executables. The replay test looks for
a file named `b0` beside the harness.

```sh
set -e
work=$(mktemp -d)
rustc --edition 2021 --test ../../compiler/b0/image.rs -o "$work/image-tests"
"$work/image-tests"
(
  cd ../../../tests/bootstrap/b0 || exit 1
  rustc --edition 2021 --test -O main.rs -o "$work/b0-tests"
  "$work/b0-tests"
  rustc --edition 2021 --test cli_tests.rs -o "$work/replay"
  rustc @seed.flags main.rs -o "$work/b0"
  "$work/replay"
)
cp b0-linux-x86_64 "$work/b0"
"$work/replay"
```

For tools that consume B0, see [constant folding](../../compiler/#optional-constant-folding)
and the [private CLI archive](../../cli/#embedded-tool-archive).
