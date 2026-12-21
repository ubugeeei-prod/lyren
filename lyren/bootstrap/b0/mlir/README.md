# Regenerating B0

For Apple silicon, see the [hosted Darwin seed and native handoff](darwin.md).
The steps below reproduce the Linux seed.

The checked-in [Linux x86-64 seed](../b0-linux-x86_64) needs only the kernel.
Use it to [rebuild C0](../../c0/core/README.md). No LLVM tools are invoked
when running the seed or rebuilding the compiler from that image.

## Maintainer build

Run from this directory. Pin all four LLVM tools and LLD to 17.0.6.
The first artifact was cross-compiled on macOS arm64 with Homebrew LLVM.
The [task manifest](.config.lr) records the argument vectors. With an
existing lr, run `lr run verify` to regenerate under .work and compare
the result to the shipped bytes. A fresh bootstrap can also start without
lr by running these commands in order.

```
mkdir -p .work
mlir-translate --mlir-to-llvmir vm.mlir -o .work/vm.ll
mlir-translate --mlir-to-llvmir linux.mlir -o .work/linux.ll
llvm-link .work/vm.ll .work/linux.ll -o .work/b0.bc
opt -mtriple=x86_64-unknown-linux-gnu '-passes=default<O2>' .work/b0.bc -o .work/seed.bc
llc -mtriple=x86_64-unknown-linux-gnu -filetype=obj .work/seed.bc -o .work/b0.o
ld.lld -m elf_x86_64 -static --no-undefined -s -e _start .work/b0.o -o .work/b0
cmp .work/b0 ../b0-linux-x86_64
```

The linker receives exactly one object. Check its undefined references
with `llvm-nm -u .work/b0.o` before stripping. Review any difference
before updating the seed and [checksum](seed.sha256) together. The checksum
checks file integrity. Independent regeneration checks the source mapping.

## Process boundary

[vm.mlir](vm.mlir) validates the entire image before executing it and
uses zero-initialized static storage once per process. The low 32 bits
of its result hold the status. The high half carries an instruction index
for malformed instructions or a positive errno for I/O errors.
[linux.mlir](linux.mlir) owns process startup, arguments, file access,
the two byte callbacks and diagnostics. It uses direct Linux system calls.
The reference VM and packed CLI host still use Rust.

CI runs the same process tests against both implementations, including
two generations of the compiler, malformed images, traps and interrupted
output. The native replay and size measurements use the shipped seed.
