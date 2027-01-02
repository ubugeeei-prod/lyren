# CSV and text tables

This page adds up a column of a CSV table, groups its rows, lines up columns, checks a table for mistakes and writes one.

## Add up a column {#sum}

Save this as `spent.lyr`.

```lyren full
let env.core.(
  mem.(ref),
  num.(u32),
  option.(none, some),
  result.(err, ok),
  text.(string),
)
let env.std.(encoding.csv, io.(println), list, list.(cons, list, nil), num.u32)

let main :=
  | () -> match csv.rows csv.comma spent with
    | nil                -> println "no table"
    | cons (names, rows) -> println "${list.look (add names) 0 rows} yen"

let spent := """
  date,for,yen
  2026-12-01,tea,1200
  2026-12-03,"train, bus",340
  2026-12-09,tea,80
  """

let add : ref (list string) -> u32 -> ref (list string) -> u32 :=
  | names sum cells -> match csv.under "yen" names cells with
    | none     -> sum
    | some yen -> sum + number_in yen

let number_in : ref string -> u32 :=
  | cell -> match u32.parse (string.view cell) with
    | ok n  -> n
    | err _ -> 0
```

```sh
lyr exec --interpret spent.lyr
```

```text
1620 yen
value ()
```

`csv.rows` gives a list of rows, and each row is a list of texts. The first row has the names of the columns.

`csv.under "yen" names cells` finds the cell below the name `yen`. It gives an [option](/learn/std-option/), since there may be no such column. So the program still works if the columns stand in another order.

A cell is a text, and `u32.parse` reads the number in it. The comma in `"train, bus"` belongs to the cell, since there are quotes around it.

## Group the rows {#groups}

This program adds up the expenses for each purpose and lines up the sums.

```lyren full
let env.core.(
  effect.(fail, log),
  failure.(oom),
  mem.(alloc, ref),
  num.(u32),
  option.(some),
  result.(err, ok),
  text.(string),
)
let env.std.(
  cmp.(by, texts),
  encoding.csv, fmt,
  io.(println),
  list,
  list.(cons, list, nil),
  map,
  map.(map),
  num.u32,
)

let main :=
  | () -> match csv.rows csv.comma spent with
    | nil -> println "no table"
    | cons (names, rows) ->
      let sums := list.look (add names) (map.empty ()) rows
      map.look show () sums

let spent := """
  date,for,yen
  2026-12-01,tea,1200
  2026-12-03,"train, bus",340
  2026-12-09,tea,80
  """

let add :
  ref (list string) -> map string u32 -> ref (list string) ->
    map string u32 / alloc, fail oom :=
  | names sums cells ->
    match (csv.under "for" names cells, csv.under "yen" names cells) with
      | (some name, some yen) ->
        map.update by_name (| sum -> sum + number_in yen) 0 "${name}" sums
      | _                     -> sums

let number_in : ref string -> u32 :=
  | cell -> match u32.parse (string.view cell) with
    | ok n  -> n
    | err _ -> 0

let show : () -> ref string -> ref u32 -> () / log, alloc, fail oom :=
  | () name sum -> println "${fmt.left 12 "${name}"}${fmt.right 6 "${sum}"}"

let by_name := texts |> by (| (name : ref string) -> string.view name)
```

```text
tea           1280
train, bus     340
```

A [map](/learn/std-map/) holds one sum for each purpose, and `map.update` adds to it. The number 0 is the sum of a purpose that is new.

`fmt.left 12` puts blanks behind a text until it has 12 characters. `fmt.right 6` puts them in front, so the last digits stand below each other. A longer text stays as it is.

## Find a mistake {#wrong}

