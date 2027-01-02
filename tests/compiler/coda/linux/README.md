# Programs of Coda on Linux

[programs.lyr](programs.lyr) lowers modules to
[programs for Linux](../../../../coda/system/README.md#linux) and starts them. What they
write and how they end has to be what the interpreter says about the same module. There
is one suite for each target. One with registers for vectors has a second suite for these
and for AVX2, which take about as long as all other runs.

| Suite | Target | Mistakes | Where CI runs it |
| --- | --- | --- | --- |
| 69 | [x64_linux](x64_linux.lyr) | [Table](x64_linux.wrong.txt) | In the job `native` |
| 87 | The vectors of [x64_linux](x64_linux.lyr) | [Table](x64_linux.features.wrong.txt) | In the job `native` |
| 74 | [aarch64_linux](aarch64_linux.lyr) | [Table](aarch64_linux.wrong.txt) | In the job `processors`, with QEMU |
| 88 | The vectors of [aarch64_linux](aarch64_linux.lyr) | None | In the job `processors`, with QEMU |
| 76 | [riscv64_linux](riscv64_linux.lyr) | [Table](riscv64_linux.wrong.txt) | In the job `processors`, with QEMU |
| 77 | [loongarch64_linux](loongarch64_linux.lyr) | [Table](loongarch64_linux.wrong.txt) | In the job `processors`, with QEMU |
| 78 | [s390x_linux](s390x_linux.lyr) | [Table](s390x_linux.wrong.txt) | In the job `processors`, with QEMU |
| 79 | [ppc64le_linux](ppc64le_linux.lyr) | [Table](ppc64le_linux.wrong.txt) | In the job `processors`, with QEMU |

[running.lyr](running.lyr) knows how a program starts here and what Linux says about its end.
[Windows](../windows/README.md) has the same programs and another such file.

[deferred_index.coda](../graph/modules/deferred_index.coda) tests both ways
through a forward branch after a scaled load. On x86-64, adding 1 or 2
between the branch and its target gives displacements of 127 or 128 bytes.
The longer one needs a retry. For input B, the load at 66 × 4 yields `*`.
Leaving the address marked as deferred across the retry scales the index
twice and reads 64 at 1056, producing `BB` in the altered lowerer.

In [early_saves.coda](../graph/modules/early_saves.coda) the short ways of four functions
need one or two registers that a call keeps, and the others all of them and slots. The rest of
the [frame](../../../../coda/arch/x64/README.md#room) opens in a block (`probe`), on an edge that fills
its registers and in front of a call of itself (`again`), on two edges into a loop (`joined`)
and behind a loop (`around`). `kept` has values in all these registers while it calls them
both ways. A lowerer that does not count the register of a short way leaves it changed
there, so the sum is wrong and `checks` traps.

The file of a target also says what starts a program. For another processor that is
QEMU from the package `qemu-user-static` of Debian or Ubuntu, with the program as its
argument. The suite finds QEMU on the
[runner's search path](../../native/README.md#programs-by-name) before starting it.
The guest does not inherit that PATH.

Each runs these modules:

- The [runs of suite 51](../graph/runs.md) that end with a result or a trap,
  as they are and after all passes. [wrap.lyr](../machine/wrap.lyr) gives each
  module a `main`.
- The runs of [sends.txt](../graph/runs.md), if the target has `send` and `stop`.
- The [programs of the lifter](../lift/README.md), from C0 over the passes.
- Modules of [grow.lyr](../graph/README.md#generated-modules), 40 of the kind
  `values` and 40 of the kind `crowded`, which has many values in slots.

Every module also goes through the lowerer [in turns](../machine/README.md#programs), which
has to give the same program.

[bound.txt](bound.txt) has runs of [a program](bound/streams.lyr) of C0 that asks the system
itself. It goes over the [imports of the lifter](../../../../coda/lift/README.md#processes), with
units and without, on x86-64 and on [Windows](../windows/README.md).
[streams.txt](streams.txt) has what Linux answers to a `send` without a stream.
[programs.txt](programs.txt) states what the interpreter does not say: the exit
status and the line on stderr. Its lines end a budget exactly or one unit too
early, fill the stack, and use all pages. Those with the module
[owing](../graph/modules/owing.coda) run out of units while the code still
[owes](../../../../coda/arch/x64/README.md#units) some, right before a check, an access or
a tail call that would trap or go on. The module [filled](../graph/modules/filled.coda)
fills the buffer of the output more than once, and
[copied](../graph/modules/copied.coda) that of the input. The line has `A times 300000`
for a long input or output of one byte. The module [edges](../graph/modules/edges.coda)
writes a word and reads its bytes, and divides the smallest numbers by -1. The module
[streaks](../graph/modules/streaks.coda) moves [several bytes at
once](../../../../coda/arch/x64/README.md#streaks) until the units end between two of them, and
goes over the ends of both buffers. Its last functions stand far enough from the
x86-64 handler for a short branch to reach only an earlier branch to it. `short`
runs out there before writing C. `even` pays and finishes with AB. In `padded`
the first payment after the call is already too much. Redirecting the jump
in front of the function to a trap loses the message about the empty budget.
The [mistake table](x64_linux.wrong.txt) replaces the first matching
bytes on one line. Backslashes are literal. Include the binding in
`zero_flag_behind_streak` so the edit skips the shift group in
[fused.lyr](../../../../coda/arch/x64/fused.lyr) and reaches
[bursts.lyr](../../../../coda/arch/x64/bursts.lyr). In the same file,
`shift_between_two_bytes` edits the first range update in the fast path.
In [payments](../graph/modules/payments.coda) the last payment reaches the
handler through four earlier conditional branches and a jump in the padding.
`even` has exactly enough for Y. `last` spends one unit before the call, so
the output must end at X.

[updated](../graph/modules/updated.coda) reads words, changes them and writes them
back, which x86-64 [can do in one instruction](../../../../coda/arch/x64/README.md#updates-in-place).
Others need two: the result goes to another place or only half of it is written, somebody
reads the word or the result again, or the word is what a difference takes away. In
`behind` the value after the sum gets the register of the other operand. An update just
outside the memory has to trap before the output.
In [update_counts](../graph/modules/update_counts.coda) a shift by a variable stands between
the two accesses while `rcx` has something that the update needs.
In [made_from_result](../graph/modules/made_from_result.coda) a difference takes the register
of the word that it takes away, and its left side has no register but is that word plus a number.
`counts`, `asks` and `one` end with a question about the word that was just written, and
`passed` also hands it to a block. In [read_parts](../graph/modules/read_parts.coda) only
[parts of words](../../../../coda/arch/x64/README.md#parts-of-words) have a reader. `first`
and `sum` read the lowest bytes of a word that is partly outside, and `around` the last
byte of one that ends at 2^32. All three have to trap.

[extracted](../graph/modules/extracted.coda) takes bytes and halfwords at offsets
0, 1, 3 and 6. The high bit of each field is set, so a sign extension changes
the answer. Other runs keep a second use of the word or its shift, or shift by a
variable count or by 12 bits. The word starting at 65,535 must trap even for
its low byte. In `scaled`, −4 + 3 × 4 wraps to 8 and reads the high byte at
11. But the word at −3 must trap even though adding 3 in 32 bits gives 0.
In [wide_6gib](wide_6gib.coda), `guard_low` checks that the starting address
is below 6 GiB. Only the access can catch a word that extends past that end.

In [shared_extract](../graph/modules/shared_extract.coda) a worker gives the
caller two words. The atomic read must still trap on an unaligned address.

A module `limit EDIT` comes from
[limits.lyr](../graph/limits.lyr). It is large in one way, and a lowerer has to come to its end
within its own budget. The largest one, `tests_many`, takes several runs and shows whether
the [prices](../../../../coda/machine/README.md#prices) are still high enough.
Its 61,500 tests also have to fit the first run's module and group costs.
Charging for a second walk over the blocks refused this program on x86-64
before it could write any code, as for the optimized `lsp_check` in
[#9359](https://github.com/lyren-lang/lyren/issues/9359). In
`far_across` functions call others that are more than 1 MiB away on riscv64. Another
program writes to a pipe that nobody reads.

Suite 69 also gives [literals.lyr](../wire/literals.lyr) the request `s50000`
and [wraps](../machine/wrap.lyr) the result with `1 f0 0`. The x86-64 lowerer
used to run out of fuel while writing the program
([#4066](https://github.com/lyren-lang/lyren/issues/4066)). It now finds the
end of each [streak](../../../../coda/arch/x64/README.md#streaks) once and counts
values and instructions while measuring its cost. The test lets the lowerer
choose its turns. Only `f0` runs, so the output must be the low bytes of 1 through 4,096.

All six suites also lower [live_sums.lyr](../graph/live_sums.lyr) with the
usual budget. Each of 60 functions checks ten groups of 100
sums. All sums in a group are live before the first xor.
Once all 128 slots for moving a word out of a register have been used,
[the allocator](../../../../coda/machine/spots.lyr) used to search the registers
and those slots again for each spill. That exhausted the lowerer in the other
case of [#4066](https://github.com/lyren-lang/lyren/issues/4066). Only
`f0` runs. The xor of 1 through 100 is 100, so every check must pass and the
program must return without writing anything.

[ways_back.lyr](../graph/ways_back.lyr) writes ten functions whose loops have 900
ways back each. A lowerer that repeats the test of a loop at a way back also
repeats the 112 moves of the way out. Then the code has no room, and the RISC-V
lowerer runs out of fuel. So a test with more than
[eight moves](../../../../coda/machine/README.md) behind it stays where it is.
The final loop has 256 literals before its test, which hands them on to two blocks. No
more can stand there in Wire v2. Looking at all of them at each jump would take 230,000
visits.

Two modules are about the [bound of the stack](../../../../coda/machine/README.md#the-bound-of-the-stack).
[wide](../graph/modules/wide.coda) nests as many calls as its room admits, which take more
than 8 MiB, and then one more. [nested](../graph/modules/nested.coda) goes round with tail
calls that hold no charge. [unbounded.txt](unbounded.txt) has the requests to both that no
lowerer may make a program of, and the line that says why:

```text
NAME | MODULE | REQUEST | LINE
```

The programs of [sizes.txt](../machine/README.md#programs) get a stack of another size.

[sends.txt](sends.txt) has the same form as programs.txt. Its programs send bytes to a
stream that does not exist, to stderr and between other output, and end with each kind of
status. Every Linux target runs them. One of them loses its pipe, and the signal has to end
it. A target without `send` and `stop` has to [refuse](../machine/README.md) the module.

The file of a target says whether it `computes` with
[floats](../../../../coda/graph/floats.md). A target that does not has to refuse the programs
of [floatless.txt](floatless.txt). Its lines `NAME | OLD => NEW | MODULE | REQUEST | LINE` change
a program so that it has what the lowerer does not know, and LINE is the answer. No target is without them so far. One
that does runs

- the [runs of floats.txt](../graph/runs.md),
- all rows of [floats.json and conversions.json](../graph/runs.md), as
  [float_rows.lyr](../graph/float_rows.lyr) writes them into a program, before and after all
  passes. The program compares the results itself, and is started once more for each row that
  has to trap,
- 40 modules of grow.lyr of the kind `real`,
- the lines of [floats.txt](floats.txt) here, in the form of programs.txt, which are about
  rounding, NaNs, the ends of the conversions and units that are missing right before one.
  [float_operands](../graph/modules/float_operands.coda) checks which operand can come
  from memory, including repeated uses, a later read of the word or float, and a load that
  has to trap even though the float comes from a different word.

The file also says whether the target knows
[references](../../../../coda/graph/references.md#on-a-processor), in `refers`. One that does
not has to refuse the programs of [referenceless.txt](referenceless.txt). One that does runs the
[runs of references.txt](../graph/runs.md) and the lines of
[references.txt](references.txt) here, in the form of programs.txt. In these the units end
around a call through a reference, inputs move over the reference, and the
[room](../../../../coda/graph/README.md#actions) admits as many calls as it can and then one
more. It has to refuse the requests of [unbounded_references.txt](unbounded_references.txt),
whose form is that of unbounded.txt.

`has_vectors` says whether the target has registers for
[vectors](../../../../coda/graph/vectors.md). One without them has to refuse the programs of
[vectorless.txt](vectorless.txt), whose form is that of floatless.txt. One that has them runs
in its second suite, for which [vectors.lyr](vectors.lyr) sets `only_vectors`:

- the [runs of vectors.txt](../graph/runs.md), which have each operation in each shape,
- 40 modules of grow.lyr of the kind `lanes`, where vectors, floats and words live side by
  side, also over calls, edges and in slots,
- the lines of [vectors.txt](vectors.txt) here, in the form of programs.txt. They call the
  modules [packed_lanes](../graph/modules/packed_lanes.coda) and
  [vectors_behind](../graph/modules/vectors_behind.coda). The second one has a literal in each
  place where an operation on vectors can read one, also on both sides, and `most` has more
  of them than x86-64 keeps [behind a function](../../../../coda/arch/x64/README.md#large-literals).

In `floats`, keep the first lane of the addition literal one step above
`1.5`. The sum still rounds to `3`, but the literal gets its own place after
the two doubles. With the AVX2 mistake `literal_for_one_half`, the comparison
reads one byte too far. Its last byte then comes from the addition literal
instead of padding or the next function.

[reversed_groups](../graph/modules/reversed_groups.coda) checks byte and halfword
reversals within words and a four-word reversal. Changing the last index to read
the other input must change only the last output byte. The `tables` entry
checks the same permutation from either input, mixed indices into equal
operands, and a final byte from the other table. The `neighbors` entry keeps
three inputs live for a mixed lookup in both orders, a pair separated by a
live vector and a mask containing pairs of zero indices. The `twice` entry
keeps both vectors live across calls. Alternating indices reverse adjacent
bytes of one input or mix the two. Doubling a vector and subtracting its
original checks a repeated operand in arithmetic as well. The `rotations`
entry wraps within each input, then changes only the source of the last
byte of a word rotation. The `repeated` entry duplicates adjacent words,
repeats the odd words of the right input, then duplicates odd words in
place. Its last shuffle takes only its last byte from the other input.
The `updates` entry copies the second word over the first, then swaps
the same pair in a fresh vector. In the last example a word of the
right input is still needed after the left input replaces it.
The `triples` entry puts a distinct word in each of the four positions
among three copies of another word. It also changes just the last byte
of one repeated word and uses a single input for the final shuffle.
The `windows` entry replaces one word of a consecutive run, first across
the two inputs in either order and then within one input. The last two
shuffles differ only in the final byte.

In [turned_lanes](../graph/modules/turned_lanes.coda) `reversed` turns the bytes around in
lanes of 16, 32, 64 and 128 bits, and `halves` also moves lanes between the two halves.
Each shuffle of `others` misses such an order by little: a pair comes from the other input,
one lane from the other half, one pair keeps its order, or the last byte is another one.
The first two entries in this module also run through [features.txt](features.txt).
Give that table the plain module. [needing.lyr](../graph/needing.lyr) adds
`!need(x64.avx2)` to its second copy of every function. A function that already
has it would get two such clauses and fail assembly before either path runs.

[long_lanes](../graph/modules/long_lanes.coda) multiplies and compares lanes of 64 bits whose
halves are at their ends, where a carry, a sign or an upper half that is left out shows.
The table for AVX2 takes this module, too.
In [pairs_over_call](../graph/modules/pairs_over_call.coda) the caller clears the upper
halves before calling a function that touches no wide register. In `pairs` both pairs
live across the call. In `upper` only the upper sum survives and the lower sum has no
uses at all. Neither pair can stay in a `ymm` register across the call.
In [pair_upper](../graph/modules/pair_upper.coda) only the upper input survives.
The lower input still decides the spot for both halves and must see this restriction.

[loose_bytes](../graph/modules/loose_bytes.coda) has orders that need single bytes, pairs and
runs of eight. In [bytes_in_turns](../graph/modules/bytes_in_turns.coda) `bytes` and `pairs` take
the halves of two vectors in turns, and `seconds` every second byte, in both orders of the
vectors and with one vector twice. Each shuffle of `others` misses such an order by little.

Every target runs [features.txt](../graph/runs.md), whose functions
[need AVX2](../../../../coda/graph/features.md) behind a test. `asks` says whether the
programs of a target ask their processor. Then `/proc/cpuinfo` says which way they have to
take, and [features.lyr](features.lyr) gives them more to do:

- [needing.lyr](../graph/needing.lyr) makes two functions of each one in a module, `plain_*` and
  `fast_*`, and only the second one needs AVX2. A new `main` asks once and calls one of both.
  They compute the same, so what a program writes does not depend on the machine of the test.
- 60 modules of grow.lyr of the kind `pairs` go through it, and 20 of each of the kinds `lanes`
  and `real`, before and after all passes.
- The lines of [features.txt](features.txt) here, in the form of programs.txt, call the modules
  [twos](../graph/modules/twos.coda), [literal_counts](../graph/modules/literal_counts.coda),
  [packed_lanes](../graph/modules/packed_lanes.coda) and
  [vectors_behind](../graph/modules/vectors_behind.coda) this way. In `literal_counts` each
  shift has a literal for its count, so the two halves of a pair have one each, which stand
  between the shifts.
- `TARGET.features.wrong.txt` has [mistakes](#mistakes) in what only such a function has. A
  processor without AVX2 runs none of that code, so the suite leaves them out there and
  says so.

Where the machine has no AVX2, QEMU can take its place, with `-cpu max` and for the other way
with `-cpu Nehalem`. It has to be a new one: 11.1 is right, but 8.2 reads 32 bytes for a
`vinsertf128` from memory instead of 16. So a load of the last bytes of the memory traps there.

`has_threads` says whether the lowerer starts [threads](../../../../coda/graph/threads.md), as the one
for x86-64 does. The others have to refuse the programs of [threadless.txt](threadless.txt). With
threads [threaded.lyr](threaded.lyr) runs each program of [threads.txt](../graph/runs.md) that has no
race, and those of [threads.txt](threads.txt) here, 13 times before and after all passes. The lines
have the same form. Ours need more threads or frames than the interpreter has, or sleep.

For `sleep_ranked`, the waits are 90,000,000 and 1,000
[nanoseconds](../../../../coda/.x/spec/instructions.md).
[Each child](../graph/modules/rank_timeout.coda) retries a wait that returns 0,
since a wake can be spurious. Only a timeout can reach the atomic increment.
Neither thread wakes the other. The second can start after the first has finished
its longer wait. Every run can therefore give the same order. `ranks after 90`
requires the two words 0 and 1 in either order and at least 90 milliseconds on
the monotonic clock around each run. This includes process and scheduling time.
The [interpreter](../../../../coda/graph/threads.md) advances time only when no
thread can run, so its [rank tests](../wire/waits_runs.txt) still check exact order.

In the same way `shares` says whether the target knows
[atomic forms](../../../../coda/graph/atomics.md#on-a-processor). One that does not has to refuse
the programs of [atomicless.txt](atomicless.txt), which have each of them. One that does runs the
[runs of atomics.txt](../graph/runs.md) and the lines of [atomics.txt](atomics.txt) here,
where the units end right before a trap. If it also `binds` imports, it runs
[contended.txt](contended.txt) from the module
[contended](../graph/modules/contended.coda), where two processes share the memory and meet
before they begin:

- `count` changes ten words 20000 times in each process, one with each operation and some with
  a loop of `atomic_cas`. It writes a 1 for each word that has the right number at the end.
- `choose` adds to four words, one of each width. Behind each sum a `min` or `max` takes the
  word that is there, since the other one is the smallest or the largest of all. A form that
  writes this word back without the exchange loses a sum of the other process.
- `swap` and `trade` take a lock with `atomic_cas` or `xchg`, and count with plain accesses
  behind it.
- `fence_turn` and `wait_turn` do so with the lock of Peterson, which reads and writes only.
  It holds if no load comes before a store in front of it. The first one has a `seq_cst` fence
  for that, and the second one `seq_cst` stores and loads.

A lowerer without `lock`, one with a plain store for `seq_cst` and one without `mfence` all
lose here on x86-64. But a run can also have luck, so the table of mistakes has none of the
three. `wait_turn` is in [contended_stores.txt](contended_stores.txt), and only a target that
`keeps_stores` runs it. QEMU 8.2 on x86-64 puts no barrier between `stlr` and `ldar`, so the
load can come first there, which aarch64 itself does not allow. On a Mac
[coda_native.lyr](../../../../lyren/build/tests/coda_native.lyr) runs the same locks on such a
processor.

Every target has the [actions of flat memory](../../../../coda/graph/README.md#actions). It
runs the [runs of flat.txt and data.txt](../graph/runs.md), and the programs of
[flat.txt](flat.txt) here, whose units end right before a `copy`, a `fill` or an access that
would trap. The lines `top_*` run at the end of the largest memory, for which the interpreter has
no room. The system has to promise a program 4 GiB, of which it touches a few pages.

```text
NAME | MODULE | REQUEST | END
```

Every target has the lines of programs.txt with
[start data](../../../../coda/system/README.md#start-data), from the module
[scattered](../graph/modules/scattered.coda) and from two of limits.lyr with much of it.

The file of a target says whether it `binds` [imports](../../../../coda/system/README.md#imports).
A target that does runs [imports.txt](imports.txt), whose form is that of flat.txt. The
interpreter cannot run these programs, so each END is worked out by hand from what the
system call has to do. They call the module [system](../graph/modules/system.coda), which has
the numbers of x86-64. `call_numbers` lists those of another target. The module
[process](../graph/modules/process.coda) calls the
[services of the process](../../../../coda/graph/imports.md#services-of-the-process), with its
own list `process_numbers`, which `contended` takes as well, plus `edit_module` for
target-specific ABI adjustments such as big-endian words and `old_mmap` on s390x. Every program gets three arguments behind its name: an empty one,
`abc` and `é two`. No program sees its memory behind a trap, so `shares` puts memory there that a
second process shares. That one makes the call, and the first one prints twelve bytes from 0 on,
the last byte of the memory and the status of the second one. A target that binds has to
refuse the programs of [unbound.txt](unbound.txt), and every other one that of
[bridgeless.txt](bridgeless.txt). Both have the form of floatless.txt.

`has_workers` says whether the lowerer starts
[workers](../../../../coda/arch/x64/README.md#workers) itself, as only the one for x86-64 does.
It runs the lines of [workers.txt](workers.txt), which have the form of flat.txt and call the
module [workers](../graph/modules/workers.coda) or
[worker_pages](../graph/modules/worker_pages.coda):

- `ends` starts one worker, joins it and writes its status, the length of its result and five
  bytes of that. With 18 the result has been through a copy of each kind of length. `leaves`
  joins nobody, and the worker writes later than the program ends.
- `indexed` stores to a computed address in a worker. The word of the same address in the
  program keeps its value, so a worker does not take the
  [segment](../../../../coda/arch/x64/segments.lyr) of the program.
- `many` starts workers until there is no number for one, twice. `counts` starts one after the
  other. `refuses` asks for what the first thread cannot have, and `forks` for a second process.
- `copies` says how many bytes of the memory are in use, and both threads change one of them.
  `pages` does so in a memory of 1,040 pages. The lowerer asks the system about 512 of them
  at a time. `marks` writes to some, and the worker counts those that it has.
- `shares`, `swaps`, `words` and `takes` go to the memory that all threads share, also at its end,
  past it and between its words.

It has to refuse the programs of [workers_refused.txt](workers_refused.txt), whose form is that
of floatless.txt. In these an import has other inputs, or stands beside one of C.

## Functions of C

The file of a target also says whether a program with imports of C goes to a linker, in
`links`. Such a target has the runs of [linked.lyr](linked.lyr). On `x64_linux` they use
`cc` from the runner's search path to compile [callee.c](../linked/callee.c) and
link it with the object file of the module [symbols](../graph/modules/symbols.coda).

- [symbols.txt](symbols.txt) has lines `NAME | REQUEST | END`, where the end can be a
  `signal`. Each END follows from what the C code does. On a Mac
  [coda_native.lyr](../../../../lyren/build/tests/coda_native.lyr) runs the same lines.
- [float_records.txt](float_records.txt) has those of
  [float_records](../graph/modules/float_records.coda), whose functions give records of three
  and four floats, for aarch64. x86-64 refuses
  [float_records_refused.txt](float_records_refused.txt).
- [stacks.txt](stacks.txt) has lines `NAME | KIB | REQUEST | END` for the module
  [stacks](../graph/modules/stacks.coda), whose imports state
  [how much of the stack](../../../../coda/system/README.md#the-stack-of-c) they take. The
  program gets a stack of KIB, from `ulimit -s` or from QEMU. It ends with the line for a
  full stack before it calls anything, or C finds what it needs.
- A static program starts 40 times. The system puts the heap somewhere else each time, and it
  may not be in the way of the fixed region.
- [records.txt](records.txt) has the lines of [records](../graph/modules/records.coda),
  whose functions give records in two registers, and
  [x64_linux.records.txt](x64_linux.records.txt) a mistake in that. A target without such
  a bridge refuses [records_refused.txt](records_refused.txt).
  [mixed_records.txt](mixed_records.txt) has the records with a float beside a word, for
  x86-64 only, since aarch64 gives both in registers for words.
- `TARGET.symbols.txt` has [mistakes](#mistakes) in lines `NAME | OLD => NEW | REQUEST | END`.
- [symbols_refused.txt](symbols_refused.txt) has imports that no program can call.
- [entries.txt](entries.txt) has the lines of [code_entries](../graph/modules/code_entries.coda)
  for x86-64, whose functions call an address that C gives: with more words and more floats
  than registers, without an input, without a result, and with two results.
  [x64_linux.entries.txt](x64_linux.entries.txt) has a bridge that calls the next input
  instead. [entries_refused.txt](entries_refused.txt) has such imports without an
  address of eight bytes in front, and every other target refuses
  [entryless.txt](entryless.txt).

On `aarch64_linux`, `riscv64_linux`, `loongarch64_linux`, `ppc64le_linux` and
`s390x_linux`, [linked.lyr](linked.lyr) links with the target's cross-GCC
(`aarch64-linux-gnu-gcc`, `riscv64-linux-gnu-gcc`,
`loongarch64-linux-gnu-gcc`, `powerpc64le-linux-gnu-gcc`, or
`s390x-linux-gnu-gcc`) and runs under QEMU when that cross-compiler is
installed, and otherwise validates every emitted ELF64 relocatable object file (headers,
endianness, `e_machine`, `e_flags`, sections, `main` symbol and `st_other`, call
relocations and addends, ELFv2 `.TOC.` relocations on ppc64le, and multi-turn
equivalence). QEMU also needs the loader and the libraries of that target at the place that
its `--help` shows for `QEMU_LD_PREFIX`. This can be a link to the directory of the
cross-compiler, for example `/usr/aarch64-linux-gnu` for `aarch64_linux`.
[Suite 64](../machine/README.md#programs) also executes `aarch64_linux`
ELF64 object files on the aarch64 processor model with AAPCS64 8-byte stack slots.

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

On x86-64 the stub of [short_check](../graph/modules/owing.coda) can reach
the handler with a short jump. `debt_of_check_lost` clears the debt when
recording the stub, before the lowerer chooses the jump. Losing that last
unit changes fuel exhaustion to a trap.

In [debts](../graph/modules/debts.coda), `fifteen` leaves 15 units for `many`.
Check 15 can pay. Check 16 cannot, and on x86-64 its stub still reaches the first
jump with a short displacement. Landing six bytes earlier reloads the first debt,
so the trap loses the message about the exhausted budget. Check 17 needs a new
direct jump.

On x86-64, [checks_swap](../graph/modules/longer.coda) trades two i64 arguments
at a tail call with an i32 counter. The high halves are different and nonzero.
Saving only half a word in the temporary register traps on the first swap.
`checks_adds` catches the same loss when loading an operand for arithmetic.

On x86-64 a caller keeps values in registers that its callee
[leaves alone](../../../../coda/machine/README.md#what-a-call-leaves-alone). Each mistake about
that loses a register that changed: `register_of_a_word_untold`, `register_of_a_float_untold`
and `result_of_a_shift_untold` in the code of the callee, `callee_untold` and
`tail_target_untold` in what that one calls, `inputs_untold` in the moves of the caller. The
modules are [around_calls](../graph/modules/around_calls.coda),
[around_floats](../graph/modules/around_floats.coda),
[around_references](../graph/modules/around_references.coda) and, with AVX2,
[around_lanes](../graph/modules/around_lanes.coda). If callers stopped keeping values there, none
of these mistakes could show, and the suite would fail as well.

The mistakes in [remat_spills](../graph/modules/remat_spills.coda) and
[kept_slots](../graph/modules/kept_slots.coda) need values in slots. So their small functions
call each other in a circle, which leaves no register alone.

In [bits_carried](../graph/modules/bits_carried.coda), `later` makes the bits
of 1.0, calls `less` in the next block and reads those bits in a third.
The word can stay in a saved register over the call. When `from_bits` moves
it to a float register, `word_over_call_cut_short` moves only the low
32 bits. Those are zero, so the three turns write `000` instead of `111`.

A target can have tables of the same form whose changes are no mistakes. The one for riscv64,
[riscv64_linux.reach.txt](riscv64_linux.reach.txt), lets a jump get only 2 or 4 KiB far. So
small programs have [far jumps and islands](../../../../coda/arch/riscv64/README.md#branches)
as well, and must still do the same. In that for aarch64,
[aarch64_linux.reach.txt](aarch64_linux.reach.txt), `adr` reaches no function, so each
[reference](../../../../coda/arch/aarch64/README.md#references) names a jump.

[wrapped.lyr](../wrapped.lyr) has what this suite shares with
[suite 64](../machine/README.md#programs), which runs programs for aarch64 on a model.
The [encoder](../machine/README.md#instructions) has its table in suite 55.
