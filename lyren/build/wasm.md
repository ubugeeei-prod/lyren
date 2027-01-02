# WebAssembly targets

[Workspace configuration](README.md)

## Choose an interface

| Caller | Build option | What the caller uses |
| --- | --- | --- |
| Synchronous JS caller | [`--wasm-core --js`](web/core.md#use-the-generated-module) | `await instantiate()` and the methods in `Core` |
| Async JS caller | [`--wasm-poll --js`](web/poll.md) or [`--wasm-jspi --js`](web/jspi.md) | The ES module's `run` and the callbacks in its `.d.ts` |
| Custom host | [`--wasm-core`](web/core.md) or [`--wasm-poll`](web/poll.md#generate-wasm-and-drive-it-yourself) | Raw Wasm exports and optional `--types` declarations from the same build |
| Separately built component consumer | [`--world WIT`](commands.md#components) | The exports of an explicitly versioned WIT world |

Ship generated JS, declarations, any Worker script and Wasm together.
The JS API hides the calling convention. You can
[reuse an async host](web/poll.md#reuse-a-generated-host) when the runtime
mode, callback signatures and any JSPI result type match.
A custom host depends on the experimental ABI of a particular build.
Regenerate its bindings and test the host when rebuilding.
For a separately versioned interface, check the
[types supported by the component builder](commands.md#components) first.
See the [WebAssembly profiles in the specification](../.x/spec/35-abi.md#webassembly).

Use [`lyr build --wasm-core`](web/core.md) when your application owns the
loop. Instantiate the module once and call public functions synchronously.
With `--js`, pass slices as arrays and read tuples and records in source order.
Use [`withSlice`](web/core.md#reuse-a-numeric-slice) to reuse numeric inputs.
In a custom host, call `host_buffer()` for the offset and length in the exported memory.
Use [`--host-buffer BYTES`](web/core.md#choose-a-buffer-size) to change the 1 MiB default.
Add [`--import-memory`](web/core.md#supply-memory-at-instantiation) to
supply a `WebAssembly.Memory` at instantiation.
Add [`--abi`](web/core.md#read-the-source-field-map) to locate fields in memory
and read a fallible function's results in source order. The version in
the JSON identifies the map format only. Compare `buildId` with the
[`lyren.build` custom section](web/core.md#compatibility) before calling.

Use [`lyr build --wasm-poll`](web/poll.md) for async programs
in Lyren. It emits a core module, optionally with JavaScript and
TypeScript declarations. Add [`--workers`](web/workers.md) for parallel
tasks and Atomics-backed locks.
For a single loop that waits for numeric callbacks on the Wasm stack,
see [`--wasm-jspi`](web/jspi.md).

## WebAssembly profiles

Run lyr build //app:main --profile wasip1 in a new project. All four
profiles use the .wasm suffix. Select one by its name in .config.lyr.
A target in Lyren takes [another way](#lyren), and
the rest of this section is about S0.

| Name | Output | Required host |
| --- | --- | --- |
| wasm1 | Core MVP module | env.read, env.write |
| wasip1 | Command module, _start and memory | wasi_snapshot_preview1 |
| wasip2 | Component exporting wasi:cli/run@0.2.x | Preview 2 adapter and WIT inspector, or neither with `optimize` |
| wasip3 | Component exporting wasi:cli/run@0.3.x | Preview 3 adapter and WIT inspector, or neither with `optimize` |

A `wasip1` profile with `optimize := true` lowers through Coda (`lift`,
`optimize` and `compile_wasi`) and falls back to the plain `wasi` lowerer
if Coda refuses the image. A module of the first kind takes about a tenth of the
bytes, and its passes keep it [as short as they can](../../coda/graph/webassembly.md#a-program-that-stays-short)
without making it slower. Three things differ from the plain one:

- It counts no steps. A program that does not end runs until its host stops it,
  for example with the fuel or the timeout of Wasmtime.
- It does not count how deep its calls nest. The engine checks its own stack and traps. Only a
  program that asks for `slack` counts, so that it can end in its own way.
- Its memory does not grow, so an adapter for components has no room in it. Use a `wasip2`
  or `wasip3` profile with `optimize`, which needs none, or give `compile_wasi` the line
  `adapter` in front of the module.

A `wasip2` or `wasip3` profile with `optimize := true` needs no adapter and no task.
[`compile_component`](../../coda/component/README.md) makes the component, which
asks its host only for the streams that the program uses. If Coda refuses the
image, the build prints `Plain` with the reason and goes the way of a profile
without `optimize`, which needs the tasks below.

~~~lyren
let small := profile (name := "small", backend := wasip3 (), optimize := true)
~~~

These profiles make commands. A component with functions for other programs comes from
[`lyr build --world`](commands.md#components), which needs Lyren. So does one that
answers HTTP requests: a program that calls `http.serve` is a command with its own port in
each of these profiles, and a world that exports `wasi:http/handler` makes [a component for
`wasmtime serve`](../std/http.md#behind-a-host-of-wasi) of the same `app`.

### Lyren

Native and WASI commands use the same [splice expansion](../cli/spliced.lyr).
The driver checks the expanded tree before lowering it. If expansion or direct
lowering of that tree fails, the driver retries the original checked program.
The [staged command](../../tests/compiler/wasm/commands/spliced.lyr) uses a local
`comptime` value twice. The [test](../../.x/command_tests.lyr) expects
`42` from all three WASI profiles, the host and the reference evaluator.

A target whose source is in [Lyren](commands.md) builds with a `wasip1`, a `wasip2`
and a `wasip3` profile. No task, no adapter and no other tool is needed for any, and
`optimize` changes nothing, for there is only one way. [`next_coda`](../coda/README.md) lowers the
program itself if it can, and the line of the build ends in `through Coda` then. Any other
program goes through the [generator](../generate/program.md) and the
[lifter](../../coda/lift/README.md), and its line ends in `through the generator`.
[webassembly.lyr](../cli/webassembly.lyr) joins the
filters. The other profiles for WebAssembly refuse such a target.

| | |
| --- | --- |
| Memory | 64 MiB for a program that allocates, all from the start, and 32 MiB if it goes through the generator. One for the host has more, so `oom` comes earlier here |
| Streams | The three of the process. A component imports only those that the program uses. A read that fails is a failure of the program, as on the host |
| Status | That of `main` with `wasip1` and `wasip3`. A component of WASI 0.2 can only tell success from failure, so each status above 0 is 1 |
| Arguments | Those that the host passes, up to 64 MiB of them in a component. A module has 8 MiB for them and for a copy of each one that it asks for |
| Environment | `variable` of [`env.std.host`](../std/host.md) on all three profiles. Preview 1 needs the names, values, separators, terminators and four bytes per entry to fit in 64 KiB. Components read the [host's list](../../coda/component/README.md#arguments) on first use |
| [Files](#files) | All three profiles, in folders opened by the host |
| Time and random bytes | `now` of [`env.std.host`](../std/host.md) reads a clock of the host that never goes back, and `random_bytes_into` gives bytes that nobody can guess. All three profiles have them |
| [Timers](#timers) | `sleep`, `join`, `race` and `spread` with all three profiles |
| [Connections and names of hosts](#connections) | With `wasip2` and `wasip3`. `wasip1` refuses a program that uses them |
| Other programs and channels | Refused with a message, and no file is written |
| A program that does not end | Runs until its host stops it |

All scopes of a WASI command use one worker. A [numbered scope](../../tests/compiler/wasm/commands/workers.lyr)
evaluates its worker count once. This sets an upper bound, so its children can
run on the parent's worker even when the bound exceeds one. Waiting tasks can
still yield to one another. CPU work runs sequentially. Logging the count
interpolates a number, so the [storage effects](../elaborate/literals.lyr)
add a failure tag to the count and its callers. With these failure paths
the example takes 3,215 bytes with `wasip1`, 3,920 with `wasip2` and 4,138
with `wasip3`.

The texts that a program writes go to the host as a whole, and not byte by byte.

`wasip3` is the one to take for a host that has WASI 0.3, as Wasmtime from version 52 on. Its
[streams](../../coda/component/README.md#streams-of-wasi-03) belong to the Component Model, so
the component asks for no interface of `wasi:io`.

```text
$ lyr build //app:hello --profile wasip3
$ wasmtime run .work/wasip3/app/hello.wasm
Hello, World!
```

#### Files

All three profiles support [`env.std.fs`](../std/fs/README.md) except for
`set_permissions`. The [program](../../tests/compiler/wasm/commands/files.lyr) of the WASI
checks does the same things with files in all three and on the host, and gets the [same
answers](../../tests/compiler/wasm/commands/files.txt).

```text
$ lyr build //app:files --profile wasip3
$ wasmtime run --dir . .work/wasip3/app/files.wasm write note.txt hello read note.txt -
write note.txt hello: ok
read note.txt -: hello
```

- **WASI 0.2 uses synchronous calls.** [The adapter](../../coda/component/README.md#files-of-wasi-02)
  reads at an explicit offset. Writes and appends use an output stream and flush
  at most 4,096 bytes per call.
- **The host opens the folders.** Wasmtime does it for each `--dir`, and `--dir notes::/data`
  gives the folder `notes` the name `/data`. A path belongs to the longest name that it starts
  with. If it starts with none, there is no such file. Nothing leads out of a folder, neither
  `..` nor a link, and the program hears that the system does not allow it.
- **There is no running folder.** A relative path starts at the root, so `current_dir` is `/`,
  and with `--dir .` the paths `note.txt`, `./note.txt` and `/note.txt` are one file.
- **There are no permissions.** WASI has none, so `permissions` is 0, `copy` copies only
  the bytes, and `set_permissions` fails with `failed`.
- **Copying onto the source.** A command refuses with `failed` when both paths lead to
  the same regular file, even through a link or a hard link. Preview 1 compares the
  device and file number. Components compare the two halves of the metadata hash. If both
  numbers are zero, the copy can still empty the file. Wasmtime makes the hash of the
  device and file number. A host may take only the time and the size, and then `copy` also
  refuses another file that has the same. Another program can change a path between the
  check and the copy.
- **Names are text.** Wasmtime gives no name that is no UTF-8, so a folder with one cannot be
  read or removed there.
- `remove_dir_all` asks what a path stands for before it opens it, since the WASI of Node.js
  follows a link that it was told not to follow. Another program that puts a link there
  between the two calls is safe only from a host that keeps to that.

A module has only the parts of this that its program calls. With `wasip1`, where
[`next_coda`](../coda/files.md) lowers them, a program that shows the time has 566 bytes, one
that writes a file and reads it again about 3,200, and the one above, which does everything,
13,277. With `wasip3` they have 1,239, 5,998 and 18,185 bytes. The last command takes
19,745 bytes with `wasip2`. When the extra metadata query to prevent copying onto
the source was added, the command grew from 19,235 to 19,621 bytes with `wasip3`
and from 20,682 to 21,187 bytes with `wasip2`. A component also says each type of the
interface that it uses, and has the modules that join a file to a stream.

A program that writes in one place has about 90 bytes for a full output, and others about 105. A host such as Node gives a
pipe that does not block, and `fd_write` answers `EAGAIN` (6) once the reader is slow. The
program then waits in `poll_oneoff` until the pipe has room and goes on with the rest. If
the wait fails, as for a closed pipe, the next answer of `fd_write` counts. A component has
no such part, since its host waits itself.

#### Timers

A task that calls [`sleep`](../std/process.md) lets the others go on. Once all of them
wait, the program sleeps in the host until the first time is over, and takes nothing of the
processor. [timers.lyr](../../tests/compiler/wasm/commands/timers.lyr) joins two tasks, gives up one
that would wait for ten minutes and has three of six at once:

```text
$ lyr build //app:timers --profile wasip2
$ wasmtime run .work/wasip2/app/timers.wasm
first
second
won
0
...
```

- **The clock never goes back.** It is the one of `now`, so a change of the date moves no
  deadline.
- **The input can come later.** [`input.read_into`](../std/host.md) lets the other tasks go
  on until there are bytes, as [hears.lyr](../../tests/compiler/wasm/commands/hears.lyr) shows. In all
  three profiles a read that is given up has taken nothing. The plain `read_input_into`
  holds up all tasks.
- **A file comes in pieces.** A task that reads one with `async` takes 262,144 bytes or a few
  more in a turn, and the others have theirs in between, see
  [pieces.lyr](../../tests/compiler/wasm/commands/pieces.lyr). With `wasip2` and `wasip3` they also go
  on while the host has nothing of a slow file yet, as
  [slow.lyr](../../tests/compiler/wasm/commands/slow.lyr) shows. Preview 1 has no such wait. There the
  host reads each piece while nobody else runs, and a slow file holds up all tasks.
- With no other task to run, [`next_coda`](../coda/command.md#timers) checks
  the deadline after each wake. A [single sleep](../../tests/compiler/wasm/commands/rest.lyr)
  takes 430 bytes for `wasip1`, 1,246 for `wasip2` and 1,161 for `wasip3`.
  Preview 1 reads `clock_time_get` before retrying with the time left.
  The [size bound](../../.x/command_tests.lyr) allows 432 bytes for this
  check. A single relative poll fits in 416 but can return early. With an
  [early wake](../../tests/compiler/wasm/command/timers.mjs) after 400 ns
  of a 1,000 ns sleep, the next poll asks for 600 ns.
- [paired.lyr](../../tests/compiler/wasm/commands/paired.lyr) joins two timers and races two
  more. In the same profile order, it takes 895, 1,816 and 1,730 bytes through
  `next_coda`. The generator took 11,037, 11,582 and 11,521 bytes.
- In the example with `spread` above, all six jobs sleep for the same duration.
  The command takes 1,813, 2,721 and 2,644 bytes through `next_coda`, down from
  15,450, 15,968 and 15,907 bytes with the generator.
- In [varied.lyr](../../tests/compiler/wasm/command/varied.lyr) each job computes
  its delay from its index. The components take 1,756 and 1,670 bytes in
  `wasip2` and `wasip3` respectively.

#### Connections

[`env.std.net.dns.lookup`](../std/dns.md) asks the host
using `wasi:sockets/ip-name-lookup` on both `wasip2` and `wasip3`.
Lookups and connections can wait together. A host
must allow the lookup, except for addresses and local names that the command answers
itself. With Wasmtime use `-S inherit-network,allow-ip-name-lookup`.

[`env.std.net.tcp`](../std/tcp.md) works in a command of WASI 0.2 or 0.3, and with it the server
of [`env.std.http`](../std/http.md). Tasks wait for callers, for bytes, for room to send
and for a time beside each other, as on the host. [talks.lyr](../../tests/compiler/wasm/commands/talks.lyr)
is a server with its clients in one program, and
[sends.lyr](../../tests/compiler/wasm/commands/sends.lyr) sends a file:

```text
$ lyr build //app:sends --profile wasip3
$ wasmtime run -S inherit-network --dir . .work/wasip3/app/sends.wasm app/pi.lyr
793 bytes
```

- [`next_coda`](../coda/command.md#connections) lowers a single task that
  listens, connects, reads and writes. [meeting.lyr](../../tests/compiler/wasm/commands/meeting.lyr)
  joins a listener and a caller and races an accept against a timer.
  [clients.lyr](../../tests/compiler/wasm/commands/clients.lyr) joins a server and two
  callers in one step. It takes 8,626 bytes with `wasip2` and 6,917 with `wasip3`.
  The file transfer in `sends` takes 13,300 bytes with `wasip2` and
  11,430 with `wasip3`. The nested joins and timeouts in `talks` take
  22,117 and 20,433 bytes respectively. In
  [cancel.lyr](../../tests/compiler/wasm/commands/cancel.lyr) a failed child
  cancels the server while it waits for a byte.
  [finds.lyr](../../tests/compiler/wasm/commands/finds.lyr) joins two name
  lookups and prints their results in order. It takes 13,449 bytes
  with `wasip2` and 12,507 with `wasip3`.
  [reclaim.lyr](../../tests/compiler/wasm/commands/reclaim.lyr) releases the results
  of nested joins on failure in 3,256 and 3,474 bytes respectively.
  To make the 10,000-byte result, [`text.repeat`](../std/text.lyr)
  halves the count from 1,000 to 3 as it doubles the ten-byte piece.
  The direct cases for short counts add 208 bytes to each component
  and the three-copy case runs on every iteration. The helpers handle
  `localhost` and reject `a..b` locally. The final two IPv6 literals
  also need no resolver, so neither component imports sockets or clocks.
  [ipv6.lyr](../../tests/compiler/wasm/commands/ipv6.lyr) opens two listeners
  and joins the connections on each in 11,435 and 9,729 bytes respectively.
  [redial.lyr](../../tests/compiler/wasm/commands/redial.lyr) joins two connections
  that can each wait for a name and try several addresses. One callback
  returns a pair of integers and the other returns a string. It takes
  11,792 bytes with `wasip2` and 9,961 with `wasip3`. Passing the names
  through [helpers](../../tests/compiler/wasm/command/helper_dials.lyr)
  produces identical components.
  [sprint.lyr](../../tests/compiler/wasm/commands/sprint.lyr) races two such
  connections in 10,147 and 8,301 bytes respectively.
  [standby.lyr](../../tests/compiler/wasm/commands/standby.lyr) races two accepts
  inside a join in 8,829 and 7,120 bytes respectively.
- **The host gives the network.** Wasmtime does it with `-S inherit-network`. Without that
  `listen` and `connect` fail with `denied`.
- **Preview 1 cannot have them.** It has no function that opens a port or calls one, so
  `wasip1` directs the user to `wasip2` or `wasip3`.
- [WASI 0.2](../../coda/component/README.md#connections-of-wasi-02) waits for
  streams and deadlines with `poll`. The same program on WASI 0.3 uses a waitable set.
- **An address can be IPv4 or IPv6,** as on the host. Both `listen` and `connect` take
  `localhost` and names below it as `127.0.0.1`. For other names `connect` asks the host
  for the addresses and tries them in order. Grant `allow-ip-name-lookup` as well for
  these calls. A listener still needs a local address.
- Nothing runs while all tasks wait. A server of `env.std.http` that counts
  its visitors takes 71 KB as a component and 118 KB on the host.

#### Sizes

[Wado compares](https://github.com/wado-lang/wado/tree/main/wasm-size) the sizes of the same
programs from several compilers. The last columns are its table of 2026-12-24, with the
settings that it chose for each compiler. The first three are those of
[tests/compiler/wasm/commands](../../tests/compiler/wasm/commands) here on 2027-01-02. Sizes are in bytes.

| Program | `wasip1` | `wasip2` | `wasip3` | Wado | C | MoonBit | Zig | Rust |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| [hello](../../tests/compiler/wasm/commands/hello.lyr), a line of text | 289 | 780 | 985 | 3,426 | 5,939 | 9,313 | 31,421 | 37,429 |
| [pi](../../tests/compiler/wasm/commands/pi.lyr), a sum of 1,000,000 floats and its text | 4,020 | 4,630 | 4,853 | 7,587 | 18,861 | 23,593 | 36,087 | 56,811 |
| [gunzip](../../tests/compiler/wasm/commands/gunzip.lyr), from the input to the output | 8,176 | 9,127 | 9,369 | 26,106 | 36,316 | | 47,393 | 91,141 |

Its page says that Wado makes components of Preview 3, and that the C, Zig, Rust and MoonBit
programs are modules for Preview 1. So `wasip3` stands beside the first and `wasip1` beside
the others. It has MoonBit 0.10.14, the last one that its package for WASI builds with. The
programs do the same work, each in its own language and with its own library. That comparison
also has a highlighter for SQL, which has no counterpart here.
[commands.md](../../.x/bench/commands.md) has more programs beside MoonBit, and how fast they are.

The [WASI checks](../../.x/command_tests.lyr) build these programs for all three and for
the host, hold the output, the error output and the status of each together in Wasmtime, and fail if
a size goes over a bound a little above the one here. `gunzip` spends 134 of its bytes on
passing the name in a head [eight bytes at a time](../../coda/graph/reduction.md#a-byte-that-a-loop-looks-for).

The [command fixtures](../../tests/compiler/wasm/commands) also measure the runtime
routines each program uses. See the [UTF-8 loads](../coda/text_rt.lyr)
in `pi` and `ends`, the [decimal digit count](../coda/str_rt.lyr) in
`timers` and the [block size classes](../coda/command.md#blocks).
The last line of `paired` interpolates the results of the join and race.
Its [storage effects](../elaborate/literals.lyr) include `oom` when a
[request for space](../coda/joined_texts.lyr) fails, even for the digits
of a number. Commands count one digit at a time and write two at a time.
See [decimal limits](../../tests/compiler/wasm/command/decimal_limits.lyr).

| Program | `wasip1` | `wasip2` | `wasip3` |
| --- | ---: | ---: | ---: |
| [ends](../../tests/compiler/wasm/commands/ends.lyr) | 1,645 | 2,511 | 2,717 |
| [clock](../../tests/compiler/wasm/commands/clock.lyr) | 2,518 | 3,539 | 3,771 |
| [timers](../../tests/compiler/wasm/commands/timers.lyr) | 1,813 | 2,721 | 2,644 |
| [files](../../tests/compiler/wasm/commands/files.lyr) | 13,277 | 19,745 | 18,185 |
| [paired](../../tests/compiler/wasm/commands/paired.lyr) | 895 | 1,816 | 1,730 |

Every other component profile requires two listed `run` tasks that wait for none. For
example, provide a compatible Preview 1 command adapter file for Preview 2
and install wasm-tools on the build host, then list these
[tasks](../std/build/#workspaces). A build selects them by their names.

~~~lyren
let adapter := "wasi_snapshot_preview1.command.wasm"

let adapt_wasip2 := task (
  name   := "adapt_wasip2",
  action := run ["wasm-tools", "component", "new", "--adapt", adapter],
)

let component_wit := task (
  name   := "component_wit",
  action := run ["wasm-tools", "component", "wit"],
)
~~~

For Preview 3 without `optimize` provide an adapt_wasip3 task that converts a Preview 1
command on stdin to a Preview 3 component on stdout. No Preview 3 adapter
is bundled. Both filters run in the workspace root with ordinary process
permissions. Inspect declarations before building a third-party project.
The inspector must validate the component and print its WIT world. lyr checks
the binary header and requested run export in that text before writing any
output. External filters run each time because their inputs may change.

### Target features

A profile may constrain the WebAssembly proposals available to its emitter
and adapters. The generated wasip1 profile starts with scalar, single-threaded
code. For example, declare a second profile for a host with SIMD support.

~~~lyren
let vector := [
  permit "simd", forbid "relaxed_simd", forbid "threads",
  permit "bulk_memory", forbid "tail_call",
]

let vector_host := profile (
  name    := "vector_host",
  backend := wasip1 (features := vector),
)
~~~

`permit` allows a feature and `forbid` forbids it. A feature without a
decision inherits the backend or validator default. Current core emitters
only generate MVP instructions, so permitting SIMD alone cannot vectorize a
program. Restrictions are part of the build plan and cache identity.

| Area | Proposals |
| --- | --- |
| Arithmetic | simd, relaxed_simd, floats, saturating_float_to_int, sign_extension |
| Memory | bulk_memory, multi_memory, memory64, memory_control |
| Concurrency | threads, shared_memory, atomics, shared_everything_threads, acquire_release_atomics |
| Calls | multi_value, tail_call, stack_switching, exceptions, legacy_exceptions |
| Types | reference_types, function_references, gc, gc_types |
| Initialization | extended_const |

Shared memory and atomics use the same validator switch as threads.
Conflicting settings fail during configuration (C5). Forbidding SIMD forbids
relaxed SIMD. Forbidding reference types forbids typed function references
and GC. An unknown proposal is C4 and one named twice is C6.

For a component with explicit restrictions, list the following task.
It is optional for MVP and Preview 1. The driver appends a single
--features argument and sends the final binary to the validator on stdin.
A failed validation prevents publication.

~~~lyren
let validate_wasm := task (
  name   := "validate_wasm",
  action := run ["wasm-tools", "validate"],
)
~~~
