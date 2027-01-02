# メモリと寿命

関数に渡した値を呼び出し側がもう一度使える条件と，その値を置いたメモリが解放される時点を説明します．これを決めるのは，値の所有者，借用したビューを最後に使う箇所，記憶領域を提供したアリーナの三つです．

## 所有権，コピー，ムーブ {#ownership}

レコードはすべてのフィールドがコピーできるときにコピーできます．[owners.lyr](https://github.com/lyren-lang/lyren/blob/main/lyren/compiler/examples/next/owners.lyr) の本は，ページ数を `u32` で持ち，書名は文字列の内容を所有する `string` として持ちます．本全体を値で渡すと所有権が移ります．関数が実際に読むフィールドが一つでも，呼び出しの扱いは引数の型で決まります．

```lyren
let env.core.(
  mem.(ref),
  num.(u32),
  text.(str, string),
)

let title : ref book -> str :=
  | b -> string.view b.title

let shred : book -> u32 :=
  | b -> b.pages
```

呼び出し側は `title novel` を二度使ってから `shred novel` を呼びます．共有借用で `Lyra` を二度表示し，最後に本の所有権を渡して 212 を受け取ります．[拒否される例](https://github.com/lyren-lang/lyren/blob/main/lyren/compiler/examples/next/reject/owners.lyr) では `shred novel + shred novel` の二つ目の `novel` に N30 が出ます．最初の呼び出しですでに本全体を渡したためです．ページ数を調べるだけなら，引数を `ref book` にすると呼び出し側に本を残せます．

## 共有借用と排他借用 {#loans}

`ref t` は読み取りのために借ります．`mut t` は変更可能な場所を排他的に借りるため，共有借用を渡すことはできません．排他借用を後でまだ使うなら，別の経路から同じ場所を読むだけでも衝突します．関数が返す値に借用が残る場合は，呼び出しが終わった後もこの制約が続きます．

どの借用が残るかは[戻り値の型](https://github.com/lyren-lang/lyren/blob/main/lyren/elaborate/loans.md)から読み取れます．`pick : ref t -> ref t -> ref t` では，どちらの引数も戻り値の借用元になり得ます．`pick x y` の結果を使う間は両方が借用されたままです．結果を組やオプションに入れても借用は残ります．個数を表す `u32` を返せば，どちらの借用も残りません．

## 名前付きリージョンと最後の使用 {#regions}

`left : ref {r} t -> ref t -> ref {r} t` では，同じ `r` が最初の引数と戻り値を結び付けます．`left x y` の結果を後で使うために取っておくと，`x` の借用は続きますが，その結果が `y` の使用を制限することはありません．関数本体を読めばどの引数を返すか分かる場合も，呼び出し側の検査にはシグネチャを使います．

[リージョンの規則](https://github.com/lyren-lang/lyren/blob/main/lyren/elaborate/rules.md)では書き込み先も名前で表します．`mut {r} t` を通じた書き込みには `state r` という効果があります．より広い `state` はこの効果を含みます．逆に，書き込み先を限定しない `state` は別のリージョンにも影響し得るため，`state r` だけでは表せません．

## スライスの範囲と境界 {#slices}

`xs[a..b]` は `a` から `b` の直前までの要素を借ります．4 バイトの配列から数値リテラルで切り出した `packet[1..4]` の型は `slice u8 3` です．`ref (slice u8)` を受け取る関数は長さを事前に知らなくてもこのビューを読めます．`slice.len` は要素数を `u32` で返します．現在の[検査器](https://github.com/lyren-lang/lyren/blob/main/lyren/elaborate/slices.md)は配列から自動でスライスを作らないので，範囲を明記します．

[frames.lyr](https://github.com/lyren-lang/lyren/blob/main/lyren/compiler/examples/next/frames.lyr) の `packet[0..1]` は正当な借用ですが，このビューの添字 1 は範囲外です．ガード `2 ≤ slice.len xs` があれば先頭の二要素を読めます．[下限を 1 に弱める](https://github.com/lyren-lang/lyren/blob/main/lyren/compiler/examples/next/reject/frames.lyr)と二度目の読み取りで N30 が出ます．動的な範囲では `a ≤ b` と `b ≤ slice.len xs` を示します．実行時検査を挿入できる場合は，境界違反による失敗を許す方法もあります．

## ボックスの割り当てとアリーナの容量 {#allocation}

[arenas.lyr](https://github.com/lyren-lang/lyren/blob/main/lyren/compiler/examples/next/arenas.lyr) は二つの割り当てに使うメモリの供給元を選びます．容量の単位はスロットです．ボックスは中身を所有し，一つのスロットを使います．

```lyren
let env.core.(mem.(alloc, arena, box), num.(u32))

let main :=
  | () ->
    let scratch := arena 4
    with alloc scratch
      let first  := box 1
      let second := box 2
      count first second

let count : box u32 -> box u32 -> u32 :=
  | a b -> 2
```

`count` が返す 2 は関数に書いた定数です．空き容量を測る処理はありません．容量を一つに減らすと，`count` が値を返す前に二度目の要求が `oom` で失敗します．[参照評価器](https://github.com/lyren-lang/lyren/blob/main/lyren/interpret/storage.md)は容量が尽きてもヒープに切り替えません．ボックスを破棄しても，このアリーナではそのスロットは使用済みのまま残ります．`box e` は `e` の評価後に領域を要求します．`box.init e` は先に領域を要求し，失敗すると `e` を評価しません．

## セルに残るボックスの寿命 {#escape}

局所変数の寿命は束縛と逆の順に終わります．[reject/arenas.lyr](https://github.com/lyren-lang/lyren/blob/main/lyren/compiler/examples/next/reject/arenas.lyr) ではセル `kept` が `scratch` より先に束縛されます．`with alloc scratch` の中で `box 1` をそのセルに入れると，アリーナが消えた後もセルにボックスが残ります．`cell.set` の戻り値を捨てても，セルへの書き込みは残ります．

[実行記録](https://github.com/lyren-lang/lyren/blob/main/lyren/compiler/examples/next/transcript.txt)では `with` に N30 が出ています．容量を増やしても寿命は延びません．個数だけ必要なら，先ほどの例のようにスコープ内でボックスを使い終え，数値を返します．[記憶領域の規則](https://github.com/lyren-lang/lyren/blob/main/lyren/elaborate/regions.md)では，このように拒否する例と，`mem.replace` で先に作った場所にボックスを移すような未対応の例を区別しています．

## 練習問題 — 衝突する要素を探す {#exercise}

[スライスのテスト](https://github.com/lyren-lang/lyren/blob/main/lyren/.x/tests/ownership/borrows/slices.lyr)にある変更可能な配列 `[1, 2, 3, 4]` を使います．`a` に `mut xs[0..2]` を，`b` に `mut xs[2..4]` を束縛すると，`a[0] + b[1]` はいくつでしょうか．最後の式をそのままにして `b` の開始位置を 1 に変えられるでしょうか．

元の和は 5 です．開始位置を変えると，最後に読むのは元の添字 0 と 2 でも，二つの借用がともに添字 1 を占めます．衝突の判定には範囲全体が関わります．先に `a[0]` を数値として保存し，それ以降は `a` を使わずに `b` を借ります．これで二つの借用は時間的に重ならず，新しい和は 4 です．境界が不明な場合，検査器は範囲が重なり得るものとして扱います．
