# Await named host operations

With [`lyr build --wasm-poll`](poll.md), declare a bodyless function signature to bind a host callback by name; the compiler derives argument and result types from the signature. The [example](../../../tests/compiler/wasm/poll/imports.lyr) joins two calls and runs via [generated JavaScript](#generate-javascript) or a [manual host](#supply-a-host):

```lyren
let env.core.(
  mem.(ref),
  num.(u32),
  result.(result),
  task.(async, future, join),
  text.(string),
)

let main :=
  | () -> (join (future (fetch_text "/test"), future (count_after 8 5))).await

let fetch_text : ref string -> result string u32 / async, net

let count_after : u32 -> u32 -> u32 / async, io
```

This extension applies only to poll builds (not `lyr check`, the interpreter, or native builds). Names must be unique lowercase ASCII letters, digits, and underscores; signatures must include `async` and one host effect (`io`, `net`, `fs.read`, etc.). Existing [built-ins](../../elaborate/host.md) keep their types/bindings, self-named program operations still require handlers, and the host controls resource access (effects alone grant none).

## Generate JavaScript

Run the [setup](poll.md#prepare-the-example) first; this example uses a `data:` URL to run offline:

```bash
input=tests/compiler/wasm/poll/imports.lyr
"$lyr" build --wasm-poll --js "$input" --out "$out/named.wasm"
(
  cd "$out"
  node --input-type=module <<'JS'
import { readFile } from 'node:fs/promises'
import { run } from './named.js'
const wasm = await readFile('./named.wasm')
const imports = {
  async fetch_text(path, { signal }) {
    if (path !== '/test') return { errno: 2 }
    const response = await fetch('data:text/plain,hello', { signal })
    return response.text()
  },
  async count_after(a, b) { return a + b },
}
process.stdout.write(await run({ wasm, imports }))
JS
)
```

Expect `value (ok "hello", 13)`. Emitted `HostImports` lists reachable callbacks; modules with matching signatures and runtime mode can [share a JS driver](poll.md#reuse-a-generated-host). Each callback receives declared arguments in order plus `{ signal, lifetime }` (per-request and whole-run abort signals) and may return a value or Promise.

| Lyren type | JS representation |
| --- | --- |
| `()` | No argument, or `undefined` on return |
| `u32`, `i32` | Integer in declared range |
| `f32`, `f64` | JS `number` (`f32` replies round to single precision) |
| `bool` | `boolean` |
| `string` / `ref string` | UTF-8 string (copied before suspension for `ref string`) |
| `bytes` | Copied to a new `Uint8Array` before suspension |
| Final `mut (vec u8)` | Guest destination; return `Uint8Array` or `{ errno: n }` from JS |
| `result t u32` | Return `t` for `ok`, or `{ errno: n }` (`1 <= n <= 2147483647`) for `err` |

Result payloads may be unit, table numbers, `bool`, or text (`errno` is read once, including when opening a stream source/sink; binary replies use a [destination](#exchange-bytes)). For a `Uint8Array` subclass, reply limits, stream chunks, and write counts use the view's actual byte range even if the subclass defines its own `length` or constructor. Replies cap at 16 KiB and text must fit guest text storage (overflow yields `err 27` for results or rejects `run` for plain replies).

Before instantiation, `run` verifies every `HostImports` name is an own function property of `imports` (e.g., omitting `blend` from [frames](#pass-fractional-frame-times) rejects before `elapsed` runs) and caches those functions; optional [file capabilities](files.md#generate-javascript) are checked on file request. Invalid replies or thrown/rejected errors reject `run` when consumed. A losing `race` releases its request, aborts `signal`, and ignores late replies. The [worker ABI](workers.md) runs callbacks on the parent even when `maxWorkers` is `0`.

### Bind methods that use `this`

Generated drivers call each callback as a plain function, including on
the Worker parent. If a method reads `this`, bind it before passing it,
for example `elapsed: clock.elapsed.bind(clock)`. The same rule applies
to `now`, `wait`, `readFile` and the functions that open streams.

The generated declarations use `this: void`. With `tsc --strict`, a method
declared with `this: Clock` needs binding. TypeScript can miss the error
when a method has no explicit receiver type. A custom host built with
`--types` chooses how to call its functions.

## Pass fractional frame times

[frames.lyr](../../../tests/compiler/wasm/poll/frames.lyr) awaits `elapsed 0.5` twice, passing each `f64` timestamp and `f32` weight to `blend`:

```bash
"$lyr" build --wasm-poll --js tests/compiler/wasm/poll/frames.lyr --out "$out/frames.wasm"
```

```js
import { run } from './frames.js'
const imports = {
  async elapsed(offset) { return (await new Promise(requestAnimationFrame)) + offset },
  blend(ms, weight) { console.log(ms, weight); return weight + 0.5 },
}
console.log(await run({ imports }))
```

Expect weights `0.5`, `1`, and `value 0x1.8p+0` (`1.5`). `f64` keeps full JS precision; both float types support signed zero, infinities, and NaN (do not rely on NaN payload bits).

## Exchange bytes

The generated poll host drops its references to the input copies once the
callback returns, even if its Promise is still pending. You can keep a byte
array across an `await`. The host leaves its buffer intact.

[binary.lyr](../../../tests/compiler/wasm/poll/binary.lyr) sends `00 ff` and a channel number with a destination vector:

```lyren
let exchange :
  bytes -> u32 -> mut (vec u8) -> result u32 u32 / alloc, async, net, state
```

`bytes` (including a `vec u8` view) may appear at any input position and always owns a fresh `ArrayBuffer` (even in Worker builds), usable directly as a `fetch` `body` ([types.mts](../../../tests/compiler/wasm/poll/types.mts)). To receive bytes, add a final `mut (vec u8)` (guest-owned across suspension), include `alloc` and `state` with `async` and one host effect, and return `result u32 u32`. Binary replies/stream chunks accept same-origin `Uint8Array`s (subarrays send only their view); other typed arrays and `DataView` are rejected.

```bash
"$lyr" build --wasm-poll --js tests/compiler/wasm/poll/binary.lyr --out "$out/binary.wasm"
(
  cd "$out"
  node --input-type=module <<'JS'
import { readFile } from 'node:fs/promises'
import { run } from './binary.js'
const wasm = await readFile('./binary.wasm')
const imports = {
  async exchange(data, channel) { return channel !== 7 ? { errno: 22 } : data.subarray(1) },
}
process.stdout.write(await run({ wasm, imports }))
JS
)
```

Expect `value (ok 1, some 255, some 1)`. Like [`pour_file`](files.md), this appends bytes and returns the count added (`ok 0` on empty); cancellation, errno, replies > 16 KiB (`err 27`), or arena OOM (`err 12`) leave the destination unchanged. Omit the destination and `alloc`/`state` to return only a scalar.

## Read a stream

[stream.lyr](../../../tests/compiler/wasm/poll/stream.lyr) counts UTF-8 bytes piece-by-piece using a standard named import:

```lyren
let read_chunk : () -> result string u32 / async, net
```

Consume each `(future (read_chunk ())).await` before requesting the next; `""` marks EOF. After [setup](poll.md#prepare-the-example):

```bash
"$lyr" build --wasm-poll --js tests/compiler/wasm/poll/stream.lyr --out "$out/stream.wasm"
(
  cd "$out"
  node --input-type=module <<'JS'
import { readFile } from 'node:fs/promises'
import { run, textChunks } from './stream.js'
const wasm = await readFile('./stream.wasm')
const read_chunk = textChunks(async ({ signal }) => {
  const response = await fetch('data:text/plain,' + 'abc'.repeat(20000), { signal })
  return response.ok ? response.body : { errno: response.status }
})
process.stdout.write(await run({ wasm, imports: { read_chunk } }))
JS
)
```

Expect `value ok 60000` (in browsers, omit `wasm` to fetch the sibling module). [poll_stream.js](poll_stream.js) opens a fresh source on first request per run (accepting a byte stream, `null`, or errno; rejected open/read rejects `run`), buffers one chunk, preserves leading BOM, returns `<= 4096` UTF-8 bytes per reply, skips empty chunks, joins split scalars, copies the active slice of shared or resizable views into a fixed buffer before decoding (leaving the rest of the chunk in place), and yields to the event loop across multi-read replies so timers/cancellations run. Bad/incomplete UTF-8 yields `err 84`; overlapping reads on one adapter yield `err 16`. A losing `race` retains buffered bytes for the next call; the opener receives `lifetime` to hold connections across calls; ending `run` cancels any open reader and releases its lock.

## Stream binary data

Use `byteChunks` to read a `ReadableStream<Uint8Array>` without UTF-8 decoding ([byte_stream.lyr](../../../tests/compiler/wasm/poll/byte_stream.lyr)):

```lyren
let read_chunk : mut (vec u8) -> result u32 u32 / alloc, async, net, state
```

Process each appended chunk, then `vec.truncate 0 data` to reuse the buffer (`ok 0` at EOF; empty source chunks skipped). After [setup](poll.md#prepare-the-example), streaming 70,001 `0xff` bytes:

```bash
bytes=tests/compiler/wasm/poll/byte_stream.lyr
"$lyr" build --wasm-poll --js "$bytes" --out "$out/byteStream.wasm"
(
  cd "$out"
  node --input-type=module <<'JS'
import { readFile } from 'node:fs/promises'
import { byteChunks, run } from './byteStream.js'
const wasm = await readFile('./byteStream.wasm')
const read_chunk = byteChunks(() => new Response(new Uint8Array(70001).fill(255)).body, { chunkSize: 4096 })
process.stdout.write(await run({ wasm, imports: { read_chunk } }))
JS
)
```

Expect `value ok 70001`. Cancellation/concurrency rules match [Read a stream](#read-a-stream); each reply owns a fresh `ArrayBuffer` (even from `SharedArrayBuffer`) and keeps unread chunk tails. `chunkSize` defaults to `4096` (valid `1..16384`; leave headroom for `vec` growth, else `err 12`). By default `byteChunks` returns short reads immediately; `{ coalesce: true }` waits for `chunkSize` or EOF (keep off for request/response protocols; losing a race retains partial buffers). By default the [instruction budget](poll.md#long-running-loops) spans the whole run; `fuel: 'per-poll'` renews it per suspension ([write.test.mjs](../../../tests/compiler/wasm/poll/write.test.mjs) combines 32,768 × 256-byte inputs into 2,048 × 4096-byte writes).

If you wrap `byteChunks`, the wrapper can change or transfer the bytes it
receives. Return an attached array for a successful byte reply. When a request
loses a race, the next read still gets the original bytes. Install the adapter
directly as `read_chunk` to avoid the extra
[copy for the wrapper](../../../.x/bench/wasm_async.md#copying-direct-byte-replies).

A final short batch can still lose a race after EOF. The next read in the
same run gets that batch once, then EOF. When the run ends, the adapter
forgets the last reply even if your application keeps its `lifetime` signal.

A [manual host](#supply-a-host) uses identical Wasm (`cmp "$out/byteStream.wasm" "$out/byteBare.wasm"`): treat each `read_chunk` as reply tag `2`, keep the reader open across polls, return length at op 18 (`0` only at EOF), bytes at op 19, release at op 20, and close on completion or cancellation.

## Write a stream

Pair `byteSink` with `byteChunks` ([write.lyr](../../../tests/compiler/wasm/poll/write.lyr)): wait for `send` before reusing the vector, then await `finish` at EOF:

```lyren
let send : bytes -> result u32 u32 / async, io

let finish : () -> result () u32 / async, io
```

```bash
"$lyr" build --wasm-poll --js tests/compiler/wasm/poll/write.lyr --out "$out/write.wasm"
(
  cd "$out"
  node --input-type=module <<'JS'
import { readFile } from 'node:fs/promises'
import { byteChunks, byteSink, run } from './write.js'
const wasm = await readFile('./write.wasm')
const read_chunk = byteChunks(() => new Response(new Uint8Array(70001)).body, { coalesce: true })
const sink = byteSink(() => {
  let received = 0
  return new WritableStream({
    write(chunk) { received += chunk.length },
    close() { console.log('received', received) },
  })
})
process.stdout.write(await run({ wasm, imports: { read_chunk, send: sink.write, finish: sink.close } }))
JS
)
```

Expect `received 70001` then `value ok 70001`. Each write resolves with its byte
count. An empty write sends an empty chunk. Only `close` ends the stream.
[poll_sink.js](poll_sink.js) opens a fresh `WritableStream<Uint8Array>` on the
first write or close. The opener receives `{ signal }` and returns a stream or
errno. A rejected open, write or close rejects `run`. An overlapping call
returns `err 16` and a call after close or abort returns `err 32`.

For many small writes, pass `sink.write` and `sink.close` directly as shown
above. When `byteSink` and `run` come from the same generated module, the
host can reuse each request signal. Wrapping the methods also works, but
the adapter may need a separate signal per call to isolate wrapper listeners.

If a write loses a race or `run` ends before `close`, the adapter aborts the
opener's signal. While opening, it drops the unsent chunk and aborts any
stream that arrives later. If the writer already has the chunk, the adapter
aborts the stream and releases the lock. It never retries accepted bytes.

## Stop a run

Pass `signal: controller.signal` to `run` and call `controller.abort(reason)`. An already-aborted signal blocks startup; aborting during suspension rejects `run` with `reason` and terminates workers (cannot preempt synchronous Wasm or undo external writes). Forward per-request `signal` to one-shot calls (`fetch`) and `lifetime` to multi-request resources. The generated host detaches handlers and ignores late replies/rejections, while the application remains responsible for releasing its own resources.

If you omit `wasm`, the same signal cancels the sibling `.wasm` download.
An interrupted download rejects with the caller's reason even after the
response headers arrive. HTTP and compilation failures keep their own errors.

When `AbortSignal.any` is available, the generated poll and JSPI drivers
wait on private signals. A listener calling `stopImmediatePropagation()`
on the caller or callback signal cannot keep the driver waiting for a
pending Promise. The poll stream adapters still release their locks when
the run ends, even if a listener stops propagation on `lifetime`. A write
that loses a race still aborts its sink if a listener stops propagation on
the request `signal`. On hosts without `AbortSignal.any`, both poll drivers
and their adapters listen directly to public signals. Let their abort events
propagate.

## Supply a host

Building without `--js` (optionally with `--types`) emits identical Wasm (`cmp "$out/named.wasm" "$out/namedOnly.wasm"`). [join_host.mts](../../../tests/compiler/wasm/poll/join_host.mts) imports `HostImports` (the two Promise-returning callbacks), `PollImports` (`env.control`, `env.write`), and `PollExports` (`poll(ticket)`) to run [imports.lyr](../../../tests/compiler/wasm/poll/imports.lyr) with no generated JS:

```bash
input=tests/compiler/wasm/poll/imports.lyr
"$lyr" build --wasm-poll "$input" --out "$out/namedOnly.wasm"
"$lyr" build --wasm-poll --types "$input" --out "$out/bareImports.wasm"
cmp "$out/namedOnly.wasm" "$out/bareImports.wasm"
cp tests/compiler/wasm/poll/join_host.mts "$out/"
(
  cd "$out"
  node --input-type=module <<'JS'
import { readFile } from 'node:fs/promises'
import { runJoin } from './join_host.mts'
const module = await WebAssembly.compile(await readFile('./bareImports.wasm'))
const text = Promise.withResolvers()
const imports = {
  fetch_text(path) { return path === '/test' ? text.promise : { errno: 2 } },
  async count_after(a, b) { setImmediate(() => text.resolve('hello')); return a + b },
}
process.stdout.write(await runJoin(module, imports))
JS
)
```

Expect `value (ok "hello", 13)` (type-check via [Check the examples](poll.md#check-the-examples)). Execution cycle: (1) `poll(0)` submits both calls via `env.control` and returns a ticket; (2) when the sum resolves to `13`, `poll(ticket)` queries the ready ID, reads `13`, releases it, and returns a new ticket; (3) when the text resolves, `poll(ticket)` reads UTF-8 bytes, releases the request, writes output, and returns `0`. Keep **request IDs** distinct from single-use **tickets**, drive `poll` from one loop (never reenter from an import), and ignore late replies for released/reused IDs (see [poll.js](poll.js) and [poll_promises.js](poll_promises.js)).

### Control operations

Imports: `env.write(byte)` and synchronous `env.control(op, a, b) -> i32`. Export (without workers): `poll(ticket) -> i32`. See [file example](files.md#supply-a-host) and [imports.mjs](../../../tests/compiler/wasm/poll/imports.mjs). Start a fresh argument list and byte buffer at op `14`; decode only names/text as UTF-8. Reply tags: `1` = `u32`, `2` = bytes, `3` = text, `4` = `bool` (`0`/`1`), `5` = unit, `6` = `i32`, `7` = `f32`, `8` = `f64` (`+ 10` for plain return; `< 10` allows errno). All operands are `i32`; return `0` unless specified:

| Op | Action |
| --- | --- |
| `14` | Start request `a` with reply tag `b`. |
| `15` | Append byte `a` to buffer. |
| `21` | Decode buffer as callback name and clear it. |
| `22` | Append decoded UTF-8 text to arguments and clear buffer. |
| `25` | Append copy of raw bytes to arguments and clear buffer (also closes empty arg; see [binary.test.mjs](../../../tests/compiler/wasm/poll/binary.test.mjs)). |
| `23` | Append word `a` of tag `b` (`a >>> 0` for `u32`; IEEE 754 bits for `f32`). |
| `26` | Append `f64` from IEEE 754 low word `a` and high word `b`. |
| `16` | Submit request `a`; schedule callback outside the import. |
| `1` | Wait: if `b < 1000000000`, reply or timer (`a >>> 0` s + `b` ns); else any reply (`a = 0`) or direct file call (`a = -1`). Return `0` (keep fuel) or `1` ([fresh budget](poll.md#long-running-loops)) synchronously, then wait after `poll` returns. |
| `17` | Return ready request ID, `0` for timer, or [elapsed time](#timed-replies) (skipped by direct calls). |
| `18` | Return negated errno, byte length (tag `2`/text), or `0` (scalar/unit). |
| `19` | Return byte `b` of reply `a` (host never receives guest addresses). |
| `24` | Return word `b` of scalar reply `a` (word `0` = sole/low, word `1` = `f64` high; IEEE 754 bits for floats; keep until op `20`; none for errno). |
| `20` | Release/cancel request `a`; ID is immediately reusable. |

Keep requests separate from the [single-use poll ticket](poll.md#host-contract), queue other ready replies, and never reenter `poll` from an import.

### Timed replies

When a reply arrives while a timer is pending (e.g., 200 ms reply during a 300 ms timer leaves 100 ms), [generated hosts](poll.md#choose-a-host) preserve the remaining alarm and deliver expired timers before queued replies. Custom hosts may return the request ID directly on op `17` (leaving the guest clock unchanged), or report partial elapsed time within one `poll` call:

| Guest call | Host result |
| --- | --- |
| `control(17, 0, 1)` | `-1` for partial wait (triggers next 3 calls), `0` for timer, or ready ID alone. |
| `control(17, 1, 0)` | Whole seconds elapsed (`u32`). |
| `control(17, 2, 0)` | Additional nanoseconds (`0..999,999,999`). |
| `control(17, 0, 0)` | Ready request ID (a timerless wait asks only for this). |

Sample once per reply and count each interval once; [poll_promises.lyr](../../generate/poll_promises.lyr) rejects elapsed time >= deadline ([clock.mjs](../../../tests/compiler/wasm/poll/clock.mjs) tests both forms).

## Test browser I/O

The `components` job checks generated declarations and runs [browser.mjs](../../../tests/compiler/wasm/poll/browser.mjs) on loopback in Chromium, Firefox, and WebKit (80,000 UTF-8 bytes, 70,001 raw bytes to `WritableStream`, worker + read, 404, cancellation, and page timer during immediate stream replies). After `./x boot`, run with Node.js 24 and Corepack (Linux CI adds `--with-deps` to Playwright install; skip install if engines exist):

```bash
set -euo pipefail
web=$(mktemp -d .work/poll-browser.XXXXXXXX)
cp tests/compiler/wasm/poll/{browser.mjs,package.json,pnpm-lock.yaml} "$web/"
(cd "$web" && corepack pnpm@12.23.0 install --frozen-lockfile --ignore-scripts)
PATH="$PWD/$web/node_modules/.bin:$PATH" node --test tests/compiler/wasm/poll/types.mjs
"$web/node_modules/.bin/playwright" install --only-shell chromium firefox webkit
node --test "$web/browser.mjs"
```

Expect 1 passing type check and 3 passing browser tests.
