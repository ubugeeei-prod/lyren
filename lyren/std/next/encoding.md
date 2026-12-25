# Bytes as texts

[Library modules of the next dialect](README.md)

A mail, a link or a configuration holds text alone. The modules here spell any bytes
with a few harmless characters and read them again.

## Hexadecimal digits

`env.std.encoding.hex` spells each byte as two digits, as
[RFC 4648](https://www.rfc-editor.org/rfc/rfc4648#section-8) does under the name base16.

```text
$ cat read.lyr
let env.std.encoding.hex

let main :=
  | () -> (
    log (hex.encode hex.lower (str.bytes "Hé"));
    log (read "48C3a9");
    log (read "48c3a");
    log (read "48 c3 a9")
  )

let read : str -> string / alloc :=
  | digits -> match with (attempt hex.problem) (hex.text digits) with
    | ok found -> found
    | err why  -> "[${digits}] ${hex.message why}"
$ lyr exec read.lyr
48c3a9
Hé
[48c3a] ends within a byte at offset 5
[48 c3 a9] has no hexadecimal digit at offset 2
value ()
```

| Function | Answer |
| --- | --- |
| `encode letters data` | The text of some bytes, with `lower` or `upper` letters |
| `text source` | The text whose bytes `source` spells |
| `into xs source` | Puts the bytes behind those of the vector `xs` |
| `fold step made source` | What `step` makes of the bytes, one after another |
| `byte_at at source` | The byte whose two digits stand at an offset |
| `digit letters n` | The digit of the lowest four bits of `n` |
| `message` | What a problem is in words |

All but `encode`, `digit` and `message` fail with a `problem`, which has the offset `at`
and what is wrong there:

| `what` | Text |
| --- | --- |
| `unfinished` | It ends behind the first digit of a byte |
| `stray` | Something else stands in the place of a digit |
| `no_text` | `text` alone: the bytes are no UTF-8. The digits of the first wrong byte stand at `at` |
| `no_room` | `into` alone: the provider of the vector gives no more room |

- Digits count in either case. A blank, a line end, a `:` between two bytes and a `0x`
  in front do not belong to the format, so a program takes them off itself, with
  `text.replace` or `text.drop_start "0x"`.
- Bytes that are no text go into a vector of the caller, whose arena says how much a
  stranger may send. `vector.view xs` lends them as `bytes`, which `fs.write` takes.
  `bytes` own nothing, so no function here can give new ones back.
- `fold` stops at the first problem. The steps before it have run, and `into` leaves
  their bytes in the vector.
- `digit` and `byte_at` are for formats that hide a byte in a text, as `%2F` or `\x2f`.

```text
fold step made (encode letters data) = what step makes of the bytes of data
text (encode letters (str.bytes t)) = t
encode lower data = ascii.lower (encode upper data)
```

[cases.lyr](../../../tests/next/encoding/hex/cases.lyr) has the texts of the standard
and the damaged ones, and [long.lyr](../../../tests/next/encoding/hex/long.lyr) takes
300,000 bytes there and back as a native program. A native program with 256 MiB spells at most
1.3 MB in one run, since each digit takes one of its texts. The
[transcript](../../../tests/next/encoding/hex/transcript.txt) ends with the error for a
text in the place of the bytes.
