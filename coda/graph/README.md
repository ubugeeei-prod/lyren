# Wire v1

[Extension profiles](../.x/spec/extensions.md) require explicit support.

Wire v1 is the format of [Coda](../README.md): blocks with inputs, branches over several
cases, calls with several results, tail calls, words of 32 and 64 bits, and a memory of
bytes. The [execution rules](../.x/spec/semantics.md#execution) say what a module does. This
page says which modules are valid and how each other one is refused. No tool reads another
version. An addition keeps version 1: each valid module does the same, and an older tool
refuses a new one. It refuses `send`, `stop`, the [wide accesses](#actions),
[floats](floats.md), [references](references.md) and [atomic forms](atomics.md) with `P8`, a
memory of more than 255 pages with `P9`, and [start data](data.md) and
[imports](imports.md) with `P4`.

```json
{"version":1,"exports":["sum"],"functions":[
  {"name":"sum","results":["i32"],"blocks":[
    {"args":["i32"],"body":[["const","i32",0]],"end":["jump",[1,0,1]]},
    {"args":["i32","i32"],"body":[],"end":["switch",2,[[0,2]],[3]]},
    {"args":[],"body":[],"end":["return",3]},
    {"args":[],"body":[["add",3,2],["const","i32",-1],["add",2,5]],"end":["jump",[1,6,4]]}
  ]}
]}
```

[This module](../examples/sum.json) adds the numbers from its input down
to one. Block 1 is the loop: it has the number that is left and the total.

## Form

The text is JSON with one closed schema. Fields stand in the order shown, so a reader
needs no more than one byte of lookahead. All of them have to be there. Only `memory`
and `room` can be left out, by a module without [actions](#actions) that need them, and
[`data`](data.md) and [`imports`](imports.md). Numbers are integers without fraction or exponent. Strings hold no
escapes, since no name needs one.

- A name matches `^[a-z][a-z_0-9]{0,95}$`. Functions have distinct names.
  Exports are a nonempty list of distinct functions of the module.
- A function has a list of result types and at least one block. Its inputs
  are the inputs of block 0, which no edge may lead to.
- A block has a list of input types, a list of instructions and an ending.
- A type is `i32` or `i64`, a word of 32 or 64 bits, a [float](floats.md), `f32` or `f64`,
  or the signature of a [reference](references.md), `["fn",[inputs],[results]]`. No
  instruction has a signed or an unsigned type. The operations that differ say which they
  mean. Narrower numbers live in an `i32`.

### Values

Values are numbered from zero through the whole function in the order of
the text: the inputs of block 0, the results of its instructions one after
the other, the inputs of block 1, and so on. A call defines as many values
as its function has results. Some [actions](#actions) define none. Every other
instruction defines one.

An operand is the number of an earlier value. The value also has to be
visible: it belongs to the same block or to one that dominates it, which
means that every path from block 0 passes through it. A block that no path
reaches is checked like any other, and sees only its own values. So blocks
stand behind those that dominate them, and an operand is known to be
computed whenever it is used.

### Instructions

| Instruction | Inputs | Result |
| --- | --- | --- |
| `["const","i32",n]` | | The word of n, from -2147483648 to 2147483647 |
| `["const","i64",low,high]` | | The word with these halves, each written as for `i32` |
| `["add",a,b]`, `sub`, `mul` | Two words of one type | The result modulo 2^32 or 2^64 |
| `["div_u",a,b]`, `rem_u` | Two words of one type | Quotient and remainder of unsigned numbers |
| `["div_s",a,b]`, `rem_s` | Two words of one type | The same for signed numbers, rounded toward zero |
| `["and",a,b]`, `or`, `xor` | Two words of one type | The operation on each bit |
| `["shl",a,b]`, `shr_u`, `shr_s` | Two words of one type | a shifted by b modulo the width. `shr_s` copies the sign bit |
| `["eq",a,b]`, `ne`, `lt_u`, `lt_s` | Two words of one type | 1 or 0 as an `i32` |
| `["wrap",a]` | An `i64` | Its low half as an `i32` |
| `["extend_u",a]`, `extend_s` | An `i32` | The same unsigned or signed number as an `i64` |
| `fadd`, `feq`, `to_s` and thirteen more | | The [operations on floats](floats.md) |
| `["call",f,a...]` | The inputs of f, which can be an [import](imports.md) | The results of f |
| `["ref",f]` | | A [reference](references.md) to the function f |
| `["call_ref",r,a...]` | A reference and the inputs of its function | The results of its function |

An `i64` is written as two halves because a JSON reader that keeps
numbers in doubles would round it.

### Actions

An action reads or changes something beside the values. Its inputs and results are `i32`,
except for the word of `load64` and `store64`. Addresses and counts are read without a sign.

| Action | Inputs | Result and effect |
| --- | --- | --- |
| `["load8",a]` | An address | The byte there, from 0 to 255 |
| `["load16",a]` | An address | The two bytes from there on as a number from 0 to 65535, the lowest one first |
| `["load32",a]` | An address | The word of four bytes from there on, the lowest one first |
| `["load64",a]` | An address | The `i64` of eight bytes from there on, the lowest one first |
| `["store8",a,b]` | An address and a word | No result. Writes the low byte of b |
| `["store16",a,b]` | An address and a word | No result. Writes the two low bytes of b, the lowest one first |
| `["store32",a,b]` | An address and a word | No result. Writes the four bytes of b, the lowest one first |
| `["store64",a,b]` | An address and an `i64` | No result. Writes the eight bytes of b, the lowest one first |
| `["copy",a,b,n]` | Two addresses and a count | No result. Writes the n bytes from b on to a and behind it, as if all were read before the first is written |
| `["fill",a,b,n]` | An address, a word and a count | No result. Writes the low byte of b n times from a on |
| `["read"]` | | The next byte of the input, or -1 at its end |
| `["write",a]` | A word | No result. Adds the low byte of a to the output |
| `["send",s,a,n]` | The number of a stream, an address and a count | Gives the n bytes from the address on to the stream, behind all that `write` has added, and traps if one of them is outside of the memory. With a count of 0 the address can be the first one behind it. The result is how many of them the system took, or a number below 0 |
| `["check",a]` | A word | No result. Traps if a is 0 |
| `["spend",n]` | | No result. Takes n units from the budget of the run, from 0 to 2147483647 |
| `["enter",n]` | | No result. Takes n bytes of the room for frames, and traps if fewer are left |
| `["leave",n]` | | No result. Gives n bytes back |
| `["room"]` | | How many bytes are left |
| `["stop",a]` | A word | No result. Ends the run with the low byte of a as its status. A producer puts `trap` behind it |
| `atomic_load`, `atomic_store`, `atomic_rmw`, `atomic_cas`, `fence` | | The [atomic forms](atomics.md) |

Only a program for [Linux on x86-64](../arch/x64/README.md) and the interpreter have
`send` and `stop`. Each other lowerer and the compiler refuse them as `unsupported
instruction`. The interpreter, the [compilers for WebAssembly](#compile-a-module) and
all [lowerers](../machine/README.md#ranges-of-the-memory) have `load16`, `load64`,
`store16`, `store64`, `copy` and `fill`. A program for a board has no `i64`, and
[narrow](halves.md) writes `load64` and `store64` with accesses of four bytes. The six
are the first part of the [profile F0](../.x/spec/extensions.md#f0).

`copy` and `fill` trap if one of their bytes lies outside of the memory, and then they have
written nothing. With a count of 0 an address can be the first one behind the memory, as
for `send`.

A module that loads, stores, copies, fills or sends says how much memory it needs, in
pages of 65,536 bytes. One with `enter`, `leave` or `room` says how many bytes of room
its frames have together, from 1 to 2147483647. The fields `memory` and `room` stand in
this order behind the version. This module has two pages. It adds one to the byte at an
address and returns the sum.

```json
{"version":1,"memory":2,"exports":["raise"],"functions":[
  {"name":"raise","results":["i32"],"blocks":[
    {"args":["i32"],"body":[["load8",0],["const","i32",1],["add",1,2],["store8",0,3]],"end":["return",3]}
  ]}
]}
```

### Endings

| Ending | Effect |
| --- | --- |
| `["return",a...]` | Leave the function with its results |
| `["jump",[block,a...]]` | Continue in the block with these inputs |
| `["switch",a,[[n,block,a...]...],[block,a...]]` | Compare the `i32` a with each n and take that edge, or the last edge if none is equal |
| `["tail",f,a...]` | Leave the function and call f in its place, which has the same results |
| `["tail_ref",r,a...]` | The same through a [reference](references.md) r |
| `["trap"]` | Stop the run |

A switch has at least one case, and its cases ascend as signed numbers, so
no two are equal. It always has the last edge, so there is no value
without an edge. An unwanted value goes to a block that traps.

## Nothing is undefined

Every instruction of a valid module has one result or one trap for every input. Division
traps for a divisor of zero and nowhere else: the smallest number divided by -1 is
itself with the remainder zero, as [integer
division](../../lyren/.x/spec/16-division.md) requires. A shift takes its count modulo
the width, so it has a result for every count. A load or a store traps outside of the
memory before it changes anything. Inside, every byte has a value from the start, 0 or
that of the [start data](data.md).

A language can be stricter than the instruction. In Lyren a shift by the width or more
[fails](../../lyren/.x/spec/30-execution.md#operation-preconditions), and so does a
division by zero. A lowering from Lyren emits that comparison as a `switch` with a
failure edge in front of the instruction. It drops both only on checked evidence that
the input is in range. The [rule for the
optimizer](../optimizations/rule.md#what-every-instruction-does) says the same.

There is no flag that promises something about an operation, no value that
poisons others and no ending that claims it is never reached. The rule also
[lists](../optimizations/rule.md#what-coda-cannot-say) what has no encoding
and why.

So a pass may use only what the module shows or what a checked fact says, and otherwise
it keeps the check. Facts will be lists beside `results` and `blocks` that name
functions and values by their numbers, so instructions need no new form. A reader must
be able to check a fact again. It refuses a field that it does not know (P4), and so
does this one, since no kind of fact is defined yet.

A guess, such as one from a profile, is a `switch` that tests it. One edge
leads to the version for the guess and the other to the ordinary code.

## Refusals

The verifier is silent for a valid module. Any other gets one line on
standard output, then a trap.

```sh
lyr build //coda/graph:verify --profile release
P=.work/release/coda+graph
"$P/verify" < coda/examples/sum.json
```

The other tools are built like this one. The [first page](../README.md#try-it)
shows how to do it on a Mac.

The reader checks the text first and stops at the first fault. The number
after `@` counts the bytes before the one at which it stands.

| Code | Reason |
| --- | --- |
| P1 | Malformed input |
| P2 | A string that is not a name |
| P3 | A number outside the signed 32-bit range, or a charge or room of more than 2147483647 |
| P4 | A missing, unknown or misplaced field, or another version |
| P5 | A second function or export of one name, or at the end a name without a function |
| P6 | More than 128 types or operands in one list |
| P7 | A block or value number above 65,535 |
| P8 | An unknown type, instruction or ending, or an empty list of start data or of imports |
| P9 | A limit of the table below, or one for [signatures](references.md#limits) |
| P10 | A segment of start data that begins before the end of the one before or leaves the memory |
| P11 to P13 | A result, a length or a system call that an [import](imports.md#refusals) cannot have |

Then the graph is checked, one function after the other. A refusal such as `G2@sum.3.1`
names the function, the block and the instruction, where the ending counts as the
instruction after the last one. The offsets of the text play no part, so passes can
check their own output. Start data belongs to no function. Without a memory for it the
refusal is `G7@data`, and it comes first. [Imports](imports.md#refusals) and then
[exports with a reference](references.md#refusals) follow.

| Code | Reason |
| --- | --- |
| G1 | An operand is not an earlier, visible value |
| G2 | An input has another type than the place requires |
| G3 | A return, an edge or a call has another number of inputs |
| G4 | An edge leads to no block or to block 0 |
| G5 | A case of a switch is not greater than the one before it |
| G6 | A tail call to a function or a reference with other results, or to an import |
| G7 | A load, a store, an [atomic form](atomics.md#refusals), a `copy`, a `fill` or a `send` in a module without memory, or `enter`, `leave` or `room` in one without room. Also start data without memory |
| G9 | More than 16,384 values, a block with more than 65,535 instructions, or a reference with one [signature](references.md#limits) too many |
| G10 | A [reference](references.md#refusals) to an import, or in the inputs or results of an export |
| G11 | An [order](atomics.md#orders) that an atomic form does not permit. This comes before a missing memory |

Within a function the targets of all edges come first (G4). After that the blocks are
checked in order and their instructions in order. For each one the number of inputs is
compared first, then each operand from left to right: its value, then its type. The
second operand of a pair must have the type of the first. A missing memory or room (G7)
comes before the operands. The cases of a switch are checked in order, each against the
one before it (G5) and then as an edge.

| Limit | |
| --- | --- |
| Functions, and names in all | 4,096 |
| Bytes of all names, each with one more | 65,536 |
| Blocks of a function | 4,096 |
| Instructions of a block | 65,535 |
| Values of a function | 16,384 |
| Cases of a switch | 1,024 |
| Cells of a function | 240,000 |
| Cells of a module | 1,200,000 |
| Pages of memory | 65,536, which is 4 GiB |
| Bytes of start data | 16,777,216 |

The graph stores numbers in cells of two bytes. [code.lyr](code.lyr) lists
the cells of every form. The function in the example takes 45.

A native tool has a [budget of
instructions](../../lyren/compiler/backends/native/README.md) of five billion units for
each MiB that it asks for, and ends with status 1 and no answer when it has spent them.
So each tool first counts the work for a module, which is its cells, sixteen more for
each block and each import, and one for each result of a call.
[Signatures](references.md#limits) count too. The verifier asks for 11 MiB. For more
than 1,900,000, where 25 bytes of [start data](data.md) count as one, it prints
`unsupported size` and ends with status 1. Checking takes at most 28,000 units for each
one of these. Only a text with much white space, or with very long names in most calls,
can still spend the budget. None of this is a verdict about a module.

The largest tool of this repository is the [generator](../../lyren/generate/README.md).
In December 2026 its image had 249,693 records. The module took 532,000 cells and
808,000 units of work, and 642,000 and 992,000 after the passes. The longest image that
[C0](../../lyren/bootstrap/b0/README.md#length) writes has 458,752 records. With the same
shares that is a module of 1,180,000 cells and 1,830,000 units, so the reader and the
verifier take any program of C0 that looks like this one. The
[optimizer](#size-of-a-request) takes less, since it does more for each unit. A lowerer
can take [several runs](../machine/README.md#several-runs), but each of them reads the whole
module.

## Run a module

The [reference interpreter](run.lyr) defines what each instruction does. It
reads a line with the fuel, the name of an export and its inputs, then a
module, which it verifies first. Inputs are signed decimal numbers, and an
`i64` is written as its low and its high half. A module that reads gets what
stands behind the line break after the module.

```sh
{ echo '100 sum 5'; cat coda/examples/sum.json; } | "$P/evaluate"
```

This prints `return 15`. One unit of fuel pays for one transition of the
[execution rules](../.x/spec/semantics.md#execution), an instruction or the
ending of a block. This run takes 29.

The budget of a module that [spends units](#actions) is 4,294,967,295. A smaller
one stands behind the fuel, as in `100/40 main`. What the module writes comes
first in the output and ends with a line break. The answer follows, and then a
line such as `spent 40` if the module has spent any units.

| Answer | Exit | Meaning |
| --- | --- | --- |
| `return A...` | 0 | The results as signed numbers, an `i64` as two halves |
| `trap` | 0 | The run ended in a trap |
| `stop N` | 0 | The module ended the run with this status |
| `exhausted` | 0 | The budget had fewer units left than the module wanted to spend |
| `inconclusive fuel` | 0 | No unit of fuel was left, or the run took more [steps](#run-a-module) than this tool can do |
| `inconclusive room` | 0 | The frames filled the 342,304 bytes for them, or the module has more than 40,000 blocks, more than 216 pages of memory or more [start data](data.md) than fits |
| `inconclusive import` | 0 | The module has [imports](imports.md), and this tool knows no foreign code |
| `inconclusive stream` | 0 | The module sends to another stream than 1, which is the output. This one takes every byte |
| `P...`, `G...`, `unsupported size` | 1 | The [refusal](#refusals) of the module. Offsets count from its start |
| `malformed request` | 1 | The line does not have the form above |
| `unknown export` | 1 | The module does not export the name |
| `wrong number of inputs` | 1 | The export takes other inputs |

A frame has 16 bytes and 8 for each value of its function. A tail call
reuses the frame, so it can repeat without end.

This tool asks for 15 MiB, and so it has 15 times the budget of a tool with one
and takes modules of up to 375,000 units of [work](#refusals). It counts what its
own work costs in steps and stops with `inconclusive fuel` before that budget is
spent. A run has 3,000,000 steps less two for each unit of work for the module.

| Transition | Steps |
| --- | --- |
| Most of them | 1 |
| `and`, `or`, `xor` | 2 for `i32` and 3 for `i64`. The same in an [`atomic_rmw`](atomics.md) |
| A division of `i64` words | 9 |
| An operation on floats | [1 to 8](floats.md#in-the-interpreter) |
| An edge or a tail call | 1, and 1 for each value that it passes |
| A call or a return | 1, and 1 for every two values. The same for a call through a [reference](references.md) |
| `send` | 1, and 1 for each byte |
| `copy`, `fill` | 1, and 1 for every 32 bytes, or a part of 32 |
| A switch | As its edge, and 1 for every five cases, or a part of five, that it passes over after the first |

## Compile a module

[compile_main.lyr](compile_main.lyr) verifies a module and writes it as
WebAssembly. The output exports the same names and uses functions with
several results and the tail calls of WebAssembly 3. A module without
imports, memory or actions has no imports, no memory and no globals here either.

```sh
"$P/compile" < coda/examples/sum.json > "$P/sum.wasm"
```

Every value has a local of its own, and an edge sets the inputs of its target after it
has read all its operands. A signed division has code around it, since WebAssembly traps
where the smallest number is divided by -1 and Coda does not. So has an operation on
floats that can [make a NaN](floats.md#in-webassembly). All other operations have an
instruction that does the same. [References](references.md#in-webassembly) need a table.

Actions and charges add only the WebAssembly sections that a module needs:

- A module with `memory` gets one memory whose minimum and maximum are its
  page count, exported as `memory` unless an export of the module already
  has that name. Each load and store emits the one of its width, such as
  `i32.load16_u` or `i64.store`, with alignment 1 and offset 0. `copy` and
  `fill` emit `memory.copy` and `memory.fill`, which check before they write.
- [Start data](data.md) becomes a data section with an active segment for each of its
  own. An engine can have a limit for their number, such as 100,000.
- `check` tests `i32.eqz` and runs `unreachable` inside an `if`.
- `read` and `write` import `env.read: () -> i32` and `env.write: (i32) -> ()`
  only when used, shifting every defined function index in calls, tail calls
  and exports by the number of imports. `write` masks its operand to its low
  byte before calling `env.write`.
- [Imports](imports.md#in-webassembly) from `"wasm"` stand behind these two. The exports of
  such a module keep the rules of a library.
- `room`, `enter` and `leave` use a mutable `i32` global initialized to the
  module's `room` value. `enter n` checks with `i32.lt_u` and traps on
  shortage before subtracting `n`; `leave n` adds `n` modulo 2^32.
- `spend` uses a mutable `i64` budget global initialized to 4,294,967,295
  and a mutable `i32` global exported as `__coda_trap_code` initialized to
  0. When fewer than `n` units remain (`i64.lt_u`), `spend n` leaves the
  budget unchanged, sets `__coda_trap_code` to 20 and executes
  `unreachable`, since WebAssembly has no distinct *exhausted* stop. A host
  can inspect `__coda_trap_code` after a trap to distinguish exhaustion from
  a trap.

WebAssembly has no jump to any place, so [shape.lyr](shape.lyr) finds a
nesting for the blocks. A block that several forward edges reach is a join.
It stands behind a `block` inside of the block that dominates it, and an
edge to it leaves that `block`. A block with an edge from behind opens a
`loop`. Every other block has one edge to it and stands in place of that
edge. A block that no path reaches is left out.

A module that the verifier refuses gets the same line here. A valid one can
still be more than this compiler does. Then it prints one of these lines
and ends with status 1. This is no verdict about the module, and the
interpreter runs it.

| Answer | Reason |
| --- | --- |
| `unsupported imports` | The module has an [import](imports.md) that does not come from `"wasm"` |
| `unsupported type`, `unsupported instruction` | The module has [atomic forms](atomics.md#the-other-tools) |
| `unsupported instruction` | The module uses `send` or `stop` |
| `unsupported loop with two entries` | A loop can be entered at two blocks, so no nesting has its shape |
| `unsupported size` | The [work](#refusals) for the module and one unit for every 200 bytes of start data are more than 520,000 (`compile_wasi`: 85,000), there is more [start data](data.md) than fits, or its types, imports, table, memory, globals, exports and code take more than 1,048,576 bytes |

A WebAssembly engine has its own limit for the depth of calls and for memory size. Where
the interpreter says `inconclusive room`, an engine traps or stops at another depth.

[wasi_main.lyr](wasi_main.lyr) (`//coda/graph:compile_wasi`) compiles a module
with an exported `main : () -> ()` to a standalone WASI Preview 1 command
module. It exports `_start` (calling `main`), `memory` and the module's
exports, imports `wasi_snapshot_preview1.fd_read` and `fd_write` only when
used, and places a 16-byte iovec scratch area at page `M` (`M * 65536`)
with bounds checks against `M * 65536` when user memory is present. It
refuses with `unsupported missing main`, `unsupported main signature` or
`unsupported memory export` when the entry contract is not met. An
[import](imports.md#in-webassembly) has to be a function of WASI Preview 1.

## Optimize a module

[optimize_main.lyr](optimize_main.lyr) verifies a module, runs passes over it
and prints the result as a module. The first line has the word `write` and
then the passes in their order. With `report` it prints what they did. With
`some` it runs as many of them as [fit](#size-of-a-request).

```sh
{ echo 'write fold dead'; cat coda/examples/sum.json; } | "$P/optimize"
{ echo 'report fold dead'; cat coda/examples/sum.json; } | "$P/optimize"
```

| Pass | What it does | Rows of the [plan](../optimizations/values.md) |
| --- | --- | --- |
| `fold` | Computes operations on literals. Replaces one that always gives an input or the same number, such as `x * 1` or `x - x`. A switch on a literal becomes a jump. Finds tests with a [shorter form](shorter.md) | S1, S2 |
| `dead` | Leaves out instructions, dead calls to proven pure and total functions, and inputs of blocks that nothing needs | S5, I6 |
| `share` | Uses an earlier value again if it has the same operation and operands and its block dominates this one. The order of the operands of `add` and the like does not matter. It compares at most three unequal pairs for each value of the function, so an equal value may stay in a function where many have one hash | S4 |
| `pure` | Uses the results of an earlier call to the same proven pure and total function with equal operands when its block dominates this one | S4, I6 |
| `ranges` | Finds the least and the greatest number that a value can have, and decides operations, checks and switches by them | S7, S12, C4, K1 |
| `inputs` | Drops an input of a block if every edge gives it the same value or literal. An edge around a loop can also give it back to itself | C3 |
| `line` | Makes a switch with equal edges a jump. Joins a block to the only jump that leads to it. Leaves out an empty block that only jumps on | C1 |
| `thread` | Where a jump leads to a test whose answer it settles, such as a test of the 1 or 0 that it hands over, it goes on to where that test leads. Charges, literals and at most 6 operations of each block on the way that cannot trap are copied in front of the jump, over at most 12 edges. The header of a loop stays, and so does a block with a value that is used behind it. A literal used there moves to the entry | C5 |
| `charges` | Joins two `spend`, `enter` or `leave` charges of one kind in a block if their sum is at most 2147483647 and nothing between them forbids it, as the [charge rules](../.x/spec/semantics.md#charges) allow | K5 |
| `loads` | Forwards stored values and eliminates repeated `load8` and `load32` instructions at the same address within a basic block when no store or call intervenes (`store8` forwards only values provably in `0..255`). Any other write clears what it knows, and `load16` and `load64` stay | [M6](../optimizations/memory.md) |
| `hoist` | Moves loop-invariant pure, non-trapping computations (and loop-local constants that feed them) out of single-entry natural loops into a ready preheader block | [L2](../optimizations/loops.md) |

Every pass also leaves out the blocks that no path reaches any more (C2).

A pass [finds out](stand.lyr) which value or literal can stand for each value and which
values are needed. [rewrite.lyr](rewrite.lyr) then writes the function again, and the
verifier checks the new code. If it refuses that code, the function stays as it was. The
report names the refusal, as in `dead main refused G1@main.0.0`. So a mistake in a pass
can never make a module invalid. It can still make a valid module that computes
something else. Only a [comparison of
runs](../../tests/compiler/coda/graph/README.md#passes) finds that.

- A division stays unless its divisor is a literal other than zero, since it
  may trap. `x / x` is not 1.
- A repeated division can share the earlier result. It only comes after the
  earlier one if that did not trap.
- A call stays when nobody reads its results unless [summary.lyr](summary.lyr)
  proves that its callee has no action, cannot trap and always terminates
  (no reachable CFG cycle and no call-graph cycle via `call` or `tail`). `halt`
  also knows some that never come back.
- Two dominated calls to the same proven pure and total function with equal
  operands can be shared by `pure`, including across actions and for calls
  with several results.
- An [action](#actions) stays, and so does the order of the actions. Only a check that
  never fails or a redundant load whose address and bounds were already proved in the
  same block goes. A load with no earlier dominating access at that address may trap
  even when nobody reads it, and any store or call clears known memory facts.
- A switch or a loop that decides nothing stays. It may run forever.

No pass runs another one. `line` and `inputs` show more to `fold` and
`share`. A test that is one value for all its uses tells `ranges` more, and
`dead` takes what the others leave. So this order does most of the work:

```text
line inputs fold share ranges line inputs fold share ranges dead line
```

The [passes on calls](#passes-on-calls) come before all of these, as
`inline inline loop uncalled`.

A program of C0 needs fewer of them. The line `all` stands for `some` with these:

```text
ranges halt inputs line inline uncalled given fold ranges share embed uncalled thread
ranges line loads hoist charges dead
```

`./x boot` and [`lyr build`](../arch/x64/README.md#programs-of-lyr-build) use it.

A line of the report has the pass, the function and how many values and
switches it changed. The last line has the cells before and after.

| Answer | Exit | Meaning |
| --- | --- | --- |
| The module or the report | 0 | |
| `P...`, `G...` | 1 | The [refusal](#refusals) of the module |
| `malformed request` | 1 | The line does not start with `write`, `some` or `report` |
| `unknown pass` | 1 | A word names no pass |
| `unsupported size` | 1 | The request is [too much](#size-of-a-request). A report can have lines before it |

This tool asks for 15 MiB of memory. It needs only a part of them, but the
budget of a program grows with its memory.

### Size of a request

A request has a price, and 72,000,000 is the most. To read, check and print the module
costs 31 times its [work](#refusals), and 3 for each byte of start data. Each pass costs
6 to 40 times the work of the module at that moment, as `cost` in
[passes.lyr](passes.lyr) says. So any single pass fits for 1,000,000 units of work, all
passes in the first order above fit for 202,000 and those of `all` for 163,000.

Passes that change one function without a look at others go over each function together
if they follow one another, so it is only read, checked and written once. `dead`,
`pure` and the passes on calls do not. A report has all functions of one pass together,
so it takes longer. What it says is the same.

For a larger module write `some` in the place of `write`. The answer is the module if
all passes fit. Else it is the request for the passes that are left, with the
module behind it, and goes into the tool once more:

```text
some fold ranges share embed uncalled thread ranges line loads hoist charges dead
{"version":1,"exports":["main"],"functions":[
...
```

If the first of these passes is too much alone, the answer is `unsupported size`. The
boot then [leaves it out](../../lyren/build/native_darwin.md#a-pass-that-is-too-much) and
sends the others.

### Bounds of numbers

The pass `ranges` keeps the [bounds of each number](bounds.md) and drops what they decide.

### Passes on calls

These passes change how functions call each other.

| Pass | What it does | Rows of the plan |
| --- | --- | --- |
| `inline` | Writes a function in the place of each call to it, if it has one block, at most 32 instructions, no call, also none through a reference, and a `return` | [I1](../optimizations/program.md) |
| `given` | Drops an input of a function if every call gives it the same number and it has no [reference](references.md#in-the-passes). The function gets a literal instead | [I3](../optimizations/program.md) |
| `embed` | Writes a function with up to eight blocks in the place of each call to it, if it weighs at most 20. That is one for each block and for each instruction other than a literal or a charge. It may call others, but not itself, and no edge may lead back | [I1](../optimizations/program.md) |
| `loop` | Makes a tail call of a function to itself a jump, if that pays. The function gets a new first block, since no edge may lead to that one | [C9](../optimizations/values.md) |
| `halt` | Ends a block with a `trap` behind a check of the literal 0 and behind a call to a function that never comes back | [C2](../optimizations/values.md), [I6](../optimizations/program.md) |
| `uncalled` | Leaves out the functions that no export reaches through calls and [references](references.md#in-the-passes) | [I7](../optimizations/program.md) |

`inline` takes the bodies as they were before the pass, so another round is
needed for a function that became a leaf by it. A leaf calls nothing, so
the calls never form a cycle and no run needs more frames than before. The
instructions keep their order, and a division still traps where the call
was.

`embed` ends the block of the call in front of what the function's first block decides.
What stands behind the call gets a new block, whose inputs are the results. A tail call
in the function becomes a call. It takes the frame that the function had, so again no
run needs more frames. The pass also takes the bodies as they were before it. All
calls together may bring three quarters of the [work](#refusals) of the module. If those
of one function would bring more than is left, all of its calls stay.

A large module gets a [budget](embed.md) for the pass, so that those behind it still fit.

In a program of C0 the pass does more behind `given` and the passes after it, when the
functions are smaller. Early on it makes the code larger and the program slower.

`given` counts an input that a function hands on as what its own callers give it, so a
number goes through chains and rings of calls. An export can get any input, and its
inputs stay. The calls and the functions only fit each other after all of them have
changed. So the verifier looks at the whole module then, and if it refuses one
function, all of them stay as they were. The report says `given refused` and the
place.

A number can also go through the memory. The `main` of a [lifted](../lift/README.md)
program stores where its free memory starts and calls the function that loads this
first. If `main` is the only export, each of the two runs once, and nothing comes
between the store and the load, then the loaded number is known. This makes the
address of the arena a literal in the whole program.

`halt` finds the functions in which no path leads to a `return`, or to a tail call of a
function that may come back. Such a path ends in a trap, turns in a loop for ever or
calls another function of this kind. The pass looks through the module at most four
times for those. A function that only calls itself for ever is not one of them, since
its tail call counts as one that may come back. Most of these functions write an error
and stop. What a caller has behind the call then needs no register and no way back into
the rest of its code, and `ranges` knows more behind the test in front of it. The
literal 0 has to stand in the block of the check. So `ranges` comes first, since it
writes one there for a test that always fails.

`loop` counts steps of the compiled WebAssembly before it changes a function. A tail
call takes one step for each input and one for the call. A jump takes two for each
input, since it also stores the value, and one for the branch. An input that no turn
changes costs the jump nothing, once `inputs` has dropped it. For n inputs, of which m
change, and t turns in each call of the function, a loop pays if

```text
(t + 1) * (2 * m + 1) < t * (n + 1)
```

The new first block makes the one jump more. A module does not say how often
a function turns, so the pass takes t as 8. If a call makes fewer turns, it
loses at most 2 * m + 1 steps. The engine confirms these counts in
[steps.txt](../../tests/compiler/coda/graph/steps.txt). A native target has
other costs and will need a rule of its own.

In the report `inline`, `embed` and `loop` count calls, and `halt` counts the blocks
that end earlier. `given` counts the inputs that a
function loses, its calls that give less and the load. `uncalled` has a line with the
number 1 for each function that goes. `too large` stands for a function that would
have more than 131,072 bytes of cells or 4,096 blocks, or for which the module has no
room: a pass can make it three times as large at most.

## Files

Each file is a [module](../../lyren/build/packages.md#modules) of the package
`coda` and imports others by name. The six that end in `_main` are the programs. The
[configuration](.config.lyr) lists them all.

| Program | Target |
| --- | --- |
| [check_main.lyr](check_main.lyr) | `//coda/graph:verify` |
| [run_main.lyr](run_main.lyr) | `//coda/graph:evaluate` |
| [compile_main.lyr](compile_main.lyr) | `//coda/graph:compile` |
| [wasi_main.lyr](wasi_main.lyr) | `//coda/graph:compile_wasi` |
| [optimize_main.lyr](optimize_main.lyr) | `//coda/graph:optimize` runs passes and checks each new function |
| [halves_main.lyr](halves_main.lyr) | `//coda/graph:narrow` writes a module [without words of 64 bits](halves.md) |

| File | Contents |
| --- | --- |
| [places.lyr](places.lyr) | Where a tool keeps a module, and so the limits |
| [cells.lyr](cells.lyr) | Numbers of two and four bytes |
| [words.lyr](words.lyr) | The words of the format and the operations |
| [text.lyr](text.lyr) | JSON from standard input, and lines of output |
| [names.lyr](names.lyr) | Functions by name |
| [reader.lyr](reader.lyr), [parts.lyr](parts.lyr) | The text of a module into cells, and pieces that its imports take too |
| [imports.lyr](imports.lyr), [boundary.lyr](boundary.lyr) | [Imports](imports.md) in the cells, and how they are read |
| [types.lyr](types.lyr), [signatures.lyr](signatures.lyr) | The text of a type, and the number of each signature of a [reference](references.md) |
| [code.lyr](code.lyr) | Steps through the cells |
| [dominators.lyr](dominators.lyr) | The block above each one, found in nearly linear time |
| [flow.lyr](flow.lyr) | Blocks, their order and which ones dominate others. A small function has a quicker search for that |
| [homes.lyr](homes.lyr) | The block and the type of each value |
| [work.lyr](work.lyr) | How much a tool has to do for a module |
| [starts.lyr](starts.lyr) | The place and the work of each function |
| [segments.lyr](segments.lyr), [filled.lyr](filled.lyr) | [Start data](data.md) in a tool, and as a part of a WebAssembly module |
| [check.lyr](check.lyr) | The rules of the graph |
| [number.lyr](number.lyr), [floats.lyr](floats.lyr) | What each operation computes, and the same for [floats](floats.md) |
| [kinds.lyr](kinds.lyr) | Whether a module has only words, for the tools that know no floats, no references and no atomic forms |
| [bounds.lyr](bounds.lyr) | The least and the greatest number that an operation can give, and what a result says about the inputs |
| [request.lyr](request.lyr) | The line in front of a module that is run |
| [state.lyr](state.lyr) | The memory, the budget and the room of a run, and what each action does to them |
| [orders.lyr](orders.lyr), [atomics.lyr](atomics.lyr) | Which orders an [atomic form](atomics.md) permits, and what it does in a run |
| [run.lyr](run.lyr) | The interpreter |
| [shape.lyr](shape.lyr) | The nesting of blocks for WebAssembly |
| [binary.lyr](binary.lyr) | Numbers in the binary format |
| [wasm.lyr](wasm.lyr), [real_ops.lyr](real_ops.lyr), [table.lyr](table.lyr) | One function as WebAssembly, its operations on floats, and its [references](references.md#in-webassembly) with their table |
| [host_call.lyr](host_call.lyr), [host_type.lyr](host_type.lyr), [preview1.lyr](preview1.lyr) | [Imports in WebAssembly](imports.md#in-webassembly): a call, their types and entries, and the functions of WASI Preview 1 |
| [library.lyr](library.lyr) | What an export does around its function if the module has imports |
| [stand.lyr](stand.lyr) | What a pass knows about the values of a function |
| [notes.lyr](notes.lyr) | What holds for the numbers of values in one block and those below it |
| [interface.lyr](interface.lyr) | The inputs of all functions, and which of them go |
| [shorter.lyr](shorter.lyr) | Tests that need fewer instructions, and literals that stand in their way |
| [pen.lyr](pen.lyr) | The space for new code |
| [rewrite.lyr](rewrite.lyr), [graft.lyr](graft.lyr) | The function written again with that, and a function in the place of a call to it |
| [fold.lyr](fold.lyr), [ranges.lyr](ranges.lyr), [dead.lyr](dead.lyr), [share.lyr](share.lyr), [pure.lyr](pure.lyr), [inputs.lyr](inputs.lyr), [line.lyr](line.lyr), [charges.lyr](charges.lyr), [loads.lyr](loads.lyr), [hoist.lyr](hoist.lyr), [thread.lyr](thread.lyr) | The passes on one function |
| [summary.lyr](summary.lyr) | Whole-module function summaries: actions, traps and divergence |
| [inline.lyr](inline.lyr), [embed.lyr](embed.lyr), [given.lyr](given.lyr), [loop.lyr](loop.lyr), [halt.lyr](halt.lyr), [uncalled.lyr](uncalled.lyr) | The passes on calls |
| [print.lyr](print.lyr) | Cells as the text of a module |
| [passes.lyr](passes.lyr) | The words of the passes |
| [halves.lyr](halves.lyr), [wide.lyr](wide.lyr), [helpers.lyr](helpers.lyr), [ink.lyr](ink.lyr) | A module [without words of 64 bits](halves.md): the walk, the operations, the functions for products and divisions, and the space for new code |

The [suites](../../tests/compiler/coda/graph/README.md) have a case for each code, for both
sides of each limit and for each answer of the interpreter, the compiler and the optimizer.
