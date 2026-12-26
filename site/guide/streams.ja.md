# バイト列と末尾再帰

標準入力から 1 バイトずつ読み、ピリオドを `#` に置き換えます。処理済みのバイト数を引数に渡しながら、同じ関数を繰り返し呼び出します。

:::hint ピリオドを見つけたら？
46 は `.`、35 は `#` を表すよ。`pulse` がどの文字を書き換えるか、実行する前に予想してみよう。
:::

```lyren
let main :=
  | () -> scan 0
       // ^?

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

標準入力に `A..B.` と入力し、末尾に改行を加えて実行します。`A##B#` が表示され、続いて改行されます。

## 末尾再帰の仕組み {#section-2}

`scan` は呼び出されるたびに 1 バイト読み取ります。`pulse` はピリオド（46）を `#`（35）に変換し、それ以外の値はそのまま返します。末尾の改行もそのまま出力されます。

入力の終わりに達したら、処理したバイト数を返します。それ以外の場合、最後の処理は `scan (count + 1)` です。このように、再帰呼び出しの後に処理が残らない形を末尾再帰と呼びます。S0 では、次の呼び出しに移る前に現在のスタックフレームを解放できます。`1 + scan count` と書くと、呼び出しから戻った後に足し算が残ります。

## 書き換えて試す {#section-3}

入力は先ほどと同じまま、出力の `B` も小文字の `b` に置き換えてみましょう。どの関数に分岐を追加すればよいでしょうか。

:::answer 答えを確認する
`pulse` の `| _ -> b` の前に `| 66 -> 98` を追加します。出力は `A##b#` になります。入力の読み取りや終端の判定を担う `scan` は変更せずに済みます。
:::

## 参照資料 {#section-4}

:::sources
[S0 · Nested calls](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/.x/spec/s0/README.md#nested-calls) ·
[Uppercase](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/playground/examples/uppercase.lyr)
:::
