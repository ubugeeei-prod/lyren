# 標準ライブラリ案内

目的の処理と，呼び出し側で区別したい失敗の種類から関数を選びます．`full` モードのインポート名を手がかりに，定義と使用例をたどり，評価器とネイティブのどちらで動作が確認されているかを調べます．

## env.std のモジュールを探す {#imports}

[標準ライブラリの索引](https://github.com/lyren-lang/lyren/blob/main/lyren/std/modules.md) にはファイルとインポート名の対応があります．ファイル末尾の `env.module` でモジュール名を，`{pub}` が付いた束縛で公開名を確認できます．`let env.std.parse` と書けば `parse.natural` のように呼べます．`let env.std.num.arithmetic.(less, plus, times)` と選んで取り込むと，その名前を直接使えます．

[モジュールの解決処理](https://github.com/lyren-lang/lyren/blob/main/lyren/build/commands.md) はワークスペースの `std` メンバーか，`lyr` に付属するライブラリを探します．ファイルが見つからない場合も，見つかったファイルが S0 の場合も N31 になり得ます．呼び出しを書き換える前に dialect を確認します．検査には `lyr check FILE.lyr`，ネイティブ実行には `lyr run FILE.lyr`，参照評価器での実行には `lyr run --interpret FILE.lyr` を使います．目的の例の名前と終了状態を照合してください．

## 値の有無を扱う option と原因を伝える result {#results}

[option と result](/ja/learn/std-option/) のページでは，この 2 つを使って小さな時計を作ります．

値があるときだけ変換するには [option.map](https://github.com/lyren-lang/lyren/blob/main/lyren/std/option.lyr) を，次の操作自体も `none` を返し得るなら `option.and_then` を使います．[option_effects.lyr](https://github.com/lyren-lang/lyren/blob/main/tests/cli/option_effects.lyr) の `some 3` は変換と判定に進みます．`none` のときは `or_else` が代わりの値を用意する関数を呼び，`some 7` を得ます．[記録](https://github.com/lyren-lang/lyren/blob/main/tests/cli/transcript.txt) ではこの呼び出しは 1 回で，合計は 10 です．

値がない理由を伝えるには [result.from_option](https://github.com/lyren-lang/lyren/blob/main/lyren/std/result.lyr) の最初の引数に原因を渡します．`result.and_then` は `err` をそのまま返し，次の操作を省きます．原因の表現を変えるには `result.map_err` が使えます．`fail` のエフェクトを持つ関数は [failures.lyr](https://github.com/lyren-lang/lyren/blob/main/lyren/compiler/examples/next/failures.lyr) のように `with attempt` で結果を値として受け取れます．

## 区切り付きの入力を読む text と parse {#parse}

[ports.lyr](https://github.com/lyren-lang/lyren/blob/main/tests/stdlib/parse/ports.lyr) は各欄を独立に検査します．[text.split](https://github.com/lyren-lang/lyren/blob/main/lyren/std/text.lyr) は末尾のコンマの後にある空欄にも処理を適用します．ここでは結果をログに書くので，累積値は `()` です．

```lyren full
let env.core.(
  effect.(fail, log),
  failure.(oom),
  mem.(alloc),
  result.(err, ok),
  text.(str),
)
let env.std.(io.(println), parse, text)

let main :=
  | () -> text.split "," told () "80, 8080, 80a, 65536,"

let told : () -> str -> () / log, alloc, fail oom :=
  | _ part -> (
    let port := text.trim part;
    match parse.natural 65535 port with
      | ok n     -> println "listen on ${n}"
      | err what -> println "[${port}] ${parse.message what}"
  )
```

[parse.natural](https://github.com/lyren-lang/lyren/blob/main/lyren/std/parse.lyr) は符号のない十進数を指定した上限まで受け付け，`result u64 problem` を返します．欄の末尾まで検査し，上限 65535 の指定では 0 も有効です．下限と上限を指定する符号付きの入力には `parse.whole` を使います．基数を変える `parse.based` では，上限の前に基数を渡します．

## 練習問題　数値の読み取りで 3 種類の失敗を区別する {#errors}

どの欄にどんなメッセージが必要でしょうか．5 つの欄の結果を予想してから，[両方の実行記録](https://github.com/lyren-lang/lyren/blob/main/tests/stdlib/parse/transcript.txt) と照合してください．

両端の空白を除くと 80 と 8080 は有効です．`80a` の `stray 2` は空白を除いた欄の中で最初に数字以外のバイトが現れた位置です．`65536` はすべて数字ですが `outside too_large` です．末尾の空欄は `unfinished` になります．どの失敗も 0 で置き換えると，正しく入力された 0 と区別できなくなります．

## 表示を整える fmt とサイズを計算する num.arithmetic {#numbers}

[fmt.grouped](https://github.com/lyren-lang/lyren/blob/main/lyren/std/fmt.lyr) は数字の並びに区切りを挿入します．[sizes.lyr](https://github.com/lyren-lang/lyren/blob/main/tests/stdlib/fmt/sizes.lyr) は桁を区切ってから `fmt.right 10` で列を右にそろえます．[出力](https://github.com/lyren-lang/lyren/blob/main/tests/stdlib/fmt/transcript.txt) には `7,340,032` と表示されます．コンマを含むと `parse.natural` に渡しても失敗するので，計算用には元の数値を残します．

`u32` でサイズを計算する場合，[num.arithmetic](https://github.com/lyren-lang/lyren/blob/main/lyren/std/num/arithmetic.lyr) には `fail overflow` を持つ演算があります．次の [bitmap.lyr](https://github.com/lyren-lang/lyren/blob/main/tests/stdlib/arithmetic/bitmap.lyr) の抜粋では，画素ごとに 4 バイトを掛け，ヘッダーの 54 バイトを加えます．

```lyren
let env.core.(effect.(fail), num.(u32))

let bitmap : u32 -> u32 -> u32 / fail overflow :=
  | width height ->
    width
      |> times height
      |> times 4
      |> plus 54
```

## 練習問題　サイズの計算が失敗した箇所を特定する {#overflow}

1000000 バイトの領域に収める前提で，40000 × 30000 の画像と 640 × 480 の画像のサイズを計算する場合を比べます．それぞれどの演算で失敗するでしょうか．

前者の画素数は収まりますが，4 倍すると 4800000000 になり，`u32` の最大値を超えます．後者の画像はヘッダー込みで 1228854 バイトです．失敗するのはその後，`all |> less (bitmap width height)` で領域の容量から画像のサイズを引くときです．[演算の記録](https://github.com/lyren-lang/lyren/blob/main/tests/stdlib/arithmetic/transcript.txt) では両方の実行方式で `too large` と `too small` を区別しています．

## 格納順と更新方法で選ぶ queue，map，hash_map {#storage}

到着順に処理するには [queue.push と queue.pop](https://github.com/lyren-lang/lyren/blob/main/lyren/std/queue.lyr) を使います．`nobody` と `first (item, rest)` を場合分けし，返された残りの列を引き継ぎます．[tickets.lyr](https://github.com/lyren-lang/lyren/blob/main/tests/stdlib/queue/tickets.lyr) では Ada が抜けた後に Mio が加わり，[評価器の記録](https://github.com/lyren-lang/lyren/blob/main/tests/stdlib/queue/transcript.txt) では Leo が Mio より先です．

キー順に読む場合，[map.insert](https://github.com/lyren-lang/lyren/blob/main/lyren/std/map.lyr) の結果は `added next` か `replaced (before, next)` です．[phones.lyr](https://github.com/lyren-lang/lyren/blob/main/tests/stdlib/map/phones.lyr) の[ネイティブ実行](https://github.com/lyren-lang/lyren/blob/main/tests/stdlib/map/transcript.txt) では Ada の古い番号が報告され，`map.look` の一覧には新しい番号が出ます．その場で集計する [hash_map.update](https://github.com/lyren-lang/lyren/blob/main/lyren/std/hash_map.lyr) にはハッシュ関数と等値判定を渡します．[words.lyr](https://github.com/lyren-lang/lyren/blob/main/tests/stdlib/hash_maps/words.lyr) は `"tea"`，`"milk"`，`"tea"` の順に数え，[両方の実行](https://github.com/lyren-lang/lyren/blob/main/tests/stdlib/hash_maps/transcript.txt) でキーは 2 種類，`"tea"` の個数は 2 になります．

## 到着順に画像の容量を差し引く {#bitmaps}

[画像の容量計算](/ja/playground/?example=full/bitmaps) を開きます．
プログラムは `requests` をコンマで区切り，前後の空白を除いてキューに入れます．
先頭の要求を取り出すと，`charge` が幅と高さを読み，上の計算を順に試します．
引き算が成功したときだけ残りの容量が変わります．例では `30x?` で高さの
エラーを報告します．その後の 2 枚は収まり，52,634 バイト残ります．

`budget` を `62` に，`requests` を `"1x1, 2x1"` に変えてください．
最初の画像に 58 バイト使うので，次の画像は収まりません．順番を逆にすると，
最初の画像が 62 バイトすべてを使います．どちらも 1 枚だけ収まりますが，
残りの容量を見ればどちらを先に処理したか分かります．

次は `"65536x65536, 1073741824x1, 1073741811x1"` を試してください．
最初の画像は画素数が `u32` の最大値を 1 超えます．2 枚目は画素数が
収まりますが，画素ごとに 4 バイト使うと上限を超えます．3 枚目だけが
ヘッダーの 54 バイトを足すところまで進み，そこで上限を超えます．
3 枚とも残りの容量と比べる前に失敗するので，容量は減りません．

## ファイルを扱う fs，path，host {#files}

パスの組み立てには [path.join](https://github.com/lyren-lang/lyren/blob/main/lyren/std/fs/path.lyr) を使います．[fs.read](https://github.com/lyren-lang/lyren/blob/main/lyren/std/fs/fs.lyr) は `string` のパスを受け取り `result bytes io_error` を返します．`fs.read_to_string` はパスを借用し，内容が UTF-8 として正しいかを調べます．どちらも `fs.read` エフェクトを宣言します．文字列の書き込みには `fs.write` エフェクトが必要です．[host](https://github.com/lyren-lang/lyren/blob/main/lyren/std/host.lyr) には引数を読む `argument` と失敗の理由を説明する `reason` があります．

[tree.lyr](https://github.com/lyren-lang/lyren/blob/main/tests/fs/tree.lyr) は値が 255 のバイトに続けて 0 を書きます．書き込みは成功しますが，文字列として読み出すと[ネイティブ実行の記録](https://github.com/lyren-lang/lyren/blob/main/tests/fs/transcript.txt) に `it is no text` と出ます．[ファイル操作のガイド](https://github.com/lyren-lang/lyren/blob/main/lyren/std/fs/README.md) が対応先として挙げているのは Linux x86-64 と macOS arm64 です．

書き込みまでの手順を Playground で試せます．
[ファイル名の絞り込み](/ja/playground/?example=full/ignored) でパスを選び，
[写真の名前を変更](/ja/playground/?example=full/photos) で末尾の名前に含まれる日付を調べ，
[設定の変更を確認](/ja/playground/?example=full/setting) で編集の差分を読みます．
