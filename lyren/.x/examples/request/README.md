# 実習 H　JSON を受け取る

[実習 H](../../book/language-design.html#partH1) の入力欄を再現します。
入力はすべてメモリ上で処理します。通信は行いません。

```text
POST /count
application/json
[1,2,3]
```

1 行目はメソッドとパス、2 行目はメディア型です。
3 行目から末尾までを [JSON](../json/) として読み取ります。
上の例は `200 3` を返します。`[1,[2,3]]` なら `200 2` です。
1 行目を `GET /health` に変えると、本文に関係なく
`200 ok` が返ります。

[振り分け](route.lyr) はパス、メソッド、本文のバイト数、
メディア型の順に調べます。本文は 65,536 バイトまでです。
JSON に誤りがある場合、[応答](reply.lyr) に表示する位置は
本文の先頭を 0 としたバイト数です。`["あ",]` では
`]` が位置 7 にあります。

## 動作確認

次の順に連結して C0 でコンパイルし、実行します。
成功すると `H` が出力されます。

1. `lyren/bootstrap/text/utf8.lyr`
2. `lyren/.x/examples/json/scalars.lyr` と `collections.lyr`
3. `tests/compiler/json/expect.lyr`
4. `lyren/std/doc/buffer.lyr` と [エラーの表示](../json/diagnostic.lyr)
5. `lyren/.x/examples/request/route.lyr` と `reply.lyr`
6. [検査用の入力と期待値](../../../../tests/compiler/json/request.lyr)

## 実行とリセット

[Web IDL の手順](../../../std/web/idl.md#generate-from-the-live-names)
に従い、[入力欄と結果欄](../../../../tests/compiler/web/idl/lab.webidl)
から操作を選びます。共通の前置きには上の 1 と 2 を使います。
クライアントは次の順に連結します。

1. `lyren/std/web/` の `text.lyr`、`frame.lyr`、`lab_target.lyr`
2. `lyren/std/doc/buffer.lyr` と [エラーの表示](../json/diagnostic.lyr)
3. [route.lyr](route.lyr)、[reply.lyr](reply.lyr)、[event.lyr](event.lyr)

最終結果を C0 でコンパイルし、定数畳み込みを行ってから
ネイティブまたは Wasm に変換します。

最初の 1 バイトは実行なら 0、リセットなら 1 です。
続いて現在の入力と初期値を UTF-8 で送ります。
各文字列の前に、バイト数をリトルエンディアンの
符号なし 32 ビット整数で置きます。
入力は 208,896 バイト、初期値は 4,096 バイトが上限です。
本文だけに適用する 65,536 バイトの制限とは区別します。

応答は同じ長さ形式で選んだ入力、クラス名の順に返し、
その後に結果を続けます。`400` などの応答も実習の結果です。
通信形式が不正な場合は、何も書かずに停止します。
