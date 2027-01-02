# Programs of a user

The [generator](README.md) writes two kinds of programs. That of a test prints
each request, drop and heap count. This page describes the other one, which
[lyr build](../build/commands.md#native-programs) makes. It
prints what `lyr run --interpret` prints: each log entry on a line, spelled as a
value's text is, what `print` and `println` write as it is, and then `value` with main's
value. `debug` writes such a line for any value to the error output. The program has a
helper for each type that it shows so, see [debug.lyr](debug.lyr), and all that waits
for the output goes out first. A worker hands both over in its file, where a chunk for
the error output has the highest bit of its length.

Request `P` asks for it. A [WASI command](../build/wasm.md#lyren)
uses `C` with the same input. Its numbered scopes evaluate the count as usual.
[Chapter 29](../.x/spec/29-concurrency.md) includes the parent in the budget
and permits every child to stay on that worker. `C` keeps that choice across
retries without drafts, so no native worker runtime is needed.

The entry ends with that value and then the program:

```lyren
let env.core.num.(u32)
let env.s0.mem.(alloc)

let main : u32 -> u32 :=
  | _ -> (
    let m := alloc machine_size;
    let _ := machine_begin m;
    let (outcome, result) := lr_main m;
    let _ := report_word m outcome result;
    machine_end m outcome
  )
```

If `main` gives an `exit` as [chapter 30](../.x/spec/30-execution.md#program-entry)
has it, the program prints no value. The entry ends with
`machine_exit m outcome result` then, and the status is the one that `main` says.

Join [program.lyr](program.lyr), [program_machine.lyr](program_machine.lyr),
[program_vecs.lyr](program_vecs.lyr),
[program_host.lyr](program_host.lyr), [program_random.lyr](program_random.lyr),
[program_loop.lyr](program_loop.lyr), [program_ring.lyr](program_ring.lyr),
[program_net.lyr](program_net.lyr), [program_talks.lyr](program_talks.lyr),
[program_signals.lyr](program_signals.lyr), [program_terminal.lyr](program_terminal.lyr),
[program_names.lyr](program_names.lyr), [program_questions.lyr](program_questions.lyr),
[program_dns_stream.lyr](program_dns_stream.lyr),
[program_files.lyr](program_files.lyr), [program_tree.lyr](program_tree.lyr),
`process.lyr`, `host_process.lyr`, `report_process.lyr`, `file_process.lyr`,
`signal_process.lyr`, `poll_process.lyr`, `queue_process.lyr`, `ring_process.lyr`,
`socket_process.lyr` and `tree_process.lyr` of the
[native backends](../compiler/backends/native/), runtime.lyr,
runtime_texts.lyr, runtime_integers.lyr, runtime_quotients.lyr, runtime_elements.lyr,
runtime_vecs.lyr, runtime_turns.lyr, [runtime_counts.lyr](runtime_counts.lyr),
runtime_marks.lyr, runtime_utf8.lyr,
the files of [floats.files](floats.files) if the first
line of the program says `with floats`, those of [workers.files](workers.files) if it
ends in `workers`, and the program, and build a
[process image](../build/native/README.md#write-another-trusted-host) from
them. The line `let env.memory := 15` of program.lyr must come first. The program asks for
[more](../build/native/README.md#more-than-15-mib) with the constant `host_memory`.

The second line of the program is `// It asks the host.` if a function that main reaches
calls an [operation of the host](../elaborate/host.md), waits for a time or has tasks on
other workers. A program without this line writes its log and the line that says how it
ended, and touches nothing else. A [mutation test](../test/mutation.md#lyren)
starts only such programs.

Its status says how it ended, as that of `lyr run --interpret` does:

| Status | Standard error | The program |
| --- | --- | --- |
| 0 | | completed, or gave the exit `success` |
| n | | gave the exit `failure n` |
| 1 | `main failed with oom`, `main failed with zero_divisor` or the value that it fails with, as in `main failed with "too large"` | main failed |
| 1 | `The output could not be written` | lost its output |
| 1 | `A task ended on its worker without a result`, behind the line about its fuel | lost a [worker](turns.md#tasks-on-other-workers) |
| 1 | `An argument is not text` | asked for an argument that is no UTF-8 |
| 1 | `Broken rule: a guard crossed a spawn` | broke a rule of the machine, which only a mistake of the generator does |
| 3 | `Not completed: the slot table is full` | reached a [limit](limits.md). No room for a literal with holes is `oom` instead |

Only a [test](runtime.md) looks for each broken rule. `machine_checks` is false here, so a
program has no code for a slot, a cell, a count or a provider that ended before its last
use, for a text that is read behind its end, or for more literals than
[limit 12](limits.md) lets through. The names of the declared providers are empty, since
only the events of a test show them. `machine_shares` is 1 only if tasks of the program run
on other workers. Without them no count and no mutex asks whether another worker has it, and
no request asks whether its provider may serve it here.
What the program itself can run into stays: a full table, a failure of `main` and an output
that is gone.

Output waits in 64 KiB. Each log entry and each print sends it out, so a program
that stops later has shown them, and so does its end.

A slot serves again once it is dropped. In a program without
[counted owners](counts.md), `slot_drop` only puts it on a list,
and the request that takes it from there puts what it owned on the list and gives back
the blocks of its fields. So a drop takes the same short time for a leaf and for a long
list and needs no nested calls. Where an upgrade could see a drop,
`drain_slots` visits the owned fields before the next instruction. A counted
handle can run its destructor as soon as it is released. The slot waits on
the list until its second field has finished, so even a [nested
constructor](../../tests/compiler/program/count_fields.lyr) drops its fields
in [reverse declaration order](../.x/spec/26-destruction.md#exit-paths).

Slot h is the 16 bytes at `16 * h`. A constructor without a payload is the number 2^31 + t
for its tag t, and that place wraps to the one of slot t. So the first 256 are no slots but
hold their own numbers as tags, and `slot_tag` is one load for either kind of value.
An arena counts every request and gets no slot back, as
[chapter 25](../.x/spec/25-placement.md) lets a bump arena do and as in a
test. The heap serves as long as a slot is left and fails with `oom` then.

The machine of a program has 256 MiB, or what [`--memory`](../build/commands.md#native-programs)
says, and touches only what it uses, so a small program takes 1.6 MB of a Mac. The byte behind `P` or `C` says the size as a
power of two in bytes, from 24 for 16 MiB to 30 for 1,024. [room.lyr](room.lyr) writes the
places that depend on it into the program as numbers, so another size costs no
instruction.

A program that runs tasks on [other workers](turns.md#tasks-on-other-workers) has 15 MiB,
and its slots and cells are those of 16, unless `--memory` asks for a size. Then the byte
behind `P` is 32 more. A worker copies only the pages in use but has to look at all of
them, so a task needs about 0.01 milliseconds more to start for each MiB that the program has.

| | 16 MiB | 256 MiB | 1,024 MiB |
| --- | --- | --- | --- |
| Slots, and as many built texts at once | 262,144 | 4,194,304 | 16,777,216 |
| Cells | 65,536 | 1,048,576 | 4,194,304 |
| Room for texts and blocks | 9 MB | 158 MB | 636 MB |

Each program has 256 providers. The bytes of the texts take their room from one end and
from the other the blocks of [arrays](arrays.md), of [vecs](vecs.md#runtime), of
[handlers](../elaborate/handlers.md#in-native-code) and of fields that do not fit in a
slot. So each of the two may take what the other leaves. A full table is a limit, but a
heap without slots is `oom`, which an `attempt` handles.

One limit of B0 stays whatever the memory. The
[frames of all calls](../.x/spec/s0/nested-calls.md) share 64,512 bytes, so about
1,900 calls of a small function may wait for one another. A generated function
with a step that waits for a call first asks how many more calls can nest, and with
less than 20 the program ends with `Not completed: the call stack is full`. The
runtime nests 15 to write out a log entry. A tail call takes no frame, see
[lowering](lowering.md), so a function whose only calls are such ones, as most
loops are, takes a single frame and counts nothing.

A program runs as long as it likes, whether it comes [through Coda](#through-coda) or from
`link`. Only `link` counts steps, and only [`--steps`](../build/commands.md#steps) gives them a
limit. These are the instructions of a stack machine that reads a word from its bytes, so a
loop through a vec can take a thousand billion of them in some seconds.

## Operations of the host

[program_host.lyr](program_host.lyr), [program_files.lyr](program_files.lyr) and
[program_tree.lyr](program_tree.lyr) answer the
[operations of the host](../elaborate/host.md). For a command of WASI
[program_wasi.lyr](program_wasi.lyr) or [program_wasi3.lyr](program_wasi3.lyr) stands below the
last two, with functions that take and give what the imports for files do on Linux. Both find
the folder of a path with [program_paths.lyr](program_paths.lyr). A component without files
has [program_streams.lyr](program_streams.lyr) there, for the three streams alone. A text that it reads goes straight
behind the built texts, and the program gets a record of it.
What it writes is written from there without a copy, so `cat` moves each byte once.
The room of a text comes [back](runtime.md#room-of-texts) with the end of its owner.
`pour_file`, `pour_input`, `pour_open`, `pour_random` and `pour_peer` let
the system write to the room of a vec, so nothing stays. Only while that is full, the
next file bytes go behind the built texts first, up to 256 KiB at a time.
A file copy uses the same limit. It needs 64 KiB free there and uses
smaller chunks when less than 256 KiB remains.

The paths of a call that finishes at once share the room of a wait. There is space
for two paths of up to 4,095 bytes or one path and the answer of `take_facts` or
`take_link`. The system reads each path up to its zero byte. The native code also
checks the end of the region, so both places get a zero on every use. The answer
becomes words or a text of its own before the next call, as
[facts_again](../../tests/compiler/program/facts_again.lyr) and
[paths_again](../../tests/compiler/program/paths_again.lyr) check.

An asynchronous open without a free ring job uses the same room as a synchronous
open. With a job, the path and its zero go in the 4,096 bytes of the first read.
That read starts only after the open has finished. Even when a task gives up,
the job keeps those bytes until the system answers.
[async_paths](../../tests/compiler/program/async_paths.lyr) asks for a missing
file 8,000 times before reading a shorter path.

The machine leaves 355,000 bytes for names that have to stay, including paths
too long for a ring job's buffer. Each allocation takes
16 more bytes than its length. A longer path or a pair that needs more than 8 KiB also uses
this space. After a wait above 32 KiB, calls that take the whole region as a
path need a smaller copy. Calls with room for an answer still reuse that region.
A copy and the removal of a tree go through the free end of the built texts.

The parent opens each redirection with the same path space as above. Only
after the fork does the child copy the argument vector. The exact size
matters because each zero ends a word, even an empty one. Above 32 KiB
the parent returns error 7 before the native call. The child gets the
streams and calls `host_exec`, or `host_command` to pass the environment
on. A pipe closes when that succeeds and carries the error if it fails.
The parent reads it into the room of a wait. See the repeated launches in
[command_paths.lyr](../../tests/compiler/program/command_paths.lyr).

An input for the program lies in a
`host_memfd` before the program starts. The labels of these files, of the output
and of a ring job's copy use the room of a wait only during the call.
Random bytes come from `/dev/urandom`, see
[program_random.lyr](program_random.lyr), and from the host in a command of WASI. A component
gets eight at a time, see [wasi3_random.lyr](wasi3_random.lyr).

## Packaged tools

The [workspace builder](../../.x/workspace.lyr) puts what makes a program next
to `lyr`, in `workspace-tools`:

| File | What it is |
| --- | --- |
| `next_run` | the evaluator, whose request `K` writes the [values at build time](../interpret/stages.md) into the image. It also names each [owner that lives on](../interpret/stages.md#owners-that-live-on) after its call. A unit without either needs no such step |
| `next_collect`, `next_load`, `next_generate`, `next_finish` | the collect filter and the three parts of the generator |
| `next_runtime` | the files that such a program joins, in front of what the generator wrote |
| `next_wasi` | the same with [program_wasi.lyr](program_wasi.lyr) for the files of a [command of WASI](../build/wasm.md#files), from [wasi.files](wasi.files). It and the next two have [wasi_loop.lyr](wasi_loop.lyr) in the place of program_loop.lyr, program_ring.lyr, program_net.lyr and program_talks.lyr |
| `next_streams` | the same with [program_streams.lyr](program_streams.lyr) for a component of WASI without files, from [streams.files](streams.files) |
| `next_wasi3` | the same with [program_wasi3.lyr](program_wasi3.lyr) for WASI 0.2 and 0.3, from [wasi3.files](wasi3.files) |
| `next_times`, `next_talks` | one of them stands behind these three: what waits [for a time](wasi_times.lyr), from [times.files](times.files), or [for connections](turns.md#connections-in-a-command-of-wasi) as well, from [talks.files](talks.files) |
| `next_floats` | the runtime of floating numbers, between the two if the program asks for it |
| `next_workers` | what a program needs for [other workers](turns.md#tasks-on-other-workers), behind that one if the program asks for it |
| `bind`, `link` | the [binder](../compiler/backends/native/process_entry.lyr) with the [wide limits](../bootstrap/c0/core/README.md#units-with-more-tokens) and the process linker |

The eight runtime texts have no comments and a mark in front of each declaration, so the
binder reads on only in [those that the program
uses](../build/native/README.md#a-library-in-front-of-a-unit). Nothing may stand in front
of them or between them.

The [conformance shards](../../tests/compiler/document/shards.lyr) build these
filters from the same lists. The
[tests of these programs](../../tests/compiler/program/) run the packaged files
themselves:

```bash
t=$(dirname "$(cat .work/boot-path)")/workspace-tools work=$(mktemp -d)
printf I | cat - unit.lyr | "$t/lsp_parse" > "$work/image"
printf K | cat - "$work/image" | "$t/next_run" > "$work/plain"
"$t/next_collect" < "$work/plain" > "$work/table"
printf C | cat - "$work/image" | "$t/lsp_check" > "$work/known"
printf E | cat - "$work/known" "$work/image" | "$t/lsp_settle" >> "$work/table"
printf 'P\034' | cat - "$work/plain" "$work/table" | "$t/next_load" |
  "$t/next_generate" | "$t/next_finish" > "$work/text"
runtime=("$t/next_runtime")
if head -n 1 "$work/text" | grep -q 'with floats'; then runtime+=("$t/next_floats"); fi
if head -n 1 "$work/text" | grep -q 'workers$'; then runtime+=("$t/next_workers"); fi
awk 1 "${runtime[@]}" "$work/text" | "$t/bind" | "$t/link" > "$work/program"
chmod 700 "$work/program" && "$work/program"
```

On Linux `link` writes the executable. On a Mac it writes an object, which the
system linker takes with the options that
[native_darwin.md](../build/native_darwin.md#build-lyr) shows.

### Through Coda

`lyr build` gives what `bind` made to the passes of [Coda](../../coda/README.md)
instead of `link`. On Linux that is, in place of the last line but one:

```bash
awk 1 "${runtime[@]}" "$work/text" | "$t/bind" > "$work/bound"
printf F | cat - "$work/bound" | "$t/lift" > "$work/module"
{ echo all; cat "$work/module"; } | "$t/optimize" | "$t/x64_linux" > "$work/program"
```

The lifter writes [Wire v2](../../coda/lift/README.md#wire-v2). The `F` asks for
a module that [counts no units](../../coda/lift/README.md#programs-of-c0-as-modules). The
program does the same, has about a third of the bytes and is
[2.2 to 5.8 times as fast](../../.x/bench/performance.md#generated-programs-through-coda--2026-12-25).
A program that reads files, starts others, talks over a network or has
[other workers](turns.md#tasks-on-other-workers) goes this way, too. A large unit can be too
much for a pass, with `unsupported size`, and then `link` makes the program. If one of the filters has an error, `link`
makes the program too, and the build [says so](../build/commands.md#native-programs). The
report of the build does not tell the two apart, since `through Coda` stands for a unit
that needs neither S0 nor B0. The size does.

On a Mac the lifter gets `FM` instead, and `aarch64_macos` writes the object. A
program that reads its input, its arguments or the clock, opens, makes, removes or
renames files, lists a folder, asks for facts about a file or starts other programs has a
[module there](../../coda/lift/README.md#on-macos). One that starts a worker, waits for a
signal or several descriptors, or uses a socket goes to `link`. The
[lifter](../../coda/lift/README.md#on-macos) says so with `unsupported import N`.
A program there that starts another one or calls `select_output` leaves `SIGPIPE` as it
is, by default `SIG_DFL`, where one of `link` ignores it, see
[Other programs on macOS](../../coda/lift/README.md#other-programs-on-macos).

## Speed

CPU time on an Apple M5 Pro, the least of 20 to 60 runs, without the 2 ms of a
process that prints a numeral. The evaluator is `next_run` alone, and it stops
at 31 [nested evaluations](../interpret/README.md#limits-and-cost):

| Program | Evaluator | Native |
| --- | --- | --- |
| `fib 10`, 177 calls | 5.6 ms | 0.1 ms |
| `fib 32`, 7,049,155 calls | stops | 125 ms |
| a tree of 255 nodes, built and folded | 15 ms | 0.3 ms |
| a tree of 131,071 nodes | stops | 79 ms |
| `mix 12`, a loop on `u64` | 0.9 ms | below 0.1 ms |
| `mix 10000000` | stops | 566 ms |
| `turn 50000000`, a loop on `u32` | stops | 402 ms |

So a call takes 18 ns instead of 32 µs, 3 ns of them for the count of the
frames, a node 0.6 µs instead of 59 µs and a round of `mix` 57 ns instead of
78 µs. The same text in S0 takes 64 ms for `fib 32` and 225 ms for
`turn 50000000`. An S0 function gives its value alone. A generated one gives a
status beside it, which each step that waits for a call checks, and all of them
pass the machine on. The programs are these, and `sum` folds the tree that
functions such as `grow_2` double:

```lyren full
let env.core.(effect.(diverge), num.(u32, u64))

let fib : u32 -> u32 / diverge :=
  | (n : u32) -> match n with
    | 0 -> 0
    | 1 -> 1
    | _ -> fib (n - 1) + fib (n - 2)

let mix : u32 -> u64 -> u64 / diverge :=
  | (n : u32) (x : u64) -> match n with
    | 0 -> x
    | _ -> mix (n - 1) (x * 6364136223846793005 + 1442695040888963407)

let turn : u32 -> u32 -> u32 / diverge :=
  | (n : u32) (x : u32) -> match n with
    | 0 -> x
    | _ -> turn (n - 1) (x * 1664525 + 1013904223)

let grow_2 :=
  | (n : u32) -> node (grow_1 n, grow_1 (n + 2))
```

`lyr build` takes 0.16 to 0.19 s of CPU for such a program and 0.03 s
for one that has not changed, against 0.04 to 0.06 s of `lyr run --interpret`. The
programs have 67 to 117 KB on a Mac and 9 to 21 KB on Linux [through
Coda](#through-coda). To go that way takes 7 to 15 ms more.

## Names of hosts

`find_host` submits a request of kind 11 for [program_names.lyr](program_names.lyr), with the
messages of [program_questions.lyr](program_questions.lyr). Its deadline is that of a
question, so it is due with an answer or with its time, and the driver may ask the next
server then. For one candidate it asks for A records first and AAAA second.
The request keeps the IPv4 text and count while another task uses the answer window.
A failure of the second question leaves the first addresses available. The limit of
32 addresses applies to both families together, including entries in `/etc/hosts`.
For a truncated reply without a usable address,
[program_dns_stream.lyr](program_dns_stream.lyr) retries over TCP with the same
server and deadline. Connect and send wait for writability. The two-byte length
and the answer each have a read cursor. Completion, timeout and cancellation
release the socket and any partial answer.
[The packet test](../../tests/compiler/program/dns.txt) uses loopback for both
transports.
A program without lookups has none of this. The drivers use no text in quotes
where a program can come often: each evaluation takes
[new memory](../.x/spec/s0/README.md#byte-literals-in-revision-3) that nobody gives back.
