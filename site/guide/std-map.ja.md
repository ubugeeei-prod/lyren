# マップと集合

マップはキーごとに値を 1 つ持ち，集合は同じ項目を 1 つだけ持ちます．このページでは，値段を調べ，テキストの単語を数え，多い順に並べ，別のテキストから新しい単語を見つけます．

Playground で[価格を調べる](/ja/playground/?example=full/prices)例を開きます．`asked "juice"` を
`asked "cake"` に変えると `cake costs 5 euros` と表示されます．
次は[単語を数え](/ja/playground/?example=full/words)，[出現回数で並べ](/ja/playground/?example=full/common)，
[新しい単語を探します](/ja/playground/?example=full/new)．

## 値を調べる {#get}

次のプログラムを `prices.lyr` として保存します．

```lyren full
let env.core.(
  effect.(fail, log),
  failure.(oom),
  mem.(alloc, ref),
  num.(u32),
  option.(none, some),
  text.(string),
)
let env.std.(
  cmp.(by, texts),
  io.(println),
  map,
  map.(map),
)

let main :=
  | () ->
    let prices :=
      map.empty ()
        |> map.put by_name "tea" 3
        |> map.put by_name "cake" 5
    asked "tea"   prices
    asked "juice" prices

let asked : string -> ref (map string u32) -> () / log, alloc, fail oom :=
  | name prices -> match map.get by_name name prices with
    | some price -> println "${name} costs ${price} euros"
    | none       -> println "there is no ${name}"

let by_name := texts |> by (| (name : ref string) -> string.view name)
```

```sh
lyr run prices.lyr
```

```text
tea costs 3 euros
there is no juice
value ()
```

`map.put` は，項目を 1 つ増やしたマップを返します．キーがないかもしれないので，`map.get` は [option](/ja/learn/std-option/) を返します．

`by_name` は 2 つのキーの比べ方です．マップはキーを順に並べ，その順を使って探します．そのため，キーを探す関数はどれも最初に順序を受け取ります．1 つのマップには，いつも同じ順序を渡してください．

## 単語を数える {#update}

`map.update` はキーの値を変えます．値を変える関数と，初期値となる数を渡します．

```lyren full
let env.core.(
  effect.(fail, log),
  failure.(oom),
  mem.(alloc, ref),
  num.(u32),
  text.(str, string),
)
let env.std.(
  cmp.(by, texts),
  io.(println),
  map,
  map.(map),
  text,
)

let main :=
  | () ->
    let counts := text.words count (map.empty ()) "the tea and the cake and the tea"
    map.look show () counts

let count : map string u32 -> str -> map string u32 / alloc, fail oom :=
  | counts word -> map.update by_name one_more 0 "${word}" counts

let one_more : u32 -> u32 :=
  | n -> n + 1

let show : () -> ref string -> ref u32 -> () / log, alloc, fail oom :=
  | () word n -> println "${word}: ${n}"

let by_name := texts |> by (| (name : ref string) -> string.view name)
```

```text
and: 2
cake: 1
tea: 2
the: 3
```

`text.words count (map.empty ())` は，単語とそれまでのマップを `count` に 1 つずつ渡します．`map.look` はキーの順に項目を見るので，単語は並んだ順に出てきます．

## 多い順に並べる {#sort}

数で並べ替えるには，項目を[リスト](/ja/learn/std-list/)にします．

```lyren full
let env.core.(
  effect.(fail, log),
  failure.(oom),
  mem.(alloc, ref),
  num.(u32),
  text.(str, string),
)
let env.std.(
  cmp.(by, reversed, texts, words),
  io.(println),
  list,
  list.(cons, list, nil),
  map,
  map.(map),
  text,
)

let entry := (
  word  : string,
  times : u32,
)

let main :=
  | () ->
    let counts := text.words count (map.empty ()) "the tea and the cake and the tea"
    map.look entered nil counts
      |> list.sort most_first
      |> list.take 2
      |> list.each show

let count : map string u32 -> str -> map string u32 / alloc, fail oom :=
  | counts word -> map.update by_name one_more 0 "${word}" counts

let one_more : u32 -> u32 :=
  | n -> n + 1

let entered : list entry -> ref string -> ref u32 -> list entry / alloc, fail oom :=
  | entries word n -> cons (entry (word := "${word}", times := u32 n), entries)

let show : ref entry -> () / log, alloc, fail oom :=
  | e -> println "${e.word}: ${e.times}"

let by_name := texts |> by (| (name : ref string) -> string.view name)

let most_first :=
  words
    |> by (| (e : ref entry) -> e.times)
    |> reversed
```

