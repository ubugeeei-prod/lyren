# Machine code

This directory lowers [Wire v1](../graph/README.md) to the instructions of a
processor, one function at a time. It chooses where each value lives on arm64,
and a witness checks the choice. Then it writes the code as an
[object file](#object-file) for macOS. No tool of Lyren uses any of this yet.

## Where values live

A value has one *spot* for its whole life. That is a register or a slot of
eight bytes in the frame of its function.

| arm64 | Use |
| --- | --- |
| x0 to x14 | Values, and the inputs and results of calls. A call may change them all |
| x19 to x28 | Values that live across a call. A function restores those that it uses |
| Slots | Values that found no register |
| x15 to x17 | Free for the lowerer inside of one operation or move |
| x18 | The system owns it |
| x29, x30, sp | Frames and return addresses |

Two kinds of values may have no spot. One is a literal that every instruction
can hold in itself, or that only goes to a place where a move writes it. The
other is a comparison whose only use is the switch right behind it, since the
processor keeps the result in its flags.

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
   first free one of x19 to x28 if it lives across a call, or a slot.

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
[machine suite](../../tests/compiler/coda-machine/) puts such mistakes into
it and compares what the witness says.

## Print the spots

[spots_main.lyr](spots_main.lyr) prints one line for each function. Join
`memory`, then `places` to `check` as
[the verifier does](../graph/README.md#refusals), and then the
[files of this directory](#files) up to `witness`. Compile them the same way.

```sh
"$work/spots" < coda/examples/sum.json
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
| `unsupported size` | 1 | The [work](../graph/README.md#refusals) for the module is more than 60,000, or less if many values live through many blocks. One function can have 12,288 entries in its lists |
| `unsupported number of slots` | 1 | More than 222 values of a function need a slot at once |

Lines of earlier functions can stand before a refusal.

## Encoder

[arm64.lyr](arm64.lyr) has one function for each form of an instruction that
the lowerer writes. A literal takes one to four instructions. A branch whose
target has no address yet carries the number of another branch that waits for
the same target.

The [suite](../../tests/compiler/coda-machine/README.md#instructions) compares
the words with those of an assembler, which takes no part in a build.

## Lowering

[lower.lyr](lower.lyr) writes the blocks in the order of
[flow.lyr](../graph/flow.lyr), so most of them follow a block that leads to
them and need no jump. A [branch forward](jumps.lyr) waits until its target has
an address.

### Operations

[forms.lyr](forms.lyr) says which literal an instruction can hold. A division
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

Inputs and results stand in x0, x1 and so on, 15 at most. This convention is
private to Coda. A tail call takes down the frame and jumps.

A [frame](frame.lyr) has the return address and the registers that the function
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

[object.lyr](object.lyr) puts the header of a Mach-O file in front of the code
and a symbol for each export behind it. A linker for macOS 13 or later takes
it, and a C program can call the exports.

[lower_main.lyr](lower_main.lyr) is the program that reads a module and writes
the file. On a Mac with Apple silicon, get `c0` and `lower` as the
[Darwin page](../../lyren/compiler/backends/native/darwin_arm64.md#build-and-run-on-apple-silicon)
shows and put them into a directory `$work`. The program is too long for C0
with its comments and spaces, so `sed` takes them out.

```sh
for part in machine/memory graph/{places,cells,words,text,names,reader,code} \
  graph/{dominators,flow,work,check} machine/{registers,operands,tables} \
  machine/{constants,forms,needs,lasts,wishes,spots,witness,arm64,jumps} \
  machine/{frame,moves,compute,lower,entry,whole,object,lower_main}
do
  cat "coda/$part.lyr"
done | sed 's/^ *//; /^\/\//d' > "$work/machine.lyr"
"$work/c0" < "$work/machine.lyr" > "$work/machine.b0"
"$work/lower" < "$work/machine.b0" > "$work/machine.o"
cc "$work/machine.o" -o "$work/machine"
```

Then lower a module and call it.

```sh
"$work/machine" < coda/examples/sum.json > "$work/sum.o"
cat > "$work/main.c" <<'END'
#include <stdint.h>
#include <stdio.h>

uint32_t sum(const uint64_t *inputs, uint64_t *results);

int main(void) {
  uint64_t inputs[] = {100}, results[1];
  uint32_t end = sum(inputs, results);
  printf("%u %llu\n", end, results[0]);
}
END
cc "$work/main.c" "$work/sum.o" -o "$work/sum" && "$work/sum"
```

This prints `0 5050`. The answers of the tool are those for the
[spots](#print-the-spots), with an object file in the place of the lines.
`unsupported number of inputs` means that a function has more than 15 inputs or
results. The file is written last, so a refused module leaves no part of one.

## Measurement

C0 stores a number as four bytes with a function `save`. When it compiles the
checker of the next dialect, 128,603 bytes of source, a profile counts 418,813
calls and a third of all instructions there.

[save.json](../examples/save.json) is this function in Wire v1, written by hand
with every check of the source. Coda has no memory yet, so it returns the four
places and the four bytes. The lowerer makes 34 instructions of it, and the
[passes](../graph/README.md#optimize-a-module) change none of them.

In a copy of C0 for macOS an adapter took the place of `save`. It moved the
inputs from the stack of B0 into registers, called this code, stored the bytes
and charged the 1,540 records that B0 runs for a call. The table has the medians
of 40 runs of each program in turn, on an Apple M5 Pro with a load of 88, on
25 December 2026. Input and output went through a buffer.

| C0 | Instructions | Cycles | User time |
| --- | ---: | ---: | ---: |
| As it is | 704.1 M | 161.5 M | 64.3 ms |
| The same program again | 704.2 M | 161.5 M | 64.7 ms |
| `save` from Coda | 506.6 M, 28 % less | 114.8 M, 29 % less | 45.9 ms, 29 % less |
| `save` from Apple clang 17 at `-O2` | 502.0 M | 114.5 M | 45.6 ms |

All of them wrote the same bytes and left the same fuel. For 40 other sources
the first and the third did so as well.

C0 as a plain program makes a system call for each byte, and those take most of
its time. There the gain is 8 % of the instructions (2,499.6 M to 2,301.3 M) and
17 % of the user time (112.8 ms to 94.1 ms).

This is one function without calls or loops, and it says nothing about a whole
program. No tool of Lyren has changed. The next functions in the profile have
8 % and 6 % of the instructions. They read or write memory in between, so Coda
needs [memory](../optimizations/order.md) before it can take them.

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

Each file but `memory`, `spots_main` and `lower_main` is a module
`env.coda.machine.NAME`. They follow the files of the verifier in this order.
The encoder only needs `places`, `cells`, `words` and `text` of these.

| File | Contents |
| --- | --- |
| [memory.lyr](memory.lyr) | The memory of a tool, in front of all other files |
| [registers.lyr](registers.lyr) | The registers of arm64 and the slots as numbers |
| [operands.lyr](operands.lyr) | The values that an instruction or an ending uses |
| [tables.lyr](tables.lyr) | Where the lowerer keeps what it knows |
| [constants.lyr](constants.lyr) | Where a value is defined, and its number if it is a literal |
| [forms.lyr](forms.lyr) | Which literals an instruction can hold, and switches on flags |
| [needs.lyr](needs.lyr) | The values that each block needs from above |
| [lasts.lyr](lasts.lyr) | The last use of each value in a block |
| [wishes.lyr](wishes.lyr) | Which values need a spot, live across a call or save a move |
| [spots.lyr](spots.lyr) | The choice |
| [witness.lyr](witness.lyr) | The check |
| [spots_main.lyr](spots_main.lyr) | The program that prints the spots |
| [arm64.lyr](arm64.lyr) | The instructions as numbers |
| [jumps.lyr](jumps.lyr) | Branches to blocks and functions that may have no address yet |
| [frame.lyr](frame.lyr) | The part of the stack that a function uses |
| [moves.lyr](moves.lyr) | Moves that happen at once |
| [compute.lyr](compute.lyr) | The instructions of a block except calls |
| [lower.lyr](lower.lyr) | One function: its blocks, calls and edges |
| [entry.lyr](entry.lyr) | The entries of exported functions and the ways out |
| [whole.lyr](whole.lyr) | All functions and entries of a module |
| [object.lyr](object.lyr) | The object file for macOS |
| [lower_main.lyr](lower_main.lyr) | The program that lowers a module |
