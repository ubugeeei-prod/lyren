# エフェクトとハンドラ

関数は，計算の途中で必要になった値を呼び出し側に要求できます．Lyren の `full` モードでは，どんな要求を出すかを関数の型に書き，ハンドラでその要求に応えます．

## 関数の型からエフェクトを読み取る {#section-1}

```lyren
let rate : () -> u32 / rate

let total : u32 -> u32 / rate :=
 // ^?
  | net -> net + div (net * rate ()) 100
```

`total` は税抜きの金額を受け取り，税込みの金額を返します．型の末尾にある `/ rate` は，計算の途中で税率を要求する可能性を表します．実際に税率を要求しているのが `rate ()` です．

## ハンドラで応答する {#section-2}

```lyren
let taxed : u32 -> (() -> a / (rate, e)) -> a / e :=
 // ^?
  | percent -> (
    | (rate () k) -> k percent
    | x           -> x
  )
```

`with (taxed 10) (total 200)` を評価すると，税率の要求をハンドラの最初の節が受け取ります．`k` は要求を出した後に残っている計算で，「継続」と呼びます．`k 10` で税率として 10 を渡して計算を再開すると，結果は 220 になります．税率を 19 に変えれば 238 です．最後の節は計算結果をそのまま返します．

引数の型には `(rate, e)` があり，戻り値の型には `e` だけが残ります．これは，ハンドラが `rate` を処理し，それ以外のエフェクトを呼び出し側に引き継ぐことを表しています．

## ローカルで型を確かめる {#section-3}

```sh
lyr=$(cat .work/boot-path)
"$lyr" exec lyren/compiler/examples/next/effects.lyr
"$lyr" check lyren/compiler/examples/next/reject/effects.lyr
```

2 番目のサンプルでは `total` の型から `/ rate` が抜けているため，エラー N30 が出ます．現在の実装では，継続を保存して後から呼び出すことはできません．ブラウザの S0 はハンドラの構文に対応していません．

## 継続に渡す数を変える {#trace-rate}

価格を 200 に固定し，税率を 0，5，19 と変えます．`rate ()` でいったん計算が止まったところに，それぞれの数を代入してみましょう．残る計算は `200 + div (200 * 5) 100` のような形になります．結果は順に 200，210，238 です．

`k` に渡すのは税率です．合計の 210 を渡した場合，残りの計算でもう一度価格と組み合わされます．何を再開するのか迷ったら，要求の式を一か所だけ空欄にしてみてください．

## 参照資料 {#section-4}

:::sources
[effects.lyr](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/compiler/examples/next/effects.lyr) ·
[N30](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/compiler/examples/next/reject/effects.lyr) ·
[Transcript](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/compiler/examples/next/transcript.txt) ·
[Handlers](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/elaborate/handlers.md)
:::
