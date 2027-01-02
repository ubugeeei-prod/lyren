# フロントエンドを作る

このプログラムは，ボタンが 2 つある Web ページを表示し，紅茶とコーヒーの票を数えます．関数 `view` は今の票数からページの HTML を書き，`change` はクリックを数えます．

:::hint JavaScript を使わないページ
クリックするとフォームがプログラムに届きます．プログラムは票を数え，新しいページを返します．
:::

[プロジェクトを開く](https://github.com/lyren-lang/lyren/tree/main/lyren/examples/frontend)

```lyren
// A poll as a web page. view says what stands on it, and change what a click does.
let env.core.(
  effect.(fail),
  failure.(oom),
  mem.(alloc, ref),
  num.(u32),
  text.(string),
)
let env.std.(html.(css, element, html, markup, on, show), html.live)

let votes := (
  tea    : u32,
  coffee : u32,
)

let message := (
  | tea
  | coffee
)

let main :=
  | () -> votes (tea := 0, coffee := 0) |> live.serve 8080 "Tea or coffee?" view change

let change : message -> ref votes -> votes :=
  | tea v    -> votes (..v, tea    := v.tea    + 1)
  | coffee v -> votes (..v, coffee := v.coffee + 1)

let view : ref votes -> () / html message, alloc, fail oom :=
  | v ->
    looks ()
    show """
      <h1>Tea or coffee?</h1>
      <ul>
        ${row "Tea"    tea    v.tea    (v.tea + v.coffee)}
        ${row "Coffee" coffee v.coffee (v.tea + v.coffee)}
      </ul>
      """

let row : string -> message -> u32 -> u32 -> element / html message, alloc, fail oom :=
  | name vote count all -> markup """
    <li>
      <button ${on vote}>${name}</button>
      <progress value="${count}" max="${all}"></progress>
      ${count}
    </li>
    """

let looks : () -> () / html a, alloc, fail oom :=
  | () -> css """
    body     { font: 20px system-ui; margin: 4em auto; width: 20em }
    ul       { display: grid; gap: 1em; padding: 0 }
    li       { display: flex; align-items: center; gap: 1em }
    button   { font: inherit; padding: 0.4em; width: 6em }
    progress { accent-color: seagreen; flex: 1; height: 1em }
    """
```

## 動かす {#run}

ビルドして起動し，表示されたアドレスをブラウザで開きます．

```text
$ lyr build lyren/examples/frontend/poll.lyr --out .work/poll
$ .work/poll
http://127.0.0.1:8080/
```

ボタンが 2 つ並び，それぞれにバーと票数が付いています．クリックすると，新しい票数のページになります．このページを開けるのは同じコンピュータのブラウザだけで，どのブラウザにも同じ票数が見えます．

## ブラウザを使わないテスト {#script}

`view` と `change` にはブラウザが要らないので，テストからも呼び出せます．`main` を次のものに替えると，スクリプトがボタンをクリックします．そのプログラムが [script.lyr](https://github.com/lyren-lang/lyren/blob/main/lyren/examples/frontend/script.lyr) です．

```lyren
let env.std.(html, io.(print))

let main :=
  | () -> html.play view change (votes (tea := 0, coffee := 0)) script |> print

let script := """
  click Tea
  click Coffee
  click Tea
  click Milk
  """
```

プログラムは，最初のページのテキストと，クリックした後のページのテキストを出力します．

```text
Tea or coffee?
[Tea] 0
[Coffee] 0
> click Tea
Tea or coffee?
[Tea] 1
[Coffee] 0
> click Coffee
Tea or coffee?
[Tea] 1
[Coffee] 1
> click Tea
Tea or coffee?
[Tea] 2
[Coffee] 1
> click Milk
no button has this name
```

このページに牛乳のボタンはなく，最後の行がそれを知らせます．

[Playground でボタンを試します](/ja/playground/?example=full/poll)．こちらの短い `view` は `with button vote` と `text` で要素を直接作ります．メッセージも実行結果も上の例と同じです．`click Milk` を最初の投票の前に移してください．次の投票は数えられるでしょうか．[HTTP での投票](/ja/learn/ex-server/#script)とも比べてみましょう．

## ページ {#view}

`show` はページに HTML を書きます．`${ }` の中の値は型を保ちます．テキストは必ず文字として表示され，HTML にはなりません．数は数字になります．`name` が `<b>` なら，ボタンには `<b>` と表示されます．

`row` は部品です．部品は普通の関数で，紅茶に 1 回，コーヒーに 1 回呼び出します．入力は名前，メッセージ，2 つの数です．`markup` は部品の HTML から `element` を作ります．HTML としてページに入るのは `element` だけです．

`css` には普通のスタイルシートを書きます．対象の要素のすぐそばに書けます．部品を何度使っても，スタイルシートはページに 1 回だけ入ります．

## クリックしたときの動作 {#click}

1. `${on vote}` は，そのボタンがどの `message` を送るかを決めます．最初の行では `tea` です．
2. クリックすると，`tea` と今の票数を渡して `change` が呼ばれます．
3. `change` は次の票数を返します．古い票数は変わりません．
4. `view` が次の票数のページを表示します．

型 `() / html message` は，このページが送れるのは `message` だけだと述べています．ほかの値を持つボタンはコンパイルできません．

## ライブラリの仕事 {#library}

| 仕事 | ライブラリがすること |
| --- | --- |
| `<` の代わりの `&lt;` | `${ }` のすべてのテキストをエスケープする |
| テキストがプログラムとして動きうる場所 | テキストの代わりに `misplaced` と出力する |
| ボタンと処理を結ぶ名前 | クリックされたボタンのメッセージを見つける |
| ルートとフォーム | ページ全体を 1 つのフォームにし，届いた内容を読み取る |
| 防御 | 別のサイトが送るクリックを拒み，自分のものでないホスト名には答えない |

:::sources
[env.std.html](https://github.com/lyren-lang/lyren/blob/main/lyren/std/html.md) · [攻撃を想定したテスト](https://github.com/lyren-lang/lyren/blob/main/tests/stdlib/html/attacks.lyr) · [Web サーバー](/ja/learn/ex-server/)
:::
