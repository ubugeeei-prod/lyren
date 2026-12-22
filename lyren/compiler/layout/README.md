# Native layouts

[layout.lr](layout.lr) computes native profile 1 layouts of closed
representation types under the rules in
[24-layout.md](../../.x/spec/24-layout.md). It is plain S0, so C0 compiles
it into any program that appends it. No front end produces these types
yet. Callers build them with the constructors, which spell the types as
the specification does:

```lr
let probe := option (option (fin 254))
```

`layout_of (target, r)` returns the size, the alignment and the niche: a
little-endian scalar at a byte offset and of a byte width, with the first
spare code and the number of spare codes. The targets are sysv64 and
wasm32, both little endian.

| Representation | Bytes and niche |
| --- | --- |
| `fin n` | 0 for n < 2. Otherwise the fewest whole bytes covering n codes, aligned like the fixed scalar of that width or to one byte for three. Codes from n on are spare. |
| `uint w`, `float w` | w / 8 bytes aligned to their size, no spare code. NaNs are values. |
| `boolean` | One byte, codes from 2 on are spare. |
| `reference` | A thin nonnull reference. On sysv64 eight bytes with code 0 spare. On wasm32 four bytes with none, because linear memory admits offset zero. |
| `pointer` | A raw nullable pointer of the target width, no spare code. |
| `uninit r`, `atomic r` | The layout of r without its niche. |
| `option r` | See below. |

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

`read_value (target, r, bytes)` validates foreign bytes before any typed
value exists. The buffer must hold exactly one value. It returns
`(kind, somes, value)`: kind 0 rejects the bytes, 1 is none, 2 is a fin
value and 3 means that the representation has no reader yet. `somes`
counts the applications of some around that core, so byte 254 of
`option (option (fin 254))` reads as `(1, 1, 0)`, some none.

The [layout suite](../../../tests/compiler/layout/) probes the engine on
the [acceptance scenarios](../../.x/tests/layout.jsonl) and on the
[finite codec model](../../.x/tests/niches.lr).

## Limits

Products, field order, sums other than option and declared representation
witnesses are not modeled. A layout records one niche, so a carrier with
several scalars offers only its first. Readers exist for fin and option
alone. Integer and floating widths are trusted to be 8, 16, 32 or 64 bits.
Another width still aligns to at least one byte, so no layout divides by
zero. Spare counts and codes are 32-bit: four-byte fin wraps 256^4 - n
correctly, and an eight-byte carrier matches a code only when its upper
bytes are zero. Layout identity for artifacts, the C boundary and the
proof-directed optimizations of the same chapter are not implemented.
