# Recursion beside frames

A module with frames states a [room](../../coda/graph/README.md#actions) for them, which is a
number. If the calls form a cycle and wait for one another, no number is enough for every
run. This page says what a [program](README.md) does then. The code is in
[frame_asks.lyr](frame_asks.lyr).

| Unit | Answer to `P` | A full stack |
| --- | --- | --- |
| No frame anywhere | A module without a room | [`Out of stack`](../../coda/system/README.md#how-a-program-ends), status 2 |
| Frames, and only tail calls in cycles | A module whose room is known | Cannot happen |
| Frames, and all waiting cycles have a [fixed bound](depth.md) | A native module with a fixed reservation | No retry needed |
| Frames, and an unbounded or unrecognized waiting cycle | `unsupported recursion@<offset>`. With an `R` behind the request it gets a module | `Not completed: the call stack is full`, status 3 |
| The source names `stack_full` | The module of `R`, with or without frames | A function [with the failure in its row](#catching-a-full-stack) fails. Any other ends the program as above |

Only the full call graph shows whether a unit has frames and such a cycle.
If any [stage](README.md) reports `unsupported recursion`,
the [driver](../cli/coda_steps.lyr) restarts the pipeline once with the
original inputs and an `R` on the request.
Requests that already specify frame checks get [one attempt](../build/tests/refused_modules.lyr).

## Guessing it

All the work of the first request is lost then. So for a native program `lyr build` starts
with `PEQ` or `PMQ`, and [frame_guess.lyr](frame_guess.lyr) decides:

1. `next_coda` scans the tree as for `P`. If `main` reaches a declaration in a cycle that
   waits in front of other work, and the unit has a text or an array, it goes on as for `R`.
   Otherwise it goes on as for `P`.
2. `coda_lower` searches the finished functions without their questions, as `P` does. If a
   cycle is refused there, `coda_close` would refuse it as well, since the functions that it
   adds only make a component larger. Then the guess was right, and the module is that of `R`.
3. Otherwise the answer is `unsupported guess@0`, and the driver asks with `PE` or `PM`.

So a guess never changes a module, only how often the filters run. A cycle through the value
of a function is not guessed and still takes two requests. `--stack` and `--origins` start
without a guess.

## WebAssembly

A Wasm engine keeps its own call stack. A cycle consumes linear memory on
each turn only if a caller waits with a frame. For instance, a function
that passes a local array by reference after a recursive call keeps the array
across that call. A direct read such as `a[3]` can become a value and need
no frame. A tail call passes its input on and leaves the frame.

* A command (`PI` or `PJ`) reports `unsupported recursion` for a growing
  cycle. The driver retries with `PIR` or `PJR`, using the same checks and
  exit as above within the [command allowance](command.md#nodes). Asking
  only on retry keeps that space available to the heap in other commands.
* A core library (`A`, `B`, `G`, including `lyr build --wasm-core`) has no
  command exit. It refuses such a cycle. The plain Wire request used by
  native library tests keeps its existing charges.

Suite 93 exercises both [core exports and commands](../../tests/compiler/coda/next/entry_refusals.lyr).
With [large frames](../../tests/compiler/coda/next/stress/deep_wide.txt),
the first nine calls sum to 45. The longer run exits with status 3 on
WASI Preview 1. Exhaustion of the engine stack and a catchable
`stack_full` remain separate from this check ([#8206](https://github.com/lyren-lang/lyren/issues/8206)).

## Catching a full stack

A function whose row has [`fail stack_full`](../elaborate/effects.md#a-full-stack) fails
with it where the others end the program:

```lyren
let env.core.(
  effect.(attempt, fail),
  failure.(stack_full),
  num.(u64),
  result.(err, ok),
)

let deep : u64 -> u64 / fail stack_full :=
  | 0 -> 0
  | n -> 1 + deep (n - 1)

let main : () -> u64 :=
  | () -> (
    let r := with attempt stack_full
      deep 100000000;
    match r with
      | ok v  -> v
      | err _ -> 7
  )
```

This prints `value 7`. The question is the one of `R`, so nobody has to ask for it: a unit
that names the word gets its questions with the first request, also if no function has a
frame. Then each waiting call takes 64 bytes of the room.

The refused call has its inputs and no frame. `fr_raise_full` ends what the inputs own, the
last one first, and returns the failure. Each caller ends what it holds and passes the
failure on, as with any other failure, until a handler takes it. The room is then that of
the handler again. For this way out a question leaves at least 32,768 bytes, or what the
largest cleanup below a refused call needs, see `fr_with_cleanup`.

The handler catches what functions with the failure in their row report. A recursion
without it that runs inside of the handler still ends the program with status 3, since its
type promised that it does not fail. So put the failure in the row of every recursion that
input from outside can make deep.

[full_programs.txt](../../tests/compiler/coda/next/full_programs.txt) has recursions with
and without frames, owners, several handlers, futures and threads. `run_caught_full` in
[deep.lyr](../../tests/compiler/coda/next/deep.lyr) repeats one in a heap that is too
small for boxes that are left behind. The [evaluator](../interpret/README.md) has a small
limit of its own, which is no failure of the program.

## Choosing the room

For one full-dialect unit on Linux x86-64 or macOS arm64, use
`lyr build --frame-room 65536 main.lyr` to allow 64 MiB for recursion.
`lyr run` and `lyr exec --native` accept the same option. The count is
1 to 253,952 KiB. This replaces the 8 MiB allowance below. The 64 KiB
check before entry stays the same, so very small allowances can stop
the first call. A unit without a function that asks needs no extra room.

This option requires direct native compilation. It cannot be combined
with `--memory`, separate compilation or a Wasm target. A refusal stops
the build. The physical stack including acyclic calls and exit reserve
must still fit the target and any [`--stack` contract](../build/commands.md#what-a-program-costs).
A larger logical allowance can exceed that bound or leave less room for
the heap. The native cache key includes both values.

The driver sends `PEF` on Linux or `PMF` on macOS, followed by the count
in KiB as one little-endian 32-bit word and the usual marked image.
This selects the checks on the first request. No second request adds
another allowance.

## The question

With `R` or `F` a function that can wait for itself starts with a question:

```text
@down(%0: i32) → i32 {
^0:
  %1 := room
  %2 := %1 <u 65536:i32  // more for a large frame
  ? %2 { 0 ↦ ^2, _ ↦ ^1 }
^1:
  @rt_calls_full()
  ⊥
^2:
  enter 64
```

- **Every activation has a frame of its own.** `enter` takes it from the room, and its address
  is what is left of the room. A call that waits still holds what it took, so nothing below it
  gets the same bytes.
- **The question comes before `enter`**, which would be a trap. `rt_calls_full` sends the line
  behind all output and ends the program, as the [generator](../generate/program.md) does.
- **One question serves all calls below it that do not ask.** It asks for 65,536 bytes, or
  for 32,768 more than the function itself takes if that is larger. So a function with an
  array of 100,000 bytes asks for 132,768. What a function takes is its frame and what it
  writes below the frame: the owned inputs of a callee, which are there before the callee
  asks. The frame is known behind the body, so the number of the question is set then.
- **The number follows the calls below.** They may take more than what is left of it, and
  they come later in the module. So once all frames are known, `fr_widen_questions` puts
  the sum in the place of each number that is too small. In
  [`deep_wide_callee`][loans] `down` has no array and calls `fill`, which has one of
  200,000 bytes, so `down` asks for both. No call below a question finds the room empty.
- **The room** is what the calls outside of cycles take and 8 MiB more. A frame has 64 bytes at
  least, also that of a function that keeps nothing in memory, since the
  [bound of the stack](../../coda/machine/README.md#the-bound-of-the-stack) counts the charges.
  That is enough for 130,000 small calls. A lowerer refuses a program whose stack would be
  larger than 248 MiB, and only the default path can then try the generator.

## Who asks

The scan of the tree finds the cycles before anything is lowered. A call of a value goes to a
row that stands for all functions that somebody has as a value. From there a call goes on to
each declaration that names a function without calling it, that has a lambda, or that is
called with too few arguments. So in

```lyren
let twice : (u32 -> u32 / diverge) -> u32 -> u32 / diverge :=
  | f x -> f x + f x

let go : u32 -> u32 / diverge :=
  | 0 -> 1
  | n -> twice go (n - 1)
```

both functions ask, although `twice` names no other one. A lambda always asks.

A call in tail position can wait as well: when it lends an array of the caller's frame, or
when an owner with a destructor ends behind it. The scan cannot see that, so it takes each
tail call as one that waits if the callee has a loan or a function among its inputs, if a
value is called, or if the program has destructors. A function that asks without need still
gives its frame back in front of such a call, so a loop stays in constant room.

An input can have a letter where an instance takes a loan. The scan keeps the
component of each declaration until the functions have been lowered. If a call
at the end turns out to lend something in the caller's frame, and the two
declarations belong to the same component, the caller gets a question at its
entry if it has none yet. A command needs that question only if it still has
a frame after the small places have become values. In [the tests][loans],
`deep_loan_instance` first gives `turn` a boolean in a pair. The next call
gives it a slice of a local array. In `deep_loan_apart` the slice goes to a
different recursion. Nobody asks there, so the module has no room of 8 MiB.
In `deep_loan_box` the local array goes away and the command keeps its heap.

[loans]: ../../tests/compiler/coda/next/deep_programs.txt

When the function is finished, its calls are known. A function that keeps nothing in
memory loses the question and the 64 bytes that came with it if every call is at its
end and goes to itself or to a declaration that the scan marked to ask. With separate
compilation only a call to itself counts, since the body of an imported function lies
in another unit. In this walk `shorter` only calls itself:

```lyren
let shorter : ref list -> ref list -> bool / diverge :=
  | x y -> match y with
    | empty -> false
    | element (_, ys) -> match x with
      | empty           -> true
      | element (_, xs) -> shorter xs ys
```

The rule for a walk like `shorter` took 16 % of the instructions from
[`havlak`](../../.x/bench/awfy/havlak.lyr), 10 % from `json` and 5 % from `cd` and `list` on
1 January 2027, see
[the numbers](../../.x/bench/awfy/README.md#walks-along-lists-on-1-january-2027).

In [`deep_forwarded`][loans], the instances of `even` and `odd` hand the same inputs
to each other. Each takes the mark of its declaration.
Both lose their questions. Each step takes no room and never waits, even if the next
one loses its question too. The chain can end, reach a function that still asks or
go on in the same room.

In [`deep_forwarded_wide`][loans], `walk` can also call `last`, which does not ask.
So `walk` keeps its question, and `count` does not have to ask for the 40,000 bytes of
`last` beside its own 40,000.
A call of a value keeps the question too. In `given f x` of
[`fail_rows_in_copies`](../../tests/compiler/coda/next/deep_programs.txt) the call goes to a
value, and a function that the lowering puts in front of that value waits for it without a
question of its own.

Nothing relies on this scan. The graph of the finished functions drops each call of a function
that asks, and what is left must have no cycle with a call that waits. Otherwise the answer is
`unsupported memory`.

## What is left

The language wants more than this. A growth without a bound has to have
[`fail stack_full` in the row](../.x/spec/31-cost.md#depth-and-effects), also if nobody
wrote it there, and a proved bound needs no question. The lowering recognizes
[some fixed bounds](depth.md). Now the failure is there only for functions that
[name it](#catching-a-full-stack), and the others end the program. Issue
[#3575](https://github.com/lyren-lang/lyren/issues/3575) has the decision.
The room charges the frames of the machine and not yet the
[logical bytes](../.x/spec/31-cost.md#logical-stack-charges) of profile 1. Of a countdown
without a frame it admits 130,049 waiting calls, one more than the profile. The issue lists the [open numbers](https://github.com/lyren-lang/lyren/issues/3575#issuecomment-8240941859).
