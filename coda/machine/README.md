# Machine code

This directory lowers [Wire v1](../graph/README.md) to the instructions of a
processor, one function at a time. It chooses where each value lives on arm64,
and a witness checks the choice. Then it writes the code for macOS, as an
[object file](#object-file) with functions that C can call or as a whole
[program](#programs). No tool of Lyren uses any of this yet.

## Where values live

A value has one *spot* for its whole life. That is a register or a slot of
eight bytes in the frame of its function.

| arm64 | Use |
| --- | --- |
| x0 to x14 | Values, and the inputs and results of calls. A call may change them all |
| x19 to x25 | Values that live across a call. A function restores those that it uses |
| Slots | Values that found no register |
| x15 to x17 | Free for the lowerer inside of one operation or move |
| x26 to x28 | The room, the units and the memory of a [program](#programs) |
| x18 | The system owns it |
| x29, x30, sp | Frames and return addresses |

Two kinds of values may have no spot. One is a literal that every instruction
can hold in itself, or that only goes to a place where a move writes it. The
other is a comparison whose only use is the switch or the `check` right behind
it, since the processor keeps the result in its flags.

## How a spot is chosen

The allocator is quick. It gives each value one spot and never moves it
([row G9](../optimizations/machine.md)).

1. [needs.lyr](needs.lyr) lists for each block the values that it needs from
   above. Each such need climbs from block to block up to the definition.
2. [wishes.lyr](wishes.lyr) finds the values that live across a call, and for
   each value a spot that would save a move. A value wishes the register that
   it arrives in or is passed in. An input of a block and the operand on the
   edge wish each other's spot.
3. [spots.lyr](spots.lyr) visits the blocks so that a definition comes before
   its uses. Two values that live at the same time meet where the later one is
   defined, so a value only has to avoid what lives at its definition.
4. A value gets the register that it wishes if that is free and a call does not
   change it too early. Else it gets the last free one of x0 to x14, or the
   first free one of x19 to x25 if it lives across a call, or a slot.

## Witness

[witness.lyr](witness.lyr) does not trust the choice. It reads the code and
keeps for each spot which value it holds. An operand has to be where the
instruction will look for it. A call empties x0 to x14.

The lists of the first step tell the witness what a block may expect when it
starts. Every edge has to keep that promise, so one walk is enough for loops
as well. A wrong list cannot hide a mistake. If it lacks a value, the witness
misses that value where it is used.

A wrong choice is refused as `W<rule>@<function>.<block>.<instruction>`.

| Code | What is wrong |
| --- | --- |
| W1 | An operand is not in its spot, or it has none and is no literal |
| W2 | Two values that are defined at once share a spot |
| W3 | The register is not for values, or the frame does not know that it is used |
| W4 | An edge leads to a block without a value that the block expects |
| W5 | The steps for [moves that happen at once](#moves) bring a wrong value somewhere |

A refusal is a mistake in the lowerer, never one in the module. The
[machine suite](../../tests/compiler/coda/machine/) puts such mistakes into
it and compares what the witness says.

## Print the spots

[spots_main.lyr](spots_main.lyr) prints one line for each function. The
[first page](../README.md#try-it) shows how to build the tools of Coda.

```sh
lyren build //coda:spots --profile release
P=.work/release/coda
"$P/spots" < coda/examples/sum.json
```

```text
sum 0:x0 2:x0 3:x14 4:x14 6:x0
```

Value 0 lives in x0. A slot is written as `s0`, `s1` and so on. Values 1 and 5
have no spot, since they are literals that no instruction needs in a register.

| Answer | Exit | Meaning |
| --- | --- | --- |
| Lines as above | 0 | The witness accepted every function |
| `P...`, `G...` | 1 | The [refusal](../graph/README.md#refusals) of the module |
| `W...` | 1 | The witness refused the spots of a function |
| `unsupported size` | 1 | The [work](../graph/README.md#refusals) for the module is more than 60,000. A value that lives through a block takes one unit there. One function can have 12,288 entries in its lists |
| `unsupported number of slots` | 1 | More than 222 values of a function need a slot at once |

Lines of earlier functions can stand before a refusal.

## Encoder

[arm64.lyr](arm64.lyr) has one function for each form of an instruction that
the lowerer writes, and [branches.arm64.lyr](branches.arm64.lyr) has the branches.
[x64.lyr](x64.lyr) and [branches.x64.lyr](branches.x64.lyr) are the same for
[x86-64](#x86-64), which has no lowering yet. A literal takes one to four
instructions of arm64 and one of x86-64. A branch whose target has no address yet
carries the number of another branch that waits for the same target.

The [suite](../../tests/compiler/coda/machine/README.md#instructions) compares
the words and the bytes with those of an assembler, which takes no part in a
build.

## Lowering

[lower.lyr](lower.lyr) writes the blocks in the order of
[flow.lyr](../graph/flow.lyr), so most of them follow a block that leads to
them and need no jump. A [branch forward](jumps.lyr) waits until its target has
an address.

### Operations

[forms.arm64.lyr](forms.arm64.lyr) says which literal an instruction can hold. A division
by zero is a trap in Coda and zero on arm64, so there is a test in front of it.
It is left out only for a literal other than zero. An operation without a use
has no code, except for the test of a division.

An i32 in a register has zeros above it. An instruction that writes 32 bits
clears the rest, so `extend_u` only needs a move, and none if both values share
a register.

### Moves

The operands of an edge, a call or a return move at once, but the processor
does one step after the other. A move goes first if no other one still reads
its target. What is left are circles, and x16 keeps one value of each.

[moves.lyr](moves.lyr) makes a list of these steps. It does them on names
before it writes them, and refuses a list that does not bring the right name to
each target (W5).

### Calls and frames

The first 15 inputs and results stand in x0, x1 and so on. The others go
through words above the [frame of the entry](frame.arm64.lyr), which every function
finds with x29. The caller fills them right before it jumps, and the function
empties them first. So one place serves all functions, and a tail call needs no
deeper stack. A module without such values has no such words. This convention is
private to Coda. A tail call takes down the frame and jumps.

A [frame](frame.arm64.lyr) has the return address and the registers that the function
restores, then the slots above them. A function that calls nothing and has all
values in x0 to x14 has no frame. The stack pointer stays a multiple of 16.

An exported function has an [entry](entry.lyr) with the type
`uint32_t name(const uint64_t *inputs, uint64_t *results)`.

| Answer | Meaning |
| --- | --- |
| 0 | The function returned, and its results are written with zeros above an i32 |
| 1 | The function reached a trap |
| 2 | A call found no room, since the stack may grow by 256 KiB. The interpreter calls this `inconclusive room`, not a trap |

The entry keeps x29 on its own frame. So a trap can leave from any depth by
moving x29 to the stack pointer.

## Object file

[object.arm64.lyr](object.arm64.lyr) puts the header of a Mach-O file in front of the code
and a symbol for each export behind it. A linker for macOS 13 or later takes
it, and a C program can call the exports.

[lower_main.lyr](lower_main.lyr) is the program that reads a module and writes
the file. Its target is `//coda:lower`. On a Mac with Apple silicon, build it
with the tools of `./x boot`:

```sh
lyren build //coda:lower --profile dev
tools=$(dirname "$(cat .work/boot-path)")/workspace-tools
P=.work/dev/coda
"$tools/darwin_arm64" < "$P/lower.b0" > "$P/lower.o"
cc "$P/lower.o" -o "$P/lower"
```

Then lower a module and call it.

```sh
"$P/lower" < coda/examples/sum.json > "$P/sum.o"
cat > "$P/main.c" <<'END'
#include <stdint.h>
#include <stdio.h>

uint32_t sum(const uint64_t *inputs, uint64_t *results);

int main(void) {
  uint64_t inputs[] = {100}, results[1];
  uint32_t end = sum(inputs, results);
  printf("%u %llu\n", end, results[0]);
}
END
cc "$P/main.c" "$P/sum.o" -o "$P/sum" && "$P/sum"
```

This prints `0 5050`. The answers of the tool are those for the
[spots](#print-the-spots), with an object file in the place of the lines.
`unsupported instruction` means that the module has an
[action](../graph/README.md#actions), since C brings no memory, streams or units
for it. The file is written last, so a refused module leaves no part of one.

## Programs

[program_main.lyr](program_main.lyr) makes a program of a module that has one
export, `main` without inputs and results. Its target is `//coda:program`. Build
it like the tool above, then turn an [example](../examples/reverse.json) into a
program that writes its input backwards.

```sh
"$P/program" < coda/examples/reverse.json > "$P/reverse.o"
cc "$P/reverse.o" -o "$P/reverse"
printf 'hello, world' | "$P/reverse"
```

The answers of the tool are those of `//coda:lower`, with two differences.
`unsupported exports` means that `main` is not the only export or has an input
or a result. The work for a module can be up to 1,150,000.

### How a program ends

| Status | Line on stderr | Meaning |
| --- | --- | --- |
| 0 | | `main` returned |
| 1 | | A trap, or the system refused memory, input or output |
| 1 | `NAME: Out of fuel after 5 billion steps` | The [budget](../graph/README.md#actions) has too few units left. A step is a unit, and the number is the budget |
| 2 | `NAME: Out of stack` | The stack is full. The interpreter calls this `inconclusive room` |

The output so far is written in each case, before the line. A program has
312,500,000 units for each page of its memory, and at least those of 16 pages.
These are the units that a program of C0 has with as much memory.

### Memory and streams

[start.arm64.lyr](start.arm64.lyr) asks the system for one region of zeros. It has 8 MiB for
the stack, then 64 KiB with the buffers, then the pages of the module. x28 holds
the place where these pages begin.

[actions.arm64.lyr](actions.arm64.lyr) compares each address with the size of the memory
before it loads or stores. A word adds 3 to the address first, in 64 bits, so
the sum cannot start again at zero. An address that is a literal is compared
when the code is written. A `check` right behind its comparison only needs the
flags.

[streams.arm64.lyr](streams.arm64.lyr) has a routine that takes one byte of the input and
one that gives a byte to the output. Each has a buffer of 16 KiB. The routines
change no other register than x15 to x17, so a value can stay in x0 to x14. The
output goes out before the program waits for more input, and at the end. An
input that has ended is not asked again. A closed pipe is a failure of the
output and no signal.

### Units and room

The units are in x27 and the room is in x26. `spend` and `enter` subtract and
leave if there was not enough, which takes two instructions. `leave` takes one.
No pass joins or drops them yet, and [they cost much](#what-the-charges-cost).

## Measurement

All numbers are medians of runs in turn on an Apple M5 Pro on 25 December 2026,
while other work kept the load between 65 and 88. The programs that a table
compares wrote the same bytes and ended with the same status. No tool of Lyren
has changed.

### Whole programs

C0 made images of five tools. The [lifter](../lift/README.md) read them, the
[passes](../graph/README.md#optimize-a-module) `ranges share inputs line inline
ranges share inputs line uncalled dead` changed the modules, and
`//coda:program` lowered them. These programs keep all units, the room and every
check that `ranges` cannot decide. The other programs come from the same images
over the [lowerer of today](../../lyren/compiler/backends/native/darwin_arm64.md).
The table has millions of instructions and cycles, from 15 runs.

| Program and its work | Today | From Coda | Cycles |
| --- | ---: | ---: | ---: |
| C0 compiles itself | 520.8, 119.0 | 105.8, 24.6 | 4.8 times fewer |
| The formatter, a source of 33,536 bytes | 365.8, 85.7 | 59.4, 16.2 | 5.3 times |
| The verifier, C0 as a module | 797.4, 203.5 | 108.6, 23.9 | 8.5 times |
| The optimizer, all passes on that module | 7,408.9, 1,778.9 | 904.4, 167.6 | 10.6 times |
| The interpreter, `sum 90000` | 3,372.4, 787.8 | 349.6, 60.1 | 13.1 times |

A program that does nothing takes 13.2 and 6.8 of these. For this table both
kinds had buffers for input and output. Without them a program of today makes a
system call for each byte, and then C0 needs 451 million cycles and the
formatter 178.

The object files have a fifth of the size: 98,074 bytes instead of 479,648 for
C0. The way to them takes longer. For C0 the lifter needs 0.11 s, the passes
0.66 s and `//coda:program` 0.19 s, where the lowerer of today needs 0.03 s.

Both kinds were compared on more inputs. The output, the status and the line for
the user agreed each time.

- The formatter read all 3,792 sources of the repository. The other four read
  1,019 inputs, most of them damaged.
- Both kinds got the same smaller budgets, from 100,000 to 1,000,000,000 units.
  In 3,371 of these 4,909 runs the units ran out.
- C0 needs 2,308,544,503 units to compile itself in both forms, and one less is
  too few. Both forms wrote the same part of the image when the units ended at
  40 places in the last tenth of the run.

### What the charges cost

Each program was also made without `spend`, or without `enter` and `leave`. The
table has millions of cycles, from 21 runs.

| Program | No charges | Units | Room | Both | clang, both | clang, none |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| C0 | 20.7 | 23.1 | 21.8 | 24.0 | 24.8 | 17.0 |
| Formatter | 13.8 | 15.1 | 13.9 | 15.5 | 15.7 | 11.0 |
| Verifier | 17.8 | 22.1 | 19.9 | 24.1 | 24.8 | 13.2 |
| Optimizer | 112.3 | 149.7 | 129.0 | 165.5 | 185.8 | 69.2 |
| Interpreter | 40.7 | 53.1 | 46.9 | 59.8 | 74.6 | 39.3 |

So the units cost up to 33 %, the room up to 15 % and both up to 47 %. No pass
[joins charges](../.x/spec/semantics.md#charges) yet. The comparison with the
limit of the stack, which each call makes, costs at most 2 %.

The last two columns are Apple clang 17 at `-O2` on the same modules as C, with
the same checks of addresses. In the first of them the units and the room stand
in fixed registers as here. clang is ahead without the charges, and
[facts about addresses](../optimizations/facts.md) should close a part of that.

### One function

C0 stores a number as four bytes with a function `save`. When it compiles the
checker of the next dialect, 128,603 bytes of source, a profile counts 418,813
calls and a third of all instructions there.

[save.json](../examples/save.json) is this function in Wire v1, written by hand
with every check of the source. Coda had no memory then, so it returns the four
places and the four bytes. The lowerer makes 34 instructions of it, and the
[passes](../graph/README.md#optimize-a-module) change none of them.

In a copy of C0 for macOS an adapter took the place of `save`. It moved the
inputs from the stack of B0 into registers, called this code, stored the bytes
and charged the 1,540 records that B0 runs for a call. The table is from 40
runs. Input and output went through a buffer.

| C0 | Instructions | Cycles | User time |
| --- | ---: | ---: | ---: |
| As it is | 704.1 M | 161.5 M | 64.3 ms |
| The same program again | 704.2 M | 161.5 M | 64.7 ms |
| `save` from Coda | 506.6 M, 28 % less | 114.8 M, 29 % less | 45.9 ms, 29 % less |
| `save` from Apple clang 17 at `-O2` | 502.0 M | 114.5 M | 45.6 ms |

All of them wrote the same bytes and left the same fuel. For 40 other sources
the first and the third did so as well.

## x86-64

This is the design for x86-64, which comes as a change with tests of its own.

Needs, wishes, witness and moves stay the same. What changes is the table of
registers, the literals that an instruction holds and the encoder.

- A call may change rax, rcx, rdx, rsi, rdi and r8 to r10. Functions restore
  rbx, rbp and r12 to r15. r11 belongs to the lowerer.
- Most operations overwrite their first operand, so a result wishes the spot of
  that operand. Else a move goes in front.
- A shift by a value takes its count in cl. A division takes rax and rdx. The
  allocator has to know such registers for each instruction, and the witness
  empties them like those of a call.
- `idiv` faults for a zero divisor and for the smallest number divided by -1.
  Coda traps for the first and has a result for the second, so both need a test
  in front.
- A call pushes the return address, so a frame has 8 bytes more than a multiple
  of 16.

## Files

Each file is a [module](../../lyren/build/packages.md#modules) of the package
and imports others by name. The three that end in `_main` are the programs. They
ask for 4 MiB, and the one for whole programs for 15, since the instructions of
a native tool [grow with its memory](../../lyren/.x/spec/s0/README.md).

| File | Contents |
| --- | --- |
| [registers.lyr](registers.lyr) | Registers and slots as numbers |
| [operands.lyr](operands.lyr) | The values that an instruction or an ending uses |
| [tables.lyr](tables.lyr) | Where the lowerer keeps what it knows |
| [constants.lyr](constants.lyr) | Where a value is defined, and its number if it is a literal |
| [needs.lyr](needs.lyr) | The values that each block needs from above |
| [lasts.lyr](lasts.lyr) | The last use of each value in a block |
| [wishes.lyr](wishes.lyr) | Which values need a spot, live across a call or save a move |
| [spots.lyr](spots.lyr) | The choice |
| [witness.lyr](witness.lyr) | The check |
| [spots_main.lyr](spots_main.lyr) | The program that prints the spots |
| [sizes.lyr](sizes.lyr) | How much of the stack a function needs |
| [jumps.lyr](jumps.lyr) | Branches to blocks and functions that may have no address yet |
| [bring.lyr](bring.lyr) | Where an instruction finds its operands and leaves its result |
| [moves.lyr](moves.lyr) | Moves that happen at once |
| [lower.lyr](lower.lyr) | The functions: their blocks, calls and edges |
| [whole.lyr](whole.lyr) | All code of a program |
| [program_main.lyr](program_main.lyr) | The program that lowers a module to a program |

### Files of a processor

The files above know no processor. What differs is a module of which each
processor has a [variant](../../lyren/build/packages.md#modules), such as
`bank.arm64.lyr`. All variants of a module offer the same names. A target
depends on those of its processor, and [arm64.files](arm64.files) lists them for
tools that join the files of a unit.

| Module | Contents |
| --- | --- |
| [bank](bank.arm64.lyr) | Which registers there are, and what each is for |
| [branches](branches.arm64.lyr) | Branches, and how one gets its distance |
| [steps](steps.arm64.lyr) | One step of a value between registers, slots and literals |
| [forms](forms.arm64.lyr) | Which literals an instruction can hold, and switches on flags |
| [frame](frame.arm64.lyr) | The part of the stack that a function uses |
| [compute](compute.arm64.lyr) | The instructions of a block except calls |
| [streams](streams.arm64.lyr) | The buffers for input and output |
| [actions](actions.arm64.lyr) | Memory, streams, checks and charges of a program |
| [start](start.arm64.lyr) | How a program starts and ends |
| [object](object.arm64.lyr) | The file for the system |

The other files belong to arm64 alone.

| File | Contents |
| --- | --- |
| [arm64.lyr](arm64.lyr) | The instructions as numbers |
| [library.lyr](library.lyr) | The functions of macOS that a program calls |
| [entry.lyr](entry.lyr) | The entries of exported functions and the ways out |
| [exports.lyr](exports.lyr) | All code of a module for C |
| [lower_main.lyr](lower_main.lyr) | The program that lowers a module to functions for C |

x86-64 has [x64.lyr](x64.lyr) with its instructions.
