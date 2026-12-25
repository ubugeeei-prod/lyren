# Layouts in the checker

What the [checker](README.md) accepts of written layouts and of queries about them.

## Explicit layouts

An [explicit layout](../.x/spec/24-layout.md#explicit-layouts) is a
distinct type whose representation is the record's, so
`wire_header (magic := 1,)` constructs one, but a `header`, a
`layout packed header`, a `layout c header` and a `layout (align 8) header`
do not convert, and two alignments make two types. An alignment takes
another explicit layout too, as in `layout (align 16) (layout c header)`,
while `packed` or `c` around one is `unsupported type`.

The fields of `layout c t` must be ones that
[chapter 35](../.x/spec/35-abi.md#native) permits in a C record: integers
of 8, 16, 32 and 64 bits, `f32`, `f64`, thin pointers, `new t` over one of
these and records under `layout c`. A field of any other type, as a `bool`,
whose place a `u8` takes there, an option, a text, a sum, a plain record or
a packed one, is rejected at its type. No chapter says whether a pointer to
a text, a slice or a function is thin, whether an aligned C record is still
one or whether a C record may hold an array, so these are unsupported there,
and so is a type parameter.

The n of `layout (align n) t` is a power of two in decimal. An n below the
alignment that `t` or a field of a plain record `t` needs is rejected at the
number. Another n, and a type whose alignment is not known, are unsupported.

A field that copies is read by value from each of these, also from a packed
record and along a path as `w.inner.y`. A loan of a field of a packed record
is rejected at the argument, since the place may lie at any address, unless
the type of the field has the alignment one. The settling filter decides
that, and a loan of a field whose alignment is not known is
`unsupported expression`.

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
`ptr` or `ptr_mut`, `layout packed t`, `layout c t`, `layout (align n) t`
over one of these two, and `new t` and aliases of any of them. Over a plain
record `mem.align_of` alone answers for `layout (align n) t`, since the size
and the offsets depend on the open order of the fields.
`mem.size_of wire_header` is 7 and `mem.size_of (option u32)` 8.
A name means what it means in the rest of the unit, also under the other
name that an import gave it. Everything else is `unsupported type` rather
than a number that could be wrong: a record without `layout`, since
[chapter 40](../.x/spec/40-reflection.md) leaves the order of its fields to the
layout, integers of other widths and of 128 bits, an array, a declared sum,
text, a slice, an owner of storage, a function and a type parameter. A loan
has the bytes of a pointer whatever is in the option that it lends, so
`ref (option a)` has 8, while `ref a` is unsupported, since a loan of a
slice or a text carries a length too. The checker has no word `f16` or
`f128` yet, so these names are out of scope as everywhere. A field that the
record lacks and a value in the place of the type are rejected. A query
without its arguments is `unsupported expression`.

A query is `unsupported type` when its walk nests more than twelve explicit
layouts and options, takes more than 40,000 steps or meets a type of more
than 2^30 bytes. The queries of a unit, the alignments that it asks for and
its loans of packed fields share 50,000 steps. [layouts.lyr](layouts.lyr)
counts one for each node of a type and one more for every sixteen bytes of a
name or an application. An offset walks the whole type first and then its
fields up to the one it names, so it takes up to twice the steps of a size.