```lyren full
let env.core.(
  effect.(attempt, fail),
  failure.(oom),
  mem.(alloc),
  num.(u32),
  result.(err, ok),
  text.(str, string),
)
let env.std.(encoding.csv, io.(println), list)

let main :=
  | () ->
    println (checked "a,b,c\n1,2,3\n")
    println (checked "a,b,c\n\n1,2\n")
    println (checked "a,b,c\n1,\"2,3\n")
    println (checked "a,b,c\n1,say \"2\",3\n")

let checked : str -> string / alloc, fail oom :=
  | source -> match with (attempt csv.problem) (csv.rows csv.comma source) with
    | ok rows -> "${list.size rows} rows"
    | err why -> "The table ${csv.message why}"
```

```text
2 rows
The table has a row with another number of cells than the first one at offset 7
The table has a quote that no other one closes at offset 8
The table has a quote in a cell without quotes around it at offset 12
```

Each row must have as many cells as the first one, and an empty line is no row. The offset counts the bytes in front of the place and starts with 0. So the row `1,2` in the second table starts at offset 7. The two rows of the first table include the one with the names.

`attempt` turns the failure into a [result](/learn/std-option/). For a table whose rows have different lengths, use `csv.fold_uneven`.

## Read a large table {#large}

`csv.rows` stores all cells. `csv.fold` keeps none of them and goes from cell to cell. This program looks for the longest cell.

```lyren full
let env.core.(num.(u32), text.(str))
let env.std.(encoding.csv, io.(println))

let main :=
  | () -> println "${csv.fold csv.comma longest 0 stock} bytes"

let stock := """
  tea,3,"kitchen, left"
  salt,12,cellar
  """

let longest : u32 -> u32 -> u32 -> str -> u32 :=
  | most _ _ cell when most < str.len cell -> str.len cell
  | most _ _ _ -> most
```

```text
13 bytes
```

`longest` gets the longest length so far, the row, the column and the cell. What it returns goes to the next cell.

## Write a table {#write}

```lyren full
let env.core.(
  effect.(fail, log),
  failure.(oom),
  mem.(alloc),
  text.(str, string),
)
let env.std.(encoding.csv, io.(println), list.(cons, list, nil), text)

let main :=
  | () ->
    let table :=
      nil
        |> row "Aki" ""
        |> row "Rémi, junior" "12"
        |> row "name" "cups"
        |> csv.encode csv.comma
    text.lines show () (string.view table)

let row : str -> str -> list (list string) -> list (list string) / alloc, fail oom :=
  | name cups rows -> cons (cons ("${name}", cons ("${cups}", nil)), rows)

let show : () -> str -> () / log :=
  | () line -> println line
```

```text
name,cups
"Rémi, junior",12
Aki,
```

`csv.encode` puts quotes around a cell only where it needs them. `row` puts a row in front of the others, so the last one comes first.

Each line of the table ends with a return and a line feed, as the standard wants, and a file should keep both. `text.lines` leaves them out, so the program shows the lines one after another.

[notes.lyr](https://github.com/lyren-lang/lyren/blob/main/lyren/std/examples/notes.lyr) makes such a table from lines of JSON.

## Functions {#functions}

| Name | Type | What it does |
| --- | --- | --- |
| `csv.under` | `str -> ref (list string) -> ref {r} (list string) -> option (ref {r} string)` | Finds the cell of a row below a name |
| `csv.fold` | `separator -> (b -> u32 -> u32 -> str -> b / e) -> b -> str -> b / alloc, fail oom, fail problem, e` | Goes from cell to cell with an answer so far |
| `csv.encode` | `separator -> ref (list (list string)) -> string / alloc, fail oom` | Writes a table |
| `fmt.left` | `u32 -> string -> string / alloc, fail oom` | Puts blanks behind a text |
| `fmt.right` | `u32 -> string -> string / alloc, fail oom` | Puts blanks in front of a text |

[JSON and CSV](/learn/std-json/) turns a table into JSON.

:::sources
[env.std.encoding.csv](https://github.com/lyren-lang/lyren/blob/main/lyren/std/encoding/csv/README.md) · [env.std.fmt](https://github.com/lyren-lang/lyren/blob/main/lyren/std/fmt.md)
:::
