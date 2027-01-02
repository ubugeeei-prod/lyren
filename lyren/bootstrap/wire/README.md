# Networks

What programs on a network write to each other, as values. Each source is a
module, as `env.deps.bootstrap.wire.address`. Nothing here opens a connection. The messages of
HTTP have [a package of their own](http/README.md).

## Addresses

For new code use [blocks in the full dialect](../../std/address.md#blocks).
Its `block.parse` reads a `str` and fails with a `block.problem`. The
[block cases](../../../tests/stdlib/net/block/cases.lyr) run in the evaluator and
as native code. A prefix length must use the shortest decimal spelling and fit
the address. A bad length points to the byte after the slash.

The S0 byte interface remains available. [address.lyr](address.lyr) has IPv4
and IPv6 addresses. [block.lyr](block.lyr) has blocks such as `10.0.0.0/8`.
This program lets the clients of a local network in:

```lyren
let env.core.bool.(false, true)
let env.core.num.(u32)
let env.s0.mem.(bytes)
let env.deps.bootstrap.io.print
let env.deps.bootstrap.wire.address
let env.deps.bootstrap.wire.block

let admit : block.block -> bytes -> u32 :=
  | local text -> match address.parse text with
    | address.wrong (at := at, flaw := flaw) ->
      let _ := print.text    text
      let _ := print.text    " is wrong at "
      let _ := print.decimal at
      let _ := print.text    ": "
      address.explain flaw |> print.line
    | address.parsed client ->
      let _ := address.text_of client |> print.text
      match address.unmapped client |> block.holds local with
        | true  -> print.line " comes in"
        | false -> print.line " stays out"

let main : u32 -> u32 :=
  | _ -> match block.parse "192.168.0.0/16" with
    | block.wrong  _     -> 1
    | block.parsed local ->
      let _ := admit local "::ffff:192.168.7.1"
      let _ := admit local "2001:DB8:0:0:0:0:0:1"
      let _ := admit local "192.168.07.1"
      0
```

```text
::ffff:192.168.7.1 comes in
2001:db8::1 stays out
192.168.07.1 is wrong at 8: a zero in front of a decimal number
```

| Function | Answer |
| --- | --- |
| `address.parse text` | `parsed address`, which is `v4 word` or `v6 (a, b, c, d)`, or `wrong (at := ..., flaw := ...)`. `explain flaw` says it in a few words. |
| `address.text_of address` | The text. That of IPv6 is the one form of RFC 5952, with small letters and `::` for the longest run of zeros. |
| `address.kind_of address` | `unspecified`, `loopback`, `private`, `link_local`, `multicast` or `other` |
| `address.unmapped address` | The IPv4 address in `::ffff:192.0.2.1`, or the same address |
| `address.same one two` | Whether two addresses are equal |
| `block.parse text`, `block.text_of block` | The same for a block. Its address can be any one inside, as in `192.168.1.7/24`. |
| `block.holds block address` | Whether the address lies in the block |
| `block.first block`, `block.last block` | Its first and its last address |

`parse` refuses `127.1`, `0x7f.0.0.1` and `127.0.0.01`, which some programs take
for `127.0.0.1` and others for something else. An IPv4 block holds no address of
IPv6, so a list of allowed clients asks for `unmapped` first. The kind `other`
is no promise that an address is public. The registries reserve more blocks,
such as `100.64.0.0/10`.

## URLs

[url.lyr](url.lyr) takes a URL or a link apart, puts parts together and finds where
a link leads to, all by RFC 3986. [query.lyr](query.lyr) has the names and values
that forms and queries hold. This program follows the links on a page:

```lyren
let env.core.num.(u32)
let env.s0.mem.(bytes)
let env.deps.bootstrap.io.print
let env.deps.bootstrap.wire.query
let env.deps.bootstrap.wire.url

// Print where the links on a page lead to.
let follow : url.parts -> [bytes] -> u32 :=
  | page links -> match links with
    | [] -> 0
    | [first, ..rest] ->
      let _ := match url.parse first with
        | url.parsed link -> url.resolve page link |> url.join |> print.line
        | url.wrong (flaw := flaw, ..) -> url.explain flaw |> print.line
      follow page rest

let main : u32 -> u32 :=
  | _ -> match url.parse "https://shop.example/books/list?page=2" with
    | url.wrong  _    -> 1
    | url.parsed page ->
      let words := query.encode [("q", "salt & sea"), ("page", "3")]
      let url.parts (query := asked, ..) := page
      let _ := follow page ["../img/a b.png", "//cdn.example", "?page=3#top", "a%"]
      let _ := print.text "/find?"
      let _ := print.line words
      match asked with
        | url.absent     -> 1
        | url.given text -> match query.parse text |> query.value_of "page" with
          | query.missing      -> 1
          | query.found number -> print.line number
```

```text
https://shop.example/img/a%20b.png
https://cdn.example
https://shop.example/books/list?page=3#top
a % without two hexadecimal digits behind it
/find?q=salt+%26+sea&page=3
2
```

| Function | Answer |
| --- | --- |
| `url.parse text` | `parsed parts`, or `wrong (at := ..., flaw := ...)`. `explain flaw` says it in a few words. |
| `url.resolve page link` | The parts of the place that a link on the page leads to |
| `url.join parts` | The text |
| `url.target_of parts`, `url.host_of parts` | What a [request of HTTP](http/README.md) for the URL asks for, such as `/list?page=2`, and `found text` for its field `Host`, or `missing` for a link without a server |
| `url.port_of parts` | `at_port number` for the given port, or the usual one of `http`, `https`, `ws`, `wss` and `ftp`, or `unknown` |
| `query.parse text`, `query.encode pairs` | A list of pairs from a text, and the text for one |
| `query.value_of name pairs`, `query.values_of name pairs` | `found value` for the first pair with the name, or `missing`. A list with the values of all pairs with it. |

The parts are `scheme`, `server`, `path`, `query` and `fragment`. A part is
`given text` or `absent`, and a server is `on (user := ..., host := ..., port := ...)`
or `nowhere`. They hold their text as it stands, with its percent signs, since
`%2F` in a path is no `/`. [percent.decode](../codec/README.md#texts-inside-of-other-texts)
gives the meaning of one segment.

`join` puts a percent sign where a character cannot stand, so a `?` in a path or
a line break in a query from a user stays inside of its part. For a right text
`join` gives back what `parse` has read. `parse` accepts a space and a character
above 127 in the path and behind it, and refuses them in the host. It also
refuses control characters and a second `@`, with which a text could show one
host and mean another.

A query has the format of web forms, where `+` is a space. Every text is one, so
`query.parse` cannot fail. It follows the URL standard of the WHATWG, as browsers
do.
