# Transitions

A [refinement](refinements.md) says which values a type has. A second condition says which
value may follow another one in the same place. So the type of a place can be a state
machine, and the checker refuses a write that takes a step the machine does not have:

```lyren
let env.core.effect.(state)
let env.core.mem.(mut)
let env.core.num.(u32)
let env.core.proof.(refine)

let phase   := refine u32 (| s -> s < 4) (| old new -> (new = old) ∨ (new = old + 1))

let machine := (now : phase, count : u32)

let start : mut machine -> () / state :=
  | m -> match m.now with
    | 0 -> (m.now := 1;)
    | _ -> ()
```

With `2` in the place of `1` the write is `rejected type`: no value that may be there allows
it. Without the `match` it is `unsupported expression`, since some allow it and others do
not. The same holds behind a lock and in an arm for a state with a payload.
Nothing tests either condition when the program runs. The place needs no thread beside it. A local, an input `mut t`, a
field, an [atomic cell](atomics.md) and the contents of a [mutex](mutexes.md) follow the
same rule.

[Chapter 9](../.x/spec/09-types.md#transitions) has the rule and its reasons. This page says
what the checker accepts now.

## States with names

The states can be the constructors of a sum, if none has a payload and the sum has no type
parameter:

```lyren
let env.core.bool.(true)
let env.core.effect.(state)
let env.core.mem.(mut)
let env.core.num.(u32)
let env.core.proof.(refine)

let phase := (
  | idle
  | running
  | done
)

let run := refine phase (| s -> true)
  (| old new -> ((old = idle) ∧ (new = running)) ∨ ((old = running) ∧ (new = done)))

let machine := (now : run, count : u32)

let advance : mut machine -> () / state :=
  | m -> match m.now with
    | idle    -> (m.now := running;)
    | running -> (m.now := done;)
    | done    -> ()
```

`m.now := done` in the first arm is `rejected type`. An arm `_` stands for the states that
no arm before it has, so behind `idle` and `done` it may write `done`, and behind `idle`
alone it may not.

A product may have such a state beside numbers, as in `refine (phase, u32)`, so a condition
can say which counts a state allows.

Two states are compared with `=`, and only in a condition of `refine`. Nothing runs it
there. In a guard or in `decide_bool` such an `=` stays unsupported, so match instead. For
the [prover](../prove/README.md) a state is the place of its constructor among the others,
see [tags.lyr](tags.lyr).

## States with a payload

A constructor may have an integer as its payload, or a product of integers without labels.
Then a condition is written in clauses, as a table of the steps:

```lyren
let env.core.bool.(false, true)
let env.core.effect.(state)
let env.core.mem.(mut)
let env.core.num.(u32)
let env.core.proof.(refine)

let job := (
  | idle
  | running u32
  | done
)

let run := refine job
  (| (running n) -> n < 4
   | _ -> true)
  (| idle        (running n) -> n = 0
   | (running a) (running b) -> b = a + 1
   | (running _) done        -> true
   | _ _ -> false)

let machine := (now : run, count : u32)

let advance : mut machine -> () / state :=
  | m -> match m.now with
    | idle                 -> (m.now := running 0;)
    | running n when n < 3 -> (m.now := running (n + 1);)
    | running n            -> (m.now := done;)
    | done                 -> ()
```

The first clause that matches decides, so the last one forbids every other step. Clauses
that leave a value out are an error. `m.now := done` in the first arm is
`rejected type`, as no clause allows that step.

In an arm for `running n` the condition for that state holds for `n`, so `n` can enter
another type whose condition follows from it. A name for a payload never changes. Write
the whole state.

Clauses work for numbers and for states without a payload too. arms.lyr makes one `match`
of them, and [cases.lyr](cases.lyr) reads it for the prover. Two states of such a sum have
no `=`, so match both.

## Owned states need none of this

A state that one owner hands on fits a type for each state. `linear` makes sure that each
value is used once and that the last state is reached:

```lyren
let env.core.mem.(linear)
let env.core.num.(u32)

let opened := new u32

let closed := new u32

let close : linear opened -> linear closed
```

Then a skipped step, a second step from one state and a missing end are type errors. Use a
transition where the state stays in a place that is written: behind a loan, in a record or
shared by threads.

## Rules

State the type of a new cell, as in `let m : mutex phase := mutex.new first`. Without it
the cell holds the carrier, and no write there owes a step.

A value enters the type by the first condition alone, also as the first value of a place. A
write needs a proof of both. A write of the value that is there already is a step too, so
the relation has to allow `new = old` if the program does it.

| Write | What the second condition has to hold for |
| --- | --- |
| `atomic.compare_exchange c e d` and its weak form | the step from `e` to `d` |
| `atomic.store`, `atomic.swap`, `atomic.fetch_add` and the other updates | the step from each number that meets the first condition |
| `mutex.write g e` | the step from what `g` was last known to hold |
| `x := e`, `x.y := e`, `xs[i] := e`, `x.y.z := e` | the step from what the place was last known to hold |
| `xs[i + 1] := e` | the step from each value of the type |

Another thread can write an atomic cell between any two operations. So only a comparison
knows the number that it replaces.

`atomic.fetch_max c 4` leaves a greater number where it is. That is a step from this
number to itself, so `old < new` does not allow it and `old ≤ new` does. The same holds
for `fetch_min`.

[current.lyr](current.lyr) keeps what is known of four places, those that were read or
written lately. A read is an operand, the subject of a `match` or the value of a `let`. So
two fields of a record can take their steps in one arm:

```lyren
let env.core.effect.(state)
let env.core.mem.(mut)

let pair := (left : run, right : run)

let start : mut pair -> () / state :=
  | m -> match m with
    | pair (left := idle, right := idle) -> (
      m.left  := running;
      m.right := running;
    )
    | _                                  -> ()
```

A pattern that opens a record says what is in a field if a state without a payload stands
there. An arm behind it does not know that the pattern failed.

A place may be some steps away from its local, as `m.inner.left` or `m.cells[0]`. A loan of
`m.inner` ends what is known of `m.inner.left`, and leaves what is known of `m.cells[0]`.
[place_paths.lyr](place_paths.lyr) compares two such places. No step may go through a loan,
as a field `mut t` does.

An element of an array or a slice is such a place if its index is a numeral, as in `xs[0]`,
or a local that never changes, as in `xs[i]`. Two locals may have one value, and so may a
local and a numeral. So a write to `xs[i]` or a loan of it ends what is known of `xs[j]` and
of `xs[0]`, but not of another field of such an element. Any other index, as in `xs[i + 1]`,
may stand for each element: a write there ends what is known of all of them, and a `match`
on it tells nothing for a write behind it. Give such an index a name first.

A write leaves what is known of the other fields and elements of the same local. It ends
what is known of every other local, since two names may stand for one place. But two inputs
`mut t` of one clause never do, as no call can lend a place twice. So a function can move
both of them on:

```lyren
let env.core.effect.(state)
let env.core.mem.(mut)

let both : mut run -> mut run -> () / state :=
  | a b -> match a with
    | idle -> (match b with
      | idle -> (
        a := running;
        b := running;
      )
      | _    -> ())
    | _    -> ()
```

A name in a pattern or a `let` may have the loan of an input, so it is told apart from
none. What is known also ends

- where another function gets the place or a loan of what holds it,
  while `turn m.right` leaves what is known of `m.left`, and of the other inputs,
- where a function value is used, since it may have captured the place,
- behind arms of which one wrote the place,
- at the start and the end of a function, and around parts that may run later or in an
  order that nobody states.

Then the step is asked for each value of the type, until the program reads the place again.

An input or a local that holds a value itself, and no loan, never changes. So what a `match`
says about it holds at each later use in the arm:

```lyren full
let env.core.(
  bool.(bool, false, true),
  mem.(ref),
  result.(err, ok),
  sync.(acq_rel, atomic, relaxed),
)

let start : ref (atomic run) -> run -> bool / sync :=
  | c old -> match old with
    | idle -> (
      match atomic.compare_exchange c old running acq_rel relaxed with
        | ok _  -> true
        | err _ -> false
    )
    | _    -> false
```

A local that gets a new record starts with what stands there, so this needs no read:

```lyren
let env.core.mem.(mut)

let begin :=
  | () ->
    let m := mut (machine (now := 0, count := 1))
    m.now := 1
```

It holds for each field with such a type where a numeral, a state or a constant stands, see
[starts.lyr](starts.lyr).

A name in a pattern takes the loan that it matches. So behind `match s with` for
`s : mut phase` the arm `| n when n < 3 -> (n := n + 1;)` writes the place through `n`. A
write to `s` there is an ownership error, since `s` has moved.

## What could write past the condition

These operations put a value in a place and ask for no step, so they take no such type:

- `mem.swap`, `mem.replace` and the operations of `cell`.
- A write of a whole record or product that holds one. Write the field.
- A type parameter, as in `put : mut a -> a -> ()`. One that its function only hands on may
  stand for such a type, see [forwarding.lyr](forwarding.lyr). Braces ask the same, as in
  [`put {a := phase}`](../../tests/soundness/types/stepped_in_braces.lyr).
- The payload of a declared sum, and the field of a record with type parameters that
  states such a type.

A `mut phase` is no `mut u32`, and neither is it a loan of another refinement.

[stepped.lyr](stepped.lyr) asks for the proofs and refuses the rest.

## What this does not say

- That a state is ever reached. The conditions speak of single writes. Nothing says that a
  loop ends or that a waiting thread goes on. A function can [promise](promises.md) what
  holds where it returns.
- What relates two places. Put them in one product behind a mutex, as `ledger` in
  [mutexes](mutexes.md).

## Not yet

- An element whose index is neither a numeral nor a local that never changes.
- A pattern that opens a record which is no local itself, as in `match m.inner with`.
- An element that a local starts with. Read it before the first write.
- A payload that is no integer, such as a text or an owned value, and one with labels. A
  sum with type parameters.
- An atomic cell of a sum with a payload. One of [states without](atomics.md#states) works.
- The value that a local starts with, but for the case above. Read the place before the
  first write.
- A write in a function value to a place that it captured.
- A phase that `rc` or `arc` holds itself. `arc (mutex phase)` and `arc (atomic phase)`
  follow the rules above.
- A step that the prover does not find, such as `1` behind the guard `s < 1`. Match on `0`.
