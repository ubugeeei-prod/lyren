# Web ページと HTTP

このページでは，メニューを HTML で書き，要求にテキストで答え，ページをブラウザに送ります．

Playground で[メニュー](/ja/playground/?example=full/menu)を開き，`Tea & cake` を `A < B` に変えて，
出力から `A &lt; B` を探してください．次にプログラム内のリクエストに
[テキストで応答する](/ja/playground/?example=full/hello)例や[ページを返す](/ja/playground/?example=full/site)例を試します．
ポートで待ち受けるときは後述のネイティブプログラムを使います．

## ページを書く {#page}

次のプログラムを `menu.lyr` として保存します．

```lyren full
let env.core.(
  effect.(fail),
  failure.(oom),
  mem.(alloc, ref),
  num.(u32),
  text.(string),
)
let env.std.(html, html.(element, html, markup, render, show), io.(println))

let main :=
  | () -> println (with render (menu ()))

let menu : () -> () / html a, alloc, fail oom :=
  | () -> show """
    <h1>Menu</h1>
    <ul>
      ${row "Tea & cake" 900}
      ${row "<Soup>"     700}
    </ul>
    """

let row : string -> u32 -> element / html a, alloc, fail oom :=
  | name price -> markup "<li>${name}, ${price} yen</li>"
```

```sh
lyr run menu.lyr
```

```text
<h1>Menu</h1>
<ul>
  <li>Tea &amp; cake, 900 yen</li>
  <li>&lt;Soup&gt;, 700 yen</li>
</ul>
value ()
```

`show` はページに HTML を書きます．`row` はメニューの 1 行を作る関数で，`menu` が 2 回呼びます．`markup` はその行から `element` を作ります．`element` は，ほかの関数の HTML の中に置けます．

`${ }` の中のテキストは，`&` や `<` がそのまま表示されるように書かれます．人が入力した名前が，ページにマークアップを足すことはありません．`${ }` に置けるほかの値は，[ライブラリの表](https://github.com/lyren-lang/lyren/blob/main/lyren/std/html.md#templates)にあります．

## 要求に答える {#answer}

サーバーは，要求を受け取って応答を返す関数です．`http.play` は，テキストに書いた要求でその関数を呼びます．このプログラムにネットワークは要りません．

```lyren
let env.core.(
  effect.(fail),
  failure.(oom),
  mem.(alloc, ref),
  option.(none, option, some),
  text.(string),
)
let env.std.(http, http.(get, missing, query, reply, request), io.(print))

let main :=
  | () -> http.play app () requests |> print

let requests := """
  GET /
  GET /hello?name=Ada
  GET /hello
  GET /tea
  """

let app : request -> ref s -> reply s / query, alloc, fail oom :=
  | (get "/") _      -> http.text "Welcome\n"
  | (get "/hello") _ -> hello (query "name")
  | _ _              -> missing

let hello : option string -> reply s / alloc, fail oom :=
  | some name -> http.text  "Hello, ${name}\n"
  | none      -> http.wrong "a name is missing"
```

```text
> GET /
200 OK
Welcome
> GET /hello?name=Ada
200 OK
Hello, Ada
> GET /hello
422 Unprocessable Content
a name is missing
> GET /tea
404 Not Found
nothing is here
```

`app` の各節が，1 つのパスに答えます．`query "name"` は，アドレスの `?` の後ろの値を読みます．値がないこともあるので，[option](/ja/learn/std-option/) です．`missing` はステータス 404 を返します．

`app` の 2 つ目の引数は，サーバーの状態です．このサーバーは何も覚えないので，状態は `()` です．

## ページを送る {#site}

`html.page` は題名の付いた文書全体を作り，`http.html` がそれを送ります．

```lyren
let env.core.(
  effect.(fail),
  failure.(oom),
  mem.(alloc, ref),
)
let env.std.(
  html,
  html.(html, show),
  http,
  http.(get, missing, reply, request),
  io.(print),
)

let main :=
  | () -> http.play app () "GET /" |> print

let app : request -> ref s -> reply s / alloc, fail oom :=
  | (get "/")    _ -> http.html (with (html.page "Welcome") (welcome ()))
  | (get "/tea") _ -> http.text "Tea is 450 yen\n"
  | _ _            -> missing

let welcome : () -> () / html a, alloc, fail oom :=
  | () -> show """
    <h1>Welcome</h1>
    <p><a href="tea">What is tea?</a></p>
    """
```

```text
> GET /
200 OK
<!doctype html>
<html>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width">
<title>Welcome</title>
</head>
<body><h1>Welcome</h1>
<p><a href="tea">What is tea?</a></p></body>
</html>
```

## ポートで待つ {#port}

`main` を次のように変えて，`serve.lyr` として保存します．`http.at_localhost` は，このコンピューターを指す要求にだけ答えます．

```lyren
let main :=
  | () -> http.serve 8080 (http.at_localhost 8080 app) ()
```

`lyr run serve.lyr` で起動し，`http://localhost:8080/` を開きます．プログラムは，Ctrl+C で止めるまで動き続けます．

[Web サーバー](/ja/learn/ex-server/)は，投票の数を状態として覚えます．[フロントエンドを作る](/ja/learn/ex-frontend/)の画面にはボタンがあり，クリックするとプログラムの関数が呼ばれます．

## 応答 {#replies}

| 名前 | 型 | 送るもの |
| --- | --- | --- |
| `http.text` | `string -> reply s / alloc, fail oom` | ただのテキスト |
| `http.html` | `string -> reply s / alloc, fail oom` | ページ |
| `http.json` | `string -> reply s / alloc, fail oom` | JSON のテキスト |
| `http.sent` | `string -> string -> reply s / alloc, fail oom` | `"text/css"` のような，ほかの種類のテキスト |
| `http.moved` | `string -> reply s / alloc, fail oom` | ブラウザを別のパスへ移動させる |
| `http.wrong` | `string -> reply s / alloc, fail oom` | 要求のどこが間違っているかを伝える |
| `http.status` | `u32 -> reply s -> reply s / alloc, fail oom` | ステータスを変えた応答 |
| `http.with_field` | `string -> string -> reply s -> reply s / alloc, fail oom` | ヘッダーフィールドを 1 つ足した応答 |
| `http.keeping` | `s -> reply s -> reply s / alloc, fail oom` | 応答と，次の要求のための新しい状態 |

## ページの関数 {#html}

| 名前 | 型 | すること |
| --- | --- | --- |
| `html.show` | `{n : nat} -> template part n -> () / html a, alloc, fail oom` | `${ }` を含む HTML をページに書く |
| `html.markup` | `{n : nat} -> template part n -> element / html a, alloc, fail oom` | ほかの HTML の `${ }` に置く HTML |
| `html.on` | `a -> click / html a` | ボタンが送るメッセージ．`button` タグの中の `${ }` に置く |
| `html.url` | `str -> address / alloc, fail oom` | アドレス．`href="${ }"` に置く |
| `html.css` | `string -> () / html a, alloc, fail oom` | ページのスタイルシート |
| `html.render` | `(() -> () / (html (), e)) -> string / alloc, fail oom, e` | ブロックが書く HTML |
| `html.page` | `string -> (() -> () / (html (), e)) -> string / alloc, fail oom, e` | 題名の付いた文書全体 |

`h1`，`p`，`ul`，`table` など，要素ごとの関数もあります．`with h1` がブロックを開き，その下の行が要素の中身になります．

:::sources
[env.std.http](https://github.com/lyren-lang/lyren/blob/main/lyren/std/http.md) · [env.std.html](https://github.com/lyren-lang/lyren/blob/main/lyren/std/html.md)
:::
