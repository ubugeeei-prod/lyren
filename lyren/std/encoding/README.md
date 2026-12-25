# Encodings

How words and bytes are written into other bytes. Each source is a module,
as `env.std.encoding.base64`. Mail and forms have [a package of their
own](mime/README.md).

## Words

[little.lyr](little.lyr) keeps the lowest byte first, as x86-64, Arm64 and
WebAssembly do. [big.lyr](big.lyr) keeps the highest byte first, as network
protocols do. Both have the same functions.

| Function | Answer |
| --- | --- |
| `load region at` | The word in the four bytes from an index on |
| `load_half region at` | The number in two bytes |
| `store region word at`, `store_half region half at` | The index after the bytes that were put |

[leb128.lyr](leb128.lyr) has the numbers of WebAssembly and DWARF, which take
one to five bytes.

| Function | Answer |
| --- | --- |
| `width word` | How many bytes the word takes |
| `store region word at`, `store_signed region word at` | The index after the number. A signed word is in two's complement. |
| `load region at`, `load_signed region at` | `number (word := ..., stop := ...)`, `cut` if the region ends first, or `too_large` if no word holds it |

## Texts

[base64.lyr](base64.lyr) is RFC 4648. The `standard` form has `+`, `/` and the
filler `=`. The `url` form has `-` and `_` and no filler, so it can stand in
a link. [hex.lyr](hex.lyr) spells each byte as two hexadecimal digits.

| Function | Answer |
| --- | --- |
| `base64.encode form data`, `hex.encode data` | The text |
| `base64.decode form text`, `hex.decode text` | `means data`, or `wrong at` with the index of the first character that does not fit |
| `base64.symbol form number`, `base64.value form code` | One character of six bits, for a program that does not hold its data in one region |
| `hex.put_byte region byte at` | The index after the two digits of the byte, which it writes into a region of the caller |
| `hex.byte_at text at` | `stands byte` for the two digits at an index, or `fails at` with the index of the first character that is no digit |

`base64.decode` accepts one text for each region. It refuses a missing or
extra filler, a line break, and bits that the last character has too many.

## Texts inside of other texts

A text that a program puts into a source file, a page or a link needs another
form there. [quote.lyr](quote.lyr) has the quotes and escapes of Lyren sources,
[html.lyr](html.lyr) the entities of HTML and [percent.lyr](percent.lyr) the
`%20` of RFC 3986.

| Function | Answer |
| --- | --- |
| `quote.encode text` | The text in quotes, on one line of ASCII |
| `quote.into region text at`, `quote.width text` | The same into a region of the caller, and how many bytes that takes |
| `percent.encode text` | The text with all but letters, digits, `-`, `.`, `_` and `~` as `%` and two digits |
| `quote.decode text`, `percent.decode text` | `means data`, or `wrong at` with the index of the first byte that has no meaning there |
| `html.encode text`, `html.encode_value text` | The text for the content of an element, or for an attribute in double quotes |
| `html.entity code` | What stands for one character, such as `&lt;` |

## Tables

[csv.lyr](csv.lyr) reads and writes the comma-separated values of RFC 4180.
Spreadsheets and databases export such files. This program prints a column of
one, says where another one is wrong and writes a third:

```lyren
let env.std.encoding.csv

let env.std.io.print

let env.std.text.lines

let orders := "item,count,note\r\ntea,3,\"green, 100 g\"\r\ncups,12,\r\n"

let report :=
  | (text : bytes) : u32 -> match csv.parse csv.comma text with
    | csv.wrong (at := at, flaw := flaw) ->
      let lines.place (line := line, ..) := lines.place_of text at
      let _ := print.text "line "
      let _ := print.decimal (line + 1)
      let _ := print.text ": "
      csv.explain flaw |> print.line
    | csv.rows table -> match table with
      | []               -> print.line "no rows"
      | [names, ..items] -> print_notes names items

let print_notes :=
  | (names : [bytes]) (items : [[bytes]]) : u32 -> match items with
    | [] -> 0
    | [cells, ..rest] ->
      let _ := match csv.under "note" names cells with
        | csv.found note -> print.line note
        | csv.missing    -> 0
      print_notes names rest

let main :=
  | (_ : u32) ->
    let _ := report orders
    let _ := report "item,count\ntea,3\"\n"
    csv.encode csv.semicolon [["a;b", "3 \""], ["c", ""]] |> print.text
```

```text
green, 100 g

line 2: a quote in a cell without quotes around it
"a;b";"3 """
c;
```

| Function | Answer |
| --- | --- |
| `parse separator text` | `rows table` with a list of cells for each row, or `wrong (at := ..., flaw := ...)`. `explain flaw` says in a few words what is wrong. |
| `next separator text at` | One row with the index after it, `ended` or `fails (at := ..., flaw := ...)`, for a text whose rows have different widths |
| `under name names cells` | `found cell` for the cell below a name, or `missing` |
| `encode separator table` | The text, with quotes only where a cell needs them |

A separator is `comma`, `semicolon`, `tab` or `bar`. A line ends at CR LF or
LF, `encode` writes CR LF, and `parse` gives back what `encode` has written. Spaces belong
to their cell. A line without anything in it is no row, so a row of one empty
cell has quotes. A cell that starts with `=` is a formula to a spreadsheet,
and `encode` writes it as it is.

## XML

[xml.lyr](xml/xml.lyr) reads a document of XML 1.0 into a tree of elements and texts,
and writes such a tree:

