# 引数とファイル

このページでは，プログラムの引数を読み，買い物リストをファイルに保存し，複数のファイルの行を数えます．

## 引数を読む {#argument}

次のプログラムを `greet.lyr` として保存します．

```lyren
let env.core.option.(none, some)
let env.std.(host.(argument), io.(println))

let main :=
  | () -> match argument 0 with
    | some name -> println "Hello, ${name}"
    | none      -> println "Who are you?"
```

`full` dialect では，`lyr run` がネイティブの実行ファイルをビルドし，`--` より後ろをプログラムに渡します．参照評価器は実際の引数やファイルを読み取れません．

```sh
lyr run greet.lyr -- Ada
```

```text
Hello, Ada
value ()
```

`argument 0` が最初の引数です．引数がないこともあるので，答えは [option](/ja/learn/std-option/) です．

## リストをファイルに保存する {#file}

このプログラムは，買い物リストに項目を足したり，リストを表示したり，消したりできます．プログラムを新しいディレクトリに `shop.lyr` として保存し，そこに `shop.txt` がない状態で実行します．

```lyren full
let env.core.(
  effect.(fail, log),
  failure.(oom),
  mem.(alloc, ref),
  num.(u32),
  option.(none, some),
  result.(err, ok, result),
  text.(str, string),
)
let env.std.(fs, host.(argument, io_error, missing, reason), io.(println), text)

let main :=
  | () -> match (argument 0, argument 1, argument 2) with
    | (none, none, none)            -> show ()
    | (some "add", some item, none) -> add item
    | (some "clear", none, none)    -> clear ()
    | _                             -> println "shop [add ITEM | clear]"

let show : () -> () / fs.read, log, alloc, fail oom :=
  | () -> match fs.read_to_string "shop.txt" with
    | ok items    ->
      let count := text.lines numbered 0 (string.view items)
      println "${count} to buy"
    | err missing -> println "nothing to buy"
    | err cause   -> println (reason cause)

let numbered : u32 -> str -> u32 / log, alloc, fail oom :=
  | before item ->
    println "${before + 1}. ${item}"
    before + 1

let add : ref string -> () / fs.write, log, alloc, fail oom :=
  | item when str.len (string.view item) = 0   -> println "give one nonempty line"
  | item when text.has "\n" (string.view item) -> println "give one nonempty line"
  | item when text.has "\r" (string.view item) -> println "give one nonempty line"
  | item -> fs.append_text "shop.txt" "${item}\n" |> told

let clear : () -> () / fs.write, log, alloc, fail oom :=
  | () -> fs.remove_file "shop.txt" |> told

let told : result () io_error -> () / log, alloc, fail oom :=
  | ok _      -> println "done"
  | err cause -> println (reason cause)
```

```sh
lyr run shop.lyr -- add milk
```

```text
done
value ()
```

```sh
lyr run shop.lyr -- add bread
```

```text
done
value ()
```

```sh
lyr run shop.lyr
```

```text
1. milk
2. bread
2 to buy
value ()
```

各コマンドに `match` の節が一つずつ対応します．3 番目の引数は受け付けません．
`lyr run shop.lyr -- add green tea` を試すと，使い方が表示され，リストは変わりません．
空白を含む項目を一つ追加するには `"green tea"` と引用符で囲みます．
1 項目を 1 行に収めるため，`add` は空文字列や CR，LF を含む項目を受け付けません．
最初の追加が成功するときに `fs.append_text` がファイルを作ります．

ファイルを扱う関数はどれも result を返します．まだ誰もリストを書いていないだけなので，ここでは `missing` は失敗ではありません．ほかの原因なら，`reason` が表示用のテキストを返します．

関数の型を見れば，ディスクに何をするかが分かります．`show` にあるのは `fs.read` だけなので，書き込むことはできません．

## メモリ上でファイル操作を試す {#replay}

[買い物リスト](/ja/playground/?example=full/shopping) を開いて実行します．
2 回追加した後にリストが，`clear` の後に `nothing to buy` が表示されます．
`"bread"` を `""` に変えてもう一度実行してください．2 回目の追加で
`give one nonempty line` と表示され，リストには牛乳だけが残ります．

末尾にある `shop` の本体は，上の `main` と同じです．二つの
[ハンドラ](/ja/learn/effects/) が入力を用意します．`arguments` は
引数を求められるたびにリストを参照して答えます．`disk` は `shop.txt` を
option で表します．ファイルがないときは `none`，あるときは `some` に中身が入ります．
一つのコマンドがファイル操作を求めるのは多くても 1 回です．ハンドラは次の
コマンドに渡す中身を返します．読み取りやコマンドの拒否では中身を変えません．
例を読み込み直すと最初の状態に戻ります．

## 複数のファイルを読む {#many}

同じディレクトリに次のプログラムを `lines.lyr` として保存します．`mon.txt` に 3 行，`tue.txt` に 2 行を書き，どの行も改行で終えます．`wed.txt` は作りません．

```lyren full
let env.core.(
  effect.(fail, log),
  failure.(oom),
  mem.(alloc, ref),
  num.(u32),
  result.(err, ok),
  text.(str, string),
)
let env.std.(
  fs,
  host.(arguments, exit, failure, reason, success, warn),
  io.(println),
  list, text,
)

let main :=
  | () -> arguments () |> list.look counted success

let counted : exit -> ref string -> exit / fs.read, io, log, alloc, fail oom :=
  | status path -> match fs.read_to_string path with
    | ok all    ->
      let n := text.lines another 0 (string.view all)
      match n with
        | 1 -> println "${path} has 1 line"
        | _ -> println "${path} has ${n} lines"
      status
    | err cause ->
      warn "${path}: ${reason cause}"
      failure 1

let another : u32 -> str -> u32 :=
  | n _ -> n + 1
```

