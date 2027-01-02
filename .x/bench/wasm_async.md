# Promise callbacks and Worker startup

[Benchmarks](README.md) · [Choose a Wasm interface](../../lyren/build/wasm.md#choose-an-interface)

The [Node host](../../tests/compiler/wasm/poll/bench.mjs) times complete `run` calls, checks every result and counts Worker threads. A `--workers` poll build still handles Promises on the parent thread.

## Reproduce the measurements

Run in Bash at the repo root on Apple silicon (Xcode CLI tools) or Linux x86-64 with Node 24+, `LYREN` unset, and no competing benchmarks:

```bash
set -euo pipefail
./x boot
node tests/compiler/wasm/poll/bench.mjs
```

The host builds Lyren examples with `--js` in `.work`, prints platform and Wasm/JS/Worker byte counts, and outputs tab-separated timings (reporting on stderr if JSPI is absent while still checking both poll builds; any wrong result, callback count or thread count fails). Each group rotates the first case; after 2 warmups, 13 runs are sorted and quartiles (4th, 7th, 10th) reported in ms from before `run` to resolution (covering compilation, instantiation, guest execution, callbacks and Worker lifecycle, excluding file reads/JS imports; Node may reuse compiled code, and Worker exits complete between samples).

## Callbacks

[heartbeat.lyr](../../tests/compiler/wasm/poll/heartbeat.lyr) calls `next_frame` until it returns `0` (counter ends at `N - 1`), returning either a ready Promise or a 1 ms JS timer. Platform for all tables below unless noted: macOS arm64, Apple M5, Node 24.24.0, V8 `13.6.233.17-node.66` (paired runs first, then regular cases in the same process). Cells show median ms and IQR; `--workers` allows 1 child (0 started here):

| Calls | Poll | Poll with Workers | JSPI |
| --- | ---: | ---: | ---: |
| 1 ready | 0.109 (0.100–0.112) | 0.122 (0.114–0.143) | 0.033 (0.028–0.052) |
| 10,000 ready | 22.923 (22.346–24.266) | 26.293 (26.072–27.235) | 13.119 (12.912–13.382) |
| 20 timers | 23.813 (23.310–24.113) | 23.472 (22.846–24.378) | 23.452 (23.404–23.631) |

[JSPI](../../lyren/build/web/jspi.md#coda) emits a 151-byte module; poll adds scheduler/fuel checks, and `--workers` adds [exports](../../coda/graph/poll.md#callbacks-on-a-worker-parent) and 3 globals (+39 bytes).

### Promise imports through Coda

Stacked emitter (`ef4dbb4a94`) vs [Coda adapter](../../coda/graph/poll.md#promise-callbacks) (`c6b6c7c21a`), same JS and default fuel. Poll Wasm shrank 166,905 -> 29,335 bytes (`--workers`: 166,929 -> 29,374) because no task leaves the parent (programs able to spawn still use the stacked emitter even with `maxWorkers: 0`):

| Build | Calls | Previous (ms) | Current (ms) |
| --- | --- | ---: | ---: |
| Poll | 10,000 ready / 20 timers | 974.997 (954.011–1067.336) / 29.991 (28.851–30.616) | 25.118 (23.801–25.700) / 23.588 (23.330–23.876) |
| Poll with Workers | 10,000 ready / 20 timers | 1098.800 (1056.902–1156.429) / 31.900 (30.241–33.701) | 28.806 (26.735–30.866) / 23.567 (23.365–24.404) |

Paired comparison recipe (boot both checkouts, set `prior` to the earlier trusted checkout):

```bash
old=$(mktemp -d "$prior/.work/wasm-baseline.XXXXXXXX")
(
  cd "$prior"
  lyr=$(cat .work/boot-path); src=tests/compiler/wasm/poll/heartbeat.lyr
  "$lyr" build --wasm-poll --js "$src" --out "$old/loop.wasm"
  "$lyr" build --wasm-poll --workers --js "$src" --out "$old/parent.wasm"
)
node tests/compiler/wasm/poll/bench.mjs "$old/loop" "$old/parent"
```

Pass paths without extensions (omit the second for poll alone). The host verifies byte-identical `.js`, `.d.ts` and `.worker.js` before alternating modules.

### Repeated callback names

Caching the last callback's UTF-8 bytes and decoded name skips decoding on exact matches (1 decode vs 10,000 on `next_frame`; +486 bytes per parent JS; alternating names miss every call). Replay at `02ff8e7579` with `prior` at `cb06f71396` (trusted checkout, since Node imports prior JS) using the recipe above, replacing the final command with:

```bash
echo '{"type":"module"}' > "$old/package.json"
node tests/compiler/wasm/poll/bench.mjs --hosts "$old/loop" "$old/parent"
```

This checks byte-identical Wasm, `.d.ts` and `.worker.js` and feeds the same Wasm to both drivers:

| Build | Calls | Previous (ms) | Current (ms) |
| --- | --- | ---: | ---: |
| Poll | 10,000 ready / 20 timers | 23.946 (22.447–27.765) / 23.162 (23.059–23.221) | 20.348 (20.031–25.951) / 23.169 (23.060–23.401) |
| Poll with Workers | 10,000 ready / 20 timers | 26.570 (26.341–27.585) / 23.343 (23.043–23.464) | 25.174 (24.516–26.434) / 23.150 (22.912–23.889) |

### Interruptible waits

Worker parent (watching child failures) and JSPI (watching stack lifetime) send completion and queued cancellation to one Promise; plain poll skips this without a caller signal. Replay at `3461f69041` with `prior` at `a0fb286112` (later child scripts differ), also building `--wasm-jspi` into `"$old/stack.wasm"`, then running `bench.mjs --hosts "$old/loop" "$old/parent" "$old/stack"`. Three paired runs (10,000 ready, +135 bytes per host JS, identical Wasm/`.d.ts`/child; JSPI slower in run 3; 0 children):

| Host | Previous medians (ms) | Updated medians (ms) |
| --- | ---: | ---: |
| Poll (no signal) | 22.258, 20.871, 24.200 | 22.108, 20.990, 22.127 |
| Worker parent | 26.808, 26.163, 26.584 | 24.704, 24.081, 25.226 |
| JSPI | 12.777, 12.730, 13.369 | 11.373, 11.686, 14.135 |

### JSPI waits without a caller signal

Only the caller can interrupt a pending JSPI callback. When `run` receives
no signal, await the reply directly. The [regression](../../tests/compiler/wasm/poll/jspi.test.mjs)
checks that 33 ready replies yield to the event loop and the lifetime ends
after the last reply, with zero abort listeners instead of 33.

Repeat the `--hosts` comparison above with `prior` at `2cf79c30e7` and
all three hosts. For 10,000 ready replies, the harness counted 73,140
Promise creations before and 33,140 after. The 151-byte Wasm and declarations
matched. The JSPI driver grew by 173 bytes. Three Node 24 processes gave
these paired medians in ms.

| JSPI workload | Previous | Direct wait |
| --- | ---: | ---: |
| 10,000 ready Promises | 11.406, 11.453, 11.617 | 9.418, 9.399, 9.558 |
| 10,000 numbers | 9.108, 9.217, 9.187 | 9.158, 9.147, 9.167 |
| 20 timers | 25.247, 25.223, 25.685 | 25.441, 25.462, 25.898 |

Node 26.8.2 matched the Promise counts and took 11.485 and 9.628 ms
for the ready replies. To check the interruptible path, supply a fresh
`AbortController().signal` to each run and count `addEventListener` calls
on the callback lifetime from the first invocation. Both drivers still
registered 10,000 listeners for those replies on both Node versions.

### Cancellable replies

Each driver waits for one suspension at a time, even with several requests
in flight. It registers an abort listener on the first interruptible wait,
clears the active resolver and any lock wakeup after each wait, and removes
the listener when the run ends. See the [late read cancellation](../../tests/compiler/wasm/poll/stream.test.mjs)
and [JSPI cleanup](../../tests/compiler/wasm/poll/jspi.test.mjs) tests.

Repeat the three-host `--hosts` comparison with `prior` at `07e15b9cf6`.
The `cancellable` rows use 10,000 ready Promises and a fresh caller signal
per run. Count abort registrations separately on `AbortSignal.prototype`.
Node 24 and 26 went from 10,000 to one per run on each host, with none
left at return. Without a signal both versions registered zero. No child
started. For browser yields via `setTimeout`, see the timer comparison below.

Use the [poll allocation procedure](#saving-a-wait-in-the-poll-driver)
with the same signal setup and `maxWorkers: 1` for the parent. Median
cumulative allocation over 100,000 calls in three Node 24 processes per
build follows. JSPI returns the number `9999`.

| Driver | Previous bytes | Updated bytes | Host JS growth |
| --- | ---: | ---: | ---: |
| Poll | 412,689,320 | 324,578,456 | 298 bytes |
| Worker parent | 415,125,464 | 329,402,552 | 275 bytes |
| JSPI | 280,636,400 | 189,549,608 | 298 bytes |

Promise counts, Wasm, declarations and child JS matched. All three paired
Node 24 comparisons had lower medians with a caller signal. The previous
JSPI median ranged from 21 to 157 ms across processes, so the magnitude
of the timing change remains uncertain.

### JSPI callback arguments

Each call has its own rest array. Convert the Wasm arguments there and
append the options before invoking the callback. The [mixed input
test](../../tests/compiler/wasm/poll/jspi.test.mjs) checks the position
of an unsigned word between two floats and the trailing lifetime.

Use the [poll allocation procedure](#saving-a-wait-in-the-poll-driver)
with `prior` at `47e3ae631b`, `--wasm-jspi --js` and the numeric result
`9999`. Median cumulative V8 heap allocation over 100,000 calls in three
fresh Node 24 processes per build was as follows, in bytes.

| Reply | Map and spread | Convert in place |
| --- | ---: | ---: |
| Number | 96,866,032 | 80,876,496 |
| Ready Promise | 109,707,152 | 93,084,984 |

Repeat the three-host `--hosts` comparison above. The JSPI driver grew by
105 bytes. Wasm, declarations and Promise counts matched. The time savings
varied, with one slower pair for numbers. Paired medians in ms follow.

| JSPI workload | Previous | Convert in place |
| --- | ---: | ---: |
| 10,000 numbers | 13.150, 8.997, 14.489 | 12.840, 9.276, 13.923 |
| 10,000 ready Promises | 15.947, 14.296, 13.120 | 15.851, 14.075, 13.108 |
| 20 timers | 23.958, 23.200, 25.751 | 23.848, 23.283, 23.726 |

### Synchronous JSPI and poll callbacks

- **JSPI (`prior` `e8929bceee`, `sync` vs `callbacks`, 10,000 calls, 3 paired runs):** [Numeric callbacks](../../lyren/build/web/jspi.md#supply-a-host) yield and check cancellation without registering an abort listener. Number: `13.787, 11.801, 10.939` -> `10.152, 9.428, 9.103` ms (Promises incl. harness: 73,140 -> 20,641); ready Promise control: `17.935, 13.099, 11.078` -> `17.610, 12.828, 11.092` ms (73,140 unchanged). Node 26.8.2 matched counts; JSPI JS +155 bytes; 151-byte Wasm, `.d.ts` and poll unchanged.
- **Poll (`prior` `5558824a34`, `--hosts`, `sync`, 10,000 numeric replies, 3 paired runs):** Primitive replies queue a microtask (preserving [race](../../tests/compiler/wasm/poll/imports.mjs) fairness vs settled Promises; objects/functions still `await`). Poll: `18.676, 85.741, 23.207` -> `18.556, 36.713, 20.038` ms (Promises: 53,138 -> 23,138); Worker parent: `22.090, 22.097, 22.066` -> `22.359, 22.147, 22.239` ms (93,154 -> 63,154; 0.050–0.269 ms slower, 0 children). Ready Promise counts stayed 53,138 / 93,154 (reproduced on Node 26.8.2). Parent JS +375 bytes; Wasm, `.d.ts`, child JS and JSPI unchanged.

### UTF-8 replies

Each poll host keeps one spare buffer per run ([tests](../../tests/compiler/wasm/poll/imports.mjs) cover overlap, shorter writes, empty strings, 16 KiB limit). Replay with `prior` at `9c38a1b54d` using current [text.lyr](../../tests/compiler/wasm/poll/text.lyr) (`src=$PWD/tests/compiler/wasm/poll/text.lyr`), then `bench.mjs --text "$old/loop" "$old/parent"`. Three paired runs (10,000 sync replies alternating `日` and `Ω🍏`; 1st Worker pair had upper quartiles >120 ms; 0 children): Poll `21.422, 21.178, 21.453` -> `21.221, 20.330, 20.188` ms; Worker parent `34.942, 25.430, 24.993` -> `29.103, 23.961, 23.854` ms. Distinct `TextEncoder` buffers fell from 10,000 to 2 on Node 24 and 26; parent JS +649 bytes; Wasm, `.d.ts` and child unchanged.

### Input and reply storage during a pause

Build [text_inputs.lyr](../../tests/compiler/wasm/poll/text_inputs.lyr) in
both poll modes. Return `'𠮷'.repeat(3000)` from `large` and the JS string
length from `count`. Pause `count("x")` on a pending Promise. Track the
12,000-byte input view passed to `TextDecoder.decode` and the destination of
`TextEncoder.encodeInto` with weak references to their buffers. Run Node with
`--expose-gc` and collect on separate turns as in [the retention test](../../tests/compiler/wasm/poll/retention.mjs).

At `9eedd5ad4f` both 16 KiB buffers survived the pause. After applying the
byte capacity rule to decoded strings, only the spare reply buffer remained.
Both were collectible after normal completion or caller cancellation on Node
24.24.0 and 26.8.2. The completed transcript was `value (6000, 1, 1)`.

### Reading large replies and Worker forwarding

- **Cached active request (`prior` `0fbc88af60`, `--text` + binary recipe):** Remembering the selected request until release/reselection cut pending-map `get` calls from 10,270,000 to 30,000 on 10,000 × 1 KiB replies (`text-1k` alternates 1,024 ASCII and 256 `🍏` using [`fuel: 'per-poll'`](../../lyren/build/web/poll.md#long-running-loops); short `text` and 1 MiB binary use default fuel). Paired medians (4th pair text-only; 0 children; parent JS +186 bytes; Wasm/`.d.ts`/child identical; 1st long poll updated IQR 134.828–184.372 ms; short poll ≤0.400 ms slower):
  - Poll 1 KiB / short / binary: `148.220, 123.213, 120.818, 119.243` -> `145.298, 113.671, 112.894, 109.546`; `21.881, 20.402, 20.622, 20.264` -> `21.878, 20.776, 21.022, 20.481`; `19.919, 18.454, 19.764` -> `18.750, 17.159, 18.959` ms.
  - Worker parent 1 KiB / short / binary: `190.858, 158.089, 153.929, 158.532` -> `177.481, 147.398, 143.278, 144.034`; `28.107, 25.110, 24.587, 24.215` -> `27.558, 24.776, 24.159, 24.021`; `28.460, 25.985, 27.058` -> `27.226, 24.084, 25.404` ms.
- **Worker forwarding (`prior` `109e141487`, fresh Node processes in ABBAAB order + 3× binary):** [poll_machine.js](../../lyren/build/web/poll_machine.js) binds the parent callback handler once per instance ([nested run](../../tests/compiler/wasm/poll/rest.mjs) checks parent priority). Worker medians: 1 MiB binary `22.026, 22.517, 23.411` -> `17.753, 18.546, 18.842` (Node 26.8.2: 24.326 -> 19.265); 10k × 1 KiB `143.446, 140.882, 160.292` -> `114.112, 121.845, 124.730`; 10k short `23.961, 23.878, 24.675` -> `23.254, 42.582, 22.979`; 16 scopes (1 child) `30.712, 29.844, 38.477` -> `29.616, 31.594, 31.164`; mutex (3 children) `14.781, 13.930, 14.527` -> `13.794, 15.139, 15.066` ms. Parent and child JS +94 bytes each; poll JS, Wasm and `.d.ts` identical.

### Waiting for replies & overlapping callbacks

- **Direct wait resolution (`prior` `a8f835dfaf`, `--hosts`, `promiseHooks.onInit`):** An untimed empty-queue poll resolves directly on the first callback (direct file reads still wait for their own result). Three paired runs (10,000 ready; 0 children; parent JS +511 bytes; Wasm/`.d.ts`/child identical): Poll `20.808, 19.526, 21.698` -> `19.122, 18.236, 20.408` ms (Promises 73,138 -> 53,138); Worker parent `24.119, 23.333, 24.515` -> `22.378, 22.533, 23.434` ms (113,154 -> 93,154; 20 timers were 0.008–0.507 ms slower).
- **Overlapping batch (`prior` `b6ab5b573a`, `--hosts`, `batch` rows):** [batch.lyr](../../tests/compiler/wasm/poll/batch.lyr) joins 3 microtask-yielding `next_frame` calls × 3,000 groups (output `value 8997`, 9,000 calls, peak 3 in flight, 0 children). Untimed polls take queued replies without another abort listener. Four paired runs (first 3 with JSPI control; both slower in pair 4; counts matched on Node 26.8.2; poll JS +384 bytes, JSPI +321 bytes, Wasm/`.d.ts`/child unchanged): Poll `48.430, 34.964, 25.838, 27.797` -> `50.423, 31.171, 25.784, 28.213` ms (Promises 65,823 -> 58,328); Worker parent `56.723, 27.752, 27.798, 31.003` -> `51.310, 26.796, 26.922, 31.608` ms (101,839 -> 70,344).

### Parent waits before the first Worker

Without a caller signal, the parent can await replies directly until the
first child starts. After that it watches for failure even between jobs.
The [parent tests](../../tests/compiler/wasm/poll/rest.mjs) count abort
listeners before a spawn and terminate an idle Worker while a later
callback is pending.

Repeat the `--hosts` comparison with `prior` at `2efdd1f4c7`. No children
started in these samples (`maxWorkers: 1`). Three Node 24 runs gave the
following paired medians in ms. The third ready Promise pair was slower
on both hosts. Batch and timer samples moved in both directions.

| Worker parent | Previous | Direct wait | Promises before / after |
| --- | ---: | ---: | ---: |
| 10,000 ready Promises | 21.928, 22.205, 42.152 | 19.320, 19.534, 35.044 | 93,154 / 53,154 |
| 10,000 numbers | 21.497, 21.961, 22.164 | 19.508, 19.583, 19.484 | 63,154 / 23,154 |
| 9,000 batched calls | 25.572, 25.906, 26.680 | 25.769, 25.582, 26.343 | 70,344 / 58,344 |
| 20 timers | 22.919, 23.115, 23.435 | 22.999, 22.744, 23.389 | Unmeasured |

Node 26.8.2 matched the Promise counts. Counting abort registrations on
`AbortSignal.prototype` during the ready loop gave 10,000 before and zero
after at Worker limits 0, 1 and 16. With a caller signal both versions
registered 10,000. The parent JS grew by 278 bytes and the other two
drivers by 31 bytes each. Wasm, declarations and child JS matched.

### Creating a callback lifetime on demand

Build [no_calls.lyr](../../tests/compiler/wasm/poll/no_calls.lyr),
[timer.lyr](../../tests/compiler/wasm/poll/timer.lyr) and `heartbeat.lyr`
with `--wasm-poll --js` and again with `--workers` at `c7700664f5` and
with lazy lifetime creation. Use the same Wasm bytes for each pair. Pass
`wait() {}` and `imports: { next_frame(n) { return Number(n < 2) } }`
to every run. Check for `value 42` on the first two and `value 2` on
the third. No run starts a Worker.

Use the [GC trace](#binary-transfers) in a fresh Node 24 process per case.
Warm up with 200 runs and measure 1,000 more between forced collections.
The table shows median cumulative V8 heap allocation in bytes across
three traces per build.

| Guest | Poll before | Poll after | Worker parent before | Worker parent after |
| --- | ---: | ---: | ---: | ---: |
| Immediate | 9,896,040 | 8,618,944 | 19,258,808 | 17,957,808 |
| One timer | 12,468,136 | 11,202,256 | 22,651,816 | 21,517,280 |
| Three callbacks | 20,511,744 | 20,948,960 | 29,649,632 | 29,649,192 |

The first two skip one controller and its abort per run on Node 24 and
26. The [callback control](../../tests/compiler/wasm/poll/rest.mjs) still
shares one lifetime across calls. Its poll allocation rose by about 2%.
Timing 100 runs per sample in 13 alternating pairs after two warmup pairs
gave mixed results. Both parent scripts grew by 104 bytes. Wasm,
declarations and the child script matched.

### Saving a wait in the poll driver

A poll ticket suspends once. Saving the two operands until the Wasm call
returns removes one bound function per suspension in the control path.
The [clock test](../../tests/compiler/wasm/poll/clock.mjs) covers unsigned
seconds and a second wait through both the timer and control imports.

Compare `heartbeat.lyr` with `prior` at `9d46f76f42` using `--hosts` and
just the old poll prefix. The generated JS shrank by 67 bytes. Wasm,
declarations and Promise counts matched. Three paired runs showed no
consistent change in elapsed time for either kind of reply.

For cumulative V8 heap allocation, use the [GC trace](#binary-transfers)
in a fresh Node 24 process per build. Run the heartbeat three times to
warm up. Between forced collections run it ten more times, each with
10,000 calls. Use `next_frame(n) { return Number(n < 9999) }` or its
`async` equivalent, checking the count and `value 9999\n` each time.
Medians of three traces per build in bytes follow.

| Reply | Bound function | Saved operands |
| --- | ---: | ---: |
| Number | 193,711,336 | 185,710,640 |
| Ready Promise | 233,841,968 | 225,843,872 |

### CPU profile of the ready loop

Build `heartbeat.lyr` with `--wasm-poll --js` into a temp `.work` dir with `{"type":"module"}` and run 3 iterations of 10,000 `next_frame` calls (`assert.equal` on `'value 9999\n'` and `calls === 10000`) under `node --cpu-prof --cpu-prof-interval=200 --cpu-prof-name=loop.cpuprofile`. At `f83b340044` (old [B0 emitter](../../lyren/compiler/backends/wasm/README.md#translation-and-checks) with indirect-call dispatch), 12,251 of 12,677 leaf samples (96.6%) ended in Wasm: 4,692 (38.3%) in function 8 (poll dispatcher) and 2,110 (17.2%) in function 2 (operand push). [poll.lyr](../../lyren/cli/poll.lyr) now routes this loop through Coda, removing that dispatcher.

## Binary transfers

[write.lyr](../../tests/compiler/wasm/poll/write.lyr) echoes a byte buffer byte-by-byte across synchronous imports. Binding operands only on suspension and replacing the temporary number array with a growable byte buffer (callbacks still receive exact-sized copies) cut V8 heap churn.

Build both modes in `bdafb9c918` (`old`) and current (`new`) checkouts (`write.lyr`, `--wasm-poll [--workers] --js`, `package.json` with `type: module`), then run [bench_bytes.mjs](../../tests/compiler/wasm/poll/bench_bytes.mjs) (1 MiB in 4096-byte chunks verified after timing; 0 children; fails if Wasm differs):

```bash
bench=tests/compiler/wasm/poll/bench_bytes.mjs
for mode in poll workers; do
  node "$bench" "$old/$mode" "$new/$mode"
  for host in "$old/$mode" "$new/$mode"; do
    node --expose-gc --trace-gc-nvp "$bench" "$host" > "$host.trace"
    awk '/^begin copies/{a=1} /^end copies/{a=0;d=1}
      a{for(i=1;i<=NF;i++) if($i~/^allocated=/){split($i,x,"="); b+=x[2]}}
      END{if(!d||!b) exit 1; printf "%.0f bytes\n", b}' "$host.trace"
  done
done
```

Four paired runs (both updated drivers faster every pair) and cumulative V8 heap allocation across 3 × 8 MiB copies (excluding external buffer storage):

| Mode | Previous medians (ms) | Updated medians (ms) | V8 heap allocated (bytes) |
| --- | ---: | ---: | ---: |
| Poll | 98.273, 50.801, 25.108, 24.647 | 88.480, 31.159, 21.312, 20.662 | 3,211,542,200 -> 48,925,032 |
| Worker parent | 29.435, 32.788, 30.406, 31.021 | 28.057, 28.855, 27.839, 27.361 | 3,215,211,064 -> 79,506,152 |

### Handing off full byte buffers

Repeat the binary comparison with `02b8227210` as the baseline. For a separate
counting run, add `used` to a counter at each `next.set(bytes)` in `growBytes`
and each `bytes.slice(0, used)` in `takeBytes` in the generated parent script.
Include name copies. Exclude the guest byte writes and the JS replies copied
in the other direction. Record `bytes.length` at the last `send` callback.
For the other rows, have `read_chunk` supply arrays of the indicated sizes,
then an empty array. Check every received chunk against its input.

Both hosts gave the same counts on Node 24.24.0 and 26.8.2.

| Input sizes in bytes | Copied before | Copied after | Last scratch size before → after |
| --- | ---: | ---: | ---: |
| 256 × 4,096 | 1,056,240 | 15,824 | 4,096 → 32 |
| 16,384 then three 2s | 32,814 | 16,430 | 32 → 32 |
| 32 × (13,000 then 1) | 940,208 | 31,288 | 32 → 32 |

If an argument fills the expanded buffer, the host hands it to the callback
and reuses its private 32 bytes for the next argument. A partial chunk still
needs an exact-sized copy. Remembering the last long input size across short
import names lets the next 13,000-byte chunk fill its buffer on the first
growth. [Transfer tests](../../tests/compiler/wasm/poll/write.test.mjs) detach
each argument after an await.

Three pairs of Node 24 medians for 1 MiB varied in both directions. Poll took
20.032, 18.737, 26.156 ms before and 19.422, 19.412, 29.389 ms after. Worker
parents took 20.963, 44.268, 42.260 ms before and 20.746, 43.764, 39.405 ms
after. Each parent grew by 111 bytes. Wasm, declarations and child JS matched.

### Copying direct byte replies

Build [write.lyr](../../tests/compiler/wasm/poll/write.lyr) with
`--wasm-poll --js` and again with `--workers`. Compare with `d5d8756762`.
Use the same Wasm per pair and set `maxWorkers: 1` for the Worker parent.
Install the generated module's own `byteChunks(open)` as `read_chunk`.
Supply 8 MiB in one source chunk, then repeat with 256-byte chunks and
`coalesce: true`. Compare each `send` with the corresponding input slice.

Count the bytes passed to `new Uint8Array(view)` during the run, plus the
256-byte inputs to `set` when assembling 4,096-byte batches. Exclude views
over existing buffers, guest memory traffic and outgoing arguments. On
Node 24 and 26 both drivers copied 16 MiB before and 8 MiB at `19995d56a9`,
for both source shapes. Timings for 1 MiB showed no consistent speedup.

Repeat against `394b99da56` with the direct import and with a wrapper
`options => read(options)`. The direct input still costs 8 MiB. A wrapper
with a separate request signal now costs 24 MiB instead of 16 MiB. The
reader keeps the original bytes for replay, the caller gets a copy it can
transfer and the host snapshots the result returned by the wrapper.
The parent JS grew by 382 bytes. Wasm, declarations and child JS matched.

The [regression](../../tests/compiler/wasm/poll/write.test.mjs) transfers
an earlier caller's buffer after a retry starts. Both pending and completed
reads must still deliver 42, followed by 17 on the next pull. Check that
[expired signals](#repeated-deadlines-on-one-read) can still be collected.

## Log output

Replacing the byte-number array with a doubling 64-byte transcript buffer decoded once (including on failure) speeds byte-by-byte logging (+469 bytes per JS file incl. child). Emit `program` from [transcript.mjs](../../tests/compiler/wasm/poll/transcript.mjs), build poll and workers with `prior` at `4112e118f1` and current, and run `bench_bytes.mjs --transcript` (identical Wasm per mode, 1,047,563 UTF-8 bytes verified, 1,025 callbacks, 0 children; 3 paired runs of 13 samples after 2 warmups):

| Mode | Previous medians (ms) | Updated medians (ms) | V8 heap allocated (3 runs, bytes) |
| --- | ---: | ---: | ---: |
| Poll | 19.442, 19.331, 19.139 | 14.598, 14.793, 14.675 | 110,425,048 -> 16,355,424 |
| Worker parent | 21.164, 20.412, 20.595 | 16.423, 16.561, 15.463 | 116,051,776 -> 21,934,280 |

## Workers

Same Worker-enabled Wasm within each row. [scopes.lyr](../../tests/compiler/wasm/poll/scopes.lyr) spawns/awaits 1 increment per scope (1 Worker handles all 16 sequentially; each job copies a snapshot); [workers.lyr](../../tests/compiler/wasm/poll/workers.lyr) runs a local scope then a 4-task scope, both reading `31`:

| Work in one run | Local (`maxWorkers: 0`, ms) | With Workers (ms) | Threads |
| --- | ---: | ---: | ---: |
| 1 scope | 2.855 (2.655–3.104) | 15.030 (14.582–16.581) | 1 |
| 16 scopes | 4.564 (4.446–4.864) | 30.307 (29.585–31.642) | 1 |
| Mutex example | 3.047 (2.882–3.125) | 16.178 (15.866–17.365) | 3 |

Local execution won for these small tasks; compare larger workloads against `maxWorkers: 0` (see [task eligibility and memory](../../lyren/build/web/workers.md#which-tasks-leave-the-parent)).

### Contended parent waits

Build [workers.lyr](../../tests/compiler/wasm/poll/workers.lyr) with
`--wasm-poll --workers --js` at `460bc9aed3` and with the
single abort listener. Use the same Wasm, one Worker, a caller signal and
`fuel: 'per-poll'`. Follow the [contended parent tests](../../tests/compiler/wasm/poll/poll.test.mjs)
to hold the first lock on the parent after spawn. Delay dispatch of the
child snapshot until the last wait. Force a retry in one of two ways.

- For an early release, store 0 just before the real `Atomics.waitAsync`.
  Check for `not-equal` and restore 1 before the guest retries.
- For a parked parent, call `Atomics.notify` immediately after registering
  the wait, keeping the lock held. Check that one waiter woke.

On the final attempt leave the lock free, notify any waiter and finish the
run. Check the mutex example output above and that no waiter remains.
Count abort registrations on the main thread and `PROMISE` init events
with `node:async_hooks` from entry to the first wait to entry to the
1,001st. Node 24.24.0 and 26.8.2 agreed on both counts.

| Path | Listeners before | After | Promise events before | After |
| --- | ---: | ---: | ---: | ---: |
| Early release | 1,000 | 0 | 7,310 | 2,063 |
| Parked | 2,000 | 1,000 | 10,310 | 6,310 |

Time 10,000 retries separately without counting, alternating the two
drivers for 13 pairs after two warmup pairs on Apple M5. The interval
starts after spawn and ends before join. Worker startup can overlap the
forced retries. Application throughput also depends on the work inside
the lock and how often threads contend.

| Node | Path | Previous median ms (IQR) | Current median ms (IQR) |
| --- | --- | ---: | ---: |
| 24 | Early release | 26.193 (25.813–26.914) | 21.056 (20.962–22.140) |
| 24 | Parked | 30.128 (29.870–31.158) | 27.427 (26.606–27.715) |
| 26 | Early release | 25.384 (24.132–25.971) | 20.005 (19.832–21.155) |
| 26 | Parked | 29.470 (27.695–33.873) | 25.284 (24.222–31.643) |

For the timer fallback, compare `7fae72b813` with a direct wait on the
retry timer. Disable `Atomics.waitAsync` on the parent and keep the lock
held for 1,000 one-millisecond ticks. Count between the first and 1,001st
timer registrations, releasing the lock before the last callback. Both
Node versions recorded 2,000 → 1,000 abort registrations and 6,310 → 2,000
Promise events. The timer already handles cancellation and yields a turn.
The requested delay stays at one millisecond.

### Browser yields and lock retries

A browser yield or parent lock retry occupies the current suspension.
Its timer can use the [same listener](#cancellable-replies) as a pending
reply. Guest timers and reads inside stream adapters can overlap the
suspension and still handle cancellation separately.

Repeat the 1,000-tick experiment above with `prior` at `54dfb486d5`. Node
24 and 26 counted one abort registration instead of 1,000 and the same
2,000 Promise events. The listener stays until the run ends. The
[lock test](../../tests/compiler/wasm/poll/compat.test.mjs) cancels the
second retry and checks that the timer is cleared and the lock stays held.

For a browser check, import each generated heartbeat host, pass the Wasm
bytes, a fresh caller signal and `maxWorkers: 0` for the Worker build.
Use `async next_frame(n) { return Number(n < 32) }`. Count abort listener
registrations and zero-delay timers around `run`. Chromium, Firefox and
WebKit each went from three registrations to one, with two timers and
the same final counter of 32. The [JSPI test](../../tests/compiler/wasm/poll/jspi.test.mjs)
disables `setImmediate` to check cancellation during the second yield in
Node. Host JS grew by 378 bytes for poll and JSPI and 391 bytes for the
Worker parent. Wasm, declarations and child JS matched.

### A stream yield during a guest deadline

Use `buildByteRace` from the [stream tests](../../tests/compiler/wasm/poll/stream.test.mjs)
with `--wasm-poll --js` and with `--workers` added. Pass the Wasm bytes,
a caller signal and `maxWorkers: 0` for the Worker build. Let the default
one-second guest timer race the first read. Count `abort` registrations
on `AbortSignal.prototype`, zero-delay timers and outstanding timers.

Feed `byteChunks` 4,096 one-byte chunks with `coalesce: true`. Compared
with `09d92ffd40`, Chromium, Firefox and WebKit went from 18 registrations
to three per run. All kept 15 yields and at most two simultaneous timers.
The reader now wakes its active timer on lifetime abort. If the deadline
wins during the first yield, the next request still gets all 4,096 bytes
once. Aborting the run instead clears both timers and releases the reader.

### Repeated deadlines on one read

The [retention test](../../tests/compiler/wasm/poll/retention.mjs) keeps the
first Promise alive while replacing the cancelled caller 33 times. It
checks the old signals and reasons before supplying any bytes.

```bash
node --test --test-name-pattern='pending Promises and retained' \
  tests/compiler/wasm/poll/compat.test.mjs
```

For a guest comparison, build [read_deadlines.lyr](../../tests/compiler/wasm/poll/read_deadlines.lyr)
with `--wasm-poll --js` and again with `--workers`. It retries 1,000
times on `err 125`, then awaits one plain read.
Use `fuel: 'per-poll'`, a ready Promise for each timer and one stalled
`byteChunks` source. Save weak references to each losing request signal
and its reason. Collect as in the retention test while the final read
is pending. Enqueue one byte, close the stream and check `value ok 1`.

At `5c4f869b86`, Node 24 and 26 kept all 1,000 signals and 1,000 reasons
alive in both poll builds. Replacing the caller of the same pending pull
reduced both counts to zero. Each adapter call still returns its own
Promise, which can remain pending until the source replies.

For the direct import, install `byteChunks(open)` as `read_chunk` in the
same generated module. Use `promiseHooks.onInit` to keep weak references
to Promises from the start of the run until the last read is pending.
Collect before supplying the byte. Repeat with 1, 100 and 1,000 deadlines,
using the same Wasm for the old and new JS at each count. Set
`maxWorkers: 0` for the Worker build.

At `ec64e6daa1`, each additional deadline retained four more Promises.
The direct adapter now sends the result of the pending pull to the latest
request. In Node 24, 100 and 1,000 deadlines both left 14 live Promises
for poll and 16 for the Worker parent. Node 26 counted 13 and 15. The
test checks for fewer live Promises than deadlines because the harness
also creates Promises. A wrapper around the adapter still gets its own
Promise per call and can transform the result or reject it.

### Worker snapshots

Copying only non-zero 4 KiB blocks at spawn (falling back to a full copy when dense; child restores zeros; [compat.test.mjs](../../tests/compiler/wasm/poll/compat.test.mjs) rejects older child scripts) shrinks transfers. Build `scopes.lyr` with `--wasm-poll --workers --js` at `85e82412e5` (`prior`) and current, then run `bench_bytes.mjs --scopes "$n" "$out/old" "$out/new"` for `n` in `1 16 128` (checks 1 Worker and result = `n`; timing includes startup; separate run sums transfer-list buffers excl. metadata/lock table):

| Scopes | Previous (ms) | Updated (ms) | Transfer buffers |
| ---: | ---: | ---: | ---: |
| 1 | 12.763, 12.967, 13.097 | 12.841, 12.960, 12.720 | 1,088 KiB -> 40 KiB |
| 16 | 29.958, 29.703, 29.896 | 27.381, 27.277, 27.092 | 17 MiB -> 640 KiB |
| 128 | 129.642, 127.032, 126.927 | 121.403, 120.189, 121.671 | 136 MiB -> 5 MiB |

1 scope was 0.078 ms slower in pair 1; 16 and 128 improved in every pair and on Node 26.8.2 (same buffer sizes). These tasks use 10 blocks; dense programs still pay the scan. Parent JS +1,330 bytes, child +516; Wasm, `.d.ts` and single-threaded JS identical.

### Clearing a fresh instance

Repeat the snapshot comparison with `bfec4f8ac6` as the old host. The first
sparse restore uses a bulk clear. On the second, the Worker records which
blocks start with module data, before copying the snapshot. Only those
blocks need clearing on reuse. A dense copy already replaces every byte.

To count the writes separately, instrument `Uint32Array.prototype.fill` in a
temporary copy of each generated child as in [the restore test](../../tests/compiler/wasm/poll/compat.test.mjs).
Sum four bytes per word filled with zero during restore across the run.
On Apple M5, Node 24.24.0 and 26.8.2 agreed on the counts for `scopes.lyr`.

| Jobs on one Worker | Bytes transferred | Bytes cleared before | Bytes cleared after |
| ---: | ---: | ---: | ---: |
| 1 | 40 KiB | 1,088 KiB | 1,088 KiB |
| 16 | 640 KiB | 17 MiB | 1,088 KiB |
| 128 | 5 MiB | 136 MiB | 1,088 KiB |

These counts cover explicit writes during restore. They exclude Wasm
instantiation and say nothing about peak resident memory. The 128-job
median fell in two of three Node 24 comparisons and rose in one under
varying machine load. There was no consistent speedup at 1 or 16 jobs.
The parent grew by 442 bytes and the child by 717. Wasm and declarations
were identical.

### Trimming snapshot padding

Compare `1bbf5c52e9` with the range copy using the same
`bench_bytes.mjs --scopes` runs. Also build [workers.lyr](../../tests/compiler/wasm/poll/workers.lyr)
with `--wasm-poll --workers --js` and run it with `maxWorkers: 3`. Check
`value ((31, 2, 3), (31, 5, 6))` and three transfers. Outside timing,
intercept `Worker.prototype.postMessage` as in the [snapshot tests](../../tests/compiler/wasm/poll/compat.test.mjs).
Sum the transfer list sizes. Separately sum the lengths returned by
`node:v8`'s `serialize` for the index array in each snapshot. That estimates
index overhead only. The JavaScript engine controls message encoding.

| Workload | Buffer bytes before | Buffer bytes after | Index bytes before | Index bytes after |
| --- | ---: | ---: | ---: | ---: |
| 3 concurrent children | 86,016 | 4,860 | 99 | 177 |
| 1 scope | 40,960 | 1,180 | 45 | 75 |
| 16 scopes | 655,360 | 21,460 | 720 | 1,200 |
| 128 scopes | 5,242,880 | 172,884 | 5,760 | 9,600 |

Node 24.24.0 and 26.8.2 agreed on all counts on Apple M5. As a dense control,
fill all three 17-page inputs with ones before capture. Both builds copied
3,342,336 bytes with no index array. The parent and child grew by 615 and
513 bytes respectively. Wasm and declarations stayed identical.

The smaller copies reduced transfer volume. Timings were mixed. For 128
scopes on Node 24, three pairs of medians in milliseconds went from
145.590 to 137.841, 123.728 to 126.554 and 132.954 to 134.959. Each median
used 13 runs after two warmups, alternating the order of the two hosts.

### Gaps inside a snapshot

Repeat [the padding comparison](#trimming-snapshot-padding) against
`e434e716ce`. Two live words near opposite ends of a 4 KiB block used to
send everything in between. Scanning 512 bytes at a time skips more of
that gap. Copy up to two intervening words when a separate range would
cost two endpoints. The index column estimates bytes with `v8.serialize`.

| Workload | Buffer bytes before → after | Index bytes before → after |
| --- | ---: | ---: |
| 3 concurrent children | 5,028 → 3,920 | 177 → 217 |
| 1 scope | 1,236 → 888 | 75 → 83 |
| 16 scopes | 22,356 → 16,788 | 1,200 → 1,328 |
| 128 scopes | 180,052 → 135,508 | 9,600 → 10,624 |

Node 24.24.0 and 26.8.2 agreed on the counts. With a live word every
512 bytes across 17 pages, the index grew from 2,168 to 17,287 bytes
while the buffer shrank from 975,936 to 8,704. Dense copies still took
1,114,112 bytes without an index. The parent and child scripts each
grew by 34 bytes. Wasm and declarations matched.

On Apple M5, median time for 128 scopes went from 132.583 to 130.002 ms
on Node 24 and 141.817 to 139.861 ms on Node 26. The interquartile ranges
overlapped. One scope went from 12.710 to 12.722 ms and 12.834 to 13.081 ms
respectively. The repeatable gain is in transfer volume.

### Copying short runs

Compare with `687af0360d`. In a temporary host, expose the two helpers as
in the [restore test](../../tests/compiler/wasm/poll/compat.test.mjs).
Capture and restore a 17-page input with the first 1, 8 or 9 words in
every 512 bytes set to 511. Reuse a zeroed destination and an empty list
of initialized ranges. Check the result against the input after each
batch. Count calls to `Uint32Array.prototype.subarray` outside timing.

For 1 and 8 words the two copies together went from 4,352 views to zero.
At 9 words both made 4,352 views. Replaying the [scope snapshots](#gaps-inside-a-snapshot)
for 128 spawns reduced the count from 2,560 to 1,024 with the same 135,508
payload bytes. Match concurrent jobs by ID since dispatch order can vary.
Parent JS grew by 301 bytes and child JS by 294. Wasm and types matched.

Alternate hosts for 13 pairs of 64 round trips after two warmup pairs.
On a busy Apple M5 the median for eight words went from 758 to 468 µs
on Node 24.24.0 and 974 to 516 µs on 26.8.2. Longer runs had mixed
timings. A trial copying 16 words directly slowed Firefox, so the loop
stops at eight. These measurements exclude transport and Worker startup.

### Sending a large index

Compare with `6c29f7ec67`. Use a fresh `MessageChannel` per batch as in
[scratch.test.mjs](../../tests/compiler/wasm/poll/scratch.test.mjs).
Precompute the endpoints of one live word every 512 bytes. Time 128 sends
through the last message event, including a new payload and any index
packing per send. Check the last payload length and every endpoint.
Alternate hosts for 13 pairs after two warmup pairs.

At 128 ranges the median per message fell from 3.52 to 1.95 µs on
Node 24.24.0 and 3.40 to 1.66 µs on 26.8.2 (Apple M5). At 2,176 ranges,
40.01 became 3.90 µs and 39.02 became 3.08 µs. This isolates delivery
from scanning, restoration and startup. Small lists stay inline. For
16 ranges both versions took 1.4–1.7 µs. Parent JS grew by 416 bytes.

### Sending the compiled module once per Worker

Repeat the [snapshot comparison](#worker-snapshots) with `cef2a692a2` as
the old host. For 128 scopes on one Worker, both versions transferred
180,052 snapshot bytes. The number of messages carrying the module and
shared lock table fell from 128 to one. The table uses shared storage in
both cases. Each Worker now holds these references until it terminates.
The parent and child grew by 60 and 155 bytes. Wasm, declarations and the
single-threaded build matched.

For a separate measure of parent work, wrap `Worker.prototype.postMessage`
as in the [reuse test](../../tests/compiler/wasm/poll/poll.test.mjs).
Time each call with `process.hrtime.bigint()`, excluding the handshake
and first job. Alternate the order of the two builds and the fuel policy
each round. Check the result and wait for the Worker to exit after each run.
After two warmup pairs, each build has 13 × 127 sends. Median duration
per send in microseconds and end-to-end medians from the uninstrumented
benchmark in milliseconds follow.

| Node | Send before (µs) | Send after (µs) | Run before (ms) | Run after (ms) |
| --- | ---: | ---: | ---: | ---: |
| 24 | 4.417 | 3.916 | 125.741 | 121.078 |
| 24 | 4.459 | 3.542 | 141.484 | 144.080 |
| 24 | 9.792 | 7.125 | 136.523 | 145.865 |
| 26 | 7.375 | 6.292 | 125.467 | 119.544 |

The individual sends took less time in all four comparisons. Complete
runs also include startup, snapshot capture and fresh instantiation.
Their times varied in both directions.
