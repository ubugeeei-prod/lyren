# ブラウザを作る

港の案内を HTML で読み込み，端末の幅に合わせて表示し，リンクをたどってフェリーのページを開きます．Playground で複数行の文字列 `input` を編集すると，3 ページとも書き換えられます．

:::hint 同じ番号で違うページに移動するのはなぜでしょうか？
各ページの最初のリンクに注目しましょう．ブラウザはページを描くたびにリンクに番号を振り直します．
:::

CSS の宣言がレイアウトを経てピクセルになるまでを追います．[プロジェクトを開く](https://github.com/lyren-lang/lyren/tree/main/lyren/examples/browser)

```lyren
let env.core.(
  bool.(bool, false, true),
  effect.(fail, log),
  failure.(oom),
  mem.(alloc, ref),
  num.(u8, u32),
  option.(none, some),
  result.(err, ok),
  text.(str, string),
)

let env.std.(io.(print, println), slice, text, text.utf8)

let input := """
  A <h1>Harbor guide</h1><p>Follow the blue tiles from the pier to the old town.</p><a href="B">Ferry</a> or <a href="C">Market</a>
  B <h1>Ferry</h1><p>Boats leave at noon &amp; dusk.<br>Gate 4 faces the lighthouse.</p><a href="C">Market</a>
  C <h1>Market</h1><p>Try the lemon bread while it is warm.</p>

  1
  w
  b
  2
  f
  q
  """

let main :=
  | () -> (
    let clean := text.replace "\r" "" input;
    let all   := string.view clean;
    let (pages, keys) := match text.cut "\n\n" all with
      | some parts -> parts
      | none       -> (all, "");
    match text.starts "\n" all with
      | true  -> println "Missing page A."
      | false -> start pages keys
  )

let start : str -> str -> () / log, alloc, fail oom :=
  | pages keys -> match text.lines valid true pages with
    | false -> println "Bad page or line too long."
    | true  -> match page pages "A" with
      | "" -> println "Missing page A."
      | _  -> (
        let first := display pages "A" 0 32;
        browse pages first keys (str.len keys)
      )

let valid : bool -> str -> bool :=
  | false _  -> false
  | true row -> match utf8.next row with
    | some (id, body) when 65 ≤ id ∧ id ≤ 90 ∧ str.len body ≤ 511 ->
      slice.all ascii (str.bytes body)
    | _                                                           -> false

let ascii : ref u8 -> bool :=
  | b -> b ≤ 126

// Later definitions replace earlier ones, even with an empty body.
let page : str -> str -> str :=
  | pages id -> search pages id "" (str.len pages)

let search : str -> str -> str -> u32 -> str :=
  | _ _ found 0 -> found
  | pages id found left -> match text.cut "\n" pages with
    | none             -> lookup id found pages
    | some (row, rest) -> search rest id (lookup id found row) (left - 1)

let lookup : str -> str -> str -> str :=
  | id previous row -> match text.drop_start id row with
    | some body -> body
    | none      -> previous

// The trail holds one letter per visit. Only a successful follow truncates it.
let session := (
  | tab (string, u32, u32, string)
)

let display : str -> string -> u32 -> u32 -> session / log, alloc, fail oom :=
  | pages trail cursor width -> (
    let id   := part cursor (cursor + 1) (string.view trail);
    let body := page pages id;
    println "--- ${id} / ${width} cols ---";
    let links := layout body width;
    tab (trail, cursor, width, links)
  )

let part : u32 -> u32 -> str -> str :=
  | i j s -> match str.slice i j s with
    | ok piece -> piece
    | err _    -> ""

let browse : str -> session -> str -> u32 -> () / log, alloc, fail oom :=
  | _ _ _ 0 -> ()
  | pages state keys left -> match utf8.next keys with
    | none          -> ()
    | some (113, _) -> ()
    | some (b, rest) when 33 ≤ b ∧ b ≤ 126 -> (
      println "> ${part 0 1 keys}";
      let next := command pages state b;
      browse pages next rest (left - 1)
    )
    | some (_, rest) -> browse pages state rest (left - 1)

let command : str -> session -> u32 -> session / log, alloc, fail oom :=
  | pages state key -> (
    let tab (trail, cursor, width, links) := state;
    let history := string.view trail;
    let count   := str.len (string.view links);
    match key with
      | 98 when 0 < cursor -> display pages trail (cursor - 1) width
      | 102 when cursor + 1 < str.len history -> display pages trail (cursor + 1) width
      | 119 -> display pages trail cursor (52 - width)
      | _   -> (
        let old := tab (trail, cursor, width, links);
        match key with
          | 98  -> (
            println "No earlier page.";
            old
          )
          | 102 -> (
            println "No later page.";
            old
          )
          | n when 49 ≤ n ∧ n ≤ 48 + count -> follow pages old (n - 49)
          | _ -> (
            println "Choose 1-9, b, f, w or q.";
            old
          )
      )
  )

let follow : str -> session -> u32 -> session / log, alloc, fail oom :=
  | pages old index -> (
    let tab (trail, cursor, width, links) := old;
    let target := part index (index + 1) (string.view links);
    match page pages target with
      | "" -> (
        println "Page missing.";
        tab (trail, cursor, width, links)
      )
      | _ when cursor = 63 -> (
        println "History full.";
        tab (trail, cursor, width, links)
      )
      | _ -> (
        let prefix := part 0 (cursor + 1) (string.view trail);
        display pages "${prefix}${target}" (cursor + 1) width
      )
  )

let token := (
  | chunk  str
  | gap
  | boundary
  | heading
  | anchor str
  | hidden
)

// The unread markup, current column, pending word and numbered links.
let line := (
  | pending (str, u32, string, string)
)

let layout : str -> u32 -> string / log, alloc, fail oom :=
  | body width -> (
    let start := pending (body, 0, "", "");
    let pending (_, col, word, links) := scan 9 width start;
    end_line (place (string.view word) col width);
    links
  )

// Every token consumes at least one byte. Nine splits cover 512 tokens
// with only nine calls on the stack above the current token.
let scan : u32 -> u32 -> line -> line / log, alloc, fail oom :=
  | 0 width state     -> advance width state
  | depth width state -> (
    let pending (body, col, word, links) := state;
    let current := pending (body, col, word, links);
    match body with
      | "" -> current
      | _  -> (
        let middle := scan (depth - 1) width current;
        scan (depth - 1) width middle
      )
  )

let advance : u32 -> line -> line / log, alloc, fail oom :=
  | width state -> (
    let pending (body, col, word, links) := state;
    let (item, rest) := next_token body;
    match item with
      | chunk s -> pending (rest, col, "${word}${s}", links)
      | hidden  -> pending (rest, col, word, links)
      | gap     -> pending (rest, place (string.view word) col width, "", links)
      | boundary  -> (
        end_line (place (string.view word) col width);
        pending (rest, 0, "", links)
      )
      | heading   -> (
        end_line (place (string.view word) col width);
        print "#";
        pending (rest, 1, "", links)
      )
      | anchor id -> (
        let n := str.len (string.view links);
        match n with
          | 9 -> pending (rest, col, word, links)
          | _ -> pending (rest, col, "${word}[${n + 1}]", "${links}${id}")
      )
  )

let end_line : u32 -> () / log :=
  | 0 -> ()
  | _ -> println ""

// Delay the space until we know whether the next word fits.
let place : str -> u32 -> u32 -> u32 / log, alloc, fail oom :=
  | "" col _     -> col
  | word 0 width -> paint word width (str.len word)
  | word col width when width < col + 1 + str.len word -> (
    println "";
    paint word width (str.len word)
  )
  | word col _ -> (
    print " ${word}";
    col + 1 + str.len word
  )

let paint : str -> u32 -> u32 -> u32 / log, alloc, fail oom :=
  | word width left when width < str.len word ∧ 0 < left -> (
    println "${part 0 width word}";
    paint (part width (str.len word) word) width (left - 1)
  )
  | word _ _ -> (
    print "${word}";
    str.len word
  )

let next_token : str -> (token, str) :=
  | source -> match str.get 0 source with
    | none               -> (hidden, "")
    | some 60            -> tag (part 1 (str.len source) source)
    | some 38            -> entity (part 1 (str.len source) source)
    | some b when b ≤ 32 -> (gap, part 1 (str.len source) source)
    | _ -> (
      let end := plain source 1 31;
      (chunk (part 0 end source), part end (str.len source) source)
    )

// Collect ordinary ASCII together. Stop before a tag, an entity or a gap.
// Bound the depth even for a word spanning the whole page.
let plain : str -> u32 -> u32 -> u32 :=
  | _ i 0 -> i
  | source i left -> match str.get i source with
    | some 60            -> i
    | some 38            -> i
    | some b when 32 < b -> plain source (i + 1) (left - 1)
    | _                  -> i

let tag : str -> (token, str) :=
  | tail -> match text.cut ">" tail with
    | none               -> (chunk "<", tail)
    | some ("h1",  rest) -> (heading,  rest)
    | some ("/h1", rest) -> (boundary, rest)
    | some ("p",   rest) -> (boundary, rest)
    | some ("/p",  rest) -> (boundary, rest)
    | some ("br",  rest) -> (boundary, rest)
    | some (body,  rest) -> (link body, rest)

let link : str -> token :=
  | body -> match text.drop_start "a href=\"" body with
    | none -> hidden
    | some tail -> match utf8.next tail with
      | some (id, "\"") when 65 ≤ id ∧ id ≤ 90 -> anchor (part 0 1 tail)
      | _                                      -> hidden

let entity : str -> (token, str) :=
  | tail when text.starts "amp;" tail -> (chunk "&", part 4 (str.len tail) tail)
  | tail when text.starts "lt;"  tail -> (chunk "<", part 3 (str.len tail) tail)
  | tail when text.starts "gt;"  tail -> (chunk ">", part 3 (str.len tail) tail)
  | tail -> (chunk "&", tail)

```

:::play ex-browser
Playground で開く
:::

## 実行する {#run}

`input` の途中にある空行は残しておきます．空行より上は 1 行が 1 ページです．行頭に `A` から `Z` までの 1 文字でページ ID を書き，その後に ASCII で最大 511 バイトの HTML を続けます．最初に開くのは `A` です．空行より下のコマンドを変えて実行してみましょう．

`1` から `9` でリンクをたどり，`b` で戻り，`f` で進みます．`w` で表示幅を 32 桁と 20 桁の間で切り替えます．ブラウザは受け取ったコマンドを `>` の後に表示し，`q` または入力の終わりで終了します．入力例をそのまま実行した結果を見てみましょう．

```text
--- A / 32 cols ---
# Harbor guide
Follow the blue tiles from the
pier to the old town.
[1]Ferry or [2]Market
> 1
--- B / 32 cols ---
# Ferry
Boats leave at noon & dusk.
Gate 4 faces the lighthouse.
[1]Market
> w
--- B / 20 cols ---
# Ferry
Boats leave at noon
& dusk.
Gate 4 faces the
lighthouse.
[1]Market
> b
--- A / 20 cols ---
# Harbor guide
Follow the blue
tiles from the pier
to the old town.
[1]Ferry or
[2]Market
> 2
--- C / 20 cols ---
# Market
Try the lemon bread
while it is warm.
> f
No later page.
```

## HTML をトークンに分ける {#tokens}

`next_token` が `<a href="B">Ferry</a>` をどう読むか追ってみましょう．開始タグは 12 バイトです．字句解析器は `anchor "B"` と，`F` から始まる残りの文字列を返します．次の呼び出しは `chunk "Ferry"` を返します．普通の文字は空白，`<`，`&`，入力の終わりのいずれかまでまとめて読みます．`plain` の再帰を浅く保つため，32 バイトを超えると続きは次のトークンに回します．終了タグは，未知のタグと同じく `hidden` になります．

ここで扱う HTML ではタグを小文字で書き，リンクは上の例と同じ形で二重引用符を使います．`<h1>` は見出し，`<p>` は段落，`<br>` は改行です．`&amp;`，`&lt;`，`&gt;` はそれぞれ 1 文字に戻して表示するので，幅は 1 桁です．

## 単語を行に収める {#layout}

`pending` は未読の文字列，現在の桁，書きかけの単語，リンク先をまとめたものです．`advance` は 1 回に少なくとも 1 バイト読みます．最大 511 バイトを読むときに文字数だけ呼び出しが重なるのを避けるため，`scan` は処理を半分ずつ 9 回にわたって分けます．深さ 0 なら 1 個，深さ 1 なら 2 個，深さ 9 なら 512 個までのトークンを扱えます．

ブラウザは文字のまとまりを `word` にためます．まとまりが分かれても，間に空白は入りません．各ページの先頭から 9 個までのリンクについて，`advance` は行き先を `links` に記録し，`[1]` のような番号をリンクの文字列と同じ単語に入れます．これで `[1]Ferry` を幅 8 桁の 1 語として扱えます．

空白を読むと，`place` がたまった単語を出力します．区切りの空白を出すかどうかは次の単語がそろってから決めます．フェリーのページでは `Boats leave at noon` が 19 桁です．空白と `&` を加えると 21 桁になるので，幅が 20 桁なら `&` は次の行の先頭に来ます．1 語だけで幅を超えるときは，`paint` が 1 行分ずつ出力します．

## 履歴の現在位置を追う {#history}

最初の `1` で，最大 64 件の履歴に `A` に続いて `B` が入ります．表示幅を変えると履歴を増やさずに `B` を描き直します．戻ると `cursor` は `A` に移り，`trail` には `AB` が残ります．ここで `2` を選ぶと，現在位置までをコピーして `C` を加えるので，履歴は `AC` になります．最後に進む先がないと表示されるのはこのためです．

コマンドを `1 b f 1 q` に変えてみましょう．2 回目の `1` でどのページが開くでしょうか？

:::answer 答えを確認する
市場のページ `C` が開きます．進む操作でフェリーのページを再び表示すると，リンクの表も作り直します．港のページでは 2 番だった市場へのリンクが，フェリーのページでは 1 番です．
:::

## 参照資料 {#sources}

:::sources
[env.std.text](https://github.com/lyren-lang/lyren/blob/main/lyren/std/text.md)
:::
