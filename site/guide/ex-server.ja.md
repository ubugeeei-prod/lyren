# Web サーバー

このプログラムは，紅茶とコーヒーの票を数える Web サーバーです．関数 `app` はリクエストを受け取り，応答を返します．ライブラリ `env.std.http` は，リクエストを読み，`app` を呼び，応答を送ります．

:::hint 票数の保存
投票への応答には新しい票数が入っています．ライブラリは次のリクエストと一緒に，その票数を `app` に渡します．プログラムが書き換える変数はありません．
:::

[プロジェクトを開く](https://github.com/lyren-lang/lyren/tree/main/lyren/examples/server)

```lyren full
// A poll that anybody can ask over HTTP. app says what each request means, and main puts
// it behind a port.
let env.core.(
  effect.(fail),
  failure.(oom),
  mem.(alloc, ref),
  num.(u32),
)
let env.std.(http, http.(get, missing, post, reply, request))

let votes := (
  tea    : u32,
  coffee : u32,
)

let main :=
  | () -> votes (tea := 0, coffee := 0) |> http.serve 8080 app

let app : request -> ref votes -> reply votes / alloc, fail oom :=
  | (get "/score") v             -> http.text "tea ${v.tea}, coffee ${v.coffee}\n"
  | (post ("/vote", "tea"))    v -> voted (votes (..v, tea    := v.tea    + 1))
  | (post ("/vote", "coffee")) v -> voted (votes (..v, coffee := v.coffee + 1))
  | (post ("/vote", other))    _ -> http.wrong "no ${other} here"
  | _ _ -> missing

let voted : votes -> reply votes / alloc, fail oom :=
  | v -> http.moved "/score" |> http.keeping v
```

## 動かす {#run}

ビルドして起動すると，待ち受けている場所が表示されます．

```text
$ lyr build lyren/examples/server/poll.lyr --out .work/poll
$ .work/poll
http://127.0.0.1:8080/
```

別のターミナルから投票します．`-L` を付けると，フォームを送った後のブラウザと同じように，応答が示す新しい集計まで進みます．

```text
$ curl http://127.0.0.1:8080/score
tea 0, coffee 0
$ curl -L -d tea http://127.0.0.1:8080/vote
tea 1, coffee 0
$ curl -d milk http://127.0.0.1:8080/vote
no milk here
```

## ネットワークを使わないテスト {#script}

`app` はポートを開かず，ファイルにも書き込まないので，テストからも呼び出せます．`main` を次のものに替えると，テキストの 1 行を 1 つのリクエストとして読みます．そのプログラムが [script.lyr](https://github.com/lyren-lang/lyren/blob/main/lyren/examples/server/script.lyr) です．

```lyren
let env.std.(http, io.(print))

let main :=
  | () -> http.play app (votes (tea := 0, coffee := 0)) requests |> print

let requests := """
  GET /score
  POST /vote tea
  POST /vote coffee
  POST /vote tea
  POST /vote milk
  GET /score
  DELETE /score
  GET /tea
  """
```

```text
> GET /score
200 OK
tea 0, coffee 0
> POST /vote tea
303 See Other
see /score
> POST /vote coffee
303 See Other
see /score
> POST /vote tea
303 See Other
see /score
> POST /vote milk
422 Unprocessable Content
no milk here
> GET /score
200 OK
tea 2, coffee 1
> DELETE /score
405 Method Not Allowed
try GET, HEAD
> GET /tea
404 Not Found
nothing is here
```

`DELETE` と `/tea` の行は `app` にありません．ライブラリが 405 と 404 で答えます．

[Playground でリクエストを送ります](/ja/playground/?example=full/server)．`POST /vote milk` の直前と直後に `GET /score` を 1 行ずつ挿入してください．前後の得票数は同じです．`milk` を `coffee` に替えると，どちらの数が変わるでしょうか．ルートの代わりにボタンの名前を指定する[画面からの投票](/ja/learn/ex-frontend/#script)とも比べてみましょう．

## ルート {#routes}

`app` の各行は，左がリクエスト，右がその応答です．`post` はパスと本文を持ち，パターンは両方を同時に調べます．`("/vote", "tea")` は紅茶への票で，`("/vote", other)` はそれ以外への票です．どの行にも当てはまらなければ `missing` になります．

## 状態 {#state}

投票があると，古い `votes` から次の `votes` を作ります．`http.keeping v` がそれを応答に添え，ライブラリが次のリクエストまで保存します．`/score` の行は票数を読むだけなので，`http.keeping` は要りません．サーバーはリクエストに 1 つずつ順に答えるので，票が失われることはなく，ロックも要りません．

## ライブラリの仕事 {#library}

| 仕事 | ライブラリがすること |
| --- | --- |
| リクエストのバイト列 | 分かれて届いても読み取る |
| 応答の長さ | バイト数を計算してヘッダーに書く．`HEAD` には本文を送らない |
| 404 と 405 | どのパスとメソッドがあるかを `app` から知る |
| 上限 | ヘッダーは 8,192 バイト，本文は 65,536 バイト，1 つのリクエストは 30 秒まで |
| 防御 | 二通りに読めるリクエストと，フィールドに改行が入った応答を拒む |

:::sources
[env.std.http](https://github.com/lyren-lang/lyren/blob/main/lyren/std/http.md) · [テストに使っている攻撃](https://github.com/lyren-lang/lyren/blob/main/tests/stdlib/http/attacks.lyr)
:::
