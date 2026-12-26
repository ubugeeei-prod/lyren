# Products that own something

How the [generator](README.md) keeps a tuple or a record with a part that owns a slot, a
block or a vector, and who drops it. [owners.lyr](owners.lyr) has the code.

```lyren
let keep := | (n : u32) -> (box n, n + 1)

let main :=
  | () -> (
    let (b, n) := keep 4;
    n
  )
```

## Value

- The value is the words of its parts in a row, as that of any product. The part `b` is
  the word that names its slot. To make, pass or give such a value requests nothing.
- The type tells that it moves: `owner_mark` stands in the code of the type if a part
  owns something, also deep inside. `printable` is false for it, so whatever only takes
  values that copy keeps refusing it.

## Who drops it

- The whole value has one entry on the unwind stack. The action of the entry is the
  type, so each exit drops every owner in it, the last part first. A type with one owner
  needs the statement of that owner alone. For one with more of them the program gets a
  helper of its own, `drop_u4 m v1 v3`, which takes the owners and nothing else.
- A pattern takes a value apart, in a `let`, an arm or an input. Each name owns its part
  from then on. What no name takes keeps an entry for each part, below those of the
  names. So the names go first and the rest after them, as the
  [evaluator](../interpret/README.md) orders them.
- A guard moves nothing. It has a loan of each part that it names.
- `p.x` reads a field that copies and leaves `p` whole. A record made for one read goes
  right after it.

## Fields with a default

`all (b := 6,)` runs its explicit values first and then the initializer of each omitted
field. All of them wait on the unwind stack, so if one fails, what the initializers made
goes first and then the explicit values. An initializer sees the fields before it and
may lend one that owns something, but it moves none.

## Function values

A function value is a product of what it holds, see [lowering.md](lowering.md), so it
holds any number of owners, also tuples and records with owners and other functions:

```lyren
let later :=
  | (a b : box u32) -> (| () -> eat a + eat b)
```

- `later (box 1) (box 2)` is two words. The value moves, and its call takes the owners
  as inputs. So does a call with too few arguments, as `both (box 1)`.
- Where nothing calls it, its entry on the unwind stack drops the owners. The first one
  that its body names was taken first and goes last. With several of them the helper is
  `drop_i3 m v1 v2`, which has the number of the function's shape.
- A clause that only reads `p.x` holds a copy of the words of `p` and drops nothing. `p`
  stays with its scope, and the checker refuses to move it before the last call.

## Loans

The loan of such a value, as `ref (box u32, u32)` has it, is a copy of its words, and
that of an [option or a result](holders.md) with owners is one too. The owner keeps
the entry, so the call drops nothing. The type has `lent_mark` in the place of
`owner_mark`, and `part_type` gives a loan for each part that owns something. So a
pattern or `p.x` names a loan of the part, which moves nowhere, and `f p.x` lends a
field of a local that owns `p`. A clause holds the value in the same way.

A value made for the loan waits with that mark on its action. The caller drops it after
the call, and if a later argument fails, before the failure goes on.

A `mut` loan of a tuple or a record is the same copy where the unit writes no local.
Elsewhere it is a place. A pattern reads what lies there. A name `(x : mut t)` in it
stands for the records of its part, see [lent_parts.lyr](lent_parts.lyr). A part in a slot
or a block, as the tail in `cons (_, (xs : mut list))`, has no record. Its place is
`inner_base` plus the word of the machine where it lies, and `cell_read` and `cell_set`
tell the two apart in a program that has such places. So a write goes to the part itself
and nothing is copied back. An array is a block that stays where it is, so a name for one
is the word of the part, as the exclusive loan `f p.xs` is, and needs no place. The same
holds for a vector in a unit that writes no local. Unsupported is such a name for a part
that is a slice or a function.

## Places

