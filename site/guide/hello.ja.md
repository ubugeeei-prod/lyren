# 1 バイトを出力する

S0 でアルファベットの L を出力します。2 つの数字がそれぞれ何を表しているか、実行して確かめましょう。

:::hint 76 を 77 に変えると？
ASCII では、L の次の文字が M。編集で最初の数だけを変えて、改行も残るか確かめてみよう。
:::

```lyren
let main :=
  | () -> (
    let _ := write 76;
    write 10
  )

```

:::play hello
Playground で開く
:::

## 実行する {#section-1}

標準入力は空のままで構いません。 `L` と、その後に改行が出力されます。

## 戻り値と出力の違い {#section-2}

矢印の左にある `()` は、値をひとつだけ持つ単位型の入力です。矢印の右では、まず `write 76` が 1 バイトを書き出します。ASCII で 76 は大文字の L です。

`write` は書いたバイトを戻り値としても返します。`_` はその値を捨てるパターンです。`;` の先では 10 を書き出して改行します。最後の式が返す 10 は `main` の戻り値となり、実行環境が破棄します。

## 書き換えて試す {#section-3}

最初の `write 76` を数値の `76` だけに変えると、何が残るでしょう。次に、同じ行に `Ly` と出力してみましょう。

:::answer 答えを確認する
改行だけが残ります。`write 76` に戻し、最後の式の前に `let _ := write 121;` を挿入します。121 は小文字の y です。
:::

## 参照資料 {#section-4}

:::sources
[S0 · Evaluation](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/.x/spec/s0/README.md#evaluation) ·
[Playground](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/playground/README.md#supported-dialect)
:::
