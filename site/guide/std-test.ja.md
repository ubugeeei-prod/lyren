# テスト

このページでは，`2 apples` のように書く関数をテストし，間違った答えの報告を読み，無作為の入力でも調べます．

Playground で[最初のテスト](/ja/playground/?example=full/plural)，
[一つ失敗する例](/ja/playground/?example=full/boxes)，
[失敗を期待するテスト](/ja/playground/?example=full/refuse)を実行してください．
報告は標準出力に出ます．末尾の `lyr: Test failed.` はコマンドラインで
ドライバが付け加える行です．[検査に抜けがある例](/ja/playground/?example=full/gaps)
はリンゴが一つの場合を試していなくても通ります．後述の CLI でカバレッジを調べます．

## テストを書く {#write}

次のプログラムを `plural.lyr` として保存します．

```lyren full
let env.core.(
  effect.(fail),
  failure.(oom),
  mem.(alloc),
  num.(u32),
  text.(str, string),
)
let env.std.testing.(expect, it, suite)

let main :=
  | () -> with suite
    with it "leaves one thing alone"
      expect (plural 1 "apple") "1 apple"
    with it "adds an s to several things"
      expect (plural 2 "apple") "2 apples"
      expect (plural 0 "apple") "0 apples"

let plural : u32 -> str -> string / alloc, fail oom :=
  | 1 word -> "1 ${word}"
  | n word -> "${n} ${word}s"
```

```sh
lyr test plural.lyr
```

```text
ok leaves one thing alone
ok adds an s to several things
2 passed
```

`suite` は，その下のケースを実行します．`it` はケースに題名を付け，`expect` は関数の答えと期待する答えを比べます．どちらもテキストです．ほかの値は `"${n}"` のようにテキストに入れます．

## 報告を読む {#wrong}

次のプログラムには，ケースが 1 つ増えています．

```lyren full
let env.core.(
  effect.(fail),
  failure.(oom),
  mem.(alloc),
  num.(u32),
  text.(str, string),
)
let env.std.testing.(expect, it, suite)

let main :=
  | () -> with suite
    with it "leaves one thing alone"
      expect (plural 1 "apple") "1 apple"
    with it "adds an s to several things"
      expect (plural 2 "apple") "2 apples"
      expect (plural 0 "apple") "0 apples"
    with it "knows words that end in x"
      expect (plural 2 "box") "2 boxes"

let plural : u32 -> str -> string / alloc, fail oom :=
  | 1 word -> "1 ${word}"
  | n word -> "${n} ${word}s"
```

```sh
lyr test boxes.lyr
```

```text
ok leaves one thing alone
ok adds an s to several things
FAIL knows words that end in x
  expected 2 boxes, found 2 boxs
2 passed, 1 failed
lyr: Test failed.
```

報告には両方のテキストが出ます．残りのケースも実行されます．コマンドはステータス 1 で終わるので，スクリプトや CI はそこで止まります．

このケースを直すには，`let env.std.text` を追加します．`plural` の
単数の節と一般の節の間に
`| n word when text.ends "x" word -> "${n} ${word}es"`
を入れてください．もう一度実行すると `3 passed` と表示されます．
単数の節が先なので，箱が一つのときは引き続き `1 box` になります．

## 失敗をテストする {#failure}

型に `fail` がある関数は，答えを返さずに終わることがあります．`attempt` はそれを [result](/ja/learn/std-option/) に変えるので，テストで理由を調べられます．

```lyren full
let env.core.(
  arith.(div),
  effect.(attempt, fail),
  failure.(oom),
  mem.(alloc),
  num.(u32),
  result.(err, ok),
  text.(string),
)
let env.std.testing.(expect, it, suite)

let main :=
  | () -> with suite
    with it "shares ten apples"
      expect (told 5) "2 for each"
    with it "refuses to share with nobody"
      expect (told 0) "nobody is here"

let told : u32 -> string / alloc, fail oom :=
  | people -> match with (attempt string) (share 10 people) with
    | ok each    -> "${each} for each"
    | err reason -> reason

let share : u32 -> u32 -> u32 / fail string :=
  | _ 0           -> fail "nobody is here"
  | apples people -> div apples people
```

```text
ok shares ten apples
ok refuses to share with nobody
2 passed
```

## 無作為の入力で調べる {#random}

`each 1000` は，同じ検査を 1000 回実行します．`up_to` は，そのための数を選びます．

```lyren full
let env.core.(
  arith.(div),
  effect.(fail),
  failure.(oom),
  mem.(alloc),
  num.(u64),
)
let env.std.(testing.(it, missed, suite), testing.sample.(draw, each, up_to))

let main :=
  | () -> with suite
    with it "the middle of two numbers lies between them"
      each 1000 between

let between : () -> () / draw, missed, alloc, fail oom :=
  | () ->
    let a := up_to greatest
    let b := a + up_to (greatest - a)
    match middle a b with
      | n when a ≤ n ∧ n ≤ b -> ()
      | n -> missed ("${n}", "one from ${a} to ${b}")

let greatest : u64 := 0xffffffffffffffff

let middle : u64 -> u64 -> u64 :=
  | a b -> div (a + b) 2
```

