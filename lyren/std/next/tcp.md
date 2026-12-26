# Connections over TCP

[Library modules of the next dialect](README.md)

`env.std.net.tcp` talks to other programs over TCP. What waits for one of them has the
effect `async`, so the other [tasks](../../.x/spec/29-concurrency.md) run meanwhile, and
everything here has `net`. An `err` holds an [`io_error`](host.md) of `env.std.host`.

```text
$ cat answer.lyr
let env.std.net.tcp
let env.std.host.(io_error)

// Answer one caller with the bytes that it sent.
let main :=
  | () -> tcp.listen "127.0.0.1" 7000 (
    | port -> tcp.accept port (| peer -> answered peer)
  )

let answered : tcp.stream -> result () io_error / async, net, diverge :=
  | peer -> match tcp.read peer 4096 with
    | err cause -> err cause
    | ok data   -> tcp.write peer data
```

| Function | What it does |
| --- | --- |
| `listen host port body` | Listens at an address of this machine while `body` runs, which gets the `listener`. The port 0 stands for one that is free |
| `port_of listener` | The number of the port |
| `accept listener body` | Waits for the next caller and gives `body` the `stream` to it |
| `connect host port body` | Calls a port and gives `body` the `stream` |
| `read stream most` | The next bytes: at least one, and at most `most` or 65,536. No bytes mean that the other end sends no more. If `most` is 0, there are none at once |
| `write stream data` | Sends all bytes, and waits while the other end has no room |

`listen`, `accept` and `connect` give what `body` gives, or the error that kept it from
running. An address is four numbers as in `127.0.0.1`, for IPv4. Names of hosts and IPv6
are missing. If nobody listens at a port, `connect` says `refused`.

[echo.lyr](../../../tests/next/tcp/echo.lyr) is a server and its client in one program,
as two tasks of a `join`.
[crew.lyr](../../../tests/next/tcp/crew.lyr) answers on several
[workers](../../generate/turns.md#tasks-with-connections), which all accept from one listener.

## What this version does not do

A connection is the number that the system gives it, and `body` is what makes sure that
it is closed. That is for the time being:

- **A stream can leave its `body`.** Nothing stops a program from giving it back. Then it
  names a closed connection, or a later one that got the same number.
- **A task that is given up closes nothing.** If a `race` drops a task inside of a `body`,
  its connection stays open until the program ends.
- **What a program receives stays in its memory** until it ends, as with
  [files](../../generate/program.md#operations-of-the-host). So a server that receives
  some megabytes in all stops with `the text space is full`.

In the final form a stream is an owned value that closes itself where its owner ends, as
`TcpStream` of Rust. The type then refuses the first of these and mends the second. It
needs [destruction](../../.x/spec/26-destruction.md) of values that a program defines.
The way there:

1. `listener` and `stream` become types with a destructor that calls `drop_peer`.
2. `accept` and `connect` get forms that give the stream itself. `read` and `write` borrow
   it and keep their names.
3. The forms with a `body` become short functions over those, so programs go on to work
   until they change.

The [operations of the host](../../elaborate/host.md#connections) stay as they are.
