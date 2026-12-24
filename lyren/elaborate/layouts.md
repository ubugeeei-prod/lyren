# Layouts

The layouts that a type asks for, and the numbers that a program asks of them.

## Explicit layouts

An explicit layout is a distinct type whose representation is the
record's, so `wire_header (magic := 1,)` constructs one, but a `header`, a
`layout packed header`, a `layout c header` and a `layout (align 8) header`
do not convert, and two alignments make two types. A field of each reads by
value when it copies. A shared use of a packed field, as an argument for a
`ref` input, is unsupported, since no chapter gives a reference to a field
at any address.

The fields of `layout c t` must be ones that
[chapter 35](../.x/spec/35-abi.md#native) permits in a C record: integers
of 8, 16, 32 and 64 bits, `f32`, `f64`, thin pointers, `new t` over one of
these and records under `layout c`. A `bool`, whose place a `u8` takes
there, an option, a `fin`, an integer of another width, `f16`, `f128`, a
function and a packed record are rejected at the field's type. A text, a
slice, a sum, an owner of storage, a plain record and an aligned one are
unsupported there. The n of `layout (align n) t` is a power of two in
decimal, at least the alignment of every field. No chapter says what
another n means, so it is unsupported, and so is a field whose alignment is
not known.

## Layout queries

`mem.size_of t` and `mem.align_of t` give the size and the alignment of
the type `t` in bytes, and `mem.offset_of t field` where a field of a
record starts. The answers are those of `x86_64-linux-none`, the
[first native profile](../.x/spec/35-abi.md#native). Each has the target's
index type, as [chapter 24](../.x/spec/24-layout.md#a-checked-domain-per-type)
asks. The design book names it `usize` and defines it as
`uint target.index_bits`, so on this target it is `u64` itself. A query where a
`u32` is expected is a type error, since
[chapter 14](../.x/spec/14-data.md#literal-elaboration) converts no machine type
silently.
`mem` needs no import, as `ptr` needs none, and a declaration of that name
hides it.

```lyren
let header      := (magic : u32, version : u16, flags : u8,)
let wire_header := layout packed header

let main :=
  | () -> mem.offset_of wire_header flags
```

The program gives 6. A query answers for `bool`, `u8` to `u64`, `i8` to
`i64`, `f32`, `f64`, `fin n`, an option of these, a thin `ref`, `mut`,
`ptr` or `ptr_mut`, `layout packed t`, `layout c t`, and `new t` and
aliases of any of them. `mem.align_of` also answers for
`layout (align n) t`, whose size and offsets depend on the open order of
its fields. `mem.size_of wire_header` is 7 and `mem.size_of (option u32)` 8.
A name means what it means in the rest of the unit, also under the other
name that an import gave it. Everything else is `unsupported type` rather
than a number that could be wrong: a record without `layout`, since
[chapter 40](../.x/spec/40-reflection.md) leaves the order of its fields to the
layout, integers of other widths and of 128 bits, a declared sum, text, a
slice, an owner of storage, a function and a type parameter. A loan has the
bytes of a pointer whatever is in the option that it lends, so
`ref (option a)` has 8, while `ref a` is unsupported, since a loan of a
slice or a text carries a length too. The checker has no word `f16` or
`f128` yet, so these names are out of scope as everywhere. A field that the
record lacks and a value in the place of the type are rejected. A query
without its arguments is `unsupported expression`.

A query is `unsupported type` when its walk nests more than twelve records
and options or takes more than 40,000 steps, and the queries of a unit
share 50,000 steps. [layouts.lyr](layouts.lyr) counts one for each node of a
type and one more for every sixteen bytes of a name. An offset walks the
whole type first and then its fields up to the one it names, so it takes up
to twice the steps of a size.
