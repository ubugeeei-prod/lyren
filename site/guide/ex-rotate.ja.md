# 英字を巡回させる

ASCII の小文字をアルファベット順に 3 文字ずつ進めます．`z` の次は `a` に戻ります．

:::hint Zz は両方とも変わる？
`mod` を含む式にたどり着くのは，文字コードが 97 から 122 までの文字だけです．
:::

```lyren
let env.core.(
  arith.(mod),
  effect.(fail),
  failure.(oom),
  mem.(alloc, arena, mut, ref),
  num.(u32),
)

let env.std.(io.(print), text.builder, text.builder.(builder), text.utf8)

let main :=
  | () -> (
    let room   := arena 4294967295;
    let start  := builder.empty_in room;
    let result := utf8.fold (rotate 3) start "xyz! Zoo\n";
    print (builder.text (ref result))
  )

let rotate : u32 -> builder -> u32 -> builder / alloc, fail oom :=
  | shift before code -> (
    let out := mut before;
    builder.add_char (turn code shift) out;
    out
  )

let turn : u32 -> u32 -> u32 :=
  | code _     when code < 97  -> code
  | code shift when code < 123 -> 97 + mod (code - 97 + mod shift 26) 26
  | code _ -> code

```

:::play ex-rotate
Playground で開く
:::

## 実行する {#section-1}

`main` の文字列を `"xyz! Zoo\n"` にすると，`abc! Zrr` と改行が出力されます．記号，空白，大文字はそのままです．

## 末尾で先頭に戻る {#section-2}

`utf8.fold` は Unicode のスカラー値を 1 つずつ `rotate` に渡します．変換した文字をビルダーに順に追加します．文字列に `é` を加えてみましょう．値が 233 なので，そのまま残ります．

`x` の文字コードから 97 を引くと，先頭を 0 とした位置は 23 です．3 を足すと 26 になり，26 で割った余りは 0 です．ここに 97 を足すと `a` に戻ります．

位置に足す前に，移動量を 26 で割った余りにします．`"az"` に `rotate 4294967295` を試してみましょう．余りは 21 なので，結果は `vu` です．元の移動量をそのまま `z` の位置に足すと `u32` の範囲を超えます．

## 元の文字に戻す {#section-3}

文字列を `"abc! Zrr\n"` に置き換え，`rotate 3` を `rotate 23` に変えます．先頭の 3 文字を予想してみましょう．

:::answer 答えを確認する
出力は `xyz! Zoo` と改行です．2 回で合計 26 文字進むので，アルファベットをちょうど一周します．
:::

## 参照資料 {#section-4}

:::sources
[env.std.text.utf8](https://github.com/lyren-lang/lyren/blob/main/lyren/std/text.md#characters)
:::
