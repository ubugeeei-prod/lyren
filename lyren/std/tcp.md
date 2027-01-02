# Connections over TCP

[Standard library modules](modules.md)

`env.std.net.tcp` talks to other programs over TCP. What waits for one of them has the
effect `async`, so the other [tasks](../.x/spec/29-concurrency.md) run meanwhile, and
everything here has `net`. An `err` holds an [`io_error`](host.md) of `env.std.host`.

```text
$ cat answer.lyr
let env.std.(net.tcp, host.(io_error))
// Answer one caller with the bytes that it sent.
let main :=
  | () -> tcp.listen "127.0.0.1" 7000 (
    | (port : ref tcp.listener) -> tcp.accept port answered
  )

let answered :
  ref tcp.stream -> result () io_error / alloc, async, fail oom, net, state, diverge :=
  | peer -> (
    let desk := arena 5000;
    let data := mut (vec.empty_in desk ());
    match tcp.read_into peer 4096 data with
      | err cause -> err cause
      | ok _      -> tcp.write peer (vec.view data)
  )
```

| Function | What it does |
| --- | --- |
| `listen host port body` | Listens at an address of this machine while `body` runs, which gets the `listener` on loan. The port 0 stands for one that is free |
| `port_of listener` | The number of the port |
| `accept listener body` | Waits for the next caller and lends `body` the `stream` to it |
| `connect host port body` | Calls a port and lends `body` the `stream` |
| `read_into stream most data` | Puts the next bytes, at least one, behind those of the vec `data`. The answer is how many came, and 0 is the end. If `most` is 0, the answer is 0 at once. The vec first makes room for `most` more bytes, or for 262,144 if that is less. If its provider refuses that, `read_into` fails with `oom` and has taken nothing |
| `write stream data` | Sends all bytes, and waits while the other end has no room |

`listen`, `accept` and `connect` give what `body` gives, or the error that kept it from
running. Both take IPv4 numbers like `127.0.0.1` and IPv6 numbers like `::1` or
`0:0:0:0:0:0:0:1`. An IPv6 address can end in four decimal octets with no leading
zeros. Give the address without brackets, a zone or a port. See
[ipv6.lyr](../../tests/compiler/wasm/commands/ipv6.lyr) for two listeners at once.

Both also accept `localhost` and names below it, such as `Shop.LocalHost.`, for
`127.0.0.1`. This needs no name server. For other names, `connect` uses the same
[lookup](dns.md) as `dns.lookup`. It tries the addresses in order up to the first
connection. It runs the callback only once, even if the callback fails. If no connection
stands, the last error wins. A host without addresses gives `unknown`. An invalid port
does not start a lookup. See [the recorded calls](../../tests/stdlib/tcp/hosts.run).
A `wasip2` or `wasip3` profile builds
these programs for [WebAssembly](../build/wasm.md#connections), too.

[echo.lyr](../../tests/stdlib/tcp/echo.lyr) is a server and its client in one program,
as two tasks of a `join`. The server clears one vec for the next bytes, so its memory
does not grow.
[crew.lyr](../../tests/stdlib/tcp/crew.lyr) answers on several
[workers](../generate/turns.md#tasks-with-connections), which all accept from one listener. In
[rooms.lyr](../../tests/stdlib/tcp/rooms.lyr) each connection there has a vec in an
arena of its own.

`accept` and `connect` have the effect `state`, and so may the `body` that they take, since a
vec has it.

## When a connection closes

After a successful `listen`, `accept` or `connect`, the scope owns the number and
registers [a close](../elaborate/results.md#delayed-cleanup) before calling
`body`. It calls `drop_peer` once, before the caller can see the value, catch a
failure or observe the winner of a race. The answer of `drop_peer` is discarded.
If acquisition fails there is nothing to close. Closing an accepted stream leaves
its listener open.

[Return and failure](../../tests/stdlib/tcp/released.lyr) and
[cancellation](../../tests/stdlib/tcp/cancelled.lyr) bind the same port again.
Their recorded runs also check the order of the calls.
[The two ends](../../tests/stdlib/tcp/peers.run) reuse one number for different
connections.

## Nothing may leave its scope

`body` has the listener or the stream on loan, as a `ref`, and the loan ends when `body`
does. No program may use one after that. The check of loans is a help here and no proof.
It stops programs that try

- [to return the stream](../../tests/stdlib/tcp/returned.lyr), also in a tuple, an option
  or a future;
- [to return a function that keeps it](../../tests/stdlib/tcp/captured.lyr);
- [to raise it as a failure](../../tests/stdlib/tcp/raised.lyr);
- [to return the listener](../../tests/stdlib/tcp/unbound.lyr).

Within `body` the loan goes to other functions and to the tasks of a `join`, a `race` or a
`scope`, and a listener to other workers too. A function without a name has to write the
type of its input, as in `| (peer : ref tcp.stream) -> ...`.

The checker cannot tell yet that an answer holds another loan than that of the stream. So
it also stops a program that uses a `str`, `bytes`, a `ref`, a function or a future that
`body` gave, even if it has nothing to do with the connection, by the rule for
[callbacks](../elaborate/loans.md#open-parts). Give an owned value instead,
such as a `string` or a number. `fs.open` and `channel.open` ask for the same.

## What this version does not do

**A number is no proof.** The constructors `listening` and `connected` are public, so
`tcp.connected 5` stands for whatever connection has that number. A `body` that takes the
number out of its stream can make another one after the close. To hide them needs
[opaque types](https://github.com/lyren-lang/lyren/issues/72).

**No scope gives its stream away.** A program that wants to keep one needs a form that
moves the stream out, and one close when its new owner ends. That needs
[destruction](../.x/spec/26-destruction.md) of a value that comes out of a `result`,
which the [checker](../elaborate/declarations.md#destructors) does not have yet.

1. `listener` and `stream` become types with a destructor that calls `drop_peer`.
2. `accept` and `connect` get forms that give the stream itself. `read_into` and `write`
   take a loan already and stay as they are.
3. The forms with a `body` become short functions over those.

The [operations of the host](../elaborate/host.md#connections) stay as they are.
