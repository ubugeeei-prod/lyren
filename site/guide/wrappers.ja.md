# 同じ数値に異なる型を付ける

音の高さと音量がどちらも 65 の場合でも、渡し間違いを防げます。2 つの数値に別の型を与えましょう。

:::hint 同じ 65 なら交換できる？
編集で `play note` を `play loud` に変えてみよう。型の名前が、数値だけでは分からない取り違えを教えてくれる。
:::

```lyren
let pitch := new u32

let volume := new u32

let main :=
  | () -> (
    let note := pitch 65;
    let loud := volume 65;
    let _    := play note;
    let _    := level loud;
    write 10
  )

let play :=
  | (pitch n : pitch) : u32 -> write n

let level :=
  | (volume n : volume) : u32 -> match n with
    | _ when n < 64 -> write 45
    | _             -> write 43

```

:::play wrappers
Playground で開く
:::

## 実行する {#section-1}

標準入力は空のままで構いません。 `A+` と、その後に改行が出力されます。

## 値を包むとき、取り出すとき {#section-2}

`let pitch := new u32` は独立した型を定義します。式 `pitch 65` はその型の値を作り、パターン `pitch n` は中の数値に `n` という名前を付けます。

`play` は数値をそのまま文字として出力します。`level` はしきい値に応じて記号を選びます。数値が同じでも、どちらに渡すべき値かをコンパイラが区別できます。

## 書き換えて試す {#section-3}

試しに `play` に `loud` を渡して検査します。変更を元に戻してから、音量だけを 63 に下げてみましょう。

:::answer 答えを確認する
型を取り違えると E11 になります。呼び出しを直して音量を 63 にすると結果は `A-` です。ラッパーで役割を区別しても、バイトに収まらない `u32` まで入る点には注意が必要です。
:::

## 参照資料 {#section-4}

:::sources
[S0 · Types](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/.x/spec/s0/README.md) ·
[Typed identifiers](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/playground/examples/identifiers.lyr)
:::
