# CSV と表の整形

このページでは，CSV の表の列を合計し，行を項目ごとにまとめ，桁をそろえて表示し，表の誤りを調べ，表を書き出します．

## 列を合計する {#sum}

次のプログラムを `spent.lyr` として保存します．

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

`csv.rows` は行のリストを返します．各行はテキストのリストです．最初の行には列の名前があります．

`csv.under "yen" names cells` は，`yen` という名前の列にあるセルを探します．その列がないこともあるので，返るのは [option](/ja/learn/std-option/) です．列の順番が変わっても，このプログラムは同じように動きます．

セルはテキストなので，`u32.parse` で数を読みます．`"train, bus"` は引用符で囲まれているため，中のコンマもセルの一部です．

## 行を項目ごとにまとめる {#groups}

次のプログラムは，用途ごとに支出を合計し，金額の桁をそろえます．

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

[マップ](/ja/learn/std-map/)には用途ごとの合計が入り，`map.update` がそこに足していきます．0 は，初めて出てきた用途の合計です．

`fmt.left 12` は，12 文字になるまでテキストの後ろに空白を足します．`fmt.right 6` は前に足すので，一の位がそろいます．それより長いテキストは変わりません．

## 表の誤りを見つける {#wrong}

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

どの行にも，最初の行と同じ数のセルが必要です．空行は行に数えません．位置は 0 から数えたバイト数です．二つ目の表では，`1,2` の行が位置 7 から始まります．最初の表の 2 行には，名前の行も入っています．

`attempt` は失敗を [result](/ja/learn/std-option/) に変えます．行の長さが違う表には `csv.fold_uneven` を使います．

## 大きな表を読む {#large}

`csv.rows` はすべてのセルを保存します．`csv.fold` はセルを保存せず，一つずつ順に渡します．次のプログラムは，いちばん長いセルを探します．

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

`longest` が受け取るのは，それまでで最も長いセルの長さ，行，列，セルです．返した値は次のセルに渡ります．

## 表を書き出す {#write}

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

`csv.encode` は，必要なセルだけを引用符で囲みます．`row` は行を先頭に加えるので，最後の行から順に書きます．

表の各行の終わりは，標準のとおり復帰と改行です．ファイルに保存するときは，どちらも残してください．`text.lines` は二つとも取り除き，このプログラムは 1 行ずつ表示します．

[notes.lyr](https://github.com/lyren-lang/lyren/blob/main/lyren/std/examples/notes.lyr) は，JSON の行からこのような表を作ります．

## 関数の一覧 {#functions}

| 名前 | 型 | すること |
| --- | --- | --- |
| `csv.under` | `str -> ref (list string) -> ref {r} (list string) -> option (ref {r} string)` | 名前の下にあるセルを行から探す |
| `csv.fold` | `separator -> (b -> u32 -> u32 -> str -> b / e) -> b -> str -> b / alloc, fail oom, fail problem, e` | 途中の答えを持ちながらセルを順にたどる |
| `csv.encode` | `separator -> ref (list (list string)) -> string / alloc, fail oom` | 表を書き出す |
| `fmt.left` | `u32 -> string -> string / alloc, fail oom` | テキストの後ろに空白を足す |
| `fmt.right` | `u32 -> string -> string / alloc, fail oom` | テキストの前に空白を足す |

[JSON と CSV](/ja/learn/std-json/) では，表を JSON に変えます．

:::sources
[env.std.encoding.csv](https://github.com/lyren-lang/lyren/blob/main/lyren/std/encoding/csv/README.md) · [env.std.fmt](https://github.com/lyren-lang/lyren/blob/main/lyren/std/fmt.md)
:::
