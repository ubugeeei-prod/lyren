# Arrays, slices and proven indices

An array of `n` elements of a type `t` has the type `array t n`, and a number
below `n` the type `fin n`. [Chapter 21](../.x/spec/21-resources.md) gives the
types and [chapter 30](../.x/spec/30-execution.md#indexing) the index:

```lyren
let sum : ref (array u32 3) -> u32 -> u32 / diverge :=
  | xs n -> match n with
    | k when k < 3 -> xs[k] + sum xs (k + 1)
    | _            -> 0

let main :=
  | () -> (
    let xs := [7, 5, 12];
    sum xs 0
  )
```

`main` gives 24. The guard proves each `k`, so `xs[k]` reads the array without a check.

## Types

- `n` is an index that [indices.lyr](indices.lyr) computes, as `4` or
  `2 * size`. The elements are of a type that copies and reaches
  no provider: a number, a `fin`, `bool`, `()`, `str`, `string`, a
  [function](stored.md) or an option, a tuple or a record of these. An array of another
  type is unsupported.
- An array and a `fin` may be the type of an input, of a result and of a
  binding, and `ref (array t n)` that of an input. A constructor, a [box](holders.md), a
  tuple and an option may hold an array, but a cell and a function value do not yet.
- A numeral that is checked against `fin n` is a type error from `n` on. Nothing
  else makes a `fin` here, and no operator, match or hole reads one yet.
- `mut (array t n)` and `mut (slice t n)` are the exclusive loans, see
  [Writes](#writes).
- `slice t n` lends `n` such elements and `slice t` a number of them that it hides,
  see [Slices](#slices).
- [composed.lyr](composed.lyr) reads these types. Their records lie in the table
  of [products.lyr](products.lyr), so equal types are equal words.

## Values

- **Literals.** `[x, y, z]` runs its elements from left to right. They wait
  on the unwind stack until the last one ran, and only then `block_new` makes
  the array and `block_put` fills it, so a failure never finds half an array.
  Where the type of the array is known, its elements have that type, and another
  number of them is a type error. Without one, the checker tells the type of elements
  that have parts, as in `[err true, ok (u64 1)]`, where each element leaves a part
  open. [told.lyr](told.lyr) reads it. Where a part is a function, a loan or a type
  of the storage, as a box, the first element that leaves nothing open tells the type
  of all, as it does for elements without parts.
- **Copying.** An array copies if its elements do
  ([chapter 21](../.x/spec/21-resources.md#copying)), and no write to one copy shows in
  the other. A use by value takes the block itself if it is the last use: the result of
  the function, or where nothing else in the function names the array but elements read
  or written before. An element in the same call as the use counts as a name, as the call
  may lend it. Any other use makes a block with `block_copy`. A function value that uses
  an array by value owns a copy, and a use of that function, as a call, copies what it
  owns. [moves.lyr](moves.lyr) decides which it is. If the function also writes the
  array, it borrows it instead, and each use by value there makes a copy, see
  `copies_lent` in [lending.lyr](lending.lyr). An option, a tuple, a result, a
  sum or a record with an array in it copies as well. It moves where the use is surely
  the last one: nothing behind it names the value, and no other local in scope may lead
  into it. Any other use by value copies its words and the blocks of its arrays, see
  [value_copies.lyr](value_copies.lyr). A sum of the unit with an array lies in a slot.
  Nothing copies that yet, so such a use is unsupported.
- **Names of a literal.** The words of the elements take names of the generated function
  until the block has them. A literal with six of them or more, the block's included,
  gives them back and keeps one for its handle, so later values can have them. The cost
  is one more copy of the handle. If an element can fail, as `xs[i]` or a call can, the
  names stay taken to the end of the sequence, since the rest stands beside the arm of
  that failure. `end_literal` in [arrays.lyr](arrays.lyr) decides.
- **Ownership.** Each block is owned as a leaf is, and its last owner
  drops it with `block_drop`. It is no slot of a provider: making one requests
  nothing, prints nothing and counts under neither `no_heap` nor `no_alloc`. An
  array that main gives prints as its literal, as in `value [7, 5, 12]`.
- **The last call.** Giving a block back is no event, so an array ends before the call
  that ends its body or arm, and a loop that makes one in each turn keeps no frame. It
  ends after the call if an owner with an event, as a box, lives beside it, or if the
  call takes what may lead into a block: a loan, a slice, a text, or a function that
  holds one. `reaches_block` in [pointers.lyr](pointers.lyr) lists the types that lead
  nowhere, and any other type counts as one that may.
- **Loans.** An input `ref (array t n)` takes the same word as the array itself.
  The rules are those of the [loan of a cell](lowering.md): the local stays
  where it is and may not move while the later arguments run, and an array made
  for the call is dropped after it.
- **Elements.** `xs[i]` lends `xs`, runs `i` and copies the element. The array that a
  call gives, as in `(make ())[0]`, is dropped after that. An array in a record, as in
  `p.xs[i]`, stays there while its element is read.

## Slices

`xs[a..b]` lends the elements from `a` up to but without `b` of an array that a
local or an input holds, or of another slice:

```lyren
let last :=
  | (s : slice u32 2) : u32 -> s[1]

let main :=
  | () -> (
    let xs : array u32 4 := [7, 5, 12, 9];
    let middle := xs[1..3];
    last middle + last xs[2..4]
  )
```

`main` gives 21. [slices.lyr](slices.lyr) lowers the range.

- **Value.** A slice is three words, the block of the array, the place of its first
  element and its length, so `middle` is `let (v4, v5, v6) := (v1, 1, 3 - 1);` and
  `s[1]` [reads](#loads-and-stores) the element with the place `v2 + 1` of the block
  `v1`. Making one copies no element. It passes and returns as other values of three
  words do, and it copies. `ref (slice t n)` is the same value.
- **Parts.** `p.xs[a..b]`, `g[i][a..b]` and `cs[i].xs[a..b]` select from the array in its
  place, so an index on the way runs once, before `a` and `b`.
- **Lifetime.** A slice owns nothing, so no drop goes with it. The checker proves that
  its array neither moves nor ends while something uses the slice, and the generator
  relies on that. In a test the machine finds a use that comes too late.
- **Length.** `slice.len s` is the third word. A `slice t n` passes for a `slice t`, and
  the arms of a match may give two lengths where a `slice t` is expected. The
  [general `len`](../elaborate/slices.md#general-length) costs what the path of its type
  does, and of an array it is a number. [general.lyr](general.lyr) lowers it.
- **Lookup.** `slice.get i s` compares `i` with the length and gives an option, whose
  words are those of the element behind a tag. `slice.at i s` compares nothing, since
  the type of `i` is below the length in the type of `s`, and reads the element.
- **Hidden lengths.** `s[i]` of a `slice t` compares an index that nothing proves with
  the third word, or with the second one of `bytes`, and fails with `bounds`. A write, an
  element for a `mut` input and `mem.replace` do the same. `length_from` in
  [arrays.lyr](arrays.lyr) tells which word it is.
- **Bounds.** `xs` is selected, then `a` and `b` run. The checker names each range that
  it proved, as it names [an index](#what-proves-an-index). One past the
  length and a range that runs backwards are type errors. Before any other range starts,
  one step compares the length with `b` and `b` with `a` and fails with `bounds`.
- **Octets.** `bytes`, which is `slice u8`, comes from a literal, the host or an array. So it
  names no block: its two words are where the octets start in the machine and their
  length. `b[i]` is `get (m, v1 + v3)`, and a part is two sums. Where `bytes` are
  expected, a slice of an `array u8` gives the address of its first
  [element](#elements-of-less-than-a-word), without a copy. [octets.lyr](octets.lyr)
  lowers them.
  `mut (slice u8)` stays a slice of a block, since a write goes through its header.
- **Captures.** A clause value and a future may hold a shared slice.

## Inner arrays

The elements of an array may be arrays. They lie flat in the block of the outer one, so an
`array (array u8 3) 2` is a block of six bytes. [nested.lyr](nested.lyr) lowers them.

- **Copies and drops.** A copy of the outer block copies all of it, and one drop gives all
  of it back.
- **Elements of elements.** `g[i][j]` lowers `g[i]` as a slice of the inner elements, which
  is three words, and copies one element. An element for a `mut` input goes the same way,
  so what the call writes reaches the block.
- **By value.** `g[i]` alone is `block_part`, a block with a copy of the inner array.
- **Found.** `slice.at i s` and the option of `slice.get i s` own such a copy where the
  element is an array, and nobody can tell it from the loan. A call at the end of an arm
  that also lends `s` waits for its result then, see [the last call](#values).
- **Stores.** A literal and `g[i] := e;` make the inner array first. `block_fill` then puts
  its bytes into the outer block and nothing behind them, since an inner array of small
  elements may end inside a word.
- **Writes.** `g[i][j] := e;` checks `i`, then `j`, runs `e` and stores into the slice of
  the inner elements.
- **Loans.** A call that borrows `g[i]` gets a copy, which ends after it. The checker lets
  the result lead into `g`, so a result that may lead into the copy is unsupported.
- **A row for a `mut` input.** `f g[i]` and `f p.g[i]` give the call a block with a copy
  of the row, since such an input takes the number of a block. After the call, and also
  where it fails, `block_fill` puts the bytes back into the row and the copy goes. So a
  call costs two passes over the row. Other rows may be lent to the same call. See
  [lent_rows.lyr](lent_rows.lyr).

## Records with arrays as elements

A record or a tuple with arrays in it, as in `array crate 2` with `crate := (tag : u8,
cells : array u32 3)`, is a flat element too. The bytes of `cells` lie in the block of
the outer array, each part at a multiple of its step. In a local, an argument and a
[vector](vectors.md) the record keeps a block for each array, and
[flat_elements.lyr](flat_elements.lyr) goes from one to the other.

- **Reads.** `cs[i].cells[j]` names the place of the first inner element and reads one
  element there, which is one variable more than `cs[i].tag`. No block is made.
- **By value.** `cs[i]`, `cs[i].cells`, `slice.get i s` and the old value of
  `mem.replace cs[i] e` get a block for each array, and later writes to either side do not
  reach the other.
- **Late reads.** A call may read the words of `cs[i].y` by itself, see
  [late.lyr](late.lyr). A part with an array in it never comes late, since its read makes
  a block.
- **Writes.** `cs[i].cells[j] := e;` and `cs[i].tag := e;` store into the outer block. A
  whole array or record goes in with `block_fill`, and its own blocks go after that.
- **Loans.** `f cs[i]` and `f cs[i].cells` for a `mut` input go as a
  [row](#inner-arrays) does. The call gets copies, and the bytes return after it, also
  where it fails.
- **Clauses.** A clause that only reads `cs[1].cells[0]` holds a copy of that number, as for
  `xs[1]`, see [held elements](lowering.md).

## Whole arrays

`a := e;`, `mem.replace a e` and `mem.swap a b` of locals and of `mut` inputs copy the
elements into the block that the array already has, see
[whole_arrays.lyr](whole_arrays.lyr). An array never changes its length, so they fit.

- **Loans.** The block and the operand of `a` stay, so every loan of `a` reads the new
  elements, and nothing has to record which block `a` names.
- **Order.** `e` runs first and may read `a`. If it fails, `a` keeps its elements.
- **Drops.** The block of `e` goes after the copy. The old elements of `mem.replace` get a
  block of their own before it.
- **Fields.** `p.xs := e;` puts the new block into the record of the field and drops the
  old one, as for any owner in a [place](owners.md#places). `mem.replace p.xs e` and
  `mem.swap p.xs q.xs` change the records too, and no element moves. A `mut` input gets
  the block that the record names at the call.
- **A field read by value.** `p.xs`, or a record `p.r` with an array in it, copies the
  blocks, whether `p` is a local, a place or a loan. `field_value` in
  [records.lyr](records.lyr) decides that for every such read. It copies unless a loan is
  expected or a field or an index reads on, which `expect_lent` notes.
- **Elements of a field.** `p.xs[i] := e;` checks `i` first, since the type has the
  length, and runs `e`. Then it reads the record, as `e` may have given the field or all
  of `p` another block. `p.g[i][j] := e;` does the same with the place of the inner array,
  and `p.xs[i].y := e;` with the words of the field alone.
- **Rows.** `mem.replace g[i] e` makes a block of the old row and copies `e` over it, and
  `mem.swap` does so with both. `p.g[i]` and an element `p.xs[i]` go the same way. The
  block is the one that the field has before `e` runs, and the checker lets `e` give the
  field no other one.
- **Cost.** The first three and an exchange of a row are passes over the elements, as any
  copy of an array is.
- **Results.** `main` may give arrays in a tuple or a record, which
  [shown_arrays.lyr](shown_arrays.lyr) prints. In a test the program tells the
  machine how many blocks such a value has.

## Writes

`xs[i] := e;` replaces an element in the block of the array, so every loan of it reads
the new one:

```lyren
let set :=
  | (s : mut (slice u32 2)) (n : u32) -> (
    s[0] := n;
    s[1] := s[0] + 1;
  )

let main :=
  | () -> (
    let xs : array u32 4 := mut [1, 2, 3, 4];
    set (mut xs[1..3]) 7;
    xs[1] * 10 + xs[2]
  )
```

`main` gives 78. [writes.lyr](writes.lyr) lowers the write.

- **Order.** `i` runs, then `e`, and the write comes last, as one `let _ :=` for
  all words of the element. `i` is proved or checked as that of a read, before `e`
  runs. Elements copy, so the old one needs no drop.
- **Places.** `xs` is a local that `let xs := mut e;` bound to an array, or an
  exclusive loan. The first is marked in its local's record. A write
  to another array that a local owns is an ownership error, and one through a shared
  loan is a type error.
- **Exclusive loans.** `mut (array t n)` and `mut (slice t n)` have type codes of their
  own and the same words as the shared loans. Such an input takes an array that a local
  owns, a new one, another exclusive loan or a range of these, with `mut` before the
  range or without. An exclusive loan passes for a shared one and never the other way.
- **One element.** For a `mut` input the words of `xs[i]`, or those of its field
  `xs[i].y` alone, go to records of their own, as a [local that is written](lowering.md)
  has them, and back into the block after the call, also where the call fails, see
  [lent_elements.lyr](lent_elements.lyr). `xs` may be a field `p.xs` of a local too, and
  a function value may lend either of a local around it. `xs[i].y := e;` stores the
  words of the field at once: it checks i, runs e and writes last. Unsupported are a
  write of a field without words, a part that is an array or a loan, a call that may pause
  and a partial application that keeps the loan. `mem.swap xs[i].x xs[i].y` and `mem.replace xs[i].x e`
  change the words where they lie.
- **What the checker proves.** Two exclusive loans never share an element, an exclusive
  loan moves where it is bound again, and only a `ref` input reads through one. The
  generator relies on this and does not look for it again.
- `(a; b;)` gives `()`. One whose last value owns storage is unsupported, since that
  would have to drop before the locals do.

## Storage

`stack.array t n` makes an array of `n` integers for the local that a `let` binds:

```lyren
let main :=
  | () -> (
    let buf := mut (stack.array u32 4);
    buf[2] := 9;
    buf[3] := buf[2] + 1;
    buf[3]
  )
```

`main` gives 10. [storage.lyr](storage.lyr) lowers the call.

- **Block.** It is a block as that of a literal, which the end of the scope drops, and
  requests nothing. A slice of it, a loan and a write are those of any array.
- **Copies.** `let kept := buf`, `f buf` and `buf` as a result copy or move the block as
  for any other array, so the elements may leave the scope while no loan of `buf` does.
- **Elements that nothing wrote.** They hold the default of their type, 0 for an integer
  ([chapter 21](../.x/spec/21-resources.md#placement-and-costs)).
- **Cost.** Making the array writes a zero to each of its words, also where the program
  writes the element before it reads one.

## Elements of less than a word

[Chapter 24](../.x/spec/24-layout.md) gives `u8`, `i8` and `bool` one byte, `u16` and
`i16` two and a `fin n` as many as cover `n` codes. So an element of one of these types
takes one or two bytes of its block, also in a slice, a table, `stack.array` and a
[vector](vectors.md). Any other element takes the words of its value.

- **One form.** A place and a length count elements whatever they take, so slices, loans
  and proofs of an index know nothing of this. Only [the load and the
  store](#loads-and-stores) differ. A block takes whole words.
  [elements.lyr](elements.lyr) decides, and
  [runtime_elements.lyr](runtime_elements.lyr) has the operations.
- **Signs.** The word of a negative number repeats its sign, so a load restores it.
- **Loans.** A loan that a function gives back, as `pick a` of type `mut {r} u8`, is the
  number of a byte or of a half word. The number also says the width and the sign, see
  [small_places.lyr](small_places.lyr), so the callee writes there as to any other place.
  Only a program with such a loan pays for the question.
- **Cost.** 100,000 `u8` take 100,000 bytes, where they took 400,000. A loop that adds
  the elements of a slice, a guard on its index included, takes 1,441 instructions of B0
  for each `u8`, 1,618 for a `u16` and 1,614 for a `u32`.
- **Not yet.** A tuple, a record, an option and a sum take a word for each part and tag,
  a `fin` of 65,537 to 16,777,216 codes a whole word and a `fin 1` a byte.
  The [chapter](../.x/spec/24-layout.md) wants [less](#bytes-of-an-element).

### Loads and stores

In the program of a user a load is one expression without a call. For the block `v1`
and the place `v3` it is one of these, and a signed number has its sign put back behind
the load:

| Bytes | Load | Store of `v5` |
| ---: | --- | --- |
| 4 | `get4 (m, word_spot (v3) v1)` | `put4 (m, word_spot (v3) v1, v5)` |
| 1 | `get (m, octet_spot (v3) v1)` | `put (m, octet_spot (v3) v1, v5 % 256)` |
| 2 | `get4 (m, half_spot (v3) v1) % 65536` | A `put` for each byte |

- **Blocks.** The number of a block is the count of machine words in front of its first
  one. So a place is a sum and a product, and no operation adds where the blocks begin.
- **Spots.** `word_spot`, `octet_spot` and `half_spot` of [program.lyr](program.lyr)
  only add and multiply. They take the place first, since C0
  [copies a function to its calls][copies] if that reads its inputs in their order and
  keeps none in a slot. In a program for Linux on x86-64
  the check of the address takes [three instructions](../compiler/backends/native/README.md#compact-linux-programs).
- **Last levels.** C0 reads expressions up to a depth of 48, and a load in place nests up
  to two levels deeper than a call. From 40 levels on a function calls `block_word`,
  `octet_word` and the like, see `reads_in_place`.
- **Tests.** The program of a test calls these functions everywhere. There they look for
  blocks that are gone and places past the end.

[copies]: ../bootstrap/c0/core/calling-convention.md#copies-of-small-functions

### Bytes of an element

The bytes that an array and a vector took at 26414f566, and those that chapter 24 gives.
`mem.size_of` agrees with the chapter where it has an answer: for numbers, `fin`, `bool`
and options of these.

| Element | Chapter 24 | Here |
| --- | ---: | ---: |
| `bool`, `u8`, `u16`, `u32`, `f32`, `u64`, `fin 200`, `fin 60000` | 1, 1, 2, 4, 4, 8, 1, 2 | the same |
| `fin 1` | 0 | 1 in an array, 0 in a vector |
| `fin 70000` | 3 | 4 |
| `option bool`, `option (fin 254)`, `option u8`, `option (fin 256)`, `option (fin 70000)`, `option i16`, `option u32` | 1, 1, 2, 2, 3, 4, 8 | 8 |
| `option (option bool)`, `option (option (fin 254))`, `option (option u32)` | 1, 1, 8 | 12 |
| `option u64` | 16 | 12 |
| A sum of three names, and an option of it | 1, 1 | 4, 8 |
| `(u8, u8)`, `(u8, u32)` | 2, 8 | 8 |
| `(u32, u64)` | 16 | 12 |
| A record of four `bool`, and one of `u8`, `u64` and `u8` | 4, 16 | 16 |
| `option (u8, u8)` | 3 | 12 |
| `result u8 u8`, `result u32 u8` | 2, 8 | 8 |
| `dot`, `circle u32` or `square (u16, u16)` | 8 | 12 |

A constant table of four `option (fin 254)` took 32 bytes at 645eef556. A field of a sum
and a box that need a block hold the same words there. `option u64` and `(u32, u64)`
would grow from 12 to 16 bytes, since the chapter aligns the `u64`. A program sees none of
this but in the memory that it needs.

## Constant tables

An array that a value of the unit holds is a table if each element is a numeral, one
after its type as in `u8 7` or `bits.f64 7`, a truth value, a text without holes, a function of the unit,
a clause, or a tuple, a record, an option, a result or a sum of these:

```lyren
let primes : array u32 5 := [2, 3, 5, 7, 11]

let main :=
  | () -> primes[3]
```

So is the literal that the evaluator writes for a [value at build
time](../interpret/stages.md). [tables.lyr](tables.lyr) finds these.

- **Once.** The program fills its tables before `main` runs, a line for eight words, and
  `primes[3]` is `get4 (m, word_spot (3) (32 + block_zero))`, one load. An array of the unit with any other
  element is still made where its name stands.
- **Functions.** An element is the [number of the function](stored.md#value). A clause of
  a unit's value has no local around it, so it holds nothing. A record gives each field
  in the order of its declaration, or the array is made where its name stands.
- **Cases.** `some e`, `err e` and a constructor take a tag, the words of what they carry
  and zeros up to those of the longest case, as such a value has them anywhere. A sum
  that owns a slot, as a recursive one, is no element of a table.
  [choices.lyr](choices.lyr) writes them.
- **Types.** The checker tells the type of a table without a written one, as in
  `let found := [(none, 1), (some (u64 7), 2)]`. Elements that hold functions in such
  parts need the type of the table, or the array is made where its name stands.
- **Loans.** The table lends its elements to an index, a range, `slice.len` and a
  `ref (array t n)`. A slice of it may go anywhere, since the table never ends.
- **Place.** S0 has no data beside its instructions, so a table lies in the space for
  blocks, in front of all that the program makes there. In the machine of a user the
  built texts start behind the tables. The generator counts the places. So the handle, 32
  here, is a number of the program. No operation writes to a table.
- **Limits.** Tables share the room of the [arrays](#runtime). A line holds
  four `u8` in one number. The generator takes 256
  declarations of a unit, so its list of tables, as long, never fills up first.

## What proves an index

The checker proves that an index is below the length and names each element with such
an index, see [the table](../elaborate/README.md) that request `E` writes. So
[conversions.lyr](conversions.lyr) marks these elements, and the program does not check
them. It names the ranges `xs[a..b]` that it proved in the same way. Any other index is
checked before the element is formed: `match v2 < 4 with | false -> bounds_failed m |
true -> (0, v2)` is a step that fails as one of a division does. The upper words of a
wider index have to be zero. Without the table [evidence.lyr](evidence.lyr) looks for a
proof of an index, and it takes less than the checker. One of these proves it:

- It is a numeral. One from the length on is a type error, as is a negative
  one.
- Its type is `fin k` with `k` up to the length.
- It is `x & c` or `c & x` with a numeral `c` below the length.
- It is a local that a guard compares with a numeral, in the arm of that guard:
  `n < 3`, `n <= 2`, `n = 2` or the same with the sides turned, also as an
  operand of `&&`. A signed local needs its lower side as well, as in
  `0 <= n && n < 3`. No local changes, so what a guard says holds to the end of
  its arm. Another local of the same name is another one.

## Lengths that a call finds

A function with `{n : nat}` has one instance for each length that it meets, as one
with a type parameter has for each type. The row of the instance names `n` with the
type `fin n`, since a row holds types. [indices.lyr](indices.lyr) reads a length `n`
from there.

The checker finds the number of each use, see [indices.md](../elaborate/indices.md),
and request `E` hands it over: a number and the inputs of the function around the use
that it adds, whose own instance has theirs. This filter looks for none itself, so
without the table such a call is unsupported `instance`, and so is one whose number no
word holds. No instance takes a word for `n`.

## Runtime

A block holds the elements of an array behind a header, and its room without the header
is a power of two words. A dropped block serves the next array of its size. The user's
machine has [158 MB](program.md) for them and the built texts together, and the machine of a test
64 KiB for them alone. A machine without room for a block ends with `array space full`.

In a test the header also counts how often the block changed hands, and the
handle that names the block carries this count. So the use or the drop of an
array that is gone, an index past the end and an array that nobody owns at the
end are faults, which is how the
[placement replay](../../tests/compiler/placement/README.md) sees a wrong
proof or a missing drop.

## Limits

A literal takes one of the 256 unwind entries for each word of its elements.
Limit 15 is 96 different types of arrays and `fin`s that literals are checked
against, and the types themselves take the first 1,408 words of the table of
limit 14.

## Not yet

- An attempt that moves an array from outside, as for
  [every owner](README.md#not-yet), and a match on an array.
- A tail call that may take something that leads into an array of the function waits for
  its result, see [the last call](#values). So a loop that lends its next turn a new
  array is as deep as it has turns.
- An index in hex.
- An array in an option, a result or a sum that `main` gives.
- Arrays of owned elements.
- `mem.swap` and `mem.replace` of an array in an element, as `cs[i].xs`, and an array of
  such records that `main` gives.
- A call that borrows an inner array and gives back what may lead into it, as a slice or
  a `mut` loan, see [inner arrays](#inner-arrays). So is a function value that keeps a
  row, as `let h := f g[i];`, a row before `|>`, and one for a call that may pause.
- `stack.array` of anything but integers, a move of one, and one that no `let` binds.
- `mut xs[0]` that lends the element, and a write through a slice that a clause captures or any in a future.
- A range of an array that no local holds and that is no constant table, as the
  result of a call, whose array would have to last as long as the slice.
- A slice in an option, a tuple, a record or a cell, and one for a type parameter `a`.
  `bytes` may stand in the first three and for `a`, and `slice a` takes any slice.
