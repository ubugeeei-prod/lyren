# Lyren の読み方

真偽値を受け取って、画面に + か − を書く。これだけの処理にも、値を選ぶ関数と、外の世界に 1 バイトを送る操作が登場します。

## 関数を一節ずつ読む {#input}

```lyren
let signal :=
  | (true  : bool) : u32 -> 43
  | (false : bool) : u32 -> 45
```

`let` は左の名前を右の定義に結びつけます。この定義には `|` で始まる節が 2 本あります。入力はどちらも `bool`。どの節を選んでも、矢印の右には `u32` の値があります。関数全体の型は `bool -> u32` です。

上の節の `true` はパターンです。入力がそれに一致すれば 43 を返します。まず `signal false` を頭の中で評価してみましょう。最初の節には一致しません。次の節が選ばれて、式全体の値が 45 に決まります。

## どこで文字になるのか {#evaluation}

```lyren
let _ := write (signal false);
write 10
```

内側の式を 45 に置き換えると `write 45` が残ります。ここで初めて標準出力にバイトが届きます。45 は ASCII のマイナス記号です。続いて `write 10` で改行します。

[完全な例を Playground で開きます](/ja/playground/?example=functions)。呼び出し側の `signal` にカーソルを置いて F12 を押すと定義に移動します。Shift + F12 で、この定義を使う 2 箇所も確認できます。片方の `false` を 45 に書き換え、Check で型エラーが出る場所を予想してみてください。

## 同じ計算を別の段階で見る {#lowering}

変更を戻して Run を押すと、C0 がソースを中間命令列 B0 に変換し、Wasm バックエンドが実行用のモジュールを作ります。ブラウザで走るのはこのモジュールです。

B0 タブでブロックを選び、そのまま x86-64 に切り替えてみましょう。Linux 用の変換器が同じ B0 から作った機械語を読めます。この変換器は命令ごとに 64 バイトを確保します。最初の命令のアドレスは `0x400140`、次は `0x400180`。表示では空きを埋める NOP を省いています。

## 次に試すこと {#dialects}

ブラウザで動かしたのは、コンパイラ自身を組み立てるための小さな方言 S0 です。[チュートリアル](/ja/learn/hello/)ではこの範囲で、入力が途中で切れても扱えるプログラムを書きます。

ここからは [ローカルでビルドしたドライバ](/ja/learn/boot/) を使います。full 方言ではスライスの境界、エフェクト、所有権を順に調べます。最後に独立した依存型検査器で、ベクトルの長さを型に書く例を読みます。

## 参照資料 {#references}

:::sources
[S0](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/.x/spec/s0/README.md) ·
[Playground](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/playground/README.md) ·
[Full dialect](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/build/next.md)
:::
