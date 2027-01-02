# option と result

`option` は値を 1 つ持つか，何も持ちません．`result` は値を持つか，値がない理由を持ちます．この 2 つを使って，小さな時計を少しずつ作ります．

Playground で[時刻を分け](/ja/playground/?example=full/parts)，[既定値を補い](/ja/playground/?example=full/default)，
[時を読み取り](/ja/playground/?example=full/hour)，[各手順を組み合わせます](/ja/playground/?example=full/clock)．
最後に[書き忘れた分岐を直します](/ja/playground/?example=full/forgotten)．

## テキストを切る {#option}

次のプログラムを `parts.lyr` として保存します．

```lyren full
let env.core.(
  effect.(fail),
  failure.(oom),
  mem.(alloc),
  option.(none, some),
  text.(str, string),
)
let env.std.(io.(println), text)

let main :=
  | () ->
    println (parts "7:30")
    println (parts "7")

let parts : str -> string / alloc, fail oom :=
  | time -> match text.cut ":" time with
    | some (hour, minute) -> "hour ${hour}, minute ${minute}"
    | none                -> "no colon in ${time}"
```

```sh
lyr run parts.lyr
```

```text
hour 7, minute 30
no colon in 7
value ()
```

`text.cut ":" time` は，最初のコロンでテキストを切ります．`7:30` なら `some ("7", "30")`，`7` なら `none` です．`match` には，その両方に対応する行があります．最後の行の `value ()` は `main` の戻り値を示します．

## 代わりの値を使う {#default}

分のない時刻は，0 分の時刻を表します．`option.or_value` には，そのときに使う組を渡します．

```lyren full
let env.core.(
  effect.(fail),
  failure.(oom),
  mem.(alloc),
  text.(str, string),
)
let env.std.(io.(println), option, text)

let main :=
  | () ->
    println (parts "7:30")
    println (parts "7")

let parts : str -> string / alloc, fail oom :=
  | time ->
    let (hour, minute) := text.cut ":" time |> option.or_value (time, "0")
    "hour ${hour}, minute ${minute}"
```

```text
hour 7, minute 30
hour 7, minute 0
```

option に組があれば，`option.or_value` はそれを返します．なければ `(time, "0")` を返します．

## 数を読む {#result}

`parse.natural 23` は 0 から 23 までの数を読みます．`result` を返すので，`7x` のどこが間違っているかを表示できます．

```lyren full
let env.core.(
  effect.(fail),
  failure.(oom),
  mem.(alloc),
  result.(err, ok),
  text.(str, string),
)
let env.std.(io.(println), parse)

let main :=
  | () ->
    println (told "7")
    println (told "7x")
    println (told "24")

let told : str -> string / alloc, fail oom :=
  | hour -> match parse.natural 23 hour with
    | ok n     -> "${hour} o'clock is minute ${n * 60} of the day"
    | err what -> "${hour} ${parse.message what}"
```

```text
7 o'clock is minute 420 of the day
7x has no digit at offset 1
24 is too large
```

`ok` は数を，`err` は問題を持っています．`parse.message` は問題の内容を文字列にします．

## 手順をつなぐ {#steps}

時計には時と分が必要で，どちらも間違っているかもしれません．`match` の中に `match` を書いてもよいのですが，`?` のほうが短くなります．

```lyren full
let env.core.(
  effect.(attempt, fail),
  failure.(oom),
  mem.(alloc),
  num.(u64),
  result.(err, ok),
  text.(str, string),
)
let env.std.(io.(println), option, parse, parse.(problem), text)

let main :=
  | () ->
    println (told "7:30")
    println (told "7")
    println (told "7:3o")
    println (told "7:90")

let told : str -> string / alloc, fail oom :=
  | time -> match with (attempt problem) (minutes time) with
    | ok passed -> "${time} is minute ${passed} of the day"
    | err what  -> "${time} ${parse.message what}"

let minutes : str -> u64 / fail problem :=
  | time ->
    let (hour, minute) := text.cut ":" time |> option.or_value (time, "0")
    (parse.natural 23 hour)? * 60 + (parse.natural 59 minute)?
```

```text
7:30 is minute 450 of the day
7 is minute 420 of the day
7:3o has no digit at offset 1
7:90 is too large
```

`(parse.natural 23 hour)?` は数を取り出します．数ではなく問題があれば，`minutes` はそこで終わり，問題を呼び出し元に渡します．型の `/ fail problem` はそのことを表しています．`attempt problem` が結果を `result` に戻すので，`told` は時の間違いも分の間違いも 1 か所で扱えます．

## 分岐の書き忘れ {#forget}

`| err what` で始まる行を消し，`forgotten.lyr` として保存して検査します．

```sh
lyr check forgotten.lyr
```

```text
forgotten.lyr:19:13  error[N30] Some values match nothing here, such as err _. Add | err _ -> and its result
  |   | time -> match with (attempt problem) (minutes time) with
  |             ^
```

書き忘れた分岐は，プログラムを動かす前に検査で見つかります．
`clock.lyr` の `err what` の節を `ok passed` の節と同じ深さに戻して
実行すると，最後の入力 `7:90` に対して `7:90 is too large` と表示されます．

## option の関数 {#options}

option が最後の引数なので，どの関数も `|>` の後ろに置けます．

| 名前 | 型 | すること |
| --- | --- | --- |
| `option.or_value` | `a -> option a -> a` | 値を取り出す．なければ代わりの値を使う |
| `option.map` | `(a -> b / e) -> option a -> option b / e` | 中の値を変える |
| `option.and_then` | `(a -> option b / e) -> option a -> option b / e` | 見つからないかもしれない次の手順に進む |
| `option.filter` | `(ref a -> bool / e) -> option a -> option a / e` | 条件に合う値だけを残す |
| `option.or_else` | `(() -> option a / e) -> option a -> option a / e` | 値がなければ別の方法で得る |
| `option.flatten` | `option (option a) -> option a` | 二重の option を 1 つにする |
| `option.fold` | `b -> (a -> b / e) -> option a -> b / e` | `none` と `some` のそれぞれに答えを決める |

## result の関数 {#results}

| 名前 | 型 | すること |
| --- | --- | --- |
| `result.or_value` | `a -> result a c -> a` | 値を取り出す．失敗していれば代わりの値を使う |
| `result.map` | `(a -> b / e) -> result a c -> result b c / e` | 中の値を変える |
| `result.map_err` | `(c -> d / e) -> result a c -> result a d / e` | 理由を変える |
| `result.and_then` | `(a -> result b c / e) -> result a c -> result b c / e` | 失敗するかもしれない次の手順に進む |
| `result.or_else` | `(c -> result a d / e) -> result a c -> result a d / e` | 失敗したら別の方法を試す |
| `result.from_option` | `c -> option a -> result a c` | 値がないことに理由を付ける |
| `result.to_option` | `result a c -> option a` | 理由を捨てる |
| `result.fold` | `(a -> b / e) -> (c -> b / e) -> result a c -> b / e` | `ok` と `err` のそれぞれに答えを決める |

`/ e` は，渡した関数が持つエフェクトを表します．出力する関数を `option.map` に渡せば，`option.map` も出力します．

:::sources
[env.std.option](https://github.com/lyren-lang/lyren/blob/main/lyren/std/option.lyr) · [env.std.result](https://github.com/lyren-lang/lyren/blob/main/lyren/std/result.lyr) · [テキストから数を読む](https://github.com/lyren-lang/lyren/blob/main/lyren/std/parse.md)
:::
