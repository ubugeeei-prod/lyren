# An HTTP server

[Examples](../README.md)

A server that keeps notes in memory, written in the [full dialect](../../../build/commands.md)
to see how far the language carries a program of this kind. It speaks HTTP/1.1 with
connections that stay open, on 127.0.0.1 alone.

```text
$ lyr build --memory 1024 lyren/compiler/examples/http/server.lyr --out server
$ ./server 8080
http://127.0.0.1:8080/
```

```text
$ curl -d tea http://127.0.0.1:8080/notes
{"id":1,"text":"tea"}
$ curl http://127.0.0.1:8080/notes
[{"id":1,"text":"tea"}]
$ curl -X DELETE http://127.0.0.1:8080/notes/1
{"id":1,"text":"tea"}
```

`/nap` answers after a second. 32 of them at once take one second in all.

Four [workers](../../../generate/turns.md#tasks-on-other-workers) with eight seats each
serve 32 connections at a time. Workers share no memory, so one of them owns the notes. A
seat sends it the method, the path and the body of each request that is about notes, over a line of
[`env.std.channel`](../../../std/channel.md), and gets the finished reply. All other
requests stay with the worker of the seat.

Answers a second with 8 connections, on a machine with 4 cores that also ran the client,
the mean of three runs on 26 December 2026:

| Request | One worker | Four workers |
| --- | --- | --- |
| `/` | 22,000 | 67,000 |
| `/notes/1` | 17,000 | 19,000 |

A note is so little work that the way to another worker and back costs about as much. So
four workers answer hardly more of these than one, and need more than twice the time of the
processors for it. An owner pays off where most requests do not need it, or where each worker has more to do.

| File | One entry point | Effects allowed by its signature |
| --- | --- | --- |
| [message.lyr](message.lyr) | `read_head` parses the request | `fail refusal` |
| [json.lyr](json.lyr) | `show` prints JSON | `diverge` |
| [notes.lyr](notes.lyr) | `add` records a note | `state, alloc, fail oom` |
| [app.lyr](app.lyr) | `answer` builds a reply | `state, alloc, fail oom, diverge` |
| [desk.lyr](desk.lyr) | `decided` contacts the owner of the notes | `net, async, state, alloc, diverge` |
| [input.lyr](input.lyr) | `answered` discards a consumed request | `state, diverge` |
| [connection.lyr](connection.lyr) | `seat` serves a connection | `net, async, state, alloc, fail oom, diverge` |
| [server.lyr](server.lyr) | `main` starts the workers | `io, net, async, state, alloc, fail oom, diverge` |

[spec.lyr](spec.lyr) tests the answers without a connection, with `lyr test`.
[visit.lyr](visit.lyr) is a seat of the server and a client in one program. The
[transcript](transcript.txt) has both runs.

## Read the effects of a route

Start with a missing note. Which failures can reach the caller of `answer`?

1. In [app.lyr](app.lyr), `kept` calls `notes.read`. A [named row](../../../.x/spec/28-computation.md#rows)
   groups the effects shared by reading, adding and removing notes.
   `let note_store : effect := (state, alloc, fail oom)` lets `kept` write
   `/ note_store, fail refusal`. The extra entry comes from `refuse 404`.
2. `routed` can also render JSON via `shown` and `json.show`, so it adds
   `diverge`. That entry stays outside `note_store`. Adding it to the
   shared row would also widen the contract of `kept`.
3. `answer` handles `fail refusal` with `attempt refusal` and turns it into
   an HTTP reply. A full heap can still raise `fail oom`. The public
   signature spells out `/ state, alloc, fail oom, diverge` so a change to
   the private row cannot silently expand the public contract.

For a short internal helper, a clause with typed inputs and result can
leave its effects to inference. Compare [EFF.ROW.832–835](../../../.x/tests/effects/rows/named.lyr).
The expanded and named rows give the same results. In both, the helper
`respond` handles only `fail u8`. Removing `fail oom` from the public
signature of `reply` makes the checker reject it. So does adding `log`
to the private row even if the body of `read` stays the same. Callers
rely on the declared allowance.

## What the language does here

- A route is a sum, and one match takes route and method together. Without the arm for
  `nap` the checker names the missing case, `(post, nap, _)`.
- `u32 n` for a parsed number needs the guard before it. The slices of a body need theirs.
- `race` of a read and a pause is the time limit, and `join` of the seats is the
  concurrency of a worker. No seat needs a lock, since the row of `notes.read` admits no `async`.

## What gets in the way

Observed on 26 December 2026:

- **The program ends.** Its texts end with their owners, and the bytes of a
  connection with its arena, so it needs no more room the longer it runs: 1.3 MB after
  1,400,000 answers.
  But the process linker gives each worker a budget of instructions. With `--memory 1024`
  the first worker stops with `Out of fuel after 5120 billion steps` after about 6,000,000
  answers of `/`, or 1,000,000 of `/notes/1`. The others go on without it if they do not
  need it, and clients that it had wait in vain.
- **A cell takes no value from the heap** through a `ref` in native code. The log lies in
  a declared arena for that reason, which holds 1,000 entries and gets none back. So a
  removal needs an entry, too.
- **A connection stays open if its seat runs out of memory.** The seat should catch that and
  close it. But with one more `attempt` in `seat` the generator stops with `Out of fuel`.
- **A handler cannot be the store.** Its clauses may not fail, so they cannot allocate,
  and they hold no loan of a cell. A function with an open handler may not wait either.
- **The seats are counted in the source.** A `join` has a fixed number of children. One of
  six seats in `serve` stops the generator with `Out of fuel`. In a function of its own one
  of eight passes, and one of twelve does not.
- **A long chain of calls in one file is too deep.** The checker reads a function where it is
  first used, so with `main` on top it nests them all. The lint wants that order. When
  connection.lyr and server.lyr were one file, this reached the limit on depth.
- `fields (..old, keep := false)` is unsupported, so `taken` in message.lyr writes all
  fields of a record again.

It is no server for the open network: there is no TLS, no `Transfer-Encoding`, no answer
to `Expect`, and a client that sends its head byte by byte costs more than it should. A
request in more than 500 parts ends its connection.
