# Verifying, running, compiling and optimizing Wire v1

[Suite 3](verify.lyr) gives the
[verifier of Wire v1](../../../../coda/graph/README.md) one module for each line
of [cases.txt](cases.txt) and compares the exact answer: silence and status 0,
or one line and status 1.

```text
NAME | MODULE | EDIT | ANSWER
```

MODULE is a file of [modules](modules/) without its extension, or `sum` for
the [example](../../../../coda/examples/sum.json) of the format. EDIT is `-`,
or `OLD => NEW` to replace the first OLD in its text. An OLD that the text
does not have fails the suite. ANSWER is `valid` or the whole refusal.

For the module `limit`, EDIT is a request to [limits.lyr](limits.lyr), which
writes a module of that size. Each limit has a line for the largest module
that fits and one for the next larger one. A tool also refuses a module that
could spend its budget, so rows of a few thousand blocks have such lines too.
The same program writes a byte behind a module that a line of a table cannot
hold.

| Module | Shows |
| --- | --- |
| [joins](modules/joins.json) | Two branches that meet, and a block that nothing reaches |
| [crossing](modules/crossing.json) | A branch that joins the other one halfway |
| [entries](modules/entries.json) | A loop with two entries |
| [calls](modules/calls.json) | Calls with several results, tail calls, both types and a switch |
| [moves](modules/moves.json) | An edge that swaps two values, recursion, and division |
| [basics](modules/basics.json) | One operation in each function, and a call |
| [late](modules/late.json) | A function with 17 inputs behind the one that calls it |
| [passing](modules/passing.json) | More inputs and results than aarch64 has registers for, in calls, tail calls and an export |
| [spread](modules/spread.json) | One input and 17 results |
| [costly](modules/costly.json) | Endless loops of transitions that take long |
| [names](modules/names.json) | Two names with the same place in the table of names |
| [literals](modules/literals.json) | The numbers on both sides of each length that WebAssembly has for a literal |
| [memory](modules/memory.json) | Loads and stores on both sides of the end of the memory |
| [effects](modules/effects.json) | Input, output, units and nested calls |
| [room](modules/room.json) | What is left of the room for frames |
| [sends](modules/sends.json) | Bytes for a stream from each end of the memory, behind waiting output and in the middle of units, and a run that ends with a status |
| [flat](modules/flat.json) | Accesses of two and eight bytes, `copy` and `fill` at each end of the memory, over each other and between other actions |
| [data](modules/data.json) | Start data at both ends of the memory, two segments that touch, and the zeros around them |
| [scattered](modules/scattered.json) | Segments a few bytes apart, on both sides of the distance at which [programs](../../../../coda/system/README.md#start-data) copy them apart, over the end of a page and at the end of the memory |
| [unread](modules/unread.json) | Start data in a module without a load |
| [ranges](modules/ranges.json) | `copy` and `fill` of words and single bytes, up, down and at both ends of the memory, with all registers in use, and the wide accesses with values in registers, in slots and as literals |
| [imports](modules/imports.json) | An import of each origin, with each type at the boundary |
| [floats](modules/floats.json) | Each [operation on floats](../../../../coda/graph/floats.md) with each type. The bits of a NaN through memory, an edge and a call, a sum over a loop, and endless loops of the operations that take long |
| [scalars](modules/scalars.json) | Floats at the boundary of an export for C, beside words, without an action |
| [made](modules/made.json) | Floats that no list of types and no literal names |
| [rounded](modules/rounded.json) | Rounding, subnormal numbers and each source of a NaN, checked by the module itself, conversions to words at their ends, and a conversion right where the units end |
| [system](modules/system.json) | System calls of Linux with each type at the boundary, ranges at the end of the memory, and calls between other actions |
| [process](modules/process.json) | The [services of the process](../../../../coda/graph/imports.md#services-of-the-process), and a function that calls one in a second process with the same memory |
| [callbacks](modules/callbacks.json) | A system call with the reach `"all"`, without a `room` |
| [system_far](modules/system_far.json), [system_half](modules/system_half.json) | Ranges of system calls in memories that end at 2^32 and at 2^31, with lengths and factors on both sides of 2^31 |
| [references](modules/references.json) | [References](../../../../coda/graph/references.md) over an edge, as an input and as a result, to a function that takes one, in tail calls that need one frame, and to functions that write, store and trap |
| [referred](modules/referred.json) | References in front of each pass, see [below](#passes) |
| [atomics](modules/atomics.json) | Each [atomic form](../../../../coda/graph/atomics.md) with each width, a lock and a fence |
| [fullest](modules/fullest.json) | The last bytes of the largest memory that the interpreter keeps |
| [ordered](modules/ordered.json) | Atomic forms and fences in front of each pass, see [below](#passes) |
| [pointed](modules/pointed.json) | A reference that no list of types names |
| [through](modules/through.json) | A reference that is used twice, over a call and in blocks below its own |
| [indirect](modules/indirect.json) | Calls through references right where the units or the room end, with inputs in other places and on the stack, and cycles of them whose charges show no bound |
| [called](modules/called.json) | The same kinds of calls as a [program of this machine](../../../../lyren/build/tests/README.md) |
| [most](modules/most.json) | A memory of 1 GiB and its last bytes |
| [top](modules/top.json) | The largest memory, which ends at 2^32: accesses, `copy` and `fill` at its end, at literals around 2^31 and with more values than registers |
| [top_long](modules/top_long.json) | A word of 64 bits in the largest memory |
| [top_data](modules/top_data.json), [top_send](modules/top_send.json) | Start data on both sides of 2^31 and up to the last byte of the largest memory, and that byte for a stream |
| [frames](modules/frames.json) | Functions that give back all room that they take, over branches, loops and calls |
| [unlike](modules/unlike.json) | A function that takes 65,535 bytes of room on one way and fewer on the other |
| [nested](modules/nested.json) | Two calls that fill the room, tail calls in a circle, and cycles of calls whose charges show no bound |
| [wide](modules/wide.json) | More calls than a stack of 8 MiB holds, and all of them have room |
| [charges](modules/charges.json) | Units and room in each size that an instruction of aarch64 can hold, and those that it cannot |
| [places](modules/places.json) | Addresses that are literals, checks behind a comparison, and a routine for a byte with all registers in use |
| [spent](modules/spent.json), [pages](modules/pages.json) | All units of a program, with no memory and with 17 pages |
| [streaks](modules/streaks.json) | Several bytes of the input or the output in a row, as words, as halves, in the wrong order, and where units, room or bytes end in between |
| [deep](modules/deep.json), [long](modules/long.json) | Many open calls, and more output than a buffer holds |
| [unknown](modules/unknown.json) | An instruction that does not exist |

A refusal tells little unless the same module without the fault is valid,
so each module has a line of its own with `-`. To see whether the suite
notices a wrong rule, change one in [check.lyr](../../../../coda/graph/check.lyr)
or [flow.lyr](../../../../coda/graph/flow.lyr) and run it again. A line has to
fail.

[paths.lyr](paths.lyr) holds the dominators to their definition. It makes 300
random graphs of up to 31 blocks, many of them with loops that have several
entries. For each pair of blocks it looks for a way from the entry to the one
without the other. It shares no code with
[dominators.lyr](../../../../coda/graph/dominators.lyr) and the quick search in
[flow.lyr](../../../../coda/graph/flow.lyr), and holds both to it.

[compile.txt](compile.txt) has the same form for the
[compiler](../../../../coda/graph/README.md#compile-a-module). It also refuses
what the verifier refuses, and says so before it says that a module is
unsupported.

## Runs

[Suite 51](runs.lyr) reads [runs.txt](runs.txt). Each line is
`NAME | MODULE | REQUEST | ANSWER`, a
[request](../../../../coda/graph/README.md#run-a-module) to the interpreter and
the whole answer. The answers were worked out from the rules by hand,
including the fuel: `sum 5` takes two transitions before its loop, five in
each round and two after it.

The lines of [actions.txt](actions.txt) have the same form. Their modules have
[actions](../../../../coda/graph/README.md#actions) and run in both the
interpreter and the WebAssembly engine, except requests with a budget of their
own (whose compiled modules use the default budget).
[Suite 64](../machine/README.md#programs) starts them as programs. A
request there can end with `< TEXT` for what the module reads, and then
with `> TEXT` for what it writes. An answer has a second line behind `; ` if
the module spent units:

```text
pay_exact | effects | 100/40 pay 3 > ABC | return 3; spent 40
```

The lines of [sends.txt](sends.txt) have this form as well. Their module
[sends](modules/sends.json) uses `send` and `stop`, which the engine and the model of
aarch64 do not have. So suite 51 asks only the interpreter, also after the passes and
with halves, and [suite 69](../linux/README.md) starts them as programs.

Those of [flat.txt](flat.txt) have it too, for the module [flat](modules/flat.json) with
`load16`, `load64`, `store16`, `store64`, `copy` and `fill`. The interpreter and the engine
run them. Each run is also wrapped as a program for WASI, whose scratch page lies right behind
the memory, so a range that leaves the memory has to trap there without the help of the
engine. The suite builds that compiler with a limit one byte too far, and the engine has to
notice it. [flat.lyr](flat.lyr) holds each write to
a rule for the single byte: it is the new one where the action writes, and else the old one.
After a trap all 65,536 are the old ones. Its addresses and counts are drawn, and most lie at
an end of the memory. The suite also builds it with a copy that overwrites bytes before it
reads them, and it has to notice that.

Those of [data.txt](data.txt) read the [start
data](../../../../coda/graph/data.md) of [data](modules/data.json) and
[scattered](modules/scattered.json) and go
all of these ways, too. The suite also gives the interpreter the longest segment that it can
keep and one with a byte more. The programs for [Linux](../linux/README.md) and
[macOS](../machine/README.md) have start data as well, and the one for a
[board](../board/README.md) is refused.

Those of [floats.txt](floats.txt) compute with [floats](../../../../coda/graph/floats.md). They
go the ways of flat.txt, also after the passes. The engine sets the sign of each NaN that it
makes, as the standard permits, and the suite builds a compiler that keeps that NaN and has
to notice it. The results come from the same exact arithmetic
as those of floats.json below. Requests and answers give a float as its bits. `not_fused`
rounds a product to the number that the sum behind it takes away, so a fused operation would
leave a rest there. In `ruled` another order of the sums rounds elsewhere. The tables of
refusals for the compilers, for `narrow`, for a [board](../board/README.md) and for the
processors of [Linux](../linux/README.md) that know no floats have a line for a type and
one for an operation.

Those of [references.txt](references.txt) call through
[references](../../../../coda/graph/references.md) and go the ways of floats.txt. The answers
were worked out by hand, and `ref_identity_fuel` and `ref_identity_less_fuel` show what such a
call costs. `ref_tail_in_table` makes more tail calls than the engine has frames. The suite
also builds a compiler that makes ordinary calls of them, and the engine has to run out of
frames. The tables of refusals for `narrow` and the lowerers have a line for a type and one for
an operation here, too.

Those of [atomics.txt](atomics.txt) run the
[atomic forms](../../../../coda/graph/atomics.md) and have the same five parts. The numbers
come from a program in Python that keeps the memory as bytes. A run has one thread, so no
line shows a weak outcome. [atomics.lyr](atomics.lyr) holds each write to the rule for the
single byte as flat.lyr does, also behind a trap at an address that is no multiple of the
width. [atomic_cases.txt](atomic_cases.txt) has the form of cases.txt and goes through every
order and every pair of them. The tables of refusals have lines for these forms as well.

The interpreter cannot call an [import](../../../../coda/graph/imports.md). The lines
`import_unresolved`, `import_uncalled` and `import_service` of runs.txt show that it says so before the module
writes anything. All lowerers have a line in their tables of refusals.

[host.txt](host.txt) has the runs with imports, in the form of [wasi.txt](wasi.txt). The
engine gives them the [module `host`](../../wasm/README.md#execution-in-the-reference-engine),
whose functions give an input back or call the export `back`. A `*` in front of an export
runs it twice in one instance, and the answer is that of the second run. The module
[library](modules/library.json) holds the rules of an instance, [host](modules/host.json) the
types of words, [host_floats](modules/host_floats.json) those of floats and
[spans](modules/spans.json) both sides of the end of a range. The engine has no
host that goes on after a trap of an export, so no line shows that the call around it ends.

[numbers.json](numbers.json) has 532 results of the operations. They come
from Python, whose integers have no width, and cover the smallest and the
largest numbers, shifts by the width and halves with a carry.
[numbers.lyr](numbers.lyr) computes each row with the code that the
interpreter uses. Suite 3 starts it, and once more with one changed result, a
row that the program has to name.

[floats.json](floats.json) has 464 results of the arithmetic on
[binary32 and binary64](../../../../coda/graph/floats.lyr), and
[conversions.json](conversions.json) has 336 between those and words. The
results come from a program in Python that computes with integers and
fractions only, so no float of a processor has a part in them. They cover ties, the
subnormal numbers, both ends of each exponent, signed zeros, NaNs with other bits, and the
last number on each side that a word can hold. [floats.lyr](floats.lyr) computes each row,
and suite 3 starts it as it does for the numbers.

An answer that is a result or a trap also has to come from WebAssembly. The
suite compiles the module and runs it in the
[engine of the Wasm suite](../../wasm/README.md#execution-in-the-reference-engine),
which shares no code with Coda. A line may have a fifth part for what this
way answers instead:

| Fifth part | Meaning |
| --- | --- |
| `limit` | The run is too long, too deep or asks for more memory than the engine allows |
| `trap` | Exhaustion of the default budget stops with `unreachable` in WebAssembly |
| `unsupported ...` | The compiler prints this line |

[rows.lyr](rows.lyr) turns the table of numbers into a module, with
[rows.txt](rows.txt) as its form. Its function `main` computes every row and
compares the results itself. So the interpreter and the compiled code are
held to the results of Python too. The module `numbers` has the table, and
`wrong` has the table with one wrong result, which `main` has to name.

The suite also builds a compiler that writes an addition for each subtraction,
to show that the engine notices it.

[wasi.txt](wasi.txt) tests [wasi_main.lyr](../../../../coda/graph/wasi_main.lyr)
(`//coda/graph:compile_wasi`) in the same engine: standalone WASI Preview 1 modules
with `read`, `write`, `memory` (including out-of-bounds traps at the extra
scratch page `M * 65536`), `room`, `spend`, loops and preserved exports, as
well as refusals for missing or ill-typed `main`, for `"memory"` export
collisions and for a memory that leaves no page for the scratch bytes. The lines `wasi_host` call `fd_write` and `proc_exit` as imports of the module.

## Passes

Each line of [passes.txt](passes.txt) in [suite 52](passes.lyr) gives the
[optimizer](../../../../coda/graph/README.md#optimize-a-module) a module and a
request. The module and its edit have the form of cases.txt:

```text
NAME | MODULE | EDIT | REQUEST | ANSWER
```

| ANSWER | The optimizer has to |
| --- | --- |
| `= MODULE` | Print the text of this module |
| `! LINE` | Print the line and end with status 1 |
| `LINE; LINE` | Print these lines, a report |
| `> LINE` | Print a report that ends with this line |

| Module | Shows |
| --- | --- |
| [rules](modules/rules.json), [rules_folded](modules/rules_folded.json) | Each rule of `fold`, and beside them operations that have to stay |
| [turned](modules/turned.json), [turned_less](modules/turned_less.json) | A switch on `x = 0` looks at x, a literal stands in front of a comparison, and the last byte of a word needs no 64 bits. Beside them stand tests that look the same and have to stay |
| [quotients](modules/quotients.json), [quotients_less](modules/quotients_less.json) | Quotients and rests of divisors whose factor has 32 bits or one more, up to the largest word, and a quotient below a number. Beside that one stand tests that have to stay |
| [known](modules/known.json), [known_used](modules/known_used.json) | What `ranges` finds after a comparison, a mask, a test of a test, a case and a default. Beside each decision stands a test that looks like it and has to stay |
| [checked](modules/checked.json), [checked_less](modules/checked_less.json) | A check goes behind an equal or a stronger one, and decides a switch. One that only some ways to it have passed stays, and so does one that always fails |
| [actions](modules/actions.json), [actions_kept](modules/actions_kept.json) | A load that nobody reads stays, and so do two equal loads with a store between. A function with actions is written in the place of its call. A byte is below 256 |
| [repeated](modules/repeated.json), [repeated_shared](modules/repeated_shared.json) | Equal values below each other are shared. Those of two sides, of another type and of calls are not |
| [carried](modules/carried.json), [carried_dropped](modules/carried_dropped.json) | Inputs of a loop that never change go. Two that swap stay |
| [chain](modules/chain.json), [chain_straight](modules/chain_straight.json) | Blocks join, two empty ones go, and an endless empty loop stays |
| [joined](modules/joined.json), [joined_less](modules/joined_less.json) | `spend`, `enter` and `leave` charges join across allowed instructions and stop at each forbidden barrier and at the 2147483647 sum boundary |
| [loads](modules/loads.json), [loads_after](modules/loads_after.json) | Intra-block `store32`/`store8` forwarding and redundant `load32`/`load8` elimination across pure ops and writes; truncating `store8`, aliasing stores, calls, unused out-of-bounds loads and narrow-to-wide accesses stay |
| [flat_loads](modules/flat_loads.json), [flat_loads_less](modules/flat_loads_less.json) | A `load16` or `load64` keeps what `loads` knows and goes itself never, also if nobody reads it. A `store16`, `store64`, `copy` or `fill` between two equal loads keeps both. A `load16` is below 65536 |
| [hoisted](modules/hoisted.json), [hoisted_after](modules/hoisted_after.json), [hoist_actions](modules/hoist_actions.json), [hoist_actions_after](modules/hoist_actions_after.json) | Loop-invariant arithmetic chains, conversions, nested loops, sibling loops and diamond bodies hoist into ready preheaders; divisions, remainders, calls, actions, charges, two-entry loops and switch predecessors stay |
| [series_loop](modules/series_loop.json), [series_dropped](modules/series_dropped.json) | A loop made from a tail call loses the three inputs that no turn changes |
| [unused](modules/unused.json), [unused_gone](modules/unused_gone.json) | An input that only feeds itself goes. A division that may trap stays, and so does an unused call to endless recursion, the scenario `semantics_dead` |
| [pure_calls](modules/pure_calls.json), [pure_calls_dead](modules/pure_calls_dead.json), [pure_calls_shared](modules/pure_calls_shared.json) | Unused calls to proven pure and total functions (0, 1 and 2 results, transitive purity, nonzero literal division, diamond CFG) go in `dead`, and dominated repeated calls are shared in `pure`. Unknown-divisor or zero division, `trap`, loops and mutual recursion stay |
| [pure_effects](modules/pure_effects.json), [pure_effects_dead](modules/pure_effects_dead.json), [pure_effects_shared](modules/pure_effects_shared.json) | Unused calls to functions with any action, charge, transitive action or irreducible two-entry loop stay in `dead`, while pure calls are shared across `write` in `pure` |
| [hash](modules/hash.json), [hash_joined](modules/hash_joined.json) | A loop over helper functions. After two rounds of `inline` nothing calls the helpers |
| [series](modules/series.json), [series_loop](modules/series_loop.json) | The tail call of `series` becomes a jump, since two of its five inputs change. That of `ramp` stays, with two of four |
| [embedded](modules/embedded.json), [embedded_calls](modules/embedded_calls.json) | Functions of several blocks in the place of calls: twice in one block, with several results, a tail call, a call and a trap. One that turns, calls itself, never returns or weighs one too much stays |
| [foreign](modules/foreign.json), [foreign_local](modules/foreign_local.json) | Calls of an import that nobody reads, that repeat and that get one number stay as they are, and so does an import that nothing calls. In the second module `peek` is an ordinary function, and the same passes change each of these calls |
| [inexact](modules/inexact.json), [inexact_less](modules/inexact_less.json) | With floats, only two equal operations with the same order of operands become one, and an unused one goes unless it can trap. x + 0, x * 1, x - x, x / x, sums in another order, sums of literals and a root in a loop stay, and charges do not join over a conversion that can trap |
| [referred](modules/referred.json), [referred_less](modules/referred_less.json) | A call through a reference stays where nobody reads it and where it repeats, and nothing is known about the memory or joined over it. A function with a `ref` to it stays with all its inputs, although each call by name gives one number. In the line `references_direct` that call is by name as well, and `given` takes the inputs |
| [ordered](modules/ordered.json), [ordered_less](modules/ordered_less.json) | Two equal atomic forms stay two, also if nobody reads them, and so does each fence. No plain load takes a word from in front of one, and no charge joins over one. The lines `handed_*_store`, `handed_fence` and `handed_*_behind` put one between a store and the call that reads it |
| [halted](modules/halted.json), [halted_less](modules/halted_less.json) | Nothing stands behind a check that always fails and behind a call to a function that never comes back, also through other calls and a tail call. A function that returns on one path does, and so may one that calls itself for ever |
| [handed](modules/handed.json), [handed_less](modules/handed_less.json) | Numbers that every call gives, through chains, two recursions and the memory. Inputs that swap, that change on the way or that get the other half of an `i64` stay. The lines `handed_*` each break one condition for the load |

These answers were checked by hand. Three comparisons of runs look for wrong
numbers. The first and the last use the longest order of all passes:

- Each run of runs.txt, actions.txt, sends.txt, flat.txt, data.txt, floats.txt,
  references.txt and atomics.txt that ends has to give the same output again, and to spend the same units.
  So `fold` has to agree with all 532 results of numbers.json.
- [sweep.lyr](sweep.lyr) writes a function for each operation. It compares the
  operation on a literal, which a rule can change, with the operation on an
  input of the same value. It goes through all 8-bit numbers x, with eight
  numbers on either side, for both types. [sweep.txt](sweep.txt) has the runs.
  In its last line an input differs from its literal, so that run has to
  find a difference.
- Each generated module runs before and after.

[bounds.lyr](bounds.lyr) holds the
[bounds](../../../../coda/graph/bounds.lyr) of results and inputs to what the
operations compute. For each operation it takes all pairs of bounds with ends
from a list of ten numbers, and all numbers of the list between them. It
finds bounds that leave out a number, not those that are wider than they
have to be. What takes the place of an operation has to be its result.

The suite also builds the optimizer with three mistakes. One makes `x - 0` give
0, and the sweep has to notice it. The second counts new values wrongly. The
verifier has to refuse that code, and the old code has to stay. The third takes
inputs from functions but not from their calls, and then no function may change.

### Steps

A pass can also make a program slower. Each line of [steps.txt](steps.txt)
pins how many instructions the engine runs for the compiled module, before
and after all passes:

```text
NAME | MODULE | REQUEST | STEPS BEFORE | STEPS AFTER
```

The counts do not depend on the machine. A better compiler or pass changes
them, and then the new numbers belong in the table. [moves](modules/moves.json)
has to stay as it is, because a loop would cost steps there. The line
`loop_unused` shows what the [guess of
`loop`](../../../../coda/graph/README.md#passes-on-calls) can cost: five steps for
a function that never turns.

## Modules without words of 64 bits

[Suite 80](halves.lyr) holds the [program that writes such
modules](../../../../coda/graph/halves.md) to the module that it reads. A line of
[halves.txt](halves.txt) has the form `NAME | MODULE | EDIT | ANSWER`, where the answer is
`= MODULE` for its text, `! LINE` for a refusal or `valid`.

- [split](modules/split.json) has an `i64` in every place where one can stand, and
  [split_halves](modules/split_halves.json) is what has to become of it, checked by hand.
- Each run of runs.txt, actions.txt, sends.txt, flat.txt and data.txt that ends has to give the
  same output and to spend the same units with the new module. So all 532 results of numbers.json count here too.
- 40 modules of each kind of the next section run in the interpreter, and once more after
  the passes. The tame and the wild ones also run in the engine. A crowded one is more than
  the engine takes, with or without an `i64`.
- [halves.wrong.txt](halves.wrong.txt) puts mistakes into the program, such as a carry that
  is lost or low halves with a sign. A stated run has to give another answer for each. Its
  form is `NAME | OLD => NEW | MODULE | REQUEST`.

[taken](modules/taken.json) has two names already that the program wants for itself.

## Generated modules

[grow.lyr](grow.lyr) writes a random module and a request for it, with the numbers of
[drawn.lyr](drawn.lyr). It takes a kind and a seed, and the same two always give the same module. Every run
of such a module ends, since each block that a loop can come back to takes
one from a budget. The last function of a module is a small leaf, so that
`inline` has calls to replace. The interpreter and the compiled code have to
agree on 40 tame and 40 wild modules, before and after the passes. The passes
may not add a step to any of them.

| Kind | Loops |
| --- | --- |
| `tame` | Each has one entry, so the compiler has to support the module |
| `wild` | An edge may lead to any segment, so some modules are unsupported |
| `real` | As in a tame one, but with floats, their conversions and calls that pass them. The [programs for Linux](../linux/README.md) use it |
| `crowded` | As in a tame one, but many more values live at once, also across calls. A function has up to 30 inputs and 20 results. [Suite 55](../machine/README.md) uses it |

To look for faults with more seeds, build `grow`, `run`, `compile`, `optimize`
and `engine` as the suite does and repeat its steps. A seed that shows a fault
becomes a module with a line in runs.txt, after it has been cut down.
