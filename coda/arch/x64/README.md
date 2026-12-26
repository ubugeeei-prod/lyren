# x86-64

This directory lowers a [module](../../graph/README.md) with a `main`. With the files for
[Linux](../../system/README.md#linux) that is a static program. The choice of registers and the witness are those of
[the machine path](../../machine/README.md).
[Each boot](#the-tools-of-a-boot) makes the filters of `lyr` this way.

```sh
for tool in lift:lift graph:optimize targets:x64_linux; do
  lyr build "//coda/$tool" --profile release
done
P=.work/release/coda
"$P+lift/lift" < tool.b0 > tool.json
{ echo all; cat tool.json; } | "$P+graph/optimize" | "$P+targets/x64_linux" > tool
chmod +x tool
```

A large tool needs [more than one request](../../graph/README.md#size-of-a-request) to
`optimize`.

A program reads its input, writes its output and
[ends](../../system/README.md#how-a-program-ends) as the interpreter says. Beside filters
the lifter takes [a process](../../lift/README.md#processes) that only writes to its
streams and ends with a status. It refuses one that uses any other call of the system.

## The tools of a boot

On Linux `./x boot` makes the compiler, the checkers, the formatters and all other
filters of the package with Coda, see [pack.lyr](../../../.x/pack.lyr). A first
compiler makes the three tools of Coda, and these make themselves again, because
Coda's code is several times as fast. They stay in the directory `coda` of the
install. If Coda refuses a filter, the boot takes the lowerer `filter` for it and says
so. Programs that call the system, such as `lyr` itself, have their own linker.

If a tool does something wrong, find out first whether Coda is the reason. This makes
all of them with `filter`:

```sh
LYREN_BOOT_DIRECT=1 ./x boot
```

Run the tool again. If it is right now, the fault is in the lifter, in a pass or in
this lowerer. The [comparison of both ways](../../../lyren/build/tests/README.md) can
narrow it down to an input.

| Answer of the lowerer | Meaning |
| --- | --- |
| `P...`, `G...` | The [refusal](../../graph/README.md#refusals) of the module |
| `W...` | The [witness](../../machine/README.md#witness) refused the spots |
| `unsupported exports` | The module has another export than `main`, or `main` has inputs or results |
| `unsupported size` | The code does not fit into its space, or a function passes more than 488 values |

## Programs of lyr build

`lyr build FILE` makes the program of a unit in the full dialect this way too, also when
the generator writes it, see [its programs](../../../lyren/generate/program.md#through-coda).

A profile with `optimize := true` and the backend `native` or `x64_linux ()` makes
its binaries this way. The profile `release` of this repository is one.

```sh
lyr build //tono:solver --profile release
```

[optimize.lyr](../../../lyren/build/optimize.lyr) runs the three tools of the
package. If one of them refuses the image, `lower` makes the program, and a line
says why. Here a list with 1,100 numbers needs more
[words of the stack](../../lift/README.md#answers) than the lifter follows:

```text
   Plain  //app:main  lift unsupported record 1273
   Built  /home/user/demo/.work/release/app/main  221763 bytes
```

With `lyr --ai` it is `{"plain":"lift unsupported record 1273"}`.

The program computes the same as one of `lower`, which calls the system for each
byte of output. Here the bytes wait until the program reads more input, ends or has
filled its buffer. So leave `optimize` out if another process has to follow the
progress of a long computation.

## Registers

| Registers | Use |
| --- | --- |
| rax, rcx, rdx, r8, r9, r10, rsi, rdi | Values, and the inputs and results of calls in this order. A call may change them all |
| rbx, rbp, r12, r13 | Values that live across a call. A function restores those that it uses |
| r11, xmm0, xmm1 | Free for the lowerer inside of one operation |
| r14, r15 | The room and the units that are left |

An operand can also be in its slot or, as a literal, in the instruction. So no
literal needs a register. The first operand becomes the result, so it moves there
first unless it is already in that place. A shift by a value needs cl and a division
rax and rdx. The lowerer puts them aside if the function has values in them.

A word divided by a literal needs neither. The upper half of a product of 64 bits is
[the quotient](quotients.lyr), and the rest is what so many times the literal leaves of
the word.

An i32 has zeros above it in every register and slot. So an operation that takes the
result of `extend_u` takes the word itself, see [zeros.lyr](zeros.lyr).

## Floats

A [float](../../graph/floats.md) is its bits, in a register or slot of the table above, and an
`f32` has zeros above it. So the choice of registers, moves, calls, frames and the
[bound of the stack](../../machine/README.md#the-bound-of-the-stack) are those of words, and
nothing on the way can change a bit of a NaN. An operation brings the bits into xmm0 and
xmm1, computes with scalar SSE2 and takes its result out again. That costs moves which a
choice of registers for floats could save.

- A program starts with `ldmxcsr`. It rounds to nearest, keeps subnormal numbers and faults
  at nothing, whatever the system had set. Linux gives this register back as it was. A
  [function of C](../../system/README.md#functions-of-c) runs with what its runtime had set.
- The processor hands on the bits of a NaN that goes in, and one that it makes has a sign.
  So a comparison of the result with itself follows, and a NaN becomes the one of the format.
- `ucomisd` calls two floats equal if one is a NaN. The predicates of `cmpsd` do not.
- `cvttsd2si` has one answer, the smallest number, for all that does not fit. So the
  conversions to words compare again before they trap.
- There is no conversion of an unsigned word of 64 bits. If its highest bit is set, half of
  the number is converted and doubled, with the lost bit kept for the rounding.

## References

A [reference](../../graph/references.md#on-a-processor) is an address of code, and `lea`
computes it from its own place. The call goes through the register or slot where the reference
lives, if that keeps it until then:

- An input that goes to a register can replace a reference in one of the first registers.
- The end of the frame comes before a `tail_ref`. It gives a register that lives across calls
  back to the caller, and the slots are gone.

In these cases [references.lyr](references.lyr) first writes the reference to the fixed place
of the [layout](layout.lyr) that `floats` use as well, and the call goes through that one. Nothing between the two uses it.

## Memory

The parts of a program have [fixed addresses](layout.lyr). Nothing is below the
stack, and nothing for 4 GiB behind the start of the memory unless the module asks
for it. So the code compares no address and no stack pointer. An access outside of
the memory faults, and [linux.lyr](linux.lyr) has a handler on a second stack that
ends the program as a trap. A fault below the stack means that it is full, which only a
module without a [room](../../system/README.md#linux) can reach. An
access at a literal address is decided when the program is lowered. An instruction holds an
address below 2^31, so a literal behind that goes through a register.

## Wide accesses and ranges

An access of two or eight bytes needs no aligned address. It faults like any other, also if
only its last byte is outside, and then no byte has changed. So a literal of 64 bits that
the instruction cannot hold goes through a register. Two stores of its halves could leave
the first one behind.

`copy` and `fill` have a [routine](ranges.lyr) each, which takes its operands from the same
three places as `send` and keeps all registers. It adds the count to each address in 64
bits and compares the ends with that of the memory. A range that is not inside is a trap
before the first byte changes. A handler could not do this, since the fault would come in
the middle. `copy` moves the last bytes first if the target starts inside of the source, so
the result is that of a snapshot. All other ranges use the string instructions of the
processor.

## Units

A program has 312,500,000 units for each page of memory, at least for 16 pages. To
pay for each `spend` costs a subtraction and a branch, so the code
[owes](debts.lyr) them for a while. The lowerer knows the debt of each place in the
code. It is paid before a call, a tail call, input and output, and on an edge to a
block that starts with another debt. A function may return with a debt that its
callers know. One with a [reference](#references) to it returns with none.

Nobody can see the difference. Output waits for the payment. A trap with an open
debt goes over a stub that pays first, and if the units are not there, the run had
ended before the trap. A function has room for the stubs of 64 debts behind its code. A
trap with a further one has its stub right behind the check, and the branch of a check
that holds leads over it. An access has no branch, so a table behind the code says
which debt holds from which address on, and the handler looks it up.

## Bytes for a stream

`send` and `stop` are rare, and each of them asks the system for something. So they have
one [routine](streams.lyr) each, which writes the output that waits first. `send` puts its
operands into [three fixed places](layout.lyr) and calls the routine, which keeps all
registers but the one for the answer. No value has to move for it. The routine compares
the end of the bytes with that of the memory, since the system would only say that an
address is bad.

## Streaks

To read or write a byte asks for units and looks at the buffer. Where a block moves
several bytes and only computes in between, its code is there [twice](streaks.lyr). The
[first one](bursts.lyr) pays for all of them and looks once whether the buffer has so many
bytes, or room for them. If one of the two is missing, it takes nothing and the second
one goes on byte by byte. So a program still ends at the same byte.

Four bytes `a + 256 * b + 65536 * c + 16777216 * d` come from the buffer as one word
there, and two as half of one. Four bytes that divisions take from a word go out as
that word. What nobody else needs is not computed. To take 16 bytes from the input
into the memory this way costs 44 instructions, and 184 without it.

## Room

The [room](../../graph/README.md#actions) that is left matters only to a function that
is called or returned to. So r14 [follows](rooms.lyr) `enter` and `leave` no earlier
than that. An `enter` compares, and only if the function has not yet asked for as many
bytes on the same path. A function that calls nothing never changes r14.

This takes for granted that every function gives back what it took. The programs of C0
do. For a module with another function r14 follows each `enter` and `leave`.

## Measurements

The same images through the lowerer of a build, which writes
[compact programs](../../../lyren/compiler/backends/native/README.md#compact-linux-programs),
and through Coda with the passes above. The times are the shortest of 31 runs on a
shared virtual machine, and the answers are the same byte for byte.

| Program and input | Instructions | With Coda | Time | With Coda |
| --- | ---: | ---: | ---: | ---: |
| C0 compiles itself | 102.0 M | 21.8 M | 7.8 ms | 3.0 ms |
| [Tono](../../../tono/README.md), 292 sessions of a client | 339.0 M | 69.2 M | 26.7 ms | 6.8 ms |
| Tono, goals with bounds | 28.2 M | 6.4 M | 2.5 ms | 1.0 ms |
| Tono, integers that wrap | 122.4 M | 25.0 M | 8.9 ms | 2.7 ms |

Since then streaks have saved C0 another 6 % of the instructions, and Tono 2 % to 6 %.

The code of C0 has 112 KB instead of 261 KB. About 12 % of its instructions still
charge units, and 6 % ask for room. Without any input it takes 0.1 ms to start and to
end.

## Files

[x64_linux.files](../../targets/x64_linux.files) lists the variants for tools that join
the files of the unit.

| File | Contents |
| --- | --- |
| [bank.lyr](bank.lyr) | Which registers there are, and what each is for |
| [forms.lyr](forms.lyr) | Operations that a power of two turns into another one |
| [encoder.lyr](encoder.lyr) | The instructions as bytes |
| [quotients.lyr](quotients.lyr) | Quotients of a word and a literal without a division |
| [branches.lyr](branches.lyr) | Branches, and how one gets its distance |
| [layout.lyr](layout.lyr) | How a program divides its memory |
| [debts.lyr](debts.lyr) | Units that the code has not paid yet |
| [rooms.lyr](rooms.lyr) | Room that the code has not subtracted yet |
| [frame.lyr](frame.lyr) | The part of the stack that a function uses |
| [values.lyr](values.lyr) | Where an instruction finds its operands |
| [zeros.lyr](zeros.lyr) | Operations that read a word where a longer one is asked for |
| [moves.lyr](moves.lyr) | Moves that happen at once |
| [compute.lyr](compute.lyr) | Operations and comparisons |
| [floats.lyr](floats.lyr) | The same for floats |
| [references.lyr](references.lyr) | The address of a function, and where a call through one finds it |
| [actions.lyr](actions.lyr) | Memory, streams, checks and charges |
| [streaks.lyr](streaks.lyr) | Several bytes in a row: which instructions belong together, and which of them are left out |
| [bursts.lyr](bursts.lyr) | The code for them |
| [lower.lyr](lower.lyr) | The functions: their blocks, calls and edges |
| [ranges.lyr](ranges.lyr) | The routines that copy and fill a range of the memory |
| [streams.lyr](streams.lyr) | The buffers for input and output, and what sends bytes and stops. As long as the buffer has a next byte or room for one, no call is needed, see [actions.lyr](actions.lyr) |
| [linux.lyr](linux.lyr) | What Linux has to know about the processor, and the handler for faults |
| [bridges.lyr](bridges.lyr), [services.lyr](services.lyr) | How a program calls an [import](../../system/README.md#imports), and what a service of the process does |
| [linked.lyr](linked.lyr) | How a program that a linker completes starts, calls a [function of C](../../system/README.md#functions-of-c) and ends |

[Suite 69](../../../tests/compiler/coda/linux/README.md) starts such programs and
compares them with the interpreter.
