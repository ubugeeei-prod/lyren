# Texts that grow

[Standard library modules](modules.md)

`env.std.text.builder` makes a text of many parts. Repeated `"${text} more"`
can copy the entire prefix each time unless the backend can
[reuse it](../.x/spec/14-data.md#reusing-a-text-prefix). A builder keeps
room for more bytes and only moves the prefix when it needs a larger block.

```text
$ cat halves.lyr
let env.std.(text.builder, text.builder.(builder))

let r := arena 100000

let main :=
  | () -> (
    let line := mut (builder.empty_in r);
    walk 6 line;
    log "${builder.view line}";
    builder.clear line;
    walk 7 line;
    log "${builder.view line} in ${builder.len line} bytes"
  )

let walk : u64 -> mut builder -> () / alloc, fail oom, state, diverge :=
  | n line -> (
    builder.add_u64 n line;
    match n with
      | 1 -> ()
      | _ -> (
        builder.add_char 8594 line;
        walk (follow n) line
      )
  )

let follow : u64 -> u64 :=
  | n when n & 1 = 0 -> n >> 1
  | n                -> 3 * n + 1
$ lyr exec halves.lyr
6→3→10→5→16→8→4→2→1
7→22→11→34→17→52→26→13→40→20→10→5→16→8→4→2→1 in 76 bytes
value ()
```

`b` is the builder, `s` any text and `r` the provider that keeps the bytes.

| Function | Answer |
| --- | --- |
| `len b` | How many bytes the text has |
| `is_empty b` | Whether it has none |
| `last b` | Its last byte as an option |
| `ends s b` | Whether it ends with `s`. This reads as many bytes as `s` has, where `text.ends s (view b)` reads all |
| `view b` | The text so far as a `str`, a loan of the builder |
| `text b` | The text so far as a `string` of its own |

| Function | Change |
| --- | --- |
| `empty_in r` | A new builder. It asks `r` for nothing yet |
| `add s b` | Puts a text behind what is there |
| `add_char c b` | Puts the character with the number `c` behind it |
| `add_u64 n b`, `add_i64 n b` | Puts the digits of a number behind it, as a hole writes them |
| `add_f64 x b` | Puts the [shortest text](floats.md) of an `f64` behind it |
| `truncate n b` | Keeps the longest start of at most n bytes that ends behind a whole character |
| `clear b` | Leaves nothing, for the next text |

- Only whole texts and characters go in, and only whole ones are cut off. So what a builder
  holds is a text at any time, and `view` always has an answer.
- `truncate` and `clear` keep the storage, so a builder in a loop asks for it once.
- Where `r` refuses storage, `add` and its neighbors fail with `oom`, and the text stays
  as it was. [full.lyr](../../tests/stdlib/text/builder/full.lyr) goes on after that.
- A number without a character is one from 55296 to 57343 or above 1114111. `add_char`
  puts U+FFFD there, the mark for a lost character.
- A view lends the builder, so nothing goes in while it is in use. `add (view b) b` is an
  `ownership` error. A `text` of it is free of the builder.
- Each part that `add` takes may be a `str`. A `string` in a variable gives one with
  `string.view`.

`add` copies the bytes in one go, through
[`vec.append`](../elaborate/vecs.md), and the room at least doubles when it is
full. So the moves to a larger room copy less than twice the final text, all together.
`truncate` and `clear` write a new length alone. `view` and `text` read the text once to
see that it is UTF-8, about 0.1 ms for a million bytes of ASCII and 1 ms for one of
letters with two bytes. A loop looks at the end and not after each part.

For 0 through 9, `add_u64` and `add_i64` push one byte directly. For other
integers they write pairs of digits from the right in a stack buffer, then
append the sign and all digits together. `add_f64` formats finite nonzero
numbers in a 32-byte stack buffer the same way without allocating an
intermediate string. With five bytes free,
[full.lyr](../../tests/stdlib/text/builder/full.lyr) checks that a refused
`-10002` or `-100.25` leaves the text unchanged and that `-1002` or `-12.5`
still fits.

The [programs](../../tests/stdlib/text/builder/) try each length of a character, numbers
of each length and the [laws](../.x/spec/46-library-laws.md#texts-in-place).
