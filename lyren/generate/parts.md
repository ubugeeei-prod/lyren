# Functions in parts

A run of bindings nests nothing, so 200 in a row pass, plain, by pattern or mixed.
[locals.lyr](locals.lyr) takes the elements in a loop. Where they have filled the
function that is being written, that one ends with a call and the rest of the sequence
follows in the next:

```lyren
let env.core.num.(u32)
let env.s0.mem.(bytes)

let lr_main : bytes -> (u32, u32, u32) :=
  | m -> (
    let v1 := 1;
    let v2 := v1 + 1;
    ...
    part_7_1 m v32
  )
// The rest of main.
let part_7_1 : bytes -> u32 -> (u32, u32, u32) :=
  | m v1 -> (
    let v2 := v1 + 1;
    ...
```

The first number is the one of the function among the declarations.

- **Inputs.** A part takes the words that the rest still names, and those of each value
  that has to be dropped or undone. The others stay behind, so only the words that live
  at one time have to fit a function, about 40 of them.
- **Owners.** A part owns those values from its start, as a callee owns its arguments.
  It drops them at the end of the sequence, the newest first, and undoes them where a
  step fails, so the events are those of one function.
- **Bodies.** The body of a function ends with its last part. The call of a part is a
  tail call, which takes no frame, and the generator writes one text after the other.
- **Arms and other sequences.** Behind them the function goes on, so their part is
  written behind it, and its triple comes back. Each such part takes a level
  of depth. A part of an arm that moves an owner from outside takes it like the arm.
- **The last element.** It ends its function, so it stays there. Only if the names or the
  levels do not suffice is the unit lowered again with parts that begin early, a last
  element included. That costs the program some calls without a frame, and a program that
  fits without it keeps its code. See `run_again` in [taken.lyr](taken.lyr).
- **Behind a local arena.** The arena ends after the rest of the sequence, so that rest
  ends no body and its part has to come back. If the second lowering does not fit, a third
  one begins parts early there too. The values that live in the arena go in the part, or
  behind it, and always before the arena ends.
- **Pipeline inputs.** If the third run still lacks names, a fourth can
  put `x |> f` in a part of its own in `x |> f |> h a`. The caller names
  the returned words before evaluating `a`. This preserves the evaluation
  order and lets the caller drop the value if `a` fails. The part needs
  a frame and cannot move an outer owner on this run.
- **Returning parts.** If names still run out, or the third run ran out of
  groups, the final attempt lets the caller keep older owners. A part
  can return to that caller even at the end of a body. This lets the
  caller drop its owners after the newer ones, without passing every
  live owner through every part. As in a [loop](iterations.lyr), a move
  of an outer owner needs a tracking cell. The caller reads it before
  testing for failure, so a failed allocation before the move leaves
  the owner with the caller. See [runs_moved](../../tests/compiler/placement/values/runs_moved.lyr).
- **Calls and sums.** On that attempt a binding can put a whole call in
  a part. In `f b (g b)` the part can then name the words read from `b`
  before `g` writes them. A final call in a match arm can pass control to
  a part before it evaluates the arguments, leaving the match's own names
  behind. A direct tail call binds no result word. A long expression can
  also put a left operand in a part at intervals of eight levels for
  arithmetic or three for bitwise joins. The other operand stays in the
  caller. If these attempts fail, the generator reports the limit of the
  second run.
- **Components.** All components of a tuple or a record wait for the last one, and so
  would the words that calls gave for each. On that attempt, an operator that joins two
  calls or more, as in `(f a - f b < 1, f c - f d < 1)`, gets a returning part. The
  caller names only its result. A part also takes the records that the body made for an
  argument in it, see [kept_temps.lyr](kept_temps.lyr).
- **Words without names.** In such a second run a copy that only the next call reads
  takes no names if they would not fit: the call has `(cell_read m v1)` as an argument.
  So has one that takes a result, with `(kept m 1)`, and the cells made of a result. A
  part that begins right behind a call fetches the words of the result itself. An
  element of an array is read in the call too, and a field of it alone has names.
  Nothing may run between the two, so `f b (g b)` needs the names if `g` may write `b`.
  When a full call passes a named mutable place directly to a non-storage `ref` input,
  the checker keeps that place unchanged while the remaining arguments run, so a retry
  run reads its cells directly at the call (`alias_lent`) even after intervening
  arguments and reclaims trailing `alias_lent` rows once the call completes. Before a
  tail call ends local places, `end_places` materializes any ending `alias_lent` words
  that fit so small local places still end with a frameless tail call, and otherwise
  keeps local places alive until those reads run, see
  [rows_lent](../../tests/compiler/placement/values/rows_lent.lyr).
  Each argument that waits for a read makes the frame larger, by up to 16 bytes. See
  [late.lyr](late.lyr).
