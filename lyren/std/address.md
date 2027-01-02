# Addresses of the Internet

[Standard library modules](modules.md)

`env.std.net.address` reads and writes the addresses of IPv4 and IPv6. An address is a
value: one word for IPv4, and four words with the highest first for IPv6.

```text
$ cat page.lyr
let env.std.net.address

let main :=
  | () -> (
    log (seen "::ffff:192.168.7.1");
    log (seen "2001:DB8:0:0:0:0:0:1");
    log (seen "192.168.07.1")
  )

let seen : str -> string :=
  | source ->
    let parsed := with attempt address.problem
      address.parse source
    match parsed with
      | ok found -> "${address.text found} is ${named (address.kind_of found)}"
      | err why  -> "${source} ${address.message why}"

let named : address.kind -> str :=
  | address.unspecified -> "unspecified"
  | address.loopback    -> "loopback"
  | address.private     -> "private"
  | address.link_local  -> "link local"
  | address.multicast   -> "multicast"
  | address.other       -> "other"
$ lyr exec page.lyr
::ffff:192.168.7.1 is private
2001:db8::1 is other
192.168.07.1 has a zero in front of a decimal number at offset 8
value ()
```

| Function | Answer |
| --- | --- |
| `parse text` | `v4 word` or `v6 (a, b, c, d)`, or it fails with a `problem`, which is a `flaw` and the offset where it stands |
| `text address` | The text. That of IPv6 is the one form of RFC 5952. |
| `kind_of address` | `unspecified`, `loopback`, `private`, `link_local`, `multicast` or `other` |
| `unmapped address` | The address of IPv4 in `::ffff:192.0.2.1`, or the same address |
| `message problem` | The problem in words, to stand behind the text |

- IPv4 has four decimal numbers up to 255 without a zero in front. Some programs take
  `010` for eight, so `parse` refuses it.
- IPv6 has eight groups of up to four hexadecimal digits. `::` stands once for one or
  more groups of zeros. The last two groups can be an address of IPv4.
- `text` writes small letters and no zeros in front. `::` stands for the longest run of
  two or more groups of zeros, and for the first one of several. An address that stands
  for one of IPv4 ends with that one.
- `kind_of` looks at the address of IPv4 inside `::ffff:10.0.0.1`. Many addresses that
  it calls `other` are reserved, so `other` does not mean public.
- A zone as `%eth0`, a port, a block as `10.0.0.0/8` and the name of a host are no part
  of an address here.

```text
parse (text a) = a
text (parse t) = t, if t is in the form of RFC 5952
```

A [program](../../tests/stdlib/net/address/address_laws.lyr) tries five laws on 16
addresses that it makes from their words: `parse (text a) = a`, that `text` gives the
same text for what it reads again, and three laws of `unmapped` and `kind_of`.

Python's `ipaddress` gives the texts of the
[cases](../../tests/stdlib/net/address/cases.lyr). The wrong texts with their offsets
and the kinds are those of the [S0 library](../bootstrap/wire/address_spec.lyr). The
[transcript](../../tests/stdlib/net/address/transcript.txt) runs them with the
evaluator and as a native program, and ends with the error for bytes in the place of a
text.

## Blocks

`env.std.net.block` has the blocks of addresses that start with the same bits, such as
`10.0.0.0/8`. Routers and lists of allowed clients use them.

```text
$ cat page.lyr
let env.std.(net.address, net.block)

let main :=
  | () -> (
    log (admitted "192.168.0.0/16" "::ffff:192.168.7.1");
    log (admitted "192.168.0.0/16" "2001:db8::1");
    log (admitted "192.168.0.0/33" "192.168.7.1")
  )

let admitted : str -> str -> string :=
  | local client ->
    let range := with attempt block.problem
      block.parse local
    let caller := with attempt address.problem
      address.parse client
    match (range, caller) with
      | (err why, _)      -> "${local} ${block.message why}"
      | (_, err why)      -> "${client} ${address.message why}"
      | (ok whole, ok it) -> "${client} ${word (block.holds whole (address.unmapped it))}"

let word : bool -> str :=
  | true  -> "comes in"
  | false -> "stays out"
$ lyr exec page.lyr
::ffff:192.168.7.1 comes in
2001:db8::1 stays out
192.168.0.0/33 has a number of bits that the address does not have at offset 12
value ()
```

| Function | Answer |
| --- | --- |
| `parse text` | A block, which is an `address` and its `bits`, or it fails with a `problem` |
| `text block` | The text, with the address as it was read |
| `holds block address` | Whether the address lies in the block |
| `first block`, `last block` | The lowest and the highest address of the block |
| `message problem` | The problem in words |

- The address of a block can be any one in it, as in `192.168.1.7/24`.
- The number of bits has no zero in front and goes to the end of the text. An address
  without `/` is no block.
- IPv4 and IPv6 have no address in common. A client that comes as `::ffff:192.0.2.1`
  goes through `address.unmapped` first, as in the program above.
- `parse` keeps a block as it is written. `::ffff:10.0.0.0/104` is a block of IPv6, so
  it holds `::ffff:10.1.2.3` and not `10.1.2.3`. Write the blocks for clients that go
  through `address.unmapped` as blocks of IPv4, here `10.0.0.0/8`.
- A block that a program makes with more bits than its address has counts as one with
  all of them.

```text
holds b (first b) and holds b (last b)
first (parse "a/n") = a and last (parse "a/n") = a, if n is all bits of a
```

A [program](../../tests/stdlib/net/block/block_laws.lyr) tries seven laws on 7
addresses with 6 counts of bits each. Among them: `holds` gives the same answer as a
comparison of first addresses, and `parse` reads what `text` wrote.

Python's `ipaddress` gives both ends of the blocks of the
[cases](../../tests/stdlib/net/block/cases.lyr) and says which block holds which
address. The [transcript](../../tests/stdlib/net/block/transcript.txt) runs them with
the evaluator and as a native program, and ends with the error for bytes in the place
of a text.
