# ガードと評価順序

標準入力から 1 バイトを読み、ASCII の数字かどうかを判定します。`when` に続く条件を「ガード」と呼びます。上から順に評価されるので、下限と上限を別々の行で判定できます。

:::hint 入力が空のとき、どの行に一致する？
入力の終わりを表す値は 4294967295。`when` の条件を調べる前に、その上の行を見てみよう。
:::

```lyren
let main :=
  | () -> (
    let _ := write (classify (read 0));
                 // ^?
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

標準入力に `7` を入れて実行します。`D` が表示され、続いて改行されます。

## 最初に成立する条件を追う {#section-2}

`7` の文字コードは 55 です。最初の 2 行には一致せず、3 行目の `55 < 58` が成り立つので、`D` を表す 68 が返ります。ここで上限だけを調べればよいのは、48 未満の値を前の行で除外しているからです。

入力をすべて読み終えると、`read 0` は 4294967295 を返します。この値は 1 バイトに収まらず、`write` に直接渡せません。そこで、最初の行でハイフン `-` を表す 45 に変換しています。

## 書き換えて試す {#section-3}

`/`、`0`、`9`、`:` を 1 文字ずつ入力して、その都度実行します。次に `when` のある 2 行を入れ替え、`/` をもう一度試してみましょう。

:::answer 答えを確認する
入れ替える前の出力は順に `?`、`D`、`D`、`?` です。`/` の文字コードは 47 です。順序を入れ替えると `47 < 58` が先に成り立つため、`/` も数字と判定されて `D` が出力されます。
:::

## 参照資料 {#section-4}

:::sources
[S0 · Guards](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/.x/spec/s0/README.md#guarded-literals-in-revision-6) ·
[S0 · I/O](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/.x/spec/s0/README.md#evaluation)
:::
