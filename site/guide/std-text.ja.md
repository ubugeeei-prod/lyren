# テキスト

このページでは勤務表を読みます．勤務表は，各行に名前とコロンと時間が並んだテキストです．プログラムは時間を合計し，間違った行を知らせ，表を出力します．

Playground で[各行を読み取り](/ja/playground/?example=full/sheet)，[勤務時間を合計します](/ja/playground/?example=full/total)．
2 回目の呼び出しで `Leo: twelve` を `Leo: 12` に変えると，
1 回目の結果は `28 hours` のまま，2 回目は `12 hours` になります．
[列をそろえる](/ja/playground/?example=full/table)例と[名前をつなぐ](/ja/playground/?example=full/names)例も試せます．

## 1 行ずつ読む {#lines}

次のプログラムを `sheet.lyr` として保存します．

```lyren
let env.core.(
  effect.(fail, log),
  failure.(oom),
  mem.(alloc),
  option.(none, some),
  text.(str),
)
let env.std.(io.(println), text)

let main :=
  | () -> text.lines told () sheet

let sheet := """
  Ada:  7
  Leo: 12
  Mio:  9
  """

let told : () -> str -> () / log, alloc, fail oom :=
  | () line -> match text.cut ":" line with
    | some (name, hours) -> println "${name} worked ${text.trim hours} hours"
    | none               -> println "no colon in ${line}"
```

```sh
lyr run sheet.lyr
```

```text
Ada worked 7 hours
Leo worked 12 hours
Mio worked 9 hours
value ()
```

3 つの引用符で囲んだテキストは，複数の行を持てます．字下げは中身に入りません．`text.lines` は，行を 1 つずつ `told` に渡します．`text.cut ":"` は行をコロンで分け，`text.trim` は時間の前後の空白を除きます．

どの関数もテキストをコピーしません．`str` は，元のテキストの一部を見ているだけです．

## 数を読む {#numbers}

このプログラムは時間を数として読みます．数のない行があれば，そこで合計をやめます．

```lyren
let env.core.(
  effect.(attempt, fail),
  failure.(oom),
  mem.(alloc),
  num.(u64),
  result.(err, ok),
  text.(str, string),
)
let env.std.(io.(println), option, parse, text)

let main :=
  | () ->
    println (total sheet)
    println (total "Leo: twelve")

let sheet := """
  Ada:  7
  Leo: 12
  Mio:  9
  """

let total : str -> string / alloc, fail oom :=
  | lines -> match with (attempt string) (text.lines add 0 lines) with
    | ok sum     -> "${sum} hours"
    | err reason -> reason

let add : u64 -> str -> u64 / fail string, alloc, fail oom :=
  | sum line ->
    let (name, hours) := text.cut ":" line |> option.or_value (line, "")
    match parse.natural 24 (text.trim hours) with
      | ok n     -> sum + n
      | err what -> fail "the time of ${name} ${parse.message what}"
```

```text
28 hours
the time of Leo has no digit at offset 0
```

`text.lines add 0` は 0 から始めて，`add` に行を 1 つずつ渡します．`fail` は理由を付けて計算をやめ，`attempt` はそれを [result](/ja/learn/std-option/) にします．`parse.natural 24` は，24 時間を超える日も受け付けません．

## 表にする {#table}

`fmt.left 6` は 6 文字になるまで右に空白を足し，`fmt.right 5` は左に足します．

```lyren
let env.core.(
  effect.(fail, log),
  failure.(oom),
  mem.(alloc),
  text.(str, string),
)
let env.std.(fmt, io.(println), option, text)

let main :=
  | () ->
    println (row "name" "hours")
    println (text.repeat 11 "-")
    text.lines told () sheet

let sheet := """
  Ada:  7
  Leo: 12
  Mio:  9
  """

let told : () -> str -> () / log, alloc, fail oom :=
  | () line ->
    let (name, hours) := text.cut ":" line |> option.or_value (line, "")
    println (row name (text.trim hours))

let row : str -> str -> string / alloc, fail oom :=
  | name hours -> "${fmt.left 6 "${name}"}${fmt.right 5 "${hours}"}"
```

