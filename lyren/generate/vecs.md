# Vecs in generated programs

How a program holds the vecs of
[collection storage](../.x/spec/43-operations.md#collection-storage).
[vecs.lyr](vecs.lyr) lowers what the checker reads of them, see
[its page](../elaborate/vecs.md), and
[runtime_vecs.lyr](runtime_vecs.lyr) is their runtime.

```lyren full
let env.core.(
  array.(vec),
  effect.(state),
  mem.(alloc, arena, mut),
  num.(u8),
)

let r := arena 15

let fill : mut (vec u8) -> u8 -> () / alloc, state :=
  | xs n -> (
    let _ := vec.push n xs;
    let _ := vec.push (n + 10) xs;
  )

let main :=
  | () -> (
    let xs := mut (vec.empty_in r ());
    fill xs 1;
    xs[0] := 7;
    (vec.len xs, vec.capacity xs, xs[0], xs[1])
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

- **Making one.** `vec.empty_in r ()` keeps `r`. `vec.empty ()` keeps the
  [current provider](../../tests/stdlib/vecs/storage/ambient.lyr), including
  the heap. Neither requests slots. The saved provider serves each buffer,
  whatever `alloc p` is around the push. A written type, a call or the
  first element tells what the elements are. So does a call that takes the place of the
  vec, since its function fills the input again or hands it on. A clause that holds
  the loan of such a vec learns them from a call or a push inside it, if they copy,
  as in MEM.ALLOC.293 and 581 of
  [callbacks.lyr](../.x/tests/ownership/allocation/callbacks.lyr). If the call passes
  the vec to an input that writes the elements with a word of the prelude, as
  `mut (vec u8)`, the owner outside learns them where the clause is made, so a read
  of an element after that runs, as in MEM.ALLOC.589. Otherwise the owner outside
  keeps its type, and a read of an element there is unsupported. Elements with owners
  told only there are unsupported, since the owner would not drop them. See
  [open_vecs.lyr](open_vecs.lyr).
- **Through a type parameter.** `id xs` with `id : a -> a` lends the vec of a local
  for `a := mut (vec t)`, and a push through what it gives grows that vec, see
  RUN.UNIT.379 of [passed_places.lyr](../.x/tests/evaluation/units/passed_places.lyr).
  Since `id` gives the type of its input back, the push tells `xs` its elements too,
  as in MEM.PLACE.031 of
  [temporaries.lyr](../.x/tests/ownership/places/temporaries.lyr), whose only push goes
  through `id xs`: a function of one clause whose result is a letter that one input
  writes, see `meet_through` in [open_vecs.lyr](open_vecs.lyr).
- **Partial application.** In `(change (vec.empty_in r ())) rows[i]`,
  `change : a -> mut a -> a / state` holds the empty vec. Its element type
  can still come from `rows[i]`. The [function value](arrows.lyr) keeps
  the binding of `a` open until that argument arrives.
  [vec_grouped](../../tests/compiler/placement/values/vec_grouped.lyr)
  checks the lengths of the old vec and its replacement. If the first
  row of a local vec is empty, a [later row](../../tests/compiler/placement/values/vec_later_row.lyr)
  can still supply the element type. The outer vec owns a vec in each
  slot throughout.
  When [all rows are empty](../../tests/compiler/placement/values/vec_empty_rows.lyr),
  the type of a replacement can supply the element type for both the old
  row and the one now in `rows[i]`. In `mem.replace rows[i] empty` and
  `(put rows[i]) empty`, the type of `empty` arrives after the index has
  run. In `(change empty) rows[i]` it is already known. In each case the
  generator updates the type of the local `rows` without running `i` again.
  In [a call with several groups](../../tests/compiler/placement/values/vec_partial_rows.lyr)
  such as `((put {b := u32} 2) rows[i]) empty`, the type argument fixes
  `b` and takes no input slot. The value `2` fills the first input. The
  third input tells the element type of the row lent to the second.
  With `let f := put ()`, [open_vecs.lyr](open_vecs.lyr) checks that
  `f` calls the same function and already holds one input. It can then
  match `rows[i]` in `(f rows[i]) empty` to the second input of `put`.
  A [saved application](../../tests/compiler/placement/values/vec_saved_rows.lyr)
  can hold the row itself. For `let save := (put ()) rows[i]` followed
  by `save empty`, the generator finds the initializer of `save` and
  resolves its names in the scope of that initializer. A later binding
  of `rows` cannot change which vec receives the type. The index runs
  only when the function is saved. If `save empty` itself needs another
  input, the type reaches the row before that function value is made.
  When a [block returns the function](../../tests/compiler/placement/values/vec_block_rows.lyr),
  only its last expression supplies the function. For a local name there,
  follow its initializer under the bindings visible at that point. In
  `(let put := put rows[i]; put) empty` the first use of `put` still
  names the outer function. No step in the block runs again.
  With [an explicit loan](../.x/tests/ownership/allocation/vec_inner.lyr),
  `mut rows[i]` identifies the same slot as `rows[i]` when the checker
  marks the element as lent. This also holds for a saved partial application.
  In `put (let i := step n; rows[i]) empty`, the block forwards the
  [exclusive loan](../.x/spec/21-resources.md#exclusive-arguments-and-explicit-mut)
  to its final expression. In `let tmp := mut rows; tmp[i]`, follow the
  checked loan to the binding of `rows` visible in the initializer of
  `tmp`. Each reborrow refers to an earlier binding, even when both
  names are `rows`. If `tmp` is still in scope when the row type becomes
  known, the generator updates `tmp` first. It then passes that type back
  through the loan so that a later read of `rows[i]` sees it too.
  In `let other := tmp`, the checker marks the use of `tmp` when it
  transfers the exclusive loan. Follow that mark just as for `mut tmp`.
  A fresh local hides the outer vec. The index runs once.
- **Growing.** A push takes the element, then lends the vec. A full vec of the
  capacity c asks its provider for 2c slots at once, and an empty one for 1. The new
  buffer is there before the old one goes, so a refused push changes nothing. An arena
  gets no slot back. An arena of 7 slots therefore serves the capacities 1, 2 and 4.
- **Appending, repeating and copying.** `vec.append part xs` and `vec.repeat x n xs`, in
  [appends.lyr](appends.lyr), run their inputs and then lend `xs`. For plain copyable
  elements that lie in a slice as in a buffer, `vec_append` asks once for
  `max(n + k, 2c)` slots and copies all their bytes in one go (Coda has
  [one instruction](../../coda/lift/README.md) for that), while `vec_repeat` writes
  elements of 0, 1, 2, 4 or 8 bytes. `vec.copy_within`, in
  [vec_turns.lyr](vec_turns.lyr), moves plain bytes with `vec_run`, and `slice.copy`, in
  [octets.lyr](octets.lyr), copies plain slices or `bytes` with `slice_copy`. For
  `kept_row` elements that own only arrays (`row_copyable`),
  [row_copies.lyr](row_copies.lyr) emits on-demand helpers that deep-copy rows across
  `vec.append` (from flat array slices or direct `vec` views/ranges), `vec.repeat`,
  `vec.copy_within` (in safe overlap order, dropping overwritten rows), and
  `slice.copy` (between flat array slices and direct `vec` views/ranges). An empty slice
  or zero count asks for nothing; `vec.append` and `vec.repeat` return `ok ()` or
  `err oom`, and after a refusal nothing has changed. Non-copyable owned elements remain
  unsupported in these four operations.
- **A refusal.** A push gives `ok ()`, or `err (e, oom)` with the element again.
  A match, `?` and a report read it, and discarded it drops an element that owns
  something. Either the provider or [backing storage](#runtime) can run out.
- **Reading.** `xs[i]` copies an element that copies and lends any other one where it
  stands. An index may be of any integer type. One that the checker
  [proved](../elaborate/vecs.md#proofs-about-a-length) reads at once. For any other
  one the program compares i with the length and fails with `bounds`, which `with
  attempt (xs[i])` gives as `err bounds`.
  The step is `match v3 < vec_length m v1 with | false -> bounds_failed m | true ->
  (0, e)`, where e [loads](arrays.md#loads-and-stores) an element of one word at once.
  At the last levels of a function and in a test one call does all of this, also for a
  proved index.
  For a record or tuple of two-word numbers, [elements.lyr](elements.lyr) can
  read each field with one `wide_at` after the same index check. The stride
  counts all the words of the element. Each field starts eight bytes after
  the previous one, low word first. [placed_vecs.lyr](../../tests/compiler/program/placed_vecs.lyr)
  keeps a copy across a write to the second element and reads at the length.
  The loan of a tuple, a record, an option or a result with owners is a copy of the
  words in its block or in the buffer, see [their loans](owners.md#loans).
  One that owns nothing but arrays is lent only where a loan is expected or a field or an
  index reads on. Anywhere else it copies with its arrays, so a later write to `xs[i]`
  does not reach the copy, see `element_value`.
  A pattern takes an element with other owners apart where it is. A name for an array in
  it, or for a part that owns nothing but arrays, gets a copy too, which goes with the
  arm or the sequence, see `copy_names`. A guard and the names for other parts cost
  nothing, and `_` neither. A field behind a loan is taken apart in the same way.
- **Taking.** `vec.pop xs`, in [pops.lyr](pops.lyr), gives the last element as an
  option. The vec forgets it first, and its slot serves the next push.
  `vec.truncate n xs`, also there, runs n and then lends the vec. The block of a
  vec says what its elements own, so `vec_cut` drops those behind the first n, the
  last one first, and only writes the length where they own nothing. The end of a vec
  is a cut to 0.
- **Moving.** `vec.turn` and `vec.pour`, in [vec_turns.lyr](vec_turns.lyr), run
  their numbers in order and then lend the vecs. Neither operation drops an item.
  When a copying element occupies eight bytes in the buffer and the program
  [reads in place](elements.lyr), a [turn](program_vecs.lyr) reads the buffer
  and length together. After checking the range, it can save a single item
  from either end in two words. It shifts the rest towards that end, starting
  there so no store overwrites an unread word. Moving one word first where
  needed aligns both addresses of the remaining copy to eight bytes.
  [Two-word records](../../tests/compiler/program/placed_vecs.lyr) check both
  directions, a failing index expression and the general path for a box.

  With more items on both sides, other layouts or the test runtime, the
  [general turn](runtime_turns.lyr) moves bytes. When the right part of a
  `turn` has 4 to 16 bytes, the runtime saves its ends in locals and shifts the
  left part backwards from the end. Otherwise it sets aside the shorter part.
  A left part of 4 to 8 bytes fits in two locals. Other parts can use the 200
  bytes for printing a number. A [program](program_vecs.lyr) can also set
  aside up to 65,536 bytes in its output buffer when that buffer is empty.
  A turn never pauses or prints, and workers have separate buffers. The
  [test machine](runtime_events.lyr) has only the space for a number.
  When neither part fits, the runtime exchanges disjoint ranges in blocks
  as large as the available buffer and turns the remainder. Each full block
  holds a whole number of words. The final exchange can end within a word.
  [Large turns](../../tests/compiler/program/placed_vecs.lyr) check both
  directions at the size of the output buffer and across multiple blocks.
  [Packed bytes](../../tests/stdlib/vecs/turns.lyr) check unaligned
  starts, overlapping words, partial blocks and the bytes on either side of the turn.
  A `pour` asks for all slots at once, as an append does, and copies one block.
- **Writing.** `xs[i] := e;` checks i before it runs e, so a failure of either leaves
  the old element. It is dropped once the new one stands in its place. `xs` may be a
  field, as in `p.xs[i] := e;`: e may write `p.n` and nothing that holds the vec, so
  the word of the vec is read once, before the index. `xs[i].y := e;`
  does the same with the words of one field and keeps the others.
- **Lending.** `f xs[i]` for a `mut` input checks i, then gives the places of the words of
  the element in the buffer, as for an [array](arrays.md). So does `f xs[i].y`. Where an
  element has a block of its own, the places are there. The checker keeps the buffer and the
  length as they are until the call ends. An element of one or two bytes goes to a record
  and back. `xs` may be a field here, and in a write and an exchange.
  [lent_elements.lyr](lent_elements.lyr) does it.
  A box or a sum in a slot goes to an input that no write fills anew as the word of its
  slot, which stays with the element, see `names_slot_inside`. A vec goes there as
  its word in the same way, so `vec.push e xs[i]` changes the block that the buffer of
  `xs` leads to and writes nothing into that buffer.
- **Arrays as elements.** An array whose elements own nothing, also one of such arrays,
  has a block in a block of its own, as an array in a record has. The buffer holds one word
  for it, whatever the size of its elements, see `stored_octets`. A push takes the block or
  a copy, so no element shares one with a local. `v[i][j]`, `f v[i]` and `mut v[i]` lend
  that block where it is, `v[i]` by value copies it, and `v[i] := e;` drops the old one.
  A loan of `v[i][j]` that a local keeps or a function gives back leads into the same
  block, which stays as it is, see `marked_lent`.
  `mem.swap` and `mem.replace` copy the elements, as for a [whole
  array](arrays.md#whole-arrays). See TYP.ARRAY.418 and 421 to 423 of
  [whole.lyr](../.x/tests/types/arrays/whole.lyr).
  A vec can also hold a row of boxes. Growth transfers the block with
  the row. A refused push returns the row, so dropping the result drops
  just those boxes. See
  [vec_array_owned](../../tests/compiler/placement/values/vec_array_owned.lyr).
- **Arrays of an element.** `v[i].ys` for an array `ys` names a word in the block of the
  element, which has the block of that array. So `f v[i].ys` lends that block, and
  `v[i].ys := e;`, `mem.swap` and `mem.replace` change the word, all as for the field of
  a local, see `names_held_array`. No element is copied. Finding the word runs the
  index, so `named_place` gives no place for such a path and only the read or the write
  itself looks for it. `v[i].ys[j] := e;` finds the block of `ys` once, before `e`,
  since `e` can neither move the element nor replace its arrays. `inc v[i].ys[j]`,
  `mem.replace` and `mem.swap` of such an element or of a row `v[i].g[j]` find it in the
  same way. The questions about the path, as `held_element` and `inside_array`, take its
  type and run no index. An element of a vec behind a `ref` is only read, so there the
  path is no place, see `vec_changes`.
- **Lending a field.** `f p.xs` for a `mut` input hands on the word of the vec that the
  field has now, as for a `ref` one. The buffer may move while f pushes, but the block
  behind the word stays, so nothing is copied back. An f that writes the whole vec, as
  `xs := e;`, takes the place of the word instead.
- **Exchanges.** `mem.swap v[i] v[j]` and `mem.replace v[i] e` check each index against
  the length and then read and write the words in the buffer, as for an array. For an
  element with a block of its own, and for a field of it as `v[i].b`, the words have
  places in that block, so the blocks stay where they are and the owners change places.
  Nothing drops.
- **Elements.** A number, a bool, a text, an option, a result, a tuple, a record or a
  sum that copies takes the words that it has as a value, 14 at most. An owned sum and a
  box take the word of their slot, a cell that of its record and a vec that of its
  block. A tuple, a record, an option or a result with [owners](holders.md) takes the
  word of a block that has its words behind the number of its type, as in a
  [sum](sums.md). A pop and a refused push read the words again and end the block. The
  vec drops its elements, the last one first, then its buffer. One whose elements are
  vecs ends each of them like this, which goes as deep as the type does.
- **Rows of texts and inline boxed items.** A row with 8 words at most whose only
  owners are texts needs no block. It lies in the buffer with its own words, so a read
  saves the way to a block. A write ends the texts of the words that it replaces. An
  option counts, but not a result, whose tag tells which of its words are texts.
  `text_layout` in [vec_sizes.lyr](vec_sizes.lyr) decides it and gives the bits
  of these words. A two-word [`boxed_item`](arrays.md#values) (`option (box t)` or a
  `boxed_pair` such as `(u32, box u32)` or a record `(n : u32, b : box u32)` without a
  destructor) also lies
  inline in the buffer as two words, matching `array` storage, with `owns` set to `6`.
  Word 1 holds the box slot (or `0` for `none`). `vec_cut`, discarded `vec.pop`,
  discarded refused pushes, and writes call `slot_drop_opt`, which skips `0`. Products
  with a destructor or whose box is not in word 1, such as `(box u32, u32)` or `(box
  u32, box u32)`, remain vec-only `has_block` rows (matching `arrays.md`).
- **No storage.** A type with one value at most, as `()`, `fin 1` or a record of these,
  takes no storage, so its first push gives the capacity 4294967295 and asks for nothing. [vec_sizes.lyr](vec_sizes.lyr) tells which
  these are and gives their one value, whose tags need not be 0, to a read or a pop.
- **Views.** `vec.view xs`, also in pops.lyr, is a [slice](arrays.md#slices): the block of
  the buffer, the place 0 and the length. The checker keeps the buffer where it is
  while something uses the slice. `xs[a..b]` is one with the place `a` and the length
  `b - a`. A range that the checker proved has no step. Any other one compares the
  length that the vec has then with `b`, and `b` with `a`, before the loan starts.
  For `slice.len (vec.view xs)` or `len (vec.view xs)`,
  [general.lyr](general.lyr) borrows the vec once and reads its length.
  For `slice.get i (vec.view xs)`, [octets.lyr](octets.lyr) compares the
  index with that length. Only an in-bounds lookup reads the vec's words,
  follows a row handle or supplies the sole value of a zero-size element.
  The vec keeps its owners. Both operations work even when a slice would
  have a different element layout. [Saving the view or taking a range](../../tests/compiler/placement/vecs.md)
  still requires compatible storage.
- **Owners.** A local, an input or a result owns a vec as it owns an array, so
  exactly one of them drops it. A vec that nothing names, as in `vec.len (make 3)`,
  is dropped after the expression that lends it. `ref (vec t)` and `mut (vec t)`
  are one word, and only the checker tells whether a loan still lives while the vec
  changes, or whether an element outlives its arena.
- **Generic functions.** The argument for `vec a`, `ref (vec a)` or
  `mut (vec a)` tells what `a` is, as one for `box a` does, and each `a` has its own
  [instance](lowering.md). A vec may stand for an `a`, and so may the loan of one, as
  in `option (ref a)`. If its elements are not told yet, as in
  `add (vec.empty_in r ()) rows`, another argument, the result or the inputs of a
  function beside it tell them, see `bind_letter` in [instances.lyr](instances.lyr).

## Build restrictions

Growth by push, append, reserve or pour can request new slots. Under
`no_heap`, [call summaries](calls.lyr) track which inputs may supply the
provider for these requests. At a direct call the generator substitutes
the regions of its actual inputs. This includes a mutable loan of a vec.
An operation without the argument list cannot assume an input uses an
arena. Region sets can include providers of earlier elements, so this
check is conservative.

Under `no_alloc` even growth in an arena counts. A fixed insertion such as
`try_push` never grows the buffer. See the [collection checks](../../tests/compiler/placement/README.md#collection-restrictions).

## Fixed storage and tail guards

[vec_storage.lyr](vec_storage.lyr) lowers the named imports of
[chapter 43](../.x/spec/43-operations.md#collection-storage).
`fixed` puts the [scalar slots](../../tests/stdlib/vecs/storage/scalars.lyr)
behind the header in one block. A [unit](../../tests/stdlib/vecs/storage/units.lyr)
occupies no bytes but spends one slot of the declared capacity. The checked
machine uses a separate buffer handle to check its extent. Neither asks
a provider for slots. A tail has a header of its own, the same buffer and
capacity as its owner, and a length that only `finish` publishes.

The last word of either header is 7. Word 3 is zero for a fixed owner and
the owner handle for a tail. Dropping the tail releases only its header,
also on a [failed write](../../tests/stdlib/vecs/storage/rollback.lyr).
An input `ref p` or `mut p` of a member is the vec in `p`, as `p` alone is, see
`lent_input` in [vec_turns.lyr](vec_turns.lyr).
The non-growing insertions check room before using the stores of a push.
Their elements must copy and fit the buffer without a separate block, so a
[truncate](../../tests/stdlib/vecs/storage/members.lyr) of a fixed owner ends none.
A [pour](../.x/tests/evaluation/units/vec_turns.lyr) out of one copies the elements but
not this word, so the vec that takes them still gives its buffer back.

`reserve` uses the growth transaction of `vec.append` with a known element
size. It checks the [slot and byte limits](../../tests/stdlib/vecs/storage/limits.lyr)
before contacting the provider. A refused request preserves the old buffer.

## Runtime

A vec is a block of five words beside the [arrays](arrays.md#runtime): the block of
its buffer or 0, its length, its capacity, its provider, and what an element owns: `0`
(nothing), `1` (slot), `2` (cell), `3` (block), `4` (text), `5` (vec), `6` (two-word
inline `boxed_item` with its box slot in word 1, zero when absent), or from `256` on,
`256` times its words plus the bits of its texts for a row of texts. The
elements lie one after another in the buffer, [as in an
array](arrays.md#elements-of-less-than-a-word).

A growable vec always needs a header of five words. A program allocates
an eight-word block and starts the header one word earlier, at the size
word of the block. While the vec lives, this word holds its buffer pointer.
After dropping the elements and buffer, `vec_drop` restores the known size
class before passing the original block to `block_drop`. Fixed storage,
tail guards and checked handles keep their own headers.

The four words after the header can hold 16 bytes. Growing a vec of
one-word elements from empty to four still requests 1, 2 and 4 slots.
[`push_full_word`](runtime_vecs.lyr) asks the provider before writing
anything. The fifth push moves all four words to a separate 32-byte
buffer. [Native replay](../../tests/compiler/program/inline_vecs.lyr)
checks refusal, contents and reuse under a 16 MiB limit.

Blocks lie one below another. So a larger buffer that is the last block takes the words
below it when it grows, and its elements move down. A vec that grows while nothing
else asks for a new block leaves no smaller buffers behind. A free block of the new size
goes first, as for every other request. So no program takes more words than if each
buffer moved: it only lacks free blocks whose words it never took. `buffer_new`,
`buffer_kept` and `buffer_drop` in [program_vecs.lyr](program_vecs.lyr) decide all
this. The capacity and the slots of the arena stay the same, and a test has a block for
each buffer.

The checked machine for placement replay and [poll](../build/web/poll.md)
has 64 KiB for all blocks. Each block takes a power of two words and its
header. When a vec grows, both buffers must fit at once. Before charging
the provider, [grant_room](runtime_events.lyr) looks for a free block of
the requested size or room for a fresh one. If neither fits, reserve
returns `err oom` and push returns its element with `oom`. The old vec
and quota stay intact. Creating a fixed buffer can still trap.

In the [poll example](../../tests/compiler/wasm/poll/backing.lyr), a vec
of 4,096 words has spent 8,191 slots. The next 8,192-word block cannot
fit. After two refusals the remaining 8,192 slots still pay for two
successive 4,096-word buffers that reuse the same space.

The [owned example](../../tests/compiler/wasm/poll/owned_push.lyr)
keeps the result of a push across a host Promise and a child task.
With 2,048 two-word elements the next buffer cannot fit. Popping the
old tail frees a slot for the returned pair, including its box.

A [native program](program.md) has 158 MB for blocks and built texts.
A vec of words grows to 33,554,432 elements, or half of that if its
buffer is not the last block. Three words per element let it grow to
8,388,608, and one byte to 134,217,728.

The program allocator also serves a poll module with timers alone.
It can stretch the last buffer or reuse a free block. If neither works
and [try_block](program_machine.lyr) finds no fresh space, the vec
returns the tentative arena debit before reporting
[`oom`](../.x/spec/25-placement.md#backing-storage). The
[reserve example](../../tests/compiler/wasm/poll/reserve.lyr) keeps a
live element while a request for 512 MiB fails, then grows the buffer
from 9 to 21 slots. A required block for a fixed array can still end the
program with `Not completed: the array space is full`.

The [one-page test](../../tests/compiler/coda/next/frames.lyr)
`stress_heap_oom` for the direct Coda path expects `(1, 42, 1)`. A box
failure was caught, a fresh box held 42 and a refused push left a nonempty
vec. The [backing cases](../.x/tests/evaluation/units/backing.lyr) also
ask whether a later retry can use the whole remaining quota.

A test prints an event for each buffer: `r+[4]` for four slots that `r` granted,
`r![8]` for eight that it refused and `r-[4]` for a buffer that went. The end of a
local provider is a fault while a vec that it serves lives, see
[closing](runtime.md).

## Not yet

- A view or a range of the element layouts whose `vec` storage differs from that of
  an `array`: `owns_texts > 8`, `result` with `string`, arrays and records containing
  arrays (`lies_flat`), and zero-storage types with words such as `fin 1`, plus vec-only
  `has_block` rows that contain an `array`. Non-conflicting owned elements (`box t`,
  two-word inline `boxed_item` such as `option (box t)` and `boxed_pair` `(u32, box
  u32)`, `vec t`, `cell t`, owned sums in a slot, and vec-only `has_block` rows
  without arrays such as `option (entry k (box v))`, `(u32, u32, box u32)`, `(box t,
  u32)`, and `(box t, box t)`) work as `slice` and `mut (slice a)`. Direct `vec.view`
  and ranges of array-only `row_copyable` rows work in `vec.append` and `slice.copy`,
  while `vec.append`, `vec.repeat`, `vec.copy_within`, and `slice.copy` remain
  unsupported for non-copyable owners.
- A range in the [pipeline of Coda](../coda/README.md) that starts from the solved unit.
- An element that is a loan, a function, or an array of owners other than
  boxes, as `array string 2` or an array of records with arrays.
- A write in an element of an element of an element, as `xs[i][j][k] := e;`, and a range
  of an inner vec, as `xs[i][1..2]`. The checker reads neither.
- What a pattern names behind `xs[i]` cannot move, since the vec keeps the element.
- `mem.swap` and `mem.replace` of `xs[i]` where the element takes no storage though its
  value has words, as `fin 1`, and a function that gives a loan of `xs[i]` back.
- A generic function takes no vec whose elements nothing tells, as
  `count (vec.empty_in r ())`.

`main` may return a `vec` (top-level, nested, or inside a tuple, record, option, or
result) whose elements store inline without a separate block (`owns_texts`, `box t`, or
nested `vec`); in test runs `claim_vec` claims the returned vec silently while leaving
its buffer and length intact for the value report.

[Programs of vecs](../../tests/compiler/placement/vecs.md) show each point.
