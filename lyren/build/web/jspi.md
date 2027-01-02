# Wait for JavaScript on the Wasm stack

Use `lyr build --wasm-jspi [--js] FILE... [--out NAME.wasm]` for one
computation that waits for numeric host calls. A host with WebAssembly
JavaScript Promise Integration (JSPI) can keep the loop counter and
fractional frame times in Wasm across waits. JavaScript calls the entry
once and gets a Promise for its numeric result.

## Run a frame loop

The [heartbeat](../../../tests/compiler/wasm/poll/heartbeat.lyr) calls
`next_frame n` until the host replies with zero. From the repository root,
after `./x boot`, run this example in Node.js with JSPI.

```bash
set -eu
lyr=$(cat .work/boot-path)
out=$(mktemp -d .work/jspi-example.XXXXXXXX)
printf '{"type":"module"}\n' > "$out/package.json"
"$lyr" build --dialect full --wasm-jspi --js \
  tests/compiler/wasm/poll/heartbeat.lyr --out "$out/heartbeat.wasm"
(
  cd "$out"
  node --input-type=module <<'JS'
import { readFile } from 'node:fs/promises'
import { run } from './heartbeat.js'

const wasm = await readFile('./heartbeat.wasm')
const imports = { async next_frame(n) { return Number(n < 100000) } }
console.log(await run({ wasm, imports }))
JS
)
```

Expect `100000`. There are 100,001 calls including the final zero reply.
The [clock](../../../tests/compiler/wasm/poll/clock.lyr) keeps both a tick
and a fractional time across 20,000 calls to `delta`.

In a browser serve the files together and omit `wasm` to fetch the sibling
module. The [frame example](../../../tests/compiler/wasm/poll/frames.lyr)
takes two callbacks. For example, `elapsed` can add its input to the time from
`await new Promise(requestAnimationFrame)` and `blend` can interpolate
between the previous frame and the current one.

## Supply a host

`--js` writes an ES module and declarations beside the Wasm. Import `run`
and the types `RunOptions` and `HostImports` from that module. If `main`
reaches no callbacks, [as in this example](../../../tests/compiler/wasm/poll/no_calls.lyr),
call `await run({ wasm })` with the bytes or `await run()` in a browser to
fetch the sibling module. An unused declaration requires no callback.

Otherwise, supply each reachable callback as an own property of
`imports`. The driver calls each as a plain function, so
[bind methods that use `this`](promises.md#bind-methods-that-use-this).
Each callback returns a number or a Promise for one.
Arguments and replies can be `u32`, `f32` or `f64`.
An input of `()` takes no JS argument. The driver converts unsigned words
in both directions and rejects replies outside the `u32` range.

The last argument to each callback has `signal` and `lifetime`. Both refer
to the lifetime of this single computation. Pass `signal` to cancellable
work such as `fetch`. Pass your own `AbortSignal` to `run` to end a wait,
even if the callback ignores cancellation. A late reply cannot restart the
computation. A thrown exception, a rejected Promise or an abort rejects
`run` with the original reason. Each run gets a fresh instance.
On hosts without `AbortSignal.any`, let the caller's abort event propagate
so the driver can interrupt a pending call and notify its callback.

Without `--js` the Wasm bytes are identical. Supply functions under the
module name `lyren:jspi`, wrapping each in `new WebAssembly.Suspending(fn)`.
Call `await WebAssembly.promising(instance.exports.main)()` once. At this
boundary `u32` uses the bits of a signed Wasm `i32`. Use `>>> 0` in JS to
read it as unsigned.

## Choose the target

The Lyren entry takes `()` and returns one number. Declare numeric
callbacks in the entry file with `async` and a host effect. Each callback
needs a distinct name that [Coda](#coda) can use
unchanged. Call it from an async function or await a future immediately,
as in `(future (frames 0)).await`. The module has no poll dispatcher,
tickets or instruction budget. A host can cancel a wait, but cannot
interrupt synchronous Wasm that never calls back.

Use [`--wasm-poll`](poll.md) for a host without JSPI, concurrent futures,
timers, Workers or [text and byte transfers](promises.md). Build each
target separately. The JSPI driver checks for both WebAssembly functions
before invoking any callback and reports an error if either is missing.
It also checks [host compatibility](poll.md#reuse-a-generated-host) before
instantiating the module. Changing the result of `main` from `u32` to
`f64` requires new bindings even though both are JS numbers.
See [callback timings](../../../.x/bench/wasm_async.md#callbacks) for
ready Promises and timers on the same loop.

## Coda

Request `J` of the parser supplies the same checked callbacks as poll.
Request `J` of [next_coda](../../coda/README.md) selects only `main` as a
library root. [jspi.lyr](../../coda/jspi.lyr) lowers an immediately awaited
future to its body. A reachable host operation becomes a
[Wasm import](../../../coda/graph/imports.md). A final call of an import
returns its result explicitly (G6). A recursive call inside Lyren can
still be a tail call.

The filter keeps up to 128 imports with up to 128 inputs each. Names must
match `[a-z][a-z_0-9]{0,95}` and need no mangling. A row supplies both the
Wire signature and the host tags. The response starts with the tag of the
entry result, then the `//+` lines of
[named imports](../../generate/promises.lyr), a zero byte and the Wire
module. Only that module goes to the optimizer and the
[core writer](../../../coda/graph/compile_main.lyr).
