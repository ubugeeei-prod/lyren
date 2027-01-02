# URLs

[Standard library modules](modules.md)

`env.std.net.url` takes a URL or a link such as `../logo.png` apart, by RFC 3986.
`parse` reads the text once and lends each part from it, so no part is a new text.
`join` writes the parts as one text again, and `resolve` tells where a link on a page
leads to.

```text
$ cat page.lyr
// The parts of a URL in front of its fragment, each one that is missing as -.
let env.std.net.url

let main : () -> () / log :=
  | () -> (
    about "https://shop.example/books/list?page=2#top";
    about "foo://example.com:8042/over/there?name=ferret#nose";
    about "http://u@[2001:db8::7]:/c=GB?one";
    about "../img/a b.png";
    about "http://a b/";
    about "a%"
  )

let about : str -> () / log :=
  | source -> match with (attempt url.problem) (url.parse source) with
    | ok it -> log "${word it.scheme} ${place it.server} [${it.path}] ${word it.query}"
    | err why -> log "${source} ${url.message why}"

let word : option str -> str :=
  | some it -> it
  | none    -> "-"

let place : option url.server -> string :=
  | some it -> "${word it.user}@${it.host}:${word it.port}"
  | none    -> "-"
$ lyr exec page.lyr
https -@shop.example:- [/books/list] page=2
foo -@example.com:8042 [/over/there] name=ferret
http u@2001:db8::7: [/c=GB] one
- - [../img/a b.png] -
http://a b/ has no name or address of a host at offset 8
a% has a % without two hexadecimal digits behind it at offset 1
value ()
```

## The parts

`parse : str -> url / fail problem` needs no memory and makes no connection.

| Field of `url` | Type | In `https://u:p@[::1]:0080/a%2Fb?page=2#top` |
| --- | --- | --- |
| `scheme` | `option str` | `some "https"` |
| `server` | `option server` | `some`, with the three fields below |
| `path` | `str` | `"/a%2Fb"` |
| `query` | `option str` | `some "page=2"` |
| `fragment` | `option str` | `some "top"` |

| Field of `server` | Type | In the same text |
| --- | --- | --- |
| `user` | `option str` | `some "u:p"` |
| `host` | `str` | `"::1"`, without the brackets |
| `port` | `option str` | `some "0080"` |

- A part that is missing differs from an empty one. `http://a?` has an empty query and
  `http://a` has none. `http://a:/` has an empty port.
- A `:` in front of any `/`, `?` and `#` ends the scheme. A `//` behind it, or at the start
  of a link, starts a server. A `?` behind the first `#` belongs to the fragment.
