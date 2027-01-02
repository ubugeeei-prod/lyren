# エフェクトとハンドラ

関数は，計算の途中で必要になった値を呼び出し側に要求できます．どんな要求を出すかを関数の型に書き，ハンドラでその要求に応えます．

## 関数の型からエフェクトを読み取る {#section-1}

```lyren
let env.core.(arith.(div), num.(u32))

let rate : () -> u32 / rate

let total : u32 -> u32 / rate :=
 // ^?
  | net -> net + div (net * rate ()) 100
```

`total` は税抜きの金額を受け取り，税込みの金額を返します．型の末尾にある `/ rate` は，計算の途中で税率を要求する可能性を表します．実際に税率を要求しているのが `rate ()` です．

## ハンドラで応答する {#section-2}

```lyren
let env.core.num.(u32)

let taxed : u32 -> (() -> a / (rate, e)) -> a / e :=
 // ^?
  | percent -> (
    | (rate () k) -> k percent
    | x           -> x
  )
```

`with taxed 10` の下にある `total 200` を評価すると，税率の要求をハンドラの最初の節が受け取ります．`k` は要求を出した後に残っている計算で，「継続」と呼びます．`k 10` で税率として 10 を渡して計算を再開すると，結果は 220 になります．税率を 19 に変えれば 238 です．最後の節は計算結果をそのまま返します．

引数の型には `(rate, e)` があり，戻り値の型には `e` だけが残ります．これは，ハンドラが `rate` を処理し，それ以外のエフェクトを呼び出し側に引き継ぐことを表しています．

## ローカルで型を確かめる {#section-3}

```sh
lyr=$(cat .work/boot-path)
"$lyr" run lyren/compiler/examples/next/effects.lyr
"$lyr" check lyren/compiler/examples/next/reject/effects.lyr
```

2 番目のサンプルでは `total` の型から `/ rate` が抜けているため，エラー N30 が出ます．現在の実装では，継続を保存して後から呼び出すことはできません．ブラウザの S0 はハンドラの構文に対応していません．

## 継続に渡す数を変える {#trace-rate}

価格を 200 に固定し，税率を 0，5，19 と変えます．`rate ()` でいったん計算が止まったところに，それぞれの数を代入してみましょう．残る計算は `200 + div (200 * 5) 100` のような形になります．結果は順に 200，210，238 です．

`k` に渡すのは税率です．合計の 210 を渡した場合，残りの計算でもう一度価格と組み合わされます．どこから再開するのか迷ったら，元の式で要求の式（`rate ()`）の部分だけを空欄に置き換えてみてください．

## 二つの合計金額と main の戻り値を追う {#two-results}

