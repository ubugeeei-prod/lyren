# An HTTP server

This program is a web server that counts votes for tea and coffee. The function `app` takes a request and gives the reply. The library `env.std.http` reads the requests, calls `app` and sends the replies.

:::hint How the server keeps the votes
The reply to a vote contains the new count, and the library gives this count to `app` with the next request. The program mutates no variables.
:::

[Open the project](https://github.com/lyren-lang/lyren/tree/main/lyren/examples/server)

```lyren full
// A poll that anybody can ask over HTTP. app says what each request means, and main puts
// it behind a port.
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

## Run it {#run}

Build the program and start it. It prints the address it is listening on.

```text
$ lyr build lyren/examples/server/poll.lyr --out .work/poll
$ .work/poll
http://127.0.0.1:8080/
```

Vote from a second terminal. `-L` follows the reply to the new score, as a browser does after submitting a form.

```text
$ curl http://127.0.0.1:8080/score
tea 0, coffee 0
$ curl -L -d tea http://127.0.0.1:8080/vote
tea 1, coffee 0
$ curl -d milk http://127.0.0.1:8080/vote
no milk here
```

## Test it without a network {#script}

`app` opens no port and writes no file, so a test can call it too. With this `main` in place of the first one, the program reads its requests from plain text, one per line. [script.lyr](https://github.com/lyren-lang/lyren/blob/main/lyren/examples/server/script.lyr) is that program:

```lyren
let env.std.(http, io.(print))

let main :=
  | () -> http.play app (votes (tea := 0, coffee := 0)) requests |> print

let requests := """
  GET /score
  POST /vote tea
  POST /vote coffee
  POST /vote tea
  POST /vote milk
  GET /score
  DELETE /score
  GET /tea
  """
```

```text
> GET /score
200 OK
tea 0, coffee 0
> POST /vote tea
303 See Other
see /score
> POST /vote coffee
303 See Other
see /score
> POST /vote tea
303 See Other
see /score
> POST /vote milk
422 Unprocessable Content
no milk here
> GET /score
200 OK
tea 2, coffee 1
> DELETE /score
405 Method Not Allowed
try GET, HEAD
> GET /tea
404 Not Found
nothing is here
```

`DELETE` and `/tea` have no line in `app`. The library answers them with 405 and 404.

[Run the request script](/playground/?example=full/server). Put `GET /score` on its own line immediately before and after `POST /vote milk`. The two scores agree. Change `milk` to `coffee` and predict which number changes. Compare the [button version](/learn/ex-frontend/#script), where a click names a button instead of a route.

## Routes {#routes}

Each line of `app` is a request on the left and its reply on the right. A `post` has a path and a body, and the pattern looks at both at once: `("/vote", "tea")` is a vote for tea, and `("/vote", other)` is a vote for anything else. Any request that matches no earlier line falls through to `missing`.

## State {#state}

A vote builds the next `votes` from the old one. `http.keeping v` puts it into the reply, and the library keeps it for the request that comes next. The line for `/score` only reads the votes, so it does not need `http.keeping`. The server answers one request after another, so no vote gets lost and the program needs no lock.

## What the library does {#library}

| Task | What the library does |
| --- | --- |
| The bytes of a request | Reads them, even when they arrive in pieces |
| The length of a reply | Computes it, and omits the body for a `HEAD` request |
| 404 and 405 | Knows from `app` which paths and methods there are |
| Limits | Allows up to 8,192 bytes for headers, 65,536 bytes for a body and 30 seconds per request |
| Defenses | Refuses requests that two parsers could interpret differently, and replies whose header fields contain a line break |

:::sources
[env.std.http](https://github.com/lyren-lang/lyren/blob/main/lyren/std/http.md) · [The attacks that it is tested with](https://github.com/lyren-lang/lyren/blob/main/tests/stdlib/http/attacks.lyr)
:::
