# 同じ数値に異なる型を付ける

音の高さと音量をどちらも 65 とします．値が同じでも，別々の型を使えば，引数の取り違えをコンパイラが検出できます．

:::hint どちらも 65 なら入れ替えてもいい？
`play note` を `play loud` に変えてみましょう．エラーメッセージにはどんな型の名前が出てくるでしょうか．
:::

```lyren
let env.core.(
  effect.(fail, log),
  failure.(oom, out_of_range),
  io.(print, println),
  mem.(alloc),
  num.(u8, u32),
  result.(err, ok),
  text.(str, string),
)

let pitch := (
  | note_of u32
)

let volume := (
  | volume_of u32
)

let main :=
  | () -> (
    let note := note_of 65;
    let loud := volume_of 65;
    play note;
 // ^?
    println (level loud)
  )

let play : pitch -> () / log, fail out_of_range, alloc, fail oom :=
  | (note_of n) -> (
    let data := [u8 n];
    match str.from_utf8 data[0..1] with
      | ok s  -> print "${s}"
      | err _ -> print "�"
  )

let level : volume -> str :=
  | (volume_of n) -> match n with
    | _ when n < 64 -> "-"
    | _             -> "+"

```

:::play wrappers
Playground で開く
:::

## 実行する {#section-1}

実行すると，`A+` が表示され，改行されます．

## 値を包んで取り出す {#section-2}

型 `pitch` には `note_of` という構築子が一つあります．`note_of 65` で数値を包み，`play` のパターン `note_of n` で中の値を取り出して `n` と名付けます．

もう一つの 65 は `volume_of` で包みます．この値を使うのは `level` です．中の数と 64 を比べて記号を選びます．二つの値が同じでも，コンパイラは型から用途を区別できます．

## 書き換えて試す {#section-3}

`play` に `loud` を渡して検査します．そのあと呼び出しを元に戻し，音量だけを 63 に下げます．

:::answer 答え合わせ
`play` が求める型は `pitch` で，渡した値の型は `volume` なので，N30 が出ます．元の呼び出しで音量を 63 にすると，出力は `A-` です．
:::

## 境界値を出力で確かめる {#boundary}

音の高さは 65 のまま，音量を順に 63，64，65 と変えます．出力は `A-`，`A+`，`A+` です．条件 `n < 64` に 64 自身は含まれないので，63 と 64 の間で記号が変わります．

今度は音量を 64 に固定して `note_of 66` を試します．最初の文字だけが `B` に変わり，どの値がどの文字を決めているかが分かります．

## 型だけで守れること {#limits}

`note_of 256` を試しましょう．構築子が受け取る `u32` に 256 は収まります．一方，1 バイトで表せる最大の値は 255 なので，`play` の中で `u8 n` に変換すると失敗します．この可能性を `play` の型に `fail out_of_range` と書いています．

1 バイトだけで UTF-8 の文字を表せるのは ASCII の範囲です．`str.from_utf8` でその 1 バイトを調べると，65 なら文字列 A が得られます．255 ならエラーの節で置換文字 `�` を出力します．この例は文字列を出力するので，UTF-8 として不正なバイトはそのまま送れません．

## 出力を順に追う {#writes}

[元の例](#section-1)をたどります．`play` のパターンで 65 を取り出し，`ok` の節で A を出力します．もう一つの 65 は `n < 64` を満たさないので，`level` は `"+"` を返します．その記号を出力して改行するのは，外側の `println` です．

元の音の高さで `volume_of 256` を試すと，`A+` と改行が出ます．音量はそのまま比較に使い，1 バイトに変換するのは音の高さだけです．

## 音の高さに別名を付ける {#alias}

`note` を束縛した直後に `let key := note;` を挿入し，`play key` と書きます．名前を変えても型は `pitch` のままで，出力も変わりません．

束縛を `let key := 65;` に変えると，検査に失敗します．`play 65` と書いても同じです．`play` が求める型から，どの構築子で値を包んだかまでさかのぼってみましょう．

## 包む前の取り違えを見つける {#raw-values}

入力が音の高さ 66，音量 63 の順に届くとします．最初の数を音量，次の数を音の高さとして包むとどうなるでしょうか．

型の検査は通ります．音の高さ 63 は `?`，音量 66 は `+` なので，期待した `B-` が `?+` になります．入力順の検査には 64 を挟む異なる二つの値を使いましょう．同じ値だとこの誤りに気付けません．

## 実習　投稿履歴に署名を付ける {#wrappers-byline}

[identifiers.lyr](/ja/playground/?example=full/identifiers) を開いて実行すると
`post 42 by user 7` と改行が出ます．これで同じ人の投稿をたどれます．

`main` で先に束縛するのは `author`，先に表示するのは `reply` です．
番号の意味を示す接頭辞はどこから来るのでしょうか．

## 番号を取り出す場所を決める {#wrappers-formatting}

`show_post` はパターン `post n` で番号を取り出し，`"post ${n}"` で表示を
作ります．`show_user` はパターン `user n` で著者の番号を取り出します．
二つの結果を `main` の文字列で組み合わせます．

`show_user` に `reply` を渡すと，利用者の番号が必要な場所に投稿の番号が
来たため，Check が `N30` を報告します．引数を戻し，`show_user` の接頭辞だけを
`post` に変えると，検査を通って `post 42 by post 7` と出ます．
出力のテストには接頭辞も含めましょう．

## 表示した番号をもう一度使いたい {#wrappers-receipt}

接頭辞を戻し，`main` の閉じ引用符の直前に ` / ${show_post reply}` を
加えます．表示は `post 42 by user 7 / post 42` です．最初の呼び出しでは
識別子のコピーを使うので，もう一度 `reply` を使えます．

`let last := show_post reply;` と束縛して `show_post last` を呼ぶと
どうなるでしょうか．最初の結果はすでに文字列です．表示用の文字列を
再利用するなら，直接 `${last}` と書けます．

## 練習問題　編集者を記録する {#wrappers-editor}

`println` の前に `let editor := user 9;` を加えます．投稿を編集した人を
表示するには，文字列の末尾に何を加えればよいでしょうか．

` edited by ${show_user editor}` と加えます．ここで `author` を渡しても，
両方とも `user_id` 型なので検査は通ります．別の人が編集した投稿を残し，
7 と 9 の前にどの言葉が来るか確かめましょう．

## 参照資料 {#section-4}

:::sources
[Lyren · Declarations](https://github.com/lyren-lang/lyren/blob/main/lyren/elaborate/declarations.md) ·
[Typed identifiers](https://github.com/lyren-lang/lyren/blob/main/site/guide/examples/std/identifiers.lyr)
:::
