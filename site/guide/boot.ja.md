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

## ドライバが選んだ dialect を確かめる {#dialect}

`check` がこの例に使う dialect は，`frames.lyr` と同じ場所にある[パッケージ設定](https://github.com/lyren-lang/lyren/blob/main/lyren/compiler/examples/next/.config.lyr)で `full` と指定されています．`reject/` の例もこの指定を引き継ぎます．ファイルの内容がまったく同じでも，S0 のパッケージにコピーすると診断が変わることがあります．

コピー先で検査に失敗したら，`check` の直後，ファイル名の前に `--dialect full` を挟んで再度検査します．これで通るなら，dialect を指定している最寄りの設定ファイルを探します．コマンドで明示した dialect が設定より優先されます．複数のファイルを一度に指定した場合は，最後のファイルの場所から探します．

## 新しいプロジェクトを実行する {#project}

リポジトリのルートで，先ほどビルドしたドライバを使います．丸括弧の中でだけディレクトリを移動します．

```sh
"$lyr" new demo
(
  cd demo || exit 1
  "$lyr" check
  "$lyr" build
  "$lyr" run
  "$lyr" test
)
```

`check` はアプリを実行せずにソースを検査します．既定の `dev` プロファイルではネイティブの実行ファイルを作ります．`run` は必要に応じてビルドし，アプリを実行します．画面に `Hello, demo!` と表示されます．最後のコマンドで 2 通りの挨拶をテストします．

実行ファイルが複数ある場合は名前で選びます．たとえば，`"$lyr" run --bin main -- Ada` はプログラムに `Ada` を渡します．このアプリは引数を使わないので，挨拶は変わりません．設定に書かれたタスクをまとめて実行するには，プロジェクト内で `"$lyr" task check` を使います．lint，ビルド，テストも実行します．

## 2 通りの実行結果を比べる {#section-3}

リポジトリのルートに戻り，ファイルを直接指定します．`full` dialect では，`run` は事前コンパイル（AOT）でネイティブの実行ファイルを作って起動します．コンパイルに失敗すると，そこで止まります．参照評価器で実行するには `--interpret` を指定します．

```sh
"$lyr" run lyren/compiler/examples/next/frames.lyr
"$lyr" run --interpret lyren/compiler/examples/next/frames.lyr
```

実行ファイルを手元に残すには，次のようにビルドします．

```sh
"$lyr" build lyren/compiler/examples/next/frames.lyr
.work/next/frames
```

3 回とも，最初にパケットの長さが 300 バイトであること，次に入力が短すぎることを示すメッセージが出ます．最後に `main` の戻り値も表示されることを確認します．

コンパイラはまだ開発の初期段階にあります．サンプルとドライバは同じリビジョンのものを使ってください．`full` dialect では，仕様にある機能でも未対応として報告されることがあります．

## 出力の各行をコードと照らし合わせる {#transcript}

[サンプル](https://github.com/lyren-lang/lyren/blob/main/lyren/compiler/examples/next/frames.lyr)と[実行記録](https://github.com/lyren-lang/lyren/blob/main/lyren/compiler/examples/next/transcript.txt#L44-L53)を見比べます．最初のスライスにはヘッダーが 2 バイトとも含まれるので，最初の `println` には `the frame has 300 bytes` が渡ります．次のスライスは 1 バイトで終わるので，次の `println` には `the packet is too short` が渡ります．どちらも同じ配列を使うため，標準入力に何を打ち込んでも結果は変わりません．

`value ()` は戻り値の表示です．3 回目の `println` はありません．実行記録のその下にある `[0]` は終了ステータスなので，出力を比べるときは除きます．同様に `Built` や `Reused` は[ビルドコマンド](https://github.com/lyren-lang/lyren/blob/main/lyren/build/commands.md#native-programs)の表示です．プログラムの出力だけを記録するには `.work/next/frames` を単独で実行します．

## どの段階で止まったかを調べる {#diagnose}

まず `.work/boot-path` が指すドライバと，サンプルが同じリビジョンから作られたものかを確かめます．次に `check` で型検査だけを行い，成功したら `run --interpret` で評価します．実行ファイルを比べるのは最後です．

`check` で止まる場合は，使用中の dialect と最初の診断を確認します．`run --interpret` が成功して実行ファイルだけが異なる場合は，同じ入力を使い，標準出力と戻り値を分けて記録します．

次の実験には[スライス](/ja/learn/native/)が向いています．今ビルドした例のガードを 1 文字変えると，検査器が何を根拠に読み取りを許可したかを確認できます．

## 予想どおりの失敗かを見分ける {#status}

比較のために[ガードを弱めた例](/ja/learn/native/#section-2)を使います．`reject/frames.lyr` を検査すると `xs[1]` で N30 が出て，終了ステータスは 1 になります．この例の `main` は単に 0 を返します．そこから呼ばれなくても，`length` の定義は検査の対象です．元の実行ファイルが正常に動いても，検査で拒否された定義の動作を確認したことにはなりません．

次に[評価器の診断を 2 件](https://github.com/lyren-lang/lyren/blob/main/tests/cli/transcript.txt#L102-L115)比べます．`wide.lyr` の N35 と終了ステータス 2 は，評価器がこの式に未対応だという意味です．`budget.lyr` の N36 と終了ステータス 3 は，評価のステップ数が上限に達したことを示します．後者なら入力を小さくして調べられます．前者ではステップ数を減らしても未対応の演算を実行できるようにはなりません．

## 実習　二つのファイルで一つのプログラムを作る {#scale-unit}

小さな計算ライブラリを別のファイルから使えるか，ビルドしたドライバで確かめます．[scale.lyr](https://github.com/lyren-lang/lyren/blob/main/tests/cli/scale.lyr) の末尾には `let env.module := env.demo.scale` とあります．この宣言がモジュールの名前を決めます．先頭に戻ると，`double` に付いた `{pub}` が，ほかのファイルから使える名前を示しています．

[uses.lyr](https://github.com/lyren-lang/lyren/blob/main/tests/cli/uses.lyr) の一行目を，モジュールを指定する `env.demo.scale` と，そこから取り出す `(double)` に分けます．まず宣言と照らし合わせ，次に呼び出しの 21 が `double` の引数の型 `u32` に合うことを確かめてください．これで三か所のうち一つだけを変えたとき，どこまで検査が進むかを予想できます．

## 戻り値が同じ二つの例を区別する {#scale-control}

[先ほどのドライバ](#section-2)を使い，リポジトリのルートで `"$lyr" run tests/cli/scale.lyr tests/cli/uses.lyr` を実行します．`main` が `twice` と表示し，`double` が 21 と 21 を足すので，次の行は `value 42` です．[実行記録](https://github.com/lyren-lang/lyren/blob/main/tests/cli/transcript.txt#L157-L162)のファイル名には，共通の `tests/cli/` が省かれています．

今度は同じディレクトリの `steps.lyr` と `climb.lyr` をこの順に指定します．40 に 1 を二回足すので，こちらも `value 42` ですが，`twice` は出ません．二つの例を区別するテストには，最初の一行も残しましょう．`steps.lyr` は宣言を省き，ファイル名から `env.steps` という名前を得ています．

## 読み込みに必要な情報を一つずつ外す {#scale-import}

まず `"$lyr" run tests/cli/uses.lyr` として，ライブラリの指定を外します．[モジュールが見つからないときの記録](https://github.com/lyren-lang/lyren/blob/main/tests/cli/transcript.txt#L195-L200)では N31，終了ステータス 2 です．同じディレクトリに `scale.lyr` があっても，`env.demo.scale` という名前からその場所を見つけられません．ファイルを明示すると，配置を変えずに末尾の宣言を使えます．

次に `"$lyr" check tests/cli/stray.lyr tests/cli/scale.lyr` とします．今度はモジュールが見つかりますが，読み込もうとした `triple` が公開されていません．診断は 1 行目の 21 列目を指す N30，終了ステータスは 1 です．ファイルを探し直す前に，公開された名前の一覧と見比べます．

## 練習　直すファイルを見つける {#scale-argument}

`"$lyr" check tests/cli/scale.lyr tests/cli/misuse.lyr` でも N30 が出ます．ライブラリに公開名を追加すれば直るでしょうか．

[診断の位置](https://github.com/lyren-lang/lyren/blob/main/tests/cli/transcript.txt#L181-L185)は `misuse.lyr` の 5 行目，18 列目の `true` です．ここまで来れば `double` の型は分かっています．必要なのは `u32` で，渡したのは `bool` です．呼び出し側で引数を 21 に替えると計算結果は 42 になります．このファイルにはログを出す文がないので，実行しても `twice` は表示されません．

## Blacksmith でのビルド時間と容量 {#blacksmith}

2026 年 12 月 27 日（日本時間）に [Blacksmith のジョブ](https://github.com/lyren-lang/lyren/actions/runs/51966016779/job/160669837427) で観測した 1 回分の値です．Ubuntu 24.04，32 vCPU を使いました．ベンチマークの中央値や性能保証ではありません．

チェックアウト後の `./x boot` は約 5.14 秒で，その後に `./x check` を挟んでから実行した `./x build` は約 64 ミリ秒でした．この 2 つはジョブの各ステップの開始から次のステップ開始までをログの時刻から求めた概算です．後者には 86 件の Built と 2 件の Reused が記録されています．

次にソースを変更せず，構築済みのドライバで `lyr build` を実行しました．前後で取得した時刻の差は約 21 ミリ秒です．再ビルド直前の `du -sk .work` は 65,256 KiB，約 63.73 MiB でした．ツールと検査の生成物も含む作業ディレクトリの使用量です．配布するプログラムやチェックアウト全体の大きさとは区別してください．

## 最初のコンパイラの作り方 {#seeds}

このリビジョンで Linux x86-64 のブートストラップに使うのは，183,714 バイトのコンパイライメージと 70,696 バイトの変換器，それにソースコードと先述のホストツールです．ほかのプログラミング言語のコンパイラは必要ありません．[ブートストラップの手順](https://github.com/lyren-lang/lyren/blob/main/lyren/bootstrap/c0/core/README.md)では，新しくビルドしたコンパイラが元のイメージを 1 バイトの違いもなく再現する過程を追えます．

## 参照資料 {#section-4}

:::sources
[Setup](https://github.com/lyren-lang/lyren/blob/main/.x/setup.md) ·
[Dialect selection](https://github.com/lyren-lang/lyren/blob/main/lyren/build/commands.md#dialects) ·
[Examples](https://github.com/lyren-lang/lyren/blob/main/lyren/compiler/examples/README.md)
:::
