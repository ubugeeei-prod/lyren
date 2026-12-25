# HTTP messages

This package is `//std/net/http`. It turns the messages of HTTP/1.0 and HTTP/1.1 into
values and back, by the rules of RFC 9110 and RFC 9112. A program brings the bytes
itself, since nothing here opens a connection.

```lyren
let env.std.encoding.mime.fields

let env.std.io.print

let env.std.net.http

let text := "GET /tea HTTP/1.1\r\nHost: example.org\r\nAccept-Language: en\r\n\r\n"

// The answer of a small server to one request.
let respond :=
  | (it : http.request) : http.response ->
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

let main :=
  | (_ : u32) -> match http.read_request text 0 with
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

The fields are pairs, as [encoding.mime.fields](../../encoding/mime/README.md#fields)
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
