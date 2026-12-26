# Vectors in generated programs

How a program holds the vectors of
[collection storage](../.x/spec/43-operations.md#collection-storage).
[vectors.lyr](vectors.lyr) lowers what the checker reads of them, see
[its page](../elaborate/vectors.md), and
[runtime_vectors.lyr](runtime_vectors.lyr) is their runtime.

```lyren
let r := arena 15

let fill : mut (vector u8) -> u8 -> () / alloc, state :=
  | xs n -> (
    vector.push n xs;
    vector.push (n + 10) xs;
  )

let main :=
  | () -> (
    let xs := mut (vector.empty_in r ());
    fill xs 1;
    xs[0] := 7;
    (vector.len xs, vector.capacity xs, xs[0], xs[1])
  )
```

The program of a test prints this:

```text
r+[1]
r+[2]
r-[1]
r-[2]
heap 0
success
value (2, 2, 7, 11)
```

- **Making one.** `vector.empty_in r ()` requests nothing and keeps `r`, which serves
  each buffer, whatever `alloc p` is around the push. A written type, a call or the
  first element tells what the elements are.
- **Growing.** A push takes the element, then lends the vector. A full vector of the
  capacity c asks its provider for 2c slots at once, and an empty one for 1. The new
  buffer is there before the old one goes, so a refused push changes nothing. An arena
  gets no slot back. An arena of 7 slots therefore serves the capacities 1, 2 and 4.
- **A refusal.** A push gives `ok ()`, or `err (e, oom)` with the element again.
  A match, `?` and a report read it, and discarded it drops an element that owns
  something. The provider is the only one that refuses here.
- **Reading.** `xs[i]` copies an element that copies and lends any other one where it
  stands. An index may be of any integer type. One that the checker
  [proved](../elaborate/vectors.md#proofs-about-a-length) reads at once. For any other
  one the program compares i with the length and fails with `bounds`, which `with
  attempt (xs[i])` gives as `err bounds`.
  The step is `match v3 < vector_length m v1 with | false -> bounds_failed m | true ->
  (0, e)`, where e [loads](arrays.md#loads-and-stores) an element of one word at once.
  At the last levels of a function and in a test one call does all of this, also for a
  proved index.
  The loan of a tuple, a record, an option or a result with owners is a copy of the
  words in its block, see [their loans](owners.md#loans).
  One that owns nothing but arrays is lent only where a loan is expected or a field or an
  index reads on. Anywhere else it copies with its arrays, so a later write to `xs[i]`
  does not reach the copy, see `element_value`.
  A pattern takes an element with other owners apart where it is. A name for an array in
  it, or for a part that owns nothing but arrays, gets a copy too, which goes with the
  arm or the sequence, see `copy_names`. A guard and the names for other parts cost
  nothing, and `_` neither.
- **Taking.** `vector.pop xs`, in [pops.lyr](pops.lyr), gives the last element as an
  option. The vector forgets it first, and its slot serves the next push.
- **Writing.** `xs[i] := e;` checks i before it runs e, so a failure of either leaves
  the old element. It is dropped once the new one stands in its place. `xs` may be a
  field, as in `p.xs[i] := e;`: e may write `p.n` and nothing that holds the vector, so
  the word of the vector is read once, before the index. `xs[i].y := e;`
  does the same with the words of one field and keeps the others.
- **Lending.** `f xs[i]` for a `mut` input checks i, then takes the words of the element
  out of the buffer and puts them back after the call, also after one that fails, as for
  an [array](arrays.md). So does `f xs[i].y`. An element with owners has a block of its
  own, and the words come from there and return there, so the owners stay with the
  element. The checker keeps the buffer and the length as they are until then. `xs` may
  be a field here, and in a write and an exchange.
  [lent_elements.lyr](lent_elements.lyr) does it.
- **Arrays of an element.** `v[i].ys` for an array `ys` names a word in the block of the
  element, which has the block of that array. So `f v[i].ys` lends that block, and
  `v[i].ys := e;`, `mem.swap` and `mem.replace` change the word, all as for the field of
  a local, see `names_held_array`. No element is copied. Finding the word runs the
  index, so `named_place` gives no place for such a path and only the read or the write
  itself looks for it. `v[i].ys[j] := e;` finds the block of `ys` once, before `e`,
  since `e` can neither move the element nor replace its arrays.
- **Lending a field.** `f p.xs` for a `mut` input hands on the word of the vector that the
  field has now, as for a `ref` one. The buffer may move while f pushes, but the block
  behind the word stays, so nothing is copied back. An f that writes the whole vector, as
  `xs := e;`, takes the place of the word instead.
- **Exchanges.** `mem.swap v[i] v[j]` and `mem.replace v[i] e` check each index against
  the length and then read and write the words in the buffer, as for an array. For an
  element with owners, and for a field as `v[i].b`, the words have places in the block of
  the element, so the blocks stay where they are and the owners change places. Nothing
  drops.
- **Elements.** A number, a bool, a text, an option, a result, a tuple, a record or a
  sum that copies takes the words that it has as a value, 14 at most. An owned sum and a
  box take the word of their slot and a cell that of its record. A tuple, a record, an
  option or a result with [owners](holders.md) takes the word of a block that has its
  words behind the number of its type, as in a [sum](sums.md). A pop and a refused push
  read the words again and end the block. The vector drops its elements, the last one
  first, then its buffer. A type with one value at most, as `()`, `fin 1`
  or a record of these, takes no storage, so its first push gives the capacity
  4294967295 and asks for nothing. [vector_sizes.lyr](vector_sizes.lyr) tells which
  these are and gives their one value, whose tags need not be 0, to a read or a pop.
- **Views.** `vector.view xs`, also in pops.lyr, is a [slice](slices.md): the block of
  the buffer, the place 0 and the length. The checker keeps the buffer where it is
  while something uses the slice.
- **Owners.** A local, an input or a result owns a vector as it owns an array, so
  exactly one of them drops it. A vector that nothing names, as in `vector.len (make 3)`,
  is dropped after the expression that lends it. `ref (vector t)` and `mut (vector t)`
  are one word, and only the checker tells whether a loan still lives while the vector
  changes, or whether an element outlives its arena.
- **Generic functions.** The argument for `vector a`, `ref (vector a)` or
  `mut (vector a)` tells what `a` is, as one for `box a` does, and each `a` has its own
  [instance](lowering.md).

## Runtime

A vector is a block of five words beside the [arrays](arrays.md#runtime): the block of
its buffer or 0, its length, its capacity, its provider, and what an element owns. The
elements lie one after another in the buffer, [as in an
array](arrays.md#elements-of-less-than-a-word). A machine of a test has
64 KiB for all blocks, that of a user [158 MB](program.md) for the blocks and the built texts. Without
room a test ends with `fault: array space full` and a program with
`Not completed: the array space is full`. A block takes a power of two of words and its
header, and the old and the new buffer live together for a moment. So a vector of words
grows to 4,096 elements in a test and to 16,777,216 for a user, who has room for two of
these. Three words for each element let it grow to 4,194,304, and one byte to 67,108,864.

A test prints an event for each buffer: `r+[4]` for four slots that `r` granted,
`r![8]` for eight that it refused and `r-[4]` for a buffer that went. The end of a
local provider is a fault while a vector that it serves lives, see
[closing](runtime.md).

## Not yet

- A view of elements that own something, since no slice reads them.
- A sum with an array in it as an element that is read by value or matched, since its slot
  has no copy yet.
- An element that is a vector, an array, a loan or a function, and a vector in a
  cell.
- What a pattern names behind `xs[i]` cannot move, since the vector keeps the element.
- `mem.swap` and `mem.replace` of `xs[i]` where the element takes no storage though its
  value has words, as `fin 1`, and a function that gives a loan of `xs[i]` back.
- `main` cannot give a vector.
- A generic function takes no vector whose elements nothing told before the call, as
  `count (vector.empty_in r ())`.
- What the checker does not read: `reserve`, `try_push`, `fixed`,
  `spare`, `write`, `put`, `finish` and `collect_in`.

[Programs of vectors](../../tests/compiler/placement/vectors.md) show each point.
