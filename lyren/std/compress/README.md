# Compression

Smaller forms of bytes, and what they stand for. Each format is a module, as
`env.std.compress.deflate`. The data comes last, so a pipe carries it.

| Function | Answer |
| --- | --- |
| `deflate.decode limit packed` | What a whole stream of RFC 1951 stands for |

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
    let _ := tell "KT(\xca/NU\xc8,VHDc\x01\x00";
    let _ := tell "KT(\xca/NU";
    tell "\x07"
  )
```

It prints this:

```
a rose is a rose is a rose
The rest is missing.
Damaged at byte 0
```
