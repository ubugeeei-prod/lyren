# Frames and tables of Wire v2

[Suites of Coda](../README.md) · [Reader and writer](../../../../coda/graph/wire.md)

Suite 85 runs [replay.lyr](replay.lyr). [builder.lyr](builder.lyr) writes a module from a
text with the content of each section, and makes the frames and the directory on its own. It
shares no code with the reader, and it has to write the bytes of the
[vector CW01](../../../../coda/.x/tests/wire-v2.md#cw01-return-a-constant), which are in
[cw01.hex](cw01.hex). [frames.lyr](frames.lyr) reads the module. The tables from
graphs.txt on give modules to the tools themselves.

In [imports.txt](imports.txt), origin 05 takes two string indices for the
library name and the symbol. The original C origin takes just the symbol.
Changing only the tag consumes the parameter count as a second index and
leaves a malformed signature. Origin 06 is the first unknown tag.

| Table | A line | What it states |
| --- | --- | --- |
| [cases.txt](cases.txt) | `NAME \| MODULE \| EDITS \| BYTES \| ANSWER` | `framed`, which is silence, or the whole refusal |
| [dumps.txt](dumps.txt) | The same | What the tables have, with `; ` between the lines |
| [owned.txt](owned.txt) | `NAME \| MODULE \| EDITS \| BYTES \| VERDICT \| ANSWER` | For a module with [owned memory](../../../../coda/graph/wire.md#owned-memory) what `verify` says, and the cells of the imports, of the functions and of each type with a record. |
| [numbers.txt](numbers.txt) | `KIND \| BYTES \| ANSWER` | Integers of up to 32 bits (`u`, or `t` with a copy of the bytes), signed (`s`) and of up to 64 bits (`w`) as two halves |
| [graphs.txt](graphs.txt) | `NAME \| MODULE \| EDITS \| BYTES \| ANSWER` | What `verify` says: `valid`, which is silence, or the whole refusal |
| [runs.txt](runs.txt) | `NAME \| MODULE \| EDITS \| REQUEST \| ANSWER` | What `evaluate` says, with a request as in [runs.txt](../graph/runs.md) of suite 51 |
| [device_runs.txt](device_runs.txt) | The same | What `evaluate` says about a module as it is, behind each pass of [pass_words.lyr](../../../../coda/graph/pass_words.lyr) alone and behind all of them |
| [unchecked.txt](unchecked.txt) | `NAME \| REQUEST \| ANSWER` | What `evaluate` without the rules of ownership says about the module of that line in graphs.txt. It has to notice by itself what would [reach memory that is gone](../../../../coda/graph/roots.md#in-the-interpreter) |
| [waits_runs.txt](waits_runs.txt) | `NAME \| REQUEST \| ANSWER` | What `evaluate` says about [waits.txt](waits.txt), whose text is [waits.coda](text/waits.coda), as it is and behind all passes. Its threads [sleep and wake](../../../../coda/graph/threads.md#sleep) each other |
| [text.txt](text.txt) | `NAME \| MODULE \| EDITS \| BYTES \| REQUEST \| ANSWER` | What [coda_dis](../../../../coda/graph/dis.md) prints. REQUEST is `-` or `ascii`. ANSWER is a refusal, or `text` for the file `text/NAME.coda` |

- MODULE is a text here without its extension. The head of builder.lyr has its words. In
  text.txt, runs.txt and device_runs.txt a name with `.coda` is a file of [text](text/), which
  `coda_asm` reads.
- EDITS is `-` or `OLD => NEW; OLD => NEW`, which replaces the first OLD each time before
  the module is built. So the lengths and the directory fit the change.
- BYTES is `-`, `OFFSET BYTE` for one byte that changes afterwards, or `cut OFFSET`. The
  offset is decimal and the byte has two digits.

In [cw01.hex](cw01.hex) the string count takes bytes 20 through 23.
[Four cuts](cases.txt) give D1 at the first missing byte. A three-byte
frame must also give D1 at 23 even with the next section right there.
In [numbers.txt](numbers.txt) the bytes `02 02` give 128. Behind them
`fe 01` would give 127 in two bytes, so D3 points back to byte 2.
With `t`, [frames.lyr](frames.lyr) prints the retained bytes as decimal
numbers. The final four bytes of `10 00 00 00 02` form a word that has
to be in the copy too.

[places.lyr](places.lyr) has no table. It says how each
[place of a table](../../../../coda/graph/wire.md#places-in-a-boot) in coda/graph follows
from the ones in front of it, and prints the name of a literal that is wrong with the number
that it should have and the one that it has. It also looks whether the messages of
[several processes](../../../../coda/graph/crew.md) have room for all functions. A copy with
rows of the functions that end four bytes early has to name the two places around them.

In a dump a constant is its type and its two halves. A function has the eight fields of its
row in the directory. The tables of constants do not outlive the names of values.

[wrapped.txt](wrapped.txt) spends 65,539 units. The two 16-bit cells
for that amount hold 3 then 1. The low word of the 64-bit constant
is 7. The graph defines that constant at 0, its wrapped value at 1
and 42 at 2. The subtraction at 3 takes 2 then 1, so it returns 35.
In the module the subtraction is instruction 2. Its last operand is
at byte 115. The edits in [graphs.txt](graphs.txt) distinguish a
missing value at the instruction from a malformed number at that byte.
The three-result version returns the difference, another literal 42
and the wrapped value. That literal leaves the last operand counting
back one in the module, even though it adds a value to the graph.

The cases `cw01` to `cw25` are those of the vectors, and `02 00` in numbers.txt is CW05. The
lines behind `cw14` hold each rule for [trees](../../../../coda/graph/roots.md). The other
cases about one rule differ from a valid module only in what breaks it.

The names of [named.txt](named.txt) take 4,194,304 bytes, the most that the reader
copies for `coda_dis`. What C sees of an export stands right behind them, and its line has
to come out whole. With one byte more the answer is `unsupported size`.

Last, two modules of [limits.lyr](../graph/limits.lyr) are at the
[limit of coda_dis](../../../../coda/graph/dis.md#the-limit): the text of one has to be
whole, and the other gets `unsupported size` alone.

[device.txt](device.txt) is the
[register pair](../../../../coda/.x/spec/wire-v2-records.md#device-operands) of the specification
and [devices.txt](devices.txt) has three [mappings](../../../../coda/graph/wire.md#device-mappings).
Every compiler has to refuse the first one, also when only the mapping is left, and `narrow`
leaves both as they are. Programs with accesses run on a [board](../board/README.md#devices).
The lines `device_*` of [runs.txt](runs.txt) give the interpreter the
[replies of a device](../../../../coda/graph/wire.md#in-the-interpreter), and the answer has each
access. Some take [flags.coda](text/flags.coda), where a thread waits for a flag in a register.
[The limit test](replay.lyr) gives it 4,096 replies, checks the trace through the first
unanswered read and checks that a request with one more reply is malformed.

The answers of [device_runs.txt](device_runs.txt) have to be the same
[behind the passes](../../../../coda/graph/wire.md#in-the-passes). Each function of
[driver.coda](text/driver.coda) has what a pass would change if its accesses were loads and
stores of the memory. In `twice` and `last` two are alike, and `ignored` drops what its calls
give. `poll` reads the same register each time around, and `checked` does so in the first block
of a loop that `ahead` takes twice. With `4 0 4` a wrong copy of that block reads once more.
`held` stores and then traps, and in `around` an access stands between two stores of a word.

The verifier only reads start data, and most other tools keep it. A module with 1,599,985
bytes is one more than they have room for, and each of them has to say so.

## The way back

Suite 86 runs [written.lyr](written.lyr). It finds each text of the
[graph suites](../graph/README.md) and of the [examples](../../../../coda/examples/README.md)
by itself. `coda_dis` has to print the same bytes for what `coda_asm` makes of the text.
This module has to be valid and the same after `write`, a request without a pass.

| Table | A line | What it states |
| --- | --- | --- |
| [kept.txt](kept.txt) | `NAME \| MODULE \| EDITS \| WITHOUT` | A module of builder.lyr that comes back from the graph with the same bytes. Those with owned memory or an export for C are in text.txt, since `optimize` does not take them, and those with devices are here. WITHOUT is `-` or more edits, which take out what the graph does not keep |
| [most.txt](most.txt) | `NAME \| WRITER \| REQUEST \| RESULT` | A module at a limit: `back` as above, `text` for one with owned memory or an export for C, which comes back from its text, or the refusal of `coda_asm`. WRITER is [limits.lyr](../graph/limits.lyr) or [literals.lyr](literals.lyr) |

[sink.lyr](sink.lyr) starts each write of [sink.txt](sink.txt) just before
the end of the [store](../../../../coda/graph/wire_sink.lyr). A line gives
the space left in bytes, then zero and a number, one and the two halves of
a number of 64 bits, or an opcode and two operand numbers, then a bar and the expected hex bytes or `unsupported size`.
Each width has a case that fits and one short by a byte. A byte in front
of the write has to keep its value.

In [mixed_needs](text/mixed_needs.coda) the graph prints the two x64 features
first. In [the module](mixed_needs.txt) the string for `aarch64.sha2` comes
first. Both the assembler and the writer must give the string numbers 0, 3, 4.

In [moved_room](../graph/modules/moved_room.coda) the graph has 59 cells.
The suite gives the optimizer room for 64 and resumes `move` after `prior`.
Each tail call can turn into an addition and a return, costing two more
cells. On the way back each sum needs a [second copy of its
literal](../../../../coda/graph/tails.md#repeated-literals), three more cells.
The same optimizer must read the answer and see exactly 64 cells. Moving
both calls takes 69 and moving neither leaves 59.

In [copied_room](../graph/modules/copied_room.coda) the 56 cells become
54 after `inline`. The sums of 7 with itself and 11 with itself need
two extra literals on the next read, bringing the count to 60. Moving
the tail call in `start` would add five cells. With room for 64 the
optimizer must leave the call in place and read the 60 cells back.
With room for 59, `inline` alone has to keep both calls in `other`.
The next read then takes the original 56 cells. [Suite 85](places.lyr)
also checks that writing the very last cell preserves the frame limit
immediately behind it.

The graph does not ask for a block to stand behind those that dominate it, but the format
does. A text has them in order, so only the passes leave work for the
[writer](../../../../coda/graph/wire_layout.lyr), which moves such blocks and numbers the
values again. [passes.txt](../graph/passes.txt) compares each result with a file: `hoist` for
[byte_sum](../graph/modules/byte_sum.coda), `abreast`, `across` and `ahead` for the modules
of these names, `assured` for [fitting](../graph/modules/fitting.coda) and `seek` for
[sought](../graph/modules/sought.coda). In the last two a block takes two others with it.

In [cycle_flags](../graph/modules/cycle_flags.coda) `wide` keeps its
processor requirement and has a loop and a call, so its flags are
32 + 64 + 128. In `main` a call and a loop give 64 + 128. In `keep`
nothing reaches the loop, so its flags are zero. The assembler and the
writer both have to find these. The runs start the sum at 1 and
add the numbers down to zero. [most.txt](most.txt) checks a block
of 65,535 charges and the refusal of the next charge.

In [function_places](../graph/modules/function_places.coda) an import
takes number 0. The [index](../../../../coda/graph/starts.lyr) starts
at `main`, which calls function 3 before 2. The two cases of the switch
each pass one value, the default passes two. The next block starts
right after that pair and has only a return. [most.txt](most.txt) fills all 4,096 rows of the index
and checks the refusal of one more function.

`write` also gives the bytes of cw01.hex again.

[mixed_order.txt](mixed_order.txt) returns nine different words. Their rows
in the constant table are 0 through 8 for 0, −1, 1, −2, 2, −3, 3, −4 and 4.
The operands name rows 7, 5, 3 then 6, 8 then 2, 4 then 1, 0. The
[writer](../../../../coda/graph/wire_order.lyr) has four runs to merge.
Three edits in [kept.txt](kept.txt) leave a single row at the end.
It stays there, goes between rows 6 and 8 after four decreasing pairs,
or goes to the front. Missing the fifth run would leave 8 before 7
in the middle case. The request `r65536` in
[most.txt](most.txt) puts zero last in a full table. The other 65,535
row numbers all have to fit in the space for a merge.

Then two writers with a mistake have to be noticed after `write hoist`: one that keeps the
blocks in the order of the graph, and one that does not sort the constants. At last
`optimize` folds a module that then has too many constants while passes are left. The
refusal stands alone, without the request for these passes.

## The text

Suite 2 runs [assembled.lyr](assembled.lyr). It gives [`coda_asm`](../../../../coda/graph/asm.md)
each file of [text](text/) that a line of text.txt names. The result has to be the bytes of
the module of that line, and `coda_dis` has to print the file
from them again. The text of CW01 has to give the bytes of cw01.hex. The lines of
assembled.txt from `shape_spaces` on are about [trees](../../../../coda/graph/roots.md#in-the-text).

[c_exports.txt](c_exports.txt) has two [exports for C](../../../../coda/graph/imports.md#functions-for-c)
behind a plain one, and an import of C whose symbol comes after theirs in the table of
strings. Edits of it are in graphs.txt, and those of a text in [cases.txt](../graph/cases.txt)
of suite 3. In [mapped_exports.coda](text/mapped_exports.coda) functions, symbols, the origin of
an import and [mappings](../../../../coda/graph/wire.md#device-mappings) share their strings. The
lines `strings_most` and `strings_more` of [most.txt](most.txt) need 16,384 strings and one more.

The valid modules of [suite 82](../ownership/README.md) are texts too. `coda_dis` has to print each one again
from the bytes of `coda_asm`. Print a new one with `coda_dis`.

A line of [assembled.txt](assembled.txt) is `NAME | TEXT | EDITS | ANSWER`:

- TEXT is a file of text/ without its extension, and EDITS is as above. `~` and two digits
  stand for a byte that a table cannot hold or a reader cannot see, as in `~0a` for the end
  of a line or `~7c` for the bar.
- `back` means that `coda_dis` prints the edited text again, and `as NAME` that the bytes are
  those of another file.
- Anything else is the whole refusal, and nothing may stand beside it.

At the end stand names of 1,024 and 1,025 bytes, a text of 20 MiB and one with a byte more,
8,193 names of functions, eight symbols for C that fill their table and one letter more,
names that all want the same slot of a table, 2,500 imports with 10,000 grants, and a
function with a state, 2,500 blocks and 2,800 sums. That one fills the tables of the rules of
ownership, and `coda_dis` has to print each name in ASCII behind them.
