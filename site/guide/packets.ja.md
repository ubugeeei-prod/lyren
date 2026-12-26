# 短い入力を扱う

2 バイトで 1 件のデータとみなします。そろえば大きい方のバイトを返し、足りなければ専用のケースを返します。

:::hint 1 バイトしか届かなかったら？
標準入力を A だけにしてみよう。2 回目の読み取りが `missing` になると、どの記号が出るかな。
:::

```lyren
let result := (
  | complete u32
  | missing
)

let main :=
  | () -> (
    let _ := match first_two () with
      | complete n -> write n
      | missing    -> write 63;
    write 10
  )

let first_two :=
  | () : result -> (
    let a := read 0;
    match a with
      | 4294967295 -> missing
      | _ -> (
        let b := read 0;
        match b with
          | 4294967295 -> missing
          | _          -> complete (larger a b)
      )
  )

let larger :=
  | (a b : u32) : u32 -> match a < b with
    | true  -> b
    | false -> a

```

:::play packets
Playground で開く
:::

## 実行する {#section-1}

標準入力を `AZ` にします。 `Z` と、その後に改行が出力されます。

## 失敗の可能性を型に表す {#section-2}

型 `result` の選択肢は 2 つあり、数値を持つのは `complete` だけです。最初のバイトがなければ、2 バイト目を要求せずに処理を終えます。

`AZ` を与えると読み取る値は 65 と 90 で、結果は `complete 90` です。その数値をどう表示するか、`missing` のときに何を出すかは `main` が決めます。3 バイト目以降は読みません。

## 書き換えて試す {#section-3}

末尾の改行がない `A` だけで実行します。次は `A` の後に改行を入れます。見える文字が 1 つでも、2 バイトそろうでしょうか。

:::answer 答えを確認する
改行がなければ 2 回目の読み取りが終端になり、`?` が出ます。改行があれば 2 バイト目は 10 です。65 と 10 の大きい方は 65 なので、`A` が出ます。最後に `result` に `empty` を追加し、空の入力と 1 バイトの入力を区別してみましょう。
:::

## 参照資料 {#section-4}

:::sources
[S0 · Patterns](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/.x/spec/s0/README.md#source) ·
[Frame parser](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/playground/examples/frames.lyr)
:::
