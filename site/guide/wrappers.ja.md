# 同じ数値に異なる型を付ける

音の高さと音量をどちらも 65 とします．値が同じでも，別々の型を使えば，引数の取り違えをコンパイラが検出できます．

:::hint どちらも 65 なら入れ替えてもいい？
`play note` を `play loud` に変えてみよう．エラーメッセージにはどんな型の名前が出てくるかな．
:::

```lyren
let pitch := new u32

let volume := new u32

let main :=
  | () -> (
    let note := pitch 65;
     // ^?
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

標準入力は空のまま「実行」を押してください．`A+` が表示され，続いて改行されます．

## 値を包んで取り出す {#section-2}

`let pitch := new u32` は，`u32` を包む新しい型 `pitch` を定義します．`pitch 65` で値を包み，パターン `pitch n` で中の数値を `n` として取り出します．

`play` は取り出した 65 を 1 バイト出力します．ASCII では `A` です．`level` は音量が 64 未満なら `-`，それ以外なら `+` を出力します．`play` が受け取るのは `pitch`，`level` が受け取るのは `volume` です．

## 書き換えて試す {#section-3}

`play` に `loud` を渡して，型エラーを確かめましょう．変更を元に戻してから，音量だけを 63 に下げてみてください．

:::answer 答えを確認する
`play loud` は引数の型が合わず，エラー E11 になります．`play note` に戻して音量を 63 にすると，出力は `A-` です．なお，`pitch` の中身は `u32` なので，1 バイトに収まるかどうかは別途確かめる必要があります．
:::

## 境界値を耳でなく出力で確かめる {#boundary}

`note` は 65 に固定し，`loud` の値だけを 63，64，65 の順で変えてみます．出力は `A-`，`A+`，`A+` です．`n < 64` に 64 自身は含まれないため，記号が変わるのは 63 と 64 の間です．

次は音量を 64 に固定して `pitch 66` を試します．先頭だけが `B` に変われば，どちらの値がどの文字を決めたかを説明できます．

## 型だけで守れること {#limits}

`pitch 256` は音量との取り違えを起こしていません．それでも `play` の中で `write 256` に達すると実行が停止します．`new u32` によって用途は区別できても，数値の範囲は元のままです．

値が外から届くなら，`pitch` で包む前に `n < 256` を確かめ，範囲外のときの結果を決めておきます．[短い入力を扱う](/ja/learn/packets/)では失敗を別の値で返す方法を学びます．

## 参照資料 {#section-4}

:::sources
[S0 · Types](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/.x/spec/s0/README.md) ·
[Typed identifiers](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/playground/examples/identifiers.lyr)
:::
