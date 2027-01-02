# Which calls embed replaces

[`embed`](README.md#passes-on-calls) writes a function in the place of calls to it. The
bodies are those from before the pass, and [embed.lyr](embed.lyr) decides before it
changes any function.

A function has a weight: one for each block and for each instruction other than a
literal or a charge. It can go into its callers if it has up to 20 blocks and 120
instructions, weighs at most 40, does not call itself and has no edge that leads back.

| Weight | Its calls go |
| --- | --- |
| Up to 10 | Always. A call takes about as much |
| 11 to 40 | If weight times copies is at most 80 |

There are as many copies as calls, but one less if nobody needs the function itself
afterwards: no export, no tail call and no [reference](references.md). So a function
with a single call goes at any weight up to 40, since it only moves. Generated programs
consist of such functions, one for each arm and for each step of a fold. Those that are
heavier or have a loop wait for [`move`](tails.md#the-place-of-the-only-call).

A function that [needs a feature](features.md) counts for an eighth of its weight. Its numbers
are in vectors, and a call changes all registers for these. So each call would write them to
the frame and read them back, up to 16 for eight lanes. The solver of an engine for
[physics](../../lyren/examples/realworld/physics/README.md) had five such calls for two
bundles, and was slower with eight lanes than with four until they were gone.

A function that computes with floats counts for half of its weight for the same reason. The
machine keeps no float in a register over a call, so a loop with floats of its own writes
them to the frame around each one.

The last `absorb` of `all` comes once `loads`, `fold` and `dead` have cleaned up what the
others brought. A function that took another one with it can be light enough only then.

A tail call in the function becomes a call. It takes the frame that the function had, so
no run needs more frames.

The [usual order](README.md) runs `absorb` four times. Just before the first
`inline` after `fold` it uses the lower limits of `embed`. With `absorb` there too, the
[dictionary](../../tests/elaboration/rules/evaluation/dictionary.lyr) and its
[twin](../../tests/elaboration/rules/evaluation/dictionary_by_hand.lyr) gave programs
of the same length but different bytes on x86-64 Linux. The
[cost check](../../tests/elaboration/rules/evaluation/transcript.txt) compares every byte.

## How large the code gets

All of these hold at once:

- A module grows by at most half of its [work](README.md#refusals). If all calls bring
  more than that, only the lightest functions go: all up to the greatest weight that
  fits together with the lighter ones. What goes with its last call counts as saved. The
  calls of one weight go together or not at all, so the order of the functions plays no
  part. A heavier function goes only if nobody needs it without its single call. It takes
  no room from the others then.
- The passes behind `embed` still have to fit. `given` is the dearest of them in the usual
  order that [cannot stop](groups.md#a-pass-in-several-requests) halfway, but for `frames`.
  With room for what `inline` brings in between, that makes 72,000,000 / 54 = 1,333,333 units
  of work. Only a module of more than 888,888 can meet this limit.
- A function gets at most 96 blocks this way. If its calls bring more, only the functions
  with the fewest blocks go: all up to the greatest number of blocks that fits together
  with the lower ones. One of a single block always fits, since it becomes a part of the
  block with the call. A lowerer keeps a
  [list of the values that each block needs](../machine/README.md), and without this limit
  a function of `lsp_check` had 55,530 entries where 12,288 fit.
- The calls of all functions bring at most three quarters of the work of the module
  before anything goes. The calls of a function that would bring more than is left stay.

Half as a limit for the module gave the fastest tools on 2026-12-26 for about the same
size. With a third, `lower` took 2 % more instructions than before the rule. With three
quarters, `link` had 37 % more bytes than before and was no faster.

## A module that stays short

`spare` is the same pass for a module that goes over a network, and `small` has it in the place of
`embed`. A function there has a cost instead of a weight, which also counts its literals and
charges, since they need bytes too:

- its weight and an eighth of its [work](README.md#refusals),
- less 6 for the call and what the function needs itself, and 3 for each input.

A function that costs up to 10 goes into all of its calls, and a dearer one if cost times copies
is at most 48.

That is the rule for a call in a loop. Any other one runs once for each time that its caller does,
and saves little time. So there the function gains only 3 for the call and 2 for each input, one
that calls others costs 8 more, and it needs a cost of at most 8 or a product of cost and copies
of at most 32. A function with a float or a vector among its inputs and results counts as in a loop, for
its caller would have to write all others to memory.

A call empties every register with a vector, and the accessor of an array of vectors often stands
in the innermost loop. So a function with a vector among its inputs and results whose cost is at
most 4 goes before all others and takes no part in the
[limit for the growth](#how-large-the-code-gets). Only the room of the module and of the passes
behind still holds for it. Otherwise all calls of one weight stay together as soon as they are too
many for half of the module: in the 3D engine of [physics](../../lyren/examples/realworld/physics/README.md)
one accessor of 13 instructions stayed in 173 places and took 49 % of the time. On 2027-01-02 this
rule alone gave that engine 4,724 bytes more (12 %) and 0.48 of the time in Wasmtime, and the 2D
one 112 bytes more and 0.76 of the time. None of 746 other modules changed.

In both places a function that calls an import costs 4 times as much. The host takes far longer
than the call to this function, so a copy saves no time that counts, while the inputs of the
host make it long. A function that costs nothing goes into its calls all the same.

The module becomes WebAssembly and no lowerer sees it, so a function gets up to 128 blocks and not
96. `move` puts whole chains of functions into one before that, and the search in the map of `cd`
has 90 blocks then. With 96 there was no room for the 12 of the comparison of two keys, and that
program took 6 to 9 % longer. 22 programs have 0.1 % more bytes with 128.

A function that only makes a float of an integer, as the one for
[the size of a block](../../lyren/coda/command.md#blocks), does not count as one
with floats. It keeps nothing in those registers, and with the half cost it went into each place
that gives a block back: 7 % more bytes for 25 programs and no time less.

## Small modules

`absorb` does the same with the limits for the weight, the blocks and the length of a
function four times as high, and the module may grow by three times its work, but to no more
than 120,000 units. So the more a module has, the less it grows. With two thirds of that it
grows by half. The program of a user is that small,
and so are the lesser tools of this repository. Its loops call functions that the generator
wrote one for each arm, and a value of several words goes through the memory at each of these
calls.

A function always goes there up to a weight of 20 and not of 10. One that checks an index
and writes a field weighs 12.

For a larger module (at least 80,000 units of work), `absorb` keeps the single-scale limits
and caps per-pass growth to a sixteenth of the module's work (and the remaining space in the
code buffer, leaving a 128 KiB margin for rewrites and later passes), while avoiding the cliff
for small cross-module and loop helpers:

- Small leaf functions (no calls, up to 8 blocks and weight 28) count at a third of their
  weight so bounds-guarded `vec` and table accessors still inline everywhere when their fanout
  fits within a third of the pass budget, and take priority in tight budgets.
  This limit applies to all light helpers above the counting weight, including
  those that call another function. It charges each extra copy at the full
  cost of the body. A private function used only by direct calls can lose its
  original body, saving one copy. In [the fanout cases](../../tests/compiler/coda/graph/crowded.lyr)
  the leaf fits at 28 sites and misses at 29. The smaller wrapper fits at 30
  and misses at 31. The pass still enforces the total growth limit.
- A function that only counts the bits of a word weighs 3, in `embed` too.
  [tally.lyr](tally.lyr) knows it by its last operations, the product and the shift that add
  up the bytes. A lowerer makes one or two instructions of it, so no copy is dear, and a
  call costs more. `leading_zeros` of `u64` weighs 27 by its instructions and a third of
  that as a leaf, which the budget of a large module often refused. The operations stay
  arithmetic, so each target still finds them in [bit_counts](../machine/bit_counts.lyr).
- Small loop helpers keep their mark for calls inside loops (`guest_marks.in_loops`) when
  they are too heavy or have too many calls to inline everywhere, or when everywhere-inlining
  overflows the pass growth budget (which demotes cut-off functions to `in_loops` and re-prices
  against the budget instead of dropping them):
  - Pure leaves up to 10 blocks and weight 42 (such as multi-field `vec` stores and near/far
    loads).
  - Fast-path / cold-call memory accessors up to 8 blocks and weight 28 with at most one call
    (regular or tail) whose call-free path from entry reaches a return block that accesses
    memory (such as near-path stores with an out-of-line slow helper). Pure dispatchers and
    base-case guards without memory access on their return path stay out of line.
- Loop-only marks price their work using actual regular calls inside loop block spans
  ([guest_marks.count_loop_calls](guest_marks.lyr)), and [guest_marks.find_loops](guest_marks.lyr)
  treats self tail calls (`tail` to the current function) as loop back-edges so tail-recursive
  loops inline small helpers before `jumps` lowers them.
- Callers may grow up to 160 blocks (`most_large_grown`).
- Wide requests (`wanted.share`) pass their scaled work budget to `absorb` (leaving `embed`
  and `spare` at the single-request limit) so large modules above 1,333,333 units of work
  still inline small accessors within the code buffer.

These are millions of instructions on x86-64 on 2026-12-28, for the programs of [Are We Fast
Yet](../../.x/bench/awfy/README.md) that change, and the bytes of all twelve. The first row is
the original order with five runs of `embed`. The other rows measured five runs
of `absorb`, before the change to keep the second pass as `embed`.

| Always up to | Most units | Times | `json` | `cd` | `havlak` | `queens` | `storage` | `towers` | Bytes |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 10 | | 1 | 626.2 | 932.6 | 1,474.0 | 973.2 | 4,743.2 | 1,159.2 | 279,692 |
| 20 | 120,000 | 4 | 517.1 | 871.2 | 1,251.9 | 884.0 | 4,220.8 | 933.1 | 446,374 |
| 10 | 120,000 | 4 | 504.5 | 819.1 | 1,355.6 | 884.0 | 4,259.0 | 933.1 | 447,714 |
| 28 | 120,000 | 4 | 517.0 | 871.2 | 1,251.8 | 884.0 | 4,216.1 | 933.1 | 478,391 |
| 20 | 80,000 | 4 | 518.4 | 932.6 | 1,231.2 | 884.0 | 4,220.8 | 933.1 | 402,859 |
| 20 | 160,000 | 4 | 517.1 | 821.3 | 1,335.9 | 884.0 | 4,220.8 | 933.1 | 464,242 |
| 20 | 120,000 | 2 | 553.6 | 840.6 | 1,216.8 | 884.8 | 4,485.5 | 1,011.5 | 357,320 |

No row is the best for each program. `cd` and `havlak` are the largest, so there the total
decides which weights go. With 160,000 all tools have 1.5 % more bytes than with 120,000, where
they have 1.7 % more than with `embed`. `filter` and `lower` take 10 % fewer instructions.

## A small change can move a whole weight

`lsp_check` and `next_generate` are so large that the second limit decides. They come as
[Wire v2](wire.md), whose literals are 8 % of the work of `next_generate` before the first
`embed`. With another limit they had these bytes on 2026-12-28, before `move` took more than
tail calls, and took so many million instructions for a program with a map:

| Most units of work | `lsp_check` | Instructions | `next_generate` | Instructions |
| --- | ---: | ---: | ---: | ---: |
| 1,285,714 | 1,070,640 | 14.18 | 1,277,981 | 12.05 |
| 1,309,090 | 1,080,368 | 14.13 | 1,298,293 | 12.01 |
| 1,333,333 | 1,087,792 | 14.14 | 1,237,135 | 11.20 |
| 1,358,490 | 1,106,856 | 14.03 | 1,236,039 | 11.28 |

With the last one `given` no longer fits for `next_generate`. The first one was the limit
until 2026-12-28, when `dead` and `move` could not stop. It left the first `embed` of
`next_generate` room for no weight at all, where the same module in the former JSON
format had room for all up to 5. A change of the sources moves a weight in or out in the same way, so a size can
jump by tens of thousands of bytes. [tool_sizes.lyr](../../.x/tool_sizes.lyr) leaves room for
that.

`lyr` took such a step on 2027-01-01. 94a8ef2529 changed two of its 2,584 functions, and its
module became 24 bytes shorter. Yet it grew from 1,150,661 to 1,175,232 bytes on x86-64
Linux, without any new function. The third `absorb` of the order had 62,220 units of work
left instead of 62,196. After the marks for loops alone it then took all weights up to 11 and
not only up to 2. So 29 small functions, most of them with up to 20 instructions and up to 37
calls, went to all their places. To write such a function in another way moves the step but
does not remove it, so the limit of a tool needs this room.

`next_coda` did so on 2027-01-02. 9f76bcc4eb made its module 1 KB shorter, so the fifth
`absorb` had room for one more weight, which brought 21 KB there and 11 KB in the end, while
18 other tools stayed or became smaller. Smaller steps, such as a 24th to a 48th of the module
in place of a 16th, take that away, but `optimize` itself then takes 10 % more instructions.

Two such steps were worse until 2026-12-27. `inline` could not stop, so a limit of 1,260,000
left it out and `lsp_check` took 10 % more instructions. And the calls of a function went
all together or not at all. Once those of `main` in `lsp_settle` brought more than 96
blocks, it no longer knew where its tables are, and neither did anything behind it.

## Leaf loops

[`nest`](nest.lyr) runs after the final `ranges`, `gather` and cleanup
in the usual sequence. It uses the graph at that point. The small
sequence skips this pass. A candidate has a backward edge, at least one
return and no calls, including tail calls. Never splice a jump to the
entry into a caller. The existing [graft](graft.lyr) maps each edge and
sends returns to the continuation. Keep all effects and frame charges.

The cost is the number of blocks plus nonliteral instructions before
their endings. A word conversion (`wrap`, `zext` or `sext`) costs one,
like a word addition. Normally require 2–10 blocks and cost at most 24.
Always keep the limits of 48 values and 384 work units.
Only consider a regular call inside a loop with at
most five arguments and 48 spare value slots under the [pressure
bound](pressure.lyr). Require the cost to be strictly below the loop
call weight `6 + 3 * arguments`. Add six to the threshold once if any
argument is an i32 literal, a byte or halfword load, or such a load
under a mask. This models specialization or a short decoder exposed by
earlier passes. In [nested_calls](../../tests/compiler/coda/graph/modules/nested_calls.coda)
the cost of 9 breaks even on a plain word. The halfword makes it pay
inside `hot`. The call in `cold` stays.

Consider the cost of all sites together in either of two cases.
The leaf has at least two edges back to the same or an earlier
block, or it returns one result and has just one ordinary call.
[Count](outgoing.lyr) the ordinary calls `n` as for `embed`. If the last call goes,
`uncalled` can save one copy. Skip this estimate if any list was
incomplete or an export, tail call, reference or thread needs the
definition. Otherwise try up to 12 blocks. Subtract
`floor(cost / max(n, 2))` per site, keeping at least half the weight.

An ordinary call pays for one returned word. Allow another three
units per extra result, capped at six. A caller can use the tag to
branch and take the payload only on the matching arm. With this
credit `r`, cap the original cost at `28 + r` and require the reduced
cost to be strictly below `6 + 3 * arguments + r`. Never add the
specialization bonus to this comparison. Otherwise try the original
limits and price. A cold site may remain, and every copy still needs
the full work budget.

In [single_roll](../../tests/compiler/coda/graph/modules/single_roll.coda)
one word is folded into the previous result each iteration. Four blocks
and nine nonliteral instructions cost 13. The only call takes one
argument, so the unadjusted price exceeds 9. The removable body brings
it down to 7. A second site or an exported definition keeps the full
price. Applying the same discount to procedures with no result changed
the inlining order of other calls in [Names](../../.x/bench/std/names.lyr)
and left two calls to a loop previously inlined at both sites.

On an M4 Max the two [batch programs](../../.x/bench/std/batches.lyr)
each lost one function and 16 object bytes. Across eight placements
and ten measured rounds the paired median elapsed time fell 1.68%
for fresh storage and 2.67% with retained capacity. Cycles fell 1.72%
and 3.55% respectively. The other 35 captured programs stayed identical.

In [tally](../../.x/bench/std/tally.lyr) the table probe returns three
words to three calls with four arguments each. The cost of 34 becomes
23 per site, below 24. A fourth call would raise it to 26.

Use `nest retest nest` in the usual sequence. Splicing a probe exposes
[literal result tags](thread.md#a-known-result-tag) to the middle pass.
In turn, splitting a repeated guard can make a leaf cheap enough for
the last pass. Keeping just the first `nest` lost both calls below.

In Full Havlak the dictionary search has 11 blocks at this point,
weight 25 and two ordinary calls with three arguments. Its estimated
cost of 13 beats the call weight of 15 at both sites.

First reserve 48 places on top of the caller's total value count.
If that would exceed the frame, consider only copies that pay without
the specialization bonus. Use the same [peak](pressure.lyr) as guarded
copies, computed at most once per caller. A value read in a different
block counts for the whole function. For the rest, take the largest
number live together. Leave 48 places above that bound too. A vector
in the module halves the available places from 200 to 100.

On an Apple M4 Max this inlined four further loop calls in Full Havlak.
The object grew by 116 bytes. At eight placements and 12 timed rounds,
the paired medians fell 0.98% in retired instructions, 1.96% in cycles
and 1.56% in elapsed time. Applying the bonus at high pressure also
changed CD and JSON, with no clear gain. Without the bonus all twelve
other optimized modules stayed byte-identical.

Charge the full work at every site. Limit growth to half the incoming
work and to 1,333,333 units in all, which is what the later passes can
go over without [`wide`](groups.md#a-wide-request). A larger module, or
one within a sixteenth of that, may grow by a sixteenth if its request
is `wide`. `absorb` has the same rule. Keep to the space of the code
buffer and to the request budget. Apply the existing block budget too.
Both counting and writing consult [guest_marks.regular](guest_marks.lyr)
with the same call site.

## Guarded return paths

When a loop can return on its first test, the caller may need only
that path. In [guarded_calls](../../tests/compiler/coda/graph/modules/guarded_calls.coda),
`append` adds a word and returns two results if the index is below the
limit. Otherwise it calls `grow` and retries. The caller can make the
same test and keep the original call for a failed test.

[nest.lyr](nest.lyr) tries this after rejecting a full copy. Block zero
must only forward arguments to block one. Require one unsigned i32
comparison in block one, a switch on its result, a zero edge without
arguments to block S and a default edge to block two. The copied arm
consists of blocks 2 through S − 1. Every edge in that arm goes forward
and stays inside it. Require a return and allow traps. Exclude calls.
A retry edge to block one in the remaining blocks suggests a loop.

Only the forwarding and comparison can run twice. Both are total and
neither observes memory nor charges a frame. [graft.lyr](graft.lyr)
replaces block S with a regular call on the original arguments, so
all effects, traps and charges happen on their original paths. Both
the copied returns and this call send every result to the continuation.
The fallback jumps with its result count to the next block. Skip
calls with that ending even when Wire restores literal arguments.
One common shape can be distinguished from a fallback. The immediate
dominator switches on a single zero case with no arguments to the
call block and sends the default edge straight to the continuation.
Here the call is optional. In a copied guard the default edge enters
the fast arm, which has at least one block before the continuation.
See [the optional call](../../tests/compiler/coda/graph/modules/joined_calls.coda)
and [its new guard](../../tests/compiler/coda/graph/modules/joined_calls_less.coda).

Consider functions of 5–64 blocks with at least two blocks left out,
3 ≤ S ≤ 8, up to six arguments and up to four results. Exclude calls
to the caller itself and comparisons known to fail. Count the fallback
block and comparison, allow 32 extra cells for the call and edges and
reserve eight values for the results and continuation. Keep the leaf
limits on weight and work, without the argument bonus. If counting
all caller values leaves fewer than 48 slots, [pressure.lyr](pressure.lyr)
measures an upper bound on simultaneous use once for that caller.

On an Apple M4 Max the Full Havlak port had nine additional expansions.
With 18 paired runs at each of eight code placements, median retired
instructions fell 4.07% and cycles fell 2.29% relative to f401cdde85.
After skipping unread fields and pairing adjacent word loads on
AArch64 the additional changes were −4.20% and −2.18%. Each comparison
saved cycles at seven placements and added 496 object bytes. Repeating
the original executable changed cycles by −0.75%. The other eleven
Full ports and the connected components program kept identical Wire.

### Accessors

A read often asks one question and has the answer in the next block, as one of a near table
with a far one behind it, or an index that can be out of range:

```text
block 0  { ... a = i < length; switch a { 0 -> block 2; default -> block 1 } }
block 1  { ... return 0, word }
block 2  { the far table, or the error with the tag 1 }
```

[nest.lyr](nest.lyr) copies blocks 0 and 1, and a call stays for everything from block 2 on.
Block 0 may hold computations and plain reads and no other action, for it runs again in the
call, which uses nothing of the first reads. So [threads](threads.md#plain-accesses-between-two-orders) change nothing. Its last
comparison leads to block 1 if it holds and to block 2 if not, without arguments. Block 1
makes no call and returns what it has computed. So both run in any case, and the copy takes as many steps as the
callee does, less the call. Its price is the size of the code alone: a weight of 32 at most
in a loop and of 24 elsewhere, with three for the blocks.

A block 1 that only returns a literal or an input is no near answer. It leaves before the work,
as where a range does not fit, and hardly ever runs. Copied, it would put its question in
front of each call and make the way that always runs the cold one. The program of #10700 took
7,992 instead of 7,299 million instructions so.

In a loop each such function goes. Elsewhere it needs a tag, two results or more whose first
one is the literal 0 in block 1 and another literal in a later return. There the test of the
tag goes as well, since [`retest`](thread.md#a-join-of-an-answer-and-a-word) leads the copied
way past it. The call that stays stands on the zero edge of the same comparison, and a later
`nest` knows it by that.

The program of #10701 has a hundred functions with ten such reads each, a loop and two
functions that call each other. It takes 2,137 instead of 2,570 million instructions on
x86-64, counted in QEMU, and 2,412 instead of 2,803 on an Apple M2 Max, with the same answer.
Its code grows from 66 to 113 KB. No program of [Are We Fast Yet](../../.x/bench/awfy/README.md)
changes. Of the [library programs](../../.x/bench/std) six take up to 2.8 percent fewer
instructions, `spans` 0.1 percent more.

A leaf with two ways and no tag, as the lookup in two tables there, stays a call outside of
loops if `absorb` has no room for it. With copies of it behind the accessors all 259 calls
went, but the program took 2,372 instead of 2,366 million instructions on the M2 Max and as
many cycles, and its file grew from 133 to 166 KB. A leaf with many callers repays only the
call and its moves, about ten instructions, where the copy of an accessor also takes the
test of the tag away.

A word from a table behind two pointers weighs 19 with its shift and its mask, and the
program of #10870 had all of its loops open with a limit of 24. Near ways that also rotate or
scale the word weigh 25 to 32. With such a read in that program, whose module is above 80,000
units, its loops kept their calls. They take 3,557 instead of 3,951 million instructions on
an Apple silicon Mac now, with the same answer, and the object grew by 240 bytes. With a
limit of 32 for the calls elsewhere too it had 13 KB more.

Until 2027-01-02 a module above 1,333,333 units got no copy at all. The same program with 50
times as many functions has 1.19 million cells at the first `nest`, and the same gain now for
as many bytes in 2.1 MB. Such a module has room for its loops only. Cold calls have thousands of
places there, and the first functions would take all of the room.

### Shared returns

In [Documents](../../.x/bench/std/documents.lyr) many small writes fit
the available space. The same block writes the bytes after an allocation
or directly from the first test. A call to the writer saves registers
for the allocation even when there is plenty of space.

At a call in a loop, [nest.lyr](nest.lyr) can copy the entry and final
return block of such a function. Require at least one plain word load
and allow only i32 literals, additions and subtractions before the final
unsigned comparison. It must switch on this result, with a zero edge
to the last block and the default edge to block one. Neither edge passes
arguments. A failure calls the original function. Repeating these reads
is safe because no effect intervenes, the first fault still stops the
program and the call uses nothing of what the first ones gave.

Require a call in the omitted blocks. The copied return can compute
with words, read fields and update memory by a word store or a copy.
It must include an update. Only the successful arm executes this copy
of the block. A direct edge from the entry ensures that every nonlocal
value the block needs comes from the entry. [graft.lyr](graft.lyr)
counts the arguments and definitions of the omitted blocks, including
all results of their calls, to map the original numbers.

Use the same 5–64 blocks, argument, result and pressure limits as for
the retry case. Charge the full function size for the walk, three block
rows and 32 extra cells, at most 384 together. Count up to twelve inputs
and definitions before the comparison, and up to 24 including the
comparison and the instructions on the return arm. The weight is three
plus the number of nonliteral operations. A call pays up to five plus
three per argument.

Three blocks distinguish this plan from a guarded retry. Once
[retest](thread.md#a-known-result-tag) bypasses the success tag, the
fallback call can lose its jump with results. Use the current loop block
in [guest_marks.lyr](guest_marks.lyr) to recognize the default successor
of the unsigned test and avoid copying the guard again.

Using the [paired measurement](../../.x/bench/paired.md) on M4 Max,
three of 32 programs changed. Run two sets of ten rounds at each of
eight placements, changing the order between sets. Check the result
at every launch. Elapsed time includes startup. The changes below are
medians of the 160 paired differences in percent.

| Program | Object bytes | Elapsed | Instructions | Cycles | Repeat cycles |
| --- | ---: | ---: | ---: | ---: | ---: |
| Documents | +1,416 | −2.78 | −3.48 | −3.39 | −0.01 |
| Finds | +696 | −1.84 | −2.57 | −2.14 | +0.12 |
| Havlak | −188 | −0.86 | −0.61 | −0.91 | +0.01 |

Documents and Finds saved cycles at every placement in both sets.
Havlak benefited from the [single tag](thread.md#a-known-result-tag)
change and saved cycles at seven placements in each set.
