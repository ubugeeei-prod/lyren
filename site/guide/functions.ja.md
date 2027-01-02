# 関数と場合分け

真偽値に応じて記号を選びます．関数が文字列を返し，呼び出し側がどこで改行するかを決めます．

:::hint 最初に出るのはどの記号？
`signal true` から，`true` に一致する節をたどってみましょう．どちらの呼び出しが改行を加えますか．
:::

```lyren
let env.core.(
  bool.(bool, false, true),
  io.(print, println),
  text.(str),
)

let main :=
  | () -> (
    print (signal true);
        // ^?
    println (signal false)
  )

let signal : bool -> str :=
  | true  -> "+"
  | false -> "-"

```

:::play functions
Playground で開く
:::

## 実行する {#section-1}

`+-` が表示され，続いて改行されます．[最初の例](/ja/learn/hello/)と同じく，改行を加えるのは `println` です．先に呼ぶ `print` は，二つ目の記号を同じ行に続けられるように，改行を加えません．

## パターンから関数を読む {#section-2}

`bool -> str` は，関数 `signal` が真偽値を受け取って文字列を返すことを表します．`|` で始まる各行を節と呼びます．矢印の左にあるパターンを読むと，どの引数でその節が選ばれるかが分かります．

`signal true` が `"+"` を返し，外側の `print` がその文字列を出力します．次に `signal false` が `"-"` を返し，`println` がそれを出力して改行します．

## 書き換えて試す {#section-3}

2 回とも `false` を渡してみましょう．次に，最初の引数を `1` に変えて Playground で「Check」を押します．数値を真偽値として使えるでしょうか．

:::answer 答え合わせ
2 回とも `false` なら `--` が出力されます．`signal` の引数には `bool` が必要なので，`signal 1` では N30 が出ます．`true` に戻して先に進みましょう．
:::

## 呼び出しを一つずつ置き換える {#substitute}

`print (signal true)` を `print "+"` に変えて，最初の文字を比べます．次に `println (signal false)` を `println "-"` に変えます．`signal` の呼び出しが二つとも消えても，出力は変わりません．

両方の呼び出しを戻し，最初の節の結果だけを `"A"` に変えると，出力は `A-` になります．2 文字目はどの行で決まるでしょうか．

## 内側の呼び出しから読む {#call-types}

`print (signal (43 < 45))` を試しましょう．比較の結果が `true` なので，一致する節が `"+"` を返し，外側の呼び出しがそれを出力します．数値を逆にすると，最初の文字は `-` になります．

`print (43 < 45)` に縮めると型エラーになります．比較の結果は真偽値で，`print` が受け取るのは文字列です．`signal` を戻すと，真偽値に対応する文字列が得られます．

## 節の順序と結果 {#clause-order}

元の例で `false` の節を丸ごと `true` の節の上に移します．最初の呼び出しは今度は 2 行目に一致します．`true` に一致するパターンは一つなので，出力は `+-` のままです．

次に，矢印の右の文字列だけを交換します．最初の呼び出しは `true` に一致して `"-"` を返し，次の呼び出しは `false` に一致して `"+"` を返します．出力は `-+` です．

## 余分なプラス記号を探す {#extra-mark}

元の例で `main` の最初の呼び出しの前に `print "+";` を挿入すると，`++-` と出ます．引数を変えても一つの入力に一つの記号を出したいとき，どこを直せばよいでしょうか．

固定の記号を出す行を取り除き，`signal` を使う二つの呼び出しを残します．両方の引数を `false` にして試しましょう．固定のプラスが残っていれば `+--` と出ます．

## 練習問題　結果を 2 回使う {#predict}

`main` の括弧の中を `let mark := signal false; print mark; println mark` に変えます．`signal` は何回呼ばれますか．記号はいくつ表示されますか．

`mark` に値を束縛するとき，一度だけ `signal` を評価します．二つの出力がその結果を読むので，改行の前に `--` が並びます．

## 実習　本文と長さに同じラベルを付ける {#functions-preview}

受信箱の一覧を作ります．手元に本文が届いている項目もあれば，長さだけが先に届く項目もあります．一覧には空なら `zero`，データがあれば `some bytes` と表示します．本文が届いた途端にラベルが変わってしまうと，利用者は内容が変わったと誤解するかもしれません．二つの入力から同じラベルを作る方法を考えましょう．

[clauses.lyr](/ja/playground/?example=full/clauses) を開いて実行しましょう．
1 行目は `zero`，2 行目は `some bytes` です．`println` が改行を加えます．
`message` の作り方が二つあることに注目してください．

## 構築子で節を選び，長さで表示を決める {#functions-domain}

`body "lyren"` の構築子 `body` が本文を持ちます．パターン `body text` で
本文に名前を付け，`str.len text` で 5 バイトと分かります．
`label 5` では 0 に一致せず，ワイルドカードの節に進みます．

2 番目の呼び出しを `println (describe (length 5))` に変えてみてください．
`length` の節は数が分かっているので，そのまま `label` を呼べます．
2 行目の表示は変わりません．

## 1 バイトだけを特別扱いする {#functions-singular}

`label` のワイルドカードの前に `| 1 -> "one byte"` を挿入します．
`describe` に `body "X"` と `length 1` を渡すと，両方の行に
`one byte` と出ます．変更したのは 1 か所だけです．

空白 1 個の本文と `"X"` の表示は同じです．空白しかない本文を空と扱うなら，
いつ判定できるでしょうか．長さだけが届いた段階では本文を待つ必要があります．

## 練習問題　数字のゼロを受信する {#functions-zero-text}

新しい節を残して `body "0"` と `length 0` を `describe` に渡しましょう．
どの表示になりますか．`label` のワイルドカードを消すとどうなりますか．

数字の文字は 1 バイトです．長さとして渡した値は 0 です．表示は順に
`one byte` と `zero` です．ワイルドカードを消すと `N30` が出ます．
`label` は 2 などほかの長さにも答える必要があります．

[次の章](/ja/learn/guards/)では順番にガードを試して，先頭バイトの印を選びます．

## 参照資料 {#section-4}

:::sources
[Lyren · Output](https://github.com/lyren-lang/lyren/blob/main/lyren/.x/spec/30-execution.md#output) ·
[Message labels](https://github.com/lyren-lang/lyren/blob/main/site/guide/examples/std/clauses.lyr)
:::
