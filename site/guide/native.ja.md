# スライスと境界の証明

Lyren の `full` モードで，パケットの先頭 2 バイトから長さを読み取ります．ガードを 1 つ書くだけで，どちらのバイトも安全に読めることをコンパイラに示せます．

## 2 バイトのヘッダー {#section-1}

呼び出し側は配列の一部をスライスとして渡します．引数の型 `ref (slice u8)` は，そのスライスを借用して読み取ることを表します．戻り値の `option u16` で，長さが 0 の場合と，ヘッダーが短くて長さを読み取れない場合を区別できます．

```lyren
let length : ref (slice u8) -> option u16 :=
 // ^?
  | xs when 2 ≤ slice.len xs -> some ((u16 xs[0] << 8) | u16 xs[1])
  | _                        -> none
```

入力が `[1, 44, 7, 9]` なら，先頭の 2 バイトは 1 と 44 です．1 を 8 ビット左にシフトし，44 とビット単位の論理和を取ると 300 になります．これがヘッダーに記録された長さです．後続のデータが実際に 300 バイトあるかどうかは，別途確かめる必要があります．

## ガードを弱めるとどうなるか {#section-2}

ツールチェーンをビルドしたら，リポジトリのルートで次のコマンドを実行します．最初のサンプルでは，4 バイトの配列全体と先頭 1 バイトだけのスライスを順に `length` に渡します．次のサンプルでは，意図的にガードを弱めて型エラーを確認します．

```sh
lyr=$(cat .work/boot-path)
"$lyr" exec lyren/compiler/examples/next/frames.lyr
"$lyr" check lyren/compiler/examples/next/reject/frames.lyr
```

ガードを `1 ≤ slice.len xs` にすると，長さ 1 のスライスでも条件を満たします．ところが，長さ 1 なら読み取れるのは `xs[0]` だけです．そのため `xs[1]` でエラー N30 が出ます．元のガードなら，読み取りのたびに境界をチェックする必要はありません．ブラウザの S0 では，アクセス時に境界をチェックします．

## 最小の反例を作る {#counterexample}

空のスライス，`[1]`，`[1, 0]` を順に渡すと考えます．必要な位置は 0 と 1 です．長さが 0 なら両方とも読めず，長さが 1 なら位置 0 だけが読めます．長さが 2 になって初めて，結果として 256 を返せます．

ガードを弱めた例の問題を説明するには `[1]` だけで十分です．空のスライスは弱いガードでも除外されるので，誤りを示す入力にはなりません．

## 次の課題　本文の長さも確かめる {#payload}

`[0, 2, 7, 9]` と `[0, 3, 7, 9]` の両方でヘッダは読めます．本文はどちらも 2 バイトです．宣言された長さまでそろっているのは前者だけです．

ヘッダが読めることを先に確かめてから，全長から 2 を引きます．この順なら，短い入力に対して符号なしの引き算を先に行う危険を避けられます．

## 参照資料 {#section-3}

:::sources
[frames.lyr](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/compiler/examples/next/frames.lyr) ·
[N30](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/compiler/examples/next/reject/frames.lyr) ·
[Transcript](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/compiler/examples/next/transcript.txt) ·
[Full dialect](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/build/next.md)
:::