```sh
lyr run lines.lyr -- mon.txt tue.txt wed.txt
```

```text
mon.txt has 3 lines
tue.txt has 2 lines
wed.txt: there is no such file
```

`arguments ()` は[リスト](/ja/learn/std-list/)を返し，`list.look` は終了ステータスをファイルからファイルへ渡していきます．`main` が `failure 1` を返すと，プログラムはステータス 1 で終わります．そのため，ファイルがなかったことがスクリプトにも伝わります．`warn` はエラー出力に書くので，標準出力には混ざりません．

[ファイルの読み込みを再現します](/ja/playground/?example=full/line_count)．ここでは 2 番目に `wed.txt` を指定しています．二つの行数の間に警告が出ます．最後の読み込みが成功しても，途中の失敗が引き継がれて `status 1` になります．Playground では警告に目印を付け，終了ステータスも表示します．

`read` にある `tue.txt` の中身を見てください．2 行目の末尾に改行がなくても `text.lines` はこの行を数えます．末尾に改行を一つ足しても 2 行のままです．もう一つ足すと空の 3 行目も数えます．空のファイルなら 0 行です．

## 書き込む前に変更を確かめる {#preview}

次の 3 つのプログラムでは，ファイル名や中身を文字列で与えます．
ファイルに手を加えずに，入力を変えて結果を確かめられます．

1. [ファイル名の絞り込み](/ja/playground/?example=full/ignored) を開き，
   `rules` を `"*.o\n!keep.o\n"` に変えます．`keep.o` には両方の規則が当たり，
   後の規則で残ります．2 行を入れ替えると消えます．
   `"*.o\n!src/*.o\n"` も試しましょう．後の規則にはスラッシュがあるため，
   パス全体と照合し，`src/util.o` が再び表示されます．
2. [写真の名前を変更](/ja/playground/?example=full/photos) で，最初の名前を
   `旅//29.2.2000 木.jpg` にします．日付だけが変わり，`旅//2000-02-29 木.jpg`
   になります．`29.2.1900.jpg` の数字もパターンに合いますが，暦にその日はありません．
   `29.2.20000.jpg` のように年が 5 桁なら，その名前は読み飛ばします．
3. [設定の変更を確認](/ja/playground/?example=full/setting) で，`file` を
   `"port = 80\nport = 81\n"` にします．変わるのは最初の行だけです．
   その行の 80 を 8080 に直してもう一度実行します．最初に見つかった設定がすでに
   指定した値なので，差分は空です．`"report = 80\n"` だけなら，
   `port` の行が新たに加わります．

## ファイルの関数 {#files}

| 名前 | 型 | すること |
| --- | --- | --- |
| `fs.read_to_string` | `ref string -> result string io_error / fs.read` | ファイル全体をテキストとして読む |
| `fs.write_text` | `ref string -> ref string -> result () io_error / fs.write` | テキストをファイルの中身にする |
| `fs.append_text` | `ref string -> ref string -> result () io_error / fs.write` | ファイルの終わりにテキストを足す |
| `fs.exists` | `ref string -> bool / fs.read` | そのパスにファイルやフォルダがあるか |
| `fs.metadata` | `ref string -> result facts io_error / fs.read` | 種類，大きさ，最後の更新時刻 |
| `fs.copy` | `ref string -> ref string -> result () io_error / fs.read, fs.write` | ファイルをコピーする |
| `fs.rename` | `ref string -> ref string -> result () io_error / fs.write` | 移動するか，名前を変える |
| `fs.remove_file` | `ref string -> result () io_error / fs.write` | ファイルを消す |
| `fs.create_dir_all` | `ref string -> result () io_error / fs.read, fs.write, alloc, fail oom` | フォルダを上の階層ごと作る |
| `fs.read_dir` | `ref string -> result listing io_error / fs.read` | フォルダの中身．`fs.entries` で順に見る |
| `path.join` | `str -> str -> string / alloc, fail oom` | フォルダのパスに名前をつなぐ |
| `path.name` | `str -> str` | パスの最後の部分 |

`io_error` は，`missing`，`denied`，`full` のように，失敗の理由を表します．

## プログラムの関数 {#program}

| 名前 | 型 | すること |
| --- | --- | --- |
| `host.arguments` | `() -> list string / alloc, fail oom, io` | すべての引数のリスト |
| `host.variable` | `ref string -> result (option string) io_error / process` | 環境変数 |
| `host.warn` | `ref string -> () / io, alloc, fail oom` | エラー出力に 1 行書く |
| `host.reason` | `io_error -> string / alloc, fail oom` | 失敗の理由を言葉にする |

`--seed 4` のようなオプションは `env.std.flags` で読みます．メモリに収まらないほど大きなファイルは，[`env.std.text.scan`](https://github.com/lyren-lang/lyren/blob/main/lyren/std/scan.md) で 1 行ずつ読みます．

:::sources
[env.std.fs](https://github.com/lyren-lang/lyren/blob/main/lyren/std/fs/README.md) · [env.std.fs.path](https://github.com/lyren-lang/lyren/blob/main/lyren/std/fs/path.md) · [env.std.host](https://github.com/lyren-lang/lyren/blob/main/lyren/std/host.md) · [env.std.process](https://github.com/lyren-lang/lyren/blob/main/lyren/std/process.md)
:::
