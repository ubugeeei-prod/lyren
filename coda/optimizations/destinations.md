# Destinations as values

[Chapter 25](../../lyren/.x/spec/25-placement.md#destination-passing) passes the address
of a result without a word in the program. Papers on destination passing let a program
hold that address. This page asks whether their types state the rules of the chapter,
and what a program would gain. It changes no rule. Tried on 1 January 2027.

| Paper | Read |
| --- | --- |
| [Destination calculus](https://arxiv.org/abs/2503.07489) (Bagrel, Spiwack, OOPSLA 2025) | The first five sixths, in a text that had lost some of its formulas and code |
| [The thesis](https://arxiv.org/abs/2601.08529) of Bagrel (2026) | Its summary and contents alone. The chapters on destinations could not be read |
| [Destination-passing style programming](https://arxiv.org/abs/2312.11257) (Bagrel, 2024), in place of the thesis | The whole text, without its figures |
| [Tail modulo cons](https://arxiv.org/abs/2102.09823) (Bour et al., 2021) | The same |

## What the calculus says

A structure with holes comes with one destination for each hole. A destination is used
exactly once, and filling the last one gives the finished structure. Linear use is not
enough: a destination can be stored in a structure of an outer scope, and then the
inner one counts as finished while its hole is open. So each variable also has an age,
the number of scopes since it was made, and only a destination of the right age may be
filled or stored. The proof in Coq covers the calculus, not an implementation.

## Places do the same work

A program of Lyren can hold a destination today. It is an exclusive loan of a place that
holds an empty value:

```lyren
let fill : (u32 -> u32) -> list -> mut {r} list -> () / alloc, fail oom, state r :=
  | f nil out -> ()
  | f (cons (x, xs)) out -> (
    out := cons (f x, nil);
    match mut out with
      | cons (_, (rest : mut list)) -> fill f xs rest
      | nil -> ()
  )

let map : (u32 -> u32) -> list -> list / alloc, fail oom :=
  | f xs -> (
    let out := mut nil;
    fill f xs out;
    out
  )
```

The row of `map` has no `state`, since the place is its own. The region of the loan does
what the age does in the calculus. These are the ways in which the papers go wrong:

| Program | Chapter 25 | The checker, for a place |
| --- | --- | --- |
| The inner destination goes to an outer structure, and the inner scope ends | "Reject … escaping destinations" | `unsupported region`, where an outer place takes the loan |
| A function returns a destination of its own structure | The same | Rejected: the loan would outlive its owner |
| The structure is read while a hole is open | "Publish only after all required fields are live" | Rejected: a loan of the place is still in use |
| A hole is never filled | "Produce the value there once" | No hole: the place holds `nil`. A place from `mem.uninit` is rejected where it may be empty |
| A hole is filled twice | The same | Accepted. The second write drops what the first one stored, so nothing is lost |
| A finished structure leaves the arena that serves it | "Forbid … escape from a local region" | Rejected: it would outlive the arena |

So the chapter needs no new type for its rules. A hole differs from a place in one way:
it needs no empty value. A list has `nil`, a tree has `leaf`. For a type without one,
`mem.uninit` gives an empty slot, but [chapter 26](../../lyren/.x/spec/26-destruction.md)
lets no program pass or store it.

## Failure in the middle

The papers give nothing here. What was read of them treats no exception, and the
parser of the 2024 paper fills its destination with a default value on an error, since it
has to be used. For tail modulo cons the only exception discussed is a full stack.

Chapter 25 says what happens: the fields that live end once, in reverse order, and no
destructor runs on a partial value. With places nothing is partial. In a trial the
third of four steps failed, in `fill` and in the direct form, with a box in each item. Both gave
the failure to the caller, and the evaluator, which reports leaks, found none.

## Three examples

Requests were counted by the smallest arena that is enough. Depth was tried on x86-64
Linux with the stack of 8 MiB. "Flat" means that ten million items went through a list, or
one million nodes through a tree.

| Example | Form | Requests | Depth |
| --- | --- | --- | --- |
| `map` over a list of `n` | Direct, `cons (f x, map f xs)` | `n` | 100,000 items pass. At 1,000,000 the call stack is full |
| | Two passes, as [`list.map`](../../lyren/std/list.md) | `2n` | Flat |
| | A place, as above | `n` | Flat |
| | Tail modulo constructor, by the compiler | `n`, from the first item on | Flat by its paper. Lyren does not have it |
| `map` over a tree of `n` nodes | Direct | `n` | The height. 1,000,000 nodes fill the stack on either side |
| | Places, the right child last | `n` | Flat where the tree leans right. Full where it leans left |
| | Tail modulo constructor | `n` | The same, for the one child that it is told |
| | Places in a list of what is left to do | `n` for the tree, `2n + 1` for the list | The heap in place of the stack |
| A queue, `n` items in and out | Two lists, as [`env.std.queue`](../../lyren/std/queue.md) | `2n` | Flat |
| | A list with a destination at its end | About `n`, by the paper | Not possible with a place |

The whole program for ten million items, with making and adding up the list, took 89 ms
with two passes and 75 ms with a place.

Two rows need a word:

- **Places in a list.** `go f (more ((l, a), more ((r, b), behind)))`, where `a` and `b`
  are `mut tree`, is accepted and runs in the evaluator. The generator refuses it
  (`unsupported expression`). This is the form of the papers' breadth-first traversal.
- **The queue.** A record with a list and the loan of its own last place is rejected,
  since the loan keeps the list. The calculus allows it, as the list with the hole and
  its destination form one value that nobody can read until the hole is filled.

## Tail modulo constructor would be seen

[Chapter 25](../../lyren/.x/spec/25-placement.md#finite-representation-and-costs) makes the
children before it requests the parent. The transformation requests the parent first. So
it changes what a program sees if `f` can fail or has an effect: with too little room,
the direct form still runs `f` for each item, and the changed one stops at the first
request that is refused. That is question [Q9](order.md#questions), and the answer there
forbids it. It stays possible where `f` is pure and total, and all requests are of one
size and go to one provider. A program that wants it can write the place.

## What follows

- **Nothing to adopt.** Ages and linear destinations say what regions, loans and the
  check for empty places say already.
- **May a program hold a destination as a value?** Yes, as `mut` of a place with an
  empty value. Holes for other types would gain only the queue and a place without an
  empty value. No library module needs either.
- **The library could save half of its requests.** `list.map` and its relatives build
  the list twice. The place does it once, but for items of any type it is
  `unsupported region`: the item may hold a loan. A local place
  [takes on loans](../../lyren/elaborate/updates.md#loans-in-a-place) whose type is known,
  and not yet those that a type letter may stand for.
