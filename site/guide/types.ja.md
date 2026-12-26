# 依存型と証明

依存型を使うと，値に応じて型を変えられます．ここでは，ある数が条件を満たすことやベクトルの長さが計算どおりになることを型で表し，専用の型検査器で確かめます．

## 数とその証明を組にする {#section-1}

```lyren
let own_double : (n : nat, 2 * n = n) := (0, refl)
 // ^?
```

組の最初の要素は自然数 `n` です．2 番目の要素には，選んだ `n` に応じた証明が必要です．`n` が 0 なら，証明するのは `2 * 0 = 0` です．両辺を計算するとどちらも 0 になるので，等しさの反射律 `refl` で証明できます．

`(1, refl)` ならどうでしょうか．`1` は確かに自然数ですが，今度は `2 = 1` を証明しなければなりません．`refl` では証明できないので，組全体が型エラーになります．S0 の比較式 `2 = 1` は真偽値 `false` を返しますが，ここでの `2 = 1` は証明すべき命題を表しています．

## 結果の型に長さを書く {#section-2}

```lyren
let pair : vec u32 2 := cons (7, cons (8, nil))
let one  : vec u32 1 := cons (9, nil)
let six  : vec u32 6 := doubled pair one
 // ^?
```

`numbers.lyr` で定義した `doubled` は，2 つのベクトルを引数の順で連結したものと，順序を入れ替えて連結したものをつなぎます．この例では要素が `7, 8, 9, 9, 7, 8` の順に並びます．長さは `2 * (n + m)` で，入力の長さが 2 と 1 なら 6 です．`six` の型を `vec u32 5` と書くと，実際の長さと一致せず型エラーになります．

## 実行せずに確かめる {#section-3}

```sh
lyr=$(cat .work/boot-path)
"$lyr" check --dependent lyren/compiler/examples/dependent/logic.lyr
"$lyr" check --dependent lyren/compiler/examples/dependent/numbers.lyr
"$lyr" check --dependent lyren/compiler/examples/dependent/reject/logic.lyr
```

ツールチェーンをビルドしたら，リポジトリのルートで実行してください．最初の 2 つのコマンドは何も表示せずに正常終了します．最後のコマンドでは，`n` に 1 を選んだ証明が型エラーになります．`--dependent` で使う依存型検査器は，`full` モードの型検査器やブラウザの S0 コンパイラとは別のツールです．

## 型の中の式を計算する {#reduce}

`doubled pair one` では片方の連結の長さが `2 + 1`，反対向きが `1 + 2` です．二つを合わせると 6 になります．順序を逆にしても長さは 6 ですが，先頭に来る要素は 7 から 9 に変わります．

次に `doubled pair pair` の結果型を予想してみましょう．`2 * (2 + 2)` を計算すると `vec u32 8` です．長さの証明だけでは要素の順番までは保証されないことも確認できます．

## 参照資料 {#section-4}

:::sources
[Logic](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/compiler/examples/dependent/logic.lyr) ·
[Numbers](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/compiler/examples/dependent/numbers.lyr) ·
[Dependent checker](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/compiler/dependent/README.md)
:::
