# 借用とムーブ

同じ本の題名を 2 回読み取ってから、本を引き渡します。引数の型を見ると、呼び出した後も値を使えるかどうかが分かります。

## 引数の型を読む {#section-1}

```lyren
let book := (
  title : string,
  pages : u32,
)

let title : ref book -> string :=
  | b -> b.title

let shred : book -> u32 :=
  | b -> b.pages
```

full 方言では、このレコードに所有者がいます。`title` は読み取りのために本を借用します。`shred` の引数には本そのものの所有権が移ります。呼び出す側ではどちらも同じ形で値を渡せます。

## 所有者の移り変わり {#section-2}

```lyren
let main :=
  | () ->
    let novel := book (title := "Lyra", pages := 212)
    log (title novel)
    log (title novel)
    shred novel
```

最初の読み取りを終えると、再び `novel` を使えます。2 回目を終えた後も `shred` に渡せます。最後の呼び出しがレコードを消費し、ページ数の 212 を返します。

## ムーブ後の使用を探す {#section-3}

```sh
lyr=$(cat .work/boot-path)
"$lyr" exec lyren/compiler/examples/next/owners.lyr
"$lyr" check lyren/compiler/examples/next/reject/owners.lyr
```

後者では `shred novel + shred novel` と書き、2 回目の使用で N30 が発生します。ページ数を読んだ後も呼び出し側で本を使いたければ、引数を `ref book` にするのが適切です。この例にはローカルの full 方言が必要です。S0 のメモリ規則は異なります。

## 参照資料 {#section-4}

:::sources
[owners.lyr](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/compiler/examples/next/owners.lyr) ·
[N30](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/compiler/examples/next/reject/owners.lyr) ·
[Transcript](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/compiler/examples/next/transcript.txt) ·
[Full dialect](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/build/next.md)
:::
