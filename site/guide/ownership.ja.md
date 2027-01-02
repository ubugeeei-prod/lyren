# 借用とムーブ

本のタイトルを 2 回読んでから，本そのものを別の関数に渡します．関数の引数の型を見ると，呼び出した後でもその本を使えるかどうかが分かります．

## 引数の型を読む {#section-1}

```lyren
let env.core.(
  mem.(ref),
  num.(u32),
  text.(str, string),
)

let env.std.io.(println)

let book := (
  title : string,
  pages : u32,
)

let title : ref book -> str :=
 // ^?
  | b -> string.view b.title

let shred : book -> u32 :=
  | b -> b.pages
```

`title` の引数は `ref book` です．本を借りてタイトルを読み取るので，所有権は呼び出し側に残ります．`shred` の引数は `book` です．こちらは本の所有権も受け取ります．呼び出し側では，どちらも同じ書き方で引数を渡せます．

## 所有権が移るタイミング {#section-2}

```lyren
let main :=
  | () ->
    let novel := book (title := "Lyra", pages := 212)
    println "${title novel}"
    println "${title novel}"
    shred novel
```

`title novel` が終わると借用も終わるため，もう一度 `title novel` を呼び出せます．2 回目の借用が終わったところで，`shred` に `novel` の所有権を移します．これをムーブと呼びます．`shred` は本のページ数である 212 を返します．

## ムーブした値を使ったときのエラー {#section-3}

```sh
lyr=$(cat .work/boot-path)
"$lyr" run lyren/compiler/examples/next/owners.lyr
"$lyr" check lyren/compiler/examples/next/reject/owners.lyr
```

2 番目のサンプルでは `shred novel + shred novel` と書いています．最初の呼び出しで所有権が移ったため，2 回目の `novel` でエラー N30 が出ます．ページ数を読んだ後も呼び出し側で本を使うには，引数を `ref book` にして借用します．この例は手元の Lyren の `full` モードで実行してください．ブラウザの S0 ではメモリの扱いが異なります．

## 最後の使用箇所に印を付ける {#order}

`title novel`，`shred novel`，`title novel` の順に呼ぶと仮定します．引数に `ref` があるかを呼び出しごとに確認してください．最初の読み取りの後は所有権が残り，二つ目で `novel` を手放します．三つ目は借りるだけでも失敗します．

本を本当に手放す処理なら，必要な読み取りを先に済ませます．ページ数が欲しいだけなら，借用してページ数を返す関数に設計を変えられます．どちらを選ぶかは，呼び出し後も本を使うかどうかで決まります．

## タイトルがログに届くまでを追う {#title-view}

[本の例を実行します](/ja/playground/?example=full/owners)．フィールド `b.title` は `string` を所有し，関数はその中身を指す `str` を返します．戻り値の型を `string`，本体を `b.title` に替えてください．借りた本からタイトルをムーブしようとした箇所に N30 が出ます．両方の行を元に戻してから先に進みましょう．

最初の呼び出しで得た `str` は，本が持つ文字列を参照しています．ログの文にタイトルを埋め込むと，その参照の役目は終わります．二度目も同じ文字列を読めます．実行記録には `Lyra` が 2 行並び，続いて `value 212` とあります．この数は最後に呼んだ `shred` の戻り値です．

## 読み取った値を後で使う {#saved-result}

実行用の `title` を使って `let label := title novel` と束縛し，`shred novel` を呼んでから `label` を表示するとします．`title` の呼び出しは終わっているのに，なぜ本をムーブできないのでしょうか．

