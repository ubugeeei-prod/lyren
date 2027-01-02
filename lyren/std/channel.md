# Texts between tasks

[Standard library modules](modules.md)

`env.std.channel` sends texts from one task to another, also to one on another
[worker](../generate/turns.md#tasks-on-other-workers). Workers share no memory. So if
several need one value that changes, one worker owns it, and the others ask that one:

```text
let keeper : ref line -> ref (cell u32) -> () / async, net, alloc, state, diverge :=
  | end words -> match channel.receive end with
    | ok (some text) -> (
      cell.set words (cell.get words + u32 (str.len (string.view text)));
      let answer := "${text} is kept";
      let _      := channel.send end (string.view answer);
      keeper end words
    )
    | _ -> ()
```

[owner.lyr](../../tests/stdlib/channel/owner.lyr) is the whole program, with one worker
that owns the value and two that ask.

| Function | What it does |
| --- | --- |
| `open body` | Lends both ends to `body` and closes them on return, failure or cancellation |
| `pair ()` | Makes a line and gives both ends away, for tasks that outlive the function. The program has to close them |
| `close end` | Closes an end. No task may use it any more |
| `send end text` | Sends a text. The task waits while the line is full |
| `receive end` | Waits for the next text. After draining a finished or closed direction it always gives `none` |
| `ask end text` | Sends a text and receives the one that answers it |
| `finish end` | Says that no text follows. The other end can still send |

Both ends can send. The table describes native programs.

- **Each end admits one sender and one receiver.** A competing operation gives
  `err occupied`. An `ask` takes both rights together and keeps them until it ends.
- **Each direction holds 32,768 units.** A text costs its length in bytes,
  or one unit for an empty text. A text that fits waits for all its room at
  once. A larger text waits for a receiver. Two tasks sending long texts
  without receiving can wait for each other forever.
- **A seal takes no space.** After `finish`, another `finish` succeeds but
  sending gives `err closed`. The reverse direction stays open.
- **`open` owns both ends.** It closes the first and then the second before the
  caller sees the outcome, as the [recorded run](../../tests/stdlib/channel/cleanup.run)
  shows. `body` has them on loan and may
  [give none of them away](../../tests/stdlib/channel/returned.lyr). Use `pair` when the
  caller needs to [keep an end](../../tests/stdlib/channel/kept.lyr) or close it explicitly.
  The checker does not see whether a program uses an end of `pair` after its `close`.
  A function without a name writes the types of its inputs, as in
  `| (near : ref line) (far : ref line) -> ...`. What `body` gives has to be an owned
  value, such as a `string`. The checker cannot tell an unrelated `str`, function or
  future from one that holds an end, so it stops the use of either. The constructor
  `held` is public, so a program can still make an end of a bare number.
- **A task leaves its worker only without `fail` in its effects**, as
  [turns.md](../generate/turns.md#tasks-on-other-workers) says. So `receive` answers
  with an error if it has no memory. If the task allocates itself, put
  `with attempt oom` around that.
- **What a program receives stays in its memory** until it ends, as with
  [connections](tcp.md#what-this-version-does-not-do).
- **The evaluator needs a recorded run**, as for every operation of the host. With
  [`pair_peers () = line`](../interpret/record.md#a-line-that-is-alive) it runs a model of
  the line.

## Cancellation

The [full contract](../.x/spec/51-channels.md) commits one complete text.
Before commitment a cancelled receive leaves the whole head for the next
receive. A cancelled send publishes nothing. After commitment the transfer
stands, even if the branch later loses a race. A send too large to queue
meets a receiver directly. Cancelling either before their joint commitment
releases the pairing without waiting for more room.

The [native driver](../generate/program_messages.lyr) keeps the head until
it has room for the entire text. A large transfer can split even a UTF-8
character. Only the final copy publishes the result. If a receiver withdraws,
the sender starts again at byte zero. If a sender withdraws, the receiver
waits for the next message. Neither withdrawal needs the peer to run.
An `ask` interrupted after it sent its request leaves that request sent.

The [native tests](../../tests/stdlib/channel/transcript.txt) cover cancellation
with a waiting peer, a full queue, an idle peer and a retry of a long transfer.
A recorded host with ordinary descriptor numbers retains the legacy ten-digit
framing for byte scripts. Those scripts cannot model these cancellation points.
A [line that is alive](../interpret/record.md#a-line-that-is-alive) can, and its
record names the cut.

The [scheduled probes](../.x/tests/effects/tasks/channel.lyr) compare
each interrupted run with its uninterrupted partner. On Linux x86-64 at
7423a516 the first receive after [#7797](https://github.com/lyren-lang/lyren/issues/7797)
gave `"hi"` in place of `"1000000002hi"`. In the [#7807](https://github.com/lyren-lang/lyren/issues/7807)
program the first 60,000 bytes and `"after"` arrived as one text of 60,005
bytes. Both controls delivered the original texts.

The evaluator and a compiled test now run the probes with their cuts enforced. Both
issues stay open all the same. [Chapter 51](../.x/spec/51-channels.md#stage-and-acceptance)
asks for both schedules on the drivers of every target, and these runs have the queue
on one worker of a test machine.

For a live probe, use the `cases` reader built by the
[replay recipe](../.x/tests/reproduce.md) in `$work`. Extract the
sources without the schedule annotations in a pipe. Such a run enforces no cut.

```bash
shard=lyren/.x/tests/effects/tasks/channel.lyr
for i in 0 1 2 3; do
  { printf 'S%d\n' "$i"; sed '/^  environment  *:=/d' "$shard"; } |
    "$work/cases" > "$work/line.bin"
  head -z -n1 "$work/line.bin" | tr -d '\0' > "$work/line.lyr"
  timeout -k 1 10 "$(cat .work/boot-path)" exec --native "$work/line.lyr"
done
```

An unexpected winner gives no evidence about the requested cancellation.
Report timeout separately. Replaying a script that supplies intact texts
as independent host answers would assume the behavior being tested.

## How it works

A line between workers is a queue in memory that all threads of the program share, and
only the runtime can reach it. A text goes there and comes out again without the system.
The system has a part only if the receiver sleeps, and then the sender wakes it. The
receiver first looks for the answer for a moment, since that is often sooner there than a
thread wakes. [turns.md](../generate/turns.md#lines-between-workers) has the details.

A single worker uses the same queues. Each direction has another 8192 bytes
for lengths. The shared store fits 96 live lines. If no slot is available,
creation returns an error. The effect is `net`, as for
[`pair_peers`](../elaborate/host.md#connections).

## What is missing

[Chapter 21](../.x/spec/21-resources.md) has a channel for every type that may
go to another task. Its ends are owned values that close themselves, and the program says
how many values fit. This version takes texts only, so a program has to write its values
as texts and read them again. Values need the generator, which already writes the result
of a `spawn` for another worker.
