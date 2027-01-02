# Commands of WASI

[`next_coda`](README.md)

An `I` behind the `P` of a request asks for a program whose host is WASI, and a `J` for one
in a [component](files.md#a-component). Then [compile_wasi](../../coda/graph/webassembly.md)
with the line `front` makes a module of WASI Preview 1 from it. The source is the same as
for a processor, and so is what it prints. The module is not: there a runtime waits in each
file, and here each byte goes over a network.

## Where things stand

[command.lyr](command.lyr) has the addresses. No part of the module asks for more memory while
it runs.

| Address | What is there |
| ---: | --- |
| 0 | The range that a `send` gives to the host, and how much of it the host took |
| 16 | What `poll_oneoff` takes and answers when a `send` has to wait. A timer has that from 0 on |
| 48 | 1 while a statement writes to the error output |
| 52 | How many bytes wait |
| 56 | The frames that stand within the first 1,024 bytes |
| Behind these | The bytes that wait, up to address 4,120. So there are at most 4,064 |
| 4,160 | The texts of the source, and its [tables](tables.lyr) |
| Behind these | The heads of the heap, all other frames, and the heap up to the end of the memory |

An access has room for an address below 128 in one byte and needs two for one below 16,384. Most
programs name the words of their frames more often than anything else, so frames stand in front
of the bytes that wait as far as 1,024 bytes have room for them, see
[front_frames.lyr](front_frames.lyr). They stay behind the heads of the heap if the program opens
files, whose paths may take all the room of the bytes that wait, and if it has a task on another
thread or belongs to a component.

Frames stand [from the leaves up](low_frames.lyr): a function that calls nobody has the first
bytes, and any other one comes right behind all that its callees use. So the words of a small
function have the same short addresses whoever calls it, while calls that wait for each other
still have different ones. `towers` has 1,633 bytes in place of 1,684 that way, and `lcd`, whose
frames need more than 1,024 bytes, has 17,361 in place of 17,660. Two kinds of frames go down from
the top of the room instead, where the function finds them as it starts: those of a cycle that
waits for itself, and those that take arguments or results from the frame of the caller. The
functions that lead to one of these may still stand in front of the bytes that wait.

The heads have slots for [constant providers](providers.md) only in a program with such a
constant. Without them they take 128 bytes instead of 640, and more of the frames behind them
have short addresses. [Module setup](main.lyr) records world mode once. The
[frame scan](frame_scan.lyr) uses the same decision for text storage and
the request header. Worlds, components and separate objects keep the slots.

A [component](files.md#a-component) with files keeps 904 bytes waiting and has the texts and what
follows from 65,536 on, since the host answers in the first page.

## Output

A call of the host costs about as much as writing a hundred bytes to the memory, but the code
that keeps a buffer for the whole run costs bytes in each module, and a trap would lose what
waits in it. So nothing waits longer than its statement:

- A text goes to the host from where it lies. `println "Hello, World!"` is one text with the end
  of its line in it, so that program needs no buffer.
- A text with holes comes in pieces. The holes have their values before the first piece goes out,
  so nothing that can trap runs in between. If a hole shows a number, the pieces wait in the
  buffer and go out with the last one. Where the provider of a `with alloc` can be in place,
  the text comes first, as that can refuse it. It never is in `main` outside of the scopes, so
  long as nothing calls `main` by its name.
- `log` shows a text as a source has it, with `\n` for the end of a line. The compiler
  [spells](spelled.lyr) what it knows. The code that looks at each character as the program
  runs is only in a module that logs a text from elsewhere.
- A piece of up to eight characters is a number in the call and needs no place in the memory.
  Letters that come right behind such a call go into its number, as far as that has room.
- `value ()`, which a program without a result shows at its end, goes the way of its other
  output.

If the host has no room for the bytes, as a pipe that does not block and whose reader is slow,
the module waits in `poll_oneoff` until it has, and goes on. If the host does not take them at
all, the module traps. A program for a processor ends with a
status there, and says as little.

## Texts

A `str` is two words here, as in every other mode: where its bytes start and how many there
are. So a part of a text is no copy, and [text_rt.lyr](text_rt.lyr) looks only whether both ends
are between characters. A `string` is the address of a record with its length in front, which
[data.md](data.md) describes.

## Nodes

In a library the nodes of a sum that holds itself, as a list, stay until the end. In a
program they are blocks like those of a box, and their owner gives them back, see
[nodes.lyr](nodes.lyr). A sum with a single constructor that has a payload keeps no tag in its
nodes, so `cons (1, rest)` takes 8 bytes and not 16.

The drop of a list or a tree is [one loop](programs.md#drops-without-recursion), so a million
nodes need no stack for that.

The depth of calls is a matter of the engine. It has a stack of its own and traps at
its end. The frames of functions that call themselves and wait have about 1 MiB together. They
end at the address 1,048,576 where they can, since an address below it is a number of three
bytes in the module.

## Blocks

The blocks of a command have the sizes 8 * 2^k up to 128 MiB, and no table for runs of units.

- **The size.** The number k is read from the exponent of the size as an `f64`, see
  `req_class_bits` in [request_classes.lyr](request_classes.lyr). The writer of WebAssembly makes
  [a count of zeros](../../coda/graph/webassembly.md#shorter-instructions) of that, so it
  takes 12 bytes and no loop. Nobody asks for a block of no bytes. A library and a
  processor keep the loop, which needs no registers for floats.
- **Growth.** All vecs grow in `rt_buffer_grow`, which a `push` calls only when there is no
  room. It doubles the slots if it gets 0 for their number. The code for that at each `push`
  took 1,300 bytes of the 13,000 in Havlak.

## Input

`gather_input` and its kin read with `fd_read` of the host. The import has
[reach](../../coda/graph/imports.md) into the memory, since the host writes there. Each error is
`5` here, for a command keeps no table of the numbers of its host.

Each argument comes from `args_get`, which writes all of them behind the heap at once. The
first question of the program asks for that, see [arguments_rt.lyr](arguments_rt.lyr) and
[host.md](host.md#arguments).

[files.md](files.md) has the files, the time and the random bytes.

## Timers

With no other task to run, [`sleep`](../std/process.lyr) needs no event loop.
[figures.lyr](figures.lyr) takes the seconds and nanoseconds of `pass_time` and waits
once. Preview 1 takes a relative timeout in a single `poll_oneoff` subscription. A command for
it has one function that waits and one that reads the clock, however often it does either. A
[component](../../coda/component/README.md#time-and-random-bits) adds that duration to
the monotonic clock and waits until the resulting deadline.

[A future](suspension.md#futures-without-a-state) runs directly at its `await`.
[providers.lyr](providers.lyr) can also run
[`with scope (spawn (future work)).await`](../../tests/compiler/wasm/commands/rest.lyr) when
the immediate wait is the whole scope. With a
[worker count](../../tests/compiler/wasm/commands/numbered.lyr), it evaluates that
expression first and skips the child if control leaves the scope. More work
in the scope waits [in rounds](#rounds).

For an immediate [join](../../tests/compiler/wasm/commands/batches.lyr) or a
[race of two or more timers](../../tests/compiler/wasm/commands/deadlines.lyr),
[timers.lyr](timers.lyr) computes all deadlines before waiting. Each child starts
with a single delay. It can then print literal text and return an integer or unit.
A pair can also return an `ok` containing one.
A helper can keep literal text across the wait. Its continuation has no drop
for a string owner on resumption or cancellation, so a child with
[such an argument](../../tests/compiler/coda/next/timer_refusals.txt) waits
[in rounds](#rounds).
The delay can come from a helper. Lowering follows the checked calls to `pass_time`,
so the library still decides how to handle negative and very large durations.

After each wake the command reads the clock again. If no timer is ready it
waits for the time left until the earliest deadline. A `race` runs only the
remaining steps of the first ready child in argument order. A `join` runs each
ready batch in argument order and returns the results in argument order.
[Pairs](../../tests/compiler/wasm/commands/paired.lyr) have two direct paths. A larger
join carries the previous clock sample and completed results around a loop.
Each child runs once, on the first sample that reaches its deadline.

Stored tasks and a second suspension in a child wait [in rounds](#rounds).

For a [`spread` of equal delays](../../tests/compiler/wasm/commands/timers.lyr), starts and
deadlines have the same order. [spread.lyr](spread.lyr) keeps one deadline per
active lane in the loop's arguments. After the oldest timer fires, the command
finishes that job and starts the next one in the freed slot. Time spent writing
the result counts toward the other timers' waits.

When a [delay reads the job index](../../tests/compiler/wasm/command/varied.lyr),
[spread_indexed.lyr](spread_indexed.lyr) keeps the deadline and job number of
each lane in 16 bytes of the frame. It waits for the earliest deadline, then
visits the lanes in join order with the same clock reading for all of them.
A [lane that takes a new job](../../tests/compiler/wasm/command/refill.lyr)
starts its delay at the time of that call. A nonpositive delay finishes in
the same turn. A write can make another timer due for the next
[batch](../.x/spec/29-concurrency.md#commitment).

[spread_shape.lyr](spread_shape.lyr) checks the shared counter and the recursive
join in the [library](../std/process.lyr) by following the calls and binders.
The limit and count must be literals. Zero lanes means one and zero jobs means
no calls. Both paths accept up to 127 active lanes. A lambda without
captures can sleep and print text with the index, directly or through a helper
that takes an integer literal and the text. Other cases wait [in rounds](#rounds).

## Rounds

The forms above need no state for a task. If a command has tasks that they do not
take, `next_coda` answers `unsupported rounds`, and `lyr` asks again with a `T` behind
`PI` or `PJ`. Then each function with `async` has a [state](suspension.md#states-on-one-worker),
as in a program for a processor, and `main` is polled [in rounds](suspension.md#waits-for-a-time).
[command_waits.lyr](command_waits.lyr) ends one with a single wait for what comes first:

- A component with connections calls `tcp_next`, which takes the earliest deadline too.
  If a task has moved on, the deadline is long over, so the host gets a turn and no more.
- Any other component waits for the clock, and Preview 1 in `poll_oneoff`.
- A connection that is not ready registers with `tcp_wait` and gives its turn. In each
  later round `tcp_wait` tells whether it still waits, without a call of the host. A
  cancellation calls `tcp_forget`.

- A command of Preview 1 that [waits for its input](input_waits.lyr) asks `poll_oneoff`
  for that and the clock in one call. A component registers with `input_wait`, and its
  rounds end in `tcp_next` too. It reads its input in one way only, so a read without
  `async` takes the same stream there and waits for that alone.

So any nesting of `join`, `race` and scopes works, with timers, connections and files
beside each other. A file comes [in pieces](files.md#beside-other-tasks), one in each turn of
its task. In a component its [stream](flowing_files.lyr) registers with `file_wait`, so the
rounds of a program with such a read end in `tcp_next`.
[twice.lyr](../../tests/compiler/wasm/commands/twice.lyr) waits twice in each child.
[sends.lyr](../../tests/compiler/wasm/commands/sends.lyr) and
[talks.lyr](../../tests/compiler/wasm/commands/talks.lyr) serve and call in one program:

| Program | WASI | Generator | Rounds |
| --- | --- | ---: | ---: |
| `beside` | 0.1 | 26,451 | 6,323 |
| `beside` | 0.3 | 26,043 | 10,818 |
| `sends` | 0.2 | 47,378 | 19,800 |
| `sends` | 0.3 | 44,833 | 18,123 |
| `talks` | 0.2 | 60,412 | 30,638 |
| `talks` | 0.3 | 58,445 | 28,966 |
| `finds` | 0.2 | 35,734 | 17,606 |
| `finds` | 0.3 | 33,773 | 16,581 |

Sizes are in bytes, on 2027-01-01.

## Connections

A component can open a TCP listener, read its port and close it. The command
[parses the address](socket_address.lyr) before passing it by value to
[`wasi_sockets`](../../coda/component/README.md#connections-of-wasi-03). The deferred
`drop_peer` runs on both return and failure. Both WASI 0.2 and 0.3 supply these
imports. See [ports.lyr](../../tests/compiler/wasm/commands/ports.lyr).

A single task can [accept or connect](../../tests/compiler/wasm/commands/peers.lyr).
If an operation would block, [sockets.lyr](sockets.lyr) registers a wait,
sleeps only if the host returns an event number and retries. A failed
connect closes its handle in the host. A successful one lends the stream
to the callback under the same cleanup as a listener. For a direct connect,
[the shared parser](../generate/socket_literals.lyr) checks every call site.
Only literal IP addresses and local names such as `localhost` can skip
the lookup in [dial](../std/net/tcp.lyr). If one call has any other host, all
of them get the [lookup](#names-of-hosts).

The same loop waits for bytes or room to send. [A read](files.lyr) reserves
space for up to 262,144 bytes before calling the host. A failed reservation
leaves the input alone. The [library](../std/net/tcp.lyr) retries short
writes. See [octets.lyr](../../tests/compiler/wasm/commands/octets.lyr).

[Two immediate children](socket_tasks.lyr) can join calls of `accept` and
`connect`. Each starts with the checked request of the library, then
resumes its match with the host answer. Both requests are polled before
waiting. The order of the results stays that of the children.

A socket call can also race a timer on its right. If the timer wins, the
command calls `tcp_forget` before the timer continues. This leaves a listener
available for the [next call](../../tests/compiler/wasm/commands/meeting.lyr).
These forms take a local listener or a literal address and a port, and a
pure named callback returning `u32`. Callbacks that suspend again, as in
[talks.lyr](../../tests/compiler/wasm/commands/talks.lyr), wait [in rounds](#rounds).

## Names of hosts

[names_host.lyr](names_host.lyr) finds the addresses of a host in a component. An address,
`localhost` and a wrong name follow the same text of rules as in a program for Linux. Any
other name goes to `resolve` of [`wasi_sockets`](../../coda/component/README.md#connections-of-wasi-03),
which looks it up behind an event of `tcp_next`. Each round keeps the event that ended it,
and the task with that event goes on. A cancellation gives the lookup back to the host.
See [finds.lyr](../../tests/compiler/wasm/commands/finds.lyr) for lookups without the permission of
the host, and [names.lyr](names.lyr) for the loop around both ways.

## Functions that can fail

No value is a function that can fail, since a reference in Coda has one list of results. Such a
function is an input only where its call names it, also with its first inputs as in
`regex.fold (counted 3) 0 text x`, see [partials.lyr](partials.lyr). A `let` may give it another
name first, and so may one for a lambda that cannot fail and goes where a function may, see
[known_callees.lyr](known_callees.lyr). A lambda on the frame can call the named function.
Its environment holds one word for the callee's environment. Lowering keeps the target,
signature and effects in the same pool as the known inputs of instances. Each captured
local callee takes one of its 1,024 rows and one of the 128 names in the lifted body.

## What it refuses

A form without a lowering is `unsupported` with its place. The
[driver](../cli/webassembly.lyr) then tries the generator. The following forms are
among those that `next_coda` refuses.

- `process`, and [host name lookup](#names-of-hosts) in a command of Preview 1.
- A closure that owns something, or one that can leave its frame with a local name
  for a [function that can fail](#functions-that-can-fail).
- A [part](parts.lyr) that moves out of a record with more than 64 owning leaves.
