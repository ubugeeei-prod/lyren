# ソースからビルドする

リポジトリに同梱されているコンパイラを使って，手元で Lyren のツールチェーンをビルドします．次に，パケットを読み取るサンプルを 2 通りの方法で実行し，出力を比べてみましょう．

## ホスト環境を準備する {#section-1}

ビルド処理はサンドボックスの外で実行されます．信頼できるソースコードを使うか，隔離した環境を用意してください．x86-64 Linux では Bash，GNU coreutils，procfs が必要です．Apple シリコン搭載の Mac では `xcode-select --install` で Xcode のコマンドラインツールをインストールします．

以降のコマンドは Lyren リポジトリのルートで実行します．Nix を使う場合は，先に `./x dev` で開発シェルを起動してください．x86-64 版の Windows では，末尾のセットアップ手順を参考に WSL 2 を用意し，Linux 環境の Bash で実行します．

## ドライバをビルドする {#section-2}

```sh
./x boot
lyr=$(cat .work/boot-path)
"$lyr" check lyren/compiler/examples/next/frames.lyr
```

`./x boot` は，同梱のコンパイラとネイティブコードへの変換ツールを使って，手元のソースからツールチェーンをビルドします．生成されたドライバ `lyr` のパスは `.work/boot-path` に記録されます．ビルドに失敗した場合は，先に `.work/x.log` を確認してください．ソースを更新したら，もう一度ビルドします．

## 実行方法による出力の違い {#section-3}

```sh
"$lyr" exec lyren/compiler/examples/next/frames.lyr
"$lyr" build lyren/compiler/examples/next/frames.lyr
.work/next/frames
```

どちらの方法でも，最初にパケットの長さが 300 バイトであること，次に入力が短すぎることを示すメッセージが出ます．`exec` で実行すると，最後に `main` の戻り値も表示されます．`build` で作った実行ファイルを起動すると，表示されるのは 2 行のメッセージだけです．

コンパイラはまだ開発の初期段階にあります．サンプルとドライバは同じリビジョンのものを使ってください．Lyren の `full` モードには，仕様にあっても未実装の機能があります．ブラウザのチュートリアルでは S0 revision 7 を使います．

## どの段階で止まったかを調べる {#diagnose}

まず `.work/boot-path` が指すドライバと，サンプルが同じリビジョンから作られたものかを確かめます．次に `check` で型検査だけを行い，成功したら `exec` で評価します．実行ファイルを比べるのは最後です．

`check` で止まる場合は，使用中の方言と最初の診断を確認します．`exec` が成功して実行ファイルだけが異なる場合は，同じ入力を使い，標準出力と戻り値を分けて記録します．

次の実験には[スライス](/ja/learn/native/)が向いています．今ビルドした例のガードを 1 文字変えると，検査器が何を根拠に読み取りを許可したかを確認できます．

## 参照資料 {#section-4}

:::sources
[Setup](https://github.com/ubugeeei-prod/lyren/blob/main/.x/setup.md) ·
[Dialect selection](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/build/next.md#dialects) ·
[Examples](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/compiler/examples/README.md)
:::
