# 依存型と証明

型の中で値を参照できます。Lyren の独立した依存型検査器は、この関係を使って数の性質やコレクションの長さを検査します。

## 数とその証明を組にする {#section-1}

```lyren
let own_double : (n : nat, 2 * n = n) := (0, refl)
```

最初の成分は自然数で、その値を `n` と呼びます。2 番目の成分の型は、選んだ数に依存します。0 を選ぶと、残る証明の目標は `2 * 0 = 0` です。両辺を計算すると 0 になるので、`refl` で証明できます。

`(1, refl)` ならどうでしょう。2 番目の成分には `2 = 1` の証明が必要です。最初の成分だけなら正しい型でも、組全体は検査を通りません。S0 で数値を比較する式が真偽値を返すことと比べてください。

## 結果の型に長さを書く {#section-2}

```lyren
let pair : vec u32 2 := cons (7, cons (8, nil))
let one  : vec u32 1 := cons (9, nil)
let six  : vec u32 6 := doubled pair one
```

この抜粋では `numbers.lyr` の定義を使います。`doubled` はベクトルを両方の順序で連結し、得られた結果をさらに連結します。長さは `2 * (n + m)` です。入力の長さが 2 と 1 なら 6 に簡約されます。5 と宣言すれば検査を通りません。

## 実行せずに確かめる {#section-3}

```sh
lyr=$(cat .work/boot-path)
"$lyr" check --dependent lyren/compiler/examples/dependent/logic.lyr
"$lyr" check --dependent lyren/compiler/examples/dependent/numbers.lyr
"$lyr" check --dependent lyren/compiler/examples/dependent/reject/logic.lyr
```

ツールチェーンのビルド後、リポジトリのルートで実行します。最初の 2 件は何も表示せず成功します。最後のファイルには 1 を選んで失敗する証明があります。依存型検査器は full 方言の通常の検査経路や、ブラウザの S0 コンパイラから独立しています。

## 参照資料 {#section-4}

:::sources
[Logic](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/compiler/examples/dependent/logic.lyr) ·
[Numbers](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/compiler/examples/dependent/numbers.lyr) ·
[Dependent checker](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/compiler/dependent/README.md)
:::
