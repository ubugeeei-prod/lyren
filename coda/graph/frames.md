# Room that waits

A program takes room for a frame with `enter` and gives it back with `leave`. Before it
calls a function whose frame may not fit, it asks for the `room` that is left. A producer
writes this for each call and each round of a loop. Once `inline` and `embed` have put the
functions in place of the calls, most of it only counts up and down.

[`frames`](README.md#optimize-a-module) and [`once`](README.md#optimize-a-module) take
that out of the way. `block 2` here is the body of a function that was a call before:

```text
block 0 (n)     { jump block 1 (n, 0) }
block 1 (i, s)  { r = room; q = lt_u r 24; switch q { 0 -> block 2; default -> block 4 } }
block 2         { enter 8; enter 16; t = add s i; j = sub i 1; leave 16; leave 8;
                  switch i { 0 -> block 3; default -> block 1 (j, t) } }
block 3         { return s }
block 4         { trap }
```

becomes

```text
block 0 (n)     { r = room; q = lt_u r 24; switch q { 0 -> block 1 (n, 0); default -> block 4 } }
block 1 (i, s)  { t = add s i; j = sub i 1;
                  switch i { 0 -> block 3; default -> block 1 (j, t) } }
block 3         { return s }
block 4         { trap }
```

## What has to hold

Both passes need that [each function gives back what it takes](level.lyr):

- It has taken as much at a block whichever way led there.
- It never gives back more than it took.
- It has given back everything where it returns or calls another function in its place.

Then a call leaves as much room as it found, and the room at a place depends only on the
room at the start of the function and the charges on the way. The programs of C0 and of
the full dialect are like that. If one function of a module is not, `frames` changes
nothing, and `once` leaves each question for `room` alone. No pass changes the answer, so
a run finds it out once.

## Charges that wait

Somebody can tell how much room is left at four places only:

- in a function that is called, if [it can tell](#room-that-surely-is-there)
- where a `room` is read, but for a comparison with a literal
- at an `enter` that may not find enough
- at a `return`, a `tail` or a `tail_ref`

An `enter` that surely finds enough waits until one of them comes, and so does each
`leave`. What waits becomes one charge, or none if it comes to 0. An `enter` that may trap
takes what waits together with its own amount. So it traps for the same rooms as before,
and at the same place among the actions.

An `enter` surely finds enough if an earlier one on every way asked for as many bytes, or if
a question has told so. A block that is only reached where `lt_u room 24` gave 0 has at
least 24 bytes. The first block of a loop is no such block if a round leads back to it with
that answer, since the first way into the loop has not asked.

A question need not wait for the charges. If 8 bytes are still to be taken, then
`lt_u room 24` becomes `lt_u room 32`. If 8 are still to be given back it becomes
`lt_u room 16`. A number below 0 becomes 0, for which the answer is always 0. One above
4294967295 becomes 4294967295.

Where ways meet, as much has to wait on each of them. If they disagree, each pays before it
goes on. That can cost a block that had no charge before, but none pays more often than it
did in 120,000 runs of random modules that were compared.

To find these places the pass goes through the blocks several times. What a block heard
before a place was found may no longer be so. So each time starts with only the places that
were found until then. Otherwise one disagreement would lead to others behind it.

## One frame for a loop

In [frame_rounds](../../tests/compiler/coda/graph/modules/frame_rounds.coda)
the first block of a loop takes 32 bytes. Each of two jumps back gives
them back. The first visit can still trap, so merely postponing charges
leaves the loop as it was.

After settling the other charges, `frames` looks for an unchanged
`enter n` at the start of a header. Its immediate dominator must jump
straight to it. Every other reachable way in must be an unconditional
jump from a block dominated by the header. That block must end in an
unchanged `leave n`, apart from literals for jump arguments. No jump
may already have a charge waiting in front of it.

Move the first `enter` just before the jump from outside. It sees the
same room and can still trap there. On a way back, giving back n bytes
cannot wrap in a level module. Taking them again must succeed. Nothing
can observe the intervening room, so both charges go. The
[result](../../tests/compiler/coda/graph/modules/frame_held.coda) keeps
the charge on the way out and each read of `room` in the loop.

The pass reuses the block table after deciding what each block owes.
Each jump belongs to at most one list of ways back. The pass visits
each edge and scans a candidate source at most once, even with several
ways back or several loops in one function.

## Room that surely is there

Most functions are only reached through a few calls after another. A module says how much
room its frames have, 64,512 bytes in the programs of the full dialect. The deepest way
through the optimizer that leads into no recursion takes 976 of them.

So [depth.lyr](depth.lyr) counts what the calls have taken at most when a function starts.
[demands.lyr](demands.lyr) has read before what each function takes and asks on its own:

```text
room 100
main        { enter 20; call inner; leave 20; return }
inner       { enter 40; call leaf; leave 40; return }
leaf        { enter 40; leave 40; return }
```

`leaf` starts with 40 bytes at least and asks for 40, `inner` with 80 and `main` with 100. No
charge can trap, and none is left. With a room of 99, `leaf` *can tell* how much is left, and
so can the two that call it. Then all charges stay.

| A function | Starts with |
| --- | --- |
| That an export has a way to | The room without the most that any way to it has taken |
| That is an export too | All of it, or less if another function calls it |
| In a cycle of calls that takes something, or below one | Nobody knows |
| That a `ref` or a `spawn` names | Nobody knows. A [thread](threads.md) starts with a room of its own |
| That is an export, if an import can call back | Nobody knows |

A cycle that takes nothing changes nothing, such as one of tail calls. The functions of a
cycle are a group, and the search of Tarjan finds the groups in an order where those that
others call come first. So one walk down gives each function the most that was taken, and one
walk up tells who can tell.

If all ways to a function have taken as much, the room is a number wherever the function
reads it. `frames` writes that number in the place of the `room`, and `fold` computes with it.
Then nobody can tell anything there:

```text
room 100
near        { enter 10; call shared; leave 10; return }
far         { enter 10; call shared; leave 10; return }
shared      { enter 8; r = room; leave 8; return r }     // r = 82
```

With `enter 30` in `far` there are two answers, so the `room` stays and with it all charges on
the way there. That a loop or another call stands between changes nothing, since each gives
back what it took. The physics engines of the [examples](../../lyren/examples/realworld/physics/README.md)
keep vectors in frames and ask for the place of each, and nothing of that is left in them.

A question whose answer is sure compares with 0, for nothing is below 0. `fold` and `line`
then take it away. To find the questions of a function has a price. If more than one of eight
cells is a `room` that is no number, the function counts as one that can tell, and no question
changes. A question comes with a literal, a comparison and a switch, so no producer writes
that.

Callers may leave less than before to a function that cannot tell. So it has to lose its
charges. If the verifier refuses its new code, or if it is too large to be changed, no
function changes.

## A question asked once

The first block of a loop often asks something that no round changes. The answer is the same
each time if the question depends only on literals, on values from outside of the loop and on
`room`: a round gives back what it takes.

`once` puts the code of that block in front of the loop, once for each edge that leads into
it, with a switch that decides there. Inside of the loop the switch becomes a jump, and
`line` and `dead` take the rest.

| It leaves a loop alone | Why |
| --- | --- |
| Whose first block has more than eight instructions | Each way in gets a copy |
| Whose first block has an action other than `room`, a charge, a call or an instruction that can trap | It would come at another time or less often |
| Whose switch has more than two edges, or whose edges both stay in the loop or both leave it | Nothing is decided for the rest of the loop |
| If other edges lead to one of the two blocks behind the switch | Values would have to come from two places |
| If the way out needs a value of the first block | It is another one before the loop. A value that the edge passes on is fine |
| If the function would grow by more than an eighth and 256 bytes | Loops inside of loops could double it each time |

This is [unswitching](../optimizations/loops.md#loops) for the case that needs no second
loop.

## Order

`dead` comes first. `fold` leaves questions behind that nobody reads, such as a division by
a literal that was checked, and a `room` that is read keeps the charges in front of it. Then
`frames` makes the numbers of the questions the same in each round, so `once` can move
them. `line` joins what has become one way.

Run this group after the last `absorb` and the `thread` and `line` that follow it.
Otherwise a call can disappear after `frames` has already placed a `leave` before
it. The [dictionary](../../tests/elaboration/rules/evaluation/dictionary.lyr) and its
[handwritten twin](../../tests/elaboration/rules/evaluation/dictionary_by_hand.lyr)
then release the same room at different instructions on Apple silicon. Their
[cost test](../../tests/elaboration/rules/evaluation/transcript.txt) compares every byte.

## What it brings

[Keeping a frame across rounds](../../.x/bench/passes.md#keeping-a-frame-across-rounds)
saved 12.91% of the cycles in Queens and 6.10% in Towers on an M4 Max.

The [measurements](../../.x/bench/optimizer.md#charges-for-frames-in-loops--2026-12-26)
count 1.13 times fewer instructions for programs of the full dialect on x86-64, whose
lowerer [puts charges off](../arch/x64/README.md#room) by itself. In WebAssembly each charge
reads and writes a global. Nine programs with text and lists take 1.57 times less time there.

The [room that surely is there](../../.x/bench/optimizer.md#room-that-no-call-can-use-up--2026-12-26)
gives another 1.06 and 0.93 of the bytes on x86-64.

## Files

| File | Contents |
| --- | --- |
| [level.lyr](level.lyr) | Whether each function gives back what it takes |
| [questions.lyr](questions.lyr) | Which results of `room` only answer questions, and up to which number |
| [depth.lyr](depth.lyr) | What is left when a function starts, and who can tell |
| [frames.lyr](frames.lyr) | What each block has taken, what it still owes and what is surely there |
| [charges.lyr](charges.lyr) | Joins within a block and matching charges on jumps back to a loop |
| [once.lyr](once.lyr) | Which loops ask a question that no round changes |
| [stand.lyr](stand.lyr) | Charges in front of an instruction, and other numbers in comparisons |
| [detours.lyr](detours.lyr) | The new blocks in front of a loop |

The modules `waiting`, `shallow` and `asking` of the
[suite](../../tests/compiler/coda/graph/README.md#passes) have a function for each rule.
