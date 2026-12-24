# Text IR emitter

Compile [lower.lyr](lower.lyr) with the checked-in C0 image. The resulting B0
program reads one whole B0 image on stdin and writes textual LLVM IR on
stdout. No LLVM library, compiler or linker is required to produce the text.
Keep output only on success. Invalid B0 framing, opcodes and operands,
including unreachable instructions, trap before the first output byte. An
image of more than 65,536 instructions ends with exit 1 after the line
`image limit`.

The output uses opaque pointers and defines main. Consumers need a 64-bit
Unix target with read, write and exit from libc. A block corresponds to
one B0 instruction. Calls use an explicit return stack and direct branches.
A shared switch routes returns to the instruction following each call.
Runtime guards cover both 4096-word stacks, the zero-initialized
[memory of the image](../../../bootstrap/b0/README.md#memory), unsigned
division and remainder, byte conversions and an execution budget of five
billion instructions for each MiB. EOF produces the unsigned maximum
word. Halt exits with status zero. Traps exit with status one. The process
interface exposes stdout and status, without the final B0 stack or trap kind.

The emitter streams blocks from a bounded input buffer and caches offsets
into one template pool. It asks for 2 MiB, which gives it the fuel for the
largest B0 image. Large inputs can require significant memory in a downstream
optimizer. Each backend remains independently selectable.

Use the [native LLVM replay](../../../../tests/compiler/llvm/) to verify
validation, reproducibility and observable behavior. The Lyren runner
checks the emitted text and executes independent Linux binaries. When
given clang it also compiles the emitted IR and compares process status
and output against the same expected bytes.
