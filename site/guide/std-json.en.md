# JSON and CSV

This page reads an order in JSON, adds up its prices, writes a reply and turns a CSV table into JSON.

## Read a value from JSON {#read}

Save this as `order.lyr`.

```lyren
let env.core.(
  effect.(attempt, fail),
  failure.(oom),
  mem.(alloc),
  option.(some),
  result.(err, ok),
  text.(str, string),
)
let env.std.(encoding.json, encoding.json.(text), io.(println))

let main :=
  | () ->
    println (customer order)
    println (customer "{\"customer\": }")

let order := """
  {
    "customer": {"name": "Ada", "city": "Kyoto"},
    "items": [
      {"name": "tea", "price": 450, "count": 2},
      {"name": "cake", "price": 600, "count": 1}
    ]
  }
  """

let customer : str -> string / alloc, fail oom :=
  | source -> match with (attempt json.problem) (json.parse source) with
    | err what -> "The order ${json.message what}"
    | ok value -> match json.find "/customer/name" value with
      | some (text name) -> "${name} orders"
      | _                -> "The order has no name"
```

```sh
lyr run order.lyr
```

```text
Ada orders
The order has a byte that does not belong there at offset 13
value ()
```

`json.parse` reads the text. `json.find` follows the names of a path and gives an [option](/learn/std-option/). `some (text name)` also checks that the value is a text and not a number.

`attempt` turns a failure into a [result](/learn/std-option/), and `json.message` says what is wrong and at which byte.

## Add up an array {#array}

```lyren
let env.core.(
  mem.(ref),
  num.(i64),
  option.(some),
)
let env.std.(encoding.json, encoding.json.(items, json, whole), io.(println), list)

let main :=
  | () -> match json.parse order with
    | items lines -> println "${list.look add 0 lines} yen"
    | _           -> println "no list"

let order := """
  [
    {"name": "tea", "price": 450, "count": 2},
    {"name": "cake", "price": 600, "count": 1}
  ]
  """

let add : i64 -> ref json -> i64 :=
  | sum line -> match (json.member "price" line, json.member "count" line) with
    | (some (whole price), some (whole count)) -> sum + price * count
    | _                                        -> sum
```

```text
1500 yen
```

A JSON value has one of seven kinds, and a `match` tells them apart: `null`, `flag`, `whole`, `number`, `text`, `items` and `members`. `whole` is a number without a fraction. `items` holds a [list](/learn/std-list/), so `list.look` adds up the lines.

## Write JSON {#write}

```lyren
let env.core.bool.(true)
let env.std.(
  encoding.json,
  encoding.json.(flag, members, text, whole),
  io.(println),
  list.(nil),
)

let main :=
  | () ->
    nil
      |> json.put "name" (text "Ada")
      |> json.put "total" (whole 1500)
      |> json.put "paid" (flag true)
      |> members
      |> json.indented 2
      |> println
```

```text
{
  "name": "Ada",
  "total": 1500,
  "paid": true
}
```

`nil` is an object without members, and each `json.put` adds one. `members` makes a JSON value of them. `json.encode` in place of `json.indented 2` writes it on one line. Both escape quotes and line breaks in a text.

## Read a CSV table {#csv}

```lyren
let env.core.(
  effect.(fail, log),
  failure.(oom),
  mem.(alloc, ref),
  text.(string),
)
let env.std.(encoding.csv, io.(println), list, list.(cons, list))

let main :=
  | () ->
    csv.rows csv.comma stock
      |> list.drop 1
      |> list.each told

let stock := """
  name,pieces,place
  tea,3,"kitchen, left"
  salt,12,cellar
  """

let told : ref (list string) -> () / log, alloc, fail oom :=
  | cons (name, cons (pieces, _)) -> println "${pieces} ${name}"
  | _                             -> ()
```

```text
3 tea
12 salt
```

`csv.rows` gives a list of rows, and each row is a list of texts. The first row has the names of the columns, and `list.drop 1` leaves it out. A cell in quotes can contain a comma.

`csv.comma` names the separator between two cells. `csv.semicolon`, `csv.tab` and `csv.bar` are the others.

## Turn CSV into JSON {#convert}

```lyren
let env.core.(
  effect.(fail),
  failure.(oom),
  mem.(alloc),
  text.(string),
)
let env.std.(
  encoding.csv, encoding.json,
  encoding.json.(items, json, members, null, text),
  io.(println),
  list,
  list.(cons, list, nil),
)

let main :=
  | () ->
    csv.rows csv.comma stock
      |> list.map entry
      |> items
      |> json.encode
      |> println

let stock := """
  tea,3
  salt,12
  """

let entry : list string -> json / alloc, fail oom :=
  | cons (name, cons (pieces, _)) ->
    nil
      |> json.put "name" (text name)
      |> json.put "pieces" (text pieces)
      |> members
  | _                             -> null
```

```text
[{"name":"tea","pieces":"3"},{"name":"salt","pieces":"12"}]
```

A cell is a text, so `pieces` is a text in the JSON too. [Texts](/learn/std-text/) shows how to read a number from it.

## Functions for JSON {#json}

| Name | Type | What it does |
| --- | --- | --- |
| `json.parse` | `str -> json / alloc, fail oom, fail problem` | Reads a text as a value |
| `json.find` | `str -> ref {r} json -> option (ref {r} json) / alloc, fail oom` | Follows a path such as `/items/0/name` |
| `json.member` | `str -> ref {r} json -> option (ref {r} json)` | The value of a named member in an object |
| `json.item` | `u32 -> ref {r} json -> option (ref {r} json)` | The value at a given position in an array |
| `json.put` | `str -> json -> list (string, json) -> list (string, json) / alloc, fail oom` | Adds a member or changes its value |
| `json.encode` | `ref json -> string / alloc, fail oom` | Writes a value on one line |
| `json.indented` | `u32 -> ref json -> string / alloc, fail oom` | Writes it with a line for each member |
| `json.message` | `problem -> string / alloc, fail oom` | Says what is wrong with a text |

`json.parse` accepts only what the standard allows. A comma after the last item is a problem, and so are two members with the same name.

## Functions for CSV {#tables}

| Name | Type | What it does |
| --- | --- | --- |
| `csv.rows` | `separator -> str -> list (list string) / alloc, fail oom, fail problem` | All rows, each a list of cells |
| `csv.fold` | `separator -> (b -> u32 -> u32 -> str -> b / e) -> b -> str -> b / alloc, fail oom, fail problem, e` | Goes from cell to cell with an answer so far |
| `csv.encode` | `separator -> ref (list (list string)) -> string / alloc, fail oom` | Writes a table |
| `csv.message` | `problem -> string / alloc, fail oom` | Says what is wrong with a text |

Each row must have as many cells as the first one. `csv.fold_uneven` takes tables with rows of different lengths. [CSV and text tables](/learn/std-data/) adds up a column, lines up the sums and says what is wrong with a table.

:::sources
[env.std.encoding.json](https://github.com/lyren-lang/lyren/blob/main/lyren/std/json.md) · [env.std.encoding.csv](https://github.com/lyren-lang/lyren/blob/main/lyren/std/encoding/csv/README.md)
:::
