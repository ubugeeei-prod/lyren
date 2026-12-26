# 短い入力を扱う

先頭の 2 バイトを比べ，値が大きい方を返します．入力が 2 バイトに満たない場合も，戻り値の型で表してみましょう．

:::hint 1 バイトしか届かなかったら？
改行を付けずに `A` だけを入力してみよう．2 バイト目がなくて `first_two` が `missing` を返すと，どの記号が出るかな．
:::

```lyren
let result := (
  | complete u32
  | missing
)

let main :=
  | () -> (
    let _ := match first_two () with
                // ^?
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

標準入力に `AZ` を入れて実行します．`Z` が表示され，続いて改行されます．

## 失敗の可能性を型に表す {#section-2}

`result` 型の値は，数値を持つ `complete` と，入力の不足を表す `missing` の 2 通りです．入力が空なら，`first_two` は 2 バイト目を読まずに `missing` を返します．

`AZ` の各文字に対応する値は 65 と 90 です．`first_two` は大きい方を選んで `complete 90` を返します．`complete` と `missing` のそれぞれで何を出力するかは `main` が決めます．3 バイト目以降は読みません．

## 書き換えて試す {#section-3}

`A` だけを入力した場合と，`A` の後に改行を入れた場合を比べてみましょう．画面に見える文字はどちらも 1 つですが，入力は何バイトでしょうか．

:::answer 答えを確認する
`A` だけなら入力は 1 バイトです．2 回目の読み取りで入力の終わりに達し，`?` が出力されます．改行を入れると 2 バイト目は 10 です．65 と 10 を比べて 65 が選ばれるので，`A` が出力されます．最後に `result` に `empty` を追加し，入力が空の場合と 1 バイトの場合を区別してみましょう．
:::

## 出力から入力を推理する {#cases}

改行なしで `AZ`，`ZA`，`ZZ`，`AZ!` を順に試します．どれも `Z` を返します．最初の 2 バイトの大きい方を選ぶため，順番や後続の `!` は結果に影響しません．

次は `?` と `??` を比べます．最初の入力は `missing`，二つ目は `complete 63` です．ところが画面には同じ `?` が出ます．結果の型が保持していた情報が，表示するときに失われています．

## 仕上げの課題　欠損を見分ける {#project}

`first_two` と `larger` を変えずに，成功したときだけ先頭に `+` を出すようにします．まず `A`，`AZ`，`??` に対して期待する出力を書いてから編集してみましょう．

`complete n` の右辺を `(let _ := write 43; write n)` にします．順に `?`，`+Z`，`+?` が得られれば成功です．最後の改行は両方の節で共通なので `match` の外に残します．

次は[スライスと境界の証明](/ja/learn/native/)で，読み取る前に 2 バイトあることを確かめます．

## 参照資料 {#section-4}

:::sources
[S0 · Patterns](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/.x/spec/s0/README.md#source) ·
[Frame parser](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/playground/examples/frames.lyr)
:::
