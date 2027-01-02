# Drive an asynchronous Lyren program with poll

`lyr build --wasm-poll [--workers] [--js|--types] FILE... [--out NAME.wasm]` builds a
[Lyren unit](../commands.md#units) as a core Wasm module. Choose who
resumes it. Both hosts use the same Wasm bytes.

| Build option | Files for an output named `app.wasm` | Who resumes the program |
| --- | --- | --- |
| `--js` | `app.wasm`, `app.js`, `app.d.ts` | The generated ES module |
| None | `app.wasm` | Your host |
| `--types` | `app.wasm`, `app.d.ts` | Your host, with types for the Wasm boundary |

Use `--js` when your application can supply callbacks and await `run()`.
Use Wasm alone when your host owns the event loop and can resume `poll`.
Add `--types` for a custom TypeScript host. Both hosts can handle several
pending operations on one thread.

For a single loop awaiting numeric callbacks on a host with JavaScript
Promise Integration, [`--wasm-jspi`](jspi.md) keeps the stack across waits.

## Choose a host

Start with [setup](#prepare-the-example). Each row links a Lyren program
and two ways to run it. Follow one column or compare both in the same shell.

| Program | Generated JS | Custom host |
| --- | --- | --- |
| [Timer](../../../tests/compiler/wasm/poll/timer.lyr) | [Await a delay](#generate-javascript-and-wasm) | [Advance a manual clock](#generate-wasm-and-drive-it-yourself) |
| [Two futures](../../../tests/compiler/wasm/poll/imports.lyr) | [Supply named callbacks](promises.md#generate-javascript) | [Resume after each Promise](promises.md#supply-a-host) |
| [Frame times](../../../tests/compiler/wasm/poll/frames.lyr) | [Await a browser frame](promises.md#pass-fractional-frame-times) | [Exchange floating-point words](promises.md#control-operations) |
| [File read](../../../tests/compiler/wasm/poll/read.lyr) | [Provide `readFile`](files.md#generate-javascript) | [Return individual bytes](files.md#supply-a-host) |
| [Shared mutex](../../../tests/compiler/wasm/poll/workers.lyr) | [Run tasks on Workers](workers.md#generate-the-host) | [Run the same module locally](workers.md#supply-a-host) |

For replies larger than 16 KiB use [textChunks](promises.md#read-a-stream)
for UTF-8 or [byteChunks](promises.md#stream-binary-data) for arbitrary
bytes. With [byteSink](promises.md#write-a-stream), await each write
before reusing the buffer. [Cancelling a run](promises.md#stop-a-run)
can stop a wait but cannot undo a write.

Add [`--workers`](workers.md) for parallel tasks and shared mutexes. This
changes the Wasm ABI. With `--js` it also writes `app.worker.js`. The
parent still handles Promises. [Eligible tasks](workers.md#which-tasks-leave-the-parent)
get a private memory snapshot even when they reuse a Worker.

## Build outputs

With `--js`, import `run` and the types `RunOptions` and `HostImports` from
the ES module. The driver handles tickets, control operations and Worker state.
Keep the generated files together when you deploy the application. To pass
other Wasm bytes to `run`, check [host compatibility](#reuse-a-generated-host).

If you previously imported `PollImports`, `PollExports` or `PollOperation`
from that module, build with `--types` and
[import the raw types](#generate-wasm-and-drive-it-yourself) from its `.d.ts`.
Only modules with `env.control` have `PollOperation`.
Both modes include `HostImports` for the source callbacks. The raw ABI is
experimental. Use the declarations with the Wasm from the same build.
Give the two builds separate output names if you need both.

Without `--out`, the last source gives the name in `.work/next/NAME.wasm`.
With `--out`, give a path ending in `.wasm`. The driver creates parent
directories and puts the requested bindings beside the module.
The [driver](../../cli/poll.lyr) resolves imports, checks the program and
evaluates compile-time expressions as for a native build. It caches Wasm by
the joined source, runtime and tools. Changing host options reuses those
bytes and writes the requested bindings from the installed templates.

Use `--wasm-poll` with source files. The [workspace profiles](../wasm.md)
select backends for target labels. The `wasm1` profile still exports
the single-use `run()`.

## Prepare the example

Use Bash in the repository root on Apple silicon with the Xcode command line
tools or on Linux x86-64. Use Node.js 24 or later for the local examples.
Run the following once, then keep the same shell for the examples.
The repository defaults to S0, so these builds specify `--dialect full`.
In a Lyren project, use `lyr build --wasm-poll` directly. The
installed driver carries the emitter, runtime and bindings. Building the
module requires neither Node.js nor a local Lyren source checkout.

```bash
set -euo pipefail
./x boot
lyr=$(cat .work/boot-path)
out=$(mktemp -d .work/poll-example.XXXXXXXX)
src=tests/compiler/wasm/poll/timer.lyr
printf '{"type":"module"}\n' > "$out/package.json"
```

The [example](../../../tests/compiler/wasm/poll/timer.lyr) waits one
millisecond inside a future and returns 42.

```lyren
let env.core.(num.(u32), task.(async, future))

let main :=
  | () -> (future (pass_time 0 1000000; u32 42)).await

let pass_time : u32 -> u32 -> () / async
```

## Generate JavaScript and Wasm

After [setup](#prepare-the-example), build with `--js`. In Node, pass the bytes
to `run`. This prints `value 42` followed by a newline.

```bash
"$lyr" build --dialect full --wasm-poll --js "$src" --out "$out/app.wasm"
(
  cd "$out"
  node --input-type=module <<'JS'
import { readFile } from 'node:fs/promises'
import { run } from './app.js'

const wasm = await readFile('./app.wasm')
process.stdout.write(await run({ wasm }))
JS
)
```

In a browser, serve the files together over HTTP and use the following from
an ES module in the same directory. The default loader fetches the Wasm
relative to the imported JS. Each call instantiates a fresh program.

```js
import { run } from './app.js'

console.log(await run())
```

The [declarations](poll.d.ts) give `run(options?: RunOptions): Promise<string>`.
The result contains the UTF-8 log and final value as text. The default timer
rounds up to milliseconds. Supply `wait(seconds, nanos)` to integrate another
clock. For example, a test can resolve immediately after recording the delay.
When [host replies race a timer](promises.md#timed-replies), supply
`now()` as well to read that clock in monotonic milliseconds. It defaults
to `performance.now()`. A test that advances time only by resolving
`wait` can pass `now: () => 0`.

```ts
import { run, type RunOptions } from './app.js'

const delays: number[] = []
const options: RunOptions = {
  async wait(seconds, nanos) {
    delays.push(seconds * 1000 + nanos / 1_000_000)
  },
}
const text = await run(options) // "value 42\n", delays is [1]
```

A rejected wait rejects `run` with the original reason and abandons the
instance. A guest failure rejects with an Error containing the transcript.
A trap in the calling thread propagates as a `WebAssembly.RuntimeError`.
If the guest wrote a final `fault:` line before trapping, the generated
host appends that line to the engine message. For example, a program
that exhausts the bounded array space with a fixed buffer can report
`fault: array space full`.
Earlier log lines stay out of the message. A [Worker](workers.md) sends
the message back to the parent, which rejects with an `Error`.

When a [growable vec](../../generate/vecs.md#runtime) cannot get a larger
buffer, push and reserve return an error with `oom`. The old elements,
capacity and arena quota remain available. The [reserve example](../../../tests/compiler/wasm/poll/reserve.lyr)
retries with a smaller request and reads its original element.

## Reuse a generated host

You can change the program body or reorder declarations and still use the
same `run({ wasm, imports })`. The runtime mode and the set of reachable
callbacks must match. Each callback keeps its name, argument order, numeric
widths, result type and ability to return an error. For example, changing
`next_frame` from `u32 -> u32` to `bool -> u32` would otherwise pass a
boolean to code that expects a number.

After [setup](#prepare-the-example), run this in the same shell. The second
program starts counting at seven. The third needs a different argument type.

```bash
loop=tests/compiler/wasm/poll/heartbeat.lyr
sed 's/frames 0/frames 7/' "$loop" > "$out/seven.lyr"
sed 's/num.(u32)/bool.(bool, true), num.(u32)/; s/next_frame n/next_frame true/;
     s/next_frame : u32/next_frame : bool/' "$loop" > "$out/flag.lyr"
"$lyr" build --dialect full --wasm-poll --js "$loop" --out "$out/loop.wasm"
for name in seven flag; do
  "$lyr" build --dialect full --wasm-poll "$out/$name.lyr" --out "$out/$name.wasm"
done
(
  cd "$out"
  node --input-type=module <<'JS'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { run } from './loop.js'

const calls = []
const imports = { next_frame(n) { calls.push(n); return 0 } }
const start = async name => run({ wasm: await readFile(name + '.wasm'), imports })
process.stdout.write(await start('loop'))
process.stdout.write(await start('seven'))
await assert.rejects(start('flag'), /Incompatible Lyren async host/)
assert.deepEqual(calls, [0, 7])
JS
)
```

Expect `value 0` and `value 7`. The third call rejects before instantiation.
The same check distinguishes timer-only poll, poll with host I/O,
[Workers](workers.md#generate-the-host) and [JSPI](jspi.md#choose-the-target).
It also covers the JSPI entry result and changes to the runtime protocol.

Keep custom sections when packaging Wasm. If the private compatibility
marker is missing, duplicated or different, rebuild and deploy all files
together. This check catches accidental mixups. It cannot authenticate
code or check a stale `.d.ts` at runtime. Keep declarations with their JS.
Custom hosts can ignore the marker. Its representation and the raw ABI
are internal to the toolchain.

## Generate Wasm and drive it yourself

After [setup](#prepare-the-example), omit the option. This writes only
`bare.wasm`. The Node example uses a manual clock. It records the request
inside the import, then advances the clock and acknowledges it **after**
`poll` returns. It prints `wait 0s 1000000ns` and `value 42`.

```bash
"$lyr" build --dialect full --wasm-poll "$src" --out "$out/bare.wasm"
(
  cd "$out"
  node --input-type=module <<'JS'
import { readFile } from 'node:fs/promises'

const wasm = await readFile('./bare.wasm')
let delay
const output = []
const { instance } = await WebAssembly.instantiate(wasm, {
  env: {
    wait(s, ns) { delay = [s >>> 0, ns] },
    write(byte) { output.push(byte) },
  },
})
const { poll } = instance.exports
let ticket = poll(0)
while (ticket > 0) {
  const [seconds, nanos] = delay
  console.log(`wait ${seconds}s ${nanos}ns`)
  // This manual clock acknowledges the full delay immediately.
  // A real host schedules its timer here and resumes only once it fires.
  ticket = poll(ticket)
}
process.stdout.write(Buffer.from(output))
if (ticket < 0) process.exitCode = 1
JS
)
```

For a TypeScript host, use the following variant after [setup](#prepare-the-example).
It writes only Wasm and the [boundary types](poll_abi.d.ts).

```bash
"$lyr" build --dialect full --wasm-poll --types "$src" --out "$out/raw.wasm"
```

```ts
import type { PollImports, PollExports } from './raw.d.ts'

function start(module: WebAssembly.Module, imports: PollImports) {
  const instance = new WebAssembly.Instance(module, imports)
  const { poll } = instance.exports as PollExports
  return { poll, ticket: poll(0) }
}
```

## What a host may rely on

The designated AI of ubugeeei reviewed these guides on 1 January 2027
([#6388](https://github.com/lyren-lang/lyren/issues/6388)). The promises are these:

| A host may rely on | A host may not rely on |
| --- | --- |
| `run`, `HostImports` and the declarations that `--js` writes, for each Wasm file that passes the [check](#reuse-a-generated-host) | The raw ABI, tickets and the marker from one build of Lyren to the next. `--types` describes one build |
| Each ticket resumes one wait and is used once. A late, wrong or second answer never reaches another wait | The order in which independent callbacks start, and how many polls a program takes |
| The outcome follows [scope arbitration](../../.x/spec/29-concurrency.md#scope-arbitration): a race takes the lowest arm of the first batch, and a join keeps its order | Which answers fall into one batch |
| The guest clock never runs past a deadline that it waits for | That a wait ends on time |
| An answer that arrives after a cancellation is released by the host and not seen by the guest | That a callback stops. It gets a signal and may go on |
| With `maxWorkers: 0` a program has the same permitted outcomes as with 16 | On which Worker a task runs, or that it leaves the parent at all |

Matching the callbacks and the runtime mode is the right border for using one
JavaScript file with several programs. Both are what the JavaScript depends on. A
program body is not, and a change that could confuse two types changes the callbacks.

## Host contract

This table describes the timer example. A program with [host
operations](promises.md#control-operations) or [Workers](workers.md#supply-a-host)
uses `env.control` in place of `env.wait`. All variants use single-use tickets.

| Binding | Wasm signature | Meaning |
| --- | --- | --- |
| Import `env.wait` | `(i32, i32) -> ()` | Record relative seconds and nanoseconds synchronously. Seconds are unsigned. Nanoseconds are below one billion. |
| Import `env.write` | `(i32) -> ()` | Append one byte to the transcript. |
| Export `poll` | `(i32) -> i32` | Start with 0. Return 0 on success, −1 on guest failure or a positive ticket for the pending timer. |

There is one outstanding timer per instance. Never call back into `poll`
from an import or return a Promise from an import. The host must wait for
the recorded interval and pass the current ticket exactly once. A wrong or
stale ticket, reentry and polling after completion trap. Use a fresh instance
for each run. There is no busy polling, exported memory or background worker.

The [scheduler](../../generate/turns.md) runs ready tasks, including
`future`, `join` and `race`, inside Wasm. Only when all remaining tasks
are waiting does it ask the host for the earliest deadline. The logical
clock advances to that deadline on acknowledgment. An earlier host reply
can advance it part of the way. A late callback cannot advance it past
the deadline. Several futures can become ready together.

An already resolved Promise can resume the guest before the event loop
handles a timer or input. The [generated host](async.js) gives the
event loop a turn every 16 suspensions per run, including on a Worker
group's parent. This does not call your `wait` hook or advance the guest
clock. A custom host chooses when to yield between calls to `poll`.

Neither host can interrupt a synchronous call to `poll`. For programs with
host operations see the
[Promise ABI](promises.md#supply-a-host). Built-in commands, file writes
and sockets remain unsupported.

## Long-running loops

For [named callbacks](promises.md#pass-fractional-frame-times), file reads
and [Workers](workers.md), each instance starts with a budget of five
billion B0 instructions. By default (`fuel: 'total'`), all calls to
`poll` spend that one budget. Exhaustion traps and ends the run.

If your host controls when a frame loop continues, pass `fuel: 'per-poll'`.
After every suspension the next call gets a fresh budget of the same
size. Unspent instructions do not carry over. The following
[loop](../../../tests/compiler/wasm/poll/heartbeat.lyr) keeps its counter
in Lyren for 100,000 frames and stops when the callback returns zero.
Run it after [setup](#prepare-the-example).

```bash
loop=tests/compiler/wasm/poll/heartbeat.lyr
"$lyr" build --dialect full --wasm-poll --js "$loop" --out "$out/heartbeat.wasm"
(
  cd "$out"
  node --input-type=module <<'JS'
import { readFile } from 'node:fs/promises'
import { run } from './heartbeat.js'

const wasm = await readFile('./heartbeat.wasm')
const imports = { next_frame: n => Number(n < 100000) }
process.stdout.write(await run({ wasm, imports, fuel: 'per-poll' }))
JS
)
```

Expect `value 100000`. This mode removes the total instruction limit.
Use a stopping condition or [abort the run](promises.md#stop-a-run).
Only a return to the host can renew fuel. A loop that never suspends
still traps when it exhausts one budget. Memory, stack and ticket limits
remain in force. After ticket 2147483647 another suspension traps.

Use the generated JS and Wasm from the same build. This option needs
`env.control`. The JS driver rejects `'per-poll'` on modules without that
import, including the timer example built without `--workers`. For custom hosts, see the
[control operations](promises.md#control-operations).

## What the module holds

[Coda](../../../coda/graph/poll.md) makes the module from the program and the parts of its
[runtime](../../generate/turns.md#a-program-that-rests) that it reaches. The
[timer example](#prepare-the-example) takes about 2.4 KiB, or 1.4 KiB
with `gzip -n`. A program with tasks, `join` and
`race` that all wait takes about 11 KiB.

For timers alone without `--workers`, Coda counts neither steps nor call depth.
A program that does not end runs until its host stops it. If too many
calls nest, the engine throws, in Node.js a `RangeError`. The memory
has 15 MiB and does not grow. A program that needs more traps.

For [Promise callbacks](../../../coda/graph/poll.md#promise-callbacks)
and asynchronous file reads, Coda keeps the bounded guest machine and
the [fuel policy](#long-running-loops). When all tasks wait, the guest
saves its frame and returns. The next poll takes the winning reply or
advances the clock before resuming that frame.

With [`--workers`](workers.md#which-tasks-leave-the-parent), Coda keeps
the bounded machine even when the program only waits for timers or
finishes immediately. A synchronous file read can wait inside a function.
Programs with such reads, builds that may start a child and units Coda declines use the
[stacked emitter](../../compiler/backends/wasm/README.md#poll-module).
The same host and declaration files work with either implementation for
the same mode and callback types.

## Check the examples

After running both builds, the `--types` variant and both [worker
examples](workers.md), compare the binaries and run the host tests.
The last command needs `tsc` on PATH. It generates fresh declarations
for both hosts and checks the [TypeScript example](../../../tests/compiler/wasm/poll/join_host.mts)
and [expected type errors](../../../tests/compiler/wasm/poll/types.mts).
For the pinned tools and browser checks, see [the CI recipe](promises.md#test-browser-io).

```bash
cmp "$out/app.wasm" "$out/bare.wasm"
cmp "$out/app.wasm" "$out/raw.wasm"
cmp "$out/parallel.wasm" "$out/manual.wasm"
cmp "$out/parallel.wasm" "$out/typed.wasm"
node --test --test-concurrency=1 tests/compiler/wasm/poll/*.test.mjs
node --test tests/compiler/wasm/poll/types.mjs
```

Expect all tests to pass and no type diagnostics. If a build fails, check its
exit status and diagnostic before using any previous output. Run `./x boot`
again after changing the frontend tools or moving the checkout. Use a fresh
output directory when switching modes. A build only replaces its own files.

For a focused check after setup, run
`node --test tests/compiler/wasm/poll/compat.test.mjs`. It checks that
missing required callbacks prevent guest startup, a silent Worker receives
no memory, and the startup timer ends before the first job. The
[Node benchmark](../../../.x/bench/wasm_async.md) measures ready Promises,
timer waits and Worker reuse separately.
