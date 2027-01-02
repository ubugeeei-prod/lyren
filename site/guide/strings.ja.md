# 文字列とバイト列

ファイルから届くバイト列には任意の値が入り得ます．一方，本の題名を文字列として読むには，正しい UTF-8 であることが必要です．型を見ると，どこまで検証が済んでいるか，誰の記憶領域を読んでいるかが分かります．

## string の所有者と str の借用 {#views}

`string` は文字列を所有し，`str` は正しい UTF-8 の文字列を借用します．[owners.lyr](https://github.com/lyren-lang/lyren/blob/main/lyren/compiler/examples/next/owners.lyr) では本が題名を所有します．次の関数が返す題名を使えるのは，呼び出し側が本を借りていられる間です．

```lyren
let env.core.(mem.(ref), text.(str, string))

let title : ref book -> str :=
  | b -> string.view b.title
```

[実行記録](https://github.com/lyren-lang/lyren/blob/main/lyren/compiler/examples/next/transcript.txt) には `Lyra` が 2 回並び，その後で `shred novel` が本を消費して 212 を返します．題名のバイト数だけが必要なら，本が手元にあるうちに `str.len (title novel)` で読み取れます．

`str` 型の引数に直接渡したリテラルは借用できます．式を埋め込んだ文字列の型は `string` で，記憶領域を求めるので，`log` に渡すだけでも関数の作用に `alloc, fail oom` が要ります．[現在のチェッカー](https://github.com/lyren-lang/lyren/blob/main/lyren/elaborate/results.md#text-literals)では，`let name := "Lyra"` の `name` は `str` です．後で `string` が必要になっても，この型は変わりません．所有する文字列が必要なら，束縛するときに `let name : string := "Lyra"` と書きます．読み取り用に貸すときは `string.view` を使います．[言語仕様が目指す表記](https://github.com/lyren-lang/lyren/blob/main/lyren/.x/spec/14-data.md#literal-ownership)では，ビューを `ref str`，所有する文字列を `str` と呼びます．

## bytes リテラルと UTF-8 の検証 {#bytes}

`bytes` は `slice u8` と同じ型です．[リテラルのテスト](https://github.com/lyren-lang/lyren/blob/main/lyren/.x/tests/types/text/bytes.lyr) にある `bytes "a\xff"` は 97 と 255 の 2 バイトです．`bytes raw "a\xff"` ではバックスラッシュも残り，長さは 5 バイトになります．`\xHH` はバイト列専用で，`\u{e9}` のような表記はスカラー値を UTF-8 に符号化します．[チェッカー](https://github.com/lyren-lang/lyren/blob/main/lyren/elaborate/README.md) はバイト列への式の埋め込み，等値比較，パターン照合には未対応です．

文字列の各バイトを借りるには `str.bytes s` を使います．逆方向では `str.from_utf8 data` の結果を `result str u32` として場合分けします．[TYP.STR.018](https://github.com/lyren-lang/lyren/blob/main/lyren/.x/tests/types/text/parts.lyr) の `bytes "h\u{e9}"` は長さ 3 バイトの文字列になります．`bytes "ab\xe2\x82"` では末尾の符号列が途中で切れています．結果の `err 2` は，渡した範囲の先頭から数えてその符号列が始まる位置を示します．

## str.get と str.slice のバイト位置 {#offsets}

`str.len` が数えるのは，借用した範囲のバイト数です．1 バイトを読むには `str.get i s` を使います．`"é"` の位置 0，1，2 を順に読むと `some 195`，`some 169`，`none` です．2 バイト目も単独で読めますが，そこから文字列を始めることはできません．

`str.slice i j s` は位置 `i` を含み，位置 `j` の直前で終わる範囲を `result str u32` で返します．まず終点が長さを超えていないか，次に始点が終点を超えていないか，最後に始点と終点が順にスカラー値の境界にあるかを調べます．[境界のテスト](https://github.com/lyren-lang/lyren/blob/main/lyren/.x/tests/types/text/parts.lyr) で `"abc"` に 9 と 8 を指定すると，先に終点の検査で失敗するので `err 8` になります．

## utf8.next と count と fold で読む単位 {#scalars}

[スカラー値を扱う関数](https://github.com/lyren-lang/lyren/blob/main/lyren/std/text/utf8.lyr) は `let env.std.text.utf8` で取り込みます．`utf8.next` は空なら `none`，先頭があれば `some (code, rest)` を返します．`code` は `u32`，残りの `rest` は再び `str` です．`utf8.fold step start s` は累積値と各スカラー値を順に `step` に渡します．

[points.lyr](https://github.com/lyren-lang/lyren/blob/main/tests/stdlib/text/utf8/points.lyr) で `"e\u{301}\u{e9}"` を読むと，[実行記録](https://github.com/lyren-lang/lyren/blob/main/tests/stdlib/text/utf8/transcript.txt) の両方の実行で 5 バイト，スカラー値は 101，769，233 の 3 個です．最初の 2 個は合わせてアクセント付きの 1 文字に見えますが，`utf8.count` はそれぞれを数えます．画面上の幅は分かりません．[raw.lyr](https://github.com/lyren-lang/lyren/blob/main/tests/stdlib/text/utf8/raw.lyr) のようにバイト列を直接渡すと，復号する前の型検査で N30 になります．

## text.find と cut と trim による項目の抽出 {#fields}

`let env.std.text` で取り込む [text.find と text.find_last](https://github.com/lyren-lang/lyren/blob/main/lyren/std/text.lyr) はバイト位置を `option` で返します．`"café été"` から `"é"` を探す[例](https://github.com/lyren-lang/lyren/blob/main/tests/stdlib/text/places.lyr) では最初が 3，最後が 9 です．最初の一致の前後を取り出すには `text.cut` を使います．

```lyren full
let env.core.(
  effect.(fail),
  failure.(oom),
  mem.(alloc),
  option.(none, some),
  text.(str, string),
)
let env.std.text

let setting : string -> str -> string / alloc, fail oom :=
  | shown line -> match text.cut "=" line with
    | none               -> shown
    | some (name, value) -> "${shown}[${text.trim name}: ${text.trim value}]"
```

[settings.lyr](https://github.com/lyren-lang/lyren/blob/main/tests/stdlib/text/settings.lyr) の `text.lines` は空文字列から始めて各行をこの関数に渡します．等号がない行では累積値をそのまま返します．`title = 1 + 1 = 2` の 2 個目の等号は値に残ります．`text.trim` は両端から ASCII の空白と値が 9 から 13 のバイトを除きます．結果は元の文字列を借りたままです．[kept.lyr](https://github.com/lyren-lang/lyren/blob/main/tests/stdlib/text/kept.lyr) のように関数内で作った文字列の空白を `text.trim` で除いて借用のまま返すと，[検査結果](https://github.com/lyren-lang/lyren/blob/main/tests/stdlib/text/transcript.txt) は N30 です．

## 練習問題　バイト数に上限のある欄 {#budget}

5 バイトの欄に `"aé日b"` のどこまでが入るでしょうか．[文字列のガイド](https://github.com/lyren-lang/lyren/blob/main/lyren/std/text.md) にある `utf8.cut 5` と `utf8.within 5` を比べてください．

各スカラー値の幅は順に 1，2，3，1 バイトです．`cut` は最大 5 個のスカラー値を取るので，合計 7 バイトをすべて取ります．`within` は `("aé", "日b")` を返し，2 バイトが余ります．続きの欄が 2 バイトしかなければ，先頭の「日」が入らず一歩も進めません．同じ容量で繰り返す前に，前半が空で後半が残っていないかを確かめます．

## 練習問題　長さが 0 の範囲を診断する {#empty}

`"aéb"` に対する `str.slice 2 2` と `str.slice 4 4` の結果を予想してください．どちらも長さは 0 です．`ok` の中身を `utf8.next` に渡せるのはどちらでしょうか．

境界は 0，1，3，4 です．位置 2 は `é` の途中なので前者は `err 2` です．後者は `ok ""` となり，`utf8.next` は `none` を返します．アクセント付きの文字だけを選ぶには位置 1 と 3 を指定します．