`label` を作ったところから最後に読むところまで線を引いてみましょう．この間は `str` を通じて[借用が続きます](https://github.com/lyren-lang/lyren/blob/main/lyren/elaborate/loans.md#what-keeps-a-loan)．途中で本を手放すと，最後に文字列を読むときに所有者がいなくなります．そこで先に `label` を表示します．最後の読み取りを済ませれば，まだ `label` がスコープ内にあっても本を渡せます．

## 一冊の本からページ数の 2 倍を求める {#double-pages}

[エラーになった足し算](#section-3)に必要なのは二つの数です．本を一度だけ手放して，答えを 424 にするにはどう書けばよいでしょうか．

`let pages := shred novel` としてから `pages + pages` を返します．本を渡すのは一度で，戻り値は 212 です．`u32` はコピーできるので，足し算の左右で使えます．先に `let other := novel` と書いた場合は，所有権が `other` に移り，最初の呼び出しからすでに `novel` を使えません．

本を手元に残すなら，型が `ref book -> u32` で本体が `b.pages` の関数を用意します．数値には本への参照が含まれません．読み取った 212 を取っておけば，後で本を手放してからでも計算に使えます．

## 実習　左右のボックスを入れ替える {#turn-boxes}

左右に一つずつ数を入れたボックスを置き，入れ替えるたびに回数を記録する装置を考えます．[MEM.OWN.203](https://github.com/lyren-lang/lyren/blob/main/lyren/.x/tests/ownership/owners/refilled_parts.lyr#L51-L96) の `pair` は，二つの `box u32` と数値 `n` を持つレコードです．左の中身，右の中身，回数の順に紙に書くと，初めは `(1, 2, 3)` です．

`p := turn p` を一回行うと `(2, 1, 4)`，二回で `(1, 2, 5)`，三回で `(2, 1, 6)` です．最後に `eat` が左を 100 倍，右を 10 倍して回数を足すと，期待値の 216 になります．各欄が一桁のうちは，百の位を見るだけで左右が入れ替わったかどうかを確認できます．

[入れ替えと再代入を試します](/ja/playground/?example=full/turns)．`report` はその時点の組を借りて表示します．入れ替えと表示を 1 回分取り除くと，得点は 216 から 125 に変わります．次に `replace` から新しい組の代入を取り除くと，最後に `eat` に渡す `p` に N30 が出ます．数値は表示から，各ボックスを破棄した関数はテストの記録から読み取れます．

## 値が戻るたびにボックスを数える {#turn-drops}

二回目に左が 1 に戻ったとき，最初のボックスはまだあるでしょうか．`turn` の引数は `pair` なので，右辺を計算するために `p` の中身を丸ごと渡します．`get` はボックスを借りて数を読み，`box` はその数を入れるボックスを新しく作ります．左辺の `p` に収まるのは新しいレコードです．

最初の 2 つに 3 回分の 6 つを足すと，作ったボックスは合計 8 つです．テストの `destroys` を `pair, box, box` の三つずつに区切り，`drops` の同じ位置を見てどの関数が破棄したかを調べます．最初の三組は `turn`，最後の一組は `eat` です．毎回作り直せば左右の値を読む手順は単純ですが，そのたびに領域が必要です．`turn` の型にも `alloc` と確保に失敗する可能性を示す `fail oom` が現れます．

## 代入の途中で失敗したら {#replacement-failure}

[MEM.OWN.204](https://github.com/lyren-lang/lyren/blob/main/lyren/.x/tests/ownership/owners/refilled_parts.lyr#L99-L143) では `p := bad p` を `with attempt` で囲みます．`bad` は古いレコードを受け取ってから，エラーコード 2 で失敗します．続く `u32 1` には到達せず，`r` は `err 2` になります．失敗を受け取った時点で，古いレコードと二つのボックスはすでに `bad` が破棄しています．

そこで空いた場所に `(4, 5, 6)` を表すレコードを書き込みます．この代入で古いボックスをもう一度破棄すると，二重に破棄したことになります．新しい組を `eat` に渡した結果は `(err 2, 456)` で，破棄の記録には `bad` と `eat` が三回ずつ並びます．

## 練習　同じ 456 を見分ける {#replacement-owner}

失敗する処理を丸ごと省き，初めのレコードを直接上書きします．`eat` の答え，破棄するボックスの総数，最初の組を破棄する関数のうち，変わるのはどれでしょうか．

[MEM.OWN.205](https://github.com/lyren-lang/lyren/blob/main/lyren/.x/tests/ownership/owners/refilled_parts.lyr#L146-L183) でも答えは 456，ボックスは合計四つです．今度は上書きの直前まで `p` に古い値が残っています．代入を行う `main` がその組を破棄するため，`drops` の先頭三つだけが `bad` から `main` に変わります．

## 参照資料 {#section-4}

:::sources
[owners.lyr](https://github.com/lyren-lang/lyren/blob/main/lyren/compiler/examples/next/owners.lyr) ·
[N30](https://github.com/lyren-lang/lyren/blob/main/lyren/compiler/examples/next/reject/owners.lyr) ·
[Transcript](https://github.com/lyren-lang/lyren/blob/main/lyren/compiler/examples/next/transcript.txt) ·
[Full dialect](https://github.com/lyren-lang/lyren/blob/main/lyren/build/commands.md)
:::
