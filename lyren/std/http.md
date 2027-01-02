# Programs that answer over HTTP

[Standard library modules](modules.md)

With `env.std.http` a program is one pure function: from a request and a state to a
reply. The library reads the bytes, writes them, and keeps the state.

```lyren
let env.core.(
  effect.(fail),
  failure.(oom),
  mem.(alloc, ref),
  num.(u32),
)
let env.std.(http, http.(get, missing, post, reply, request))

let votes := (
  tea    : u32,
  coffee : u32,
)

let main :=
  | () -> votes (tea := 0, coffee := 0) |> http.serve 8080 app

let app : request -> ref votes -> reply votes / alloc, fail oom :=
  | (get "/score") v             -> http.text "tea ${v.tea}, coffee ${v.coffee}\n"
  | (post ("/vote", "tea"))    v -> voted (votes (..v, tea    := v.tea    + 1))
  | (post ("/vote", "coffee")) v -> voted (votes (..v, coffee := v.coffee + 1))
  | (post ("/vote", other))    _ -> http.wrong "no ${other} here"
  | _ _ -> missing

let voted : votes -> reply votes / alloc, fail oom :=
  | v -> http.moved "/score" |> http.keeping v
```

Since `app` does nothing but answer, the same function runs without a port. `http.play`
asks it what a script says, one request in each line, and gives the answers as a text:

```text
> GET /score
200 OK
tea 0, coffee 0
> POST /vote tea
303 See Other
see /score
> POST /vote milk
422 Unprocessable Content
no milk here
```

[votes.lyr](../../tests/stdlib/http/votes.lyr) is this program, and its whole answer
stands in the [transcript](../../tests/stdlib/http/transcript.txt).

## Requests

| Request | What the client sent |
| --- | --- |
| `get path`, `delete path` | A path without its query, with the characters that its `%` stand for |
| `post (path, body)`, `put (path, body)`, `patch (path, body)` | The same with a body, a text in UTF-8 |

