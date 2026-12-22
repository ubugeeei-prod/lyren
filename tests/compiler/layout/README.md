# Layout probes

Suite 36 of the [native replay](../native/) runs [replay.lr](replay.lr).
It joins the [layout engine](../../../lyren/compiler/layout/) with
[probes.lr](probes.lr), compiles the unit with the suite's C0 and runs it
twice. Each run must exit 0 with empty stderr.

With [layout.jsonl](../../../lyren/.x/tests/layout.jsonl) on stdin, the
probes print each row's id followed by checked or pending. A checked row
spells what the engine observes in the words of its row: a size as `one
byte` or `size 16 alignment 8`, where none lives as `explicit tag`, `sole
none` or `zero means none`, and a decoded byte as `some (some 253)` or
`reject before typed construction`, and a declared witness as `accept
codec` or `reject codec`. The spelling must equal the row's `expect`
exactly, otherwise the probe prints the observation and traps. Then the
probes print the same observations for adjacent types, the verdicts of
adjacent witnesses with their reasons and the number of checked rows.
The listing must match [rows.txt](rows.txt).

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

Rows use sysv64 unless they name a target. The adjacent types show the
other side of each rule. A reference on wasm32 and a raw pointer need a
tag. `fin 254` alone lends code 254 to none, an atomic cell over it lends
nothing, a boolean lends 2, and `uint 64` keeps eight-byte alignment on
wasm32. The adjacent witnesses accept a spare code of `fin 254`, the
code left after `option (fin 254)`, a spare tag code and zero of a sysv64
reference. They reject the code already meaning none, the inactive
payload of a tagged option, uninit storage, zero of a wasm32 reference
and half of the carrier of `option reference`.

With empty stdin, the probes compute the five digits of the independent
[codec model](../../../lyren/.x/tests/niches.lr) with the engine instead:
the sizes at (254, 2), (254, 3), (255, 1) and (256, 1) layers, then whether
every byte of `option (option (fin n))` reads as the model's codes for
every n from 2 through 254. The suite compiles and runs the model itself
and compares both outputs byte for byte. The sweep reads 64,768 codes and
takes 0.65 s of the native fuel budget on Darwin arm64, which is why it
runs alone.

## Pending rows

- Destruction, interface identity and the C boundary: `layout_inactive`,
  `layout_sealed` and `layout_abi`
- Proof-directed optimization: `layout_bounds`, `layout_stale`,
  `layout_reload`, `layout_vector`, `layout_effect` and `layout_budget`
