# Limits and cost of the generator

[Lyren code generation](README.md)

| Limit | Bound |
| --- | --- |
| 1 | 1,024 declarations that `main` names, itself or through others, constructors and the instances of functions and sums included, in 256 name buckets, and 256 constructors in one sum |
| 2 | 512 locals in scope |
| 3 | 512 unwind entries |
| 4 | 800,000 steps |
| 5 | depth 64: nested expressions, scopes and parts, also of functions typed within one another |
| 6 | 57 words of names per generated function, including the inputs it receives |
| 7 | 43 levels per generated function: its bindings and open groups, with the places that a decision tests |
| 8 | 720,896 bytes of output |
| 9 | 15 providers |
| 10 | 24 functions typed within one another, including cycles and their callers, generic instances and [selected overloads](../../tests/compiler/placement/cycles.md). The name of a region, as in `state r`, makes no instance |
| 11 | 16 local providers per function |
| 12 | 2,048 decoded text literals with 32,768 bytes of text |
| 13 | 512 arms and 256 distinct heads of a match on a bool, an option, a result or a sum, whose patterns look at 128 places |
| 14 | 674 instances of functions and sums and calls choosing one, with 11 type parameters and functions each, 256 type constructors, 88,064 bytes of function shapes, 512 functions in places and 2,048 words for the types of tuples and records |
| 15 | 96 types of options, results, [arrays and `fin`s](arrays.md#limits) that a `none` and literals are checked against |
| 16 | 40 words per tuple or record value |

The [instance table](rows.lyr) shares 65,520 bytes with the
[constructor table](kinds.lyr). After three constructor registers,
256 four-word records and 512 words of parts, 59,364 bytes remain for
88-byte rows. [Seven groups and eight extra rows](../../tests/compiler/placement/values/generic_many.lyr)
use 7 + 57 + 456 = 520 instances. [Nine groups of nine](../../tests/compiler/placement/values/generic_many_over.lyr)
would use 9 + 81 + 648 = 738 and still stop at limit 14.

A [function shape](closures.lyr) with no held value and no known type
argument uses a 20-byte header. Every other shape takes 172 bytes including
that header. [Both ranges](scalars/shapes.lyr) share the same space, so
512 complete shapes or 4,403 headers fit. The draft is separate and a
matching shape can still be reused when the ranges meet. Instance rows
have their own limit. The [placement test](../../tests/compiler/placement/programs.lyr)
fills the table with 482 complete shapes and 258 headers.

The 96 slots of limit 15 are the indices 160 through 255 in a byte.
[Record literals](conversions.lyr) keep their declaration in the tuple node's
[own row](known.lyr) instead. A record with two fields takes four words
of the product table in limit 14, and each declaration counts toward limit 1.
[The file reader](../../tests/compiler/program/record_marks.lyr) uses 97
distinct record types in one program.

A level of depth nests at most six calls and a nested typing about eight, so the depth
and nesting limits keep the generator clear of a silent native trap, see [nested
calls](../.x/spec/s0/nested-calls.md). C0 gives the names of a function 62 words, of
which the machine takes two, and reads expressions up to a depth of 48. In S0 a `let`
stands inside the one before it, so each binding takes a level as each open group does,
however many words it binds. Limits 6 and 7 keep a generated function within both. A
long sequence goes on in [another one](parts.md).
A literal with holes that can [fail](runtime.md#room-of-texts) takes two levels. If a
function of a program for a user then breaks limit 6 or 7 in spite of its parts, as an
asynchronous one that has no parts, `gives_up_texts` lowers the unit once more without
these checks. A full text space then ends that program with `main failed with oom`, also
under a handler for `oom`.
A tail call in a generated program takes no frame, but every other call takes
one. The program of a user [asks for their room](program.md), and that of a test
does not: `down (n - 1) + 1` from `2301` down to `0` under `main` returned,
and one level more trapped silently with exit status 1.
A scope holds its handler, the previous provider and a live entry that
restores it, and thirteen nested scopes around a leaf fit one function
before limit 7 ends a fourteenth. A local provider takes two words and two
levels, its binding and the wildcard of its close, so all sixteen of limit
11 fit. The arms of a match share their words and levels, since only one of
them runs, so its widest arm counts. A step that can fail takes two words
and two levels, its binding and the group behind its failure arm. A call whose value has
more than one word, a match, a part and an `attempt` take a third word. A call that
[cannot fail](lowering.md) takes two words and one level. So a sum of 14 calls that can
fail fits, and one of 19 that cannot.
A value takes the names of its words once, also where they lie apart. A record of 30
words that is made and boxed fits one function, but two of them that calls gave do not
live in one at a time.
A comparison or `!` takes one variable and `&&` or `||` two and a group,
so a function that only joins names with `&&` fits twenty of them, or
thirteen comparisons. The [guards](guards.md) of a match share their words, so any
number of them fits.
A shift by a numeral, `~` and a low mask take two B0 instructions beside
the read of their operand. A call of `word_and` takes 1,605 from the budget of the
program, where an addition takes 34, because
C0 reads a word from memory in some 30 and each digit reads both. A
loop over the 32 bits takes more than ten times as many. Bits of a `u128` call it
four times. So a format that packs disjoint fields leaves more of the budget with `+`
than with `|`. On Linux x86-64 the time is another one: the lowerer puts one
instruction in the place of the call. 2,000,000 rounds with one `^` took 10.0 ms, and
8.5 ms without it. The records themselves, which run on macOS, took 78 ms on the same
machine. `word_and` takes 1 KB of the generated text and 360 B0 instructions.
Each value of a `u128` takes four words of its function, so one with three such
inputs has room for eleven results before a [split](parts.md). On the last
retry a function outside a recursive group can receive just the first 56
parameter words if all remaining words belong to numeric wildcards. This
leaves one name for the stack check. The caller still evaluates every
argument in order, including the omitted ones. A named last input still
counts, as in [wide_needed](../../tests/compiler/placement/values/wide_needed.lyr).
Fifteen declared providers fit, and a sixteenth reaches limit 9 at its
capacity. A function is typed on its first call, within its caller, unless a
chain of calls is longer than four. Then the functions are typed from the last
callee up. Only a cycle has no last one, so its fifth function reaches limit
10 at its name.

The [collect filter](reach.lyr) follows the declarations that `main`
names directly or through others. It can index 5,120 names including
constructors and queue 4,096 declarations. Four nodes share one byte
of visit marks. The whole walk takes 95,248 bytes of scratch space.
With no entry, a full queue or index that would overflow, or too little
stack for the walk, the filter keeps every declaration. The limit of
1,024 applies to the declarations kept. The [program replay](../../tests/compiler/program/README.md)
checks a unit with 2,049 functions of which only 1,003 are live.

The filter counts every literal of the rest that
decodes, run or not, before any program is written, so limit 12 is its verdict: 2,048
texts of 16 bytes fit, and a 2,049th text or a 32,769th byte reaches it at that literal.
A text of 16 bytes takes some 250 bytes of the executable, since S0 has no data beside
its instructions.

A decision takes a level of depth for each place that it tests one inside
another, and one variable however deep it is. Limit 7 counts those places
and the depth of the next one with the open groups, since C0 reads them on
the same stack: a pattern of seven list cells with their numerals fits the
body of a function, and an eighth cell reaches the limit.

Work without output or for a draft takes steps too. Each walk from an arm down to a
place that a decision asks about counts as four steps for every pattern on the way,
so fourteen arms that each test other places of three levels reach limit 4. Each
numeral arm of a match is compared with every earlier one, which counts as
eight steps. A match of 256 numeral arms takes a third
of the steps.

What the tree tells about one declaration costs a walk over the nodes of that one, not
of the unit: `nodes_at` finds the declaration around an offset and `node_before` goes on
from it, see [places.lyr](places.lyr). A read of a word takes some 30 instructions of the
budget below, so one look at each of 12,000 nodes takes about nine million. A
question that each call or each input asks must not walk that far.
[A program](../../tests/compiler/program/searches.lyr) of 70 functions that did takes 6
instead of 25 billion. `writes_input` asks which declarations write a whole input or lead
to one that does, and [fillers.lyr](fillers.lyr) finds the direct writes and calls of `mem.replace`
and `mem.swap` first. If it finds any writer, each call that hands an input
to a possible writer can leave a link back to its caller. Becoming a writer
spends all those links once. Functions passed as values still wait for
direct calls to settle. The work list and links take eight bytes per
declaration and per application plus sixteen bytes. Scanning the unit
again for each link exhausted the collect filter's fuel on a chain of
750 [calls](../../tests/compiler/program/README.md).
[keepers.lyr](keepers.lyr)
asks a question that spreads along the calls too. It goes over the nodes a fixed number of
times, notes who hands a record to whom and then follows these notes backwards from each
function that is out. A round for each link of a chain of 300 functions ran out of steps.
[recursion.lyr](recursion.lyr) ranks each function after the functions it
names. At the first missing rank, the walk follows that name, keeping
the caller in the space for recursive groups until typing starts.
A cycle and its callers stay unranked. Earlier rounds in alternating
directions still took a round per link when successive calls changed
direction. The [program replay](../../tests/compiler/program/README.md)
checks a chain of 1,000 such functions that exhausted the generator's fuel.
Reachability from `main` walks
callees through an explicit queue in `group_caller`, so a chain of 1,002 calls runs in
constant host stack space instead of overflowing the filter's 64,512-byte frame stack.

## Local names

The generator uses [callee ranks](recursion.lyr)
when a chain exceeds eight functions. On shorter chains a caller
can hold locals below the floor of a callee and leave it too few of
the 512 rows. At that limit the [next pass](taken.lyr) also types
ranked callees first. A full table within a single function still
ends with limit 2.

Each push records the new stack height in one of 1,024 buckets chosen
by the [name sum](known.lyr). A pop removes a suffix, so no live match
can lie above that height. The [search](expressions.lyr) starts at
the smaller of this mark and the current height. A mark can be stale
and land in another bucket. Walk down one row at a time until the
sums agree, stopping at the floor of the function.

When sums agree but the spelling differs, follow the earlier bound
saved at the push. A binding that hides an identical spelling can
take its predecessor's bound. This skips all the hidden copies. The
[split into parts](parts.lyr) builds its own chains of live names and
skips the same copies. The marks take two bytes each for heights up
to 512. The 512 links take four bytes each, keeping the total at 4,096.

[Planning a part](part_names.lyr) counts the rows in those chains.
Bit 10 of a link marks the first read of its row. A repeated read
still finds that binding and leaves the count alone. When every row
has been read, the rest of the sequence can add no more local names.
The planner still includes the subject, unwind entries, watched cells
and paused input. Repeated scans to the end used to exhaust the step
limit without drafts on the [seven reads](../../tests/compiler/program/README.md)
of the same input in each of 511 bindings.

One local can go unread until the last expression or never be read at
all. In a run of simple bindings the planner remembers the last binding
seen for each spelling, including the name number, in 148 bytes of
scratch space. The next part must start on that same sibling chain.
It resolves each remaining spelling in its own scope and walks from
the first element the last scan did not finish. A gap over 64 elements
or a tree with calls or clauses takes a fresh walk. The generator can
change links within a call or a group of clauses.

When more than 16 locals are candidates, even short expressions can
give the table too many names. For bindings of a single name, record
the right sides alone and read every binding pattern at each split.
A new binding may hide a name that the previous part held. A more
complex pattern still takes the ordinary walk.

When all 16 shared spellings are in use, each of the first 512 such
bindings can record one extra spelling from its right side. For example,
each step in a sum can read the result of the previous step under a new
name. Store its node index plus one in two bytes, with zero for no extra
read. The [arena](arena.lyr) has room for the 1,024 bytes. A split keeps
the original ordinals and looks up the names again in the new scope.
An extra read outside that space or a second different extra spelling at
one ordinal discards the summary. The first walk still marks every read.

In [runs_names](../../tests/compiler/placement/runs.md), `aa` and `bB`
have equal sums but different spellings. Reading `aa` four times for
each of 511 bindings of `bB` exhausted the generator's fuel before
both searches skipped the hidden bindings. The
[program replay](../../tests/compiler/program/README.md) checks both draft modes.

## Space and fuel

[memory.lyr](memory.lyr) asks for 15 MiB, which bring 75 billion instructions. The
tables need 10 of them. The rest is for the steps that calls of `load_word` take, see
[below](#room-for-the-generator-itself). Only `next_generate` can lower a unit
[many times](taken.lyr), and each run takes steps for all its functions. So it has
[32 MiB of its own](runs_memory.lyr), which bring 160 billion. A boot with Coda lifts it
with [4,096 pages](../../coda/lift/README.md), for which it has 1,280 billion.

What a run allocates stays until the end. On 1 January 2027 these units over limit 6 took
the most in the packaged tool. With 15 MiB each stopped with `Out of fuel`, and the second
one met the end of its memory once it had more fuel:

| Functions before `main` | Bindings in each | Instructions | Peak memory |
| ---: | ---: | ---: | ---: |
| 960 | 5 | 122 billion | 12.6 MB |
| 960 | 8 | 161 billion | 17.2 MB |
| 48 | 200 | 268 billion | 14.1 MB |
| 19 | 500 | 450 billion | 13.9 MB |

The last three fill 88 to 97 percent of the 65,520 nodes of a syntax tree, but this is no
proof that 1,280 billion are enough for every unit. The [driver
test](../build/tests/large_limit.lyr) builds the first one. It is the only one that also
fits into the 160 billion of a boot without Coda.

The syntax arena and the first part of the generation arena take about 2.1 MB
each. The generator uses the 512 KiB after the unwind stack for
[drafts](drafts.lyr). A function that finds no room for its draft is lowered
again. The [collector](payloads.lyr) uses that same range to locate match arms
in a separate process. After the marks for [known types](known.lyr) and the draft
records, the generator keeps 704 KiB for the program, including pending parts.
The draft budget stays apart from that.
[A second run](taken.lyr) keeps the tables as far as they are in use and a byte
of each node, up to 0.4 MB. The generator also copies the text that goes into
the program.

[Frame checks](functions.lyr) occupy one line each. The [driver
test](../build/tests/limits.lyr) builds a tree of 449 forks with twelve
calls per leaf. Its 899 checks save nine bytes each, bringing the text
from 658,465 to 650,374 bytes. With 439 forks, ten calls per leaf build
while sixteen reach limit 8. On Apple silicon, `./x std#sqlite_run`
also exercises the [SQLite engine](../std/sqlite/engine_spec.lyr).
After the packed ASCII comparison its 521 checks took the output from
659,673 to 654,984 bytes with the same tokens.

[Single](expressions.lyr) and [multiple](values.lyr) local bindings omit
spaces beside `:=`. S0 reads `let v1:=x` and `let (v2, v3):=f x` with the
same tokens as their spaced forms. This saves two bytes per binding.
For SQLite, 4,719 bindings bring the program to 645,546 bytes. Since a text with
holes may fail, the functions of that engine hand one more status on, and the program
has 661,852 bytes. The driver test builds 460 forks with fourteen calls per leaf
within the 704 KiB. The case of 439 forks and sixteen calls refuses without partial
output.

A unit of 240
small functions gives 98 KB of code. One that reads and writes JSON gives 203 and takes
297 of the rows of limit 1, and
[one with CSV, base64, sums and a map](../../tests/cli/units/many.lyr)
as well gives 315 and takes 500. On 28 December 2026 the generator's
joined unit had 54 % of the 2,883,583 input bytes and 52 % of the 585,982 tokens that the
[wide compiler](../bootstrap/c0/core/README.md#units-with-more-tokens) reads and gave
65 % of its 653,000 instructions. The collect filter's had 15 % of the bytes and of the
tokens, with the text and fragment decoders. In one unit, before the
collect filter took the declarations, generation had 81,152 bytes and 21,964 tokens, so
the next feature had no room. The parser's node builders, which took 1,626 bytes and 525
tokens of each, stay out of the syntax arena that both join, and so do the registers and
the token table of a parse in progress, 1,917 bytes and 565 tokens, which live in
lyren/syntax/tokens.lyr. The second filter reads the image again: on darwin-01 a unit of
240 functions, a 77,824-byte image, took 0.07 s to collect and 0.15 s to generate, as
long as one filter took for both. The runtime of a test holds 4,096 slots, 256 literal
texts, 256 built ones and 64 KiB of arrays in 183,488 bytes and walks trees recursively
for drops and the final check.

## Room for the generator itself

C0 compiles the filter `next_generate` as one unit, so its own source has limits too. On
28 December 2026, at `56753e1377`:

| Of the unit | Size | What C0 takes | Share |
| --- | ---: | ---: | ---: |
| Bytes | 1,571,509 | 2,883,583 | 54 % |
| Tokens | 305,341 | 585,982 | 52 % |
| Instructions | 423,201 | 653,000 | 65 % |

The unit grew by 14 % in one day. An image of B0 ends at 655,360 instructions, and each
tool that reads one needs memory and steps for all of them, so C0 gets more only for what
the language needs. Therefore work on the speed of programs goes into
[next_coda](../coda/README.md) and the passes of [Coda](../../coda/graph/README.md), and
the generator takes repairs and what the language needs in both. A larger change says in
its pull request what it adds to the rows `C0 wide next_generate` of the job `report`.

So the generator is three units. `next_load` reads and checks the input,
`next_generate` lowers it, and `next_finish` adds the entry and the helpers behind the
last run. The list of `next_generate` has the line `--called`, with which the
[join](../../.x/called.awk) keeps `load_word` and the readers of one word functions
instead of copying 14 instructions to each place that reads a word. On 31 December 2026
that took the unit from 547,000 instructions to 485,038, and `next_load` has 22,435. It
costs steps, 35 % more in the unit that took the most. The packaged filter has the copies
again, since [Coda](../../coda/README.md) makes them.

Check the number of functions left after C0 drops unreachable code too.
The [Coda lifter](../../coda/lift/README.md#wire-v2) reserves two of 8,192
places for the entry and the allocator. Imports and optional helpers also
take places. At `e4a17c605` the generator alone had 4,096 functions, the limit until January 2027.
Sharing [second_child](names.lyr) for calls, named fields, sealed values
and ascriptions brought it to 4,093. A change can fit all three C0 limits
above and still lose the [Coda build](../build/tests/README.md), as at `494ccd1bc2`,
where the boot packaged 4.6 MB from the direct lowerer. `next_finish` took 169 functions
out of `next_generate`, which had 4,030. `./x room` tells 102,983 instructions free there
and 427,565 in `next_finish`.
