# Options and results with owners

How the [generator](README.md) keeps an option or a [result](results.md) whose value
owns storage. The code is in [holders.lyr](holders.lyr).

```lyren
let first_or : u32 -> option (box u32) -> box u32 / alloc, fail oom :=
  | _ (some b) -> b
  | n none     -> box n
```

- **Value.** The words are those of any other option or result: a tag, what it carries
  and zeros. Making one asks for no storage. It may carry a sum in a slot, a box, a
  cell, an array, a vector, or a tuple, a record, an option or a result that holds
  some of these, in 40 words at most.
- **Owner.** Such a value moves as a box does. One entry of the unwind stack stands for
  all of it. While a constructor's words wait, as in `some (box 1)`, the entry of the
  box itself stands there.
- **Drop.** The program writes one function for each such type, as `drop_u4 m v1 v2`,
  which compares the tag and drops what is there. A drop is one step wherever it is
  needed, also behind each step that may fail. A [product](owners.md) with such a part
  calls it from its own.
- **Match.** A match takes its subject, also a local. An arm owns what its pattern
  names, and drops it before the parts that it leaves without a name, which chapter 26
  keeps for [after the arm](../.x/spec/26-destruction.md). An arm that names no owner
  leaves the whole value to the match. A guard looks at the value and moves nothing.
- **Loans.** `ref (option (box u32))` is a copy of the words, as the loan of a
  [product](owners.md) is, and a match on it lends what the value holds. `keep` in
  `| (some b) _ -> b` may give that loan of the box back.
  A pattern looks through that loan, so `some (box n)` reads the box where it is, and a
  name for an owner in the box is a loan again. The same holds for `(a, box n)`.
- **Vectors.** `vector.pop xs` of an element that owns something gives `some` with the
  element, which the vector has forgotten. `vector.push x xs` gives `err (x, oom)` with
  the element where the provider refuses.
- **Cells.** `cell e` keeps such a value, or a tuple or a record with owners, in a block
  as a vector keeps its elements. The block is storage of the machine and no request to
  a provider. `cell.set` drops the old value there, and `cell.replace` gives it back.
- **Boxes.** `box e` keeps such a value, a tuple, a record, an array, a cell or a vector
  as a field of a [sum](sums.md) does: more than two words, or a value that is no slot and owns
  something, lie in a block that the slot names. The box is one request, as chapter 25
  asks, and its drop drops what the block holds.
- **Function values and handlers.** A clause that names such a local takes it, and the
  inputs of a handler may be such values. What they own goes with the function value or
  with the handler, as the owners in a tuple do.
- **Regions.** What a pattern takes out of the value reaches all that any word of the
  value does. So a value may not leave the scope of an arena that serves a part of it.
  An array and a cell are storage of the computation, so they reach only what they hold.
  What an arm takes out of a slot may come from elsewhere than the slot, and nothing
  keeps that apart. If it would leave the scope of an arena that the slot reaches, it is
  unsupported and not rejected.

## Places

`let slot : option (box u32) := mut none;` makes a [place](places.lyr): each word has a
record in the table of the cells. `mut (option (box u32))` as an input is the numbers of
these records. This holds in a unit that writes a local or names `mem`.

```lyren
let take : mut (option (box u32)) -> option (box u32) / state :=
  | slot -> mem.replace slot none
```

- `mem.replace` reads the records and writes the new words, and `mem.swap` reads both
  places before it writes. Nothing drops, and nothing can fail between the two.
- What lies in the place goes with it. The unwind stack has one entry for both, whose
  helper `clear_u4 m v1 v2` reads the records, drops what they name at that time and gives
  them back. So the owner that stands there last goes, on a failure too.
- A use that lends reads the words and has a loan of them. One that moves the local
  reads them, gives the records back and takes the value.
- A function value that lends or replaces such a local around it holds the records. One
  whose body moves the local takes the value when it is made.

An option in a field of a [product in a place](owners.md#places) is replaced and lent in
the same way.

## Not yet

- `mem.replace` and `mem.swap` of a local that is a box, a sum, a cell, an array or a
  vector itself, and of an element that owns something: unsupported `expression`.
- `x?` where `err` carries an owner, and an owner that `fail` raises: unsupported
  `expression`.
- A handler that leaves with an owner: unsupported `handler`.
- `main` that gives one: unsupported `result`.
- An element of an array that is one, `cell.get` of one, and one that holds a function
  with owners.

The [programs](../../tests/compiler/placement/owned.md) show most of these.
