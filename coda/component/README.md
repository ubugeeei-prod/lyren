# Components

[Coda](../README.md) · [Coda graphs](../graph/README.md) · [WebAssembly](../graph/README.md#compile-a-module)

`//coda/component:compile_component` compiles a [WIT](https://component-model.bytecodealliance.org/design/wit.html) world and a [Coda module](../graph/README.md) directly into a Component Model binary with no external adapter. Only functions reachable from the world's exports remain.

```sh
lyr build //coda/component:compile_component --profile release
lyr build //coda/graph:coda_asm --profile release
W=tests/compiler/coda/component/worlds M=tests/compiler/coda/graph/modules
.work/release/coda+graph/coda_asm < "$M/shown.coda" | cat "$W/parts.wit" - |
    .work/release/coda+component/compile_component > .work/parts.wasm
wasm-tools component wit .work/parts.wasm
wasmtime run --invoke 'chosen(1, 5)' .work/parts.wasm
```

The last command prints `10` (reducing 7 module exports and 4 imports to 3 component exports and 0 imports).

## The world

A WIT world precedes the module and declares a versioned package:

```wit
package test:sums@1.0.0;

world sums {
  import host-add: func(a: u32, b: u8) -> u32;
  export twice: func(x: u32) -> u32;
}
```

| World item | Mapping |
| --- | --- |
| `export NAME: func(...)` | Module export `NAME` (`_` for `-`) |
| `import NAME: func(...)` | Module import `wasm "$root" "NAME"` (keeps `-`) |
| `export NAME: async func(...)` | Same, permitted to [wait](#functions-that-wait) |
| `import NAME: async func(...)` | Module import with the form of an [`async` call](#functions-that-wait) |
| `stream<T>`, `future<T>`, `stream`, `future` | The handle of an end, see [streams](#streams-of-the-world) |
| `import wasi:cli/stdin@0.2.N`, `stdout@0.2.N` | `read`, `write`, and `send` stream 1 |
| `import wasi:cli/stderr@0.2.N` | `send` stream 2 |
| `import wasi:cli/exit@0.2.N` | `stop` and `start exit` |
| `import wasi:cli/environment@0.2.N` | Other [start services](#arguments) |
| `import wasi:filesystem/types@0.2.N`, `preopens@0.2.N` | `wasi_filesystem` [file calls](#files-of-wasi-03) |
| `import wasi:sockets/ip-name-lookup@0.2.N` | DNS lookups (with matching clock and socket types) |
| `import wasi:sockets/network@0.2.N`, `instance-network` | [WASI 0.2](#connections-of-wasi-02) network types/access |
| `import wasi:sockets/tcp@0.2.N`, `tcp-create-socket` | WASI 0.2 TCP (with network and clock) |
| `import wasi:sockets/types@0.3.N` | `wasi_sockets` [WASI 0.3 connections](#connections-of-wasi-03) (needs clock) |
| `import wasi:clocks/monotonic-clock@0.2.N` | `wasi_clocks` ([time and random bits](#time-and-random-bits)) |
| `import wasi:random/random@0.2.N` | `wasi_random` |
| `export wasi:cli/run@0.2.N` | Module `main : () -> ()`; succeeds unless trapped/stopped |
| `export wasi:http/handler@0.3.N` | [A handler](#a-handler-of-wasihttp) around the source's `answer`, and no other export |

All WASI interfaces in a world must share one version (`0.2.N` or `0.3.N`); CLI, filesystem, clock, random, and `ip-name-lookup` work in both, while `network`/`instance-network` apply to 0.2 and `types` to 0.3.

Limits: ≤ 16 inputs, ≤ 1 result, ≤ 512 imports, ≤ 512 exports, ≤ 1,024 types with ≤ 4,096 parts, ≤ 64 deep, ≤ 64 KiB of names. Prefixing the world with `front` reserves the first 12 bytes of memory [for the host](#a-memory-for-both). Other WIT constructs (`flags`, resources, `use`, custom interfaces, `/*` comments) are refused.

## Types

`bool`, `char`, `string`, `f32`, `f64`, `s8`–`u64`, `list<T>`, `option<T>`, `result<T, E>` with either part left out, and `tuple<...>`. `record`, `variant`, `enum` and `type NAME = T;` stand between the functions in any order; one that holds itself is refused. [value_types.lyr](value_types.lyr) reads them, and [core_types.lyr](core_types.lyr) has the words of a function per [Canonical ABI][abi]:

- A record has the words of its fields, a variant a tag and the words that its cases share. A word with two types in two cases has the bits of both. A text or a list is an address and a length.
- More than 16 words of inputs are one address, and so is a result of more than one. An import gets that address as its last input.
- Results wrap modulo width; an invalid `char` traps.

In the component a `record`, `variant` or `enum` is an import that equals its definition, since a function that goes out may only have types with a name there. Types of functions that go stay out ([type_section.lyr](type_section.lyr)).

## Functions that take or give memory

The host can only make a function with a memory once the program is there, and the program gets its functions before. So for imports with texts, lists or a result of several words [shims.lyr](shims.lyr) writes a small module with one function for each, which calls an entry of a table, and a second module that fills the table behind the program. Other imports go to the program directly, but for an `async func`, which needs the memory for its result. `cabi_realloc` runs while such an import does, so [library.lyr](../graph/library.lyr) leaves it without the trap for a second call.

## Functions that wait

With `front` and WASI 0.3, or no WASI at all, a world can have functions beside `run` and in its place, and they can use all that a command can: streams, files, connections, clocks. [waits.lyr](waits.lyr) refuses one without `async` that reaches something the host can take its time with (`W11`).

An export gives its result by the import `[task-return]NAME` of `$root` if the module has that. It is lifted `async` with the callback `cabi_callback` then, and returns what the host expects of such a function: 0 at its end, 1 to go on after a turn of others, or 2 and the number of its set above the lowest four bits. So other calls can begin while it waits. Without that import it is lifted without a callback, and the host keeps every other call back until it returns.

An imported `async func` takes its inputs as up to 4 words or as one address, then the address for a result, and gives the state of the call: 2 if it has returned, and else the number of a task above the lowest four bits. `call_wait` and `tcp_next` of [`wasi_sockets`](#connections-of-wasi-03) wait for that task, see [calls.wat](glue/calls.wat). Without another wait the world needs no clock.

## Streams of the world

With `front`, a function can take and give `stream` and `future`. The module has no function of the host for them. It lends the ring of a channel, a block with its state, its first item, its room and its end in four words, two words for senders and the items behind them, as [channels.lyr](../../lyren/coda/channels.lyr) has them:

| `wasi_sockets` import | Type | Semantics |
| --- | --- | --- |
| `pipe_take` | `(HANDLE, KIND, BLOCK, STRIDE, UNITS) -> ()` | The host fills the ring from that stream |
| `pipe_give` | `(KIND, BLOCK, STRIDE, UNITS) -> i32` | A new stream of what comes into the ring, and its handle for another component |
| `pipe_turn` | `(WHICH) -> i32` | `0` moves what can go on: `0` if nothing did, `1` if something did, and else a block that nobody has any more, with UNITS in its second word. `1` asks whether any stream is left |

`world source` only has streams, and KIND is the number of one in the order of that text. The world can have a future in its place, whose end comes behind its item. [pipes.lyr](pipes.lyr) makes the functions of the host for each kind and a table of them, and [pipes.wat](glue/pipes.wat) calls that. A read whose items hold texts or lists needs `cabi_realloc`, so it comes into the table once the program is there.

An export with such a result goes on behind it, so it needs `[task-return]NAME`. Its streams need no clock.

## Strings

A text is `(addr, len)` UTF-8 bytes in the memory of the module:
- For what comes in, the host allocates via module export `cabi_realloc : (i32, i32, i32, i32) -> i32` (required when an input of an export or the result of an import has a text or a list, or the inputs of an export have more than 16 words).
- String results return the address of a `(addr, len)` pair; the host validates UTF-8.
- If present, the host calls `cabi_post_NAME` with the return pointer to reclaim call memory.

`cabi_*` exports are host-only and omitted unless needed; world exports cannot begin with `cabi-`.

## The world of the source

An optional leading `world source` records source-level types (distinguishing `u32`, `s32`, `bool`, etc. behind `i32`):

```wit
world source {
  import tick: func(a: u32) -> u32;
  export add: func(a: u32, b: u32) -> u32;
  export far: func(a: record { x: u32, y: u32 }) -> enum { near, far-off };
}
```

Here a `record`, `variant` or `enum` has no name and stands where the type is. The following world may only export matching functions with identical types, and import those of the source with theirs. Names of parameters and of types may differ, and the fields of an input that is a record or a tuple can be inputs of their own, as in `far: func(x: u32, y: u32)`, which has the same words. [`next_coda`](../../lyren/coda/README.md#world-mode) generates this for [`lyr build --world`](../../lyren/build/commands.md#components); mismatches fail before reading the module.

## What stays

[live.lyr](live.lyr) prunes unreachable code and unused host interfaces:

| Component part | Retained if |
| --- | --- |
| Function | Reachable from a world export via call or reference |
| `cabi_realloc` / `cabi_post_NAME` | Something [comes in through the memory](#strings) / world exports `NAME` and retained code uses memory |
| Import | Called by a retained function (world may offer extras) |
| Memory and all [start data](../graph/data.md) | Retained code loads, stores, copies, fills, or runs atomics (all-or-nothing) |
| [Reference](../graph/references.md) table/signatures | Retained code forms or calls a reference |
| [Library room rules](../graph/imports.md#in-webassembly) | Retained code reads `room` |
| `wasi:io/streams`, `error` (or `wasi:cli/types` in 0.3) | Program reads or writes |
| `wasi:cli/stdin` / `stdout` / `stderr` | Reads / writes or sends to 1, unknown, or unowned stream / sends to 2 or unknown |
| `wasi:cli/exit` / `environment` | Stops / calls argument or env services |
| `wasi:filesystem/types` / `preopens` | Calls `wasi_filesystem` (only called methods/types kept) / queries preopens |
| `wasi:clocks/monotonic-clock` / `wasi:io/poll` (0.2) / `wasi:random/random` | Queries time or sleeps / sleeps in 0.2 / queries random bits |

Internal module exports use numeric names; memory follows; internal glue imports use `r`/`w` (`read`/`write` from `e`), `p`/`f` (`send` halves), `x` (`stop`), and `n`/`s`/`b` (arguments). Glue `write` stores a single byte so upper bits are ignored. Unreachable functions never change output bytes ([component test suite](../../tests/compiler/coda/component/README.md)); they are still verified, but only retained functions require compiler support (e.g., `spawn`/`join`/`wait`/`wake` in retained code yield `unsupported instruction`).

Whole-program sizes on 2026-12-28 (`wasm-tools 1.264.0`, Wasmtime 52 adapter requesting 8 interfaces):

| Program | `wasi` + adapter | `compile_wasi` + adapter | `compile_component` | Interfaces |
| --- | ---: | ---: | ---: | ---: |
| [example.lyr](../../lyren/compiler/examples/example.lyr) (prints a line) | 26,450 | 18,501 | 837 | 3 |
| `Hello, sample!` (`lyr new --template s0`) | 27,246 | 18,613 | 908 | 3 |
| `//coda/graph:verify` | – | 170,313 | 122,136 | 4 |

Stripping names (`wasm-tools strip -a`) yields 16,708 / 10,061 / 837 bytes for row 1. Without [short-program passes](../graph/webassembly.md#a-program-that-stays-short) and [shorter instructions](../graph/webassembly.md#shorter-instructions), `verify` is 220,508 bytes (adapter bounds-checks accesses: [webassembly.md](../graph/webassembly.md#what-a-host-needs-in-the-memory)).

## Streams

Core glue modules live as WAT in [glue](glue) and bytes in [glue.lyr](glue.lyr), verified against assembled sections by [wasi_tests.lyr](../../.x/wasi_tests.lyr). Single-literal modules stream directly via [part.lyr](part.lyr); composite/specialized ones buffer. In WASI 0.2:
- `read` fetches up to 4,096 bytes and serves them one-by-one (sticky EOF `-1`; stream error traps).
- `write` flushes each byte immediately so traps lose no output.
- `send` copies up to 4,096 bytes through a private 1-page exchange and flushes (`-9` for streams other than 1/2; `-32`/`-5` on closed/failed).
- `stop` reports only zero vs non-zero status.

### Streams of WASI 0.3

Program-facing `read`/`write`/`send` keep identical semantics over Component Model streams and futures:
- [settle.wat](glue/settle.wat) blocks synchronously on pending stream events (no callback lifting, preventing concurrent re-entry into single-threaded module memory).
- [pour.wat](glue/pour.wat) keeps one input stream until EOF, then checks its future (trapping after prior bytes).
- [sink.wat](glue/sink.wat) opens one stream per `send`, reading its future on close.
- `stop` uses `exit-with-code` (lowest 8 status bits).
- `run` is `async`; [waits.lyr](waits.lyr) rejects non-`async` world exports that reach `read`, `write`, or `send`.

## A memory for both

With `front`, the program leaves bytes `0..11` to the host (`next_coda` manages its own buffers), avoiding the exchange page. When `run` is the sole export and neither `read` nor `write` is used, [inner.lyr](inner.lyr) merges glue and module (keeping memory in a tiny separate module so the host sees it first):
- **WASI 0.2:** `run` acquires needed stdout/stderr/stdin handles and calls `main`; `send` flushes up to 4,096 bytes directly (`-1` on failure); `fd_read` (WASI Preview 1) is the sole extra import besides [arguments](#arguments), [time/random](#time-and-random-bits), [files](#files-of-wasi-02), and [connections](#connections-of-wasi-03) (`0` = EOF, `1` = failure).
- **WASI 0.3:** Uses [WASI 0.3 stream glue](#streams-of-wasi-03) over the same 12 bytes.
- Size of [front.coda](../../tests/compiler/coda/graph/modules/front.coda) (6 bytes output): 734 bytes (`front`, 0.2), 1,028 bytes (no `front`), 938 bytes (`front`, 0.3).

## Files of WASI 0.2

[sync_files.lyr](sync_files.lyr) shares the [`wasi_filesystem` API](file_calls.lyr) and first page with [0.3](#files-of-wasi-03) (requires `types` and, for preopens, `preopens`; mkdir-only commands import no streams):
- [sync_glue.lyr](sync_glue.lyr) translates errors/file kinds; [sync_stat.wat](glue/sync_stat.wat) adjusts field offsets for the smaller type tag (unknown → `other`); [sync_hash.wat](glue/sync_hash.wat) leaves the hash in its place and translates only the error.
- [sync_fetch.wat](glue/sync_fetch.wat) reads into destination via byte 4 (preserving short final reads); [sync_store.wat](glue/sync_store.wat) flushes up to 4,096 bytes per stream and drops error resources on failure.
- [sync_list.wat](glue/sync_list.wat) holds iterators until `descriptor_end`: open errors return in word 2; later errors queue per iterator in bytes `1,152..2,047` (> 112 pending traps).
- Sizes in [files_2.wit](../../tests/compiler/coda/component/worlds/files_2.wit): [files.coda](../../tests/compiler/coda/graph/modules/files.coda) 4,054 bytes; [folders.coda](../../tests/compiler/coda/graph/modules/folders.coda) 1,280 bytes.

## Files of WASI 0.3

`front` programs import `wasi_filesystem` ([file_calls.lyr](file_calls.lyr), component-only):
- `get_directories`, `descriptor_open_at`, `descriptor_stat_at`, and 9 other Canonical ABI calls use an out-pointer, blocking until done. A path is an `(addr, len)` pair.
- `descriptor_metadata_hash_at` takes the same inputs as `descriptor_stat_at` and returns the lower and upper 64-bit halves at bytes 8 and 16 on success. It needs no stream adapter. [marks.coda](../../tests/compiler/coda/graph/modules/marks.coda), which compares two of them, has 1,525 bytes (0.3) / 1,424 bytes (0.2).
- `descriptor_read`/`descriptor_write` take `(handle, i64 offset, addr, len)` (`offset < 0` appends) via per-call streams ([fetch.wat](glue/fetch.wat), [store.wat](glue/store.wat)); on `0`, byte `1,024` flags error and word `1,028` gives the code.
- `descriptor_next` writes an entry at `1,024`; `descriptor_end` reports stream end ([list.wat](glue/list.wat)); `descriptor_drop` frees handles.
- Returned names ring-buffer in bytes `2,048..65,535` ([rooms.wat](glue/rooms.wat); longer traps; preopen names stay pinned), reserving `1,024..65,535` plus `0..11`.
- Sizes: [files.coda](../../tests/compiler/coda/graph/modules/files.coda) 3,751 bytes; [folders.coda](../../tests/compiler/coda/graph/modules/folders.coda) 1,384 bytes.

## Connections of WASI 0.2

[sync_net.lyr](sync_net.lyr) shares the [0.3 core API](#connections-of-wasi-03). [sync_tcp.wat](glue/sync_tcp.wat) completes bind+listen before returning a port.
Connect, accept, read and write may return `-11`. A write takes only what
`check-write` permits. After `flush`, the adapter saves the count until the
stream accepts another write so the peer can read while the last write
drains. With one writer, a retry returns the saved count once. Cancellation
discards it. With concurrent writers, each must call `tcp_wait(N, 3)`
immediately after `tcp_send` returns `-11`, before another writer runs.
If the count is zero, retry the send when writable. Otherwise keep the
count with that task and retry only `tcp_wait(N, 4)` until it returns
zero or an error other than `-11`. Both paths wait on event kind `1`.
When the command imports DNS, [sync_lookup.wat](glue/sync_lookup.wat)
checks the word at offset 12 of every event. Keep that word zero in both
socket events, including while a [flush is pending](../../tests/compiler/wasm/command/writers.mjs).
[sync_bytes.wat](glue/sync_bytes.wat) uses bytes `0..11` and reads into caller memory.

[sync_poll.wat](glue/sync_poll.wat) keeps one pollable per waiting socket end
or [lookup](glue/sync_lookup.wat). A deadline below 2^61 adds a timer at
the end of the list. Zero requests a nonblocking poll. A ready event
[wins a tie with the timer](../../tests/compiler/wasm/command/timers.mjs)
even if the host lists the timer first. The first `tcp_wait` after a wake
answers `0`. Cancellation drops the pollable before the stream.

A poll takes at most 16,384 entries including the timer. Lookups collect
up to 32 addresses in host order. Each socket or lookup uses 1 KiB of
[private storage](glue/lookup_room.wat). See the
[socket world](../../tests/compiler/coda/component/worlds/talks_2.wit) and
[lookup world](../../tests/compiler/coda/component/worlds/lookup_2.wit).

## Connections of WASI 0.3

`front` programs import non-blocking `wasi_sockets` calls returning negative Linux errnos (`-11` = `EAGAIN`, `-13` without `-S inherit-network` in Wasmtime):

| Import | Type | Action |
| --- | --- | --- |
| `tcp_listen` / `tcp_connect` | `(PORT, HOST) -> N` | Bind/listen (port `0` = ephemeral) or start connect; IPv4 `HOST` has octet 0 in low byte |
| `tcp_ipv6` | `(KIND, PORT, A, B, C, D) -> N` | Listen (`0`) or connect (`1`); `A`–`D` each pack two IPv6 groups (earlier in low 16 bits); flow/scope 0 |
| `tcp_port` / `tcp_accept` / `tcp_connected` | `(N) -> i32` | Bound port / accept next connection / return `N` once connected (errors close) |
| `tcp_receive`, `tcp_send` | `(N, PLACE, COUNT) -> i32` | Bytes transferred (`0` = peer EOF) |
| `tcp_close` | `(N) -> ()` | Close listener or connection |
| `tcp_wait` / `tcp_forget` | `(N, WHICH) -> i32` / `()` | Register (`0` = retry now) or cancel event (`WHICH`: `0` read/accept, `1` write, `2` connect; forgetting drops pending connect) |
| `tcp_wait` | `(N, 3)` / `(N, 4)` → `i32` | Take a pending count / check its flush on [0.2](#connections-of-wasi-02). Both return zero on 0.3, where sends report accepted bytes directly. |
| `tcp_next` | `(i64) -> i32` | Wait for next event or [clock](#time-and-random-bits) deadline (`0` = poll only) |
| `input_receive` | `(PLACE, COUNT) -> i32` | [Bytes of the standard input](#the-input-beside-other-waits) that have come (`0` = end); never waits |
| `input_wait` | `(WHICH) -> i32` | `0` registers as `tcp_wait`, `1` forgets, `2` waits for the input alone |
| `file_flow` | `(FILE) -> N` | [A read of an open file](#files-beside-other-waits) from its start |
| `file_receive` | `(N, PLACE, COUNT) -> i32` | Bytes of it that have come (`0` = end, `-11` = none yet, `-256 - code` = an `error-code` of 0.3); never waits |
| `file_wait` / `file_end` | `(N) -> i32` / `()` | Register as `tcp_wait` (`0` = retry now) / end the read, also while it is pending |
| `call_wait` | `(TASK, WHICH) -> i32` | For a [call of the world](#functions-that-wait): `0` registers, `1` asks whether it goes on, `2` gives it up (`1` = its result came). From `3` on for the [calls of an export](glue/calls.wat): its begin, its waits, the events of its callback and its end |

With `ip-name-lookup`, `resolve(N, OP) -> i32` runs a state machine: `resolve(0, 0)` allocates `N`; `OP` feeds ≤ 254 name bytes; `256` starts lookup (returns `tcp_next` event or `0` if done); `257` returns count or negative error; `260+` reads 18 bytes/address (tag `0`=IPv4/`1`=IPv6, octets or LE pairs from byte 2); `258` cancels; `259` finishes ([lookup.wat](glue/lookup.wat), [resolve.coda](../../tests/compiler/coda/graph/modules/resolve.coda)).

[events.wat](glue/events.wat) has the one waitable set and `tcp_next`. [talk.wat](glue/talk.wat) has the connections, [lookup.wat](glue/lookup.wat) the names and [hear.wat](glue/hear.wat) the input, and a component contains and imports only what its program calls. They share the private memory of [notes.wat](glue/notes.wat). [talk.wat](glue/talk.wat) streams payloads directly from/to program memory (included as a whole once any function for connections is called; used by [talk.coda](../../tests/compiler/coda/graph/modules/talk.coda) and [ipv6.lyr](../../tests/compiler/wasm/commands/ipv6.lyr)).

## The input beside other waits

`input_receive` and `input_wait` give the standard input to a program whose tasks wait for it beside connections, names and times, all in `tcp_next`. The world needs `stdin` and the clock, and no `wasi:sockets`. Such a program must not call `fd_read` as well, since that opens a second stream.

- **WASI 0.3**: [hear.wat](glue/hear.wat) lets the host read up to 32,768 bytes ahead into the memory of `notes.wat` and copies them to the program (`multi-memory`). The read stays pending until bytes come, so a task that gives up cancels nothing and loses nothing.
  A read of 0 bytes, which `tcp_wait` uses for a connection, is no wait here: Wasmtime 52 completes it at once for the standard input, whether or not there is any, and the program would spin through its rounds. A read of 1 byte or more does stay pending, but into the program's own memory it would have to be cancelled with its task, and bytes that come at that moment would be lost.
- **WASI 0.2**: [sync_hear.wat](glue/sync_hear.wat) subscribes to `get-stdin` in the list of `sync_poll.wat` and reads without waiting, through `sync_bytes.wat` beside connections and else through [sync_take.wat](glue/sync_take.wat).

[hears.coda](../../tests/compiler/coda/graph/modules/hears.coda) waits for two bytes that way: 2,122 bytes as a component of WASI 0.3 and 2,580 of WASI 0.2.

## Files beside other waits

`file_flow`, `file_receive`, `file_wait` and `file_end` read a file for a program whose tasks go on meanwhile, in `tcp_next` with all other waits. Each read has a stream of its own, so two tasks can read one file. The world needs `wasi:filesystem/types` and the clock. `file_end` comes before the descriptor is closed.

- **WASI 0.3**: [flow.wat](glue/flow.wat) keeps one stream of `read-via-stream` open. Its pending read joins the set of `events.wat` and fills a page of 65,536 bytes in a second memory ([lookup_room.wat](glue/lookup_room.wat)). The program may free its own memory at any time, so the host never writes there. Behind the last byte the future of the stream is read, also without a wait in place, and only its answer makes an end or an error. `file_end` cancels what is pending and only then gives the page back. At most 1,023 reads can be open at once.
- **WASI 0.2**: [sync_flow.wat](glue/sync_flow.wat) subscribes to the `input-stream` of the file in the list of `sync_poll.wat` and then reads without waiting, directly into the program. A stream that fails on the way gives `io`, whatever the reason was.

[flowing.coda](../../tests/compiler/coda/graph/modules/flowing.coda) opens a folder that way, whose error has to come: 3,457 bytes as a component of WASI 0.3 and 3,798 of WASI 0.2. Wasmtime 52 opens a pipe as a file and then cannot read it (`invalid-seek`), so a slow file needs another host: [slow_files_3.wat](../../.x/wasi/slow_files_3.wat) and [slow_files_2.wat](../../.x/wasi/slow_files_2.wat) stand in front of a command and make each file out of the standard input.

## A handler of `wasi:http`

With `export wasi:http/handler@0.3.N` the module gives one function, which `world source` has as `answer: func(a: u32, b: u32, c: string, d: string, e: string) -> string` ([env.std.http.handler](../../lyren/std/http/handler.lyr) says what the texts hold). It imports nothing and never waits. [handler.lyr](handler.lyr) writes the component in place of `outer.lyr`. Only the program and the last number of the version differ between two of them, so all other sections are literals: those of [handler_frame.wat](glue/handler_frame.wat), and [handler.wat](glue/handler.wat) in [handler_glue.lyr](handler_glue.lyr). Change the text first and then the literal. The [WASI checks](../../.x/world_tests.lyr) compare each section.

- **Turns**: `handle` is lifted `async` with a callback. Each read of the request and write of the reply that has to wait returns to the host with a waitable set, so up to 16 requests of Wasmtime share an instance and none waits for the client of another. An `async` lift that waited in place would stop them all.
- **Two memories** (`multi-memory`): the program's own is cleared by `cabi_post_answer` after each step and holds nothing while a request waits. Head, body and reply lie in pages of a second one, which a byte per page marks as taken; it grows with the requests at work and traps only if the host gives no more.
- **Limits**: the body ends at 65,537 bytes, one more than the program takes. Head and body are checked for UTF-8 here, since a text of the program has to be one. The second number tells the program what was wrong, and the text is empty then.
- **Cancellation**: a caller that gives up is answered as any other.

## Time and random bits

`front` programs can import three scalar host calls ([figures.lyr](figures.lyr), component-only):

| Import | Type | Host function |
| --- | --- | --- |
| `wasi_clocks`, `monotonic_clock_now` | `() -> i64` | `wasi:clocks/monotonic-clock.now` (monotonic ns) |
| `wasi_random`, `get_random_u64` | `() -> i64` | `wasi:random/random.get-random-u64` |
| `wasi_clocks`, `monotonic_clock_wait_until` | `(i64) -> ()` | Sleep until deadline ns (past deadlines return immediately) |

The first two bind directly in both WASI versions; `wait_until` calls `async` `wait-until` in 0.3 and wraps `subscribe-instant` + `wasi:io/poll` via [rest.wat](glue/rest.wat) in 0.2. Sizes: [figures.coda](../../tests/compiler/coda/graph/modules/figures.coda) 1,743 B (0.2) / 1,679 B (0.3); [wait.coda](../../tests/compiler/coda/graph/modules/wait.coda) 697 B / 568 B.

## Arguments

Modules read CLI arguments via [start services](../graph/imports.md#services-of-the-process) (`argc`, `arg_size`, `arg_copy`) with standard traps:
- First query loads arguments into a private [shelf](glue/shelf.wat) (grows up to 64 MiB; larger traps). [arguments.wat](glue/arguments.wat) serves counts, lengths, and bytes; `arg_copy` checks length before copying ([services.lyr](../graph/services.lyr)). `start exit` passes lowest 8 bits via `stop` (full 8 bits preserved in 0.3).
- Environment variables import `wasi_environment variable (i32, i32) -> i32` ([variables.wat](glue/variables.wat)) backed by a separate 64 MiB shelf loaded lazily from `get-environment`: `(-1, _)` returns pair count; `(2*i, -1/off)` reads name length/byte and `(2*i+1, -1/off)` reads value length/byte (out-of-bounds traps; omitted if unused).

## Calls

Instances persist across host calls: each call resets `room`, traps end the instance, memory persists, and `spend` shares one budget across calls (`lyr build` omits `spend` so hosts enforce limits; `next_coda` frees per-call memory in `cabi_post_NAME`).

## Refusals

Prints one line and exits with status `1` (`N` = byte offset from start of world):

| Line | Reason |
| --- | --- |
| `W1@N` | Unexpected token or syntax |
| `W2@N` | Invalid kebab-case lowercase-leading name or length > 96 |
| `W3@N` | Unsupported WIT type, one without a definition or one that holds itself |
| `W4@N` | Duplicate name/interface, or export starting with `cabi-` |
| `W5@N` | Unversioned package, unknown interface/version, mixed WASI 0.2/0.3 versions, or an export beside `wasi:http/handler` |
| `W6@N` | Too many functions, inputs, types, or name bytes |
| `W7@NAME` | Export missing from module or `world source`, or its result with streams from the imports of the module |
| `W8@NAME` | Signature mismatch with the module or `world source`, or import takes range/hidden length |
| `W9@NAME` | Module imports function absent from world (`read`/`write`/`send`/`stop`/`arguments`, or specific `wasi_*` name) |
| `W10@NAME` | A function through the memory on a module without one |
| `W11@NAME` | Export reaches something that can wait without `async func` |
| `P...`, `G...` | Invalid [module](../graph/README.md) (`N` counts from start of world) |
| `unsupported size` | [Module work](../graph/README.md#refusals) + 1 per 200 start-data bytes > 780,000, or retained size exceeds [`compile`](../graph/README.md#compile-a-module) |
| Other `unsupported ...` | Same as [`compile`](../graph/README.md#compile-a-module) on retained code |

## Files

| File(s) | Contents |
| --- | --- |
| [component_main.lyr](component_main.lyr), [room.lyr](room.lyr), [world.lyr](world.lyr), [scan.lyr](scan.lyr) | CLI entry, world storage, WIT lexer/parser |
| [value_types.lyr](value_types.lyr), [core_types.lyr](core_types.lyr), [type_section.lyr](type_section.lyr), [shims.lyr](shims.lyr), [own_calls.lyr](own_calls.lyr), [pipes.lyr](pipes.lyr) | Types of a world, their words, their section, imports with memory, what a module imports of the world, and its streams |
| [live.lyr](live.lyr), [waits.lyr](waits.lyr) | Reachability/world checks and WASI 0.3 `async` validation |
| [outer.lyr](outer.lyr), [part.lyr](part.lyr), [inner.lyr](inner.lyr) | Component wrapper sections, section writer, `front` shared-memory module |
| [handler.lyr](handler.lyr), [handler_glue.lyr](handler_glue.lyr), [answers.lyr](answers.lyr) | Everything around a program for `wasi:http/handler` |
| [wasi.lyr](wasi.lyr), [glue.lyr](glue.lyr), [flows.lyr](flows.lyr) | WASI 0.2/0.3 stream/exit interfaces and glue modules |
| [files.lyr](files.lyr), [file_calls.lyr](file_calls.lyr), [sync_files.lyr](sync_files.lyr), [sync_glue.lyr](sync_glue.lyr) | WASI 0.3/0.2 filesystem bindings and adapters |
| [sockets.lyr](sockets.lyr), [sync_net.lyr](sync_net.lyr), [interface_types.lyr](interface_types.lyr) | WASI 0.3/0.2 TCP/lookup glue and shared interface types |
| [figures.lyr](figures.lyr), [environment.lyr](environment.lyr) | Clocks/random and argument/environment glue |

[abi]: https://github.com/WebAssembly/component-model/blob/main/design/mvp/CanonicalABI.md
