# Wire v2 in the graph

[Coda graphs](README.md) · [Binary format](../.x/spec/wire-v2-binary.md) ·
[Records](../.x/spec/wire-v2-records.md) · [Suites 85 and 86](../../tests/compiler/coda/wire/README.md)

Every tool takes a `.cw` module, and `optimize` and `narrow` [write](#the-way-back) one.
These files write the cells of its graph, and [check.lyr](check.lyr) decides about them.
[`coda_dis`](dis.md) prints a module as the text of Wire v2, and [`coda_asm`](asm.md) makes a
`.cw` module of that.

Reader and writer take F0, F1, P2, M2, the flat atomic forms, `spawn` with
`join`, [`wait` and `wake`](threads.md#sleep), F5, [F2](#owned-memory),
[F4](roots.md) and [device mappings](#device-mappings).

| File | Contents |
| --- | --- |
| [wire_reader.lyr](wire_reader.lyr) | The header, the order of reading, the directory and the profiles |
| [wire.lyr](wire.lyr) | Bytes, integers and refusals |
| [wire_frames.lyr](wire_frames.lyr) | Sections and the frames inside of them |
| [wire_strings.lyr](wire_strings.lyr) | Strings, the names of functions, and which strings are in use |
| [wire_types.lyr](wire_types.lyr) | Signatures and the other entries of the types, and their numbers in the graph |
| [wire_owned.lyr](wire_owned.lyr) | Alignments, owners and grants in the types and in the inputs of blocks |
| [wire_objects.lyr](wire_objects.lyr) | Instructions and endings for owned memory |
| [wire_roots.lyr](wire_roots.lyr) | The [shapes](roots.md#shapes) of trees |
| [wire_devices.lyr](wire_devices.lyr) | [Device mappings](#device-mappings) and volatile access |
| [wire_constants.lyr](wire_constants.lyr) | Constants by their number |
| [wire_imports.lyr](wire_imports.lyr) | Imports, with the rules of [boundary.lyr](boundary.lyr) |
| [wire_functions.lyr](wire_functions.lyr) | Signatures of functions |
| [wire_exports.lyr](wire_exports.lyr) | Exports, with [those for C](imports.md#functions-for-c) |
| [wire_data.lyr](wire_data.lyr) | Start data |
| [wire_blocks.lyr](wire_blocks.lyr) | The numbers in front of a body, its blocks and their endings |
| [wire_code.lyr](wire_code.lyr) | Instructions |
| [wire_calls.lyr](wire_calls.lyr) | Calls, references and threads |
| [wire_lanes.lyr](wire_lanes.lyr) | Operations on [vectors](vectors.md), and `feature` |
| [wire_cells.lyr](wire_cells.lyr) | Operands and results, and the literals for constants |
| [wire_numbers.lyr](wire_numbers.lyr) | The byte of each operation on vectors and the names of [features](features.md), which the writer and the tools for the text use too |
| [wire_flags.lyr](wire_flags.lyr) | What the flags of a function have to say |
| [wire_names.lyr](wire_names.lyr) | The optional names of values and blocks |
| [wire_places.lyr](wire_places.lyr) | Where the tables of the reader stand |

These files write a module, and use the numbers and orders of the reader:

| File | Contents |
| --- | --- |
| [wire_writer.lyr](wire_writer.lyr) | The order of writing, the header and the directory |
| [wire_gather.lyr](wire_gather.lyr) | What a module uses: its strings, types and constants |
| [wire_layout.lyr](wire_layout.lyr) | The order of the blocks and the numbers of the values |
| [wire_bodies.lyr](wire_bodies.lyr), [wire_lists.lyr](wire_lists.lyr) | Blocks, instructions and endings, and the operands, lists and edges that these have |
| [wire_deeds.lyr](wire_deeds.lyr) | Instructions and endings for owned memory |
| [sink_devices.lyr](sink_devices.lyr) | Device mappings and volatile access |
| [wire_grants.lyr](wire_grants.lyr) | Alignments, owners and grants, and amounts that name a literal |
| [wire_marks.lyr](wire_marks.lyr) | The profiles of the module and the flags of a function |
| [wire_foreign.lyr](wire_foreign.lyr) | Imports and the exports for C |
| [wire_pool.lyr](wire_pool.lyr), [wire_entries.lyr](wire_entries.lyr), [wire_literals.lyr](wire_literals.lyr) | The strings, types and constants without a second one of each |
| [wire_order.lyr](wire_order.lyr) | Merging runs of row numbers, and which entry comes first |
| [wire_sink.lyr](wire_sink.lyr) | Bytes, integers and frames of sections |
| [wire_space.lyr](wire_space.lyr) | Where the tables of the writer stand |

`wire_reader.module` reads a module that has the input for itself. `wire_reader.program`
takes the first byte, which a tool has read to tell the format, and leaves the byte behind
the module as the next one of the input.

For a fixed word of four bytes, [wire.lyr](wire.lyr) advances the
position once if the frame has room and no table needs a copy.
The input itself can still end at any byte. A short frame or a copy
for a type or a name takes one byte at a time. For a variable length
integer of up to 32 bits, an odd first byte gives the answer at once.
Only the other forms need the first offset to report a bad encoding.
[Suite 85](../../tests/compiler/coda/wire/README.md) checks the offsets
and the bytes of a copy.

The tables take the second space for code and what each tool needs alone. Tools count on
zeros there, so reader.lyr wipes them once the module is read. It wipes each table as far
as the reader has written, since wiping all of their 2.7 MB took most of the time of a
small module. Whoever calls wire_reader.lyr without reader.lyr still finds them.

The [suites of Coda](../../tests/compiler/coda/README.md#one-format) give each tool modules of
Wire v2 alone.

### Places in a boot

The places of the tables are literals. C0 copies a literal to each use, and makes a
function of every other value at the top level: `tape := limit + 4` calls `limit`, and the
last of forty tables goes through all of them each time that something reads it. A pass of
Coda turns that into a constant. But the first `optimize` of a
[boot](../arch/x64/README.md#the-tools-of-a-boot) comes from a lowerer without passes, and
there this was half of the work on a `.cw` module.

[places.lyr](../../tests/compiler/coda/wire/places.lyr) of suite 85 has the derivations. If
you change or add a table, change its line there, and the suite prints the literal behind it
that has to move, too. A name that shares its place with another one on purpose stays a
reference, as `limit := places.other_code`, since
[suite 72](../../tests/compiler/places/README.md#tables) asks for that.

For the same reason a small function names its inputs first, in their order and once each,
as in `n * 16 + places.blocks`. C0 copies that one, too.

## The graph of a module

`places.is_second` marks a graph from Wire v2. A pass keeps the mark.

- An operand can be a constant there, while the graph has the operation `const`. Each such
  operand gets a literal of its own in front of the instruction or ending that takes it.
  For a [simple operation](wire_code.lyr) with one or two operands the
  [reader](wire_cells.lyr) keeps their graph numbers in locals. Once
  all literals are in place, it reserves four or six bytes and writes
  the cells in order. Two consecutive cells fit in one little-endian
  word. An amount for `spend`, `enter` or `leave` takes the same space
  as two operands. Lists for calls and edges still wait in a separate
  table. Writing pairs advances the end of that table once per list,
  since reading a literal only appends to the graph.
- The literals take room in the graph like other instructions, so they count for the limits
  of a tool. They cost no fuel and no turn of a thread, and no refusal counts them: the
  index in `G2@main.0.1` is that of the module.
- Name n of the graph is function n of the module, with the imports first. A text numbers a
  name where it stands first. So a lowerer that goes by these numbers can order code in
  another way, such as the far jumps of an island of riscv64.
- A type stands once in the module and in the graph, however often a signature names it.
- Wire v2 calls a feature by the name of the processor in Lyren, `x64.avx2`. The
  [request](README.md#run-a-module) of `evaluate` calls the same one `x86_64.avx2`.
- In the graph `wait` and `wake` are operations 135 and 136, their numbers in Wire v2, and
  have the cells of an [atomic form](atomics.md#in-the-cells).
- The names of values and blocks have no place in the graph. The reader checks them and
  leaves them out, so [a printer](dis.md) has to keep them itself.
- A block has to stand behind those that dominate it. The first check of a function refuses
  another order with `G1` at the first instruction of the block. A pass can still leave its
  blocks in any order.

### Constants in WebAssembly

The compilers for WebAssembly write a literal where an operand takes it. If that needs more
bytes than a local, all literals of a function with the same type and bits share one, which
gets its value at the start of the function. [locals.lyr](locals.lyr) counts the uses of a
constant and not its literals.

[Locals](locals.lyr) and [globals](pool.lyr) use the same
[literal length](constants.lyr), including the opcode. An integer
immediate takes the least number of bytes `k` for which it fits in
`7k` signed bits. For the first four widths, adding `r = 2^(7k − 1)`
in a word and comparing the result with `2r` tests the interval
`[−r, r)`, including its negative end.

An `i64` that is the sign extension of its low word has the same length
as that word. Otherwise it needs at least five immediate bytes. Five
leave three bits for the high word. Each further byte adds seven more.
[Suite 51](../../tests/compiler/coda/graph/literal_lengths.lyr)
compares this calculation with the [encoder](binary.lyr).

## The way back

`optimize` and `narrow` write the graph as a module again, and `coda_asm` writes the one that
it has read from a text. A module has one form in Wire v2. So what comes from there and did
not change comes back with the same bytes, but for the optional names, which the graph
[does not keep](#the-graph-of-a-module):

```sh
lyr build //coda/graph:coda_asm --profile release
lyr build //coda/graph:optimize --profile release
P=.work/release/coda+graph
"$P/coda_asm" < coda/examples/sum.coda > .work/sum.cw
{ echo write; cat .work/sum.cw; } | "$P/optimize" | cmp - .work/sum.cw
```

The last line is silent. A graph that a pass has changed can say more than a module, and
these two go:

- Wire v2 has no instruction for a literal, only operands. So one that nothing uses is not
  in the module, and one with three uses comes back three times. Results, effects and traps
  are the same.
- No block of a module stands in front of one that dominates it. The writer takes the
  blocks of the graph in their order and puts those that dominate one, and have no place
  yet, right in front of it.

The [writer](wire_layout.lyr) numbers values in both orders together
until it finds a block whose immediate dominator stands later. Before
that point every chain of dominators goes to earlier blocks, so none
can change place. The entry and unreachable blocks have no parent.
At the first change of order, the writer keeps the block numbers so
far and clears only the remaining places. For those blocks it finds
the first value of each in graph order, then numbers the values in
module order. The two counts can already differ where the walks part,
since a literal has a number only in the graph.

A [text](asm.md#owned-memory) with owned memory has some more forms that Wire v2 writes in
one way. The grants of a state stand in the order of their numbers, and a grant that a text
has twice stands there once.

The writer uses the graph up: it leaves the number of each literal in its cells. It has read
the whole graph before the first byte goes out, so an answer from below stands alone. It
does not verify. A tool calls it with a graph that check.lyr has accepted.

The writer gives all functions their names and signatures before it
sees a call. [The index](starts.lyr) from counting work or the last
rewrite gives their places in code order. Its first row is the first
definition, even with imports. The [ownership checks](owned_space.lyr)
use the same space, so with owned memory the writer still finds the
next function by walking its blocks.

To gather uses, [one step](code.lyr) past an instruction gives both
the next place and the next value number. At the ending the place
stays put. The last edge, if any, ends the block. This walk can find
each block as it goes, even when the order in the module will differ.

While [gathering](wire_gather.lyr) the writer only needs to know which
values are literals and where those literals stand. Each operand names
an [earlier value](../.x/spec/instructions.md#1-rules-for-all-of-them).
The walk can therefore record a literal at its definition and clear the
entries of other values as it meets them. Inputs and all results of a
call can reuse places left by the previous function. A grant can ask
about a literal before that walk, so with owned types the writer still
prepares the entries first. Making the bodies later assigns the numbers
in module order.

The [body](wire_bodies.lyr) sets the
[cycle flag](../.x/spec/wire-v2-records.md#flags) from the order found
for its own layout. Only a cycle reachable from the entry counts. The
directory gets the same flag. Without owned types the first walk can
skip the search for dominators.

Numbering the values also counts the instructions of each block,
excluding literals. A block already in place needs no link to another
block on its chain of dominators. Its two bytes now hold that count,
up to [65,535](places.lyr). Both uses take the original block number.

After the last use of a literal, the writer
can borrow the constant slots to [sort](wire_order.lyr) strings, constants
and types. It reverses strictly decreasing runs and merges adjacent runs
only when the first row on the right precedes the last on the left.
It copies just the row numbers on the left. There can be at most 65,535
of them, since the right has at least one. The [printer](dis_types.lyr)
leaves the slots free for types too. [Suite 85](../../tests/compiler/coda/wire/places.lyr)
checks the space and [suite 86](../../tests/compiler/coda/wire/README.md#the-way-back)
puts the first of 65,536 constants last.

The [sink](wire_sink.lyr) chooses the smallest width `k` from one to five
bytes for which `n < 2^(7k)`. The low `k` bits of the encoding give its
width. For one to four bytes, the little-endian word
is `2^k * n + 2^(k-1)`. For five, the first byte takes three bits of
`n` and the next four take the other 29. The sink checks room for each
store. A three-byte store must work at the very end of the section.

The [body](wire_bodies.lyr) reads two adjacent inputs as one word.
It [numbers](wire_layout.lyr) each separately before testing their
widths. A reference to a value counts back from the next value, while
a literal names a constant. When each number is below 128, the opcode
and both numbers take just three bytes. If only the first fits, it can
still go with the opcode. [Suite 86](../../tests/compiler/coda/wire/sink.txt)
checks each path at the end of the store.

A module can be too large for its own reader. Each constant that an operand names becomes
an instruction of the graph there, and 16,384 values are the most for a function. A pass
shares literals and joins functions, so its new code can fit the graph and not the reader.
`optimize` asks [written.lyr](written.lyr) about it, and such a function keeps the code that
it had. Else the request for the passes that are left would be refused.

## Answers

A refusal is one line such as `D3@19`, with status 1. The number is the offset of the field
that is wrong, or of the byte that is missing. What a module means is refused by the
[graph](README.md#refusals), with a line such as `G1@main.0.0`. The format has the
[codes](../.x/spec/wire-v2-binary.md#10-limits-refusals-fuel-and-pass-obligations). It does
not give a code to each fault, so the reader takes these:

| Fault | Code |
| --- | --- |
| A type that breaks a rule for [owned memory](#owned-memory) | D8 at the field |
| A count of 0 for pages, room or blocks, as well as one above its limit | D7 |
| `cfg_flags` of 0 or with a reserved bit | D4 |
| A string that is not there, and a type or a flag of `FUNC_SIGS` that is not there or has the wrong kind | D8 |
| Two functions with one name | D8 |
| No export, an export of an import or of no function, or a second one of a function | D10 |
| An export for C whose symbol is no identifier of C or that of another one, or with a type that is not there or may not cross | D10 |
| A body that is longer than what is left of its section | D1 at its length |
| A directory whose section has another length than its counts need | D9 at that length |
| A body with another number of values or instructions than it says | D9 at that number |
| A function or a constant in a body that is not there | D8 |
| A parameter, a type, a width, an order or an operation with an unknown byte | D6 |
| A shape that an operation on vectors does not have, a lane or a byte of a shuffle that no vector has | D6 |
| Needs without a feature, or not in ascending order, and a feature whose name has not the form `x64.avx2` | D8 |
| A switch without a key or with a flag | D5 |
| No segment of start data, or names without a string | D4 |
| Segments that are empty, overlap, have the wrong order or leave the memory | D8 |
| More start data than the limit | D7 |
| Start data without a memory | `G7@data` |
| An import whose origin, lengths, types or choice break its rules | D10 |
| A name that is twice in a list, has no place in the function or is no identifier | D8 |
| A [mapping](#device-mappings) against its rules, or an access to one that is not there | D8 |
| A string, a type or a constant that nothing uses | D8 at the entry |
| Flags of a function that are wrong | `G15@functions.NAME` |

The last two only show with the whole module, so they come behind every fault of the frames.
They also wait if an operand names no value, as in vector CW10. The fault is then `G1`,
while the constant that the operand should have named has no use.

These lines are no verdict about a module:

| Answer | Reason |
| --- | --- |
| `unsupported profile` | A module with [F4](roots.md) or [wide addresses](../.x/spec/host.md#11a-wide-addresses) for each tool but `verify`, `evaluate`, `coda_asm` and `coda_dis`, one with a [device mapping](#device-mappings) for each tool but these, `optimize`, `narrow` and [`thumbv7m_board`](#on-a-board), and one with F2 in which the reader has found no fault, for each tool but [`verify`](owned.md), `evaluate` and `coda_dis` |
| `unsupported feature` | A feature with a right name that the graph does not have |
| `unsupported export` | An [export for C](imports.md#functions-for-c) that the tool or the graph does not take |
| `unsupported import` | A service for the environment, or a name for WebAssembly with other characters than printable ASCII without `"` and `\` |
| `unsupported names` | A letter outside of ASCII in a name of a value or block. The tools have no tables of Unicode |
| `unsupported size` | More than 65,536 strings, constants of more than 512 KiB, 8,192 functions with the imports (the writer reserves 16,384 strings, counting three per import, one per function, one per export for C, one per device mapping and seven for features), signatures nested deeper than 16, or 128 KiB for their lists. Outcomes of more than about 3.8 KB. A function that is too large for the graph, a number of 2^31 or more in `spend`, `enter`, `leave` or a system call, more than 256 device mappings, and more than 4 MiB of names |

The writer has one of them. `unsupported size` stands for more than 65,536 constants, 2,048
signatures, as many other types or 1 MiB of strings, for signatures nested deeper than 16 with that of the
function itself, and for bodies that take more room than [wire_space.lyr](wire_space.lyr)
has.

The bits of the header have to be exact: each profile that the module needs and no other.

## Device mappings

A [mapping](../.x/spec/types.md#22-device-mappings) says where the registers of a device are,
and `vld` and `vst` are the only accesses to them. [devices.lyr](devices.lyr) has the table,
[device_code.lyr](device_code.lyr) the cells of the two instructions and
[device_rules.lyr](device_rules.lyr) their rules in the graph. `verify`, `evaluate`, `coda_asm`,
`coda_dis` and [`optimize`](#in-the-passes) take them, and so do `narrow` and the lowerer for
a [board](#on-a-board). Every other tool ends with `unsupported profile` once the reader has
found no fault, also if nothing uses the mapping, since it has nowhere to name the device.

These faults of a mapping are D8, at the field if one alone is wrong, else at the entry:

| Rule | Reason |
| --- | --- |
| The name is `^[a-z][a-z_0-9]{0,95}$`, and no other mapping has it | The [records](../.x/spec/wire-v2-records.md#other-sections) |
| The size is not 0, and base plus size is at most 2^64 − 1 | A range that ends at 2^64 would have 0 as its end |
| The alignment is a power of two, and the base a multiple of it and of the widest access | [Types](../.x/spec/types.md#22-device-mappings) |
| There is a width, and no bit for another one. The direction and the order are known | The same |
| Each mapping begins at or behind the end of the one in front | The same |

A section without an entry is D4. An access that the mapping does not permit, or whose constant
offset is outside of it or no multiple of the width, is G7 at the instruction, in dead code too.

### In the passes

The form of both accesses is `words.on_devices`. A device can notice each of them, so every
pass of `optimize` keeps them all, in their order and with their bytes:

- None goes away, also if nobody reads its value or the next one stores the same. Two alike
  behind each other stay two.
- None happens twice or at another time. A pass may copy the code around an access, or join
  two copies, if every run still makes the same ones.
- A function with an access is not [quiet](README.md#quiet-calls), so its calls stay too.
- No load or store of the memory passes an access, as with the
  [atomic forms](atomics.md#in-the-cells), since a device may reach the memory by itself.

A pass can change the two operands, but never the mapping, the width or the constant offset.
So what the mapping permits in front of a pass it permits behind it, and the
[log](memo.md#what-it-remembers) needs no mapping in its keys.

### On a board

`thumbv7m_board` makes each access a [single load or store](../arch/thumbv7m/README.md#devices)
at the address that the mapping states. The [board](../system/README.md#devices) says which
addresses may have a device, and a mapping elsewhere is an `unsupported device for this board`.
[narrow](halves.md#what-stays) comes before it and keeps the accesses. Both refuse one of 64
bits with `unsupported i64`, as the processor would need two for it.

### In the interpreter

`evaluate` checks the rest of the address. It traps if the access is outside or uneven, before
the device sees anything. A register is no memory: a read can change it, and two reads need not
agree. So the request states what the device answers, as a list of up to 4,096 replies behind
`V `, and each access takes the next one. Separate replies with commas and end the list with a
space. A read takes two lowercase hexadecimal digits per byte. An empty list, a trailing
comma or a byte count outside the four widths gives `malformed request` before the run.
See [device_model.lyr](device_model.lyr).

| Reply | For | Meaning |
| --- | --- | --- |
| `8001` | A read of two bytes, and likewise for 1, 4 and 8 | The bytes in the order of their addresses. The [order of the bus](../.x/spec/types.md#22-device-mappings) says what word they are |
| `-` | A write | The device takes it |
| `!` | Both | The device reports a fault. The run traps, without another access |

An access without a reply, or whose reply is for another kind or width, ends the run with
`inconclusive device`. That is no verdict. Replies that are left over change nothing.

Behind the answer there is a line for each access that had a good address, in their order: the
form, the address base + c + i in decimal, and the bytes in the order of their addresses. A `!`
marks a fault, and a `?` the access that got no reply, which is the last one. This is the
[register pair](../.x/spec/wire-v2-records.md#device-operands) of the specification, with `P`
and `D` as in the [examples](../README.md#try-it):

```bash
"$P/coda_asm" < tests/compiler/coda/wire/text/device.coda > "$D/device.cw"
{ echo 'V 8001,- 9 main 4'; cat "$D/device.cw"; } | "$P/evaluate"
# return 32769
# vld.i16 4102 8001
# vst.i16 4102 8001
```

The lines do not say between which accesses the program wrote its output. An access is no
synchronization, so a thread that sees a flag in a register can still
[race](threads.md#in-the-interpreter) for the memory that the flag is about.

## Owned memory

The reader takes [F2](../.x/spec/types.md#31-grants-in-a-type), also in
[imports](imports.md#owned-memory). It checks the tables, the bodies, the profiles and the
flags, and writes the [cells](owned.md#files). `verify` and `coda_dis` then check the rules
of the graph and those of ownership, and `coda_dis` prints its [text](dis.md#owned-memory). Every other tool ends with `unsupported profile` once the
reader has found no fault. [owned_types.lyr](owned_types.lyr) has the form of the types and
[owned_code.lyr](owned_code.lyr) that of the instructions and endings. The types stand at
the end of the room for code, and `unsupported size` says that the code has reached them.

The [records](../.x/spec/wire-v2-records.md#types-and-grants) say what an entry is. For
what they leave open the reader has these rules:

| Rule | Reason |
| --- | --- |
| An input of the function has a place in results alone, and a value of a function in no entry | No operand of the graph names the other one |
| An amount is at most 2147483647, and a scale is at least 1 | The graph keeps both in a signed word |
| `own` and `state` without their parts stand in no entry | Only the inputs of a block [can leave them out](../.x/spec/types.md#31-grants-in-a-type) |
| An input of a block that spells out an owner or a state names a value in front of the block, else D8 | Any other one [stands in the table](../.x/spec/wire-v2-records.md#blocks-and-operands) |
| A size or an alignment of 2^31 or more is `unsupported size` | As for `spend` |
| Outcomes stand behind the byte 01 of a signature and nowhere else, and there are two or more | The [binary format](../.x/spec/wire-v2-binary.md#6-section-catalog) |

The grants of a state stand in the order of their numbers, as the
[records](../.x/spec/wire-v2-records.md#types-and-grants) say. A list in another order, such as
the one of the encoded bytes, or with a grant twice is refused with D8 at the grant.

An `own` whose import is not there is refused with D8. In the table that is at its entry, and
in the end like one that nothing uses. That a place in the inputs of a block is there and
has the right type is a rule of the graph, `G1` or `G2`.
