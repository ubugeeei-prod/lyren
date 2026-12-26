# ガードと評価順序

1 バイトを読み、ASCII の数字かどうかを判定します。ガードの順序を利用すれば、範囲の上限と下限をひとつずつ調べられます。

:::hint 入力が空のとき、どの枝に入る？
入力の終わりを表す値は 4294967295。数の大小を比べる前に、最初の枝を見てみよう。
:::

```lyren
let main :=
  | () -> (
    let _ := write (classify (read 0));
    write 10
  )

let classify :=
  | (b : u32) : u32 -> match b with
    | 4294967295          -> 45
    | _ when b < 48       -> 63
    | _ when b < 58       -> 68
    | _                   -> 63

```

:::play guards
Playground で開く
:::

## 実行する {#section-1}

標準入力を `7` にします。 `D` と、その後に改行が出力されます。

## 最初に成立する条件を追う {#section-2}

文字の `7` はバイト値 55 です。最初の 2 つの分岐を通り過ぎ、`55 < 58` が成立して D のコード 68 を返します。48 未満の値は、すでに直前の分岐で除外しています。

入力が尽きると `read 0` は 4294967295 を返します。これはバイトの範囲外にある終端の印です。先頭の分岐でハイフンに置き換えます。この値を直接 `write` には渡せません。

## 書き換えて試す {#section-3}

入力を `/`、`0`、`9`、`:` と 1 文字ずつ変えます。次に、ガード付きの 2 行を入れ替えて `/` をもう一度試しましょう。

:::answer 答えを確認する
元の結果は順に `?`、`D`、`D`、`?` です。スラッシュは 47 なので、順序を入れ替えると先に `47 < 58` が成立し、誤って D になります。
:::

## 参照資料 {#section-4}

:::sources
[S0 · Guards](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/.x/spec/s0/README.md#guarded-literals-in-revision-6) ·
[S0 · I/O](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/.x/spec/s0/README.md#evaluation)
:::
