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
of 8, 16, 32 and 64 bits, `f32`, `f64`, thin pointers, an [entry](../std/code.md) of
env.std.ptr.code, which is a pointer to a function, `new t` over one of
these and records under `layout c`. A field of any other type, as a `bool`,
whose place a `u8` takes there, an option, a text, a sum, a plain record or
a packed one, is rejected at its type. No chapter says whether a pointer to
a text, a slice or a function is thin, whether an aligned C record is still
one or whether a C record may hold an array, so these are unsupported there,
and so is a type parameter.

A field of `layout packed t` holds nothing that an arena serves and nothing that hides
what it holds: a box, a counted handle, a vec, a cell, a lock, a function, a future
and a sum with such a payload are `unsupported type` at the field. A value notes its arena
in its type, and a type with a layout has no room for that note, so the box would leave
its arena unseen. Numbers, truth values, texts, loans, slices, raw pointers, sums of
states or of numbers and products, options, arrays and records of these are fine.
[packed.lyr](packed.lyr) has the walk, and
[box_leaves_in_packed](../../tests/soundness/ownership/box_leaves_in_packed.lyr) is the
attack.

The n of `layout (align n) t` is a power of two in decimal. An n below the
alignment that `t` or a field of a plain record `t` needs is rejected at the
number. Another n, and a type whose alignment is not known, are unsupported.

