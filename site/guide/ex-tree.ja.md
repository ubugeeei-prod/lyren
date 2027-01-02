# 木をたどる

二分木を作り，左から順に葉に入っている文字列を出力します．

:::hint 最初の葉はどこ？
`root` の左の子も分岐です．そこからさらに左へ進むと，最初の文字が見つかります．
:::

```lyren
let env.core.(
  effect.(log),
  io.(print, println),
  text.(string),
)

let tree := (
  | leaf   string
  | branch (tree, tree)
)

let main :=
  | () -> (
    let left := branch (leaf "A", leaf "B");
    let root := branch (left, leaf "C");
    walk root;
    println ""
  )

let walk : tree -> () / log :=
  | leaf text     -> print text
  | branch (a, b) -> (
    walk a;
    walk b
  )

```

:::play ex-tree
Playground で開く
:::

## 実行する {#section-1}

実行してみましょう．3 つの葉には `"A"`，`"B"`，`"C"` が入っています．`print` が一つずつ出力し，最後の `println ""` が `ABC` の後に改行を加えます．

## 枝を一つずつたどる {#section-2}

分岐では `walk a` が終わってから `walk b` に進みます．根から見ると，左側の `A` と `B` を両方出力してから右側の `C` に進むことになります．`walk` の型の `/ log` は呼び出すと出力する場合があることを示します．どちらの節も `()` を返します．

## 右の子から先にたどる {#section-3}

分岐での呼び出しを `walk b;`，`walk a` の順に変えます．順序が変わるのは根だけでしょうか．

:::answer 答えを確認する
出力は `CBA` と改行です．根では最初に `C` を訪れます．内側の分岐でも同じ処理をするので，`B` が `A` より先に出ます．
:::

## 枝を共有する {#sharing}

[枝の共有](/ja/playground/?example=full/tree) では，葉が数を持ち，
枝は左右の子の合計を足します．行番号は 0 から数えます．行 2 は 15 と 17
を足します．その結果の 32 を行 4 で一度，行 5 でもう一度使います．
合計の表は `[15, 17, 32, 1, 33, 65]` まで伸びます．最後の値 65 は
ASCII の 1 バイトで表せるので，`A` と表示されます．

`leaf 1,` を `leaf 2,` に変えると `B` になります．元に戻して
`leaf 15` を `leaf 16` に変えると，なぜ `C` になるのでしょうか．
行 2 の合計は一度しか計算しませんが，行 2 を通る二つの経路で
それぞれ 1 ずつ増えるからです．

行 4 を `branch (4, 3)` に変えて自分自身を参照してみましょう．
この時点で表には 4 個しか値がないので，`child` は
`expected an earlier row` と報告します．

## 参照資料 {#section-4}

:::sources
[Lyren · Output](https://github.com/lyren-lang/lyren/blob/main/lyren/.x/spec/30-execution.md#output)
:::
