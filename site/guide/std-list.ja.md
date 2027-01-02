# スライスとリスト

スライスは配列の一部で，リストはプログラムの実行中に伸ばせます．このページでは，1 週間の勤務時間を合計し，休みの日を探し，稼ぎの多い 3 日を選びます．

Playground で[勤務時間を合計し](/ja/playground/?example=full/week)，[休日を探し](/ja/playground/?example=full/days)，
[賃金を計算して](/ja/playground/?example=full/pay)，[上位 3 日を選びます](/ja/playground/?example=full/best)．
最後に[同じリストを 2 回使ってみます](/ja/playground/?example=full/twice)．

## 合計する {#look}

次のプログラムを `week.lyr` として保存します．

```lyren full
let env.core.(mem.(ref), num.(u32))
let env.std.(io.(println), slice)

let main :=
  | () ->
    let hours := [u32 7, 9, 0, 6, 10]
    println "${slice.look add 0 hours[0..5]} hours in the week"
    println "${slice.look add 0 hours[1..4]} of them from Tuesday to Thursday"

let add : u32 -> ref u32 -> u32 :=
  | sum hour -> sum + hour
```

```sh
lyr run week.lyr
```

```text
32 hours in the week
15 of them from Tuesday to Thursday
value ()
```

`[u32 7, 9, 0, 6, 10]` は配列です．`hours[1..4]` はそのスライスで，位置 1，2，3 の項目をコピーせずに借ります．`slice.look add 0` は 0 から始めて，`add` に項目を 1 つずつ渡します．

`add` の型にある `ref u32` は，時間を見るだけであることを表します．値は配列に残ります．

## 探す，数える {#ask}

`slice.count` と `slice.position` には，項目ごとに `true` か `false` を返す関数を渡します．

```lyren full
let env.core.(
  bool.(bool),
  mem.(ref),
  num.(u32),
  option.(none, some),
)
let env.std.(io.(println), slice)

let main :=
  | () ->
    let hours := [u32 7, 9, 0, 6, 10]
    println "${slice.count long hours[0..5]} long days"
    match slice.position free hours[0..5] with
      | some n -> println "day ${n + 1} is free"
      | none   -> println "no day is free"

let long : ref u32 -> bool :=
  | hour -> 8 < hour

let free : ref u32 -> bool :=
  | hour -> hour < 1
```

```text
2 long days
day 3 is free
```

休みの日がないかもしれないので，`slice.position` は [option](/ja/learn/std-option/) を返します．位置は 0 から数えるので，人に見せるときは 1 を足します．

## 項目を 1 つずつ変える {#map}

`slice.map` は項目ごとに `pay` を呼び，答えをリストにします．

```lyren full
let env.core.(
  effect.(fail, log),
  failure.(oom),
  mem.(alloc, ref),
  num.(u32),
)
let env.std.(io.(println), list, slice)

let main :=
  | () ->
    let hours := [u32 7, 9, 0, 6, 10]
    hours[0..5]
      |> slice.map pay
      |> list.each show

let pay : ref u32 -> u32 :=
  | hour -> hour * 15

let show : ref u32 -> () / log, alloc, fail oom :=
  | euros -> println "${euros} euros"
```

```text
105 euros
135 euros
0 euros
90 euros
150 euros
```

配列の項目の数は，書いたときに決まります．リストの項目の数は，プログラムを動かしながら決まります．

## 並べ替えて選ぶ {#pipeline}

このプログラムは，稼ぎの多い 3 日を選びます．どの手順も，前の手順からリストを受け取ります．

```lyren full
let env.core.(
  bool.(bool),
  effect.(fail, log),
  failure.(oom),
  mem.(alloc, ref),
  num.(u32),
)
let env.std.(cmp.(ordering, words), io.(println), list, slice)

let main :=
  | () ->
    let hours := [u32 7, 9, 0, 6, 10]
    hours[0..5]
      |> slice.map pay
      |> list.filter some_pay
      |> list.sort most_first
      |> list.take 3
      |> list.each show

let pay : ref u32 -> u32 :=
  | hour -> hour * 15

let some_pay : ref u32 -> bool :=
  | euros -> 0 < euros

let most_first : ref u32 -> ref u32 -> ordering :=
  | x y -> words (u32 y) (u32 x)

let show : ref u32 -> () / log, alloc, fail oom :=
  | euros -> println "${euros} euros"
```

```text
150 euros
135 euros
105 euros
```

`list.sort` には，2 つの項目のどちらが先かを教えます．`words` は 2 つの数を比べる関数で，`most_first` は引数を逆の順にして呼びます．`u32 y` は，借りている `y` の中身の数です．

## リストを 2 回使う {#twice}

