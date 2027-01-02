# std を使う

`Hé` を 6 桁の 16 進数で表し，元の文字列に戻してみます．次に，圧縮されたバイト列を展開します．こちらは失敗のしかたが増えます．

## import の先にあるモジュールを探す {#dialect}

[read.lyr](https://github.com/lyren-lang/lyren/blob/main/tests/stdlib/encoding/hex/read.lyr) を開いてください．`let env.std.encoding.hex` とあります．`env.std` に続く名前をたどると，定義は [encoding/hex.lyr](https://github.com/lyren-lang/lyren/blob/main/lyren/std/encoding/hex.lyr) にあります．

`hex.encode` には英字の大文字・小文字の指定，バイト列の順に渡します．`wire` パッケージが内部で使う [`env.deps.bootstrap.codec.hex`](https://github.com/lyren-lang/lyren/blob/main/lyren/bootstrap/codec/hex.lyr) は別のモジュールです．

同じように，`env.std.compress.deflate` の定義は [compress/deflate.lyr](https://github.com/lyren-lang/lyren/blob/main/lyren/std/compress/deflate.lyr) にあります．

まずはファイルを元の場所で実行しましょう．dialect を明示しないと，[ドライバ](https://github.com/lyren-lang/lyren/blob/main/lyren/build/commands.md) はファイルのあるディレクトリから親へと設定を探します．

## 文字列を往復させる {#run}

[Playground で 16 進数の例を試します](/ja/playground/?example=full/hex_text)．`hex.lower` を `hex.upper` に替えて，先頭の 2 行を見比べてください．

[ツールチェーンをビルド](/ja/learn/boot/)したら，リポジトリのルートで Bash を使います．最初の行で，ビルド時に記録されたドライバのパスを読み込みます．

```text
lyr=$(cat .work/boot-path)
"$lyr" run tests/stdlib/encoding/hex/read.lyr
"$lyr" run --interpret tests/stdlib/encoding/hex/read.lyr
```

先頭の 4 行を[実行記録](https://github.com/lyren-lang/lyren/blob/main/tests/stdlib/encoding/hex/transcript.txt)と比べてみましょう．評価器でもネイティブ実行でも同じ 4 行が出力されます．

```text
48c3a9
Hé
[48c3a] ends within a byte at offset 5
[48 c3 a9] has no hexadecimal digit at offset 2
```

記録にはこの後に `value ()` と終了状態の 0 が続きます．末尾の 2 行はプログラム自身が出したメッセージです．どちらの失敗も処理できたので，プログラムは正常に終了しました．

## 1 バイトずつ出力を追う {#bytes}

`full` の例から，処理の入り口を抜き出します．ここで呼ぶ `read` の定義は次の節で見ていきます．

```lyren full
let env.core.text.(str)
let env.std.(encoding.hex, io.(println))

let main :=
  | () -> (
    println (hex.encode hex.lower (str.bytes "Hé"));
    println (read "48C3a9");
    println (read "48c3a");
    println (read "48 c3 a9")
  )
```

最初の呼び出しを内側から読みます．`str.bytes` で文字列の UTF-8 バイト列を借ります．16 進数で書くと `H` は `48`，`é` は `c3 a9` です．1 バイトにつき 2 桁を使います．ここでは区切りが分かるように空白を入れましたが，出力では 6 桁が続きます．

`hex.lower` を `hex.upper` に変えたときの出力を予想してください．最初の行は `48C3A9` になります．次の行の `read` にはもともと大文字と小文字が混ざった入力を渡しています．どちらの書き方でも元の文字列に戻ります．

## 失敗をメッセージに変える {#failure}

```lyren full
let env.core.(
  effect.(attempt, fail),
  failure.(oom),
  mem.(alloc),
  result.(err, ok),
  text.(str, string),
)
let env.std.encoding.hex

let read : str -> string / alloc, fail oom :=
  | digits ->
    let text := with attempt hex.problem
      hex.text digits
    match text with
      | ok found -> found
      | err why  -> "[${digits}] ${hex.message why}"
```

`hex.text` の型には `alloc`，`fail problem`，`fail oom` が並んでいます．`with attempt hex.problem` で失敗を受け止めると，`match` で `ok` と `err` に分けて扱えます．このハンドラが受け持つのは `problem` だけなので，`read` の型には `alloc` と `fail oom` が残ります．`hex.message` で文を作るときもメモリを確保し，`oom` で失敗することがあります．

入力の先頭を 0 として数えます．`48c3a` の最後の `a` は位置 4 にあり，対になる桁が位置 5 に必要です．`48 c3 a9` では次の桁が来るはずの位置 2 に空白があります．[テスト](https://github.com/lyren-lang/lyren/blob/main/tests/stdlib/encoding/hex/cases.lyr)には `0x66` も登場します．先頭の 0 は読めますが，位置 1 の `x` で止まります．

## 型の取り違えを再現する {#check}

同じシェルで，わざと型を間違えた [text.lyr](https://github.com/lyren-lang/lyren/blob/main/tests/stdlib/encoding/hex/text.lyr) を検査します．

```text
"$lyr" check tests/stdlib/encoding/hex/text.lyr
```

診断は N30，終了状態は 1 です．この例では引数 `text : str` をそのまま `hex.encode hex.lower` に渡しています．式を `hex.encode hex.lower (str.bytes text)` とすれば，必要なバイト列を渡せます．実行前の検査で見つかる間違いなので，文字列の中身をいくら変えても診断は消えません．

## 圧縮されたバイト列を展開する {#binary}

[三つの例を展開します](/ja/playground/?example=full/unpack)．`deflate.into 1000` を `deflate.into 25` に替え，次に 26 で試してください．文全体が収まるのは後者だけです．

次の例は，圧縮された文字列を三つ持っています．

```text
"$lyr" run tests/stdlib/compress/page.lyr
```

[page.lyr](https://github.com/lyren-lang/lyren/blob/main/tests/stdlib/compress/page.lyr) は，その一つ一つを次の関数に渡します．

```lyren full
let env.core.(
  array.(vec),
  effect.(attempt, fail, log),
  failure.(oom),
  io.(println),
  mem.(alloc, arena, mut),
  result.(err, ok),
  text.(bytes, str, string),
)
let env.std.(compress.deflate, compress.deflate.(flaw))

let tell : bytes -> () / alloc, fail oom, log :=
  | packed -> (
    let room := arena 1000;
    let xs   := mut (vec.empty_in room ());
    match with (attempt flaw) (deflate.into 1000 xs packed) with
      | ok ()   -> println (text_of (vec.view xs))
      | err why -> println "${deflate.explain why}"
  )

let text_of : bytes -> string / alloc, fail oom :=
  | data -> match str.from_utf8 data with
    | ok text -> "${text}"
    | err at  -> "no text from byte ${at} on"
```

最初の文字列は `a rose is a rose is a rose` です．二つ目は同じものから末尾の数バイトを除いたもので，三つ目はそもそも圧縮されたデータではありません．プログラムはそれぞれの理由を出力して先へ進みます．[実行記録](https://github.com/lyren-lang/lyren/blob/main/tests/stdlib/compress/transcript.txt)の行と見比べてください．

`deflate.into 1000` の数は，プログラムが受け取るバイト数の上限です．圧縮された 1000 バイトは 100 万バイトに展開されることもあるので，この関数は上限を必ず求めます．データが上限より長ければ，エラーは `too_large` になります．

`deflate.into` が返すのはバイト列で，文字列ではありません．`str.from_utf8` で確かめて，初めて `str` になります．

## 練習問題　途中まで読めたバイト列 {#exercise}

ベクタにはすでに 1 バイト `0a` が入っています．もう 1 バイト入る余裕があるところへ，`hex.into` で `0b0` を追記します．失敗の位置はいくつでしょうか．その後で `hex.encode hex.lower (vec.view xs)` を呼ぶと何が得られますか．

## 解答　読み終えた組を数える {#solution}

最初の 2 桁で `0b` が加わります．最後の 0 と対になる桁が必要なのは，今回の入力の位置 3 です．ベクタには 2 バイトが残り，出力は `0a0b` になります．入力を直して先頭から同じベクタに追記すると，空きがあれば `0b` が重複します．

[cases.lyr](https://github.com/lyren-lang/lyren/blob/main/tests/stdlib/encoding/hex/cases.lyr) の `vecs` を読むか，`"$lyr" run tests/stdlib/encoding/hex/cases.lyr` で確かめてください．[読み取りの仕様](https://github.com/lyren-lang/lyren/blob/main/lyren/std/encoding.md)には失敗後に残る変更が書かれています．全体を読めたときだけ結果を使いたい場合は，新しいベクタに読み込んで成功時にだけ採用します．

## 次の行で 1 バイトを完成させる {#fragments}

[分割した 16 進数を読みます](/ja/playground/?example=full/fragments)．`pieces` の各行を順に読みます．`"48C\n3a\n9"` の先頭行でバイト `48` を書き，数字 `C` を残します．次の行で `C3` がそろい，`a` が残ります．最後の行で `a9` がそろうと，ようやく `Hé` と表示できます．

`"0a\n0b0"` に替えると，`0a0b` を残し，行をつないだ入力での位置 5 を報告します．`hex.into` の呼び出し前に，ベクタにある 1 バイトにつき 2 桁を数えます．先頭の 2 桁に，今回の入力での位置 3 を足します．改行は数えません．末尾に `\nc` を足すと重複なく `0a0b0c` になります．

次の [CSV と表の整形](/ja/learn/std-data/) では行全体を扱います．ほかの `full` のモジュールは[標準ライブラリ案内](/ja/learn/library/)から探せます．
