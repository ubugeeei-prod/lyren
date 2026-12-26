# Lyren の読み方

真偽値に応じて `+` か `-` を出力するプログラムを読み解きます。まず関数がどちらの記号を選ぶのか、次にその記号がどこで出力されるのかを追ってみましょう。

## 関数を一節ずつ読む {#input}

```lyren
let signal :=
 // ^?
  | (true  : bool) : u32 -> 43
  | (false : bool) : u32 -> 45
```

`let` は `:=` の右側の定義に、左側の名前を付けます。`signal` の定義には `|` で始まる節が 2 つあります。どちらの節も `bool` を受け取り、矢印の右側で `u32` の値を返します。したがって、関数全体の型は `bool -> u32` です。

最初の節の `true` は、引数と照らし合わせるパターンです。一致すれば 43 を返します。では `signal false` はどうでしょうか。最初の節には一致しませんが、次の節の `false` に一致するので、結果は 45 です。

## 数値が文字として表示されるまで {#evaluation}

```lyren
let _ := write (signal false);
write 10
```

内側の `signal false` を計算すると、式は `write 45` になります。ここで初めて標準出力に 1 バイトが書き込まれます。45 は ASCII で `-` を表します。続く `write 10` で改行します。

[Playground でコード全体を開きます](/ja/playground/?example=functions)。呼び出し側の `signal` にカーソルを置いて F12 を押すと、定義に移動します。Shift + F12 で呼び出し元の 2 か所を確認できます。次に、呼び出し側の `false` を `45` に書き換えてみましょう。どこで型エラーになるか予想してから「Check」を押してください。

## ソースコードから機械語までを追う {#lowering}

変更を元に戻して「Run」を押します。コンパイラ C0 がソースコードを B0 という中間命令列に変換します。続いて Wasm バックエンドが B0 からモジュールを生成し、ブラウザがそのモジュールを実行します。

「B0」タブでブロックを選び、「x86-64」タブに切り替えてみましょう。Linux 向けのバックエンドが同じ B0 から生成した機械語を確認できます。B0 の命令ごとに 64 バイトを確保するため、先頭の命令は `0x400140`、次の命令は `0x400180` から始まります。余った領域を埋める NOP 命令は表示を省略しています。

## 次に試すこと {#dialects}

ブラウザで実行したのは S0 のプログラムです。S0 は、Lyren コンパイラのビルドに必要な機能に絞った言語です。[チュートリアル](/ja/learn/hello/)では S0 を使い、入力が途中で途切れた場合も扱えるプログラムを書きます。

次の章からは[手元でビルドしたドライバ](/ja/learn/boot/)を使います。Lyren の `full` モードでスライスの境界、エフェクト、所有権を順に見ていきます。最後に、専用の依存型検査器を使って、ベクトルの長さを型で表せることを確かめます。

## 参照資料 {#references}

:::sources
[S0](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/.x/spec/s0/README.md) ·
[Playground](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/playground/README.md) ·
[Full dialect](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/build/next.md)
:::
