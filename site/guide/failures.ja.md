# 失敗から回復する

符号なし整数を 4 等分します．割り切れないときは，どの数を半分にできなかったのかを知らせます．最初の計算が失敗しても次の計算に進み，それぞれの結果を表示するプログラムを組み立てましょう．

## 偶数だけを半分にする {#halve}

[failures.lyr](https://github.com/lyren-lang/lyren/blob/main/lyren/compiler/examples/next/failures.lyr) の末尾を開き，いちばん小さな操作から書き写します．まずは 6 と 3 を二進数で紙に並べて，どちらが半分にできるかを調べます．

```lyren
let env.core.(
  effect.(attempt, fail),
  failure.(oom),
  mem.(alloc),
  num.(u32),
  result.(err, ok, result),
  text.(string),
)

let env.std.io.(println)

let halve : u32 -> u32 / fail string, alloc, fail oom :=
  | n -> match n & 1 with
    | 0 -> n >> 1
    | _ -> fail "${n} is odd"
```

`n & 1` はいちばん右の 1 ビットだけを残す操作です．6 を二進数で書くと 110 なので，右端は 0 です．最初の節でビットを右に 1 つずらすと，二進数の 11，つまり 3 が残ります．一方，3 の右端は 1 です．こちらは次の節に進み，`fail` に `3 is odd` という文字列を渡して失敗を知らせます．

3 をそのまま右にずらすと，答えは 1 になり，余りの情報が消えてしまいます．先にビットを調べておけば，均等に分けられなかった理由を伝えられます．0 を入れたときは最初の節に入り，答えも 0 です．

## 2 回の呼び出しから失敗を伝える {#quarter}

`halve` の上に次の定義を置きます．両方の型で，スラッシュの後ろを読んでみましょう．どちらの関数も，成功すれば `u32` を返し，失敗したときには `string` で理由を伝えます．

```lyren
let quarter : u32 -> u32 / fail string, alloc, fail oom :=
  | n -> halve (halve n)
```

括弧の内側から順に計算します．12 を入れると，最初の呼び出しで 6，次の呼び出しで 3 になります．ここで計算は終わりです．3 回目の割り算は必要ないので，最後の答えが奇数でも構いません．

6 から始めると，最初の答えが 3 になります．今度は外側の呼び出しが 3 を受け取って失敗します．5 から始めると内側ですでに失敗し，外側に渡す数が得られません．どちらの呼び出しも同じ型の値で失敗を知らせるので，型には `fail string` を 1 回書けば両方を表せます．

## 失敗を値として受け取る {#attempt}

[二つの割り算を試します](/ja/playground/?example=full/failures)．インポートのすぐ後に次の `main` を置きます．それぞれの `with attempt` の下で，一段右に寄った行を見てください．その行の計算全体が `attempt` の内側で動きます．

```lyren
let main :=
  | () ->
    let twelve := with attempt string
      quarter 12
    let six := with attempt string
      quarter 6
    println (told twelve)
    println (told six)
```

[結果の型に関する規則](https://github.com/lyren-lang/lyren/blob/main/lyren/elaborate/results.md)から，どちらの `with attempt` の式も型は `result u32 string` です．`told` に渡している 2 行の横に，`twelve` と `six` の値を書き出しましょう．最初は `ok 3`，次は `err "3 is odd"` です．ここまで来れば，呼び出し側ではどちらの結果もパターンで場合分けできます．

試しに紙の上で，内側の `halve` だけを `with attempt` で囲んでみましょう．すると内側の式の型は `result` になりますが，外側の `halve` が受け取るのは数です．計算全体を囲むと，途中の 2 回の割り算では数をそのまま受け渡せます．

## 成功と失敗の両方に表示文を用意する {#told}

`main` と `quarter` の間に，残っていた `told` の定義を入れます．先ほど書き留めた 2 つの値が，それぞれどの節に進むかを追います．

```lyren
let told : result u32 string -> string / alloc, fail oom :=
  | ok n      -> "a quarter is ${n}"
  | err cause -> cause
```

`ok` の節は数に `n` という名前を付けて，文の中に埋め込みます．`err` の節は，すでに `halve` が作った文を取り出し，そのまま返します．どちらの経路でも `println` に渡す値は文字列です．計算に成功して答えが 0 になったときにも専用の文が得られるので，割り算の失敗と区別できます．

## 出力の中の 2 つの 3 を読み分ける {#output}

手元のツールチェーンを準備し，リポジトリのルートで `lyr run lyren/compiler/examples/next/failures.lyr` を実行します．[実行記録](https://github.com/lyren-lang/lyren/blob/main/lyren/compiler/examples/next/transcript.txt#L14-L18)の先頭は `a quarter is 3` と `3 is odd` です．同じ 3 が，最初の計算では最後に得られた答え，次の計算では先に進めなくなった原因を表しています．

最後の行は `value ()` です．`main` の最後の処理は文を表示することです．答えの 3 は最初の文を作るところで使ったので，最後の行に `value 3` を探しても，割り算に成功したことは確認できません．

## 練習　先に失敗させる {#order}

手元のコピーで最初の入力を 10，次を 8 にして，表示される文を両方とも予想します．次に 10 を 5 に変えてみましょう．最初の文だけを読んで，何回目の割り算で失敗したか分かるでしょうか．

10 の半分は 5 なので，最初の文は `5 is odd` です．最初の失敗をすでに値として受け取っているので，次の計算にも進み，`a quarter is 2` と表示できます．5 から始めても最初の文は同じですが，今度は内側で失敗しています．この 2 つを区別するには，元の入力も文と一緒に残しましょう．

## 練習　型の宣言を直す {#signature}

[検査に通らない例](https://github.com/lyren-lang/lyren/blob/main/lyren/compiler/examples/next/reject/failures.lyr)で `main` が呼ぶのは `halve 12` です．入力は偶数です．`lyr check lyren/compiler/examples/next/reject/failures.lyr` を実行すると，この定義は検査を通るでしょうか．

[N30 の診断](https://github.com/lyren-lang/lyren/blob/main/lyren/compiler/examples/next/transcript.txt#L19-L23)は `halve` の型を指しています．ほかの入力に対して本体が実行し得る `fail "odd"` が残っているからです．戻り値の型の後ろに `/ fail string` を戻すと，関数に起こり得る失敗を表せます．失敗したときに何を表示するかは，先ほどのように呼び出し側で `with attempt` と `told` を使って決めます．
