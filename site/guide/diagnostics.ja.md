# コンパイラの診断

コマンド，ソース上の位置，終了値を一緒に記録します．同じ式でも，構文を読むとき，型を照合するとき，評価器で実行するときにそれぞれ失敗する可能性があります．どの記録を引くかはコマンドから判断できます．

## 処理段階から診断コードを引く {#lookup}

まず [CLI の診断形式](https://github.com/lyren-lang/lyren/blob/main/lyren/build/README.md#cli-diagnostics-and-workspace-suites)と[`full` dialect のコード一覧](https://github.com/lyren-lang/lyren/blob/main/lyren/build/commands.md#exit-codes)を参照します．`full` dialect では N1 から N33 がフロントエンド，N34 から N37 が評価器，N38 と N39 がコード生成器の診断です．実行記録で角括弧に入った数字だけが並ぶ行は終了値です．

例えば[ドライバの記録](https://github.com/lyren-lang/lyren/blob/main/tests/cli/transcript.txt#L75-L79)では `first.lyr` の `env.s0.io` に N30 が出ます．このモジュールは S0 専用です．指定のないプロジェクトでは `full` が選ばれ，エラーが起きても言語は切り替わりません．`lyr check --dialect s0 first.lyr` のように[dialect を明示した検査](https://github.com/lyren-lang/lyren/blob/main/tests/cli/transcript.txt#L218-L219)は `[0]` で終わります．S0 のソースにはこの指定を使えます．`lyr check --dependent` で証明を検査した場合は[依存型検査器の記録](https://github.com/lyren-lang/lyren/blob/main/lyren/compiler/examples/dependent/transcript.txt)で E コードを探します．

## パス，文字単位の列，バイト位置 {#locations}

[Unicode の例](https://github.com/lyren-lang/lyren/blob/main/tests/cli/bytes.lyr)に対する[診断](https://github.com/lyren-lang/lyren/blob/main/tests/cli/transcript.txt#L57-L61)を読みます．

```text
bytes.lyr:3:10  error[N30] Expected bool, found u32
  | let café : bool := u32 1
  |          ^
```

行と列は 1 から数えます．`café` の後の空白が9列目，コロンが10列目です．アクセント付きの文字は UTF-8 で2バイトを使いますが，列は一つだけ進みます．コロンは 3 行目の先頭から 10 バイトの位置にあります．インポートと空行で 39 バイトを使うので，ファイルの先頭からゼロで数えた位置は 49 です．

`lyr --ai check FILE` は診断ごとに一つの JSON オブジェクトを標準エラー出力に書きます．エディターで探すときは `path`，`line`，`column` を，元のバイト列で探すときは `offset` を使います．この例で印が付くのは型注釈です．数値を保持したいのか，比較の結果を保持したいのかを決めてから型を直します．

## S0 の束縛と未定義名 {#s0}

[設定ファイルの例](https://github.com/lyren-lang/lyren/blob/main/lyren/build/tests/check/module.txt)では `let bad = nope` の1行9列に E9 が出ます．`=` を `:=` に替えると束縛の書き方が直ります．ただし `nope` が何を指すかは別の問題です．もう一度検査して初期化式も確かめます．

[E19 の例](https://github.com/lyren-lang/lyren/blob/main/lyren/build/tests/check/name.txt)では2行33列にある関数本体の `bad` に印が付きます．使った位置から見える名前と綴りを調べます．引数をそのまま返す関数なら，引数のワイルドカードを名前に替え，本体でも同じ名前を使います．ワイルドカードでは `bad` は束縛されません．

## 構文解析の回復と欠けた記号 {#syntax}

[構文エラーの記録](https://github.com/lyren-lang/lyren/blob/main/tests/cli/transcript.txt#L19-L32)では N2 が1行22列を指します．節は `| y` で途切れています．必要なのは矢印と本体の両方です．`-> y` を補えば二つの欠落を埋められます．この段階では節の型が合うかどうかはまだ分かりません．

同じ記録の下を見ると，N5 は5行目と6行目の開き括弧を，N15 は6行目のバックスラッシュを指しています．閉じ括弧を足す前に，それぞれの開き括弧がどの式を囲むかを決めます．編集すると構文解析の回復先が変わることがあるので，再検査して次の位置を確かめます．

## N30 の効果と所有権 {#n30}

[`full` dialect の実行記録](https://github.com/lyren-lang/lyren/blob/main/lyren/compiler/examples/next/transcript.txt)から二つの診断を比較します．一つ目は [reject/failures.lyr](https://github.com/lyren-lang/lyren/blob/main/lyren/compiler/examples/next/reject/failures.lyr) です．

```text
reject/failures.lyr:7:11  error[N30] The body has effects that its type does not name. Write / fail str behind the result type
  | let halve : u32 -> u32 :=
  |           ^
```

呼び出し例で 12 を渡していても，奇数の分岐では失敗し得ます．[failures.lyr](https://github.com/lyren-lang/lyren/blob/main/lyren/compiler/examples/next/failures.lyr) で呼び出し元まで追うと，`halve` と `quarter` の両方が `/ fail string` を宣言しています．`main` では `with attempt` で成否をパターン照合できる値にします．6 を渡すと最初の呼び出しで 3 になり，次は `3 is odd` で失敗します．

`reject/owners.lyr:12:25` の N30 は `shred novel + shred novel` の二つ目の `novel` を指します．最初の呼び出しが所有権を受け取ったためです．[owners.lyr](https://github.com/lyren-lang/lyren/blob/main/lyren/compiler/examples/next/owners.lyr) では `ref book` を取る `title` で2回読み，最後に一度だけ `shred` に本を渡します．ログには `Lyra` が2回現れ，戻り値は 212 です．

## 練習問題 —— 証明の E37 と E38 {#dependent}

[拒否されるパケット](https://github.com/lyren-lang/lyren/blob/main/lyren/compiler/examples/dependent/reject/pairs.lyr)の最後の宣言です．

```lyren
let reply : packet := (two, (7, end))
```

ヘッダーが `two` なのに，なぜ `end` に印が付くのでしょうか．[検査記録](https://github.com/lyren-lang/lyren/blob/main/lyren/compiler/examples/dependent/transcript.txt#L25-L32)では30行33列の E37 に `Expected (u32, done), found done.` とあります．`words n` にヘッダーを代入し，2段展開すると `(u32, (u32, done))` です．7 の後にもう1語必要です．[受理されるパケット](https://github.com/lyren-lang/lyren/blob/main/lyren/compiler/examples/dependent/pairs.lyr)はここに値を補っています．

```lyren
let reply : packet := (two, (7, (9, end)))
```

[reject/levels.lyr](https://github.com/lyren-lang/lyren/blob/main/lyren/compiler/examples/dependent/reject/levels.lyr) の E38 と比べます．こちらは `let all : type 0 := type 0` で宣言した型と本体が食い違います．`type 0` 自体が一段上に属するため，本体を保つなら宣言する型を `type 1` にします．

## 練習問題 —— 三つの実行失敗を見分ける {#status}

`stop.lyr`，`wide.lyr`，`budget.lyr` の[三つの実行記録](https://github.com/lyren-lang/lyren/blob/main/tests/cli/transcript.txt#L90-L113)を読みます．プログラムに書いた失敗まで実際に進んだのはどれでしょうか．

[stop.lyr](https://github.com/lyren-lang/lyren/blob/main/tests/cli/stop.lyr) だけです．`before` を記録した後，`checked 7` が `n < 3` を満たさず，処理されなかった失敗が N34 と終了値 1 で報告されます．`wide.lyr` の N35 と終了値 2 は評価器が式に未対応という意味です．[budget.lyr](https://github.com/lyren-lang/lyren/blob/main/tests/cli/budget.lyr) の N36 と終了値 3 は評価器がステップ数の上限に達したという意味です．回数を減らしてループを確かめます．どちらの警告からも元の入力に対する結果は分かりません．
