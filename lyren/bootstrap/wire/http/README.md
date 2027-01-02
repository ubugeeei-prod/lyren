# HTTP messages

This package is `//bootstrap/wire/http`. It turns the messages of HTTP/1.0 and HTTP/1.1 into
values and back, by the rules of RFC 9110 and RFC 9112. A program brings the bytes
itself, since nothing here opens a connection.

```lyren
let env.core.num.(u32)
let env.s0.mem.(size)
let env.deps.bootstrap.codec.mime.fields
let env.deps.bootstrap.io.print
let env.deps.bootstrap.wire.http

let text := "GET /tea HTTP/1.1\r\nHost: example.org\r\nAccept-Language: en\r\n\r\n"

// The answer of a small server to one request.
let respond : http.request -> http.response :=
  | it ->
    let http.request (target := target, fields := own, ..) := it
    let greeting := match fields.value_of "accept-language" own with
      | fields.found _ -> "Hello\n"
      | fields.missing -> "?\n"
    let status := match size target with
      | 4 -> 200
      | _ -> 404
    http.response (
      version  := http.http_1_1,
      status   := status,
      reason   := http.reason_of status,
      fields   := [("Content-Type", "text/plain")],
      body     := greeting,
      trailers := [],
    )

let main : u32 -> u32 :=
  | _ -> match http.read_request text 0 with
    | http.bad_request (flaw := why, ..) -> http.explain why |> print.line
    | http.asks (it := it, ..) ->
      let http.request (method := method, ..) := it
      match respond it |> http.write_response method with
        | http.written       answer -> print.text answer
        | http.unfit         why    -> http.explain why |> print.line
        | http.unfit_field   _      -> print.line "A field has a line break."
        | http.unfit_trailer _      -> print.line "A trailer has a line break."
```

```text
HTTP/1.1 200 OK
Content-Type: text/plain
Content-Length: 6

Hello
```

| Function | Answer |
| --- | --- |
| `read_request text at` | `asks (it, after)` with the request and the index of the next one, or `bad_request (at, flaw)` |
| `read_response method text at` | `answers (it, after)` or `bad_response (at, flaw)`. The method is the one of the request, since HEAD and CONNECT change what a response has. |
| `write_request it`, `write_response method it` | `written text`, or `unfit`, `unfit_field` or `unfit_trailer` for a message that would not come back as it is |
| `chunk_of data` | One chunk of a body, for a program that sends it in pieces |
| `reason_of status` | The words for a status, such as `Not Found`, or nothing |
| `explain flaw` | A sentence for a flaw |

The fields are pairs, as [encoding.mime.fields](../../codec/mime/README.md#fields)
has them.

## Messages that are not complete

A program receives bytes in pieces. While a message is not complete, its flaw is
`unfinished`, and the program reads again when it has more. Any other flaw stays, however
many bytes follow. The library has no limit for the size of a message, so a server
stops to wait after as many bytes as it wants to spend.

A response without a length goes on until the connection closes. Its body is the rest of
the text, so the program reads it when the other side has closed.

## Where a body ends

Two programs that see two ends of the same message let somebody hide a request in
another. So a message is wrong here where the end is not clear:

| Message | Flaw |
| --- | --- |
| `Content-Length` together with `Transfer-Encoding`, two different lengths, a length with a sign | `bad_length` |
| A coding other than `chunked`, or any coding in HTTP/1.0 | `bad_coding` |
| A chunk whose lines do not end with CR LF | `bad_chunk` |
| A field that goes on in the next line, or a space in front of a colon | `bad_fields` |
| HTTP/1.1 without exactly one `Host` | `bad_host` |

The writer finds the length itself. It leaves out `Content-Length` and
`Transfer-Encoding` among the fields and puts the right one behind them. A request or a
response with trailers goes out in chunks. A response to HEAD and one with the status
304 keep the length that their fields have, since it is the one of another body.

Compressed bodies, `Expect` and the question whether a connection stays open are left to
the program.

## Cookies

[cookie.lyr](cookie.lyr) has the values of the fields `Set-Cookie` and `Cookie`. This
server starts a session and reads what the browser sends later:

```lyren
let env.core.num.(u32)
let env.s0.mem.(bytes)
let env.deps.bootstrap.io.print
let env.deps.bootstrap.wire.http.cookie

// A session that lasts for a day, which no script of the page can read.
let session : bytes -> cookie.writing :=
  | number -> cookie.text_of (cookie.cookie (
    name    := "session",
    value   := number,
    life    := cookie.seconds 86400,
    paths   := cookie.path    "/",
    channel := cookie.secure,
    readers := cookie.http_only,
    site    := cookie.lax,
  ))

let show_pairs : [(bytes, bytes)] -> u32 :=
  | pairs -> match pairs with
    | [] -> 0
    | [(name, text), ..rest] ->
      let _ := print.text name
      let _ := print.text " is "
      let _ := print.line text
      show_pairs rest

let main : u32 -> u32 :=
  | _ ->
    let _ := match session "8f2a" with
      | cookie.written text -> print.line text
      | cookie.unfit   why  -> cookie.explain why |> print.line
    cookie.parse_sent "session=8f2a; theme=dark" |> show_pairs
```

```text
session=8f2a; Max-Age=86400; Path=/; Secure; HttpOnly; SameSite=Lax
session is 8f2a
theme is dark
```

| Function | Answer |
| --- | --- |
| `text_of it` | `written text` for `Set-Cookie`, or `unfit flaw`. No value can add an attribute, since a semicolon in one does not fit. |
| `parse text` | `keeps it`, or `ignores` for a text that browsers ignore |
| `parse_sent text` | The pairs of `Cookie` in their order |
| `value_of name pairs` | `found value` for the first cookie with a name, or `missing` |
| `text_of_sent pairs` | `sent text`, or `unsent n` for the pair that does not fit |
| `covers_host domain host`, `covers_path path asked` | Whether a cookie goes to a host and to a path |
| `directory_of path` | The path of a cookie that says none |
| `explain flaw` | A sentence for a flaw |

All fields of a `cookie` but `name` and `value` have a default, so
`cookie (name := "a", value := "b")` is one that goes to this host only and ends with the
browser.

Reading follows section 5 of RFC 6265. An attribute that makes no sense does not count,
the last one of two counts, and an age counts more than a time. The time of `until`
stays a text. A program that keeps cookies also has to refuse a domain that belongs to
everybody, such as `co.uk`. This needs a list that the library does not have, and it does
not look at names that start with `__Host-` or `__Secure-`.
