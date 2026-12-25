# Compression

Smaller forms of bytes, and what they stand for. Each format is a module, as
`env.std.compress.deflate`. The data comes last, so a pipe carries it.

| Function | Answer |
| --- | --- |
| `deflate.encode data` | A stream of RFC 1951, about as small as `gzip -6` makes it |
| `deflate.decode limit packed` | What a whole stream stands for |

Nobody has to trust packed bytes. Unpacking answers with one of these, and it
never stops the program:

| Answer | When |
| --- | --- |
| `means data` | The bytes are whole |
| `wrong cut` | They end too early. Every shorter part of good packed bytes gives this |
| `wrong (damaged at)` | The byte at this index, or one shortly before it, cannot stand there |
| `wrong too_large` | The data is larger than the limit |

The limit is the most bytes that the program is ready to hold. It needs one,
since a thousand packed bytes can stand for a million.

```lyren
let env.std.compress.deflate

let env.std.io.print

let env.std.num.digits

let env.std.text.copy

let tell :=
  | (packed : bytes) : u32 -> match deflate.decode 1000 packed with
    | deflate.means data   -> print.line data
    | deflate.wrong reason -> match reason with
      | deflate.cut        -> print.line "The rest is missing."
      | deflate.damaged at ->
        digits.decimal at |> copy.append "Damaged at byte " |> print.line
      | deflate.too_large  -> print.line "More than 1000 bytes."

let main :=
  | (_ : u32) : u32 -> (
    let packed := deflate.encode "a rose is a rose is a rose";
    let _      := tell packed;
    let _      := copy.take 8 packed |> tell;
    tell "\x07"
  )
```

It prints this:

```
a rose is a rose is a rose
The rest is missing.
Damaged at byte 0
```

## How it works

[inflate.lyr](inflate.lyr) reads a stream and [pack.lyr](pack.lyr) writes one.
A program uses them through the formats. [repeats.lyr](repeats.lyr) finds what
stood in the data before, [huffman.lyr](huffman.lyr) makes the shortest codes
within the limit of 15 bits, and [low.lyr](low.lyr) reads and writes bits.

Each block takes the smallest of the three forms that the format has, so bytes
without a pattern grow by 5 for each 16384. Packing takes room for the data
twice, and up to 340 KiB beside it.
