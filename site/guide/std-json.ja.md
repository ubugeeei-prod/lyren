# JSON と CSV

このページでは，JSON の注文を読み，代金を合計し，応答を書き，CSV の表を JSON に変えます．

## JSON から値を読む {#read}

次のプログラムを `order.lyr` として保存します．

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

`json.parse` はテキストを読みます．`json.find` はパスの名前を順にたどり，[option](/ja/learn/std-option/) を返します．`some (text name)` は，値が数などではなくテキストであることも確かめます．

`attempt` は失敗を [result](/ja/learn/std-option/) に変えます．`json.message` は，何バイト目で何が間違っているかを言葉にします．

## 配列を合計する {#array}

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

JSON の値には 7 つの種類があり，`match` で見分けます．`null`，`flag`，`whole`，`number`，`text`，`items`，`members` です．`whole` は小数点のない数です．`items` は[リスト](/ja/learn/std-list/)を持つので，`list.look` で各行を合計できます．

## JSON を書く {#write}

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

`nil` はメンバーのないオブジェクトで，`json.put` が 1 つずつ足します．`members` はそれを JSON の値にします．`json.indented 2` の代わりに `json.encode` を使うと，1 行で書きます．どちらも，テキストの中の引用符と改行をエスケープします．

## CSV の表を読む {#csv}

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

`csv.rows` は行のリストを返します．行はテキストのリストです．最初の行は列の名前なので，`list.drop 1` で除きます．引用符で囲んだセルには，コンマを入れられます．

`csv.comma` は，セルを区切る文字を指定します．ほかに `csv.semicolon`，`csv.tab`，`csv.bar` があります．

## CSV を JSON に変える {#convert}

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

セルはテキストなので，JSON の `pieces` もテキストになります．テキストから数を読む方法は[テキスト](/ja/learn/std-text/)のページにあります．

## JSON の関数 {#json}

| 名前 | 型 | すること |
| --- | --- | --- |
| `json.parse` | `str -> json / alloc, fail oom, fail problem` | テキストを値として読む |
| `json.find` | `str -> ref {r} json -> option (ref {r} json) / alloc, fail oom` | `/items/0/name` のようなパスをたどる |
| `json.member` | `str -> ref {r} json -> option (ref {r} json)` | オブジェクトの名前に対する値 |
| `json.item` | `u32 -> ref {r} json -> option (ref {r} json)` | 配列のその位置の値 |
| `json.put` | `str -> json -> list (string, json) -> list (string, json) / alloc, fail oom` | メンバーを足すか，値を変える |
| `json.encode` | `ref json -> string / alloc, fail oom` | 値を 1 行で書く |
| `json.indented` | `u32 -> ref json -> string / alloc, fail oom` | メンバーごとに改行して書く |
| `json.message` | `problem -> string / alloc, fail oom` | テキストのどこがおかしいかを言葉にする |

`json.parse` は，標準が認めるものだけを受け付けます．最後の項目の後ろにコンマがあるときや，同じ名前のメンバーが 2 つあるときは問題として知らせます．

## CSV の関数 {#tables}

| 名前 | 型 | すること |
| --- | --- | --- |
| `csv.rows` | `separator -> str -> list (list string) / alloc, fail oom, fail problem` | すべての行．行はセルのリスト |
| `csv.fold` | `separator -> (b -> u32 -> u32 -> str -> b / e) -> b -> str -> b / alloc, fail oom, fail problem, e` | 途中の答えを持って，セルを順に見る |
| `csv.encode` | `separator -> ref (list (list string)) -> string / alloc, fail oom` | 表を書く |
| `csv.message` | `problem -> string / alloc, fail oom` | テキストのどこがおかしいかを言葉にする |

どの行にも，最初の行と同じ数のセルが必要です．行の長さが違う表には `csv.fold_uneven` を使います．[CSV と表の整形](/ja/learn/std-data/)では，列を合計し，桁をそろえ，表の誤りを調べます．

:::sources
[env.std.encoding.json](https://github.com/lyren-lang/lyren/blob/main/lyren/std/json.md) · [env.std.encoding.csv](https://github.com/lyren-lang/lyren/blob/main/lyren/std/encoding/csv/README.md)
:::