```sh
lyr test middle.lyr
```

```text
FAIL the middle of two numbers lies between them
  sample 1 of 1000 drew 1, 18446744073709551614
  expected one from 1 to 18446744073709551615, found 0
0 passed, 1 failed
lyr: Test failed.
```

和 `a + b` は `u64` に収まらないことがあります．報告には，間違いが起きる小さな例が出ます．`a + div (b - a) 2` に直すと，テストは通ります．

## 両端の値を直接確かめる {#endpoints}

`middle.lyr` の 1,000 回の試行はそのまま CLI で実行します．すべて通ると
Playground が保持できる実行記録の大きさを超えることがあります．
[整数の境界を確かめる](/ja/playground/?example=full/midpoint)例では，
答えを一つずつ確かめます．次のプログラムを `midpoint.lyr` として保存すると，
`lyr test midpoint.lyr` で同じケースを実行できます．

```lyren full
let env.core.(arith.(div), num.(u64))
let env.std.testing.(expect, it, suite)

let main :=
  | () -> with suite
    with it "rounds toward the smaller endpoint"
      expect "${middle 0 1}" "0"
      expect "${middle 2 8}" "5"
    with it "spans the range of a u64"
      expect "${middle 0 greatest}" "9223372036854775807"
      expect "${middle 1 greatest}" "9223372036854775808"
    with it "keeps adjacent or equal endpoints in range"
      expect "${middle (greatest - 1) greatest}" "18446744073709551614"
      expect "${middle greatest greatest}" "18446744073709551615"

let greatest : u64 := 0xffffffffffffffff

let middle : u64 -> u64 -> u64 :=
  | a b -> a + div (b - a) 2
```

入力は `a ≤ b` を満たします．差 `b - a` は範囲に収まり，その半分を
`a` に足しても `b` を超えません．最終行を `| a b -> div (a + b) 2` に
戻してください．`1` と `u64` の最大値を足すと一周して 0 になります．
最初のケースは通りますが，残りの二つは失敗します．

## テストが実行していない行を探す {#coverage}

次のプログラムは，`plural` の 2 行のうち 1 行しかテストしていません．

```lyren full
let env.core.(
  effect.(fail),
  failure.(oom),
  mem.(alloc),
  num.(u32),
  text.(str, string),
)
let env.std.testing.(expect, it, suite)

let main :=
  | () -> with suite
    with it "adds an s to several things"
      expect (plural 2 "apple") "2 apples"

let plural : u32 -> str -> string / alloc, fail oom :=
  | 1 word -> "1 ${word}"
  | n word -> "${n} ${word}s"
```

```sh
lyr test --coverage gaps.lyr
```

```text
ok adds an s to several things
1 passed
missed branch plural gaps.lyr:16:3
file 1 of 2 gaps.lyr
functions 1 of 1 (100%)
branches 1 of 2 (50%)
```

`missed branch` は，どのケースも通らなかった行と列を示します．`lyr test --mutate` は，プログラムを少しずつ変えて，テストが気付かない変更を知らせます．

## テストの関数 {#functions}

| 名前 | 型 | すること |
| --- | --- | --- |
| `testing.suite` | `(() -> () / (ended, e)) -> exit / log, alloc, fail oom, e` | ケースを実行し，結果を出力する |
| `testing.it` | `string -> (() -> () / (missed, note, e)) -> () / log, alloc, ended, e` | 題名の付いた 1 つのケース |
| `testing.expect` | `string -> string -> () / missed` | 2 つのテキストを比べる |
| `sample.each` | `u32 -> (() -> () / (missed, note, draw, e)) -> () / missed, note, alloc, diverge, fail oom, e` | 指定した回数だけ，無作為の入力で調べる |
| `sample.up_to` | `u64 -> u64 / draw` | 0 から上限までの数 |
| `sample.between` | `i64 -> i64 -> i64 / draw` | 指定した範囲内の数 |
| `sample.flag` | `() -> bool / draw` | `true` か `false` |
| `sample.index` | `u32 -> u32 / draw` | 指定した項目数の中の 1 つの位置 |
| `sample.text` | `u32 -> string / draw, alloc, fail oom, diverge` | 指定した文字数までのテキスト |

:::sources
[env.std.testing](https://github.com/lyren-lang/lyren/blob/main/lyren/std/testing.md) · [env.std.testing.sample](https://github.com/lyren-lang/lyren/blob/main/lyren/std/sample.md)
:::
