# Numbers as texts

[Standard library modules](modules.md)

A hole `"${n}"` writes an integer in decimal. For a strict float
of 16 to 128 bits it writes the shortest decimal that reads back at that precision.
For example, `"${f32 0.1}"` gives `0.1`. A direct `f64` hole gives the
same digits as `f64.shown`. For a growing text use
[`builder.add_f64`](builder.md). A decimal literal with no type keeps
its [exact digits](../elaborate/fractions.md).
The [full profile](../.x/spec/15-numeric.md#numbers-in-text) specifies
the digits for each type.

`env.std.fmt` groups digits, adds a sign, pads with zeros or fills a column.
[env.std.parse](parse.md) reads numbers back.

```text
$ cat sizes.lyr
let env.std.(fmt, num)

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
$ lyr exec sizes.lyr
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
| `right_cells width` | Pad on the left to a terminal width in cells |
| `left_cells width` | Pad on the right to a terminal width in cells |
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
- `right`, `left`, `zeros` and `wrap` count characters as `utf8.count` does.
  For a [price list](../../tests/stdlib/fmt/cells.lyr) with wide letters and
  combining marks, `left_cells` and `right_cells` use
  [terminal columns](text.md#terminal-columns). Give them single-line text
  without tabs or escape sequences.
- `based` has no negative number, since the formats do not agree on one. The number of
  digits behind the point of a float is not here yet.

```text
parse.based b n (based b n) = ok n
based decimal n = "${n}"
text.replace g "" (grouped g t) = t, if g is not in t
utf8.count (right w t) = the larger one of w and utf8.count t, and the same for left and
  zeros
```

The [programs](../../tests/stdlib/fmt/) try chosen numbers and the laws. Python's
`format`, `zfill`, `rjust`, `ljust` and `textwrap` give the lines of their
[transcript](../../tests/stdlib/fmt/transcript.txt).
