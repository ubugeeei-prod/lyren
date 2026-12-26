# 関数と場合分け

真偽値を目で読める記号に変換します。関数の各節が、入力の一方ずつを担当します。

:::hint 最初に出るのはどの記号？
最初の呼び出しは `signal true`。true に合う枝をたどって、43 がどの記号か確かめよう。
:::

```lyren
let main :=
  | () -> (
    let _ := write (signal true);
    let _ := write (signal false);
    write 10
  )

let signal :=
  | (true  : bool) : u32 -> 43
  | (false : bool) : u32 -> 45

```

:::play functions
Playground で開く
:::

## 実行する {#section-1}

標準入力は空のままで構いません。 `+-` と、その後に改行が出力されます。

## パターンから関数を読む {#section-2}

`signal true` では最初の節が選ばれ、`+` のバイト値を返します。次の呼び出しでは `false` の節が選ばれ、`-` のバイト値を返します。

最初の `:` の後ろにある `bool` はパターンの型、次の `u32` は結果の型です。関数に名前を付けるときも、`main` の中で値を束縛するときも `:=` を使います。

## 書き換えて試す {#section-3}

両方の呼び出しに `false` を渡します。次に、最初の引数だけを `1` に変更して Check を試します。1 は真偽値として使えるでしょうか。

:::answer 答えを確認する
両方が偽なら `--` になります。S0 で数値リテラル `1` は `u32` です。`bool` への暗黙変換はありません。`signal (1 = 1)` と書けば、比較の結果を渡せます。
:::

## 参照資料 {#section-4}

:::sources
[S0 · Source](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/.x/spec/s0/README.md#source) ·
[S0 · Evaluation](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/.x/spec/s0/README.md#evaluation)
:::
