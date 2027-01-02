# Layout probes

Suite 36 of the [native replay](../native/) runs [replay.lyr](replay.lyr). It
joins [probes.lyr](probes.lyr) with [words.lyr](words.lyr), the
[full Lyren row reader](rows/rows.lyr) and the
[layout engine and its reader](../../../lyren/compiler/layout/). It compiles
the unit with the suite's wide compiler. Both the listing and the model
digits must exit 0 with empty stderr.

The reader expects one flat object per line with unescaped string fields
in the compact form `"key":"value"`. Each row must have exactly one `id`
and one `expect` in either order. The probe checks the observation against
the expected byte range in the input. A second copy of either key fails
before the probe prints the id.

The replay also sends an unfinished `expect` string on a pending row
followed by a valid row. The closing quote must belong to the same line.
The probe must exit 1 with both streams empty before printing either id.

The probes use the [standard decimal writer](../../../lyren/bootstrap/int/digits.lyr)
for numeric observations. A control gives `layout_two` an extra leading
zero in `some (some 0253)`. The probe must report `some (some 253)` and
exit 1, since the spelling is part of the expectation.

With [layout.jsonl](../../../lyren/.x/tests/layout.jsonl) on stdin, the
probes print each row's id followed by checked or pending. A checked row
spells what the engine observes in the words of its row. A size reads
`one byte` or `size 16 alignment 8`, and where none lives reads
`explicit tag`, `sole none` or `zero means none`. A decoded byte reads
`some (some 253)` or `reject before typed construction`. A declared
witness reads `accept codec` or `reject codec`, dropping none `no payload
reads or drops`, and exposing a representation to C without a binding
`accept` or `reject`. The spelling must equal the row's `expect` exactly,
otherwise the probe prints the observation and traps. Then the probes
print the same observations for adjacent types, pairs, drops, reads and
C boundaries, the verdicts of adjacent witnesses with their reasons and
the number of checked rows. The listing must match [rows.txt](rows.txt).

| Row | Probe |
| --- | --- |
| `layout_never` | Codec and size of `option (fin 0)` |
| `layout_single` | Size and codec of `option (fin 1)` |
| `layout_two`, `layout_inner`, `layout_outer` | Byte 253, 254 and 255 read as `option (option (fin 254))` |
| `layout_invalid` | Byte 255 read as `option (fin 254)` |
| `layout_third`, `layout_last`, `layout_full` | Sizes of three options over `fin 254`, of `option (fin 255)` and of `option (fin 256)` |
| `layout_u64` | Size and alignment of `option (uint 64)` on sysv64 |
| `layout_reference` | The same and the code of none for `option reference` on sysv64 |
| `layout_zero` | Whether none of `option reference` on wasm32 is offset zero |
| `layout_raw` | Whether none of `option pointer` on sysv64 is address zero |
| `layout_uninit` | Whether `option (uninit (fin 254))` uses a payload niche |
| `layout_atomic` | Witness for code 254 in the byte of `atomic (fin 254)` |
| `layout_padding` | Witness for code 0 in byte 1 of `option (uint 64)`, between tag and payload |
| `layout_nan` | Witness for the quiet NaN 0x7fc00000 in `float 32` |
| `layout_inactive` | Read and drop none of `option (pair (fin 254, box (uint 64)))` with only byte 0 initialized |
| `layout_abi` | Whether `option (fin 254)` may cross a C boundary without a binding |
| `layout_packed` | Size and alignment of `packed (uint 8, uint 32)` on sysv64 |
| `layout_packed_abi` | Whether a packed product may cross a C boundary without a binding |

Rows use sysv64 unless they name a target. The adjacent types show the
other side of each rule. A reference on wasm32 and a raw pointer need a
tag. `fin 254` alone lends code 254 to none, an atomic cell over it lends
nothing, a boolean lends 2, and `uint 64` keeps eight-byte alignment on
wasm32. A pair lends the niche of the field with the most spare codes:
`fin 2` over `fin 254` in either order, the first of two equal fields,
the fin before a box, and none from two integers. Dropping some releases
its box. The same drop reports an uninitialized box word and rejects a
zero one. None over a box carrier reads only the box word. Reading some
of `option (uint 64)` takes the tag and the payload and never the seven
padding bytes, so it succeeds with them uninitialized and reports an
uninitialized payload. `option boolean` reads byte 1 as some true and
byte 2 as none, and rejects byte 3. A quiet NaN after the tag of
`option (float 32)` reads as some value. At the C boundary, `uint 8` and
a pair of integers cross directly. `option (fin 254)` has the size of
`uint 8` but still needs a foreign codec, as do a boolean and a pair
holding an option. A box and an atomic cell need a declared protocol,
and wasm32 has no C profile here.

A packed product of `uint 8` and `uint 32` has size 5 and alignment 1,
with its second field at byte 1. Byte 1 is padding in the C layout, so
the adjacent witness accepts a live value there only when the product is
packed. At the C boundary a packed product needs a foreign codec, since
packing is not the C layout.

The adjacent witnesses accept a spare code of `fin 254`, the code left
after `option (fin 254)`, a spare tag code, zero of a sysv64 reference
and zero of the box word inside a pair. They reject the code already
meaning none, the inactive payload of a tagged option, uninit storage,
zero of a wasm32 reference, half of the carrier of `option reference` and
the padding after the fin of a pair.

With empty stdin, the probes first check thirteen fixed query results
against the [full Lyren product model](products/products.lyr). Then, on
each of sysv64 and wasm32, they take all 144 ordered pairs from twelve
field types. The model checks both ordinary field offsets and the size,
alignment and niche of each ordinary and packed pair. It starts with
fixed field profiles and computes padding from the remainder.

The cases include a zero-sized field and a three-byte finite domain.
A reference can lend its zero code on sysv64 only. A nested pair can
lend a carrier at a nonzero byte within the second field, even when the
outer pair is packed. On equal spare counts the first field wins.
A mismatch stops the probe before it prints the first digit.

The probes then compute the five digits of the independent
[codec model](../../../lyren/.x/tests/niches.lyr) with the engine instead:
the sizes at (254, 2), (254, 3), (255, 1) and (256, 1) layers, then whether
every byte of `option (option (fin n))` reads as the model's codes for
every n from 2 through 254. The suite compiles and runs the model itself
and compares both outputs byte for byte. The sweep reads 64,768 codes and
takes 0.73 s of the native fuel budget on Darwin arm64, which is why it
runs alone.

## Pending rows

- Interface identity for artifacts: `layout_sealed`
- Proof-directed optimization: `layout_bounds`, `layout_stale`,
  `layout_reload`, `layout_vector`, `layout_effect` and `layout_budget`
