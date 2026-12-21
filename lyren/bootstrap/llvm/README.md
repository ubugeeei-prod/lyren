# Text IR emitter

Compile [lower.lr](lower.lr) with the checked-in C0 image. The resulting B0
program reads one whole B0 image on stdin and writes textual LLVM IR on
stdout. No LLVM library, compiler or linker is required to produce the text.
Keep output only on success. Invalid B0 framing, opcodes and operands,
including unreachable instructions, trap before the first output byte.

The output uses opaque pointers and defines main. Consumers need a 64-bit
Unix target with read, write and exit from libc. A block corresponds to
one B0 instruction. Calls use an explicit return stack and direct branches.
A shared switch routes returns to the instruction following each call.
Runtime guards cover both 4096-word stacks, one MiB of zero-initialized
memory, unsigned division and remainder, byte conversions and an execution
budget of five billion instructions. EOF produces the unsigned maximum
word. Halt exits with status zero. Traps exit with status one. The process
interface exposes stdout and status, without the final B0 stack or trap kind.

The emitter streams blocks from a bounded input buffer and caches offsets
into one template pool. Large inputs can require a higher emitter fuel
budget and significant memory in a downstream optimizer. Each backend
remains independently selectable.

Run the following from the repository root.

```
rustc --edition=2021 --test -O lyren/bootstrap/llvm/replay.rs -o /tmp/llvm-replay
/tmp/llvm-replay --exact compare --nocapture
```

The test always checks emission, validation, reproducibility and B0
observations. If clang is on PATH, it consumes the emitted text and the
test compares status and bytes across all twenty opcodes, including a
compiled Lyren example and trap cases. Test outputs stay in .out.
