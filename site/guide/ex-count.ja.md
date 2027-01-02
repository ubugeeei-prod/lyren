# 行数を数える

改行（LF）で終わる行を数えます．空行も 1 行に数えます．

:::hint 色の名前の間に注目
`red` の後には改行が 2 つ続きます．ここで 10 に一致する処理は何回実行されるでしょうか．
:::

```lyren
let env.core.(
  bool.(bool, false, true),
  mem.(ref),
  num.(u8),
  text.(str),
)

let env.std.(io.(println), slice)

let main :=
  | () -> (
    let input := str.bytes "red\n\nblue\n";
    println "${slice.count line_feed input}"
  )

let line_feed : ref u8 -> bool :=
  | 10 -> true
  | _  -> false

```

:::play ex-count
Playground で開く
:::

## 実行する {#section-1}

`"red\n\nblue\n"` のまま実行しましょう．`\n` はそれぞれ 1 つの改行を表します．出力は `3` と改行です．

## 条件に合うバイトを数える {#section-2}

`str.bytes` で文字列を UTF-8 のバイト列として読みます．`line_feed` が `true` を返すのは値が 10 のときだけです．`slice.count` はこの条件を満たすバイトを数えます．`\n` を 12 個並べてみましょう．`println` の文字列に行数が埋め込まれ，`12` と 2 桁で表示されます．

## 最後の改行を消す {#section-3}

末尾の `\n` だけを消して実行しましょう．次に文字列を `""` に置き換えると，結果はどう変わるでしょうか．

:::answer 答えを確認する
最初の出力は `2` と改行です．`red` の後の改行が 2 つとも残っています．空文字列には調べるバイトがないので，出力は `0` と改行です．
:::

## 参照資料 {#section-4}

:::sources
[env.std.slice](https://github.com/lyren-lang/lyren/blob/main/lyren/std/slice.md)
:::
