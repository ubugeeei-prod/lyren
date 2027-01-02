# Papers on continuations and regions

Three papers give rules for a handler that holds the rest of a computation. Each shows
programs that go wrong without them. This page writes those programs in Lyren and says
what decides them. Read on 1 January 2027:

| Paper | Read | Its rule |
| --- | --- | --- |
| [Soundly handling linearity](https://arxiv.org/abs/2307.09383) (Tang, Hillerström, Lindley, Morris, POPL 2024) | The first five sixths of the text, which leaves out the last proofs | The type of a request says whether its rest may run any number of times. A value that must be consumed waits only across requests whose rest runs once |
| [Affect](https://doi.org/10.1145/3704841) (van Rooij, Krebbers, POPL 2025) | The first nine tenths | Each request is one-shot or multi-shot, and what runs once cannot wait across a multi-shot one |
| [Yarrow](https://arxiv.org/abs/2607.15876) (Mathiasen, Timany, Birkedal, 2026) | The first nine tenths, without the appendix on tasks | A logic for regions on a stack. Who runs a rest must own the regions in it |

The names are files of [effects](../effects). The rules are those of
[chapter 28](../../../lyren/.x/spec/28-computation.md#handlers-by-clauses). In short, a
rest `k` runs at most once (rule 5), the clause of a request that comes back calls it on
each path (rule 6), and only a request that never comes back leaves the rest unrun
(rule 7).

## The rest runs more than once

| Program | Paper | Here | Decided by |
| --- | --- | --- | --- |
| A choice runs the rest for true and for false, and the rest closes a file or sends on a channel | Tang, Affect | Rejected: `ticket_over_request_twice`, `rest_ends_box_twice` | Rule 5: a second use of `k` is a second use of an owner |
| The same, where the rest ends a region | Yarrow | Rejected: `arena_over_request_twice` | Rule 5 |
| A handler promises one run and makes two | Affect | Rejected: `rest_run_twice`, `after_rest_twice` | Rule 5 |
| A function captures a value and is copied with it | Tang | Rejected: [`consumer_called_twice`](../ownership/consumer_called_twice.lyr) | The [usage](../../../lyren/elaborate/usages.md) of the function |
| A reference or a list holds `k`, and each read runs it | Affect, Yarrow | Unsupported: `after_rest_in_function` | `k` is called where it stands and nowhere else |
| An optimizer trusts a reference across a request that runs its rest twice | Affect | Absent | Rule 5 |

Lyren has no request whose rest runs many times, so it needs no mark that tells the two
kinds apart. The price is that a search by choices, as in the first row, has to be
written without a handler.

## The rest never runs

Affect lets a value go unused, so none of this is an error there. In Lyren a `linear`
value must be consumed, and the request that never comes back is the danger.

| Program | Paper | Here | Decided by |
| --- | --- | --- | --- |
| A file waits across a failure | Tang | Rejected: `exit_loses_ticket` | No duty may be open at a request that never comes back |
| The request is behind a call of a local function | Affect | Rejected: `ticket_over_called_exit` | The same, by the row of the function |
| It is in the head of a call | Affect | Rejected: `ticket_over_head_exit` | The same |
| It is in a later argument | Tang | Rejected: `ticket_over_later_exit` | The same |
| The row of a callback is a letter, which may stand for it | Tang, Affect | Unsupported: `ticket_over_letter_exit` | A letter may leave, so no duty may be open |
| The type of the value is a letter, too | Tang, Affect | Unsupported: `ticket_by_letter_over_exit` | A letter stands for a linear type only in a function that [hands it on](../../../lyren/elaborate/usages.md#a-type-letter-for-a-linear-value) |

Here Lyren refuses more than it has to. `hold f x`, which calls `f` and then gives `x`
back, is refused for a linear `x` also where `f` always comes back. Tang infers a
condition for it: the row is linear if the value is.

## Arenas

| Program | Here | Decided by |
| --- | --- | --- |
| An arena is open across a request that is answered once | Accepted: `arena_over_request_once` | The rest owns the arena and ends it |
| A clause opens an arena, and the rest would run and allocate in it | Unsupported: `arena_around_rest` | `k` is not called below a handler or an arena of the clause |
| A clause opens an arena and ends it before `k` | Accepted: `arena_before_rest` | The rest allocates where it did before |
| The answer of a handler is a box of an arena that ended in its computation | Rejected: `arena_box_by_handler` | The region of the box |
| The state of a handler is such a box | Unsupported: `state_outlives_arena` | The same |
| A request carries such a box to the clause | Unsupported: `entry_box_by_exit` | A request carries plain data |
| A request that never comes back leaves an arena with boxes | Accepted: `arena_over_exit`. The arena around it then serves as many boxes as before and not one more: `arena_over_exit_full` | The way out ends what it leaves |
| Tasks wait in turn, each within an arena of its own | Accepted: `arena_over_pause` | Each arena belongs to its task, not to a stack that tasks share |
| A task leaves its arena for good after a wait | Accepted: `arena_over_pause_exit` | As without the wait |
| A race ends a task that waits within an arena | Accepted: `arena_over_pause_race` | The end of a task ends its arenas |

The evaluator and the native program give the same value for each accepted one.

Yarrow's regions lie on the stack, so a handler that touches the region of a waiting
computation is its main danger. An arena of Lyren is an owner in the frame of its
computation, and a clause cannot name it.

## A type for a stored rest

To store `k`, or to pass it, its type would have to say four things:

1. **It runs exactly once.** Affect has an arrow for "at most once". Rule 6 asks for
   more, so `k` would be a function that must be consumed, as a `linear` value is.
2. **Its place gives it away.** A read would copy it. Affect allows only a swap, which
   leaves another value in the place. In Lyren that is `cell.replace`, but the checker
   does not yet follow any function out of a cell.
3. **Which regions it needs.** It holds the arenas and loans of the computation, and it
   must not outlive them. Yarrow proves this by hand for each program and has no type
   for it.
4. **What it may do.** Its row has to name each request that it still makes, or it would
   run below a handler that does not answer them.

No use in `lyren/std` asks for it. `state`, `reader` and `writer` call `k` where it
stands. Schedulers and generators are what the papers store a rest for, and a
[task](../../../lyren/.x/spec/29-concurrency.md#spawning-a-task) already is a stored computation that
runs once.

## What follows

- **Nothing to adopt.** Each failure of the papers that Lyren can express is refused,
  and the rules above do it without marks in the types of requests.
- **No hole.** None of the accepted programs went wrong.
- **What their rules could accept.** Only the condition of Tang for `hold`. It adds a
  condition to the types of generic functions, and no library function needs it so far.
  A program can consume the value before it calls `f`, as `ticket_before_letter_exit`.
- **What their rules do not help with.** A call of `k` below an arena of the clause. The
  rest has to allocate where it did before, and none of the papers treats that.