```text
the: 3
tea: 2
```

`by` は数の順序から項目の順序を作り，`reversed` はそれを逆にします．

## 上位 2 語だけを残す {#leaders}

同じ 2 回でも，なぜ `and` より `tea` が先なのでしょうか．マップでは
`and` が先に現れますが，`cons` は新しい項目をリストの先頭に置きます．
安定ソートでは，回数が同じなら，こうして逆になったキーの順が保たれます．

同じマップをたどりながら[上位 2 語を残す](/ja/playground/?example=full/leaders)
方法を試しましょう．`leaders` には，そこまでに見た単語のうち上位 2 語が残ります．
まだ 2 語に満たなければ，すべて残します．新しい単語が 1 位になると，
それまでの 1 位は 2 位に移ります．どちらにも入らない単語はコピーせずに済みます．

```lyren full
let env.core.(
  effect.(fail, log),
  failure.(oom),
  mem.(alloc, ref),
  num.(u32),
  text.(str, string),
)
let env.std.(
  cmp.(by, texts),
  io.(println),
  map,
  map.(map),
  text,
)

let entry := (
  word  : string,
  times : u32,
)

let leaders := (
  | empty
  | one entry
  | two (entry, entry)
)

let main :=
  | () ->
    let counts := text.words count (map.empty ()) "the tea and the cake and the tea"
    map.look select empty counts |> show

let count : map string u32 -> str -> map string u32 / alloc, fail oom :=
  | counts word -> map.update by_name one_more 0 "${word}" counts

let one_more : u32 -> u32 :=
  | n -> n + 1

// The later key wins a tie, just as in the list built with cons.
let select : leaders -> ref string -> ref u32 -> leaders / alloc, fail oom :=
  | empty word n -> one (item word n)
  | (one a) word n when a.times ≤ u32 n -> two (item word n, a)
  | (one a) word n -> two (a, item word n)
  | (two (a, _)) word n when a.times ≤ u32 n -> two (item word n, a)
  | (two (a, b)) word n when b.times ≤ u32 n -> two (a, item word n)
  | pair _ _ -> pair

let item : ref string -> ref u32 -> entry / alloc, fail oom :=
  | word n -> entry (word := "${word}", times := u32 n)

let show : leaders -> () / log, alloc, fail oom :=
  | empty   -> ()
  | (one a) -> line a
  | (two (a, b)) -> (
    line a;
    line b
  )

let line : entry -> () / log, alloc, fail oom :=
  | e -> println "${e.word}: ${e.times}"

let by_name := texts |> by (| (name : ref string) -> string.view name)
```

`"a a a b c c d"` を試します．`c` が `b` に代わって 2 位になり，`d` は入りません．
次に `"b a c"` と `"c b a"` を試します．どちらも `c: 1`，`b: 1` の順に表示します．
2 か所の順位で使う `≤` により，同数なら後から見たキーが先になります．

どちらの方法でも回数のマップは持ちます．この方法では異なる単語を一度ずつ調べ，
次の単語に進むときに残す項目は最大 2 つです．全体の順位が欲しいときは，
並べ替えたリストを使います．

## 集合で新しい単語を見つける {#set}

集合は，値のないマップです．このプログラムは，1 つ目のテキストの単語を集合に入れ，2 つ目のテキストの単語がそこにあるかを調べます．

