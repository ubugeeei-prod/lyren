# Numbers as texts

[Library modules of the next dialect](README.md)

A hole as in `"${n}"` writes a number of any type in decimal. `env.std.fmt` gives such a
text another form: groups of digits, a sign, zeros in front or a column.
[env.std.parse](parse.md) reads numbers back.

```text
$ cat sizes.lyr
let env.std.fmt
let env.std.num

let main :=
  | () -> (
    row "main.lyr"       1204;
    row "na\u{ef}ve.txt" 23;
    row "photo.png"      7340032;
    log "from 0x${0 |> fmt.based num.hexadecimal |> fmt.zeros 8}"
  )

let row : str -> u64 -> () / log :=
  | name size -> (
    let first  := "${name}" |> fmt.left 12;
    let second :=
      "${size}"
        |> fmt.grouped ","
        |> fmt.right 10;
    log "${first}${second}"
  )
$ lyren exec --next lyren/std/next/num.lyr lyren/std/next/text.lyr \
    lyren/std/next/text/ascii.lyr lyren/std/next/text/utf8.lyr \
    lyren/std/next/fmt.lyr sizes.lyr
main.lyr         1,204
naïve.txt           23
photo.png    7,340,032
from 0x00000000
value ()
```

| Function | Answer |
| --- | --- |
| `based base` | The digits of a `u64` in a base of `env.std.num`: `binary`, `octal`, `decimal` or `hexadecimal` |
| `grouped gap` | The text with a gap between each three digits, as `1,234,567` |
| `signed` | The text with `+` in front, unless it has a sign |
| `zeros width` | The text with zeros behind its sign, up to `width` characters |
| `right width` | The text behind blanks, up to `width` characters |
| `left width` | The text with blanks behind it, up to `width` characters |
| `wrap width` | The words of a `str` in lines of at most `width` characters |

- `based` takes a number and `wrap` a paragraph. The others take the text of a number
  and give one, so they follow one another and work for every type of number. The number
  itself is a type error: write `"${n}"`.
- A text that is wider than its column stays whole. The column moves, and no digit is
  lost.
- `wrap` puts one blank between two words and a line feed between two lines. It cuts no
  word, so a word that is wider than `width` has a line of its own.
- `grouped` counts from the end of the first run of digits. So a sign, a unit and the
  digits behind a point stay as they are: `-1234.5678` gives `-1,234.5678`.
- `based` writes no prefix and small letters. The hole `0x${...}` adds the prefix and
  `ascii.upper` gives capitals.
- A width counts characters as `utf8.count` does. A letter that a terminal draws two
  columns wide counts once.
- `based` has no negative number, since the formats do not agree on one. The number of
  digits behind the point of a float is not here yet.

```text
parse.based b n (based b n) = ok n
based decimal n = "${n}"
text.replace g "" (grouped g t) = t, if g is not in t
utf8.count (right w t) = the larger one of w and utf8.count t, and the same for left and
  zeros
```

The [programs](../../../tests/next/fmt/) try chosen numbers and the laws. Python's
`format`, `zfill`, `rjust`, `ljust` and `textwrap` give the lines of their
[transcript](../../../tests/next/fmt/transcript.txt).