- A part stands as it was written, with its percent signs, since `%2F` in a path is no
  `/`. [percent.text](encoding.md#texts-inside-of-a-url) gives the meaning of one
  segment.
- A space and a character above 127 can stand in the path, the query and the fragment,
  as people type them. The server takes neither.
- A `\` is a character of the path, as the RFC has no other meaning for it. Browsers
  read it as a `/`, so they take `/\evil.example` to the host `evil.example`, and
  `parse` gives a path without a server. A program that lets a link through because
  it has no server refuses a `\` in the path too.
- The parts live as long as the text. A function that returns the parts of a string of
  its own [does not pass the checker](../../tests/stdlib/net/url/expired.lyr). A program
  that keeps them longer copies them.

## What is wrong with a text

A `problem` has the flaw as `what` and counts bytes from zero as `at`. `message` gives it in
words, to stand behind the text. `parse` looks for the first two flaws in the whole text
before it takes the text apart.

| Flaw | What stands at the offset |
| --- | --- |
| `control_character` | The byte below 32, or 127 |
| `wrong_escape` | The `%` without two hexadecimal digits |
| `wrong_scheme` | The start of the text. A scheme is a letter, and then letters, digits, `+`, `-` and `.` |
| `wrong_user` | The first byte that the name of a user cannot have |
| `wrong_host` | The first byte that a host cannot have, the `[` of an address that is none of IPv6, or the end of the server if a right address has no `]` |
| `wrong_port` | The start of a port that is no number from 0 to 65535 |

A text with a line break can thus not add a line to a request. A second `@` is a wrong host,
so it does not hide the host behind another name.

## The text of the parts

`join : url -> string` writes the parts in their order, each with its sign.

- `join` puts a `%` with two digits where a character cannot stand in its part. A `?`
  in a path or a line break in a query from a user thus stays inside of its part. A
  `%` with two hexadecimal digits behind it stays as it is.
- For a text that `parse` has read, `join` gives the same text back, but for a blank,
  one of `" < > [ \ ] ^ ` { | }`, a byte that is not of ASCII and a second `#`. Each
  of them gets its `%`. Brackets stay around an address alone.
- A path that would read as a server or as a scheme gets a dot in front: `//a/b`
  without a server becomes `/.//a/b`, and `a:b` without a scheme becomes `./a:b`. A
  path beside a server gets a `/` in front.
- A scheme keeps letters, digits and `+ - .` alone, and a port its digits. A port
  `80@evil.example` from a user thus names no other host: `parse` refuses the text.
- `join` takes a `%` with two digits as a sign that is written already. A program
  that puts raw text from a user into a part sends it through
  [percent.encode](encoding.md#texts-inside-of-a-url) first. Without it `..%2F` in a
  name of a file stays as it is, and a server reads `../`.

## Where a link leads to

`resolve : url -> url -> string / alloc, fail oom` takes the parts of the page and of the
link. It gives the text of the place, by section 5.2 of the RFC.

```text
page  http://a/b/c/d;p?q
../g           http://a/b/g
g;x=1/../y     http://a/b/c/y
../../../../g  http://a/g
?y             http://a/b/c/d;p?y
//g            http://g
```

- The answer is a text, since the path of the place is a new one. `parse` reads its
  parts again. The page has a scheme.
- `resolve` works the segments `.` and `..` out. A `..` above the root stays at the
  root. A link with a scheme and a path without a `/` in front, such as
  `mailto:a/../b`, stays as it is.
- An empty link leads to the page without its fragment, and a link `?y` keeps the path
  of the page. A path of the page that starts with `/` loses its segments of dots
  here too, so `#s` on `http://a/b/../c` gives `http://a/c#s`. The answer thus leads
  to itself.
- `%2e` is no dot here, as in the RFC, so `%2e%2e/g` stays in the path. Some servers
  read it as `..`. A program that lets a place through because it lies below a folder
  refuses a segment of `%2e` too.
- `resolve` builds the path in memory of its own and takes time that grows with the
  length of the two paths.

## What a request needs

| Name | For `https://u:p@a:8080?q#f` |
| --- | --- |
| `request_target : url -> string` | `/?q`, the path and the query. An empty path is `/`, and the fragment stays behind |
| `request_host : url -> option string` | `some "a:8080"`, the host with a port that is not empty, without the user |
| `request_port : url -> option u32` | `some 8080`, the given port or the one of the scheme |

- A URL without a server has no host and no port. A server with an empty host, as in
  `file:///etc/hosts` and `http://:8080/`, has neither too.
- `http` and `ws` have the port 80, `https` and `wss` 443, and `ftp` 21, also in capital
  letters. An empty port, as in `wss://a:`, counts as none. Each other scheme without
  a port has `none`, and so has a port above 65535 from a program.
- A host and a port from a program get a `%` where a byte cannot stand in them, as in
  `join`. A line break in them thus ends no field of a request.

## Laws and cases

```text
the parts of parse t in their order, each with its sign, are t
```

A [program](../../tests/stdlib/net/url/url_laws.lyr) tries four laws on 15 texts.
Among them: no part holds a sign that ends it. [Another one](../../tests/stdlib/net/url/choices.lyr)
takes the user, the port, the query and the fragment as missing, empty and given, and
tries all 81 ways.

```text
parse (join u) has a part exactly where u has one
```

A [third one](../../tests/stdlib/net/url/join_laws.lyr) tries six laws of `join` on 13
texts and on 10 records that no text gives. A
[path](../../tests/stdlib/net/url/long.lyr) of 560,000 bytes shows that the time of
`join` grows with the length. The
[texts that `join` writes](../../tests/stdlib/net/url/written.lyr) are those of the
cases of the library in S0, and five for a port and a scheme from a user. Its 41
[right and wrong texts](../../tests/stdlib/net/url/verdicts.lyr) come from the tests of
`net/url` of Go: `parse` takes the right ones, and `join` gives each of them back.

```text
resolve p (parse r) = r, if r = resolve p l
```

A [fourth one](../../tests/stdlib/net/url/resolve_laws.lyr) tries eight laws of
`resolve` on 3 pages with 7 links each. The
[links](../../tests/stdlib/net/url/links.lyr) are the 41 examples of section 5.4 of the
RFC and 31 more. The library in S0 has 26 of them from the tests of `net/url` of Go.
Python's `urljoin` gives the same text for each example of the RFC. A
[link](../../tests/stdlib/net/url/long_link.lyr) of 4,000,000 bytes with 160,000 pairs
of dots shows that the time of `resolve` grows with the length.

The [cases](../../tests/stdlib/net/url/cases.lyr) have the examples of the RFC, with all
links of its section 5.4. The regular expression of its appendix B, run by Python, gives
their parts. The texts that are wrong, with their offsets, include those of the
[library in S0](../bootstrap/wire/README.md#urls). The
[transcript](../../tests/stdlib/net/url/transcript.txt) runs them with the evaluator
and as a native program, and ends with the errors for bytes in the place of a text and
for parts that outlive their text.

The [requests](../../tests/stdlib/net/url/requests.lyr) are the 18 of the library in S0,
which has the answers of `RequestURI` and `Host` of `net/url` of Go, 5 for an empty
host and 7 for records that no text gives.

## Query pairs

Pass the text of a present query, without the leading `?`, to
[`env.std.net.query`](net/query.lyr). A form body uses the same spelling.

```lyren full
let env.core.mem.(ref)
let env.std.net.query

let main :=
  | () -> (
    let pairs := query.parse "q=salt+%26+sea&page=3&page=4";
    query.value_of "page" (ref pairs)
  )
```

The result is `some "3"`. Use `values_of` for both pages in order. Both functions
borrow the list and give back owned strings. An absent name gives `none` or the
empty list. Names match exactly after decoding.

- `parse` splits at `&`, skips empty fields and cuts at the first `=`. A bare name
  has an empty value. A plus gives a space and `%2B` gives a plus. A broken escape
  leaves the percent sign in place. Each maximal broken UTF-8 prefix gives U+FFFD.
- `parse_with read` uses the same cuts and calls `read` on the raw name and on
  an explicit value. A bare name has no second call. The [HTTP reader](http/reader.lyr)
  uses it to refuse a broken escape, invalid UTF-8 or a forbidden control.
- `encode` borrows the pairs and writes each with an equals sign. Only ASCII
  letters, digits and `*-._` stay as they are. A space becomes `+` and every other
  byte gets a percent sign and two uppercase hexadecimal digits.

Parsing an encoded list gives the original pairs, including repeated names and
empty strings. Parsing and writing `a&&b=x%20y` gives `a=&b=x+y`. The
[tests](../../tests/stdlib/net/url/query.lyr) include the
[S0 cases](../bootstrap/wire/url_spec.lyr). An S0 value can also hold invalid bytes directly.
Here the result is text. Parsing and collecting values allocate and can fail with
`oom`.
