# An HTTP server

[Examples](../README.md)

A server that keeps notes in memory, written in the [full dialect](../../../build/next.md)
to see how far the language carries a program of this kind. It speaks HTTP/1.1 with
connections that stay open, on 127.0.0.1 alone.

```text
$ lyr build lyren/compiler/examples/http/server.lyr --out server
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

`/nap` answers after a second. Eight of them at once take one second in all.

| File | What it holds | What it may do, by its types |
| --- | --- | --- |
| [message.lyr](message.lyr) | Requests and replies as values | Nothing, or `fail refusal` |
| [json.lyr](json.lyr) | JSON for the replies | Nothing |
| [notes.lyr](notes.lyr) | The notes, as a log in an arena | `state` |
| [app.lyr](app.lyr) | The routes | `state`, and no `net` or `async` |
| [input.lyr](input.lyr) | The pieces that a client sent | `state` |
| [connection.lyr](connection.lyr) | Connections and their time limits | `net`, `async`, `state` |
| [server.lyr](server.lyr) | `main` | `io` as well |

[spec.lyr](spec.lyr) tests the answers without a connection, with `lyr test`.
[visit.lyr](visit.lyr) is a seat of the server and a client in one program. The
[transcript](transcript.txt) has both runs.

## What the language does here

- A failure of any function below `answer` is a reply. `refuse 404 "no such note"` stands
  where the note is missing, the row `fail refusal` carries it, and one `attempt refusal`
  takes it. A full heap goes past that `attempt`.
- A route is a sum, and one match takes route and method together. Without the arm for
  `nap` the checker names the missing case, `(post, nap, _)`.
- `u32 n` for a parsed number needs the guard before it. The slices of a body need theirs.
- `race` of a read and a pause is the time limit, and `join` of the seats is the
  concurrency. No seat needs a lock, since the row of `notes.read` admits no `async`.

## What gets in the way

Observed on 26 December 2026 at `ef86996`:

- **The program ends.** Nothing gives back a text that was built. After about 140,000
  answers of `/` the server stops with `the text space is full` and status 3. With
  `lyr build --memory 1024` it is 559,000.
- **A local arena costs a few bytes for good.** Each opening keeps a copy of its name in
  the memory behind the machine. A loop that opens `arena 10` ends after about 398,000 rounds
  with status 1 and no message. So `input.lyr` opens one only for a request in pieces.
- **`tcp.accept` takes no handler with `state`.** That is unsupported `sync` for any function
  that waits and takes another one. So a seat asks the operations of the host itself, and
  the promise that a connection is closed is gone.
- **A cell takes no value from the heap** through a `ref` in native code. The log lies in
  a declared arena for that reason, which holds 1,000 entries and gets none back. So a
  removal needs an entry, too.
- **A handler cannot be the store.** Its clauses may not fail, so they cannot allocate,
  and they hold no loan of a cell. A function with an open handler may not wait either.
- **The seats are counted in the source.** A `fork` may not share the cell, and a `join` has
  a fixed number of children. A `join` of six seats in `serve` stops the generator
  with `Out of fuel`. In a function of its own one of eight passes, and one of twelve does not.
- **A long chain of calls in one file is too deep.** The checker reads a function where it is
  first used, so with `main` on top it nests them all. The lint wants that order. When
  connection.lyr and server.lyr were one file, this reached the limit on depth.
- `fields (..old, keep := false)` is unsupported, so `taken` in message.lyr writes all
  fields of a record again.

It is no server for the open network: there is no TLS, no `Transfer-Encoding`, no answer
to `Expect`, and a client that sends its head byte by byte costs more than it should.
