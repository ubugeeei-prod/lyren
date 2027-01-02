# Programs of Coda on a board

Suite 81, [programs.lyr](programs.lyr), lowers modules to
[programs for a board](../../../../coda/system/README.md#a-board) and starts them on the
board `mps2-an385` with a [Cortex-M3](../../../../coda/arch/thumbv7m/README.md), as
`qemu-system-arm` has it. What they write and how they end has to be what the interpreter
says about the same module. CI runs it in the job `processors`.

Each module loses its words of 64 bits first, through the pass
[narrow](../../../../coda/graph/halves.md). It runs these modules:

- The [runs of suite 51](../graph/runs.md) that end with a result or a trap, as they
  are and after all passes. [wrap.lyr](../machine/wrap.lyr) gives each module a `main`. The
  runs with wide accesses, `copy` and `fill` are among them, and so are those of
  [data.txt](../graph/data.txt), whose modules have
  [start data](../../../../coda/system/README.md#start-data).
- All rows of [numbers.json](../graph/numbers.json) in one program, which finds a wrong one
  itself.
- The [programs of the lifter](../lift/README.md), from C0 over the passes.
- Modules of [grow.lyr](../graph/README.md#generated-modules), 20 of the kind `values` and
  20 of the kind `crowded`, which has many values in slots.

## Check the lane assignment

Each lane keeps [fixed modules](../graph/modules.lyr) in its own directory.
[Groups](../suite.lyr) of eight adjacent rows share that directory. Grouping
starts again at row zero of each pure table, the joined action requests and
the joined flat requests. Keep the child and both comparisons for every
applicable request.

Sum the eight `request rows visited` counts in the log of suite 81. Compare
with the total from the repository root, including rows that
[wrap_line](../wrapped.lyr) visits but cannot turn into a program.

```bash
cd tests/compiler/coda/graph
wc -l runs.txt arithmetic.txt machine_forms.txt actions.txt remaining_actions.txt \
  access_actions.txt loop_actions.txt slot_actions.txt field_actions.txt copies.txt flat.txt rewrites.txt
```

At `72e04c9a83` the total was 5,066. For each of the 4,992 requests that
reached the wrapper, compare `program.cw` with the same row in a run with
group size one. Count each fixed module once per lane across the four tables.
The two schedules needed 855 and 1,722 preparations respectively. This counts
work before lowering and emulation.

The [Linux run](https://github.com/lyren-lang/lyren/actions/runs/52569349021/job/162657029713)
visited 648, 643, 636, 632, 632, 632, 624 and 619 rows in lane order. These
counts include the short groups at the ends of the tables. Suite 81 passed in
62,634 ms. Compare the other emulated suites in the same job before attributing
a change in total time to the board.

## Input and output

A board gives a program no input and takes no output, so the lowerer refuses a module that
asks for one. This suite makes a second lowerer out of the first one, with the two
routines of [mailbox.lyr](mailbox.lyr). They take the input from the first half MiB of the
memory of the board and leave the output there. The rest of the lowerer is the same, but
for the numbers that say where the memory starts and how large it is.

That memory is a file for the emulator. The suite writes the input into it, starts the
program and looks at the word that [says how the run stands](../../../../coda/system/README.md#a-board).
The suite polls only that word, just past the requested stack. A program
waits after writing its end word, so the suite can then read the output length
at byte 8 and exactly that many bytes at 131072 on the same descriptor.
It checks the length against the range through the end word before allocating.
With the usual stack and 17 bytes of output, the reads after polling take
21 bytes instead of 589,828. Every run still starts with all 16 MiB initialized.

To check the reader separately, give `wait_for_end` a directory containing a
file named `memory` and the offset 589824 for a 64 KiB stack. Use little-endian
words. Set the length to 1, the end word to 1 and the output to `A`. Change
the output to `B` before setting the end word to 3. Expect `B` and `trap`.
A file missing the last byte of the word must fail with `short board memory`.
With a complete word, a length of 458757 must fail with `long board output`.

For [#5437](https://github.com/lyren-lang/lyren/issues/5437), the suite waits
in [host_poll](../../../../lyren/compiler/backends/native/poll_process.lyr) with
no descriptors. Starting a sleep process for every check also made the eight
lanes compete to start thousands of extra processes. The first 50 ms use steps
of 2 ms, then the steps take 10 ms. The small board below keeps 10 ms between
monitor requests. Both allow a minute of waits and report the emulator log
on timeout. To time the whole suite, compare the line `Passed  suite 81`
in runs of `processors` that also ran the other suites.

An emulator starts with empty registers and an empty memory, and a real board does not. So
a program fills its registers with garbage first. Each lane writes all 16 MiB of
its own memory file before each run, including the garbage outside the input.
The lane waits for the previous emulator to exit, so it can overwrite the pages
in place. It truncates only a longer file.

## Tables

[programs.txt](programs.txt) states ends that the interpreter does not know. Its lines end
a budget exactly or one unit too early, fill the stack, and use many pages. Its modules
are those of [the same table for Linux](../linux/README.md).

```text
NAME | MODULE | REQUEST | END
```

[refused.txt](refused.txt) has modules that the lowerer refuses, and the line that says
why. A request of a system is refused by its name, and so is a module that does not fit
the board. The lowerer is the one without a mailbox, `plain`, or one for a small board,
`small`. With `direct` a module goes to `plain` with its words of 64 bits, and with `narrow`
that pass is the tool that refuses it. The module `devices EDIT` is the text of the
[devices](#devices) with the change `OLD => NEW`.

```text
NAME | MODULE | REQUEST | LOWERER | LINE
```

[sizes.txt](sizes.txt) and [sizes_refused.txt](sizes_refused.txt) ask for a
[size of the stack](../../../../coda/machine/README.md#the-size-of-the-stack), as the
[tables of the same names](../machine/README.md#programs) for a system do. The word that says how
the run stands is behind that stack then.

```text
NAME | MODULE | STACK | REQUEST | END
```

[wrong.txt](wrong.txt) puts a mistake into the lowerer. The program has to write something
else then or end in another way. The first OLD in the joined source becomes NEW, so `|`
cannot be part of it.

```text
NAME | OLD => NEW | MODULE | REQUEST
```

## Devices

[devices.lyr](devices.lyr) runs the functions of [devices.coda](text/devices.coda), whose
mappings have registers of devices that the emulator has: a timer, a serial port, the lights
of the board and the number that says which board it is. QEMU can write a line for each
access that reaches a device, with the address, the size and the value. So the emulator is the
witness here and not the program.

```text
NAME | REQUEST | ANSWER
```

In [devices.txt](devices.txt) ANSWER is the end of the run and then each access, as the
[interpreter](../../../../coda/graph/wire.md#in-the-interpreter) writes them. The board has to
do exactly that, before the passes and behind them. Then the interpreter gets the bytes of this
line as its replies and has to give the same answer. A single `spent` line with a decimal
count may follow the answer. A missing answer fails even when a cost is present.

Two mappings have addresses without a device. The emulator has no line for an access there, so
the suite looks for the address in the register where the processor says why it stopped.

[wrong_devices.txt](wrong_devices.txt) puts mistakes into the accesses, as `NAME | OLD => NEW |
REQUEST`. The accesses, the end or the output have to change.

The emulator makes each access at once, and a store never waits in a buffer. So no run here
shows that a [barrier](../../../../coda/arch/thumbv7m/README.md#devices) is missing or what the
buffer would do. The suite looks for both in another way: each access in the code has to
stand between two `dmb`, and the program has to set the register for the buffer.

To see the accesses of one program, with `program.elf` from the
[processor](../../../../coda/arch/thumbv7m/README.md#programs):

```sh
qemu-system-arm -M mps2-an385 -display none -kernel program.elf \
  -trace 'memory_region_ops_*'
```

## A full stack

On `mps2-an385` QEMU lets a program write below the memory without a fault, so an overflow
that nobody looks for would stay unseen. The board `stm32vldiscovery` faults there. The
suite makes a lowerer for it, and a program that calls itself too often ends with the word
for a full stack. Then it makes one that does not look for room, and the same program ends
with the word for a fault.

The memory of this board is not a file. The suite asks the emulator for the word.
