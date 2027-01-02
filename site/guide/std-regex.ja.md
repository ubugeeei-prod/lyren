# 正規表現

正規表現は，「4 桁の数字，ハイフン，2 桁の数字」のように，テキストの形を表します．このページでは，テキストから日付を見つけ，注文番号を確かめ，時刻を分解し，日付の順序を書き換え，テキストを分割します．

コロンのように決まったテキストを探すなら，`text.cut` や `text.has` のほうが簡単で速くなります．[テキスト](/ja/learn/std-text/)で説明しています．

Playground で[日付を探し](/ja/playground/?example=full/dates)，[注文番号を検査します](/ja/playground/?example=full/codes)．
`TE2045` を `AB123` に変えると最後の番号も一致します．
[時と分の取り出し](/ja/playground/?example=full/clocks)，[日付の書き換え](/ja/playground/?example=full/german)，
[リストの分割](/ja/playground/?example=full/cut)，[パターンの検査](/ja/playground/?example=full/form)も試せます．

## 一致する所をすべて見つける {#fold}

次のプログラムを `dates.lyr` として保存します．

```lyren full
let env.core.(
  effect.(log),
  mem.(arena, mut),
  text.(str),
)
let env.std.(io.(println), regex, regex.(hit))

let main :=
  | () ->
    let text := "Tea on 2026-12-24, cake on 2027-01-06."
    let room := arena 1000000
    let date := mut (regex.parse_in room raw "\d{4}-\d\d-\d\d")
    regex.fold (told text) () text date

let told : str -> () -> hit -> () / log :=
  | text () day -> println (regex.part day text)
```

```sh
lyr run dates.lyr
```

```text
2026-12-24
2027-01-06
value ()
```

`\d` は数字 1 つ，`\d{4}` は数字 4 つです．引用符の前に `raw` を置くと，テキストの中の `\` はただの `\` になります．

`regex.parse_in` は式を 1 度だけ読み，`room` に置きます．ここでは 1,000,000 バイトの場所を用意しています．`regex.fold` は，一致するたびに `told` を呼びます．`day` は一致した位置で，`regex.part` がそのテキストを返します．

式は，テキストについて分かったことを覚えておき，次の検索を速くします．そのため `mut` にします．

## テキスト全体を確かめる {#whole}

```lyren full
let env.core.(
  bool.(false, true),
  effect.(diverge, fail, state),
  failure.(oom),
  mem.(alloc, arena, mut),
  text.(str, string),
)
let env.std.(io.(println), regex, regex.(regex))

let main :=
  | () ->
    let room := arena 1000000
    let code := mut (regex.parse_in room raw "[A-Z]{2}\d{3}")
    println (told "TE204"  code)
    println (told "tea"    code)
    println (told "TE2045" code)

let told : str -> mut regex -> string / alloc, fail oom, state, diverge :=
  | text code -> match regex.whole text code with
    | true  -> "${text} is an order number"
    | false -> "${text} is no order number"
```

```text
TE204 is an order number
tea is no order number
TE2045 is no order number
```

`regex.whole` は，余りがないときだけ `true` です．`TE2045` は数字が 1 つ多すぎます．`regex.occurs` なら，中に `TE204` があるので `true` になります．

## 一致した部分を分解する {#groups}

かっこはグループを作ります．

```lyren full
let env.core.(
  effect.(diverge, fail, state),
  failure.(oom),
  mem.(alloc, arena, mut),
  option.(some),
  text.(str, string),
)
let env.std.(
  io.(println),
  list.(cons, nil),
  regex,
  regex.(regex),
)

let main :=
  | () ->
    let room := arena 1000000
    let time := mut (regex.parse_in room raw "^(\d+):(\d\d)$")
    println (told "7:30" time)
    println (told "half past seven" time)

let told : str -> mut regex -> string / alloc, fail oom, state, diverge :=
  | text time -> match regex.captured text time with
    | some (cons (hour, cons (minute, nil))) -> "hour ${hour}, minute ${minute}"
    | _                                      -> "${text} is no time"
```

```text
hour 7, minute 30
half past seven is no time
```

`regex.captured` は，各グループのテキストを[リスト](/ja/learn/std-list/)で返します．一致しなければ `none` です．

## 置き換える {#replace}

このプログラムは，日を先に，年を最後に書きます．

```lyren
let env.core.mem.(arena, mut)
let env.std.(io.(println), regex, text.builder)

let main :=
  | () ->
    let room := arena 1000000
    let date := mut (regex.parse_in room raw "(\d{4})-(\d\d)-(\d\d)")
    let page := mut (builder.empty_in room)
    regex.replace "$3.$2.$1" "Tea on 2026-12-24, cake on 2027-01-06." date page
    println (builder.view page)
