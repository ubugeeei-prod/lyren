# モジュールとインポート

ファイルをまたぐ呼び出しは，モジュールのパス，そのモジュールが公開する名前，呼び出し側で使う名前の順に追います．三つはそれぞれ独立に変えられます．ここでは `full` dialect のコンパイル単位と S0 のパッケージを扱います．

## モジュールの境界と main {#units}

`full` dialect ではファイルとそこからインポートするモジュールが一つのコンパイル単位を構成します．ドライバに複数のファイルをまとめて渡すこともできます．次は [scale.lyr](https://github.com/lyren-lang/lyren/blob/main/tests/cli/scale.lyr) から冒頭のコメントを省いたものです．

```lyren
let env.core.num.(u32)

let {pub} double : u32 -> u32 :=
  | n -> n + n

let env.module := env.demo.scale
```

最後の行から上へ読みます．この行は上にある宣言を `env.demo.scale` というパスのモジュールにまとめ，そこで閉じます．明示的に渡すファイルは末尾にこの指定があればパスから予想する場所以外にも置けます．インポートをたどって見つけたファイルで指定がパスと食い違う場合，そのファイルは候補から外れます．

最後のモジュールには閉じる行がありません．検査器はここで `main` を探します．[uses.lyr](https://github.com/lyren-lang/lyren/blob/main/tests/cli/uses.lyr) では最初の宣言より前にインポートを書いています．

```lyren
let env.demo.scale.(double)
let env.std.io.(println)

let main :=
  | () -> (
    println "twice";
    double 21
  )
```

`lyr run scale.lyr uses.lyr` の[実行記録](https://github.com/lyren-lang/lyren/blob/main/lyren/build/commands.md#modules-and-files)にはログの `twice` と結果の `value 42` が並びます．ログを出すのは呼び出し側です．インポートした関数は入力を自分自身に足すだけです．

## env から始まるパスの解決 {#paths}

`full` dialect の起点ファイルがパッケージに属していない場合，`env.text.lines` は起点のあるディレクトリから `text/lines.lyr` または `text/lines/lines.lyr` を探します．パッケージ内での `env.package.lines` の起点はインポートを書くファイルが属するパッケージです．パッケージ `kit` で `env.package` だけを指定するとルートの `kit.lyr` を選びます．

ワークスペース内のパッケージ `kit` にある `lines.lyr` は `env.deps.kit.lines` です．`env.std.text.ascii` はワークスペースのメンバー `std` を使い，それがなければドライバに同梱されたライブラリを使います．[`full` dialect の解決規則](https://github.com/lyren-lang/lyren/blob/main/lyren/build/commands.md#modules-and-files)では，ファイル名が `match.lyr` のように予約語と一致する場合のパスは `env.match_` です．

## 修飾名と名前を列挙するインポート {#selection}

`let env.demo.scale` と書くとパスの末尾を修飾子にでき，呼び出しは `scale.double 21` になります．`let env.demo.scale.(double)` と書いた場合は `double 21` です．同じモジュールに対して二つの形式を併用できます．どちらも宣言より前に置きます．

公開された直和型のコンストラクタはそれぞれ固有の名前で公開されます．パターンで使うには `shapes.line n` のように修飾するか，`line` も個別にインポートします．型だけを列挙してもコンストラクタの短い名前は入りません．[モジュールの規則](https://github.com/lyren-lang/lyren/blob/main/lyren/elaborate/modules.md)にある `env.builtin` を使えば，`full` dialect でプレリュードの名前を指定したり再公開したりできます．

## `full` dialect の別名と公開範囲 {#aliases}

`let env.demo.arith.(double := twice, next)` の左辺は手元で使う名前，右辺は相手が公開する名前です．[LIB.MOD.029 と 030](https://github.com/lyren-lang/lyren/blob/main/lyren/.x/tests/library/modules/renames.lyr) では `next (double 3)` が 7 になります．このインポートで `twice` に与えた名前は `double` だけなので，`twice 3` と呼ぶと失敗します．

ここでインポートできる宣言は `{pub}` を付けたものだけです．非公開の `seed` に `start` という別名を付けても `seed` の位置で失敗します．インポート自体に `{pub}` を付けると，列挙した名前を別のモジュールに公開できます．手元で使う名前を重複させたり，同じ名前を改めて宣言したりすると，二度目の位置で衝突します．一つの宣言を二つの異なる名前で参照することはできます．

## S0 パッケージのスコープと依存関係 {#s0}

[インポートを使う S0 パッケージのビルド](https://github.com/lyren-lang/lyren/blob/main/lyren/build/packages.md#scopes)では，ビルド計画と `let` の直後のスコープを確認します．`check/terms.lyr` の宣言なら，指定なしと `{self}` はファイル内だけです．`{super}` は親の `check` とその配下，`{package}` はパッケージ全体に届きます．`{pub}` ならライブラリが提供する名前を直接の依存元からインポートできます．

ワークスペースのリンカは C0 より前にアクセスを検査し，違反があれば E26 を出します．C0 単体ではパッケージの依存関係まで検査できません．[連結した S0 の単位](https://github.com/lyren-lang/lyren/blob/main/lyren/.x/spec/s0/modules.md)では非公開名のインポートは E19，名前の重複は E15 です．S0 ではモジュール指定と名前の列挙を使い，`full` dialect の別名構文と区別します．

## 練習問題 —— 再公開された名前を追う {#facade}

利用側は [shared](https://github.com/lyren-lang/lyren/blob/main/lyren/build/tests/packages/shared/.config.lyr) の `facade` ライブラリに直接依存しています．`answer` を呼べるでしょうか．補助関数 `increment` もインポートできるでしょうか．[facade.lyr](https://github.com/lyren-lang/lyren/blob/main/lyren/build/tests/packages/shared/facade.lyr) から追います．

```lyren
let env.core.num.(u32)

let {pub} env.package.constant.(answer)

let {pub} identity : u32 -> u32 :=
  | n -> n
```

`let env.deps.shared.facade.(answer)` と書けば呼べます．[constant.lyr](https://github.com/lyren-lang/lyren/blob/main/lyren/build/tests/packages/shared/constant.lyr) の `answer` は入力を無視して `increment 41` を呼ぶので，`answer 0` は 42 です．補助関数は非公開のままです．`facade` がすでに依存していても，利用側が `env.deps.shared.constant` から直接インポートするにはそのライブラリへの直接の依存が必要です．

## 練習問題 —— 呼び出しの失敗箇所を探す {#lookup}

`uses.lyr` 単独の場合と，`scale.lyr` に [misuse.lyr](https://github.com/lyren-lang/lyren/blob/main/tests/cli/misuse.lyr) を組み合わせた場合の[二つの失敗](https://github.com/lyren-lang/lyren/blob/main/tests/cli/transcript.txt#L181-L200)を比較します．ファイルを追加すれば直るのはどちらでしょうか．

前者だけです．1行5列の N31 はモジュールを解決できなかった位置です．起点の前に `scale.lyr` を渡します．`full` dialect から探して S0 のファイルしか見つからない場合も N31 になります．後者の N30 は5行18列の `true` を指します．関数の型はすでに分かっています．真偽値を 21 のような `u32` に替えます．
