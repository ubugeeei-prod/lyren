# Maps and sets

A map holds one value for each key, and a set holds each item once. This page looks up prices, counts the words in a text, sorts them by count and finds the new words in another text.

[Look up a price](/playground/?example=full/prices) in the Playground. Change `asked "juice"`
to `asked "cake"` to get `cake costs 5 euros`. Next, [count words](/playground/?example=full/words),
[sort them by frequency](/playground/?example=full/common) and [find new words](/playground/?example=full/new).

## Look up a value {#get}

Save this as `prices.lyr`.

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

`map.put` gives a map with one more entry. `map.get` gives an [option](/learn/std-option/), since there may be no such key.

`by_name` says how to compare two keys. A map keeps its keys in order and finds them by it, so all functions that look for a key take the order first. Always pass the same order for a given map.

## Count words {#update}

`map.update` changes the value under a key. It takes a function and the number to start from.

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

`text.words count (map.empty ())` hands the words to `count` one after another, together with the map so far. `map.look` goes through the entries in the order of the keys, so the words come out sorted.

## Sort by count {#sort}

To sort by count, make a [list](/learn/std-list/) of the entries.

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

`by` makes an order for entries from the one for numbers, and `reversed` reverses it.

## Keep just the top two {#leaders}

Why does `tea` beat `and`? Both occur twice. The map visits `and` first,
but `cons` puts each new entry at the front. The stable sort preserves
that reversed key order when counts tie.

[Keep the top two words](/playground/?example=full/leaders) while walking
the same map. After each key, `leaders` holds the best two entries seen
so far, or all of them if there are fewer. A new winner pushes first place
into second. A word that misses both places needs no copy.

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

Try `"a a a b c c d"`. The word `c` replaces `b` in second place, then
`d` misses both places. Try `"b a c"` and then `"c b a"`. Both print
`c: 1` followed by `b: 1`. Each `≤` lets the later key win a tie.

Both approaches keep the count map. With this one, selecting the winners
takes one pass over the distinct words and retains at most two entries
between steps. Use the sorted list when you need the whole ranking.

## Find new words with a set {#set}

A set is a map without values. This program puts the words of one text into a set and looks up the words of another text in it.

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

`the` appears twice in the first text, and once in the set.

## Functions for maps {#maps}

| Name | Type | What it does |
| --- | --- | --- |
| `map.empty` | `() -> map k v` | A map without entries |
| `map.put` | `(ref k -> ref k -> ordering / e) -> k -> v -> map k v -> map k v / e, alloc, fail oom` | Puts a value under a key |
| `map.get` | `(ref k -> ref k -> ordering / e) -> ref k -> ref {m} (map k v) -> option (ref {m} v) / e` | The value under a key |
| `map.contains` | `(ref k -> ref k -> ordering / e) -> ref k -> ref (map k v) -> bool / e` | Whether the key is there |
| `map.update` | `(ref k -> ref k -> ordering / e) -> (v -> v / e) -> v -> k -> map k v -> map k v / e, alloc, fail oom` | Changes the value under a key, or starts one |
| `map.insert` | `(ref k -> ref k -> ordering / e) -> k -> v -> map k v -> change k v / e, alloc, fail oom` | Puts a value and reports what was there before |
| `map.remove` | `(ref k -> ref k -> ordering / e) -> ref k -> map k v -> removal k v / e, alloc, fail oom` | Takes a key and its value out |
| `map.look` | `(b -> ref k -> ref v -> b / e) -> b -> ref (map k v) -> b / e` | Goes through the entries in order |
| `map.size` | `ref (map k v) -> u32` | How many entries there are |

`map.insert` answers with `added` or `replaced`, and `map.remove` with `missing` or `removed`. Each holds the new map.

## Functions for sets {#sets}

| Name | Type | What it does |
| --- | --- | --- |
| `set.empty` | `() -> set a` | A set without items |
| `set.insert` | `(ref a -> ref a -> ordering / e) -> a -> set a -> set a / e, alloc, fail oom` | Puts an item in |
| `set.contains` | `(ref a -> ref a -> ordering / e) -> ref a -> ref (set a) -> bool / e` | Whether the item is there |
| `set.remove` | `(ref a -> ref a -> ordering / e) -> ref a -> set a -> set a / e, alloc, fail oom` | Takes an item out |
| `set.look` | `(b -> ref a -> b / e) -> b -> ref (set a) -> b / e` | Goes through the items in order |
| `set.size` | `ref (set a) -> u32` | How many items there are |

A map and a set of this kind never change. `put` and `insert` use the old one up and give a new one. For large numbers of keys, there are two maps that change in place: `env.std.hash_map` finds a key quickly, and `env.std.sorted_map` also finds the key that comes next.

:::sources
[env.std.map and env.std.set](https://github.com/lyren-lang/lyren/blob/main/lyren/std/map.md) · [env.std.hash_map](https://github.com/lyren-lang/lyren/blob/main/lyren/std/hash_map.md) · [env.std.sorted_map](https://github.com/lyren-lang/lyren/blob/main/lyren/std/sorted_map.md) · [Orders](https://github.com/lyren-lang/lyren/blob/main/lyren/std/cmp.lyr)
:::
