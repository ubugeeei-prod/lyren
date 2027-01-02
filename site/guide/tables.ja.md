# テーブルと検索

位置を指定して読むなら配列，キーから値を引くならマップ，要素があるかどうかだけを調べるなら集合を使います．`full` dialect のマップと集合では，比較関数が並び順と等しさの両方を決めます．

## 定数配列と comptime {#comptime}

[tables.lyr](https://github.com/lyren-lang/lyren/blob/main/lyren/compiler/examples/next/tables.lyr) はプログラムの実行前に四つのグレイコードを計算します．`array u32 4` から要素の型と配列の長さを読み取れます．

```lyren
let env.core.(array.(array), num.(u32))

let codes : array u32 4 := comptime [gray 0, gray 1, gray 2, gray 3]

let gray : u32 -> u32 :=
  | n -> n ^ (n >> 1)
```

入力を右に一ビットずらし，元の数との排他的論理和を取ります．入力が 2 なら二進数の `10` と `01` から `11` を得るので答えは 3 です．入力が 3 なら `11` と `01` から `10` を得るので答えは 2 です．保存される配列は `[0, 1, 3, 2]` です．[実行記録](https://github.com/lyren-lang/lyren/blob/main/lyren/compiler/examples/next/transcript.txt)に `value 2310` と出るのは，`main` が先頭から順に 1，10，100，1000 を掛けて足すためです．

## 評価の時期と添字の境界 {#bounds}

`comptime` で内容を決めても，読み取りには有効な添字が必要です．例にある四つの定数はすべて範囲内です．変数 `i : u32` を使う場合は `i < 4` をガードにします．[拒否されるカレンダーの例](https://github.com/lyren-lang/lyren/blob/main/lyren/compiler/examples/next/reject/arrays.lyr)では，正しい添字で一度呼んでも，ガードのない関数が受け取るすべての添字の安全性は示せないことが分かります．

[評価段階の規則](https://github.com/lyren-lang/lyren/blob/main/lyren/elaborate/stages.md)では，実行時に受け取る引数を `comptime` の中で使うと拒否されます．どの要素を読むかは外側で決めます．配列の要素には `gray 2` のような呼び出しを書けますが，`fin (comptime (f 2))` のように呼び出しの評価結果を型の添字に使う形は未対応です．型の検査が呼び出しの評価に先立つためです．

## map.get と map.contains による検索 {#lookup}

[電話帳の例](https://github.com/lyren-lang/lyren/blob/main/tests/stdlib/map/phones.lyr)は `env.std.map` を読み込み，`map.empty ()` から始めます．比較関数 `by_name` は二つの `ref string` を受け取り，それぞれのビューを `texts` で比較します．検索にも更新にも同じ順序を使います．途中で比較関数を変えても木はそれを検出できず，登録済みのキーを見落とすことがあります．

```lyren full
let env.core.(
  effect.(log),
  mem.(ref),
  option.(none, some),
  text.(string),
)
let env.std.(io.(println), map)

let asked : string -> ref (map string string) -> () / log :=
  | name book -> match map.get by_name name book with
    | some phone -> println "${name} has ${string.view phone}"
    | none       -> println "${name} has none"
```

`map.get order key m` の戻り値は `option (ref v)` です．Leo の番号を借りて読む場合と，Bo の番号が見つからない場合を分けて扱えます．有無だけなら `map.contains order key m` が真偽値を返します．`map.look step start m` は比較順にキーを巡り，累積値，借用したキー，借用した値を各ステップに渡します．最初に登録したのは Mio でも，一覧の先頭は Ada です．

## map.insert と map.remove による更新 {#updates}

[map.lyr](https://github.com/lyren-lang/lyren/blob/main/lyren/std/map.lyr) の `map.insert order key value m` は `m` を消費します．新しいキーなら `added next`，等しいキーがあれば `replaced (before, next)` にマッチします．登録済みのキーは残ります．Ada の番号を二度登録すると，`before` に古い番号 `555 0102` が入り，一覧には新しい番号 `555 0199` が載ります．

`map.remove order key m` は `missing next` または `removed (under (key, value), next)` を返します．見つからない場合も返されたマップを使って処理を続けます．[moved.lyr](https://github.com/lyren-lang/lyren/blob/main/tests/stdlib/map/moved.lyr) では `m` を渡した後に `map.size m` を呼んで N30 が出ます．挿入も削除もメモリを割り当てることがあり，`oom` で失敗し得ます．[ライブラリの解説](https://github.com/lyren-lang/lyren/blob/main/lyren/std/map.md)に，提案されている破壊的更新との違いがあります．

## set.insert と set.look による集合の操作 {#sets}

[set.lyr](https://github.com/lyren-lang/lyren/blob/main/lyren/std/set.lyr) では `set.empty ()` で集合を作り，`set.insert order x s` と `set.remove order x s` で更新します．どちらの更新も次の集合を直接返します．等しい要素を挿入すると最初の要素が残り，存在しない要素を削除しても内容は変わりません．`set.look step start s` は累積値と借用した要素一つを各ステップに渡します．

[sets.lyr](https://github.com/lyren-lang/lyren/blob/main/tests/stdlib/map/sets.lyr) の `by_ten` は 10 で割った整数の商を比べます．51，20，59，33 の順に入れると，59 は 51 と等しいので `set.size s` は 3 です．比較順に取り出すと 20，33，51 になります．累積値を 100 倍して次の要素を足すと，0 から 20，2033 を経て 203351 になります．

## 練習問題 — 保存されたキーを求める {#exercise}

[few.lyr](https://github.com/lyren-lang/lyren/blob/main/tests/stdlib/map/few.lyr) では 51 に値 7 を，58 に値 8 を登録してから 55 を削除します．比較はすべて `by_ten` です．返されるキー，置き換えられた値，削除された値を予想してください．次に先ほどの集合から 25 を削除し，58 と 20 が含まれるか調べます．

マップの三つのキーはどれも商が 5 です．二度目の登録で 7 が返り，キーは 51 のままです．削除でそのキーと 8 が返るので答えは `(51, 7, 8)` です．集合では 25 を削除すると 20 が消え，58 と等しい 51 は残ります．[テスト記録](https://github.com/lyren-lang/lyren/blob/main/tests/stdlib/map/transcript.txt)でも二つの検索結果と残った要素数は両方の実行方式で `(true, false, 2)` です．
