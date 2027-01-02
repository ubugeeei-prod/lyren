# 十六進数で出力する

入力を 1 バイトずつ読み，それぞれを 2 桁の十六進数で表示します．改行も目で確かめられます．

:::hint 改行にも 2 桁必要？
改行（LF）の値は 10 です．16 で割った商と余りのどちらかが 0 でも，両方を出力します．
:::

```lyren
let env.core.(
  arith.(div, mod),
  effect.(fail, log),
  failure.(oom),
  mem.(alloc, ref),
  num.(u8),
  text.(str),
)

let env.std.(encoding.hex, io.(print, println), slice)

let main :=
  | () -> (
    let input := str.bytes "Ok\n";
    slice.each (emit hex.upper) input;
    println ""
  )

let emit : hex.letters -> ref u8 -> () / log, alloc, fail oom :=
  | style b -> (
    print "${hex.digit style (div b 16)}";
    print "${hex.digit style (mod b 16)}"
  )

```

:::play ex-hex
Playground で開く
:::

## 実行する {#section-1}

`"Ok\n"` の末尾の `\n` を残して実行します．`4F6B0A` が表示され，続いて 1 回改行されます．末尾の `0A` は入力の改行を表します．出力の行を終えるのは `main` の `println ""` です．

## 1 バイトを 2 桁に分ける {#section-2}

`O` のバイト値 79 を 16 で割ると，商は 4，余りは 15 です．`div` で商を，`mod` で余りを求めます．`hex.upper` を指定すると，`hex.digit` は 4 を `4` に，15 を `F` に変換します．

## 小文字に変えてみる {#section-3}

`hex.upper` を `hex.lower` に変えて，同じ入力で実行しましょう．次に入力の最後の改行だけを消してみてください．

:::answer 答えを確認する
入力に改行があると `4f6b0a`，消すと `4f6b` が表示されます．どちらも最後に改行されます．小文字になるのは，桁の値が 10 から 15 のときだけです．
:::

## 参照資料 {#section-4}

:::sources
[env.std.encoding.hex](https://github.com/lyren-lang/lyren/blob/main/lyren/std/encoding.md#hexadecimal-digits)
:::
