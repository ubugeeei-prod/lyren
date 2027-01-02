# What a program asks of the host

`next_coda` lowers the effect `io` in [Program mode](README.md) and these requests:

| In the source | In the module |
| --- | --- |
| `print`, `print_error`, `write_output` and `write_error` of [`env.std.host`](../std/host.md), and any [operation](../elaborate/host.md) `give_text` or `give_bytes` | A call of `rt_give`, which answers 0 or the number of the error |
| `argument` | A call of `rt_argument`, which answers the place of a text or 0 |
| `is_terminal` and `size` of [`env.std.terminal`](../std/terminal.md) | One `ioctl` in a program that [names the system](files.md#a-program-for-a-processor), and `none` in a command |
| `debug` of [`env.std.io`](../std/io.md) | Calls of the printers for the error output, see [below](#the-error-output) |

[host.lyr](host.lyr) has the imports and the calls, [host_rt.lyr](host_rt.lyr) the functions
behind them and [aside.lyr](aside.lyr) the printers for the error output. A function stands in
the module only if something calls it.

[Program operations](programs_rt.lyr), [float 128 helpers](quads.lyr),
[line transfers](line_transfers.lyr) and [Linux host lookup](names.lyr) share
a 32-bit mask. The last bit requests all the lookup functions together.
Each has its own id. The [socket helpers](sockets.lyr) start at
`pages_first + 32`, after the full mask for [pages](pages.lyr) and
[decimal digits](text_digits.lyr), and use a separate mask.
[Module output](output.lyr) merges
each function's requests into the corresponding masks. A
[single component](../../tests/compiler/wasm/command/quad_dials.lyr) can call
both `rt_quad_fused` and `rt_record_finish`.

## The effect

`io` changes neither the inputs nor the results of a function, since an operation answers an
error as a value. So a row may have it like `log`, and nothing is made for it. The order of
the calls is that of the source, because no pass of Coda moves or drops a call of an import,
a `write` or a `send`.

The host stands behind `main` alone. In Library and World mode a row with `io` stays
`unsupported effects`, as does one with an operation of the program in every mode. `net`
needs a program for [Linux](suspension.md#waits-for-a-connection) or a [component with
sockets](command.md#connections), and `process` one for
[Linux](suspension.md#waits-for-a-program).
`fs.read`, `fs.write`, `pour_input`, `take_terminal`, `clock` and `random` need a
[command](files.md), or a request that [names the
system](files.md#a-program-for-a-processor). Any other operation with `io` is an
`unsupported expression` at its declaration. An operation that a
handler of the program answers is one too.

## Who writes what waits

What `log`, `print` and `println` of `env.std.io` write waits in the buffer that every Coda
program has. `rt_give` keeps nothing itself. It gives its bytes to the system at once, and the
buffer goes out in front of them, on whichever stream they are. So the order of the calls is
that of the bytes, and a program learns whether the system took them.

| The program | The buffer |
| --- | --- |
| Returns from `main`, or fails | Goes out in front of the value, or of the line on the error output |
| Gives an `exit` | Goes out in `rt_exit` |
| Traps, or runs out of stack | Goes out before the status, see [how a program ends](../../coda/system/README.md#how-a-program-ends) |

## What a failed write reports

- `rt_give` writes until all bytes are out. It answers the number of the system for an
  error, 5 if the system takes nothing and 9 for a stream other than 1 and 2, as the
  [generator](../generate/program_host.lyr) does.
- On macOS a pipe that nobody reads is the error 32, which `env.std.host` calls `closed`. On
  Linux the signal ends the program, as it ends a generated one that comes through Coda.
- A line of `debug`, or of `main failed with`, that the error output does not take ends the
  program with status 1.
- Output that waits and gets lost ends the program with status 1. The generator says `The
  output could not be written` then, and a Coda program says nothing.

`send` of Coda leaves the reason out on macOS, and a module with one leaves the signal of a
closed pipe as it is. So an `M` behind the `P` of the request asks for a module that calls
`write`, `__error` and `memcpy` of C instead, as the `M` of the
[lifter](../../coda/lift/README.md#on-macos) does. Such a module has no `send` at all.

## Arguments

`rt_argument` asks the [services of the process](../../coda/graph/imports.md#services-of-the-process),
checks that the argument is UTF-8 and copies it to a record like that of a literal. The
records have 128 pages of their own behind the heap, which cost nothing until something is
written there. Each argument is copied once, when the program first asks for it. So a loop
that asks again takes no room, and no text of an argument ever goes back.

| | |
| --- | --- |
| No argument has this index | `none`, also for 4294967295, whose next number is that of the program's name |
| It is no UTF-8 | `An argument is not text`, status 1 |
| The 128 pages are full | `Not completed: the text space is full`, status 3. Linux passes 6 MiB at most and macOS 1 MiB, so this does not happen there |

The lowerers for the six Linux processors and for macOS have these services and `send`, and
so have `compile_wasi` and `compile_component`. All others answer `unsupported imports` for
arguments.

A command of WASI Preview 1 imports `args_sizes_get` and `args_get` itself, see
[arguments_rt.lyr](arguments_rt.lyr). With the services `compile_wasi` would add a page of
its own and let the memory grow, so each access of the program would compare its address. The
host writes all arguments to the 128 pages at once, and the records stand behind them, so an
argument that a program asks for takes its length twice.

## The addresses of a name

`find_host` in a program for Linux keeps [these rules](../elaborate/host.md#names-of-hosts)
with [functions](names_code.lyr). Other tasks wait only while one reads `/etc/hosts`,
`/etc/resolv.conf` or `/dev/urandom`:

- A lookup is a block of 10,392 bytes from the heap of the texts with its phase, its
  socket, the time that its server has, and what it found. A turn goes on with it until it
  has to wait, as a [row for `ppoll`](suspension.md#waits-for-a-connection) with that time.
- A server gets a datagram for each family, and a stream if its answer was cut off. `search`,
  `domain`, `ndots`, `timeout` and `attempts` count, and the last of each stands.
- A task that is given up closes the socket and gives the block back.

The functions are a [text](word_code.lyr) that `coda_finish` turns into blocks. The
[programs](../../tests/compiler/coda/next/find_programs.txt) ask a name server of
[the suite](../../tests/compiler/coda/next/names_server.lyr), which writes its port and its
own two files into them.

## In a command of WASI

An `I` behind the `P` of the request asks for a module that becomes a [command of
WASI](../build/wasm.md#lyren). [command.md](command.md) describes what differs
there. `main` returns for `success`, and `stop` ends the program for a failure. The service
`exit` would ask for a page of memory in Preview 1, and a component has none.

The memory has 1,023 pages in place of 4,096, and those for the arguments are among them. A
module takes them all when it starts, though an engine spends nothing on one that the
program does not touch. Node.js 22 crashes once it compiles a module with 1,024 or more for
speed.

## The error output

The printers of values write to the output. While `aside_off` is set, the same functions of
this filter emit a twin of each that fills the buffer of [err_rt.lyr](err_rt.lyr). So `debug`
and `main failed with` show texts and floats as the output does.

`debug x` writes for any type that `main` may give, also behind a loan, and gives `x` back.
It shows a vec or a slice as an array, and an exclusive loan as what stands in its place.
Any other type is an `unsupported expression` at the call.

## For texts made at run time

These functions ask for nothing but where the bytes of a text start and how many there are. So
`print "${n}"` needs only the text. Whoever gives texts an owner has to know two things:

- A literal lies in front of the heap and the text of an argument behind it. Neither may go
  back, so a drop has to compare the address with both ends of the heap first.
- `rt_give` reads its bytes during the call, so a text may end right behind it.
