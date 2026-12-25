# Native layouts

[extents.lyr](extents.lyr) does the arithmetic of native profile 1 layouts
under the rules in [24-layout.md](../../.x/spec/24-layout.md): the sizes
of scalars, where a field goes and the codec of an option.
[layout.lyr](layout.lyr) computes the layouts of closed representation
types with it. Both are modules in plain S0, so C0 compiles them into any
program that imports them. No front end produces these representation
types yet. The next-dialect filters take extents.lyr alone and walk the
[types that a source writes](../../elaborate/layouts.md#layout-queries)
with [layouts.lyr](../../elaborate/layouts.lyr). Callers build them with the
constructors, which spell the types as the specification does:

```lyren
let probe := option (option (fin 254))
```

`layout_of (target, r)` returns the size, the alignment and the niche: a
little-endian scalar at a byte offset and of a byte width, with the first
spare code and the number of spare codes. The targets are sysv64 and
wasm32, both little endian.

`size_of (target, r)` and `align_of (target, r)` expose the extent and
alignment directly. `offset_of (target, first, second, field)` gives the
offset of a pair field, zero for the first field and one for the second.
The source queries `mem.size_of`, `mem.align_of` and `mem.offset_of` use
the same arithmetic on records of any number of fields.

The empty-input probe also checks these queries on fixed-width integers,
references, an option over `uint 64`, a pair and `fin 0` before it runs
the niche sweep.

| Representation | Bytes and niche |
| --- | --- |
| `fin n` | 0 for n < 2. Otherwise the fewest whole bytes covering n codes, aligned like the fixed scalar of that width or to one byte for three. Codes from n on are spare. |
| `uint w`, `float w` | w / 8 bytes aligned to their size, no spare code. NaNs are values. |
| `boolean` | One byte, codes from 2 on are spare. |
| `reference` | A thin nonnull reference. On sysv64 eight bytes with code 0 spare. On wasm32 four bytes with none, because linear memory admits offset zero. |
| `box r` | An owning pointer, laid out like a reference. Dropping it releases one allocation. |
| `pointer` | A raw nullable pointer of the target width, no spare code. |
| `uninit r`, `atomic r` | The layout of r without its niche. |
| `pair (a, b)` | a at offset 0, then b at the next offset meeting its alignment, size rounded up to the larger alignment. The niche is that of the field with the most spare codes, the first on a tie. |
| `packed (a, b)` | a at offset 0, then b directly after it. The size is their sum and the alignment is one. The niche is that of the field with the most spare codes, the first on a tie. |
| `option r` | See below. |

The specification fixes how a product lends its niche, not where its
fields go. Pairs keep declaration order until a placement rule is
settled.

The design book's explicit layout form `layout packed header` selects
the packed product layout. Packing removes padding before, between and
after the fields, so this engine gives it alignment one; the design book
does not state the packed alignment separately. A packed product is not
a C layout, so it needs a foreign codec. The engine spells the product
as `packed (a, b)`. A wider product stays a nested pair, and the inner
pair keeps its own layout.

Option declares none before some. `option_codec` chooses its encoding and
`option_layout` applies it.

1. An empty payload, such as `fin 0`, leaves none as the sole value, in
   zero bytes.
2. Otherwise none takes the lowest spare code of the payload. The size
   and alignment are the payload's, and the remaining spare codes pass on
   to an enclosing sum.
3. Without a spare code, a one-byte tag holds 0 for none and 1 for some.
   The payload follows at its own alignment and the size rounds up to it.
   Tag codes from 2 on are spare.

[decode.lyr](decode.lyr) reads foreign bytes before any typed value exists.
`read_masked (target, r, bytes, mask)` takes a mask of the same length
that marks each initialized byte. An empty mask means that every byte is
initialized, and `read_value (target, r, bytes)` passes one. The buffer
must hold exactly one value. The result is a reading and a word. The
reading `none_under n` is none under n applications of some, and
`scalar_under n` a scalar value under as many, which the word holds. So
byte 254 of `option (option (fin 254))` reads as `none_under 1`, some
none. `no_reader` means that the representation has no reader yet, and
`unreadable` names a fault: `invalid_bytes` are no value of the
representation, and for `unset_byte` reading would touch an uninitialized
one. A scalar value is a fin value below n, a boolean byte 0 or 1, or the
low 32 bits of an integer or a float. Every bit pattern of an integer or a
float is a value, NaNs included.

An option selects its alternative from its carrier or tag alone and reads
the payload only for some. `drop_value (target, r, bytes, mask)` follows
the same path to drop the initialized fields of the active alternative.
It returns `released` with the number of boxes, or `stopped` with the
fault. None releases nothing and reads nothing past its carrier, so its
payload may be uninitialized.

`witness_verdict (target, r, offset, width, code)` checks a declared
representation witness: the claim that no live value of r holds code in
the scalar of that width at that offset, so that an enclosing sum may use
it. The answer is `accepted` only for an always-initialized scalar whose
live values never hold the code, which is a spare code of the niche.
Otherwise it is `refused` with a reason:

| Reason | Meaning |
| --- | --- |
| `live_value` | A live value holds the code, as NaN does in a float or zero in a raw pointer |
| `atomic_cell` | The bytes lie in an atomic cell, whose contents change independently |
| `inactive_storage` | Padding, or payload storage inactive in none |
| `unset_storage` | Uninit storage, which need not hold a value |
| `no_whole_scalar` | The bytes are not one whole scalar of r |

`c_verdict (target, r)` tells whether r may cross a C boundary without a
binding, under the native C profile of
[35-abi.md](../../.x/spec/35-abi.md#native). On sysv64, fixed-width
integers, f32, f64, thin pointers and pairs of those cross directly, since
a pair already lays its fields out as a C record. The answer for them is
`crosses`, and for the others `needs` with what is missing. A fin, a
boolean or an option needs a `foreign_codec`, even where its size matches
an integer. A box, uninit storage or an atomic cell needs a
`declared_protocol` for its ownership or sharing. Wasm32 has no C profile
here, so everything needs a `target_profile`.

The [layout suite](../../../tests/compiler/layout/) probes the engine on
the [acceptance scenarios](../../.x/tests/layout.jsonl) and on the
[finite codec model](../../.x/tests/niches.lyr).

## Limits

Sums other than option and field reordering are not modeled. A wider
product is a nested pair, and the inner pair keeps its own alignment as
a nested field would. A packed product packs its two immediate fields
only. `layout c` of two fields is `pair`, and `layout (align n)` is not
modeled. Witnesses are
checked one at a time, and no layout yet uses an accepted witness to
place a code. A layout records one niche, so a pair offers only the
niche of the field it lends. References, boxes, raw pointers, uninit
storage, atomic cells and pairs have no reader, so no foreign bytes
become such values. Drops count box releases.
Destructors of other types, moved places and partial moves are not
modeled. Integer and floating widths are trusted to be 8, 16, 32 or 64
bits. Another width still aligns to at least one byte, so no layout
divides by zero. Spare counts and codes are 32-bit: four-byte fin wraps
256^4 - n correctly, and an eight-byte carrier matches a code only when
its upper bytes are zero. The C verdict names what a binding must supply
but no foreign codec exists yet. Layout identity for artifacts and the
proof-directed optimizations of the same chapter are not implemented.
