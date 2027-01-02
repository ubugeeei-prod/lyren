# Call a core Wasm library from JavaScript

Use `lyr build --wasm-core --js` when JavaScript drives the loop: `await` [`instantiate()`](#use-the-generated-module) once, then call public functions synchronously. Omit `--js` to [manage Wasm memory directly](#reuse-the-instance-and-the-buffer), or use the [poll target](poll.md) to await JS Promises from Lyren.

## Compatibility

The [Web host contract](../../.x/spec/36-freestanding.md#web-hosts) defines memory ownership and reuse. The `--wasm-core` calling convention is experimental: keep the `.wasm`, `.js`, `.d.ts`, and `.abi.json` from **one build** together (compiler updates can change call words, error tags, or memory layout even with unchanged source). Because builds overwrite only requested files, use a fresh output directory when changing options.

Each core module embeds a `lyren.build` custom section (16 ASCII hex digits derived from compiled code and source field map), repeated in the declaration comment and `buildId` in the map. The JS loader rejects missing, duplicate, or mismatched IDs before instantiation (accidental-mixup detection only, not authenticity). Deploy files together and preserve custom sections.

The generated module keeps memory, offsets, and failure tags private; keep [raw calls](#read-the-source-field-map) inside a host adapter. See [Choose an interface](../wasm.md#choose-an-interface) for the async API and WIT component path.

## Build the library

[step.lyr](../../../tests/compiler/wasm/core/step.lyr) exports three functions: `advance` (returns a pair), `count` (slice length), and `first` (first element or `0` on empty). Run in Bash from the repo root (Linux x86-64 or Apple silicon, Node.js 24) and reuse this shell for all examples below:

```bash
set -euo pipefail
./x boot
lyr=$(cat .work/boot-path)
out=$(mktemp -d .work/core-example.XXXXXXXX)
src=tests/compiler/wasm/core/step.lyr
"$lyr" build --wasm-core "$src" --out "$out/step.wasm"
"$lyr" build --wasm-core --types "$src" --out "$out/typed.wasm"
cmp "$out/step.wasm" "$out/typed.wasm"
cat "$out/typed.d.ts"
```

`cmp` succeeds silently; the second build adds `typed.d.ts` (neither writes a JS loader). Without `--out`, output goes to `.work/next/NAME.wasm` (named after the last input).

## Profile internal functions

Add `--names` (off by default) to emit a WebAssembly `name` section so profilers show surviving [lowered functions](../../coda/README.md) such as `mix` across index changes (inlined functions are absent; some names are generated for specializations or collisions):

```sh
src=tests/compiler/wasm/core/step.lyr
lyr build --wasm-core --names --import-memory "$src" --out step.wasm
```

`--names` adds no exports and changes no instructions, but contributes to `lyren.build`, so pair generated host files from the same build.

## Use the generated module

In the [same shell](#build-the-library), `--js` adds `app.js` and `app.d.ts` without changing the Wasm bytes:

```bash
"$lyr" build --wasm-core --js "$src" --out "$out/app.wasm"
cmp "$out/step.wasm" "$out/app.wasm"
"$lyr" build --wasm-core --js tests/compiler/wasm/core/fields.lyr --out "$out/table.wasm"
(
  cd "$out"
  printf '%s\n' '{"type":"module"}' > package.json
  node --input-type=module <<'JS'
import { readFile } from 'node:fs/promises'
import { instantiate } from './app.js'
import { instantiate as fields } from './table.js'
const app = await instantiate({ wasm: await readFile('./app.wasm') })
const [ticks, next] = app.advance(0.125, 0.5)
console.log(ticks, next, app.first(new Uint32Array([42])))
const table = await fields({ wasm: await readFile('./table.wasm') })
const rows = [{ mark: 4, price: 55.5, id: 24 }]
for (const i of [0, 1]) {
  const result = table.read(rows, i)
  console.log(result.ok ? result.value.price : result.error.type)
}
JS
)
```

Expect `1 0.625 42`, `55.5`, and `bounds`. In a browser, `await instantiate()` fetches the sibling `.wasm` relative to the module URL. For logging modules (importing `env.write`), pass synchronous `write(byte)` in options; if missing or non-function, `instantiate()` rejects with a `TypeError` naming `write` before instantiation. Getters and callbacks cannot reenter the same instance.

* `Core` types the returned object: tuples are arrays in source order, records use field names, a sole unit input takes no argument, unit returns `undefined`, booleans use `boolean`, floats and integers `<= 32` bits use `number`, and 64-bit integers use `bigint`.
* Fallible (`fail`) functions return `{ ok: true, value }` or `{ ok: false, error }`. Prelude failures set only `error.type`; user failures also set `error.value` (e.g., `table.choice([], 9)` returns `{ ok: false, error: { type: 'u32', value: 42 } }`). Traps throw.
* Read-only slices accept array-like inputs (including typed arrays) and copy into the [host buffer](#choose-a-buffer-size) per call (accounting for all arguments and alignment padding; element integers must be 8, 16, 32, or 64 bits). Wrong shape throws `TypeError`; out-of-range integer or insufficient buffer throws `RangeError`.
* A loan of an argument and an array of numbers [stay in the host buffer](#keep-a-result-in-the-host-buffer).
* A view that lost its bytes, as by `memory.grow`, has the length 0. It throws a `TypeError` and is not read as an empty slice.
* Use the raw host for imported memory, mutable/nested loans, other borrowed results, strings, other fixed arrays, or packed-record slices. Unsupported signatures or a public function named `then` fail with `N38` under `--js`. Choose either `--js` or `--types`; add `--abi` to either to inspect the map (generated JS embeds it).

### Bind methods that use `this`

Wasm calls `write` and the generated JS calls the `withSlice` callback as
plain functions. If a method needs its object, pass `recorder.write.bind(recorder)`
or `xs => recorder.read(xs)`. The declarations use `this: void` so that
`tsc --strict` catches unbound methods with an explicit receiver such as
`write(this: Recorder, byte: number)`. It can miss an implicit receiver.

## Reuse a numeric slice

Reserve reusable host-buffer space via `withSlice` (below, the buffer holds exactly three `u32`s):

```bash
"$lyr" build --wasm-core --js --host-buffer 12 "$src" --out "$out/small.wasm"
(
  cd "$out"
  node --input-type=module <<'JS'
import { readFile } from 'node:fs/promises'
import { instantiate, withSlice } from './small.js'
const app = await instantiate({ wasm: await readFile('./small.wasm') })
withSlice(app, 'u32', 3, xs => {
  xs.copyFrom(new Uint32Array([10, 20, 30]))
  console.log(app.count(xs), app.first(xs))
  xs.set(0, xs.get(0) + 1)
  console.log(app.first(xs))
})
JS
)
```

Expect `3 10` and `11`. `copyFrom(values, offset = 0)` copies once (element offset); `set(index, value)` writes directly into the zeroed buffer; calls read in place (plain/typed arrays still copy per call).

* [core.d.ts](core.d.ts) types element handles (e.g., `Slice<'u32'>`: exact integer width/signedness, `f32`, `f64`; `u64`/`i64` use `bigint`).
* Handles are valid only inside the synchronous callback on that instance, expiring on return, throw, or first async suspension (never hold across `await`; access from a log callback or getter during an active call throws).
* Nested reservations and copied arguments share remaining space with alignment padding without overwriting live slices; increase [`--host-buffer`](#choose-a-buffer-size) if needed.

## Keep a result in the host buffer

Most results are copied into JS values. Two kinds stay where they are, and the host checks
who may use their bytes. [lent.lyr](../../../tests/compiler/wasm/core/lent.lyr) has both:

```lyren
let {pub} same : ref {r} (slice u32) -> ref {r} (slice u32) :=
  | xs -> xs

let {pub} swapped : slice u32 -> array u32 2 / fail bounds :=
  | xs -> [xs[1], xs[0]]
```

```bash
lent=tests/compiler/wasm/core/lent.lyr
"$lyr" build --wasm-core --js "$lent" --out "$out/lent.wasm"
(
  cd "$out"
  node --input-type=module <<'JS'
import { readFile } from 'node:fs/promises'
import { instantiate, withSlice } from './lent.js'
const app = await instantiate({ wasm: await readFile('./lent.wasm') })
const refused = use => { try { use() } catch (error) { console.log(error.message) } }
withSlice(app, 'u32', 2, xs => withSlice(app, 'u32', 2, to => {
  xs.copyFrom([10, 20])
  const loan = app.same(xs)
  refused(() => xs.set(0, 1))
  console.log(loan.get(1))
  loan.release()
  xs.set(0, 1)
  console.log(app.swapped(xs, to).value.get(1))
  refused(() => app.swapped(xs, xs))
}))
JS
)
```

Expect `Slice is still on loan`, `20`, `1` and `Result storage overlaps an input`.

- **A loan.** A result `ref {r} (slice t)` is a `Loan`. Its source has to be a slice of
  `withSlice` or another loan, since the copy of an array ends with the call. Each `ref`
  argument with this element type can be the source, and none of these takes a write before
  `release()`. A loan expires with the first of its slices, and a second release throws.
- **Its range.** The host compares the address and the length that the call gives with the
  slices it lent. A range that leaves all of them throws.
- **An array.** A result `array t n` has one more argument, a slice of `withSlice` with the
  length `n`. The call writes there and gives the same slice back. Storage that an input
  reads or that is on loan throws before the call. After a failure its words have no
  meaning.
- **Elements.** `t` is a number with a [slice type](core.d.ts). A plain `slice t` as a result
  names no source, so `--js` refuses it.

## Reuse the instance and the buffer

```bash
(
  cd "$out"
  node --input-type=module <<'JS'
import { readFile } from 'node:fs/promises'
const module = await WebAssembly.compile(await readFile('./step.wasm'))
const instance = new WebAssembly.Instance(module)
const { advance, count, first, host_buffer, memory } = instance.exports
const [base, bytes] = host_buffer().map(n => n >>> 0)
if (bytes < 12) throw new RangeError('Need three words')
const xs = new Uint32Array(memory.buffer, base, 3)
xs.set([10, 20, 30])
let x = 0.125
for (let frame = 0; frame < 2; frame++) {
  const [ticks, next] = advance(x, 0.5)
  x = next
  console.log(ticks, x, count(xs.byteOffset, xs.length), first(xs.byteOffset, xs.length))
  xs[0] += 1
}
JS
)
```

Expect `1 0.625 3 10` and `1 1.125 3 11`. A view stays valid across calls of this library, which has no heap. Take a new one from `memory.buffer` behind a call that can [make the memory larger](#a-heap-that-grows). Browsers can use `await WebAssembly.compileStreaming(fetch('./step.wasm'))` with `application/wasm`.

## Choose a buffer size

Default is 1 MiB. Set `--host-buffer BYTES` (positive decimal up to `4,294,967,295`; total memory with guest storage and page rounding must fit in 4 GiB, else `N38`). Example for a 256×256 grid × 40 bytes (`2,621,440` bytes):

```bash
"$lyr" build --wasm-core --host-buffer 2621440 --types "$src" --out "$out/grid.wasm"
node --input-type=module - "$out/grid.wasm" <<'JS'
import { readFile } from 'node:fs/promises'
const { instance } = await WebAssembly.instantiate(await readFile(process.argv[2]))
const { first, host_buffer, memory } = instance.exports
const [base, length] = host_buffer().map(n => n >>> 0)
const words = new Uint32Array(memory.buffer, base, length / 4)
const last = words.subarray(-1)
last[0] = 42
console.log(length, first(last.byteOffset, last.length))
JS
```

Expect `2621440 42`. The host must also be able to allocate the requested memory at load time.

## Supply memory at instantiation

Use `--import-memory` (combinable with `--host-buffer`, `--types`, `--abi`) to pass an unshared `WebAssembly.Memory` as `env.memory` (re-exported by the module):

```bash
"$lyr" build --wasm-core --import-memory --host-buffer 4194304 "$src" --out "$out/host.wasm"
(
  cd "$out"
  node --input-type=module <<'JS'
import { readFile } from 'node:fs/promises'
const module = await WebAssembly.compile(await readFile('./host.wasm'))
const [layout] = WebAssembly.Module.customSections(module, 'lyren.memory')
const minimum = new DataView(layout).getUint32(0, true)
const memory = new WebAssembly.Memory({ initial: minimum })
const { exports } = await WebAssembly.instantiate(module, { env: { memory } })
const [base, length] = exports.host_buffer().map(n => n >>> 0)
const xs = new Uint32Array(memory.buffer, base, length / 4)
xs[0] = 42
console.log(exports.memory === memory, xs.byteLength, exports.first(base, xs.length))
JS
)
```

Expect `true 4194304 42`. `lyren.memory` stores the minimum 64 KiB page count (guest storage + page-rounded host buffer) as one little-endian `u32`; engines reject undersized or shared memory. To pre-fill before instantiation, use offset `(minimum - Math.ceil(bytes / 65536)) * 65536`, keeping earlier bytes zeroed and exclusive. Pages that the host adds with `memory.grow` belong to the host, also between two calls of a library whose [heap grows](#a-heap-that-grows), which only takes the pages that its own requests gave. Recreate views after either of them asked for more (`host_buffer()` stays unchanged).

## Ownership and representation

* `host_buffer()` returns `[base, byteLength]` as signed Wasm `i32`s (`>>> 0` to decode; `base` can be `0`, earlier bytes belong to Lyren). The region starts on a 64 KiB page boundary; only allocation rounds up to whole pages (leave trailing padding unused; default 1 MiB occupies the last 1 MiB of minimum memory).
* A `slice u32` passes `(byteOffset, elementCount)` with 4-byte alignment and little-endian elements within the host buffer or extra host pages (e.g., `xs.subarray(1)`). The raw interface trusts the caller not to pass guest-storage offsets.
* Host owns the bytes, lends them for the call, and may reuse them on return (after reading any borrowed result).
* Only the last file's `{pub}` functions are exported; private `main` never runs at instantiation. `memory` and `host_buffer` are reserved. Pure arithmetic needs no imports; inspect `WebAssembly.Module.imports(module)` for effects like logging.

## Read the source field map

Add `--abi` to emit `NAME.abi.json` beside `NAME.wasm` (Wasm bytes unchanged). Check `version === 1`, `scope === "same-build"`, and `buildId` against `lyren.build` (maps with the same version can differ; regenerate if `buildId` or `okTag` is absent). In [fields.lyr](../../../tests/compiler/wasm/core/fields.lyr), `pure` and `sample` both return `(f64, u32)`, but fallible `sample` prepends its tag and shares remaining columns:

```bash
"$lyr" build --wasm-core --abi --types tests/compiler/wasm/core/fields.lyr --out "$out/fields.wasm"
node --input-type=module - "$out/fields" <<'JS'
import { readFile } from 'node:fs/promises'
const stem = process.argv[2]
const map = JSON.parse(await readFile(stem + '.abi.json', 'utf8'))
if (map.version !== 1 || map.scope !== 'same-build') throw new Error('Unknown map format')
const module = await WebAssembly.compile(await readFile(stem + '.wasm'))
const ids = WebAssembly.Module.customSections(module, 'lyren.build')
if (ids.length !== 1 || Buffer.from(ids[0]).toString() !== map.buildId)
  throw new Error('Use the module and field map from the same build')
const { host_buffer, memory, pure, sample } = new WebAssembly.Instance(module).exports
const xs = new Float64Array(memory.buffer, host_buffer()[0] >>> 0, 1)
xs[0] = 1.25
function pair(fn, words) {
  if (fn.tagColumn !== undefined && words[fn.tagColumn] !== fn.okTag) {
    const failure = fn.errors.find(e => e.tag === words[fn.tagColumn])
    if (!failure) throw new Error('Unknown result tag')
    return failure.value.type
  }
  return fn.ok.fields.map(field => words[field.columns[0]])
}
console.log(pair(map.exports.pure, pure(xs[0])))
console.log(pair(map.exports.sample, sample(xs.byteOffset, xs.length)))
console.log(pair(map.exports.sample, sample(xs.byteOffset, 0)))
JS
```

Outputs `[ 1.25, 7 ]`, `[ 1.25, 7 ]`, and `bounds` (raw results were `[1.25, 7]` and `[0, 7, 1.25]`). Reversing `sample`'s fields changes `buildId` even when Wasm and raw `.d.ts` stay identical ([abi.test.mjs](../../../tests/compiler/wasm/core/abi.test.mjs) reads `[7, 1.25]`).

### Map version 1

`exports` maps public source names to signatures (`memory` and `host_buffer` excluded; 0-based indices):

| Key | Meaning |
| --- | --- |
| `params`, `results` | Wasm word types in call order (normalize single JS return to 1-element array; unit has no words). |
| `inputs`, `ok` | Source arguments and success return; tuples/records have source-order `fields` (labeled fields carry `name`; named types may carry `declaration`). |
| `type`, `columns` | Leaf type and word indices in `params`/`results` (`[]` for unit; `opaque` closures/sums give raw columns only). |
| `count` | The length of an `array`. Its only word is an address. |
| `tagColumn`, `okTag`, `errors` | Fallible exports only: compare `results[tagColumn]` to `okTag` to read `ok` or matching `errors[i].value`; ignore inactive columns. |
| `returnArea` | Extra parameter at `column` taking a host-buffer address of `bytes` at `alignment`, disjoint from inputs. |

A `slice` has two words with `units: ["bytes","elements"]`, optional `loan` (`ref`/`mut`), `alignment`, and `stride` (`base + i * stride`). An `array` has the last two and `count`. Inside `element`, fields carry byte `offset` relative to parent; packed bit fields add `bitOffset` (from low bit) and `bitWidth` (tested in [abi.test.mjs](../../../tests/compiler/wasm/core/abi.test.mjs) with a padded record and two-byte color).

## Temporary storage across calls

The guest has a 1 MiB bump heap for temporary values (joined text, recursive lists, closures). Eligible host exports save the cursor on entry and zero/restore it on return or `fail`, keeping earlier results, literals, and the host buffer intact (internal Lyren calls share the outer cursor).

[core_library.lyr](../../coda/core_library.lyr) checks types: results/failure payloads must be scalars, unit, or tuples/options/results thereof; inputs may also be `str` or slices of those types; calls with `log` or `unsafe` retain storage (a host callback could re-export and keep a result). Other exports (e.g., returning/failing with `string`) can exhaust the heap across calls—reinstantiate when discarding results. A single call can still exhaust the heap (a list, a box or an interpolated text then fails with `oom`, which `attempt` can catch), a trap skips cleanup, and `--host-buffer` does not grow the heap.

### A heap that grows

Boxes and the buffers of vecs come from another heap. It begins with no page and stands
behind the host buffer, so a library starts with about 2 MiB, and 1 MiB of these is the
default host buffer. A request that does not fit takes more pages from the engine with
`memory.grow`, an eighth of the memory more than it needs, or only those if the engine
refuses that. The library never gives a page back, but uses each block again.

- **Limit.** The memory of the library itself can have 2 GiB. One that the host supplies can
  have as much as its `maximum` says. A single buffer has at most 128 MiB, as everywhere.
- **Refusal.** What the engine or the host does not give ends in `oom`, and the library still
  works.
- **Views.** After such a call the old `memory.buffer` is detached. The JS of `--js` takes care
  of that, also for a slice of `withSlice`.
- **Arenas.** An `arena n` counts slots, not bytes. A vec that is pushed to needs the slots of
  each buffer that it had, so 20 million items take an arena of 67 million. Use
  `vec.reserve` first if you know how many come.

The [arena test](../../../tests/compiler/wasm/core/js.test.mjs)
grows a vec to four million elements and exceeds a small arena, and the
[growth test](../../../tests/compiler/wasm/core/library.test.mjs) has the cases of this list.

## TypeScript

`--types` emits `CoreExports` for flattened Wasm signatures (keep private to an adapter):

```ts
import type { CoreExports } from './typed.d.ts'
export function step(instance: WebAssembly.Instance, x: number) {
  const core = instance.exports as CoreExports
  const [base, size] = core.host_buffer()
  const bytes = new Uint8Array(core.memory.buffer, base >>> 0, size >>> 0)
  const [ticks, next] = core.advance(x, 0.5)
  return { ticks, next, bytes }
}
```

`i64` maps to `bigint`; `i32`/`f32`/`f64` map to `number` (use `>>> 0` for unsigned `i32`); multiple results form a tuple; empty result is `void`. For `fail` functions, check `tagColumn`/`okTag` via the [map](#map-version-1): in [calls.lyr](../../../tests/compiler/wasm/core/calls.lyr), `label(123)` returns `[0, 9]` (`frame 123`) and `stop(123)` returns `[1, 0]` (`oom`).

Target uses the [Coda library subset](../../coda/README.md#supported-fragment) (`N38` names unsupported declarations/types). After boot, run [library.test.mjs](../../../tests/compiler/wasm/core/library.test.mjs) with Node.js 24 and the [pinned `tsc`](promises.md#test-browser-io) on `PATH`: `node --test tests/compiler/wasm/core/*.test.mjs`.

## Compiler path

The CLI sends `A` (raw) or `G` (`--js`)—optionally followed by `+` and a little-endian `u32` byte count—and the checked unit to [`next_coda`](../../coda/README.md). [core_library.lyr](../../coda/core_library.lyr) emits declarations, `\0`, and Wire v2; `A` prefixes [core_abi.lyr](../../coda/core_abi.lyr) + `\0`; `G` keeps that prefix and uses [core_js.lyr](../../coda/core_js.lyr). The CLI computes `lyren.build` from the map even without sidecars and embeds it in [core.js](core.js) under `--js`. Exports share scratch space, are all checked before emission, and share [failure order](../../coda/failures.lyr), [column indices](../../coda/columns.lyr), and signature/export tables (including `host_buffer`). [wire2_write.lyr](../../coda/wire2_write.lyr) adds host pages after guest heap/frame bounds. The optimizer runs `core small` (fixed memory) or [`core growing`](../../../coda/graph/webassembly.md#imported-memory) (`--import-memory`)—both inline, turn tail calls into loops, and skip [unused fields](../../coda/wire2_unused.lyr) under the [`core` prefix](../../../coda/graph/webassembly.md#core-libraries) (bounds-checking slices while trusting host validity); if unavailable, the unoptimized module passes to [`compile_core`](../../../coda/graph/README.md#compile-a-module) with prefix `M` (imported memory) and leading `N` ([`--names`](../../../coda/graph/webassembly.md#function-names)).