```lyren full
let env.core.(
  bool.(false, true),
  effect.(fail, log),
  failure.(oom),
  mem.(alloc, ref),
  text.(str, string),
)
let env.std.(
  cmp.(by, texts),
  io.(println),
  set,
  set.(set),
  text,
)

let main :=
  | () ->
    let known := text.words learn (set.empty ()) "the tea and the cake"
    println "${set.size known} words"
    text.words (told known) () "the juice and the tea"

let learn : set string -> str -> set string / alloc, fail oom :=
  | known word -> set.insert by_name "${word}" known

let told : ref (set string) -> () -> str -> () / log, alloc, fail oom :=
  | known () word -> match set.contains by_name "${word}" known with
    | true  -> ()
    | false -> println "${word} is new"

let by_name := texts |> by (| (name : ref string) -> string.view name)
```

```text
4 words
juice is new
```

`the` は 1 つ目のテキストに 2 回出てきますが，集合には 1 つだけ入ります．

## マップの関数 {#maps}

| 名前 | 型 | すること |
| --- | --- | --- |
| `map.empty` | `() -> map k v` | 空のマップ |
| `map.put` | `(ref k -> ref k -> ordering / e) -> k -> v -> map k v -> map k v / e, alloc, fail oom` | キーに値を入れる |
| `map.get` | `(ref k -> ref k -> ordering / e) -> ref k -> ref {m} (map k v) -> option (ref {m} v) / e` | キーの値を調べる |
| `map.contains` | `(ref k -> ref k -> ordering / e) -> ref k -> ref (map k v) -> bool / e` | キーがあるか |
| `map.update` | `(ref k -> ref k -> ordering / e) -> (v -> v / e) -> v -> k -> map k v -> map k v / e, alloc, fail oom` | キーの値を変える．なければ作る |
| `map.insert` | `(ref k -> ref k -> ordering / e) -> k -> v -> map k v -> change k v / e, alloc, fail oom` | 値を入れ，以前あった値も返す |
| `map.remove` | `(ref k -> ref k -> ordering / e) -> ref k -> map k v -> removal k v / e, alloc, fail oom` | キーと値を取り除く |
| `map.look` | `(b -> ref k -> ref v -> b / e) -> b -> ref (map k v) -> b / e` | 項目を順に見る |
| `map.size` | `ref (map k v) -> u32` | 項目の数 |

`map.insert` は `added` か `replaced` を，`map.remove` は `missing` か `removed` を返します．どれも新しいマップを持っています．

## 集合の関数 {#sets}

| 名前 | 型 | すること |
| --- | --- | --- |
| `set.empty` | `() -> set a` | 空の集合 |
| `set.insert` | `(ref a -> ref a -> ordering / e) -> a -> set a -> set a / e, alloc, fail oom` | 項目を入れる |
| `set.contains` | `(ref a -> ref a -> ordering / e) -> ref a -> ref (set a) -> bool / e` | 項目があるか |
| `set.remove` | `(ref a -> ref a -> ordering / e) -> ref a -> set a -> set a / e, alloc, fail oom` | 項目を取り除く |
| `set.look` | `(b -> ref a -> b / e) -> b -> ref (set a) -> b / e` | 項目を順に見る |
| `set.size` | `ref (set a) -> u32` | 項目の数 |

このマップと集合は中身が書き換わりません．`put` や `insert` は古いものを使い切り，新しいものを返します．キーがとても多いときのために，その場で書き換わるマップが 2 つあります．`env.std.hash_map` はキーを速く見つけ，`env.std.sorted_map` は次のキーも見つけます．

:::sources
[env.std.map と env.std.set](https://github.com/lyren-lang/lyren/blob/main/lyren/std/map.md) · [env.std.hash_map](https://github.com/lyren-lang/lyren/blob/main/lyren/std/hash_map.md) · [env.std.sorted_map](https://github.com/lyren-lang/lyren/blob/main/lyren/std/sorted_map.md) · [順序](https://github.com/lyren-lang/lyren/blob/main/lyren/std/cmp.lyr)
:::
