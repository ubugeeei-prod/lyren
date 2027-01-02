# Float comparisons through memory

The [nine functions](../../tests/compiler/coda/graph/modules/float_stores.coda)
test when a [covering store](../../tests/compiler/coda/graph/forward.md#a-comparison-through-memory)
can remove an earlier write. In `beside32` and `beside64` a comparison
reads the sum back. The other read touches the neighboring word.
Forwarding the first read leaves no observer of the original bytes.
After `loads fold share dead`, both functions compare the sum directly.
The arithmetic and the sign of zero stay intact.

The other seven functions include a one-byte overlap, unknown addresses,
raw results, a copy and memory visible at return. The first store can
still disappear if a later store covers it and consumers get their bits
from the forwarded value. The conversion to canonical bits then stays.

## Output on 3 January 2027

Each row uses `wide all` followed by the Wasm compiler. The control
contains only the seven functions that can expose the bits.

| Input | Functions | Wasm bytes before | Wasm bytes after |
| --- | ---: | ---: | ---: |
| One group | 9 | 613 | 567 |
| Sixteen groups | 144 | 8,386 | 7,650 |
| Sixteen control groups | 112 | 6,235 | 6,235 |

The last pair is byte-identical. The [interpreter cases](../../tests/compiler/coda/graph/floats.txt)
exercise signed zeros, NaNs, ordering and a trapping address. Verify each
module before comparing results. For an independent check of an observation
at return, supply a NaN, call `exported64` and inspect the eight bytes it
left at byte 32. The canonical result is `0x7ff8000000000000`.

## Cost of the pass

On 3 January 2027 an Apple M2 Max running Darwin 25.6.0 built both
optimizers from the same boot. The baseline was `2a220dd31c`. The
candidate adds the change in [#11229](https://github.com/lyren-lang/lyren/issues/11229).
Both used the same source joining order, `MRP8192`, `wide all` and the
macOS arm64 lowerer. The shell commands below also work with installed
tools. The boot can place the process helpers in a different order.

Each sample starts a fresh process under `/usr/bin/time -l` on a prepared
request. Time includes launch and collecting the bytes. Compare every
output against that side's verified result. Alternate which side runs
first. Discard a warm pair per input and mode in each series. The first
series kept 24 pairs for the three inputs below and NBody. The second
kept 12 for these and all 12 [AWFY](awfy/README.md) inputs. The one-minute
load average ranged from 17.65 to 19.23. Discard a series if it reaches 20.

Each cell shows the old and new medians of the 36 pairs. The last
column uses the 12th and 25th ordered percentage changes within pairs
as a sign-test interval for the median, with at least 95% coverage for
independent pairs. Every interval includes zero. The change reduces
output size here without a conclusive change in elapsed time.

| Input | Request | Retired instructions (millions) | Time (ms) | Paired time interval |
| --- | --- | ---: | ---: | ---: |
| 9 | `write loads` | 13.299 → 13.322 | 6.372 → 6.407 | −3.43% to +4.75% |
| 9 | `wide all` | 17.146 → 17.086 | 6.683 → 6.699 | −3.20% to +2.96% |
| 144 | `write loads` | 20.509 → 20.332 | 7.033 → 6.957 | −2.26% to +2.74% |
| 144 | `wide all` | 59.739 → 57.879 | 11.676 → 11.315 | −3.83% to +0.90% |
| 112 | `write loads` | 18.633 → 18.507 | 7.085 → 7.147 | −2.62% to +2.22% |
| 112 | `wide all` | 48.614 → 47.602 | 10.947 → 10.665 | −5.90% to +1.50% |

For a check on other programs, replay the Wire modules passed to
`aarch64_macos` when building the 12 AWFY programs, omitting the trailing
lowerer request. Both `write loads` and `wide bare lanes aarch64` gave
byte-identical results between versions on every module. Summing the
12 per-program medians gave 311.39 → 310.22 million instructions and
91.11 → 91.84 ms for the isolated pass. The wider request took
2,133.68 → 2,128.11 million and 314.97 → 314.87 ms. These figures measure
the optimizer on previously captured modules. They say nothing about
the speed of an AWFY executable.

## Repeating the comparison

On an Apple silicon Mac, keep the parent boot's `workspace-tools/optimize`
as `$old` before rebuilding. Set `$new` to the rebuilt tool. Use the
ordinary Coda assembler, verifier and Wasm compiler from
[the scalar replay](../../lyren/compiler/dependent/specialize.md#scalar-coda).
With those tools in `$out`, run from the repository root.

```bash
g=tests/compiler/coda/graph/modules
"$out/coda_asm" < "$g/float_stores.coda" > "$out/input"
for pass in 'write loads' 'wide all'; do
  { echo "$pass"; cat "$out/input"; } > "$out/request"
  for side in old new; do
    file="$out/$side"
    "${!side}" < "$out/request" > "$file.cw"
    "$out/verify" < "$file.cw"
    "$out/compile" < "$file.cw" > "$file.wasm"
    wc -c "$file.wasm"
  done
done
```

For the larger input, repeat the nine exports and nine definitions
16 times under one memory declaration. Append the same suffix to each
name and its export, from `_0` through `_15`. For the control, leave out
`beside32` and `beside64` in every group. Both larger inputs use one page.

Run the following check after the `wide all` iteration. Read the result
as little-endian bits to include the sign and payload.

```bash
node - "$out/old.wasm" "$out/new.wasm" <<'JS'
const fs = require('node:fs');
const assert = require('node:assert/strict');
for (const file of process.argv.slice(2)) {
  const module_ = new WebAssembly.Module(fs.readFileSync(file));
  const e = new WebAssembly.Instance(module_).exports;
  const bytes = new DataView(e.memory.buffer);
  const nan = new Float64Array(new BigUint64Array([0xfff0000000000031n]).buffer);
  assert.equal(e.exported64(nan[0], 0), 0);
  assert.equal(bytes.getBigUint64(32, true), 0x7ff8000000000000n);
  assert.equal(e.raw64(-0, -0), -0x8000000000000000n);
  assert.equal(e.raw32(-0, -0), -0x80000000);
}
JS
```
