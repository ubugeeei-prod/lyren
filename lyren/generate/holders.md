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
  some of these, in 15 words at most.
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

## Not yet

- A `mut` loan of such a value in a unit that writes a local, and a function that gives a
  loan of it back.
- `x?` where `err` carries an owner, and an owner that `fail` raises: unsupported
  `expression`.
- A handler that leaves with an owner: unsupported `handler`.
- `main` that gives one: unsupported `result`.
- An element of an array that is one, `cell.get` of one, and one that holds a function
  with owners.

The [programs](../../tests/compiler/placement/owned.md) show most of these.
