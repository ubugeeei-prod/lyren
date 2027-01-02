# Operations of the host

What the [checker](README.md) makes of a declaration that has a type and no value,
as [chapter 28](../.x/spec/28-computation.md#operations) describes it.

```lyren full
let env.core.(
  mem.(ref),
  num.(u32),
  result.(result),
  text.(string),
)
let env.std.fs

let take_text : ref string -> result string u32 / fs.read

let load : ref string -> result string u32 / fs.read :=
  | path -> take_text path
```

The machine that runs the program answers `take_text`. A call has the effect
`fs.read`, so `load` has to name it. A type without the row is an effect error
at its colon, as [EFF.HOST.002](../.x/tests/effects/host/operations.lyr) shows.

| Operation | Type | Answer |
| --- | --- | --- |
| `argument` | `u32 -> option string / io` | An argument of the program, counted from zero |
| `give_bytes` | `u32 -> bytes -> result () u32 / io` | Writes the bytes to a stream: 1 is the output, 2 the error stream |
| `give_text` | `u32 -> ref string -> result () u32 / io` | The same for a text |
| `take_terminal` | `u32 -> option (u32, u32) / io` | The rows and the columns of the terminal behind a stream: 0 is the input, 1 the output, 2 the error stream. `none` says that no terminal is there or that the target cannot tell, and `some (0, 0)` is a terminal whose size nobody has set. Any other number has no meaning: a native program hands it to the system as a descriptor. A program should use [`env.std.terminal`](../std/terminal.md) instead |
| `put_file` | `ref string -> bytes -> result () u32 / fs.write` | The bytes become the whole file, which is new or loses what it held |
| `put_text` | `ref string -> ref string -> result () u32 / fs.write` | The same for a text |
| `take_variable` | `ref string -> result string u32 / process` | The value under one name in the environment. Error 200 means the name is absent |
| `run_program` | `u32 -> ref string -> result u32 u32 / process` | Runs a program to its end and gives its status |
| `run_command` | `u32 -> u32 -> ref string -> result (u32, string) u32 / process` | Runs a program as `run_program` does. In the first input 1 passes the environment on, 2 more takes what the program writes to its output, which is empty otherwise, and other flags select input and output files, see [below](#how-a-program-starts) |
| `watch_signals` | `u32 -> result () u32 / process` | 1 begins to tell the program of SIGHUP, SIGINT and SIGTERM, and 0 ends that. `err 16` says that the program listens already and `err 13` that it cannot. A program should use [`env.std.process.signal`](../std/signal.md) instead, which ends it on every way out |
| `take_time` | `() -> (u32, u32) / clock` | Seconds and nanoseconds of a clock that never goes back |
| `pour_file` | `ref string -> mut (vec u8) -> result u32 u32 / alloc, fs.read, state` | How many bytes a file has, which lie behind those of the vec then |
| `pour_input` | `u32 -> mut (vec u8) -> result u32 u32 / alloc, io, state` | The same for the next bytes of the standard input, at most as many as the first input says and at most 262,144. 0 is the end |
| `open_file` | `ref string -> result u32 u32 / fs.read` | Opens a file to read it, and gives the number that stands for it |
| `pour_open` | `u32 -> u32 -> mut (vec u8) -> result u32 u32 / alloc, fs.read, state` | As `pour_input`, for the open file with the first number |
| `close_file` | `u32 -> result () u32 / fs.read` | Closes the file, and the number may stand for another one later |
| `map_open` | `u32 -> result u32 u32 / fs.read` | Puts the open file with this number into the memory of the program and gives a number for the view. `err 38` says that the target or this file has no such view, and `err 12` that there is no room |
| `map_bytes` | `u32 -> bytes / fs.read` | The bytes of a view. They end with `drop_map`, so only [`fs.map_read`](../std/fs/fs.lyr) should ask |
| `drop_map` | `u32 -> result () u32 / fs.read` | Ends the view |
| `pour_random` | `u32 -> mut (vec u8) -> result u32 u32 / alloc, random, state` | The same for as many bytes that nobody can guess as the first input says |
| `take_text` | `ref string -> result string u32 / fs.read` | The text of a file, or `err 84` if it is no UTF-8 |
| `take_facts` | `u32 -> ref string -> result (u32, u32, u32, u32, u32, u32) u32 / fs.read` | The mode, the nanoseconds of the last change, the size and the seconds of that change. The last two are two words each, the low one first. A first input of 1 goes along a link and 0 does not |
| `take_names` | `ref string -> result string u32 / fs.read` | What a directory holds: for each name a letter for its kind, the name and a NUL. The letters are `f`, `d`, `l` for a link, `o` for anything else and `?` if the file system does not say |
| `take_link` | `ref string -> result string u32 / fs.read` | The text that a link keeps |
| `take_folder` | `() -> result string u32 / fs.read` | The directory in which the program runs |
| `make_folder` | `u32 -> ref string -> result () u32 / fs.write` | Makes a directory with this mode |
| `set_mode` | `u32 -> ref string -> result () u32 / fs.write` | Gives what stands at the path this mode |
| `drop_file` | `ref string -> result () u32 / fs.write` | Removes a file or a link |
| `drop_folder` | `ref string -> result () u32 / fs.write` | Removes an empty directory |
| `drop_tree` | `ref string -> result () u32 / fs.read, fs.write` | Removes a directory and all that is in it. It opens each directory below the one that holds it and goes along no link, so another program cannot lead it elsewhere |
| `move_path` | `ref string -> ref string -> result () u32 / fs.write` | Gives a file or a directory another path |
| `link_path` | `ref string -> ref string -> result () u32 / fs.write` | Gives a file a second path |
| `point_path` | `ref string -> ref string -> result () u32 / fs.write` | Makes a link with the first text at the second path |
| `save_text` | `u32 -> ref string -> ref string -> result () u32 / fs.write` | The text becomes the file, goes to its end or becomes a new file: 0, 1 or 2 |
| `save_bytes` | `u32 -> ref string -> bytes -> result () u32 / fs.write` | The same for bytes |
| `copy_path` | `ref string -> ref string -> result () u32 / fs.read, fs.write` | The second path gets the bytes and the mode of the first. Follow links to a regular source. A directory gives `err 21`, other special files `err 22`. If both lead to one file, the answer is `err 22` and the file stays as it is, subject to the [limits of WASI](../build/wasm.md#files) |
| `give_turn` | `() -> () / async` | The other tasks of the scope run before the caller goes on, see [turns](../interpret/ownership.md#turns-of-tasks) |
| `pass_time` | `u32 -> u32 -> () / async` | The caller goes on once so many seconds and nanoseconds have passed, and the other tasks run until then, see [times](../generate/turns.md#tasks-that-wait-for-the-host) |
| `run_command` | `u32 -> u32 -> ref string -> result (u32, string) u32 / async, process` | The same as above, and the other tasks run until the program ends, see [programs](../generate/turns.md#programs-beside-the-tasks) |
| `pour_file` | `ref string -> mut (vec u8) -> result u32 u32 / alloc, async, fs.read, state` | The same as above, and the other tasks run until the file is read, see [files](../generate/turns.md#files-beside-the-tasks) |
| `take_text` | `ref string -> result string u32 / async, fs.read` | The same for the text of a file |
| `pour_input` | `u32 -> mut (vec u8) -> result u32 u32 / alloc, async, io, state` | Waits for the next bytes of the standard input. One that is given up has taken none |
| `open_port`, `read_port`, `drop_peer`, `pair_peers`, `take_peer`, `call_peer`, `pour_peer`, `tell_peer` | See [connections](#connections) | Connections over TCP |
| `take_signal` | `() -> result u32 u32 / async, process` | The number of the next signal, 1, 2 or 15, once `watch_signals 1` has succeeded. It has no form without `async` |
| `find_host` | `ref string -> result string u32 / async, net` | The addresses of a host, see [names of hosts](#names-of-hosts) |

- An `err` holds the number that the system gives the error.
- The name chooses the operation, in whatever module it stands. The declaration
  must have the type and the effect of the table, one of the two for
  `run_command`, `pour_file`, `pour_input` and `take_text`. So a program may declare an operation
  itself, but it cannot say that reading a file does something less.
- `pour_file`, `pour_input`, `pour_open` and `pour_random` change the vec as
  `vec.append` would.
  `err 12` says that its provider has no room for all of a file or for all that the
  program wants, and then none of the input is taken. After any `err` the vec has the
  bytes that it had. A recorded run has the bytes, as in
  `pour_input 9 = ok (bytes "hey")`.
- Nothing closes a file that `open_file` opened but `close_file` and the end of the
  program. A directory opens too, and `pour_open` then answers `err 21`. Only if the program
  asks for 4294967295 bytes, the system may give records of the entries instead, which
  [`env.std.fs.survey`](../std/fs/survey.lyr) describes. A program of the direct compiler for macOS
  does, and an answer of 0 bytes is the end of the directory.
- `run_program` gets its words in one text, the path first, each with a NUL behind
  it, and the number of the words. If the text holds another number of them, a word
  has a NUL inside, and the answer is `err 22`.
- Any other function without a value is an [operation of the unit](handlers.md),
  whose row names it and which needs a handler.

`main` may request all of them, since the host stands behind it, as
[chapter 30](../.x/spec/30-execution.md#program-entry) says. `check_entry` of
[host.lyr](host.lyr) refuses a `main` whose row has `unsafe`, see
[EFF.HOST.011](../.x/tests/effects/host/operations.lyr).

## How a program starts

The first input of `run_command` is a sum of these:

| | What it asks for |
| --- | --- |
| 1 | The program gets the environment of this one |
| 2 | The answer has the output of the program, which is not shown |
| 4 | The text starts with the input of the program: its length in decimal, a NUL and the input |
| 8 | The input is a file, and the text starts with its path and a NUL |
| 16 | The output becomes a file, whose path and a NUL come next in the text |
| 32 | The program is killed if the task that waits for it is given up |
| 64 | The output goes to the `run_command` that starts next, and to nobody if that has no 128 |
| 128 | The input is the output of the `run_command` that started last, or nothing if that has none to give |
| 256 | The answer also has what the program writes to its error stream, which is not shown. The text is the length of the output in bytes, in decimal, a NUL, the output and the errors, each of which has to be UTF-8. Zeros can stand in front of the length. A handler answers in this form too |

The words follow behind the input and the paths. Only an operation with `async` takes the
last four. A program has one of 4, 8 and 128 at most, and one of 2, 16 and 64. Any other
sum is `err 22`, and so are a length that does not fit and a path with a NUL, before a
file is opened. Only with 128 and no output to take, an empty file without a name can come
first, so the error can be that of too many open files. A program should use [`env.std.host`](../std/host.md) and
[`env.std.process`](../std/process.md) instead, which make the sum and the text.

## Connections

At [program entry](../.x/spec/30-execution.md#program-entry), `main` may leave
`net` to the host. [EFF.HOST.057, 069 and 070](../.x/tests/effects/host/waits.lyr)
show a port lookup, a row missing `net` and a request only the program can
answer. See [#3589](https://github.com/lyren-lang/lyren/issues/3589).

A port and a connection are numbers, which the system gives. A program should use
[`env.std.net.tcp`](../std/tcp.md) instead, which does not forget to close them.

| Operation | Type | Answer |
| --- | --- | --- |
| `open_port` | `ref string -> u32 -> result u32 u32 / net` | Listens at an address and a port, where 0 stands for a free one |
| `read_port` | `u32 -> result u32 u32 / net` | The number of the port at which a listener is |
| `drop_peer` | `u32 -> result () u32 / net` | Closes a listener or a connection. Any other descriptor stays open and is an error |
| `pair_peers` | `() -> result (u32, u32) u32 / net` | Two connected ends within this program, for tasks on different workers. A program should use [`env.std.channel`](../std/channel.md) |
| `take_peer` | `u32 -> result u32 u32 / async, net` | The next caller of a listener |
| `call_peer` | `ref string -> u32 -> result u32 u32 / async, net` | A connection to an address and a port |
| `pour_peer` | `u32 -> u32 -> mut (vec u8) -> result u32 u32 / alloc, async, net, state` | How many bytes came, at most 262,144, which lie behind those of the vec then. 0 is the end, or that none were wanted. `err 12` says that the vec got no room for as many more as the second input says, or for 262,144 if that is less, and then none is taken. A task that is given up while it waits leaves the bytes of the vec as they were, but the room that it asked for stays with the vec. A recorded run has the bytes, as in `pour_peer 5 9 = ok (bytes "hey")` |
| `tell_peer` | `u32 -> bytes -> result u32 u32 / async, net` | How many of the bytes the system took. 0 means that there was no room and now there is |

`tell_peer` and `pour_peer` on ordinary descriptors complete one byte request
at a time. Cancelling the next request cannot retract the previous one.
Native [channels](../std/channel.md) use private operations on paired
ends to reserve rights, offer or receive a complete text and seal a direction.
The [driver](../generate/program_messages.lyr) keeps the two protocols separate.
Do not derive numbers from an end or mix these operations with raw byte calls.

An address has the form `127.0.0.1` or `::1`. Both operations that take one also accept
`localhost` and valid names below it for that address, as [below](#names-of-hosts).
Another text is `err 22`, and so is a port above 65,535.
For a valid port [`tcp.connect`](../std/tcp.md) then calls `find_host` and tries
each address in order until one connects. A recorded run lists these calls separately,
as in [hosts.run](../../tests/stdlib/tcp/hosts.run). The five with `async` have no form without it, and the other tasks run until they
are complete, see [connections beside the tasks](../generate/turns.md#connections-beside-the-tasks).
The number of an error is that of the system, so nobody at a port is `err 111` on Linux and
`err 61` on macOS. `named` of `env.std.host` knows both.

## Names of hosts

`find_host` gives the IPv4 and IPv6 addresses that a host has, with one space between two of
them and at most 32. A program should use [`env.std.net.dns`](../std/dns.md) instead.
[EFF.HOST.079 and 080](../.x/tests/effects/host/waits.lyr) show lookups beside each other
and a declaration without `async`.

The machine asks nobody about an address, about `localhost` and the names below it, or
about a text that can be no name. For native lookups, `/etc/hosts` has the first word, and the name servers
of `/etc/resolv.conf` the last. [The runtime](../generate/program_names.lyr) does this
itself, so other tasks run meanwhile. `err 200` says that there is no such host, 111 that no
server answered on every
system, and 5 that none had a helpful answer. Any other number is that of the
system. In [WASI 0.2 and 0.3](../build/wasm.md#connections) the
[driver](../generate/wasi3_names.lyr) asks the host asynchronously for IPv4 and IPv6.
It gives 13 for an explicit access denial, 111 for a temporary resolver failure,
200 for an invalid or unresolvable name and 5 for the other host errors.
Preview 1 refuses the operation.

## Poll imports

[Poll builds](../build/web/promises.md) and [JSPI builds](../build/web/jspi.md)
use request `J` of the parse filter.
An otherwise unknown operation with `async` and one host effect can then
name a callback supplied by the host. [operations.lyr](operations.lyr)
supplies `word_promise` (239) with a copy of the declared name below it.
[host.lyr](host.lyr) checks the row and uses the declared type for this
word. A final `mut (vec u8)` takes the same loan, effects and result
as `pour_file` with the host effect of the declaration. See
[byte replies](../build/web/promises.md#exchange-bytes).
The [poll generator](../generate/promises.lyr) or the
[JSPI filter](../coda/jspi.lyr) checks the transport types.
Built-in operations and operations whose row names themselves take
precedence. Ordinary request `I` keeps the original rules. These poll
bindings do not enter the native operation table or recorded runs.

## Handlers and recorded runs

A handler that removes `process` must answer `take_variable` as well as `run_program`
and `run_command`. A recorded run gives the value without any extra line break.
See [EFF.HOST.081 and EFF.HOST.082](../.x/tests/effects/host/waits.lyr).
In the same way one that removes `io` must answer `take_terminal`, and one that removes
`fs.read` also `map_open`, `map_bytes` and `drop_map`, see
[EFF.HANDLE.216 to EFF.HANDLE.219](../.x/tests/effects/handlers/host.lyr).

A clause for `run_command`, `pour_file`, `pour_input` or `take_text` answers it with and without
`async`, as [EFF.HOST.052](../.x/tests/effects/host/waits.lyr) shows. A recorded run has
both by the same name, the ones with `async` in the order in which the tasks start them.

The scheduler of the program answers `give_turn` and `pass_time`. So `pass_time` names
`async` and not `clock`, which a handler could then no longer answer as a whole, and no
recorded run has them, and nothing else than its order shows that a task gave its turn.
In the evaluator and in a test the clock of `pass_time` is a number that starts at zero,
so no run waits. `take_time` reads another clock there, that of the recorded run.

## Where they run

A [native program](../generate/program.md) asks the system. The
[evaluator](../interpret/) and the generated program of a test read the answers from
a [recorded run](../interpret/record.md), so they give the same result on every
machine. Without one they stop at the first operation.

| | In a native program |
| --- | --- |
| An argument that is no UTF-8 | The program ends with status 1 and `An argument is not text`, since a `string` holds text |
| The input | Comes in pieces of at most 256 KiB |
| A path with a NUL | `err 22`, without asking the system, which would open the file of the part before it |
| A name in a directory or a link that is no UTF-8 | `err 84` |
| A stream other than 1 and 2 | `err 9` |
| A started program | Has the three streams of this one and an empty environment, unless `run_command` says otherwise. An input comes from a file without a name, so the program can read it late or not at all. Its path is used as it is, without a search. One that a signal ends has the status 128 and the number of the signal |
| A program that does not start | An `err`, never a status that the program could have given |
| Order | What `log`, `print` or `println` writes is out before an operation writes |
| Room | The texts that a program holds and the [few that end late](../generate/runtime.md#room-of-texts) share [158 MB](../generate/program.md) with its arrays, and it says that the text space is full after that |

## How it works

[operations.lyr](operations.lyr) of the parse filter gives such a declaration the
value that a program could write if the operation were a word of the prelude:

```text
let take_text : ref string -> result string u32 / fs.read :=
  | path -> TAKE_TEXT path
```

`TAKE_TEXT` stands for a name that no source can spell. Its fact is the code of the
operation, as the code of `log` is 12. [host.lyr](host.lyr) gives that word its type, so
the ordinary rules compare it with the signature. A declaration is an ordinary
function then: a program names it, passes it and calls it with a part of its inputs.

If a handler has a clause for `take_text`, the call is a request that asks the handlers
first, see [handlers.md](handlers.md#how-it-works). Without such a clause nothing looks
for one.

In a native program such a call is one of a function of
[program_host.lyr](../generate/program_host.lyr),
[program_files.lyr](../generate/program_files.lyr) or
[program_tree.lyr](../generate/program_tree.lyr), as `host_text`, see
`operation_function` in [host.lyr](../generate/host.lyr) of the generator. That of a
test joins the functions of the same names in
[test_host.lyr](../generate/test_host.lyr), and the evaluator has `ask_host` in
[host.lyr](../interpret/host.lyr).

An effect word has one bit for all requests of a row, `effect_asks`, and names which
ones they are, as it names the regions that a row writes to. So `io` and `clock` are
two names of one bit, and `/ clock, e` leaves `io` for the letter. In the row of an
input the letter then holds no `clock`, since a handler may answer it there. See
[masks.lyr](masks.lyr) and [rows.lyr](rows.lyr).

The text of `install_operations` gives the length of each name by one character
before it, `0` for none up to `9` for nine and then `:` for ten and `;` for eleven.

To add an operation, give it a name in `install_operations`, a code in
`asked_operation` of [host_words.lyr](host_words.lyr), a type in `operation_type`, a
function of both runtimes in `operation_function` and its spelling in
`recorded_form` of the evaluator. A new effect is a word of
`host_effect_of` in [tree.lyr](tree.lyr) and a name in `request_of`.
