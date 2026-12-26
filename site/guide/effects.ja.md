# エフェクトとハンドラ

関数が計算の途中で呼び出し側に値を要求できます。full 方言では、その要求を型に書き、ハンドラで応答します。

## 要求を追いかける {#section-1}

```lyren
let rate : () -> u32 / rate

let total : u32 -> u32 / rate :=
  | net -> net + div (net * rate ()) 100
```

`total` は金額を受け取り、数値を返します。スラッシュの後ろには、税率を要求する可能性が書かれています。式 `rate ()` が実際にその要求を出します。

## ハンドラで応答する {#section-2}

```lyren
let taxed : u32 -> (() -> a / (rate, e)) -> a / e :=
  | percent -> (
    | (rate () k) -> k percent
    | x           -> x
  )
```

`with (taxed 10) (total 200)` では、最初の節が要求を受け取ります。`k 10` が中断した計算を再開し、税率として 10 を渡すので、結果は 220 になります。税率を 19 に変えると 238 です。最後の節は計算を終えた値をそのまま返します。

`(rate, e)` と、結果に残る `e` を比べてください。このハンドラは税率の要求を引き受け、ほかのエフェクトは外側に残します。

## ローカルで型を確かめる {#section-3}

```sh
lyr=$(cat .work/boot-path)
"$lyr" exec lyren/compiler/examples/next/effects.lyr
"$lyr" check lyren/compiler/examples/next/reject/effects.lyr
```

検査に失敗する例では `total` の型から `/ rate` が抜けており、N30 が報告されます。ハンドラの実装には制限があり、例えば継続を保存して後で使うことはできません。ブラウザの S0 はこの構文に対応していません。

## 参照資料 {#section-4}

:::sources
[effects.lyr](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/compiler/examples/next/effects.lyr) ·
[N30](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/compiler/examples/next/reject/effects.lyr) ·
[Transcript](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/compiler/examples/next/transcript.txt) ·
[Handlers](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/elaborate/handlers.md)
:::
