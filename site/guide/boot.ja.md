# ソースからビルドする

リポジトリに含まれるシードからツールチェーンを構築します。同じパケットの例を評価器とネイティブ実行ファイルの両方で動かしてみましょう。

## ホスト環境を準備する {#section-1}

ビルドタスクはサンドボックスの外で実行されます。信頼できるチェックアウトか隔離された環境を使い、Lyren リポジトリのルートで始めます。x86-64 Linux では Bash、GNU coreutils、procfs が必要です。Apple silicon では `xcode-select --install` で Xcode のコマンドラインツールを入れます。

Nix を使う場合は、先に `./x dev` で開発シェルに入ります。Windows x86-64 では下記のセットアップ手順に従って WSL 2 を用意し、Linux 環境の中で以下の Bash コマンドを実行します。

## ドライバをビルドする {#section-2}

```sh
./x boot
lyr=$(cat .work/boot-path)
"$lyr" check lyren/compiler/examples/next/frames.lyr
```

ブートストラップの出発点は、コンパイラのイメージとネイティブ変換器です。手元のソースからツール群をビルドし、ドライバの場所を `.work/boot-path` に記録します。失敗したら先に進まず、`.work/x.log` を確認します。新しいリビジョンを取得した後は再ビルドしてください。

## 2 つの実行経路を比べる {#section-3}

```sh
"$lyr" exec lyren/compiler/examples/next/frames.lyr
"$lyr" build lyren/compiler/examples/next/frames.lyr
.work/next/frames
```

評価器は 2 件のメッセージに続いて `main` の戻り値を表示します。ネイティブ実行ファイルの出力は 2 件のメッセージです。1 件目は長さ 300 バイト、2 件目はパケットが短すぎることを報告します。

コンパイラはプレアルファ段階です。サンプルとドライバには同じリビジョンを使いましょう。full 方言では、仕様に記載された機能でも未対応と判定される場合があります。ブラウザのチュートリアルは S0 revision 7 を使います。

## 参照資料 {#section-4}

:::sources
[Setup](https://github.com/ubugeeei-prod/lyren/blob/main/.x/setup.md) ·
[Dialect selection](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/build/next.md#dialects) ·
[Examples](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/compiler/examples/README.md)
:::
