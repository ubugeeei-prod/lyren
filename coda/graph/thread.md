# Edges that pass a decision

One block often decides twice. A test gives 1 to the next block on one side and 0 on the
other, and that block looks at the number again. The same happens to the tag of a result
once `embed` has written the function that makes it next to the match that reads it.

[`thread`](README.md#optimize-a-module) follows each edge that gives a literal. With the
values of the edge it computes what the block behind it would compute, by the rules of
[fold.lyr](fold.lyr). If that decides the switch at the end, the edge leads to a new
block instead:

```text
block 0 (x)   { switch x { 0 -> block 1 (0); default -> block 1 (1) } }
block 1 (v)   { spend 5; switch v { 1 -> block 2; default -> block 3 } }
```

becomes

```text
block 0 (x)   { switch x { 0 -> block 4; default -> block 5 } }
block 4       { spend 5; jump block 3 }
block 5       { spend 5; jump block 2 }
```

The new block has the code of all blocks on the way, with their charges and actions in
the same order. So the program does what it did, with one switch less, and a division by
0 still traps where it did. An edge can pass up to eight blocks. If the last decision
that it knows is not the last block of its way, it passes the blocks up to that one.

A case of that switch can use values of the block that decided, as the arm that takes
`some x` or the next item of a traversal does. Then no edge can stop at the case. If the
blocks behind it end in a jump back to the first block of a loop, the edge passes them
as well, and that block gets its values as inputs. A jump forward ends no way, since
its copy would leave less room for other edges.

| An edge does not pass | Why |
| --- | --- |
| A block with a call, an [atomic form](atomics.md) or a fence | Their copies would cost more than the switch |
| More than eight instructions on its way, without literals and charges, or more than 32 of any kind in a block | The same |
| The first block of a loop | The loop would get a second entry, and `hoist` needs a single one |
| A block with a value that somebody needs behind the place where the edge would lead | The new block has values of its own, and no block passes them on |

A literal is no such value. If somebody needs it there, it moves to the end of the first
block of the function, where all others have it.

To find out who needs a value takes a search through the code behind that place, which is
[later_uses.lyr](later_uses.lyr). [thread.lyr](thread.lyr) looks at four times the code of a function at most, for all
edges together, and its new blocks take a quarter of the code and 256 bytes. When either
is spent, the other edges stay as they are. This bounds the
[price](README.md#size-of-a-request) of the pass. Each number on the way is computed
once, also one that many others need.

## A join of an answer and a word

A `match` that gives a word and an answer, such as `(w, w < 512)` on one side and `(0, true)`
on the other, becomes a join that only switches on the answer:

```text
block 1       { ... a = w < 512; jump block 2 (w, a) }
block 2 (p,q) { switch q { 0 -> block 4; default -> block 3 } }
```

The edge with the literal answer cannot pass block 2 as above, since block 3 reads p. So it
goes straight to block 3, and p goes along as an input of that block, which the other edges
give as well. If one way into block 2 is left, it ends with block 1, so the comparison there
stands at the switch and needs no register. This asks for an arm without inputs or other
ways in, and that nobody reads p but in what this arm dominates, and nobody any other input
of the join. It can have up to four, as the tag, the value and the error of a call that
fails have three. The switch has to read one of them. A `match` can ask again about a word
from above the join, which no edge brings, so no edge knows that answer. A run of the pass
leads up to 16 edges past joins in a function, and several of them can go to one arm. An
arm can lie in another one, so
[rewrite.lyr](rewrite.lyr) asks for each block which arms dominate it before it numbers p.
Two arms can take the same word. Each then has its own number for it, and a block of one arm
must not get that of the other, which the verifier would not always notice.
[answered_join](../../tests/compiler/coda/graph/modules/answered_join.coda),
[answer_above](../../tests/compiler/coda/graph/modules/answer_above.coda) and
[both_arms](../../tests/compiler/coda/graph/modules/both_arms.coda) have the cases.

`retest` does the same behind [`nest`](embed.md#accessors), where the copied way of a read
ends with a literal tag.

[detours.lyr](detours.lyr) keeps the way of each such edge until
[rewrite.lyr](rewrite.lyr) writes the function. If a mistake in the search let an edge
pass a value that is needed, the verifier would refuse the new code, and the function
would stay.

The pass is C5 of the [plan](../optimizations/values.md), but for a state machine in a
loop: its switch stands in the first block of the loop.

## A guard repeated after a join

Consider a lookup that supplies a sentinel outside a table. The paths
join to compare the selected value with a key. Both outcomes test the
original bound again before reading another field. Neither incoming
value need determine the comparison.

[`retest`](retest.lyr) looks for a guard with one edge to the join and
one through a private block that jumps there. The join
must have exactly those two incoming edges, one parameter and at most
one nonliteral scalar operation. Its two successors must each have no
other predecessor and repeat the guard on the same SSA value and case
label. An i32 literal for an edge may move to the entry. A store, check
or charge inside the private block stays on its original path.

Copy the join test onto each incoming edge. On the case path each
outcome takes the case edge of its repeated guard. On the default path
both outcomes take their default edges. Keep the original graph if a
later use needs either value of the join, including on an outgoing edge.
The ordinary search budget also bounds both use checks. A successful
split replaces three blocks with two and ends the search in the function.

[Numbering](numbering.lyr) and [rewriting](rewrite.lyr) read the same two
edges from each [switch row](detours.lyr). The same representation lets
[`once`](frames.md#a-question-asked-once) forward the original entry
arguments on the arm that stays in the loop.

The usual order tries this between two [leaf loop passes](embed.md#leaf-loops).
Look only at functions with 6 to 64 blocks, at least six reachable and
at most 192 values. Report the two incoming edges on a successful split.
Only that function gets two rounds of `share loads` in [way.lyr](way.lyr).
The first forwarded read can expose a common address for the next.

## A known result tag

While looking for a repeated guard, also check for a direct edge to
an empty join taking a tag and one to three other values. The other
edge goes through a private block, as above. Both edges must supply
literal tags selecting different arms. Apply the use check below to
the direct edge. Give that edge an empty block jumping to its chosen
arm. The join now has just the private predecessor. Replace its switch
by the other arm, retaining its arguments and all uses of the payload.
The private block can still trap, write or charge only on its original
path. Report both decisions and stop looking in this function.

If neither split applies, look for jumps passing one to four values
to a join with at least two incoming edges. Allow 6 to 96 blocks, at
least six reachable and at most 512 values. After inlining a table
probe, a jump can carry a literal i32 tag followed by a slot and a
payload. A miss often needs neither. A [shared return](embed.md#shared-returns)
can pass just the success tag. The next `nest` still recognizes the
call on the opposite arm after removing this jump through the join.

Require an empty join outside the entry and loop headers. Its switch
must test the first parameter against one case. Use the same [case
selection](fold.lyr) as for a constant switch. The chosen edge must
have no arguments. Check with the [bounded use search](thread.lyr)
that no parameter is read on that arm before the next visit to the
join. This includes later edge arguments. On success redirect the
jump alone. Its block still runs every instruction in order. Multiple
redirects only shorten existing paths through empty joins.

Report each redirected jump. For either tag rewrite, run
`inputs loads share ranges` on this function to bind the remaining
payload and reuse reads, addresses and comparisons. Both kinds of
change reserve the more expensive of the two sequences, record the
read requirements in the [log](memo.md) and check the size and
validity of each rewrite separately.

### Two tags in an ordered map

The [Spans](../../.x/bench/std/spans.lyr) benchmark repeatedly looks up
keys and sums intervals. With the [paired inputs](../../.x/bench/paired.md)
change in place, the new switch case affected only Spans among the
same 32 Full programs. Wire shrank by 140 bytes and the macOS object
by 136 bytes. Check the output at every launch.

Use the same M4 Max setup, eight code placements and ten measured
rounds per placement. Run twice with a different launch order. Elapsed
time fell 2.76% and 2.83% in the two runs. Across the 160 pairs the
median changes were −2.76% elapsed, −3.01% retired instructions and
−2.79% cycles. The median cycle count fell at all eight placements in
each run. Launching the original twice gave −0.07% elapsed and +0.05%
cycles over both runs.

## When to look for a bypass

The ordinary edge survey counts arrivals from reachable blocks, including
multiple edges of a switch. All verified edges to the same block supply
the same number of arguments. A join that the bypass walk can change has
at least two arrivals. It takes either one argument for a comparison or
a tag and up to three more arguments. On the second arrival, remember
whether this is possible. With no such arrival, skip the walk. This says
nothing about whether the other requirements hold. The walk still checks
all of them, in the same order.

The flag uses the first tail slot of the list of hoisted literals. That
list starts empty. Moving a literal can overwrite the flag only after a
successful copy, which already rules out a bypass. The separate retest
pass clears the tail slots after preparation. For any walk, once the
last edge has been processed the address after it is unused.

In [join_width](../../tests/compiler/coda/graph/modules/join_width.coda)
only the four-argument join qualifies. The [report](../../tests/compiler/coda/graph/passes.txt)
counts one change. See [the measurement](../../.x/bench/README.md#surveying-edges).