[手元で実行した結果](#section-3)を見ると，合計金額は 220 と 238 なのに，最後の行は `value ()` です．まず一つ目のログの中を追いましょう．`rate ()` への答えは 10 です．掛け算の結果は 2000，税額は 20 なので，ハンドラの最後の節が受け取る値は 220 です．この数がメッセージの中に埋め込まれます．

二つ目の計算も税抜きの 200 から始まります．積は 3800 で，国名の後に 238 が表示されます．`main` が最後に行うのはこのメッセージの出力で，その戻り値が `()` です．試しに `main` の本体を `with taxed 19` とその下の `total 200` だけにすると，今度は 238 がそのまま戻り値になります．

税率を 5 にしたのに，最初の金額が 620 になったらどうでしょうか．税抜きの 200 を引くと 420 です．税額は税率の数値の 2 倍になるので，[継続](#trace-rate)に渡った数は 210 だと逆算できます．ここで渡す数を 5 に戻せば，残りの計算で税額の 10 が加わります．

## 税率の要求を型に書く関数 {#missing-rate}

[エラーになる例](https://github.com/lyren-lang/lyren/blob/main/lyren/compiler/examples/next/reject/effects.lyr)でも，呼び出し側にはすでに `with taxed 10` があります．それでも N30 が `total` の型を指すのはなぜでしょうか．

要求を出すところから外側へたどります．掛け算を終えるには `rate ()` の答えが必要です．`total` の中には，この要求に応える箇所がありません．型が `u32 -> u32` だけでは，別の場所から呼ぶ人にハンドラが必要だと伝わりません．そこで `total` の型に `/ rate` を戻します．[ハンドラ](#section-2)を通ったところで初めて，この要求を呼び出し側のエフェクトから外せます．

## 一品だけ税率を変える {#nearest-rate}

税抜き 200 の品を二つ買います．合計を求める式全体を `taxed 10` で囲み，二つ目の `total 200` だけをさらに `with taxed 19` で囲みます．二つ目の要求に応えるのはどちらでしょうか．

要求に応えられる[最も内側のハンドラ](https://github.com/lyren-lang/lyren/blob/main/lyren/.x/tests/effects/handlers/requests.lyr)を探します．一品目は 220 です．二品目には内側のハンドラが 19 を返すので，足し合わせる金額は 238，合計は 458 です．二品目の税率を外側にもう一度尋ねることはありません．内側のハンドラを外すと，二度の要求にそれぞれ 10 が返り，合計は 440 になります．型に書いた一つの `rate` で，何度でも税率を要求できます．

## 実習　中断した処理も一回と数える {#count-attempts}

取り込みに失敗した行を再試行するかどうか，試行回数を見て決めるとします．一行目で中断したとき，呼び出し側には失敗した結果と，すでに一回試したという記録の両方が必要です．[EFF.HANDLE.016 の ordered](https://github.com/lyren-lang/lyren/blob/main/lyren/.x/tests/effects/handlers/requests.lyr#L91-L130) を使って，この条件を満たす関数を `main` と `other` から選びましょう．

どちらも `work` を呼びます．`work` は `get ()` で現在の回数を読み，1 を足した数を `put` に渡し，必ず `stop ()` で中断します．型の末尾には三つの操作が並びます．このうち回数を扱う二つを `keep` が，中断を `caught` が引き受けます．

## 再開するときの二つの引数を分ける {#counter-arguments}

紙に「次に覚えておく数」と「要求した式に返す値」の二列を作ります．`keep` の節で `k` の後に並ぶ二つの引数を，左から順に書き込んでください．初期値が 0 なら，`get` の節の `k s s` は両方とも 0 です．右の 0 が足し算に使われ，左の 0 は次の要求まで保たれます．

次は `put 1` です．`k t ()` なので左は 1，右は `()` になります．書き込みを済ませた `work` は新しい回数を受け取らずに先へ進めます．ここで `stop` の節を見ると，継続の位置は `_` です．表に次の行を書き足すことはありません．`caught` は残りの計算を再開せず，`err ()` を返します．

## 失敗の値を包む位置 {#counter-order}

`main` では内側の `caught` が返した `err ()` を，外側の `keep` が最後の節の `x` として受け取ります．ここで左の列を読み，`(x, s)` を作ると，テストの期待値 `(err (), 1)` と一致します．これなら再試行の判断に 1 を使えます．

`other` では `keep` が内側にあります．中断すると，組を作る節に戻らないまま外側の `caught` が結果を返します．型は `result ((), u32) ()` なので，数が入る場所は成功した側にしかありません．この定義から分かる失敗時の戻り値は `err ()` です．回数が 0 に戻ったと読み取ることも，すでに行った外部への書き込みが取り消されたと考えることもできません．

## 練習　成功した行だけを集計する {#counter-policy}

初期値を 4 にして，最後の `stop ()` を `()` に置き換えたら，それぞれどんな値になるでしょうか．成功したときだけ集計に使う数を返したいなら，どちらの型を選びますか．

`main` では成功を先に包むので `(ok (), 5)`，`other` では組を先に作るので `ok ((), 5)` です．後者を選ぶと，呼び出し側は成功の分岐に入って初めて 5 を取り出せます．同じ初期値で中断を元に戻せば，前者は `(err (), 5)`，後者は `err ()` となり，どの数を集計に使えるかの違いが表れます．

## 読み込みが止まった行を探す {#import-rows}

[数量を読み込むプログラムを実行します](/ja/playground/?example=full/import_rows)．二つの報告は同じ `load` を使って，一行ずつ数量を足します．`add` は行の内容を調べる前に `put (get () + 1)` で試行回数を増やします．

3 行目の値は `?` です．監査用の `audit` には `attempted 3` と出るので，どの行を直せばよいか分かります．集計用の `summary` が返せるのはエラーだけです．どちらにも途中までの合計 20 は出ません．

`?` を `3` に替えると，どちらも 4 行で合計 30 と報告します．次に `4294967295` を試してください．この数量だけなら `u32` に収まりますが，20 に足すと範囲を超えます．どちらの報告から行番号を読み取れるでしょうか．

## 長いエフェクト列の読み方 {#named-rows}

[HTTP サーバー](https://github.com/lyren-lang/lyren/blob/main/lyren/compiler/examples/http/app.lyr)では，リクエストを拒否したときはエラー応答を返し，メモリが足りなくなったときは呼び出し元に失敗を伝えます．次の小さな例で，二つの失敗をどこで処理するか追ってみましょう．入力が 0 のときはメモが見つからないという失敗を番号 4 で伝え，1 のときはわざとメモリ不足を起こします．

```lyren
let env.core.(
  effect.(attempt, diverge, effect, fail, state),
  failure.(oom),
  mem.(alloc),
  num.(u8, u32),
  result.(err, ok),
)

let note_store : effect := (state, alloc, fail oom)

let read : u32 -> u32 / note_store, fail u8, diverge :=
  | 0 -> fail (u8 4)
  | 1 -> fail (oom ())
  | n -> n

let respond :=
  | (n : u32) : u32 -> match with (attempt u8) (read n) with
    | ok value -> value
    | err _    -> 404

let {pub} reply : u32 -> u32 / state, alloc, fail oom, diverge :=
  | n -> respond n

let main :=
  | () -> (reply 0, with (attempt oom) (reply 1), reply 7)
```

まず `read` を見ます．`note_store` を展開すると `state, alloc, fail oom` です．その後ろに `fail u8` と `diverge` が並びます．共通の操作に名前を付けておくと，この関数が追加で何を許すかが見えます．毎回五つすべてが起きるとは限りません．

`respond` の節には引数と戻り値の型を書き，エフェクトは推論に任せています．ハンドラが引き受けるのは `fail u8` だけなので，`state, alloc, fail oom, diverge` が残ります．公開する `reply` の型にはこの四つを明記します．後で共通の操作が増えても，公開した型を超えたことにここで気づけます．

`notes.lyr` に保存し，`lyr run notes.lyr` で実行すると，結果は `(404, err oom, 7)` です．最初の失敗は `respond` で，次の失敗は `main` で処理し，最後の呼び出しは成功します．

二つの変更を別々に試してみましょう．まず，`reply` の型から `fail oom` だけを消します．診断には，メモリ不足がどの呼び出しから伝わるかが示されます．

```text
Calling respond can raise oom. Handle it here or include fail oom in the result row
```

次に，消した箇所を元に戻し，`env.core.effect` から `log` をインポートして `note_store` に加えます．関数の本体は一つも変えていないのに，なぜまた `reply` でエラーになるのでしょうか．`read` の型がログの出力を許すようになったからです．`respond` が処理するのは相変わらず `fail u8` だけなので，追加したエフェクトが公開関数まで伝わります．[四つのテスト](https://github.com/lyren-lang/lyren/blob/main/lyren/.x/tests/effects/rows/named.lyr)（EFF.ROW.832–835）で見比べられます．

## 参照資料 {#section-4}

:::sources
[effects.lyr](https://github.com/lyren-lang/lyren/blob/main/lyren/compiler/examples/next/effects.lyr) ·
[N30](https://github.com/lyren-lang/lyren/blob/main/lyren/compiler/examples/next/reject/effects.lyr) ·
[Transcript](https://github.com/lyren-lang/lyren/blob/main/lyren/compiler/examples/next/transcript.txt) ·
[Handlers](https://github.com/lyren-lang/lyren/blob/main/lyren/elaborate/handlers.md)
:::
