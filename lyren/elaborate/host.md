# Operations of the host

What the [checker](README.md) makes of a declaration that has a type and no value,
as [chapter 28](../.x/spec/28-computation.md#operations) describes it.

```lyren
let take_file : string -> result bytes u32 / fs.read

let load : string -> result bytes u32 / fs.read :=
  | path -> take_file path
```

The machine that runs the program answers `take_file`. A call has the effect
`fs.read`, so `load` has to name it. A type without the row is an effect error
at its colon, as [EFF.HOST.002](../.x/tests/effects/host/operations.lyr) shows.

| Operation | Type | Answer |
| --- | --- | --- |
| `argument` | `u32 -> option string / io` | An argument of the program, counted from zero |
| `take_input` | `() -> result (option bytes) u32 / io` | The next bytes of the standard input, or `none` at its end |
| `take_file` | `string -> result bytes u32 / fs.read` | All bytes of a file |
| `give_bytes` | `u32 -> bytes -> result () u32 / io` | Writes the bytes to a stream: 1 is the output, 2 the error stream |
| `give_text` | `u32 -> string -> result () u32 / io` | The same for a text |
| `put_file` | `string -> bytes -> result () u32 / fs.write` | The bytes become the whole file, which is new or loses what it held |
| `put_text` | `string -> string -> result () u32 / fs.write` | The same for a text |
| `run_program` | `u32 -> string -> result u32 u32 / process` | Runs a program to its end and gives its status |
| `run_command` | `u32 -> u32 -> string -> result (u32, string) u32 / process` | Runs a program as `run_program` does. In the first input 1 passes the environment on, 2 more takes what the program writes to its output, which is empty otherwise, and more gives the program an input or files, see [below](#how-a-program-starts) |
| `take_time` | `() -> (u32, u32) / clock` | Seconds and nanoseconds of a clock that never goes back |
| `take_random` | `u32 -> result bytes u32 / random` | As many bytes that nobody can guess |
| `take_text` | `string -> result string u32 / fs.read` | The text of a file, or `err 84` if it is no UTF-8 |
| `take_facts` | `u32 -> string -> result (u32, u32, u32, u32, u32, u32) u32 / fs.read` | The mode, the nanoseconds of the last change, the size and the seconds of that change. The last two are two words each, the low one first. A first input of 1 goes along a link and 0 does not |
| `take_names` | `string -> result string u32 / fs.read` | What a directory holds: for each name a letter for its kind, the name and a NUL. The letters are `f`, `d`, `l` for a link, `o` for anything else and `?` if the file system does not say |
| `take_link` | `string -> result string u32 / fs.read` | The text that a link keeps |
| `take_folder` | `() -> result string u32 / fs.read` | The directory in which the program runs |
| `make_folder` | `u32 -> string -> result () u32 / fs.write` | Makes a directory with this mode |
| `set_mode` | `u32 -> string -> result () u32 / fs.write` | Gives what stands at the path this mode |
| `drop_file` | `string -> result () u32 / fs.write` | Removes a file or a link |
| `drop_folder` | `string -> result () u32 / fs.write` | Removes an empty directory |
| `drop_tree` | `string -> result () u32 / fs.read, fs.write` | Removes a directory and all that is in it. It opens each directory below the one that holds it and goes along no link, so another program cannot lead it elsewhere |
| `move_path` | `string -> string -> result () u32 / fs.write` | Gives a file or a directory another path |
| `link_path` | `string -> string -> result () u32 / fs.write` | Gives a file a second path |
| `point_path` | `string -> string -> result () u32 / fs.write` | Makes a link with the first text at the second path |
| `save_text` | `u32 -> string -> string -> result () u32 / fs.write` | The text becomes the file, goes to its end or becomes a new file: 0, 1 or 2 |
| `save_bytes` | `u32 -> string -> bytes -> result () u32 / fs.write` | The same for bytes |
| `copy_path` | `string -> string -> result () u32 / fs.read, fs.write` | The second path gets the bytes and the mode of the first |
| `give_turn` | `() -> () / async` | The other tasks of the scope run before the caller goes on, see [turns](../interpret/ownership.md#turns-of-tasks) |
| `pass_time` | `u32 -> u32 -> () / async` | The caller goes on once so many seconds and nanoseconds have passed, and the other tasks run until then, see [times](../generate/turns.md#tasks-that-wait-for-the-host) |
| `run_command` | `u32 -> u32 -> string -> result (u32, string) u32 / async, process` | The same as above, and the other tasks run until the program ends, see [programs](../generate/turns.md#programs-beside-the-tasks) |
| `take_file` | `string -> result bytes u32 / async, fs.read` | The same as above, and the other tasks run until the file is read, see [files](../generate/turns.md#files-beside-the-tasks) |
| `take_text` | `string -> result string u32 / async, fs.read` | The same for the text of a file |
| `open_port`, `read_port`, `drop_peer`, `take_peer`, `call_peer`, `hear_peer`, `tell_peer` | See [connections](#connections) | Connections over TCP |

- An `err` holds the number that the system gives the error.
- The name chooses the operation, in whatever module it stands. The declaration
  must have the type and the effect of the table, one of the two for
  `run_command`, `take_file` and `take_text`. So
  a program may declare an operation itself, but it cannot say that reading a file does something less.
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

The words follow behind the input and the paths. Only an operation with `async` takes the
last three. A program has one of 4, 8 and 128 at most, and one of 2, 16 and 64. Any other
sum is `err 22`, and so are a length that does not fit and a path with a NUL, before a
file is opened. A program should use [`env.std.host`](../std/next/host.md) and
[`env.std.process`](../std/next/process.md) instead, which make the sum and the text.

## Connections

A port and a connection are numbers, which the system gives. A program should use
[`env.std.net.tcp`](../std/next/tcp.md) instead, which does not forget to close them.

| Operation | Type | Answer |
| --- | --- | --- |
| `open_port` | `string -> u32 -> result u32 u32 / net` | Listens at an address and a port, where 0 stands for a free one |
| `read_port` | `u32 -> result u32 u32 / net` | The number of the port at which a listener is |
| `drop_peer` | `u32 -> result () u32 / net` | Closes a listener or a connection. Any other descriptor stays open and is an error |
| `take_peer` | `u32 -> result u32 u32 / async, net` | The next caller of a listener |
| `call_peer` | `string -> u32 -> result u32 u32 / async, net` | A connection to an address and a port |
| `hear_peer` | `u32 -> u32 -> result bytes u32 / async, net` | The next bytes, at most as many as the second input says and at most 65,536. None mean that the other end sends no more. Who wants 0 has none at once |
| `tell_peer` | `u32 -> bytes -> result u32 u32 / async, net` | How many of the bytes the system took. 0 means that there was no room and now there is |

An address has the form `127.0.0.1`. Another text is `err 22`, and so is a port above
65,535. The four with `async` have no form without it, and the other tasks run until they
are complete, see [connections beside the tasks](../generate/turns.md#connections-beside-the-tasks).
The number of an error is that of the system, so nobody at a port is `err 111` on Linux and
`err 61` on macOS. `named` of `env.std.host` knows both.

## Handlers and recorded runs

A clause for `run_command`, `take_file` or `take_text` answers it with and without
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
| The input | Comes in pieces of at most 64 KiB |
| A path with a NUL | `err 22`, without asking the system, which would open the file of the part before it |
| A name in a directory or a link that is no UTF-8 | `err 84` |
| A stream other than 1 and 2 | `err 9` |
| A started program | Has the three streams of this one and an empty environment, unless `run_command` says otherwise. An input comes from a file without a name, so the program can read it late or not at all. Its path is used as it is, without a search. One that a signal ends has the status 128 and the number of the signal |
| A program that does not start | An `err`, never a status that the program could have given |
| Order | An entry of `log` is written out before an operation writes |
| Room | All texts and bytes that a program builds or reads share [158 MB](../generate/program.md) with its arrays, and it says that the text space is full after that |

## How it works

[operations.lyr](operations.lyr) of the parse filter gives such a declaration the
value that a program could write if the operation were a word of the prelude:

```text
let take_file : string -> result bytes u32 / fs.read :=
  | path -> TAKE_FILE path
```

`TAKE_FILE` stands for a name that no source can spell. Its fact is the code of the
operation, as the code of `log` is 12. [host.lyr](host.lyr) gives that word its type, so
the ordinary rules compare it with the signature. A declaration is an ordinary
function then: a program names it, passes it and calls it with a part of its inputs.

If a handler has a clause for `take_file`, the call is a request that asks the handlers
first, see [handlers.md](handlers.md#how-it-works). Without such a clause nothing looks
for one.

In a native program such a call is one of a function of
[program_host.lyr](../generate/program_host.lyr),
[program_files.lyr](../generate/program_files.lyr) or
[program_tree.lyr](../generate/program_tree.lyr), as `host_file`, see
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
