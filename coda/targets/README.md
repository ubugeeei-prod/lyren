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
| `ppc64le_linux` | Programs only | A static program | [List](ppc64le_linux.files) |
| `riscv64_linux` | Programs only | A static program | [List](riscv64_linux.files) |
| `s390x_linux` | Programs only | A static program | [List](s390x_linux.files) |
| `thumbv7m_board` | Programs only | An image for the flash of a board | [List](thumbv7m_board.files) |
| `x64_linux` | Supported | A static program, or an object file if the module calls [C](../system/README.md#functions-of-c) | [List](x64_linux.files) |

*Supported* means that Lyren builds its own tools there, and that these build them again
with the same bytes. A target that only runs programs so far has the state
*programs only*, and a profile cannot name it. On each of them with Linux the compiler, the
lifter, the passes and the lowerer make themselves again with the same bytes. The other
tools ask the system for more than input and output, and
[what lowers those](../../lyren/compiler/backends/native/README.md) does not know these
targets. A [board](../system/README.md#a-board) has no input and no output, so no tool runs
there.

A list has one file of the processor, one of the system and the main file. The
others follow [by import](../../lyren/build/packages.md#modules).

## Programs

| Main file | Target of the build | The program |
| --- | --- | --- |
| [program_main.lyr](program_main.lyr) | `//coda/targets:NAME` | Reads a module and writes a program for the target NAME |
| [exports_main.lyr](exports_main.lyr) | `//coda/targets:exports` | Writes [functions for C](../arch/aarch64/README.md#object-file) on aarch64 |
| [spots_main.lyr](spots_main.lyr) | `//coda/targets:spots` | [Prints](../machine/README.md#print-the-spots) where the values of a function live |

A program that is too much work for one run takes
[several](../machine/README.md#several-runs): an answer that starts with `[` goes behind the
module in the next run. The build tool, the boot and `lyr build --next` do so.

The one for whole programs asks for 15 MiB and the others for 7, since the instructions
of a native tool [grow with its memory](../../lyren/.x/spec/s0/README.md). The files
that end in `.files` list the units for tools that join the files without the build tool.

## Add a target

1. Write what is missing of the [processor](../arch/README.md#add-a-processor) or of
   the [system](../system/README.md).
2. Add the name to the table, a list here, a row above and a program to the
   [configuration](.config.lyr).
3. When the toolchain builds itself there, add a backend to
   [std.build](../../lyren/std/build/README.md#backends).

The [test of the table](../../lyren/build/tests/targets.lyr) compares all of these. The
rules for names are in the
[specification](../../lyren/.x/spec/35-abi.md#names-of-targets).