```

```text
Tea on 24.12.2026, cake on 06.01.2027.
```

`$1` は最初のグループのテキストです．`regex.replace` は `builder` に書きます．`builder` は，その場で伸びるテキストです．

## 分割する {#split}

```lyren full
let env.core.(
  effect.(log),
  mem.(arena, mut),
  text.(str),
)
let env.std.(io.(println), regex)

let main :=
  | () ->
    let room  := arena 1000000
    let comma := mut (regex.parse_in room raw "\s*[,;]\s*")
    regex.split told () "tea, salt ;milk" comma

let told : () -> str -> () / log :=
  | () part -> println part
```

```text
tea
salt
milk
```

式がコンマやセミコロンの前後の空白も含むので，分けた部分に空白は残りません．

## 外から来た式を読む {#problem}

人が入力した式は，間違っているかもしれません．

```lyren full
let env.core.(
  effect.(attempt, diverge, fail, state),
  failure.(oom),
  mem.(alloc, arena),
  result.(err, ok),
  text.(str, string),
)
let env.std.(io.(println), regex)

let main :=
  | () ->
    println (told raw "[A-Z]{2}\d{3}")
    println (told raw "[A-Z{2}")

let told : str -> string / alloc, fail oom, state, diverge :=
  | form ->
    let room := arena 1000000
    match with (attempt regex.problem) (regex.parse_in room form) with
      | ok _    -> "${form} is an expression"
      | err why -> "${form}: ${regex.message why}"
```

```text
[A-Z]{2}\d{3} is an expression
[A-Z{2}: [ has no ] at offset 0
```

`regex.parse_in` は `problem` で失敗し，`attempt` がそれを [result](/ja/learn/std-option/) に変えます．ここまでのプログラムでは，式に間違いがあると，プログラムがそこで終わります．

## 式の書き方 {#forms}

| 書き方 | 一致するもの |
| --- | --- |
| `abc`, `.` | この文字の並び，改行以外の 1 文字 |
| `[a-z]`, `[^a-z]` | 指定した範囲の文字，それ以外の文字 |
| `\d`, `\w`, `\s` | 数字，英数字，空白 |
| `x*`, `x+`, `x?`, `x{2,5}` | 0 回以上，1 回以上，0 回か 1 回，2 回から 5 回 |
| `x\|y` | `x` か `y` |
| `(x)`, `(?:x)` | グループ，数えないグループ |
| `^`, `$`, `\b` | テキストの先頭と末尾，単語の境目 |

すべての書き方は[リファレンス](https://github.com/lyren-lang/lyren/blob/main/lyren/std/regex/README.md#what-an-expression-can-say)にあります．どんな式でも，検索が各バイトを読むのは 2 回までです．

## 正規表現の関数 {#functions}

| 名前 | 型 | すること |
| --- | --- | --- |
| `regex.parse_in` | `provider -> str -> regex / alloc, fail oom, fail problem, state, diverge` | 式を読む．最初の引数は，式を置く場所 |
| `regex.message` | `problem -> string / alloc, fail oom` | 式のどこが間違っているかを言葉にする |
| `regex.occurs` | `str -> mut regex -> bool / alloc, fail oom, state, diverge` | 一致する所があるか |
| `regex.whole` | `str -> mut regex -> bool / alloc, fail oom, state, diverge` | テキスト全体が一致するか |
| `regex.first` | `str -> mut regex -> option hit / alloc, fail oom, state, diverge` | 最初に一致する位置 |
| `regex.after` | `hit -> str -> mut regex -> option hit / alloc, fail oom, state, diverge` | 次に一致する位置 |
| `regex.part` | `hit -> str -> str` | その位置のテキスト |
| `regex.captured` | `str -> mut regex -> option (list string) / alloc, fail oom, state, diverge` | 最初に一致した部分の各グループのテキスト |
| `regex.fold` | `(b -> hit -> b / e) -> b -> str -> mut regex -> b / alloc, fail oom, state, diverge, e` | 途中の答えを持って，一致を順に見る |
| `regex.split` | `(b -> str -> b / e) -> b -> str -> mut regex -> b / alloc, fail oom, state, diverge, e` | 一致の間の部分を順に見る |
| `regex.replace` | `str -> str -> mut regex -> mut builder -> () / alloc, fail oom, state, diverge` | 一致した所を置き換えたテキストを書く |
| `regex.escape` | `str -> mut builder -> () / alloc, fail oom, state, diverge` | このテキストだけに一致する式を書く |

`env.std.regex` と一緒に `env.std.text` や `env.std.encoding.json` をインポートしたプログラムは，[今のところ](https://github.com/lyren-lang/lyren/issues/3129)長すぎてコンパイルできません．

:::sources
[env.std.regex](https://github.com/lyren-lang/lyren/blob/main/lyren/std/regex/README.md) · [env.std.text.builder](https://github.com/lyren-lang/lyren/blob/main/lyren/std/builder.md)
:::
