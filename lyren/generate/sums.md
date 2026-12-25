# Sums

How the [generator](README.md) lays out a value of a declared sum. Matches and
patterns are in [lowering](lowering.md#lowering).

```lyren
let hue   := (| red | green)
let shape := (| dot | circle u32 | rect (u32, u32))
let list  := (| nil | cons (shape, list))
```

| Sum | Value | Copies |
| --- | --- | --- |
| `hue`, whose constructors all have no payload | One word, the number of the constructor. | yes |
| `shape`, whose payloads all copy | A tag and the words of the payload. | yes |
| `list`, which names itself | The handle of a slot, which the provider gives. | no |
| `chain`, as `( \| last \| link (u32, box chain) )`, which names itself in a box or a vector only | The handle of a slot that nobody asks for. | no |
| `held`, as `( \| none_yet \| one (box u32) )`, and any other sum that holds an owner | The handle of a slot that nobody asks for. | no |

[Chapter 25](../.x/spec/25-placement.md) asks for a handle only where a sum names
itself outside a box and a vector, and the checker counts `alloc` and `fail` for the
constructors of such a sum alone. So `cons (dot, nil)` requests a slot, and `circle 3`
requests nothing, also under `no_alloc`. In a sum like `held` or `chain` the box is the
only request of `one (box 1)`, and the constructor asks for nothing. The program still keeps the value in
a slot, which no provider counts and no test prints. A program without a free slot ends
with a limit there and not with `oom`.

## Fields

A field is a type parameter, a declared sum, applied or not, an arrow, whose
[functions](stored.md) copy, or what a part of a tuple may be, as in
`( | dot point | named string | bits (bool, u8) )`. So a field may own a box, a cell, an
array, a vector, or a tuple, a record, an option or a result with [owners](holders.md).

## Type parameters

```lyren
let either := | a b -> (| left a | right b)
let assoc  := | k v -> (| empty | entry ((k, v), assoc k v))
```

- A sum may have several type parameters. Each may stand for a number, a bool, a
  text, a value in line of any width, a box or another sum: `either (box u32) bool`,
  `assoc u8 u64`, `list (list string)`, `list (u32 -> u32)`.
- `either u32 bool` and `either bool u32` are two sums, an instance each, with
  constructors and a layout of their own. So one lies in line where another owns a
  slot. An instance is made where the unit first names it, by
  [applied.lyr](applied.lyr), and takes a record of limit 1 for itself and one for each
  of its constructors.
- A constructor takes the instance that surrounds it: a written type, an input, a
  result, a field, the arm of a match. Where nothing does, what it carries tells, as
  `left 3` tells `a`. A parameter that neither tells is taken for a `u32`, so in
  `let v := left true; let w : either bool string := v;` the second binding is
  unsupported `expression`. The checker refuses that one too.
- What only a later argument tells is unsupported `instance`:
  `or_else (left true) (u16 5)` for `or_else : either a b -> b -> b`.
- A type parameter that no field names takes no room, but two instances that differ in
  it are two types.

## Records with type parameters

```lyren
let entry := | k v -> (key : k, value : v)
let order := | a -> (compare : a -> a -> bool, name : string)
```

- `entry u8 bool` and `entry bool u8` are two records, an instance each, which
  [applied.lyr](applied.lyr) makes as it makes one of a sum. An instance has the fields
  of a [plain record](README.md) at its types and the same words, so the type
  parameters cost nothing when the program runs.
- `entry (key := 4, value := true)` takes the instance that surrounds it. Where nothing
  does, [records.lyr](records.lyr) reads the values first and they tell `k` and `v`. A
  field waits for a later one if its value alone has no type, as
  `compare := | x y -> x < y` has none. An initializer that no value replaces runs last.
- `(key := k, value := v)` opens a record whose type is known, and so does
  `entry (key := k, value := v)`, which also says which record it is. A pattern with the
  name of another record is a type error, even if the labels are the same.
- A field that owns something moves as a part of a tuple does. A loan of a record that
  owns a box is unsupported, with type parameters or without.

## Sums that copy

- `circle 3` is the row `1 3 0`: the number of the constructor, counted from zero in
  the order of the sum, the words of what it carries, and zeros up to the words of the
  longest payload. The type has a record in the table of [products.lyr](products.lyr)
  with the declaration as its owner, so two sums are never one type. It passes, leaves
  a group and is printed as a [result](results.md) of the same words is.
- The collect filter finds these sums in rounds. The first round finds those whose
  payloads name no other sum, the next one those that hold them, and so on until a
  round finds none. A sum that reaches itself, by whatever types, is never found.
- A value takes 15 words at most. A sum that would need more stays in a slot, although
  it holds no owner, so a function can hold several of them.
- A tuple, a record, an option, a result, an array, a failure, a future and a function
  value may hold one. An arm may have a guard, may look into two of them at once, as
  `match (a, b) with | (dot, dot) -> 1 | _ -> 0` does, and may name the whole value.
- `ref shape` lends a copy, as `ref point` does for a record of words.
- A box holds a number of up to two words, a text or an owner and a cell one word or an
  owner, so they take an enumeration, but neither a tuple nor a sum with a payload that
  copies: `cell (circle 3)` is unsupported.

## Sums in slots

A slot has two payload words. The fields of a constructor take them one after the
other, and where they need more, a field of several words lies in a block of its own.
So does a field that owns something but no slot, as a cell, a vector or a tuple of two
boxes. The first word of that block is the number of its type, and `drop_row`, which the
program writes, matches on it and drops what the other words tell of.

An arm that takes an owner reads the fields and gives the slot back. Its names drop
before the parts that have none, each group from the last to the first, as the evaluator
orders them.

A constructor without a payload is an immediate tag and requests no slot. The guide to
[lowering](lowering.md) says when a value is dropped and what a match consumes. An arm
may have a guard, which runs before any arm takes something. It first asks for the heads
that its pattern names, since another constructor has other fields in its slot or none.
