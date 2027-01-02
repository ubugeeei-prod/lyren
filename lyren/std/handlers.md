# State, readers and writers

[Standard library modules](modules.md)

A function often needs something that its result does not show: the next number, a rate
that the whole program shares, a place for notes. These three modules give it that as an
[operation](../.x/spec/28-computation.md#operations-of-a-program). The function asks,
its type says so, and whoever calls it decides who answers.

```text
$ cat tickets.lyr
// Each call of ticket gives the next number. No function passes a counter along.
let env.std.state.(get, put, run)

let ticket : () -> u32 / get u32, put u32 :=
  | () -> (
    let n := get ();
    put (n + 1);
    n
  )

let seat : string -> string / get u32, put u32 :=
  | name -> "${name} has ${ticket ()}"

let main : () -> ((string, string), u32) :=
  | () -> with run 1
    (seat "Ada", seat "Alan")
$ lyr exec lyren/std/state.lyr tickets.lyr
value (("Ada has 1", "Alan has 2"), 3)
```

`run 1` starts with 1 and gives the value of the computation with the last state. Two
calls of `run` have a state each, and nothing outside of them has one.

| Function | Answer |
| --- | --- |
| `state.get ()` | The state |
| `state.put s` | `()`, and `s` is the state |
| `state.update f` | `()`, and `f` of the state is the state. `f` may not wait |
| `with state.run s` | The value of its block and the last state, from `s` on |
| `reader.ask ()` | The value that the caller gave |
| `with reader.give r` | The value of its block, where `ask ()` is `r` |
| `with reader.within f` | The value of its block, where `ask ()` is `f` of the answer outside |
| `writer.tell w` | `()`, and `w` is told |
| `with writer.collect` | The value of its block and a list of all that it told, the first one first |

- **One type at a time.** A row with `get u32` reads a number, and `get bool` in another
  row a truth value. The types tell the states apart. Two states of
  [one row](../elaborate/handlers.md#entries-with-parameters) are not supported yet,
  so put both into a record.
- **What they may hold.** `get` and `ask` give a value and keep it, so a state and an
  answer copy: numbers, truth values, and options, results, records and sums of them. A
  `string` and a box are rejected where somebody gives them to `run` or `give`, and a
  loan is unsupported there. `tell` gives its value away, so it takes a `string`, too.
- **What may wait.** Another task may `put` a state while a computation waits between its
  `get` and its `put`, and that state would be lost. `update` rules this out, since its
  row has [`¬async`](../.x/spec/28-computation.md#rows): wait before it, and update
  with what came. Its function may log and fail. It may call an operation such as
  `reader.ask` if the clause that answers does not wait. A clause that may wait is an
  effect error at its handler.
- **What a failure does.** It leaves the handlers, and their states and lists end with
  them. With the state outside of `attempt` the last state stays.
- **Storage.** Only `collect` allocates, two slots for each item. `tell` promises an
  answer, so a list without room waits until the computation has ended and then
  `collect` fails with `oom`.
- **Cost.** A request looks for its handler among those that are open, calls one
  function and allocates nothing, see
  [native code](../elaborate/handlers.md#in-native-code).

The [chapter](../.x/spec/28-computation.md#handlers-of-the-library) has the laws.
[laws.lyr](../../tests/elaboration/handlers/laws.lyr) checks them, in the evaluator and
natively. Four short programs show how it looks:

| Program | What it does |
| --- | --- |
| [tickets.lyr](../../tests/elaboration/handlers/tickets.lyr) | The numbers above |
| [prices.lyr](../../tests/elaboration/handlers/prices.lyr) | A tax rate that only the innermost function asks for |
| [steps.lyr](../../tests/elaboration/handlers/steps.lyr) | The steps of a greatest common divisor, beside the result |
| [greeting.lyr](../../tests/elaboration/handlers/greeting.lyr) | An operation of the program itself with two handlers |

The [transcript](../../tests/elaboration/handlers/transcript.txt) has their output, that of
[a full arena](../../tests/elaboration/handlers/full.lyr), a question that
[nobody answers](../../tests/elaboration/handlers/unanswered.lyr) and a state that is
[a loan](../../tests/elaboration/handlers/lent.lyr). The evaluator stops at a list of about
a dozen items, whoever makes it. A native program goes on.
