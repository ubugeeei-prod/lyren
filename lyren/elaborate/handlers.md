# Operations and handlers of a program

What the [checker](README.md) and the [evaluator](../interpret/) support of
[operations of a program](../.x/spec/28-computation.md#operations-of-a-program) and
[handlers by clauses](../.x/spec/28-computation.md#handlers-by-clauses).

```lyren
let ask : () -> u32 / ask

let give : u32 -> (() -> a / (ask, e)) -> a / e :=
  | n -> (
    | (ask () k) -> k n
    | x          -> x
  )

let main : () -> u32 :=
  | () -> with (give 21) (ask () + ask ())
```

`main` is 42. The [requests](../.x/tests/effects/handlers/requests.lyr) run more
programs, and the [promises](../.x/tests/effects/handlers/promises.lyr) show what a
unit gets wrong.

| Form | Checker and evaluator | Generator |
| --- | --- | --- |
| `with h (body)` for a function `h` | Yes | Yes |
| An operation that comes back, `ask : () -> u32 / ask` | Yes | No |
| A clause that ends with `k`, with inputs of the handler as its state | Yes | No |
| An operation that never comes back, `stop : u32 -> a / stop` | Yes | No |
| A clause that works on after `k` or stores it | No | No |
| An entry with parameters, `get s` | No | No |
| An operation with `async` | No | No |
| `let _ := with h;` for any handler but `defer e` | Yes | Yes |

*No* means a verdict `unsupported` at the place. Some more limits hold:

- The inputs and the answer of an operation are plain data: numbers, truth values,
  texts, bytes, and products, options and records of them. No loan, no function and no
  type parameter crosses to a handler yet.
- The inputs that a handler keeps hold no loan.
- A value that must be consumed is no input of a handler by clauses.
- What a clause requests is known. A callback that may do anything, as one with the row
  `e2`, could fail there.
- A handler by clauses has a signature, which says what the last column is.
- The evaluator nests 31 evaluations, see its [limits](../interpret/README.md#limits-and-cost), and a
  handler by clauses takes six of them. So four of them stand around a request, and
  below one a function that adds up what it requests calls itself 7 times instead of
  10. A deeper run ends with `limit 7`. Requests one after another take no room.

## How it works

The parse filter leaves two words that no source can spell, so every filter behind it
knows two primitives and no handler:

```text
let ask : () -> u32 / ask :=
  | () -> REQUEST ()

let stop : u32 -> a / stop :=
  | cause -> LOST cause

let keep : u32 -> (() -> a / (get, put, e)) -> (a, u32) / e :=
  | s c -> match ANSWERS (c ()) s (| s () -> (s, s)) (| _ t -> (t, ())) with
    | (s, x) -> (x, s)

let caught : (() -> a / (stop, e)) -> result a u32 / e :=
  | c -> match ANSWERS (c ()) with
    | err cause -> err cause
    | ok x      -> ok x
```

With an operation that never comes back, `ANSWERS` gives a result: `err` of what the
handler held and what was requested, or `ok` of what it gives without one. With several
such operations the error is a result again, whose `ok` stands for the first of them.

| Part | Where |
| --- | --- |
| `REQUEST` or `LOST` in a declaration without a value, or a mark for one whose row does not name it | [operations.lyr](operations.lyr) |
| `let _ := with h; rest` as `with h (rest)`, and `with h (body)` as `h (\| () -> body)`, but for `attempt`, `unsafe`, `scope` and `alloc p` | [bodies.lyr](bodies.lyr) |
| `ANSWERS` and one function for each operation | [handlers.lyr](handlers.lyr) |
| `k s v` as the end of a function becomes `(s, v)`. A `k` that is lost, stored or used twice leaves a mark | [rests.lyr](rests.lyr) |
| A request in an arm of `match` or in an earlier column | [misplaced.lyr](misplaced.lyr) |
| The entry of an operation in a row, and the letters beside it | [requests.lyr](requests.lyr) |
| The types and the row of `ANSWERS` and of `with h (body)` | [scoped.lyr](scoped.lyr) |
| Both words at run time | [requests.lyr](../interpret/requests.lyr) of the evaluator |

An entry of a row is the number of the declaration, see `first_operation` in
[masks.lyr](masks.lyr). `ANSWERS` checks `c ()` as a computation of its own, takes the
answered entries out of its row and adds what the functions request. An entry that is
left in the row of `main` is an error there.

**Leaving.** A request that never comes back leaves the way of a failure, so
[duties.lyr](duties.lyr) lets no value wait there that must be consumed. No `attempt`
catches it, see `leave_attempts` in [effects.lyr](effects.lyr). The evaluator raises a
value of its own kind, `value_left`, which names the handler that takes it.

**Letters.** For `give`, the row `(ask, e)` of an input says that `e` holds no `ask`.
`requests.lyr` keeps such pairs when it reads a signature. Whenever a call finds the
effects that a letter stands for, none of them may be such an entry, and neither may a
letter that could hide one, as in
[EFF.HANDLE.030](../.x/tests/effects/handlers/promises.lyr).
