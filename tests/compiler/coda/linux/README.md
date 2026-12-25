# Programs of Coda on Linux

[programs.lyr](programs.lyr) lowers modules to
[programs for Linux](../../../../coda/system/README.md#linux) and starts them. What they
write and how they end has to be what the interpreter says about the same module. There
is one suite for each target.

| Suite | Target | Mistakes | Where CI runs it |
| --- | --- | --- | --- |
| 69 | [x64_linux](x64_linux.lyr) | [Table](x64_linux.wrong.txt) | In the job `native` |
| 74 | [aarch64_linux](aarch64_linux.lyr) | [Table](aarch64_linux.wrong.txt) | In the job `processors`, with QEMU |
| 76 | [riscv64_linux](riscv64_linux.lyr) | [Table](riscv64_linux.wrong.txt) | In the job `processors`, with QEMU |
| 77 | [loongarch64_linux](loongarch64_linux.lyr) | [Table](loongarch64_linux.wrong.txt) | In the job `processors`, with QEMU |
| 78 | [s390x_linux](s390x_linux.lyr) | [Table](s390x_linux.wrong.txt) | In the job `processors`, with QEMU |
| 79 | [ppc64le_linux](ppc64le_linux.lyr) | [Table](ppc64le_linux.wrong.txt) | In the job `processors`, with QEMU |

The file of a target also says what starts a program. For another processor that is
QEMU from the package `qemu-user-static` of Debian or Ubuntu, with the program as its
argument. So nothing has to tell the system about foreign programs.

Each runs these modules:

- The [runs of suite 51](../graph/README.md#runs) that end with a result or a trap,
  as they are and after all passes. [wrap.lyr](../machine/wrap.lyr) gives each
  module a `main`.
- The [programs of the lifter](../lift/README.md), from C0 over the passes.
- Modules of [grow.lyr](../graph/README.md#generated-modules), 40 of the kind
  `values` and 40 of the kind `crowded`, which has many values in slots.

[programs.txt](programs.txt) states what the interpreter does not say: the exit
status and the line on stderr. Its lines end a budget exactly or one unit too
early, fill the stack, and use all pages. Those with the module
[owing](../graph/modules/owing.json) run out of units while the code still
[owes](../../../../coda/arch/x64/README.md#units) some, right before a check, an access or
a tail call that would trap or go on. The module [filled](../graph/modules/filled.json)
fills the buffer of the output more than once, and
[copied](../graph/modules/copied.json) that of the input. The line has `A times 300000`
for a long input or output of one byte. The module [edges](../graph/modules/edges.json)
writes a word and reads its bytes, and divides the smallest numbers by -1. Another program writes to a pipe that nobody reads.

```text
NAME | MODULE | REQUEST | END
```

The table of mistakes puts each of them into the lowerer, and the program has to end in
another way. The first OLD in the joined source becomes NEW, so `|` cannot be part
of it.

```text
NAME | OLD => NEW | MODULE | REQUEST | END
```

[wrapped.lyr](../wrapped.lyr) has what this suite shares with
[suite 64](../machine/README.md#programs), which runs programs for aarch64 on a model.
The [encoder](../machine/README.md#instructions) has its table in suite 55.
