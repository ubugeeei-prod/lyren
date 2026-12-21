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

[振り分け](route.lr) はパス、メソッド、本文のバイト数、
メディア型の順に調べます。本文は 65,536 バイトまでです。
JSON に誤りがある場合、[応答](reply.lr) に表示する位置は
本文の先頭を 0 としたバイト数です。`["あ",]` では
`]` が位置 7 にあります。

## 動作確認

次の順に連結して C0 でコンパイルし、実行します。
成功すると `H` が出力されます。

1. `lyren/std/utf8.lr`
2. `docs/examples/json/scalars.lr` と `collections.lr`
3. `tests/compiler/json/expect.lr`
4. `lyren/std/doc/buffer.lr`
5. `docs/examples/request/route.lr` と `reply.lr`
6. [検査用の入力と期待値](../../../tests/compiler/json/request.lr)
