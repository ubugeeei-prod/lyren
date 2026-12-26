# Machine code of Coda

[Suite 55](replay.lyr) checks the parts of the
[path to aarch64](../../../../coda/arch/aarch64/README.md), and
[suite 64](programs.lyr) starts whole [programs](#programs).

## Spots

The suite builds the allocator and looks at the spots that it chooses. The
modules are those of the [graph](../graph/modules/), and `sum` is
the [example](../../../../coda/examples/sum.json). Two were written for this
suite: [kept](../graph/modules/kept.json) has a loop whose two ways back
give different inputs, and [full](../graph/modules/full.json) returns its
27 inputs in the opposite order.

[spots.txt](spots.txt) states the spots of every value.

```text
NAME | MODULE | ANSWER
```

"; " stands between the lines of the answer. A change of the choice changes
these lines. Look at the new ones: a value should have the register that it
arrives in or goes to, and only `slots` has values in slots.

## Wrong allocators

[refused.txt](refused.txt) shows that the witness notices a wrong choice. Each
line builds the allocator with one mistake.

```text
NAME | OLD => NEW | MODULE | ANSWER
```

The first OLD in the joined source becomes NEW. The answer ends with the
[refusal](../../../../coda/machine/README.md#witness) of the witness. The mistakes
leave a register free that a value still uses, forget a call, take a register of
the system, hide one from the frame, and lose a need, a use or a wish.
`semantics_spill` is a row of the
[execution scenarios](../../../../coda/.x/tests/semantics.jsonl).

A mistake that no module of a line shows can still pass. So add a line with each
new rule of the allocator, and see that it is refused.

## Instructions

[words.txt](words.txt) states the words of the
[encoder](../../../../coda/arch/aarch64/README.md#encoder) for aarch64,
[words.riscv64.txt](words.riscv64.txt), [words.loongarch64.txt](words.loongarch64.txt) and
[words.ppc64le.txt](words.ppc64le.txt) those for riscv64, loongarch64 and ppc64le.
[bytes.txt](bytes.txt), [words.s390x.txt](words.s390x.txt) and
[words.thumbv7m.txt](words.thumbv7m.txt) state the bytes for x86-64, s390x and the
Cortex-M3, whose instructions have different lengths.

```text
REQUEST | ASSEMBLY | CODE
```

[encode.lyr](encode.lyr) answers the request. It names a function of the encoder
and its numbers, and a variant of `requests` for each processor calls the
function. The assembly was written from the meaning of the request. The code comes from
an assembler: Apple clang 17.0.0, and GNU as 2.42 for the five others. GNU as 2.38 gave the
codes for floats and for calls through an address on aarch64 and x86-64, and GNU as 2.42 those of the others. It also gave
those of the accesses of two bytes, of the loads and stores with an address in a register
and of `rep movsb` and `rep stosb`. The suite needs no
assembler. To compare the last two columns again on macOS, print both and look for a
difference:

```bash
work=$(mktemp -d)
here=tests/compiler/coda/machine
cut -d'|' -f2 $here/words.txt | tr ';' '\n' > "$work/a.s"
clang -c -arch arm64 "$work/a.s" -o "$work/a.o"
otool -X -t "$work/a.o" | cut -d' ' -f2- | tr -s ' ' '\n' | grep . \
  > "$work/clang"
cut -d'|' -f3 $here/words.txt | tr -s ' ' '\n' | grep . > "$work/table"
diff "$work/clang" "$work/table"
```

In the assembly of x86-64 an `@` is the place of the line itself:

```bash
{
  echo .intel_syntax noprefix
  awk -F'|' '{ gsub(/@/, "s" NR, $2); print "s" NR ":" $2 }' $here/bytes.txt
} > "$work/b.s"
clang -c -arch x86_64 "$work/b.s" -o "$work/b.o"
otool -X -t "$work/b.o" | cut -d' ' -f2- | tr -s ' ' '\n' | grep . \
  > "$work/clang"
cut -d'|' -f3 $here/bytes.txt | tr -s ' ' '\n' | grep . > "$work/table"
diff "$work/clang" "$work/table"
```

Apple clang does not know the next four. On Ubuntu the packages
`binutils-riscv64-linux-gnu`, `binutils-loongarch64-linux-gnu`,
`binutils-powerpc64le-linux-gnu` and `binutils-s390x-linux-gnu` have an assembler. For loongarch64 leave out the first line and
the options of `as`:

```bash
p=riscv64
{
  echo .option norelax
  cut -d'|' -f2 $here/words.$p.txt | tr ';' '\n'
} > "$work/c.s"
$p-linux-gnu-as -march=rv64im -mabi=lp64 "$work/c.s" -o "$work/c.o"
$p-linux-gnu-objdump -d "$work/c.o" | awk '/^ *[0-9a-f]+:/ {print $2}' > "$work/gnu"
cut -d'|' -f3 $here/words.$p.txt | tr -s ' ' '\n' | grep . > "$work/table"
diff "$work/gnu" "$work/table"
```

For ppc64le leave out the first line as well, take the option `-mpower8`, and join the
four bytes of each word, which `objdump` shows apart:

```bash
p=ppc64le
cut -d'|' -f2 $here/words.$p.txt | tr ';' '\n' > "$work/e.s"
powerpc64le-linux-gnu-as -mpower8 "$work/e.s" -o "$work/e.o"
powerpc64le-linux-gnu-objcopy -O binary -j .text "$work/e.o" "$work/e.bin"
od -An -v -tx4 --endian=little "$work/e.bin" | tr -s ' ' '\n' | grep . > "$work/gnu"
cut -d'|' -f3 $here/words.$p.txt | tr -s ' ' '\n' | grep . > "$work/table"
diff "$work/gnu" "$work/table"
```

For s390x take the option `-march=z13` and the bytes of a line:

```bash
p=s390x
cut -d'|' -f2 $here/words.$p.txt | tr ';' '\n' > "$work/d.s"
$p-linux-gnu-as -march=z13 "$work/d.s" -o "$work/d.o"
$p-linux-gnu-objcopy -O binary -j .text "$work/d.o" "$work/d.bin"
od -An -v -tx1 "$work/d.bin" | tr -s ' ' '\n' | grep . > "$work/gnu"
cut -d'|' -f3 $here/words.$p.txt | tr -s ' ' '\n' | grep . > "$work/table"
diff "$work/gnu" "$work/table"
```

For the Cortex-M3 the package is `binutils-arm-none-eabi`. The assembly has the syntax that
is the same for all processors of Arm. It says with `.n` or `.w` how many bytes an
instruction has where the assembler could choose:

```bash
p=thumbv7m
{
  printf '%s\n' '.syntax unified' .thumb
  cut -d'|' -f2 $here/words.$p.txt | tr ';' '\n'
} > "$work/f.s"
arm-none-eabi-as -mcpu=cortex-m3 "$work/f.s" -o "$work/f.o"
arm-none-eabi-objcopy -O binary -j .text "$work/f.o" "$work/f.bin"
od -An -v -tx1 "$work/f.bin" | tr -s ' ' '\n' | grep . > "$work/gnu"
cut -d'|' -f3 $here/words.$p.txt | tr -s ' ' '\n' | grep . > "$work/table"
diff "$work/gnu" "$work/table"
```

Each function has lines for its smallest and largest numbers and for different
registers in every place. A branch also has to give back the number with which
it waits.

## A model of the processor

The suite runs on Linux and x86-64, so it cannot start the code.
[processor.lyr](processor.lyr) is a model of aarch64 for the instructions that
the lowerer writes. It takes a word apart as the manual of the processor does
and shares nothing with the encoder. [state.lyr](state.lyr) has the registers
and [memory.lyr](memory.lyr) the loads and stores. The arithmetic is that of the
interpreter, whose results [suite 3](../graph/README.md#runs) compares with
Python.

[scalars.lyr](scalars.lyr) has the instructions for floats. The caller of the model rounds
toward zero, loses subnormal numbers and has one NaN for all. The model stops if the code
computes with a float before it has set its own way, and if it returns or calls a function of
the system without giving that back. It hands on the bits of a NaN, as the processor does,
and stops at a conversion to a word that does not have the number.

The model stops at any word that it does not know, and at a load or store
outside of the inputs, the results, the stack in use and the memory that the
program asked for. Registers and the stack start with odd numbers. At the end
the caller's registers have to be as they were, and an i32 has to have zeros
above it.

[simulate.lyr](simulate.lyr) lowers a module and runs a
[request](../../../../coda/graph/README.md#run-a-module) on the model. Its answer
is that of the interpreter, but without fuel.

- All [runs of suite 51](../graph/runs.txt) that end with a result or a
  trap have to end the same way. One of them computes 532 rows of numbers.
- [runs.txt](runs.txt) has runs that show other limits, such as the 256 KiB of
  stack that the machine code may use. It also has calls with more than 16
  inputs, which the engine of suite 51 does not take. [far.lyr](far.lyr) writes a
  module of more than 65,536 instructions, with calls from both ends of it to one
  function.
- Modules of [grow.lyr](../graph/README.md#generated-modules) run in the
  interpreter and on the model, 40 of each kind, also of the kind with floats. The crowded ones have more than
  100 values in slots at once.

## Object files

Each line of [objects.txt](objects.txt) lowers a module to an
[object file](../../../../coda/arch/aarch64/README.md#object-file) and starts an export
on the model.

```text
NAME | MODULE | EXPORT RESULTS HALF... | ANSWER
```

An answer that starts with `unsupported` is what the lowerer says in place of a file. The line
`ref_called` calls through a [reference](../../../../coda/graph/references.md), so its address has to
be right without a relocation.

The file knows no types, so the request has the number of results and both
halves of each input. ANSWER is what the entry returned, and after a 0 both
halves of each result. [file.lyr](file.lyr) reads the file as its format says
and refuses an unknown command and a wrong size. [start.lyr](start.lyr) calls
the entry. It refuses a file that needs a function of the system.

## Wrong lowerers

Each line of [wrong.txt](wrong.txt) puts a mistake into the lowerer and runs a
request.

```text
NAME | OLD => NEW | MODULE | REQUEST | ANSWER
```

ANSWER is a wrong result, a refusal of the
[witness](../../../../coda/machine/README.md#witness), or the reason why the model
stopped. It shows that a run notices the mistake.

## Programs

[system.lyr](system.lyr) starts a [program](../../../../coda/arch/aarch64/README.md#programs)
from its object file. It does what macOS does for the six functions that a
program calls: memory, input, output, the signal and the line for the user. Each
call changes all registers that the system may change, and has to find room on
the stack. The input arrives in pieces of 7 bytes and the output leaves in
pieces of 5, so a program that takes a part for the whole is noticed.

The first line for the model names its way and the size of the file.

| Way | What happens |
| --- | --- |
| `usual` | Every call succeeds |
| `asking` | The model writes `<` when the program waits for input |
| `telling` | The model writes what the line for a spent budget says |
| `full`, `deaf`, `torn`, `closed` | The call for memory, the signal, the input or the output fails |

The answer has the output and the end, in the words of the interpreter:
`return`, `trap`, `exhausted` or `inconclusive room`. A status without the right
line for the user is no answer.

[Suite 64](programs.lyr) runs four kinds of programs:

- The [runs of suite 51](../graph/README.md#runs) that end with a result or a
  trap. [wrap.lyr](wrap.lyr) gives the module a `main` that calls the export of
  the request and writes the results as bytes. The interpreter runs the same
  module, before and after all passes.
- [programs.txt](programs.txt) has runs that need another way, all units or much
  of the stack. The interpreter's answer stands in place of a `-`.
- [refused_programs.txt](refused_programs.txt) changes a module so that the
  lowerer has to refuse it.
- The [programs of the lifter](../lift/README.md) go from C0 over the lifter and
  the passes to the model.

[callee.lyr](callee.lyr) stands for the [functions of C](../linked/callee.c) that the module
[symbols](../graph/modules/symbols.json) imports. It takes the inputs from the registers and
the packed bytes of the stack where a compiler for macOS puts them, and leaves garbage above
a narrow result. A call from the stack of the program instead of the first one stops the run.
[Suite 69](../linux/README.md#functions-of-c) and the check
[on a Mac](../../../../lyren/build/tests/README.md) run the same module with a C compiler.

The model has the code in its memory as well, since a program reads its
[start data](../../../../coda/system/README.md#start-data) there. It stops at a store to it.

[turns.lyr](../turns.lyr) lowers each module once more with one function in
[each run](../../../../coda/machine/README.md#several-runs). The last answer has to be
the object file that a single run writes. [rests.txt](rests.txt) states what the lowerer
says to a changed rest. It also has to refuse the rest of a module that differs in its start
data alone.

```text
NAME | MODULE | REQUEST | ANSWER
NAME | OLD => NEW | MODULE | REQUEST | ANSWER
```

The first form is that of programs.txt, where the request starts with the way.
[wrong_programs.txt](wrong_programs.txt) has the second form and puts a mistake
into the lowerer, as [above](#wrong-lowerers). [reach.txt](reach.txt) has that form
too, but its change is no mistake: branches with a condition reach only 512 bytes,
so those to a trap take the long form that a module needs with 1 MiB of code.