- **Owned results.** The next call can also read the kept words of an
  [owned input](../../tests/compiler/placement/values/library_pull.lyr).
  Each word keeps its region, including when the next part gives it a
  [name](../../tests/compiler/placement/values/rows_escape.lyr).
  Typing a callee preserves the pending reads. Running
  [another argument](../../tests/compiler/placement/values/rows_intervening.lyr)
  can overwrite the words, so the pipeline part lets the caller name them first.
- **More than eight drops** in one place are one sum of calls, which takes one name.

A match that ends a function can also split on a retry, including the
[last expression of a sequence](../../tests/stdlib/iter/skip_fill.lyr).
If the subject occupies one slot, the part takes its handle, the names
used in the guards and bodies and the words needed for cleanup. It opens
the payload there. The subject runs once. Even a call that fits easily
can leave too few words for the payload and the rest of an arm. In
[rows_matched](../../tests/compiler/placement/values/rows_matched.lyr)
the call takes a row of 30 words and the pattern opens 31.

## Loop states

[iterations.lyr](iterations.lyr) gives a
[`loop`](../elaborate/updates.md#loop-headers) a part of its own.
The caller evaluates the initial state once. The part takes the outer
words its arms use, followed by the state. A value returns to the caller.
`next` evaluates the new state, drops what the arm still owns and calls
the same part in tail position. It passes the outer words unchanged.
That call is the last word of the arm. An arena that the arm opened is
closed before it and [not once more](../.x/tests/ownership/places/iteration_arenas.lyr)
where its scope ends.
A nested loop has its own part and its own boundary for drops.
A [text view](../.x/tests/ownership/places/iterations.lyr) passes both
words of the view. A [slice](arrays.md#slices) passes its block, offset and
length, even beside another input such as a counter. The caller lends
these words for the turn. The owner must live across the transfer.

An [owned buffer](../.x/tests/ownership/places/iteration_turns.lyr)
can travel as the entire state. A guard borrows a string, vector or
array. The loan of a whole array pairs its block with offset zero.
Only the selected arm takes the buffer. It can pass the same owner
to the next turn, even after growing a vector. Cancelling a suspended
turn drops its current buffer.

A state can also be an enumeration or an inline sum whose payloads
copy. An [option](../.x/tests/types/matches/options.lyr) can turn from
`some` to `none` and a [result](../.x/tests/types/matches/results.lyr)
from `ok` to `err`. Each turn matches the incoming tag and payload
together. This does not handle a sum that owns a slot.

A [box](../.x/tests/ownership/places/iteration_parts.lyr) can be the entire
state. Each arm owns it, even when the pattern reads only its contents.
Passing the box to `next` transfers that slot. Replacing it evaluates the
new box first, then releases the old one before the tail call. A failure or
cancellation unwinds the box still held by the arm.

An outer mutable place keeps its cell even when the arm moves its box.
The next turn can refill the cell before the move runs again. When an
arm can move an outer owner, the generator uses the tracking cells of
[`attempt`](perhaps.lyr). The caller starts a cell with one and the arm
clears it on a move. The caller reads the cell before handling success
or failure, so an owner left in place lives until its own scope ends. See
[MEM.PLACE.236](../.x/tests/ownership/places/iterations.lyr) and
[280–281](../.x/tests/ownership/places/iteration_states.lyr).

The state can be a number, a boolean, unit or a product. The new state
must keep its word count and the same set of region providers. A
[suspended loop](turns.md#loop-parts) keeps its state until the task
resumes or is cancelled. See the
[state cases](../.x/tests/ownership/places/iteration_states.lyr).

## Names of a step

C0 counts every name that a `let` binds, `_` as well. So a call whose value has no second
word takes the third one in a group of its own:
`let (v3, v4) := (let (x, y, z) := lr_f m v1; (x, y));`. Where the further words come
late, the group ends with `(x, y + keep_second m x z)` instead, so the second word comes
late in kept word 0. A match, a part and an `attempt` bind all three, as does an `&&` or
`||` whose right side holds another. An operation of the runtime and a check that stands
where it is used end no group and give a pair.

## What still ends with a limit

Each step that can fail opens a group for the rest of its expression.
Where no part can separate the steps, bind some of them first.

True nesting keeps its limits: groups, calls and matches inside one another end with
[limit](limits.md) 5 or 7. A long block whose value is what a handler
returned can still reach limit 7. More words than a single part can
hold or receive still reach limit 6.

The [programs](../../tests/compiler/placement/runs.md) show these.
