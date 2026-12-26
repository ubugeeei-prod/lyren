# 借用とムーブ

本のタイトルを 2 回読んでから，本そのものを別の関数に渡します．関数の引数の型を見ると，呼び出した後でもその本を使えるかどうかが分かります．

## 引数の型を読む {#section-1}

```lyren
let book := (
  title : string,
  pages : u32,
)

let title : ref book -> string :=
 // ^?
  | b -> b.title

let shred : book -> u32 :=
  | b -> b.pages
```

`title` の引数は `ref book` です．本を借りてタイトルを読み取るので，所有権は呼び出し側に残ります．`shred` の引数は `book` です．こちらは本の所有権も受け取ります．呼び出し側では，どちらも同じ書き方で引数を渡せます．

## 所有権が移るタイミング {#section-2}

```lyren
let main :=
  | () ->
    let novel := book (title := "Lyra", pages := 212)
    log (title novel)
    log (title novel)
    shred novel
```

`title novel` が終わると借用も終わるため，もう一度 `title novel` を呼び出せます．2 回目の借用が終わったところで，`shred` に `novel` の所有権を移します．これをムーブと呼びます．`shred` は本のページ数である 212 を返します．

## ムーブした値をもう一度使うとどうなるか {#section-3}

```sh
lyr=$(cat .work/boot-path)
"$lyr" exec lyren/compiler/examples/next/owners.lyr
"$lyr" check lyren/compiler/examples/next/reject/owners.lyr
```

2 番目のサンプルでは `shred novel + shred novel` と書いています．最初の呼び出しで所有権が移ったため，2 回目の `novel` でエラー N30 が出ます．ページ数を読んだ後も呼び出し側で本を使うには，引数を `ref book` にして借用します．この例は手元の Lyren を `full` モードで実行してください．ブラウザの S0 ではメモリの扱いが異なります．

## 最後の使用箇所に印を付ける {#order}

`title novel`，`shred novel`，`title novel` の順に呼ぶと仮定します．引数に `ref` があるかを呼び出しごとに確認してください．最初の読み取りの後は所有権が残り，二つ目で `novel` を手放します．三つ目は借りるだけでも失敗します．

本を本当に手放す処理なら，必要な読み取りを先に済ませます．ページ数が欲しいだけなら，借用してページ数を返す関数に設計を変えられます．どちらを選ぶかは，呼び出し後も本を使うかどうかで決まります．

## 参照資料 {#section-4}

:::sources
[owners.lyr](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/compiler/examples/next/owners.lyr) ·
[N30](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/compiler/examples/next/reject/owners.lyr) ·
[Transcript](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/compiler/examples/next/transcript.txt) ·
[Full dialect](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/build/next.md)
:::
