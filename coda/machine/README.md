# Machine code

Coda lowers [Wire v1](../graph/README.md) to the instructions of a processor, one
function at a time. This directory has the part that is the same for all of them.
It chooses where each value lives, and a witness checks the choice. It also puts
the moves that happen at once into an order, and closes the branches.

The [second part](../arch/README.md) writes the instructions of one processor, and the
[third](../system/README.md) knows the system. Together they make programs for macOS on
[aarch64](../arch/aarch64/README.md) and for Linux on
[x86-64](../arch/x64/README.md). The boot of a Mac makes the
[filters of the workspace](../../lyren/build/native_darwin.md#filters-through-coda)
this way.

## Where values live

A value has one *spot* for its whole life. That is a register or a slot of
eight bytes in the frame of its function. The processor says which registers there
are, and which of them a call may change.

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
   change it too early. Else it gets the last free one of those that a call may
   change, or the first free one of the others if it lives across a call, or a slot.

## Witness

[witness.lyr](witness.lyr) does not trust the choice. It reads the code and
keeps for each spot which value it holds. An operand has to be where the
instruction will look for it. A call empties the registers that it may change.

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

[spots_main.lyr](../targets/spots_main.lyr) prints one line for each function. The
[first page](../README.md#try-it) shows how to build the tools of Coda.

```sh
lyr build //coda/targets:spots --profile release
P=.work/release/coda+targets
"$P/spots" < coda/examples/sum.json
```

```text
sum 0:x0 2:x0 3:x14 4:x14 6:x0
```

These are the spots for aarch64. Value 0 lives in x0. A slot is written as `s0`, `s1` and so on. Values 1 and 5
have no spot, since they are literals that no instruction needs in a register.

| Answer | Exit | Meaning |
| --- | --- | --- |
| Lines as above | 0 | The witness accepted every function |
| `P...`, `G...` | 1 | The [refusal](../graph/README.md#refusals) of the module |
| `W...` | 1 | The witness refused the spots of a function |
| `unsupported size` | 1 | The module [costs](#several-runs) more than 33,000,000, or a function has more than 12,288 entries in its lists |
| `unsupported number of slots` | 1 | More than 222 values of a function need a slot at once |

Lines of earlier functions can stand before a refusal.

## Branches

The blocks are written in the order of [flow.lyr](../graph/flow.lyr), so most of
them follow a block that leads to them and need no jump. A
[branch forward](jumps.lyr) waits until its target has an address. Until then it
carries the number of another branch that waits for the same target.

Some processors have a short branch that does not get far. Forward it has to be chosen
before its target has a place. For them the lowerer writes each function twice, see
[nearby.lyr](nearby.lyr). The first time every branch forward is long, and the places of
the blocks are kept. The second time a branch is short if its target was near enough.
Nothing is longer then, so it still is. A processor without short branches writes each
function once.

## Moves

The operands of an edge, a call or a return move at once, but the processor
does one step after the other. A move goes first if no other one still reads
its target. What is left are circles, and a register of the lowerer keeps one value
of each.

[order.lyr](order.lyr) makes a list of these steps. It does them on names
before it writes them, and refuses a list that does not bring the right name to
each target (W5).

## Several runs

A native tool ends without an answer once it has
[spent its units](../graph/README.md#refusals). So a lowerer pays for its work before it
does it, with the prices of [prices.lyr](prices.lyr) in thousands of units. It pays for the
module that it reads, and then for one function after the other. If the next one costs more
than is left, it [stops in front of it](turns.lyr).

The answer of a lowerer for programs is then not the program but a *rest*, which starts with
`[`. Run it again with the same module and this answer right behind it, until the answer is
the program. That has the same bytes however many runs it took.

```text
[TURN,PLACE,CODE,TABLE,MODULE]BYTES
```

| Part | Meaning |
| --- | --- |
| `TURN` | The most that one run may spend on functions |
| `PLACE` | How many cells the lowered functions have. If that is all of them, only the end is left |
| `CODE` | How many bytes of code there are |
| `TABLE` | How many bytes the [debts](../arch/x64/README.md#units) of x86-64 take |
| `MODULE` | A number for the module and its [start data](../graph/data.md) |
| `BYTES` | The code and what the lowerer knows, see [rest.lyr](rest.lyr) |

The first run can have `[TURN]` behind its module. A run always lowers one function, so
`[1]` asks for one function in each run. Without a request a run goes as far as it can.

A rest for another module, or one with a wrong length or place, is an `unsupported rest`.
The bytes are taken as they are. Whoever changes them can change the program, so keep a rest
as you would keep the program.

A tool with a single run, such as the one for the spots, answers `unsupported size` instead.
So does every lowerer if one function alone costs more than a run has.

### Prices

A price is what one instruction, one block, one edge or one value on its way costs at most.
The prices come from a measurement in December 2026. Lowerers that print what they have
spent took 47 kinds of modules with much of one thing, 12 kinds of graphs with up to 4,000
blocks, 300 drawn modules and the tools of this repository, for all seven targets. The
prices are the smallest ones that no module exceeds, and about 3 % more. For the tools they
are 1.3 times what reading and lowering take, and 1.8 times what x86-64 takes to choose.

A `send` with its three operands in slots costs more than any other action. It took 99 % of
its price at most, with 15 to 450 values at once. In the same place a `copy` took as long as
a `send` within 1 %, and a `fill` and the wide accesses took no longer.

An import costs by its [work](../graph/imports.md#what-each-tool-does). The same kind of
measurement took modules with much of one type at the boundary on x86-64 and aarch64, and
they spent 92 % of the price at most.

An instruction for [floats](../graph/floats.md) takes more steps of the machine than one for
words, and so it has a price of its own. Modules with 800 of each kind and up to 200 values
at once took up to 111 % of what they would pay for words. A conversion to a word can trap,
and its test takes up to three times as many instructions as another operation. So it has a
price of its own, too. The same modules on all processors with floats spend up to 98 % of
theirs, and riscv64 is the closest with an `f64` that becomes an `i32`.

A run has 75,000 million units and pays with 72,000 million. If a change makes a lowerer
slower than its prices, it can end with `Out of fuel` again. The row `tests_many` of the
[programs for Linux](../../tests/compiler/coda/linux/programs.txt) is close to that: a run
of it spends up to 89 % of the units on x86-64.

## The bound of the stack

A module can state its [room](../graph/README.md#actions) for frames. `enter` and `leave`
count what its language takes for a frame, and the machine code takes something else. Once
every function has its code, [bound.lyr](bound.lyr) finds how many bytes of the stack the
calls can take that the module admits. The charges stay as they are, so a call finds no room
at the same place as before.

The *stretch* of a function is its frame and the deepest way through calls without a charge
behind it. A tail call takes the place of a frame and adds nothing. The bound is the stretch
of `main` and, for all charges that are held at once, the room times the largest stretch for
each byte of a charge. If the calls of a module form no cycle, the deepest way through all of
them is the bound, and the charges do not matter.

A [reference](../graph/references.md) can stand for any function that has its signature and a
`ref` in a function that `main` reaches. So each signature is searched like a function without
a frame, and it ends with a tail call to every one of these. A call through a reference is a
call of its signature. That can show a cycle that no run goes through. The module gets no
program then, since nothing here knows which reference comes to which call.

[calls_out.lyr](calls_out.lyr) follows the charges of each function that `main` reaches. A
module gets no program if nothing shows a bound:

| Line | Reason |
| --- | --- |
| `unsupported recursion without a charge` | A cycle of calls that are no tail calls holds nothing from the room, for example with `enter 0` |
| `unsupported recursion with an uneven charge` | The calls form a cycle, and a function does not give back what it took before each return and tail call, gives back more, or takes different amounts on two ways to a block |
| `unsupported import that can call back` | A function that `main` reaches calls an import with the reach `"all"`. Foreign code could call an export again and again, and nothing counts that |
| `unsupported size of the stack` | There is a bound, and the system has no place for so many bytes |

This needs the frames of all functions, so it is the last work of a lowerer and can take
[a run of its own](#several-runs). It pays the price for `choosing`. In modules with much of
one thing it took 52 % of that at most.

An [import](../system/README.md#imports) with the reach `"args"` calls no function of the
module. It takes a few words for its inputs, and the system has a stack of its own. Nothing
says how much a [function of C](../system/README.md#functions-of-c) takes, so Linux refuses a
module that has a `room` and imports one.

Only [Linux](../system/README.md#linux) asks for the bound so far. A module without a `room`
has none, and its functions look for the end of the stack themselves.

## Registers only

Most processors compute in registers and use the memory only to load and store. They
share one lowerer: [lower.lyr](lower.lyr) for functions, blocks, calls and edges, and
[compute.lyr](compute.lyr) and [actions.lyr](actions.lyr) for the instructions between
them. It brings the operands into registers, and then the processor
[writes its instruction](../arch/README.md#with-the-shared-lowerer). Each choice is made
when the lowerer is built.

Such a processor can also take three files that others share: [links.lyr](links.lyr) for
branches with a short reach, [frame.lyr](frame.lyr) and [streams.lyr](streams.lyr). They do
not know whether it has flags. They ask its module `decide` which branch goes for an answer
and what has to stand in front of it. For Linux [steps.lyr](../system/linux/steps.lyr) goes
with them.

x86-64 can compute with a value in memory and has only two registers in most
instructions. So it has a lowerer of its own.

## Without flags

Some of these processors have no register for flags: a comparison writes 0 or 1 into a
register, and a branch compares two registers itself. riscv64 and loongarch64 are such
processors. What they have in common is in the directory [flagless](flagless/). The files of
the same names in the directory of the processor pass their names on.

- An i32 in a register or a slot has copies of its sign above it, since every instruction
  for 32 bits leaves its result like that. So `extend_s` is a move, and one comparison
  serves both widths, with and without a sign.
- A comparison right in front of a switch or a `check` becomes a part of the branch. Any
  other one takes one or two instructions for its result.
- A division by zero gives some number and is a trap in Coda, so there is a test in front
  of it.
- An address is compared without a sign, so one of 2 GiB or more is always outside of a
  memory up to that size. For a larger one the address first gets zeros above it. Nothing is
  added to it before the comparison, since the sum could start again at zero.
- The units are taken away first, and then the rest is compared with zero. The room for
  frames is compared first.
- Beyond the reach of a branch with a condition the opposite branch goes around a jump.

Calls and frames work [as on aarch64](../arch/aarch64/README.md#calls-and-frames).

A processor adds its `encoder`, its `access`, its `distances`, which say how a branch holds
its distance, and `linux` with the facts for the file. Its `bank` also names the registers
that a call of the system uses and those that it changes.

## Ranges of the memory

`load16`, `load64`, `store16` and `store64` are loads and stores of another
[width](widths.lyr), and the module `access` of a processor writes them all. The memory can end
at 2^32, which no `u32` holds, so [widths.lyr](widths.lyr) gives each end in two halves.

`copy` and `fill` call a routine that stands once behind the code of a program with a
memory. Its operands go to the registers that the module `ranges` names. If the processor
has only two for them, `keep_count` puts the count into a word of the program first. The
routine changes only the registers that are free for the lowerer anyway, so no value moves.

It compares the ends of all ranges before it writes the first byte, so a trap changes none.
Then it goes on in words, and at the end in single bytes. `copy` starts with the last bytes
if the target starts inside of the source, so the result is that of a snapshot.

riscv64, loongarch64 and ppc64le have three such registers and share
[ranges.lyr](ranges.lyr). aarch64, s390x and the Cortex-M3 have files of their own, and
[x86-64](../arch/x64/README.md#wide-accesses-and-ranges) has instructions for both.

## Files

Each file is a [module](../../lyren/build/packages.md#modules) of the package
and imports others by name. They know no processor. Some of them import `bank`,
`branches` or `forms` from [the processor](../arch/README.md#what-the-shared-code-needs)
of the program. The last two also import its
[system](../system/README.md#what-a-system-provides).

| File | Contents |
| --- | --- |
| [registers/registers.lyr](registers/registers.lyr) | Registers and slots as sums, in the full dialect |
| [operands.lyr](operands.lyr) | The values that an instruction or an ending uses |
| [tables.lyr](tables.lyr) | Where the lowerer keeps what it knows |
| [constants.lyr](constants.lyr) | Where a value is defined, and its number if it is a literal |
| [needs.lyr](needs.lyr) | The values that each block needs from above |
| [lasts.lyr](lasts.lyr) | The last use of each value in a block |
| [wishes.lyr](wishes.lyr) | Which values need a spot, live across a call or save a move |
| [spots.lyr](spots.lyr) | The choice |
| [witness.lyr](witness.lyr) | The check |
| [sizes.lyr](sizes.lyr) | How much of the stack a function needs |
| [calls_out.lyr](calls_out.lyr) | Which functions a function calls, which ones a signature stands for, and what it holds from the room then |
| [bound.lyr](bound.lyr) | How much of the stack a program needs |
| [jumps.lyr](jumps.lyr) | Branches to blocks and functions that may have no address yet |
| [nearby.lyr](nearby.lyr) | Which branches forward can be short |
| [links.lyr](links.lyr), [kinds.lyr](kinds.lyr) | Branches with a condition that do not get as far as a jump |
| [order.lyr](order.lyr) | The order of moves that happen at once |
| [moves.lyr](moves.lyr) | These moves as steps between registers and slots |
| [bring.lyr](bring.lyr) | Where an instruction finds its operands and leaves its result |
| [compute.lyr](compute.lyr) | Operations, conversions and comparisons |
| [widths.lyr](widths.lyr) | How many bytes an access takes |
| [actions.lyr](actions.lyr) | Memory, streams, checks and charges of a program |
| [ranges.lyr](ranges.lyr) | The [routines](#ranges-of-the-memory) for `copy` and `fill` of riscv64, loongarch64 and ppc64le |
| [lower.lyr](lower.lyr) | One function: its blocks, calls and edges |
| [turns.lyr](turns.lyr) | The functions of a module, as many as a run can pay for |
| [prices.lyr](prices.lyr), [allowance.lyr](allowance.lyr) | What the work costs, and what a run still has |
| [rest.lyr](rest.lyr) | What one run hands to the next one |
| [foreign.lyr](foreign.lyr) | What foreign code gets for each input of an import, and what has to hold for a range |
| [bridgeless.lyr](bridgeless.lyr) | The answers of a processor that cannot call an import yet |
| [floatless.lyr](floatless.lyr) | Those of one that cannot compute with floats |
| [referenceless.lyr](referenceless.lyr) | Those of one that cannot call through a reference yet |
| [linkless.lyr](linkless.lyr) | Those of one whose programs go to no linker |
| [floats.lyr](floats.lyr) | Operations on floats, for all processors with them but aarch64 and x86-64 |
| [limits.lyr](limits.lyr) | The floats right outside of the numbers that a word has |
| [frame.lyr](frame.lyr) | The part of the stack that a function uses |
| [streams.lyr](streams.lyr) | The buffers for input and output |
| [main.lyr](main.lyr) | The function that a program starts |
| [budget.lyr](budget.lyr) | The units of a program, and the line for one that has spent them |
| [texts.lyr](texts.lyr) | Bytes between the code |
| [whole.lyr](whole.lyr) | All code of a program |
