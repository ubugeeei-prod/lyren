# aarch64

This directory writes the code for aarch64. With the files for
[macOS](../../system/README.md#macos) that is an [object file](#object-file) with functions
that C can call, or a whole [program](#programs). The [shared part](../../machine/README.md) chooses where the
values live and checks the choice. The boot of a Mac makes the
[filters of the workspace](../../../lyren/build/native_darwin.md#filters-through-coda)
with it.

## Registers

| Registers | Use |
| --- | --- |
| x0 to x14 | Values, and the inputs and results of calls. A call may change them all |
| x19 to x25 | Values that live across a call. A function restores those that it uses |
| Slots | Values that found no register |
| x15 to x17 | Free for the lowerer inside of one operation or move |
| x26 to x28 | The room, the units and the memory of a [program](#programs) |
| x18 | The system owns it |
| x29, x30, sp | Frames and return addresses |

## Encoder

[encoder.lyr](encoder.lyr) has one function for each form of an instruction that
the lowerer writes, and [branches.lyr](branches.lyr) has the branches. A literal
takes one to four instructions. The
[suite](../../../tests/compiler/coda/machine/README.md#instructions) compares the
words with those of an assembler, which takes no part in a build.

## Operations

[forms.lyr](forms.lyr) says which literal an instruction can hold. A division by
zero is a trap in Coda and zero on this processor, so there is a test in front of it.
It is left out only for a literal other than zero. An operation without a use
has no code, except for the test of a division.

An i32 in a register has zeros above it. An instruction that writes 32 bits
clears the rest, so `extend_u` only needs a move, and none if both values share
a register.

## Floats

A [float](../../graph/floats.md) is its bits, in a register or slot for words, and an `f32`
has zeros above it. So the choice of registers, moves, calls and frames are those of words,
and nothing on the way can change a bit of a NaN. An operation brings the bits into d0 and
d1, computes there and takes its result out again. No register for floats that a caller
keeps is changed. That costs moves which a choice of registers for floats could save.

- `fpcr` says how the processor rounds, whether it keeps subnormal numbers and whether an
  operation may fault. A program for Linux sets it to zero where it starts. For macOS an
  entry and a program keep the one of their caller in their [frame](frame.lyr) and give it
  back. A function of the system runs with that one too.
- The processor hands on the bits of a NaN that goes in. So a comparison of the result with
  itself follows, and a NaN becomes the one of the format.
- `fcvtzu` and `fcvtzs` take the nearest word if the float has none. So the number without
  its fraction is compared with both ends of the word before, and a NaN is not below the
  upper one.

## References

A [reference](../../graph/references.md#on-a-processor) is an address of code. `adr` computes
it from its own place and gets 1 MiB far. A program can be longer, and a function further
down has no place yet when its reference is written. So `adr` names the function only if that
stands near enough above. For any other one it names a jump two instructions behind itself,
which gets 128 MiB far:

```text
adr x3, .+8
b   .+8
b   FUNCTION
```

A call brings the reference into x15 before the inputs move, and `blr` or `br` takes it from
there. Neither these moves nor the end of the frame uses that register.

## Calls and frames

The first 15 inputs and results stand in x0, x1 and so on. The others go
through words above the [frame of the entry](frame.lyr), which every function
finds with x29. The caller fills them right before it jumps, and the function
empties them first. So one place serves all functions, and a tail call needs no
deeper stack. A module without such values has no such words. This convention is
private to Coda. A tail call takes down the frame and jumps.

A [frame](frame.lyr) has the return address and the registers that the function
restores, then the slots above them. A function that calls nothing and has all
values in x0 to x14 has no frame. The stack pointer stays a multiple of 16.

An exported function has an [entry](entry.lyr) with the type
`uint32_t name(const uint64_t *inputs, uint64_t *results)`.

| Answer | Meaning |
| --- | --- |
| 0 | The function returned, and its results are written with zeros above an i32 or an f32. A [float](#floats) is its bits |
| 1 | The function reached a trap |
| 2 | A call found no room, since the stack may grow by 256 KiB. The interpreter calls this `inconclusive room`, not a trap |

The entry keeps x29 on its own frame. So a trap can leave from any depth by
moving x29 to the stack pointer.

## Object file

[object.lyr](../../system/macos/object.lyr) puts the header of a Mach-O file in front of the code
and a symbol for each export behind it. A linker for macOS 13 or later takes
it, and a C program can call the exports.

[exports_main.lyr](../../targets/exports_main.lyr) is the program that reads a module and writes
the file. Its target is `//coda/targets:exports`. On a Mac with Apple silicon, build it
with the tools of `./x boot`:

```sh
lyr build //coda/targets:exports --profile dev
tools=$(dirname "$(cat .work/boot-path)")/workspace-tools
P=.work/dev/coda+targets
"$tools/darwin_arm64" < "$P/exports.b0" > "$P/exports.o"
cc "$P/exports.o" -o "$P/exports"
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
[spots](../../machine/README.md#print-the-spots), with an object file in the place of the
lines. `unsupported instruction` means that the module has an
[action](../../graph/README.md#actions), since C brings no memory, streams or units for it,
or an [atomic form](../../graph/atomics.md). The file is written last, so a refused module
leaves no part of one.

## Programs

[program_main.lyr](../../targets/program_main.lyr) makes a program of a module that has one
export, `main` without inputs and results. Its target is `//coda/targets:aarch64_macos`. Build
it like the tool above, then turn an [example](../../examples/reverse.json) into a
program that writes its input backwards.

```sh
"$P/aarch64_macos" < coda/examples/reverse.json > "$P/reverse.o"
cc "$P/reverse.o" -o "$P/reverse"
printf 'hello, world' | "$P/reverse"
```

The answers of the tool are those of `//coda/targets:exports`, with two differences.
`unsupported exports` means that `main` is not the only export or has an input
or a result. A module that is too much for one run gives a
[rest](../../machine/README.md#several-runs) for the next one.

A program ends with a [status and a line](../../system/README.md#how-a-program-ends).

A `lyr build` profile with `optimize := true` and backend `native` (on macOS)
or `aarch64_macos` sends the C0 image through `lift`, `optimize`, and
`aarch64_macos` in [optimize.lyr](../../../lyren/build/optimize.lyr), falling back
to `darwin_arm64` if any step refuses the image, matching
[Linux builds](../x64/README.md#programs-of-lyr-build).

### For Linux

`//coda/targets:aarch64_linux` writes a program that needs no linker and no library:

```sh
lyr build //coda/targets:aarch64_linux --profile dev
"$P/aarch64_linux" < coda/examples/reverse.json > "$P/reverse"
chmod +x "$P/reverse"
```

[linux.lyr](linux.lyr) has the steps that only Linux needs, and
[layout.lyr](layout.lyr) the fixed addresses of the parts below. The functions have the
same code as for macOS.

### Memory and streams

A program has one region of zeros. It has 8 MiB for the stack, then 64 KiB with the
buffers, then the pages of the module. x28 holds the place where these pages begin. On
macOS [start.lyr](../../system/macos/start.lyr) asks the system for the region. For Linux
it is a part of the file, and it has 64 KiB more for the frame that x29 stands on. The
size of its stack can [come from the charges](../../system/README.md#linux).

[access.lyr](access.lyr) compares each address with the size of the memory
before it loads or stores. A word adds 3 to the address first, in 64 bits, so
the sum cannot start again at zero. The instruction holds the size of up to 255
pages. For a larger memory the size is in x17, less 3 for a word. An address that
is a literal is compared when the code is written. A `check` right behind its comparison only needs the
flags.

[streams.lyr](streams.lyr) has a routine that takes one byte of the input and
one that gives a byte to the output. Each has a buffer of 16 KiB. The routines
change no other register than x15 to x17, so a value can stay in x0 to x14. The
output goes out before the program waits for more input, and at the end. An
input that has ended is not asked again.

### Wide accesses and ranges

[access.lyr](access.lyr) has the accesses of two and eight bytes as well. They add 1 and 7 to
the address before the comparison, and need no aligned address.

`copy` and `fill` have a [routine](ranges.lyr) each. It takes its operands in x15 to x17 and
changes no other register, so no value has to move. The routine compares the ends of all
ranges in 64 bits before it writes the first byte. Then it goes on in words of eight bytes,
and at the end in single ones. `copy` starts with the last bytes if the target starts
inside of the source, so the result is that of a snapshot.

### Units and room

The units are in x27 and the room is in x26. `spend` and `enter` subtract and
leave if there was not enough, which takes two instructions. `leave` takes one.
No pass joins or drops them yet, and [they cost much](#what-the-charges-cost).

## Measurement

All numbers are medians of runs in turn on an Apple M5 Pro on 25 December 2026,
while other work kept the load between 65 and 88. The programs that a table
compares wrote the same bytes and ended with the same status. "Today" is the time
before the boot of a Mac made any tool with Coda.

### Whole programs

C0 made images of five tools. The [lifter](../../lift/README.md) read them, the
[passes](../../graph/README.md#optimize-a-module) `ranges share inputs line inline
ranges share inputs line uncalled dead` changed the modules, and
`//coda/targets:aarch64_macos` lowered them. These programs keep all units, the room and every
check that `ranges` cannot decide. The other programs come from the same images
over the [lowerer of today](../../../lyren/compiler/backends/native/darwin_arm64.md).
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
0.66 s and `//coda/targets:aarch64_macos` 0.19 s, where the lowerer of today needs 0.03 s.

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
[joins charges](../../.x/spec/semantics.md#charges) yet. The comparison with the
limit of the stack, which each call makes, costs at most 2 %.

The last two columns are Apple clang 17 at `-O2` on the same modules as C, with
the same checks of addresses. In the first of them the units and the room stand
in fixed registers as here. clang is ahead without the charges, and
[facts about addresses](../../optimizations/facts.md) should close a part of that.

### One function

C0 stores a number as four bytes with a function `save`. When it compiles the
checker of the next dialect, 128,603 bytes of source, a profile counts 418,813
calls and a third of all instructions there.

[save.json](../../examples/save.json) is this function in Wire v1, written by hand
with every check of the source. Coda had no memory then, so it returns the four
places and the four bytes. The lowerer makes 34 instructions of it, and the
[passes](../../graph/README.md#optimize-a-module) change none of them.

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

## Files

The programs for this processor are in [targets](../../targets/README.md#programs).

| File | Contents |
| --- | --- |
| [bank.lyr](bank.lyr) | Which registers there are, and what each is for |
| [branches.lyr](branches.lyr) | Branches, and how one gets its distance |
| [forms.lyr](forms.lyr) | Which literals an instruction can hold, and switches on flags |
| [encoder.lyr](encoder.lyr) | The instructions as numbers |
| [steps.lyr](steps.lyr) | One step of a value between registers, slots and literals |
| [frame.lyr](frame.lyr) | The part of the stack that a function uses |
| [operations.lyr](operations.lyr) | Operations, conversions and comparisons on registers |
| [floats.lyr](floats.lyr) | Operations on floats |
| [references.lyr](references.lyr) | The address of a function, and a call and a jump to one |
| [access.lyr](access.lyr) | Loads and stores, and the test of an address |
| [charges.lyr](charges.lyr) | Units and room |
| [lower.lyr](lower.lyr) | The names of the [shared lowerer](../../machine/README.md#registers-only) |
| [streams.lyr](streams.lyr) | The buffers for input and output |
| [ranges.lyr](ranges.lyr) | The routines that copy and fill a range of the memory |
| [start_data.lyr](start_data.lyr) | The loop that copies the [start data](../../system/README.md#start-data) into the memory |
| [macos.lyr](macos.lyr) | What an object file for macOS says about the processor |
| [bridges.lyr](bridges.lyr), [services.lyr](services.lyr) | How a program for Linux calls an [import](../../system/README.md#imports), and what a service of the process does |
| [adapters.lyr](adapters.lyr) | How a program for macOS calls a [function of C](../../system/README.md#functions-of-c) |
| [handed.lyr](handed.lyr) | What both do before the call: the tests of the ranges, and the inputs as foreign code gets them |
| [linked.lyr](linked.lyr) | A program for Linux on this processor goes to no linker yet |
| [entry.lyr](entry.lyr) | The entries of exported functions and the ways out |
| [exports.lyr](exports.lyr) | All code of a module for C |
