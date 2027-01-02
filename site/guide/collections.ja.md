# リストとイテレータ

走査を終えたときに何を残したいかで，リストの操作を選びます．Lyren では，各要素を借りて読む，新しいリストに移す，そのまま計算に使う，という選択ができます．イテレータのモジュールを使うと，走査は入力側に任せたまま，各要素に対する処理を組み替えられます．

## list の構成と nil，cons，build {#construct}

[list.lyr](https://github.com/lyren-lang/lyren/blob/main/lyren/std/list.lyr) の `list a` には 2 つの形があります．空なら `nil`，先頭の要素と同じ要素型のリストが続くなら `cons (x, rest)` で照合します．`let env.std.list` でモジュール名付きの関数を使い，`let env.std.list.(cons, nil)` で構築子を取り込めます．

`list.build n f` は 0 から `n` の直前まで順に `u32` の添字を `f` に渡します．[rows.lyr](https://github.com/lyren-lang/lyren/blob/main/tests/stdlib/list/rows.lyr) の `odds 5` は添字 0 から 4 に対して `2 * i + 1` を計算するので，結果は 1，3，5，7，9 の順です．個数が 0 なら `f` を呼びません．`build` の型には `f` のエフェクトに加え，リストの構築に伴う `alloc` と `fail oom` が現れます．

## look，at，any，all による借用 {#borrow}

`list.look step start xs` は各段階で累積値と `ref a` を渡します．`list.each` は `()` を返す処理に各要素を貸します．どちらも後から `list.size xs` で長さを調べられます．`list.at n xs` の結果は `option (ref a)` です．借りた要素を使い終えてからリストを移動します．

[places.lyr](https://github.com/lyren-lang/lyren/blob/main/tests/stdlib/list/places.lyr) では 3 要素のリストの添字 2 で最後の組が得られ，添字 3 では `none` になります．読み終えた後で `list.reverse xs` が元のリストを消費します．結果の添字 0 を読むと，今度は `item 2` と書かれた組が得られます．

[looks.lyr](https://github.com/lyren-lang/lyren/blob/main/tests/stdlib/list/looks.lyr) は判定のたびに値を記録します．4，5，6 に対する条件が `4 < n` なら，`any` は 5 で，`all` は 4 で止まります．`nil` に対しては一度も判定せず，`any` は偽，`all` は真を返します．すべての要素が条件を満たし，かつ要素が少なくとも 1 つ必要なら，空でないことも確認します．

## append，take，zip，sort と所有権の移動 {#move}

`xs |> list.append ys` では `xs` の要素が先に並びます．両方の入力が移動するため，[moved.lyr](https://github.com/lyren-lang/lyren/blob/main/tests/stdlib/list/moved.lyr) の `xs |> list.append xs` は，要素が `u32` でも N30 になります．同様に，ひとつのリストに `take` と `drop` を続けて適用しようとすると，後の呼び出しで元のリストを使えません．[リストの法則](https://github.com/lyren-lang/lyren/blob/main/lyren/std/list.md) が比較するのは値です．両辺を確かめるときは入力を作り直します．

奇数が 5 個なら `take 9` では全部残り，`drop 9` では空になります．`xs |> list.zip ys` は `xs` 側を先にした組を作り，どちらかが尽きたところで終わります．`list.sort` は借用した 2 要素を比較し，同順位なら元の順序を保ちます．[voters.lyr](https://github.com/lyren-lang/lyren/blob/main/tests/stdlib/list/voters.lyr) で Eve が Mio より先に来るのは，年齢が 31 歳で並んだ後に名前でも比較するためです．

## map と find，try_map の最初のエラー {#failure}

使う関数を `let env.std.list.(filter, fold, map, sort)` で取り込みます．
有権者の例では，`filter adult` で絞り，`sort by_age` で並べ替えた後も，
要素の型は `person` です．そのため，型を追記せずに `map .name` と書けます．
最後の `fold` には一人ずつ名前が渡ります．

`list.map` は各要素を変換関数に移します．`list.filter` は判定に要素を貸しますが，リスト自体は消費します．`list.find` も消費し，最初の一致を `option a` として返します．変換が失敗し得る場合は `result b c` を返す関数を `list.try_map` に渡します．すべて成功した場合に `ok` の中に変換済みのリストが入ります．

[tried.lyr](https://github.com/lyren-lang/lyren/blob/main/tests/stdlib/list/tried.lyr) に `coins 3`，`sold_out`，`coins 5` を渡すと，[実行記録](https://github.com/lyren-lang/lyren/blob/main/tests/stdlib/list/transcript.txt) には `read 3`，`one: sold out` と出ます．その後に `read 5` は出ず，エラーに途中までのリストも残りません．この記録では `tried.lyr` と `places.lyr` は評価器で，`rows.lyr` は評価器とネイティブの両方で実行されています．ネイティブで使いたい場合は操作と要素型の組ごとに対応状況を確認します．

## iter.filtering と mapping をひとつの fold にまとめる {#steps}

[イテレータの関数](https://github.com/lyren-lang/lyren/blob/main/lyren/std/iter.lyr) は各段階の処理を組み替えます．左からの畳み込みを担当するのは入力側です．次は [steps.lyr](https://github.com/lyren-lang/lyren/blob/main/tests/stdlib/iter/steps.lyr) の全文です．

```lyren full
let env.core.(
  bool.(bool),
  effect.(log),
  mem.(ref),
  num.(u32),
)
let env.std.(
  io.(println),
  iter.(filtering, mapping),
  list.(cons, fold, nil),
)

let keep : ref u32 -> bool :=
  | x -> x + 0 < 5

let twice : u32 -> u32 / log :=
  | x ->
    println "twice"
    2 * x

let append : u32 -> u32 -> u32 :=
  | acc x -> 10 * acc + x

let main :=
  | () ->
    cons (u32 1, cons (u32 8, cons (u32 2, nil)))
      |> fold (filtering keep (mapping twice append)) 0
```

`fold` はリストを消費します．外側の判定には 1，8，2 がすべて届きます．`twice` に進むのは 1 と 2 だけなので，この例で定義した数値用の `append` は 2 と 4 を受け取り，累積値は 0，2，24 と変化します．8 を除いたときは累積値を保ち，走査を続けます．[畳み込みの解説](https://github.com/lyren-lang/lyren/blob/main/lyren/std/iter.md) にあるように，中間のリストを作らずに済みます．

## 練習問題　読み飛ばしと走査の終了を見分ける {#skip}

中央の 8 を 3 に置き換えたときのログの回数と結果を予想してください．次に，8 だけのリストを考えます．

前者は 3 個とも条件を満たします．取り込む数字は 2，6，4 で，ログは 3 回，結果は 264 です．後者ではログが出ず，初期値の 0 が残ります．元の例では[両方の実行記録](https://github.com/lyren-lang/lyren/blob/main/tests/stdlib/iter/transcript.txt) でログが 2 回，結果は 24 です．もし 8 で走査を終えていたら結果は 2 です．

## map がオーバーロードを選ぶ仕組み {#overload}

プル型のイテレータでは，値を使う側が次の要素をひとつずつ要求します．[squares.lyr](https://github.com/lyren-lang/lyren/blob/main/tests/stdlib/iter/squares.lyr) の `from advance (u32 2) |> filter even |> map square |> sum` を左から読みましょう．入力は 2 から始まり，7 の直前で止まります．偶数の 2，4，6 が残るので，平方の合計は 4 + 16 + 36 = 56 です．

入力が 255 という値の 1 バイトだけならどうなるでしょうか．同じ `map square` でも，今度は `square` の `u8` の節が選ばれます．この節は乗算の前に値を `u32` に広げるので，合計は 65,025 です．どちらのパイプラインも[同じ sum](https://github.com/lyren-lang/lyren/blob/main/lyren/std/iter/sum_ops.lyr) を使います．加算でオーバーフローが起きると，次の要素を要求する前に止まります．

## 練習問題　reduce_with の初期値と min_by，max_by の同順位 {#reduce}

[edges.lyr](https://github.com/lyren-lang/lyren/blob/main/tests/stdlib/iter/edges.lyr) は `xs |> reduce_with list.fold join` で引き算をします．空の入力，7 だけの入力，10，3，2 の入力を合わせて `join` は何回呼ばれるでしょうか．

最初の 2 例は一度も呼ばずに `none` と `some 7` を返します．最後の例では先頭が初期値です．10 から 3 を引き，次に 7 から 2 を引くので，合計 2 回で `some 5` が得られます．初期値を 0 に固定すると，空の場合も最初の引き算も変わってしまいます．

[ties.lyr](https://github.com/lyren-lang/lyren/blob/main/tests/stdlib/iter/ties.lyr) はキーがともに 4 のカードをキーだけで比較します．`min_by list.fold rank` は先頭の通し番号 1 を，`max_by list.fold rank` は末尾の通し番号 2 を残します．キーだけを検査すると，選択が逆になっても見逃します．
