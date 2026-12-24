# Native lowering

For the handoff from the seed to native tools, see the
[standalone build](../../standalone/). For Apple silicon, see [Darwin ARM64 object generation](darwin_arm64.md).
For records that cross a C boundary, see [C boundary records](abi/README.md).

## Linux x86-64 lowering

[linux_x64.lyr](linux_x64.lyr) translates validated
[B0](../../../bootstrap/b0/) records to machine code. Pass a B0 image on standard input. A malformed image stops before
the first output byte. Always check the process result before using output.
This is a Linux x86-64 prototype with the same input limits as the seed.

The ELF has three program headers. The first maps the file read/execute at
0x400000. The second reserves zeroed read/write memory for the byte storage
and two 4,096-word stacks. One MiB of bytes starts at 0x1000000, before the
stacks at 0x1100000. An image with
[more memory](../../../bootstrap/b0/README.md#memory) has all of it at
0x1200000, after the stacks. GNU_STACK is writable and non-executable. No interpreter, dynamic loader, runtime library, libc, CRT
or host linker is needed by the output.

The ordinary lowerer reserves 64 bytes per instruction. It maps each
index to 0x400140 + 64 * index, including forward calls. The entry sets up the
stack cursors, trap destination and a budget of five billion source
instructions for each MiB of memory. Exit 0 means Halt. Invalid execution
exits 1. The budget limits instructions and does not bound blocking system
calls.

### Exhausted fuel

A native program that has spent its budget writes one line to stderr, such
as `demo: Out of fuel`, and exits 1. The name is the last part of `argv[0]`.
Other traps print nothing. On Linux r8 holds the fuel, and only a failed
charge makes it negative. `elf_report` checks that after every trap and
writes the line in one `writev` call. The compact tools below carry the
report, and [program_entry.lyr](program_entry.lyr) lowers user programs with
it. The programs of lower_entry.lyr stay silent, because the checked-in
[Linux seed](../../../bootstrap/b0/mlir/#linux-x86-64) is an image of that
emitter.

Run from `lyren/compiler/backends/native` on Linux x86-64. The tree
program writes A.

```
set -e
work=$(mktemp -d)
seed=../../../bootstrap/b0/mlir/linux0.static
"$seed" < ../../../bootstrap/c0/core/compiler.b0 > "$work/c0"
chmod 700 "$work/c0"
cat linux_x64.lyr lower_entry.lyr > "$work/lower.lyr"
"$work/c0" < "$work/lower.lyr" > "$work/backend.b0"
"$seed" < "$work/backend.b0" > "$work/lower"
chmod 700 "$work/lower"
"$work/c0" < ../../examples/tree.lyr > "$work/tree.b0"
"$work/lower" < "$work/tree.b0" > "$work/tree"
chmod 700 "$work/tree"
"$work/tree"
```

### Native bootstrap check

The [Linux bootstrap](../../../bootstrap/b0/mlir/#first-boot-with-the-fixed-linux-seed)
rebuilds both the compiler and backend and compares their B0 images
and ELF executables with the initial versions.

The test establishes repeatability from the supplied seed and starting
image. Independent reconstruction of that starting image remains separate.

### Direct source-to-ELF compiler

The frontend and backend can share the instruction buffer in a single C0
program. Source concatenation simply joins complete declarations, including
exactly one entry point. The combined program takes Lyren source on stdin
and emits an executable directly on stdout. Its comments and indentation
exceed C0's source limit, so the [input filter](../../../build/native/bind_input.lyr)
drops them first.

```
"$work/c0" < ../../../build/native/bind_input.lyr | "$work/lower" > "$work/trim"
chmod 700 "$work/trim"
cat ../../../bootstrap/c0/core/{layout,lexer,modules,image,signatures,expressions,variants,emit,clauses}.lyr \
  linux_x64.lyr compile_entry.lyr | "$work/trim" > "$work/native.lyr"
"$work/c0" < "$work/native.lyr" > "$work/native.b0"
"$work/lower" < "$work/native.b0" > "$work/native"
chmod 700 "$work/native"
"$work/native" < "$work/native.lyr" > "$work/native-again"
cmp "$work/native" "$work/native-again"
"$work/native" < ../../examples/tree.lyr > "$work/tree-again"
cmp "$work/tree" "$work/tree-again"
```

After the initial build the native compiler needs only the source and Linux.
The executable is independent of a particular checkout path. Repeated builds
are identical to the separate B0 compiler and lowering steps. Run only
programs from trusted sources and check the exit status before using output.

## Compact Linux process images

The [process linker](linux_process.lyr) and the file filters below share
a layout pass. It builds an address table from the exact encoded lengths,
including fuel checks. Both emitters verify each length before moving
to the next instruction. Only the suffix containing host helpers needs
block alignment. Branches, calls and return addresses use the table.
A fused operation skips to the end of its span while
retaining every interior entry point. The layout needs five bytes per
record and one final address.

The process linker validates every original branch before redirecting
imports and byte I/O. Only those redirects may target the host routines
after the image. Returning past the final record reaches a trap, even
when the code ends partway through a block.

## File filters on Linux x86-64

[filter_entry.lyr](filter_entry.lyr) is an opt-in entry point for tools that
receive a complete input file and write a separate output file. The
[workspace fixture builder](../../../../.x/workspace.lyr) uses it for its
private tool directory. The ordinary lowerer still performs one operation
per byte. Use that lowerer when another process observes read progress,
shares a file offset or needs output before providing more input.

The filter reserves two 4096-byte pages on the machine stack. Its I/O
helpers take 448 bytes. Each I/O continuation points to the next
instruction in the compact layout.

A read refills the first page when empty.
Writes drain the other page when full and on either normal or trapping
exit. A failed drain exits directly to avoid repeating a partial write.
The continuation address lives in R9 so buffering leaves the B0 return
stack and fuel counts intact.

[The copy fixture](../../../build/tests/filter_io.lyr) checks empty, partial,
exact and multi-page output, including failure after the final byte.
Its timings include startup, input and output. Each of seven alternating
pairs runs the same 64 KiB payload, then checks the bytes outside the
timed interval. CI reports the median without imposing a timing threshold.
