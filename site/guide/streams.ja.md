# バイト列と末尾再帰

標準入力を先頭から 1 バイトずつ変換します。処理した数を引数に持たせて、残りの仕事を次の呼び出しに渡します。

:::hint ピリオドを見つけたら？
46 はピリオド、35 は #。入力のピリオドだけを置き換えた結果を予想してから実行してみよう。
:::

```lyren
let main :=
  | () -> scan 0

let scan :=
  | (count : u32) : u32 -> (
    let b := read 0;
    match b with
      | 4294967295 -> count
      | _ -> (
        let _ := write (pulse b);
        scan (count + 1)
      )
  )

let pulse :=
  | (b : u32) : u32 -> match b with
    | 46 -> 35
    | _  -> b

```

:::play streams
Playground で開く
:::

## 実行する {#section-1}

標準入力に `A..B.` と末尾の改行を入れます。 `A##B#` と、その後に改行が出力されます。

## 再帰呼び出しに何を残すか {#section-2}

1 回の呼び出しで 1 バイトだけ読みます。ピリオドの 46 は `#` の 35 に変換し、ほかのバイトはそのまま出力します。入力末尾の改行もそのまま通ります。

入力の終端では処理した個数を返します。もう一方の分岐では `scan (count + 1)` が最後の操作です。S0 は次の呼び出しに移る前に現在のフレームを解放できます。`1 + scan count` なら、各フレームで足し算が待ち続けることになります。

## 書き換えて試す {#section-3}

末尾に改行を付けた `A..B.` を入力し、大文字の B を小文字の b に変えてみましょう。どの関数に分岐を追加すべきでしょうか。

:::answer 答えを確認する
`pulse` のワイルドカードの前に `| 66 -> 98` を入れます。結果は `A##b#` です。読み取りのループと終端の扱いは変わりません。
:::

## 参照資料 {#section-4}

:::sources
[S0 · Nested calls](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/.x/spec/s0/README.md#nested-calls) ·
[Uppercase](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/playground/examples/uppercase.lyr)
:::
