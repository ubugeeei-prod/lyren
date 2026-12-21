# B0 to WebAssembly

Compile [lower.lr](lower.lr) with C0. It consumes one B0 v1 image from
standard input and writes a WebAssembly binary. Check the process status
before using the output. The reader validates all records before emission,
including unreachable instructions. The limit is 65,536 instructions.

With the Linux seed available at /tmp/b0, run the following commands in
order from this directory. Check each command before continuing.

```
/tmp/b0 ../c0/core/compiler.b0 5000000000 < lower.lr > /tmp/lower.b0
/tmp/b0 ../c0/core/compiler.b0 5000000000 < ../c0/core/tree.lr > /tmp/tree.b0
/tmp/b0 /tmp/lower.b0 5000000000 < /tmp/tree.b0 > /tmp/tree.wasm
```

## Host contract

| Binding | Direction | Signature | Behavior |
| --- | --- | --- | --- |
| env.read | import | () → i32 | Return a byte or −1 at EOF |
| env.write | import | (i32) → () | Accept one byte |
| run | export | () → () | Execute once from PC 0 |

Instantiate a fresh module per invocation. A successful run of the tree
example writes the byte 65. The host supplies both imports even when the
program never reads input. No WASI imports are used. A second invocation,
reentry from an import, or invalid execution raises a WebAssembly trap.
The module exposes only byte I/O. Halt discards any remaining operands.

## Translation and checks

Each B0 instruction becomes a Wasm function in a private table. The run
loop advances the program counter before dispatch. Jumps set the next
index and calls push return indices to a separate stack. There is no
runtime B0 decoder. This design trades function count and indirect-call
overhead for simple lowering of arbitrary control flow.

A private fixed 17-page memory holds 1 MiB of user bytes followed by
two stacks of 4,096 words. The budget is five billion B0 instructions.
Host I/O wait time is outside the budget.

The Rust bootstrap tests under compiler_tests::wasm exercise binary
framing, LEB boundaries, the signed address bound and pre-emission
rejection. Include ignored tests to cover the maximum table size.
For an engine-level check, lower compiler.b0, run that module with
compiler.lr, LF and b0_entry.lr as input, and compare the output bytes
to compiler.b0. Use an engine supporting at least 65,545 defined and
imported functions when testing the largest valid B0 image.
