# Run Lyren tasks on Web Workers

Use `lyr build --wasm-poll --workers` to let a numbered
[`scope`](../../generate/turns.md#tasks-on-other-workers) run eligible tasks
in parallel. Ordinary [poll builds](poll.md) keep their two imports and
single-threaded scheduler. The worker option changes the Wasm ABI. For a
given ABI, `--js` and `--types` change only the companion files.

Start with the [poll setup](poll.md#prepare-the-example) and keep the same
shell. The [example](../../../tests/compiler/wasm/poll/workers.lyr) runs
once with one thread and once with four. Two tasks add 10 and 20 to the
same mutex containing 1. Another returns a pair. Both runs must read 31
after the joins, whichever writer went first.

## Generate the host

```bash
tasks=tests/compiler/wasm/poll/workers.lyr
"$lyr" build --wasm-poll --workers --js "$tasks" \
  --out "$out/parallel.wasm"
(
  cd "$out"
  node --input-type=module <<'JS'
import { readFile } from 'node:fs/promises'
import { run } from './parallel.js'

const wasm = await readFile('./parallel.wasm')
process.stdout.write(await run({ wasm, maxWorkers: 3 }))
JS
)
```

Expect `value ((31, 2, 3), (31, 5, 6))` and a newline. Keep
`parallel.js`, `parallel.worker.js`, `parallel.d.ts` and `parallel.wasm`
together. The generated ES module uses `node:worker_threads` in Node.js
and module Workers in the browser. The browser can fetch the sibling Wasm
itself, so `await run({ maxWorkers: 3 })` is enough.

If the page has no `SharedArrayBuffer`, the default run rejects before
starting a Worker. Use `await run({ maxWorkers: 0 })` to run the same
module locally. Both additions still reach the mutex and the result is
the same. The [browser tests](promises.md#test-browser-io) run this example
with and without isolation.

With isolation, the tests also run
[two writers and a reader](../../../tests/compiler/schedules/pairs.lyr)
on three Workers. Each writer adds a number to the first field and twice
that number to the second. The reader must see a consistent pair even if
it asks for the lock between the two stores. Expect `value (true, (31, 62))`
both with `Atomics.waitAsync` and with the timer fallback.

To use Workers, serve the example from a secure context such as HTTPS or localhost.
Enable [cross-origin isolation](https://developer.mozilla.org/en-US/docs/Web/API/Window/crossOriginIsolated)
for the page and its workers. For a same-origin example, serve these headers
and check `globalThis.crossOriginIsolated` on the page.

```http
Cross-Origin-Opener-Policy: same-origin
Cross-Origin-Embedder-Policy: require-corp
```

Each call to `run` creates its own pool. The host starts Workers on demand
and reuses them across scopes once the parent has read the last result word.
It allocates the 88 KiB shared lock table on the first shared lock operation
or the first dispatch to a child, whichever comes first. A run that stays
local and never shares a lock skips this allocation.
Each new Worker confirms [host compatibility](poll.md#reuse-a-generated-host)
before receiving any guest state. The generated Worker keeps the compiled
module, shared mutex table and fuel policy for the rest of the run. Each
job still starts with a fresh instance and its own snapshot.
Keep the parent and child scripts from the same build. Their message
format can change even when the Wasm stays identical. A mismatch rejects
the run with `Incompatible Lyren worker`.
If a Worker does not confirm within 30 seconds,
the host rejects with `Lyren worker startup timed out` and terminates the
pool. This timer ends on confirmation. It does not limit the job or a mutex
wait. Pass an abort signal to stop waiting sooner. The parent may already
have done work, so check the Worker URL and refresh the generated files
before starting a new run.

The pool keeps idle Workers until the run finishes, fails or is cancelled.
`maxWorkers` limits the number of outstanding children across scopes, from
0 to 16, default 16. A scope of size n can use at most n − 1 children.
Use `maxWorkers: 0` to run locally, including on a page without
`SharedArrayBuffer`. The generated host rejects a positive limit there.
With a zero limit, the host skips Worker setup. With a positive limit,
the parent combines caller cancellation and Worker failures once per run.
Without `AbortSignal.any`, let the caller's abort event propagate so it
can [interrupt a pending wait](promises.md#stop-a-run).

The parent checks that each result belongs to the current job. A delayed
duplicate cannot supply the result of the next job on the same Worker.
The host rejects the run and terminates the remaining children if a Worker
fails or sends a stale or incomplete result. It does the same if either
side cannot read a message. If the parent is waiting for a lock when a
Worker fails or the caller [aborts the run](promises.md#stop-a-run), the
host wakes the parent without unlocking the mutex. The run rejects even
when the lock owner cannot release it. Aborting also interrupts pending
joins and stops the children. A guest cancellation joins already started
tasks before releasing their shared records.

In the [cancellation example](../../../tests/compiler/wasm/poll/submitted.lyr),
the parent checks the mutex immediately after a local race winner and a
failed join. Giving each child a turn first lets their writes change the
value from 1 to 11 and then 31. Without a turn both tasks are cancelled
before they start and both reads return 1.

## Join a Worker and a Promise

The [task labels example](../../../tests/compiler/wasm/poll/task_labels.lyr)
spawns a child that returns 71. On the parent, a nested `join` pairs a
Promise reply with a tag. A `race` returns 5 because the other branch
gives up its first turn. The outer `join` names these results so the
program can read them in a different order.

```bash
tasks=tests/compiler/wasm/poll/task_labels.lyr
"$lyr" build --wasm-poll --workers --js "$tasks" \
  --out "$out/labels.wasm"
(
  cd "$out"
  node --input-type=module <<'JS'
import { readFile } from 'node:fs/promises'
import { run } from './labels.js'

const wasm = await readFile('./labels.wasm')
const imports = { async fetch_number() { return 42 } }
for (const maxWorkers of [0, 1]) {
  process.stdout.write(await run({ wasm, imports, maxWorkers }))
}
JS
)
```

Expect `value (71, 5, 3, 42)` twice. The first run stays local and the
second sends the child to a Worker. In both runs the parent calls
`fetch_number` once. If its Promise rejects, `run` rejects with the same
error. The [generated types](promises.md#generate-javascript) describe
the callback in `labels.d.ts`.

## Which tasks leave the parent

The [generator](../../generate/away.lyr) selects private, non-suspending
task bodies with plain captures or direct loans of a mutex or reader-writer
lock containing plain data. A frame can carry up to 31 captured words and
return up to two plain words. Tasks using timers, logging, owned captures,
value-carrying failures or nested workers stay local.

If a unit uses reference-counted handles, all its tasks stay on the parent,
even with `--workers`. For example, a [mutex held in an
`arc`](../../../tests/compiler/program/shared_mutex.lyr) stays local. When a
[sibling fails](../../../tests/compiler/program/count_cancel.lyr), the last
release logs `closed 7` once before `after`. The weak handle can no longer
be upgraded.

In a [race between two Promise imports](../../../tests/compiler/wasm/poll/owner_race.lyr),
each future holds the last strong reference to a different token. If the
second reply arrives first, the run logs `closed 1` before `won`. Only the
second weak handle still upgrades. Releasing the winner logs `closed 2`
before `after`.

The parent handles timers through the same
`wait(seconds, nanos)` Promise hook as an ordinary poll build. The parent
also handles all [Promise imports](promises.md), including [file
reads](files.md). An import can use the same callback with or without workers.

If the compiler finds no task that can leave, it can
[compile the parent through Coda](../../../coda/graph/poll.md#callbacks-on-a-worker-parent).
This includes programs that only wait for timers or finish on the first
poll. They keep the same [fuel budget](poll.md#long-running-loops),
generated JS, worker script and declarations. Setting
`maxWorkers: 0` at run time keeps all tasks local but cannot change which
module the compiler built.

Each task sent to a Worker gets a fresh Wasm instance and a private 17-page
memory snapshot including both stacks. The generated parent skips empty
blocks and trims zero padding from the edges of populated blocks when that
saves space. The child restores the full contents and drops the transfer
buffer before the task can wait on a lock. Update both generated scripts
together. A child expecting fixed blocks cannot read the smaller copies
and will fail the compatibility check before it receives guest memory.
The host shares the compiled module and a separate table of lock records.
No Wasm heap pointer is shared.
Reusing a Worker saves startup time. Copying still costs time, so use
coarse tasks. [Compare local and Worker runs](../../../.x/bench/wasm_async.md#workers)
to measure that cost. A CPU-intensive local task can occupy the calling thread
until its next suspension. This path uses neither JSPI nor WASI component
futures.

## Supply a host

Omit `--js` to write only Wasm or use `--types` for the
[raw declarations](poll_worker_abi.d.ts). This minimal Node host reports
zero available workers. It runs the same program locally without the JS
bindings or any shared memory. It expects a program without timers.

```bash
tasks=tests/compiler/wasm/poll/workers.lyr
"$lyr" build --wasm-poll --workers "$tasks" \
  --out "$out/manual.wasm"
"$lyr" build --wasm-poll --workers --types "$tasks" \
  --out "$out/typed.wasm"
(
  cd "$out"
  node --input-type=module <<'JS'
import { readFile } from 'node:fs/promises'

const wasm = await readFile('./manual.wasm')
const output = []
const { instance } = await WebAssembly.instantiate(wasm, { env: {
  control(op) {
    if (op === 12) return 0
    throw new Error('Unexpected operation ' + op)
  },
  write(byte) { output.push(byte) },
} })
if (instance.exports.poll(0) !== 0) throw new Error('Expected immediate success')
process.stdout.write(Buffer.from(output))
JS
)
```

The result is the same as in the parallel example. To run real workers,
follow the [parent](poll_parallel.js), [child](poll.worker.js) and
[shared driver](poll_machine.js) templates. Both sides import synchronous
`env.write(byte)` and `env.control(op, a, b) -> i32`. All arguments are i32.
The [ticket rules](poll.md#host-contract) apply independently to each
instance. Operations 1, 4 and 10 suspend. Record the operation, wait after
`poll` returns a positive ticket, then resume with that exact ticket.
For these three operations return 0 to keep the remaining fuel or 1 to
[renew it for the next poll](poll.md#long-running-loops). The generated
host applies `fuel: 'per-poll'` independently to the parent and each child.
For other operations return zero unless the table specifies another reply.

| Op | Action |
| --- | --- |
| 1 | Wait for a timer or a [host reply](promises.md#supply-a-host). |
| 14–26 | [Submit, consume or cancel a call](promises.md#supply-a-host) on the parent. |
| 12 | Return 1 if a child can start, otherwise 0. Always return 0 in a child. |
| 3 | Snapshot the parent and launch a child. Return a fresh positive job ID. |
| 4 | Wait for job `a` to finish. |
| 5 | Return word `b` of the joined job `a`. Read 0, 1, 2 in order and retire the job on 2. |
| 6 | Finish the child with result words `[0, a, b]`. |
| 13 | Finish the child with failure words `[1, a, 0]`. |
| 7 | Return an atomic load of shared word `a`. |
| 8 | Exchange shared word `a` for `b` and return the old word. |
| 9 | Try to reserve state word `a` for request `b`. Return 0, 1 or 3 as below. |
| 10 | Wait while the same request is busy. The guest retries operation 9 on resume. |
| 11 | Release state word `a` with mode `b` and notify waiters. |

Only operation 3 requests a snapshot. A module that keeps all tasks on the
parent still exports the four fields. Its memory can be smaller because
Coda omits the interpreter stacks. Use the actual buffer length.

Copy `memory.buffer.slice(0)` and the values of mutable globals `pc`,
`sp` and `rp` **inside** operation 3. Transfer the copy with the compiled
module and shared table. Instantiate the same module in the child, restore
the four fields, then call `poll(0)`. The PC already points past operation 3.
A fresh instance reads a zero reply and follows the child
branch. The parent receives the job ID and can start more tasks before
joining. A custom host can reuse a Worker after operation 5 reads word 2.
Give the next job a new ID, snapshot and instance. Discard the group on a
trap or worker failure. Replaying a launch could duplicate a write.

Allocate an `Int32Array` over a zeroed `SharedArrayBuffer(512 * 176)` per
run. The parent [pins the records](../../generate/program_mutexes.lyr)
before copying a frame and unpins after joining. State 0 is free, 1 is a
writer, 3 means poisoned, and 4 times the reader count represents readers.
Requests 0 and 1 are exclusive, 2 and 3 shared. Odd requests can wait.
Use compare-exchange to acquire a free writer or add 4 for a reader.
Return 1 for a conflict. On poison, reserve an exclusive writer and return
3 for recovery. Return 0 on ordinary acquisition. Release mode 4 stores 0,
5 stores 3 and 6 atomically subtracts 4. Notify after publishing the writer
state or releasing the last reader. The generated host detects the last
reader when the atomic subtraction returns 4, even if a new reader
arrives immediately.

Before parking, reload the state and check that it still conflicts. Pass
that observed state to [`Atomics.waitAsync`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Atomics/waitAsync).
An intervening release can return immediately. On engines without this
API, the generated host retries after a short timer. Cancelling the
parent clears its pending timer and leaves the lock with its owner.
Never block the browser's main thread on a lock.
