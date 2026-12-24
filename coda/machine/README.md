# Machine code

This directory lowers [Wire v1](../graph/README.md) to the instructions of a
processor, one function at a time. The first parts are here. One chooses where
each value lives on arm64, a witness checks the choice, and an encoder knows
the instructions. The lowering and the object file
[come next](#the-rest-of-the-path). No tool of Lyren uses any of this yet.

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

A refusal is a mistake in the allocator, never one in the module. The
[machine suite](../../tests/compiler/coda-machine/) puts such mistakes into
the allocator and compares what the witness says.

## Print the spots

[spots_main.lyr](spots_main.lyr) prints one line for each function. Join
`places` to `check` as [the verifier does](../graph/README.md#refusals),
then the [files of this directory](#files), and compile them the same way.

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
| `unsupported size` | 1 | The [work](../graph/README.md#refusals) for the module is more than 30,000, or less if many values live through many blocks. One function can have 12,288 entries in its lists |
| `unsupported number of slots` | 1 | More than 222 values of a function need a slot at once |

Lines of earlier functions can stand before a refusal.

## Encoder

[arm64.lyr](arm64.lyr) has one function for each form of an instruction that
the lowerer writes. A literal takes one to four instructions. A branch whose
target has no address yet carries the number of another branch that waits for
the same target.

The [suite](../../tests/compiler/coda-machine/README.md#instructions) compares
the words with those of an assembler, which takes no part in a build.

## The rest of the path

This is the design for the steps that follow. Each is its own change with its
own tests.

### Lowering

Blocks are written in the order of [flow.lyr](../graph/flow.lyr), so most of
them follow a block that leads to them and need no jump. A branch forward
waits until its target has an address.

- **Operations.** [forms.lyr](forms.lyr) says which literal an instruction can
  hold. A division by zero is a trap in Coda and zero on arm64, so the lowerer
  puts a test in front of it. It leaves the test out only for a literal other
  than zero.
- **Moves.** The operands of an edge, a call or a return move at once. A move
  goes first if no other one still reads its target. What is left are circles,
  and x16 keeps one value of each. Before the code is written, the moves are
  replayed on names, and a wrong order is refused.
- **Calls.** Inputs and results stand in x0, x1 and so on, which is private to
  Coda. A tail call takes down the frame and jumps. An exported function gets
  an entry with the C convention.
- **Frames.** A function that calls nothing and has all values in x0 to x14
  has no frame. Others store the return address and the registers that they
  restore, with slots above them. The stack pointer stays a multiple of 16.
- **Traps.** One place in the module takes down all frames and returns 1 to C.
  A call without room on the stack returns 2, because the interpreter calls
  that answer `inconclusive room`, not a trap.

### x86-64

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

### Measurement

The path stays outside of the shipped tools until it shows a gain. The first
candidate is `save` in C0, which stores a number in four bytes. In a profile it
was a third of the instructions that C0 ran. The measure is the whole compiler
with that one function replaced, in alternating runs with equal output.

## Files

Each file but `spots_main` is a module `env.coda.machine.NAME`. They follow the
files of the verifier in this order. The encoder only needs `places`, `cells`,
`words` and `text` of these.

| File | Contents |
| --- | --- |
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
