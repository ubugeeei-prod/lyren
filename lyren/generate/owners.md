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
Elsewhere it is a [place](places.lyr), whose words each have a record in the table of the
cells. The numbers beside an owner may change there, but not the owner. What reads the
place has a loan. One entry on the unwind stack stands for the place and what lies in it,
as for an [option](holders.md#places) there. A use that takes the whole value reads the
words that the records have by then and gives the records back.

## What it reaches

Each word has its own [region](README.md). Of two boxes from different arenas in one
pair, the one of the longer arena may leave the shorter one. Only a call and a match
join what their results reach, since they give one value for all paths. If such a result
has several owners, `region_shared` marks what they reach. One of them may reach less,
so if it leaves an arena of that set, the program is unsupported and not rejected. No
owner reaches more, so a cell that reaches the whole set takes any of them, as in
`let (a, b) := two 3; cell.set c a;`.

## Not yet

A new owner in a field, a new value for the whole of a tuple or a record, a function
that gives a loan of it back, `ref a` for one, one made for a loan behind an owned
argument, a function with owners in one of these, in a sum, a tuple, an option or a
result, one that `main` gives, and a value of more than 40 words are unsupported. An
attempt that a sequence discards may give one.