```lyren
let env.std.encoding.xml

let env.std.io.print

let menu := "<menu><tea price='3'>Assam &amp; milk</tea><tea>Sencha</tea></menu>"

let show_teas :=
  | (teas : [xml.node]) : u32 -> match teas with
    | [] -> 0
    | [first, ..rest] ->
      let price := match xml.attribute "price" first with
        | xml.found some -> some
        | xml.missing    -> "?"
      let _ := xml.text_of first |> print.text
      let _ := print.text " costs "
      let _ := print.line price
      show_teas rest

let main :=
  | (_ : u32) -> match xml.parse menu with
    | xml.wrong (at := at, flaw := why) ->
      let _ := print.decimal at
      let _ := print.text    ": "
      xml.explain why |> print.line
    | xml.parsed root -> xml.inside "tea" root |> show_teas
```

```text
Assam & milk costs 3
Sencha costs ?
```

| Function | Answer |
| --- | --- |
| `parse text` | `parsed root`, or `wrong (at, flaw)` with the first index that does not fit |
| `inside name it` | The elements with a name right inside of an element |
| `attribute name it` | `found text` or `missing` |
| `text_of it` | All the text of a node at any depth |
| `encode it` | `written text`, which `parse` reads as the same tree, or `unfit flaw` |
| `explain flaw` | A sentence for a flaw |

A node is `element (name, attributes, children)` or `data text`. Line breaks and entities
are already the characters that they stand for. Marked sections are text like any other,
and two texts never stand side by side. Comments and instructions are left out.

While a document is not complete, its flaw is `no_end`. The reader takes UTF-8 only. It
refuses a document that declares entities of its own, so ten lines cannot become a
gigabyte, and it never opens the file that a `DOCTYPE` names. A name keeps its prefix, as
in `svg:path`, and nothing looks up what the prefix stands for.

A tree takes about 25 times as much memory as a text with many small elements. One MiB
holds the tree of 40 KB of such a text, and 15 MiB that of 670 KB.

[characters.lyr](xml/characters.lyr) has the rules for single characters and names.

## JSON

[json.lyr](json/json.lyr) reads a text as RFC 8259 defines it. It goes over
the text once, leaves it as it is and makes a table of its values. A value is a
row of this table, and `json.root` is the whole text.

```lyren
let env.std.encoding.json

// The line of a position in a request, or 0.
let line_of :=
  | (request : bytes) : u32 -> match json.parse request with
    | json.wrong  _   -> 0
    | json.parsed doc -> match json.find "/params/line" doc json.root with
      | json.missing    -> 0
      | json.found line -> match json.integer_of doc line with
        | json.natural  word -> word
        | json.negative _    -> 0
        | json.other         -> 0
```

| Function | Answer |
| --- | --- |
| `parse text` | `parsed document`, or `wrong at` with the index of the first byte that does not belong there |
| `parse_lines text` | The same for a text in JSON Lines, with one value on each line. The root is an array of them. |
| `parse_into table text start stop` | The same as `parse` for a part of a text and a table of the caller |
| `kind_of document value` | `object`, `array`, `string`, `number`, `yes`, `no` or `null` |
| `text_of document value` | What a string means. Any other value has its source as text. |
| `text_width document value`, `text_into region document value at` | How many bytes that takes, and the same into a region of the caller |
| `is words document value` | Whether the value is a string that means these words |
| `is_true`, `is_null`, `is_string`, `is_array document value` | Whether the value is `true`, `null`, a string or an array |
| `is_same document a b` | Whether two values stand in the text with the same bytes |
| `integer_of document value` | `natural word`, `negative word` or `other` |
| `source_of document value` | Where the value starts and stops in the text |
| `print_source document value` | 0, after it wrote the value to the output as it stands in the text |
| `member name document value` | `found value` for a name of an object, or `missing` |
| `find pointer document value` | The same for a JSON Pointer of RFC 6901, such as `"/params/line"` or `"/items/0"` |
| `inside document value` | The first row that a container holds and the row after its last one |
| `after document row`, `value_of name` | The next item or name, and the value of a name |

An object with the same name twice is wrong, since two programs can read it in
two ways. So is an escape for half of a pair of UTF-16. The nesting has no
limit. The text has to be UTF-8, and
[`utf8_valid_prefix`](../text/README.md#borrowed-text) checks that.

Files in JSON Lines hold most of the cases of this repository. `inside` gives
the lines of such a text, and `after` goes from one to the next:

```lyren
let env.std.encoding.json

let env.std.io.print

// Print the name of each line.
let names :=
  | (doc : json.document) (end line : u32) : u32 -> match line with
    | _ when line = end -> 0
    | _ -> (
      let _ := match json.member "name" doc line with
        | json.found name -> json.text_of doc name |> print.line
        | json.missing    -> 0;
      names doc end (json.after doc line)
    )
```

A row takes twelve bytes, and `parse` and `parse_lines` make a table that is
large enough. A program that reads one text after the other, such as a server,
can use one table for all of them with `parse_into`.

[strings.lyr](json/strings.lyr) is the form of one string.

| Function | Answer |
| --- | --- |
| `strings.encode text` | The text in quotes |
| `strings.into region text at`, `strings.width text` | The same into a region of the caller, and how many bytes that takes |
| `strings.print text`, `strings.print_part text start stop` | 0, after it wrote the text in quotes to the output |
| `strings.decode text` | `means data`, or `wrong at` as above |
| `strings.check text at stop` | `ends at` for the string that starts at an index of a larger text, or `fails at` |
| `strings.decoded_width text at`, `strings.decode_into region text start at` | How many bytes a checked string means, and those bytes into a region |
| `strings.means_part words start stop text at` | Whether a checked string means a part of another text |
