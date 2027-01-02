# Tables as texts

[csv.lyr](csv.lyr) · [Encodings](../../../bootstrap/codec/README.md) · [Standard library](../../README.md)

`env.std.encoding.csv` reads and writes tables as
[RFC 4180](https://www.rfc-editor.org/rfc/rfc4180) defines them. Each row has a line and
a separator stands between two cells. A cell in quotes may have a separator, a line end
or two quotes for one in it.

```text
$ cat read.lyr
let env.core.(
  effect.(attempt, fail, log),
  failure.(oom),
  mem.(alloc),
  num.(u32),
  result.(err, ok),
  text.(str, string),
)
let env.std.(encoding.csv, num.u32)

let main :=
  | () -> (
    let stock : str := "tea,3,\"green, loose\"\r\nsalt,12,\r\n";
    log (told stock);
    log (told "tea,3,\"green\"\nsalt,12\n");
    log (told "tea,3,say \"green\"\n");
    let table := csv.rows csv.comma stock;
    log (csv.encode csv.semicolon table)
  )

let told : str -> string / alloc, fail oom :=
  | text -> match with (attempt csv.problem) (csv.fold csv.comma count 0 text) with
    | ok sum  -> "${sum} pieces"
    | err why -> "The list ${csv.message why}."

let count : u32 -> u32 -> u32 -> str -> u32 :=
  | sum _ 1 cell -> (
    match u32.parse cell with
      | ok n  -> sum + n
      | err _ -> sum
  )
  | sum _ _ _    -> sum
$ lyr exec read.lyr
15 pieces
The list has a row with another number of cells than the first one at offset 14.
The list has a quote in a cell without quotes around it at offset 10.
tea;3;green, loose\r\nsalt;12;\r\n
value ()
```

| Function | Answer |
| --- | --- |
| `fold sep step made source` | What `step` makes of the cells, one after another. It gets what it made so far, the row and the column from 0 on, and the text |
| `fold_uneven sep step made source` | The same, and the rows may differ in how many cells they have |
| `rows sep source` | All rows, each a list of its cells |
| `under name names cells` | A loan of the cell of a row below a name in the row of names, or `none` |
| `encode sep rows` | The text of such a table |
| `add sep cell page` | Puts one more cell into the last row of a [builder](../../builder.md) |
| `end_row page` | Ends that row |
| `message` | What a problem is in words |

`sep` is `comma`, `semicolon`, `tab` or `bar`. The first three functions fail with a
`problem`, which has the offset `at` and what is wrong there:

| `what` | Text |
| --- | --- |
| `lone_quote` | A quote stands in a cell that did not start with one |
| `open_quote` | No quote closes the one at `at` |
| `text_after_quote` | Something else than a separator or a line end follows a closing quote |
| `uneven_row` | The row at `at` has more or fewer cells than the first one. `fold_uneven` accepts it |

- **No guesses.** A blank belongs to its cell, and a quote in the wrong place is a
  problem. A return without a line feed is a part of its cell.
- **Lines.** A row ends with a line feed, with or without a return in front. An empty
  line is no row, and the last row needs no line end. A mark of UTF-8 in front of the
  text is skipped, since spreadsheets write one.
- **Names.** The first row is a row like any other, also where it holds the names of the
  columns. A program that takes them for names finds a cell with `under "yen" names cells`,
  as [expenses](../../examples/expenses.lyr) does. Of two columns with one name the first
  one counts.
- **Storage.** `fold` lends `step` each cell and keeps none, so a program can read a
  table of any size and store only what it wants. Where the cell has doubled quotes the
  module makes a text for it first.
- `fold` stops at the first problem. The steps before it have run, also those of the row
  that turns out uneven.

What `add` and `encode` write has quotes only around a cell with a separator, a quote or
a line end, around one that starts with a mark of UTF-8, and around an empty cell that
is alone in its row. Each row ends with a return and a line feed. Neither checks that
the rows have one width.

`add` writes the separator as one ASCII character before the next cell. If the
builder runs out of space, it keeps the parts already written. For example,
[write_spec.lyr](write_spec.lyr) checks that adding `salt`
to `tea` leaves `tea,` when the comma fits but the four letters do not.
If the separator itself does not fit, the cell is never started.

```text
rows sep (encode sep t) = t, if all rows of t have as many cells, and at least one
```

[spec.lyr](spec.lyr) has the rows of the RFC and those of the tests of Go.
[write_spec.lyr](write_spec.lyr) reads back tables with every sign that means something
here, and [long.lyr](../../../../tests/stdlib/encoding/csv/long.lyr) compares 20,000 rows
with what Python writes.
