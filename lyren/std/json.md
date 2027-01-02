# JSON

[Standard library modules](modules.md)

`env.std.encoding.json` reads a text of
[RFC 8259](https://www.rfc-editor.org/rfc/rfc8259) as a value, finds parts of it and
writes values as such texts.

```text
$ cat read.lyr
let env.std.(
  encoding.json,
  encoding.json.(items, json, members, text, whole),
  list,
  list.(cons, list, nil),
)

let source : str := raw """
  {"id": 7, "tags": ["new", "caf\u00e9"], "sum": 1.50}
  """

let main :=
  | () -> (
    let order := json.parse source;
    log (json.encode order);
    log (told "/tags/1" order);
    log (told "/tags/2" order);
    log (checked "{\"id\": 7,}");
    log (checked "{\"id\": 7, \"id\": 8}");
    let name : (string, json) := ("name", text "Hé \"x\"");
    let sizes := cons (whole 1, cons (whole 2, nil));
    let more : list (string, json) := cons (("sizes", items sizes), nil);
    log (json.encode (members (cons (name, more))))
  )

let told : str -> ref json -> string / alloc, fail oom :=
  | path x -> match json.find path x with
    | some y -> "${path} is ${json.encode y}"
    | none   -> "${path} is nothing"

let checked : str -> string / alloc, fail oom :=
  | source ->
    let order := with attempt json.problem
      json.parse source
    match order with
      | ok _    -> "fine"
      | err why -> "The order ${json.message why}."
$ lyr exec read.lyr
{\"id\":7,\"tags\":[\"new\",\"café\"],\"sum\":1.5}
/tags/1 is \"café\"
/tags/2 is nothing
The order has a byte that does not belong there at offset 9.
The order has a second value for a name at offset 10.
{\"name\":\"Hé \\\"x\\\"\",\"sizes\":[1,2]}
value ()
```

A value is one of seven kinds, so a `match` over it is complete:

| `json` | JSON |
| --- | --- |
| `null`, `flag b` | `null`, `true` and `false` |
| `whole n` | A number without a fraction and an exponent that an `i64` holds |
| `number x` | Any other number, as the nearest `f64` |
| `text s` | A text |
| `items xs` | An array, with a list of its values |
| `members xs` | An object, with a list of pairs of a name and a value in the order of the text |

| Function | Answer |
| --- | --- |
| `parse source` | The value of a text |
| `encode x` | The text of a value without a blank |
| `indented step x` | The same with a line for each item and each member, and `step` more blanks for each level |
| `member name x` | A loan of the value for a name, or `none` |
| `item n x` | A loan of the value at an index of an array, or `none` |
| `find pointer x` | A loan of what a pointer of [RFC 6901](https://www.rfc-editor.org/rfc/rfc6901) names, or `none` |
| `put name x fields` | The members of an object with one more, or with another value for a name that is there |
| `add step before x page` | Puts the text of a value into a [builder](builder.md), behind so many blanks |
| `quote s page` | Puts a text in quotes into a builder |
| `message` | What a problem is in words |

`parse` fails with a `problem`, which has the offset `at` and what is wrong there:

| `what` | Text |
| --- | --- |
| `unfinished` | It ends before the value does |
| `stray` | A byte stands where the grammar has another one |
| `same_name` | An object has a second value for a name, also if an escape spells it |
| `half_pair` | An escape of UTF-16 has no other half |
| `too_large` | A number past the greatest `f64` |
| `too_deep` | More than 128 arrays and objects lie in one another |

- **Only JSON.** A comment, a comma behind the last item, a mark of UTF-8 in front and a
  second value behind the first are `stray`.
- **Two values for a name.** The RFC leaves open which one counts, and programs that
  take different ones have let strangers past a check. So the text is wrong. `encode`
  writes what the program built, also twice the same name.
- **Numbers.** `9223372036854775807` is a `whole` and keeps each digit, which an `f64`
  would not. `1.0`, `1e2` and `-0` are a `number`. `encode` writes a `number` with the
  [fewest digits](floats.md) that read back as the same `f64`, and with
  a `.0` where none of them shows that it is one, so its kind comes back too. JSON has
  no word for a NaN and for infinite numbers, and `encode` writes `null`.
- **Depth.** The calls of a program [share 64,512 bytes](../generate/program.md), and
  a text from a stranger should not take them all. About 230 levels would fit if nothing
  else waited. The evaluator reads about 12. A value that a program builds may nest
  deeper, and `encode` then ends with the full stack.
- **Loans.** What `member`, `item` and `find` give lends the value. To keep a part take
  the value apart with a `match`.
- **Objects.** A program builds one a member at a time, and the names keep their order:
  `nil |> put "name" (text "Ada") |> put "cups" (whole 2) |> members`. Each `put` looks
  through the names, so for thousands of them make the list with `cons`.
- **Pointers.** `/tags/1` leads to the second item of `tags`, `""` to the whole value,
  and `~1` and `~0` in a name stand for `/` and `~`. An index has no `0` in front, and
  `-` finds nothing. A `~` must be followed by `0` or `1`; an invalid escape makes
  `find` return `none`. A part without `~` borrows its text from the pointer.
  Only parts with a tilde need decoding. See the
  [JSON Lines probe](../../.x/bench/json_lines.md).

The digits of a number are read once, also those behind a point. Up to 18 of them make a
whole number of 64 bits, from which [lemire.lyr](num/lemire.lyr) takes the nearest `f64`.
`i64.parse` and `f64.parse` read a longer number and one with an exponent again.

A text without an escape is copied once, in one piece. In a name or a value with
escapes, the reader uses the first backslash it found to copy the prefix without a
second search. Adjacent escapes leave no text to copy between them.

Each item and each member goes straight to the end of its list, so a list is built
once and its length takes nothing from the stack. An object with up to 16 names
compares each one with those before. For more it keeps
[their hashes](encoding/json/names.lyr), so the time grows with the text.
If two of these hashes meet, somebody chose the names for that. Then the names go into a
[tree](tree.md), and n of them take n log n comparisons at most.

Compact encoding (`encode`, `indented 0` and `add 0`) merges adjacent delimiters, quotes
and literal tokens into single builder appends rather than writing them byte by byte. A
caller-provided builder may therefore grow in larger steps when storage is tight, while a
refused append still fails with `oom` and leaves a prefix of the text.

```text
parse (encode x) = x, if x has finite numbers, no name twice and at most 128 levels
encode (parse (encode x)) = encode x, with such an x
member n (members (put n x fields)) = some x
find "" x = some x
```

The [cases](../../tests/stdlib/encoding/json/cases.lyr) have each kind of damage with
its place, the [numbers](../../tests/stdlib/encoding/json/numbers.lyr) agree with Node,
and [find.lyr](../../tests/stdlib/encoding/json/find.lyr) follows the pointers of the
RFC. [long.lyr](../../tests/stdlib/encoding/json/long.lyr) has an object of 20,000
names and one whose names all want the same place.
[put.lyr](../../tests/stdlib/encoding/json/put.lyr) builds objects and changes them.
[ends.lyr](../../tests/stdlib/encoding/json/ends.lyr) damages lists of up to 200 items
at their ends, and [full.lyr](../../tests/stdlib/encoding/json/full.lyr) reads one that
the heap has no room for. The
[transcript](../../tests/stdlib/encoding/json/transcript.txt) runs them.