A field that copies is read by value from each of these, also from a packed
record and along a path as `w.inner.y`. A loan of a field of a packed record
is rejected at the argument, since the place may lie at any address, unless
the type of the field has the alignment one. The settling filter decides
that, and a loan of a field whose alignment is not known is
`unsupported expression`. A bit field, an integer such as a `u5` whose width is
no multiple of eight, shares its byte and has no address, so a loan of it is
rejected too. A `let` copies it out first. `w.red := 9;` writes one and leaves the
fields beside it, also through a `mut` loan of the whole record. Two tasks may not use
bit fields of one byte if one of them writes, see
[loans](loans.md#fields-of-one-byte).

## Layout queries

`mem.size_of t` and `mem.align_of t` give the size and the alignment of
the type `t` in bytes, and `mem.offset_of t field` where a field of a
record starts. The answers are those of `x86_64-linux-none`, the
[first native profile](../.x/spec/35-abi.md#native), and a build for WebAssembly gives
[its own](#layouts-of-a-webassembly-module). Each has the target's
index type, as [chapter 24](../.x/spec/24-layout.md#a-checked-domain-per-type)
asks. The design book names it `usize` and defines it as
`uint target.index_bits`, so on this target it is `u64` itself. A query where a
`u32` is expected is a type error, since
[chapter 14](../.x/spec/14-data.md#literal-elaboration) converts no machine type
silently.
`mem` needs no import, as `ptr` needs none, and a declaration of that name
hides it.

```lyren full
let env.core.(mem.(mem), num.(u8, u16, u32))

let header := (
  magic   : u32,
  version : u16,
  flags   : u8,
)

let wire_header := layout packed header

let main :=
  | () -> mem.offset_of wire_header flags
```

The program gives 6. A query answers for `bool`, signed and unsigned integers
of 8, 16, 17–24, 32, 33–56 and 64 bits, longer ones whose count of bytes is no
power of two, `f32`, `f64`, `fin n`, an array of
a measured element with a literal count, a declared [sum](#layouts-of-sums) whose payloads
have an answer, an option of these, a thin `ref`, `mut`, `ptr` or `ptr_mut`,
`layout packed t`, `layout c t`, `layout (align n) t` over one of these two,
and `new t` and aliases of any of them. Over a plain record `mem.align_of`
alone answers for `layout (align n) t`, since the size and the offsets depend
on the open order of the fields.
`mem.size_of wire_header` is 7 and `mem.size_of (option u32)` 8.

[Chapter 24](../.x/spec/24-layout.md#fixed-integer-storage) gives integers
of three, five, six and seven bytes alignment one. A pair of `u47` elements
in an array takes twelve bytes. In a packed record the next bit field can
start in the last byte of a `u47`. A `u48` field starts on a byte boundary
and can be lent even at an odd offset.

The same holds above 64 bits: a `u72` takes nine bytes and a `u96` twelve, also as
the stride of an array, see the [wide queries](../.x/tests/types/layout/queries.lyr).
[Coda](../coda/long_ints.lyr) reads the top word of such a number from its last eight
bytes, so no access reaches a neighbor. Above 1,024 bits it keeps whole words in the
[frame](../coda/tall_ints.lyr). No program can see that, since a query reads the
source and a pointer leads only to integers of 8, 16, 32 and 64 bits. A packed record
with such a field is refused there. For the sizes 16, 32 and larger powers of two the
chapter leaves the alignment open, so a query of `u128` gives `unsupported type`.

A name means what it means in the rest of the unit, also under the other
name that an import gave it. Everything else is `unsupported type` rather
than a number that could be wrong: integers of other widths outside the bit
fields of a packed record, those of 128 bits, the offset of a bit field, a plain
product, a declared sum with type parameters or with a payload of a type in
this list, text, a slice, an
owner of storage, a function and a type parameter. A loan has the bytes of a
pointer whatever is in the option that it lends, so `ref (option a)` has 8,
while `ref a` is unsupported, since a loan of a slice or a text carries a
length too. On WebAssembly it has 4. The checker has no word `f16` or
`f128` yet, so these names are out of scope as everywhere. A field that the
record lacks and a value in the place of the type are rejected. A query
without its arguments is `unsupported expression`.

[Chapter 40](../.x/spec/40-reflection.md) leaves the order of a plain record's
fields to the layout. The [settling filter](layout_queries.lyr) accepts a query
such as `mem.size_of header` if each field has a known layout or is itself such a
record. The evaluator and generator give no number until the order is known
([TYP.LAYOUT.121](../.x/tests/types/layout/queries.lyr)). A field name must
belong to the [outer record](../.x/tests/types/layout/nesting.lyr).
A list, an option or an array of such a record is still `unsupported type`.

A query is `unsupported type` when its walk nests more than twelve explicit
layouts, options and sums, takes more than 40,000 steps or meets a type of more
than 2^30 bytes. The queries of a unit, the alignments that it asks for and
its loans of packed fields share 50,000 steps. [layouts.lyr](layouts.lyr)
counts one for each node of a type and one more for every sixteen bytes of a
name or an application. An offset walks the whole type first and then its
fields up to the one it names, so it takes up to twice the steps of a size.

### Layouts of sums

A declared sum follows [chapter 24](../.x/spec/24-layout.md#sums). An alternative
whose payload has no value, as `never (fin 0)`, is left out first.

| Alternatives that are left | Layout | Example | Size |
| --- | --- | --- | ---: |
| None | No bytes and no value | `never (fin 0)` | 0 |
| n names | That of `fin n`, a tag alone | `red`, `green`, `blue` | 1 |
| One payload | That of the payload | `only u64` | 8 |
| One payload and names, with a spare code for each | That of the payload | `off`, `broken`, `lit bool` | 1 |
| Any others | A tag of one byte, then the payloads at one place | `dot`, `circle u32` | 8 |

The place behind the tag starts at the largest alignment of a payload and has the
size of the largest one. The sum rounds up to that alignment. The codes that a tag or
a payload has left serve an option or a sum around it.

The chapter leaves open how a tag of two bytes aligns, so a sum that needs a tag for
more than 256 alternatives is unsupported. So is one that holds itself in line, which
is a [handle](../.x/spec/25-placement.md#finite-representation-and-costs) without a
written size.

### Layouts of a WebAssembly module

A module of WebAssembly has [flat offsets of 32 bits](../.x/spec/24-layout.md#addresses-and-offsets),
and offset zero is one of them. So `mem.size_of (ref u32)` is 4 there. An option over it
needs a tag of its own and takes 8, as on `x86_64-linux-none`, where zero stands for
`none`. Every build for WebAssembly gives these numbers, also those of a `comptime`
expression: `--wasm-core`, `--wasm-poll`, `--wasm-jspi`, `--world` and the profiles
`wasip1`, `wasip2` and `wasip3`. [core32.test.mjs](../../tests/compiler/wasm/poll/core32.test.mjs)
runs one program through them, and `lyr run --interpret` answers for the native target.

- **Raw pointers.** A query that reaches a `ptr` or a `ptr_mut` is `unsupported type` in
  such a build. [Coda](../coda/pointers.lyr) keeps the start of the place beside the
  address, so a pointer takes eight bytes in a module and not four, and a program can see
  that by the address of the field behind it. The chapter asks for no number then.
- **References.** No pointer leads to a value that holds a loan, so the bytes of a stored
  reference show in no address, and Coda may keep another form of it.
- **Index type.** The number is a `u64` in each build. Chapter 24 asks for
  `uint env.target.index_bits`, which has 32 bits there, but the checker knows one target.
  The same holds for the other indexes, such as the length of a slice.