For example, `/notes/a%2Fb` gives `get "/notes/a/b"`. The original
boundary is lost. The [URL parser](url.md#the-parts) retains the escapes.
The [segment extractor](../.x/spec/14-data.md#matching-path-segments)
takes a `str` at this stage. It returns that view when nonempty and free
of slashes. In `(get "/notes/${segment id}")`, the path above fails this
test. With `(get "/notes/${id}")` it gives `id` the value `"a/b"`.
A [directly constructed request](../../tests/stdlib/text/captures/segment.lyr)
does not run the decoder again.

For an unsigned decimal identifier, import `segment_u32` from `env.std.http`.
This [handler](../../tests/stdlib/http/parameters.lyr) can take a text and
a number in the same path pattern.

```lyren full
let env.core.(
  effect.(fail),
  failure.(oom),
  mem.(alloc, ref),
)
let env.std.(http, http.(get, missing, reply, request, segment, segment_u32))

let app : request -> ref s -> reply s / alloc, fail oom :=
  | (get "/${segment group}/notes/${segment_u32 id}") _ -> http.text "${group} ${id}"
  | _ _ -> missing
```

`GET /tea/notes/%37?page=2` binds `"tea"` and the number `7`. The extractor
sees the decoded path. It accepts leading zeros. Empty parts, signs, extra
slashes and values above 4294967295 let the next clause try.

Two effects tell the rest, so only a handler that needs it says so. `query "cup"` is the
first value of a name behind the `?`, and `field "Accept"` is a header field, whose name
may have any case. Both give an `option`.

A handler can have no other effect than these two, room and `diverge`. One that writes a
line is [refused](../../tests/stdlib/http/impure.lyr).

## Request cookies

Use [`env.std.http.cookie`](http/cookie.lyr) with the value of `field "Cookie"`.
The [guest book](examples/guest_book.lyr) reads a visitor's name this way.

```lyren full
let env.core.mem.(ref)
let env.std.http.cookie

let main :=
  | () -> (
    let pairs := cookie.parse_sent "name=Mio; theme=dark; name=Kai";
    cookie.value_of "name" (ref pairs)
  )
```

The result is `some "Mio"`. Names are case-sensitive. An empty value gives
`some ""` and a missing name gives `none`. Parsing and lookup can fail with `oom`.

- Split at semicolons, then at the first equals sign. Trim blanks around
  each name and value. Quotes, plus signs and percent escapes stay literal.
- A bare token has an empty name. Skip a pair if both halves are empty.
- Repeated Cookie fields join in wire order with `; ` between them.
  [Tests](../../tests/stdlib/http/cookies.lyr) also check the comma between
  ordinary repeated fields.

## Replies

| Reply | What goes back |
| --- | --- |
| `text words`, `html page`, `json value` | 200 with a body of that kind |
| `sent kind body` | The same for any other kind, as `sent "text/css" sheet` |
| `moved place` | 303, so that the browser gets that place. The usual end of a form |
| `wrong why` | 422 with a sentence |
| `missing` | 404, or 405 if the path has another method |
| `status number reply` | The reply with another status, from 200 to 599 |
| `with_field name value reply` | The reply with one more field |
| `keeping state reply` | The reply, and a new state for the requests that follow |

A state is a value, so a change makes a new one. A program without a state has the type
`request -> ref s -> reply s`, which works for each `s`, and starts with `()`.

Behind a port the state can hold numbers, texts, tuples and records of them. A state with
a list, a map or a box is `unsupported expression` when `serve` is compiled, since a
[cell](../generate/README.md#not-yet) takes no new boxes there yet. In `play` and `talk`
[such a program runs](../../tests/stdlib/http/notes.lyr).

## What nobody has to write

- `HEAD` is a `GET` without the body, and `OPTIONS` lists the methods of a path.
- 405 names the methods that do work, in `Allow`. The library asks the program what it
  would say to each of them with an empty body, which it can do because nothing happens
  then. So a path that has a `POST` for one exact body alone says 404 to a `GET`.
- A connection stays open for the next request, unless the client says otherwise.

## What it refuses

Two readers that see two ends of one request let somebody hide a second one in it. So
what RFC 9112 leaves open is refused, and the connection closes:

| Status | For |
| --- | --- |
| 400 | No request line, a broken field, a line end that is no CR LF, not exactly one `Host`, a control in the path, two lengths or one that is no number, a body that is no UTF-8 |
| 408 | A request that takes longer than 30 seconds, however it dribbles in |
| 413, 431 | A body above 65,536 bytes, a head above 8,192 |
| 417, 501, 505 | `Expect`, a `Transfer-Encoding` or a method that is unknown, another version |

A reply cannot be split either. A text of a client in `moved` or `with_field` that holds
a line end makes the reply 500, and so does a program that writes `Content-Length`,
`Transfer-Encoding`, `Connection` or `Content-Type` itself.
[attacks.lyr](../../tests/stdlib/http/attacks.lyr) and
[replies.lyr](../../tests/stdlib/http/replies.lyr) try all of it.

## Which names it answers to

A page on another site can make the name of that site lead to this computer (DNS
rebinding). Its scripts then reach a server that listens here, and the browser takes
both for one site. Only the name in `Host` still tells them apart, so a program states
the names that are its own:

```lyren
let env.core.(
  effect.(fail),
  failure.(oom),
  mem.(alloc, ref),
  num.(u32),
)
let env.std.(http, http.(get, missing, reply, request))

let main :=
  | () -> http.serve 8080 (http.at_localhost 8080 app) 0

let app : request -> ref u32 -> reply u32 / alloc, fail oom :=
  | (get "/") _ -> http.text "only for this computer"
  | _ _         -> missing
```

| Function | Answers to |
| --- | --- |
| `at_localhost port app` | `localhost`, `127.0.0.1` and `[::1]` with this port |
| `at_hosts names app` | The names of an array, as `["poll.example", "localhost:8080"]` |

Any other request gets 421, whatever its method. Capital letters count as small ones,
and the port 80 may stand there or not. `serve` alone answers to every name.
[hosts.lyr](../../tests/stdlib/http/hosts.lyr) tries both functions.

## Running it

| Function | What it does |
| --- | --- |
| `serve port app start` | Answers programs on this computer, and tells the address |
| `serve_at address port app start` | The same at another address, where `"0.0.0.0"` lets everybody in |
| `serve_known address port app start` | The same for an `app` that gets the port as its first input. For port 0 it is the free one that the computer has chosen |
| `play app start script` | The answers to a script |
| `talk app start bytes` | The bytes that go back over one connection, and the last state |
| `server.answer_at app start listener` | Answers at a [listener](tcp.md) that the program has opened |

One worker serves 64 connections at a time, and the next ones wait. A handler runs
without a pause, so it has the state for itself, and a slow one holds up all others.

### Behind a host of WASI

A host of `wasi:http`, as `wasmtime serve`, has the port and the connections itself. It
takes a component that answers one request at a time. The same program becomes one, with a
world that asks for the handler. `lyr` looks for a `{pub} app` in the last file:

```lyren
let env.core.(
  effect.(fail),
  failure.(oom),
  mem.(alloc),
)
let env.std.(http, http.(get, missing, reply, request))

let {pub} app : request -> reply () / alloc, fail oom :=
  | (get "/") -> http.text "home"
  | _         -> missing
```

```text
$ cat service.wit
package example:app@0.1.0;

world service {
  export wasi:http/handler@0.3.0;
}
$ lyr build --world service.wit app.lyr --out app.wasm
$ wasmtime serve app.wasm
```

- **The answers are those of `serve`.** `HEAD`, `OPTIONS`, 404, 405 and what a request gets
  for a wrong path, query, method or body come from the library, so `play` and `talk` still
  say what the program answers. A body has at most 65,536 bytes here too, and a longer
  one gets 413 before the host has to pass all of it.
- **The host reads HTTP.** What concerns only the bytes of a connection is up to it: the
  length of a head, `Expect`, bodies in pieces, versions and how long a client may take.
  The component has no parser for requests and no loop.
- **It keeps no state.** `app` takes a request alone, or `ref ()` beside it as `serve` wants
  it. A host starts as many components as it likes and drops them when it likes, so one
  with a state would give a wrong count. `lyr` refuses it and names the type. Keep a
  state outside, as in a database.
- **It has no other effects** than `query`, `field`, `alloc`, `fail oom` and `diverge`. A
  reply without room for it is 503.
- **Requests wait side by side.** While one waits for its client, the component answers
  others. The program itself runs without a pause, so a slow one holds up the
  others of the same component, as behind `serve`.
- A host drops fields that belong to the connection, as `Keep-Alive`, and writes `Date`.

[handled.lyr](../../tests/compiler/wasm/world/handled.lyr) is such a program, and
[its client](../../tests/compiler/wasm/world/handled_client.lyr) holds the component to `talk`. What
surrounds the program is in
[coda/component](../../coda/component/README.md#a-handler-of-wasihttp).

The server still lacks TLS, HTTP/2, bodies in pieces or as bytes, files and a
writer for Set-Cookie attributes. Nothing checks which site a form came from, except in
[a page of env.std.html](html.md#a-page-that-people-use).
