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
- The runs of [sends.txt](../graph/README.md#runs), if the target has `send` and `stop`.
- The [programs of the lifter](../lift/README.md), from C0 over the passes.
- Modules of [grow.lyr](../graph/README.md#generated-modules), 40 of the kind
  `values` and 40 of the kind `crowded`, which has many values in slots.

Every module also goes through the lowerer [in turns](../machine/README.md#programs), which
has to give the same program.

[programs.txt](programs.txt) states what the interpreter does not say: the exit
status and the line on stderr. Its lines end a budget exactly or one unit too
early, fill the stack, and use all pages. Those with the module
[owing](../graph/modules/owing.json) run out of units while the code still
[owes](../../../../coda/arch/x64/README.md#units) some, right before a check, an access or
a tail call that would trap or go on. The module [filled](../graph/modules/filled.json)
fills the buffer of the output more than once, and
[copied](../graph/modules/copied.json) that of the input. The line has `A times 300000`
for a long input or output of one byte. The module [edges](../graph/modules/edges.json)
writes a word and reads its bytes, and divides the smallest numbers by -1. The module
[streaks](../graph/modules/streaks.json) moves [several bytes at
once](../../../../coda/arch/x64/README.md#streaks) until the units end between two of them, and
goes over the ends of both buffers. A module `limit EDIT` comes from
[limits.lyr](../graph/limits.lyr). It is large in one way, and a lowerer has to come to its end
within its own budget. The largest one, `tests_many`, takes several runs and shows whether
the [prices](../../../../coda/machine/README.md#prices) are still high enough. In
`far_across` functions call others that are more than 1 MiB away on riscv64. Another
program writes to a pipe that nobody reads.

Two modules are about the [bound of the stack](../../../../coda/machine/README.md#the-bound-of-the-stack).
[wide](../graph/modules/wide.json) nests as many calls as its room admits, which take more
than 8 MiB, and then one more. [nested](../graph/modules/nested.json) goes round with tail
calls that hold no charge. [unbounded.txt](unbounded.txt) has the requests to both that no
lowerer may make a program of, and the line that says why:

```text
NAME | MODULE | REQUEST | LINE
```

[sends.txt](sends.txt) has the same form as programs.txt. Its programs send bytes to a
stream that does not exist, to stderr and between other output, and end with each kind of
status. Only x86-64 runs them. One of them loses its pipe, and the signal has to end it.
The other targets have to [refuse](../machine/README.md) the module.

[refused.txt](refused.txt) changes a program, so that it has an atomic form, which no lowerer
knows yet. Every target has to refuse it with the stated line.

The file of a target says whether it `computes` with
[floats](../../../../coda/graph/floats.md). A target that does not has to refuse the programs
of [floatless.txt](floatless.txt), in the same form. No target is without them so far. One
that does runs

- the [runs of floats.txt](../graph/README.md#runs),
- all rows of [floats.json and conversions.json](../graph/README.md#runs), as
  [float_rows.lyr](../graph/float_rows.lyr) writes them into a program, before and after all
  passes. The program compares the results itself, and is started once more for each row that
  has to trap,
- 40 modules of grow.lyr of the kind `real`,
- the lines of [floats.txt](floats.txt) here, in the form of programs.txt, which are about
  rounding, NaNs, the ends of the conversions and units that are missing right before one.

The file also says whether the target knows
[references](../../../../coda/graph/references.md#on-a-processor), in `refers`. One that does
not has to refuse the programs of [referenceless.txt](referenceless.txt). One that does runs the
[runs of references.txt](../graph/README.md#runs) and the lines of
[references.txt](references.txt) here, in the form of programs.txt. In these the units end
around a call through a reference, inputs move over the reference, and the
[room](../../../../coda/graph/README.md#actions) admits as many calls as it can and then one
more. It has to refuse the requests of [unbounded_references.txt](unbounded_references.txt),
whose form is that of unbounded.txt.

Every target has the [actions of flat memory](../../../../coda/graph/README.md#actions). It
runs the [runs of flat.txt and data.txt](../graph/README.md#runs), and the programs of
[flat.txt](flat.txt) here, whose units end right before a `copy`, a `fill` or an access that
would trap. The lines `top_*` run at the end of the largest memory, for which the interpreter has
no room. The system has to promise a program 4 GiB, of which it touches a few pages.

```text
NAME | MODULE | REQUEST | END
```

Every target has the lines of programs.txt with
[start data](../../../../coda/system/README.md#start-data), from the module
[scattered](../graph/modules/scattered.json) and from two of limits.lyr with much of it.

The file of a target says whether it `binds` [imports](../../../../coda/system/README.md#imports).
A target that does runs [imports.txt](imports.txt), whose form is that of flat.txt. The
interpreter cannot run these programs, so each END is worked out by hand from what the
system call has to do. They call the module [system](../graph/modules/system.json), which has
the numbers of x86-64. `call_numbers` lists those of another target. The module
[process](../graph/modules/process.json) calls the
[services of the process](../../../../coda/graph/imports.md#services-of-the-process), with its
own list `process_numbers`. Every program gets three arguments behind its name: an empty one,
`abc` and `é two`. No program sees its memory behind a trap, so `shares` puts memory there that a
second process shares. That one makes the call, and the first one prints twelve bytes from 0 on,
the last byte of the memory and the status of the second one. A target that binds has to
refuse the programs of [unbound.txt](unbound.txt), and every other one that of
[bridgeless.txt](bridgeless.txt). Both have the form of refused.txt.

## Functions of C

The file of a target also says whether a program with imports of C goes to a linker, in
`links`. Such a target has the runs of [linked.lyr](linked.lyr). They take `/usr/bin/cc`,
which compiles [callee.c](../linked/callee.c) and links it with the object file of the module
[symbols](../graph/modules/symbols.json):

- [symbols.txt](symbols.txt) has lines `NAME | REQUEST | END`, where the end can be a
  `signal`. Each END follows from what the C code does. On a Mac
  [coda_native.lyr](../../../../lyren/build/tests/coda_native.lyr) runs the same lines.
- A static program starts 40 times. The system puts the heap somewhere else each time, and it
  may not be in the way of the fixed region.
- `TARGET.symbols.txt` has [mistakes](#mistakes) in lines `NAME | OLD => NEW | REQUEST | END`.
- [symbols_refused.txt](symbols_refused.txt) has imports that no program can call.

Every other target has to refuse the programs of [linkless.txt](linkless.txt).

## A strange system

An emulator leaves registers alone that a real system
[may change](../../../../coda/arch/README.md#what-the-system-may-change). A program that
relies on one would pass here and fail on a real machine. So the suite makes a second
lowerer, whose programs fill these registers with garbage themselves:

- behind each call of the system, those that Linux may change,
- where the program starts, all but the stack pointer,
- where the handler for a fault starts, all that the system does not promise.

If the target computes with floats, the programs also start with another rounding and lose
subnormal numbers, until they set both themselves. riscv64, loongarch64 and s390x have no
mode for the second, and QEMU ignores the one of ppc64le.

The programs of `programs.txt` have to end the same way with both lowerers. The file of each
target has the three lists. Those for aarch64 have more registers than Linux changes, since
the code does not rely on them either.

## Mistakes

The table of mistakes puts each of them into the second lowerer, and the program has to end in
another way. The first OLD in the joined source becomes NEW, so `|` cannot be part
of it.

```text
NAME | OLD => NEW | MODULE | REQUEST | END
```

A target can have tables of the same form whose changes are no mistakes. The one for riscv64,
[riscv64_linux.reach.txt](riscv64_linux.reach.txt), lets a jump get only 2 or 4 KiB far. So
small programs have [far jumps and islands](../../../../coda/arch/riscv64/README.md#branches)
as well, and must still do the same. In that for aarch64,
[aarch64_linux.reach.txt](aarch64_linux.reach.txt), `adr` reaches no function, so each
[reference](../../../../coda/arch/aarch64/README.md#references) names a jump.

[wrapped.lyr](../wrapped.lyr) has what this suite shares with
[suite 64](../machine/README.md#programs), which runs programs for aarch64 on a model.
The [encoder](../machine/README.md#instructions) has its table in suite 55.
