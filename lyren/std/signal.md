# Signals

[Standard library modules](modules.md)

`env.std.process.signal` tells a program of SIGINT, which Ctrl-C sends, of SIGTERM, and of
SIGHUP, which comes when its terminal closes. So it can restore a setting, remove a file or
finish a request before it ends.
[Chapter 19](../.x/spec/19-services.md#awaited-signals) has the rules.

```text
let serve : () -> () / ...

let until_stopped :=
  | (s : mut signal.listener) -> (
    let stop := future (let _ := signal.next s; ());
    (race (future (serve ()), stop)).await
  )

let main :=
  | () -> match signal.listen until_stopped with
    | ok _  -> log "stopped"
    | err _ -> log "nobody tells of signals here"
```

If the signal wins the `race`, the other work is given up and its
[`defer`](../.x/spec/21-resources.md) cleanup runs. [ends.lyr](../../tests/stdlib/signals/ends.lyr)
is a whole program.

| Function | What it does |
| --- | --- |
| `listen body` | Runs `body` with a listener. Meanwhile these signals are events and end nothing |
| `next listener` | Waits for the oldest event, `interrupt`, `terminate` or `hangup`, while the other tasks go on |

- **Without `listen` nothing changes.** An import alone asks the system for nothing, and a
  signal ends the program as always.
- **`listen` gives the signals back** on every way out of `body`, after its cleanup.
  Events that nobody took are gone then, and the next Ctrl-C ends the program. So leave the
  body before work that should not hold up the user.
- **A second Ctrl-C does not cut a cleanup short.** At most one event of each kind waits,
  and `next` gives the older one first. A wait that is given up
  [takes none](../../tests/stdlib/signals/kept.lyr).
- **`err busy`** is the answer inside of another `listen`.
- **Under `nohup` there is no `hangup`.** A program that was started with SIGHUP ignored
  keeps it so, and [`listen`](../../tests/stdlib/signals/hangup.lyr) tells of the other two.
- **A closed terminal takes no output.** After `hangup` a `log` there ends the program
  with status 1, and no cleanup behind it runs. So restore and save first, and report last.
- **`err (unavailable denied)`** is the answer if the program was started with SIGINT or
  SIGTERM ignored, as by a shell that starts it in the background, or with one of the
  three blocked, and while a task of the program runs on
  [another thread](../generate/turns.md#tasks-on-other-workers) or calls it there, see
  [worker.lyr](../../tests/stdlib/signals/worker.lyr). On Linux it needs `/proc` to see
  that.
- **A program that starts meanwhile** has the signals
  [as usual](../../tests/stdlib/signals/beside.lyr). Ctrl-C reaches it too, since a terminal
  sends the signal to all programs of a command.
- A computation that never waits holds up the events. Put `give_turn ()` into its loop.

Native programs for Linux x86-64 and macOS have this. The generator makes them, since
[next_coda](../coda/host.md) does not take the two operations yet. A program for
WebAssembly or Windows that listens is refused. In a
[recorded run](../../tests/stdlib/signals/given.run) `take_signal` gives the number of the
signal.

## How it works

The first thread [blocks](../generate/program_signals.lyr) the signals. So no code runs at
a signal, and the system keeps one of each kind. Each look of the event loop takes what has
come as one batch. A wait adds a descriptor that the next signal makes readable, a
`signalfd` on Linux and a kqueue on macOS, so it ends at once, and the loop asks for nothing
while it sleeps. `listener` has a public constructor, as
[`line`](channel.md) has one, but `next` outside of a `listen` is an error.