`list.fold` はリストを使い切ります．次のプログラムを `twice.lyr` として保存し，検査します．

```lyren full
let env.core.(mem.(ref), num.(u32))
let env.std.(io.(println), list, slice)

let main :=
  | () ->
    let hours := [u32 7, 9, 0, 6, 10]
    let pays  := slice.map pay hours[0..5]
    let total := list.fold add 0 pays
    println "${total} euros for ${list.size pays} days"

let pay : ref u32 -> u32 :=
  | hour -> hour * 15

let add : u32 -> u32 -> u32 :=
  | sum euros -> sum + euros
```

```sh
lyr check twice.lyr
```

```text
twice.lyr:9:45  error[N30] An earlier use moved pays, and a value of type list u32 does not copy. If a function only reads it, let it take a ref (list u32) and leave its call as it is
  |     println "${total} euros for ${list.size pays} days"
  |                                             ^
```

一つ目の直し方は，`list.fold` の前に `let days := list.size pays`
を置き，表示する式を `${list.size pays}` から `${days}` に変えることです．

もう一つの直し方を試します．最初のプログラムに戻り，`list.fold` を
`list.look` に変えて検査します．今度は `add` が指摘されます．
リストを残すために，関数は各項目への参照を受け取ります．
`add` の型を `u32 -> ref u32 -> u32` に直してください．本体はそのままです．
どちらの直し方でも `480 euros for 5 days` と表示されます．

下の表で `ref (list a)` と書かれていればリストは残り，`list a` なら
関数が使い切ります．

## スライスの関数 {#slices}

| 名前 | 型 | すること |
| --- | --- | --- |
| `slice.look` | `(b -> ref a -> b / e) -> b -> slice a -> b / e` | 途中の答えを持って，項目を順に見る |
| `slice.each` | `(ref a -> () / e) -> slice a -> () / e` | 項目ごとに何かをする |
| `slice.map` | `(ref a -> b / e) -> slice a -> list b / e, alloc, fail oom` | 関数の答えをリストにする |
| `slice.count` | `(ref a -> bool / e) -> slice a -> u32 / e` | 条件に合う項目の数 |
| `slice.position` | `(ref a -> bool / e) -> slice a -> option u32 / e` | 条件に合う最初の項目の位置 |
| `slice.any` | `(ref a -> bool / e) -> slice a -> bool / e` | 条件に合う項目があるか |
| `slice.all` | `(ref a -> bool / e) -> slice a -> bool / e` | すべての項目が条件に合うか |
| `slice.least` | `(ref a -> ref a -> ordering / e) -> slice a -> option u32 / e` | 最小の項目の位置 |
| `slice.first` | `slice a -> option (ref a)` | 最初の項目 |
| `slice.last` | `slice a -> option (ref a)` | 最後の項目 |
| `slice.take` | `u32 -> slice a -> slice a` | 先頭のいくつか |
| `slice.drop` | `u32 -> slice a -> slice a` | 先頭のいくつかを除いた残り |

## リストの関数 {#lists}

| 名前 | 型 | すること |
| --- | --- | --- |
| `list.map` | `(a -> b / e) -> list a -> list b / e, alloc, fail oom` | 項目を 1 つずつ変える |
| `list.filter` | `(ref a -> bool / e) -> list a -> list a / e, alloc, fail oom` | 条件に合う項目だけを残す |
| `list.sort` | `(ref a -> ref a -> ordering / e) -> list a -> list a / e, alloc, fail oom` | 項目を並べ替える |
| `list.fold` | `(b -> a -> b / e) -> b -> list a -> b / e` | 途中の答えを持って，項目を順に使う |
| `list.find` | `(ref a -> bool / e) -> list a -> option a / e` | 条件に合う最初の項目 |
| `list.take` | `u32 -> list a -> list a / alloc, fail oom` | 先頭のいくつか |
| `list.append` | `list a -> list a -> list a / alloc, fail oom` | 2 つのリストをつなぐ |
| `list.reverse` | `list a -> list a / alloc, fail oom` | 逆順にする |
| `list.each` | `(ref a -> () / e) -> ref (list a) -> () / e` | 項目ごとに何かをする．リストは残る |
| `list.size` | `ref (list a) -> u32` | 項目の数．リストは残る |

`alloc` は関数がメモリを求めることを，`fail oom` は足りないかもしれないことを表します．`slice.map` 以外のスライスの関数には，どちらもありません．

:::sources
[env.std.slice](https://github.com/lyren-lang/lyren/blob/main/lyren/std/slice.md) · [env.std.list](https://github.com/lyren-lang/lyren/blob/main/lyren/std/list.md) · [伸びる配列](https://github.com/lyren-lang/lyren/blob/main/lyren/std/vec.md)
:::