```text
name  hours
-----------
Ada       7
Leo      12
Mio       9
```

## リストへの分割と結合 {#join}

`text.parts` はテキストを分けて[リスト](/ja/learn/std-list/)にし，`text.join` はリストをつないでテキストにします．

```lyren full
let env.core.(mem.(ref), text.(string))
let env.std.(cmp.(by, texts), io.(println), list, text)

let main :=
  | () ->
    "Mio, Ada, Leo"
      |> text.parts ", "
      |> list.sort by_name
      |> text.join " and "
      |> println

let by_name := texts |> by (| (name : ref string) -> string.view name)
```

```text
Ada and Leo and Mio
```

## テキストの関数 {#texts}

| 名前 | 型 | すること |
| --- | --- | --- |
| `text.lines` | `(b -> str -> b / e) -> b -> str -> b / e` | 途中の答えを持って，行を順に見る |
| `text.words` | `(b -> str -> b / e) -> b -> str -> b / e` | 単語を順に見る |
| `text.split` | `str -> (b -> str -> b / e) -> b -> str -> b / e` | 区切りで分けた部分を順に見る |
| `text.cut` | `str -> str -> option (str, str)` | 最初の区切りの前と後ろ |
| `text.trim` | `str -> str` | 両端の空白を除く |
| `text.has` | `str -> str -> bool` | テキストを含むか |
| `text.count` | `str -> str -> u32` | テキストが何回出てくるか |
| `text.starts` | `str -> str -> bool` | テキストで始まるか |
| `text.drop_start` | `str -> str -> option str` | 先頭のテキストを除いた残り |
| `text.find` | `str -> str -> option u32` | テキストが最初に現れる位置 |
| `text.parts` | `str -> str -> list string / alloc, fail oom` | 区切りで分けた部分をリストにする |
| `text.join` | `str -> ref (list string) -> string / alloc, fail oom` | リストのテキストを区切りでつなぐ |
| `text.replace` | `str -> str -> str -> string / alloc, fail oom` | テキストを置き換える |
| `text.repeat` | `u32 -> str -> string / alloc, fail oom` | テキストを繰り返す |

テキストが最後の引数なので，どの関数も `|>` の後ろに置けます．位置はバイトで数えます．`é` は 2 バイトです．

## テキストの中の数 {#fmt}

| 名前 | 型 | すること |
| --- | --- | --- |
| `parse.natural` | `u64 -> str -> result u64 problem` | 0 から上限までの数を読む |
| `parse.whole` | `i64 -> i64 -> str -> result i64 problem` | 負の数も含めて，範囲内の数を読む |
| `parse.message` | `problem -> string / alloc, fail oom` | どこがおかしいかを言葉にする |
| `fmt.left` | `u32 -> string -> string / alloc, fail oom` | 右を空白で埋める |
| `fmt.right` | `u32 -> string -> string / alloc, fail oom` | 左を空白で埋める |
| `fmt.zeros` | `u32 -> string -> string / alloc, fail oom` | 左を 0 で埋める |
| `fmt.wrap` | `u32 -> str -> string / alloc, fail oom` | 長いテキストを行に分ける |

数をテキストに入れるには，`"${sum} hours"` のように直接書きます．

:::sources
[env.std.text](https://github.com/lyren-lang/lyren/blob/main/lyren/std/text.md) · [env.std.parse](https://github.com/lyren-lang/lyren/blob/main/lyren/std/parse.md) · [env.std.fmt](https://github.com/lyren-lang/lyren/blob/main/lyren/std/fmt.md) · [正規表現](https://github.com/lyren-lang/lyren/blob/main/lyren/std/regex/README.md)
:::
