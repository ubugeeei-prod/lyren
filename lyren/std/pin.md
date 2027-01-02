# Values that stay in place

[Standard library modules](modules.md)

Most values move: into a pair, into a function, into a list. That is wrong for one whose
address somebody has noted, be it another part of the program or the value itself.
`env.std.pin` puts such a value into a place that it keeps. What moves is the pin, a
handle.

```text
$ cat kettle.lyr
let env.std.pin
let env.std.pin.(done, pin, step, waits)

// A kettle, and for how long it has been on.
let kettle := (
  degrees : cell u32,
  minutes : cell u32,
)

let main :=
  | () -> with attempt (
    let k        := pin.keep (kettle (degrees := cell 70, minutes := cell 0));
    let listener := pin.clone k;
    let minutes  := pin.run heat k;
    log "boils after ${minutes} minutes";
    let seen := pin.view listener;
    cell.get seen.degrees
  )

let heat : ref (pin kettle) -> step u32 / state :=
  | p -> (
    let k := pin.view p;
    let n := cell.get k.minutes;
    match cell.get k.degrees with
      | 100 -> done n
      | t   -> (
        cell.set k.degrees (t + 10);
        cell.set k.minutes (n + 1);
        waits
      )
  )
$ lyr exec kettle.lyr
boils after 3 minutes
value ok 100
```

`k` moves into `run`, and `listener` still sees the same kettle.

| Function | Answer |
| --- | --- |
| `keep x` | A pin of `x`, whose storage comes from the current provider |
| `view p` | A loan of the value. It is one for reading, so a value that changes has a `cell` |
| `clone p` | Another pin of the same place |
| `local x f` | What `f` makes of a loan of `x`, which stays in the frame of the call. Needs no storage |
| `run turn p` | Steps a machine that `p` pins until `turn` says `done` |

- **Nobody gets the value.** A pin holds an `rc`, which lends its value and never gives it
  away. So a function that takes the value itself
  [does not take the view](../../tests/elaboration/rules/memory/taken_from_pin.lyr). The value
  ends in its place with the last pin.
- **A pin of the frame.** The loan that `local` gives ends with the call. A function that
  gives it back [is a type error](../../tests/elaboration/rules/memory/local_pin_leaves.lyr).
- **Machines.** A machine is a state and a function `turn` that takes it one step further.
  In [this one](../../tests/elaboration/rules/memory/pinned_machine.lyr) the state holds the
  address of one of its own fields, so a move between two steps would leave the address
  behind. Its `turn` takes a pin, and `run` refuses
  [the bare state](../../tests/elaboration/rules/memory/unpinned_machine.lyr).
- **No pin needed.** Chapter 21 calls a type whose values may move all the time `unpin`. A
  `future` is one. It is a handle already, so it may
  [move before somebody awaits it](../../tests/elaboration/rules/memory/moved_future.lyr), also
  where its body lends a value of its own meanwhile.
- **No function for a state that moves.** The checker cannot tell yet whether a type is
  `unpin`. A function that steps any state by value would also take the reader above, whose
  address would then outlive its place. So this module has none, and a program with a state
  that may move [writes the loop](../../tests/elaboration/rules/memory/moved_machine.lyr) for its
  own type.
- **What a pin takes.** No value with a loan, a lock or a function in it, since `rc` takes
  none from a function that does not know the type.

Neither the evaluator nor the native generator can follow a raw pointer into a value behind
an `rc` yet. So the checker accepts the machine with the address, and nothing runs it.
