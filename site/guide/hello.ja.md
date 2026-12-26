# 1 バイトを出力する

まずは S0 で、大文字の `L` を出力して改行するプログラムを書きます。S0 は Lyren のコンパイラをビルドするために使われる小さな言語です。

:::hint 76 を 77 に変えると？
ASCII では `L` の次が `M` だよ。最初の数だけを変えて、改行がどうなるかも確かめてみよう。
:::

```lyren
let main :=
  | () -> (
    let _ := write 76;
          // ^?
    write 10
  )

```

:::play hello
Playground で開く
:::

## 実行する {#section-1}

標準入力は空のまま「実行」を押してください。`L` が表示され、続いて改行されます。

## 戻り値と出力の違い {#section-2}

矢印 `->` の左側は `main` の引数です。ここでは単位型の唯一の値 `()` を受け取ります。右側ではまず `write 76` が標準出力に 1 バイトを書き込みます。76 は ASCII で大文字の `L` を表します。

`write` は出力したバイトの値を返します。`let _ := write 76;` の `_` は、その戻り値を使わずに捨てるという意味です。次の `write 10` で改行します。最後の式の値 `10` はそのまま `main` の戻り値になりますが、実行環境はこの値を表示しません。

## 書き換えて試す {#section-3}

`write 76` を `76` に書き換えると、何が出力されるでしょうか。次に、`Ly` と続けて出力してから改行するように書き換えてみましょう。

:::answer 答えを確認する
`76` と書くだけでは何も出力されないので、改行だけが残ります。`Ly` と出力するには、`write 76` に戻してから、`write 10` の前に `let _ := write 121;` を挿入します。121 は小文字の `y` を表します。
:::

## 参照資料 {#section-4}

:::sources
[S0 · Evaluation](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/.x/spec/s0/README.md#evaluation) ·
[Playground](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/playground/README.md#supported-dialect)
:::
