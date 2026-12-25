# Targets

A target is a [processor](../arch/README.md) and a [system](../system/README.md). Its
name has both, the processor first. The names come from one table,
[targets.lyr](../../lyren/build/targets.lyr), and so do those in the errors of the
build tool. Here is what each one can do.

| Target | State | What Coda writes | Files |
| --- | --- | --- | --- |
| `aarch64_macos` | Supported | An object file for a linker | [List](aarch64_macos.files) |
| `aarch64_linux` | Programs only | A static program | [List](aarch64_linux.files) |
| `loongarch64_linux` | Programs only | A static program | [List](loongarch64_linux.files) |
| `ppc64le_linux` | Programs only | A static program. It fails on a real machine as soon as it writes output, see [below](#known-fault) | [List](ppc64le_linux.files) |
| `riscv64_linux` | Programs only | A static program | [List](riscv64_linux.files) |
| `s390x_linux` | Programs only | A static program | [List](s390x_linux.files) |
| `x64_linux` | Supported | A static program | [List](x64_linux.files) |

*Supported* means that Lyren builds its own tools there, and that these build them again
with the same bytes. A target that only runs programs so far has the state
*programs only*, and a profile cannot name it. On each of them the compiler, the lifter,
the passes and the lowerer make themselves again with the same bytes. The other tools ask the system for more than input and output, and
[what lowers those](../../lyren/compiler/backends/native/README.md) does not know these
targets.

A list has one file of the processor, one of the system and the main file. The
others follow [by import](../../lyren/build/packages.md#modules). `//coda:NAME` is the
program that reads a module and writes the code for the target NAME.

## Known fault

A program for `ppc64le_linux` that writes output ends with status 1 on a real machine. It
keeps a place in r4 while the system writes, and Linux sets that register to zero, see
`ZEROIZE_GPRS` in
[interrupt_64.S](https://github.com/torvalds/linux/blob/v6.12/arch/powerpc/kernel/interrupt_64.S).
This follows from the source of Linux, since no program for this target has run on a real
machine yet. QEMU leaves the register alone, so the tests pass. Do not use this target
until the fault is repaired.

## Add a target

1. Write what is missing of the [processor](../arch/README.md#add-a-processor) or of
   the [system](../system/README.md).
2. Add the name to the table, a list here, a row above and a program to the
   [configuration](../.config.lyr).
3. When the toolchain builds itself there, add a backend to
   [std.build](../../lyren/std/build/README.md#backends).

The [test of the table](../../lyren/build/tests/targets.lyr) compares all of these. The
rules for names are in the
[specification](../../lyren/.x/spec/35-abi.md#names-of-targets).
