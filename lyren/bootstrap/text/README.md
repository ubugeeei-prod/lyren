# Text

This package is `//bootstrap/text`. Its library `utf8` finds the longest valid
prefix of a region. Its library `text` borrows and slices checked text.
The [modules](#modules) work on every region of bytes, and each is a library
of its own name.

## Borrowed text

[text.lyr](text.lyr) implements the S0 counterparts of `str.from_utf8` and `str.slice` in
[43-operations.md](../../.x/spec/43-operations.md#storage-text-and-services)
over a region, after utf8.lyr. `from_utf8 region` returns `text_ok` with a
`text_view` of the whole region, or `utf8_error` with the offset where
`utf8_valid_prefix` stops, the first invalid sequence's leading byte.
`text_slice from to text` returns `text_sliced` with the byte range
[from, to) of the same region, or `boundary_error` with the first
offending index. The full language returns that index directly. Check
`to` past the end, `from` after `to`, then either end
inside a scalar. Since the view holds checked text, a boundary is an end
of the text or a byte other than a continuation byte, and slicing never
rescans or copies. Cutting the two bytes `c3 a9` at byte one reports 1,
the operations_utf row, which the [std suite](../libraries.lyr) checks with ten
adjacent cases. text.chars is the traversal `text_chars` in
[chars.lyr](../traversal/chars.lyr), which yields the scalars of a
view as words without copying. text.graphemes is not provided.

## Modules

A module takes a text as `bytes` and an index as a count of bytes from its
start. What it answers with is a new text or an index, never a view.

| Module | Holds |
| --- | --- |
| [text.parts](parts.lyr) | Copy regions and join lists of bytes with only the comparison library. `text.copy` reexports all eight operations. |
| [text.copy](copy.lyr) | New texts: `slice`, `take`, `drop`, `append`, `concat`, `join`, `replace`, `repeat`, `filled`, `lower_ascii`, `upper_ascii`. Parts of a region: `into`, `part_into`, `fill`. |
| [text.find](find.lyr) | The place of a part: `first`, `next`, `last`, `is_at`, `is_slice`, `after`, `count` |
| [text.scan](scan.lyr) | The end of a run of bytes: `until`, `past` and their forms for some bytes or a class, `line_end`, `next_line`, `past_break`, `past_quoted`. Backwards: `back_until`. |
| [text.lines](lines.lyr) | The line of an index and where it starts: `place_of`, `forward`. The other way: `down`, `up`, `start_of`, `end_of`. A line ends at LF, at CR LF or at a CR alone. |
| [text.split](split.lyr) | The parts of a text: `once`, `by`, `lines`, `fields`, `trim`, `trim_start`, `trim_end` |
| [text.validate](validate.lyr) | Form fields: `check`, `either` and `all`. The [full module](../../std/text/rules/rules.lyr) checks the bytes. The S0 adapter walks the list of rules in order for the [web client](../../std/web/client.md). |
| [text.list](list.lyr) | Lists of texts: `length`, `reversed` |
| [text.maybe](maybe.lyr) | [A text that can be missing](#texts-that-can-be-missing): `found text` or `missing`, and `or_value` |
| [text.pairs](pairs.lyr) | Names with values, as `[(bytes, bytes)]`: `value_of`, `values_of`, `reversed` |
| [text.rules.ascii](../../std/text/rules/ascii.lyr) | The classes of `ctype.h`, such as `digit`, `name` and `space`, each a function `u8 -> bool`, `digit_value` and `hex_value` to `option u8`, `snake` and `layout` for the names of a Lyren source and what stands between its tokens, `to_lower` and `to_upper` for a byte, and `same` for two byte slices whatever their case |
| [text.scalar](scalar.lyr) | One scalar in UTF-8: `width`, `into` for its bytes, `is_at`, `decode` for the one at an index, and `before` for the start of the one that ends there |
| [text.utf16](utf16.lyr) | The units of UTF-16: `encode`, `decode`, `units_of` a byte, and `units` and `place_of` for an index into UTF-8 |
| [text.characters](characters.lyr) | Sets of characters: `any`, `only`, `among` and `except` some ranges, `has`. `class_at` reads the name of a class, such as `[:digit:]`. |
| [text.pattern](pattern.lyr) | [Patterns](#patterns) for names, as `*.lyr` and `src/**`: `for_text`, `for_path`, `matches`, `chosen`, `escape` |
| [text.table](table.lyr) | [Tables](#tables) for a terminal or for Markdown: `aligned`, `markdown` |
| [text.diff](diff.lyr) | [What changes](#differences) from one text to another by lines: `changes`, `unified` |
| [text.unicode](unicode/README.md) | What Unicode 17.0.0 says about text: the category and the classes of a code point, clusters, columns in a terminal, upper and lower case, and the normal forms NFC and NFD. This is the nested package `//bootstrap/text/unicode`. |

`find.is_at "let " text at` tells whether a part stands at an index, and
`find.after "let " text at` also gives the index after it.

A scan takes its start last and answers with the index where it stops, so a
pipe goes over the parts of a line. A run that nothing stops ends with the text.

```lyren
let env.core.num.(u32)
let env.s0.mem.(bytes)
let env.deps.bootstrap.text.scan

// The end of the value in a line such as key = 12.
let value_end : bytes -> u32 -> u32 :=
  | text line -> scan.until 61 text line + 1
    |> scan.past_blanks text
    |> scan.past_digits text
```

`scan.until 61 text at` stops at a byte, here `=`. `until_either` and
`until_any` take two or three bytes, and `until_in " \t" text at` takes them as
a text. Each is a loop of its own, so a program carries only those that it
uses. Take the first form that fits. The last one costs two to three times as
much for each byte. A zero byte is a byte like the others, so
`until_either 10 0 region at` ends a line in a region that is not full.

`lines.place_of text at` counts the lines above an index, from 0. A place holds
the index, its line and the start of that line, so `at - start` is the column in
bytes and `utf16.units text start at` the column of an editor. A tool with many
indexes in their order goes on from the last place with `lines.forward` and
reads the text once.

`copy.into region text at` puts a text into a region and answers with the
index after it. A pipe carries the index from one part to the next.

```lyren
let env.core.num.(u32)
let env.s0.mem.(bytes)
let env.deps.bootstrap.int.digits
let env.deps.bootstrap.text.copy

let assignment : bytes -> u32 -> u32 :=
  | region value -> copy.into region "x = " 0
    |> digits.put_decimal region value
    |> copy.into region ";"
```

`split.by`, `split.lines` and `split.fields` copy every part. A program that
only looks for the parts keeps the text whole and goes from index to index
with `text.find`.

## Texts that can be missing

Every lookup of a text in the library answers `found text` or `missing`, and all of
them share the type of [text.maybe](maybe.lyr). A program that has a text for the
second case says so with `or_value`:

```lyren
let env.core.num.(u32)
let env.deps.bootstrap.io.print
let env.deps.bootstrap.wire.query
let env.deps.bootstrap.text.maybe

let main : u32 -> u32 :=
  | _ ->
    let asked := query.parse "tea=green&cups=2"
    let _     := query.value_of "cups" asked |> maybe.or_value "1" |> print.line
    match query.value_of "milk" asked with
      | query.found kind -> print.line kind
      | query.missing    -> print.line "no milk"
```

```text
2
no milk
```

These functions answer like that:

| Function | Looks for |
| --- | --- |
| `pairs.value_of`, `query.value_of`, `cookie.value_of` | The first pair with a name |
| `fields.value_of`, `media.parameter` | The same, whatever the case of the name |
| `xml.attribute` | An attribute of an element |
| `csv.under` | The cell of a row below a name |
| `flags.value_of` | The value of an option |
| `regex.group`, `regex.named` | What a group has found |

## Patterns

[text.pattern](pattern.lyr) reads the patterns that a shell and `.gitignore` have
for names. This program prints the names that one of them stands for:

```lyren
let env.core.num.(u32)
let env.s0.mem.(bytes)
let env.deps.bootstrap.io.print
let env.deps.bootstrap.text.pattern

let sources := ["fmt.lyr", "README.md", "tests/a.lyr", "tests/old/b.lyr"]

let show : bytes -> u32 :=
  | words -> match pattern.for_path words with
    | pattern.parsed glob -> pattern.chosen glob sources |> print_all
    | pattern.wrong (at := at, flaw := what) ->
      let _ := print.text    words
      let _ := print.text    " is wrong at "
      let _ := print.decimal at
      let _ := print.text    ": "
      pattern.explain what |> print.line

let print_all : [bytes] -> u32 :=
  | names -> match names with
    | [] -> 0
    | [name, ..rest] ->
      let _ := print.line name
      print_all rest

let main : u32 -> u32 :=
  | _ ->
    let _ := show "tests/**/*.lyr"
    show "[a-z.lyr"
```

```text
tests/a.lyr
tests/old/b.lyr
[a-z.lyr is wrong at 0: [ has no ]
```

| Sign | Stands for |
| --- | --- |
| `*` | Any run of characters, also an empty one |
| `?` | One character |
| `[a-z_]`, `[!a-z]`, `[^a-z]` | One character that is in the class, or that is not. `]` as the first member and `-` as the first or the last one stand for themselves. |
| `[[:digit:]]` | A class of `ctype.h`, with characters below 128 |
| `\*` | The sign itself |
| `**` | In a path, any number of names. At the end of the pattern at least one. |

| Function | Answer |
| --- | --- |
| `for_text text` | `parsed glob`, or `wrong (at := ..., flaw := ...)` with the index of what is wrong. `*` goes over a `/`, as in `fnmatch`. |
| `for_path text` | The same for a path. Only a `/` of the pattern stands for a `/`, as in `path.Match` of Go. |
| `matches glob text` | Whether the pattern stands for the whole text |
| `chosen glob texts` | The texts that it stands for, in their order |
| `escape text` | The pattern that stands for this text alone |
| `explain flaw` | What is wrong, in a few words |

A pattern that fails in many ways, such as `a*a*a*a*b`, takes no longer than the
length of the text times that of the pattern. A character is a Unicode scalar, so
`?` stands for `é` too. In a path a class has no `/`: `[!a]` does not stand for one,
as POSIX says and other than in Go, and `[a/b]` is wrong because the `/` ends the
name. A `.` at the start of a name is a character like the others. The
alternatives `{a,b}` of a shell are two patterns here.

## Tables

[table.lyr](table.lyr) lays rows of cells out as lines, with the columns below
each other:

```lyren full
let env.core.num.(u32)
let env.deps.bootstrap.(io.print, text.table)

let stock := [
  ["item", "count", "note"],
  ["green tea", "3", "100 g\nin a tin"],
  ["\xe6\x8a\xb9\xe8\x8c\xb6", "12", ""],
  ["caf\xc3\xa9", "250", "a|b"],
]

let main : u32 -> u32 :=
  | _ ->
    let sides := [table.left, table.right]
    let _     := table.aligned "  " sides stock |> print.text
    let _     := print.line ""
    table.markdown sides stock |> print.text
```

```text
item       count  note
green tea      3  100 g
                  in a tin
抹茶          12
café         250  a|b

| item      | count | note              |
| --------- | ----: | ----------------- |
| green tea |     3 | 100 g<br>in a tin |
| 抹茶      |    12 |                   |
| café      |   250 | a\|b              |
```

| Function | Answer |
| --- | --- |
| `aligned between sides rows` | Lines with the text `between` two columns. A cell with several lines takes several lines. |
| `markdown sides rows` | A table of GitHub's Markdown. The first row names the columns. |

A side is `left`, `right` or `middle`. Columns without one stand on the left, and
short rows get empty cells.

A cell is as wide as [text.unicode.cluster](unicode/README.md#columns) says, and a
tab has no width there. A table with other characters than printable ASCII
unpacks 45 KB of tables for this. A program that lays out more than a few of them
needs a larger `env.memory`.

## Differences

[diff.lyr](diff.lyr) finds out which lines go away and which ones come between two
texts, and never more of them than necessary:

```lyren
let env.core.num.(u32)
let env.deps.bootstrap.io.print
let env.deps.bootstrap.int.digits
let env.deps.bootstrap.text.diff

let before := "name = demo\nport = 80\nlog = no\n"

let after  := "name = demo\nport = 8080\nlog = no\nuser = web\n"

// One short line for each change.
let summary : [diff.change] -> u32 :=
  | changes -> match changes with
    | [] -> 0
    | [next, ..rest] ->
      let diff.change (before := old, after := new_one) := next
      let diff.span (line := line, ..)                  := old
      let diff.span (count := come, ..)                 := new_one
      let _ := print.text "behind line "
      let _ := digits.decimal line |> print.text
      let _ := print.text " come "
      let _ := digits.decimal come |> print.line
      summary rest

let main : u32 -> u32 :=
  | _ ->
    let _ := diff.changes before after |> summary
    diff.unified 1 ("old.conf", before) ("new.conf", after) |> print.text
```

```text
behind line 1 come 1
behind line 3 come 1
--- old.conf
+++ new.conf
@@ -1,3 +1,4 @@
 name = demo
-port = 80
+port = 8080
 log = no
+user = web
```

| Function | Answer |
| --- | --- |
| `changes before after` | The changes in their order. Each has a span of lines `before` that go and a span `after` that come, both from line 0 on. Equal texts have none. |
| `unified context before after` | The same as text for `patch` and `git apply`, with `context` lines around each change. Each text comes with its name. Equal texts give an empty one. |

A line holds its break, so `"b"` at the end of a text and `"b\n"` are different
lines. Two texts can have several shortest ways from one to the other. This is one of
them, not always the one that `diff` takes.

Lines that only one of the texts has cost next to nothing. The time for the others
grows with their number times the changes among them. In 1 MiB of `env.memory` a
program has fuel for about 1,200 such changes, and in 15 MiB for about 4,500.

## Templates

[template.lyr](template.lyr) fills the holes of a text. This program writes a bill:

```lyren
let env.core.num.(u32)
let env.s0.mem.(bytes)
let env.deps.bootstrap.io.print
let env.deps.bootstrap.text.copy
let env.deps.bootstrap.text.template

let bill := copy.concat [
  "Dear {name},\n",
  "{items:rows}\n",
  "- {what} for {price:number} yen\n",
  "{end}\n",
  "In all {total:number} yen.",
]

let item : bytes -> u32 -> [(bytes, template.value)] :=
  | what price -> [("what", template.words what), ("price", template.number price)]

let values := [
  ("name", template.words "Mio"),
  ("items", template.rows [item "tea" 320, item "cake" 450]),
  ("total", template.number 770),
]

let main : u32 -> u32 :=
  | _ -> match template.parse bill with
    | template.wrong (flaw := why, ..) -> template.explain why |> print.line
    | template.parsed it -> match template.fill values it with
      | template.filled text -> print.line text
      | template.no_value (hole := name, ..) ->
        let _ := print.text "Nothing fits into "
        print.line name
```

```text
Dear Mio,
- tea for 320 yen
- cake for 450 yen
In all 770 yen.
```

| In a template | What comes there |
| --- | --- |
| `{name}` or `{name:words}` | The `words` with this name, as they are |
| `{name:number}` | The `number` with this name, in decimal digits |
| `{name:rows}` up to `{end}` | What stands between them, once for each of the `rows` |
| `{{` and `}}` | One brace |

| Function | Answer |
| --- | --- |
| `parse text` | `parsed template`, or `wrong (at, flaw)` |
| `holes template` | The name and the sort of each hole. One inside of rows has their name in front, as in `items.price`. |
| `fill values template` | `filled text`, or `no_value (hole, sort)` for the first hole without a value of its sort |
| `explain flaw` | A sentence for a flaw |

A hole inside of rows looks into its row first and then around it. A part that is there
only sometimes is rows with one empty row, `[[]]`, or with none. A mark for rows or their
end that stands alone on a line takes the line with it. A hole cannot have two sorts in
the same place.

Words go in as they are, and a value with braces is not filled again. A page needs
[codec.html](../codec/README.md#texts-inside-of-other-texts) for its words first.
The names of nested holes grow with the depth, so a thousand levels of rows take 4 MiB.
