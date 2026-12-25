# Networks

What programs on a network write to each other, as values. Each source is a
module, as `env.std.net.address`. Nothing here opens a connection.

## Addresses

[address.lyr](address.lyr) has the addresses of IPv4 and IPv6, and
[block.lyr](block.lyr) the blocks such as `10.0.0.0/8` that hold many of them.
This program lets the clients of a local network in:

```lyren
let env.std.io.print

let env.std.net.address
let env.std.net.block

let admit :=
  | (local : block.block) (text : bytes) : u32 -> match address.parse text with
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

let main :=
  | (_ : u32) -> match block.parse "192.168.0.0/16" with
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
