# Layout probes

Suite 36 of the [native replay](../native/) runs [replay.lr](replay.lr).
It joins the [layout engine](../../../lyren/compiler/layout/) with
[probes.lr](probes.lr), compiles the unit with the suite's C0 and runs it
twice. Each run must exit 0 with empty stderr.

With [layout.jsonl](../../../lyren/.x/tests/layout.jsonl) on stdin, the
probes print each row's id followed by checked or pending, then the
number checked. A checked row spells what the engine observes in the
words of its row: a size as `one byte`, an option codec as `explicit tag`
or `sole none`, and a decoded byte as `some (some 253)` or `reject before
typed construction`. The spelling must equal the row's `expect` exactly,
otherwise the probe prints the observation and traps. The listing must
match [rows.txt](rows.txt).

| Row | Probe on sysv64 |
| --- | --- |
| `layout_never` | Codec and size of `option (fin 0)` |
| `layout_single` | Size and codec of `option (fin 1)` |
| `layout_two`, `layout_inner`, `layout_outer` | Byte 253, 254 and 255 read as `option (option (fin 254))` |
| `layout_invalid` | Byte 255 read as `option (fin 254)` |
| `layout_third`, `layout_last`, `layout_full` | Sizes of three options over `fin 254`, of `option (fin 255)` and of `option (fin 256)` |

With empty stdin, the probes compute the five digits of the independent
[codec model](../../../lyren/.x/tests/niches.lr) with the engine instead:
the sizes at (254, 2), (254, 3), (255, 1) and (256, 1) layers, then whether
every byte of `option (option (fin n))` reads as the model's codes for
every n from 2 through 254. The suite compiles and runs the model itself
and compares both outputs byte for byte. The sweep reads 64,768 codes and
takes 0.65 s of the native fuel budget on Darwin arm64, which is why it
runs alone.

## Pending rows

- Target scalars and wrappers that the engine models but no probe
  observes yet: `layout_u64`, `layout_reference`, `layout_zero`,
  `layout_raw` and `layout_uninit`
- Declared codecs that must be rejected, which need representation
  witnesses: `layout_atomic`, `layout_padding` and `layout_nan`
- Destruction, interface identity and the C boundary: `layout_inactive`,
  `layout_sealed` and `layout_abi`
- Proof-directed optimization: `layout_bounds`, `layout_stale`,
  `layout_reload`, `layout_vector`, `layout_effect` and `layout_budget`