In a unit that writes a local or names `mem`, `let p := mut e;` keeps a value with owners
in a [place](places.lyr) if the scope writes `p` or a field of it or hands either to a
call. Each word has a record in the table of the cells, and what reads the place has a
loan. The same holds for an [option or a result](holders.md#places). A box or a sum in a
slot has one record, and only where the scope writes it by `b := e;`.

```lyren
let pair := (left : box u32, right : box u32)

let main :=
  | () -> (
    let p := mut (pair (left := box 1, right := box 2));
    p.left := box 9;
    match p with
      | (left := (box a), right := (box b)) -> a + b
  )
```

- `x := e;` and `p.x := e;` run e, write its words and then drop the old owner once. A
  failure of e leaves the old one where it was.
- The unwind stack has one entry for the place. It reads the records at the end of the
  scope or on a failure and drops what they name then.
- A move or a match of the whole local reads the words, gives the records back and takes
  the value.
- If the text has a later `x := e;`, the move leaves the records and the entry. It writes
  `immediate_base` into each word of an owner, a value that a drop passes over. So it does
  not matter which arm ran or where a step failed: the next write and the end of the
  scope drop what is there.
- `mut (box t)` is the word of the slot. In a declaration that writes a whole input, as
  `| b -> (b := box 8;)` does, it is a place, and so is each local box of the unit that a
  call takes. The same holds for `mem.replace b e` and `mem.swap a b`, and for a
  declaration that hands an input on to such a one, over any number of calls.
- So it is in a declaration whose written type ends with `mut t`, as that of `| p ->
  p.left`. It gives the records of the field back. The box stays with `p`: a write
  through the loan drops the old one, `mem.replace` moves it out, and the scope of `p`
  drops what is there last, also if nobody uses the loan.
- Once a unit has such a declaration, a function that the unit names as a value takes
  places too, as does an arrow in the declaration of a type and a function that calls one
  of its inputs. The arrow does not tell what the function behind it writes.
- A vector and a cell have such a place too, whose record holds the word that names them.
  `x := e;` puts another vector there, while `vector.push` and `cell.set` change the one
  that is there and make no place of its local. After a move the record holds
  `immediate_base`, so `vector_drop` and `cell_drop` pass over that word. The helper for a
  cell has the test only in a program that moves a cell out of such a place.
- A name that passes such a loan on, as `b` in `let j := b;`, gives the records of the
  place, and `j` gets no entry of its own. The checker tells which names these are, see
  `passes_loan` in [conversions.lyr](conversions.lyr). So a write of `j` drops the box of
  the caller, also where an arm chose the loan or a clause does the write.

## What it reaches

Each word has its own [region](README.md). Of two boxes from different arenas in one
pair, the one of the longer arena may leave the shorter one. The result of a call, of
a match and of a part of a function keeps a region for each word too, each joined over
all paths, see [result_places.lyr](result_places.lyr). A function that calls itself is
lowered again until none of them grows.

A result of more than 40 words has one region for all of its owners, and so has one
that finds no room: the masks of nested matches take 512 words and those of the
functions 2,048. Then `region_shared` marks what they reach. One owner may reach less,
so if it leaves an arena of that set, the program is unsupported and not rejected. No
owner reaches more, so a cell that reaches the whole set takes any of them.

## Fields that move

Where the checker says that `p.x` moves and `p` is named elsewhere in its scope, the words
of `p` have records of their own from the start, as those of a place that `x := e;` writes
do, see [field_moves.lyr](field_moves.lyr). The move leaves the records of `p.x` empty. So

- the other fields stay, and may be read, lent, written or moved
- `p.x := e;` fills the empty records again
- each arm of a match may move another field, and the end of `p` drops what is there then

The last move of a field takes the whole of `p` along, so nothing of `p` is left to drop
behind a call in the last place. If only some arms move a field, `p` stays until the end of
its scope, and a call there nests, as it does for a whole value that one arm moves.

This holds for a field that is a box, a sum, a cell, a vector or a product of these. An
array of an owner or a function takes the whole of `p` along instead, as it does where
nothing else names `p`. The other fields end there, and a later use of one is unsupported.

## Not yet

A write after a move of a value that has an array or a function in it,
one through a `mut` of a slot that a field of a sum or the result of a call lends,
`ref a` for one made for the call, one made for a loan behind an owned argument, a
function with owners in one of these, in a sum, a tuple, an option or a result, one that `main`
gives, and a value of more than 40 words are unsupported. An attempt that a sequence
discards may give one.
