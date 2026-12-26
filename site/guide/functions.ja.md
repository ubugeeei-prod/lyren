# 関数と場合分け

`true` なら `+`，`false` なら `-` を出力します．入力に応じて関数の処理をどう書き分けるか見てみましょう．

:::hint 最初に出るのはどの記号？
最初の呼び出しは `signal true`．`true` に一致する行を探して，返ってくる 43 がどの記号を表すか調べてみよう．
:::

```lyren
let main :=
  | () -> (
    let _ := write (signal true);
                 // ^?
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

標準入力は空のまま「実行」を押してください．`+-` が表示され，続いて改行されます．

## パターンから関数を読む {#section-2}

`signal` の定義で `|` から始まる各行を「節」と呼びます．`signal true` は最初の節に一致し，`+` を表す 43 を返します．`signal false` は次の節に一致し，`-` を表す 45 を返します．

`(true : bool)` の `true` が入力と照らし合わせるパターンで，`bool` がその型です．次の `:` に続く `u32` は戻り値の型です．関数を定義するときも，`main` の中で値に名前を付けるときも `:=` を使います．

## 書き換えて試す {#section-3}

`signal` に 2 回とも `false` を渡して実行してみましょう．次に Playground で最初の呼び出しを `signal 1` に変えて「Check」を押します．`1` は真偽値として使えるでしょうか．

:::answer 答えを確認する
2 回とも `false` なら `--` が出力されます．S0 では数値リテラル `1` の型は `u32` です．`bool` には暗黙に変換されません．`signal (1 = 1)` と書くと，比較の結果である `true` を渡せます．
:::

## 呼び出しを一つずつ消す {#substitute}

`write (signal true)` の丸括弧の中だけを `43` に置き換えます．もう一度実行し，最初の文字を比べてください．同じように `signal false` を `45` に置き換えると，前の章と同じ形になります．

今度は二つの呼び出しを元に戻し，`signal` の `true` の節だけを `65` に変えます．出力が `A-` に変わったら，文字の選択と出力先を別々に変更できたことになります．

## 練習問題　同じ値を 2 回使う {#predict}

最初の `write` の前に `let mark := signal false;` を挿入します．二つの出力をそれぞれ `let _ := write mark;` にすると，関数の呼び出しは何回で，出力は何文字でしょうか．

`mark` を束縛するときに一度だけ `signal` を評価します．その値を 2 回使うので，改行の前に `--` が並びます．[次の章](/ja/learn/guards/)では入力から値を選びます．

## 参照資料 {#section-4}

:::sources
[S0 · Source](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/.x/spec/s0/README.md#source) ·
[S0 · Evaluation](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/.x/spec/s0/README.md#evaluation)
:::
