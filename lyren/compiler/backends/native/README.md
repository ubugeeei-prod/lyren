# Native lowering

For the one-step handoff from the seed to native tools, see the
[standalone build](../../../bootstrap/aot/). For Apple silicon, see [Darwin ARM64 object generation](darwin_arm64.md).

## Linux x86-64 lowering

[linux_x64.lr](linux_x64.lr) translates validated B0 v1 records to machine
code. Pass a B0 image on standard input. A malformed image stops before
the first output byte. Always check the process result before using output.
This is a Linux x86-64 prototype with the same input limits as the seed.

The ELF has three program headers. The first maps the file read/execute at
0x400000. The second reserves zeroed read/write memory at 0x1000000 for
1 MiB of byte storage and two 4,096-word stacks. GNU_STACK is writable and
non-executable. No interpreter, dynamic loader, runtime library, libc, CRT
or host linker is needed by the output.

Each instruction receives 64 bytes. Targets are absolute indices mapped
to 0x400140 + 64 * index, including forward calls. The entry sets up the
stack cursors, trap destination and a fixed budget of five billion source
instructions. Exit 0 means Halt. Invalid execution exits 1. Unlike the
seed, native executables do not print trap names or accept a fuel argument.
The budget limits instructions and does not bound blocking system calls.
The first implementation prioritizes simple address calculations over size.

Run both examples from `lyren/compiler/backends/native` on Linux x86-64. Check every
command before continuing.

```
{ cat linux_x64.lr; echo; cat lower_entry.lr; } > /tmp/lower.lr
../../../bootstrap/b0/b0-linux-x86_64 ../../../bootstrap/c0/core/compiler.b0 5000000000 < /tmp/lower.lr > /tmp/backend.b0
../../../bootstrap/b0/b0-linux-x86_64 ../../../bootstrap/c0/core/compiler.b0 5000000000 < ../../examples/tree.lr > /tmp/tree.b0
../../../bootstrap/b0/b0-linux-x86_64 /tmp/backend.b0 5000000000 < /tmp/tree.b0 > /tmp/tree
chmod +x /tmp/tree
/tmp/tree
```

The tree program writes A. The checked B0 intermediate remains available
for comparing behavior under the interpreter.

### Native bootstrap check

The Linux replay harness first uses the seed to compile the backend and
lower both the compiler and backend. From then on, each native compiler
reads the two Lyren sources, and each native backend reads the resulting
B0 streams. After each of two generations the test compares both streams
and both ELF executables byte for byte with the first generation. The final
pair builds and runs the tree example. Run the [harness](../../../../tests/compiler/native_replay.rs)
from this directory with rustc and GNU readelf. It looks for the
[seed](../../../bootstrap/b0/) beside the test executable.

```sh
work=$(mktemp -d)
cp ../../../bootstrap/b0/b0-linux-x86_64 "$work/b0"
rustc --edition 2021 --test ../../../../tests/compiler/native_replay.rs -o "$work/native-replay"
"$work/native-replay" --exact native_compiler_fixed_point --nocapture
```

The test establishes repeatability from the supplied seed and starting
image. Independent reconstruction of that starting image remains separate.

### Direct source-to-ELF compiler

The frontend and backend can share the instruction buffer in a single C0
program. Source concatenation simply joins complete declarations, including
exactly one entry point. The combined program takes Lyren source on stdin
and emits an executable directly on stdout.

```
{ cat ../../../bootstrap/c0/core/compiler.lr; echo; cat linux_x64.lr; echo; cat compile_entry.lr; } > /tmp/native.lr
../../../bootstrap/b0/b0-linux-x86_64 ../../../bootstrap/c0/core/compiler.b0 5000000000 < /tmp/native.lr > /tmp/native.b0
../../../bootstrap/b0/b0-linux-x86_64 /tmp/native.b0 5000000000 < /tmp/native.lr > /tmp/native
chmod +x /tmp/native
/tmp/native < /tmp/native.lr > /tmp/native-again
cmp /tmp/native /tmp/native-again
/tmp/native < ../../examples/tree.lr > /tmp/tree
chmod +x /tmp/tree
/tmp/tree
```

After the initial build the native compiler needs only the source and Linux.
The executable is independent of a particular checkout path. Repeated builds
are identical to the separate B0 compiler and lowering steps. Run only
programs from trusted sources and check the exit status before using output.
